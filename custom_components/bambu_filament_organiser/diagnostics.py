"""Diagnostics download of a printer.

Users attach the file to public issues, so it holds no personal data: every section is built from named fields
(a field added later does not get in by itself), names of prints, files and RFID chips are replaced by labels,
and at the end serial numbers and printer names are scrubbed from whatever is left.
"""

from __future__ import annotations

from datetime import datetime, timezone
import math
import os
import re
import unicodedata
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.loader import async_get_integration
from homeassistant.util import dt as dt_util

from . import const, logic, pictures

REDACTED = "**"
MAX_PRINTS = 15
MAX_SPOOLS = 200
# options that are plain numbers or switches
PLAIN_OPTIONS = (
    const.CONF_LOW_THRESHOLD, const.CONF_PERSISTENT, const.CONF_AUTO_ASSIGN, const.CONF_COUNT_FAILED,
    const.CONF_CHECK_PRINT, const.CONF_ENERGY_PRICE, const.CONF_PRINTER_POWER, const.CONF_FM_DAILY,
    const.CONF_DRY_DAYS, const.CONF_HUMIDITY_MAX, const.CONF_STOCK_DAYS, const.CONF_SHELF_SHARED, const.CONF_NOTIFY_V, const.CONF_PAUSE_SOON,
)
ENTITY_OPTIONS = (const.CONF_ENERGY_SENSOR, const.CONF_ENERGY_PRICE_ENTITY, const.CONF_POWER_SENSOR, const.CONF_HUMIDITY_SENSOR, const.CONF_CAMERA)
ROLES = const.PRINTER_ROLES + const.DISPLAY_ROLES
NAMED_ROLES = (const.ROLE_TASK, const.ROLE_GCODE)
NO_STATE = ("", "none", "unknown", "unavailable")
_SLOT = re.compile(r"\d{1,2}(-\d{1,2})?|ext2?|ht\d{1,2}|unassigned|")
_NUMBER = re.compile(r"-?\d{1,12}(\.\d{1,9})?")
_WORD = re.compile(r"[a-z_]{1,24}")
_DATE = re.compile(r"\d{4}-\d{2}-\d{2}")
_PLAIN_KEY = re.compile(r"[a-z0-9_-]*")


class Names:
    """The same label for the same print or file name within one file; folders are dropped, extension and plate number stay."""

    def __init__(self) -> None:
        self._seen: dict[str, str] = {}

    def __call__(self, value: Any) -> str | None:
        if not isinstance(value, str) or value.lower() in NO_STATE:
            return value if value is None or isinstance(value, str) else None
        parts = unicodedata.normalize("NFC", value).replace("\\", "/").strip().lower().split("/")
        base, ext = parts[-1], ""
        for e in (".gcode.3mf", ".gcode", ".3mf"):
            if base.endswith(e):
                base, ext = base[: -len(e)], e
                break
        # the printer's own names say which plate it is and nothing else (see logic._generic_gcode_name)
        folder = "Metadata/" if "metadata" in parts[:-1] else ""
        plate = re.fullmatch(r"plate[\s_\-]*(\d{1,3})", base.strip())
        if plate:
            return f"{folder}plate_{plate.group(1)}{ext}"
        # the plate number decides which grams are read from a file, so "Benchy Plate 3" keeps it: name1_plate_3
        key = logic._file_key(base, True) or base.strip()
        number = logic.plate_from_name(base)
        label = self._seen.setdefault(key, f"name{len(self._seen) + 1}")
        return f"{folder}{label}{f'_plate_{number}' if number else ''}{ext}"


class Tags:
    """RFID ids as tag1, tag2 …; empty and all zero ids as "none"."""

    def __init__(self) -> None:
        self._seen: dict[str, str] = {}

    def __call__(self, *values: Any) -> str:
        tag = logic.rfid_id(*values)
        return "none" if tag is None else self._seen.setdefault(tag, f"tag{len(self._seen) + 1}")


def _num(value: Any) -> float | None:
    n = None if isinstance(value, bool) else logic.num(value)
    return n if n is not None and math.isfinite(n) else None


def _text(value: Any, limit: int = 60) -> str | None:
    return value[:limit] if isinstance(value, str) else None


def _id(value: Any) -> str | None:
    return value if pictures.valid_id(value) else None


def _slot(value: Any) -> str | None:
    return value if isinstance(value, str) and _SLOT.fullmatch(value) else None


def _by_slot(value: Any) -> dict[str, float | None]:
    return {k: _num(v) for k, v in (value or {}).items() if _slot(k)}


