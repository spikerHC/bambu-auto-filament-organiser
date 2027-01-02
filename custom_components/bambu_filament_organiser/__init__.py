"""Bambu Auto Filament Organiser: filament inventory that counts down grams after every print."""

from __future__ import annotations

import logging
from pathlib import Path
from typing import Any

import voluptuous as vol

from aiohttp import web

from homeassistant.components import frontend, panel_custom, websocket_api
from homeassistant.components.http import KEY_HASS, HomeAssistantView, StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, ServiceCall, ServiceResponse, SupportsResponse, callback
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.typing import ConfigType
from homeassistant.loader import async_get_integration

from . import logic, pictures
from .const import (
    CONF_BAMBU_ENTRY,
    CONF_ENTITIES,
    DOMAIN,
    PANEL_URL,
    PLATFORMS,
    REQUIRED_ROLES,
    SIGNAL_UPDATE,
    STATIC_URL,
)
from .discovery import discover
from .logic import RATING_NOTE_MAX, RATING_PARTS, SHOP_MAX_QTY
from .manager import FilamentManager, get_inventory

_LOGGER = logging.getLogger(__name__)
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

type FilamentConfigEntry = ConfigEntry[FilamentManager]

_SPOOL_SCHEMA = {
    vol.Optional("code"): cv.string,
    vol.Optional("brand"): cv.string,
    vol.Optional("material"): cv.string,
    vol.Optional("product"): cv.string,
    vol.Optional("color_name"): cv.string,
    vol.Optional("color"): vol.Any(cv.string, [vol.Coerce(int)]),
    vol.Optional("finish"): cv.string,
    vol.Optional("colors"): vol.Any(None, cv.string, [cv.string]),
    vol.Optional("dried"): vol.Any(None, cv.string),
    vol.Optional("net_g"): vol.Coerce(float),
    vol.Optional("remaining_g"): vol.Coerce(float),
    vol.Optional("gross_g"): vol.Coerce(float),
    vol.Optional("tare_g"): vol.Any(None, vol.Coerce(float)),
    vol.Optional("price"): vol.Any(None, vol.Coerce(float)),
    vol.Optional("location"): cv.string,
    vol.Optional("low_g"): vol.Any(None, vol.Coerce(float)),
    vol.Optional("note"): cv.string,
    vol.Optional("slot"): vol.Any(None, cv.string),
    vol.Optional("empty"): cv.boolean,
    vol.Optional("estimate"): cv.boolean,
    vol.Optional("weighed"): vol.Any(None, cv.string),
    vol.Optional("printer"): cv.string,
}


def _manager(hass: HomeAssistant, printer: str | None = None) -> FilamentManager:
    """The printer named in an action (entry id, name or serial number), else the first printer."""
    printers = get_inventory(hass).printers()
    if not printers:
        raise ServiceValidationError(translation_domain=DOMAIN, translation_key="not_loaded")
    if not printer:
        return printers[0]
    want = str(printer).strip().lower()
    for m in printers:
        names = {m.entry.entry_id, str(m.entry.unique_id or ""), m.printer_name, m.entry.title, m.prefix}
        if want in {n.lower() for n in names if n}:
            return m
    raise ServiceValidationError(
        translation_domain=DOMAIN,
        translation_key="printer_not_found",
        translation_placeholders={"printer": str(printer), "printers": ", ".join(m.printer_name for m in printers)},
    )


def _for(hass: HomeAssistant, call: ServiceCall) -> FilamentManager:
    return _manager(hass, call.data.get("printer"))


_PRINTER = {vol.Optional("printer"): cv.string}


