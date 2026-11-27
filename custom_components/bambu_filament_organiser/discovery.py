"""Find the printer and AMS entities created by the Bambu Lab integration (ha-bambulab)."""

from __future__ import annotations

import re

from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr, entity_registry as er

from .const import BAMBU_DOMAIN, DISPLAY_ROLES, EXT, PRINTER_ROLES, REQUIRED_ROLES, TRAY_PREFIX
from .logic import slot_id

_TRAY_UID = re.compile(r"_AMS_(?P<ams>.+)_tray_(?P<tray>\d+)$")
_EXT_UID = re.compile(r"_ExternalSpool(?P<n>\d*)_external_spool$")
_AMS_NAME = re.compile(r"AMS_(\d+)$")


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


def discover(hass: HomeAssistant, bambu_entry_id: str, serial: str | None) -> dict[str, str]:
    """Role -> entity_id. Matching is done on unique ids, so renamed entities still work."""
    ent_reg = er.async_get(hass)
    dev_reg = dr.async_get(hass)
    found: dict[str, str] = {}
    trays: list[tuple[str, int, str, str | None]] = []  # (ams serial, tray, entity_id, ams number)

    for entry in er.async_entries_for_config_entry(ent_reg, bambu_entry_id):
        if entry.domain != "sensor" or entry.disabled_by is not None:
            continue
        uid = entry.unique_id or ""
        for role in PRINTER_ROLES + DISPLAY_ROLES:
            if (serial and uid == f"{serial}_{role}") or (not serial and uid.endswith(f"_{role}")):
                found.setdefault(role, entry.entity_id)
        m = _TRAY_UID.search(uid)
        if m:
            number = None
            if entry.device_id and (dev := dev_reg.async_get(entry.device_id)) and dev.name:
                nm = _AMS_NAME.search(dev.name)
                number = nm.group(1) if nm else None
            trays.append((m.group("ams"), int(m.group("tray")), entry.entity_id, number))
            continue
        m = _EXT_UID.search(uid)
        if m:
            found[TRAY_PREFIX + EXT + m.group("n")] = entry.entity_id

    # AMS numbers come from the device name (…_AMS_1); fall back to the order of serials
    serials = sorted({t[0] for t in trays})
    for ams_serial, tray, entity_id, number in trays:
        ams_number = int(number) if number else serials.index(ams_serial) + 1
        if ams_number >= 128:  # AMS HT units are numbered from 128
            key = f"ht{ams_number - 127}"
        else:
            key = slot_id(ams_number, tray)
        found[TRAY_PREFIX + key] = entity_id
    return found
