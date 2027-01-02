"""Find the printer and AMS entities created by the Bambu Lab integration (ha-bambulab)."""

from __future__ import annotations

import re

from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr, entity_registry as er

from .const import (
    ALERT_ROLES,
    BAMBU_DOMAIN,
    CONTROL_ROLES,
    DISPLAY_ROLES,
    EXT,
    PICTURE_ROLES,
    PRINTER_ROLES,
    REQUIRED_ROLES,
    TRAY_PREFIX,
)
from .logic import model_key, slot_id, unit_type

_TRAY_UID = re.compile(r"_AMS_(?P<ams>.+)_tray_(?P<tray>\d+)$")
_EXT_UID = re.compile(r"_ExternalSpool(?P<n>\d*)_external_spool$")
_AMS_NAME = re.compile(r"AMS_(\d+)$")
# rack AMS units with more than 4 slots are named by their model: ..._AMS_3H (H3C), ..._AMS_3P (P3C)
_RACK_NAME = re.compile(r"AMS_\d+[A-Z]+$")


def bambu_printers(hass: HomeAssistant) -> list[dict]:
    """Config entries of the Bambu Lab integration with the entities we need."""
    out = []
    for entry in hass.config_entries.async_entries(BAMBU_DOMAIN):
        entities = discover(hass, entry.entry_id, entry.data.get("serial"))
        out.append(
            {
                "entry_id": entry.entry_id,
                "title": entry.title or entry.data.get("serial") or entry.entry_id,
                "serial": entry.data.get("serial"),
                "entities": entities,
                "complete": all(entities.get(r) for r in REQUIRED_ROLES),
            }
        )
    return out


def _role(uid: str, serial: str | None, keys: dict[str, str]) -> str | None:
    """Role of a unique id <serial>_<key>. Without a serial the longest key it ends with wins,
    so that ..._left_nozzle_temp is not taken for nozzle_temp."""
    if serial:
        return keys.get(uid[len(serial) + 1:]) if uid.startswith(f"{serial}_") else None
    best = max((k for k in keys if uid.endswith(f"_{k}")), key=len, default=None)
    return keys[best] if best else None


def discover(hass: HomeAssistant, bambu_entry_id: str, serial: str | None) -> dict[str, str]:
    """Role -> entity_id. Matching is done on unique ids, so renamed entities still work."""
    ent_reg = er.async_get(hass)
    dev_reg = dr.async_get(hass)
    found: dict[str, str] = {}
    trays: list[tuple[str, int, str, str | None]] = []  # (ams serial, tray, entity_id, ams number)
    pictures: dict[str, str] = {}  # picture roles found by translation key only

    keys = {"sensor": {role: role for role in PRINTER_ROLES + DISPLAY_ROLES}}
    for role, (domain, names) in CONTROL_ROLES.items():
        keys.setdefault(domain, {}).update(dict.fromkeys(names, role))
    for role, (domain, key) in ALERT_ROLES.items():
        keys.setdefault(domain, {})[key] = role

    for entry in er.async_entries_for_config_entry(ent_reg, bambu_entry_id):
        if entry.domain not in (*keys, "image", "camera") or entry.disabled_by is not None:
            continue
        uid = entry.unique_id or ""
        if entry.domain in ("image", "camera"):
            # only the cover of the print and the printer's camera, never the pick image or print snapshots
            for role, (domain, key) in PICTURE_ROLES.items():
                if entry.domain != domain:
                    continue
                if (serial and uid == f"{serial}_{key}") or (not serial and uid.endswith(f"_{key}")):
                    found.setdefault(role, entry.entity_id)
                elif entry.translation_key == key:
                    pictures.setdefault(role, entry.entity_id)
            continue
        if role := _role(uid, serial, keys[entry.domain]):
            found.setdefault(role, entry.entity_id)
        if entry.domain != "sensor":
            continue
        m = _TRAY_UID.search(uid)
        if m:
            number = None
            if entry.device_id and (dev := dev_reg.async_get(entry.device_id)) and dev.name:
                nm = _AMS_NAME.search(dev.name)
                number = nm.group(1) if nm else ("rack" if _RACK_NAME.search(dev.name) else None)
            trays.append((m.group("ams"), int(m.group("tray")), entry.entity_id, number))
            continue
        m = _EXT_UID.search(uid)
        if m:
            found[TRAY_PREFIX + EXT + m.group("n")] = entry.entity_id

    for role, entity_id in pictures.items():
        found.setdefault(role, entity_id)

    # AMS numbers come from the device name (…_AMS_1); a rack AMS (…_AMS_3H) gets the next free
    # number after the regular units; otherwise fall back to the order of serials
    numbered = {int(t[3]) for t in trays if t[3] and t[3].isdigit() and int(t[3]) < 128}
    racks = sorted({t[0] for t in trays if t[3] == "rack"})
    rack_numbers = {}
    free = 1
    for serial_ in racks:
        while free in numbered:
            free += 1
        rack_numbers[serial_] = free
        numbered.add(free)
    serials = sorted({t[0] for t in trays})
    for ams_serial, tray, entity_id, number in trays:
        if number == "rack":
            ams_number = rack_numbers[ams_serial]
        else:
            ams_number = int(number) if number else serials.index(ams_serial) + 1
        if ams_number >= 128:  # AMS HT units are numbered from 128
            key = f"ht{ams_number - 127}"
        else:
            key = slot_id(ams_number, tray)
        found[TRAY_PREFIX + key] = entity_id
    return found


