"""Pictures of the prints (1.7.0): taken while a print runs, kept with its history record, served to the card."""

from __future__ import annotations

import asyncio
from datetime import timedelta
import io
import json
import os
from types import SimpleNamespace
from unittest.mock import patch

import pytest
from PIL import Image, ImageDraw
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_fire_time_changed
import voluptuous as vol

from homeassistant.components.notify import NotifyEntityFeature
from homeassistant.config_entries import ConfigSubentryData
from homeassistant.core import HomeAssistant, SupportsResponse
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util

from custom_components.bambu_filament_organiser import pictures
from custom_components.bambu_filament_organiser.const import DOMAIN

from .conftest import SERIAL, P
from .test_integration import _finish, _print, add_image, notes, setup, svc


def png(colour=(200, 30, 30, 255), size=(900, 600)) -> bytes:
    """A solid ellipse in the middle of a transparent picture."""
    img = Image.new("RGBA", size, (0, 0, 0, 0))
    ImageDraw.Draw(img).ellipse((size[0] // 6, size[1] // 6, size[0] * 5 // 6, size[1] * 5 // 6), fill=colour)
    out = io.BytesIO()
    img.save(out, "PNG")
    return out.getvalue()


class Cover:
    """The cover image entity of ha-bambulab and what async_get_image answers for it."""

    def __init__(self, hass: HomeAssistant, entity_id: str) -> None:
        self.hass, self.entity_id = hass, entity_id
        self.calls = 0
        self.content = png()
        self.error: Exception | None = None
        self.hold: asyncio.Event | None = None

    async def show(self, stamp: str) -> None:
        self.hass.states.async_set(self.entity_id, stamp)
        await self.hass.async_block_till_done()

    async def get(self, hass, entity_id, timeout=10):
        assert entity_id == self.entity_id and timeout == 10
        self.calls += 1
        if self.hold:
            await self.hold.wait()
        if self.error:
            raise self.error
        return SimpleNamespace(content=self.content, content_type="image/png")


@pytest.fixture
async def cover(hass: HomeAssistant, bambu, tmp_path):
    hass.config.config_dir = str(tmp_path)
    entity_id = add_image(hass, bambu, f"{SERIAL}_cover_image", "a1_cover", "cover_image")
    hass.states.async_set(entity_id, "2026-01-01T10:00:00")  # the picture of some earlier print
    fake = Cover(hass, entity_id)
    with patch("homeassistant.components.image.async_get_image", fake.get):
        yield fake


async def ready(hass, bambu):
    entry = await setup(hass, bambu)
    await svc(hass, "add_spool", {"material": "PLA", "color_name": "Black", "color": "#000000", "remaining_g": 800, "slot": "1"})
    return entry, entry.runtime_data


def files(hass, entry) -> list[str]:
    folder = pictures.folder(hass, entry.entry_id)
    return sorted(os.listdir(folder)) if os.path.isdir(folder) else []


async def test_capture_and_rename(hass: HomeAssistant, bambu, cover) -> None:
    entry, mgr = await ready(hass, bambu)
    await _print(hass, name="Vase")
    assert cover.calls == 0 and files(hass, entry) == []  # still the earlier print's picture
    await cover.show("2026-02-01T10:00:00")
    assert cover.calls == 1 and files(hass, entry) == ["job.webp"]
    hass.states.async_set(P + "priebeh_tlace", "70")  # the same picture is taken once
    await hass.async_block_till_done()
    assert cover.calls == 1
    await _finish(hass)
    rec = mgr.data["prints"][0]
    assert rec["pic"] is True and files(hass, entry) == [f"{rec['id']}.webp"]
    assert mgr.data["last_pic"] == "2026-02-01T10:00:00"
    assert mgr.snapshot_for_panel()["prints"][0]["pic"] is True
    with Image.open(os.path.join(pictures.folder(hass, entry.entry_id), f"{rec['id']}.webp")) as img:
        assert img.format == "WEBP" and img.mode == "RGBA" and max(img.size) <= 480
    assert cover.calls == 1


async def test_stale_picture_is_not_used_unless_the_same_file_prints_again(hass: HomeAssistant, bambu, cover) -> None:
    entry, mgr = await ready(hass, bambu)
    await _print(hass, name="Vase")
    await cover.show("2026-02-01T10:00:00")
    await _finish(hass)
    # another file: the entity still shows the vase
    await _print(hass, name="Hook")
    await _finish(hass)
    assert "pic" not in mgr.data["prints"][0] and cover.calls == 1
    # the hook again, its picture never changes: not the hook's last one either, it never had one; past 10 % it is reused
    await _print(hass, name="Hook")
    await _finish(hass)
    assert mgr.data["prints"][0]["pic"] is True and cover.calls == 2
    assert len(files(hass, entry)) == 2


async def test_short_print_fetches_at_the_end(hass: HomeAssistant, bambu, cover) -> None:
    entry, mgr = await ready(hass, bambu)
    cover.error = RuntimeError("not there yet")
    await _print(hass, name="Tiny")
    await cover.show("2026-02-01T10:00:00")
    assert files(hass, entry) == []
    cover.error = None
    await _finish(hass)
    assert mgr.data["prints"][0]["pic"] is True
    assert files(hass, entry) == [f"{mgr.data['prints'][0]['id']}.webp"]


@pytest.mark.parametrize("error", [RuntimeError("boom"), TimeoutError()])
async def test_picture_failure_does_not_break_recording(hass: HomeAssistant, bambu, cover, error) -> None:
    entry, mgr = await ready(hass, bambu)
    cover.error = error
    await _print(hass, name="Vase")
    await cover.show("2026-02-01T10:00:00")
    for p in ("60", "70", "80", "90", "95"):
        hass.states.async_set(P + "priebeh_tlace", p)
        await hass.async_block_till_done()
    assert cover.calls == 3  # given up for this picture
    await _finish(hass)
    assert mgr.data["prints"][0]["total_g"] == 10 and "pic" not in mgr.data["prints"][0]
    assert float(hass.states.get("sensor.filament_slot_1").state) == 790.0
    assert files(hass, entry) == []


async def test_broken_picture_stores_nothing(hass: HomeAssistant, bambu, cover) -> None:
    entry, mgr = await ready(hass, bambu)
    cover.content = b"not a picture"
    await _print(hass, name="Vase")
    await cover.show("2026-02-01T10:00:00")
    await _finish(hass)
    assert "pic" not in mgr.data["prints"][0] and files(hass, entry) == []


async def test_slow_picture_does_not_delay_the_record_and_next_print_keeps_order(hass: HomeAssistant, bambu, cover) -> None:
    entry, mgr = await ready(hass, bambu)
    await _print(hass, name="Vase")
    cover.hold = asyncio.Event()
    hass.states.async_set(cover.entity_id, "2026-02-01T10:00:00")

    async def spin():
        for _ in range(20):
            await asyncio.sleep(0)

    await spin()
    assert cover.calls == 1
    # the print ends and the next one starts while the picture is still on its way
    hass.states.async_set(P + "stav_tlace", "finish")
    await spin()
    assert mgr.data["prints"][0]["name"] == "Vase"
    assert float(hass.states.get("sensor.filament_slot_1").state) == 790.0
    hass.states.async_set(P + "stav_tlace", "prepare")
    await spin()
    cover.hold.set()
    await hass.async_block_till_done()
    rec = mgr.data["prints"][0]
    assert rec["pic"] is True and files(hass, entry) == [f"{rec['id']}.webp"]


async def test_late_close_uses_only_the_stored_picture(hass: HomeAssistant, bambu, cover) -> None:
    entry, mgr = await ready(hass, bambu)
    await _print(hass, name="Vase")
    await cover.show("2026-02-01T10:00:00")
    hass.states.async_set(P + "stav_tlace", "unavailable")
    await hass.async_block_till_done()
    await cover.show("2026-03-01T10:00:00")  # another print's picture by now
    hass.states.async_set(P + "stav_tlace", "idle")
    await hass.async_block_till_done()
    assert mgr.data["prints"][0]["pic"] is True and cover.calls == 1
    # and without one, nothing is fetched afterwards
    cover.error = RuntimeError("x")
    await _print(hass, grams=20.0, name="Hook")
    hass.states.async_set(P + "priebeh_tlace", "60")
    await cover.show("2026-04-01T10:00:00")
    cover.error, calls = None, cover.calls
    hass.states.async_set(P + "stav_tlace", "unavailable")
    await hass.async_block_till_done()
    hass.states.async_set(P + "stav_tlace", "idle")
    await hass.async_block_till_done()
    assert mgr.data["prints"][0]["name"] == "Hook" and "pic" not in mgr.data["prints"][0]
    assert cover.calls == calls


async def _with_picture(hass, cover, name, stamp):
    await _print(hass, name=name)
    await cover.show(stamp)
    await _finish(hass)


async def test_trimmed_print_loses_its_file(hass: HomeAssistant, bambu, cover) -> None:
    entry, mgr = await ready(hass, bambu)
    await _with_picture(hass, cover, "Vase", "2026-02-01T10:00:00")
    mgr.data["prints"][0]["ended"] = 1_000_000.0  # long ago
    with patch("custom_components.bambu_filament_organiser.manager.MAX_PRINTS", 1):
        await _with_picture(hass, cover, "Hook", "2026-02-02T10:00:00")
    assert [p["name"] for p in mgr.data["prints"]] == ["Hook"]
    assert files(hass, entry) == [f"{mgr.data['prints'][0]['id']}.webp"]


async def test_picture_view(hass: HomeAssistant, bambu, cover, hass_client, hass_client_no_auth, hass_ws_client) -> None:
    entry, mgr = await ready(hass, bambu)
    await _with_picture(hass, cover, "Vase", "2026-02-01T10:00:00")
    pid = mgr.data["prints"][0]["id"]
    base = f"/api/{DOMAIN}/picture"
    client = await hass_client()
    res = await client.get(f"{base}/{entry.entry_id}/{pid}")
    assert res.status == 200 and res.content_type == "image/webp"
    assert res.headers["Cache-Control"] == "private, max-age=31536000"
    assert (await res.read())[8:12] == b"WEBP"
    assert (await (await hass_client_no_auth()).get(f"{base}/{entry.entry_id}/{pid}")).status == 401
    pictures.write(pictures.path(hass, entry.entry_id, "job"), b"x")
    for url in (
        f"{base}/unknown/{pid}",
        f"{base}/{entry.entry_id}/nothing",
        f"{base}/{entry.entry_id}/job",
        f"{base}/{entry.entry_id}/..%2F..%2Fsecrets",
        f"{base}/{entry.entry_id}/%2e%2e",
        f"{base}/%2e%2e/{pid}",
        f"{base}/{entry.entry_id}/{pid}.webp",
    ):
        # Home Assistant's own filter refuses some traversal attempts with 400 before the view sees them
        assert (await client.get(url)).status in ((400, 404) if "%" in url else (404,)), url
    # the gallery asks for the whole history
    ws = await hass_ws_client(hass)
    await ws.send_json({"id": 1, "type": f"{DOMAIN}/prints", "printer": entry.entry_id})
    result = (await ws.receive_json())["result"]
    assert result["entry_id"] == entry.entry_id and result["prints"][0]["id"] == pid


def test_ids_and_shrink() -> None:
    assert pictures.valid_id("01JABCxyz_-9")
    for bad in ("", "..", "a/b", "a.b", "a\n", "a" * 65, None, 5):
        assert not pictures.valid_id(bad), bad
    out = pictures.shrink(png(size=(2000, 1000)))
    with Image.open(io.BytesIO(out)) as img:
        assert img.size[0] == 480 and img.mode == "RGBA"
    assert pictures.shrink(b"") is None
    assert pictures.shrink(b"0" * (pictures.MAX_INPUT + 1)) is None
    assert pictures.shrink(png((0, 0, 0, 0))) is None
    data = png()
    with patch.dict("sys.modules", {"PIL": None}):
        assert pictures.shrink(data) is None


async def test_orphans_are_removed_at_setup_and_folder_with_the_entry(hass: HomeAssistant, bambu, cover) -> None:
    entry, mgr = await ready(hass, bambu)
    await _with_picture(hass, cover, "Vase", "2026-02-01T10:00:00")
    await _with_picture(hass, cover, "Hook", "2026-02-02T10:00:00")
    hook, vase = mgr.data["prints"][0]["id"], mgr.data["prints"][1]["id"]
    folder = pictures.folder(hass, entry.entry_id)
    for name in ("orphan.webp", "job.webp", "half.webp.tmp"):
        with open(os.path.join(folder, name), "wb") as fh:
            fh.write(b"x")
    os.remove(os.path.join(folder, f"{vase}.webp"))
    await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    mgr = entry.runtime_data
    assert files(hass, entry) == [f"{hook}.webp"]
    assert mgr.data["prints"][0]["pic"] is True and "pic" not in mgr.data["prints"][1]
    await hass.config_entries.async_remove(entry.entry_id)
    await hass.async_block_till_done()
    assert not os.path.exists(folder)


async def test_restore_keeps_flags_only_with_a_file(hass: HomeAssistant, bambu, cover) -> None:
    entry, mgr = await ready(hass, bambu)
    await _with_picture(hass, cover, "Vase", "2026-02-01T10:00:00")
    old = json.loads(json.dumps(await svc(hass, "backup", {}, True)))
    await _with_picture(hass, cover, "Hook", "2026-02-02T10:00:00")
    new = json.loads(json.dumps(await svc(hass, "backup", {}, True)))
    vase = mgr.data["prints"][1]["id"]
    assert "WEBP" not in json.dumps(new)
    await svc(hass, "restore", {"backup": old}, True)
    assert mgr.data["prints"][0]["pic"] is True and files(hass, entry) == [f"{vase}.webp"]
    await svc(hass, "restore", {"backup": new}, True)  # the hook's file is gone by now
    assert "pic" not in mgr.data["prints"][0] and mgr.data["prints"][1]["pic"] is True


# ------------------------------------------------------------ the picture in notifications, "print started"


def test_jpeg_is_two_to_one_on_grey() -> None:
    for colour_png in (png(size=(480, 320)), png(size=(100, 400))):
        data = pictures.jpeg(pictures.shrink(colour_png))
        with Image.open(io.BytesIO(data)) as img, Image.open(io.BytesIO(pictures.shrink(colour_png))) as src:
            assert img.format == "JPEG" and img.width == 2 * img.height
            assert img.height > src.height and img.width > src.width  # a margin, nothing scaled or cut
            assert all(abs(a - b) <= 3 for a, b in zip(img.getpixel((0, 0)), pictures.BACKGROUND))
            r, g, _b = img.getpixel((img.width // 2, img.height // 2))
            assert r > 170 and g < 60
    opaque = io.BytesIO()
    Image.new("RGB", (60, 60), (0, 0, 200)).save(opaque, "WEBP")
    with Image.open(io.BytesIO(pictures.jpeg(opaque.getvalue()))) as img:
        assert img.width == 2 * img.height and img.getpixel((img.width // 2, img.height // 2))[2] > 170
    assert pictures.jpeg(b"junk") is None and pictures.jpeg(b"") is None


async def test_picture_view_jpeg_and_running_print(hass: HomeAssistant, bambu, cover, hass_client, hass_client_no_auth) -> None:
    entry, mgr = await ready(hass, bambu)
    await _with_picture(hass, cover, "Vase", "2026-02-01T10:00:00")
    pid = mgr.data["prints"][0]["id"]
    base = f"/api/{DOMAIN}/picture/{entry.entry_id}"
    client = await hass_client()
    res = await client.get(f"{base}/{pid}.jpg")
    assert res.status == 200 and res.content_type == "image/jpeg" and (await res.read())[:2] == b"\xff\xd8"
    assert res.headers["Cache-Control"] == "private, max-age=86400"
    assert (await (await hass_client_no_auth()).get(f"{base}/{pid}.jpg")).status == 401
    await _print(hass, name="Hook")
    await cover.show("2026-02-02T10:00:00")
    running = mgr.data["job"]["id"]
    assert files(hass, entry) == sorted(["job.webp", f"{pid}.webp"])
    res = await client.get(f"{base}/{running}.jpg")
    assert res.status == 200 and res.content_type == "image/jpeg"
    res = await client.get(f"{base}/{running}")
    assert res.status == 200 and res.headers["Cache-Control"] == "no-cache"
    for url in (f"{base}/job", f"{base}/job.jpg", f"{base}/nothing.jpg"):
        assert (await client.get(url)).status == 404, url
    await _finish(hass)
    assert mgr.data["prints"][0]["id"] == running  # the address stays valid
    assert (await client.get(f"{base}/{running}.jpg")).status == 200
    pictures.write(pictures.path(hass, entry.entry_id, running), b"junk")
    assert (await client.get(f"{base}/{running}.jpg")).status == 404


async def notify_setup(hass, bambu, options):
    sent: list[tuple[str, dict]] = []

    async def fake(call):
        sent.append((call.service, dict(call.data)))

    for name in ("mobile_app_phone", "mobile_app_tab", "other", "send_message"):
        hass.services.async_register("notify", name, fake)
    entry, mgr = await ready(hass, bambu)
    hass.config_entries.async_update_entry(entry, options={**entry.options, "notify_targets": ["mobile_app_phone"], **options})
    await hass.async_block_till_done()
    return entry, entry.runtime_data, sent


def done_of(sent, service="mobile_app_phone"):
    return [d for s, d in sent if s == service and d.get("title") == "Print finished"]


DONE = {"notify_kinds": ["print_done"]}


def url(entry, record):
    return f"/api/{DOMAIN}/picture/{entry.entry_id}/{record['id']}.jpg"


async def test_print_finished_has_the_picture(hass: HomeAssistant, bambu, cover) -> None:
    entry, mgr, sent = await notify_setup(hass, bambu, {**DONE, "notify_targets": ["mobile_app_phone", "other"]})
    await _print(hass, name="Vase")
    await cover.show("2026-02-01T10:00:00")
    await _finish(hass)
    assert [d["data"] for d in done_of(sent)] == [{"image": url(entry, mgr.data["prints"][0])}]
    assert len(done_of(sent, "other")) == 1 and "data" not in done_of(sent, "other")[0]
    # the next print shows no picture of its own
    sent.clear()
    await _print(hass, name="Hook")
    await _finish(hass)
    assert len(done_of(sent)) == 1 and "data" not in done_of(sent)[0]


async def test_print_finished_waits_for_a_slow_or_broken_picture(hass: HomeAssistant, bambu, cover) -> None:
    entry, mgr, sent = await notify_setup(hass, bambu, DONE)
    await _print(hass, name="Vase")
    cover.hold, cover.error = asyncio.Event(), RuntimeError("boom")
    cover.hass.states.async_set(cover.entity_id, "2026-02-01T10:00:00")
    await asyncio.sleep(0.05)
    hass.states.async_set(P + "stav_tlace", "finish")
    await asyncio.sleep(0.05)
    assert mgr.data["prints"] and not done_of(sent)  # recorded, the notice waits for the picture
    cover.hold.set()
    await hass.async_block_till_done()
    assert len(done_of(sent)) == 1 and "data" not in done_of(sent)[0]


async def test_failed_print_keeps_the_picture_in_its_held_notice(hass: HomeAssistant, bambu, cover) -> None:
    options = {"notify_kinds": ["print_done", "error"], "notify_by_kind": {"print_done": ["mobile_app_phone", "mobile_app_tab"]}}
    entry, mgr, sent = await notify_setup(hass, bambu, options)
    await _print(hass, name="Vase")
    await cover.show("2026-02-01T10:00:00")
    hass.states.async_set(P + "stav_tlace", "failed")
    await hass.async_block_till_done()
    assert not sent
    await later(hass, 11)
    images = [(s, d.get("data", {}).get("image")) for s, d in sent]
    # the error notice has none; the held "print finished" goes to the phone that was not told the error
    assert images == [("mobile_app_phone", None), ("mobile_app_tab", url(entry, mgr.data["prints"][0]))]


async def later(hass, seconds):
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=seconds))
    await hass.async_block_till_done()


def telegram(hass, tmp_path, *, new=True, result="ok"):
    """A Telegram bot entity and a fake telegram_bot.send_photo, of a new or an older Home Assistant."""
    hass.config.media_dirs = {"local": str(tmp_path / "media")}
    hass.config.allowlist_external_dirs = {str(tmp_path)}
    bot = MockConfigEntry(
        domain="telegram_bot",
        options={"parse_mode": "plain_text"},
        subentries_data=[ConfigSubentryData(data={"chat_id": 123}, subentry_id="chat", subentry_type="allowed_chat_ids", title="Me", unique_id="123")],
    )
    bot.add_to_hass(hass)
    er.async_get(hass).async_get_or_create("notify", "telegram_bot", "1_123", config_entry=bot, config_subentry_id="chat", suggested_object_id="bot_chat")
    hass.states.async_set("notify.bot_chat", "unknown", {"supported_features": int(NotifyEntityFeature.TITLE)})
    photos: list[tuple[dict, bytes]] = []

    async def send_photo(call):
        with open(call.data["file"], "rb") as fh:
            photos.append((dict(call.data), fh.read()))
        if result == "raises":
            raise HomeAssistantError("no network")
        return {"chats": [] if result == "no_chats" else [{"chat_id": 123, "message_id": 1}]}

    to = {vol.Required("entity_id"): [str]} if new else {vol.Required("config_entry_id"): str, vol.Required("target"): [int]}
    if result != "no_action":
        hass.services.async_register(
            "telegram_bot", "send_photo", send_photo, vol.Schema({**to, vol.Required("file"): str, vol.Optional("caption"): str}), SupportsResponse.OPTIONAL
        )
    return bot, photos


async def telegram_print(hass, bambu, cover, tmp_path, options=None, **kwargs):
    bot, photos = telegram(hass, tmp_path, **kwargs)
    _entry, _mgr, sent = await notify_setup(hass, bambu, {**DONE, "notify_targets": ["notify.bot_chat"], **(options or {})})
    await _print(hass, name="Vase")
    await cover.show("2026-02-01T10:00:00")
    await _finish(hass)
    media = tmp_path / "media"
    assert not media.exists() or os.listdir(media) == []  # the copy is always deleted
    return bot, photos, [d for s, d in sent if s == "send_message"]


@pytest.mark.parametrize("new", [True, False])
async def test_telegram_gets_a_photo(hass: HomeAssistant, bambu, cover, tmp_path, new) -> None:
    bot, photos, texts = await telegram_print(hass, bambu, cover, tmp_path, new=new)
    assert texts == [] and len(photos) == 1
    data, content = photos[0]
    assert content[:2] == b"\xff\xd8" and data["caption"].startswith("Print finished\n") and "Vase" in data["caption"]
    assert data["file"].startswith(str(tmp_path / "media" / f"{DOMAIN}_")) and data["file"].endswith(".jpg")
    if new:
        assert data["entity_id"] == ["notify.bot_chat"]
    else:
        assert data["config_entry_id"] == bot.entry_id and data["target"] == [123]


@pytest.mark.parametrize("result", ["raises", "no_chats", "no_action"])
async def test_telegram_text_when_the_photo_fails(hass: HomeAssistant, bambu, cover, tmp_path, result) -> None:
    _bot, photos, texts = await telegram_print(hass, bambu, cover, tmp_path, result=result)
    assert len(texts) == 1 and texts[0]["title"] == "Print finished" and len(photos) == (0 if result == "no_action" else 1)


async def test_telegram_text_without_a_media_folder(hass: HomeAssistant, bambu, cover, tmp_path) -> None:
    photos = telegram(hass, tmp_path)[1]
    _entry, _mgr, sent = await notify_setup(hass, bambu, {**DONE, "notify_targets": ["notify.bot_chat"]})
    hass.config.media_dirs = {}
    await _print(hass, name="Vase")
    await cover.show("2026-02-01T10:00:00")
    await _finish(hass)
    assert not photos and len([s for s, _d in sent if s == "send_message"]) == 1


async def test_telegram_long_caption_is_sent_as_text(hass: HomeAssistant, bambu, cover, tmp_path) -> None:
    options = {"notify_texts": {"print_done_text": "x" * 1100}}
    _bot, photos, texts = await telegram_print(hass, bambu, cover, tmp_path, options)
    assert len(photos) == 1 and "caption" not in photos[0][0]
    assert len(texts) == 1 and texts[0]["message"] == "x" * 1100


STARTED = {"notify_kinds": ["print_started"]}


def add_remaining(hass, bambu) -> str:
    return er.async_get(hass).async_get_or_create(
        "sensor", "bambu_lab", f"{SERIAL}_remaining_time", config_entry=bambu, suggested_object_id="a1_remaining"
    ).entity_id


async def go(hass, name="Vase", progress="1", grams=30.0):
    """A print starts; the name, then the status, then (unless grams is None) the grams arrive."""
    await change(hass, "stav_tlace", "prepare")
    await change(hass, "nazov_ulohy", name, {"ams_mapping": [{"ams": 0, "tray": 0}]})
    hass.states.async_set(P + "priebeh_tlace", progress)
    await change(hass, "stav_tlace", "running")
    if grams is not None:
        await change(hass, "vaha_tlace", str(grams), {"AMS 1 Tray 1": grams, "unit_of_measurement": "g"})


async def change(hass, name, value, attrs=None):
    hass.states.async_set(P + name, value, attrs or {})
    await hass.async_block_till_done()


def started(sent):
    return [d for _s, d in sent if d.get("title") == "Print started"]


async def test_print_started_is_off_by_default(hass: HomeAssistant, bambu, cover) -> None:
    _entry, mgr, sent = await notify_setup(hass, bambu, {})
    await go(hass)
    await cover.show("2026-02-01T10:00:00")
    await later(hass, 61)
    assert not started(sent) and mgr._starting is None


async def test_print_started_once_everything_arrived(hass: HomeAssistant, bambu, cover) -> None:
    remaining = add_remaining(hass, bambu)
    entry, mgr, sent = await notify_setup(hass, bambu, STARTED)
    await go(hass, grams=None)
    await change(hass, "vaha_tlace", "30", {"AMS 1 Tray 1": 30.0, "unit_of_measurement": "g"})
    await cover.show("2026-02-01T10:00:00")
    assert not started(sent)  # the time is still missing
    hass.states.async_set(remaining, "1.5", {"unit_of_measurement": "h"})
    await change(hass, "priebeh_tlace", "2")
    assert len(started(sent)) == 1
    msg = started(sent)[0]
    job = mgr.data["job"]
    code = next(iter(mgr.data["spools"].values()))["code"]
    assert msg["message"].splitlines()[1:] == ["30 g · 1:30 h", f"Slot 1: {code} Black PLA, 30 g"]
    assert "Vase" in msg["message"]
    assert msg["data"]["image"] == url(entry, job)
    assert msg["data"]["tag"] == f"{DOMAIN}_print_started_{entry.entry_id}"
    assert f"{DOMAIN}_print_started_{entry.entry_id}" in notes(hass)
    await later(hass, 61)
    await change(hass, "priebeh_tlace", "3")
    assert len(started(sent)) == 1
    await _finish(hass)
    assert mgr.data["prints"][0]["id"] == job["id"]
    assert f"{DOMAIN}_print_started_{entry.entry_id}" not in notes(hass)
    assert ("mobile_app_phone", {"message": "clear_notification", "data": {"tag": f"{DOMAIN}_print_started_{entry.entry_id}"}}) in sent


async def test_print_started_after_the_wait_with_what_there_is(hass: HomeAssistant, bambu, cover) -> None:
    add_remaining(hass, bambu)
    _entry, mgr, sent = await notify_setup(hass, bambu, STARTED)
    await go(hass, grams=None)
    assert not started(sent)
    await later(hass, 61)
    assert len(started(sent)) == 1
    assert len(started(sent)[0]["message"].splitlines()) == 1 and "image" not in started(sent)[0]["data"]


async def test_print_started_of_the_same_file_uses_the_last_picture(hass: HomeAssistant, bambu, cover) -> None:
    entry, mgr, sent = await notify_setup(hass, bambu, STARTED)
    await _with_picture(hass, cover, "Vase", "2026-02-01T10:00:00")
    sent.clear()
    await go(hass)
    await later(hass, 61)
    assert [d["data"]["image"] for d in started(sent)] == [url(entry, mgr.data["prints"][0])]


@pytest.mark.parametrize("case", ["late", "over"])
async def test_print_started_not_told(hass: HomeAssistant, bambu, cover, case) -> None:
    _entry, mgr, sent = await notify_setup(hass, bambu, STARTED)
    await go(hass, progress="40" if case == "late" else "1", grams=None)
    if case == "over":
        assert mgr._starting is not None
        await _finish(hass)
    await later(hass, 61)
    assert not started(sent) and mgr._starting is None


async def test_print_started_own_text(hass: HomeAssistant, bambu) -> None:
    texts = {"print_started_title": "Go {printer}", "print_started_text": "{job}|{grams}|{time}|{spools}"}
    _entry, mgr, sent = await notify_setup(hass, bambu, {**STARTED, "notify_texts": texts})
    await go(hass)
    assert [(d["title"], d["message"].split("|")[:3]) for _s, d in sent] == [(f"Go {mgr.printer_name}", ["Vase", "30", ""])]
    assert sent[0][1]["message"].endswith("30 g")
