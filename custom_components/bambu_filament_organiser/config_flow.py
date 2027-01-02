"""Config and options flow for Bambu Auto Filament Organiser."""

from __future__ import annotations

import os
from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.core import callback
from homeassistant.data_entry_flow import section
from homeassistant.helpers import entity_registry as er, selector

from .const import (
    CONF_AUTO_ASSIGN,
    CONF_BAMBU_ENTRY,
    CONF_CHECK_PRINT,
    CONF_COUNT_FAILED,
    CONF_ENERGY_PRICE,
    CONF_ENERGY_SENSOR,
    CONF_ENERGY_PRICE_ENTITY,
    CONF_FM_DAILY,
    CONF_DRY_DAYS,
    CONF_PAUSE_SOON,
    DEFAULT_PAUSE_SOON,
    CONF_STOCK_DAYS,
    CONF_HUMIDITY_SENSOR,
    CONF_HUMIDITY_MAX,
    CONF_CAMERA,
    CONF_SHELF_SHARED,
    DEFAULT_FM_DAILY,
    DEFAULT_DRY_DAYS,
    DEFAULT_STOCK_DAYS,
    DEFAULT_HUMIDITY_MAX,
    DEFAULT_SHELF_SHARED,
    CONF_ENTITIES,
    CONF_LOW_THRESHOLD,
    CONF_NOTIFY_BY_KIND,
    CONF_3MF_DIR,
    CONF_NOTIFY_KINDS,
    CONF_NOTIFY_TARGETS,
    CONF_NOTIFY_TEXTS,
    CONF_NOTIFY_V,
    NOTIFY_TEXT_VALUES,
    NOTIFY_V,
    CONF_PERSISTENT,
    CONF_POWER_SENSOR,
    DEFAULT_NOTIFY_KINDS,
    NOTIFY_KINDS,
    CONF_PRINTER_NAME,
    CONF_PRINTER_POWER,
    DEFAULT_AUTO_ASSIGN,
    DEFAULT_CHECK_PRINT,
    DEFAULT_COUNT_FAILED,
    DEFAULT_ENERGY_PRICE,
    DEFAULT_LOW_THRESHOLD,
    DEFAULT_PERSISTENT,
    DEFAULT_PRINTER_POWER,
    DOMAIN,
    NAME,
    ROLE_ACTIVE_TRAY,
    ROLE_PROGRESS,
    ROLE_STATUS,
    ROLE_TASK,
    ROLE_WEIGHT,
    TRAY_PREFIX,
)
from . import logic
from .discovery import bambu_printers
from .manager import get_inventory

MANUAL = "manual"
MANUAL_TRAYS = ["1", "2", "3", "4", "ext"]
_SENSOR = selector.EntitySelector(selector.EntitySelectorConfig(domain="sensor"))
_TEXT = selector.TextSelector()
_LONG_TEXT = selector.TextSelector(selector.TextSelectorConfig(multiline=True))


def _slot_sort(key: str) -> tuple:
    slot = key[len(TRAY_PREFIX):]
    if slot.startswith("ext"):
        return (9, slot)
    if "-" in slot:
        a, t = slot.split("-", 1)
        return (int(a), int(t)) if a.isdigit() and t.isdigit() else (8, slot)
    return (1, int(slot)) if slot.isdigit() else (8, slot)