def _rgb_to_hex(value: Any) -> Any:
    if isinstance(value, list) and len(value) >= 3:
        return "#" + "".join(f"{max(0, min(255, int(c))):02X}" for c in value[:3])
    return value


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Services and websocket commands, registered once."""

    async def add_spool(call: ServiceCall) -> ServiceResponse:
        data = dict(call.data)
        data.pop("printer", None)
        data["color"] = _rgb_to_hex(data.get("color"))
        spool = await _for(hass, call).async_add_spool(data)
        return {"spool": spool}

    async def update_spool(call: ServiceCall) -> ServiceResponse:
        data = dict(call.data)
        data.pop("printer", None)
        ident = data.pop("spool")
        if "color" in data:
            data["color"] = _rgb_to_hex(data["color"])
        spool = await _for(hass, call).async_update_spool(ident, data)
        return {"spool": spool}

    async def remove_spool(call: ServiceCall) -> None:
        await _manager(hass).async_remove_spool(call.data["spool"], call.data.get("delete", False))

    async def assign_slot(call: ServiceCall) -> None:
        await _for(hass, call).async_assign(call.data["slot"], call.data.get("spool") or None)

    async def weigh_spool(call: ServiceCall) -> ServiceResponse:
        mgr = _manager(hass)
        data: dict[str, Any] = {"gross_g": call.data["gross_g"]}
        if call.data.get("tare_g") is not None:
            data["tare_g"] = call.data["tare_g"]
        spool = await mgr.async_update_spool(call.data["spool"], data)
        if call.data.get("remember_tare") and call.data.get("tare_g") is not None:
            if spool.get("brand"):
                await mgr.async_set_tare(spool["brand"], call.data["tare_g"])
        return {"spool": spool}

    async def set_tare(call: ServiceCall) -> None:
        await _manager(hass).async_set_tare(call.data["brand"], call.data["tare_g"])

    async def add_from_slot(call: ServiceCall) -> ServiceResponse:
        spool = await _for(hass, call).async_add_from_slot(
            call.data["slot"], call.data.get("remaining_g"), call.data.get("brand")
        )
        return {"spool": spool}

    async def revert_print(call: ServiceCall) -> ServiceResponse:
        print_id = call.data.get("print_id")
        mgr = _for(hass, call)
        if print_id and not call.data.get("printer"):
            # a print id is unique: find the printer that printed it
            mgr = next((m for m in get_inventory(hass).printers() if any(r["id"] == print_id for r in m.data["prints"])), mgr)
        rec = await mgr.async_revert_print(print_id)
        return {"print": rec}

    async def edit_print(call: ServiceCall) -> ServiceResponse:
        print_id = call.data["print_id"]
        mgr = _for(hass, call)
        if not call.data.get("printer"):
            mgr = next((m for m in get_inventory(hass).printers() if any(r["id"] == print_id for r in m.data["prints"])), mgr)
        if call.data.get("file"):
            rec = await mgr.async_print_from_file(print_id, call.data["file"], call.data.get("plate"), call.data.get("state"))
        elif "parts" in call.data:
            rec = await mgr.async_edit_print(print_id, call.data["parts"], call.data.get("state"))
        else:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="gcode_file_invalid")
        return {"print": rec}

    async def get_inventory_service(call: ServiceCall) -> ServiceResponse:
        return _for(hass, call).snapshot_for_panel()

    ident = vol.All(cv.string, vol.Length(min=1))
    opt = SupportsResponse.OPTIONAL
    reg = hass.services.async_register
    reg(DOMAIN, "add_spool", add_spool, vol.Schema({**_SPOOL_SCHEMA, vol.Optional("template"): cv.string}), supports_response=opt)
    reg(DOMAIN, "update_spool", update_spool, vol.Schema({vol.Required("spool"): ident, **_SPOOL_SCHEMA, vol.Optional("archived"): cv.boolean}), supports_response=opt)
    reg(DOMAIN, "remove_spool", remove_spool, vol.Schema({vol.Required("spool"): ident, vol.Optional("delete", default=False): cv.boolean}))
    reg(DOMAIN, "assign_slot", assign_slot, vol.Schema({vol.Required("slot"): cv.string, vol.Optional("spool"): vol.Any(None, cv.string), **_PRINTER}))
    reg(
        DOMAIN,
        "weigh_spool",
        weigh_spool,
        vol.Schema(
            {
                vol.Required("spool"): ident,
                vol.Required("gross_g"): vol.Coerce(float),
                vol.Optional("tare_g"): vol.Any(None, vol.Coerce(float)),
                vol.Optional("remember_tare", default=False): cv.boolean,
            }
        ),
        supports_response=opt,
    )
    reg(DOMAIN, "set_empty_spool_weight", set_tare, vol.Schema({vol.Required("brand"): cv.string, vol.Required("tare_g"): vol.Coerce(float)}))

    async def import_spools(call: ServiceCall) -> ServiceResponse:
        return await _manager(hass).async_import(call.data["spools"], call.data["update_existing"])

    reg(
        DOMAIN,
        "import_spools",
        import_spools,
        vol.Schema(
            {
                vol.Required("spools"): vol.All(cv.ensure_list, [dict]),
                vol.Optional("update_existing", default=True): cv.boolean,
            }
        ),
        supports_response=SupportsResponse.OPTIONAL,
    )

    async def fm_preview(call: ServiceCall) -> ServiceResponse:
        return _manager(hass).fm_preview()

    reg(DOMAIN, "filament_manager_preview", fm_preview, vol.Schema({}), supports_response=SupportsResponse.ONLY)

    async def fm_import(call: ServiceCall) -> ServiceResponse:
        return await _manager(hass).async_fm_import(call.data.get("add"), call.data.get("link"))

    reg(
        DOMAIN,
        "filament_manager_import",
        fm_import,
        vol.Schema({vol.Optional("add"): vol.All(cv.ensure_list, [cv.string]), vol.Optional("link"): vol.Schema({cv.string: cv.string})}),
        supports_response=SupportsResponse.OPTIONAL,
    )

    async def fm_undo(call: ServiceCall) -> ServiceResponse:
        return await _manager(hass).async_fm_undo()

    reg(DOMAIN, "filament_manager_undo", fm_undo, vol.Schema({}), supports_response=SupportsResponse.OPTIONAL)

    async def set_brand(call: ServiceCall) -> ServiceResponse:
        return await _manager(hass).async_set_brand(call.data["brand"], call.data.get("abbreviation"), call.data.get("tare_g"))

    reg(
        DOMAIN,
        "set_brand",
        set_brand,
        vol.Schema(
            {
                vol.Required("brand"): cv.string,
                vol.Optional("abbreviation"): cv.string,
                vol.Optional("tare_g"): vol.Any(None, vol.Coerce(float)),
            }
        ),
        supports_response=SupportsResponse.OPTIONAL,
    )
    async def save_template(call: ServiceCall) -> ServiceResponse:
        return await _manager(hass).async_save_template(dict(call.data))

    reg(
        DOMAIN,
        "save_template",
        save_template,
        vol.Schema(
            {
                vol.Optional("spool"): cv.string,
                vol.Optional("template"): cv.string,
                vol.Optional("name"): cv.string,
                vol.Optional("brand"): cv.string,
                vol.Optional("material"): cv.string,
                vol.Optional("product"): cv.string,
                vol.Optional("finish"): cv.string,
                vol.Optional("net_g"): vol.Any(None, vol.Coerce(float)),
                vol.Optional("price"): vol.Any(None, vol.Coerce(float)),
                vol.Optional("tare_g"): vol.Any(None, vol.Coerce(float)),
            }
        ),
        supports_response=SupportsResponse.OPTIONAL,
    )

    async def remove_template(call: ServiceCall) -> ServiceResponse:
        return await _manager(hass).async_remove_template(call.data["template"])

    reg(DOMAIN, "remove_template", remove_template, vol.Schema({vol.Required("template"): cv.string}), supports_response=SupportsResponse.OPTIONAL)

    async def set_material(call: ServiceCall) -> ServiceResponse:
        return await _manager(hass).async_set_material(
            call.data["material"], call.data.get("code_prefix"), call.data.get("remove", False)
        )

    reg(
        DOMAIN,
        "set_material",
        set_material,
        vol.Schema(
            {
                vol.Required("material"): cv.string,
                vol.Optional("code_prefix"): cv.string,
                vol.Optional("remove", default=False): cv.boolean,
            }
        ),
        supports_response=SupportsResponse.OPTIONAL,
    )
    reg(
        DOMAIN,
        "add_spool_from_slot",
        add_from_slot,
        vol.Schema({vol.Required("slot"): cv.string, vol.Optional("remaining_g"): vol.Coerce(float), vol.Optional("brand"): cv.string, **_PRINTER}),
        supports_response=opt,
    )
    reg(DOMAIN, "revert_print", revert_print, vol.Schema({vol.Optional("print_id"): cv.string, **_PRINTER}), supports_response=opt)
    part = vol.Schema(
        {vol.Optional("slot"): vol.Any(None, cv.string), vol.Optional("spool"): vol.Any(None, cv.string), vol.Required("grams"): vol.Coerce(float)}
    )
    reg(
        DOMAIN,
        "edit_print",
        edit_print,
        vol.Schema(
            {
                vol.Required("print_id"): ident,
                vol.Optional("parts"): vol.All(cv.ensure_list, [part]),
                vol.Optional("file"): cv.string,
                vol.Optional("plate"): vol.All(vol.Coerce(int), vol.Range(min=1)),
                vol.Optional("state"): vol.In(["finish", "failed", "cancelled"]),
                **_PRINTER,
            }
        ),
        supports_response=opt,
    )
    reg(DOMAIN, "get_inventory", get_inventory_service, vol.Schema(_PRINTER), supports_response=SupportsResponse.ONLY)

    async def mark_ordered(call: ServiceCall) -> None:
        inv = get_inventory(hass)
        if inv.data is None:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="not_loaded")
        inv.set_ordered(call.data["key"], call.data["ordered"])

    reg(DOMAIN, "mark_ordered", mark_ordered, vol.Schema({vol.Required("key"): cv.string, vol.Optional("ordered", default=True): cv.boolean}))

    def shop_inventory():
        _manager(hass)  # raises when no printer is set up
        return get_inventory(hass)

    async def save_shopping_item(call: ServiceCall) -> ServiceResponse:
        return {"item": shop_inventory().save_shopping_item(dict(call.data))}

    reg(
        DOMAIN,
        "save_shopping_item",
        save_shopping_item,
        vol.Schema(
            {
                vol.Optional("id"): cv.string,
                vol.Optional("name"): cv.string,
                vol.Optional("qty"): vol.All(vol.Coerce(int), vol.Range(min=1, max=SHOP_MAX_QTY)),
                vol.Optional("like"): vol.Any(None, cv.string),
                vol.Optional("ordered"): cv.boolean,
            }
        ),
        supports_response=opt,
    )

    async def remove_shopping_item(call: ServiceCall) -> None:
        shop_inventory().remove_shopping_item(call.data["id"])

    reg(DOMAIN, "remove_shopping_item", remove_shopping_item, vol.Schema({vol.Required("id"): cv.string}))

    async def set_shopping_line(call: ServiceCall) -> None:
        shop_inventory().set_shopping_line(call.data["key"], call.data.get("qty"), call.data.get("hidden"))

    reg(
        DOMAIN,
        "set_shopping_line",
        set_shopping_line,
        vol.Schema(
            {
                vol.Required("key"): cv.string,
                vol.Optional("qty"): vol.All(vol.Coerce(int), vol.Range(min=1, max=SHOP_MAX_QTY)),
                vol.Optional("hidden"): cv.boolean,
            }
        ),
    )

    async def rate_filament(call: ServiceCall) -> ServiceResponse:
        fields = {k: v for k, v in call.data.items() if k != "spool"}
        return {"rating": shop_inventory().rate_filament(call.data["spool"], fields)}

    part = vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=0, max=5)))
    reg(
        DOMAIN,
        "rate_filament",
        rate_filament,
        vol.Schema(
            {
                vol.Required("spool"): ident,
                **{vol.Optional(k): part for k in RATING_PARTS},
                vol.Optional("again"): vol.Any(None, cv.boolean),
                vol.Optional("note"): vol.Any(None, vol.All(cv.string, vol.Length(max=RATING_NOTE_MAX))),
            }
        ),
        supports_response=opt,
    )

    async def backup(call: ServiceCall) -> ServiceResponse:
        inv = get_inventory(hass)
        if inv.data is None:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="not_loaded")
        if call.data["save_file"]:
            return {"file": await inv.async_backup_file()}
        return inv.backup()

    reg(DOMAIN, "backup", backup, vol.Schema({vol.Optional("save_file", default=False): cv.boolean}), supports_response=SupportsResponse.ONLY)

    async def restore(call: ServiceCall) -> ServiceResponse:
        return await get_inventory(hass).async_restore(call.data["backup"])

    reg(DOMAIN, "restore", restore, vol.Schema({vol.Required("backup"): dict}), supports_response=SupportsResponse.OPTIONAL)

    async def save_maintenance(call: ServiceCall) -> ServiceResponse:
        return await _for(hass, call).async_save_maint(call.data.get("task"), call.data["kind"], call.data.get("name"), call.data["every_h"])

    reg(
        DOMAIN,
        "save_maintenance",
        save_maintenance,
        vol.Schema(
            {
                vol.Optional("task"): cv.string,
                vol.Required("kind"): vol.In(["plate", "lube", "nozzle", "custom"]),
                vol.Optional("name"): cv.string,
                vol.Required("every_h"): vol.All(vol.Coerce(float), vol.Range(min=0)),
                **_PRINTER,
            }
        ),
        supports_response=opt,
    )

    async def maintenance_done(call: ServiceCall) -> ServiceResponse:
        return await _for(hass, call).async_maint_done(call.data["task"])

    reg(DOMAIN, "maintenance_done", maintenance_done, vol.Schema({vol.Required("task"): cv.string, **_PRINTER}), supports_response=opt)

    async def remove_maintenance(call: ServiceCall) -> ServiceResponse:
        return await _for(hass, call).async_remove_maint(call.data["task"])

    reg(DOMAIN, "remove_maintenance", remove_maintenance, vol.Schema({vol.Required("task"): cv.string, **_PRINTER}), supports_response=opt)

    async def set_plate(call: ServiceCall) -> ServiceResponse:
        return await _for(hass, call).async_set_plate(call.data["plate"])

    reg(DOMAIN, "set_plate", set_plate, vol.Schema({vol.Required("plate"): cv.string, **_PRINTER}), supports_response=opt)

    async def set_ams_humidity(call: ServiceCall) -> ServiceResponse:
        return await _for(hass, call).async_set_ams_humidity(call.data["ams"], call.data.get("sensor"), call.data.get("max"))

    reg(
        DOMAIN,
        "set_ams_humidity",
        set_ams_humidity,
        vol.Schema(
            {
                vol.Required("ams"): cv.string,
                vol.Optional("sensor"): cv.string,
                vol.Optional("max"): vol.All(vol.Coerce(float), vol.Range(min=0, max=100)),
                **_PRINTER,
            }
        ),
        supports_response=opt,
    )

    async def save_project(call: ServiceCall) -> ServiceResponse:
        return await _manager(hass).async_save_project(dict(call.data))

    reg(
        DOMAIN,
        "save_project",
        save_project,
        vol.Schema(
            {
                vol.Optional("project"): cv.string,
                vol.Optional("name"): cv.string,
                vol.Optional("customer"): cv.string,
                vol.Optional("pieces"): vol.All(vol.Coerce(int), vol.Range(min=1)),
                vol.Optional("extra"): vol.All(vol.Coerce(float), vol.Range(min=0)),
                vol.Optional("margin"): vol.All(vol.Coerce(float), vol.Range(min=0)),
                vol.Optional("closed"): cv.boolean,
                vol.Optional("note"): cv.string,
                vol.Optional("active"): cv.boolean,
            }
        ),
        supports_response=opt,
    )

    async def remove_project(call: ServiceCall) -> ServiceResponse:
        return await _manager(hass).async_remove_project(call.data["project"])

    reg(DOMAIN, "remove_project", remove_project, vol.Schema({vol.Required("project"): cv.string}), supports_response=opt)

    async def set_print_project(call: ServiceCall) -> ServiceResponse:
        return await _manager(hass).async_set_print_project(call.data["print_id"], call.data.get("project"))

    reg(
        DOMAIN,
        "set_print_project",
        set_print_project,
        vol.Schema({vol.Required("print_id"): ident, vol.Optional("project"): vol.Any(None, cv.string)}),
        supports_response=opt,
    )

    async def report(call: ServiceCall) -> ServiceResponse:
        return _manager(hass).report(call.data["month"])

    reg(
        DOMAIN,
        "report",
        report,
        vol.Schema({vol.Required("month"): vol.All(cv.string, vol.Match(r"^\d{4}-(0[1-9]|1[0-2])$"))}),
        supports_response=SupportsResponse.ONLY,
    )

    websocket_api.async_register_command(hass, ws_subscribe)
    websocket_api.async_register_command(hass, ws_prints)
    websocket_api.async_register_command(hass, ws_shelf_view)
    hass.http.register_view(PictureView())
    return True


class PictureView(HomeAssistantView):
    """The stored picture of a print; the card fetches it with the user's token. With `.jpg` as a JPEG, which is what
    notifications link to (the running print has its id already)."""

    url = f"/api/{DOMAIN}/picture/{{entry_id}}/{{print_id}}"
    name = f"api:{DOMAIN}:picture"
    requires_auth = True

    async def get(self, request: web.Request, entry_id: str, print_id: str) -> web.Response:
        hass = request.app[KEY_HASS]
        as_jpeg = print_id.endswith(".jpg")
        print_id = print_id.removesuffix(".jpg")
        target = pictures.path(hass, entry_id, print_id)  # None for anything but plain ids
        mgr = get_inventory(hass).managers.get(entry_id)
        if target is None or print_id == pictures.JOB or mgr is None:
            return web.Response(status=404)
        job = mgr.data["job"]
        running = job is not None and job.get("id") == print_id
        data = None
        if running and job.get("pic"):
            data = await hass.async_add_executor_job(pictures.read, pictures.path(hass, entry_id, pictures.JOB))
        if data is None:  # also a print that just ended: job.webp has its final name by now
            data = await hass.async_add_executor_job(pictures.read, target)
        if data is not None and as_jpeg:
            data = await hass.async_add_executor_job(pictures.jpeg, data)
        if data is None:
            return web.Response(status=404)
        cache = "private, max-age=86400" if as_jpeg else "no-cache" if running else "private, max-age=31536000"
        return web.Response(body=data, content_type="image/jpeg" if as_jpeg else "image/webp", headers={"Cache-Control": cache})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/prints", vol.Optional("printer"): cv.string})
@callback
def ws_prints(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """The whole print history of one printer (the snapshot has only the newest 50): the card's gallery."""
    try:
        try:
            mgr = _manager(hass, msg.get("printer"))
        except ServiceValidationError:
            mgr = _manager(hass)
    except ServiceValidationError:
        connection.send_error(msg["id"], "not_loaded", "Bambu Auto Filament Organiser is not set up")
        return
    connection.send_result(msg["id"], {"entry_id": mgr.entry.entry_id, "prints": mgr.data["prints"]})


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/shelf_view", **{vol.Optional(key): str for key in logic.empty_shelf_view()}}
)
@callback
def ws_shelf_view(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Change the shared shelf filters. The new snapshot goes to every card before the result."""
    inv = get_inventory(hass)
    if inv.data is None or not inv.printers():
        connection.send_error(msg["id"], "not_loaded", "Bambu Auto Filament Organiser is not set up")
    elif not inv.shelf_shared:
        connection.send_error(msg["id"], "not_enabled", "Sharing the shelf filters is turned off")
    else:
        inv.set_shelf_view(**{key: msg[key] for key in logic.empty_shelf_view() if key in msg})
        connection.send_result(msg["id"])


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/subscribe", vol.Optional("printer"): cv.string})
@websocket_api.async_response
async def ws_subscribe(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Send the inventory and one printer now and again after every change (used by the panel and the card)."""
    try:
        try:
            mgr = _manager(hass, msg.get("printer"))
        except ServiceValidationError:
            mgr = _manager(hass)
    except ServiceValidationError:
        connection.send_error(msg["id"], "not_loaded", "Bambu Auto Filament Organiser is not set up")
        return

    @callback
    def push() -> None:
        connection.send_message(websocket_api.event_message(msg["id"], mgr.snapshot_for_panel()))

    connection.subscriptions[msg["id"]] = async_dispatcher_connect(hass, SIGNAL_UPDATE, push)
    connection.send_result(msg["id"])
    push()


async def async_setup_entry(hass: HomeAssistant, entry: FilamentConfigEntry) -> bool:
    # entity ids may have been renamed since set-up: discover again by unique id
    bambu_id = entry.data.get(CONF_BAMBU_ENTRY)
    bambu_entry = hass.config_entries.async_get_entry(bambu_id) if bambu_id else None
    if bambu_entry is not None:
        fresh = discover(hass, bambu_id, bambu_entry.data.get("serial"))
        if all(fresh.get(r) for r in REQUIRED_ROLES):
            merged = {**entry.data.get(CONF_ENTITIES, {}), **fresh}
            if merged != entry.data.get(CONF_ENTITIES):
                hass.config_entries.async_update_entry(entry, data={**entry.data, CONF_ENTITIES: merged})

    manager = FilamentManager(hass, entry)
    await manager.async_load()
    entry.runtime_data = manager

    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    await _register_panel(hass)
    await manager.async_start()
    entry.async_on_unload(entry.add_update_listener(_reload))
    return True


async def _reload(hass: HomeAssistant, entry: FilamentConfigEntry) -> None:
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: FilamentConfigEntry) -> bool:
    ok = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if ok:
        await entry.runtime_data.async_unload()
        if not get_inventory(hass).managers:
            frontend.async_remove_panel(hass, PANEL_URL, warn_if_unknown=False)
    return ok


async def async_remove_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """A removed printer takes its print pictures with it."""
    folder = pictures.folder(hass, entry.entry_id)
    if folder:
        await hass.async_add_executor_job(pictures.remove_folder, folder)


async def _register_panel(hass: HomeAssistant) -> None:
    data = hass.data.setdefault(DOMAIN, {})
    if not data.get("static"):
        await hass.http.async_register_static_paths(
            [StaticPathConfig(STATIC_URL, str(Path(__file__).parent / "frontend"), False)]
        )
        data["static"] = True
    integration = await async_get_integration(hass, DOMAIN)
    if not data.get("card"):
        # the dashboard card is loaded on every page, so it can be added to any dashboard
        frontend.add_extra_js_url(hass, f"{STATIC_URL}/card.js?v={integration.version}")
        data["card"] = True
    if PANEL_URL in hass.data.get(frontend.DATA_PANELS, {}):
        return
    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=PANEL_URL,
        webcomponent_name="bambu-filament-organiser-panel",
        sidebar_title="Filament",
        sidebar_icon="mdi:printer-3d-nozzle",
        module_url=f"{STATIC_URL}/panel.js?v={integration.version}",
        require_admin=False,
        config={"domain": DOMAIN},
    )
