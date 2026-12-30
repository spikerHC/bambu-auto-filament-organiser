"""Personal filament ratings: kept per filament (brand, type, colour), not per spool."""

from __future__ import annotations

import json

import pytest
import voluptuous as vol

from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util

from custom_components.bambu_filament_organiser.const import DOMAIN
from custom_components.bambu_filament_organiser.diagnostics import async_get_config_entry_diagnostics

from .test_integration import _two_printers, setup, svc

RED = {"brand": "Prusament", "material": "PLA", "color_name": "Červená", "color": "#FF0000"}
KEY = "PRUSAMENT|PLA|CERVENA"


async def _add(hass, **extra):
    return (await svc(hass, "add_spool", {**RED, **extra}, True))["spool"]


async def _rate(hass, spool, **data):
    return (await svc(hass, "rate_filament", {"spool": spool["id"], **data}, True))["rating"]


def _shown(mgr, spool):
    return next(s for s in mgr.snapshot_for_panel()["spools"] if s["id"] == spool["id"])["rating"]


def _today() -> str:
    return dt_util.now().date().isoformat()


async def test_rate_change_and_clear(hass: HomeAssistant, bambu) -> None:
    mgr = (await setup(hass, bambu)).runtime_data
    spool = await _add(hass)
    assert mgr.data["ratings"] == {} and _shown(mgr, spool) is None

    rating = await _rate(hass, spool, stars=4, color=5, again=False, note="  matná  ")
    assert rating == {"stars": 4, "color": 5, "again": False, "note": "matná", "updated": _today()}
    assert mgr.data["ratings"] == {KEY: rating} and _shown(mgr, spool) == rating
    # the code works as well as the id, and only the given fields change
    changed = (await svc(hass, "rate_filament", {"spool": spool["code"], "surface": 3, "color": 0}, True))["rating"]
    assert changed == {"stars": 4, "surface": 3, "again": False, "note": "matná", "updated": _today()}
    assert await _rate(hass, spool, again=None, note="", surface=None) == {"stars": 4, "updated": _today()}
    # the snapshot and the response are copies
    _shown(mgr, spool)["stars"] = 1
    (await _rate(hass, spool))["stars"] = 1
    assert mgr.data["ratings"][KEY]["stars"] == 4
    # an empty rating is not stored
    assert await _rate(hass, spool, stars=0) is None
    assert mgr.data["ratings"] == {} and _shown(mgr, spool) is None
    assert await _rate(hass, spool, stars=None, note=None) is None and mgr.data["ratings"] == {}


async def test_refused_values(hass: HomeAssistant, bambu) -> None:
    mgr = (await setup(hass, bambu)).runtime_data
    spool = await _add(hass)
    for data in ({"stars": 6}, {"bed": -1}, {"strings": "many"}, {"color": 9}, {"surface": 6}, {"again": "perhaps"}, {"note": "x" * 501}):
        with pytest.raises(vol.Invalid):
            await _rate(hass, spool, **data)
    with pytest.raises(vol.Invalid):
        await svc(hass, "rate_filament", {"stars": 3}, True)
    with pytest.raises(ServiceValidationError, check=lambda e: e.translation_key == "spool_not_found"):
        await svc(hass, "rate_filament", {"spool": "nope", "stars": 3}, True)
    assert mgr.data["ratings"] == {}
    assert len((await _rate(hass, spool, note="x" * 500))["note"]) == 500
    # no response asked for
    await svc(hass, "rate_filament", {"spool": spool["id"], "stars": "2"})
    assert mgr.data["ratings"][KEY]["stars"] == 2


async def test_rating_belongs_to_the_filament(hass: HomeAssistant, bambu) -> None:
    mgr = (await setup(hass, bambu)).runtime_data
    one = await _add(hass)
    two = await _add(hass, brand="PRUSAMENT", color_name="cervena")
    other = await _add(hass, color_name="Modrá")
    rating = await _rate(hass, one, stars=5)
    assert _shown(mgr, two) == rating and _shown(mgr, other) is None
    await svc(hass, "remove_spool", {"spool": one["id"]})  # archived
    assert _shown(mgr, two) == rating
    await svc(hass, "remove_spool", {"spool": one["id"], "delete": True})
    await svc(hass, "remove_spool", {"spool": two["id"], "delete": True})
    assert mgr.data["ratings"] == {KEY: rating}
    assert _shown(mgr, await _add(hass)) == rating


@pytest.mark.parametrize(
    "change", [{"color_name": "Tmavočervená"}, {"brand": "Sunlu"}, {"material": "PETG"}, {"product": "PLA Galaxy"}, {"finish": "silk"}]
)
async def test_rating_moves_with_a_corrected_spool(hass: HomeAssistant, bambu, change) -> None:
    mgr = (await setup(hass, bambu)).runtime_data
    spool = await _add(hass)
    rating = await _rate(hass, spool, stars=4)
    await svc(hass, "update_spool", {"spool": spool["id"], **change})
    assert _shown(mgr, spool) == rating
    assert list(mgr.data["ratings"].values()) == [rating] and KEY not in mgr.data["ratings"]


