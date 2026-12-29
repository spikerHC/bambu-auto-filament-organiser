"""The shopping list: own items, pieces and hiding of colours running low."""

from __future__ import annotations

import json
from unittest.mock import patch

import pytest
import voluptuous as vol

from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError

from custom_components.bambu_filament_organiser.const import DOMAIN
from custom_components.bambu_filament_organiser.diagnostics import async_get_config_entry_diagnostics
from custom_components.bambu_filament_organiser.manager import get_inventory

from .test_integration import _two_printers, setup, svc


async def _item(hass, **data):
    return (await svc(hass, "save_shopping_item", data, True))["item"]


async def _low_colour(hass, **extra):
    """A black PLA spool under the limit: (spool, key of its colour)."""
    spool = (await svc(hass, "add_spool", {"material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 100, **extra}, True))["spool"]
    await hass.async_block_till_done()
    return spool, "PLA|CIERNA|"


def _refused(key):
    return pytest.raises(ServiceValidationError, check=lambda e: e.translation_key == key)


async def test_items_create_update_remove(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    mgr = entry.runtime_data
    assert mgr.snapshot_for_panel()["shop"] == {"items": [], "qty": {}, "hidden": []}

    item = await _item(hass, name="  Nozzle 0.4  ")
    assert item == {"id": item["id"], "name": "Nozzle 0.4", "qty": 1, "like": None, "ordered": None} and item["id"]
    spool = (await svc(hass, "add_spool", {"material": "PLA"}, True))["spool"]
    other = await _item(hass, name="PLA", qty=3, like=spool["code"])
    assert other["like"] == spool["id"] and other["qty"] == 3 and other["id"] != item["id"]
    # only the given fields change
    changed = await _item(hass, id=other["id"], qty=2)
    assert changed == {**other, "qty": 2}
    assert (await _item(hass, id=other["id"], like=None))["like"] is None
    assert mgr.snapshot_for_panel()["shop"]["items"][0] == item
    # the snapshot is a copy
    mgr.snapshot_for_panel()["shop"]["items"].clear()
    assert len(mgr.snapshot_for_panel()["shop"]["items"]) == 2

    await svc(hass, "remove_shopping_item", {"id": item["id"]})
    assert [i["id"] for i in mgr.snapshot_for_panel()["shop"]["items"]] == [other["id"]]


async def test_validation(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    mgr = entry.runtime_data
    item = await _item(hass, name="x" * 120)
    for data in ({}, {"name": "   "}, {"name": "x" * 121}, {"id": item["id"], "name": ""}):
        with _refused("shop_item_name"):
            await svc(hass, "save_shopping_item", data)
    with _refused("shop_item_not_found"):
        await svc(hass, "save_shopping_item", {"id": "nope", "name": "a"})
    with _refused("shop_item_not_found"):
        await svc(hass, "remove_shopping_item", {"id": "nope"})
    for data in ({"name": "a", "like": "nope"}, {"id": item["id"], "qty": 5, "like": "nope"}):
        with _refused("spool_not_found"):
            await svc(hass, "save_shopping_item", data)
    for qty in (0, 100):
        with pytest.raises(vol.Invalid):
            await svc(hass, "save_shopping_item", {"name": "a", "qty": qty})
        with pytest.raises(vol.Invalid):
            await svc(hass, "set_shopping_line", {"key": "k", "qty": qty})
    # a refused call changes nothing
    assert mgr.snapshot_for_panel()["shop"]["items"] == [item]

    mgr.data["shop"]["items"] = [{**item, "id": str(i)} for i in range(200)]
    with _refused("shop_full"):
        await svc(hass, "save_shopping_item", {"name": "one more"})
    assert (await _item(hass, id="7", qty=2))["qty"] == 2


async def test_order_date_set_kept_cleared(hass: HomeAssistant, bambu) -> None:
    await setup(hass, bambu)
    item = await _item(hass, name="Glue", ordered=True)
    today = item["ordered"]
    assert len(today) == 10
    get_inventory(hass).data["shop"]["items"][0]["ordered"] = "2020-01-02"
    assert (await _item(hass, id=item["id"], ordered=True))["ordered"] == "2020-01-02"
    assert (await _item(hass, id=item["id"], qty=2))["ordered"] == "2020-01-02"
    assert (await _item(hass, id=item["id"], ordered=False))["ordered"] is None
    assert (await _item(hass, id=item["id"], ordered=True))["ordered"] == today


async def test_line_qty_hidden_and_clean_up(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    mgr = entry.runtime_data
    spool, key = await _low_colour(hass)
    assert [g["key"] for g in mgr.snapshot_for_panel()["low"]] == [key]

    await svc(hass, "set_shopping_line", {"key": key, "qty": 4})
    await svc(hass, "set_shopping_line", {"key": key, "hidden": True})
    await svc(hass, "set_shopping_line", {"key": key, "hidden": True})
    assert mgr.snapshot_for_panel()["shop"] == {"items": [], "qty": {key: 4}, "hidden": [key]}
    await svc(hass, "set_shopping_line", {"key": key, "qty": 1, "hidden": False})
    assert mgr.snapshot_for_panel()["shop"] == {"items": [], "qty": {}, "hidden": []}

    # stale taps on a colour that is not low store nothing
    await svc(hass, "set_shopping_line", {"key": "PETG|X|", "qty": 3})
    await svc(hass, "set_shopping_line", {"key": "PETG|X|", "hidden": False})
    with _refused("shop_line_not_low"):
        await svc(hass, "set_shopping_line", {"key": "PETG|X|", "hidden": True})
    assert mgr.snapshot_for_panel()["shop"] == {"items": [], "qty": {}, "hidden": []}

    # refilled: forgotten
    await svc(hass, "set_shopping_line", {"key": key, "qty": 2, "hidden": True})
    await svc(hass, "update_spool", {"spool": spool["id"], "remaining_g": 1000})
    await hass.async_block_till_done()
    assert mgr.snapshot_for_panel()["shop"] == {"items": [], "qty": {}, "hidden": []}


async def test_deleted_spool_clears_like(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    mgr = entry.runtime_data
    spool = (await svc(hass, "add_spool", {"material": "PLA"}, True))["spool"]
    await _item(hass, name="PLA", like=spool["id"])
    await svc(hass, "remove_spool", {"spool": spool["id"]})  # archived only
    assert mgr.snapshot_for_panel()["shop"]["items"][0]["like"] == spool["id"]
    await svc(hass, "remove_spool", {"spool": spool["id"], "delete": True})
    assert mgr.snapshot_for_panel()["shop"]["items"][0]["like"] is None


async def test_old_store_without_shop(hass: HomeAssistant, bambu, hass_storage) -> None:
    hass_storage[DOMAIN] = {"version": 1, "minor_version": 1, "key": DOMAIN, "data": {"spools": {}, "codes_v": 2}}
    entry = await setup(hass, bambu)
    assert entry.runtime_data.snapshot_for_panel()["shop"] == {"items": [], "qty": {}, "hidden": []}
    assert await _item(hass, name="Glue")


async def test_backup_and_restore(hass: HomeAssistant, bambu, tmp_path) -> None:
    hass.config.config_dir = str(tmp_path)
    entry = await setup(hass, bambu)
    mgr = entry.runtime_data
    spool, key = await _low_colour(hass)
    await _item(hass, name="Glue", qty=2, like=spool["id"], ordered=True)
    await svc(hass, "set_shopping_line", {"key": key, "qty": 3, "hidden": True})
    shop = mgr.snapshot_for_panel()["shop"]
    backup = json.loads(json.dumps(await svc(hass, "backup", {}, True)))
    assert backup["inventory"]["shop"] == shop

    await svc(hass, "remove_shopping_item", {"id": shop["items"][0]["id"]})
    await svc(hass, "restore", {"backup": backup})
    assert mgr.snapshot_for_panel()["shop"] == shop

    del backup["inventory"]["shop"]
    await svc(hass, "restore", {"backup": backup})
    assert mgr.snapshot_for_panel()["shop"] == {"items": [], "qty": {}, "hidden": []}

    for bad in (None, 5, [], "x", {"items": 5, "qty": [1], "hidden": 3}, {"items": [None, {"id": 1}], "qty": {"a": "z"}, "hidden": [{}]}):
        backup["inventory"]["shop"] = bad
        await svc(hass, "restore", {"backup": backup})
        assert mgr.snapshot_for_panel()["shop"] == {"items": [], "qty": {}, "hidden": []}, bad


async def test_two_printers_share_the_list(hass: HomeAssistant, bambu) -> None:
    first, second, _q = await _two_printers(hass, bambu)
    with patch.object(second.runtime_data, "_update") as pushed:
        item = await _item(hass, name="Glue")
    assert pushed.called
    assert first.runtime_data.snapshot_for_panel()["shop"] == second.runtime_data.snapshot_for_panel()["shop"]
    assert second.runtime_data.snapshot_for_panel()["shop"]["items"] == [item]


async def test_diagnostics_hold_no_item_names(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    _spool, key = await _low_colour(hass)
    await _item(hass, name="Tajný darček", ordered=True)
    await _item(hass, name="Lepidlo pre Annu")
    await svc(hass, "set_shopping_line", {"key": key, "hidden": True})
    result = await async_get_config_entry_diagnostics(hass, entry)
    assert result["counts"]["shopping"] == {"items": 2, "ordered": 1, "hidden": 1}
    dump = json.dumps(result, ensure_ascii=False)
    assert "Tajný" not in dump and "Lepidlo" not in dump