class FilamentOrganiserConfigFlow(ConfigFlow, domain=DOMAIN):
    """Set up the organiser for one Bambu Lab printer."""

    VERSION = 1

    def __init__(self) -> None:
        self._printers: list[dict] = []
        self._chosen: dict | None = None

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        return FilamentOrganiserOptionsFlow()

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        done = {e.unique_id for e in self._async_current_entries(include_ignore=False)}
        found = [p for p in bambu_printers(self.hass) if p["complete"]]
        # every printer gets its own entry; they share one inventory
        self._printers = [p for p in found if (p["serial"] or p["entry_id"]) not in done]
        if found and not self._printers:
            return self.async_abort(reason="already_configured")
        if not self._printers:
            return await self.async_step_no_printer()
        if len(self._printers) == 1:
            self._chosen = self._printers[0]
            return await self.async_step_confirm()
        return await self.async_step_pick()

    async def async_step_no_printer(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Bambu Lab integration not found: offer the manual set-up."""
        if user_input is not None:
            return await self.async_step_manual()
        return self.async_show_form(step_id="no_printer", data_schema=vol.Schema({}))

    async def async_step_pick(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is not None:
            if user_input["printer"] == MANUAL:
                return await self.async_step_manual()
            self._chosen = next(p for p in self._printers if p["entry_id"] == user_input["printer"])
            return await self.async_step_confirm()
        options = [selector.SelectOptionDict(value=p["entry_id"], label=p["title"]) for p in self._printers]
        options.append(selector.SelectOptionDict(value=MANUAL, label="…"))
        return self.async_show_form(
            step_id="pick",
            data_schema=vol.Schema(
                {
                    vol.Required("printer"): selector.SelectSelector(
                        selector.SelectSelectorConfig(options=options, mode=selector.SelectSelectorMode.LIST, translation_key="printer")
                    )
                }
            ),
        )

    async def async_step_confirm(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        chosen = self._chosen
        assert chosen is not None
        if user_input is not None:
            if user_input.get("use_found", True) is False:
                return await self.async_step_manual()
            await self.async_set_unique_id(chosen["serial"] or chosen["entry_id"])
            self._abort_if_unique_id_configured()
            return self.async_create_entry(
                title=f"{NAME} ({chosen['title']})",
                data={
                    CONF_BAMBU_ENTRY: chosen["entry_id"],
                    CONF_PRINTER_NAME: chosen["title"],
                    CONF_ENTITIES: chosen["entities"],
                },
                options=_default_options(),
            )
        ents = chosen["entities"]
        slots = sorted((k for k in ents if k.startswith(TRAY_PREFIX)), key=_slot_sort)
        found = "\n".join(f"- `{ents[k]}`" for k in slots) or "-"
        return self.async_show_form(
            step_id="confirm",
            data_schema=vol.Schema({vol.Required("use_found", default=True): selector.BooleanSelector()}),
            description_placeholders={
                "printer": chosen["title"],
                "status": ents.get(ROLE_STATUS, "-"),
                "weight": ents.get(ROLE_WEIGHT, "-"),
                "count": str(len(slots)),
                "trays": found,
            },
        )

    async def async_step_manual(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Pick the entities by hand (backup when discovery does not work)."""
        errors: dict[str, str] = {}
        defaults = (self._chosen or {}).get("entities", {})
        if user_input is not None:
            entities = {k: v for k, v in user_input.items() if v and k != CONF_PRINTER_NAME}
            entities = {(TRAY_PREFIX + k[5:] if k.startswith("tray_") else k): v for k, v in entities.items()}
            if not any(k.startswith(TRAY_PREFIX) for k in entities):
                errors["base"] = "no_trays"
            else:
                await self.async_set_unique_id(f"manual_{entities[ROLE_STATUS]}")
                self._abort_if_unique_id_configured()
                name = user_input.get(CONF_PRINTER_NAME) or "Bambu Lab"
                return self.async_create_entry(
                    title=f"{NAME} ({name})",
                    data={CONF_BAMBU_ENTRY: (self._chosen or {}).get("entry_id"), CONF_PRINTER_NAME: name, CONF_ENTITIES: entities},
                    options=_default_options(),
                )

        def opt(key: str, role: str, required: bool = False):
            default = defaults.get(role)
            marker = vol.Required if required else vol.Optional
            return marker(key, description={"suggested_value": default}) if default else marker(key)

        schema: dict = {
            vol.Optional(CONF_PRINTER_NAME, default=(self._chosen or {}).get("title", "Bambu Lab")): str,
            opt(ROLE_STATUS, ROLE_STATUS, True): _SENSOR,
            opt(ROLE_WEIGHT, ROLE_WEIGHT, True): _SENSOR,
            opt(ROLE_PROGRESS, ROLE_PROGRESS): _SENSOR,
            opt(ROLE_TASK, ROLE_TASK): _SENSOR,
            opt(ROLE_ACTIVE_TRAY, ROLE_ACTIVE_TRAY): _SENSOR,
        }
        for slot in MANUAL_TRAYS:
            schema[opt(f"tray_{slot}", TRAY_PREFIX + slot)] = _SENSOR
        return self.async_show_form(step_id="manual", data_schema=vol.Schema(schema), errors=errors)


def _default_options() -> dict[str, Any]:
    return {
        CONF_LOW_THRESHOLD: DEFAULT_LOW_THRESHOLD,
        CONF_NOTIFY_TARGETS: [],
        CONF_PERSISTENT: DEFAULT_PERSISTENT,
        CONF_AUTO_ASSIGN: DEFAULT_AUTO_ASSIGN,
        CONF_COUNT_FAILED: DEFAULT_COUNT_FAILED,
        CONF_CHECK_PRINT: DEFAULT_CHECK_PRINT,
        CONF_ENERGY_PRICE: DEFAULT_ENERGY_PRICE,
        CONF_PRINTER_POWER: DEFAULT_PRINTER_POWER,
        CONF_FM_DAILY: DEFAULT_FM_DAILY,
        CONF_DRY_DAYS: DEFAULT_DRY_DAYS,
        CONF_STOCK_DAYS: DEFAULT_STOCK_DAYS,
        CONF_HUMIDITY_MAX: DEFAULT_HUMIDITY_MAX,
        CONF_NOTIFY_KINDS: list(DEFAULT_NOTIFY_KINDS),
        CONF_PAUSE_SOON: DEFAULT_PAUSE_SOON,
        CONF_NOTIFY_BY_KIND: {},
        CONF_NOTIFY_V: NOTIFY_V,
        CONF_3MF_DIR: "",
        CONF_SHELF_SHARED: DEFAULT_SHELF_SHARED,
    }


class FilamentOrganiserOptionsFlow(OptionsFlow):
    """Warning limit, notifications and behaviour."""

    def _folder_ok(self, folder: str) -> bool:
        return os.path.isdir(folder) and self.hass.config.is_allowed_path(folder)

    def _notify_entities(self, services: dict) -> dict[str, str]:
        """{entity_id: label} of the notify entities to offer, sorted by label. Left out: phones (their mobile_app_*
        action has buttons) and names that are also an action (the action wins)."""
        registry = er.async_get(self.hass)
        out: dict[str, str] = {}
        for state in self.hass.states.async_all("notify"):
            registered = registry.async_get(state.entity_id)
            if (registered is None or registered.platform != "mobile_app") and state.object_id not in services:
                out[state.entity_id] = f"{state.name} ({state.entity_id})"
        return dict(sorted(out.items(), key=lambda item: item[1].casefold()))

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        errors: dict[str, str] = {}
        bad: list[str] = []
        if user_input is not None:
            entered = user_input.get(CONF_NOTIFY_TEXTS) or {}
            own_texts = {k: v for k, v in ((k, str(v or "").strip()) for k, v in entered.items()) if v}
            user_input[CONF_NOTIFY_TEXTS] = own_texts
            user_input[CONF_NOTIFY_V] = NOTIFY_V
            for kind, allowed in NOTIFY_TEXT_VALUES.items():
                for field in ("title", "text"):
                    bad += [g for g in logic.unknown_values(own_texts.get(f"{kind}_{field}", ""), allowed) if g not in bad]
            if bad:
                errors["base"] = "text_value_unknown"
            folder = str(user_input.get(CONF_3MF_DIR) or "").strip()
            user_input[CONF_3MF_DIR] = folder
            if folder and not await self.hass.async_add_executor_job(self._folder_ok, folder):
                errors[CONF_3MF_DIR] = "gcode_dir_invalid"
            if not errors:
                return self.async_create_entry(data=user_input)
        opts = {**_default_options(), **self.config_entry.options, **(user_input or {})}
        currency = self.hass.config.currency or "EUR"
        services = self.hass.services.async_services().get("notify", {})
        targets = [s for s in services if s not in ("notify", "persistent_notification", "send_message")]
        entities = self._notify_entities(services)
        current = list(opts[CONF_NOTIFY_TARGETS])
        by_kind = opts.get(CONF_NOTIFY_BY_KIND) or {}
        texts = opts.get(CONF_NOTIFY_TEXTS) or {}
        # from the stored options, not the merged ones: there the defaults would hide an old notify_v
        kinds = opts[CONF_NOTIFY_KINDS] if user_input is not None else logic.notify_kinds(self.config_entry.options)

        def target_select(chosen: list[str]) -> selector.SelectSelector:
            # mobile app targets first, they are what people want; then other actions, then entities
            names = sorted((set(targets) | set(current) | set(chosen)) - set(entities), key=lambda s: (not s.startswith("mobile_app_"), s))
            options = [selector.SelectOptionDict(value=s, label=s) for s in names]
            options += [selector.SelectOptionDict(value=e, label=label) for e, label in entities.items()]
            return selector.SelectSelector(
                selector.SelectSelectorConfig(options=options, multiple=True, custom_value=True, mode=selector.SelectSelectorMode.DROPDOWN)
            )

        # the shelf is shared by all printers, so only the first printer has this switch
        shared: dict = {}
        if self.config_entry.entry_id == get_inventory(self.hass).primary_id():
            shared[vol.Required(CONF_SHELF_SHARED, default=opts[CONF_SHELF_SHARED])] = selector.BooleanSelector()
        schema = vol.Schema(
            {
                vol.Required(CONF_LOW_THRESHOLD, default=opts[CONF_LOW_THRESHOLD]): selector.NumberSelector(
                    selector.NumberSelectorConfig(min=0, max=5000, step=10, unit_of_measurement="g", mode=selector.NumberSelectorMode.BOX)
                ),
                vol.Optional(CONF_NOTIFY_TARGETS, default=current): target_select(current),
                vol.Required(CONF_PERSISTENT, default=opts[CONF_PERSISTENT]): selector.BooleanSelector(),
                vol.Optional(CONF_NOTIFY_KINDS, default=[k for k in kinds if k in NOTIFY_KINDS]): selector.SelectSelector(
                    selector.SelectSelectorConfig(
                        options=NOTIFY_KINDS, multiple=True, translation_key="notify_kind", mode=selector.SelectSelectorMode.LIST
                    )
                ),
                vol.Required(CONF_PAUSE_SOON, default=opts[CONF_PAUSE_SOON]): selector.NumberSelector(
                    selector.NumberSelectorConfig(min=1, max=60, step=1, mode=selector.NumberSelectorMode.BOX)
                ),
                vol.Optional(CONF_NOTIFY_BY_KIND): section(
                    vol.Schema({vol.Optional(k, default=list(by_kind.get(k) or [])): target_select(list(by_kind.get(k) or [])) for k in NOTIFY_KINDS}),
                    {"collapsed": not any(by_kind.values())},
                ),
                vol.Optional(CONF_NOTIFY_TEXTS): section(
                    vol.Schema(
                        {
                            vol.Optional(f"{kind}_{field}", description={"suggested_value": texts.get(f"{kind}_{field}") or ""}): selector_
                            for kind in NOTIFY_TEXT_VALUES
                            for field, selector_ in (("title", _TEXT), ("text", _LONG_TEXT))
                        }
                    ),
                    {"collapsed": not any(texts.values())},
                ),
                vol.Required(CONF_AUTO_ASSIGN, default=opts[CONF_AUTO_ASSIGN]): selector.BooleanSelector(),
                vol.Required(CONF_COUNT_FAILED, default=opts[CONF_COUNT_FAILED]): selector.BooleanSelector(),
                vol.Required(CONF_CHECK_PRINT, default=opts[CONF_CHECK_PRINT]): selector.BooleanSelector(),
                vol.Required(CONF_ENERGY_PRICE, default=opts[CONF_ENERGY_PRICE]): selector.NumberSelector(
                    selector.NumberSelectorConfig(
                        min=0, max=10, step=0.001, unit_of_measurement=f"{currency}/kWh", mode=selector.NumberSelectorMode.BOX
                    )
                ),
                vol.Optional(
                    CONF_ENERGY_PRICE_ENTITY, description={"suggested_value": opts.get(CONF_ENERGY_PRICE_ENTITY) or None}
                ): selector.EntitySelector(selector.EntitySelectorConfig(domain=["sensor", "input_number", "number"])),
                vol.Required(CONF_PRINTER_POWER, default=opts[CONF_PRINTER_POWER]): selector.NumberSelector(
                    selector.NumberSelectorConfig(min=0, max=3000, step=1, unit_of_measurement="W", mode=selector.NumberSelectorMode.BOX)
                ),
                vol.Optional(
                    CONF_ENERGY_SENSOR, description={"suggested_value": opts.get(CONF_ENERGY_SENSOR) or None}
                ): selector.EntitySelector(selector.EntitySelectorConfig(domain="sensor", device_class="energy")),
                vol.Optional(
                    CONF_POWER_SENSOR, description={"suggested_value": opts.get(CONF_POWER_SENSOR) or None}
                ): selector.EntitySelector(selector.EntitySelectorConfig(domain="sensor", device_class="power")),
                vol.Required(CONF_FM_DAILY, default=opts[CONF_FM_DAILY]): selector.BooleanSelector(),
                vol.Required(CONF_DRY_DAYS, default=opts[CONF_DRY_DAYS]): selector.NumberSelector(
                    selector.NumberSelectorConfig(min=0, max=365, step=1, mode=selector.NumberSelectorMode.BOX)
                ),
                vol.Required(CONF_STOCK_DAYS, default=opts[CONF_STOCK_DAYS]): selector.NumberSelector(
                    selector.NumberSelectorConfig(min=0, max=365, step=1, mode=selector.NumberSelectorMode.BOX)
                ),
                vol.Optional(
                    CONF_HUMIDITY_SENSOR, description={"suggested_value": opts.get(CONF_HUMIDITY_SENSOR) or None}
                ): selector.EntitySelector(selector.EntitySelectorConfig(domain="sensor", device_class="humidity")),
                vol.Required(CONF_HUMIDITY_MAX, default=opts[CONF_HUMIDITY_MAX]): selector.NumberSelector(
                    selector.NumberSelectorConfig(min=0, max=100, step=1, unit_of_measurement="%", mode=selector.NumberSelectorMode.BOX)
                ),
                vol.Optional(
                    CONF_CAMERA, description={"suggested_value": opts.get(CONF_CAMERA) or None}
                ): selector.EntitySelector(selector.EntitySelectorConfig(domain=["camera", "image"])),
                vol.Optional(CONF_3MF_DIR, description={"suggested_value": opts.get(CONF_3MF_DIR) or ""}): selector.TextSelector(),
                **shared,
            }
        )
        placeholders = {f"{kind}_values": ", ".join(f"{{{v}}}" for v in values) for kind, values in NOTIFY_TEXT_VALUES.items()}
        placeholders["bad"] = ", ".join(bad)
        return self.async_show_form(step_id="init", data_schema=schema, errors=errors, description_placeholders=placeholders)
