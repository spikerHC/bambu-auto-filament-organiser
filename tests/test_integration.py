"""End to end: config flow finds the printer, prints count grams down, AMS checks, notifications."""

from __future__ import annotations

import os
from datetime import timedelta
from unittest.mock import patch

import pytest
import voluptuous as vol
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_fire_time_changed

from homeassistant import config_entries
from homeassistant.components import persistent_notification
from homeassistant.components.notify import NotifyEntity, NotifyEntityFeature
from homeassistant.core import HomeAssistant, callback
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_component import DATA_INSTANCES
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util

from custom_components.bambu_filament_organiser.const import DOMAIN, SIGNAL_UPDATE

from .conftest import SERIAL, P, set_tray

D = DOMAIN


async def setup(hass: HomeAssistant, bambu, options=None):
    result = await hass.config_entries.flow.async_init(D, context={"source": config_entries.SOURCE_USER})
    assert result["type"] is FlowResultType.FORM and result["step_id"] == "confirm", result
    assert result["description_placeholders"]["count"] == "5"
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"use_found": True})
    assert result["type"] is FlowResultType.CREATE_ENTRY, result
    entry = result["result"]
    await hass.async_block_till_done()
    if options:
        hass.config_entries.async_update_entry(entry, options={**entry.options, **options})
        await hass.async_block_till_done()
    return entry


async def svc(hass, name, data=None, response=False):
    return await hass.services.async_call(D, name, data or {}, blocking=True, return_response=response)


def notes(hass):
    from homeassistant.components.persistent_notification import _async_get_or_create_notifications

    return _async_get_or_create_notifications(hass)


async def test_discovery_and_entities(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    ents = entry.data["entities"]
    assert ents["print_status"] == P + "stav_tlace"
    assert ents["tray:1"] == P + "ams_1_zasobnik_1"
    assert ents["tray:4"] == P + "ams_1_zasobnik_4"
    assert ents["tray:ext"] == P + "externalspool_vonkajsia_cievka"
    for eid in ["sensor.filament_slot_1", "sensor.filament_slot_ext", "select.filament_slot_2_spool",
                "binary_sensor.filament_slot_3_check", "sensor.filament_stock", "sensor.filament_low",
                "sensor.filament_last_print", "sensor.filament_print_count"]:
        assert hass.states.get(eid) is not None, eid
    # second set-up is refused
    result = await hass.config_entries.flow.async_init(D, context={"source": config_entries.SOURCE_USER})
    assert result["type"] is FlowResultType.ABORT


async def test_print_counts_down(hass: HomeAssistant, bambu) -> None:
    await setup(hass, bambu)
    black = (await svc(hass, "add_spool", {"brand": "Bambu Lab", "material": "PLA", "color_name": "Čierna", "color": [0, 0, 0], "remaining_g": 800, "slot": "1"}, True))["spool"]
    white = (await svc(hass, "add_spool", {"brand": "Sunlu", "material": "PLA", "color_name": "Biela", "color": "#FFFFFF", "remaining_g": 500, "slot": "2"}, True))["spool"]
    assert black["code"] == "A-CIE-BL" and white["code"] == "A-BIE-SUN"
    assert hass.states.get("sensor.filament_slot_1").state == "800.0"
    assert "Čierna" in hass.states.get("select.filament_slot_1_spool").state

    hass.states.async_set(P + "stav_tlace", "prepare")
    await hass.async_block_till_done()
    hass.states.async_set(P + "nazov_ulohy", "Benchy", {"ams_mapping": [{"ams": 0, "tray": 0}, {"ams": 0, "tray": 1}]})
    hass.states.async_set(P + "stav_tlace", "running")
    hass.states.async_set(P + "vaha_tlace", "30.5", {"AMS 1 Tray 1": 20.5, "AMS 1 Tray 2": 10.0, "unit_of_measurement": "g"})
    hass.states.async_set(P + "priebeh_tlace", "57")
    await hass.async_block_till_done()
    # at the end the printer resets weight and progress before finish arrives
    hass.states.async_set(P + "vaha_tlace", "0", {"unit_of_measurement": "g"})
    hass.states.async_set(P + "priebeh_tlace", "100")
    hass.states.async_set(P + "stav_tlace", "finish")
    await hass.async_block_till_done()

    assert float(hass.states.get("sensor.filament_slot_1").state) == 779.5
    assert float(hass.states.get("sensor.filament_slot_2").state) == 490.0
    last = hass.states.get("sensor.filament_last_print")
    assert float(last.state) == 30.5 and last.attributes["name"] == "Benchy"
    assert hass.states.get("sensor.filament_print_count").state == "1"

    # finish -> idle -> finish must not count twice
    hass.states.async_set(P + "stav_tlace", "idle")
    hass.states.async_set(P + "stav_tlace", "finish")
    await hass.async_block_till_done()
    assert hass.states.get("sensor.filament_print_count").state == "1"

    # revert gives the grams back
    await svc(hass, "revert_print")
    await hass.async_block_till_done()
    assert float(hass.states.get("sensor.filament_slot_1").state) == 800.0


async def test_failed_print_and_fallback(hass: HomeAssistant, bambu) -> None:
    await setup(hass, bambu)
    await svc(hass, "add_spool", {"material": "PETG", "color_name": "Červená", "color": "#FF0000", "remaining_g": 1000, "slot": "3"})
    hass.states.async_set(P + "stav_tlace", "running")
    # no per slot breakdown, only the mapping says slot 3
    hass.states.async_set(P + "nazov_ulohy", "Box", {"ams_mapping": [{"ams": 0, "tray": 2}]})
    hass.states.async_set(P + "vaha_tlace", "100", {"unit_of_measurement": "g"})
    hass.states.async_set(P + "priebeh_tlace", "40")
    await hass.async_block_till_done()
    hass.states.async_set(P + "stav_tlace", "failed")
    await hass.async_block_till_done()
    assert float(hass.states.get("sensor.filament_slot_3").state) == 960.0


async def test_low_warning_and_mobile(hass: HomeAssistant, bambu) -> None:
    calls = []

    async def fake_notify(call):
        calls.append(call.data)

    hass.services.async_register("notify", "mobile_app_iphone", fake_notify)
    await setup(hass, bambu, {"notify_targets": ["mobile_app_iphone"]})
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 230, "slot": "1"})
    hass.states.async_set(P + "stav_tlace", "running")
    hass.states.async_set(P + "vaha_tlace", "40", {"AMS 1 Tray 1": 40})
    await hass.async_block_till_done()
    hass.states.async_set(P + "stav_tlace", "finish")
    await hass.async_block_till_done()
    assert hass.states.get("sensor.filament_low").state == "1"
    assert any("190" in n["message"] for n in notes(hass).values())
    assert any("190" in c["message"] for c in calls)
    n = len(calls)
    # a second print below the limit does not warn again
    hass.states.async_set(P + "stav_tlace", "running")
    hass.states.async_set(P + "vaha_tlace", "5", {"AMS 1 Tray 1": 5})
    await hass.async_block_till_done()
    hass.states.async_set(P + "stav_tlace", "finish")
    await hass.async_block_till_done()
    assert len(calls) == n


async def test_spool_inserted_without_inventory(hass: HomeAssistant, bambu) -> None:
    await setup(hass, bambu)
    # slot 3 reports red PETG and nothing is in stock: problem + notification
    # right after installing, slots without an entered spool are not a problem
    assert hass.states.get("binary_sensor.filament_slot_3_check").state == "off"
    assert hass.states.get("sensor.filament_slot_3").attributes["not_in_stock"] is True
    assert not any("PETG" in n["message"] for n in notes(hass).values())
    set_tray(hass, 3, "PETG", "#FE0101FF")
    await hass.async_block_till_done()
    assert hass.states.get("binary_sensor.filament_slot_3_check").state == "on"
    assert any("PETG" in n["message"] for n in notes(hass).values())

    # a matching spool is added: inserting it again assigns it automatically
    await svc(hass, "add_spool", {"material": "PETG", "color_name": "Červená", "color": "#FF0000", "remaining_g": 700})
    set_tray(hass, 3, "", "#00000000", empty=True)
    await hass.async_block_till_done()
    set_tray(hass, 3, "PETG", "#FF0000FF")
    await hass.async_block_till_done()
    assert hass.states.get("binary_sensor.filament_slot_3_check").state == "off"
    assert float(hass.states.get("sensor.filament_slot_3").state) == 700.0

    # wife swaps the black spool for a blue one that is not in stock
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 600, "slot": "1"})
    set_tray(hass, 1, "PLA", "#0000FFFF")
    await hass.async_block_till_done()
    assert hass.states.get("binary_sensor.filament_slot_1_check").state == "on"


async def test_weigh_and_tare(hass: HomeAssistant, bambu) -> None:
    await setup(hass, bambu)
    sp = (await svc(hass, "add_spool", {"brand": "Bambu Lab", "material": "PLA", "color_name": "Biela", "color": "#FFFFFF"}, True))["spool"]
    out = await svc(hass, "weigh_spool", {"spool": sp["code"], "gross_g": 900}, True)
    assert out["spool"]["remaining_g"] == 650.0  # Bambu empty spool 250 g
    await svc(hass, "set_empty_spool_weight", {"brand": "bambu lab", "tare_g": 240})
    out = await svc(hass, "weigh_spool", {"spool": sp["id"], "gross_g": 900}, True)
    assert out["spool"]["remaining_g"] == 660.0
    inv = await svc(hass, "get_inventory", {}, True)
    assert inv["summary"]["spools"] == 1


async def test_swap_during_print(hass: HomeAssistant, bambu) -> None:
    await setup(hass, bambu)
    a = (await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 100, "slot": "1"}, True))["spool"]
    b = (await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 1000}, True))["spool"]
    assert b["code"] == "A-CIE-2"
    hass.states.async_set(P + "stav_tlace", "running")
    hass.states.async_set(P + "vaha_tlace", "200", {"AMS 1 Tray 1": 200})
    hass.states.async_set(P + "priebeh_tlace", "25")
    await hass.async_block_till_done()
    await svc(hass, "assign_slot", {"slot": "1", "spool": b["id"]})
    hass.states.async_set(P + "stav_tlace", "finish")
    await hass.async_block_till_done()
    inv = await svc(hass, "get_inventory", {}, True)
    by = {s["id"]: s for s in inv["spools"]}
    assert by[a["id"]]["remaining_g"] == 50.0
    assert by[b["id"]]["remaining_g"] == 850.0


async def test_restart_mid_print(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 500, "slot": "1"})
    hass.states.async_set(P + "stav_tlace", "running")
    hass.states.async_set(P + "vaha_tlace", "50", {"AMS 1 Tray 1": 50})
    await hass.async_block_till_done()
    await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    hass.states.async_set(P + "stav_tlace", "finish")
    await hass.async_block_till_done()
    assert float(hass.states.get("sensor.filament_slot_1").state) == 450.0


async def test_manual_flow(hass: HomeAssistant) -> None:
    hass.states.async_set("sensor.x_status", "idle")
    hass.states.async_set("sensor.x_weight", "0")
    hass.states.async_set("sensor.x_tray", "PLA", {"type": "PLA", "color": "#000000FF", "empty": False})
    result = await hass.config_entries.flow.async_init(D, context={"source": config_entries.SOURCE_USER})
    assert result["step_id"] == "no_printer"
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {})
    assert result["step_id"] == "manual"
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"print_status": "sensor.x_status", "print_weight": "sensor.x_weight"})
    assert result["errors"] == {"base": "no_trays"}
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"print_status": "sensor.x_status", "print_weight": "sensor.x_weight", "tray_1": "sensor.x_tray"}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    assert hass.states.get("sensor.filament_slot_1") is not None


async def test_options_flow(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    result = await hass.config_entries.options.async_init(entry.entry_id)
    assert result["type"] is FlowResultType.FORM
    result = await hass.config_entries.options.async_configure(
        result["flow_id"],
        {"low_threshold": 300, "notify_targets": [], "persistent_notification": True, "auto_assign": False, "count_failed": True},
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    assert hass.states.get("sensor.filament_low").attributes["limit_g"] == 300


async def test_camera_option(hass: HomeAssistant, bambu) -> None:
    """The card gets the camera only when one is chosen; the options flow saves and clears it."""
    entry = await setup(hass, bambu)
    base = {"low_threshold": 300, "notify_targets": [], "persistent_notification": True, "auto_assign": False, "count_failed": True}
    assert "camera" not in entry.runtime_data.snapshot_for_panel()["printer"]["entities"]
    for extra, shown in (({"camera_entity": "camera.p2s_camera"}, "camera.p2s_camera"), ({}, None)):
        result = await hass.config_entries.options.async_init(entry.entry_id)
        result = await hass.config_entries.options.async_configure(result["flow_id"], {**base, **extra})
        assert result["type"] is FlowResultType.CREATE_ENTRY
        await hass.async_block_till_done()
        assert entry.options.get("camera_entity") == shown
        assert entry.runtime_data.snapshot_for_panel()["printer"]["entities"].get("camera") == shown


async def test_panel_websocket_and_names(hass: HomeAssistant, bambu, hass_ws_client) -> None:
    await setup(hass, bambu)
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "slot": "1"})
    assert "filament-organiser" in hass.data["frontend_panels"]
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": f"{D}/subscribe"})
    msg = await client.receive_json()
    assert msg["success"]
    msg = await client.receive_json()
    data = msg["event"]
    assert data["spools"][0]["tare_eff"] == 200
    assert data["slots"]["1"]["tray"]["type"] == "PLA"
    await svc(hass, "update_spool", {"spool": "A-CIE", "remaining_g": 333})
    msg = await client.receive_json()
    assert msg["event"]["spools"][0]["remaining_g"] == 333
    assert hass.states.get("sensor.filament_slot_1").attributes["friendly_name"] == "Bambu Auto Filament Organiser Slot 1"
    assert hass.states.get("sensor.filament_slot_ext").attributes["friendly_name"] == "Bambu Auto Filament Organiser External spool"


async def test_adding_spool_into_slot_clears_check(hass: HomeAssistant, bambu) -> None:
    await setup(hass, bambu)
    set_tray(hass, 1, "PLA", "#FFFFFFFF")
    await hass.async_block_till_done()
    assert hass.states.get("binary_sensor.filament_slot_1_check").state == "on"
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Biela", "color": "#FFFFFF", "slot": "1"})
    await hass.async_block_till_done()
    assert hass.states.get("binary_sensor.filament_slot_1_check").state == "off"


async def test_print_cost(hass: HomeAssistant, bambu) -> None:
    hass.config.currency = "EUR"
    hass.states.async_set("sensor.plug_energy", "10.0", {"unit_of_measurement": "kWh", "device_class": "energy"})
    await setup(hass, bambu, {"energy_price": 0.25, "printer_power": 120, "energy_sensor": "sensor.plug_energy"})
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 1000, "price": 20, "slot": "1"})

    hass.states.async_set(P + "stav_tlace", "running")
    hass.states.async_set(P + "vaha_tlace", "50", {"AMS 1 Tray 1": 50.0, "unit_of_measurement": "g"})
    hass.states.async_set(P + "priebeh_tlace", "10")
    await hass.async_block_till_done()
    live = hass.states.get("sensor.filament_print_cost")
    assert live.attributes["printing"] is True and live.attributes["material"] == 1.0
    assert live.attributes["unit_of_measurement"] == "EUR"

    hass.states.async_set("sensor.plug_energy", "10400", {"unit_of_measurement": "Wh"})  # 0.4 kWh used
    hass.states.async_set(P + "stav_tlace", "finish")
    await hass.async_block_till_done()
    cost = hass.states.get("sensor.filament_last_print").attributes["cost"]
    assert cost["material"] == 1.0 and cost["kwh"] == 0.4
    assert cost["energy"] == 0.1 and cost["total"] == 1.1 and cost["energy_source"] == "meter"
    state = hass.states.get("sensor.filament_print_cost")
    assert float(state.state) == 1.1 and state.attributes["printing"] is False


async def test_brands_and_old_codes(hass: HomeAssistant, bambu, hass_storage) -> None:
    hass_storage["bambu_filament_organiser"] = {
        "version": 1,
        "key": "bambu_filament_organiser",
        "data": {
            "spools": {
                "s1": {"id": "s1", "code": "A-CIE", "material": "PLA", "color_name": "Čierna", "brand": "Alzament", "remaining_g": 900, "net_g": 1000},
                "s2": {"id": "s2", "code": "A-CIE-2", "material": "PLA", "color_name": "Čierna", "brand": "Alzament", "remaining_g": 1000, "net_g": 1000},
            },
            "slots": {"1": "s2"},
            "prints": [{"id": "p1", "parts": [{"slot": "1", "spool_id": "s2", "code": "A-CIE-2", "grams": 5}], "total_g": 5}],
            "tares": {},
        },
    }
    await setup(hass, bambu)
    inv = await svc(hass, "get_inventory", {}, True)
    codes = {s["id"]: s["code"] for s in inv["spools"]}
    assert codes == {"s1": "A-CIE-ALZ", "s2": "A-CIE-ALZ-2"}
    assert inv["prints"][0]["parts"][0]["code"] == "A-CIE-ALZ-2"
    # the code on the old label still finds the spool
    await svc(hass, "assign_slot", {"slot": "2", "spool": "A-CIE"})
    await hass.async_block_till_done()
    assert hass.states.get("sensor.filament_slot_2").attributes["code"] == "A-CIE-ALZ"

    res = await svc(hass, "set_brand", {"brand": "Moja Firma", "tare_g": 180}, True)
    assert res == {"brand": "Moja Firma", "abbreviation": "MF"}
    spool = (await svc(hass, "add_spool", {"brand": "Moja Firma", "material": "PETG", "color_name": "Modrá", "color": "#0000FF"}, True))["spool"]
    assert spool["code"] == "G-MOD-MF"
    import pytest
    from homeassistant.exceptions import ServiceValidationError

    with pytest.raises(ServiceValidationError):
        await svc(hass, "set_brand", {"brand": "Iná", "abbreviation": "BL"})


async def test_check_before_print_and_month(hass: HomeAssistant, bambu) -> None:
    calls, events = [], []

    async def fake_notify(call):
        calls.append(call.data)

    hass.services.async_register("notify", "mobile_app_iphone", fake_notify)
    hass.bus.async_listen("bambu_filament_organiser_not_enough_filament", lambda e: events.append(e.data))
    await setup(hass, bambu, {"notify_targets": ["mobile_app_iphone"]})
    await svc(hass, "add_spool", {"brand": "Sunlu", "material": "PLA", "color_name": "Biela", "color": "#FFFFFF", "remaining_g": 30, "price": 15, "slot": "2"})
    hass.states.async_set(P + "stav_tlace", "running")
    hass.states.async_set(P + "vaha_tlace", "45", {"AMS 1 Tray 2": 45})
    await hass.async_block_till_done()
    assert events and events[0]["slots"] == [{"slot": "2", "needed_g": 45.0, "left_g": 30.0}]
    assert any("15 g" in c["message"] and "A-BIE-SUN" in c["message"] for c in calls)
    n = len(calls)
    hass.states.async_set(P + "priebeh_tlace", "50")
    await hass.async_block_till_done()
    assert len(calls) == n  # only once per print

    hass.states.async_set(P + "stav_tlace", "finish")
    await hass.async_block_till_done()
    month = hass.states.get("sensor.filament_month_usage")
    assert float(month.state) == 45 and month.attributes["prints"] == 1
    assert float(hass.states.get("sensor.filament_month_cost").state) >= 0.67
    await svc(hass, "revert_print")
    await hass.async_block_till_done()
    assert float(hass.states.get("sensor.filament_month_usage").state) == 0


