"""Inventory, print tracking and notifications."""

from __future__ import annotations

import asyncio
from collections import deque
import json
import os
from copy import deepcopy
import logging
import re
import time
from typing import Any, Callable
import uuid

import voluptuous as vol

from homeassistant.components import persistent_notification
from homeassistant.components.notify import NotifyEntityFeature
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import Event, EventStateChangedData, HomeAssistant, State, SupportsResponse, callback, valid_entity_id
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.translation import async_translate_state
from datetime import timedelta

from homeassistant.helpers.event import async_call_later, async_track_state_change_event, async_track_time_change, async_track_time_interval
from homeassistant.util import dt as dt_util
from homeassistant.util import dt as dt_util
from homeassistant.helpers.storage import Store
from homeassistant.util import slugify

from . import logic, pictures
from .const import (
    ALERT_ROLES,
    ALERT_WAIT,
    BAMBU_DOMAIN,
    CANCEL_CODES,
    START_LATE,
    START_WAIT,
    CONF_NOTIFY_TEXTS,
    CONF_PAUSE_SOON,
    DEFAULT_PAUSE_SOON,
    PLAN_GIVE_UP,
    PLAN_GRACE,
    BRANDS,
    NAME,
    PANEL_URL,
    CONF_3MF_DIR,
    CONF_CAMERA,
    CONF_SHELF_SHARED,
    ROLE_CAMERA,
    CONF_AUTO_ASSIGN,
    CONF_BAMBU_ENTRY,
    CONF_CHECK_PRINT,
    CONF_COUNT_FAILED,
    CONF_ENERGY_PRICE,
    CONF_ENERGY_SENSOR,
    CONF_ENERGY_PRICE_ENTITY,
    CONF_FM_DAILY,
    CONF_DRY_DAYS,
    CONF_STOCK_DAYS,
    DEFAULT_STOCK_DAYS,
    MAINT_DEFAULTS,
    PLATE_NAME_MAX,
    CONF_HUMIDITY_SENSOR,
    CONF_HUMIDITY_MAX,
    DEFAULT_FM_DAILY,
    DEFAULT_DRY_DAYS,
    DEFAULT_SHELF_SHARED,
    DEFAULT_HUMIDITY_MAX,
    FM_DAILY_HOUR,
    CONF_ENTITIES,
    CONF_LOW_THRESHOLD,
    CONF_NOTIFY_BY_KIND,
    CONF_NOTIFY_TARGETS,
    CONF_POWER_SENSOR,
    CONF_PERSISTENT,
    CONF_PRINTER_POWER,
    DEFAULT_AUTO_ASSIGN,
    DEFAULT_CHECK_PRINT,
    DEFAULT_COUNT_FAILED,
    DEFAULT_ENERGY_PRICE,
    DEFAULT_LOW_THRESHOLD,
    DEFAULT_PERSISTENT,
    DEFAULT_PRINTER_POWER,
    CONTROL_ROLES,
    DISPLAY_ROLES,
    PICTURE_ROLES,
    DOMAIN,
    DONE_STATES,
    EXT,
    FINISHES,
    MATERIAL_GROUPS,
    MATERIALS,
    PRINTING_STATES,
    ROLE_GCODE,
    ROLE_ACTIVE_TRAY,
    ROLE_COVER,
    ROLE_PROGRESS,
    ROLE_STATUS,
    ROLE_TASK,
    ROLE_WEIGHT,
    RUNNING_STATES,
    SIGNAL_UPDATE,
    STORAGE_KEY,
    STORAGE_VERSION,
    TRAY_PREFIX,
    UNASSIGNED,
)
from .discovery import ams_units, printer_model, rack_number

TAG_PREFIX = "bfo-"
TAG_ACTION = "BFO"
FM_ACTION = "BFOFM"
ACT = "BFOACT"  # buttons on phone notifications: BFOACT|assign|entry|slot|spool, BFOACT|ordered|key, BFOACT|snooze|key
SNOOZE_S = 24 * 3600
PAST_DAYS = 3  # prints this old that used a slot without a spool are offered to the spool put into it later
UNREAD = "?"  # ha-bambulab's tray type for a loaded spool it knows nothing about (yet)
UNREAD_WAIT = 300  # seconds the tray may stay like that (RFID being read, printer booting) before it is warned about
BACKUP_VERSION = 1
BACKUP_KEEP = 7
BACKUP_HOUR = 3
TAG_MAX_ACTIONS = 6
from .messages import slot_label, text

_LOGGER = logging.getLogger(__name__)

CHIP_FAILED = timedelta(hours=24)  # a failed print marks its printer's chip this long
MAX_PRINTS = 300
SLICED_EXT = (".3mf", ".gcode")  # sliced files read from the gcode_dir folder
TRACE_ROLES = (ROLE_STATUS, ROLE_WEIGHT, ROLE_PROGRESS, ROLE_TASK, ROLE_ACTIVE_TRAY, ROLE_GCODE)
TRACE_LEN = 400
# 2: spool codes contain the brand abbreviation
CODES_VERSION = 2
EVENT_PRINT_RECORDED = f"{DOMAIN}_print_recorded"
EVENT_LOW = f"{DOMAIN}_low_filament"
EVENT_NOT_ENOUGH = f"{DOMAIN}_not_enough_filament"

SPOOL_FIELDS = {
    "code": str,
    "brand": str,
    "material": str,
    "product": str,
    "color_name": str,
    "color": str,
    "finish": str,
    "colors": str,
    "net_g": float,
    "remaining_g": float,
    "tare_g": float,
    "price": float,
    "location": str,
    "low_g": float,
    "note": str,
    "dried": str,
    "estimate": bool,
    "empty": bool,
    "archived": bool,
    "weighed": str,  # date of the last weighing (stock check)
}
# a template keeps everything of a spool except its colour (shared by all printers)
TEMPLATE_FIELDS = ("brand", "material", "product", "finish", "net_g", "price", "tare_g")


def _empty_data() -> dict[str, Any]:
    return {
        "spools": {},
        "slots": {},
        "prints": [],
        "tares": {},
        "low_notified": [],
        "notices": {},
        "job": None,
        "unassigned_g": 0.0,
        "print_count": 0,
        "brands": {},
        "materials": {},
        "templates": {},
        "shop": logic.empty_shop(),  # shopping list: own items, and pieces/hidden of colours running low
        "ratings": {},  # personal ratings of filaments, by logic.rating_key
        "shelf_view": logic.empty_shelf_view(),  # filters and grouping of the shelf, used with the shared shelf option
        "codes_v": CODES_VERSION,
        "months": {},
        "days": {},
        "summary_sent": "",
        "last_job": {},
        "print_s": 0.0,  # seconds of printing in total (print hours)
        "maint": {},  # maintenance tasks, see logic.maint_status
        "maint_v": 0,  # 1: the default tasks were already created once, removed ones stay removed (1.6.6)
        "plate": "",  # id of the maintenance task (kind plate) of the build plate in the printer now
        "ams_hum": {},  # AMS unit id -> {"sensor": entity id or "" (the AMS's own), "max": number or None, "warned": bool}
        "last_pic": "",  # state of the cover image entity stored for the last print with a picture (1.7.0)
        "gcode_offer": {},  # print id -> sliced file names offered on the phone (newest 10 prints)
    }


# kept once for all printers; everything else (slots, job, prints, months …) belongs to one printer
SHARED_KEYS = ("spools", "tares", "low_notified", "brands", "materials", "templates", "codes_v", "fm_last", "fm_seen", "fm_offer", "ordered", "low_snooze", "projects", "active_project", "stock_notified", "weighed_v", "shop", "ratings", "shelf_view")


def _send_notice(
    hass: HomeAssistant, target: str, title: str, message: str, phone_data: dict | None = None,
    picture: tuple[str, str] | None = None,
) -> None:
    """Send to one notify target: a notify.<name> action, else the notify entity of that name.
    phone_data (buttons, tag) only goes to the Home Assistant app (mobile_app_* actions).
    picture = (URL path for the app, stored .webp file): only the app and the entity of a Telegram bot get it."""
    name = target.split(".", 1)[-1]
    if hass.services.has_service("notify", name):
        data: dict[str, Any] = {"title": title, "message": message}
        if (phone_data or picture) and name.startswith("mobile_app_"):
            data["data"] = {**(phone_data or {}), **({"image": picture[0]} if picture else {})}
        hass.async_create_task(hass.services.async_call("notify", name, data, blocking=False))
        return
    entity_id = f"notify.{name}"
    state = hass.states.get(entity_id)
    if state is None:
        _LOGGER.warning("Notify action or entity notify.%s not found", name)
        return
    if state.state == STATE_UNAVAILABLE:  # "unknown" only means nothing was sent yet
        _LOGGER.warning("Notify entity %s is unavailable", entity_id)
        return
    registered = er.async_get(hass).async_get(entity_id)
    if registered is not None and registered.platform == "telegram_bot":
        bot = hass.config_entries.async_get_entry(registered.config_entry_id or "")
        mode = (bot.options.get("parse_mode") if bot else None) or "markdown"
        title, message = logic.telegram_escape(title, mode), logic.telegram_escape(message, mode)
    if state.attributes.get("supported_features", 0) & NotifyEntityFeature.TITLE:
        data = {"title": title, "message": message}
    else:  # Home Assistant would silently drop the title
        data = {"message": f"{title}\n{message}"}

    async def send_text() -> None:
        await hass.services.async_call("notify", "send_message", data, target={"entity_id": entity_id}, blocking=False)

    if picture and registered is not None and registered.platform == "telegram_bot":
        hass.async_create_task(_send_photo(hass, registered, picture[1], f"{title}\n{message}", send_text))
    else:
        hass.async_create_task(send_text())


async def _send_photo(hass: HomeAssistant, registered: er.RegistryEntry, source: str, caption: str, send_text: Callable) -> None:
    """A Telegram bot entity: the picture with the text as its caption (the text on its own when it is too long for
    one, or when the picture cannot be sent)."""
    sent = False  # the text is out
    writing = None
    try:
        if hass.services.has_service("telegram_bot", "send_photo"):
            folders = list(hass.config.media_dirs.values())
            writing = hass.async_add_executor_job(pictures.share, folders, source)
            path = await asyncio.shield(writing)
            if path and hass.config.is_allowed_path(path):
                short = len(caption) <= 1024  # Telegram's limit
                data = {"file": path, **({"caption": caption} if short else {})}
                # only an answer makes a failure raise
                answer = hass.services.supports_response("telegram_bot", "send_photo") is not SupportsResponse.NONE

                async def send(to: dict) -> None:
                    result = await hass.services.async_call("telegram_bot", "send_photo", {**to, **data}, blocking=True, return_response=answer)
                    if answer and not (result or {}).get("chats"):
                        raise HomeAssistantError("The photo was not sent")

                try:
                    await send({"entity_id": [registered.entity_id]})
                except vol.Invalid:  # Home Assistant before mid 2026 wants the bot and the chat id
                    bot = hass.config_entries.async_get_entry(registered.config_entry_id)
                    chat = bot.subentries[registered.config_subentry_id].data["chat_id"]
                    await send({"config_entry_id": bot.entry_id, "target": [chat]})
                sent = short
    except Exception as err:  # noqa: BLE001 - the text must still go out
        _LOGGER.debug("Could not send the picture to %s: %s", registered.entity_id, err)
    finally:
        if writing is not None and (path := await writing):
            await hass.async_add_executor_job(pictures.remove, path)
    if not sent:
        await send_text()


class PrinterData(dict):
    """The data of one printer; the shared keys read and write the one inventory of all printers."""

    def __init__(self, shared: dict[str, Any], own: dict[str, Any] | None = None) -> None:
        super().__init__({k: v for k, v in (own or {}).items() if k not in SHARED_KEYS})
        self.shared = shared

    def own(self) -> dict[str, Any]:
        return dict(super().items())

    def __getitem__(self, key: str) -> Any:
        return self.shared[key] if key in SHARED_KEYS else super().__getitem__(key)

    def __setitem__(self, key: str, value: Any) -> None:
        if key in SHARED_KEYS:
            self.shared[key] = value
        else:
            super().__setitem__(key, value)

    def __contains__(self, key: object) -> bool:
        return key in self.shared if key in SHARED_KEYS else super().__contains__(key)

    def get(self, key: str, default: Any = None) -> Any:
        return self.shared.get(key, default) if key in SHARED_KEYS else super().get(key, default)

    def pop(self, key: str, *default: Any) -> Any:
        return self.shared.pop(key, *default) if key in SHARED_KEYS else super().pop(key, *default)

    def setdefault(self, key: str, default: Any = None) -> Any:
        return self.shared.setdefault(key, default) if key in SHARED_KEYS else super().setdefault(key, default)


def _created(entry: ConfigEntry) -> tuple:
    created = getattr(entry, "created_at", None)
    return (created.timestamp() if created else 0, entry.entry_id)


