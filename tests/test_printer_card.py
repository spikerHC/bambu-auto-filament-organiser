"""What the printer card needs: the new printer entities, the printer model and the AMS units."""

from __future__ import annotations

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr, entity_registry as er

from custom_components.bambu_filament_organiser import logic
from custom_components.bambu_filament_organiser.const import CONTROL_ROLES
from custom_components.bambu_filament_organiser.diagnostics import async_get_config_entry_diagnostics
from custom_components.bambu_filament_organiser.discovery import ams_units, discover, printer_model

from .conftest import AMS_SERIAL, SERIAL, P
from .test_integration import setup

SENSORS = (
    "chamber_temp", "target_chamber_temp", "nozzle_temp", "target_nozzle_temp", "left_nozzle_temp", "left_target_nozzle_temp",
    "right_nozzle_temp", "right_target_nozzle_temp", "active_nozzle", "cooling_fan_speed", "speed_profile",
)
CONTROLS = {
    "light": ("light", "chamber_light"),
    "btn_pause": ("button", "pause"),
    "btn_resume": ("button", "resume"),
    "btn_stop": ("button", "stop"),
    "sel_speed": ("select", "Speed"),
    "set_nozzle": ("number", "target_nozzle_temperature"),
    "set_bed": ("number", "target_bed_temperature"),
    "set_chamber": ("number", "target_chamber_temperature"),
}


def _add(hass: HomeAssistant, entry, domain: str, key: str, prefix: str, **kwargs) -> str:
    return er.async_get(hass).async_get_or_create(
        domain, "bambu_lab", f"{prefix}_{key}", config_entry=entry, suggested_object_id=f"x_{key.lower()}", **kwargs
    ).entity_id


@pytest.mark.parametrize("serial", [SERIAL, None])
async def test_discover_printer_card_entities(hass: HomeAssistant, serial) -> None:
    entry = MockConfigEntry(domain="bambu_lab", title="H2D", data={"serial": SERIAL, "device_type": "H2D"})
    entry.add_to_hass(hass)
    # the longer keys come first: without a serial they must not be taken for the shorter ones
    sensors = {k: _add(hass, entry, "sensor", k, SERIAL) for k in sorted(SENSORS, key=len, reverse=True)}
    controls = {role: _add(hass, entry, domain, key, SERIAL) for role, (domain, key) in CONTROLS.items()}
    _add(hass, entry, "light", "heatbed_light", SERIAL)
    _add(hass, entry, "button", "refresh", SERIAL)
    _add(hass, entry, "button", "buzzer_silence", SERIAL, disabled_by=er.RegistryEntryDisabler.USER)
    found = discover(hass, entry.entry_id, serial)
    assert found == {**sensors, **controls}
    assert set(controls) == set(CONTROL_ROLES)


async def test_discover_a1_mini_light_and_disabled(hass: HomeAssistant) -> None:
    entry = MockConfigEntry(domain="bambu_lab", title="A1 mini", data={"serial": SERIAL, "device_type": "A1MINI"})
    entry.add_to_hass(hass)
    light = _add(hass, entry, "light", "camera_light", SERIAL)
    _add(hass, entry, "button", "stop", SERIAL, disabled_by=er.RegistryEntryDisabler.INTEGRATION)
    assert discover(hass, entry.entry_id, SERIAL) == {"light": light}


def test_model_key() -> None:
    for value in ("A1MINI", "A1 Mini", "a1-mini"):
        assert logic.model_key(value) == "A1mini"
    assert logic.model_key("H2DPRO") == "H2D"
    assert logic.model_key("X1") == "X1C"
    assert logic.model_key("p3c") == "P3C"
    for value in ("R1", "", None, "Bambu Lab"):
        assert logic.model_key(value) == ""


def test_unit_type() -> None:
    names = {"AMS": "ams", "AMS Lite": "lite", "AMS 2 Pro": "ams2", "AMS HT": "ht", "AMS 3H": "ams3h", "AMS 3P": "ams3p"}
    for name, kind in names.items():
        assert logic.unit_type(name, 4, "P1S") == kind
    assert logic.unit_type(None, 1, "A1") == "ht"
    assert logic.unit_type(None, 9, "H3C") == "ams3h"
    assert logic.unit_type(None, 7, "P3C") == "ams3p"
    assert logic.unit_type(None, 6, "P3C") == "ams"
    assert logic.unit_type("", 4, "A1mini") == "lite"
    assert logic.unit_type("", 4, "X1C") == "ams"