async def test_import_spools(hass: HomeAssistant, bambu) -> None:
    await setup(hass, bambu)
    first = await svc(hass, "add_spool", {"brand": "Bambu Lab", "material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 500}, True)
    res = await svc(
        hass,
        "import_spools",
        {
            "spools": [
                {"code": first["spool"]["code"], "remaining_g": "321", "location": "Regál"},
                {"brand": "Polymaker", "material": "PETG", "color_name": "Modrá", "color": "#0000ff", "remaining_g": "1000", "price": "22.5", "empty": "nie"},
                {"material": "PLA", "remaining_g": "-5"},
                {"note": "prázdny riadok"},
            ]
        },
        True,
    )
    assert (res["added"], res["updated"], res["skipped"], len(res["errors"])) == (1, 1, 1, 1)
    inv = await svc(hass, "get_inventory", {}, True)
    by_code = {s["code"]: s for s in inv["spools"]}
    assert by_code["A-CIE-BL"]["remaining_g"] == 321 and by_code["A-CIE-BL"]["location"] == "Regál"
    assert by_code["G-MOD-POL"]["price"] == 22.5 and by_code["G-MOD-POL"]["empty"] is False


async def test_brand_change_code_printer_name_and_materials(hass: HomeAssistant, bambu) -> None:
    from homeassistant.helpers import device_registry as dr

    entry = await setup(hass, bambu)
    orange = (await svc(hass, "add_spool", {"material": "PLA", "color_name": "Oranžová", "color": "#FF8800"}, True))["spool"]
    assert orange["code"] == "A-ORA"
    # picking a brand turns an automatic code into one with the brand, the old code still finds the spool
    await svc(hass, "update_spool", {"spool": "A-ORA", "brand": "Alzament", "code": "A-ORA"})
    inv = await svc(hass, "get_inventory", {}, True)
    sp = next(s for s in inv["spools"] if s["id"] == orange["id"])
    assert sp["code"] == "A-ORA-ALZ" and sp["old_codes"] == ["A-ORA"]
    await svc(hass, "assign_slot", {"slot": "2", "spool": "A-ORA"})
    await hass.async_block_till_done()
    assert hass.states.get("sensor.filament_slot_2").attributes["code"] == "A-ORA-ALZ"
    # a hand made code stays
    own = (await svc(hass, "add_spool", {"code": "MOJA-1", "material": "PLA", "color_name": "Modrá", "color": "#0000FF"}, True))["spool"]
    await svc(hass, "update_spool", {"spool": "MOJA-1", "brand": "Sunlu"})
    inv = await svc(hass, "get_inventory", {}, True)
    assert next(s for s in inv["spools"] if s["id"] == own["id"])["code"] == "MOJA-1"

    # technical materials and a material of your own
    pa = (await svc(hass, "add_spool", {"brand": "Bambu Lab", "material": "PA6-CF", "color_name": "Čierna", "color": "#000000"}, True))["spool"]
    assert pa["code"] == "N6K-CIE-BL"
    res = await svc(hass, "set_material", {"material": "PEBA"}, True)
    assert res == {"material": "PEBA", "code_prefix": "PEB"}
    peba = (await svc(hass, "add_spool", {"brand": "Bambu Lab", "material": "PEBA", "color_name": "Biela", "color": "#FFFFFF"}, True))["spool"]
    assert peba["code"] == "PEB-BIE-BL"
    import pytest
    from homeassistant.exceptions import ServiceValidationError

    with pytest.raises(ServiceValidationError):
        await svc(hass, "set_material", {"material": "PETG"})
    with pytest.raises(ServiceValidationError):
        await svc(hass, "set_material", {"material": "Moje", "code_prefix": "AP"})  # PLA+ uses AP
    mats = entry.runtime_data.materials()
    assert {"name": "PEBA", "prefix": "PEB", "group": "own"} in mats
    assert {"name": "PEEK", "prefix": "K", "group": "hot"} in mats
    await svc(hass, "set_material", {"material": "PEBA", "remove": True}, True)
    assert not any(m["name"] == "PEBA" for m in entry.runtime_data.materials())

    # the card shows the printer model instead of a serial number
    hass.config_entries.async_update_entry(entry, data={**entry.data, "printer_name": "03919C431400319"})
    dev = dr.async_get(hass)
    printer = next(d for d in dev.devices.values() if d.name == "A1_03919C431400319")
    dev.async_update_device(printer.id, manufacturer="Bambu Lab", model="A1")
    assert entry.runtime_data.printer_name == "Bambu Lab A1"
    dev.async_update_device(printer.id, name_by_user="Dielňa")
    assert entry.runtime_data.printer_name == "Dielňa"
    # serials with letters beyond hex are skipped too
    hass.config_entries.async_update_entry(entry, data={**entry.data, "printer_name": "22E8BJ590800123"})
    assert entry.runtime_data.printer_name == "Dielňa"
    # renaming the entry wins
    old_title = entry.title
    hass.config_entries.async_update_entry(entry, title="Druckbimbo")
    assert entry.runtime_data.printer_name == "Druckbimbo"
    hass.config_entries.async_update_entry(entry, title=old_title)
    assert entry.runtime_data.printer_name == "Dielňa"


def add_image(hass: HomeAssistant, bambu, unique_id: str, object_id: str, translation_key: str | None = None) -> str:
    from homeassistant.helpers import entity_registry as er

    return er.async_get(hass).async_get_or_create(
        "image", "bambu_lab", unique_id, config_entry=bambu, suggested_object_id=object_id, translation_key=translation_key
    ).entity_id


async def test_cover_image_is_found(hass: HomeAssistant, bambu, hass_ws_client) -> None:
    """The picture of the print is found by unique id; other images are not used."""
    add_image(hass, bambu, f"{SERIAL}_pick_image", "a1_vyber_objektov", "pick_image")
    add_image(hass, bambu, f"{SERIAL}_p1p_camera", "a1_kamera", "p1p_camera")
    cover = add_image(hass, bambu, f"{SERIAL}_cover_image", "a1_nahlad_tlace", "cover_image")
    entry = await setup(hass, bambu)
    assert entry.data["entities"]["cover_image"] == cover == "image.a1_nahlad_tlace"
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": f"{D}/subscribe"})
    assert (await client.receive_json())["success"]
    data = (await client.receive_json())["event"]
    assert data["printer"]["entities"]["cover_image"] == cover
    # shown on the card only: its changes are not printer events
    assert "cover_image" not in entry.runtime_data.entities


async def test_cover_image_optional_and_added_on_next_start(hass: HomeAssistant, bambu) -> None:
    add_image(hass, bambu, f"{SERIAL}_pick_image", "a1_vyber_objektov", "pick_image")
    entry = await setup(hass, bambu)
    assert "cover_image" not in entry.data["entities"]
    assert "cover_image" not in entry.runtime_data.snapshot_for_panel()["printer"]["entities"]
    # an existing set-up gets it on the next start; a unique id of another form falls back to the translation key
    cover = add_image(hass, bambu, "something_else", "a1_obalka", "cover_image")
    await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert entry.data["entities"]["cover_image"] == cover
    assert entry.runtime_data.snapshot_for_panel()["printer"]["entities"]["cover_image"] == cover


def add_camera(hass: HomeAssistant, bambu, unique_id: str, object_id: str, translation_key: str | None = None) -> str:
    from homeassistant.helpers import entity_registry as er

    return er.async_get(hass).async_get_or_create(
        "camera", "bambu_lab", unique_id, config_entry=bambu, suggested_object_id=object_id, translation_key=translation_key
    ).entity_id


async def test_printer_camera_is_found(hass: HomeAssistant, bambu) -> None:
    """The printer's camera is found by unique id, apart from the camera chosen in the options."""
    camera = add_camera(hass, bambu, f"{SERIAL}_camera", "a1_moja_kamera", "camera")
    image = add_image(hass, bambu, f"{SERIAL}_p1p_camera", "a1_snimka", "p1p_camera")
    entry = await setup(hass, bambu)
    shown = entry.runtime_data.snapshot_for_panel()["printer"]["entities"]
    assert shown["printer_camera"] == camera == "camera.a1_moja_kamera"
    assert shown["printer_camera_image"] == image
    assert "camera" not in shown  # only the option puts a camera on the card
    assert not {camera, image} & set(entry.runtime_data.entities.values())
    hass.config_entries.async_update_entry(entry, options={**entry.options, "camera_entity": "camera.door"})
    await hass.async_block_till_done()
    assert entry.runtime_data.snapshot_for_panel()["printer"]["entities"]["camera"] == "camera.door"


async def test_printer_camera_optional_and_added_on_next_start(hass: HomeAssistant, bambu) -> None:
    from custom_components.bambu_filament_organiser.diagnostics import async_get_config_entry_diagnostics

    entry = await setup(hass, bambu)
    assert not {"printer_camera", "printer_camera_image"} & set(entry.runtime_data.snapshot_for_panel()["printer"]["entities"])
    # unique ids of another form fall back to the translation key
    camera = add_camera(hass, bambu, "something_else", "a1_cam", "camera")
    image = add_image(hass, bambu, "another_one", "a1_cam_image", "p1p_camera")
    secret = {"access_token": "SECRET1", "entity_picture": "/api/camera_proxy/camera.a1_cam?token=SECRET2"}
    hass.states.async_set(camera, "idle", secret)
    hass.states.async_set(image, "unavailable", secret)
    await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    shown = entry.runtime_data.snapshot_for_panel()["printer"]["entities"]
    assert (shown["printer_camera"], shown["printer_camera_image"]) == (camera, image)
    result = await async_get_config_entry_diagnostics(hass, entry)
    text = str(result)
    assert "SECRET" not in text and "token=" not in text
    assert "{'found': True, 'usable': True}" in text and "{'found': True, 'usable': False}" in text


async def test_filament_manager_brand_spelling(hass: HomeAssistant, bambu) -> None:
    """Issue #45: the vendor's "eSUN" is the known brand "eSun"."""
    from homeassistant.helpers import entity_registry as er

    entry = await setup(hass, bambu)
    mgr = entry.runtime_data
    er.async_get(hass).async_get_or_create(
        "sensor", "bambu_lab", "filament_inventory_me_filament_inventory", config_entry=bambu, suggested_object_id="filament_inventory"
    )
    ours = (await svc(hass, "add_spool", {"brand": "eSun", "material": "PLA", "color_name": "Black", "color": "#000000"}, True))["spool"]
    fm = [{"id": "e1", "vendor": "eSUN", "name": "PLA+", "type": "PLA", "color": "FF0000FF", "remaining_g": 1000, "total_g": 1000, "rfid": ""}]
    hass.states.async_set("sensor.filament_inventory", "1", {"spools": fm})
    await svc(hass, "filament_manager_import", {"add": ["e1"]}, response=True)
    new = next(s for s in mgr.spools() if s.get("fm_id") == "e1")
    assert new["brand"] == mgr.find(ours["id"])["brand"] == "eSun"


async def test_stored_brand_spelling_heals(hass: HomeAssistant, bambu, hass_storage) -> None:
    hass_storage["bambu_filament_organiser"] = {
        "version": 1,
        "key": "bambu_filament_organiser",
        "data": {
            "spools": {
                "s1": {"id": "s1", "code": "A-RED-ESU", "material": "PLA", "color_name": "Red", "brand": "eSUN", "remaining_g": 612, "net_g": 1000, "fm_id": "e1"},
            },
            "templates": {"t1": {"id": "t1", "name": "Red", "brand": "eSUN", "material": "PLA"}},
            "slots": {},
            "prints": [],
            "tares": {},
            "codes_v": 2,
        },
    }
    entry = await setup(hass, bambu)
    mgr = entry.runtime_data
    spool = mgr.find("s1")
    assert spool["brand"] == "eSun"
    assert (spool["code"], spool["remaining_g"], spool["fm_id"]) == ("A-RED-ESU", 612, "e1")
    assert mgr.data["templates"]["t1"]["brand"] == "eSun"


async def test_brand_spelling_on_add_import_and_set_brand(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    mgr = entry.runtime_data
    added = (await svc(hass, "add_spool", {"brand": "ESUN", "material": "PLA"}, True))["spool"]
    assert added["brand"] == "eSun"
    await svc(hass, "import_spools", {"spools": [{"brand": "ESUN", "material": "PETG"}]}, True)
    assert [s["brand"] for s in mgr.spools()] == ["eSun", "eSun"]

    # a brand only one spool has: editing that spool corrects the spelling, another spool follows it
    one = (await svc(hass, "add_spool", {"brand": "acme", "material": "PLA"}, True))["spool"]
    await svc(hass, "update_spool", {"spool": one["id"], "brand": "Acme"})
    assert mgr.find(one["id"])["brand"] == "Acme"
    two = (await svc(hass, "add_spool", {"brand": "ACME", "material": "PLA"}, True))["spool"]
    assert two["brand"] == "Acme"

    # an own brand's spelling is used, and changing it renames its spools and templates
    await svc(hass, "set_brand", {"brand": "Moja Firma"}, True)
    mine = (await svc(hass, "add_spool", {"brand": "moja firma", "material": "PLA"}, True))["spool"]
    assert mine["brand"] == "Moja Firma"
    await svc(hass, "save_template", {"name": "Mine", "brand": "MOJA FIRMA", "material": "PLA"}, True)
    code = mine["code"]
    await svc(hass, "set_brand", {"brand": "Moja FIRMA"}, True)
    assert (mgr.find(mine["id"])["brand"], mgr.find(mine["id"])["code"]) == ("Moja FIRMA", code)
    assert [t["brand"] for t in mgr.data["templates"].values()] == ["Moja FIRMA"]


async def test_discovery_big_printers(hass: HomeAssistant) -> None:
    """Two AMS, an AMS HT, an AMS 3H rack and two external spools are numbered like the printer."""
    from homeassistant.helpers import device_registry as dr, entity_registry as er

    from pytest_homeassistant_custom_component.common import MockConfigEntry

    from custom_components.bambu_filament_organiser.discovery import discover, rack_number

    serial = "0948BB540200427"
    entry = MockConfigEntry(domain="bambu_lab", title="H3C", data={"serial": serial, "device_type": "H3C"})
    entry.add_to_hass(hass)
    ent, dev = er.async_get(hass), dr.async_get(hass)
    printer = dev.async_get_or_create(config_entry_id=entry.entry_id, identifiers={("bambu_lab", serial)}, name=f"H3C_{serial}")
    for key in ("print_status", "print_weight"):
        ent.async_get_or_create("sensor", "bambu_lab", f"{serial}_{key}", config_entry=entry, device_id=printer.id)
    units = [("AMSB", "AMS_2", 4), ("AMSA", "AMS_1", 4), ("HT01", "AMS_128", 1), ("RACK", "AMS_3H", 9)]
    for ams_serial, suffix, count in units:
        d = dev.async_get_or_create(config_entry_id=entry.entry_id, identifiers={("bambu_lab", ams_serial)}, name=f"H3C_{serial}_{suffix}")
        for n in range(1, count + 1):
            ent.async_get_or_create("sensor", "bambu_lab", f"H3C_{serial}_AMS_{ams_serial}_tray_{n}", config_entry=entry, device_id=d.id)
    for suffix in ("", "2"):
        ent.async_get_or_create("sensor", "bambu_lab", f"H3C_{serial}_ExternalSpool{suffix}_external_spool", config_entry=entry)
    found = discover(hass, entry.entry_id, serial)
    trays = {k[5:]: v for k, v in found.items() if k.startswith("tray:")}
    assert {"1", "4", "2-1", "2-4", "ht1", "3-1", "3-9", "ext", "ext2"} <= set(trays)
    assert len(trays) == 4 + 4 + 1 + 9 + 2
    assert rack_number(hass, trays) == 3


async def test_discovery_a2l_ams_lite(hass: HomeAssistant) -> None:
    """The AMS Lite of an A2L is AMS number 17 (device …_AMS_17), not a rack AMS (issue #54)."""
    from homeassistant.helpers import device_registry as dr, entity_registry as er

    from pytest_homeassistant_custom_component.common import MockConfigEntry

    from custom_components.bambu_filament_organiser.discovery import discover, rack_number

    serial = "26A8BB540200427"
    entry = MockConfigEntry(domain="bambu_lab", title="A2L", data={"serial": serial, "device_type": "A2L"})
    entry.add_to_hass(hass)
    ent, dev = er.async_get(hass), dr.async_get(hass)
    ams = dev.async_get_or_create(config_entry_id=entry.entry_id, identifiers={("bambu_lab", "LITE")}, name=f"A2L_{serial}_AMS_17")
    for n in range(1, 5):
        ent.async_get_or_create("sensor", "bambu_lab", f"A2L_{serial}_AMS_LITE_tray_{n}", config_entry=entry, device_id=ams.id)
    found = discover(hass, entry.entry_id, serial)
    trays = {k[5:]: v for k, v in found.items() if k.startswith("tray:")}
    assert set(trays) == {"17-1", "17-2", "17-3", "17-4"}
    assert rack_number(hass, trays) is None


async def test_nfc_qr_label_asks_for_slot(hass: HomeAssistant, bambu) -> None:
    from homeassistant.helpers import device_registry as dr
    from pytest_homeassistant_custom_component.common import MockConfigEntry

    calls = []

    async def fake_notify(call):
        calls.append(call.data)

    hass.services.async_register("notify", "mobile_app_pixel_8", fake_notify)
    entry = await setup(hass, bambu)
    phone_entry = MockConfigEntry(domain="mobile_app")
    phone_entry.add_to_hass(hass)
    phone = dr.async_get(hass).async_get_or_create(config_entry_id=phone_entry.entry_id, identifiers={("mobile_app", "p8")}, name="Pixel 8")
    # empty slot 4 in the AMS, a PETG spool from the shelf
    await svc(hass, "add_spool", {"material": "PETG", "color_name": "Modrá", "color": "#0000FF", "remaining_g": 900})
    mgr = entry.runtime_data
    spool = next(s for s in mgr.spools() if s["material"] == "PETG")
    hass.bus.async_fire("tag_scanned", {"tag_id": f"bfo-{spool['id']}", "device_id": phone.id})
    await hass.async_block_till_done()
    assert len(calls) == 1
    actions = calls[0]["data"]["actions"]
    assert 1 < len(actions) <= 6
    # slot 3 reports PETG and is free, so it comes first; the empty slot 4 next
    assert actions[0]["action"] == f"BFO|{spool['id']}|3|{entry.entry_id}"
    assert actions[1]["action"] == f"BFO|{spool['id']}|4|{entry.entry_id}"
    hass.bus.async_fire("mobile_app_notification_action", {"action": actions[0]["action"]})
    await hass.async_block_till_done()
    assert mgr.slot_of(spool["id"]) == "3"
    assert hass.states.get("select.filament_slot_3_spool").state != "unknown"
    # scan again: now it can be taken out; a code works as tag too
    hass.bus.async_fire("tag_scanned", {"tag_id": spool["code"], "device_id": phone.id})
    await hass.async_block_till_done()
    out = calls[1]["data"]["actions"][-1]["action"]
    assert out == f"BFO|{spool['id']}|-"
    hass.bus.async_fire("mobile_app_notification_action", {"action": out})
    await hass.async_block_till_done()
    assert mgr.slot_of(spool["id"]) is None
    # unknown tags are ignored
    hass.bus.async_fire("tag_scanned", {"tag_id": "something-else", "device_id": phone.id})
    await hass.async_block_till_done()
    assert len(calls) == 2


async def test_manual_pick_is_remembered(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    mgr = entry.runtime_data
    # two black PLA spools; the user picks the fuller one by hand in slot 1
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 300})
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 900})
    full = next(s for s in mgr.spools() if s["remaining_g"] == 900)
    await svc(hass, "assign_slot", {"slot": "1", "spool": full["code"]})
    assert full["ams_color"] == "#000000"
    # it is taken out and put back: paired exactly to the remembered spool, not the emptier one
    await svc(hass, "assign_slot", {"slot": "1"})
    set_tray(hass, 1, "", "#00000000", empty=True)
    await hass.async_block_till_done()
    set_tray(hass, 1, "PLA", "#000000FF")
    await hass.async_block_till_done()
    assert mgr.data["slots"].get("1") == full["id"]


async def test_filament_manager_import(hass: HomeAssistant, bambu) -> None:
    from homeassistant.exceptions import ServiceValidationError
    from homeassistant.helpers import entity_registry as er

    import pytest

    entry = await setup(hass, bambu)
    mgr = entry.runtime_data
    with pytest.raises(ServiceValidationError):
        await svc(hass, "filament_manager_preview", response=True)
    er.async_get(hass).async_get_or_create(
        "sensor", "bambu_lab", "filament_inventory_me_filament_inventory", config_entry=bambu, suggested_object_id="filament_inventory"
    )
    await svc(hass, "add_spool", {"brand": "Bambu Lab", "material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 640})
    ours = next(iter(mgr.spools()))
    fm = [
        {"id": "f1", "vendor": "Bambu Lab", "name": "PLA Basic", "type": "PLA", "color": "000000FF", "remaining_g": 500, "total_g": 1000, "rfid": ""},
        {"id": "f2", "vendor": "Bambu Lab", "name": "PETG HF", "type": "PETG", "color": "#2850E0FF", "remaining_g": 1000, "total_g": 1000, "rfid": "ABC123"},
    ]
    hass.states.async_set("sensor.filament_inventory", "2", {"spools": fm})
    plan = await svc(hass, "filament_manager_preview", response=True)
    assert [r["fm_id"] for r in plan["add"]] == ["f2"]
    assert [r["spool_id"] for r in plan["same"]] == [ours["id"]]
    assert [r["fm_id"] for r in plan["diff"]] == ["f1"]
    # import: the new one is added, the same one is only linked and keeps our grams
    res = await svc(hass, "filament_manager_import", {"add": ["f2"], "link": {"f1": ours["id"]}}, response=True)
    assert res == {"added": 1, "linked": 1, "diff": 1}
    assert mgr.find(ours["id"])["remaining_g"] == 640
    new = next(s for s in mgr.spools() if s.get("fm_id") == "f2")
    assert new["material"] == "PETG HF" and new["finish"] == "" and new["remaining_g"] == 1000 and new["brand"] == "Bambu Lab"
    assert new["product"] == ""  # the material already says PETG HF
    # a second preview has nothing new
    plan = await svc(hass, "filament_manager_preview", response=True)
    assert plan["add"] == [] and plan["same"] == [] and len(plan["linked"]) == 2 and plan["can_undo"]
    # undo removes what was added and the link, our spool stays
    res = await svc(hass, "filament_manager_undo", response=True)
    assert res == {"removed": 1, "kept": 0, "unlinked": 1}
    assert len(mgr.spools()) == 1 and not mgr.find(ours["id"]).get("fm_id")
    with pytest.raises(ServiceValidationError):
        await svc(hass, "filament_manager_undo")


async def test_filament_manager_entry_replaced_by_bambu(hass: HomeAssistant, bambu) -> None:
    """Issue #2: the spool was linked to an entry Bambu replaced by a new one with RFID; link it, no duplicate."""
    from homeassistant.helpers import entity_registry as er

    entry = await setup(hass, bambu, {"fm_daily": True})
    mgr = entry.runtime_data
    er.async_get(hass).async_get_or_create(
        "sensor", "bambu_lab", "filament_inventory_me_filament_inventory", config_entry=bambu, suggested_object_id="filament_inventory"
    )
    blue = (await svc(hass, "add_spool", {"brand": "Bambu Lab", "material": "PLA", "color_name": "Modrá", "color": "#0A2989", "remaining_g": 640}, True))["spool"]
    red = (await svc(hass, "add_spool", {"brand": "Bambu Lab", "material": "PLA", "color_name": "Červená", "color": "#C12E1F", "remaining_g": 300}, True))["spool"]
    mgr.find(blue["id"])["fm_id"] = "18680513"  # imported before, the entry is gone now
    mgr.find(red["id"])["fm_id"] = "777"
    fm = [
        {"id": "24530856", "vendor": "Bambu Lab", "name": "PLA Basic", "type": "PLA", "color": "0A2989FF", "remaining_g": 1000, "total_g": 1000, "rfid": "A1B2C3D4"},
        {"id": "31", "vendor": "Bambu Lab", "name": "PLA Basic", "type": "PLA", "color": "C12E1FFF", "remaining_g": 1000, "total_g": 1000, "rfid": "E5F6"},
    ]
    hass.states.async_set("sensor.filament_inventory", "2", {"spools": fm})
    plan = await svc(hass, "filament_manager_preview", response=True)
    assert {r["fm_id"]: r["spool_id"] for r in plan["same"]} == {"24530856": blue["id"], "31": red["id"]}
    assert plan["add"] == []
    # the daily check does not offer them as new spools
    await mgr.inv._fm_daily()
    assert f"{D}_fm_new" not in notes(hass)
    # a link replaces the old id; the same entry in add and link is only linked
    res = await svc(hass, "filament_manager_import", {"add": ["24530856", "31"], "link": {"24530856": blue["id"], "31": red["id"]}}, response=True)
    assert res["added"] == 0 and res["linked"] == 2
    assert len(mgr.spools()) == 2
    assert mgr.find(blue["id"])["fm_id"] == "24530856" and mgr.find(blue["id"])["remaining_g"] == 640
    assert mgr.find(red["id"])["fm_id"] == "31"
    plan = await svc(hass, "filament_manager_preview", response=True)
    assert plan["add"] == [] and plan["same"] == [] and len(plan["linked"]) == 2
    # spools imported before 1.2.0 get the exact product name; only an empty field is filled
    assert mgr.find(blue["id"])["product"] == "PLA Basic"  # the preview filled it already
    mgr.find(red["id"])["product"] = "My PLA"
    mgr.find(blue["id"])["product"] = ""
    assert mgr.fm_fill_products() == 1
    assert mgr.find(blue["id"])["product"] == "PLA Basic" and mgr.find(blue["id"])["material"] == "PLA"
    assert mgr.find(red["id"])["product"] == "My PLA" and mgr.find(blue["id"])["code"]
    # undo puts the old ids back
    await svc(hass, "filament_manager_undo", response=True)
    assert mgr.find(blue["id"])["fm_id"] == "18680513" and mgr.find(red["id"])["fm_id"] == "777"
    # a spool linked to an entry that still exists is not moved to another entry
    mgr.find(red["id"])["fm_id"] = "31"
    res = await svc(hass, "filament_manager_import", {"add": [], "link": {"24530856": red["id"]}}, response=True)
    assert res["linked"] == 0 and mgr.find(red["id"])["fm_id"] == "31"


async def test_spool_templates(hass: HomeAssistant, bambu) -> None:
    """Issue #5: the same filament in another colour is added from a template; only the colour is new."""
    from homeassistant.exceptions import ServiceValidationError

    import pytest

    entry = await setup(hass, bambu)
    mgr = entry.runtime_data
    yellow = (await svc(hass, "add_spool", {"brand": "Gembird", "material": "ABS", "color_name": "Yellow", "color": "#F5D328",
                                            "net_g": 1000, "price": 17.9, "tare_g": 180, "remaining_g": 420}, True))["spool"]
    tpl = (await svc(hass, "save_template", {"spool": yellow["code"]}, True))["template"]
    assert tpl["name"] == "Gembird ABS 1 kg"
    assert {k: tpl[k] for k in ("brand", "material", "finish", "net_g", "price", "tare_g")} == {
        "brand": "Gembird", "material": "ABS", "finish": "", "net_g": 1000.0, "price": 17.9, "tare_g": 180.0}
    assert "color" not in tpl and "color_name" not in tpl
    # saving the same spool again does not make a second template
    again = (await svc(hass, "save_template", {"spool": yellow["id"]}, True))["template"]
    assert again["id"] == tpl["id"] and len(mgr.templates()) == 1
    # a new spool from the template: only colour and colour name, a full spool, its own code
    red = (await svc(hass, "add_spool", {"template": "gembird abs 1 kg", "color_name": "Red", "color": "#C8202A"}, True))["spool"]
    assert (red["brand"], red["material"], red["net_g"], red["price"], red["tare_g"], red["remaining_g"]) == ("Gembird", "ABS", 1000.0, 17.9, 180.0, 1000.0)
    assert red["color"] == "#C8202A" and red["code"] != yellow["code"] and red["code"].startswith("B-")
    # fields given in the call win over the template
    small = (await svc(hass, "add_spool", {"template": tpl["id"], "color": "#2850E0", "price": 15, "remaining_g": 300}, True))["spool"]
    assert small["price"] == 15.0 and small["remaining_g"] == 300.0 and small["brand"] == "Gembird"
    # rename; another template cannot take the same name
    await svc(hass, "save_template", {"template": tpl["id"], "name": "Gembird ABS"})
    assert [t["name"] for t in mgr.templates()] == ["Gembird ABS"]
    other = (await svc(hass, "save_template", {"brand": "Sunlu", "material": "PLA", "net_g": 1000}, True))["template"]
    assert other["name"] == "Sunlu PLA 1 kg" and other["price"] is None
    with pytest.raises(ServiceValidationError):
        await svc(hass, "save_template", {"template": other["id"], "name": "gembird abs"})
    with pytest.raises(ServiceValidationError):
        await svc(hass, "save_template", {"name": "Nothing"})
    # templates are shared by all printers and go to the card
    assert set(mgr.inv.data["templates"]) == {tpl["id"], other["id"]}
    assert [t["name"] for t in mgr.snapshot_for_panel()["templates"]] == ["Gembird ABS", "Sunlu PLA 1 kg"]
    # remove; spools added from it stay
    assert (await svc(hass, "remove_template", {"template": "Gembird ABS"}, True)) == {"removed": "Gembird ABS"}
    assert [t["name"] for t in mgr.templates()] == ["Sunlu PLA 1 kg"] and mgr.find(red["id"])
    with pytest.raises(ServiceValidationError):
        await svc(hass, "remove_template", {"template": "Gembird ABS"})
    with pytest.raises(ServiceValidationError):
        await svc(hass, "add_spool", {"template": "Gembird ABS", "color": "#000000"})


async def _two_printers(hass: HomeAssistant, bambu):
    """The A1 and a P1S with one AMS: (first entry, second entry, entity id prefix of the second)."""
    from homeassistant.helpers import device_registry as dr, entity_registry as er
    from pytest_homeassistant_custom_component.common import MockConfigEntry

    first = await setup(hass, bambu)
    # a second printer: P1S with one AMS
    serial, q = "01P00A391800123", "sensor.p1s_01p00a391800123_"
    entry = MockConfigEntry(domain="bambu_lab", title="P1S", data={"serial": serial, "device_type": "P1S"})
    entry.add_to_hass(hass)
    ent, dev = er.async_get(hass), dr.async_get(hass)
    printer = dev.async_get_or_create(config_entry_id=entry.entry_id, identifiers={("bambu_lab", serial)}, name=f"P1S_{serial}", model="P1S", manufacturer="Bambu Lab")
    ams = dev.async_get_or_create(config_entry_id=entry.entry_id, identifiers={("bambu_lab", "AMS0002")}, name=f"P1S_{serial}_AMS_1", via_device=("bambu_lab", serial))
    for key in ("print_status", "print_weight", "print_progress", "subtask_name", "active_tray"):
        ent.async_get_or_create("sensor", "bambu_lab", f"{serial}_{key}", config_entry=entry, device_id=printer.id, suggested_object_id=f"p1s_{serial.lower()}_{key}")
    for n in range(1, 5):
        ent.async_get_or_create("sensor", "bambu_lab", f"P1S_{serial}_AMS_AMS0002_tray_{n}", config_entry=entry, device_id=ams.id, suggested_object_id=f"p1s_{serial.lower()}_ams_1_tray_{n}")
        hass.states.async_set(q + f"ams_1_tray_{n}", "Generic PLA", {"type": "PLA", "color": "#000000FF", "empty": False, "active": False, "remain": 100})
    hass.states.async_set(q + "print_status", "idle")
    hass.states.async_set(q + "print_weight", "0")
    hass.states.async_set(q + "print_progress", "0")

    # the flow offers only the printer that is not set up yet
    result = await hass.config_entries.flow.async_init(D, context={"source": config_entries.SOURCE_USER})
    assert result["step_id"] == "confirm" and result["description_placeholders"]["printer"].startswith("P1S")
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"use_found": True})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    second = result["result"]
    await hass.async_block_till_done()
    return first, second, q


