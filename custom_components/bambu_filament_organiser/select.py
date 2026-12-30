"""Select per AMS slot: which spool from the inventory is in it. Optionally the filters of the shared spool shelf."""

from __future__ import annotations

from homeassistant.components.select import SelectEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import FilamentConfigEntry
from .const import DOMAIN
from .entity import FilamentEntity, slot_key
from .logic import SHELF_BY, is_active, num, shelf_choices

NONE = "—"
ALL = "all"
# unique id and translation key -> (field of the shelf view, entity id suffix)
SHELF_SELECTS = {"shelf_material": ("mat", "material"), "shelf_brand": ("brand", "brand"), "shelf_color": ("cg", "color"), "shelf_group": ("by", "group")}


async def async_setup_entry(
    hass: HomeAssistant, entry: FilamentConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    mgr = entry.runtime_data
    entities: list[SelectEntity] = [SlotSelect(mgr, slot) for slot in mgr.slots]
    if mgr.is_primary and mgr.inv.shelf_shared:
        entities += [ShelfSelect(mgr, key) for key in SHELF_SELECTS]
    else:
        # turned off again: nothing stays behind as "no longer provided"
        registry = er.async_get(hass)
        for key in SHELF_SELECTS:
            if entity_id := registry.async_get_entity_id("select", DOMAIN, f"{entry.entry_id}_{key}"):
                registry.async_remove(entity_id)
    async_add_entities(entities)


def label(spool: dict) -> str:
    parts = [spool.get("code") or "?", " ".join(x for x in (spool.get("color_name"), spool.get("material")) if x)]
    if spool.get("brand"):
        parts.append(spool["brand"])
    parts.append(f"{num(spool.get('remaining_g')) or 0:.0f} g")
    return " · ".join(p for p in parts if p)


class SlotSelect(FilamentEntity, SelectEntity):
    _attr_icon = "mdi:swap-horizontal"

    def __init__(self, manager, slot: str) -> None:
        super().__init__(manager, f"select_{slot}", f"filament_slot_{slot_key(slot)}_spool")
        self.slot = slot
        if slot.startswith("ext"):
            self._attr_translation_key = "spool_ext"
            self._attr_translation_placeholders = {"n": f" {slot[3:]}" if slot[3:] else ""}
        else:
            self._attr_translation_key = "spool"
            self._attr_translation_placeholders = {"slot": slot}
        self.entity_id = self.eid(f"select.filament_slot_{slot_key(slot)}_spool")

    def _choices(self) -> dict[str, str]:
        """label -> spool id; labels are made unique."""
        out: dict[str, str] = {}
        current = self.manager.data["slots"].get(self.slot)
        for sp in self.manager.spools():
            if not is_active(sp) and sp["id"] != current:
                continue
            text = label(sp)
            while text in out:
                text += " *"
            out[text] = sp["id"]
        return out

    @property
    def options(self) -> list[str]:
        return [NONE, *self._choices()]

    @property
    def current_option(self) -> str | None:
        current = self.manager.data["slots"].get(self.slot)
        if not current:
            return NONE
        return next((t for t, sid in self._choices().items() if sid == current), NONE)

    async def async_select_option(self, option: str) -> None:
        spool_id = None if option == NONE else self._choices().get(option)
        await self.manager.async_assign(self.slot, spool_id)


class ShelfSelect(FilamentEntity, SelectEntity):
    """One filter, or the grouping, of the spool shelf; the same on every card."""

    def __init__(self, manager, key: str) -> None:
        self.field, suffix = SHELF_SELECTS[key]
        super().__init__(manager, key, f"filament_shelf_filter_{suffix}")
        self._attr_translation_key = key
        self._attr_icon = "mdi:group" if self.field == "by" else "mdi:filter-variant"
        self.entity_id = self.eid(f"select.filament_shelf_filter_{suffix}")

    @property
    def options(self) -> list[str]:
        if self.field == "by":
            return list(SHELF_BY)
        values = shelf_choices(self.manager.data["spools"].values())[self.field]
        return [ALL, *(v for v in values if v != ALL)]

    @property
    def current_option(self) -> str | None:
        return self.manager.inv.shelf_view()[self.field] or ALL

    async def async_select_option(self, option: str) -> None:
        self.manager.inv.set_shelf_view(**{self.field: "" if option == ALL else option})