class Inventory:
    """The spools, brands and materials shared by every printer, plus what concerns all printers at once."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self.store: Store = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self.data: dict[str, Any] | None = None
        self.legacy: dict[str, Any] | None = None  # printer data stored by 0.6 and older, taken by the first printer
        self.managers: dict[str, FilamentManager] = {}
        self._lock = asyncio.Lock()
        self._unsubs: list = []

    async def async_load(self) -> None:
        async with self._lock:
            if self.data is not None:
                return
            stored = await self.store.async_load()
            base = _empty_data()
            data = {k: base[k] for k in SHARED_KEYS if k in base}
            data.setdefault("fm_last", {})
            data.setdefault("fm_seen", [])
            data.setdefault("fm_offer", [])
            data.setdefault("ordered", {})
            data.setdefault("low_snooze", {})
            if isinstance(stored, dict):
                data.update({k: v for k, v in stored.items() if k in SHARED_KEYS})
                if "codes_v" not in stored:  # stored by 0.3 or older
                    data["codes_v"] = 1
                rest = {k: v for k, v in stored.items() if k not in SHARED_KEYS}
                self.legacy = rest or None
            self._fill_defaults(data)
            self.data = data

    @staticmethod
    def _fill_defaults(data: dict[str, Any]) -> None:
        """Fields added after 1.0: old stores and backups keep loading."""
        data.setdefault("projects", {})
        data.setdefault("active_project", "")
        data.setdefault("stock_notified", "")
        data.setdefault("shelf_view", logic.empty_shelf_view())
        data["shop"] = logic.clean_shop(data.get("shop"), data.get("spools") or {})
        data["ratings"] = logic.clean_ratings(data.get("ratings"))
        if not data.get("weighed_v"):
            # baseline: spools count as weighed today, so nothing is flagged right after the update
            today = dt_util.now().date().isoformat()
            for sp in (data.get("spools") or {}).values():
                if not sp.get("weighed"):
                    sp["weighed"] = today
            data["weighed_v"] = 1
        # one spelling per brand (issue #45): the card groups by the exact string
        logic.unify_brands(
            (data.get("spools") or {}).values(),
            (data.get("templates") or {}).values(),
            list(BRANDS) + list(data.get("brands") or {}),
        )

    def save(self) -> None:
        self.store.async_delay_save(lambda: self.data, 1)

    # ---- printers

    def printers(self) -> list[FilamentManager]:
        return sorted(self.managers.values(), key=lambda m: _created(m.entry))

    def primary_id(self) -> str | None:
        entries = self.hass.config_entries.async_entries(DOMAIN)
        return min(entries, key=_created).entry_id if entries else None

    def add(self, manager: FilamentManager) -> None:
        self.managers[manager.entry.entry_id] = manager
        if not self._unsubs:
            # NFC/QR spool labels: a scan asks on the phone which slot the spool went into
            self._unsubs.append(self.hass.bus.async_listen("tag_scanned", self._on_tag))
            self._unsubs.append(self.hass.bus.async_listen("mobile_app_notification_action", self._on_tag_action))
            # optional: once a day, new spools in the Bambu Filament Manager are offered, never added on their own
            self._unsubs.append(async_track_time_change(self.hass, self._fm_daily, hour=FM_DAILY_HOUR, minute=0, second=20))
            # spools imported before 1.2 get their product name soon after start (ha-bambulab needs a moment)
            self._unsubs.append(async_call_later(self.hass, 120, self._fm_fill_later))
            # a backup file every night, the last BACKUP_KEEP are kept
            self._unsubs.append(async_track_time_change(self.hass, self._daily_backup, hour=BACKUP_HOUR, minute=30, second=0))

    def remove(self, manager: FilamentManager) -> None:
        self.managers.pop(manager.entry.entry_id, None)
        if not self.managers:
            for unsub in self._unsubs:
                unsub()
            self._unsubs.clear()

    def where(self, spool_id: str) -> tuple[FilamentManager, str] | None:
        """The printer and slot a spool is in."""
        for m in self.printers():
            slot = m.slot_of(spool_id)
            if slot:
                return m, slot
        return None

    def release(self, spool_id: str, keep: tuple[FilamentManager, str] | None = None) -> None:
        """Take a spool out of every slot of every printer (except keep)."""
        for m in self.printers():
            for slot, sid in list(m.data["slots"].items()):
                if sid == spool_id and (m, slot) != keep:
                    m._set_slot(slot, None, release=False)
                    m._save_own()

    def taken(self, skip: tuple[FilamentManager, str] | None = None) -> set[str]:
        return {sid for m in self.printers() for s, sid in m.data["slots"].items() if sid and (m, s) != skip}

    def used_spools(self) -> set[str]:
        return {p.get("spool_id") for m in self.printers() for r in m.data["prints"] for p in r.get("parts", [])}

    def changed(self, origin: FilamentManager) -> None:
        """The inventory changed: recheck the slots of every printer, warn when low, save and update."""
        for m in self.printers():
            for slot in m.slots:
                if slot in m.mismatch or slot in m.data["slots"]:
                    m._check_tray(slot, notify=False)
            m._save_own()
        origin._check_low()
        self.save()
        origin._update()

    # ---- NFC / QR labels

    def spool_for_tag(self, tag_id: Any) -> dict | None:
        tag = str(tag_id or "").strip()
        if not tag or self.data is None:
            return None
        if tag.lower().startswith(TAG_PREFIX):
            return self.data["spools"].get(tag[len(TAG_PREFIX):])
        printers = self.printers()
        return printers[0].find(tag) if printers else None

    def tag_slots(self, spool: dict) -> list[tuple[FilamentManager, str]]:
        """Slots to offer for a scanned spool: the AMS reports its material and nothing is assigned, then empty, then the rest."""
        here = self.where(spool["id"])
        base = logic.mat_base(spool.get("material"))
        out = []
        for n, m in enumerate(self.printers()):
            for i, slot in enumerate(m.slots):
                if here == (m, slot):
                    continue
                info = m.tray_info(slot) or {}
                free = not m.data["slots"].get(slot)
                same = bool(info.get("type")) and logic.mat_base(info["type"]) == base
                empty = bool(info.get("empty")) or not info.get("type")
                out.append(((not (same and free), not (free and empty), not free, n, i), m, slot))
        out.sort(key=lambda x: x[0])
        return [(m, slot) for _k, m, slot in out]

    @callback
    def _on_tag(self, event: Event) -> None:
        spool = self.spool_for_tag(event.data.get("tag_id"))
        printers = self.printers()
        if spool is None or not printers:
            return
        lang = printers[0].language
        many = len(printers) > 1
        actions = [
            {
                "action": f"{TAG_ACTION}|{spool['id']}|{slot}|{m.entry.entry_id}",
                "title": f"{m.printer_name} · {m.slot_label(slot, lang)}" if many else m.slot_label(slot, lang),
            }
            for m, slot in self.tag_slots(spool)[: TAG_MAX_ACTIONS - 1]
        ]
        if self.where(spool["id"]):
            actions.append({"action": f"{TAG_ACTION}|{spool['id']}|-", "title": text(lang, "tag_out")})
        title = text(lang, "tag_title")
        message = text(lang, "tag_body", spool=_spool_name(spool))
        data = {"title": title, "message": message, "data": {"actions": actions, "tag": f"{DOMAIN}_tag"}}
        for service in self._tag_targets(event.data.get("device_id")):
            self.hass.async_create_task(self.hass.services.async_call("notify", service, data, blocking=False))

    def _tag_targets(self, device_id: str | None) -> list[str]:
        """The phone that scanned the tag, otherwise the configured notify targets.
        Notify actions only: the question needs buttons, which notify entities do not have."""
        if device_id:
            device = dr.async_get(self.hass).async_get(device_id)
            if device is not None:
                service = "mobile_app_" + slugify(device.name_by_user or device.name or "")
                if self.hass.services.has_service("notify", service):
                    return [service]
        out: list[str] = []
        for m in self.printers():
            for target in m.options.get(CONF_NOTIFY_TARGETS, []) or []:
                service = target.split(".", 1)[-1]
                if service not in out and self.hass.services.has_service("notify", service):
                    out.append(service)
        return out

    async def _fm_fill_later(self, _now: Any = None) -> None:
        if self.data is not None and self.printers():
            self.printers()[0].fm_fill_products()

    def stale(self) -> list[dict[str, Any]]:
        """Spools not weighed for more than the set number of days (option of the first printer)."""
        printers = self.printers()
        if self.data is None or not printers:
            return []
        days = int(printers[0].options.get(CONF_STOCK_DAYS, DEFAULT_STOCK_DAYS) or 0)
        return logic.stale_spools(list(self.data["spools"].values()), dt_util.now().date(), days)

    def _stock_check(self) -> None:
        """At most once a week: remind to weigh the spools that were not weighed for a long time."""
        m = self.printers()[0]
        days = int(m.options.get(CONF_STOCK_DAYS, DEFAULT_STOCK_DAYS) or 0)
        stale = self.stale()
        if not stale:
            return
        today = dt_util.now().date()
        last = logic.days_since(self.data.get("stock_notified"), today) if self.data.get("stock_notified") else None
        if last is not None and last < 7:
            return
        self.data["stock_notified"] = today.isoformat()
        self.save()
        names = ", ".join(
            f"{r['code']} {_spool_name(self.data['spools'].get(r['id'])).split(' ', 1)[-1]}".strip() for r in stale[:5]
        )
        if len(stale) > 5:
            names += " …"
        m._notify("stock_check", text(m.language, "stock_title"), text(m.language, "stock_body", n=str(len(stale)), days=str(days), list=names))

    async def _fm_daily(self, _now: Any = None) -> None:
        printers = self.printers()
        if not printers or self.data is None:
            return
        printers[0].fm_fill_products()
        self._stock_check()
        if not printers[0].options.get(CONF_FM_DAILY, DEFAULT_FM_DAILY):
            return
        m = printers[0]
        try:
            plan = m.fm_preview()
        except ServiceValidationError:
            return
        seen = set(self.data.get("fm_seen") or [])
        fresh = [r for r in plan["add"] if r["fm_id"] not in seen]
        if not fresh:
            return
        self.data["fm_seen"] = sorted(seen | {r["fm_id"] for r in fresh})
        self.data["fm_offer"] = [r["fm_id"] for r in fresh]
        self.save()
        lang = m.language
        names = ", ".join(f"{r.get('brand') or ''} {r.get('product') or r.get('material') or ''} {r.get('color') or ''}".strip() for r in fresh[:5])
        if len(fresh) > 5:
            names += " …"
        title = text(lang, "fm_new_title")
        body = text(lang, "fm_new_body", n=str(len(fresh)), list=names)
        m.notify_action("fm_new", title, body, [{"action": f"{FM_ACTION}|add", "title": text(lang, "fm_add")}])

    async def _on_tag_action(self, event: Event) -> None:
        action = str(event.data.get("action") or "")
        if action.startswith(ACT + "|"):
            await self._on_notice_action(action)
            return
        parts = action.split("|")
        if parts == [FM_ACTION, "add"] and self.data is not None and self.printers():
            m = self.printers()[0]
            offer = list(self.data.get("fm_offer") or [])
            if offer:
                try:
                    # only what is still new: an entry matched to a spool in stock meanwhile is not added again
                    fresh = {r["fm_id"] for r in m.fm_preview()["add"]}
                    res = await m.async_fm_import([f for f in offer if f in fresh], {})
                except ServiceValidationError:
                    return
                self.data["fm_offer"] = []
                m.notify_action("fm_new", text(m.language, "fm_new_title"), text(m.language, "fm_added", n=str(res["added"])), [])
            return
        if len(parts) not in (3, 4) or parts[0] != TAG_ACTION or self.data is None:
            return
        spool = self.data["spools"].get(parts[1])
        printers = self.printers()
        if spool is None or not printers:
            return
        if parts[2] == "-":
            here = self.where(spool["id"])
            if here:
                m, slot = here
                m._set_slot(slot, None)
                m._after_inventory_change()
            return
        m = self.managers.get(parts[3]) if len(parts) == 4 else printers[0]
        if m is None or parts[2] not in m.slots:
            return
        await m.async_assign(parts[2], spool["id"])


    async def _on_notice_action(self, action: str) -> None:
        """Buttons of the low stock and unknown spool notifications."""
        printers = self.printers()
        if self.data is None or not printers:
            return
        parts = action.split("|", 2)
        if len(parts) < 3:
            return
        kind, rest = parts[1], parts[2]
        if kind == "assign":
            entry_id, slot, spool_id = (rest.split("|") + ["", "", ""])[:3]
            m = self.managers.get(entry_id)
            if m is None or slot not in m.slots or spool_id not in self.data["spools"]:
                return
            await m.async_assign(slot, spool_id)
            m._dismiss(f"slot_{slot}")
        elif kind == "new":
            entry_id, slot = (rest.split("|") + ["", ""])[:2]
            m = self.managers.get(entry_id)
            if m is None or slot not in m.slots:
                return
            try:
                await m.async_add_from_slot(slot, None, None)
            except ServiceValidationError:
                return
            m._dismiss(f"slot_{slot}")
        elif kind == "past":
            entry_id, slot, spool_id = (rest.split("|") + ["", "", ""])[:3]
            m = self.managers.get(entry_id)
            if m is None or spool_id not in self.data["spools"]:
                return
            await m.async_assign_past(slot, spool_id)
        elif kind == "maint":
            entry_id, task_id = (rest.split("|") + ["", ""])[:2]
            m = self.managers.get(entry_id)
            if m is None or task_id not in m.data["maint"]:
                return
            await m.async_maint_done(task_id)
        elif kind == "file":
            entry_id, print_id, i = (rest.split("|") + ["", "", ""])[:3]
            m = self.managers.get(entry_id)
            names = (m.data.get("gcode_offer") or {}).get(print_id) if m else None
            if not names or not i.isdigit() or int(i) >= len(names):
                return
            try:
                await m.async_print_from_file(print_id, names[int(i)])
            except ServiceValidationError:
                return
        elif kind == "ordered":
            self.set_ordered(rest, True)
        elif kind == "snooze":
            self.data.setdefault("low_snooze", {})[rest] = time.time() + SNOOZE_S
            self.save()

    def set_ordered(self, key: str, ordered: bool) -> None:
        """Mark a colour running low as ordered (the card shows it); it is forgotten once the colour has enough again."""
        marks = self.data.setdefault("ordered", {})
        if ordered:
            marks[key] = dt_util.now().date().isoformat()
            self.data.setdefault("low_snooze", {}).pop(key, None)
        else:
            marks.pop(key, None)
        self._shop_changed()

    # ---- shared shelf view

    @property
    def shelf_shared(self) -> bool:
        """The option of the first printer: the shelf is one for all printers."""
        primary = self.primary_id()
        entry = self.hass.config_entries.async_get_entry(primary) if primary else None
        return bool(entry and entry.options.get(CONF_SHELF_SHARED, DEFAULT_SHELF_SHARED))

    def shelf_view(self) -> dict[str, str]:
        return logic.clean_shelf_view(self.data.get("shelf_view"), self.data["spools"].values())

    def tidy_shelf_view(self) -> None:
        """A value whose last spool is gone is stored as "all", so it does not come back with a later spool."""
        if self.shelf_shared and (view := self.shelf_view()) != self.data.get("shelf_view"):
            self.data["shelf_view"] = view
            self.save()

    @callback
    def set_shelf_view(self, **changes: str) -> None:
        """Change the given filters or the grouping and tell every card and select entity."""
        self.data["shelf_view"] = logic.clean_shelf_view({**self.shelf_view(), **changes}, self.data["spools"].values())
        self.save()
        self.printers()[0]._update()

    # ---- shopping list

    def _shop_changed(self) -> None:
        self.save()
        for m in self.printers():
            m._update()

    def _shop_item(self, ident: str) -> dict[str, Any]:
        item = next((i for i in self.data["shop"]["items"] if i["id"] == ident), None)
        if item is None:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="shop_item_not_found")
        return item

    def save_shopping_item(self, fields: dict[str, Any]) -> dict[str, Any]:
        """Add an item, or change the given fields of one (`id`). The same thing is not listed twice:
        a new one raises the pieces of the item already there, a changed one is joined with its twin.
        A refused call changes nothing."""
        items = self.data["shop"]["items"]
        old = self._shop_item(fields["id"]) if fields.get("id") else None
        changes: dict[str, Any] = {}
        if old is None or "name" in fields:
            name = logic.shop_name(fields.get("name"))
            if not name:
                raise ServiceValidationError(translation_domain=DOMAIN, translation_key="shop_item_name")
            changes["name"] = name
        if "qty" in fields:
            changes["qty"] = fields["qty"]
        if "like" in fields:
            changes["like"] = self.printers()[0]._require(fields["like"])["id"] if fields["like"] else None
        if "ordered" in fields:
            changes["ordered"] = ((old or {}).get("ordered") or dt_util.now().date().isoformat()) if fields["ordered"] else None
        if old is None:
            new = {"id": uuid.uuid4().hex[:8], "qty": 1, "like": None, "ordered": None, **changes}
            old = next((i for i in items if logic.shop_fits(i, new)), None)
            if old is not None:
                old["qty"] += new["qty"]
            elif len(items) >= logic.SHOP_MAX_ITEMS:
                raise ServiceValidationError(
                    translation_domain=DOMAIN, translation_key="shop_full", translation_placeholders={"max": str(logic.SHOP_MAX_ITEMS)}
                )
            else:
                old = new
                items.append(old)
        else:
            key = logic.shop_key(old)
            old.update(changes)
            if logic.shop_key(old) != key:  # changing only the pieces joins nothing
                self._join_shop_item(old)
        self._shop_changed()
        return dict(old)

    def _join_shop_item(self, item: dict[str, Any]) -> None:
        """Take the same things into `item`, which moves to the place of the first of them."""
        items = self.data["shop"]["items"]
        place = items.index(item)
        for other in [i for i in items if i is not item]:
            if logic.shop_fits(item, other):
                item["qty"] += other["qty"]
                place = min(place, items.index(other))
                items.remove(other)
        items.remove(item)
        items.insert(place, item)

    def remove_shopping_item(self, ident: str) -> None:
        self.data["shop"]["items"].remove(self._shop_item(ident))
        self._shop_changed()

    def set_shopping_line(self, key: str, qty: int | None = None, hidden: bool | None = None) -> None:
        """Pieces to buy of, or hiding, a colour running low. Nothing is stored for a colour that is not low."""
        shop = self.data["shop"]
        low = any(g["key"] == key for m in self.printers() for g in m.low())
        if hidden and not low:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="shop_line_not_low")
        if qty is not None and low:
            if qty > 1:
                shop["qty"][key] = qty
            else:
                shop["qty"].pop(key, None)
        if hidden is not None:
            shop["hidden"] = [k for k in shop["hidden"] if k != key] + ([key] if hidden else [])
        self._shop_changed()

    def forget_spool(self, spool_id: str) -> None:
        """A spool is deleted for good: shopping list items bought like it keep only their name."""
        shop = self.data["shop"]
        for item in shop["items"]:
            if item["like"] == spool_id:
                item["like"] = None
        shop["items"] = logic.merge_shop_items(shop["items"])  # they can be the same thing now


    # ---- filament ratings

    def rate_filament(self, ident: str, fields: dict[str, Any]) -> dict[str, Any] | None:
        """Rate the filament of a spool: only the given fields change, 0, None or "" clears one."""
        key = logic.rating_key(self.printers()[0]._require(ident))
        ratings = self.data["ratings"]
        rating = logic.clean_rating({**ratings.get(key, {}), **fields, "updated": dt_util.now().date().isoformat()})
        if rating:
            ratings[key] = rating
        else:
            ratings.pop(key, None)
        self._shop_changed()
        return dict(rating) or None

    def follow_rating(self, before: dict[str, Any], spool: dict[str, Any], copy: bool = False) -> None:
        """A spool was changed. Its rating moves with it when no other spool (archived ones too) is that
        filament any more, so correcting a name keeps the rating; `copy` takes a copy along otherwise.
        A rating already there is never replaced."""
        old, new = logic.rating_key(before), logic.rating_key(spool)
        ratings = self.data["ratings"]
        if old == new or old not in ratings or new in ratings:
            return
        if not any(s["id"] != spool["id"] and logic.rating_key(s) == old for s in self.data["spools"].values()):
            ratings[new] = ratings.pop(old)
        elif copy:
            ratings[new] = dict(ratings[old])

    # ---- backup and restore

    def backup(self) -> dict[str, Any]:
        """Everything the integration keeps: the inventory and, per printer, slots, prints and monthly totals."""
        assert self.data is not None
        return {
            "format": logic.BACKUP_FORMAT,
            "version": BACKUP_VERSION,
            "created": dt_util.now().isoformat(timespec="seconds"),
            "inventory": deepcopy({k: v for k, v in self.data.items() if k != "low_snooze"}),
            "printers": [
                {"entry_id": m.entry.entry_id, "name": m.printer_name, "data": deepcopy({k: v for k, v in m.data.own().items() if k != "job"})}
                for m in self.printers()
            ],
        }

    def backup_dir(self) -> str:
        return self.hass.config.path(DOMAIN, "backups")

    async def async_backup_file(self, prefix: str = "backup") -> str:
        """Write a backup to config/bambu_filament_organiser/backups; daily ones keep the last BACKUP_KEEP."""
        data = self.backup()
        folder = self.backup_dir()
        stamp = dt_util.now().strftime("%Y-%m-%d" if prefix == "backup" else "%Y-%m-%d-%H%M%S")
        path = os.path.join(folder, f"{prefix}-{stamp}.json")

        def write() -> None:
            os.makedirs(folder, exist_ok=True)
            tmp = path + ".tmp"
            with open(tmp, "w", encoding="utf-8") as fh:
                json.dump(data, fh, ensure_ascii=False, indent=1)
            os.replace(tmp, path)
            if prefix == "backup":
                old = sorted(f for f in os.listdir(folder) if f.startswith("backup-") and f.endswith(".json"))
                for name in old[:-BACKUP_KEEP]:
                    os.remove(os.path.join(folder, name))

        await self.hass.async_add_executor_job(write)
        return path

    async def _daily_backup(self, _now: Any = None) -> None:
        if self.data is None or not self.printers():
            return
        try:
            await self.async_backup_file()
        except OSError as err:
            _LOGGER.warning("Daily backup failed: %s", err)

    async def async_restore(self, backup: dict[str, Any]) -> dict[str, Any]:
        """Replace the inventory (and the matching printers' slots, prints, months) with a backup.
        What is there now is saved first as before-restore-….json, so a wrong file can be undone."""
        err = logic.backup_error(backup)
        if err or self.data is None:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="bad_backup")
        printers = self.printers()
        before = await self.async_backup_file("before-restore")
        base = _empty_data()
        inv = {k: base[k] for k in SHARED_KEYS if k in base}
        inv.update({"fm_last": {}, "fm_seen": [], "fm_offer": [], "ordered": {}, "low_snooze": {}})
        inv.update({k: deepcopy(v) for k, v in backup["inventory"].items() if k in SHARED_KEYS})
        if "codes_v" not in backup["inventory"]:
            inv["codes_v"] = CODES_VERSION
        self._fill_defaults(inv)
        # in place: every printer's PrinterData points to this dict
        self.data.clear()
        self.data.update(inv)
        saved = backup.get("printers") or []
        mapping = logic.map_backup_printers(saved, [(m.entry.entry_id, m.printer_name) for m in printers])
        restored = 0
        for m in printers:
            own = m.data.own()
            if m.entry.entry_id in mapping:
                fresh = _empty_data()
                fresh.update({k: deepcopy(v) for k, v in (saved[mapping[m.entry.entry_id]].get("data") or {}).items() if k not in SHARED_KEYS})
                # a print running now stays as it is
                fresh["job"] = own.get("job")
                m._fill_own(fresh, "print_s" in (saved[mapping[m.entry.entry_id]].get("data") or {}))
                fresh["slots"] = {k: v for k, v in (fresh.get("slots") or {}).items() if k in m.slots}
                own = fresh
                restored += 1
            m.data = PrinterData(self.data, own)
            for slot, spool_id in list(m.data["slots"].items()):
                if spool_id and spool_id not in self.data["spools"]:
                    m.data["slots"][slot] = None
            m.mismatch = {}
            for slot in list(m._unread):
                m._cancel_unread(slot)
            for slot in m.slots:
                m._check_tray(slot, notify=False)
            m._watch_humidity()
            m._save_own()
        self.save()
        for m in printers:
            # backups hold no pictures: keep the flags and files only where both are there
            await m._sync_pictures()
            m._update()
        return {"spools": len(self.data["spools"]), "printers": restored, "before": before}


def get_inventory(hass: HomeAssistant) -> Inventory:
    data = hass.data.setdefault(DOMAIN, {})
    if "inventory" not in data:
        data["inventory"] = Inventory(hass)
    return data["inventory"]


def _usable(state: State | None) -> bool:
    return state is not None and state.state not in (STATE_UNAVAILABLE, STATE_UNKNOWN)


def _take(spool: dict, part: dict) -> None:
    """Subtract a part's grams. A spool cannot go below zero: remember what it really gave (1.6.6)."""
    before = logic.num(spool.get("remaining_g")) or 0.0
    spool["remaining_g"] = round(max(0.0, before - part["grams"]), 1)
    if before < part["grams"]:
        part["taken"] = round(before - spool["remaining_g"], 2)


def _give_back(spool: dict, part: dict) -> None:
    taken = logic.num(part.get("taken"))
    spool["remaining_g"] = round((logic.num(spool.get("remaining_g")) or 0.0) + (part["grams"] if taken is None else taken), 1)


class FilamentManager:
    """Holds the inventory and turns printer events into grams per spool."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        self.hass = hass
        self.entry = entry
        self.inv = get_inventory(hass)
        self._store: Store = Store(hass, STORAGE_VERSION, f"{STORAGE_KEY}.{entry.entry_id}")
        self.data: PrinterData = PrinterData({}, _empty_data())
        self.mismatch: dict[str, dict] = {}
        self._unread: dict[str, Callable[[], None]] = {}  # slot -> cancel of the wait for an unread tray
        self._unsubs: list = []
        self._unsub_hum: Callable[[], None] | None = None  # humidity sensors, renewed when the settings change
        entities: dict[str, str] = dict(entry.data.get(CONF_ENTITIES, {}))
        shown = (*DISPLAY_ROLES, *PICTURE_ROLES, *CONTROL_ROLES)  # for the cards, never watched
        self.display = {k: v for k, v in entities.items() if k in shown and v}
        self.alerts = {k: v for k, v in entities.items() if k in ALERT_ROLES and v}  # for the pause and error notices only
        self.entities = {
            k: v for k, v in entities.items() if not k.startswith(TRAY_PREFIX) and k not in (*shown, *ALERT_ROLES) and v
        }
        self._alert_wait: Callable[[], None] | None = None  # cancel of the waiting pause / error check
        self._failed_wait: Callable[[], None] | None = None  # the same for a print that just failed
        self._failed: dict[str, Any] | None = None  # that print, kept apart: a new job may start meanwhile
        self._starting: dict[str, Any] | None = None  # the job whose "print started" is waiting for its data
        self._start_wait: Callable[[], None] | None = None  # cancel of that wait
        self.trays: dict[str, str] = {
            k[len(TRAY_PREFIX):]: v for k, v in entities.items() if k.startswith(TRAY_PREFIX) and v
        }
        self.rack: int | None = None  # AMS number of a rack AMS (AMS 3H, AMS 3P), set on setup
        self.model = ""  # printer model for the printer card ("" = unknown), set on setup
        self.units: list[dict] = []  # AMS units with type, slots and humidity sensor, set on setup
        self._infos: dict[str, tuple[float, dict]] = {}  # file name -> (mtime, logic.read_sliced result), newest 20 files
        self._files: list[str] = []  # .3mf and .gcode files in the gcode folder, newest first (refreshed by _refresh_files)
        self._files_at = 0.0
        # events are handled one by one: closing a print awaits, and must not close or start a print twice (1.6.6)
        self._lock = asyncio.Lock()
        self._pic_lock = asyncio.Lock()  # one file operation on the print pictures at a time, in order
        self._pic_busy = False  # the running print's picture is being fetched
        self._plan: dict[str, Any] | None = None  # planned pauses of the running print, from its G-code (memory only)
        self._plan_busy = False  # its file is being looked for
        self._chip_sent: dict[str, Any] | None = None  # state of the printer chip when the cards were last told
        self.trace: deque[dict[str, Any]] = deque(maxlen=TRACE_LEN)  # last printer events, memory only (diagnostics)

    # ------------------------------------------------------------ setup

    @property
    def options(self) -> dict[str, Any]:
        return self.entry.options

    @property
    def threshold(self) -> float:
        return float(self.options.get(CONF_LOW_THRESHOLD, DEFAULT_LOW_THRESHOLD))

    @property
    def language(self) -> str:
        return self.hass.config.language or "en"

    @property
    def printer_name(self) -> str:
        """Name shown on the card, never a serial number: a renamed entry title, the stored name, the device name, its model."""
        name = str(self.entry.data.get("printer_name") or "").strip()
        custom = logic.custom_title(self.entry.title, name, NAME)
        if custom:
            return custom
        if name and not logic.looks_like_serial(name, self.entry.unique_id):
            return name
        ent_reg, dev_reg = er.async_get(self.hass), dr.async_get(self.hass)
        for entity_id in self.entities.values():
            entry = ent_reg.async_get(entity_id) if entity_id else None
            device = dev_reg.async_get(entry.device_id) if entry and entry.device_id else None
            if device is None:
                continue
            if device.name_by_user:
                return device.name_by_user
            if device.model:
                maker = device.manufacturer or "Bambu Lab"
                return device.model if device.model.startswith(maker) else f"{maker} {device.model}"
        return name or "Bambu Lab"

    @property
    def currency(self) -> str:
        return self.hass.config.currency or "EUR"

    @property
    def energy_price(self) -> float:
        return float(self.options.get(CONF_ENERGY_PRICE, DEFAULT_ENERGY_PRICE) or 0)

    def price_now(self) -> tuple[float, str]:
        """Electricity price per kWh now: from the price entity when it has a number, else the fixed price."""
        entity_id = self.options.get(CONF_ENERGY_PRICE_ENTITY)
        state = self.hass.states.get(entity_id) if entity_id else None
        if _usable(state):
            price = logic.to_per_kwh(state.state, state.attributes.get("unit_of_measurement"))
            if price is not None:
                return price, "entity"
        return self.energy_price, "fixed"

    def _energy_tick(self) -> None:
        """One slice of the running print: the energy since the last slice at the price of this moment."""
        job = self.data["job"]
        if job is None:
            return
        now = time.time()
        price, src = self.price_now()
        reading = self._energy_reading()
        if "e_t" not in job:  # a print started before 0.9: begin summing now
            job.update({"e_t": now, "e_last": reading, "e_kwh": 0.0, "e_cost": 0.0})
            return
        kwh = 0.0
        if self.has_meter:
            last = job.get("e_last")
            if reading is not None:
                if last is not None and reading >= last:
                    kwh = reading - last
                job["e_last"] = reading
        else:
            kwh = max(0.0, now - (job.get("e_t") or now)) / 3600 * max(0.0, self.printer_power) / 1000
        job["e_t"] = now
        if kwh > 0:
            logic.price_slice(kwh, price, job)
            job["e_src"] = "entity" if src == "entity" or job.get("e_src") == "entity" else "fixed"

    @callback
    def _on_minute(self, _now: Any) -> None:
        snooze = self.data.get("low_snooze") or {}
        if snooze and min(snooze.values()) <= time.time():
            self._check_low()
            self.inv.save()
        self._check_summary()
        if self.gcode_dir and time.time() - self._files_at >= 55:
            self.hass.async_create_task(self._refresh_files())
        self._want_picture()
        job = self.data["job"]
        # after a gap (printer offline, restart) this may be another print by now: no time or energy for this one
        # until that is known; the next tick of the same print catches the energy up (1.6.6)
        if job is None or job.get("gap"):
            return
        self._want_plan()
        self._check_soon()
        if self._printing():
            job["seen"] = time.time()
        self._energy_tick()
        self._ticks = getattr(self, "_ticks", 0) + 1
        if self._ticks % 5 == 0:
            self._save_own()

    @property
    def printer_power(self) -> float:
        return float(self.options.get(CONF_PRINTER_POWER, DEFAULT_PRINTER_POWER) or 0)

    @property
    def has_meter(self) -> bool:
        """The energy of a print is measured (energy meter or power sensor), not estimated from the average power."""
        return bool(self.options.get(CONF_ENERGY_SENSOR) or self.options.get(CONF_POWER_SENSOR))

    def _energy_reading(self) -> float | None:
        """Energy meter of the printer's plug in kWh, else the power sensor added up to kWh, when one is set."""
        entity_id = self.options.get(CONF_ENERGY_SENSOR)
        if not entity_id and self.options.get(CONF_POWER_SENSOR):
            return self._power_step()
        state = self.hass.states.get(entity_id) if entity_id else None
        if not _usable(state):
            return None
        return logic.to_kwh(state.state, state.attributes.get("unit_of_measurement"))

    @callback
    def _on_power(self, _event: Event) -> None:
        self._power_step()

    def _power_step(self) -> float | None:
        """Add up the power sensor (W) to a kWh counter of our own and return it.

        Called when the power changes, every minute of a print and for every reading. The last power counts
        until now; a gap of more than 15 minutes (Home Assistant was off) is not counted.
        """
        entity_id = self.options.get(CONF_POWER_SENSOR)
        if not entity_id:
            return None
        acc = self.data.setdefault("power", {"kwh": 0.0, "t": None, "w": 0.0})
        now = time.time()
        acc["kwh"] = logic.integrate_power(acc.get("kwh") or 0.0, acc.get("w") or 0.0, acc.get("t"), now)
        state = self.hass.states.get(entity_id)
        acc["w"] = logic.to_watts(state.state, state.attributes.get("unit_of_measurement")) if _usable(state) else 0.0
        acc["t"] = now
        return acc["kwh"]

    def _remaining_hours(self) -> float | None:
        entity_id = self.display.get("remaining_time")
        state = self.hass.states.get(entity_id) if entity_id else None
        if not _usable(state):
            return None
        return logic.to_hours(state.state, state.attributes.get("unit_of_measurement"))

    def _cost(self, material: float, kwh: float, source: str, guessed: bool, used: float | None = None, job: dict | None = None) -> dict[str, Any]:
        price, psrc = self.price_now()
        energy, avg = logic.energy_cost(kwh if used is None else used, kwh, job or {}, price)
        if job and job.get("e_src"):
            psrc = job["e_src"]
        return {
            "material": round(material, 2),
            "energy": round(energy, 2),
            "kwh": round(kwh, 3),
            "total": round(material + energy, 2),
            "energy_source": source,
            "energy_price_avg": round(avg, 4),
            "energy_price_source": psrc,
            "price_guessed": guessed,
            "currency": self.currency,
        }

    def job_cost(self) -> dict[str, Any] | None:
        """Expected cost of the running print: all its filament plus the energy until it ends."""
        job = self.data["job"]
        if job is None:
            return None
        split = logic.split_print(job.get("total"), job.get("weights") or {}, job.get("mapping"), job.get("active"), 1.0, self.trays, self.rack, job.get("seg"))
        pairs = [(None if slot == UNASSIGNED else self.spool_in_slot(slot), g) for slot, g in split.items()]
        material, guessed, _each = logic.material_cost(pairs, self.spools())
        used, kwh, source = logic.energy_use(
            job.get("started") or time.time(),
            time.time(),
            self.printer_power,
            job.get("energy_start"),
            self._energy_reading(),
            self._remaining_hours(),
        )
        return self._cost(material, kwh, source, guessed, used, job)

    @property
    def slots(self) -> list[str]:
        """Slots in display order: AMS 1 trays, other AMS units, external spools."""
        def order(s: str) -> tuple:
            if s.startswith(EXT):
                return (9, s)
            if "-" in s:
                a, t = s.split("-", 1)
                return (int(a), int(t))
            return (1, int(s)) if s.isdigit() else (8, s)

        return sorted(self.trays, key=order)

    @property
    def multi_ams(self) -> bool:
        """More than one AMS unit: first AMS slots are then labelled "AMS 1 · Slot n"."""
        return any("-" in s or s.startswith("ht") for s in self.trays)

    def slot_label(self, slot: str, lang: str | None = None) -> str:
        return slot_label(self.language if lang is None else lang, slot, multi=self.multi_ams)

    @property
    def is_primary(self) -> bool:
        """The first printer set up: it keeps the entity ids without a printer name and the inventory sensors."""
        return self.inv.primary_id() in (None, self.entry.entry_id)

    @property
    def prefix(self) -> str:
        """Printer name put into the entity ids of the second and later printers."""
        return "" if self.is_primary else slugify(self.printer_name) or self.entry.entry_id[:6]

    async def async_load(self) -> None:
        await self.inv.async_load()
        assert self.inv.data is not None
        stored = await self._store.async_load()
        migrated = False
        if not isinstance(stored, dict) and self.inv.legacy is not None:
            # 0.6 and older kept everything in one file: this printer takes the slots, job and prints
            stored, self.inv.legacy, migrated = self.inv.legacy, None, True
        data = _empty_data()
        if isinstance(stored, dict):
            data.update({k: v for k, v in stored.items() if k not in SHARED_KEYS})
        self._fill_own(data, isinstance(stored, dict) and "print_s" in stored)
        self.data = PrinterData(self.inv.data, data)
        self.inv.add(self)
        if self.data["codes_v"] < CODES_VERSION:
            self._migrate_codes()
        if migrated:
            self._save()
        if isinstance(stored, dict) and "months" not in stored:  # monthly totals came in 0.5
            for record in self.data["prints"]:
                if not record.get("reverted") and record.get("ended"):
                    logic.add_to_month(self.data["months"], self._month(record["ended"]), record)
            self.data["stats_v"] = 1

    def _fill_own(self, data: dict[str, Any], had_hours: bool) -> None:
        """Print hours (summed from the recorded prints when this printer's store has none yet) and the default maintenance tasks."""
        if not had_hours:
            data["print_s"] = round(
                sum(
                    max(0.0, (r.get("ended") or 0) - (r.get("started") or r.get("ended") or 0))
                    for r in data.get("prints") or []
                    if not r.get("reverted") and r.get("started") and r.get("ended")
                ),
                1,
            )
        if not data.get("maint_v"):  # only once (1.6.6): tasks the user removed must not come back
            if not data.get("maint"):
                hours = round((data.get("print_s") or 0.0) / 3600, 1)
                data["maint"] = {
                    kind: {"id": kind, "kind": kind, "name": "", "every_h": float(every), "last_h": hours, "last_at": ""}
                    for kind, every in MAINT_DEFAULTS.items()
                }
            data["maint_v"] = 1
        plates = [t for t in (data.get("maint") or {}).values() if t.get("kind") == "plate"]
        for plate in plates:  # plates from before they had their own hours: the printer's, so nothing becomes due or resets
            plate.setdefault("print_s", data.get("print_s") or 0.0)
        ids = [t["id"] for t in plates]
        if data.get("plate") not in ids:
            data["plate"] = ids[0] if ids else ""

    @staticmethod
    def _month(ts: float | None = None) -> str:
        when = dt_util.utc_from_timestamp(ts) if ts else dt_util.utcnow()
        return dt_util.as_local(when).strftime("%Y-%m")

    @staticmethod
    def _day(ts: float | None = None) -> str:
        when = dt_util.utc_from_timestamp(ts) if ts else dt_util.utcnow()
        return dt_util.as_local(when).strftime("%Y-%m-%d")

    def _stat_add(self, rec: dict, sign: int = 1) -> None:
        """One print in (sign 1) or out of (-1) the monthly and daily totals."""
        if rec.get("ended"):
            logic.add_to_month(self.data["months"], self._month(rec["ended"]), rec, sign)
            logic.add_to_day(self.data["days"], self._day(rec["ended"]), rec, sign)

    def stats(self) -> list[dict[str, Any]]:
        """Monthly and daily totals of every printer, for the statistics (per material, brand, colour, printer, week, month, year)."""
        return [{"printer": m.printer_name, "entry_id": m.entry.entry_id, "months": m.data["months"], "days": m.data["days"]} for m in self.inv.printers()]

    def period_stats(self, period: str) -> dict[str, Any]:
        """Totals of this week (from Monday), month or year in local time, for the sensors."""
        today = dt_util.now().date()
        if period == "week":
            first = today - timedelta(days=today.weekday())
            return logic.sum_days(self.data["days"], first.isoformat(), today.isoformat())
        if period == "year":
            return logic.sum_days(self.data["months"], f"{today.year}-01", f"{today.year}-12")
        key = today.strftime("%Y-%m")
        return logic.sum_days(self.data["months"], key, key)

    def _check_summary(self) -> None:
        """Once a month, from the 1st at 09:00: notify about the month before. Remembered even when the type is off."""
        now = dt_util.now()
        if now.day == 1 and now.hour < 9:
            return
        prev = (now.replace(day=1) - timedelta(days=1)).strftime("%Y-%m")
        if (self.data.get("summary_sent") or "") >= prev:
            return
        self.data["summary_sent"] = prev
        self._save_own()
        m = self.data["months"].get(prev)
        if not m or not m.get("prints") or not self.notify_on("month_summary"):
            return
        t = logic.sum_days({prev: m}, prev, prev)
        money = lambda v: f"{t[v]:.2f} {self.currency}"  # noqa: E731
        lang = self.language
        self._notify(
            "month_summary",
            text(lang, "month_summary_title", month=prev),
            text(
                lang,
                "month_summary_body",
                month=prev,
                prints=t["prints"],
                grams=_g(t["grams"]),
                cost=money("cost"),
                material=money("material"),
                energy=money("energy"),
                rate=round(100 * t["ok"] / t["prints"]),
                failed=t["failed"],
                cancelled=t["cancelled"],
                waste_g=_g(t["waste_g"]),
                waste_cost=money("waste_cost"),
            ),
        )

    def month_stats(self, count: int = 12) -> list[dict[str, Any]]:
        """Monthly filament use and cost, newest first, the current month always included."""
        months = dict(self.data["months"])
        months.setdefault(self._month(), {"grams": 0.0, "prints": 0, "cost": 0.0, "material": 0.0, "energy": 0.0, "kwh": 0.0})
        return [{"month": k, **months[k]} for k in sorted(months, reverse=True)[:count]]

    def _migrate_codes(self) -> None:
        """Codes made by 0.3 and older get the brand: 'A-CIE' -> 'A-CIE-ALZ'. Old codes keep working."""
        renamed: dict[str, str] = {}
        for spool, code in logic.migrate_codes(list(self.data["spools"].values()), self.data["brands"]):
            old = spool["code"]
            spool["old_codes"] = [c for c in spool.get("old_codes", []) if c != old] + [old]
            spool["code"] = code
            renamed[spool["id"]] = code
        for record in self.data["prints"]:
            for part in record.get("parts", []):
                if part.get("spool_id") in renamed:
                    part["code"] = renamed[part["spool_id"]]
        self.data["codes_v"] = CODES_VERSION
        if renamed:
            _LOGGER.info("Added the brand to %s spool codes", len(renamed))
        self._save()

    async def async_start(self) -> None:
        self.rack = rack_number(self.hass, self.trays)
        bambu_id = self.entry.data.get(CONF_BAMBU_ENTRY)
        bambu = self.hass.config_entries.async_get_entry(bambu_id) if bambu_id else None
        self.model = printer_model(self.hass, bambu_id, bambu.data.get("serial") if bambu else None)
        self.units = ams_units(self.hass, self.slots, self.trays, self.model)
        if self.gcode_dir:
            self.hass.async_create_task(self._refresh_files())
        watched = [e for e in self.entities.values() if e] + list(self.trays.values())
        self._unsubs.append(async_track_state_change_event(self.hass, watched, self._on_change))
        gcode_entity = self.display.get(ROLE_GCODE)
        if gcode_entity:  # not needed to count, only for the trace
            self._unsubs.append(async_track_state_change_event(self.hass, [gcode_entity], self._trace_change))
        # a new month starts the monthly sensors from zero; a new day may need a drying reminder
        self._unsubs.append(async_track_time_change(self.hass, self._on_midnight, hour=0, minute=0, second=5))
        # the energy of a running print is summed minute by minute at the price of that minute
        self._unsubs.append(async_track_time_interval(self.hass, self._on_minute, timedelta(minutes=1)))
        self._watch_humidity()
        power = self.options.get(CONF_POWER_SENSOR)
        if power:
            self._power_step()
            self._unsubs.append(async_track_state_change_event(self.hass, [power], self._on_power))
        if not self.data.get("stats_v"):
            logic.backfill_breakdown(self.data["months"], self.data["prints"], self.data["spools"], self._month)
            self.data["stats_v"] = 1
            self._save_own()
        if (self.data.get("stats_v") or 0) < 2:  # 1.5: outcomes, waste, colours, top prints and days
            logic.backfill_outcomes(self.data["months"], self.data["days"], self.data["prints"], self.data["spools"], self._month, self._day)
            self.data["stats_v"] = 2
            self._save_own()
        if remaining := self.display.get("remaining_time"):  # when a planned pause is near
            self._unsubs.append(async_track_state_change_event(self.hass, [remaining], self._on_remaining))
        if print_error := self.alerts.get("print_error"):
            self._unsubs.append(async_track_state_change_event(self.hass, [print_error], self._on_print_error))
        await self._sync_pictures()
        cover = self.display.get(ROLE_COVER)
        if cover:
            self._unsubs.append(async_track_state_change_event(self.hass, [cover], self._on_cover))
        # catch up with what happened while Home Assistant was off
        async with self._lock:
            if self.data["job"] is not None:
                self.data["job"]["gap"] = True  # it may have ended, or another print may run by now (1.6.6)
            status = self.hass.states.get(self.entities.get(ROLE_STATUS, ""))
            if _usable(status) and not await self._close_gap():
                state = status.state.lower()
                if state in RUNNING_STATES and self.data["job"] is None:
                    self._start_job()
                elif state in DONE_STATES and self.data["job"] is not None:
                    await self._finish_job(state)
                elif state == "idle" and self.data["job"] is not None:
                    await self._finish_job(late=True)
                if (job := self.data["job"]) is not None:
                    if state == "running":
                        self._alert_over(job)
                    elif state == "pause" or self._print_error()[0]:
                        self._wait_alert()
        for slot in self.slots:
            self._check_tray(slot, notify=False)
        self._update()

    @callback
    def _on_midnight(self, _now: Any) -> None:
        self._check_dry()
        self._update()

    def dry_due(self) -> list[tuple[str, dict, int]]:
        """Spools in this printer's slots that were dried at least the set number of days ago: (slot, spool, days)."""
        limit = int(self.options.get(CONF_DRY_DAYS, DEFAULT_DRY_DAYS) or 0)
        if limit <= 0:
            return []
        today = dt_util.now().date()
        out = []
        for slot in self.slots:
            sp = self.spool_in_slot(slot)
            days = logic.days_since(sp.get("dried"), today) if sp and sp.get("dried") else None
            if days is not None and days >= limit:
                out.append((slot, sp, days))
        return out

    def _check_dry(self) -> None:
        """One reminder per drying: when a spool in the AMS was dried too long ago."""
        due = [(slot, sp, d) for slot, sp, d in self.dry_due() if sp.get("dry_note") != sp.get("dried")]
        if not due:
            return
        lines = [text(self.language, "dry_line", slot=self.slot_label(slot), spool=_spool_name(sp), days=str(d)) for slot, sp, d in due]
        for _slot, sp, _d in due:
            sp["dry_note"] = sp.get("dried")
        self._save()
        self._notify("dry", text(self.language, "dry_title"), "\n".join(lines))

    def humidity(self) -> dict[str, Any] | None:
        entity_id = self.options.get(CONF_HUMIDITY_SENSOR)
        state = self.hass.states.get(entity_id) if entity_id else None
        if not _usable(state):
            return None
        value = logic.num(state.state)
        if value is None:
            return None
        limit = float(self.options.get(CONF_HUMIDITY_MAX, DEFAULT_HUMIDITY_MAX) or DEFAULT_HUMIDITY_MAX)
        return {"value": round(value, 1), "max": limit, "high": value > limit}

    def ams_humidity(self) -> dict[str, dict[str, Any]]:
        """Humidity of every AMS unit: its effective sensor (the chosen one, else the AMS's own) and limit."""
        default = float(self.options.get(CONF_HUMIDITY_MAX, DEFAULT_HUMIDITY_MAX) or DEFAULT_HUMIDITY_MAX)
        out = {}
        for unit in self.units:
            conf = self.data["ams_hum"].get(unit["id"])
            own = unit["humidity"] or ""
            chosen = (conf or {}).get("sensor") or ""
            sensor = chosen or own
            limit = logic.num((conf or {}).get("max"))
            limit = default if limit is None else limit
            state = self.hass.states.get(sensor) if sensor else None
            value = logic.num(state.state) if _usable(state) else None
            out[unit["id"]] = {
                "sensor": sensor,
                "chosen": chosen,
                "own": own,
                "value": None if value is None else round(value, 1),
                "max": limit,
                "high": value is not None and round(value, 1) > limit,
                "set": conf is not None,
            }
        return out

    def _panel_humidity(self, units: dict[str, dict]) -> dict[str, Any] | None:
        """The common sensor for the card; None when an AMS unit already shows it and any unit has its own settings."""
        common = self.options.get(CONF_HUMIDITY_SENSOR)
        if any(u["set"] for u in units.values()) and any(u["sensor"] == common and u["value"] is not None for u in units.values()):
            return None
        return self.humidity()

    def _watch_humidity(self) -> None:
        """Listen to the common sensor and the effective sensor of every AMS unit."""
        if self._unsub_hum:
            self._unsub_hum()
            self._unsub_hum = None
        sensors = [self.options.get(CONF_HUMIDITY_SENSOR)] + [u["sensor"] for u in self.ams_humidity().values()]
        watched = list(dict.fromkeys(s for s in sensors if s))
        if watched:
            self._unsub_hum = async_track_state_change_event(self.hass, watched, self._on_humidity)

    def _humidity_warning(self, state: dict, key: str, hum: dict, notice_id: str, title: str) -> bool:
        """Warn once when above the limit, again only after it fell 5 below. True when the flag changed."""
        if hum["high"] and not state.get(key):
            state[key] = True
            self._notify(notice_id, title, text(self.language, "hum_body", value=f"{hum['value']:.0f}", limit=f"{hum['max']:.0f}"))
        elif not hum["high"] and state.get(key) and hum["value"] <= hum["max"] - 5:
            state[key] = False
        else:
            return False
        return True

    def _humidity_notice(self, unit: str, several: bool | None = None) -> str:
        """Notice id of an AMS unit's warning; with more than one printer it names the printer."""
        if several is None:
            several = len(self.inv.printers()) > 1
        return f"humidity_{self.entry.entry_id}_{unit}" if several else f"humidity_{unit}"

    def _warn_unit(self, unit: str, row: dict) -> bool:
        if not row["set"] or row["value"] is None:
            return False
        name = "AMS"
        if len(self.units) > 1:
            name = f"AMS HT {unit[2:]}" if unit.startswith("ht") else f"AMS {unit}"
        if len(self.inv.printers()) > 1:
            name = f"{self.printer_name} · {name}"
        title = f"{text(self.language, 'hum_title')}: {name}"
        return self._humidity_warning(self.data["ams_hum"][unit], "warned", row, self._humidity_notice(unit), title)

    @callback
    def _on_humidity(self, event: Event) -> None:
        entity_id = event.data["entity_id"]
        units = self.ams_humidity()
        changed = False
        # a unit with its own limit takes over the common sensor, so there is one warning only
        covered = any(u["set"] and u["sensor"] == entity_id for u in units.values())
        if entity_id == self.options.get(CONF_HUMIDITY_SENSOR) and not covered and (hum := self.humidity()):
            changed = self._humidity_warning(self.data, "hum_warned", hum, "humidity", text(self.language, "hum_title"))
        for unit, row in units.items():
            if row["sensor"] == entity_id:
                changed = self._warn_unit(unit, row) or changed
        if changed:
            self._save_own()
        self._update()

    async def async_set_ams_humidity(self, ams: str, sensor: str | None = None, limit: float | None = None) -> dict:
        """Humidity sensor and limit of one AMS; what is not given stays. Neither given: back to the common settings."""
        unit = str(ams).strip().lower()
        if unit not in [u["id"] for u in self.units]:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="ams_not_found")
        sensor = None if sensor is None else str(sensor).strip()
        if sensor and not (valid_entity_id(sensor) and sensor.startswith("sensor.")):
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="bad_sensor")
        old = self.data["ams_hum"].pop(unit, None)
        if sensor is not None or limit is not None:
            conf = {"sensor": "", "max": None, **(old or {}), "warned": False}
            if sensor is not None:
                conf["sensor"] = sensor
            if limit is not None:
                conf["max"] = round(float(limit), 1)
            self.data["ams_hum"][unit] = conf
        self._watch_humidity()
        row = self.ams_humidity()[unit]
        self._warn_unit(unit, row)
        if (old or {}).get("warned") and not (self.data["ams_hum"].get(unit) or {}).get("warned"):
            for several in (False, True):  # the number of printers may have changed since the warning
                self._dismiss(self._humidity_notice(unit, several))
        self._save()
        self._update()
        return {"ams": unit, **row}

    async def async_unload(self) -> None:
        for unsub in self._unsubs:
            unsub()
        self._unsubs.clear()
        if self._unsub_hum:
            self._unsub_hum()
            self._unsub_hum = None
        for slot in list(self._unread):
            self._cancel_unread(slot)
        self._cancel_alert_wait()
        self._cancel_start()
        if self._failed_wait:
            self._failed_wait()
            self._failed_wait = None
            if self._failed and self._failed["done"]:  # the held "print finished" must not get lost
                self._notify("print_done", *self._failed["done"], picture=self._picture(self._failed["record"]))
            self._failed = None
        self.inv.remove(self)
        await self._store.async_save(self.data.own())
        await self.inv.store.async_save(self.inv.data)

    def _save_own(self) -> None:
        self._store.async_delay_save(self.data.own, 1)

    def _save(self) -> None:
        self._save_own()
        self.inv.save()

    @callback
    def _update(self) -> None:
        self.inv.tidy_shelf_view()
        self._chip_sent = self.chip()
        async_dispatcher_send(self.hass, SIGNAL_UPDATE)

    def chip(self) -> dict[str, Any]:
        """What the card's printer switcher shows of this printer: state, whole percent and the colour feeding now."""
        st = self._state(ROLE_STATUS)
        status = st.state.lower() if _usable(st) else "offline"
        if status == "failed" and dt_util.utcnow() - st.last_changed > CHIP_FAILED:
            status = "idle"  # an old failure is no news (the card's banner has the same limit)
        progress, color = 0, ""
        job = self.data["job"]
        if status in RUNNING_STATES:
            stale = (job or {}).get("stale") or {}
            # while preparing, or until it changes, the progress is still the last print's (see _snapshot)
            if status in PRINTING_STATES and "progress" not in stale:
                sensor = self._state(ROLE_PROGRESS)
                value = logic.num(sensor.state) if _usable(sensor) else None
                if value is None:
                    value = (job or {}).get("progress") or 0
                progress = int(max(0, min(100, value)) + 0.5)
            color = self._feeding_color()
        return {"status": status, "progress": progress, "color": color}

    def _feeding_color(self) -> str:
        """Colour of the filament feeding now: of the spool assigned to that slot, else what the AMS reports."""
        slot = None
        for s in self.slots:
            info = self.tray_info(s)
            if info and info["active"]:
                slot = s
                break
        tray = self._state(ROLE_ACTIVE_TRAY)
        if slot is None and _usable(tray) and tray.state != "none":
            ams = logic.num(tray.attributes.get("ams_index"))
            if ams is not None:
                found = logic.slot_from_unit(ams, logic.num(tray.attributes.get("tray_index")), self.trays, self.rack)
                slot = found if found in self.trays else None
        if slot is None:
            return ""
        spool = self.data["spools"].get(self.data["slots"].get(slot))
        if spool:
            return logic.hex_color(spool.get("color")) or ""
        info = self.tray_info(slot)
        return info["color"] or "" if info and not info["empty"] else ""

    # ------------------------------------------------------------ state changes

    @callback
    def _trace_change(self, event: Event[EventStateChangedData]) -> None:
        """Keep what the printer sent, for the diagnostics."""
        try:
            entity_id, old, new = event.data["entity_id"], event.data["old_state"], event.data["new_state"]
            role = next((r for r, e in {**self.display, **self.entities}.items() if e == entity_id and r in TRACE_ROLES), None)
            if role is None:
                return
            attrs = logic.trace_attrs(role, new.attributes if new else None)
            if old and new and old.state == new.state and attrs == logic.trace_attrs(role, old.attributes):
                return
            self.trace.append({"time": event.time_fired.timestamp(), "role": role, "state": new.state if new else None, "attributes": attrs})
        except Exception:  # noqa: BLE001 - the trace must never get in the way of counting
            _LOGGER.debug("Could not trace an event", exc_info=True)

    async def _on_change(self, event: Event[EventStateChangedData]) -> None:
        self._trace_change(event)
        entity_id = event.data["entity_id"]
        new: State | None = event.data["new_state"]
        old: State | None = event.data["old_state"]
        role = next((r for r, e in self.entities.items() if e == entity_id), None)

        async with self._lock:
            handled = role in (ROLE_STATUS, ROLE_WEIGHT, ROLE_PROGRESS, ROLE_TASK) and await self._close_gap()
            if role == ROLE_STATUS and not handled:
                await self._on_status(old, new)
            elif role in (ROLE_WEIGHT, ROLE_PROGRESS, ROLE_TASK, ROLE_ACTIVE_TRAY) and not handled:
                self._snapshot()
        slot = next((s for s, e in self.trays.items() if e == entity_id), None)
        if slot is not None:
            if self.data["job"] is not None:
                self._snapshot()
            if not (_usable(old) and _usable(new) and old.state == new.state and old.attributes == new.attributes):
                self._check_tray(slot, notify=True)
                self._update()
        # the chips of the other printers' cards: push when what they show of this one really changed
        if self.chip() != self._chip_sent:
            self._update()

    def _job_name(self) -> str | None:
        """Task name the printer shows now, None when it shows none."""
        task = self._state(ROLE_TASK)
        return task.state if _usable(task) and task.state else None

    async def _close_gap(self) -> bool:
        """The printer is back after a gap: still the same print? If it shows another one, close the old print late and
        start the new one (finishing it too when it is over already). Returns True when it did that (1.6.6)."""
        job = self.data["job"]
        status = self._state(ROLE_STATUS)
        if job is None or not job.get("gap") or not _usable(status):
            return False
        state = status.state.lower()
        if state not in RUNNING_STATES and state not in DONE_STATES:
            return False
        name = self._job_name()
        known = bool(job.get("name") and job.get("went"))  # else there is no other print to tell it apart from
        if known and name is None and self.entities.get(ROLE_TASK) and state not in DONE_STATES:
            return False  # wait for the task name; a print that is over is finished as usual, not to lose it
        if not known or name is None or name == job["name"]:
            job.pop("gap")
            self._save_own()
            return False
        await self._finish_job(late=True)
        self._start_job()
        if state in DONE_STATES:
            await self._finish_job(state)
        elif state == "pause":
            self._wait_alert()
        return True

    async def _on_status(self, old: State | None, new: State | None) -> None:
        if not _usable(new) or new.state.lower() == "offline":
            if self.data["job"] is not None:
                self.data["job"]["gap"] = True
                self._save_own()
            return
        state = new.state.lower()
        if state in RUNNING_STATES:
            if self.data["job"] is None:
                self._start_job()
            self._snapshot()
            if state == "pause" and not (_usable(old) and old.state.lower() == "pause"):
                self._wait_alert()
            elif state == "running":
                self._alert_over(self.data["job"])
        elif state in DONE_STATES and self.data["job"] is not None:
            await self._finish_job(state)
        elif state == "idle" and self.data["job"] is not None:
            if _usable(old) and old.state.lower() in RUNNING_STATES and not self.data["job"].get("gap"):
                # stopped without passing through finish/failed: count what was printed
                await self._finish_job("cancelled")
            else:  # it ended while the printer was not reachable (1.6.6)
                await self._finish_job(late=True)

    def _start_job(self) -> None:
        # until the print really starts, the printer still shows the progress and the grams of the
        # last print (100 % after a finished one): they must not be taken for this print
        last = self.data.get("last_job") or {}
        stale: dict[str, Any] = {k: last[k] for k in ("total", "weights", "mapping") if k in last}
        # only grams recorded at the end of the last print are known to be stale (1.6.2); readings taken now may be this print's
        stale["last"] = "total" in stale
        if "total" not in stale or "mapping" not in stale:
            # not recorded for the last print (it ended in an older version): what the printer shows now may be its
            for key, value in self._readings().items():
                stale.setdefault(key, value)
        stale["gcode"] = last.get("gcode") if "gcode" in last else self._gcode_name()
        stale["progress"] = logic.num(last.get("progress")) if logic.num(last.get("progress")) is not None else 100.0
        self.data["job"] = {
            "id": uuid.uuid4().hex[:10],  # the id of its record: the address of its picture stays when it ends
            # the cover entity may still show the last print's picture: remember what it shows now (see _picture_state)
            "pic_before": self._cover_state(),
            "prev_name": last.get("name"),
            "stale": stale,
            "started": time.time(),
            "name": None,
            "total": 0.0,
            "weights": {},
            "mapping": [],
            "progress": 0.0,
            "active": [],
            "swaps": [],
            "energy_start": self._energy_reading(),
            "e_t": time.time(),
            "e_last": self._energy_reading(),
            "e_kwh": 0.0,
            "e_cost": 0.0,
        }
        self._plan = None
        self.trace.append({"time": time.time(), "role": "job", "state": "start"})
        self._picture_task(self._clear_job_picture())
        self._snapshot()
        self._save()
        self._update()

    def _state(self, role: str) -> State | None:
        entity_id = self.entities.get(role)
        return self.hass.states.get(entity_id) if entity_id else None

    def _readings(self) -> dict[str, Any]:
        """Grams and AMS mapping the printer shows now."""
        out: dict[str, Any] = {"total": 0.0, "weights": {}, "mapping": []}
        weight = self._state(ROLE_WEIGHT)
        if _usable(weight):
            out["total"] = logic.num(weight.state) or 0.0
            out["weights"] = logic.weights_by_slot(dict(weight.attributes), self.rack)
        task = self._state(ROLE_TASK)
        if _usable(task) and isinstance(task.attributes.get("ams_mapping"), list):
            out["mapping"] = list(task.attributes["ams_mapping"])
        return out

    def _printing(self) -> bool:
        """The printer really prints (not only prepares the next print)."""
        status = self._state(ROLE_STATUS)
        return _usable(status) and status.state.lower() in PRINTING_STATES

    def _snapshot(self) -> None:
        """Keep the last useful values of the running job; they are often reset at the end."""
        job = self.data["job"]
        if job is None:
            return
        if job.get("gap") and self.entities.get(ROLE_TASK):
            # after a gap the values belong to this print only while the task name says so (1.6.6)
            name = self._job_name()
            if name is None or (job.get("name") and job.get("went") and name != job["name"]):
                return
        changed = data_changed = False
        stale = job.get("stale") or {}
        printing = self._printing()
        if printing:
            job["seen"] = time.time()  # for a print that ends unseen, see logic.late_end; saved with other changes
        weight = self._state(ROLE_WEIGHT)
        if _usable(weight):
            total = logic.num(weight.state) or 0.0
            breakdown = logic.weights_by_slot(dict(weight.attributes), self.rack)
            # the print has not really started: the sensors may still show the last print (also when the progress
            # was reset to 0 before the grams were cleared, so wait for the status too, 1.6.2)
            pending = bool(stale.get("last")) and not job.get("went") and ("progress" in stale or not printing)
            if pending and total > 0 and total == stale.get("total") and (not breakdown or breakdown == stale.get("weights")):
                pass  # the grams of the last print, not of this one; taken below if the print really starts with them
            elif total > 0 and total != job["total"]:
                job["total"], changed = total, True
                job["from_stale"] = total == stale.get("total")
                if not breakdown and job["weights"] and job["weights"] == stale.get("weights"):
                    job["weights"] = {}  # the slots of the last print; this one has no breakdown
            elif (
                total == 0
                and job["total"] > 0
                and job["total"] == stale.get("total")
                and (pending or (job.get("from_stale") and printing and job["progress"] < 5))
            ):
                # the printer cleared the grams a moment after the status change: they were the last print's (1.6.2)
                job["total"], job["from_stale"], changed = 0.0, False, True
                if job["weights"] == stale.get("weights"):
                    job["weights"] = {}
            if breakdown and breakdown != job["weights"] and not (pending and breakdown == stale.get("weights")):
                job["weights"], changed = breakdown, True
            data_changed = changed
        progress = self._state(ROLE_PROGRESS)
        before = job["progress"]
        if _usable(progress):
            p = logic.num(progress.state)
            if p is not None and "progress" in stale:
                if p == stale["progress"]:
                    p = None  # still the progress of the last print
                else:
                    stale.pop("progress")
                    changed = True
                    # a repeated print of the same file keeps the same grams on the sensor: they are this print's, but only
                    # once the printer really prints (1.6.2); a later 0 g takes them back (see above)
                    if printing and _usable(weight) and job["total"] == 0 and stale.get("total") and logic.num(weight.state) == stale["total"]:
                        job["total"], job["from_stale"] = stale["total"], True
                        bd = logic.weights_by_slot(dict(weight.attributes), self.rack)
                        if bd:
                            job["weights"] = bd
                        data_changed = True
            if p is not None and p > job["progress"]:
                job["progress"], changed = min(100.0, p), True
        task = self._state(ROLE_TASK)
        if _usable(task):
            if task.state and task.state != job["name"]:
                job["name"], changed = task.state, True
            mapping = task.attributes.get("ams_mapping")
            if isinstance(mapping, list) and mapping and mapping != job["mapping"]:
                job["mapping"], changed, data_changed = list(mapping), True, True
        if printing and "progress" not in stale:
            went = job.get("went")
            if not went:
                changed = True  # stored, so a restart does not announce the print again
                try:
                    if job["progress"] <= START_LATE and self.notify_on("print_started"):
                        self._wait_start(job)
                except Exception:  # noqa: BLE001 - a notice must never break the job
                    _LOGGER.exception("Could not prepare the notice of the started print")
            job["went"] = True  # really printing: from now on the grams the sensor shows are this print's
            if not went:
                self._want_plan()
        gcode = self._gcode_name()
        if gcode and gcode != job.get("gcode") and (gcode != stale.get("gcode") or "progress" not in stale):
            job["gcode"], changed = gcode, True
        active = set(job["active"])
        # before the print really starts, the tray of the last print can still be the active one
        for slot, entity_id in self.trays.items() if printing else ():
            st = self.hass.states.get(entity_id)
            if _usable(st) and st.attributes.get("active") is True:
                active.add(slot)
        tray = self._state(ROLE_ACTIVE_TRAY)
        if printing and _usable(tray) and tray.state != "none":
            ams, idx = logic.num(tray.attributes.get("ams_index")), logic.num(tray.attributes.get("tray_index"))
            if ams is not None:
                s = logic.slot_from_unit(ams, idx, self.trays, self.rack)
                if s in self.trays:
                    active.add(s)
                    # progress made while this slot feeds: splits a print without grams per slot by slot
                    if job["progress"] > before:
                        seg = job.setdefault("seg", {})
                        seg[s] = round(seg.get(s, 0.0) + job["progress"] - before, 2)
        if active != set(job["active"]):
            job["active"], changed, data_changed = sorted(active), True, True
        if job["total"] > 0 and (not job.get("checked") or data_changed) and self._job_data_fresh(job, printing):
            changed = self._check_enough(job) or changed
        if changed:
            self._save()
            self._update()
        self._want_picture()
        self._check_start()

    def _job_data_fresh(self, job: dict, printing: bool) -> bool:
        """True once the grams and slots belong to this print, not to the last one the printer still shows."""
        stale = job.get("stale") or {}
        if printing and ("progress" not in stale or not _usable(self._state(ROLE_PROGRESS))):
            return True  # the print really runs: everything shown now is its own
        if job["weights"]:
            return job["weights"] != stale.get("weights")
        if job["total"] == stale.get("total"):
            return False
        # no grams per slot: the slots come from the AMS mapping, which also changes a moment later
        return not job["mapping"] or job["mapping"] != stale.get("mapping")

    def substitutes(self, split: dict[str, float], short: list[str]) -> dict[str, dict]:
        """slot -> a spool that can print what is still left for this slot of the running print.

        Not offered: spools in the slots this print uses, spools in a printer that is printing, and one spool twice."""
        rest = 1 - min(100.0, (self.data["job"] or {}).get("progress") or 0) / 100
        exclude = {self.data["slots"].get(s) for s in split}
        for m in self.inv.printers():
            if m is not self and m.data["job"] is not None:
                exclude.update(m.data["slots"].values())
        out: dict[str, dict] = {}
        for slot in self.slots:
            spool = self.spool_in_slot(slot) if slot in short else None
            found = logic.substitutes(self.spools(), spool, split[slot] * rest, exclude) if spool else []
            if found:
                out[slot] = found[0]
                exclude.add(found[0]["id"])
        return out

    def _place(self, spool: dict, lang: str) -> str:
        """Where a spare spool is: the slot it sits in, else its storage location ("" when not known)."""
        here = self.inv.where(spool["id"])
        if here is None:
            return str(spool.get("location") or "")
        mgr, slot = here
        label = mgr.slot_label(slot, lang)
        return label if mgr is self else f"{mgr.printer_name} · {label}"

    def _subs(self) -> dict[str, str]:
        """slot -> spool id of a substitute, for every slot whose spool has less than the running print still needs."""
        job = self.data["job"]
        if job is None or not self._job_data_fresh(job, self._printing()):
            return {}
        split = logic.split_print(job.get("total"), job.get("weights") or {}, job.get("mapping"), job.get("active"), 1.0, self.trays, self.rack, job.get("seg"))
        if (job.get("progress") or 0) >= 100:
            return {}
        short = []
        for slot, need in split.items():
            spool = self.spool_in_slot(slot)
            left = logic.num(spool.get("remaining_g")) if spool else None
            if left is None:
                continue
            # the card compares "stored - used since the last swap" with "still to print"; progress cancels out
            swapped = next((logic.num(s.get("progress")) or 0 for s in reversed(job.get("swaps") or []) if s.get("slot") == slot), 0)
            if left < need * (1 - swapped / 100):
                short.append(slot)
        return {slot: spool["id"] for slot, spool in self.substitutes(split, short).items()}

    def _panel_subs(self) -> dict[str, str]:
        try:
            return self._subs()
        except Exception:  # noqa: BLE001 - a hint must never break the card
            _LOGGER.exception("Could not look for substitute spools")
            return {}

    def _check_enough(self, job: dict) -> bool:
        """When a print starts: warn when a spool has less filament than the print needs.

        Runs again when the grams or the slots of the print change; a warning that no longer
        holds is taken back. Returns True when the job changed.
        """
        split = logic.split_print(job.get("total"), job.get("weights") or {}, job.get("mapping"), job.get("active"), 1.0, self.trays, self.rack, job.get("seg"))
        if not split or set(split) == {UNASSIGNED}:
            return False  # not known yet which slots print
        first = not job.get("checked")
        job["checked"] = True
        remaining = {}
        for slot in split:
            spool = self.spool_in_slot(slot) if slot != UNASSIGNED else None
            remaining[slot] = logic.num(spool.get("remaining_g")) if spool else None
        short = logic.shortfalls(split, remaining)
        slots = sorted(s for s, _n, _l in short)
        if not first and slots == job.get("short", []):
            return False  # nothing new to say
        job["short"] = slots
        if not short:
            if not first:
                self._dismiss("not_enough")
            return True
        lang = self.language
        subs = self.substitutes(split, slots)
        lines, event_slots = [], []
        for slot, need, left in short:
            lines.append(
                text(
                    lang,
                    "short_line",
                    slot=self.slot_label(slot, lang),
                    spool=_spool_name(self.spool_in_slot(slot)),
                    need=_g(need),
                    left=_g(left),
                    miss=_g(need - left),
                )
            )
            item: dict[str, Any] = {"slot": slot, "needed_g": need, "left_g": left}
            if sub := subs.get(slot):
                grams, place = logic.num(sub.get("remaining_g")) or 0.0, self._place(sub, lang)
                name = " · ".join(x for x in (_spool_name(sub), f"{_g(grams)} g", place) if x)
                lines.append(text(lang, "short_sub", spool=name))
                item["substitute"] = {"id": sub["id"], "code": sub.get("code"), "left_g": round(grams, 1), "place": place}
            event_slots.append(item)
        self.hass.bus.async_fire(EVENT_NOT_ENOUGH, {"job": job.get("name"), "slots": event_slots})
        if self.options.get(CONF_CHECK_PRINT, DEFAULT_CHECK_PRINT):
            self._notify(
                "not_enough",
                text(lang, "short_title"),
                "\n".join([text(lang, "short_body", job=job.get("name") or "?"), *lines, *filter(None, [self._cost_line(self.job_cost())])]),
                tag=True,
            )
        return True

    async def _finish_job(self, final_state: str = "", late: bool = False) -> None:
        """`late`: the print ended at some point we did not see; its state and end time are worked out (1.6.6)."""
        job = self.data["job"]
        # late, the printer may already show another print: read it only when the task name is still this one's
        read = not late or (job is not None and bool(job.get("name")) and self._job_name() == job["name"])
        if read:
            self._snapshot()
        job = self.data["job"]
        late_at: float | None = None
        if job is not None:
            if late:
                final_state, late_at = logic.late_end(job.get("started"), job.get("seen"), job.get("progress"), time.time())
            else:
                self._energy_tick()
            shown = self._state(ROLE_PROGRESS) if read else None
            shown = logic.num(shown.state) if _usable(shown) else None
            # what the printer keeps showing until the next print starts
            self.data["last_job"] = {
                "total": job.get("total") or 0.0,
                "weights": job.get("weights") or {},
                "mapping": job.get("mapping") or [],
                "progress": shown if shown is not None else job.get("progress") or 0.0,
                "gcode": job.get("gcode") or (job.get("stale") or {}).get("gcode"),
                "name": job.get("name"),
            }
        self.data["job"] = None
        if job is None:
            return
        self._cancel_start()  # not told yet: it is not any more
        self.trace.append({"time": time.time(), "role": "job", "state": final_state, "late": late, "name": job.get("name")})
        try:
            self._end_alerts(job, final_state)
            if job.get("start_told"):
                self._dismiss(f"print_started_{self.entry.entry_id}")
        except Exception:  # noqa: BLE001 - a notice must never stop the print from being recorded
            _LOGGER.exception("Could not take back the notices of the print")
        # a failed print is reported a moment later (the printer's error can arrive after the status), and its
        # "print finished" waits for that, so the same phone is not told twice
        hold = final_state == "failed" and not late and self.notify_on("error")
        held: dict | None = None
        done: tuple[str, str] | None = None  # "print finished": written now, sent once the picture is stored
        if final_state == "finish":
            factor = 1.0
        elif self.options.get(CONF_COUNT_FAILED, DEFAULT_COUNT_FAILED):
            factor = max(0.0, min(1.0, (job.get("progress") or 0) / 100))
        else:
            factor = 0.0
        split = logic.split_print(job.get("total"), job.get("weights") or {}, job.get("mapping"), job.get("active"), factor, self.trays, self.rack, job.get("seg"))
        file_src: dict[str, Any] | None = None
        missing = False
        duration = max(0.0, (late_at or time.time()) - (job.get("started") or late_at or time.time()))
        stale = job.get("stale") or {}
        if factor > 0 and sum(split.values()) <= 0:
            # the printer reported no grams (print started from the screen or a card): read them from the sliced file, if a
            # folder is set; either way the print stays in the history as `missing` (1.6.2, issue #26)
            found = None
            if self.gcode_dir:
                try:
                    found = await self._split_from_file(job, factor, duration)
                except Exception:  # noqa: BLE001 - whatever the folder holds, the print must still be recorded
                    _LOGGER.exception("Could not read the sliced files in %s", self.gcode_dir)
            if found:
                split, file_src = found
            else:
                missing = True
        elif (
            self.gcode_dir
            and factor > 0
            and job.get("total")
            and job.get("total") == stale.get("total")
            and stale.get("last")
            and job.get("from_stale")
            and (not job.get("weights") or job.get("weights") == stale.get("weights"))
        ):
            # the grams never changed during the job: they may be left over from the last print (1.6.2). A file with exactly
            # the task name wins only when its grams differ clearly (> 10 %) from what the printer shows
            try:
                found = await self._split_from_file(job, factor, duration, True)
            except Exception:  # noqa: BLE001
                _LOGGER.exception("Could not read the sliced files in %s", self.gcode_dir)
                found = None
            printer_g = sum(split.values())
            if found and abs(sum(found[0].values()) - printer_g) > 0.10 * printer_g:
                split, file_src = found
        record = self._apply_usage(split, job.get("swaps") or [])
        ended = late_at or time.time()
        if job.get("started") and ended > job["started"]:
            self.data["print_s"] = round((logic.num(self.data.get("print_s")) or 0.0) + ended - job["started"], 1)
            # the plate chosen now, when the print ends, so it can still be corrected during the print
            if plate := self.data["maint"].get(self.data.get("plate") or ""):
                plate["print_s"] = round((logic.num(plate.get("print_s")) or 0.0) + ended - job["started"], 1)
        pairs = [(self.data["spools"].get(p["spool_id"]) if p["spool_id"] else None, p["grams"]) for p in record["parts"]]
        if split.get(UNASSIGNED):
            pairs.append((None, split[UNASSIGNED]))
        material, guessed, each = logic.material_cost(pairs, self.spools())
        for part, cost in zip(record["parts"], each):
            part["cost"] = cost
        kwh, _total_kwh, source = logic.energy_use(
            job.get("started") or ended, ended, self.printer_power, job.get("energy_start"), job.get("e_last") if late else self._energy_reading()
        )
        record["cost"] = self._cost(material, kwh, source, guessed, kwh, job)
        for part in record["parts"]:
            sp = self.data["spools"].get(part.get("spool_id") or "") or {}
            part["material"], part["brand"] = sp.get("material") or "", sp.get("brand") or ""
            part["color"], part["color_name"] = sp.get("color") or "", sp.get("color_name") or ""
        pid = job.get("id")
        if not pictures.valid_id(pid) or any(r.get("id") == pid for r in self.data["prints"]):  # older job, restored backup
            pid = uuid.uuid4().hex[:10]
        record.update(
            {
                "id": pid,
                "name": job.get("name") or "",
                "started": job.get("started"),
                "ended": ended,
                "state": final_state,
                "factor": round(factor, 3),
                "total_g": round(sum(split.values()), 2),
            }
        )
        project = (self.data.get("projects") or {}).get(self.data.get("active_project") or "")
        if project and not project.get("closed"):
            record["project"] = project["id"]
        if file_src:
            record["source"] = file_src
        if missing:
            record.update(
                {"missing": True, "active": list(job.get("active") or []), "gcode": job.get("gcode") or "", "slots": dict(self.data["slots"])}
            )
        # every attempt counts in the statistics; only prints with grams (or a file to look for) go into the history
        self._stat_add(record)
        logic.prune_days(self.data["days"])
        if missing:
            self.data["prints"].insert(0, record)
            self._trim_prints()
            if self.gcode_dir:
                try:
                    await self._offer_files(record, ended - (job.get("started") or ended))
                except Exception:  # noqa: BLE001
                    _LOGGER.exception("Could not offer sliced files for the print without grams")
            else:
                self._notify(
                    f"gcode_{record['id']}",
                    text(self.language, "nograms_title"),
                    text(self.language, "nograms_body", job=record.get("name") or "?"),
                    actions=[self._open_action()],
                )
        elif record["total_g"] > 0:
            self.data["prints"].insert(0, record)
            self._trim_prints()
            self.data["print_count"] += 1
            self.hass.bus.async_fire(EVENT_PRINT_RECORDED, deepcopy(record))
            if record["unassigned_g"] > 0:
                self._notify(
                    "unassigned",
                    text(self.language, "unassigned_title"),
                    text(self.language, "unassigned_body", job=record["name"] or "?", grams=_g(record["unassigned_g"])),
                )
            if hold:
                held = record
            elif self.notify_on("print_done"):
                done = self._done_message(record)
            self._check_low()
        if hold:
            try:
                self._wait_failed(job, held)
            except Exception:  # noqa: BLE001
                _LOGGER.exception("Could not prepare the notice of the failed print")
                if held and self.notify_on("print_done"):
                    done = self._done_message(held)
        self._check_maint()
        self._save()
        self._update()
        # the picture comes after the record is stored, in the background: it can never stop or delay it
        try:
            if any(r is record for r in self.data["prints"]):
                # never fetched after a late close: the entity may show another print by now
                wanted = None if late or job.get("pic") else self._picture_state(job)
                self._picture_task(self._keep_picture(job, record, wanted, done))
                done = None  # the task sends it
            else:
                self._picture_task(self._clear_job_picture())
        except Exception:  # noqa: BLE001
            _LOGGER.exception("Could not keep the picture of the print")
        if done:
            self._notify("print_done", *done)
        if self.gcode_dir:
            self.hass.async_create_task(self._refresh_files())

    def _trim_prints(self) -> None:
        last_month = dt_util.now().replace(day=1) - timedelta(days=1)
        with_pic = {r["id"] for r in self.data["prints"] if r.get("pic")}
        logic.trim_prints(
            self.data["prints"], MAX_PRINTS, self.data.get("projects") or {}, {self._month(), self._month(last_month.timestamp())}, self._month
        )
        gone = with_pic - {r["id"] for r in self.data["prints"]}
        if gone:
            self._picture_task(self._delete_pictures(gone))

    # ------------------------------------------------------------ pictures of the prints (1.7.0)

    def _cover_state(self) -> str | None:
        """State of the cover image entity (the time of its picture), None without a picture."""
        entity_id = self.display.get(ROLE_COVER)
        state = self.hass.states.get(entity_id) if entity_id else None
        return state.state if _usable(state) else None

    def _picture_state(self, job: dict) -> str | None:
        """The cover entity's state when its picture belongs to this print and is not stored yet, else None.

        ha-bambulab shows the previous print's picture until the new one arrives, so the state it had before this job,
        or the one stored for the last print, does not count. A repeated print of the same file never changes it: past
        10 % with the last print's name, the picture is taken as this print's."""
        value = self._cover_state()
        if value is None or value == job.get("pic"):
            return None
        if value in (job.get("pic_before"), self.data.get("last_pic")):
            same = job.get("name") and job["name"] == job.get("prev_name")
            if job.get("pic") or not same or (job.get("progress") or 0) <= 10:
                return None
        return value

    @callback
    def _want_picture(self) -> None:
        """Fetch the picture of the running print once it really prints, once per state of the cover entity."""
        job = self.data["job"]
        if self._pic_busy or job is None or job.get("gap") or not job.get("went") or not self._printing():
            return
        value = self._picture_state(job)
        if value is None:
            return
        tries = job.get("pic_tries")
        if tries and tries[0] == value and tries[1] >= 3:
            return
        job["pic_tries"] = [value, tries[1] + 1 if tries and tries[0] == value else 1]
        self._pic_busy = True
        self._picture_task(self._capture_picture(job, value))

    @callback
    def _on_cover(self, _event: Event) -> None:
        self._want_picture()

    def _picture_task(self, coro: Any) -> None:
        self.entry.async_create_task(self.hass, coro, f"{DOMAIN}_picture")

    async def _fetch_picture(self, value: str) -> bytes | None:
        """The shrunk picture of the cover entity, only if it still is the one of state `value`."""
        try:
            from homeassistant.components.image import async_get_image

            image = await async_get_image(self.hass, self.display[ROLE_COVER], 10)
            if self._cover_state() != value:
                return None
            return await self.hass.async_add_executor_job(pictures.shrink, image.content)
        except Exception as err:  # noqa: BLE001
            _LOGGER.debug("No picture of the print: %s", err)
            return None

    async def _capture_picture(self, job: dict, value: str) -> None:
        """Store the running print's picture as job.webp."""
        try:
            async with self._pic_lock:
                if self.data["job"] is not job:
                    return
                data = await self._fetch_picture(value)
                target = pictures.path(self.hass, self.entry.entry_id, pictures.JOB)
                if data is None or target is None:
                    return
                # if the job ended meanwhile, its _keep_picture waits for the lock and takes the file
                await self.hass.async_add_executor_job(pictures.write, target, data)
                job["pic"] = value
                if self.data["job"] is job:
                    self._save_own()
                    self._check_start()
        except Exception:  # noqa: BLE001
            _LOGGER.debug("Could not store the picture of the print", exc_info=True)
        finally:
            self._pic_busy = False

    async def _keep_picture(self, job: dict, record: dict, wanted: str | None, done: tuple[str, str] | None = None) -> None:
        """A print went into the history: job.webp (or, for a short print, one fetch now) becomes its picture.
        `done` is its "print finished" notice, sent here with that picture, also when there is none or this fails."""
        try:
            async with self._pic_lock:
                source = pictures.path(self.hass, self.entry.entry_id, pictures.JOB)
                target = pictures.path(self.hass, self.entry.entry_id, record["id"])
                if source is None or target is None:
                    return
                kept = bool(job.get("pic")) and await self.hass.async_add_executor_job(pictures.rename, source, target)
                value = job.get("pic")
                if not kept and wanted:
                    data = await self._fetch_picture(wanted)
                    if data is not None:
                        await self.hass.async_add_executor_job(pictures.write, target, data)
                        kept, value = True, wanted
                if not kept:
                    await self.hass.async_add_executor_job(pictures.remove, source)
                    return
                if not any(r is record for r in self.data["prints"]):  # trimmed or restored meanwhile
                    await self.hass.async_add_executor_job(pictures.remove, target)
                    return
                record["pic"] = True
                self.data["last_pic"] = value
                self._save_own()
            self._update()
        except Exception:  # noqa: BLE001
            _LOGGER.debug("Could not keep the picture of the print", exc_info=True)
        finally:
            if done:
                self._notify("print_done", *done, picture=self._picture(record))

    def _picture(self, record: dict | None = None) -> tuple[str, str] | None:
        """Picture of a record, without one of the running print, for a notification: (URL path, stored file)."""
        if record is None:
            job = self.data["job"]
            pid, name = (job.get("id"), pictures.JOB) if job and job.get("pic") else (None, "")
        else:
            pid = name = record.get("id") if record.get("pic") else None
        path = pictures.path(self.hass, self.entry.entry_id, name) if pid else None
        # a relative URL: the app adds its own server and login only to those
        return (f"/api/{DOMAIN}/picture/{self.entry.entry_id}/{pid}.jpg", path) if path else None

    async def _clear_job_picture(self) -> None:
        await self._delete_pictures({pictures.JOB})

    async def _delete_pictures(self, names: set[str]) -> None:
        try:
            async with self._pic_lock:
                targets = [pictures.path(self.hass, self.entry.entry_id, str(n)) for n in names]
                await self.hass.async_add_executor_job(pictures.remove, *targets)
        except Exception:  # noqa: BLE001
            _LOGGER.debug("Could not delete print pictures", exc_info=True)

    async def _sync_pictures(self) -> None:
        """Delete files without a print (and drop `pic` of prints without a file): at set-up and after a restore."""
        try:
            base = pictures.folder(self.hass, self.entry.entry_id)
            if base is None:
                return
            async with self._pic_lock:
                keep = {str(r.get("id")) for r in self.data["prints"] if r.get("pic")}
                job = self.data["job"]
                if job is not None and job.get("pic"):
                    keep.add(pictures.JOB)
                found = await self.hass.async_add_executor_job(pictures.cleanup, base, keep)
                for record in self.data["prints"]:
                    if record.get("pic") and str(record.get("id")) not in found:
                        record.pop("pic")
                        self._save_own()
        except Exception:  # noqa: BLE001
            _LOGGER.warning("Could not tidy up the print pictures", exc_info=True)

    # ------------------------------------------------------------ sliced files (.gcode.3mf)

    @property
    def gcode_dir(self) -> str:
        return str(self.options.get(CONF_3MF_DIR) or "").strip()

    def _gcode_name(self) -> str:
        """File name the printer reports for the running print (ha-bambulab gcode file sensor), if any."""
        st = self.hass.states.get(self.display.get(ROLE_GCODE, ""))
        return str(st.state).strip() if _usable(st) and st.state not in ("", "none", "None") else ""

    def files_3mf(self) -> list[str]:
        """.gcode.3mf and .gcode files of the folder, newest first, as last read (no disk access here)."""
        return list(self._files[:50])

    @staticmethod
    def _scan_3mf(folder: str) -> list[tuple[str, float]]:
        out: list[tuple[str, float]] = []
        try:
            with os.scandir(folder) as it:
                for e in it:
                    try:
                        if not e.name.lower().endswith(SLICED_EXT):
                            continue
                        e.name.encode("utf-8")  # raises for names the file system holds as raw bytes
                        if e.is_file():
                            out.append((e.name, e.stat().st_mtime))
                    except (OSError, ValueError):  # one odd entry must not hide the others
                        continue
        except OSError:
            return []
        return sorted(out, key=lambda x: (-x[1], x[0]))

    async def _refresh_files(self) -> None:
        folder = self.gcode_dir
        self._files_at = time.time()
        files = [n for n, _ in await self.hass.async_add_executor_job(self._scan_3mf, folder)] if folder else []
        if files != self._files:
            self._files = files
            self._update()

    def _tray_infos(self) -> dict[str, dict]:
        return {s: i for s in self.trays if (i := self.tray_info(s))}

    @staticmethod
    def _plate_of(info: dict, explicit: int | None, *names: Any) -> dict | None:
        """The plate to read: the one asked for, the only one, the one named in the task or file name, else plate 1."""
        plates = info.get("plates") or []
        if explicit is None and len(plates) == 1:
            return plates[0]
        wanted = [explicit] if explicit else [n for n in (logic.plate_from_name(x) for x in names) if n] + [1]
        for n in wanted:
            for p in plates:
                if p["index"] == n:
                    return p
        return None

    def _read_infos(self, folder: str, files: list[tuple[str, float]]) -> dict[str, dict]:
        """Predictions and grams of the newest 20 files (executor; cached by modification time, so each file is read once)."""
        out: dict[str, dict] = {}
        for name, mtime in files[:20]:
            cached = self._infos.get(name)
            if cached is None or cached[0] != mtime:
                try:
                    info = logic.read_sliced(os.path.join(folder, name))
                except Exception:  # noqa: BLE001 - a damaged file is cached as unreadable
                    info = {}
                cached = self._infos[name] = (mtime, info)
            out[name] = cached[1]
        for name in [n for n in self._infos if n not in out]:
            del self._infos[name]
        return out

    @staticmethod
    def _best_plate(info: dict, duration: float, *names: Any) -> dict | None:
        """The plate named in the names, else the only one, else the one whose predicted time is closest to the real duration."""
        plates = info.get("plates") or []
        if len(plates) == 1:
            return plates[0]
        for n in (logic.plate_from_name(x) for x in names):
            for p in plates:
                if n and p["index"] == n:
                    return p
        timed = [p for p in plates if p.get("prediction")]
        return min(timed, key=lambda p: abs(p["prediction"] - duration)) if timed and duration > 0 else None

    async def _split_from_file(self, job: dict, factor: float, duration: float = 0.0, by_name_only: bool = False) -> tuple[dict[str, float], dict[str, Any]] | None:
        """Grams per slot from the sliced file of this job: by name (exact only with `by_name_only`), else by predicted time.

        Only files that hold a plate with filaments take part (a project .3mf of the same name must not hide the sliced file);
        a file that yields no grams is dropped and the next candidate tried (1.6.2)."""
        folder = self.gcode_dir
        files = await self.hass.async_add_executor_job(self._scan_3mf, folder)
        infos = await self.hass.async_add_executor_job(self._read_infos, folder, files)
        usable = lambda i: any(p.get("filaments") for p in (i or {}).get("plates") or [])  # noqa: E731
        # the newest 20 files are read; older ones are matched by name only and read when chosen
        cands = [n for n, _ in files if n not in infos or usable(infos[n])]
        preds = {n: (self._best_plate(i, duration, job.get("name"), job.get("gcode"), n) or {}).get("prediction") for n, i in infos.items() if usable(i)}
        for _ in range(5):
            name = logic.match_3mf(cands, job.get("name"), job.get("gcode"), preds, duration, exact_only=by_name_only)
            if not name:
                break
            info = infos.get(name) or await self.hass.async_add_executor_job(logic.read_sliced, os.path.join(folder, name))
            plate = self._plate_of(info, None, job.get("name"), job.get("gcode"), name)
            got = self._file_split(plate, factor, job)
            if got:
                return got[0], {"file": name, "plate": plate["index"]}
            cands.remove(name)
        if by_name_only:
            return None
        entries = [{"name": n, "mtime": m, "prediction": preds.get(n)} for n, m in files[:20] if n in preds]
        name = logic.pick_by_time(entries, duration, time.time())
        if not name:
            return None
        plate = self._best_plate(infos[name], duration, job.get("name"), job.get("gcode"), name)
        got = self._file_split(plate, factor, job)
        return (got[0], {"file": name, "plate": plate["index"], "auto": True}) if got else None

    def _file_split(self, plate: dict | None, factor: float, job: dict) -> tuple[dict[str, float]] | None:
        if plate is None:
            return None
        split = logic.assign_3mf(plate["filaments"], factor, self._tray_infos(), job.get("active"))
        return (split,) if sum(split.values()) > 0 else None

    def _rank_files(self, folder: str, files: list[tuple[str, float]], duration: float) -> list[str]:
        infos = self._read_infos(folder, files)
        entries = [{"name": n, "mtime": m, "prediction": ((infos.get(n) or {}).get("plates") or [{}])[0].get("prediction")} for n, m in files[:20]]
        return logic.rank_3mf(entries, duration, 3)

    async def _offer_files(self, record: dict, duration: float) -> None:
        """No file found for a print without grams: tell the user and offer the likeliest files as buttons."""
        folder, lang = self.gcode_dir, self.language
        files = await self.hass.async_add_executor_job(self._scan_3mf, folder)
        names = await self.hass.async_add_executor_job(self._rank_files, folder, files, duration) if files else []
        offers = self.data.setdefault("gcode_offer", {})
        offers[record["id"]] = names
        while len(offers) > 10:
            offers.pop(next(iter(offers)))
        actions = [
            {"action": f"{ACT}|file|{self.entry.entry_id}|{record['id']}|{i}", "title": text(lang, "act_file", name=re.sub(r"\.(gcode\.3mf|3mf|gcode)$", "", n, flags=re.I)[:30])}
            for i, n in enumerate(names)
        ]
        if len(actions) < 3:
            actions.append(self._open_action())
        self._notify(
            f"gcode_{record['id']}",
            text(lang, "gcode_title"),
            text(lang, "gcode_body", job=record.get("name") or "?", dir=folder),
            actions=actions,
        )

    async def async_print_from_file(self, print_id: str, file: str, plate: int | None = None, state: str | None = None) -> dict:
        """Set the grams of a print from a sliced .gcode.3mf or .gcode in the configured folder.

        The spools are the ones that sat in the slots when the print ended (`slots` of the record), else the ones in the slots now.
        `state` (Result) is applied like in `async_edit_print`; the grams keep the factor of the record."""
        folder = self.gcode_dir
        if not folder:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="gcode_dir_off")
        name = str(file or "")
        if not name or name != os.path.basename(name) or "\\" in name or ".." in name or not name.lower().endswith(SLICED_EXT):
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="gcode_file_invalid")
        rec = next((p for p in self.data["prints"] if p["id"] == print_id and not p.get("reverted")), None)
        if rec is None:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="print_not_found")
        info = await self.hass.async_add_executor_job(logic.read_sliced, os.path.join(folder, name))
        chosen = self._plate_of(info, plate, rec.get("name"), rec.get("gcode"), name)
        split = logic.assign_3mf(chosen["filaments"], rec.get("factor") if rec.get("factor") is not None else 1.0, self._tray_infos(), rec.get("active")) if chosen else {}
        if sum(split.values()) <= 0:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="gcode_file_invalid")
        slots = rec.get("slots") if isinstance(rec.get("slots"), dict) else self.data["slots"]
        parts = []
        for slot, g in split.items():
            spool = None if slot == UNASSIGNED else slots.get(slot)
            parts.append({"slot": "" if slot == UNASSIGNED else slot, "spool": spool if spool in self.data["spools"] else None, "grams": g})
        return await self.async_edit_print(print_id, parts, state, source={"file": name, "plate": chosen["index"]})

    def _cost_line(self, cost: dict | None) -> str:
        if not cost or not cost.get("total"):
            return ""
        money = lambda v: f"{logic.num(v) or 0:.2f} {self.currency}"  # noqa: E731
        return text(self.language, "cost_line", total=money(cost["total"]), material=money(cost.get("material")), energy=money(cost.get("energy")))

    # ------------------------------------------------------------ print started

    @callback
    def _wait_start(self, job: dict) -> None:
        self._cancel_start()
        self._starting = job
        self._start_wait = async_call_later(self.hass, START_WAIT, self._on_start_wait)

    def _cancel_start(self) -> None:
        if self._start_wait:
            self._start_wait()
        self._start_wait = self._starting = None

    @callback
    def _on_start_wait(self, _now: Any) -> None:
        self._start_wait = None
        self._check_start(final=True)

    @callback
    def _check_start(self, final: bool = False) -> None:
        """Tell the started print once everything about it has arrived; `final`: the wait is over, tell what there is."""
        job = self._starting
        if job is None:
            return
        try:
            if self.data["job"] is not job or (final and (job.get("gap") or not self._printing())):
                self._cancel_start()
                return
            if job.get("gap") or not self._printing():
                return
            name, total = job.get("name"), job.get("total") or 0.0
            fresh = self._job_data_fresh(job, True)
            hours = self._remaining_hours()
            if not final and not (
                name
                and total > 0
                and fresh
                and not job.get("from_stale")
                and (hours or not self.display.get("remaining_time"))
                and (job.get("pic") or not self.display.get(ROLE_COVER))
            ):
                return
            self._cancel_start()
            if self.notify_on("print_started"):
                self._send_start(job, total if fresh else 0.0, hours, fresh)
        except Exception:  # noqa: BLE001 - a notice must never break the job
            self._cancel_start()
            _LOGGER.exception("Could not tell that the print started")

    def _send_start(self, job: dict, total: float, hours: float | None, fresh: bool) -> None:
        lang = self.language
        split = logic.split_print(job.get("total"), job.get("weights") or {}, job.get("mapping"), job.get("active"), 1.0, self.trays, self.rack, job.get("seg")) if fresh else {}
        lines = []
        for slot, grams in split.items():
            if slot == UNASSIGNED or grams <= 0:
                continue
            spool = self.spool_in_slot(slot)
            what = f"{_spool_name(spool)}, {_g(grams)} g" if spool else f"{_g(grams)} g"
            lines.append(f"{self.slot_label(slot, lang)}: {what}")
        values = {
            "job": job.get("name") or "?",
            "printer": self.printer_name,
            "grams": _g(total) if total > 0 else "",
            "time": logic.duration_text(hours * 3600) if hours else "",
            "spools": "\n".join(lines),
        }
        facts = " · ".join(x for x in (f"{values['grams']} g" if values["grams"] else "", values["time"]) if x)
        body = "\n".join(x for x in (text(lang, "started_body", job=values["job"], printer=values["printer"]), facts, *lines) if x)
        picture = self._picture()
        if picture is None and (name := job.get("name")) and name == job.get("prev_name"):
            # the same file again: the cover entity never changes, its picture is the one stored for the last print
            if (value := self._cover_state()) and value == self.data.get("last_pic"):
                picture = next((self._picture(r) for r in self.data["prints"] if r.get("name") == name and r.get("pic")), None)
        self._notify(
            f"print_started_{self.entry.entry_id}",
            *self._custom("print_started", values, text(lang, "started_title"), body),
            tag=True,
            actions=[self._open_action()],
            picture=picture,
        )
        job["start_told"] = True
        self._save_own()

    def _done_message(self, record: dict) -> tuple[str, str]:
        lang = self.language
        took = (record.get("ended") or 0) - (record.get("started") or record.get("ended") or 0)
        spools = []
        for part in record.get("parts", []):
            spool = self.data["spools"].get(part.get("spool_id") or "")
            if spool is not None:
                spools.append(
                    text(lang, "done_line", slot=self.slot_label(part["slot"], lang), spool=_spool_name(spool), grams=f"{part['grams']:.1f}", left=_g(spool.get("remaining_g")))
                )
        lines = [text(lang, "done_body", job=record.get("name") or "?", grams=_g(record["total_g"]), time=logic.duration_text(took)), *spools]
        cost = record.get("cost")
        if line := self._cost_line(cost):
            lines.append(line)
        finished = record.get("state") == "finish"
        title, body = text(lang, "done_title" if finished else "failed_title"), "\n".join(lines)
        if not finished:  # a stopped print keeps the standard text
            return title, body
        values = {
            "job": record.get("name") or "?",
            "printer": self.printer_name,
            "grams": _g(record["total_g"]),
            "time": logic.duration_text(took),
            "cost": f"{logic.num(cost['total']) or 0:.2f} {self.currency}" if cost and cost.get("total") else "",
            "spools": "\n".join(spools),
        }
        return self._custom("print_done", values, title, body)

    def _custom(self, kind: str, values: dict[str, Any], title: str, body: str) -> tuple[str, str]:
        """The user's own title and text for this type where set, else the standard ones."""
        texts = self.options.get(CONF_NOTIFY_TEXTS) or {}
        own_title, own_body = texts.get(f"{kind}_title"), texts.get(f"{kind}_text")
        return (
            logic.fill_text(own_title, values) if own_title else title,
            logic.fill_text(own_body, values) if own_body else body,
        )

    # ------------------------------------------------------------ paused print and printer error

    def _error_of(self, state: State | None) -> tuple[str, str]:
        """(code, text) of the print_error sensor when it is on; the text is already in the user's language."""
        if not _usable(state) or state.state != "on":
            return "", ""
        code = str(state.attributes.get("code") or "").strip()
        return code, str(state.attributes.get("error") or "").strip() or code

    def _print_error(self) -> tuple[str, str]:
        """The error to report now; a print the user stopped is none."""
        code, error = self._error_of(self.hass.states.get(self.alerts.get("print_error", "")))
        return ("", "") if code.upper() in CANCEL_CODES else (code, error)

    def _pause_reason(self) -> str:
        """Why the printer paused, from its stage sensor in the user's language ("" = nothing sensible)."""
        entity_id = self.alerts.get("stage", "")
        stage = self.hass.states.get(entity_id)
        if not _usable(stage) or not (stage.state.startswith("paused") or stage.state == "m400_pause"):
            return ""
        entry = er.async_get(self.hass).async_get(entity_id)
        if entry is None:
            return ""
        reason = async_translate_state(self.hass, stage.state, "sensor", entry.platform, entry.translation_key, None)
        if reason == stage.state:
            return ""
        reason = re.split(r": |：", reason, maxsplit=1)[-1].strip()  # "Paused: filament runout" -> "Filament runout"
        return reason[:1].upper() + reason[1:]

    def _wait_alert(self) -> None:
        """Look at the pause or error a moment later; a wait already running is not restarted."""
        if self._alert_wait is None:
            self._alert_wait = async_call_later(self.hass, ALERT_WAIT, self._check_alert)

    def _cancel_alert_wait(self) -> None:
        if self._alert_wait:
            self._alert_wait()
            self._alert_wait = None

    @callback
    def _on_print_error(self, event: Event[EventStateChangedData]) -> None:
        new = event.data["new_state"]
        if not _usable(new):
            return
        code, error = self._error_of(new)
        if code == self._error_of(event.data["old_state"])[0]:
            return
        stopped = code.upper() in CANCEL_CODES
        job = self.data["job"]
        if job is None:  # it can arrive after the "failed" status
            if self._failed is not None and code:
                self._failed.update({"stopped": True} if stopped else {"code": code, "error": error})
        elif stopped:
            job["user_stop"] = True  # the code may be gone again when the status says "failed"
            self._save_own()
        elif code:
            self._wait_alert()
        elif str(job.get("alert") or "").startswith("error:"):
            self._dismiss(f"error_{self.entry.entry_id}")
            status = self._state(ROLE_STATUS)
            if _usable(status) and status.state.lower() == "running":
                job.pop("alert")  # the same error later is news again
                self._save_own()

    def _alert_over(self, job: dict) -> None:
        """The print runs again: take the notices back. An error that is still on keeps its notice."""
        error_on = bool(self._print_error()[0])
        if not error_on:
            self._cancel_alert_wait()
        alert = job.get("alert")
        if alert and (alert == "pause" or not error_on):
            self._dismiss(f"{'paused' if alert == 'pause' else 'error'}_{self.entry.entry_id}")
            job.pop("alert")
            self._save_own()

    def _end_alerts(self, job: dict, final_state: str) -> None:
        self._cancel_alert_wait()
        self._drop_soon(job)
        alert = str(job.get("alert") or "")
        if alert == "pause":
            self._dismiss(f"paused_{self.entry.entry_id}")
        elif alert and final_state == "finish":
            self._dismiss(f"error_{self.entry.entry_id}")

    def _send_alert(self, kind: str, values: dict[str, Any], title: str, body: str) -> None:
        self._notify(f"{kind}_{self.entry.entry_id}", *self._custom(kind, values, title, body), tag=True, actions=[self._open_action()])

    def _send_error(self, job: str, progress: str, code: str, error: str) -> None:
        lang = self.language
        values = {"job": job, "printer": self.printer_name, "error": error, "code": code, "progress": progress}
        self._send_alert("error", values, text(lang, "error_title"), text(lang, "error_body", **values))

    @callback
    def _check_alert(self, _now: Any = None) -> None:
        """The open print is still paused or in error: tell it once (the key stays in the job, also over a restart)."""
        self._alert_wait = None
        job = self.data["job"]
        if job is None or job.get("gap"):
            return
        status = self._state(ROLE_STATUS)
        paused = _usable(status) and status.state.lower() == "pause"
        code, error = self._print_error()
        alert = job.get("alert") or ""
        name, progress = job.get("name") or "?", f"{logic.num(job.get('progress')) or 0:.0f}"
        if code and self.notify_on("error"):
            if alert == f"error:{code}":
                return
            self._send_error(name, progress, code, error)
            if alert == "pause":
                self._dismiss(f"paused_{self.entry.entry_id}")
            job["alert"] = f"error:{code}"
        elif paused and not alert and self.notify_on("paused"):
            lang = self.language
            reason = error if code else self._pause_reason()
            values = {"job": name, "printer": self.printer_name, "reason": reason, "progress": progress}
            body = text(lang, "paused_body", **values)
            if reason:
                body += "\n" + text(lang, "paused_reason", reason=reason)
            self._send_alert("paused", values, text(lang, "paused_title"), body)
            job["alert"] = "pause"
        else:
            return
        if paused:  # the pause is told: the advance notice has done its job (an error alone leaves it)
            self._drop_soon(job)
        self._save_own()

    # ------------------------------------------------------------ planned pause

    def _want_plan(self) -> None:
        """Look for the G-code of the running print until it is found, to know the pauses planned in it."""
        try:
            if not self.notify_on("pause_soon"):
                return
            job = self.data["job"]
            if job is None or job.get("gap") or not job.get("went"):
                return
            now = time.time()
            key = job.get("id") or job.get("started")
            plan = self._plan
            if plan is None or plan["job"] != key:
                plan = self._plan = {
                    "job": key, "tries": 0, "at": 0.0, "since": now, "found": False,
                    "src": "", "sure": False, "file": None, "stops": [], "marks": {}, "bad": {},
                }
            # an unsure file is used meanwhile, but this print's own may still arrive
            if (plan["found"] and plan["sure"]) or self._plan_busy or now - plan["since"] >= PLAN_GIVE_UP or now - plan["at"] < 55:
                return
            plan["at"] = now
            plan["tries"] += 1
            self._plan_busy = True
            # a background task: it must not delay a start, a stop or an unload
            self.entry.async_create_background_task(self.hass, self._load_plan(plan, dict(job)), f"{DOMAIN}_plan")
        except Exception:  # noqa: BLE001 - a notice must never break the job
            _LOGGER.exception("Could not look for the planned pauses")

    async def _load_plan(self, plan: dict, job: dict) -> None:
        try:
            serial = ""
            bambu_id = self.entry.data.get(CONF_BAMBU_ENTRY)
            bambu = self.hass.config_entries.async_get_entry(bambu_id) if bambu_id else None
            if bambu is not None:
                serial = str(bambu.data.get("serial") or "")
            roots = [self.hass.data.get("bambu_lab_file_cache_root"), self.hass.config.path("www", "media", "ha-bambulab")]
            if local := self.hass.config.media_dirs.get("local"):
                roots.append(os.path.join(local, "ha-bambulab"))
            roots.append(self.hass.config.path("media", "ha-bambulab"))
            found = await self.hass.async_add_executor_job(self._find_plan, plan["bad"], plan["file"], job, roots, serial, self.gcode_dir)
            if found and self._plan is plan:
                plan.update(found, found=True)
                self._check_soon()
        except Exception:  # noqa: BLE001
            _LOGGER.exception("Could not read the planned pauses")
        finally:
            self._plan_busy = False

    def _find_plan(
        self, bad: dict[str, tuple[float, int]], used: tuple[str, float] | None, job: dict, roots: list, serial: str, folder: str
    ) -> dict[str, Any] | None:
        """The first readable file of this print: ha-bambulab's cache, then the own folder (executor).

        `bad` keeps the files that could not be read, by mtime and size (one written in place may keep its time), so they
        are not read again until they change.
        `used` is the (path, mtime) of the file in use: when it comes up again there is nothing better (None)."""
        task, gcode = job.get("name") or "", job.get("gcode") or ""
        started, now = float(job.get("started") or 0), time.time()

        def read(path: str, mtime: float) -> dict[str, Any] | None:
            try:
                stamp = (mtime, os.path.getsize(path))
            except OSError:
                return None
            if bad.get(path) == stamp:
                return None
            plan = logic.read_plan(path, (gcode, task, os.path.basename(path)))
            if plan is None:
                bad[path] = stamp
            return plan

        cache: dict[str, tuple[str, str, float]] = {}
        if re.fullmatch(r"[A-Za-z0-9_-]+", serial):  # a plain name, never a path
            for root in roots:
                if not root:
                    continue
                for top, _dirs, names in os.walk(os.path.join(str(root), serial, "prints")):
                    for name in names:
                        if not name.lower().endswith((".3mf", ".gcode")):
                            continue
                        path = os.path.join(top, name)
                        try:
                            cache[os.path.realpath(path)] = (path, name, os.stat(path).st_mtime)
                        except (OSError, ValueError):
                            continue
        mtimes = {path: mtime for path, _name, mtime in cache.values()}
        for path, sure in logic.plan_files(list(cache.values()), task, gcode, started, now):
            if (path, mtimes[path]) == used:
                return None
            if plan := read(path, mtimes[path]):
                return {**plan, "sure": sure and plan["sure"], "src": "cache", "file": (path, mtimes[path])}
        # with a working cache, give the download of this print's file time before taking one of the folder
        if not folder or (cache and now - started < PLAN_GRACE):
            return None
        files = dict(self._scan_3mf(folder))
        left = list(files)
        for exact in (True, False):
            for _ in range(5):
                name = logic.match_3mf(left, task, gcode, exact_only=exact)
                if not name:
                    break
                left.remove(name)
                path = os.path.join(folder, name)
                if (path, files[name]) == used:
                    return None
                if plan := read(path, files[name]):
                    # changed after the start: sliced again meanwhile
                    sure = exact and files[name] <= started + 60 and plan["sure"]
                    return {**plan, "sure": sure, "src": "folder", "file": (path, files[name])}
        return None

    @callback
    def _on_remaining(self, _event: Event) -> None:
        self._check_soon()

    def _check_soon(self) -> None:
        """Announce a planned pause some minutes ahead, and take the notice back once the pause is past."""
        try:
            if not self.notify_on("pause_soon"):
                return
            job, plan = self.data["job"], self._plan
            if job is None or job.get("gap") or not job.get("went") or plan is None or plan["job"] != (job.get("id") or job.get("started")):
                return
            status = self._state(ROLE_STATUS)
            if not plan["stops"] or not _usable(status) or status.state.lower() != "running":
                return
            left = round((self._remaining_hours() or 0) * 60)
            shown = self._state(ROLE_PROGRESS)
            progress = logic.num(shown.state) if _usable(shown) else None
            if left <= 0 or progress is None:
                return
            scale = logic.plan_scale(plan["marks"], progress, left, strict=not plan["sure"])
            if scale is None:
                return
            soon = job.get("soon") or {"told": [], "open": None}
            if soon["open"] is not None and left < soon["open"] * scale and self._drop_soon(job):
                self._save_own()
            ahead = logic.next_stop(plan["stops"], left, scale)
            minutes = int(self.options.get(CONF_PAUSE_SOON) or DEFAULT_PAUSE_SOON)
            if ahead is None or ahead[2] > minutes or ahead[0] in soon["told"]:
                return
            remaining, layer, wait = ahead
            lang = self.language
            values = {
                "job": job.get("name") or "?",
                "printer": self.printer_name,
                "time": str(wait),
                "layer": str(layer) if layer else "",
                "progress": f"{progress:.0f}",
            }
            body = text(lang, "soon_body", **values)
            if layer:
                body += "\n" + text(lang, "soon_layer", layer=values["layer"])
            self._notify(
                f"pause_soon_{self.entry.entry_id}",
                *self._custom("pause_soon", values, text(lang, "soon_title"), body),
                tag=True,
                actions=[self._open_action()],
            )
            soon["told"].append(remaining)  # in the job, so a restart does not tell it again
            soon["open"] = remaining
            job["soon"] = soon
            self._save_own()
        except Exception:  # noqa: BLE001 - a notice must never break the job
            _LOGGER.exception("Could not check the planned pauses")

    def _drop_soon(self, job: dict) -> bool:
        """Take back the advance notice of a pause, if one is out."""
        soon = job.get("soon")
        if not soon or soon.get("open") is None:
            return False
        self._dismiss(f"pause_soon_{self.entry.entry_id}")
        soon["open"] = None
        return True

    def _wait_failed(self, job: dict, record: dict | None) -> None:
        """Keep what the notice of a failed print needs; `record` holds back its "print finished"."""
        if self._failed_wait:  # an earlier failed print does not wait any longer
            self._failed_wait()
            self._check_failed()
        code, error = self._error_of(self.hass.states.get(self.alerts.get("print_error", "")))
        stopped = bool(job.get("user_stop")) or code.upper() in CANCEL_CODES
        self._failed = {
            "job": job.get("name") or "?",
            "progress": f"{logic.num(job.get('progress')) or 0:.0f}",
            "alert": str(job.get("alert") or ""),
            "stopped": stopped,
            "code": "" if stopped else code,
            "error": "" if stopped else error,
            "done": self._done_message(record) if record and self.notify_on("print_done") else None,
            "record": record,
        }
        self._failed_wait = async_call_later(self.hass, ALERT_WAIT, self._check_failed)

    @callback
    def _check_failed(self, _now: Any = None) -> None:
        self._failed_wait = None
        failed, self._failed = self._failed, None
        if failed is None:
            return
        told = False  # the error notice is out for this print
        if not failed["stopped"] and self.notify_on("error"):
            code, alert = failed["code"], failed["alert"]
            if code:
                if alert != f"error:{code}":
                    self._send_error(failed["job"], failed["progress"], code, failed["error"])
                told = True
            elif not alert.startswith("error:"):  # a pause told before says nothing about the failure
                lang = self.language
                title = text(lang, "print_failed_title")
                values = {"job": failed["job"], "printer": self.printer_name, "error": title, "code": "", "progress": failed["progress"]}
                self._send_alert("error", values, title, text(lang, "print_failed_body", **values))
                told = True
            else:
                told = True
        if failed["done"]:
            skip = self.notify_targets(f"error_{self.entry.entry_id}") if told else []
            self._notify("print_done", *failed["done"], skip=skip, persistent=not told, picture=self._picture(failed["record"]))

    def _apply_usage(self, split: dict[str, float], swaps: list[dict]) -> dict[str, Any]:
        parts: list[dict] = []
        unassigned = 0.0
        for slot, grams in split.items():
            if slot == UNASSIGNED:
                unassigned += grams
                continue
            slot_swaps = [s for s in swaps if s.get("slot") == slot]
            for spool_id, g in logic.split_by_swaps(grams, slot_swaps, self.data["slots"].get(slot)):
                spool = self.data["spools"].get(spool_id) if spool_id else None
                if spool is None:
                    unassigned += g
                    parts.append({"slot": slot, "spool_id": None, "code": None, "grams": g})
                    continue
                before = logic.num(spool.get("remaining_g")) or 0.0
                part = {"slot": slot, "spool_id": spool_id, "code": spool.get("code"), "grams": g}
                _take(spool, part)
                parts.append(part)
                if before > 0 and spool["remaining_g"] <= 0:
                    self._notify(
                        f"empty_{spool_id}",
                        text(self.language, "empty_title"),
                        text(self.language, "empty_body", spool=_spool_name(spool), slot=self.slot_label(slot)),
                    )
        self.data["unassigned_g"] = round(self.data.get("unassigned_g", 0.0) + unassigned, 2)
        return {"parts": parts, "unassigned_g": round(unassigned, 2)}

    # ------------------------------------------------------------ AMS checks

    def tray_info(self, slot: str) -> dict[str, Any] | None:
        st = self.hass.states.get(self.trays.get(slot, ""))
        if not _usable(st):
            return None
        a = st.attributes
        return {
            "type": a.get("type") or None,
            "color": logic.hex_color(a.get("color")),
            "name": st.state,
            "empty": bool(a.get("empty")),
            "active": bool(a.get("active")),
            "remain": a.get("remain"),
            "color_name": str(a.get("color_name") or "").strip() or None,
            "tag": logic.rfid_id(a.get("tray_uuid"), a.get("tag_uid")),
        }

    def _cancel_unread(self, slot: str) -> None:
        if cancel := self._unread.pop(slot, None):
            cancel()

    def _wait_unread(self, slot: str) -> None:
        """Look at an unread tray again later; a wait already running is not restarted."""
        if slot in self._unread:
            return

        @callback
        def _waited(_now) -> None:
            self._unread.pop(slot, None)
            self._check_tray(slot, notify=True, waited=True)
            self._update()

        self._unread[slot] = async_call_later(self.hass, UNREAD_WAIT, _waited)

    def _confirm_unread(self, slot: str, spool_id: str) -> None:
        """The user put a spool into a slot whose tray is unread: that is what is in it."""
        info = self.tray_info(slot)
        if info and not info["empty"] and info["type"] == UNREAD:
            self.data["notices"][slot] = f"seen|{spool_id}"

    def _check_tray(self, slot: str, notify: bool, waited: bool = False) -> None:
        info = self.tray_info(slot)
        if info is None:
            return
        if info["empty"] or info["type"] != UNREAD:
            self._cancel_unread(slot)
        assigned_id = self.data["slots"].get(slot)
        spool = self.data["spools"].get(assigned_id) if assigned_id else None
        if info["empty"]:
            self.mismatch.pop(slot, None)
            self.data["notices"].pop(slot, None)
            if spool is not None:
                self._set_slot(slot, None)
                self._save()
            return
        if not info["type"]:
            return
        if slot.startswith(EXT) and not info["active"] and spool is None:
            # the external spool setting is often stale, only care while it is used
            self.mismatch.pop(slot, None)
            return
        taken = self.inv.taken(skip=(self, slot))
        exact = logic.exact_matches(list(self.data["spools"].values()), info["type"], info["color"], info.get("tag"), taken)
        remembered = spool is not None and (
            (info.get("tag") and spool.get("ams_tag") == info["tag"])
            or (not info.get("tag") and spool.get("ams_color") == info["color"] and spool in exact)
        )
        if remembered or (logic.tray_matches(spool, info["type"], info["color"]) and not (exact and spool not in exact and info.get("tag"))):
            self.mismatch.pop(slot, None)
            self.data["notices"].pop(slot, None)
            return
        cands = logic.candidates(list(self.data["spools"].values()), info["type"], info["color"], taken)
        # spools remembered for exactly this AMS report come first
        cands = exact + [c for c in cands if c not in exact]
        signature = f"{info['type']}|{info['color']}|{assigned_id}"
        color_txt = info["color"] or ""
        if self.options.get(CONF_AUTO_ASSIGN, DEFAULT_AUTO_ASSIGN):
            pick = exact[0] if len(exact) == 1 else logic.pick_auto(cands, info["color"])
            if pick is not None:
                self._set_slot(slot, pick["id"])
                self.mismatch.pop(slot, None)
                self.data["notices"].pop(slot, None)
                self._offer_past(slot, pick)
                self._save()
                if notify:
                    self._notify(
                        f"slot_{slot}",
                        text(self.language, "auto_title"),
                        text(
                            self.language,
                            "auto_body",
                            slot=self.slot_label(slot),
                            type=info["type"],
                            color=color_txt,
                            spool=_spool_name(pick),
                            grams=_g(pick.get("remaining_g")),
                        ),
                    )
                return
        # A slot whose spool is simply not entered yet is no problem (e.g. right after installing).
        # It becomes one when the AMS reports something else than the assigned spool, or when a
        # spool is put into the AMS while the integration is running and it is not in stock.
        problem = spool is not None or notify or self.data["notices"].get(slot) == signature
        mismatch = {
            "type": info["type"],
            "color": info["color"],
            "assigned": spool.get("code") if spool else None,
            "candidates": [c.get("code") for c in cands[:5]],
            "problem": bool(problem),
        }
        if info["type"] == UNREAD and self.data["notices"].get(slot) != signature:
            # usually read a moment later; warn only if it stays so and the user has not said what is in it
            confirmed = spool is not None and self.data["notices"].get(slot) == f"seen|{assigned_id}"
            if confirmed or not waited:
                if notify and not confirmed:
                    self._wait_unread(slot)
                if spool is not None:
                    self.mismatch.pop(slot, None)  # it says nothing against the assigned spool
                else:
                    self.mismatch[slot] = {**mismatch, "problem": False}
                return
        self.mismatch[slot] = mismatch
        if notify and self.data["notices"].get(slot) != signature:
            self.data["notices"][slot] = signature
            self._save()
            key = "changed_body" if spool else "unknown_body"
            body = text(
                self.language,
                key,
                slot=self.slot_label(slot),
                type=info["type"],
                color=color_txt,
                spool=_spool_name(spool) if spool else "",
            )
            if cands:
                body += " " + text(self.language, "maybe", list=", ".join(_spool_name(c) for c in cands[:3]))
            # one tap on the phone puts the suggested spool into the slot
            actions = [
                {"action": f"{ACT}|assign|{self.entry.entry_id}|{slot}|{c['id']}", "title": text(self.language, "act_is", code=c.get("code") or _spool_name(c))}
                for c in cands[:2]
            ]
            # or a new spool from what the AMS reports; phones show three buttons at most
            if info["type"] != UNREAD:  # an unread tray gives nothing to make a spool from
                actions.append({"action": f"{ACT}|new|{self.entry.entry_id}|{slot}", "title": text(self.language, "act_new")})
            self._notify(f"slot_{slot}", text(self.language, "unknown_title"), body, tag=True, actions=(actions + [self._open_action()])[:3])

    def _check_low(self) -> None:
        groups = logic.low_groups(list(self.data["spools"].values()), self.threshold)
        keys = [g["key"] for g in groups]
        before = set(self.data.get("low_notified") or [])
        # "Remind me tomorrow" from the phone: the colour is told again once the time is up, unless it was ordered meanwhile
        snooze, ordered = self.data.setdefault("low_snooze", {}), self.data.setdefault("ordered", {})
        now = time.time()
        for key in list(snooze):
            if key not in keys or key in ordered:
                snooze.pop(key)
            elif snooze[key] <= now:
                snooze.pop(key)
                before.discard(key)
        for key in [k for k in ordered if k not in keys]:
            ordered.pop(key)
        shop = self.data["shop"]
        for key in [k for k in shop["qty"] if k not in keys]:
            shop["qty"].pop(key)
        shop["hidden"] = [k for k in shop["hidden"] if k in keys]
        # colours that have run out completely (no active spool) stay quiet
        for g in groups:
            if g["key"] in before:
                continue
            name = " ".join(x for x in (g.get("color_name"), g.get("material")) if x)
            values = {"name": name, "code": g.get("code") or "-", "grams": _g(g["total_g"]), "limit": _g(g["limit_g"])}
            self._notify(
                f"low_{logic.code_key(g['key'])}",
                *self._custom("low", values, text(self.language, "low_title"), text(self.language, "low_body", **values)),
                tag=True,
                actions=[
                    {"action": f"{ACT}|ordered|{g['key']}", "title": text(self.language, "act_ordered")},
                    {"action": f"{ACT}|snooze|{g['key']}", "title": text(self.language, "act_snooze")},
                    self._open_action(),
                ],
            )
            self.hass.bus.async_fire(EVENT_LOW, deepcopy(g))
        self.data["low_notified"] = keys

    def low(self) -> list[dict]:
        return logic.low_groups(list(self.data["spools"].values()), self.threshold)

    def notify_on(self, notice_id: str) -> bool:
        """The type of this notice is turned on in the options (notices without a type always are)."""
        kind = logic.notice_kind(notice_id)
        return kind is None or kind in logic.notify_kinds(self.options)

    def notify_targets(self, notice_id: str) -> list[str]:
        """notify actions and entities for this notice: the ones set for its type, else the general ones."""
        kind = logic.notice_kind(notice_id)
        own = (self.options.get(CONF_NOTIFY_BY_KIND) or {}).get(kind) if kind else None
        return list(own or self.options.get(CONF_NOTIFY_TARGETS, []) or [])

    def notify_action(self, notice_id: str, title: str, message: str, actions: list[dict]) -> None:
        """A notification with buttons on the phones (the persistent notification has no buttons)."""
        if not self.notify_on(notice_id):
            return
        if self.options.get(CONF_PERSISTENT, DEFAULT_PERSISTENT):
            persistent_notification.async_create(self.hass, message, title=title, notification_id=f"{DOMAIN}_{notice_id}")
        phone_data = {"actions": actions, "tag": f"{DOMAIN}_{notice_id}"} if actions else None
        for target in self.notify_targets(notice_id):
            _send_notice(self.hass, target, title, message, phone_data)

    def _open_action(self) -> dict:
        """Phone notification button that opens the Filament side panel."""
        return {"action": "URI", "title": text(self.language, "act_open"), "uri": f"/{PANEL_URL}"}

    def _notify(
        self, notice_id: str, title: str, message: str, tag: bool = False, actions: list[dict] | None = None,
        skip: list[str] | tuple = (), persistent: bool = True, picture: tuple[str, str] | None = None,
    ) -> None:
        """tag: phones replace the notification with the same id and it can be taken back (_dismiss).
        actions: buttons on phones of the Home Assistant app (notify.mobile_app_*).
        skip: targets to leave out; persistent=False: not in the Home Assistant list either.
        picture: see _send_notice (the Home Assistant list stays text only)."""
        if not self.notify_on(notice_id):
            return
        if persistent and self.options.get(CONF_PERSISTENT, DEFAULT_PERSISTENT):
            persistent_notification.async_create(
                self.hass, message, title=title, notification_id=f"{DOMAIN}_{notice_id}"
            )
        phone_data: dict[str, Any] | None = {"tag": f"{DOMAIN}_{notice_id}"} if tag or actions else None
        if actions:
            phone_data["actions"] = actions
        skipped = {t.split(".", 1)[-1] for t in skip}
        for target in self.notify_targets(notice_id):
            if target.split(".", 1)[-1] in skipped:
                continue
            _send_notice(self.hass, target, title, message, phone_data, picture)

    def _dismiss(self, notice_id: str) -> None:
        """Take back a notification sent with tag=True."""
        persistent_notification.async_dismiss(self.hass, f"{DOMAIN}_{notice_id}")
        for target in self.notify_targets(notice_id):
            service = target.split(".", 1)[-1]
            if service.startswith("mobile_app_") and self.hass.services.has_service("notify", service):
                data = {"message": "clear_notification", "data": {"tag": f"{DOMAIN}_{notice_id}"}}
                self.hass.async_create_task(self.hass.services.async_call("notify", service, data, blocking=False))

    # ------------------------------------------------------------ inventory API

    def spools(self, include_archived: bool = False) -> list[dict]:
        out = [s for s in self.data["spools"].values() if include_archived or not s.get("archived")]
        return sorted(out, key=lambda s: (str(s.get("material")), str(s.get("color_name")), str(s.get("code"))))

    def find(self, ident: str | None) -> dict | None:
        if not ident:
            return None
        if ident in self.data["spools"]:
            return self.data["spools"][ident]
        key = logic.code_key(ident)
        hits = [s for s in self.data["spools"].values() if logic.code_key(s.get("code")) == key]
        hits += [
            s
            for s in self.data["spools"].values()
            if s not in hits and any(logic.code_key(c) == key for c in s.get("old_codes", []))
        ]
        for test in (logic.is_active, lambda s: not s.get("archived"), lambda s: True):
            for s in hits:
                if test(s):
                    return s
        return None

    def _require(self, ident: str | None) -> dict:
        spool = self.find(ident)
        if spool is None:
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="spool_not_found", translation_placeholders={"spool": str(ident)}
            )
        return spool

    def spool_in_slot(self, slot: str) -> dict | None:
        sid = self.data["slots"].get(slot)
        return self.data["spools"].get(sid) if sid else None

    def slot_of(self, spool_id: str) -> str | None:
        return next((s for s, sid in self.data["slots"].items() if sid == spool_id), None)

    def _clean(self, fields: dict[str, Any], skip: str | None = None) -> dict[str, Any]:
        """Checked spool fields. `skip`: the spool being edited, its own spelling of the brand does not count."""
        out: dict[str, Any] = {}
        for key, kind in SPOOL_FIELDS.items():
            if key not in fields:
                continue
            value = fields[key]
            if value is None or value == "":
                out[key] = None if kind is float else ("" if kind is str else False)
            elif kind is float:
                v = logic.num(value)
                if v is None or v < 0:
                    raise ServiceValidationError(
                        translation_domain=DOMAIN, translation_key="bad_number", translation_placeholders={"field": key}
                    )
                out[key] = round(v, 1)
            elif kind is bool:
                out[key] = bool(value)
            else:
                out[key] = str(value).strip()
        if out.get("brand"):
            # the same order as brands(): known, own, spools
            others = [str(s.get("brand") or "").strip() for s in self.data["spools"].values() if s.get("id") != skip]
            out["brand"] = logic.brand_spelling(out["brand"], [*BRANDS, *self.data["brands"], *others])
        if "color" in out and out["color"]:
            out["color"] = logic.hex_color(out["color"]) or "#888888"
        if "finish" in out and out["finish"] not in FINISHES:
            out["finish"] = ""
        if "colors" in fields:
            out["colors"] = logic.extra_colors(fields["colors"])
        if out.get("dried"):
            day = out["dried"][:10]
            out["dried"] = day if logic.days_since(day, dt_util.now().date()) is not None else ""
        if out.get("weighed"):
            day = out["weighed"][:10]
            out["weighed"] = day if logic.days_since(day, dt_util.now().date()) is not None else ""
        return out

    async def async_add_spool(self, fields: dict[str, Any]) -> dict:
        if fields.get("template"):
            # everything except the colour from the template; what is given in the call wins
            tpl = self._template(fields["template"])
            base = {k: tpl[k] for k in TEMPLATE_FIELDS if tpl.get(k) not in (None, "")}
            fields = {**base, **{k: v for k, v in fields.items() if k != "template" and v is not None}}
        clean = self._clean(fields)
        slot = self._valid_slot(fields["slot"]) if fields.get("slot") else None  # before anything is stored (1.6.6)
        spool: dict[str, Any] = {
            "id": uuid.uuid4().hex[:12],
            "brand": "",
            "material": "PLA",
            "product": "",
            "color_name": "",
            "color": "#888888",
            "finish": "",
            "net_g": 1000.0,
            "tare_g": None,
            "price": None,
            "location": "",
            "low_g": None,
            "note": "",
            "estimate": False,
            "empty": False,
            "archived": False,
            "weighed": dt_util.now().date().isoformat(),
            "added_at": time.time(),
        }
        spool.update({k: v for k, v in clean.items() if v is not None or k in ("tare_g", "price", "low_g")})
        if not spool.get("weighed"):
            spool["weighed"] = dt_util.now().date().isoformat()
        if spool.get("remaining_g") is None:
            spool["remaining_g"] = spool["net_g"] or 1000.0
        if fields.get("gross_g") not in (None, ""):
            spool["remaining_g"] = self._net_from_gross(spool, fields["gross_g"], None)
        if not spool.get("code"):
            spool["code"] = logic.next_code(
                spool, list(self.data["spools"].values()), custom=self.data["brands"], mats=self.data["materials"]
            )
        self.data["spools"][spool["id"]] = spool
        if slot:
            self._set_slot(slot, spool["id"])
            self._confirm_unread(slot, spool["id"])
        self._after_inventory_change()
        return spool

    async def async_update_spool(self, ident: str, fields: dict[str, Any]) -> dict:
        spool = self._require(ident)
        before = dict(spool)
        clean = self._clean(fields, skip=spool["id"])
        for key in ("net_g", "remaining_g"):
            if key in clean and clean[key] is None:
                clean.pop(key)
        # check the slot and the weight before the spool changes: a refused call changes nothing (1.6.6)
        slot = fields.get("slot")
        slot = None if slot in (None, "", "none") else self._valid_slot(slot)
        net = None
        if fields.get("gross_g") not in (None, ""):
            net = self._net_from_gross({**spool, **clean}, fields["gross_g"], fields.get("tare_g"))
        spool.update(clean)
        if net is not None:
            spool["remaining_g"] = net
            spool["estimate"] = False
            if spool["remaining_g"] > 0:
                spool["empty"] = False
        if not clean.get("weighed") and (fields.get("gross_g") not in (None, "") or spool.get("remaining_g") != before.get("remaining_g")):
            spool["weighed"] = dt_util.now().date().isoformat()  # weighed, or the weight was set by hand
        elif "weighed" in clean and not clean["weighed"]:
            spool["weighed"] = before.get("weighed") or ""
        brands, mats = self.data["brands"], self.data["materials"]
        old_code = before.get("code") or ""
        old_abbr = logic.brand_abbr(before.get("brand"), brands)
        if "code" in clean and not clean["code"]:
            spool["code"] = logic.next_code(spool, list(self.data["spools"].values()), spool["id"], brands, mats)
        elif (
            old_code
            and logic.code_key(clean.get("code", old_code)) == logic.code_key(old_code)
            and logic.brand_abbr(spool.get("brand"), brands) != old_abbr
            and logic.is_auto_code(old_code, before, old_abbr, mats)
        ):
            # a new brand changes an automatic code: A-ORA -> A-ORA-ALZ
            spool["code"] = logic.next_code(spool, list(self.data["spools"].values()), spool["id"], brands, mats)
        if old_code and spool.get("code") and logic.code_key(spool["code"]) != logic.code_key(old_code):
            # the code printed on a label keeps finding the spool
            keep = [c for c in spool.get("old_codes", []) if logic.code_key(c) not in (logic.code_key(old_code), logic.code_key(spool["code"]))]
            spool["old_codes"] = keep + [old_code]
        if spool.get("empty") or spool.get("archived"):
            self.inv.release(spool["id"])
        if "slot" in fields:
            if slot is None:
                self.inv.release(spool["id"])
            else:
                self._set_slot(slot, spool["id"])
                self._confirm_unread(slot, spool["id"])
        self.inv.follow_rating(before, spool)
        self._after_inventory_change()
        return spool

    async def async_remove_spool(self, ident: str, delete: bool = False) -> None:
        spool = self._require(ident)
        self.inv.release(spool["id"])
        if delete:
            self.data["spools"].pop(spool["id"], None)
            self.inv.forget_spool(spool["id"])
        else:
            spool["archived"] = True
        self._after_inventory_change()

    async def async_assign(self, slot: str, ident: str | None) -> None:
        slot = self._valid_slot(slot)
        spool = self._require(ident) if ident else None
        self._set_slot(slot, spool["id"] if spool else None)
        if spool:
            self._remember_ams(slot, spool)
        self.data["notices"].pop(slot, None)
        if spool:
            self._confirm_unread(slot, spool["id"])
        self._check_tray(slot, notify=False)
        if spool:
            self._offer_past(slot, spool)
        self._after_inventory_change()

    def _past_unassigned(self, slot: str) -> list[tuple[dict, float]]:
        """Recent prints (PAST_DAYS) with grams from this slot that no spool got."""
        cutoff = time.time() - PAST_DAYS * 86400
        out = []
        for rec in self.data["prints"]:
            if rec.get("reverted") or (rec.get("ended") or 0) < cutoff:
                continue
            grams = sum(p["grams"] for p in rec.get("parts", []) if p.get("slot") == slot and not p.get("spool_id"))
            if grams > 0:
                out.append((rec, round(grams, 2)))
        return out

    def _offer_past(self, slot: str, spool: dict) -> None:
        """A spool was put into a slot that recently printed without a spool: ask on the phone whether those grams were its."""
        past = self._past_unassigned(slot)
        if not past:
            return
        signature = f"{spool['id']}|{past[0][0]['id']}"
        if self.data["notices"].get(f"past_{slot}") == signature:
            return
        self.data["notices"][f"past_{slot}"] = signature
        lang = self.language
        self._notify(
            "unassigned",
            text(lang, "past_title"),
            text(lang, "past_body", n=str(len(past)), grams=_g(sum(g for _r, g in past)), slot=self.slot_label(slot, lang), spool=_spool_name(spool)),
            tag=True,
            actions=[{"action": f"{ACT}|past|{self.entry.entry_id}|{slot}|{spool['id']}", "title": text(lang, "act_past", code=spool.get("code") or _spool_name(spool))}],
        )

    async def async_assign_past(self, slot: str, ident: str) -> int:
        """Give the grams of recent prints that this slot printed without a spool to this spool. Returns the number of prints."""
        spool = self._require(ident)
        past = self._past_unassigned(slot)
        for rec, _g_ in past:
            rows = [
                {"slot": p.get("slot"), "spool": spool["id"] if p.get("slot") == slot and not p.get("spool_id") else p.get("spool_id"), "grams": p["grams"]}
                for p in rec.get("parts", [])
            ]
            loose = round((rec.get("unassigned_g") or 0) - sum(p["grams"] for p in rec.get("parts", []) if not p.get("spool_id")), 2)
            if loose > 0:
                rows.append({"slot": "", "spool": None, "grams": loose})
            await self.async_edit_print(rec["id"], rows)
        self.data["notices"].pop(f"past_{slot}", None)
        self._dismiss("unassigned")
        return len(past)

    def _remember_ams(self, slot: str, spool: dict) -> None:
        """Remember what the AMS reports for this spool, so it is paired exactly next time."""
        info = self.tray_info(slot)
        if not info or info["empty"] or not info["type"]:
            return
        if logic.mat_base(info["type"]) != logic.mat_base(spool.get("material")):
            return
        spool["ams_color"] = info["color"]
        if info.get("tag"):
            for other in self.data["spools"].values():
                if other is not spool and other.get("ams_tag") == info["tag"]:
                    other.pop("ams_tag", None)
            spool["ams_tag"] = info["tag"]

    async def async_set_tare(self, brand: str, grams: float) -> None:
        brand = (brand or "").strip()
        if not brand:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="brand_required")
        self.data["tares"] = {k: v for k, v in self.data["tares"].items() if k.lower() != brand.lower()}
        self.data["tares"][brand] = round(float(grams), 1)
        self._save()
        self._update()

    async def async_import(self, items: list[dict[str, Any]], update_existing: bool = True) -> dict[str, Any]:
        """Add spools from a list (a CSV file read by the card). Spools whose code exists are updated."""
        added = updated = skipped = 0
        errors: list[dict[str, Any]] = []
        for row, item in enumerate(items, 1):
            fields = {k: v for k, v in (item or {}).items() if k in SPOOL_FIELDS}
            for key in ("empty", "archived", "estimate"):
                if key in fields:
                    fields[key] = logic.truthy(fields[key])
            if not any(fields.get(k) for k in ("code", "material", "color_name", "brand")):
                skipped += 1
                continue
            try:
                existing = self.find(str(fields.get("code") or "")) if fields.get("code") else None
                if existing is not None:
                    if not update_existing:
                        skipped += 1
                        continue
                    fields.pop("code", None)
                    await self.async_update_spool(existing["id"], fields)
                    updated += 1
                else:
                    await self.async_add_spool(fields)
                    added += 1
            except ServiceValidationError as err:
                errors.append({"row": row, "error": str(err) or err.translation_key})
        return {"added": added, "updated": updated, "skipped": skipped, "errors": errors}

    async def async_set_brand(self, brand: str, abbreviation: str | None, tare: float | None) -> dict:
        """Add a brand of your own, or change the code abbreviation or empty spool weight of one."""
        name = (brand or "").strip()
        if not name:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="brand_required")
        abbr = logic.valid_abbr(abbreviation) if abbreviation not in (None, "") else logic.brand_abbr(name, self.data["brands"])
        if not abbr:
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="bad_abbr", translation_placeholders={"abbr": str(abbreviation)}
            )
        for other in self.brands():
            if other["name"].lower() != name.lower() and other["abbr"] == abbr:
                raise ServiceValidationError(
                    translation_domain=DOMAIN,
                    translation_key="abbr_taken",
                    translation_placeholders={"abbr": abbr, "brand": other["name"]},
                )
        self.data["brands"] = {k: v for k, v in self.data["brands"].items() if k.lower() != name.lower()}
        self.data["brands"][name] = abbr
        # a new spelling of an own brand renames its spools and templates
        logic.unify_brands(self.data["spools"].values(), self.data["templates"].values(), [*BRANDS, *self.data["brands"]])
        if tare is not None:
            self.data["tares"] = {k: v for k, v in self.data["tares"].items() if k.lower() != name.lower()}
            self.data["tares"][name] = round(float(tare), 1)
        self._save()
        self._update()
        return {"brand": name, "abbreviation": abbr}

    async def async_set_material(self, material: str, prefix: str | None, remove: bool = False) -> dict:
        """Add a material of your own with its code prefix, change the prefix, or remove it."""
        name = (material or "").strip()
        if not name:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="material_required")
        if any(m.lower() == name.lower() for m in MATERIALS):
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="material_builtin", translation_placeholders={"material": name}
            )
        mats = {k: v for k, v in self.data["materials"].items() if k.lower() != name.lower()}
        if remove:
            self.data["materials"] = mats
            self._save()
            self._update()
            return {"material": name, "removed": True}
        taken = logic.builtin_prefixes() | set(mats.values())
        if prefix in (None, ""):
            code = logic.own_material_prefix(name, self.data["materials"]) or logic.material_prefix_auto(name, taken)
        else:
            code = logic.valid_abbr(prefix)
            if not code:
                raise ServiceValidationError(
                    translation_domain=DOMAIN, translation_key="bad_abbr", translation_placeholders={"abbr": str(prefix)}
                )
        if code in taken:
            owner = next((k for k, v in mats.items() if v == code), None) or next(
                (m for m in MATERIALS if logic.code_prefix(m, "") == code), code
            )
            raise ServiceValidationError(
                translation_domain=DOMAIN,
                translation_key="abbr_taken",
                translation_placeholders={"abbr": code, "brand": owner},
            )
        mats[name] = code
        self.data["materials"] = mats
        self._save()
        self._update()
        return {"material": name, "code_prefix": code}

    # ---- templates: everything of a spool except its colour

    def templates(self) -> list[dict[str, Any]]:
        return sorted((dict(t) for t in self.data["templates"].values()), key=lambda t: str(t.get("name") or "").lower())

    def _template(self, ident: Any) -> dict[str, Any]:
        key = str(ident or "").strip()
        tpls = self.data["templates"]
        tpl = tpls.get(key) or next((t for t in tpls.values() if str(t.get("name") or "").lower() == key.lower()), None)
        if tpl is None:
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="template_not_found", translation_placeholders={"template": key}
            )
        return tpl

    async def async_save_template(self, fields: dict[str, Any]) -> dict:
        """Save a template from a spool and/or the given fields. With `template` that template is changed (renamed);
        a new template with the name of an existing one replaces it."""
        old = self._template(fields["template"]) if fields.get("template") else None
        data: dict[str, Any] = {k: old.get(k) for k in TEMPLATE_FIELDS} if old else {}
        if fields.get("spool"):
            spool = self._require(fields["spool"])
            data.update({k: spool.get(k) for k in TEMPLATE_FIELDS})
        data.update(self._clean({k: fields[k] for k in TEMPLATE_FIELDS if k in fields}))
        data = {k: data.get(k) for k in TEMPLATE_FIELDS}
        for key in ("brand", "material", "finish"):
            data[key] = data[key] or ""
        if not old and not data["brand"] and not data["material"]:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="template_fields")
        name = str(fields.get("name") or "").strip() or (old or {}).get("name") or logic.template_name(data)
        same = next((t for t in self.data["templates"].values() if str(t.get("name") or "").lower() == name.lower()), None)
        if old and same and same["id"] != old["id"]:
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="template_exists", translation_placeholders={"template": name}
            )
        tid = (old or same or {}).get("id") or uuid.uuid4().hex[:8]
        tpl = {"id": tid, "name": name, **data}
        self.data["templates"][tid] = tpl
        self._save()
        self._update()
        return {"template": dict(tpl)}

    async def async_remove_template(self, ident: Any) -> dict:
        tpl = self._template(ident)
        self.data["templates"].pop(tpl["id"], None)
        self._save()
        self._update()
        return {"removed": tpl["name"]}

    # ------------------------------------------------------------ maintenance

    @property
    def print_hours(self) -> float:
        return round((logic.num(self.data.get("print_s")) or 0.0) / 3600, 1)

    def maint(self) -> list[dict[str, Any]]:
        rows = logic.maint_status(self.data["maint"], self.print_hours)
        for row in rows:
            if row.get("kind") == "plate":
                row["now"] = row["id"] == self.data.get("plate")
        return rows

    def _task_name(self, task: dict) -> str:
        if task.get("kind") == "custom":
            return task.get("name") or "?"
        label = text(self.language, f"maint_{task.get('kind')}")
        if task.get("kind") == "plate" and task.get("name"):
            return f"{label}: {task['name']}"
        return label

    def _check_maint(self) -> None:
        """One notification per due task, until it is done (or no longer due)."""
        notices = self.data["notices"]
        for t in self.maint():
            key = f"maint_{t['id']}"
            if not t["due"]:
                if notices.pop(key, None) is not None:
                    self._dismiss(key)
                continue
            if key in notices:
                continue
            notices[key] = "due"
            lang = self.language
            self._notify(
                key,
                text(lang, "maint_title"),
                text(lang, "maint_body", task=self._task_name(t), printer=self.printer_name, hours=f"{t['used_h']:.0f}"),
                actions=[{"action": f"{ACT}|maint|{self.entry.entry_id}|{t['id']}", "title": text(lang, "act_done")}],
            )

    def _maint_changed(self) -> None:
        self._check_maint()
        self._save()
        self._update()

    def _task(self, task_id: Any) -> dict:
        task = self.data["maint"].get(str(task_id or ""))
        if task is None:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="task_not_found")
        return task

    async def async_save_maint(self, task_id: str | None, kind: str, name: str | None, every_h: Any) -> dict:
        """Add a maintenance task (or build plate), or change the interval (and name of a custom task or plate) of one."""
        every = logic.num(every_h)
        if every is None or every < 0:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="bad_number", translation_placeholders={"field": "every_h"})
        if task_id:
            task = self._task(task_id)
            new_name = str(name or "").strip()
            if task["kind"] == "custom" and new_name:
                task["name"] = new_name
            elif task["kind"] == "plate" and new_name:
                task["name"] = new_name[:PLATE_NAME_MAX]
        else:
            if kind not in ("plate", "lube", "nozzle", "custom"):
                raise ServiceValidationError(translation_domain=DOMAIN, translation_key="bad_task_kind")
            name = str(name or "").strip()
            if kind == "custom" and not name:
                raise ServiceValidationError(translation_domain=DOMAIN, translation_key="task_name")
            plates = [t for t in self.data["maint"].values() if t.get("kind") == "plate"]
            if kind == "plate" and plates and not name:
                raise ServiceValidationError(translation_domain=DOMAIN, translation_key="plate_name")
            tid = kind if kind != "custom" and kind not in self.data["maint"] else uuid.uuid4().hex[:6]
            task = {"id": tid, "kind": kind, "name": name if kind == "custom" else "", "every_h": 0.0, "last_h": self.print_hours, "last_at": ""}
            if kind == "plate":  # a new plate has printed nothing yet
                task.update({"name": name[:PLATE_NAME_MAX], "last_h": 0.0, "print_s": 0.0})
                if not plates:
                    self.data["plate"] = tid
            self.data["maint"][tid] = task
        task["every_h"] = round(every, 1)
        self._maint_changed()
        return {"task": dict(task)}

    async def async_maint_done(self, task_id: str) -> dict:
        task = self._task(task_id)
        hours = self.print_hours
        if task["kind"] == "plate":
            hours = round((logic.num(task.get("print_s")) or 0.0) / 3600, 1)
        task["last_h"], task["last_at"] = hours, dt_util.now().date().isoformat()
        self._dismiss(f"maint_{task['id']}")
        self.data["notices"].pop(f"maint_{task['id']}", None)
        self._maint_changed()
        return {"task": dict(task)}

    async def async_remove_maint(self, task_id: str) -> dict:
        task = self._task(task_id)
        self.data["maint"].pop(task["id"], None)
        if self.data.get("plate") == task["id"]:
            self.data["plate"] = next((i for i, t in self.data["maint"].items() if t.get("kind") == "plate"), "")
        if self.data["notices"].pop(f"maint_{task['id']}", None) is not None:
            self._dismiss(f"maint_{task['id']}")
        self._maint_changed()
        return {"removed": task["id"]}

    async def async_set_plate(self, plate_id: str) -> dict:
        """The build plate that is in the printer now."""
        task = self.data["maint"].get(str(plate_id or ""))
        if task is None or task.get("kind") != "plate":
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="plate_not_found")
        self.data["plate"] = task["id"]
        self._maint_changed()
        return {"plate": task["id"]}

    # ------------------------------------------------------------ projects and report

    def _all_prints(self) -> list[dict]:
        return [r for m in self.inv.printers() for r in m.data["prints"]]

    def projects(self) -> list[dict[str, Any]]:
        """Projects with their costs and selling price over the prints of all printers; open ones first, newest first."""
        records = self._all_prints()
        active = self.data.get("active_project") or ""
        out = [
            {**p, **logic.project_totals(p, records), "active": p["id"] == active}
            for p in (self.data.get("projects") or {}).values()
        ]
        out.sort(key=lambda p: str(p.get("created") or ""), reverse=True)
        out.sort(key=lambda p: bool(p.get("closed")))
        return out

    def _projects_changed(self) -> None:
        self._save()
        for m in self.inv.printers():
            if m is not self:
                m._save_own()
        for m in self.inv.printers():
            m._update()

    def _project(self, ident: Any) -> dict:
        project = (self.data.get("projects") or {}).get(str(ident or ""))
        if project is None:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="project_not_found")
        return project

    async def async_save_project(self, fields: dict[str, Any]) -> dict:
        """Add a project or change one (`project` = its id). `active` sets or clears where new prints go."""
        projects = self.data["projects"]
        if fields.get("project"):
            project = self._project(fields["project"])
        else:
            name = str(fields.get("name") or "").strip()
            if not name:
                raise ServiceValidationError(translation_domain=DOMAIN, translation_key="project_name")
            project = {
                "id": uuid.uuid4().hex[:8],
                "name": name,
                "customer": "",
                "pieces": 1,
                "extra": 0.0,
                "margin": 30.0,
                "closed": False,
                "note": "",
                "created": dt_util.now().date().isoformat(),
            }
            projects[project["id"]] = project
        for key in ("name", "customer", "note"):
            if fields.get(key) is not None and (key != "name" or str(fields[key]).strip()):
                project[key] = str(fields[key]).strip()
        for key in ("extra", "margin"):
            if fields.get(key) is not None:
                v = logic.num(fields[key])
                if v is None or v < 0:
                    raise ServiceValidationError(translation_domain=DOMAIN, translation_key="bad_number", translation_placeholders={"field": key})
                project[key] = round(v, 2)
        if fields.get("pieces") is not None:
            v = logic.num(fields["pieces"])
            if v is None or v < 1:
                raise ServiceValidationError(translation_domain=DOMAIN, translation_key="bad_number", translation_placeholders={"field": "pieces"})
            project["pieces"] = int(v)
        if fields.get("closed") is not None:
            project["closed"] = bool(fields["closed"])
        if fields.get("active") is True and not project["closed"]:
            self.data["active_project"] = project["id"]
        elif fields.get("active") is False and self.data.get("active_project") == project["id"]:
            self.data["active_project"] = ""
        if project["closed"] and self.data.get("active_project") == project["id"]:
            self.data["active_project"] = ""
        self._projects_changed()
        return {"project": {**project, **logic.project_totals(project, self._all_prints())}}

    async def async_remove_project(self, ident: Any) -> dict:
        project = self._project(ident)
        self.data["projects"].pop(project["id"], None)
        if self.data.get("active_project") == project["id"]:
            self.data["active_project"] = ""
        for m in self.inv.printers():
            for r in m.data["prints"]:
                if r.get("project") == project["id"]:
                    r.pop("project", None)
        self._projects_changed()
        return {"removed": project["name"]}

    async def async_set_print_project(self, print_id: str, project: Any) -> dict:
        """Put a recorded print (of any printer) into a project, or take it out with an empty project."""
        if project:
            project = self._project(project)["id"]
        for m in self.inv.printers():
            rec = next((r for r in m.data["prints"] if r.get("id") == print_id), None)
            if rec is not None:
                if project:
                    rec["project"] = project
                else:
                    rec.pop("project", None)
                self._projects_changed()
                return {"print": rec}
        raise ServiceValidationError(translation_domain=DOMAIN, translation_key="print_not_found")

    def report(self, month: str) -> dict[str, Any]:
        """The month's prints of all printers with totals, for bookkeeping (CSV / PDF in the card)."""
        printers = self.inv.printers()
        res = logic.report(month, [(m.printer_name, m.data["prints"]) for m in printers], self.data.get("projects") or {}, self._month)
        return {**res, "currency": self.currency, "printers": [m.printer_name for m in printers]}

    def materials(self) -> list[dict[str, Any]]:
        """Built-in materials by group and materials of your own, with the start of their codes."""
        out = [
            {"name": m, "prefix": logic.code_prefix(m, ""), "group": group}
            for group, names in MATERIAL_GROUPS.items()
            for m in names
        ]
        out += [{"name": k, "prefix": v, "group": "own"} for k, v in sorted(self.data["materials"].items(), key=lambda x: x[0].lower())]
        out.append({"name": "Other", "prefix": "X", "group": "other"})
        return out

    def brands(self) -> list[dict[str, Any]]:
        """Known brands, brands of your own and brands of spools in stock, with code abbreviation and empty spool weight."""
        names: dict[str, str] = {}
        for name in list(BRANDS) + list(self.data["brands"]) + [str(s.get("brand") or "").strip() for s in self.data["spools"].values()]:
            if name and name.lower() not in names:
                names[name.lower()] = name
        used: dict[str, int] = {}
        for s in self.data["spools"].values():
            if logic.is_active(s) and s.get("brand"):
                used[str(s["brand"]).strip().lower()] = used.get(str(s["brand"]).strip().lower(), 0) + 1
        out = []
        for low, name in names.items():
            tare, src = logic.tare_for({"brand": name}, self.data["tares"])
            out.append(
                {
                    "name": name,
                    "abbr": logic.brand_abbr(name, self.data["brands"]),
                    "tare": tare,
                    "tare_src": src,
                    "known": any(b.lower() == low for b in BRANDS),
                    "own": any(b.lower() == low for b in self.data["brands"]),
                    "spools": used.get(low, 0),
                }
            )
        return sorted(out, key=lambda b: b["name"].lower())

    async def async_add_from_slot(self, slot: str, remaining_g: float | None, brand: str | None) -> dict:
        slot = self._valid_slot(slot)
        info = self.tray_info(slot)
        if not info or info["empty"] or not info["type"]:
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="slot_empty", translation_placeholders={"slot": slot}
            )
        color = info["color"] or "#888888"
        spool = await self.async_add_spool(
            {
                "brand": brand or logic.bambu_brand(info.get("name")),
                "material": logic.material_from_tray(info["type"]),
                "product": logic.product_name(info.get("name"), "", info["type"]) if logic.bambu_brand(info.get("name")) else "",
                "color_name": info.get("color_name") or logic.guess_color_name(color, self.language),
                "color": color,
                "remaining_g": remaining_g if remaining_g is not None else 1000,
                "estimate": remaining_g is None,
                "location": "AMS",
                "slot": slot,
            }
        )
        stored = self.data["spools"].get(spool["id"])
        if stored is not None:
            self._remember_ams(slot, stored)
            self._save()
        return spool

    # ------------------------------------------------------------ Bambu Filament Manager import

    def _fm_known(self) -> bool:
        """Whether ha-bambulab has a Filament Inventory entry (checked at most once a minute: it walks the entity registry)."""
        now = time.monotonic()
        if now - getattr(self, "_fm_at", -1e9) > 60:
            self._fm_at, self._fm_has = now, self.fm_entity() is not None
        return self._fm_has

    def fm_entity(self) -> str | None:
        """The 'Filament inventory' sensor of ha-bambulab (Bambu Cloud Filament Manager), if it exists."""
        for entry in er.async_get(self.hass).entities.values():
            uid = str(entry.unique_id)
            if entry.platform == BAMBU_DOMAIN and entry.domain == "sensor" and uid.startswith("filament_inventory_") and uid.endswith("_filament_inventory"):
                return entry.entity_id
        return None

    def _fm_items(self) -> list[dict]:
        eid = self.fm_entity()
        state = self.hass.states.get(eid) if eid else None
        if state is None:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="fm_not_found")
        items = state.attributes.get("spools")
        return [i for i in items if isinstance(i, dict)] if isinstance(items, list) else []

    def fm_fill_products(self, plan: dict[str, list[dict]] | None = None) -> int:
        """Spools imported before 1.2 got only the base material: give linked spools the exact product name
        from the Filament Manager ("PLA Basic", "PLA+ 2.0"). Only an empty field is filled; nothing else changes."""
        if plan is None:
            try:
                plan = logic.fm_plan(self._fm_items(), list(self.data["spools"].values()))
            except ServiceValidationError:
                return 0
        filled = 0
        for row in plan["linked"]:
            spool = self.data["spools"].get(row.get("spool_id") or "")
            if spool is not None and row.get("product") and not spool.get("product"):
                before = dict(spool)
                spool["product"] = row["product"]
                self.inv.follow_rating(before, spool, copy=True)
                filled += 1
        if filled:
            self._after_inventory_change()
        return filled

    def fm_preview(self) -> dict[str, Any]:
        plan = logic.fm_plan(self._fm_items(), list(self.data["spools"].values()))
        self.fm_fill_products(plan)
        last = self.data.get("fm_last") or {}
        return {**plan, "entity_id": self.fm_entity(), "can_undo": bool(last.get("added") or last.get("linked"))}

    async def async_fm_import(self, add: list[str] | None, link: dict[str, str] | None) -> dict[str, Any]:
        """Add the chosen Filament Manager spools; link the others to spools we already have. Our spools keep their grams.

        A link replaces an fm_id whose entry is gone from the Filament Manager (Bambu replaces entries, for example
        with an RFID one). An entry that is both added and linked is only linked, so no duplicate is made.
        """
        plan = logic.fm_plan(self._fm_items(), list(self.data["spools"].values()))
        rows = {r["fm_id"]: r for k in ("add", "same", "linked") for r in plan[k]}
        wanted = [str(x) for x in (add if add is not None else [r["fm_id"] for r in plan["add"]])]
        if link is None:
            link = {}
        added: list[str] = []
        linked: list[str] = []
        before: dict[str, str] = {}
        taken = {str(sp["fm_id"]) for sp in self.data["spools"].values() if sp.get("fm_id")}
        for fid, spool_id in link.items():
            fid = str(fid)
            spool = self.data["spools"].get(str(spool_id))
            old = str(spool.get("fm_id") or "") if spool is not None else ""
            if spool is None or fid not in rows or fid in taken or old in rows:
                continue
            if old:
                before[spool["id"]] = old
            spool["fm_id"] = fid
            taken.add(fid)
            linked.append(spool["id"])
        for fid in wanted:
            if fid in taken:
                continue
            row = rows.get(fid)
            if row is None or row in plan["linked"]:
                continue
            fields = {k: row[k] for k in ("brand", "material", "product", "finish", "color", "net_g", "remaining_g", "note")}
            fields["color_name"] = logic.guess_color_name(fields["color"], self.language)
            spool = await self.async_add_spool(fields)
            stored = self.data["spools"][spool["id"]]
            stored["fm_id"] = fid
            stored["estimate"] = False
            taken.add(fid)
            added.append(spool["id"])
        self.data["fm_last"] = {"at": time.time(), "added": added, "linked": linked, "before": before}
        self._after_inventory_change()
        self.fm_fill_products()
        return {"added": len(added), "linked": len(linked), "diff": len(plan["diff"])}

    async def async_fm_undo(self) -> dict[str, Any]:
        """Take back the last Filament Manager import: remove the spools it added, unless they were used meanwhile."""
        last = self.data.get("fm_last") or {}
        if not (last.get("added") or last.get("linked")):
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="fm_nothing_to_undo")
        used = self.inv.used_spools()
        removed = kept = 0
        for sid in last.get("added", []):
            spool = self.data["spools"].get(sid)
            if spool is None:
                continue
            if sid in used or self.inv.where(sid):
                spool.pop("fm_id", None)
                kept += 1
                continue
            self.data["spools"].pop(sid)
            self.inv.forget_spool(sid)
            removed += 1
        before = last.get("before") or {}
        for sid in last.get("linked", []):
            spool = self.data["spools"].get(sid)
            if spool is None:
                continue
            if before.get(sid):
                spool["fm_id"] = before[sid]
            else:
                spool.pop("fm_id", None)
        self.data["fm_last"] = {}
        self._after_inventory_change()
        return {"removed": removed, "kept": kept, "unlinked": len(last.get("linked", []))}

    async def async_revert_print(self, print_id: str | None) -> dict:
        prints = self.data["prints"]
        # without an id the last print is meant: not one that still waits for its grams (1.6.2)
        rec = next((p for p in prints if (p["id"] == print_id if print_id is not None else not p.get("missing")) and not p.get("reverted")), None)
        if rec is None:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="print_not_found")
        if rec.get("missing"):
            self.data.get("gcode_offer", {}).pop(rec["id"], None)
            self._dismiss(f"gcode_{rec['id']}")
        for part in rec.get("parts", []):
            spool = self.data["spools"].get(part.get("spool_id") or "")
            if spool is not None:
                _give_back(spool, part)
        self.data["unassigned_g"] = round(max(0.0, self.data["unassigned_g"] - (rec.get("unassigned_g") or 0)), 2)
        rec["reverted"] = True
        self._stat_add(rec, -1)
        self._after_inventory_change()
        return rec

    async def async_edit_print(
        self, print_id: str, parts: list[dict[str, Any]], state: str | None = None, source: dict[str, Any] | None = None
    ) -> dict:
        """Correct a recorded print: which spool printed each part and how many grams.

        A print that waited for its grams (`missing`) becomes a normal one as soon as it has some (1.6.2); `source` is the sliced file.

        The old spools get their grams back, the new ones lose them; costs and the month
        statistics follow. A part without a spool counts as filament without a slot.
        """
        rec = next((p for p in self.data["prints"] if p["id"] == print_id and not p.get("reverted")), None)
        if rec is None:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="print_not_found")
        old = {p["spool_id"]: p for p in rec.get("parts", []) if p.get("spool_id")}
        new_parts: list[dict[str, Any]] = []
        for item in parts:
            grams = logic.num(item.get("grams"))
            if grams is None or grams < 0:
                raise ServiceValidationError(
                    translation_domain=DOMAIN, translation_key="bad_number", translation_placeholders={"field": "grams"}
                )
            ident = item.get("spool") or None
            if ident is None:
                spool_id, code = None, None
            elif ident in old and ident not in self.data["spools"]:
                spool_id, code = ident, old[ident].get("code")  # the spool was deleted since: keep it
            else:
                spool = self._require(ident)
                spool_id, code = spool["id"], spool.get("code")
            if grams > 0:
                new_parts.append({"slot": str(item.get("slot") or ""), "spool_id": spool_id, "code": code, "grams": round(grams, 2)})
        self._stat_add(rec, -1)
        for part in rec.get("parts", []):
            spool = self.data["spools"].get(part.get("spool_id") or "")
            if spool is not None:
                _give_back(spool, part)
        unassigned = 0.0
        for part in new_parts:
            spool = self.data["spools"].get(part["spool_id"] or "")
            if part["spool_id"] is None:
                unassigned += part["grams"]
            elif spool is not None:
                _take(spool, part)
        material, guessed, each = logic.material_cost(
            [(self.data["spools"].get(p["spool_id"] or ""), p["grams"]) for p in new_parts], self.spools()
        )
        for part, cost in zip(new_parts, each):
            sp = self.data["spools"].get(part["spool_id"] or "") or {}
            part["cost"], part["material"], part["brand"] = cost, sp.get("material") or "", sp.get("brand") or ""
            part["color"], part["color_name"] = sp.get("color") or "", sp.get("color_name") or ""
        cost = dict(rec.get("cost") or {})
        if cost:
            cost["material"] = round(material, 2)
            cost["total"] = round(material + (logic.num(cost.get("energy")) or 0.0), 2)
            cost["price_guessed"] = guessed
        self.data["unassigned_g"] = round(max(0.0, self.data.get("unassigned_g", 0.0) - (rec.get("unassigned_g") or 0) + unassigned), 2)
        rec.update(
            {
                "parts": new_parts,
                "unassigned_g": round(unassigned, 2),
                "total_g": round(sum(p["grams"] for p in new_parts), 2),
                "cost": cost or rec.get("cost"),
                "edited": True,
                **({"state": state} if state else {}),
                **({"source": source} if source else {}),
            }
        )
        if rec.get("missing") and rec["total_g"] > 0:
            rec.pop("missing", None)
            self.data["print_count"] += 1
            self.data.get("gcode_offer", {}).pop(print_id, None)
            self._dismiss(f"gcode_{print_id}")
            self.hass.bus.async_fire(EVENT_PRINT_RECORDED, deepcopy(rec))
        self._stat_add(rec)
        self._after_inventory_change()
        return rec

    def _net_from_gross(self, spool: dict, gross: Any, tare: Any) -> float:
        g = logic.num(gross)
        if g is None or g < 0:
            raise ServiceValidationError(
                translation_domain=DOMAIN, translation_key="bad_number", translation_placeholders={"field": "gross_g"}
            )
        t = logic.num(tare)
        if t is None:
            t, _src = logic.tare_for(spool, self.data["tares"])
        return round(max(0.0, g - t), 1)

    def _valid_slot(self, slot: Any) -> str:
        s = str(slot).strip().lower()
        if s in ("external", "ext1", "vt"):
            s = EXT
        if s not in self.trays:
            raise ServiceValidationError(
                translation_domain=DOMAIN,
                translation_key="unknown_slot",
                translation_placeholders={"slot": str(slot), "slots": ", ".join(self.slots)},
            )
        return s

    def _set_slot(self, slot: str, spool_id: str | None, release: bool = True) -> None:
        old = self.data["slots"].get(slot)
        if old == spool_id:
            return
        # a spool can only sit in one slot, also across printers
        if spool_id and release and len(self.inv.managers) > 1:
            self.inv.release(spool_id, keep=(self, slot))
        if spool_id:
            for s, sid in list(self.data["slots"].items()):
                if sid == spool_id and s != slot:
                    self._record_swap(s, sid, None)
                    self.data["slots"].pop(s, None)
        self._record_swap(slot, old, spool_id)
        if spool_id:
            self.data["slots"][slot] = spool_id
        else:
            self.data["slots"].pop(slot, None)

    def _record_swap(self, slot: str, old: str | None, new: str | None) -> None:
        job = self.data["job"]
        if job is None or old == new:
            return
        self._snapshot()
        job["swaps"].append({"slot": slot, "progress": job.get("progress") or 0, "old": old, "new": new})

    def _after_inventory_change(self) -> None:
        self.inv.changed(self)

    # ------------------------------------------------------------ views

    def summary(self) -> dict[str, Any]:
        active = [s for s in self.data["spools"].values() if logic.is_active(s)]
        value = 0.0
        for s in active:
            price, net = logic.num(s.get("price")), logic.num(s.get("net_g")) or 1000
            if price:
                value += price * (logic.num(s.get("remaining_g")) or 0) / net
        return {
            "spools": len(active),
            "total_g": round(sum(logic.num(s.get("remaining_g")) or 0 for s in active), 1),
            "value": round(value, 2),
        }

    def snapshot_for_panel(self) -> dict[str, Any]:
        spools = []
        for sp in self.spools(include_archived=True):
            tare, src = logic.tare_for(sp, self.data["tares"])
            row = {**sp, "tare_eff": tare, "tare_src": src, "slot": self.slot_of(sp["id"]), "line": logic.line_key(sp)}
            rating = self.data["ratings"].get(logic.rating_key(sp))
            row["rating"] = dict(rating) if rating else None
            here = None if row["slot"] else self.inv.where(sp["id"])
            if here:
                row["elsewhere"] = f"{here[0].printer_name} · {here[0].slot_label(here[1], self.language)}"
            spools.append(row)
        ams_humidity = self.ams_humidity()
        return {
            "spools": spools,
            "slots": {
                slot: {
                    "spool_id": self.data["slots"].get(slot),
                    "tray": self.tray_info(slot),
                    "mismatch": self.mismatch.get(slot),
                    "label": self.slot_label(slot),
                }
                for slot in self.slots
            },
            "prints": self.data["prints"][:50],
            "tares": self.data["tares"],
            "brands": self.brands(),
            "materials": self.materials(),
            "templates": self.templates(),
            "low": self.low(),
            "ordered": dict(self.data.get("ordered") or {}),
            "shop": deepcopy(self.data["shop"]),
            "shelf_view": self.inv.shelf_view() if self.inv.shelf_shared else None,
            "threshold": self.threshold,
            "unassigned_g": self.data["unassigned_g"],
            "print_count": self.data["print_count"],
            "job": self.data["job"],
            "job_cost": self.job_cost(),
            "subs": self._panel_subs(),
            "months": self.month_stats(),
            "stats": self.stats(),
            "dry_days": int(self.options.get(CONF_DRY_DAYS, DEFAULT_DRY_DAYS) or 0),
            "stock_days": int(self.options.get(CONF_STOCK_DAYS, DEFAULT_STOCK_DAYS) or 0),
            "print_hours": self.print_hours,
            "maint": self.maint(),
            "projects": self.projects(),
            "active_project": self.data.get("active_project") or "",
            "price_kg": logic.price_per_kg(list(self.data["spools"].values())),
            "humidity": self._panel_humidity(ams_humidity),
            "ams_humidity": ams_humidity,
            "currency": self.currency,
            "summary": self.summary(),
            "entry_id": self.entry.entry_id,
            "fm": self._fm_known(),
            "gcode_on": bool(self.gcode_dir),
            "gcode_files": self.files_3mf(),
            "printers": [{"entry_id": m.entry.entry_id, "name": m.printer_name, **m.chip()} for m in self.inv.printers()],
            "printer": {
                "name": self.printer_name,
                "model": self.model,
                "units": self.units,
                "entities": {**self.display, **self.entities, **({ROLE_CAMERA: cam} if (cam := self.options.get(CONF_CAMERA)) else {})},
                "trays": self.trays,
            },
        }


def _g(value: Any) -> str:
    v = logic.num(value) or 0
    return f"{v:.0f}"


def _spool_name(spool: dict | None) -> str:
    if not spool:
        return "-"
    name = " ".join(x for x in (spool.get("color_name"), spool.get("product") or spool.get("material")) if x)
    return f"{spool.get('code')} {name}".strip()