async def test_two_printers_share_the_inventory(hass: HomeAssistant, bambu) -> None:
    from homeassistant.helpers import device_registry as dr, entity_registry as er

    from pytest_homeassistant_custom_component.common import MockConfigEntry

    first, second, q = await _two_printers(hass, bambu)
    a, b = first.runtime_data, second.runtime_data
    assert a.is_primary and not b.is_primary and b.prefix == "p1s"
    # entities of the second printer carry its name; the inventory sensors exist once
    assert hass.states.get("sensor.filament_p1s_slot_1") is not None
    assert hass.states.get("sensor.filament_slot_1") is not None
    assert hass.states.get("sensor.filament_p1s_stock") is None

    # one shared inventory; a spool moved to the other printer leaves the first one
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 800, "slot": "1"})
    spool = next(iter(a.spools()))
    assert b.find(spool["code"]) is spool
    assert a.slot_of(spool["id"]) == "1"
    await svc(hass, "assign_slot", {"slot": "2", "spool": spool["code"], "printer": "P1S"})
    assert a.slot_of(spool["id"]) is None and b.slot_of(spool["id"]) == "2"
    # a print on the second printer counts down the shared spool
    hass.states.async_set(q + "print_status", "running")
    hass.states.async_set(q + "print_weight", "30", {"AMS 1 Tray 2": 30})
    await hass.async_block_till_done()
    hass.states.async_set(q + "print_status", "finish")
    await hass.async_block_till_done()
    assert a.find(spool["id"])["remaining_g"] == 770
    assert b.data["print_count"] == 1 and a.data["print_count"] == 0
    hass.states.async_set(q + "print_status", "idle")
    # a card of the first printer hears of the second one's state (its chip)
    pushed = []
    unsub = async_dispatcher_connect(hass, SIGNAL_UPDATE, callback(lambda: pushed.append(a.snapshot_for_panel()["printers"][1]["status"])))
    hass.states.async_set(q + "print_status", "pause")
    await hass.async_block_till_done()
    assert "pause" in pushed
    hass.states.async_set(q + "print_status", "idle")
    await hass.async_block_till_done()
    unsub()
    # both printers print at the same time, each counts down only its own spools
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Biela", "color": "#FFFFFF", "remaining_g": 500, "slot": "2"})
    white = next(s for s in a.spools() if s["color_name"] == "Biela")
    hass.states.async_set(P + "stav_tlace", "running")
    hass.states.async_set(P + "vaha_tlace", "12", {"AMS 1 Tray 2": 12})
    hass.states.async_set(q + "print_status", "running")
    hass.states.async_set(q + "print_weight", "50", {"AMS 1 Tray 2": 50})
    await hass.async_block_till_done()
    assert a.data["job"] is not None and b.data["job"] is not None
    hass.states.async_set(q + "print_progress", "40")
    hass.states.async_set(q + "print_status", "failed")  # the P1S print fails at 40 %
    hass.states.async_set(P + "priebeh_tlace", "100")
    hass.states.async_set(P + "stav_tlace", "finish")
    await hass.async_block_till_done()
    assert a.find(white["id"])["remaining_g"] == 488  # A1: 12 g from its slot 2
    assert a.find(spool["id"])["remaining_g"] == 750  # P1S: 40 % of 50 g from its slot 2
    assert a.data["print_count"] == 1 and b.data["print_count"] == 2
    # the panel sees both printers
    snap = a.snapshot_for_panel()
    assert [p["name"] for p in snap["printers"]] == [a.printer_name, "P1S"]
    assert next(s for s in snap["spools"] if s["id"] == spool["id"])["elsewhere"].startswith("P1S")
    # unknown printer in an action
    import pytest
    from homeassistant.exceptions import ServiceValidationError

    with pytest.raises(ServiceValidationError):
        await svc(hass, "assign_slot", {"slot": "1", "printer": "X9"})
    # unloading one printer keeps the other working
    await hass.config_entries.async_unload(second.entry_id)
    await svc(hass, "assign_slot", {"slot": "1", "spool": spool["code"]})
    assert a.slot_of(spool["id"]) == "1"


async def test_multicolour_spool(hass: HomeAssistant, bambu) -> None:
    await setup(hass, bambu)
    sp = (await svc(hass, "add_spool", {"material": "PLA Silk", "color_name": "Zlatá strieborná", "color": "#D4A640", "finish": "dual", "colors": "#c8ccd2"}, True))["spool"]
    assert sp["finish"] == "dual" and sp["colors"] == "#C8CCD2"
    up = (await svc(hass, "update_spool", {"spool": sp["id"], "finish": "gradient", "colors": ["#ff6a2b", "#b0207a"]}, True))["spool"]
    assert up["finish"] == "gradient" and up["colors"] == "#FF6A2B,#B0207A"
    st = (await svc(hass, "add_spool", {"material": "PLA", "color_name": "Kameň", "finish": "stone"}, True))["spool"]
    assert st["finish"] == "stone"


async def test_price_entity_running_cost_and_stats(hass: HomeAssistant, bambu) -> None:
    hass.config.currency = "EUR"
    hass.states.async_set("sensor.plug_energy", "10.0", {"unit_of_measurement": "kWh", "device_class": "energy"})
    hass.states.async_set("sensor.tempo_price", "0.20", {"unit_of_measurement": "EUR/kWh"})
    entry = await setup(hass, bambu, {"energy_price": 0.25, "energy_sensor": "sensor.plug_energy", "energy_price_entity": "sensor.tempo_price"})
    mgr = entry.runtime_data
    await svc(hass, "add_spool", {"brand": "Sunlu", "material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 1000, "price": 20, "slot": "1"})
    hass.states.async_set(P + "stav_tlace", "running")
    hass.states.async_set(P + "vaha_tlace", "50", {"AMS 1 Tray 1": 50.0, "unit_of_measurement": "g"})
    await hass.async_block_till_done()
    # 0.2 kWh at 0.20, then the tariff changes: 0.2 kWh at 500 EUR/MWh = 0.50 per kWh
    hass.states.async_set("sensor.plug_energy", "10.2", {"unit_of_measurement": "kWh"})
    mgr._energy_tick()
    hass.states.async_set("sensor.tempo_price", "500", {"unit_of_measurement": "EUR/MWh"})
    hass.states.async_set("sensor.plug_energy", "10.4", {"unit_of_measurement": "kWh"})
    hass.states.async_set(P + "stav_tlace", "finish")
    await hass.async_block_till_done()
    cost = hass.states.get("sensor.filament_last_print").attributes["cost"]
    assert cost["energy"] == 0.14 and cost["energy_price_avg"] == 0.35 and cost["energy_price_source"] == "entity"
    attrs = hass.states.get("sensor.filament_print_cost").attributes
    assert attrs["energy_price_source"] == "entity"
    month = mgr.data["months"][mgr._month()]
    assert month["mat"] == {"PLA": [50.0, 1.0, 0.0]} and month["brand"] == {"Sunlu": [50.0, 1.0, 0.0]}
    # without a number the fixed price is used
    hass.states.async_set("sensor.tempo_price", "unavailable")
    assert mgr.price_now() == (0.25, "fixed")


async def test_drying_and_humidity(hass: HomeAssistant, bambu) -> None:
    hass.states.async_set("sensor.box_humidity", "30", {"unit_of_measurement": "%", "device_class": "humidity"})
    entry = await setup(hass, bambu, {"dry_days": 30, "humidity_sensor": "sensor.box_humidity", "humidity_max": 40})
    mgr = entry.runtime_data
    sp = (await svc(hass, "add_spool", {"material": "PETG", "color_name": "Biela", "dried": "2020-01-01", "slot": "1"}, True))["spool"]
    assert sp["dried"] == "2020-01-01"
    assert [s for s, _sp, _d in mgr.dry_due()] == ["1"]
    mgr._check_dry()
    assert f"{D}_dry" in notes(hass)
    notes(hass).pop(f"{D}_dry")
    mgr._check_dry()  # once per drying
    assert f"{D}_dry" not in notes(hass)
    hass.states.async_set("sensor.box_humidity", "55", {"unit_of_measurement": "%"})
    await hass.async_block_till_done()
    assert f"{D}_humidity" in notes(hass)
    assert mgr.snapshot_for_panel()["humidity"] == {"value": 55.0, "max": 40.0, "high": True}


async def test_filament_manager_daily_offer(hass: HomeAssistant, bambu) -> None:
    from homeassistant.helpers import entity_registry as er

    entry = await setup(hass, bambu, {"fm_daily": True})
    mgr = entry.runtime_data
    er.async_get(hass).async_get_or_create(
        "sensor", "bambu_lab", "filament_inventory_me_filament_inventory", config_entry=bambu, suggested_object_id="filament_inventory"
    )
    fm = [{"id": "f2", "vendor": "Bambu Lab", "name": "PETG HF", "type": "PETG", "color": "#2850E0FF", "remaining_g": 1000, "total_g": 1000, "rfid": ""}]
    hass.states.async_set("sensor.filament_inventory", "1", {"spools": fm})
    await mgr.inv._fm_daily()
    assert f"{D}_fm_new" in notes(hass) and not mgr.spools()
    hass.bus.async_fire("mobile_app_notification_action", {"action": "BFOFM|add"})
    await hass.async_block_till_done()
    assert [s["fm_id"] for s in mgr.spools()] == ["f2"]
    notes(hass).pop(f"{D}_fm_new")
    await mgr.inv._fm_daily()  # nothing new
    assert f"{D}_fm_new" not in notes(hass)


async def test_spool_changed_while_next_print_prepares(hass: HomeAssistant, bambu) -> None:
    """Until the next print really starts, the printer still shows the last one: 100 % and its grams."""
    events = []
    hass.bus.async_listen("bambu_filament_organiser_not_enough_filament", lambda e: events.append(e.data))
    await setup(hass, bambu, {"count_failed": True})
    old = (await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 300, "slot": "1"}, True))["spool"]
    new = (await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 1000}, True))["spool"]
    hass.states.async_set(P + "stav_tlace", "running")
    hass.states.async_set(P + "vaha_tlace", "180", {"AMS 1 Tray 1": 180})
    hass.states.async_set(P + "priebeh_tlace", "50")
    await hass.async_block_till_done()
    hass.states.async_set(P + "priebeh_tlace", "100")
    hass.states.async_set(P + "stav_tlace", "finish")
    await hass.async_block_till_done()

    async def left():
        inv = await svc(hass, "get_inventory", {}, True)
        return {s["id"]: s["remaining_g"] for s in inv["spools"]}

    assert (await left())[old["id"]] == 120.0
    # next print prepares: 100 % and 180 g are still the last print's; the old spool has only 120 g
    hass.states.async_set(P + "stav_tlace", "prepare")
    await hass.async_block_till_done()
    assert events == []  # no check on the grams of the last print
    await svc(hass, "assign_slot", {"slot": "1", "spool": new["id"]})
    hass.states.async_set(P + "vaha_tlace", "40", {"AMS 1 Tray 1": 40})
    hass.states.async_set(P + "priebeh_tlace", "0")
    hass.states.async_set(P + "stav_tlace", "running")
    await hass.async_block_till_done()
    hass.states.async_set(P + "priebeh_tlace", "60")
    await hass.async_block_till_done()
    hass.states.async_set(P + "priebeh_tlace", "100")
    hass.states.async_set(P + "stav_tlace", "finish")
    await hass.async_block_till_done()
    spools = await left()
    assert spools[old["id"]] == 120.0 and spools[new["id"]] == 960.0
    assert events == []

    # a print cancelled while it still prepares used nothing, although the printer shows 100 %
    hass.states.async_set(P + "stav_tlace", "prepare")
    await hass.async_block_till_done()
    hass.states.async_set(P + "stav_tlace", "failed")
    await hass.async_block_till_done()
    assert (await left())[new["id"]] == 960.0
    assert hass.states.get("sensor.filament_print_count").state == "2"
    # and the print after it still ignores the 100 % shown while it prepares
    hass.states.async_set(P + "stav_tlace", "prepare")
    await hass.async_block_till_done()
    await svc(hass, "assign_slot", {"slot": "1", "spool": old["id"]})
    hass.states.async_set(P + "vaha_tlace", "20", {"AMS 1 Tray 1": 20})
    hass.states.async_set(P + "priebeh_tlace", "0")
    hass.states.async_set(P + "stav_tlace", "running")
    await hass.async_block_till_done()
    hass.states.async_set(P + "priebeh_tlace", "100")
    hass.states.async_set(P + "stav_tlace", "finish")
    await hass.async_block_till_done()
    spools = await left()
    assert spools[old["id"]] == 100.0 and spools[new["id"]] == 960.0


async def test_edit_print(hass: HomeAssistant, bambu) -> None:
    import pytest
    from homeassistant.exceptions import ServiceValidationError

    await setup(hass, bambu)
    a = (await svc(hass, "add_spool", {"material": "PLA", "color_name": "Biela", "color": "#FFFFFF", "remaining_g": 500, "price": 20, "slot": "2"}, True))["spool"]
    b = (await svc(hass, "add_spool", {"brand": "Sunlu", "material": "PLA", "color_name": "Biela", "color": "#FFFFFF", "remaining_g": 1000, "price": 10}, True))["spool"]
    hass.states.async_set(P + "stav_tlace", "running")
    # slot 4 has no spool: its 10 g are filament without a spool
    hass.states.async_set(P + "vaha_tlace", "30", {"AMS 1 Tray 2": 20, "AMS 1 Tray 4": 10})
    hass.states.async_set(P + "priebeh_tlace", "50")
    await hass.async_block_till_done()
    hass.states.async_set(P + "stav_tlace", "finish")
    await hass.async_block_till_done()
    assert float(hass.states.get("sensor.filament_unassigned").state) == 10.0
    print_id = hass.states.get("sensor.filament_last_print").attributes["print_id"]

    # slot 2 was really printed from spool b, and slot 4 from spool a (12 g, not 10)
    res = await svc(hass, "edit_print", {"print_id": print_id, "parts": [{"slot": "2", "spool": b["code"], "grams": 20}, {"slot": "4", "spool": a["id"], "grams": 12}]}, True)
    assert res["print"]["edited"] and res["print"]["total_g"] == 32.0 and res["print"]["unassigned_g"] == 0
    inv = await svc(hass, "get_inventory", {}, True)
    by = {s["id"]: s["remaining_g"] for s in inv["spools"]}
    assert by[a["id"]] == 488.0 and by[b["id"]] == 980.0
    assert float(hass.states.get("sensor.filament_unassigned").state) == 0.0
    last = hass.states.get("sensor.filament_last_print")
    assert float(last.state) == 32.0 and [p["code"] for p in last.attributes["parts"]] == [b["code"], a["code"]]
    assert float(hass.states.get("sensor.filament_month_usage").state) == 32.0
    assert hass.states.get("sensor.filament_month_usage").attributes["prints"] == 1

    # a wrong spool changes nothing
    with pytest.raises(ServiceValidationError):
        await svc(hass, "edit_print", {"print_id": print_id, "parts": [{"slot": "2", "spool": "NOPE", "grams": 20}]})
    inv = await svc(hass, "get_inventory", {}, True)
    assert {s["id"]: s["remaining_g"] for s in inv["spools"]}[b["id"]] == 980.0

    # reverting the edited print gives back what it took now
    await svc(hass, "revert_print", {"print_id": print_id})
    inv = await svc(hass, "get_inventory", {}, True)
    by = {s["id"]: s["remaining_g"] for s in inv["spools"]}
    assert by[a["id"]] == 500.0 and by[b["id"]] == 1000.0
    assert float(hass.states.get("sensor.filament_month_usage").state) == 0