def _slots(value: Any) -> list[str]:
    return [s for s in value or [] if _slot(s)]


def _iso(ts: Any, spec: str = "milliseconds") -> str | None:
    n = _num(ts)
    return None if n is None else datetime.fromtimestamp(n, timezone.utc).isoformat(timespec=spec)


def _plain(value: Any) -> str | None:
    """A state that cannot carry private text: a number, a time (as UTC), a short lower case word; else "other"."""
    if value is None:
        return None
    s = str(value)
    if _NUMBER.fullmatch(s) or _WORD.fullmatch(s):
        return s
    if _DATE.match(s) and (when := dt_util.parse_datetime(s)):
        return (when.astimezone(timezone.utc) if when.tzinfo else when).isoformat()
    return "other"


def _tray_name(value: Any) -> str:
    """Names of Bambu and generic filaments; anything else was typed by the user."""
    s = str(value)
    return s[:40] if s.startswith(("Bambu", "Generic")) or s in ("Empty", "none", "unknown", "unavailable") else "other"


def _state_value(role: str, value: Any, names: Names) -> str | None:
    if role in NAMED_ROLES:
        return names(value)
    if role == const.ROLE_ACTIVE_TRAY and value is not None:
        return _tray_name(value)
    return _plain(value)


def _device(device: dr.DeviceEntry | None) -> dict[str, str | None] | None:
    if device is None:
        return None
    return {k: _text(getattr(device, k), 40) for k in ("model", "sw_version", "hw_version")}


def _printer(hass: HomeAssistant, mgr: Any) -> dict[str, Any]:
    ent_reg, dev_reg = er.async_get(hass), dr.async_get(hass)

    def device(entity_id: str | None) -> dr.DeviceEntry | None:
        entry = ent_reg.async_get(entity_id) if entity_id else None
        return dev_reg.async_get(entry.device_id) if entry and entry.device_id else None

    ams = {d.id: d for slot, e in mgr.trays.items() if not slot.startswith(const.EXT) and (d := device(e))}
    return {
        **(_device(device(mgr.entities.get(const.ROLE_STATUS))) or {}),
        "ams_count": len(ams),
        "ams": [_device(d) for d in ams.values()],
        "rack": mgr.rack,
        "multi_ams": mgr.multi_ams,
        "slots": _slots(mgr.slots),
        "card_model": mgr.model,
        "units": [{"type": u["type"], "slots": _slots(u["slots"]), "humidity": bool(u["humidity"])} for u in mgr.units],
        "printers": len(mgr.inv.printers()),
    }


def _options(hass: HomeAssistant, mgr: Any, folder: dict[str, Any]) -> dict[str, Any]:
    options = mgr.options
    out: dict[str, Any] = {k: options[k] for k in PLAIN_OPTIONS if isinstance(options.get(k), (bool, int, float))}
    for key in ENTITY_OPTIONS:
        state = hass.states.get(options[key]) if options.get(key) else None
        value = None
        if state is not None:
            value = state.state if state.state in NO_STATE or _NUMBER.fullmatch(state.state) else "other"
        unit = state.attributes.get("unit_of_measurement") if state else None
        out[key] = {"set": bool(options.get(key)), "state": value, "unit": _text(unit, 12)}
    out[const.CONF_NOTIFY_TARGETS] = len(options.get(const.CONF_NOTIFY_TARGETS) or [])
    by_kind = options.get(const.CONF_NOTIFY_BY_KIND) or {}
    out[const.CONF_NOTIFY_BY_KIND] = {k: len(by_kind[k]) for k in const.NOTIFY_KINDS if by_kind.get(k)}
    kinds = logic.notify_kinds(options)
    out[const.CONF_NOTIFY_KINDS] = [k for k in const.NOTIFY_KINDS if k in kinds]
    texts = options.get(const.CONF_NOTIFY_TEXTS) or {}
    # which own texts are set, never what they say
    out[const.CONF_NOTIFY_TEXTS] = [f"{k}_{f}" for k in const.NOTIFY_TEXT_VALUES for f in ("title", "text") if texts.get(f"{k}_{f}")]
    out[const.CONF_3MF_DIR] = folder
    return out


async def _gcode_folder(hass: HomeAssistant, mgr: Any, names: Names) -> dict[str, Any]:
    folder = mgr.gcode_dir
    if not folder:
        return {"set": False}
    exists = await hass.async_add_executor_job(os.path.isdir, folder)
    files = await hass.async_add_executor_job(mgr._scan_3mf, folder)
    return {"set": True, "exists": exists, "files": len(files), "newest": [names(n) for n, _mtime in files[:20]]}


