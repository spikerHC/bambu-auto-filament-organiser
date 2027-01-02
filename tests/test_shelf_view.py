"""Shelf filters shared between devices: the option, the websocket command and the four select entities."""

from __future__ import annotations

import json

from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er

from custom_components.bambu_filament_organiser.const import DOMAIN
from custom_components.bambu_filament_organiser.diagnostics import async_get_config_entry_diagnostics
from custom_components.bambu_filament_organiser.manager import get_inventory

from .test_integration import _two_printers, setup, svc

ON = {"shared_shelf": True}
MATERIAL = "select.filament_shelf_filter_material"
BRAND = "select.filament_shelf_filter_brand"
COLOR = "select.filament_shelf_filter_color"
GROUP = "select.filament_shelf_filter_group"
SELECTS = (MATERIAL, BRAND, COLOR, GROUP)
ALL = {"mat": "", "brand": "", "cg": "", "by": "mat"}


async def _spools(hass):
    for data in (
        {"brand": "Sunlu", "material": "PETG", "color_name": "Red", "color": "#FF0000"},
        {"brand": "eSun", "material": "PLA Matte", "color_name": "Black", "color": "#000000"},
    ):
        await svc(hass, "add_spool", data)
    await hass.async_block_till_done()


class Card:
    """One websocket connection that is subscribed like a card."""

    def __init__(self, client):
        self.client, self.id = client, 0

    async def send(self, kind, **data):
        self.id += 1
        await self.client.send_json({"id": self.id, "type": f"{DOMAIN}/{kind}", **data})
        return self.id

    @classmethod
    async def open(cls, hass_ws_client, **data):
        card = cls(await hass_ws_client())
        card.sub = await card.send("subscribe", **data)
        assert (await card.client.receive_json())["success"]
        card.view = (await card.client.receive_json())["event"]["shelf_view"]
        return card

    async def set(self, **changes):
        """Send a change; every snapshot it pushes arrives before the result."""
        sent = await self.send("shelf_view", **changes)
        while (msg := await self.client.receive_json())["id"] == self.sub:
            self.view = msg["event"]["shelf_view"]
        assert msg["id"] == sent
        return msg


def _states(hass):
    return [hass.states.get(e).state for e in SELECTS]


async def test_off_by_default(hass: HomeAssistant, bambu, hass_ws_client) -> None:
    entry = await setup(hass, bambu)
    await _spools(hass)
    assert entry.options["shared_shelf"] is False
    assert not [e for e in SELECTS if hass.states.get(e)]
    assert entry.runtime_data.snapshot_for_panel()["shelf_view"] is None
    card = await Card.open(hass_ws_client)
    msg = await card.set(mat="PLA")
    assert not msg["success"] and msg["error"]["code"] == "not_enabled"
    assert get_inventory(hass).data["shelf_view"] == ALL


async def test_websocket_and_selects(hass: HomeAssistant, bambu, hass_ws_client) -> None:
    entry = await setup(hass, bambu, ON)
    mgr = entry.runtime_data
    await _spools(hass)
    assert _states(hass) == ["all", "all", "all", "mat"]
    assert hass.states.get(MATERIAL).attributes["options"] == ["all", "PLA", "PETG"]
    assert hass.states.get(BRAND).attributes["options"] == ["all", "eSun", "Sunlu"]
    assert hass.states.get(COLOR).attributes["options"] == ["all", "black", "red"]
    assert hass.states.get(GROUP).attributes["options"] == ["mat", "brand", "type", "color", "rating"]
    assert hass.states.get(BRAND).attributes["friendly_name"].endswith("Shelf filter: brand")

    card = await Card.open(hass_ws_client)
    other = await Card.open(hass_ws_client)
    assert card.view == ALL
    assert (await card.set(mat="PETG", by="brand"))["success"]
    assert card.view == {**ALL, "mat": "PETG", "by": "brand"}
    assert (await other.client.receive_json())["event"]["shelf_view"] == card.view
    assert _states(hass) == ["PETG", "all", "all", "brand"]
    # only the sent fields change; unknown values are cleared
    await card.set(brand="Sunlu", cg="red")
    assert card.view == {"mat": "PETG", "brand": "Sunlu", "cg": "red", "by": "brand"}
    await card.set(mat="NOPE", by="weight")
    assert card.view == {"mat": "", "brand": "Sunlu", "cg": "red", "by": "mat"}

    for entity_id, option in ((MATERIAL, "PLA"), (BRAND, "all"), (COLOR, "black"), (GROUP, "color")):
        await hass.services.async_call("select", "select_option", {"entity_id": entity_id, "option": option}, blocking=True)
    await hass.async_block_till_done()
    assert mgr.snapshot_for_panel()["shelf_view"] == {"mat": "PLA", "brand": "", "cg": "black", "by": "color"}
    assert _states(hass) == ["PLA", "all", "black", "color"]
    await card.set(by="rating")  # the grouping added by the filament ratings
    assert _states(hass)[3] == "rating"