async def test_not_enough_waits_for_the_new_print(hass: HomeAssistant, bambu) -> None:
    """Issue #2: the printer shows the new name with the last print's AMS mapping and grams for a moment."""
    calls, events = [], []

    async def fake_notify(call):
        calls.append(call.data)

    hass.services.async_register("notify", "mobile_app_iphone", fake_notify)
    hass.bus.async_listen("bambu_filament_organiser_not_enough_filament", lambda e: events.append(e.data))
    entry = await setup(hass, bambu, {"notify_targets": ["mobile_app_iphone"]})
    set_tray(hass, 4, "PLA", "#FFFFFFFF")
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 800, "slot": "1"})
    red = (await svc(hass, "add_spool", {"material": "PETG", "color_name": "Červená", "color": "#FF0000", "remaining_g": 900, "slot": "3"}, True))["spool"]
    white = (await svc(hass, "add_spool", {"material": "PLA", "color_name": "Biela", "color": "#FFFFFF", "remaining_g": 10, "slot": "4"}, True))["spool"]
    await hass.async_block_till_done()

    async def print_on_slot_4():
        hass.states.async_set(P + "nazov_ulohy", "old job", {"ams_mapping": [None, None, None, {"ams": 0, "tray": 3}]})
        hass.states.async_set(P + "stav_tlace", "prepare")
        await hass.async_block_till_done()
        hass.states.async_set(P + "vaha_tlace", "8.43", {"AMS 1 Tray 4": 8.43})
        hass.states.async_set(P + "priebeh_tlace", "0")
        hass.states.async_set(P + "stav_tlace", "running")
        await hass.async_block_till_done()
        hass.states.async_set(P + "priebeh_tlace", "100")
        hass.states.async_set(P + "stav_tlace", "finish")
        await hass.async_block_till_done()

    async def next_print(steps):
        for step in steps:
            step()
            await hass.async_block_till_done()

    new_name = lambda: hass.states.async_set(P + "nazov_ulohy", "new job", {"ams_mapping": [None, None, None, {"ams": 0, "tray": 3}]})
    new_mapping = lambda: hass.states.async_set(P + "nazov_ulohy", "new job", {"ams_mapping": [{"ams": 0, "tray": 0}, {"ams": 0, "tray": 2}]})
    prepare = lambda: hass.states.async_set(P + "stav_tlace", "prepare")
    progress_0 = lambda: hass.states.async_set(P + "priebeh_tlace", "0")
    weight_0 = lambda: hass.states.async_set(P + "vaha_tlace", "0", {"unit_of_measurement": "g"})
    new_weights = lambda: hass.states.async_set(P + "vaha_tlace", "263.44", {"AMS 1 Tray 1": 25.5, "AMS 1 Tray 3": 237.94})
    running = lambda: hass.states.async_set(P + "stav_tlace", "running")
    finish = lambda: (hass.states.async_set(P + "priebeh_tlace", "100"), hass.states.async_set(P + "stav_tlace", "finish"))

    await print_on_slot_4()  # leaves 1.57 g on the white spool in slot 4
    assert events == []
    # the order of the printer's updates varies; slot 4 must never be checked
    await next_print([new_name, new_mapping, prepare, progress_0, weight_0, new_weights, running, finish])
    await next_print([prepare, new_name, progress_0, new_mapping, new_weights, running, finish])
    # without the last print on record (it ended in an older version)
    entry.runtime_data.data.pop("last_job")
    await next_print([new_name, prepare, progress_0, new_mapping, weight_0, new_weights, running, finish])
    assert events == []
    assert "bambu_filament_organiser_not_enough" not in notes(hass)

    # a real shortfall is reported once the new print's grams are known
    await svc(hass, "update_spool", {"spool": white["id"], "remaining_g": 100})
    await print_on_slot_4()
    await svc(hass, "update_spool", {"spool": red["id"], "remaining_g": 200})
    await next_print([new_name, prepare, progress_0, new_mapping, weight_0])
    assert events == []
    await next_print([new_weights])
    assert [s["slot"] for s in events[-1]["slots"]] == ["3"]
    assert "bambu_filament_organiser_not_enough" in notes(hass)
    assert calls[-1]["data"]["tag"] == "bambu_filament_organiser_not_enough"
    # and taken back when the print's grams change and the spool is enough after all
    smaller = lambda: hass.states.async_set(P + "vaha_tlace", "175.5", {"AMS 1 Tray 1": 25.5, "AMS 1 Tray 3": 150.0})
    await next_print([smaller, running])
    assert len(events) == 1
    assert "bambu_filament_organiser_not_enough" not in notes(hass)
    assert calls[-1] == {"message": "clear_notification", "data": {"tag": "bambu_filament_organiser_not_enough"}}
    await next_print([finish])  # 50 g left in slot 3

    # the same print again: its grams look like the last print's, so the check waits until it really runs
    await next_print([prepare, progress_0, weight_0, smaller])
    assert len(events) == 1
    await next_print([running])
    assert len(events) == 2 and events[-1]["slots"] == [{"slot": "3", "needed_g": 150.0, "left_g": 50.0}]


async def test_notification_types_targets_and_print_done(hass: HomeAssistant, bambu) -> None:
    """1.2.0: each notification type can be off or go to its own notify services; optional print finished."""
    hass.config.currency = "EUR"
    sent: list[tuple[str, dict]] = []

    async def fake(call):
        sent.append((call.service, dict(call.data)))

    hass.services.async_register("notify", "mobile_app_phone", fake)
    hass.services.async_register("notify", "telegram", fake)
    entry = await setup(
        hass,
        bambu,
        {
            "notify_targets": ["mobile_app_phone"],
            "notify_kinds": ["print_done", "low", "unassigned"],
            "notify_by_kind": {"print_done": ["telegram"], "low": []},
        },
    )
    mgr = entry.runtime_data
    assert mgr.notify_targets("low_a-bla") == ["mobile_app_phone"] and mgr.notify_targets("print_done") == ["telegram"]
    assert not mgr.notify_on("slot_1") and mgr.notify_on("tag_x")
    await svc(hass, "add_spool", {"brand": "Sunlu", "material": "PLA", "product": "PLA+ 2.0", "color_name": "Čierna", "color": "#000000", "remaining_g": 1000, "price": 20, "slot": "1"})
    hass.states.async_set(P + "stav_tlace", "running")
    hass.states.async_set(P + "vaha_tlace", "50", {"AMS 1 Tray 1": 50.0, "unit_of_measurement": "g"})
    await hass.async_block_till_done()
    hass.states.async_set(P + "stav_tlace", "finish")
    await hass.async_block_till_done()
    done = [d for s, d in sent if s == "telegram"]
    assert len(done) == 1 and not [d for s, d in sent if s == "mobile_app_phone" and "50 g" in d["message"]]
    msg = done[0]["message"]
    assert "50 g" in msg and "PLA+ 2.0" in msg and "950 g" in msg and "1.00 EUR" in msg
    assert f"{D}_print_done" in notes(hass)
    # a type that is off sends nothing, not even to Home Assistant
    mgr._notify("dry", "t", "m")
    assert f"{D}_dry" not in notes(hass)


async def test_power_sensor_is_added_up_to_kwh(hass: HomeAssistant, bambu) -> None:
    """1.2.0: a power sensor (W) instead of an energy meter."""
    import time as _time
    from unittest.mock import patch

    hass.states.async_set("sensor.plug_power", "200", {"unit_of_measurement": "W", "device_class": "power"})
    t = [1_000_000.0]
    with patch("custom_components.bambu_filament_organiser.manager.time.time", side_effect=lambda: t[0]):
        entry = await setup(hass, bambu, {"power_sensor": "sensor.plug_power", "energy_price": 0.5})
        mgr = entry.runtime_data
        assert mgr.has_meter
        start = mgr._energy_reading()

        t[0] += 600  # 10 min at 200 W
        hass.states.async_set("sensor.plug_power", "100", {"unit_of_measurement": "W"})
        await hass.async_block_till_done()
        t[0] += 840  # 14 min at 100 W (during a print it is added up every minute)
        assert abs(mgr._energy_reading() - start - (200 * 600 + 100 * 840) / 3_600_000) < 1e-9
        t[0] += 3600  # Home Assistant was off: the gap is not counted
        before = mgr.data["power"]["kwh"]
        assert mgr._energy_reading() == before
    assert _time.time() > 0


async def test_filament_manager_link_new_entry_to_existing_spool(hass: HomeAssistant, bambu) -> None:
    """1.2.0: a new Filament Manager entry can be linked to a spool in stock instead of being added."""
    from homeassistant.helpers import entity_registry as er

    entry = await setup(hass, bambu)
    mgr = entry.runtime_data
    er.async_get(hass).async_get_or_create(
        "sensor", "bambu_lab", "filament_inventory_me_filament_inventory", config_entry=bambu, suggested_object_id="filament_inventory"
    )
    mine = (await svc(hass, "add_spool", {"brand": "SUNLU", "material": "PLA", "color_name": "Biela", "color": "#FFFFFF", "remaining_g": 300}, True))["spool"]
    fm = [{"id": "s1", "vendor": "SUNLU", "name": "PLA+ 2.0", "type": "PLA", "color": "FF0000FF", "remaining_g": 1000, "total_g": 1000, "rfid": ""}]
    hass.states.async_set("sensor.filament_inventory", "1", {"spools": fm})
    plan = await svc(hass, "filament_manager_preview", response=True)
    assert [r["fm_id"] for r in plan["add"]] == ["s1"]
    res = await svc(hass, "filament_manager_import", {"add": [], "link": {"s1": mine["id"]}}, response=True)
    assert res["added"] == 0 and res["linked"] == 1 and len(mgr.spools()) == 1
    spool = mgr.find(mine["id"])
    assert spool["fm_id"] == "s1" and spool["remaining_g"] == 300 and spool["product"] == "PLA+ 2.0" and spool["color"] == "#FFFFFF"


async def test_low_notification_buttons_ordered_and_snooze(hass: HomeAssistant, bambu) -> None:
    import time as _time

    from custom_components.bambu_filament_organiser.manager import get_inventory

    calls = []

    async def fake_notify(call):
        calls.append(call.data)

    hass.services.async_register("notify", "mobile_app_iphone", fake_notify)
    await setup(hass, bambu, {"notify_targets": ["mobile_app_iphone"]})
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 150, "slot": "1"})
    await hass.async_block_till_done()
    low = [c for c in calls if "actions" in (c.get("data") or {}) and any("|ordered|" in a.get("action", "") for a in c["data"]["actions"])]
    assert low, calls
    acts = low[-1]["data"]["actions"]
    assert any(a.get("action") == "URI" and a.get("uri") == "/filament-organiser" for a in acts)
    ordered = next(a["action"] for a in acts if "|ordered|" in a["action"])
    snooze = next(a["action"] for a in acts if "|snooze|" in a["action"])
    key = ordered.split("|", 2)[2]

    # remind me tomorrow: told again once the time is up
    hass.bus.async_fire("mobile_app_notification_action", {"action": snooze})
    await hass.async_block_till_done()
    inv = get_inventory(hass)
    assert key in inv.data["low_snooze"]
    n = len(calls)
    inv.data["low_snooze"][key] = _time.time() - 1
    m = inv.printers()[0]
    m._on_minute(None)
    await hass.async_block_till_done()
    assert len(calls) > n and key not in inv.data["low_snooze"]

    # ordered: the card gets the mark; it goes away when the colour has enough again
    hass.bus.async_fire("mobile_app_notification_action", {"action": ordered})
    await hass.async_block_till_done()
    snap = m.snapshot_for_panel()
    assert key in snap["ordered"]
    await svc(hass, "mark_ordered", {"key": key, "ordered": False})
    assert key not in m.snapshot_for_panel()["ordered"]
    await svc(hass, "mark_ordered", {"key": key})
    assert key in m.snapshot_for_panel()["ordered"]
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 1000})
    await hass.async_block_till_done()
    assert key not in m.snapshot_for_panel()["ordered"]


async def test_unknown_spool_notification_assigns_suggestion(hass: HomeAssistant, bambu) -> None:
    calls = []

    async def fake_notify(call):
        calls.append(call.data)

    hass.services.async_register("notify", "mobile_app_iphone", fake_notify)
    await setup(hass, bambu, {"notify_targets": ["mobile_app_iphone"], "auto_assign": False})
    red = (await svc(hass, "add_spool", {"material": "PETG", "color_name": "Červená", "color": "#FF0000", "remaining_g": 700}, True))["spool"]
    set_tray(hass, 3, "PETG", "#FE0101FF")
    await hass.async_block_till_done()
    assign = [a for c in calls for a in (c.get("data") or {}).get("actions", []) if "|assign|" in a.get("action", "")]
    assert assign, calls
    assert red["code"] in assign[0]["title"]
    hass.bus.async_fire("mobile_app_notification_action", {"action": assign[0]["action"]})
    await hass.async_block_till_done()
    assert float(hass.states.get("sensor.filament_slot_3").state) == 700.0


async def test_backup_and_restore(hass: HomeAssistant, bambu, tmp_path) -> None:
    import json as _json
    import os

    import pytest
    from homeassistant.exceptions import ServiceValidationError

    hass.config.config_dir = str(tmp_path)
    await setup(hass, bambu)
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 800, "slot": "1"})
    hass.states.async_set(P + "stav_tlace", "running")
    hass.states.async_set(P + "vaha_tlace", "40", {"AMS 1 Tray 1": 40})
    await hass.async_block_till_done()
    hass.states.async_set(P + "stav_tlace", "finish")
    await hass.async_block_till_done()
    backup = await svc(hass, "backup", {}, True)
    assert backup["format"] == "bambu_filament_organiser_backup"
    assert len(backup["inventory"]["spools"]) == 1 and len(backup["printers"][0]["data"]["prints"]) == 1
    saved = await svc(hass, "backup", {"save_file": True}, True)
    assert os.path.exists(saved["file"])

    # a mistake: the spool is deleted and another added
    spool_id = next(iter(backup["inventory"]["spools"]))
    await svc(hass, "remove_spool", {"spool": spool_id, "delete": True})
    await svc(hass, "add_spool", {"material": "PETG", "color_name": "Biela", "color": "#FFFFFF", "remaining_g": 1000})
    # through JSON like a downloaded file, with another entry id like a new installation
    data = _json.loads(_json.dumps(backup))
    data["printers"][0]["entry_id"] = "old"
    res = await svc(hass, "restore", {"backup": data}, True)
    assert res["spools"] == 1 and res["printers"] == 1 and os.path.exists(res["before"])
    assert float(hass.states.get("sensor.filament_slot_1").state) == 760.0
    assert hass.states.get("sensor.filament_print_count").state == "1"
    with pytest.raises(ServiceValidationError):
        await svc(hass, "restore", {"backup": {"spools": []}})


async def test_multicolour_print_without_grams_per_slot_splits_by_active_tray(hass: HomeAssistant, bambu) -> None:
    """No grams per slot from the printer: the progress made while each slot fed decides the split."""
    await setup(hass, bambu)
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 500, "slot": "1"})
    await svc(hass, "add_spool", {"material": "PETG", "color_name": "Červená", "color": "#FF0000", "remaining_g": 500, "slot": "3"})
    hass.states.async_set(P + "stav_tlace", "prepare")
    await hass.async_block_till_done()
    hass.states.async_set(P + "nazov_ulohy", "Logo", {"ams_mapping": [{"ams": 0, "tray": 0}, {"ams": 0, "tray": 2}]})
    hass.states.async_set(P + "vaha_tlace", "100", {"unit_of_measurement": "g"})
    hass.states.async_set(P + "stav_tlace", "running")
    hass.states.async_set(P + "aktivny_zasobnik", "PLA", {"ams_index": 0, "tray_index": 0})
    await hass.async_block_till_done()
    for p in (10, 25, 40):
        hass.states.async_set(P + "priebeh_tlace", str(p))
        await hass.async_block_till_done()
    hass.states.async_set(P + "aktivny_zasobnik", "PETG", {"ams_index": 0, "tray_index": 2})
    await hass.async_block_till_done()
    for p in (70, 100):
        hass.states.async_set(P + "priebeh_tlace", str(p))
        await hass.async_block_till_done()
    hass.states.async_set(P + "stav_tlace", "finish")
    await hass.async_block_till_done()
    assert float(hass.states.get("sensor.filament_slot_1").state) == 460.0
    assert float(hass.states.get("sensor.filament_slot_3").state) == 440.0


async def test_print_without_spool_is_given_to_the_spool_put_in_later(hass: HomeAssistant, bambu) -> None:
    """Nobody entered the spool before the print; the next day it is put into the slot and the phone offers the grams."""
    calls = []

    async def fake_notify(call):
        calls.append(call.data)

    hass.services.async_register("notify", "mobile_app_pixel_8", fake_notify)
    entry = await setup(hass, bambu, {"notify_targets": ["notify.mobile_app_pixel_8"]})
    hass.states.async_set(P + "stav_tlace", "running")
    hass.states.async_set(P + "nazov_ulohy", "Hák", {"ams_mapping": [{"ams": 0, "tray": 2}]})
    hass.states.async_set(P + "vaha_tlace", "25", {"AMS 1 Tray 3": 25, "unit_of_measurement": "g"})
    hass.states.async_set(P + "priebeh_tlace", "50")
    await hass.async_block_till_done()
    hass.states.async_set(P + "stav_tlace", "finish")
    await hass.async_block_till_done()
    m = entry.runtime_data
    assert m.data["prints"][0]["unassigned_g"] == 25

    red = (await svc(hass, "add_spool", {"material": "PETG", "color_name": "Červená", "color": "#FF0000", "remaining_g": 1000}, True))["spool"]
    await svc(hass, "assign_slot", {"slot": "3", "spool": red["id"]})
    await hass.async_block_till_done()
    offer = [c for c in calls if any("|past|" in a["action"] for a in (c.get("data") or {}).get("actions", []))]
    assert offer, calls
    action = offer[-1]["data"]["actions"][0]["action"]
    hass.bus.async_fire("mobile_app_notification_action", {"action": action})
    await hass.async_block_till_done()
    rec = m.data["prints"][0]
    assert rec["unassigned_g"] == 0 and rec["parts"][0]["spool_id"] == red["id"]
    assert m.data["spools"][red["id"]]["remaining_g"] == 975.0
    # assigning again does not offer the same prints twice
    n = len(calls)
    await svc(hass, "assign_slot", {"slot": "3", "spool": red["id"]})
    await hass.async_block_till_done()
    assert not [c for c in calls[n:] if "|past|" in str(c)]


async def test_unknown_spool_added_from_the_phone(hass: HomeAssistant, bambu) -> None:
    """A spool nobody entered goes into the AMS: the phone button "Add to stock" creates it and puts it into the slot."""
    calls = []

    async def fake_notify(call):
        calls.append(call.data)

    hass.services.async_register("notify", "mobile_app_pixel_8", fake_notify)
    entry = await setup(hass, bambu, {"notify_targets": ["notify.mobile_app_pixel_8"]})
    set_tray(hass, 3, "PETG", "#FE0101FF")
    await hass.async_block_till_done()
    actions = [a["action"] for c in calls for a in (c.get("data") or {}).get("actions", [])]
    new = [a for a in actions if "|new|" in a]
    assert new and len((calls[-1].get("data") or {}).get("actions", [])) <= 3
    hass.bus.async_fire("mobile_app_notification_action", {"action": new[0]})
    await hass.async_block_till_done()
    m = entry.runtime_data
    spool = m.data["spools"][m.data["slots"]["3"]]
    assert spool["material"] == "PETG" and spool["color"].upper() == "#FE0101"


async def _print(hass, grams=10.0, hours=0.0, name="Benchy"):
    hass.states.async_set(P + "stav_tlace", "prepare")
    await hass.async_block_till_done()
    hass.states.async_set(P + "nazov_ulohy", name, {"ams_mapping": [{"ams": 0, "tray": 0}]})
    hass.states.async_set(P + "stav_tlace", "running")
    hass.states.async_set(P + "vaha_tlace", str(grams), {"AMS 1 Tray 1": grams, "unit_of_measurement": "g"})
    hass.states.async_set(P + "priebeh_tlace", "50")
    await hass.async_block_till_done()
    return hass.data  # job started now


async def _finish(hass):
    hass.states.async_set(P + "vaha_tlace", "0", {"unit_of_measurement": "g"})
    hass.states.async_set(P + "priebeh_tlace", "100")
    hass.states.async_set(P + "stav_tlace", "finish")
    await hass.async_block_till_done()


