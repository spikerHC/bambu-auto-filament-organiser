"""Binary sensors: the AMS reports a spool that does not match the inventory."""

from __future__ import annotations

from typing import Any

from homeassistant.components.binary_sensor import BinarySensorDeviceClass, BinarySensorEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import FilamentConfigEntry
from .entity import FilamentEntity, slot_key


async def async_setup_entry(
    hass: HomeAssistant, entry: FilamentConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    mgr = entry.runtime_data
    async_add_entities([*(MismatchSensor(mgr, slot) for slot in mgr.slots), MaintenanceSensor(mgr)])


class MismatchSensor(FilamentEntity, BinarySensorEntity):
    _attr_device_class = BinarySensorDeviceClass.PROBLEM

    def __init__(self, manager, slot: str) -> None:
        super().__init__(manager, f"mismatch_{slot}", f"filament_slot_{slot_key(slot)}_check")
        self.slot = slot
        if slot.startswith("ext"):
            self._attr_translation_key = "mismatch_ext"
            self._attr_translation_placeholders = {"n": f" {slot[3:]}" if slot[3:] else ""}
        else:
            self._attr_translation_key = "mismatch"
            self._attr_translation_placeholders = {"slot": slot}
        self.entity_id = self.eid(f"binary_sensor.filament_slot_{slot_key(slot)}_check")

    @property
    def is_on(self) -> bool:
        return bool((self.manager.mismatch.get(self.slot) or {}).get("problem"))

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        return dict(self.manager.mismatch.get(self.slot) or {})


class MaintenanceSensor(FilamentEntity, BinarySensorEntity):
    """On when a maintenance task of the printer is due."""

    _attr_device_class = BinarySensorDeviceClass.PROBLEM
    _attr_translation_key = "maintenance"

    def __init__(self, manager) -> None:
        super().__init__(manager, "maintenance", "filament_maintenance")
        self.entity_id = self.eid("binary_sensor.filament_maintenance")

    def _due(self) -> list[dict]:
        return [t for t in self.manager.maint() if t["due"]]

    @property
    def is_on(self) -> bool:
        return bool(self._due())

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        return {"due": [self.manager._task_name(t) for t in self._due()]}