def _entities(hass: HomeAssistant, mgr: Any, names: Names) -> dict[str, Any]:
    ids = {**mgr.display, **mgr.entities, **mgr.alerts}
    out: dict[str, Any] = {}
    for role in ROLES:
        state = hass.states.get(ids[role]) if ids.get(role) else None
        out[role] = {"found": state is not None}
        if state is not None:
            out[role].update(
                {
                    "state": _state_value(role, state.state, names),
                    "last_changed": state.last_changed.astimezone(timezone.utc).isoformat(),
                    "attributes": logic.trace_attrs(role, state.attributes),
                }
            )
    for role in (*const.CONTROL_ROLES, *const.ALERT_ROLES):  # never attributes: print_error holds the error text
        state = hass.states.get(ids[role]) if ids.get(role) else None
        out[role] = {"found": state is not None}
        if state is not None:
            out[role]["state"] = _plain(state.state)
    for role in const.PICTURE_ROLES:  # never attributes: they hold access tokens
        state = hass.states.get(ids[role]) if ids.get(role) else None
        out[role] = {"found": state is not None, "usable": state is not None and state.state not in NO_STATE}
    return out


def _trays(hass: HomeAssistant, mgr: Any, tags: Tags) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for slot in _slots(mgr.slots):
        state = hass.states.get(mgr.trays[slot])
        a = state.attributes if state else {}
        kind = str(a.get("type") or "")
        out[slot] = {
            "found": state is not None,
            "type": kind if re.fullmatch(r"[A-Za-z0-9+ \-]{0,16}", kind) else "other",
            "name": _tray_name(state.state) if state else None,
            "color": logic.hex_color(a.get("color")),
            "remain": _num(a.get("remain")),
            "empty": bool(a.get("empty")),
            "active": bool(a.get("active")),
            "tag": tags(a.get("tray_uuid"), a.get("tag_uid")),
            "mismatch": slot in mgr.mismatch,
            "spool": _id(mgr.data["slots"].get(slot)),
        }
    return out


def _job_fields(job: dict, names: Names) -> dict[str, Any]:
    """The allowlisted fields of a job, of its `stale` values or of `last_job`; only those present."""
    readers = {
        "started": _iso,
        "seen": _iso,
        "progress": _num,
        "total": _num,
        "weights": _by_slot,
        "seg": _by_slot,
        "mapping": lambda v: logic.trace_attrs(const.ROLE_TASK, {"ams_mapping": v or []})["ams_mapping"],
        "active": _slots,
        "short": _slots,
        "swaps": lambda v: [
            {"slot": _slot(s.get("slot")), "progress": _num(s.get("progress")), "old": _id(s.get("old")), "new": _id(s.get("new"))}
            for s in v or []
        ],
        "name": names,
        "prev_name": names,
        "gcode": names,
        "gap": bool,
        "went": bool,
        "checked": bool,
        "from_stale": bool,
        "last": bool,
        "pic": bool,
    }
    out = {k: read(job[k]) for k, read in readers.items() if k in job}
    out.setdefault("pic", False)
    if isinstance(job.get("stale"), dict):
        out["stale"] = _job_fields(job["stale"], names)
        out["stale"].pop("pic")
    return out


def _job(job: dict | None, names: Names) -> dict[str, Any] | None:
    return None if job is None else _job_fields(job, names)


def _last_job(job: dict | None, names: Names) -> dict[str, Any]:
    out = _job_fields(job or {}, names)
    out.pop("pic")
    return out


def _print(rec: dict, names: Names) -> dict[str, Any]:
    source = rec.get("source")
    parts = []
    for p in rec.get("parts") or []:
        part = {"slot": _slot(p.get("slot")), "spool_id": _id(p.get("spool_id")), "grams": _num(p.get("grams"))}
        if "taken" in p:
            part["taken"] = _num(p["taken"])
        parts.append(part)
    return {
        "id": _id(rec.get("id")),
        "name": names(rec.get("name")),
        "started": _iso(rec.get("started")),
        "ended": _iso(rec.get("ended")),
        "state": _plain(rec.get("state")),
        "factor": _num(rec.get("factor")),
        "total_g": _num(rec.get("total_g")),
        "unassigned_g": _num(rec.get("unassigned_g")),
        "parts": parts,
        "missing": bool(rec.get("missing")),
        "active": _slots(rec.get("active")),
        "edited": bool(rec.get("edited")),
        "reverted": bool(rec.get("reverted")),
        "source": {"file": names(source.get("file")), "plate": _num(source.get("plate")), "auto": bool(source.get("auto"))} if source else None,
        "picture": bool(rec.get("pic")),
        "project": bool(rec.get("project")),
    }