async def test_rating_stays_with_the_siblings(hass: HomeAssistant, bambu) -> None:
    mgr = (await setup(hass, bambu)).runtime_data
    one, two = await _add(hass), await _add(hass)
    rating = await _rate(hass, one, stars=4)
    # an archived sibling counts too
    await svc(hass, "remove_spool", {"spool": two["id"]})
    await svc(hass, "update_spool", {"spool": one["id"], "color_name": "Modrá"})
    assert _shown(mgr, one) is None and _shown(mgr, two) == rating and mgr.data["ratings"] == {KEY: rating}


async def test_rating_never_replaces_another(hass: HomeAssistant, bambu) -> None:
    mgr = (await setup(hass, bambu)).runtime_data
    red, blue = await _add(hass), await _add(hass, color_name="Modrá")
    first, second = await _rate(hass, red, stars=1), await _rate(hass, blue, stars=5)
    await svc(hass, "update_spool", {"spool": red["id"], "color_name": "Modrá"})
    assert _shown(mgr, red) == second and mgr.data["ratings"][KEY] == first


async def test_csv_import_keeps_the_rating(hass: HomeAssistant, bambu) -> None:
    mgr = (await setup(hass, bambu)).runtime_data
    spool = await _add(hass)
    rating = await _rate(hass, spool, stars=4)
    await svc(hass, "import_spools", {"spools": [{"code": spool["code"], "color_name": "Vínová"}]}, True)
    assert _shown(mgr, spool) == rating and list(mgr.data["ratings"]) == ["PRUSAMENT|PLA|VINOVA"]


@pytest.mark.parametrize("sibling", [True, False])
async def test_product_filled_from_filament_manager(hass: HomeAssistant, bambu, sibling) -> None:
    mgr = (await setup(hass, bambu)).runtime_data
    er.async_get(hass).async_get_or_create(
        "sensor", "bambu_lab", "filament_inventory_me_filament_inventory", config_entry=bambu, suggested_object_id="filament_inventory"
    )
    fm = [{"id": "f1", "vendor": "Bambu Lab", "name": "PLA Basic", "type": "PLA", "color": "000000FF", "remaining_g": 500, "total_g": 1000, "rfid": ""}]
    hass.states.async_set("sensor.filament_inventory", "1", {"spools": fm})
    black = {"brand": "Bambu Lab", "material": "PLA", "color_name": "Čierna", "color": "#000000"}
    spool = (await svc(hass, "add_spool", black, True))["spool"]
    other = (await svc(hass, "add_spool", black, True))["spool"] if sibling else None
    rating = await _rate(hass, spool, stars=3)
    await svc(hass, "filament_manager_import", {"add": [], "link": {"f1": spool["id"]}}, True)
    assert mgr.data["spools"][spool["id"]]["product"] == "PLA Basic"
    assert _shown(mgr, spool) == rating
    if sibling:
        assert _shown(mgr, other) == rating and len(mgr.data["ratings"]) == 2
        # copies are independent
        await _rate(hass, spool, stars=5)
        assert _shown(mgr, other) == rating
    else:
        assert list(mgr.data["ratings"]) == ["BAMBU LAB|PLA BASIC|CIERNA"]


async def test_backup_and_restore(hass: HomeAssistant, bambu, tmp_path) -> None:
    hass.config.config_dir = str(tmp_path)
    mgr = (await setup(hass, bambu)).runtime_data
    spool = await _add(hass)
    rating = await _rate(hass, spool, stars=4, note="ok")
    backup = json.loads(json.dumps(await svc(hass, "backup", {}, True)))
    assert backup["inventory"]["ratings"] == {KEY: rating}
    await _rate(hass, spool, stars=1)
    await svc(hass, "restore", {"backup": backup}, True)
    assert mgr.data["ratings"] == {KEY: rating} and _shown(mgr, spool) == rating
    # a backup made before there were ratings
    del backup["inventory"]["ratings"]
    await svc(hass, "restore", {"backup": backup}, True)
    assert mgr.data["ratings"] == {} and _shown(mgr, spool) is None


async def test_stored_rubbish_is_taken_out(hass: HomeAssistant, bambu, hass_storage) -> None:
    hass_storage[DOMAIN] = {
        "version": 1,
        "key": DOMAIN,
        "data": {
            "spools": {"s1": {"id": "s1", "code": "A-RED", "brand": "Prusament", "material": "PLA", "color_name": "Červená"}},
            "slots": {},
            "prints": [],
            "tares": {},
            "codes_v": 2,
            "ratings": {KEY: {"stars": 3, "color": 9, "note": 7, "x": 1, "updated": "soon"}, "a|b|c": {"updated": "2026-01-01"}, "d": "x", "": {"stars": 1}},
        },
    }
    mgr = (await setup(hass, bambu)).runtime_data
    assert mgr.data["ratings"] == {KEY: {"stars": 3}}
    assert mgr.snapshot_for_panel()["spools"][0]["rating"] == {"stars": 3}


async def test_second_printer_and_diagnostics(hass: HomeAssistant, bambu) -> None:
    first, second, _ = await _two_printers(hass, bambu)
    spool = await _add(hass)
    rating = await _rate(hass, spool, stars=5, note="tajná poznámka o filamente")
    assert _shown(second.runtime_data, spool) == rating
    result = await async_get_config_entry_diagnostics(hass, first)
    assert result["counts"]["ratings"] == 1
    assert "tajn" not in json.dumps(result, ensure_ascii=False).lower()