async def test_print_hours_and_maintenance(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    mgr = entry.runtime_data
    assert hass.states.get("sensor.filament_print_hours").state == "0.0"
    assert hass.states.get("binary_sensor.filament_maintenance").state == "off"
    assert set(mgr.data["maint"]) == {"plate", "lube", "nozzle"} and mgr.data["maint"]["plate"]["every_h"] == 25
    await svc(hass, "add_spool", {"brand": "Bambu Lab", "material": "PLA", "color_name": "Čierna", "color": [0, 0, 0], "remaining_g": 800, "slot": "1"})
    mgr.data["print_s"] = mgr.data["maint"]["plate"]["print_s"] = 24 * 3600.0  # 24 h so far, all on the one plate
    await _print(hass)
    mgr.data["job"]["started"] -= 2 * 3600  # this print took 2 h
    await _finish(hass)
    assert float(hass.states.get("sensor.filament_print_hours").state) == 26.0
    status = {t["id"]: t for t in mgr.maint()}
    assert status["plate"]["due"] and status["plate"]["left_h"] == -1.0 and not status["lube"]["due"]
    assert hass.states.get("binary_sensor.filament_maintenance").state == "on"
    assert hass.states.get("binary_sensor.filament_maintenance").attributes["due"] == ["Clean the build plate"]
    assert "maint_plate" in mgr.data["notices"]
    assert "bambu_filament_organiser_maint_plate" in notes(hass)
    snap = (await svc(hass, "get_inventory", {}, True))
    assert snap["print_hours"] == 26.0 and snap["maint"][0]["id"] == "plate" and snap["maint"][0]["due"]
    # done resets and takes the notification back
    await svc(hass, "maintenance_done", {"task": "plate"})
    assert not mgr.maint()[0]["due"] or mgr.maint()[0]["id"] != "plate"
    assert mgr.data["maint"]["plate"]["last_h"] == 26.0 and mgr.data["maint"]["plate"]["last_at"]
    assert "maint_plate" not in mgr.data["notices"]
    assert "bambu_filament_organiser_maint_plate" not in notes(hass)
    assert hass.states.get("binary_sensor.filament_maintenance").state == "off"
    # custom task, interval change, removal
    out = await svc(hass, "save_maintenance", {"kind": "custom", "name": "Belt", "every_h": 10}, True)
    tid = out["task"]["id"]
    await svc(hass, "save_maintenance", {"task": tid, "kind": "custom", "every_h": 5})
    assert mgr.data["maint"][tid]["every_h"] == 5.0 and mgr.data["maint"][tid]["name"] == "Belt"
    await svc(hass, "remove_maintenance", {"task": tid})
    assert tid not in mgr.data["maint"]
    # a store without print hours gets them from the recorded prints
    assert mgr.data["print_s"] >= 26 * 3600


async def test_projects_report_and_weighed(hass: HomeAssistant, bambu) -> None:

    entry = await setup(hass, bambu)
    mgr = entry.runtime_data
    sp = (await svc(hass, "add_spool", {"brand": "Bambu Lab", "material": "PLA", "color_name": "Čierna", "color": [0, 0, 0], "remaining_g": 800, "price": 20, "slot": "1"}, True))["spool"]
    today = dt_util.now().date().isoformat()
    assert sp["weighed"] == today
    proj = (await svc(hass, "save_project", {"name": "Lamp", "customer": "Anna", "pieces": 2, "extra": 1.5, "margin": 50, "active": True}, True))["project"]
    assert proj["id"] and mgr.data["active_project"] == proj["id"]
    await _print(hass, 30.0)
    await _finish(hass)
    rec = mgr.data["prints"][0]
    assert rec["project"] == proj["id"]
    snap = await svc(hass, "get_inventory", {}, True)
    p = snap["projects"][0]
    assert p["prints"] == 1 and p["grams"] == 30 and p["extra"] == 1.5 and p["active"]
    assert p["total_cost"] == round(rec["cost"]["total"] + 1.5, 2) and p["price"] == round(p["total_cost"] * 1.5, 2)
    assert snap["active_project"] == proj["id"] and snap["stock_days"] == 60
    assert snap["price_kg"]["brand"][0]["name"] == "Bambu Lab" and snap["price_kg"]["brand"][0]["avg"] == 20.0
    # take the print out and put it back
    await svc(hass, "set_print_project", {"print_id": rec["id"], "project": None})
    assert "project" not in mgr.data["prints"][0]
    await svc(hass, "set_print_project", {"print_id": rec["id"], "project": proj["id"]})
    assert mgr.data["prints"][0]["project"] == proj["id"]
    # report of this month
    month = mgr._month()
    rep = await svc(hass, "report", {"month": month}, True)
    assert rep["month"] == month and rep["currency"] and len(rep["prints"]) == 1
    assert rep["prints"][0]["project"] == "Lamp" and rep["totals"]["grams"] == 30
    assert rep["by_project"][0][0] == "Lamp" and rep["by_material"][0][0] == "PLA"
    # closing the project stops new prints going to it; removing clears the print
    await svc(hass, "save_project", {"project": proj["id"], "closed": True})
    assert mgr.data["active_project"] == ""
    await svc(hass, "remove_project", {"project": proj["id"]})
    assert not mgr.data["projects"] and "project" not in mgr.data["prints"][0]
    # weighed: set by weighing and by a changed remaining weight, "still correct" sets it explicitly
    await svc(hass, "update_spool", {"spool": sp["id"], "weighed": "2020-01-01"})
    assert mgr.data["spools"][sp["id"]]["weighed"] == "2020-01-01"
    assert len(mgr.inv.stale()) == 1
    await svc(hass, "update_spool", {"spool": sp["id"], "note": "x"})
    assert mgr.data["spools"][sp["id"]]["weighed"] == "2020-01-01"
    await svc(hass, "weigh_spool", {"spool": sp["id"], "gross_g": 900})
    assert mgr.data["spools"][sp["id"]]["weighed"] == today and not mgr.inv.stale()
    await svc(hass, "update_spool", {"spool": sp["id"], "weighed": "2020-01-01"})
    await svc(hass, "update_spool", {"spool": sp["id"], "remaining_g": 123})
    assert mgr.data["spools"][sp["id"]]["weighed"] == today


async def test_stock_check_and_old_store(hass: HomeAssistant, bambu, hass_storage) -> None:

    entry = await setup(hass, bambu)
    mgr = entry.runtime_data
    sp = (await svc(hass, "add_spool", {"brand": "Bambu Lab", "material": "PLA", "color_name": "Biela", "color": "#FFFFFF"}, True))["spool"]
    await svc(hass, "update_spool", {"spool": sp["id"], "weighed": "2020-01-01"})
    await mgr.inv._fm_daily()
    await hass.async_block_till_done()
    assert mgr.data["stock_notified"] == dt_util.now().date().isoformat()
    assert "bambu_filament_organiser_stock_check" in notes(hass)
    # a store from before 1.5 loads: spools get today as weighed once, projects and hours default
    from custom_components.bambu_filament_organiser.manager import Inventory

    data = {"spools": {"a": {"id": "a", "code": "X", "material": "PLA", "remaining_g": 5}}}
    Inventory._fill_defaults(data)
    assert data["spools"]["a"]["weighed"] == dt_util.now().date().isoformat() and data["projects"] == {} and data["weighed_v"] == 1
    data["spools"]["a"]["weighed"] = ""
    Inventory._fill_defaults(data)  # only once
    assert data["spools"]["a"]["weighed"] == ""


async def test_failed_and_cancelled_counted_edit_state_and_month_summary(hass: HomeAssistant, bambu) -> None:
    """1.5.0: every attempt counts in months and days; a print's result can be edited; monthly summary notification."""
    from datetime import datetime
    from unittest.mock import patch

    from homeassistant.util import dt as dt_util

    entry = await setup(hass, bambu, {"count_failed": True, "notify_kinds": ["month_summary"]})
    mgr = entry.runtime_data
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Biela", "color": "#FFFFFF", "remaining_g": 500, "price": 20, "slot": "1"})

    async def run(end_state, progress):
        hass.states.async_set(P + "stav_tlace", "running")
        hass.states.async_set(P + "vaha_tlace", "40", {"AMS 1 Tray 1": 40.0, "unit_of_measurement": "g"})
        hass.states.async_set(P + "priebeh_tlace", str(progress))
        await hass.async_block_till_done()
        hass.states.async_set(P + "stav_tlace", end_state)
        await hass.async_block_till_done()

    await run("finish", 100)
    await run("failed", 50)
    await run("idle", 25)  # running -> idle without finish/failed: cancelled
    m = mgr.period_stats("month")
    d = mgr.period_stats("week")
    assert (m["prints"], m["ok"], m["failed"], m["cancelled"]) == (3, 1, 1, 1)
    assert m["waste_g"] == 30.0 and m["grams"] == 40.0 + 20.0 + 10.0
    assert d["prints"] == 3 and mgr.period_stats("year")["failed"] == 1
    today = mgr._day()
    assert mgr.data["days"][today]["cancelled"] == 1
    assert hass.states.get("sensor.filament_month_success_rate").state == "33.3"
    assert hass.states.get("sensor.filament_month_waste").state == "30.0"
    assert hass.states.get("sensor.filament_week_cost") is not None and hass.states.get("sensor.filament_year_cost") is not None
    assert mgr.data["months"][mgr._month()]["col"]["#ffffff|Biela"][0] == 70.0

    # the cancelled print was really a failed one -> edit its result
    cancelled = next(p for p in mgr.data["prints"] if p["state"] == "cancelled")
    spool_id = next(iter(mgr.data["spools"]))
    await svc(hass, "edit_print", {"print_id": cancelled["id"], "state": "failed", "parts": [{"slot": "1", "spool": spool_id, "grams": 10}]}, True)
    m = mgr.period_stats("month")
    assert (m["ok"], m["failed"], m["cancelled"]) == (1, 2, 0) and m["waste_g"] == 30.0
    assert mgr.period_stats("week")["failed"] == 2
    await svc(hass, "edit_print", {"print_id": cancelled["id"], "state": "cancelled", "parts": [{"slot": "1", "spool": spool_id, "grams": 10}]}, True)
    assert mgr.period_stats("month")["cancelled"] == 1
    await svc(hass, "revert_print", {"print_id": cancelled["id"]})
    assert mgr.period_stats("week")["prints"] == 2 and mgr.period_stats("week")["cancelled"] == 0

    # month summary: sent once after the 1st 09:00 for the month before, remembered
    mgr.data["months"]["2026-04"] = {"grams": 100.0, "prints": 4, "cost": 8.0, "material": 6.0, "energy": 2.0, "kwh": 1.0, "ok": 3, "failed": 1, "cancelled": 0, "waste_g": 10.0, "waste_cost": 1.5}
    mgr.data["summary_sent"] = ""
    tz = dt_util.get_default_time_zone()
    with patch.object(dt_util, "now", return_value=datetime(2026, 5, 1, 8, 0, tzinfo=tz)):
        mgr._check_summary()
    assert f"{D}_month_summary" not in notes(hass) and mgr.data["summary_sent"] == ""
    with patch.object(dt_util, "now", return_value=datetime(2026, 5, 1, 9, 0, tzinfo=tz)):
        mgr._check_summary()
        await hass.async_block_till_done()
        body = notes(hass)[f"{D}_month_summary"]["message"]
        assert "4 prints" in body and "75 %" in body and "1 failed" in body and "10 g" in body
        assert mgr.data["summary_sent"] == "2026-04"
        # not again in the same month, also when the type is off (turning it on later sends no old month)
        notes(hass).pop(f"{D}_month_summary")
        mgr._check_summary()
        assert f"{D}_month_summary" not in notes(hass)


def make_3mf(path, plates):
    import zipfile

    body = "".join(
        f'<plate><metadata key="index" value="{i}"/><metadata key="prediction" value="{pred}"/>'
        + "".join(f'<filament id="{n}" type="{t}" color="{c}" used_g="{g}"/>' for n, (t, c, g) in enumerate(fl, 1))
        + "</plate>"
        for i, pred, fl in plates
    )
    with zipfile.ZipFile(path, "w") as zf:
        zf.writestr("Metadata/slice_info.config", f"<config>{body}</config>")


async def print_without_grams(hass, name, took=0, entry=None, gcode=None):
    hass.states.async_set(P + "stav_tlace", "prepare")
    await hass.async_block_till_done()
    hass.states.async_set(P + "nazov_ulohy", name)
    if gcode:
        hass.states.async_set(P + "gcode_subor", gcode)
    hass.states.async_set(P + "stav_tlace", "running")
    hass.states.async_set(P + "priebeh_tlace", "50")
    await hass.async_block_till_done()
    if took:
        entry.runtime_data.data["job"]["started"] -= took  # the print took this many seconds
    hass.states.async_set(P + "priebeh_tlace", "100")
    hass.states.async_set(P + "stav_tlace", "finish")
    await hass.async_block_till_done()


async def test_grams_from_sliced_file(hass: HomeAssistant, bambu, tmp_path) -> None:
    make_3mf(tmp_path / "Benchy.gcode.3mf", [(1, 600, [("PLA", "#000000", 5.0), ("PLA", "#FFFFFF", 3.25)])])
    make_3mf(tmp_path / "Other.gcode.3mf", [(1, 3000, [("PLA", "#000000", 40.0)])])
    entry = await setup(hass, bambu, {"gcode_dir": str(tmp_path)})
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 800, "slot": "1"})
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Biela", "color": "#FFFFFF", "remaining_g": 500, "slot": "2"})
    events = []
    hass.bus.async_listen("bambu_filament_organiser_print_recorded", events.append)

    await print_without_grams(hass, "Benchy")
    await hass.async_block_till_done()
    assert float(hass.states.get("sensor.filament_slot_1").state) == 795.0
    assert float(hass.states.get("sensor.filament_slot_2").state) == 496.8
    rec = entry.runtime_data.data["prints"][0]
    assert rec["source"] == {"file": "Benchy.gcode.3mf", "plate": 1} and not rec.get("missing")
    assert rec["total_g"] == 8.25 and hass.states.get("sensor.filament_print_count").state == "1" and len(events) == 1
    assert "Benchy.gcode.3mf" in entry.runtime_data.snapshot_for_panel()["gcode_files"]
    assert entry.runtime_data.snapshot_for_panel()["gcode_on"] is True


async def test_grams_from_shortened_file_name(hass: HomeAssistant, bambu, tmp_path) -> None:
    # P2S, started from the screen: the printer reports plate_1.gcode under /data/Metadata and Bambu Studio shortened the file name
    make_3mf(tmp_path / "嗨.gcode.3mf", [(1, 1206, [("PLA", "#000000", 5.0), ("PLA", "#FFFFFF", 3.25)])])
    entry = await setup(hass, bambu, {"gcode_dir": str(tmp_path)})
    entry.runtime_data.display["gcode_file"] = P + "gcode_subor"
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 800, "slot": "1"})
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Biela", "color": "#FFFFFF", "remaining_g": 500, "slot": "2"})
    await print_without_grams(hass, "嗨~（3.2g上色仅需一根记号笔）", gcode="/data/Metadata/plate_1.gcode")
    await hass.async_block_till_done()
    rec = entry.runtime_data.data["prints"][0]
    assert rec["source"] == {"file": "嗨.gcode.3mf", "plate": 1} and not rec.get("missing") and rec["total_g"] == 8.25
    assert float(hass.states.get("sensor.filament_slot_1").state) == 795.0
    assert float(hass.states.get("sensor.filament_slot_2").state) == 496.8


async def test_single_recent_file_with_matching_time(hass: HomeAssistant, bambu, tmp_path) -> None:
    make_3mf(tmp_path / "Something else.gcode.3mf", [(1, 1206, [("PLA", "#000000", 5.0)])])
    make_3mf(tmp_path / "Long one.gcode.3mf", [(1, 9000, [("PLA", "#000000", 40.0)])])
    (tmp_path / "Plain.gcode").write_text("; total filament weight [g] : 3.0\n; total estimated time: 2h 0m 0s\n; filament_type = PLA\n; filament_colour = #000000\n")
    entry = await setup(hass, bambu, {"gcode_dir": str(tmp_path)})
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 800, "slot": "1"})
    await print_without_grams(hass, "Unrelated name", took=1190, entry=entry)
    await hass.async_block_till_done()
    rec = entry.runtime_data.data["prints"][0]
    assert rec["source"] == {"file": "Something else.gcode.3mf", "plate": 1, "auto": True} and not rec.get("missing")
    assert float(hass.states.get("sensor.filament_slot_1").state) == 795.0
    # two files fit the time of the next print: nothing is chosen, both are offered
    make_3mf(tmp_path / "Twin.gcode.3mf", [(1, 1200, [("PLA", "#000000", 7.0)])])
    await print_without_grams(hass, "Unrelated again", took=1190, entry=entry)
    rec = entry.runtime_data.data["prints"][0]
    assert rec["missing"] is True and "Twin.gcode.3mf" in entry.runtime_data.data["gcode_offer"][rec["id"]]


async def test_plain_gcode_file_from_service(hass: HomeAssistant, bambu, tmp_path) -> None:
    (tmp_path / "Plain.gcode").write_text("; total filament weight [g] : 3.0\n; total estimated time: 20m 0s\n; filament_type = PLA\n; filament_colour = #000000\n")
    entry = await setup(hass, bambu, {"gcode_dir": str(tmp_path)})
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 800, "slot": "1"})
    await print_without_grams(hass, "Whatever")
    mgr = entry.runtime_data
    rec = mgr.data["prints"][0]
    assert rec["missing"] is True and mgr.data["gcode_offer"][rec["id"]] == ["Plain.gcode"] and "Plain.gcode" in mgr.files_3mf()
    await svc(hass, "edit_print", {"print_id": rec["id"], "file": "Plain.gcode"})
    rec = mgr.data["prints"][0]
    assert rec["source"] == {"file": "Plain.gcode", "plate": 1} and rec["total_g"] == 3.0
    assert float(hass.states.get("sensor.filament_slot_1").state) == 797.0


async def test_missing_file_then_pick_one(hass: HomeAssistant, bambu, tmp_path) -> None:
    make_3mf(tmp_path / "Other.gcode.3mf", [(1, 3000, [("PLA", "#000000", 40.0)])])
    entry = await setup(hass, bambu, {"gcode_dir": str(tmp_path)})
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 800, "slot": "1"})
    events = []
    hass.bus.async_listen("bambu_filament_organiser_print_recorded", events.append)

    await print_without_grams(hass, "Unknown")
    mgr = entry.runtime_data
    rec = mgr.data["prints"][0]
    assert rec["missing"] is True and rec["total_g"] == 0 and rec["name"] == "Unknown"
    assert float(hass.states.get("sensor.filament_slot_1").state) == 800.0
    assert hass.states.get("sensor.filament_print_count").state == "0" and not events
    assert mgr.data["gcode_offer"][rec["id"]] == ["Other.gcode.3mf"]
    assert any(k.startswith("bambu_filament_organiser_gcode_") for k in notes(hass))

    # a file name outside the folder is refused
    for bad in ("../x.3mf", "sub/x.3mf", "Other.txt"):
        with pytest.raises(ServiceValidationError):
            await svc(hass, "edit_print", {"print_id": rec["id"], "file": bad})
    await svc(hass, "edit_print", {"print_id": rec["id"], "file": "Other.gcode.3mf", "plate": 1})
    await hass.async_block_till_done()
    rec = mgr.data["prints"][0]
    assert "missing" not in rec and rec["source"] == {"file": "Other.gcode.3mf", "plate": 1} and rec["total_g"] == 40.0
    assert float(hass.states.get("sensor.filament_slot_1").state) == 760.0
    assert hass.states.get("sensor.filament_print_count").state == "1" and len(events) == 1
    assert not any(k.startswith("bambu_filament_organiser_gcode_") for k in notes(hass))


async def test_zero_gram_print_is_kept_as_missing_without_option(hass: HomeAssistant, bambu) -> None:
    # issue #26: a print started from the printer screen reports 0 g; without a folder it still lands in the history
    entry = await setup(hass, bambu)
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 800, "slot": "1"})
    mgr = entry.runtime_data
    await print_without_grams(hass, "Benchy")
    assert len(mgr.data["prints"]) == 1
    rec = mgr.data["prints"][0]
    assert rec["missing"] is True and rec["total_g"] == 0 and rec["name"] == "Benchy"
    assert "gcode_offer" not in mgr.data or rec["id"] not in mgr.data["gcode_offer"]
    note = notes(hass).get("bambu_filament_organiser_gcode_" + rec["id"])
    assert note and "Print without grams" in note["title"] and "Benchy" in note["message"]
    assert sum(m["prints"] for m in mgr.data["months"].values()) == 1
    assert hass.states.get("sensor.filament_print_count").state == "0"
    assert mgr.snapshot_for_panel()["gcode_on"] is False
    with pytest.raises(ServiceValidationError):
        await svc(hass, "edit_print", {"print_id": rec["id"], "file": "a.3mf"})

    # the grams typed in later: the spool loses them, the print counts once
    await svc(hass, "edit_print", {"print_id": rec["id"], "parts": [{"slot": "1", "spool": mgr.data["slots"]["1"], "grams": 4.9}]})
    await hass.async_block_till_done()
    rec = mgr.data["prints"][0]
    assert "missing" not in rec and rec["total_g"] == 4.9
    assert float(hass.states.get("sensor.filament_slot_1").state) == 795.1
    assert hass.states.get("sensor.filament_print_count").state == "1"
    assert sum(m["prints"] for m in mgr.data["months"].values()) == 1
    assert "bambu_filament_organiser_gcode_" + rec["id"] not in notes(hass)


async def test_zero_gram_print_cancelled_at_zero_stays_out_of_history(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    hass.states.async_set(P + "stav_tlace", "prepare")
    await hass.async_block_till_done()
    hass.states.async_set(P + "nazov_ulohy", "Nope")
    hass.states.async_set(P + "stav_tlace", "running")
    hass.states.async_set(P + "priebeh_tlace", "0")
    await hass.async_block_till_done()
    hass.states.async_set(P + "stav_tlace", "failed")
    await hass.async_block_till_done()
    assert entry.runtime_data.data["prints"] == []


async def test_gcode_dir_option_is_checked(hass: HomeAssistant, bambu, tmp_path) -> None:
    entry = await setup(hass, bambu)
    base = {"low_threshold": 300, "notify_targets": [], "persistent_notification": True, "auto_assign": False, "count_failed": True}
    result = await hass.config_entries.options.async_init(entry.entry_id)
    result = await hass.config_entries.options.async_configure(result["flow_id"], {**base, "gcode_dir": str(tmp_path / "nope")})
    assert result["type"] is FlowResultType.FORM and result["errors"] == {"gcode_dir": "gcode_dir_invalid"}
    hass.config.allowlist_external_dirs.add(str(tmp_path))
    result = await hass.config_entries.options.async_configure(result["flow_id"], {**base, "gcode_dir": str(tmp_path)})
    assert result["type"] is FlowResultType.CREATE_ENTRY and result["data"]["gcode_dir"] == str(tmp_path)


async def _after_last_print(hass, grams):
    """A print of `grams` ends; the printer then keeps showing its grams and 100 % until the next print."""
    await _print(hass, grams=grams, name="Previous")
    await _finish(hass)
    hass.states.async_set(P + "vaha_tlace", str(grams), {"AMS 1 Tray 1": grams, "unit_of_measurement": "g"})
    hass.states.async_set(P + "priebeh_tlace", "100")
    await hass.async_block_till_done()


async def _screen_print(hass):
    """Print from the touchscreen: the status changes first, the sensor shows 0 g a moment later and stays 0."""
    hass.states.async_set(P + "stav_tlace", "prepare")
    await hass.async_block_till_done()
    hass.states.async_set(P + "nazov_ulohy", "Big")
    hass.states.async_set(P + "vaha_tlace", "0", {"unit_of_measurement": "g"})
    hass.states.async_set(P + "stav_tlace", "running")
    hass.states.async_set(P + "priebeh_tlace", "50")
    await hass.async_block_till_done()
    hass.states.async_set(P + "priebeh_tlace", "100")
    hass.states.async_set(P + "stav_tlace", "finish")
    await hass.async_block_till_done()


async def test_stale_weight_of_last_print_is_not_taken_with_file(hass: HomeAssistant, bambu, tmp_path) -> None:
    make_3mf(tmp_path / "Big.gcode.3mf", [(1, 600, [("PLA", "#000000", 59.77)])])
    entry = await setup(hass, bambu, {"gcode_dir": str(tmp_path)})
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 800, "slot": "1"})
    await _after_last_print(hass, 3.46)
    assert float(hass.states.get("sensor.filament_slot_1").state) == 796.5
    await _screen_print(hass)
    rec = entry.runtime_data.data["prints"][0]
    assert rec["source"] == {"file": "Big.gcode.3mf", "plate": 1} and rec["total_g"] == 59.77
    assert float(hass.states.get("sensor.filament_slot_1").state) == pytest.approx(736.7, abs=0.1)


async def test_stale_weight_of_last_print_is_not_taken_without_file_dir(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 800, "slot": "1"})
    await _after_last_print(hass, 3.46)
    await _screen_print(hass)
    assert float(hass.states.get("sensor.filament_slot_1").state) == 796.5  # not reduced by 3.46 again
    prints = entry.runtime_data.data["prints"]  # the first print, and this one waiting for its grams (1.6.2, issue #26)
    assert len(prints) == 2 and prints[0].get("missing") and prints[0]["total_g"] == 0


async def test_repeated_print_of_same_file_keeps_its_grams(hass: HomeAssistant, bambu, tmp_path) -> None:
    # cloud print of the same file again: the sensor keeps the same 10 g through prepare and running
    make_3mf(tmp_path / "Benchy.gcode.3mf", [(1, 600, [("PLA", "#000000", 99.0)])])
    entry = await setup(hass, bambu, {"gcode_dir": str(tmp_path)})
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 800, "slot": "1"})
    await _after_last_print(hass, 10.0)
    assert float(hass.states.get("sensor.filament_slot_1").state) == 790.0
    hass.states.async_set(P + "stav_tlace", "prepare")
    await hass.async_block_till_done()
    hass.states.async_set(P + "nazov_ulohy", "Other name", {"ams_mapping": [{"ams": 0, "tray": 0}]})
    hass.states.async_set(P + "stav_tlace", "running")
    hass.states.async_set(P + "priebeh_tlace", "50")
    await hass.async_block_till_done()
    await _finish(hass)
    assert float(hass.states.get("sensor.filament_slot_1").state) == 780.0
    assert entry.runtime_data.data["prints"][0]["total_g"] == 10.0


SPOOL1 = {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 800, "slot": "1"}


async def test_progress_reset_before_weight_is_cleared(hass: HomeAssistant, bambu, tmp_path) -> None:
    """Touchscreen print: progress drops to 0 while the stale 3.46 g is still shown; the weight is cleared a moment later."""
    make_3mf(tmp_path / "Unrelated name.gcode.3mf", [(1, 999999, [("PLA", "#000000", 59.77)])])
    entry = await setup(hass, bambu, {"gcode_dir": str(tmp_path)})
    await svc(hass, "add_spool", SPOOL1)
    await _after_last_print(hass, 3.46)
    hass.states.async_set(P + "priebeh_tlace", "0")
    hass.states.async_set(P + "stav_tlace", "prepare")
    await hass.async_block_till_done()
    hass.states.async_set(P + "vaha_tlace", "0", {"unit_of_measurement": "g"})
    await hass.async_block_till_done()
    assert entry.runtime_data.data["job"]["total"] == 0
    hass.states.async_set(P + "nazov_ulohy", "Big")
    hass.states.async_set(P + "stav_tlace", "running")
    hass.states.async_set(P + "priebeh_tlace", "50")
    await hass.async_block_till_done()
    hass.states.async_set(P + "priebeh_tlace", "100")
    hass.states.async_set(P + "stav_tlace", "finish")
    await hass.async_block_till_done()
    rec = entry.runtime_data.data["prints"][0]
    assert rec.get("missing") and rec["total_g"] == 0, rec
    assert float(hass.states.get("sensor.filament_slot_1").state) == 796.5