def _spools(mgr: Any) -> list[dict[str, Any]]:
    others = [m for m in mgr.inv.printers() if m is not mgr]
    out = []
    for sp in [s for s in mgr.data["spools"].values() if logic.is_active(s)][:MAX_SPOOLS]:
        weighed = sp.get("weighed")
        row = {
            "id": _id(sp.get("id")),
            **{k: _text(sp.get(k)) for k in ("code", "brand", "material", "product", "color_name", "color", "finish", "colors")},
            **{k: _num(sp.get(k)) for k in ("net_g", "remaining_g", "tare_g", "low_g")},
            "estimate": bool(sp.get("estimate")),
            "empty": bool(sp.get("empty")),
            "weighed": weighed if isinstance(weighed, str) and _DATE.fullmatch(weighed) else bool(weighed),
            "has_price": sp.get("price") not in (None, ""),
            "has_note": bool(sp.get("note")),
            "has_location": bool(sp.get("location")),
            "has_tag": bool(sp.get("ams_tag")),
            "slot": mgr.slot_of(sp.get("id")),
        }
        for n, other in enumerate(others, start=1):
            if slot := other.slot_of(sp.get("id")):
                row["slot"], row["printer"] = slot, f"printer{n}"
        out.append(row)
    return out


def _shopping(shop: dict) -> dict[str, int]:
    """Counts only: the names of the items are the user's own text."""
    items = shop.get("items") or []
    return {"items": len(items), "ordered": sum(1 for i in items if i.get("ordered")), "hidden": len(shop.get("hidden") or [])}


def _counts(mgr: Any) -> dict[str, Any]:
    data = mgr.data
    notices: dict[str, int] = {}
    for key in data.get("notices") or {}:
        kind = "slot" if key in mgr.trays else "past" if key.startswith("past_") else logic.notice_kind(key) or "other"
        notices[kind] = notices.get(kind, 0) + 1
    return {
        "archived_spools": sum(1 for s in data["spools"].values() if s.get("archived")),
        "tares": len(data.get("tares") or {}),
        "own_brands": len(data.get("brands") or {}),
        "own_materials": len(data.get("materials") or {}),
        "templates": len(data.get("templates") or {}),
        "projects": len(data.get("projects") or {}),
        "shopping": _shopping(data.get("shop") or {}),
        "ratings": len(data.get("ratings") or {}),  # never the notes
        "maintenance": len(data.get("maint") or {}),
        "plates": sum(1 for t in (data.get("maint") or {}).values() if t.get("kind") == "plate"),
        "notices": notices,
    }


def _ams_hum(mgr: Any) -> dict[str, dict[str, Any]]:
    """Humidity settings per AMS unit, never the entity ids. own_sensor: the sensor of the AMS itself is used."""
    return {
        unit: {"set": row["set"], "own_sensor": bool(row["own"]) and not row["chosen"], "max": row["max"]}
        for unit, row in mgr.ams_humidity().items()
    }


def _pause_plan(mgr: Any) -> dict[str, Any] | None:
    """The planned pauses of the running print as counts, never the file they came from."""
    plan = mgr._plan
    if plan is None:
        return None
    soon = (mgr.data["job"] or {}).get("soon") or {}
    return {
        **{k: plan[k] for k in ("found", "src", "sure", "tries")},
        "stops": len(plan["stops"]),
        "told": len(soon.get("told") or []),
        "plate": plan.get("plate"),
    }


def _trace(mgr: Any, names: Names) -> list[dict[str, Any]]:
    out = []
    for item in list(mgr.trace):
        role = item["role"]
        row = {"time": _iso(item["time"]), "role": role, "state": _state_value(role, item["state"], names)}
        if role == "job":
            if "late" in item:
                row["late"], row["name"] = item["late"], names(item.get("name"))
        else:
            row["attributes"] = item["attributes"]  # already reduced by logic.trace_attrs
        out.append(row)
    return out