async def test_gone_value_does_not_come_back(hass: HomeAssistant, bambu, hass_ws_client) -> None:
    entry = await setup(hass, bambu, ON)
    await _spools(hass)
    card = await Card.open(hass_ws_client)
    await card.set(brand="Sunlu", cg="red", by="type")
    spool = next(s for s in entry.runtime_data.spools() if s["brand"] == "Sunlu")
    await svc(hass, "update_spool", {"spool": spool["id"], "archived": True})
    await hass.async_block_till_done()
    assert _states(hass) == ["all", "all", "all", "type"]
    assert get_inventory(hass).data["shelf_view"] == {**ALL, "by": "type"}
    await svc(hass, "update_spool", {"spool": spool["id"], "archived": False})
    await hass.async_block_till_done()
    assert _states(hass) == ["all", "all", "all", "type"]
    assert "Sunlu" in hass.states.get(BRAND).attributes["options"]


async def test_reload_and_turning_off(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu, ON)
    await _spools(hass)
    registry = er.async_get(hass)
    assert all(registry.async_get(e) for e in SELECTS)
    await hass.services.async_call("select", "select_option", {"entity_id": BRAND, "option": "eSun"}, blocking=True)
    await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert hass.states.get(BRAND).state == "eSun"

    hass.config_entries.async_update_entry(entry, options={**entry.options, "shared_shelf": False})
    await hass.async_block_till_done()
    assert not [e for e in SELECTS if registry.async_get(e) or hass.states.get(e)]
    assert entry.runtime_data.snapshot_for_panel()["shelf_view"] is None
    assert hass.states.get("select.filament_slot_1_spool")


async def test_only_the_first_printer(hass: HomeAssistant, bambu, hass_ws_client) -> None:
    first, second, _ = await _two_printers(hass, bambu)

    async def fields(entry):
        result = await hass.config_entries.options.async_init(entry.entry_id)
        return [str(key) for key in result["data_schema"].schema]

    assert "shared_shelf" in await fields(first)
    assert "shared_shelf" not in await fields(second)
    # the second printer's own option does not count
    hass.config_entries.async_update_entry(second, options={**second.options, **ON})
    await hass.async_block_till_done()
    assert second.runtime_data.snapshot_for_panel()["shelf_view"] is None
    assert not [s for s in hass.states.async_entity_ids("select") if "shelf" in s]

    card = await Card.open(hass_ws_client, printer=second.entry_id)
    hass.config_entries.async_update_entry(first, options={**first.options, **ON})
    await hass.async_block_till_done()
    assert sorted(s for s in hass.states.async_entity_ids("select") if "shelf" in s) == sorted(SELECTS)
    assert second.runtime_data.snapshot_for_panel()["shelf_view"] == ALL
    registry = er.async_get(hass)
    assert {registry.async_get(e).config_entry_id for e in SELECTS} == {first.entry_id}


async def test_options_flow_and_diagnostics(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    await _spools(hass)
    result = await hass.config_entries.options.async_init(entry.entry_id)
    base = {key: value for key, value in entry.options.items() if key not in ("gcode_dir", "shared_shelf", "notify_v")}  # notify_v is not a form field
    await hass.config_entries.options.async_configure(result["flow_id"], {**base, **ON})
    await hass.async_block_till_done()
    assert entry.options["shared_shelf"] is True and hass.states.get(GROUP)
    await hass.services.async_call("select", "select_option", {"entity_id": BRAND, "option": "eSun"}, blocking=True)
    diag = await async_get_config_entry_diagnostics(hass, entry)
    assert diag["options"]["shared_shelf"] is True
    assert "eSun" not in json.dumps(diag["options"]) and "shelf_view" not in json.dumps(diag)


async def test_old_backup_restores(hass: HomeAssistant, bambu, tmp_path, hass_ws_client) -> None:
    hass.config.config_dir = str(tmp_path)
    await setup(hass, bambu, ON)
    await _spools(hass)
    card = await Card.open(hass_ws_client)
    await card.set(mat="PETG")
    backup = json.loads(json.dumps(await svc(hass, "backup", {}, True)))
    assert backup["inventory"]["shelf_view"]["mat"] == "PETG"
    await card.set(mat="PLA")
    await svc(hass, "restore", {"backup": backup}, True)
    await hass.async_block_till_done()
    assert hass.states.get(MATERIAL).state == "PETG"
    del backup["inventory"]["shelf_view"]
    await svc(hass, "restore", {"backup": backup}, True)
    await hass.async_block_till_done()
    assert get_inventory(hass).data["shelf_view"] == ALL
    assert _states(hass) == ["all", "all", "all", "mat"]
