"""Diagnostics download: what helps with a bug report, and nothing personal."""

from __future__ import annotations

import json

from pytest_homeassistant_custom_component.components.diagnostics import get_diagnostics_for_config_entry

from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er

from custom_components.bambu_filament_organiser.diagnostics import Names, async_get_config_entry_diagnostics

from .conftest import AMS_SERIAL, SERIAL, P
from .test_integration import _finish, add_image, setup, svc

NAME = "Darcek pre Janu"
TAG = "A1B2C3D4E5F60708"
TITLE = "Janina tlaciaren"


async def _private_setup(hass: HomeAssistant, bambu, tmp_path):
    folder = tmp_path / "tajny_priecinok"
    folder.mkdir()
    (folder / f"{NAME}.gcode.3mf").write_bytes(b"x")
    (folder / "plate_2.gcode").write_bytes(b"x")
    add_image(hass, bambu, f"{SERIAL}_cover_image", "janin_nahlad", "cover_image")
    hass.states.async_set("image.janin_nahlad", "2026-01-01T10:00:00+00:00", {"entity_picture": "/api/image_proxy/x?token=SECRETTOKEN", "access_token": "SECRETTOKEN"})
    hass.states.async_set("sensor.janin_zasuvka", "12.5", {"unit_of_measurement": "kWh"})
    hass.states.async_set("sensor.cena_domu", "0.21", {"unit_of_measurement": "EUR/kWh"})
    hass.states.async_set("sensor.vlhkost_spalna", "unavailable", {})
    hass.states.async_set("camera.janina_kamera", "idle", {"access_token": "SECRETTOKEN"})
    entry = await setup(
        hass,
        bambu,
        {
            "energy_sensor": "sensor.janin_zasuvka",
            "energy_price_entity": "sensor.cena_domu",
            "humidity_sensor": "sensor.vlhkost_spalna",
            "power_sensor": "sensor.janin_prikon",
            "camera_entity": "camera.janina_kamera",
            "gcode_dir": str(folder),
            "notify_targets": ["mobile_app_janin_iphone"],
            "notify_by_kind": {"low": ["mobile_app_petrov_telefon", "mobile_app_janin_iphone"]},
        },
    )
    hass.config_entries.async_update_entry(entry, title=TITLE)
    await hass.async_block_till_done()
    spool = (await svc(hass, "add_spool", {"brand": "Sunlu", "material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 800, "slot": "1", "note": "poznamka tajna", "location": "Spalna police", "price": 20}, True))["spool"]
    entry.runtime_data.data["spools"][spool["id"]]["ams_tag"] = TAG
    await svc(hass, "save_project", {"name": "Zakazka Novak", "customer": "Peter Novak", "active": True})
    await svc(hass, "save_template", {"name": "Moja sablona tajna", "material": "PLA"})
    tray = hass.states.get(P + "ams_1_zasobnik_1")
    hass.states.async_set(P + "ams_1_zasobnik_1", "Janin vlastny filament", {**tray.attributes, "tray_uuid": TAG})

    async def run():
        hass.states.async_set(P + "stav_tlace", "prepare")
        await hass.async_block_till_done()
        hass.states.async_set(P + "nazov_ulohy", NAME, {"ams_mapping": [{"ams": 0, "tray": 0}], "secret": "poznamka tajna"})
        hass.states.async_set(P + "stav_tlace", "running")
        hass.states.async_set(P + "vaha_tlace", "10", {"AMS 1 Tray 1": 10, "unit_of_measurement": "g", "Janina": "x"})
        hass.states.async_set(P + "priebeh_tlace", "50")
        hass.states.async_set(P + "aktivny_zasobnik", "Janin vlastny filament", {"ams_index": 0, "tray_index": 0})
        await hass.async_block_till_done()

    await run()
    await _finish(hass)
    hass.states.async_set(P + "stav_tlace", "idle")
    hass.states.async_set(P + "priebeh_tlace", "0")
    await hass.async_block_till_done()
    await run()
    return entry, spool


def _private(hass: HomeAssistant, tmp_path) -> list[str]:
    return [
        SERIAL, AMS_SERIAL, NAME, "darcek", "janu", "janin", "petrov", "tajn", "tlaciaren", "zasuvka", "cena_domu", "vlhkost", "spalna",
        "novak", "sablona", TAG, "SECRETTOKEN", "image_proxy", "mobile_app", "sensor.", "image.", "camera.", "access_token", str(tmp_path), "vlastny",
        str(hass.config.latitude), str(hass.config.longitude), str(hass.config.time_zone),
    ]


async def test_diagnostics_hold_no_private_data(hass: HomeAssistant, bambu, tmp_path) -> None:
    entry, spool = await _private_setup(hass, bambu, tmp_path)
    result = await async_get_config_entry_diagnostics(hass, entry)
    dump = json.dumps(result, ensure_ascii=False, allow_nan=False).lower()
    assert not [s for s in _private(hass, tmp_path) if s.lower() in dump]
    assert '{"error":' not in dump  # no section failed

    # one print name, one label: the running job, the history, the trace and the sliced file
    label = result["job"]["name"]
    assert label.startswith("name")
    assert result["prints"][0]["name"] == label and result["last_job"]["name"] == label
    assert result["entities"]["subtask_name"]["state"] == label
    assert {t["state"] for t in result["trace"] if t["role"] == "subtask_name"} == {label}
    files = result["options"]["gcode_dir"]
    assert files["set"] and files["exists"] and files["files"] == 2
    assert sorted(files["newest"]) == sorted([f"{label}.gcode.3mf", "plate_2.gcode"])

    weight = result["entities"]["print_weight"]
    assert weight["found"] and weight["state"] == "10" and weight["attributes"] == {"AMS 1 Tray 1": 10.0}
    assert weight["last_changed"].endswith("+00:00")
    assert result["entities"]["subtask_name"]["attributes"] == {"ams_mapping": [{"ams": 0, "tray": 0}]}
    assert result["entities"]["active_tray"] | {"last_changed": ""} == {
        "found": True, "state": "other", "attributes": {"ams_index": 0, "tray_index": 0}, "last_changed": ""
    }
    assert result["entities"]["print_status"]["state"] == "running"
    assert result["entities"]["cover_image"] == {"found": True, "usable": True}
    assert result["printer"]["slots"] == ["1", "2", "3", "4", "ext"] and result["printer"]["printers"] == 1
    assert result["options"]["energy_sensor"] == {"set": True, "state": "12.5", "unit": "kWh"}
    assert result["options"]["humidity_sensor"]["state"] == "unavailable"
    assert result["options"]["camera_entity"]["set"] is True
    assert result["options"]["notify_targets"] == 1 and result["options"]["notify_by_kind"] == {"low": 2}
    assert result["trays"]["1"]["name"] == "other" and result["trays"]["2"]["name"] == "Generic PLA"
    assert result["trays"]["1"]["tag"] == "tag1" and result["trays"]["1"]["spool"] == spool["id"]
    assert result["job"]["weights"] == {"1": 10.0} and result["job"]["mapping"] == [{"ams": 0, "tray": 0}]
    assert result["job"]["pic"] is False
    done = result["prints"][0]
    assert done["total_g"] == 10 and done["parts"] == [{"slot": "1", "spool_id": spool["id"], "grams": 10.0}]
    assert done["project"] is True
    row = result["spools"][0]
    assert row["code"] == spool["code"] and row["slot"] == "1" and row["has_note"] and row["has_location"] and row["has_tag"]
    assert result["counts"]["projects"] == 1 and result["counts"]["templates"] == 1 and result["counts"]["maintenance"] == 3
    jobs = [t for t in result["trace"] if t["role"] == "job"]
    assert [t["state"] for t in jobs] == ["start", "finish", "start"] and jobs[1]["late"] is False
    assert all(len(t["time"]) == len("2026-01-01T10:00:00.000+00:00") for t in result["trace"])
    weights = [t for t in result["trace"] if t["role"] == "print_weight"]
    assert weights[0]["attributes"] == {"AMS 1 Tray 1": 10.0}


async def test_diagnostics_scrub_and_broken_store(hass: HomeAssistant, bambu, tmp_path) -> None:
    entry, spool = await _private_setup(hass, bambu, tmp_path)
    mgr = entry.runtime_data
    # names typed into fields that are in the file
    mgr.data["spools"][spool["id"]].update({"color_name": f"od {TITLE.upper()}", "brand": SERIAL.lower()})
    result = await async_get_config_entry_diagnostics(hass, entry)
    assert result["spools"][0]["color_name"] == "od **" and result["spools"][0]["brand"] == "**"
    # a printer named like one of our keys leaves the keys alone
    hass.config_entries.async_update_entry(entry, title="spools")
    await hass.async_block_till_done()
    assert "spools" in await async_get_config_entry_diagnostics(hass, entry)

    mgr.data["spools"]["broken"] = "poznamka tajna"
    result = await async_get_config_entry_diagnostics(hass, entry)
    assert result["spools"] == {"error": "AttributeError"} and result["job"]["name"]
    assert "tajna" not in json.dumps(result)
    mgr.data["spools"].pop("broken")


async def test_diagnostics_download(hass: HomeAssistant, bambu, hass_client) -> None:
    entry = await setup(hass, bambu)
    result = await get_diagnostics_for_config_entry(hass, hass_client, entry)
    assert result["versions"]["integration"] and result["job"] is None
    assert result["printer"]["rack"] is None and result["trace"] == []


def test_names_keep_the_plate_number() -> None:
    names = Names()
    assert names("Darcek Plate 3") == "name1_plate_3"
    assert names("/data/darcek_plate_3.gcode.3mf") == "name1_plate_3.gcode.3mf"
    assert names("Darcek") == "name1"
    assert names("Nameplate 3") == "name2"  # a name that only ends like a plate
    assert names("/data/Metadata/plate_1.gcode") == "Metadata/plate_1.gcode"


async def test_diagnostics_plates_and_ams_humidity_without_names(hass: HomeAssistant, bambu, tmp_path) -> None:
    add = er.async_get(hass)
    device = add.async_get(P + "ams_1_zasobnik_1").device_id
    add.async_get_or_create("sensor", "bambu_lab", f"{AMS_SERIAL}_humidity", config_entry=bambu, device_id=device, suggested_object_id="janina_vlhkost")
    entry, _spool = await _private_setup(hass, bambu, tmp_path)
    await svc(hass, "save_maintenance", {"kind": "plate", "name": "Janina podlozka", "every_h": 25})
    result = await async_get_config_entry_diagnostics(hass, entry)
    assert result["counts"]["plates"] == 2 and result["ams_hum"] == {"1": {"set": False, "own_sensor": True, "max": 40.0}}
    await svc(hass, "set_ams_humidity", {"ams": "1", "sensor": "sensor.janin_box", "max": 35})
    result = await async_get_config_entry_diagnostics(hass, entry)
    assert result["ams_hum"] == {"1": {"set": True, "own_sensor": False, "max": 35.0}}
    text = json.dumps(result, ensure_ascii=False).lower()
    assert "janin" not in text and "podlozka" not in text


async def test_diagnostics_name_own_texts_without_them(hass: HomeAssistant, bambu, tmp_path) -> None:
    entry, _spool = await _private_setup(hass, bambu, tmp_path)
    hass.config_entries.async_update_entry(entry, options={**entry.options, "notify_texts": {"low_text": "Secret words"}})
    await hass.async_block_till_done()
    result = await async_get_config_entry_diagnostics(hass, entry)
    assert result["options"]["notify_texts"] == ["low_text"] and "Secret words" not in str(result)
    assert result["entities"]["print_error"] == {"found": False}