def _secrets(hass: HomeAssistant, entry: ConfigEntry) -> tuple[set[str], set[str]]:
    """(serial numbers, names of printers) that must not show up anywhere."""
    serials: set[str] = set()
    names: set[str] = set()
    models: set[str] = {"bambu lab"}
    dev_reg = dr.async_get(hass)
    entries = hass.config_entries.async_entries(const.BAMBU_DOMAIN) + hass.config_entries.async_entries(const.DOMAIN)
    for item in entries:
        serials.update(str(v) for v in (item.data.get("serial"), item.unique_id) if v)
        names.update(str(v) for v in (item.title, item.data.get(const.CONF_PRINTER_NAME)) if v)
        if item.domain != const.BAMBU_DOMAIN:
            continue
        for device in dr.async_entries_for_config_entry(dev_reg, item.entry_id):
            serials.update(str(i[1]) for i in device.identifiers if i[0] == const.BAMBU_DOMAIN)
            names.update(v for v in (device.name, device.name_by_user) if v)
            if device.model:
                models.update((device.model.lower(), f"{device.manufacturer or 'Bambu Lab'} {device.model}".lower()))
    mgr = getattr(entry, "runtime_data", None)
    if mgr is not None:
        names.update(m.printer_name for m in mgr.inv.printers())
    # a printer that was never named is called by its model, which is not private and is part of the file
    return serials, {n for n in names if n.strip().lower() not in models}


def _pattern(words: set[str]) -> re.Pattern | None:
    words = {w.strip() for w in words if len(w.strip()) >= 4}
    return re.compile("|".join(re.escape(w) for w in sorted(words, key=len, reverse=True)), re.I) if words else None


def _scrub(value: Any, everything: re.Pattern | None, serials: re.Pattern | None) -> Any:
    """The result made JSON safe, with serial numbers and names replaced. Keys such as "spools" are ours:
    only serial numbers are looked for in them."""
    if isinstance(value, dict):
        out = {}
        for k, v in value.items():
            key = str(k)
            ours = _PLAIN_KEY.fullmatch(key) or logic.is_weight_key(key)
            out[_scrub(key, serials if ours else everything, serials)] = _scrub(v, everything, serials)
        return out
    if isinstance(value, (list, tuple, set, frozenset)):
        return [_scrub(v, everything, serials) for v in value]
    if isinstance(value, str):
        return everything.sub(REDACTED, value) if everything else value
    if isinstance(value, float):
        return value if math.isfinite(value) else None
    if value is None or isinstance(value, int):
        return value
    if isinstance(value, datetime):
        return value.astimezone(timezone.utc).isoformat()
    return type(value).__name__


def _safe(build: Any, *args: Any) -> Any:
    """One section; a broken one says only what kind of error it was (a message may hold private text)."""
    try:
        return build(*args)
    except Exception as err:  # noqa: BLE001
        return {"error": type(err).__name__}


async def _version(hass: HomeAssistant, domain: str) -> str | None:
    try:
        return str((await async_get_integration(hass, domain)).version)
    except Exception:  # noqa: BLE001 - not installed
        return None


async def async_get_config_entry_diagnostics(hass: HomeAssistant, entry: ConfigEntry) -> dict[str, Any]:
    mgr = getattr(entry, "runtime_data", None)
    names, tags = Names(), Tags()
    try:
        folder = await _gcode_folder(hass, mgr, names)
    except Exception as err:  # noqa: BLE001
        folder = {"error": type(err).__name__}
    result = {
        "versions": {
            "integration": await _version(hass, const.DOMAIN),
            "ha_bambulab": await _version(hass, const.BAMBU_DOMAIN) if const.BAMBU_DOMAIN in hass.config.components else None,
            "language": hass.config.language,
            "currency": hass.config.currency,
        },
        "printer": _safe(_printer, hass, mgr),
        "options": _safe(_options, hass, mgr, folder),
        "entities": _safe(_entities, hass, mgr, names),
        "trays": _safe(_trays, hass, mgr, tags),
        "job": _safe(lambda: _job(mgr.data["job"], names)),
        "last_job": _safe(lambda: _last_job(mgr.data.get("last_job"), names)),
        "prints": _safe(lambda: [_print(r, names) for r in mgr.data["prints"][:MAX_PRINTS]]),
        "spools": _safe(_spools, mgr),
        "counts": _safe(_counts, mgr),
        "ams_hum": _safe(_ams_hum, mgr),
        "pause_plan": _safe(_pause_plan, mgr),
        "trace": _safe(_trace, mgr, names),
    }
    try:
        serials, printer_names = _secrets(hass, entry)
        everything, serial_pattern = _pattern(serials | printer_names), _pattern(serials)
    except Exception as err:  # noqa: BLE001 - without the last check nothing is given out
        return {"error": type(err).__name__}
    return _scrub(result, everything, serial_pattern)