async def test_printer_model(hass: HomeAssistant, bambu) -> None:
    # the device has no model: the entry says it
    assert printer_model(hass, bambu.entry_id, SERIAL) == "A1"
    dr.async_get(hass).async_get_or_create(config_entry_id=bambu.entry_id, identifiers={("bambu_lab", SERIAL)}, model="P2S")
    assert printer_model(hass, bambu.entry_id, SERIAL) == "P2S"
    assert printer_model(hass, None, None) == ""
    assert printer_model(hass, "gone", SERIAL) == ""


async def test_ams_units(hass: HomeAssistant) -> None:
    entry = MockConfigEntry(domain="bambu_lab", title="H3C", data={"serial": SERIAL, "device_type": "H3C"})
    entry.add_to_hass(hass)
    dev = dr.async_get(hass)
    trays: dict[str, str] = {}
    humidity = {}
    units = [("A", "AMS 2 Pro", ["1", "2", "3", "4"]), ("B", "AMS Lite", ["2-1", "2-2"]), ("R", "AMS 3H", ["3-1", "3-2"]), ("H", "AMS HT", ["ht1"])]
    for name, model, slots in units:
        device = dev.async_get_or_create(config_entry_id=entry.entry_id, identifiers={("bambu_lab", name)}, name=name, model=model)
        for slot in slots:
            trays[slot] = _add(hass, entry, "sensor", f"tray_{slot}", name, device_id=device.id)
        _add(hass, entry, "sensor", "humidity_index", name, device_id=device.id)
        if name != "B":
            disabled = er.RegistryEntryDisabler.USER if name == "R" else None
            humidity[name] = _add(hass, entry, "sensor", "humidity", name, device_id=device.id, disabled_by=disabled)
    trays["ext"] = _add(hass, entry, "sensor", "external_spool", "E")
    assert ams_units(hass, list(trays), trays, "H3C") == [
        {"id": "1", "type": "ams2", "slots": ["1", "2", "3", "4"], "humidity": humidity["A"]},
        {"id": "2", "type": "lite", "slots": ["2-1", "2-2"], "humidity": None},
        {"id": "3", "type": "ams3h", "slots": ["3-1", "3-2"], "humidity": None},
        {"id": "ht1", "type": "ht", "slots": ["ht1"], "humidity": humidity["H"]},
    ]


async def test_snapshot_controls_and_diagnostics(hass: HomeAssistant, bambu) -> None:
    ids = {role: _add(hass, bambu, domain, key, SERIAL) for role, (domain, key) in CONTROLS.items() if role != "set_chamber"}
    ids["speed_profile"] = _add(hass, bambu, "sensor", "speed_profile", SERIAL)
    humidity = _add(
        hass, bambu, "sensor", "humidity", AMS_SERIAL,
        device_id=er.async_get(hass).async_get(P + "ams_1_zasobnik_1").device_id,
    )
    hass.states.async_set(ids["light"], "on")
    hass.states.async_set(ids["btn_stop"], "2026-01-01T10:00:00+00:00")
    hass.states.async_set(ids["sel_speed"], "standard")
    hass.states.async_set(ids["speed_profile"], "standard")
    entry = await setup(hass, bambu)
    mgr = entry.runtime_data
    printer = mgr.snapshot_for_panel()["printer"]
    assert printer["model"] == "A1"
    assert printer["units"] == [{"id": "1", "type": "lite", "slots": ["1", "2", "3", "4"], "humidity": humidity}]
    assert {role: printer["entities"][role] for role in ids} == ids
    assert "set_chamber" not in printer["entities"]
    # shown on the card only: never watched, so never printer events
    assert not set(ids) & set(mgr.entities)

    result = await async_get_config_entry_diagnostics(hass, entry)
    assert result["printer"]["card_model"] == "A1"
    assert result["printer"]["units"] == [{"type": "lite", "slots": ["1", "2", "3", "4"], "humidity": True}]
    assert result["entities"]["light"] == {"found": True, "state": "on"}
    assert result["entities"]["set_chamber"] == {"found": False}
    assert result["entities"]["btn_stop"]["state"] == "2026-01-01T10:00:00+00:00"
    assert result["entities"]["speed_profile"]["state"] == "standard"
    assert ids["light"] not in str(result)
