"""Pictures of the prints (1.7.0): taken while a print runs, kept with its history record, served to the card."""

from __future__ import annotations

import asyncio
import io
import json
import os
from types import SimpleNamespace
from unittest.mock import patch

import pytest
from PIL import Image, ImageDraw

from homeassistant.core import HomeAssistant

from custom_components.bambu_filament_organiser import pictures
from custom_components.bambu_filament_organiser.const import DOMAIN

from .conftest import SERIAL, P
from .test_integration import _finish, _print, add_image, setup, svc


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