async def test_progress_reset_while_printing_then_weight_cleared(hass: HomeAssistant, bambu, tmp_path) -> None:
    """The status is already running, progress is 0 and the stale grams are still there for a moment: they are taken back."""
    entry = await setup(hass, bambu, {"gcode_dir": str(tmp_path)})
    await svc(hass, "add_spool", SPOOL1)
    await _after_last_print(hass, 3.46)
    hass.states.async_set(P + "stav_tlace", "prepare")
    await hass.async_block_till_done()
    hass.states.async_set(P + "priebeh_tlace", "0")
    hass.states.async_set(P + "stav_tlace", "running")
    await hass.async_block_till_done()
    assert entry.runtime_data.data["job"]["total"] == 3.46  # a repeated print looks the same at this point
    hass.states.async_set(P + "vaha_tlace", "0", {"unit_of_measurement": "g"})
    await hass.async_block_till_done()
    job = entry.runtime_data.data["job"]
    assert job["total"] == 0 and job["weights"] == {}


async def test_prefix_file_does_not_override_printer_grams(hass: HomeAssistant, bambu, tmp_path) -> None:
    """A repeated print: the printer's 10 g are right, the file 'Cube v2' only starts with the task name 'Cube'."""
    make_3mf(tmp_path / "Cube v2.gcode.3mf", [(1, 600, [("PLA", "#000000", 99.0)])])
    entry = await setup(hass, bambu, {"gcode_dir": str(tmp_path)})
    await svc(hass, "add_spool", SPOOL1)
    await _print(hass, grams=10.0, name="Cube")
    await _finish(hass)
    hass.states.async_set(P + "vaha_tlace", "10.0", {"AMS 1 Tray 1": 10.0, "unit_of_measurement": "g"})
    hass.states.async_set(P + "priebeh_tlace", "100")
    await hass.async_block_till_done()
    await _print(hass, grams=10.0, name="Cube")
    await _finish(hass)
    rec = entry.runtime_data.data["prints"][0]
    assert rec["total_g"] == 10.0 and "source" not in rec


async def test_exact_file_replaces_clearly_different_stale_grams(hass: HomeAssistant, bambu, tmp_path) -> None:
    make_3mf(tmp_path / "Big.gcode.3mf", [(1, 600, [("PLA", "#000000", 59.77)])])
    entry = await setup(hass, bambu, {"gcode_dir": str(tmp_path)})
    await svc(hass, "add_spool", SPOOL1)
    await _after_last_print(hass, 3.46)
    hass.states.async_set(P + "stav_tlace", "prepare")
    await hass.async_block_till_done()
    hass.states.async_set(P + "nazov_ulohy", "Big")
    hass.states.async_set(P + "priebeh_tlace", "0")
    hass.states.async_set(P + "stav_tlace", "running")
    hass.states.async_set(P + "priebeh_tlace", "50")
    await hass.async_block_till_done()
    assert entry.runtime_data.data["job"]["total"] == 3.46
    hass.states.async_set(P + "priebeh_tlace", "100")
    hass.states.async_set(P + "stav_tlace", "finish")  # the weight never went to 0
    await hass.async_block_till_done()
    rec = entry.runtime_data.data["prints"][0]
    assert rec["total_g"] == 59.77 and rec["source"] == {"file": "Big.gcode.3mf", "plate": 1}


async def _corrupt_3mf(path):
    import zipfile as zf

    xml = b"<config>" + b'<plate><metadata key="index" value="1"/></plate>' * 3000 + b"</config>"
    with zf.ZipFile(path, "w", zf.ZIP_DEFLATED) as z:
        z.writestr("Metadata/slice_info.config", xml)
    data = bytearray(path.read_bytes())
    for i in range(60, 200):
        data[i] ^= 0x5A
    path.write_bytes(data)


async def test_corrupt_file_does_not_lose_the_print(hass: HomeAssistant, bambu, tmp_path) -> None:
    make_3mf(tmp_path / "Big.gcode.3mf", [(1, 600, [("PLA", "#000000", 59.77)])])
    await _corrupt_3mf(tmp_path / "Bad.gcode.3mf")
    entry = await setup(hass, bambu, {"gcode_dir": str(tmp_path)})
    await svc(hass, "add_spool", SPOOL1)
    await print_without_grams(hass, "Big")
    assert entry.runtime_data.data["prints"][0]["total_g"] == 59.77
    # nothing readable at all and the lookup itself fails: the print is still recorded as missing
    (tmp_path / "Big.gcode.3mf").unlink()
    with patch.object(type(entry.runtime_data), "_split_from_file", side_effect=OSError("boom")):
        await print_without_grams(hass, "Again")
    rec = entry.runtime_data.data["prints"][0]
    assert rec["name"] == "Again" and rec["missing"] is True and entry.runtime_data.data["job"] is None


async def test_project_3mf_does_not_shadow_sliced_file(hass: HomeAssistant, bambu, tmp_path) -> None:
    import zipfile as zf

    make_3mf(tmp_path / "Big.gcode.3mf", [(1, 600, [("PLA", "#000000", 59.77)])])
    with zf.ZipFile(tmp_path / "Big.3mf", "w") as z:
        z.writestr("Metadata/slice_info.config", "<config><header/></config>")
    entry = await setup(hass, bambu, {"gcode_dir": str(tmp_path)})
    await svc(hass, "add_spool", SPOOL1)
    await print_without_grams(hass, "Big")
    rec = entry.runtime_data.data["prints"][0]
    assert rec["total_g"] == 59.77 and rec["source"] == {"file": "Big.gcode.3mf", "plate": 1}


async def test_sliced_file_beats_gcode_beats_project_on_same_name(hass: HomeAssistant, bambu, tmp_path) -> None:
    (tmp_path / "Big.gcode").write_text("; total filament weight [g] : 5\n")
    make_3mf(tmp_path / "Big.3mf", [(1, 600, [("PLA", "#000000", 7.0)])])
    entry = await setup(hass, bambu, {"gcode_dir": str(tmp_path)})
    await svc(hass, "add_spool", SPOOL1)
    await print_without_grams(hass, "Big")
    assert entry.runtime_data.data["prints"][0]["source"]["file"] == "Big.gcode"


async def test_nfd_task_name_matches_nfc_file(hass: HomeAssistant, bambu, tmp_path) -> None:
    import unicodedata

    make_3mf(tmp_path / unicodedata.normalize("NFC", "Držiak kábla.gcode.3mf"), [(1, 600, [("PLA", "#000000", 12.5)])])
    entry = await setup(hass, bambu, {"gcode_dir": str(tmp_path)})
    await svc(hass, "add_spool", SPOOL1)
    await print_without_grams(hass, unicodedata.normalize("NFD", "Držiak kábla"))
    rec = entry.runtime_data.data["prints"][0]
    assert rec["total_g"] == 12.5 and not rec.get("missing")


async def test_scan_skips_odd_names(tmp_path) -> None:
    from custom_components.bambu_filament_organiser.manager import FilamentManager

    make_3mf(tmp_path / "ok.gcode.3mf", [(1, 60, [("PLA", "#000000", 1.0)])])
    bad = os.fsencode(str(tmp_path)) + b"/bad\xff.gcode.3mf"
    with open(bad, "wb") as f:
        f.write(b"x")
    assert [n for n, _ in FilamentManager._scan_3mf(str(tmp_path))] == ["ok.gcode.3mf"]


async def test_missing_print_uses_spools_of_the_time(hass: HomeAssistant, bambu, tmp_path) -> None:
    make_3mf(tmp_path / "Later.gcode.3mf", [(1, 600, [("PLA", "#000000", 20.0)])])
    entry = await setup(hass, bambu, {"gcode_dir": str(tmp_path)})
    mgr = entry.runtime_data
    first = (await svc(hass, "add_spool", SPOOL1))
    await print_without_grams(hass, "Unknown")
    rec = mgr.data["prints"][0]
    assert rec["missing"] and rec["slots"] == {"1": mgr.data["slots"]["1"]}
    old_id = rec["slots"]["1"]
    await svc(hass, "add_spool", {**SPOOL1, "remaining_g": 500})  # a new spool goes into slot 1 afterwards
    assert mgr.data["slots"]["1"] != old_id
    await svc(hass, "edit_print", {"print_id": rec["id"], "file": "Later.gcode.3mf"})
    assert mgr.data["spools"][old_id]["remaining_g"] == 780.0
    assert mgr.data["prints"][0]["parts"][0]["spool_id"] == old_id


async def test_edit_missing_print_by_hand_counts_once(hass: HomeAssistant, bambu, tmp_path) -> None:
    make_3mf(tmp_path / "Other.gcode.3mf", [(1, 3000, [("PLA", "#000000", 40.0)])])
    entry = await setup(hass, bambu, {"gcode_dir": str(tmp_path)})
    mgr = entry.runtime_data
    await svc(hass, "add_spool", SPOOL1)
    events = []
    hass.bus.async_listen("bambu_filament_organiser_print_recorded", events.append)
    await print_without_grams(hass, "Unknown")
    rec = mgr.data["prints"][0]
    assert any(k.startswith("bambu_filament_organiser_gcode_") for k in notes(hass))
    spool_id = mgr.data["slots"]["1"]
    await svc(hass, "edit_print", {"print_id": rec["id"], "parts": [{"slot": "1", "spool": spool_id, "grams": 15}]})
    await hass.async_block_till_done()
    rec = mgr.data["prints"][0]
    assert "missing" not in rec and rec["total_g"] == 15 and mgr.data["print_count"] == 1 and len(events) == 1
    assert rec["id"] not in mgr.data["gcode_offer"] and not any(k.startswith("bambu_filament_organiser_gcode_") for k in notes(hass))
    # editing again does not count again
    await svc(hass, "edit_print", {"print_id": rec["id"], "parts": [{"slot": "1", "spool": spool_id, "grams": 16}]})
    assert mgr.data["print_count"] == 1 and len(events) == 1
    assert mgr.data["months"] and sum(m["prints"] for m in mgr.data["months"].values()) == 1


async def test_file_choice_applies_result_state(hass: HomeAssistant, bambu, tmp_path) -> None:
    make_3mf(tmp_path / "Other.gcode.3mf", [(1, 3000, [("PLA", "#000000", 40.0)])])
    entry = await setup(hass, bambu, {"gcode_dir": str(tmp_path)})
    mgr = entry.runtime_data
    await svc(hass, "add_spool", SPOOL1)
    await print_without_grams(hass, "Unknown")
    rec = mgr.data["prints"][0]
    await svc(hass, "edit_print", {"print_id": rec["id"], "file": "Other.gcode.3mf", "state": "failed"})
    rec = mgr.data["prints"][0]
    assert rec["state"] == "failed" and rec["total_g"] == 40.0 and rec["source"]["file"] == "Other.gcode.3mf"


async def test_revert_without_id_skips_missing_and_cleans_offer(hass: HomeAssistant, bambu, tmp_path) -> None:
    entry = await setup(hass, bambu, {"gcode_dir": str(tmp_path)})
    mgr = entry.runtime_data
    await svc(hass, "add_spool", SPOOL1)
    await _print(hass, grams=10.0, name="Real")
    await _finish(hass)
    await print_without_grams(hass, "Unknown")
    miss = mgr.data["prints"][0]
    assert miss["missing"] and hass.states.get("sensor.filament_last_print").attributes["missing"] is True
    await svc(hass, "revert_print", {})
    assert mgr.data["prints"][1].get("reverted") and not miss.get("reverted")
    assert float(hass.states.get("sensor.filament_slot_1").state) == 800.0
    await svc(hass, "revert_print", {"print_id": miss["id"]})
    assert miss["reverted"] and miss["id"] not in mgr.data["gcode_offer"]
    assert not any(k.startswith("bambu_filament_organiser_gcode_") for k in notes(hass))


# ---- 1.6.6: prints that end unseen, clamped grams, long histories, refused calls, maintenance defaults


async def _spool(hass, **kw):
    data = {"material": "PLA", "color_name": "Black", "color": "#000000", "remaining_g": 800, "slot": "1", **kw}
    return (await svc(hass, "add_spool", data, True))["spool"]


async def _set(hass, key, value, attrs=None):
    hass.states.async_set(P + key, str(value), attrs)
    await hass.async_block_till_done()


async def _begin(hass, name, grams, progress=50):
    await _set(hass, "stav_tlace", "prepare")
    await _set(hass, "nazov_ulohy", name, {"ams_mapping": [{"ams": 0, "tray": 0}]})
    await _set(hass, "priebeh_tlace", 0)
    await _set(hass, "stav_tlace", "running")
    await _set(hass, "vaha_tlace", grams, {"AMS 1 Tray 1": grams})
    await _set(hass, "priebeh_tlace", progress)


async def _lose_printer(hass):
    for key in ("stav_tlace", "nazov_ulohy", "vaha_tlace", "priebeh_tlace"):
        await _set(hass, key, "unavailable")


def _history(entry):
    return [(r["name"], r["total_g"]) for r in reversed(entry.runtime_data.data["prints"])]


@pytest.mark.parametrize("gap", ["unavailable", "unknown", "offline"])
async def test_print_that_ended_while_printer_was_gone_is_closed_on_idle(hass: HomeAssistant, bambu, gap) -> None:
    entry = await setup(hass, bambu)
    await _spool(hass)
    await _begin(hass, "A", 100, 90)
    await _set(hass, "stav_tlace", gap)
    await _set(hass, "stav_tlace", "idle")
    assert entry.runtime_data.data["job"] is None
    assert _history(entry) == [("A", 100)]


