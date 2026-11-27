"""Inventory, print tracking and notifications."""

from __future__ import annotations

from copy import deepcopy
import logging
import re
import time
from typing import Any
import uuid

from homeassistant.components import persistent_notification
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import Event, EventStateChangedData, HomeAssistant, State, callback
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.event import async_track_state_change_event, async_track_time_change
from homeassistant.util import dt as dt_util
from homeassistant.helpers.storage import Store
from homeassistant.util import slugify

from . import logic
from .const import (
    BAMBU_DOMAIN,
    BRANDS,
    CONF_AUTO_ASSIGN,
    CONF_CHECK_PRINT,
    CONF_COUNT_FAILED,
    CONF_ENERGY_PRICE,
    CONF_ENERGY_SENSOR,
    CONF_ENTITIES,
    CONF_LOW_THRESHOLD,
    CONF_NOTIFY_TARGETS,
    CONF_PERSISTENT,
    CONF_PRINTER_POWER,
    DEFAULT_AUTO_ASSIGN,
    DEFAULT_CHECK_PRINT,
    DEFAULT_COUNT_FAILED,
    DEFAULT_ENERGY_PRICE,
    DEFAULT_LOW_THRESHOLD,
    DEFAULT_PERSISTENT,
    DEFAULT_PRINTER_POWER,
    DISPLAY_ROLES,
    DOMAIN,
    DONE_STATES,
    EXT,
    FINISHES,
    MATERIAL_GROUPS,
    MATERIALS,
    ROLE_ACTIVE_TRAY,
    ROLE_PROGRESS,
    ROLE_STATUS,
    ROLE_TASK,
    ROLE_WEIGHT,
    RUNNING_STATES,
    SIGNAL_UPDATE,
    STORAGE_KEY,
    STORAGE_VERSION,
    TRAY_PREFIX,
    UNASSIGNED,
)
from .discovery import rack_number

TAG_PREFIX = "bfo-"
TAG_ACTION = "BFO"
TAG_MAX_ACTIONS = 6
from .messages import slot_label, text

_LOGGER = logging.getLogger(__name__)

MAX_PRINTS = 300
# 2: spool codes contain the brand abbreviation
CODES_VERSION = 2
EVENT_PRINT_RECORDED = f"{DOMAIN}_print_recorded"
EVENT_LOW = f"{DOMAIN}_low_filament"
EVENT_NOT_ENOUGH = f"{DOMAIN}_not_enough_filament"

SPOOL_FIELDS = {
    "code": str,
    "brand": str,
    "material": str,
    "color_name": str,
    "color": str,
    "finish": str,
    "net_g": float,
    "remaining_g": float,
    "tare_g": float,
    "price": float,
    "location": str,
    "low_g": float,
    "note": str,
    "estimate": bool,
    "empty": bool,
    "archived": bool,
}


def _empty_data() -> dict[str, Any]:
    return {
        "spools": {},
        "slots": {},
        "prints": [],
        "tares": {},
        "low_notified": [],
        "notices": {},
        "job": None,
        "unassigned_g": 0.0,
        "print_count": 0,
        "brands": {},
        "materials": {},
        "codes_v": CODES_VERSION,
        "months": {},
    }


def _usable(state: State | None) -> bool:
    return state is not None and state.state not in (STATE_UNAVAILABLE, STATE_UNKNOWN)