def rack_number(hass: HomeAssistant, trays: dict[str, str]) -> int | None:
    """AMS number given to the rack AMS (AMS 3H, AMS 3P) among the slots, if there is one."""
    ent_reg = er.async_get(hass)
    dev_reg = dr.async_get(hass)
    for slot, entity_id in trays.items():
        entry = ent_reg.async_get(entity_id)
        if not entry or not entry.device_id:
            continue
        dev = dev_reg.async_get(entry.device_id)
        if dev and dev.name and _RACK_NAME.search(dev.name):
            return int(slot.split("-", 1)[0]) if "-" in slot else 1
    return None


def printer_model(hass: HomeAssistant, bambu_entry_id: str | None, serial: str | None) -> str:
    """Model of the printer ("" = unknown): from its device, else from the ha-bambulab entry."""
    entry = hass.config_entries.async_get_entry(bambu_entry_id) if bambu_entry_id else None
    if entry is None:
        return ""
    device = dr.async_get(hass).async_get_device(identifiers={(BAMBU_DOMAIN, serial)}) if serial else None
    return model_key((device and device.model) or entry.data.get("device_type"))


def ams_units(hass: HomeAssistant, slots: list[str], trays: dict[str, str], model: str) -> list[dict]:
    """The AMS units with their slots, in slot order; external spools are not units."""
    ent_reg = er.async_get(hass)
    dev_reg = dr.async_get(hass)
    grouped: dict[str, list[str]] = {}
    for slot in slots:
        if not slot.startswith(EXT):
            unit = slot if slot.startswith("ht") else slot.split("-")[0] if "-" in slot else "1"
            grouped.setdefault(unit, []).append(slot)
    units = []
    for unit, members in grouped.items():
        entry = ent_reg.async_get(trays[members[0]])
        device = dev_reg.async_get(entry.device_id) if entry and entry.device_id else None
        humidity = None
        if device:
            humidity = next(
                (
                    e.entity_id
                    for e in er.async_entries_for_device(ent_reg, device.id)
                    if e.domain == "sensor" and e.platform == BAMBU_DOMAIN and e.unique_id.endswith("_humidity")
                ),
                None,
            )
        units.append({"id": unit, "type": unit_type(device and device.model, len(members), model), "slots": members, "humidity": humidity})
    return units