async def test_print_that_ended_during_restart_is_closed(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    await _spool(hass)
    await _begin(hass, "A", 100, 90)
    await hass.config_entries.async_unload(entry.entry_id)
    await _set(hass, "stav_tlace", "idle")
    await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    await _begin(hass, "B", 30)
    await _set(hass, "stav_tlace", "finish")
    assert _history(entry) == [("A", 100), ("B", 30)]


async def test_restart_while_unavailable_then_idle(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    await _spool(hass)
    await _begin(hass, "A", 100, 90)
    await hass.config_entries.async_unload(entry.entry_id)
    await _lose_printer(hass)
    await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert entry.runtime_data.data["job"] is not None
    await _set(hass, "stav_tlace", "idle")
    assert entry.runtime_data.data["job"] is None
    assert _history(entry) == [("A", 100)]


async def test_next_print_running_after_restart_is_not_merged(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    await _spool(hass)
    await _begin(hass, "A", 100, 90)
    await hass.config_entries.async_unload(entry.entry_id)
    await _set(hass, "nazov_ulohy", "B", {"ams_mapping": [{"ams": 0, "tray": 0}]})
    await _set(hass, "vaha_tlace", 30, {"AMS 1 Tray 1": 30})
    await _set(hass, "priebeh_tlace", 10)
    await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    await _set(hass, "priebeh_tlace", 100)
    await _set(hass, "stav_tlace", "finish")
    assert _history(entry) == [("A", 100), ("B", 30)]


async def test_next_print_already_finished_at_start(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    spool = await _spool(hass)
    await _begin(hass, "A", 100, 90)
    await hass.config_entries.async_unload(entry.entry_id)
    await _set(hass, "nazov_ulohy", "B", {"ams_mapping": [{"ams": 0, "tray": 0}]})
    await _set(hass, "vaha_tlace", 30, {"AMS 1 Tray 1": 30})
    await _set(hass, "priebeh_tlace", 100)
    await _set(hass, "stav_tlace", "finish")
    await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert _history(entry) == [("A", 100), ("B", 30)]
    assert entry.runtime_data.data["job"] is None
    assert entry.runtime_data.data["spools"][spool["id"]]["remaining_g"] == 670


async def test_gap_in_the_middle_of_a_print_keeps_one_print(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    await _spool(hass)
    await _begin(hass, "A", 100, 40)
    await _lose_printer(hass)
    await _set(hass, "priebeh_tlace", 60)
    await _set(hass, "vaha_tlace", 100, {"AMS 1 Tray 1": 100})
    await _set(hass, "stav_tlace", "running")
    await _set(hass, "nazov_ulohy", "A", {"ams_mapping": [{"ams": 0, "tray": 0}]})
    await _set(hass, "priebeh_tlace", 80)
    job = entry.runtime_data.data["job"]
    assert not job.get("gap") and job["progress"] == 80
    await _set(hass, "stav_tlace", "finish")
    assert _history(entry) == [("A", 100)]


@pytest.mark.parametrize("state", ["running", "finish"])
async def test_other_print_after_gap_in_any_event_order(hass: HomeAssistant, bambu, state) -> None:
    entry = await setup(hass, bambu)
    await _spool(hass)
    await _begin(hass, "A", 100, 90)
    await _lose_printer(hass)
    await _set(hass, "vaha_tlace", 30, {"AMS 1 Tray 1": 30})
    await _set(hass, "priebeh_tlace", 10 if state == "running" else 100)
    await _set(hass, "stav_tlace", state)
    if state == "running":
        assert entry.runtime_data.data["job"]["total"] == 100  # nothing of the next print in the old one
    await _set(hass, "nazov_ulohy", "B", {"ams_mapping": [{"ams": 0, "tray": 0}]})
    if state == "finish":
        return  # the task name came after "finish": see test_finish_without_task_name_after_gap_keeps_the_print
    assert entry.runtime_data.data["job"]["name"] == "B"
    await _set(hass, "priebeh_tlace", 100)
    await _set(hass, "stav_tlace", "finish")
    assert _history(entry) == [("A", 100), ("B", 30)]


async def test_other_print_task_name_before_status(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    await _spool(hass)
    await _begin(hass, "A", 100, 90)
    await _lose_printer(hass)
    await _set(hass, "nazov_ulohy", "B", {"ams_mapping": [{"ams": 0, "tray": 0}]})
    await _set(hass, "vaha_tlace", 30, {"AMS 1 Tray 1": 30})
    await _set(hass, "priebeh_tlace", 100)
    assert entry.runtime_data.data["job"]["total"] == 100
    await _set(hass, "stav_tlace", "finish")
    assert _history(entry) == [("A", 100), ("B", 30)]


async def test_finish_without_task_name_after_gap_keeps_the_print(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    await _spool(hass)
    await _begin(hass, "A", 100, 90)
    await _lose_printer(hass)
    await _set(hass, "stav_tlace", "finish")
    assert entry.runtime_data.data["job"] is None
    assert _history(entry) == [("A", 100)]


async def test_job_stuck_for_days_adds_no_print_hours(hass: HomeAssistant, bambu) -> None:
    hass.states.async_set("sensor.plug_energy", "10.0", {"unit_of_measurement": "kWh", "device_class": "energy"})
    entry = await setup(hass, bambu, {"energy_price": 0.25, "energy_sensor": "sensor.plug_energy"})
    await _spool(hass)
    await _begin(hass, "A", 100, 50)
    mgr = entry.runtime_data
    job = mgr.data["job"]
    hass.states.async_set("sensor.plug_energy", "10.1", {"unit_of_measurement": "kWh"})
    mgr._on_minute(None)
    await _lose_printer(hass)
    job["started"] -= 5 * 86400
    job["seen"] = job["started"] + 3600
    hass.states.async_set("sensor.plug_energy", "17.0", {"unit_of_measurement": "kWh"})  # used during the gap
    mgr._on_minute(None)
    await _set(hass, "stav_tlace", "idle")
    rec = mgr.data["prints"][0]
    assert rec["state"] == "finish" and rec["ended"] - rec["started"] == pytest.approx(7200, abs=1)
    assert mgr.data["print_s"] == pytest.approx(7200, abs=1)
    assert rec["cost"]["kwh"] == pytest.approx(0.1)


async def test_revert_after_clamp_gives_back_only_what_was_taken(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    spool = await _spool(hass, remaining_g=10)
    await _begin(hass, "A", 40)
    await _set(hass, "stav_tlace", "finish")
    data = entry.runtime_data.data
    assert data["spools"][spool["id"]]["remaining_g"] == 0 and data["prints"][0]["parts"][0]["taken"] == 10
    await svc(hass, "revert_print")
    assert data["spools"][spool["id"]]["remaining_g"] == 10


async def test_edit_after_clamp_and_revert_after_clamping_edit(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    first = await _spool(hass, remaining_g=10)
    other = await _spool(hass, color_name="Red", slot="2", remaining_g=25)
    await _begin(hass, "A", 40)
    await _set(hass, "stav_tlace", "finish")
    data = entry.runtime_data.data
    pid = data["prints"][0]["id"]
    await svc(hass, "edit_print", {"print_id": pid, "parts": [{"slot": "1", "spool": other["id"], "grams": 40}]})
    assert data["spools"][first["id"]]["remaining_g"] == 10
    assert data["spools"][other["id"]]["remaining_g"] == 0 and data["prints"][0]["parts"][0]["taken"] == 25
    assert data["prints"][0]["total_g"] == 40
    await svc(hass, "revert_print", {"print_id": pid})
    assert data["spools"][other["id"]]["remaining_g"] == 25


async def test_revert_of_record_without_taken(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    spool = await _spool(hass)
    await _begin(hass, "A", 40)
    await _set(hass, "stav_tlace", "finish")
    data = entry.runtime_data.data
    assert "taken" not in data["prints"][0]["parts"][0]
    await svc(hass, "revert_print")
    assert data["spools"][spool["id"]]["remaining_g"] == 800


async def test_long_history_keeps_project_and_recent_prints(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    await _spool(hass, price=20)
    project = (await svc(hass, "save_project", {"name": "P", "active": True}, True))["project"]
    await _begin(hass, "A", 100)
    await _set(hass, "stav_tlace", "finish")
    await svc(hass, "save_project", {"project": project["id"], "active": False}, True)
    mgr = entry.runtime_data
    cost = mgr.projects()[0]["cost"]
    rec = mgr.data["prints"][0]
    old = {**rec, "project": None, "ended": rec["ended"] - 100 * 86400}
    recent = {**rec, "project": None}
    mgr.data["prints"][:0] = [{**recent, "id": f"r{i}"} for i in range(299)] + [{**old, "id": "old"}, {**recent, "id": "new"}, {**recent, "id": "undone", "reverted": True}]
    await _begin(hass, "B", 5)
    await _set(hass, "stav_tlace", "finish")
    ids = [r["id"] for r in mgr.data["prints"]]
    assert "new" in ids and "old" not in ids and "undone" not in ids and rec["id"] == ids[-1]
    assert len(ids) == 302 and mgr.projects()[0]["cost"] == cost


async def test_invalid_slot_or_weight_changes_nothing(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    data = entry.runtime_data.data
    with pytest.raises(ServiceValidationError):
        await _spool(hass, slot="9")
    assert data["spools"] == {}
    spool = await _spool(hass)
    before = dict(data["spools"][spool["id"]])
    with pytest.raises(ServiceValidationError):
        await svc(hass, "update_spool", {"spool": spool["id"], "brand": "X", "slot": "9"})
    assert data["spools"][spool["id"]] == before
    with pytest.raises(ServiceValidationError):
        await entry.runtime_data.async_update_spool(spool["id"], {"brand": "X", "gross_g": "-5"})
    assert data["spools"][spool["id"]] == before


async def test_removed_maintenance_tasks_stay_removed(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    old_backup = entry.runtime_data.inv.backup()
    for task in list(entry.runtime_data.data["maint"]):
        await svc(hass, "remove_maintenance", {"task": task})
    await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert entry.runtime_data.data["maint"] == {}
    empty_backup = entry.runtime_data.inv.backup()
    # a backup from before 1.6.6 has no flag: without tasks it gets the defaults once
    old_backup["printers"][0]["data"].pop("maint_v", None)
    old_backup["printers"][0]["data"]["maint"] = {}
    await entry.runtime_data.inv.async_restore(old_backup)
    assert entry.runtime_data.data["maint"]
    await entry.runtime_data.inv.async_restore(empty_backup)
    assert entry.runtime_data.data["maint"] == {}


async def test_printer_chips(hass: HomeAssistant, bambu, hass_ws_client) -> None:
    """State, whole percent and feeding colour of every printer; another card hears of a change only when one differs."""
    entry = await setup(hass, bambu)
    manager = entry.runtime_data
    await svc(hass, "add_spool", {"material": "PETG", "color_name": "Red", "color": "#CC1111", "slot": "3"})
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": f"{D}/subscribe"})
    assert (await client.receive_json())["success"]
    chip = (await client.receive_json())["event"]["printers"][0]
    assert (chip["status"], chip["progress"], chip["color"]) == ("idle", 0, "")

    pushed = []
    unsub = async_dispatcher_connect(hass, SIGNAL_UPDATE, callback(lambda: pushed.append(manager.chip())))

    async def state(name, value, attrs=None):
        hass.states.async_set(P + name, value, attrs)
        await hass.async_block_till_done()

    # preparing: the progress is still the last print's
    await state("priebeh_tlace", "100")
    await state("stav_tlace", "prepare")
    assert manager.chip() == {"status": "prepare", "progress": 0, "color": ""}
    assert pushed
    await state("stav_tlace", "running")
    assert manager.chip()["progress"] == 0  # 100 % of the last print (stale)
    set_tray(hass, 3, "PETG", "#FF0000FF", active=True)
    await hass.async_block_till_done()
    assert manager.chip()["color"] == "#CC1111"  # the assigned spool, not what the AMS reports
    await state("priebeh_tlace", "12")
    assert manager.chip() == {"status": "running", "progress": 12, "color": "#CC1111"}

    # nothing the chips show changed: no push
    pushed.clear()
    await state("aktivny_zasobnik", "none", {"something": 1})
    await state("priebeh_tlace", "12", {"something": 1})
    assert not pushed
    await state("priebeh_tlace", "13")
    assert pushed and pushed[-1]["progress"] == 13

    # a slot without a spool: the colour the AMS reports
    set_tray(hass, 3, "PETG", "#FF0000FF")
    set_tray(hass, 2, "PLA", "#FFFFFFFF", active=True)
    await hass.async_block_till_done()
    assert manager.chip()["color"] == "#FFFFFF"

    pushed.clear()
    await state("stav_tlace", "pause")  # the state alone is pushed too
    assert pushed and pushed[-1]["status"] == "pause" and pushed[-1]["progress"] == 13
    await state("stav_tlace", "failed")
    assert manager.chip() == {"status": "failed", "progress": 0, "color": ""}
    with patch(f"custom_components.{D}.manager.dt_util.utcnow", return_value=dt_util.utcnow() + timedelta(hours=25)):
        assert manager.chip()["status"] == "idle"
    await state("stav_tlace", "unavailable")
    assert manager.chip()["status"] == "offline"
    unsub()


async def test_not_enough_offers_a_substitute(hass: HomeAssistant, bambu) -> None:
    calls, events = [], []

    async def fake_notify(call):
        calls.append(call.data)

    hass.services.async_register("notify", "mobile_app_iphone", fake_notify)
    hass.bus.async_listen("bambu_filament_organiser_not_enough_filament", lambda e: events.append(e.data))
    entry = await setup(hass, bambu, {"notify_targets": ["mobile_app_iphone"]})
    mgr = entry.runtime_data

    async def add(**kw):
        return (await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", **kw}, True))["spool"]

    a = await add(remaining_g=20, slot="1")
    b = await add(remaining_g=30, slot="2")
    full = await add(remaining_g=900, location="Box 3")
    assert mgr.snapshot_for_panel()["subs"] == {}
    hass.states.async_set(P + "stav_tlace", "running")
    hass.states.async_set(P + "vaha_tlace", "90", {"AMS 1 Tray 1": 40, "AMS 1 Tray 2": 50})
    hass.states.async_set(P + "priebeh_tlace", "1")
    await hass.async_block_till_done()
    # two slots of the same filament are short and there is one spare spool: it is offered once
    slots = {s["slot"]: s for s in events[0]["slots"]}
    assert slots["1"]["substitute"] == {"id": full["id"], "code": full["code"], "left_g": 900.0, "place": "Box 3"}
    assert slots["2"] == {"slot": "2", "needed_g": 50.0, "left_g": 30.0}
    assert calls[-1]["message"].count(f"{full['code']} Čierna PLA · 900 g · Box 3") == 1
    before = {s["id"]: s["remaining_g"] for s in mgr.spools()}
    assert mgr.snapshot_for_panel()["subs"] == {"1": full["id"]}
    assert {s["id"]: s["remaining_g"] for s in mgr.spools()} == before

    # only what is still to be printed matters for the replacement
    hass.states.async_set(P + "priebeh_tlace", "80")
    await hass.async_block_till_done()
    await svc(hass, "update_spool", {"spool": full["id"], "remaining_g": 9, "location": ""})
    assert mgr.snapshot_for_panel()["subs"] == {"1": full["id"]}  # 8 g still to print from slot 1
    await svc(hass, "update_spool", {"spool": full["id"], "remaining_g": 7})
    assert mgr.snapshot_for_panel()["subs"] == {}
    # after a spool change in the slot, the new spool only needs what comes after it
    await svc(hass, "update_spool", {"spool": full["id"], "remaining_g": 900})
    await svc(hass, "assign_slot", {"slot": "1", "spool": full["id"]})
    await svc(hass, "assign_slot", {"slot": "2", "spool": a["id"]})
    assert mgr.snapshot_for_panel()["subs"] == {}  # slot 2 has 20 g for the last 10 g, slot 1 has plenty
    assert b["id"] not in mgr.data["slots"].values()


async def test_substitute_skips_a_printing_printer(hass: HomeAssistant, bambu) -> None:
    events = []
    hass.bus.async_listen("bambu_filament_organiser_not_enough_filament", lambda e: events.append(e.data))
    first, second, q = await _two_printers(hass, bambu)
    mgr, other = first.runtime_data, second.runtime_data

    async def add(**kw):
        return (await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", **kw}, True))["spool"]

    await add(remaining_g=20, slot="1")
    busy = await add(remaining_g=100)
    await svc(hass, "assign_slot", {"slot": "3", "spool": busy["id"], "printer": "P1S"})

    async def print_40():
        events.clear()
        hass.states.async_set(P + "stav_tlace", "running")
        hass.states.async_set(P + "vaha_tlace", "40", {"AMS 1 Tray 1": 40})
        hass.states.async_set(P + "priebeh_tlace", "1")
        await hass.async_block_till_done()
        got = events[0]["slots"][0]
        hass.states.async_set(P + "stav_tlace", "failed")
        hass.states.async_set(P + "vaha_tlace", "0")
        hass.states.async_set(P + "priebeh_tlace", "0")
        await hass.async_block_till_done()
        await svc(hass, "update_spool", {"spool": mgr.data["slots"]["1"], "remaining_g": 20})
        return got

    # in an idle printer it may be taken from there
    assert (await print_40())["substitute"]["place"] == f"{other.printer_name} · {other.slot_label('3')}"
    hass.states.async_set(q + "print_status", "running")
    await hass.async_block_till_done()
    assert other.data["job"] is not None
    assert "substitute" not in await print_40()


async def _notify_setup(hass, bambu, options):
    """The real notify component, two phone / legacy actions and two real notify entities (with and without a title)."""
    assert await async_setup_component(hass, "notify", {})
    legacy: list[tuple[str, dict]] = []

    async def fake(call):
        legacy.append((call.service, dict(call.data)))

    for name in ("mobile_app_phone", "telegram"):
        hass.services.async_register("notify", name, fake)
    chat, plain = _Chat("my_chat", NotifyEntityFeature.TITLE), _Chat("plain", NotifyEntityFeature(0))
    await hass.data[DATA_INSTANCES]["notify"].async_add_entities([chat, plain])
    entry = await setup(hass, bambu, options)
    return entry.runtime_data, legacy, chat, plain


class _Chat(NotifyEntity):
    def __init__(self, name, features) -> None:
        self.entity_id = f"notify.{name}"
        self._attr_name = name
        self._attr_supported_features = features
        self.sent: list[tuple[str, str | None]] = []

    async def async_send_message(self, message: str, title: str | None = None) -> None:
        self.sent.append((message, title))


async def test_notify_entities_and_actions(hass: HomeAssistant, bambu) -> None:
    """1.9.0: targets can be notify entities (issue #43); notify actions get the same data as before."""
    targets = ["mobile_app_phone", "notify.telegram", "notify.my_chat", "notify.plain"]
    mgr, legacy, chat, plain = await _notify_setup(hass, bambu, {"notify_targets": targets, "persistent_notification": False})
    mgr._notify("dry", "Title", "vase_v2", tag=True, actions=[{"action": "A", "title": "B"}])
    await hass.async_block_till_done()
    assert legacy == [
        ("mobile_app_phone", {"title": "Title", "message": "vase_v2", "data": {"tag": f"{D}_dry", "actions": [{"action": "A", "title": "B"}]}}),
        ("telegram", {"title": "Title", "message": "vase_v2"}),
    ]
    assert chat.sent == [("vase_v2", "Title")]
    assert plain.sent == [("Title\nvase_v2", None)]
    assert hass.states.get("notify.my_chat").state != "unknown"

    legacy.clear()
    mgr.notify_action("fm_new", "T", "m", [{"action": "A", "title": "B"}])
    mgr.notify_action("fm_new", "T2", "m2", [])
    mgr._dismiss("dry")
    await hass.async_block_till_done()
    assert legacy == [
        ("mobile_app_phone", {"title": "T", "message": "m", "data": {"actions": [{"action": "A", "title": "B"}], "tag": f"{D}_fm_new"}}),
        ("telegram", {"title": "T", "message": "m"}),
        ("mobile_app_phone", {"title": "T2", "message": "m2"}),
        ("telegram", {"title": "T2", "message": "m2"}),
        ("mobile_app_phone", {"message": "clear_notification", "data": {"tag": f"{D}_dry"}}),
    ]
    assert len(chat.sent) == 3 and len(plain.sent) == 3
    # a tag scan asks with buttons, so entities never get it
    assert mgr.inv._tag_targets(None) == ["mobile_app_phone", "telegram"]


async def test_notify_action_wins_and_missing_entities(hass: HomeAssistant, bambu) -> None:
    """An action shadows an entity of its name; per type targets; unavailable and missing ones only warn."""
    options = {"notify_targets": ["mobile_app_phone"], "notify_by_kind": {"dry": ["notify.gone", "notify.plain", "notify.my_chat", "telegram"]}}
    mgr, legacy, chat, plain = await _notify_setup(hass, bambu, options)
    same = _Chat("telegram", NotifyEntityFeature.TITLE)
    await hass.data[DATA_INSTANCES]["notify"].async_add_entities([same])
    hass.states.async_set("notify.plain", "unavailable")
    with patch("custom_components.bambu_filament_organiser.manager._LOGGER.warning") as warning:
        mgr._notify("dry", "t", "m")
        await hass.async_block_till_done()
    assert legacy == [("telegram", {"title": "t", "message": "m"})] and same.sent == []
    assert chat.sent == [("m", "t")] and plain.sent == []
    assert [c.args[1] for c in warning.call_args_list] == ["gone", "notify.plain"]


@pytest.mark.parametrize(("parse_mode", "expected"), [(None, "vase\\_v2"), ("markdown", "vase\\_v2"), ("plain_text", "vase_v2")])
async def test_notify_telegram_bot_entity_is_escaped(hass: HomeAssistant, bambu, parse_mode, expected) -> None:
    """The entity of a Telegram bot: text is escaped for the parse mode of the bot."""
    sent: list[dict] = []

    async def fake(call):
        sent.append(dict(call.data))

    hass.services.async_register("notify", "send_message", fake)
    bot = MockConfigEntry(domain="telegram_bot", options={"parse_mode": parse_mode} if parse_mode else {})
    bot.add_to_hass(hass)
    er.async_get(hass).async_get_or_create("notify", "telegram_bot", "1_2", config_entry=bot, suggested_object_id="bot_chat")
    hass.states.async_set("notify.bot_chat", "unknown", {"supported_features": int(NotifyEntityFeature.TITLE)})
    entry = await setup(hass, bambu, {"notify_targets": ["notify.bot_chat"]})
    entry.runtime_data._notify("dry", "vase_v2", "Print vase_v2 done")
    await hass.async_block_till_done()
    assert sent == [{"entity_id": "notify.bot_chat", "title": expected, "message": f"Print {expected} done"}]


async def test_options_flow_offers_notify_entities(hass: HomeAssistant, bambu) -> None:
    hass.services.async_register("notify", "mobile_app_phone", lambda call: None)
    hass.services.async_register("notify", "alexa", lambda call: None)
    registry = er.async_get(hass)
    registry.async_get_or_create("notify", "mobile_app", "p", suggested_object_id="phone")
    registry.async_get_or_create("notify", "telegram_bot", "c", suggested_object_id="my_chat")
    hass.states.async_set("notify.phone", "unknown", {"friendly_name": "Phone"})
    hass.states.async_set("notify.my_chat", "unknown", {"friendly_name": "My chat"})
    hass.states.async_set("notify.alexa", "unknown", {"friendly_name": "Same name as an action"})
    entry = await setup(hass, bambu, {"notify_targets": ["gone"]})

    result = await hass.config_entries.options.async_init(entry.entry_id)
    fields = {str(k): v for k, v in result["data_schema"].schema.items()}
    expected = [
        {"value": "mobile_app_phone", "label": "mobile_app_phone"},
        {"value": "alexa", "label": "alexa"},
        {"value": "gone", "label": "gone"},
        {"value": "notify.my_chat", "label": "My chat (notify.my_chat)"},
    ]
    assert fields["notify_targets"].config["options"] == expected
    per_type = {str(k): v for k, v in fields["notify_by_kind"].schema.schema.items()}
    assert per_type["dry"].config["options"] == expected

    base = {"low_threshold": 300, "persistent_notification": True, "auto_assign": False, "count_failed": True}
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {**base, "notify_targets": ["notify.my_chat"], "notify_by_kind": {"dry": ["notify.my_chat"]}}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["data"]["notify_targets"] == ["notify.my_chat"] and result["data"]["notify_by_kind"]["dry"] == ["notify.my_chat"]


def unread_tray(hass, n, active=False):
    """A loaded spool whose filament ha-bambulab does not know (yet)."""
    hass.states.async_set(
        P + f"ams_1_zasobnik_{n}",
        "?",
        {"type": "?", "name": "?", "color": "#00000000", "unknown": True, "empty": False, "active": active, "remain": -1, "slot": n},
    )


async def unread_setup(hass: HomeAssistant, bambu, assigned=True):
    calls = []

    async def fake_notify(call):
        calls.append(call.data)

    hass.services.async_register("notify", "mobile_app_iphone", fake_notify)
    entry = await setup(hass, bambu, {"notify_targets": ["mobile_app_iphone"]})
    red = None
    if assigned:
        red = (await svc(hass, "add_spool", {"material": "PETG", "color_name": "Červená", "color": "#FF0000", "remaining_g": 700, "slot": "3"}, True))["spool"]
        await hass.async_block_till_done()
    calls.clear()
    return entry, red, calls


def warnings(calls):
    return [c for c in calls if "#000000" in c.get("message", "")]


async def later(hass, seconds=301):
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=seconds))
    await hass.async_block_till_done()


async def test_unread_tray_read_in_time_does_not_warn(hass: HomeAssistant, bambu) -> None:
    _entry, red, calls = await unread_setup(hass, bambu)
    unread_tray(hass, 3)
    await hass.async_block_till_done()
    assert not warnings(calls)
    assert hass.states.get("binary_sensor.filament_slot_3_check").state == "off"
    set_tray(hass, 3, "PETG", "#FF0000FF")
    await hass.async_block_till_done()
    await later(hass)
    assert not warnings(calls)
    assert hass.states.get("binary_sensor.filament_slot_3_check").state == "off"
    assert hass.states.get("select.filament_slot_3_spool").state.startswith(red["code"])


async def test_unread_tray_that_stays_warns_once(hass: HomeAssistant, bambu) -> None:
    _entry, _red, calls = await unread_setup(hass, bambu)
    unread_tray(hass, 3)
    await hass.async_block_till_done()
    assert not warnings(calls)
    await later(hass)
    assert len(warnings(calls)) == 1, calls
    assert hass.states.get("binary_sensor.filament_slot_3_check").state == "on"
    unread_tray(hass, 3, active=True)
    await hass.async_block_till_done()
    await later(hass, 700)
    assert len(warnings(calls)) == 1
    assert hass.states.get("binary_sensor.filament_slot_3_check").state == "on"
    # there is nothing to create a spool from
    assert not any("|new|" in a["action"] for a in (warnings(calls)[0].get("data") or {}).get("actions", []))


async def test_unread_spool_without_inventory_warns_later(hass: HomeAssistant, bambu) -> None:
    _entry, _red, calls = await unread_setup(hass, bambu, assigned=False)
    unread_tray(hass, 4)
    await hass.async_block_till_done()
    assert not warnings(calls)
    assert hass.states.get("binary_sensor.filament_slot_4_check").state == "off"
    await later(hass)
    assert len(warnings(calls)) == 1, calls
    assert hass.states.get("binary_sensor.filament_slot_4_check").state == "on"


@pytest.mark.parametrize("how", ["assign", "add_spool", "update_spool"])
async def test_unread_tray_confirmed_by_the_user(hass: HomeAssistant, bambu, how) -> None:
    _entry, _red, calls = await unread_setup(hass, bambu, assigned=False)
    unread_tray(hass, 3)
    await hass.async_block_till_done()
    spool = {"material": "PLA", "color_name": "Modrá", "color": "#0000FF", "remaining_g": 500}
    if how == "add_spool":
        await svc(hass, "add_spool", {**spool, "slot": "3"})
    else:
        sid = (await svc(hass, "add_spool", spool, True))["spool"]["id"]
        if how == "assign":
            await hass.services.async_call(
                "select", "select_option",
                {"entity_id": "select.filament_slot_3_spool", "option": next(o for o in hass.states.get("select.filament_slot_3_spool").attributes["options"] if "Modrá" in o)},
                blocking=True,
            )
        else:
            await svc(hass, "update_spool", {"spool": sid, "slot": "3"})
    await hass.async_block_till_done()
    await later(hass)
    assert not warnings(calls), calls
    assert hass.states.get("binary_sensor.filament_slot_3_check").state == "off"
    # the printer comes back with the same unread tray
    hass.states.async_set(P + "ams_1_zasobnik_3", "unavailable")
    await hass.async_block_till_done()
    unread_tray(hass, 3)
    await hass.async_block_till_done()
    await later(hass, 700)
    assert not warnings(calls), calls
    assert hass.states.get("binary_sensor.filament_slot_3_check").state == "off"


async def test_unread_tray_then_another_filament_warns_at_once(hass: HomeAssistant, bambu) -> None:
    _entry, _red, calls = await unread_setup(hass, bambu)
    unread_tray(hass, 3)
    await hass.async_block_till_done()
    set_tray(hass, 3, "ABS", "#0000FFFF")
    await hass.async_block_till_done()
    assert len([c for c in calls if "ABS" in c.get("message", "")]) == 1, calls
    n = len(calls)
    await later(hass)
    assert len(calls) == n
    assert hass.states.get("binary_sensor.filament_slot_3_check").state == "on"


async def test_unread_tray_timer_ends_with_unload(hass: HomeAssistant, bambu) -> None:
    entry, _red, calls = await unread_setup(hass, bambu)
    unread_tray(hass, 3)
    await hass.async_block_till_done()
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()
    await later(hass)
    assert not warnings(calls)


# ---- more build plates


def _refused(key):
    return pytest.raises(ServiceValidationError, check=lambda err: err.translation_key == key)


async def _timed_print(hass, mgr, hours, during=None):
    await _print(hass)
    mgr.data["job"]["started"] -= hours * 3600
    if during:
        await during()
    await _finish(hass)


async def test_old_store_and_backup_get_plate_hours_without_anything_due(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    mgr = entry.runtime_data
    assert mgr.data["plate"] == "plate"
    mgr.data["print_s"] = 100 * 3600.0
    mgr.data["maint"]["plate"]["last_h"] = 90.0
    old_backup = mgr.inv.backup()
    for data in (old_backup["printers"][0]["data"], mgr.data):  # as written before the plates
        data["maint"]["plate"].pop("print_s", None)
        data.pop("plate", None)
        data.pop("ams_hum", None)
    await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()

    def check():
        m = entry.runtime_data
        plate = m.data["maint"]["plate"]
        assert m.data["plate"] == "plate" and m.data["ams_hum"] == {}
        assert plate["print_s"] == 100 * 3600.0 and plate["last_h"] == 90.0 and m.print_hours == 100.0
        row = next(t for t in m.maint() if t["id"] == "plate")
        assert row["used_h"] == 10.0 and not row["due"] and row["hours"] == 100.0 and row["now"]
        assert "maint_plate" not in m.data["notices"]

    check()
    await entry.runtime_data.inv.async_restore(old_backup)
    check()


async def test_hours_go_to_the_plate_in_the_printer(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    mgr = entry.runtime_data
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Black", "color": "#000000", "remaining_g": 800, "slot": "1"})
    blue = (await svc(hass, "save_maintenance", {"kind": "plate", "name": "  Blue plate  ", "every_h": 25}, True))["task"]
    assert blue["name"] == "Blue plate" and blue["print_s"] == 0 and blue["last_h"] == 0 and mgr.data["plate"] == "plate"

    await _timed_print(hass, mgr, 2)
    assert mgr.data["maint"]["plate"]["print_s"] == pytest.approx(7200, abs=2) and mgr.data["maint"][blue["id"]]["print_s"] == 0

    async def change():  # corrected while the print runs: the plate chosen at the end gets the hours
        await svc(hass, "set_plate", {"plate": blue["id"]})

    await _timed_print(hass, mgr, 3, change)
    assert mgr.data["maint"]["plate"]["print_s"] == pytest.approx(7200, abs=2)
    assert mgr.data["maint"][blue["id"]]["print_s"] == pytest.approx(3 * 3600, abs=2)
    assert mgr.print_hours == 5.0
    rows = {t["id"]: t for t in (await svc(hass, "get_inventory", {}, True))["maint"]}
    assert rows[blue["id"]]["now"] and not rows["plate"]["now"] and rows[blue["id"]]["hours"] == 3.0
    assert "now" not in rows["lube"]


async def test_plates_add_rename_remove_and_errors(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    mgr = entry.runtime_data
    with _refused("plate_name"):
        await svc(hass, "save_maintenance", {"kind": "plate", "name": "  ", "every_h": 25})
    second = (await svc(hass, "save_maintenance", {"kind": "plate", "name": "x" * 60, "every_h": 25}, True))["task"]
    assert second["name"] == "x" * 40
    await svc(hass, "save_maintenance", {"task": "plate", "kind": "plate", "name": "Original", "every_h": 30})
    assert mgr.data["maint"]["plate"]["name"] == "Original" and mgr.data["maint"]["plate"]["every_h"] == 30
    await svc(hass, "save_maintenance", {"task": "plate", "kind": "plate", "name": " ", "every_h": 25})
    assert mgr.data["maint"]["plate"]["name"] == "Original"
    for bad in ("nope", "lube"):
        with _refused("plate_not_found"):
            await svc(hass, "set_plate", {"plate": bad})
    assert mgr.data["plate"] == "plate"
    await svc(hass, "set_plate", {"plate": second["id"]})
    await svc(hass, "remove_maintenance", {"task": second["id"]})
    assert mgr.data["plate"] == "plate"
    await svc(hass, "remove_maintenance", {"task": "plate"})
    assert mgr.data["plate"] == ""
    # the first plate needs no name and is the one in the printer
    first = (await svc(hass, "save_maintenance", {"kind": "plate", "every_h": 25}, True))["task"]
    assert mgr.data["plate"] == first["id"] and first["name"] == ""


async def test_each_plate_has_its_own_done_and_notification(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    mgr = entry.runtime_data
    blue = (await svc(hass, "save_maintenance", {"kind": "plate", "name": "Blue", "every_h": 1}, True))["task"]["id"]
    await svc(hass, "set_plate", {"plate": blue})
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Black", "color": "#000000", "remaining_g": 800, "slot": "1"})
    await _timed_print(hass, mgr, 2)
    note = notes(hass)[f"bambu_filament_organiser_maint_{blue}"]
    assert "Clean the build plate: Blue" in note["message"]
    assert hass.states.get("binary_sensor.filament_maintenance").attributes["due"] == ["Clean the build plate: Blue"]
    await svc(hass, "maintenance_done", {"task": blue})
    assert mgr.data["maint"][blue]["last_h"] == 2.0 and mgr.data["maint"]["plate"]["last_h"] == 0.0
    assert hass.states.get("binary_sensor.filament_maintenance").state == "off"
    assert f"bambu_filament_organiser_maint_{blue}" not in notes(hass)


# ---- humidity per AMS

HUM1, HUM2, HUMC = "sensor.ams1_humidity", "sensor.ams2_humidity", "sensor.room_humidity"


async def _two_ams(hass: HomeAssistant, bambu, options=None, own2=True):
    """A second AMS (4 slots) and an own humidity sensor on each."""
    ent = er.async_get(hass)
    dev = dr.async_get(hass)
    first = ent.async_get(P + "ams_1_zasobnik_1").device_id
    second = dev.async_get_or_create(config_entry_id=bambu.entry_id, identifiers={("bambu_lab", "AMS0002")}, name=f"A1_{SERIAL}_AMS_2").id
    for n in range(1, 5):
        eid = ent.async_get_or_create(
            "sensor", "bambu_lab", f"A1_{SERIAL}_AMS_AMS0002_tray_{n}", config_entry=bambu, device_id=second,
            suggested_object_id=f"a1_ams_2_tray_{n}",
        ).entity_id
        hass.states.async_set(eid, "Empty", {"empty": True})
    for uid, device, eid in [("AMS0001", first, HUM1), ("AMS0002", second, HUM2)][: 2 if own2 else 1]:
        ent.async_get_or_create("sensor", "bambu_lab", f"{uid}_humidity", config_entry=bambu, device_id=device, suggested_object_id=eid.split(".")[1])
    for eid in (HUM1, HUM2, HUMC):
        hass.states.async_set(eid, "20")
    result = await hass.config_entries.flow.async_init(D, context={"source": config_entries.SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"use_found": True})
    entry = result["result"]
    await hass.async_block_till_done()
    if options:
        hass.config_entries.async_update_entry(entry, options={**entry.options, **options})
        await hass.async_block_till_done()
    return entry


async def _set_hum(hass, entity_id, value):
    hass.states.async_set(entity_id, str(value))
    await hass.async_block_till_done()


def _hum_notes(hass):
    return {k.removeprefix("bambu_filament_organiser_"): v for k, v in notes(hass).items() if "humidity" in k}


def _clear_notes(hass):
    from homeassistant.components.persistent_notification import async_dismiss_all

    async_dismiss_all(hass)


async def test_humidity_per_ams_snapshot_and_warnings(hass: HomeAssistant, bambu) -> None:
    entry = await _two_ams(hass, bambu, {"humidity_max": 50})
    mgr = entry.runtime_data
    snap = mgr.snapshot_for_panel()
    assert snap["ams_humidity"]["1"] == {"sensor": HUM1, "chosen": "", "own": HUM1, "value": 20.0, "max": 50.0, "high": False, "set": False}
    assert snap["ams_humidity"]["2"]["own"] == HUM2 and snap["humidity"] is None
    # nothing is set: nobody gets new warnings
    await _set_hum(hass, HUM1, 90)
    assert not _hum_notes(hass)
    assert mgr.snapshot_for_panel()["ams_humidity"]["1"]["high"]

    await svc(hass, "set_ams_humidity", {"ams": "1", "max": 30})  # evaluated at once
    note = _hum_notes(hass)["humidity_1"]
    assert note["title"].endswith(": AMS 1") and "90" in note["message"] and "30" in note["message"]
    assert set(_hum_notes(hass)) == {"humidity_1"}
    # hysteresis: again only after it fell to max - 5
    _clear_notes(hass)
    await _set_hum(hass, HUM1, 28)
    await _set_hum(hass, HUM1, 40)
    assert not _hum_notes(hass)
    await _set_hum(hass, HUM1, 25)
    await _set_hum(hass, HUM1, 31)
    assert set(_hum_notes(hass)) == {"humidity_1"}
    # AMS 2 is not set
    await _set_hum(hass, HUM2, 99)
    assert set(_hum_notes(hass)) == {"humidity_1"}


async def test_humidity_chosen_sensor_and_reset(hass: HomeAssistant, bambu) -> None:
    entry = await _two_ams(hass, bambu, own2=False)
    mgr = entry.runtime_data
    hass.states.async_set("sensor.box_humidity", "70")
    row = mgr.snapshot_for_panel()["ams_humidity"]["2"]
    assert row["sensor"] == "" and row["own"] == "" and row["value"] is None and not row["high"]
    await svc(hass, "set_ams_humidity", {"ams": "2", "sensor": "sensor.box_humidity", "max": 40})
    row = mgr.snapshot_for_panel()["ams_humidity"]["2"]
    assert row["sensor"] == row["chosen"] == "sensor.box_humidity" and row["value"] == 70.0 and row["high"] and row["set"]
    assert set(_hum_notes(hass)) == {"humidity_2"}
    # listens to the chosen sensor
    updates = []
    async_dispatcher_connect(hass, SIGNAL_UPDATE, callback(lambda: updates.append(1)))
    await _set_hum(hass, "sensor.box_humidity", 30)
    assert updates
    _clear_notes(hass)
    await _set_hum(hass, "sensor.box_humidity", 45)
    assert set(_hum_notes(hass)) == {"humidity_2"}
    # changing only the limit keeps the sensor; "" goes back to the sensor of the AMS
    await svc(hass, "set_ams_humidity", {"ams": "2", "max": 60})
    assert mgr.data["ams_hum"]["2"]["sensor"] == "sensor.box_humidity"
    await svc(hass, "set_ams_humidity", {"ams": "2", "sensor": ""})
    assert mgr.data["ams_hum"]["2"]["sensor"] == "" and mgr.data["ams_hum"]["2"]["max"] == 60
    # reset: gone, the old sensor is not listened to any more
    await svc(hass, "set_ams_humidity", {"ams": "2"})
    assert mgr.data["ams_hum"] == {} and not _hum_notes(hass)
    updates.clear()
    await _set_hum(hass, "sensor.box_humidity", 80)
    assert not updates and not _hum_notes(hass)
    # settings of a unit that is gone stay stored and are ignored
    mgr.data["ams_hum"]["ht1"] = {"sensor": "sensor.box_humidity", "max": 10, "warned": False}
    assert set(mgr.snapshot_for_panel()["ams_humidity"]) == {"1", "2"}


async def test_humidity_errors(hass: HomeAssistant, bambu) -> None:
    await _two_ams(hass, bambu)
    with _refused("ams_not_found"):
        await svc(hass, "set_ams_humidity", {"ams": "ht1", "max": 30})
    for bad in ("light.x", "sensor", "sensor.Bad id"):
        with _refused("bad_sensor"):
            await svc(hass, "set_ams_humidity", {"ams": "1", "sensor": bad})
    with pytest.raises(vol.Invalid):
        await svc(hass, "set_ams_humidity", {"ams": "1", "max": 101})


async def test_common_humidity_sensor_and_the_units(hass: HomeAssistant, bambu) -> None:
    entry = await _two_ams(hass, bambu, {"humidity_sensor": HUMC, "humidity_max": 50})
    mgr = entry.runtime_data
    await _set_hum(hass, HUMC, 60)
    assert set(_hum_notes(hass)) == {"humidity"}
    _clear_notes(hass)
    await _set_hum(hass, HUMC, 20)
    # no unit set: the common value stays even when a unit uses the same sensor
    await svc(hass, "set_ams_humidity", {"ams": "1", "sensor": HUMC})
    await svc(hass, "set_ams_humidity", {"ams": "1"})
    assert mgr.snapshot_for_panel()["humidity"]["value"] == 20.0
    # the common sensor is now the sensor of a unit: shown and warned once
    await svc(hass, "set_ams_humidity", {"ams": "1", "sensor": HUMC, "max": 30})
    assert mgr.snapshot_for_panel()["humidity"] is None
    await _set_hum(hass, HUMC, 60)
    assert set(_hum_notes(hass)) == {"humidity_1"}
    await svc(hass, "set_ams_humidity", {"ams": "1"})
    assert mgr.snapshot_for_panel()["humidity"]["value"] == 60.0


async def test_humidity_survives_restart_and_restore(hass: HomeAssistant, bambu) -> None:
    entry = await _two_ams(hass, bambu)
    hass.states.async_set("sensor.box_humidity", "20")
    await svc(hass, "set_ams_humidity", {"ams": "1", "sensor": "sensor.box_humidity", "max": 30})
    backup = entry.runtime_data.inv.backup()
    await svc(hass, "set_ams_humidity", {"ams": "1"})
    await entry.runtime_data.inv.async_restore(backup)
    await _set_hum(hass, "sensor.box_humidity", 35)
    assert set(_hum_notes(hass)) == {"humidity_1"}
    _clear_notes(hass)
    await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    await _set_hum(hass, "sensor.box_humidity", 36)  # already warned
    await _set_hum(hass, "sensor.box_humidity", 25)
    await _set_hum(hass, "sensor.box_humidity", 37)
    assert set(_hum_notes(hass)) == {"humidity_1"}


async def test_humidity_title_with_one_unit(hass: HomeAssistant, bambu) -> None:
    await setup(hass, bambu)
    hass.states.async_set("sensor.box_humidity", "80")
    await svc(hass, "set_ams_humidity", {"ams": "1", "sensor": "sensor.box_humidity"})
    assert _hum_notes(hass)["humidity_1"]["title"].endswith(": AMS")


async def test_humidity_warnings_of_two_printers_stay_apart(hass: HomeAssistant, bambu) -> None:
    first, second, _q = await _two_printers(hass, bambu)
    hass.states.async_set("sensor.box_humidity", "80")
    for entry in (first, second):
        await svc(hass, "set_ams_humidity", {"ams": "1", "sensor": "sensor.box_humidity", "printer": entry.runtime_data.printer_name})
    notes_ = _hum_notes(hass)
    assert set(notes_) == {f"humidity_{first.entry_id}_1", f"humidity_{second.entry_id}_1"}
    for entry in (first, second):
        assert notes_[f"humidity_{entry.entry_id}_1"]["title"].endswith(f": {entry.runtime_data.printer_name} · AMS")
    # a warning from the time of one printer is taken back too
    persistent_notification.async_create(hass, "old", notification_id=f"{D}_humidity_1")
    await svc(hass, "set_ams_humidity", {"ams": "1", "printer": first.runtime_data.printer_name})
    assert set(_hum_notes(hass)) == {f"humidity_{second.entry_id}_1"}


# ---------------------------------------------------------------- paused print, printer error, own texts


def add_alert_entities(hass: HomeAssistant, bambu) -> tuple[str, str]:
    """The stage and print error entities of ha-bambulab."""
    ent = er.async_get(hass)
    stage = ent.async_get_or_create("sensor", "bambu_lab", f"{SERIAL}_stage", config_entry=bambu, suggested_object_id="a1_stage", translation_key="stage")
    error = ent.async_get_or_create("binary_sensor", "bambu_lab", f"{SERIAL}_print_error", config_entry=bambu, suggested_object_id="a1_print_error")
    hass.states.async_set(stage.entity_id, "printing")
    hass.states.async_set(error.entity_id, "off")
    return stage.entity_id, error.entity_id


async def _alert_setup(hass: HomeAssistant, bambu, options=None):
    sent: list[tuple[str, dict]] = []

    async def fake(call):
        sent.append((call.service, dict(call.data)))

    hass.services.async_register("notify", "mobile_app_phone", fake)
    hass.services.async_register("notify", "telegram", fake)
    stage, error = add_alert_entities(hass, bambu)
    entry = await setup(hass, bambu, {"notify_targets": ["mobile_app_phone"], **(options or {})})
    assert entry.runtime_data.alerts == {"stage": stage, "print_error": error}
    assert not {stage, error} & set(entry.runtime_data.entities.values())
    return entry, sent, stage, error


async def _wait(hass: HomeAssistant, seconds: float = 11) -> None:
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=seconds))
    await hass.async_block_till_done()


async def _state(hass: HomeAssistant, entity_id: str, value: str, attrs=None) -> None:
    hass.states.async_set(entity_id, value, attrs or {})
    await hass.async_block_till_done()


def _titles(sent, service="mobile_app_phone"):
    return [d["title"] for s, d in sent if s == service and "title" in d]


ERROR = {"code": "0700_8001", "error": "Filament ran out"}


async def test_paused_print_is_told_once(hass: HomeAssistant, bambu, monkeypatch) -> None:
    monkeypatch.setattr(
        "custom_components.bambu_filament_organiser.manager.async_translate_state", lambda *a: "Paused: filament runout"
    )
    entry, sent, stage, _error = await _alert_setup(hass, bambu)
    nid = f"{D}_paused_{entry.entry_id}"
    await _print(hass)
    await _state(hass, P + "stav_tlace", "pause")
    await _state(hass, stage, "paused_filament_runout")
    assert not sent
    await _wait(hass)
    assert _titles(sent) == ["Print paused"]
    data = sent[0][1]
    assert data["message"] == '"Benchy" on A1 is paused at 50 %.\nReason: Filament runout'
    assert data["data"]["tag"] == nid and data["data"]["actions"][0]["action"] == "URI"
    assert nid in notes(hass)
    # not repeated, also after a restart
    await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    await _wait(hass)
    assert _titles(sent) == ["Print paused"]
    await _state(hass, P + "stav_tlace", "running")
    assert nid not in notes(hass) and sent[-1][1]["message"] == "clear_notification"
    # a short pause stays quiet
    sent.clear()
    await _state(hass, P + "stav_tlace", "pause")
    await _state(hass, P + "stav_tlace", "running")
    await _wait(hass)
    assert not sent


async def test_error_replaces_the_pause(hass: HomeAssistant, bambu) -> None:
    entry, sent, _stage, error = await _alert_setup(hass, bambu)
    await _print(hass)
    await _state(hass, P + "stav_tlace", "pause")
    await _state(hass, error, "on", ERROR)
    await _wait(hass)
    assert _titles(sent) == ["Printer error"] and sent[0][1]["message"] == '"Benchy" on A1 at 50 %: Filament ran out'
    # still in error while running: the notice stays; gone with the error
    await _state(hass, P + "stav_tlace", "running")
    assert f"{D}_error_{entry.entry_id}" in notes(hass)
    await _state(hass, error, "off")
    assert f"{D}_error_{entry.entry_id}" not in notes(hass) and "alert" not in entry.runtime_data.data["job"]


async def test_error_type_off_becomes_the_pause_reason(hass: HomeAssistant, bambu) -> None:
    _entry, sent, _stage, error = await _alert_setup(hass, bambu, {"notify_kinds": ["paused"]})
    await _print(hass)
    await _state(hass, P + "stav_tlace", "pause")
    await _state(hass, error, "on", ERROR)
    await _wait(hass)
    assert _titles(sent) == ["Print paused"] and sent[0][1]["message"].endswith("\nReason: Filament ran out")


async def test_stopped_print_reports_no_error(hass: HomeAssistant, bambu) -> None:
    _entry, sent, _stage, error = await _alert_setup(hass, bambu)
    await _print(hass)
    await _state(hass, error, "on", {"code": "0300_400C", "error": "Cancelled"})
    await _wait(hass)
    await _state(hass, error, "off")
    await _state(hass, P + "stav_tlace", "failed")
    await _wait(hass, 30)
    assert _titles(sent) == ["Filament use not assigned"]  # no spool in the slot; nothing about an error


@pytest.mark.parametrize("late_error", [False, True])
async def test_failed_print_is_told_once_per_phone(hass: HomeAssistant, bambu, late_error) -> None:
    entry, sent, _stage, error = await _alert_setup(
        hass,
        bambu,
        {"notify_kinds": ["print_done", "error"], "notify_by_kind": {"print_done": ["mobile_app_phone", "telegram"]}},
    )
    await _print(hass)
    await _state(hass, P + "stav_tlace", "failed")
    assert not sent  # "print finished" waits for the printer's error
    if late_error:
        await _state(hass, error, "on", ERROR)
    # a new print that starts meanwhile is not read
    await _state(hass, P + "stav_tlace", "prepare")
    await _state(hass, P + "nazov_ulohy", "Other")
    await _wait(hass)
    assert _titles(sent) == (["Printer error"] if late_error else ["Print failed"])
    assert "Benchy" in sent[0][1]["message"] and len(_titles(sent, "telegram")) == 1
    listed = notes(hass)
    assert f"{D}_error_{entry.entry_id}" in listed and f"{D}_print_done" not in listed


async def test_failed_after_a_pause_is_told_too(hass: HomeAssistant, bambu) -> None:
    entry, sent, _stage, _error = await _alert_setup(hass, bambu, {"notify_kinds": ["paused", "error"]})
    await _print(hass)
    await _state(hass, P + "stav_tlace", "pause")
    await _wait(hass)
    await _state(hass, P + "stav_tlace", "failed")
    await _wait(hass, 30)
    assert _titles(sent) == ["Print paused", "Print failed"]
    assert f"{D}_paused_{entry.entry_id}" not in notes(hass) and f"{D}_error_{entry.entry_id}" in notes(hass)


async def test_failed_print_with_error_type_off(hass: HomeAssistant, bambu) -> None:
    _entry, sent, _stage, _error = await _alert_setup(hass, bambu, {"notify_kinds": ["print_done"]})
    await _print(hass)
    await _state(hass, P + "stav_tlace", "failed")
    assert len(sent) == 1 and f"{D}_print_done" in notes(hass)


async def test_old_options_get_the_new_types(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    options = {k: v for k, v in entry.options.items() if k != "notify_v"}
    hass.config_entries.async_update_entry(entry, options={**options, "notify_kinds": ["low"]})
    await hass.async_block_till_done()
    assert entry.runtime_data.notify_on("paused_x") and entry.runtime_data.notify_on("error_x")
    result = await hass.config_entries.options.async_init(entry.entry_id)
    key = next(k for k in result["data_schema"].schema if k == "notify_kinds")
    assert key.default() == ["low", "pause_soon", "paused", "error"]
    # saved now, a type the user removed stays off
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"notify_kinds": ["low"]})
    await hass.async_block_till_done()
    assert entry.options["notify_v"] == 2 and not entry.runtime_data.notify_on("paused_x")


async def test_own_texts_in_options(hass: HomeAssistant, bambu, tmp_path) -> None:
    entry = await setup(hass, bambu)
    result = await hass.config_entries.options.async_init(entry.entry_id)
    assert result["description_placeholders"]["low_values"] == "{name}, {code}, {grams}, {limit}"
    typed = {"print_done_title": " Done {job} ", "low_text": "{nope} {{ name }}", "error_text": ""}
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"notify_texts": typed})
    assert result["type"] is FlowResultType.FORM and result["errors"] == {"base": "text_value_unknown"}
    assert result["description_placeholders"]["bad"] == "{nope}, { name }"

    def shown(form):
        section = next(v for k, v in form["data_schema"].schema.items() if k == "notify_texts")
        return {str(k): k.description["suggested_value"] for k in section.schema.schema if k.description["suggested_value"]}

    assert shown(result) == {"print_done_title": "Done {job}", "low_text": "{nope} {{ name }}"}
    # the other error of the form keeps them too
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {"gcode_dir": str(tmp_path / "none"), "notify_texts": {"low_text": "{name}"}}
    )
    assert result["errors"] == {"gcode_dir": "gcode_dir_invalid"} and shown(result) == {"low_text": "{name}"}
    result = await hass.config_entries.options.async_configure(result["flow_id"], {"gcode_dir": "", "notify_texts": {"low_text": "{name}"}})
    assert result["type"] is FlowResultType.CREATE_ENTRY and result["data"]["notify_texts"] == {"low_text": "{name}"}
    await hass.async_block_till_done()
    # cleared fields are gone
    result = await hass.config_entries.options.async_init(entry.entry_id)
    result = await hass.config_entries.options.async_configure(result["flow_id"], {})
    assert result["data"]["notify_texts"] == {}


async def test_own_texts_are_sent(hass: HomeAssistant, bambu) -> None:
    hass.config.currency = "EUR"
    texts = {
        "print_done_title": "Done {printer}",
        "print_done_text": "{job}|{grams}|{cost}|{spools}|{unknown}",
        "low_title": "Low {code}",
        "low_text": "{name} {grams}/{limit}",
    }
    _entry, sent, _stage, _error = await _alert_setup(hass, bambu, {"notify_kinds": ["print_done", "low"], "notify_texts": texts})
    await svc(hass, "add_spool", {"brand": "Sunlu", "material": "PLA", "color_name": "Black", "color": "#000000", "remaining_g": 210, "price": 20, "slot": "1"})
    sent.clear()
    await _print(hass, grams=50.0, name="x {grams}")
    await _finish(hass)
    done = next(d for _s, d in sent if d["title"] == "Done A1")
    assert done["message"].startswith("x {grams}|50|") and done["message"].endswith("|{unknown}")
    assert "EUR" in done["message"] and "160 g" in done["message"]
    low = next(d for _s, d in sent if d["title"].startswith("Low "))
    assert low["message"] == "Black PLA 160/200"
    # a stopped print keeps the standard text
    sent.clear()
    await _print(hass, grams=10.0)
    await _state(hass, P + "stav_tlace", "failed")
    assert [d["title"] for _s, d in sent] == ["Print stopped"]