class FilamentManager:
    """Holds the inventory and turns printer events into grams per spool."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        self.hass = hass
        self.entry = entry
        self._store: Store = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self.data: dict[str, Any] = _empty_data()
        self.mismatch: dict[str, dict] = {}
        self._unsubs: list = []
        entities: dict[str, str] = dict(entry.data.get(CONF_ENTITIES, {}))
        self.display = {k: v for k, v in entities.items() if k in DISPLAY_ROLES and v}
        self.entities = {
            k: v for k, v in entities.items() if not k.startswith(TRAY_PREFIX) and k not in DISPLAY_ROLES and v
        }
        self.trays: dict[str, str] = {
            k[len(TRAY_PREFIX):]: v for k, v in entities.items() if k.startswith(TRAY_PREFIX) and v
        }
        self.rack: int | None = None  # AMS number of a rack AMS (AMS 3H, AMS 3P), set on setup

    # ------------------------------------------------------------ setup

    @property
    def options(self) -> dict[str, Any]:
        return self.entry.options

    @property
    def threshold(self) -> float:
        return float(self.options.get(CONF_LOW_THRESHOLD, DEFAULT_LOW_THRESHOLD))

    @property
    def language(self) -> str:
        return self.hass.config.language or "en"

    @property
    def printer_name(self) -> str:
        """Name shown on the card: the printer's own name, not its serial number."""
        name = str(self.entry.data.get("printer_name") or "").strip()
        if name and not re.fullmatch(r"[0-9A-F]{10,}", name, re.I):
            return name
        ent_reg, dev_reg = er.async_get(self.hass), dr.async_get(self.hass)
        for entity_id in self.entities.values():
            entry = ent_reg.async_get(entity_id) if entity_id else None
            device = dev_reg.async_get(entry.device_id) if entry and entry.device_id else None
            if device is None:
                continue
            if device.name_by_user:
                return device.name_by_user
            if device.model:
                maker = device.manufacturer or "Bambu Lab"
                return device.model if device.model.startswith(maker) else f"{maker} {device.model}"
        return name or "Bambu Lab"

    @property
    def currency(self) -> str:
        return self.hass.config.currency or "EUR"

    @property
    def energy_price(self) -> float:
        return float(self.options.get(CONF_ENERGY_PRICE, DEFAULT_ENERGY_PRICE) or 0)

    @property
    def printer_power(self) -> float:
        return float(self.options.get(CONF_PRINTER_POWER, DEFAULT_PRINTER_POWER) or 0)

    def _energy_reading(self) -> float | None:
        """Energy meter of the printer's plug in kWh, when one is set in the options."""
        entity_id = self.options.get(CONF_ENERGY_SENSOR)
        state = self.hass.states.get(entity_id) if entity_id else None
        if not _usable(state):
            return None
        return logic.to_kwh(state.state, state.attributes.get("unit_of_measurement"))

    def _remaining_hours(self) -> float | None:
        entity_id = self.display.get("remaining_time")
        state = self.hass.states.get(entity_id) if entity_id else None
        if not _usable(state):
            return None
        return logic.to_hours(state.state, state.attributes.get("unit_of_measurement"))

    def _cost(self, material: float, kwh: float, source: str, guessed: bool) -> dict[str, Any]:
        energy = kwh * self.energy_price
        return {
            "material": round(material, 2),
            "energy": round(energy, 2),
            "kwh": round(kwh, 3),
            "total": round(material + energy, 2),
            "energy_source": source,
            "price_guessed": guessed,
            "currency": self.currency,
        }

    def job_cost(self) -> dict[str, Any] | None:
        """Expected cost of the running print: all its filament plus the energy until it ends."""
        job = self.data["job"]
        if job is None:
            return None
        split = logic.split_print(job.get("total"), job.get("weights") or {}, job.get("mapping"), job.get("active"), 1.0, self.trays, self.rack)
        pairs = [(None if slot == UNASSIGNED else self.spool_in_slot(slot), g) for slot, g in split.items()]
        material, guessed, _each = logic.material_cost(pairs, self.spools())
        _used, kwh, source = logic.energy_use(
            job.get("started") or time.time(),
            time.time(),
            self.printer_power,
            job.get("energy_start"),
            self._energy_reading(),
            self._remaining_hours(),
        )
        return self._cost(material, kwh, source, guessed)

    @property
    def slots(self) -> list[str]:
        """Slots in display order: AMS 1 trays, other AMS units, external spools."""
        def order(s: str) -> tuple:
            if s.startswith(EXT):
                return (9, s)
            if "-" in s:
                a, t = s.split("-", 1)
                return (int(a), int(t))
            return (1, int(s)) if s.isdigit() else (8, s)

        return sorted(self.trays, key=order)

    async def async_load(self) -> None:
        stored = await self._store.async_load()
        data = _empty_data()
        if isinstance(stored, dict):
            data.update(stored)
            if "codes_v" not in stored:  # stored by 0.3 or older
                data["codes_v"] = 1
        self.data = data
        if self.data["codes_v"] < CODES_VERSION:
            self._migrate_codes()
        if isinstance(stored, dict) and "months" not in stored:  # monthly totals came in 0.5
            for record in self.data["prints"]:
                if not record.get("reverted") and record.get("ended"):
                    logic.add_to_month(self.data["months"], self._month(record["ended"]), record)

    @staticmethod
    def _month(ts: float | None = None) -> str:
        when = dt_util.utc_from_timestamp(ts) if ts else dt_util.utcnow()
        return dt_util.as_local(when).strftime("%Y-%m")

    def month_stats(self, count: int = 12) -> list[dict[str, Any]]:
        """Monthly filament use and cost, newest first, the current month always included."""
        months = dict(self.data["months"])
        months.setdefault(self._month(), {"grams": 0.0, "prints": 0, "cost": 0.0, "material": 0.0, "energy": 0.0, "kwh": 0.0})
        return [{"month": k, **months[k]} for k in sorted(months, reverse=True)[:count]]

    def _migrate_codes(self) -> None:
        """Codes made by 0.3 and older get the brand: 'A-CIE' -> 'A-CIE-ALZ'. Old codes keep working."""
        renamed: dict[str, str] = {}
        for spool, code in logic.migrate_codes(list(self.data["spools"].values()), self.data["brands"]):
            old = spool["code"]
            spool["old_codes"] = [c for c in spool.get("old_codes", []) if c != old] + [old]
            spool["code"] = code
            renamed[spool["id"]] = code
        for record in self.data["prints"]:
            for part in record.get("parts", []):
                if part.get("spool_id") in renamed:
                    part["code"] = renamed[part["spool_id"]]
        self.data["codes_v"] = CODES_VERSION
        if renamed:
            _LOGGER.info("Added the brand to %s spool codes", len(renamed))
        self._save()

    async def async_start(self) -> None:
        self.rack = rack_number(self.hass, self.trays)
        watched = [e for e in self.entities.values() if e] + list(self.trays.values())
        self._unsubs.append(async_track_state_change_event(self.hass, watched, self._on_change))
        # a new month starts the monthly sensors from zero
        self._unsubs.append(async_track_time_change(self.hass, self._on_midnight, hour=0, minute=0, second=5))
        # NFC/QR spool labels: a scan asks on the phone which slot the spool went into
        self._unsubs.append(self.hass.bus.async_listen("tag_scanned", self._on_tag))
        self._unsubs.append(self.hass.bus.async_listen("mobile_app_notification_action", self._on_tag_action))
        # catch up with what happened while Home Assistant was off
        status = self.hass.states.get(self.entities.get(ROLE_STATUS, ""))
        if _usable(status):
            state = status.state.lower()
            if state in RUNNING_STATES and self.data["job"] is None:
                self._start_job()
            elif state in DONE_STATES and self.data["job"] is not None:
                await self._finish_job(state)
        for slot in self.slots:
            self._check_tray(slot, notify=False)
        self._update()

    @callback
    def _on_midnight(self, _now: Any) -> None:
        self._update()

    async def async_unload(self) -> None:
        for unsub in self._unsubs:
            unsub()
        self._unsubs.clear()
        await self._store.async_save(self.data)

    def _save(self) -> None:
        self._store.async_delay_save(lambda: self.data, 1)

    @callback
    def _update(self) -> None:
        async_dispatcher_send(self.hass, SIGNAL_UPDATE)

    # ------------------------------------------------------------ state changes

    async def _on_change(self, event: Event[EventStateChangedData]) -> None:
        entity_id = event.data["entity_id"]
        new: State | None = event.data["new_state"]
        old: State | None = event.data["old_state"]
        role = next((r for r, e in self.entities.items() if e == entity_id), None)

        if role == ROLE_STATUS:
            await self._on_status(old, new)
        elif role in (ROLE_WEIGHT, ROLE_PROGRESS, ROLE_TASK, ROLE_ACTIVE_TRAY):
            self._snapshot()
        slot = next((s for s, e in self.trays.items() if e == entity_id), None)
        if slot is not None:
            if self.data["job"] is not None:
                self._snapshot()
            if not (_usable(old) and _usable(new) and old.state == new.state and old.attributes == new.attributes):
                self._check_tray(slot, notify=True)
                self._update()

    async def _on_status(self, old: State | None, new: State | None) -> None:
        if not _usable(new):
            return
        state = new.state.lower()
        if state in RUNNING_STATES:
            if self.data["job"] is None:
                self._start_job()
            self._snapshot()
        elif state in DONE_STATES and self.data["job"] is not None:
            await self._finish_job(state)
        elif state == "idle" and self.data["job"] is not None and _usable(old) and old.state.lower() in RUNNING_STATES:
            # stopped without passing through finish/failed: count what was printed
            await self._finish_job("failed")

    def _start_job(self) -> None:
        self.data["job"] = {
            "started": time.time(),
            "name": None,
            "total": 0.0,
            "weights": {},
            "mapping": [],
            "progress": 0.0,
            "active": [],
            "swaps": [],
            "energy_start": self._energy_reading(),
        }
        self._snapshot()
        self._save()
        self._update()

    def _state(self, role: str) -> State | None:
        entity_id = self.entities.get(role)
        return self.hass.states.get(entity_id) if entity_id else None

    def _snapshot(self) -> None:
        """Keep the last useful values of the running job; they are often reset at the end."""
        job = self.data["job"]
        if job is None:
            return
        changed = False
        weight = self._state(ROLE_WEIGHT)
        if _usable(weight):
            total = logic.num(weight.state) or 0.0
            breakdown = logic.weights_by_slot(dict(weight.attributes))
            if total > 0 and total != job["total"]:
                job["total"], changed = total, True
            if breakdown and breakdown != job["weights"]:
                job["weights"], changed = breakdown, True
        progress = self._state(ROLE_PROGRESS)
        if _usable(progress):
            p = logic.num(progress.state)
            if p is not None and p > job["progress"]:
                job["progress"], changed = min(100.0, p), True
        task = self._state(ROLE_TASK)
        if _usable(task):
            if task.state and task.state != job["name"]:
                job["name"], changed = task.state, True
            mapping = task.attributes.get("ams_mapping")
            if isinstance(mapping, list) and mapping and mapping != job["mapping"]:
                job["mapping"], changed = list(mapping), True
        active = set(job["active"])
        for slot, entity_id in self.trays.items():
            st = self.hass.states.get(entity_id)
            if _usable(st) and st.attributes.get("active") is True:
                active.add(slot)
        tray = self._state(ROLE_ACTIVE_TRAY)
        if _usable(tray) and tray.state != "none":
            ams, idx = logic.num(tray.attributes.get("ams_index")), logic.num(tray.attributes.get("tray_index"))
            if ams is not None:
                s = logic.slot_from_unit(ams, idx, self.trays, self.rack)
                if s in self.trays:
                    active.add(s)
        if active != set(job["active"]):
            job["active"], changed = sorted(active), True
        if not job.get("checked") and job["total"] > 0 and self._check_enough(job):
            changed = True
        if changed:
            self._save()
            self._update()

    def _check_enough(self, job: dict) -> bool:
        """At the start of a print: warn when a spool has less filament than the print needs."""
        split = logic.split_print(job.get("total"), job.get("weights") or {}, job.get("mapping"), job.get("active"), 1.0, self.trays, self.rack)
        if not split or set(split) == {UNASSIGNED}:
            return False  # not known yet which slots print
        job["checked"] = True
        remaining = {}
        for slot in split:
            spool = self.spool_in_slot(slot) if slot != UNASSIGNED else None
            remaining[slot] = logic.num(spool.get("remaining_g")) if spool else None
        short = logic.shortfalls(split, remaining)
        if not short:
            return True
        lang = self.language
        lines = [
            text(
                lang,
                "short_line",
                slot=slot_label(lang, slot),
                spool=_spool_name(self.spool_in_slot(slot)),
                need=_g(need),
                left=_g(left),
                miss=_g(need - left),
            )
            for slot, need, left in short
        ]
        self.hass.bus.async_fire(
            EVENT_NOT_ENOUGH,
            {"job": job.get("name"), "slots": [{"slot": s, "needed_g": n, "left_g": l} for s, n, l in short]},
        )
        if self.options.get(CONF_CHECK_PRINT, DEFAULT_CHECK_PRINT):
            self._notify(
                "not_enough",
                text(lang, "short_title"),
                text(lang, "short_body", job=job.get("name") or "?") + "\n" + "\n".join(lines),
            )
        return True

    async def _finish_job(self, final_state: str) -> None:
        self._snapshot()
        job = self.data["job"]
        self.data["job"] = None
        if job is None:
            return
        if final_state == "finish":
            factor = 1.0
        elif self.options.get(CONF_COUNT_FAILED, DEFAULT_COUNT_FAILED):
            factor = max(0.0, min(1.0, (job.get("progress") or 0) / 100))
        else:
            factor = 0.0
        split = logic.split_print(job.get("total"), job.get("weights") or {}, job.get("mapping"), job.get("active"), factor, self.trays, self.rack)
        record = self._apply_usage(split, job.get("swaps") or [])
        ended = time.time()
        pairs = [(self.data["spools"].get(p["spool_id"]) if p["spool_id"] else None, p["grams"]) for p in record["parts"]]
        if split.get(UNASSIGNED):
            pairs.append((None, split[UNASSIGNED]))
        material, guessed, each = logic.material_cost(pairs, self.spools())
        for part, cost in zip(record["parts"], each):
            part["cost"] = cost
        kwh, _total_kwh, source = logic.energy_use(
            job.get("started") or ended, ended, self.printer_power, job.get("energy_start"), self._energy_reading()
        )
        record["cost"] = self._cost(material, kwh, source, guessed)
        record.update(
            {
                "id": uuid.uuid4().hex[:10],
                "name": job.get("name") or "",
                "started": job.get("started"),
                "ended": ended,
                "state": final_state,
                "factor": round(factor, 3),
                "total_g": round(sum(split.values()), 2),
            }
        )
        if record["total_g"] > 0:
            logic.add_to_month(self.data["months"], self._month(record["ended"]), record)
            self.data["prints"].insert(0, record)
            del self.data["prints"][MAX_PRINTS:]
            self.data["print_count"] += 1
            self.hass.bus.async_fire(EVENT_PRINT_RECORDED, deepcopy(record))
            if record["unassigned_g"] > 0:
                self._notify(
                    "unassigned",
                    text(self.language, "unassigned_title"),
                    text(self.language, "unassigned_body", job=record["name"] or "?", grams=_g(record["unassigned_g"])),
                )
            self._check_low()
        self._save()
        self._update()

    def _apply_usage(self, split: dict[str, float], swaps: list[dict]) -> dict[str, Any]:
        parts: list[dict] = []
        unassigned = 0.0
        for slot, grams in split.items():
            if slot == UNASSIGNED:
                unassigned += grams
                continue
            slot_swaps = [s for s in swaps if s.get("slot") == slot]
            for spool_id, g in logic.split_by_swaps(grams, slot_swaps, self.data["slots"].get(slot)):
                spool = self.data["spools"].get(spool_id) if spool_id else None
                if spool is None:
                    unassigned += g
                    parts.append({"slot": slot, "spool_id": None, "code": None, "grams": g})
                    continue
                before = logic.num(spool.get("remaining_g")) or 0.0
                spool["remaining_g"] = round(max(0.0, before - g), 1)
                parts.append({"slot": slot, "spool_id": spool_id, "code": spool.get("code"), "grams": g})
                if before > 0 and spool["remaining_g"] <= 0:
                    self._notify(
                        f"empty_{spool_id}",
                        text(self.language, "empty_title"),
                        text(self.language, "empty_body", spool=_spool_name(spool), slot=slot_label(self.language, slot)),
                    )
        self.data["unassigned_g"] = round(self.data.get("unassigned_g", 0.0) + unassigned, 2)
        return {"parts": parts, "unassigned_g": round(unassigned, 2)}

    # ------------------------------------------------------------ AMS checks

    def tray_info(self, slot: str) -> dict[str, Any] | None:
        st = self.hass.states.get(self.trays.get(slot, ""))
        if not _usable(st):
            return None
        a = st.attributes
        return {
            "type": a.get("type") or None,
            "color": logic.hex_color(a.get("color")),
            "name": st.state,
            "empty": bool(a.get("empty")),
            "active": bool(a.get("active")),
            "remain": a.get("remain"),
            "color_name": str(a.get("color_name") or "").strip() or None,
            "tag": logic.rfid_id(a.get("tray_uuid"), a.get("tag_uid")),
        }

    def _check_tray(self, slot: str, notify: bool) -> None:
        info = self.tray_info(slot)
        if info is None:
            return
        assigned_id = self.data["slots"].get(slot)
        spool = self.data["spools"].get(assigned_id) if assigned_id else None
        if info["empty"]:
            self.mismatch.pop(slot, None)
            self.data["notices"].pop(slot, None)
            if spool is not None:
                self._set_slot(slot, None)
                self._save()
            return
        if not info["type"]:
            return
        if slot.startswith(EXT) and not info["active"] and spool is None:
            # the external spool setting is often stale, only care while it is used
            self.mismatch.pop(slot, None)
            return
        taken = {sid for s, sid in self.data["slots"].items() if s != slot and sid}
        exact = logic.exact_matches(list(self.data["spools"].values()), info["type"], info["color"], info.get("tag"), taken)
        remembered = spool is not None and (
            (info.get("tag") and spool.get("ams_tag") == info["tag"])
            or (not info.get("tag") and spool.get("ams_color") == info["color"] and spool in exact)
        )
        if remembered or (logic.tray_matches(spool, info["type"], info["color"]) and not (exact and spool not in exact and info.get("tag"))):
            self.mismatch.pop(slot, None)
            self.data["notices"].pop(slot, None)
            return
        cands = logic.candidates(list(self.data["spools"].values()), info["type"], info["color"], taken)
        # spools remembered for exactly this AMS report come first
        cands = exact + [c for c in cands if c not in exact]
        signature = f"{info['type']}|{info['color']}|{assigned_id}"
        color_txt = info["color"] or ""
        if self.options.get(CONF_AUTO_ASSIGN, DEFAULT_AUTO_ASSIGN):
            pick = exact[0] if len(exact) == 1 else logic.pick_auto(cands, info["color"])
            if pick is not None:
                self._set_slot(slot, pick["id"])
                self.mismatch.pop(slot, None)
                self.data["notices"].pop(slot, None)
                self._save()
                if notify:
                    self._notify(
                        f"slot_{slot}",
                        text(self.language, "auto_title"),
                        text(
                            self.language,
                            "auto_body",
                            slot=slot_label(self.language, slot),
                            type=info["type"],
                            color=color_txt,
                            spool=_spool_name(pick),
                            grams=_g(pick.get("remaining_g")),
                        ),
                    )
                return
        # A slot whose spool is simply not entered yet is no problem (e.g. right after installing).
        # It becomes one when the AMS reports something else than the assigned spool, or when a
        # spool is put into the AMS while the integration is running and it is not in stock.
        problem = spool is not None or notify or self.data["notices"].get(slot) == signature
        self.mismatch[slot] = {
            "type": info["type"],
            "color": info["color"],
            "assigned": spool.get("code") if spool else None,
            "candidates": [c.get("code") for c in cands[:5]],
            "problem": bool(problem),
        }
        if notify and self.data["notices"].get(slot) != signature:
            self.data["notices"][slot] = signature
            self._save()
            key = "changed_body" if spool else "unknown_body"
            body = text(
                self.language,
                key,
                slot=slot_label(self.language, slot),
                type=info["type"],
                color=color_txt,
                spool=_spool_name(spool) if spool else "",
            )
            if cands:
                body += " " + text(self.language, "maybe", list=", ".join(_spool_name(c) for c in cands[:3]))
            self._notify(f"slot_{slot}", text(self.language, "unknown_title"), body)

    def _check_low(self) -> None:
        groups = logic.low_groups(list(self.data["spools"].values()), self.threshold)
        keys = [g["key"] for g in groups]
        before = set(self.data.get("low_notified") or [])
        # colours that have run out completely (no active spool) stay quiet
        for g in groups:
            if g["key"] in before:
                continue
            name = " ".join(x for x in (g.get("color_name"), g.get("material")) if x)
            self._notify(
                f"low_{logic.code_key(g['key'])}",
                text(self.language, "low_title"),
                text(self.language, "low_body", name=name, code=g.get("code") or "-", grams=_g(g["total_g"]), limit=_g(g["limit_g"])),
            )
            self.hass.bus.async_fire(EVENT_LOW, deepcopy(g))
        self.data["low_notified"] = keys

    def low(self) -> list[dict]:
        return logic.low_groups(list(self.data["spools"].values()), self.threshold)

    def _notify(self, notice_id: str, title: str, message: str) -> None:
        if self.options.get(CONF_PERSISTENT, DEFAULT_PERSISTENT):
            persistent_notification.async_create(
                self.hass, message, title=title, notification_id=f"{DOMAIN}_{notice_id}"
            )
        for target in self.options.get(CONF_NOTIFY_TARGETS, []) or []:
            service = target.split(".", 1)[-1]
            if not self.hass.services.has_service("notify", service):
                _LOGGER.warning("Notify service notify.%s not found", service)
                continue
            self.hass.async_create_task(
                self.hass.services.async_call(
                    "notify", service, {"title": title, "message": message}, blocking=False
                )
            )

    # ------------------------------------------------------------ NFC / QR labels

    def spool_for_tag(self, tag_id: Any) -> dict | None:
        tag = str(tag_id or "").strip()
        if tag.lower().startswith(TAG_PREFIX):
            return self.data["spools"].get(tag[len(TAG_PREFIX):])
        return self.find(tag) if tag else None

    def tag_slots(self, spool: dict) -> list[str]:
        """Slots to offer for a scanned spool: the AMS reports its material and nothing is assigned, then empty, then the rest."""
        here = self.slot_of(spool["id"])
        base = logic.mat_base(spool.get("material"))

        def rank(slot: str) -> tuple:
            info = self.tray_info(slot) or {}
            free = not self.data["slots"].get(slot)
            same = bool(info.get("type")) and logic.mat_base(info["type"]) == base
            empty = bool(info.get("empty")) or not info.get("type")
            return (not (same and free), not (free and empty), not free, self.slots.index(slot))

        return sorted((s for s in self.slots if s != here), key=rank)

    @callback
    def _on_tag(self, event: Event) -> None:
        spool = self.spool_for_tag(event.data.get("tag_id"))
        if spool is None:
            return
        lang = self.language
        actions = [
            {"action": f"{TAG_ACTION}|{spool['id']}|{slot}", "title": slot_label(lang, slot)}
            for slot in self.tag_slots(spool)[: TAG_MAX_ACTIONS - 1]
        ]
        if self.slot_of(spool["id"]):
            actions.append({"action": f"{TAG_ACTION}|{spool['id']}|-", "title": text(lang, "tag_out")})
        title = text(lang, "tag_title")
        message = text(lang, "tag_body", spool=_spool_name(spool))
        data = {"title": title, "message": message, "data": {"actions": actions, "tag": f"{DOMAIN}_tag"}}
        for service in self._tag_targets(event.data.get("device_id")):
            self.hass.async_create_task(self.hass.services.async_call("notify", service, data, blocking=False))

    def _tag_targets(self, device_id: str | None) -> list[str]:
        """The phone that scanned the tag, otherwise the configured notify targets."""
        if device_id:
            device = dr.async_get(self.hass).async_get(device_id)
            if device is not None:
                service = "mobile_app_" + slugify(device.name_by_user or device.name or "")
                if self.hass.services.has_service("notify", service):
                    return [service]
        out = []
        for target in self.options.get(CONF_NOTIFY_TARGETS, []) or []:
            service = target.split(".", 1)[-1]
            if self.hass.services.has_service("notify", service):
                out.append(service)
        return out

    async def _on_tag_action(self, event: Event) -> None:
        parts = str(event.data.get("action") or "").split("|")
        if len(parts) != 3 or parts[0] != TAG_ACTION:
            return
        spool = self.data["spools"].get(parts[1])
        if spool is None:
            return
        lang = self.language
        if parts[2] == "-":
            slot = self.slot_of(spool["id"])
            if slot:
                self._set_slot(slot, None)
                self._after_inventory_change()
                done = text(lang, "tag_out_done", spool=_spool_name(spool), slot=slot_label(lang, slot))
            else:
                return
        else:
            if parts[2] not in self.slots:
                return
            await self.async_assign(parts[2], spool["id"])
            done = text(lang, "tag_in_done", spool=_spool_name(spool), slot=slot_label(lang, parts[2]))
        _LOGGER.info("%s", done)

    # ------------------------------------------------------------ inventory API

    def spools(self, include_archived: bool = False) -> list[dict]:
        out = [s for s in self.data["spools"].values() if include_archived or not s.get("archived")]
        return sorted(out, key=lambda s: (str(s.get("material")), str(s.get("color_name")), str(s.get("code"))))

    def find(self, ident: str | None) -> dict | None:
        if not ident:
            return None
        if ident in self.data["spools"]:
            return self.data["spools"][ident]
        key = logic.code_key(ident)
        hits = [s for s in self.data["spools"].values() if logic.code_key(s.get("code")) == key]
        hits += [
            s
            for s in self.data["spools"].values()
            if s not in hits and any(logic.code_key(c) == key for c in s.get("old_codes", []))
        ]
        for test in (logic.is_active, lambda s: not s.get("archived"), lambda s: True):
            for s in hits:
                if test(s):
                    return s
        return None

    def _require(self, ident: str | None) -> dict:
        spool = self.find(ident)
        if spool is None:
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="spool_not_found", translation_placeholders={"spool": str(ident)}
            )
        return spool

    def spool_in_slot(self, slot: str) -> dict | None:
        sid = self.data["slots"].get(slot)
        return self.data["spools"].get(sid) if sid else None

    def slot_of(self, spool_id: str) -> str | None:
        return next((s for s, sid in self.data["slots"].items() if sid == spool_id), None)

    def _clean(self, fields: dict[str, Any]) -> dict[str, Any]:
        out: dict[str, Any] = {}
        for key, kind in SPOOL_FIELDS.items():
            if key not in fields:
                continue
            value = fields[key]
            if value is None or value == "":
                out[key] = None if kind is float else ("" if kind is str else False)
            elif kind is float:
                v = logic.num(value)
                if v is None or v < 0:
                    raise ServiceValidationError(
                        translation_domain=DOMAIN, translation_key="bad_number", translation_placeholders={"field": key}
                    )
                out[key] = round(v, 1)
            elif kind is bool:
                out[key] = bool(value)
            else:
                out[key] = str(value).strip()
        if "color" in out and out["color"]:
            out["color"] = logic.hex_color(out["color"]) or "#888888"
        if "finish" in out and out["finish"] not in FINISHES:
            out["finish"] = ""
        return out

    async def async_add_spool(self, fields: dict[str, Any]) -> dict:
        clean = self._clean(fields)
        spool: dict[str, Any] = {
            "id": uuid.uuid4().hex[:12],
            "brand": "",
            "material": "PLA",
            "color_name": "",
            "color": "#888888",
            "finish": "",
            "net_g": 1000.0,
            "tare_g": None,
            "price": None,
            "location": "",
            "low_g": None,
            "note": "",
            "estimate": False,
            "empty": False,
            "archived": False,
            "added_at": time.time(),
        }
        spool.update({k: v for k, v in clean.items() if v is not None or k in ("tare_g", "price", "low_g")})
        if spool.get("remaining_g") is None:
            spool["remaining_g"] = spool["net_g"] or 1000.0
        if fields.get("gross_g") not in (None, ""):
            spool["remaining_g"] = self._net_from_gross(spool, fields["gross_g"], None)
        if not spool.get("code"):
            spool["code"] = logic.next_code(
                spool, list(self.data["spools"].values()), custom=self.data["brands"], mats=self.data["materials"]
            )
        self.data["spools"][spool["id"]] = spool
        if fields.get("slot"):
            self._set_slot(self._valid_slot(fields["slot"]), spool["id"])
        self._after_inventory_change()
        return spool

    async def async_update_spool(self, ident: str, fields: dict[str, Any]) -> dict:
        spool = self._require(ident)
        before = dict(spool)
        clean = self._clean(fields)
        for key in ("net_g", "remaining_g"):
            if key in clean and clean[key] is None:
                clean.pop(key)
        spool.update(clean)
        if fields.get("gross_g") not in (None, ""):
            spool["remaining_g"] = self._net_from_gross(spool, fields["gross_g"], fields.get("tare_g"))
            spool["estimate"] = False
            if spool["remaining_g"] > 0:
                spool["empty"] = False
        brands, mats = self.data["brands"], self.data["materials"]
        old_code = before.get("code") or ""
        old_abbr = logic.brand_abbr(before.get("brand"), brands)
        if "code" in clean and not clean["code"]:
            spool["code"] = logic.next_code(spool, list(self.data["spools"].values()), spool["id"], brands, mats)
        elif (
            old_code
            and logic.code_key(clean.get("code", old_code)) == logic.code_key(old_code)
            and logic.brand_abbr(spool.get("brand"), brands) != old_abbr
            and logic.is_auto_code(old_code, before, old_abbr, mats)
        ):
            # a new brand changes an automatic code: A-ORA -> A-ORA-ALZ
            spool["code"] = logic.next_code(spool, list(self.data["spools"].values()), spool["id"], brands, mats)
        if old_code and spool.get("code") and logic.code_key(spool["code"]) != logic.code_key(old_code):
            # the code printed on a label keeps finding the spool
            keep = [c for c in spool.get("old_codes", []) if logic.code_key(c) not in (logic.code_key(old_code), logic.code_key(spool["code"]))]
            spool["old_codes"] = keep + [old_code]
        if (spool.get("empty") or spool.get("archived")) and self.slot_of(spool["id"]):
            self._set_slot(self.slot_of(spool["id"]), None)
        if "slot" in fields:
            slot = fields["slot"]
            current = self.slot_of(spool["id"])
            if slot in (None, "", "none"):
                if current:
                    self._set_slot(current, None)
            else:
                self._set_slot(self._valid_slot(slot), spool["id"])
        self._after_inventory_change()
        return spool

    async def async_remove_spool(self, ident: str, delete: bool = False) -> None:
        spool = self._require(ident)
        slot = self.slot_of(spool["id"])
        if slot:
            self._set_slot(slot, None)
        if delete:
            self.data["spools"].pop(spool["id"], None)
        else:
            spool["archived"] = True
        self._after_inventory_change()

    async def async_assign(self, slot: str, ident: str | None) -> None:
        slot = self._valid_slot(slot)
        spool = self._require(ident) if ident else None
        self._set_slot(slot, spool["id"] if spool else None)
        if spool:
            self._remember_ams(slot, spool)
        self.data["notices"].pop(slot, None)
        self._check_tray(slot, notify=False)
        self._after_inventory_change()

    def _remember_ams(self, slot: str, spool: dict) -> None:
        """Remember what the AMS reports for this spool, so it is paired exactly next time."""
        info = self.tray_info(slot)
        if not info or info["empty"] or not info["type"]:
            return
        if logic.mat_base(info["type"]) != logic.mat_base(spool.get("material")):
            return
        spool["ams_color"] = info["color"]
        if info.get("tag"):
            for other in self.data["spools"].values():
                if other is not spool and other.get("ams_tag") == info["tag"]:
                    other.pop("ams_tag", None)
            spool["ams_tag"] = info["tag"]

    async def async_set_tare(self, brand: str, grams: float) -> None:
        brand = (brand or "").strip()
        if not brand:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="brand_required")
        self.data["tares"] = {k: v for k, v in self.data["tares"].items() if k.lower() != brand.lower()}
        self.data["tares"][brand] = round(float(grams), 1)
        self._save()
        self._update()

    async def async_import(self, items: list[dict[str, Any]], update_existing: bool = True) -> dict[str, Any]:
        """Add spools from a list (a CSV file read by the card). Spools whose code exists are updated."""
        added = updated = skipped = 0
        errors: list[dict[str, Any]] = []
        for row, item in enumerate(items, 1):
            fields = {k: v for k, v in (item or {}).items() if k in SPOOL_FIELDS}
            for key in ("empty", "archived", "estimate"):
                if key in fields:
                    fields[key] = logic.truthy(fields[key])
            if not any(fields.get(k) for k in ("code", "material", "color_name", "brand")):
                skipped += 1
                continue
            try:
                existing = self.find(str(fields.get("code") or "")) if fields.get("code") else None
                if existing is not None:
                    if not update_existing:
                        skipped += 1
                        continue
                    fields.pop("code", None)
                    await self.async_update_spool(existing["id"], fields)
                    updated += 1
                else:
                    await self.async_add_spool(fields)
                    added += 1
            except ServiceValidationError as err:
                errors.append({"row": row, "error": str(err) or err.translation_key})
        return {"added": added, "updated": updated, "skipped": skipped, "errors": errors}

    async def async_set_brand(self, brand: str, abbreviation: str | None, tare: float | None) -> dict:
        """Add a brand of your own, or change the code abbreviation or empty spool weight of one."""
        name = (brand or "").strip()
        if not name:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="brand_required")
        abbr = logic.valid_abbr(abbreviation) if abbreviation not in (None, "") else logic.brand_abbr(name, self.data["brands"])
        if not abbr:
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="bad_abbr", translation_placeholders={"abbr": str(abbreviation)}
            )
        for other in self.brands():
            if other["name"].lower() != name.lower() and other["abbr"] == abbr:
                raise ServiceValidationError(
                    translation_domain=DOMAIN,
                    translation_key="abbr_taken",
                    translation_placeholders={"abbr": abbr, "brand": other["name"]},
                )
        self.data["brands"] = {k: v for k, v in self.data["brands"].items() if k.lower() != name.lower()}
        self.data["brands"][name] = abbr
        if tare is not None:
            self.data["tares"] = {k: v for k, v in self.data["tares"].items() if k.lower() != name.lower()}
            self.data["tares"][name] = round(float(tare), 1)
        self._save()
        self._update()
        return {"brand": name, "abbreviation": abbr}

    async def async_set_material(self, material: str, prefix: str | None, remove: bool = False) -> dict:
        """Add a material of your own with its code prefix, change the prefix, or remove it."""
        name = (material or "").strip()
        if not name:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="material_required")
        if any(m.lower() == name.lower() for m in MATERIALS):
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="material_builtin", translation_placeholders={"material": name}
            )
        mats = {k: v for k, v in self.data["materials"].items() if k.lower() != name.lower()}
        if remove:
            self.data["materials"] = mats
            self._save()
            self._update()
            return {"material": name, "removed": True}
        taken = logic.builtin_prefixes() | set(mats.values())
        if prefix in (None, ""):
            code = logic.own_material_prefix(name, self.data["materials"]) or logic.material_prefix_auto(name, taken)
        else:
            code = logic.valid_abbr(prefix)
            if not code:
                raise ServiceValidationError(
                    translation_domain=DOMAIN, translation_key="bad_abbr", translation_placeholders={"abbr": str(prefix)}
                )
        if code in taken:
            owner = next((k for k, v in mats.items() if v == code), None) or next(
                (m for m in MATERIALS if logic.code_prefix(m, "") == code), code
            )
            raise ServiceValidationError(
                translation_domain=DOMAIN,
                translation_key="abbr_taken",
                translation_placeholders={"abbr": code, "brand": owner},
            )
        mats[name] = code
        self.data["materials"] = mats
        self._save()
        self._update()
        return {"material": name, "code_prefix": code}

    def materials(self) -> list[dict[str, Any]]:
        """Built-in materials by group and materials of your own, with the start of their codes."""
        out = [
            {"name": m, "prefix": logic.code_prefix(m, ""), "group": group}
            for group, names in MATERIAL_GROUPS.items()
            for m in names
        ]
        out += [{"name": k, "prefix": v, "group": "own"} for k, v in sorted(self.data["materials"].items(), key=lambda x: x[0].lower())]
        out.append({"name": "Other", "prefix": "X", "group": "other"})
        return out

    def brands(self) -> list[dict[str, Any]]:
        """Known brands, brands of your own and brands of spools in stock, with code abbreviation and empty spool weight."""
        names: dict[str, str] = {}
        for name in list(BRANDS) + list(self.data["brands"]) + [str(s.get("brand") or "").strip() for s in self.data["spools"].values()]:
            if name and name.lower() not in names:
                names[name.lower()] = name
        used: dict[str, int] = {}
        for s in self.data["spools"].values():
            if logic.is_active(s) and s.get("brand"):
                used[str(s["brand"]).strip().lower()] = used.get(str(s["brand"]).strip().lower(), 0) + 1
        out = []
        for low, name in names.items():
            tare, src = logic.tare_for({"brand": name}, self.data["tares"])
            out.append(
                {
                    "name": name,
                    "abbr": logic.brand_abbr(name, self.data["brands"]),
                    "tare": tare,
                    "tare_src": src,
                    "known": any(b.lower() == low for b in BRANDS),
                    "own": any(b.lower() == low for b in self.data["brands"]),
                    "spools": used.get(low, 0),
                }
            )
        return sorted(out, key=lambda b: b["name"].lower())

    async def async_add_from_slot(self, slot: str, remaining_g: float | None, brand: str | None) -> dict:
        slot = self._valid_slot(slot)
        info = self.tray_info(slot)
        if not info or info["empty"] or not info["type"]:
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="slot_empty", translation_placeholders={"slot": slot}
            )
        color = info["color"] or "#888888"
        spool = await self.async_add_spool(
            {
                "brand": brand or logic.bambu_brand(info.get("name")),
                "material": logic.material_from_tray(info["type"]),
                "color_name": info.get("color_name") or logic.guess_color_name(color, self.language),
                "color": color,
                "remaining_g": remaining_g if remaining_g is not None else 1000,
                "estimate": remaining_g is None,
                "location": "AMS",
                "slot": slot,
            }
        )
        stored = self.data["spools"].get(spool["id"])
        if stored is not None:
            self._remember_ams(slot, stored)
            self._save()
        return spool

    # ------------------------------------------------------------ Bambu Filament Manager import

    def fm_entity(self) -> str | None:
        """The 'Filament inventory' sensor of ha-bambulab (Bambu Cloud Filament Manager), if it exists."""
        for entry in er.async_get(self.hass).entities.values():
            uid = str(entry.unique_id)
            if entry.platform == BAMBU_DOMAIN and entry.domain == "sensor" and uid.startswith("filament_inventory_") and uid.endswith("_filament_inventory"):
                return entry.entity_id
        return None

    def _fm_items(self) -> list[dict]:
        eid = self.fm_entity()
        state = self.hass.states.get(eid) if eid else None
        if state is None:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="fm_not_found")
        items = state.attributes.get("spools")
        return [i for i in items if isinstance(i, dict)] if isinstance(items, list) else []

    def fm_preview(self) -> dict[str, Any]:
        plan = logic.fm_plan(self._fm_items(), list(self.data["spools"].values()))
        last = self.data.get("fm_last") or {}
        return {**plan, "entity_id": self.fm_entity(), "can_undo": bool(last.get("added") or last.get("linked"))}

    async def async_fm_import(self, add: list[str] | None, link: dict[str, str] | None) -> dict[str, Any]:
        """Add the chosen Filament Manager spools; link the others to spools we already have. Our spools keep their grams."""
        plan = logic.fm_plan(self._fm_items(), list(self.data["spools"].values()))
        rows = {r["fm_id"]: r for k in ("add", "same", "linked") for r in plan[k]}
        wanted = [str(x) for x in (add if add is not None else [r["fm_id"] for r in plan["add"]])]
        if link is None:
            link = {}
        added: list[str] = []
        linked: list[str] = []
        for fid in wanted:
            row = rows.get(fid)
            if row is None or row in plan["linked"]:
                continue
            fields = {k: row[k] for k in ("brand", "material", "finish", "color", "net_g", "remaining_g", "note")}
            fields["color_name"] = logic.guess_color_name(fields["color"], self.language)
            spool = await self.async_add_spool(fields)
            stored = self.data["spools"][spool["id"]]
            stored["fm_id"] = fid
            stored["estimate"] = False
            added.append(spool["id"])
        for fid, spool_id in link.items():
            spool = self.data["spools"].get(str(spool_id))
            if spool is None or spool.get("fm_id") or str(fid) not in rows or str(fid) in wanted:
                continue
            spool["fm_id"] = str(fid)
            linked.append(spool["id"])
        self.data["fm_last"] = {"at": time.time(), "added": added, "linked": linked}
        self._after_inventory_change()
        return {"added": len(added), "linked": len(linked), "diff": len(plan["diff"])}

    async def async_fm_undo(self) -> dict[str, Any]:
        """Take back the last Filament Manager import: remove the spools it added, unless they were used meanwhile."""
        last = self.data.get("fm_last") or {}
        if not (last.get("added") or last.get("linked")):
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="fm_nothing_to_undo")
        used = {p.get("spool_id") for r in self.data["prints"] for p in r.get("parts", [])}
        removed = kept = 0
        for sid in last.get("added", []):
            spool = self.data["spools"].get(sid)
            if spool is None:
                continue
            if sid in used or self.slot_of(sid):
                spool.pop("fm_id", None)
                kept += 1
                continue
            self.data["spools"].pop(sid)
            removed += 1
        for sid in last.get("linked", []):
            spool = self.data["spools"].get(sid)
            if spool is not None:
                spool.pop("fm_id", None)
        self.data["fm_last"] = {}
        self._after_inventory_change()
        return {"removed": removed, "kept": kept, "unlinked": len(last.get("linked", []))}

    async def async_revert_print(self, print_id: str | None) -> dict:
        prints = self.data["prints"]
        rec = next((p for p in prints if (print_id is None or p["id"] == print_id) and not p.get("reverted")), None)
        if rec is None:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="print_not_found")
        for part in rec.get("parts", []):
            spool = self.data["spools"].get(part.get("spool_id") or "")
            if spool is not None:
                spool["remaining_g"] = round((logic.num(spool.get("remaining_g")) or 0) + part["grams"], 1)
        self.data["unassigned_g"] = round(max(0.0, self.data["unassigned_g"] - (rec.get("unassigned_g") or 0)), 2)
        rec["reverted"] = True
        if rec.get("ended"):
            logic.add_to_month(self.data["months"], self._month(rec["ended"]), rec, -1)
        self._after_inventory_change()
        return rec

    def _net_from_gross(self, spool: dict, gross: Any, tare: Any) -> float:
        g = logic.num(gross)
        if g is None or g < 0:
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="bad_number", translation_placeholders={"field": "gross_g"}
            )
        t = logic.num(tare)
        if t is None:
            t, _src = logic.tare_for(spool, self.data["tares"])
        return round(max(0.0, g - t), 1)

    def _valid_slot(self, slot: Any) -> str:
        s = str(slot).strip().lower()
        if s in ("external", "ext1", "vt"):
            s = EXT
        if s not in self.trays:
            raise ServiceValidationError(
                translation_domain=DOMAIN,
                translation_key="unknown_slot",
                translation_placeholders={"slot": str(slot), "slots": ", ".join(self.slots)},
            )
        return s

    def _set_slot(self, slot: str, spool_id: str | None) -> None:
        old = self.data["slots"].get(slot)
        if old == spool_id:
            return
        # a spool can only sit in one slot
        if spool_id:
            for s, sid in list(self.data["slots"].items()):
                if sid == spool_id and s != slot:
                    self._record_swap(s, sid, None)
                    self.data["slots"].pop(s, None)
        self._record_swap(slot, old, spool_id)
        if spool_id:
            self.data["slots"][slot] = spool_id
        else:
            self.data["slots"].pop(slot, None)

    def _record_swap(self, slot: str, old: str | None, new: str | None) -> None:
        job = self.data["job"]
        if job is None or old == new:
            return
        self._snapshot()
        job["swaps"].append({"slot": slot, "progress": job.get("progress") or 0, "old": old, "new": new})

    def _after_inventory_change(self) -> None:
        for slot in self.slots:
            if slot in self.mismatch or slot in self.data["slots"]:
                self._check_tray(slot, notify=False)
        self._check_low()
        self._save()
        self._update()

    # ------------------------------------------------------------ views

    def summary(self) -> dict[str, Any]:
        active = [s for s in self.data["spools"].values() if logic.is_active(s)]
        value = 0.0
        for s in active:
            price, net = logic.num(s.get("price")), logic.num(s.get("net_g")) or 1000
            if price:
                value += price * (logic.num(s.get("remaining_g")) or 0) / net
        return {
            "spools": len(active),
            "total_g": round(sum(logic.num(s.get("remaining_g")) or 0 for s in active), 1),
            "value": round(value, 2),
        }

    def snapshot_for_panel(self) -> dict[str, Any]:
        spools = []
        for sp in self.spools(include_archived=True):
            tare, src = logic.tare_for(sp, self.data["tares"])
            spools.append({**sp, "tare_eff": tare, "tare_src": src, "slot": self.slot_of(sp["id"]), "line": logic.line_key(sp)})
        return {
            "spools": spools,
            "slots": {
                slot: {
                    "spool_id": self.data["slots"].get(slot),
                    "tray": self.tray_info(slot),
                    "mismatch": self.mismatch.get(slot),
                    "label": slot_label(self.language, slot),
                }
                for slot in self.slots
            },
            "prints": self.data["prints"][:50],
            "tares": self.data["tares"],
            "brands": self.brands(),
            "materials": self.materials(),
            "low": self.low(),
            "threshold": self.threshold,
            "unassigned_g": self.data["unassigned_g"],
            "print_count": self.data["print_count"],
            "job": self.data["job"],
            "job_cost": self.job_cost(),
            "months": self.month_stats(),
            "currency": self.currency,
            "summary": self.summary(),
            "printer": {
                "name": self.printer_name,
                "entities": {**self.display, **self.entities},
                "trays": self.trays,
            },
        }


def _g(value: Any) -> str:
    v = logic.num(value) or 0
    return f"{v:.0f}"


def _spool_name(spool: dict | None) -> str:
    if not spool:
        return "-"
    name = " ".join(x for x in (spool.get("color_name"), spool.get("material")) if x)
    return f"{spool.get('code')} {name}".strip()
