"""Advance notice before a pause planned in the slicer ("pause_soon")."""

from __future__ import annotations

import os
import time
import zipfile
from pathlib import Path

import pytest

from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er

from custom_components.bambu_filament_organiser import const, logic
from custom_components.bambu_filament_organiser.diagnostics import async_get_config_entry_diagnostics

from .conftest import SERIAL, P
from .test_integration import _alert_setup, _finish, _state, _titles, _wait, notes, setup

D = const.DOMAIN


def gcode(pauses=(40,), total=60, layer_every=5, command="; PAUSE_PRINTING\nM400 U1") -> bytes:
    """A small plate: one minute = one step, a layer every `layer_every` minutes, a pause at each remaining minute in `pauses`."""
    lines = ["; HEADER_BLOCK_START", "M400 S1", "M73 P0 R%d" % total]
    for r in range(total, -1, -1):
        lines.append("M73 P%d R%d" % ((total - r) * 100 // total, r))
        if r % layer_every == 0:
            lines.append("M73 L%d" % ((total - r) // layer_every + 1))
        lines.append("G1 X1 Y1 E.1")
        if r in pauses:
            lines.extend(command.split("\n"))
    lines += ["; machine_pause_gcode = M400 U1", ""]
    return "\n".join(lines).encode()


def make_3mf(path: Path, plates: dict[int, bytes]) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(path, "w") as zf:
        for n, data in plates.items():
            zf.writestr(f"Metadata/plate_{n}.gcode", data)
            zf.writestr(f"Metadata/plate_{n}.gcode.md5", "x")
    return path


# ---------------------------------------------------------------- logic


def scan(data: bytes, size: int = 1 << 20) -> dict:
    return logic.scan_gcode(data[i : i + size] for i in range(0, len(data), size))


def test_notice_kind_and_new_types() -> None:
    assert logic.notice_kind("pause_soon_abc") == "pause_soon" and logic.notice_kind("pause_soon") == "pause_soon"
    assert logic.notice_kind("paused_abc") == "paused"
    assert "pause_soon" in logic.notify_kinds({}) and "pause_soon" in logic.notify_kinds({"notify_kinds": ["low"]})
    assert const.NOTIFY_KINDS.index("pause_soon") == const.NOTIFY_KINDS.index("paused") - 1
    assert list(const.NOTIFY_TEXT_VALUES).index("pause_soon") == list(const.NOTIFY_TEXT_VALUES).index("paused") - 1


def test_scan_tag_and_command_are_one_stop() -> None:
    out = scan(gcode((40,)))
    assert out["stops"] == [[40, 5]]
    assert out["marks"][0] == [60, 60] and out["marks"][100] == [0, 0]


@pytest.mark.parametrize("command", ["M400 U1", "M600", "M601", "; PAUSE_PRINTING", ";PAUSE_PRINTING"])
def test_scan_every_kind_of_stop(command) -> None:
    assert [r for r, _ in scan(gcode((30,), command=command))["stops"]] == [30]


def test_scan_what_is_no_pause() -> None:
    data = b"M73 P0 R9\n; machine_pause_gcode = M400 U1\nM400 P100\nM400 S1\nM6001\nM400 U10\n; PAUSE_PRINTINGS\n;M400 U1\n"
    assert scan(data)["stops"] == []


def test_scan_pause_before_the_first_mark_and_unknown_layer() -> None:
    assert scan(b"M400 U1\nM73 P0 R9\nG1\nM600")["stops"] == [[9, 0]]  # also without a newline at the end
    assert scan(b"M400 U1\nG1\n") == {"stops": [], "marks": {}}


def test_scan_chunk_borders() -> None:
    data = gcode((9, 4), total=12, layer_every=3).replace(b"\n", b"\r\n", 5)
    whole = scan(data)
    assert [r for r, _ in whole["stops"]] == [9, 4]
    for size in range(1, 65):
        assert scan(data, size) == whole, size
    assert scan(b"M73 P0 R9\nM400 U1") == scan(b"M73 P0 R9\nM400 U1", 1)


def test_read_plan(tmp_path) -> None:
    one = make_3mf(tmp_path / "a.gcode.3mf", {3: gcode((40,))})
    plan = logic.read_plan(one, ("x",))
    assert plan["stops"] == [[40, 5]] and plan["plate"] == 3 and plan["sure"] is True
    two = make_3mf(tmp_path / "b.3mf", {1: gcode((40,)), 2: gcode((20,))})
    plan = logic.read_plan(two, ("", "/data/Metadata/plate_2.gcode"))
    assert (plan["plate"], plan["sure"], plan["stops"][0][0]) == (2, True, 20)
    plan = logic.read_plan(two, ("Benchy",))
    assert (plan["plate"], plan["sure"], plan["stops"][0][0]) == (1, False, 40)
    plain = tmp_path / "c.gcode"
    plain.write_bytes(gcode((10,)))
    plan = logic.read_plan(plain, ())
    assert plan["stops"][0][0] == 10 and plan["sure"] is True


def test_read_plan_never_raises(tmp_path) -> None:
    bad = tmp_path / "bad.3mf"
    bad.write_bytes(b"not a zip")
    assert logic.read_plan(bad, ()) is None
    empty = tmp_path / "empty.3mf"
    with zipfile.ZipFile(empty, "w") as zf:
        zf.writestr("Metadata/slice_info.config", "<config/>")
    assert logic.read_plan(empty, ()) is None
    assert logic.read_plan(tmp_path / "gone.gcode", ()) is None
    nomarks = tmp_path / "n.gcode"
    nomarks.write_bytes(b"G1 X1\nM400 U1\n")
    assert logic.read_plan(nomarks, ()) is None


def test_plan_scale() -> None:
    marks = {0: [100, 90], 50: [50, 45], 90: [9, 5]}
    assert logic.plan_scale(marks, 50, 47) == 1.0
    assert logic.plan_scale(marks, 60, 52) == 1.0  # nearest below, within 2 minutes
    assert logic.plan_scale(marks, 95, 15) == 1.0  # short range, at most 10 minutes away
    assert logic.plan_scale(marks, 95, 40) is None
    assert logic.plan_scale(marks, 50, 54) == 1.0  # ratio close to one
    assert logic.plan_scale(marks, 50, 100) == 2.0
    assert logic.plan_scale(marks, 50, 27) == pytest.approx(0.6)
    assert logic.plan_scale(marks, 50, 200) is None
    assert logic.plan_scale(marks, 50, 10) is None
    assert logic.plan_scale({20: [80, 80]}, 5, 80) == 1.0  # nearest above
    assert logic.plan_scale({}, 5, 80) is None


def test_plan_scale_strict() -> None:
    marks = {0: [100, 90], 50: [50, 45], 90: [9, 5], 100: [0, 0]}
    assert logic.plan_scale(marks, 50, 52, strict=True) == 1.0
    assert logic.plan_scale(marks, 50, 54, strict=True) == 1.0
    assert logic.plan_scale(marks, 50, 100, strict=True) is None
    assert logic.plan_scale(marks, 95, 11, strict=True) == 1.0
    assert logic.plan_scale(marks, 95, 15, strict=True) is None
    assert logic.plan_scale(marks, 100, 30, strict=True) is None


def test_next_stop() -> None:
    stops = [[40, 5], [38, 6], [10, 9]]
    assert logic.next_stop(stops, 45, 1.0) == (40, 5, 5)
    assert logic.next_stop(stops, 40, 1.0) == (38, 6, 2)
    assert logic.next_stop(stops, 38, 1.0) == (10, 9, 28)
    assert logic.next_stop(stops, 10, 1.0) is None
    assert logic.next_stop(stops, 90, 2.0) == (40, 5, 10)


def test_plan_files() -> None:
    files = [("new", "12-Benchy.gcode.3mf", 1000.0), ("other", "7-Vase.3mf", 990.0), ("old", "Benchy.3mf", 10.0)]
    early, late = 1000.0, 1000.0 + const.PLAN_GRACE
    assert logic.plan_files(files, "Benchy", "", 1000.0, early) == [("new", True), ("other", False)]
    assert logic.plan_files(files, "Benchy", "", 1000.0, late) == [("new", True), ("other", False), ("old", True)]
    assert logic.plan_files(files[1:], "Benchy", "", 1000.0, early) == [("other", False)]
    assert logic.plan_files(files[2:], "Benchy", "", 1000.0, early) == []
    # a generic name of the printer matches nothing, a real one does
    assert logic.plan_files(files[2:], "", "/data/Metadata/plate_1.gcode", 1000.0, late) == []
    assert logic.plan_files(files[2:], "", "Benchy.gcode.3mf", 1000.0, late) == [("old", True)]


def test_plan_files_gcode_names() -> None:
    start, late = 1000.0, 1000.0 + const.PLAN_GRACE
    files = [("p1", "12-Benchy.plate.1.gcode", 1000.0), ("p2", "12-Benchy.PLATE.2.GCODE", 1001.0), ("plain", "12-Benchy.gcode", 999.0)]
    # plate unknown: only plate 1 (or none) is sure
    assert logic.plan_files(files, "Benchy", "", start, start) == [("p2", False), ("p1", True), ("plain", True)]
    # known, from the printer's gcode name before the task name: another plate is no candidate at all
    assert logic.plan_files(files, "Benchy", "/data/Metadata/plate_2.gcode", start, start) == [("p2", True), ("plain", True)]
    assert logic.plan_files([("p1", "1-Benchy plate 3.plate.1.gcode", 1000.0)], "Benchy plate 3", "plate_1.gcode", start, start) == [("p1", True)]
    assert logic.plan_files([("o", "7-Vase.plate.1.gcode", 1000.0)], "Benchy", "plate_2.gcode", start, start) == []
    assert logic.plan_files([("o", "7-Vase.plate.2.gcode", 1000.0)], "Benchy", "plate_2.gcode", start, start) == [("o", False)]
    assert logic.plan_files([("old", "12-Benchy.plate.2.gcode", 10.0)], "Benchy", "", start, late) == [("old", False)]
    # a .3mf before a .gcode, among the fresh ones and among the older ones
    files += [("3mf", "11-Benchy.gcode.3mf", 990.0), ("oldg", "1-Benchy.gcode", 20.0), ("old3", "Benchy.3mf", 10.0)]
    assert [p for p, _ in logic.plan_files(files, "Benchy", "", start, late)] == ["3mf", "p2", "p1", "plain", "old3", "oldg"]


def test_read_plan_plain_gcode_of_the_cache(tmp_path) -> None:
    path = tmp_path / "9-Benchy plate 3.plate.2.gcode"
    whole = gcode((40,))
    path.write_bytes(whole[: len(whole) // 2])
    assert logic.read_plan(path, ("plate_4.gcode",)) is None  # not written to the end yet
    path.write_bytes(whole)
    assert logic.read_plan(path, ("plate_4.gcode",))["plate"] == 2  # the file's own number wins


# ---------------------------------------------------------------- with Home Assistant


@pytest.fixture
def cache(hass: HomeAssistant, tmp_path) -> Path:
    """The prints folder of ha-bambulab's cache for this printer."""
    hass.data["bambu_lab_file_cache_root"] = tmp_path
    return tmp_path / SERIAL / "prints" / "cache"


def add_remaining(hass: HomeAssistant, bambu) -> str:
    entity = er.async_get(hass).async_get_or_create(
        "sensor", "bambu_lab", f"{SERIAL}_remaining_time", config_entry=bambu, suggested_object_id="a1_remaining"
    )
    hass.states.async_set(entity.entity_id, "60", {"unit_of_measurement": "min"})
    return entity.entity_id


async def printing(hass: HomeAssistant, name="Benchy", left="60") -> None:
    await _state(hass, P + "stav_tlace", "prepare")
    await _state(hass, P + "nazov_ulohy", name)
    await _state(hass, "sensor.a1_remaining", left, {"unit_of_measurement": "min"})
    await _state(hass, P + "stav_tlace", "running")
    await _state(hass, P + "priebeh_tlace", "1")
    await hass.async_block_till_done(wait_background_tasks=True)


async def at(hass: HomeAssistant, left: int, total: int = 60) -> None:
    await _state(hass, P + "priebeh_tlace", str((total - left) * 100 // total))
    await _state(hass, "sensor.a1_remaining", str(left), {"unit_of_measurement": "min"})
    await hass.async_block_till_done(wait_background_tasks=True)


async def minute(hass: HomeAssistant, entry) -> None:
    mgr = entry.runtime_data
    if mgr._plan:
        mgr._plan["at"] = 0.0  # a minute has passed
    mgr._on_minute(None)
    await hass.async_block_till_done(wait_background_tasks=True)


def later(entry, seconds: float) -> None:
    entry.runtime_data.data["job"]["started"] -= seconds


def soon(sent) -> list[dict]:
    return [d for s, d in sent if "title" in d and s == "mobile_app_phone"]


async def _setup(hass, bambu, options=None):
    add_remaining(hass, bambu)
    entry, sent, _stage, _error = await _alert_setup(hass, bambu, options)
    return entry, sent


async def test_told_once_and_again_for_the_second_pause(hass: HomeAssistant, bambu, cache, monkeypatch) -> None:
    make_3mf(cache / "99-Benchy.gcode.3mf", {1: gcode((40, 20))})
    entry, sent = await _setup(hass, bambu)
    nid = f"{D}_pause_soon_{entry.entry_id}"
    await printing(hass)
    await at(hass, 46)
    assert not sent
    await at(hass, 45)
    assert len(sent) == 1
    data = sent[0][1]
    assert "Benchy" in data["message"] and "5" in data["message"] and "A1" in data["message"]
    assert data["data"]["tag"] == nid and data["data"]["actions"][0]["action"] == "URI" and nid in notes(hass)
    await at(hass, 43)
    await minute(hass, entry)
    assert len(soon(sent)) == 1
    # past the pause: taken back; the second one is announced
    await at(hass, 39)
    assert nid not in notes(hass) and sent[-1][1]["message"] == "clear_notification"
    await at(hass, 25)
    assert len(soon(sent)) == 2 and nid in notes(hass)


async def test_values_of_the_notice(hass: HomeAssistant, bambu, cache) -> None:
    make_3mf(cache / "99-Benchy.gcode.3mf", {1: gcode((40,))})
    texts = {"pause_soon_title": "soon", "pause_soon_text": "{job}|{printer}|{time}|{layer}|{progress}"}
    entry, sent = await _setup(hass, bambu, {"notify_texts": texts})
    await printing(hass)
    await at(hass, 43)
    assert sent[0][1]["message"] == "Benchy|A1|3|5|28" and sent[0][1]["title"] == "soon"


async def test_minutes_option(hass: HomeAssistant, bambu, cache) -> None:
    make_3mf(cache / "99-Benchy.gcode.3mf", {1: gcode((40,))})
    _entry, sent = await _setup(hass, bambu, {"pause_soon_min": 10.0})
    await printing(hass)
    await at(hass, 50)
    assert len(sent) == 1


async def test_type_off_reads_nothing(hass: HomeAssistant, bambu, cache, monkeypatch) -> None:
    make_3mf(cache / "99-Benchy.gcode.3mf", {1: gcode((40,))})
    read = []
    monkeypatch.setattr(logic, "read_plan", lambda *a: read.append(a))
    entry, sent = await _setup(hass, bambu, {"notify_kinds": ["paused"], "notify_v": 2})
    await printing(hass)
    await at(hass, 45)
    await minute(hass, entry)
    assert not sent and not read and entry.runtime_data._plan is None


async def test_old_options_get_the_type(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    hass.config_entries.async_update_entry(entry, options={"notify_kinds": ["low"]})
    await hass.async_block_till_done()
    assert entry.runtime_data.notify_on("pause_soon_x")


async def test_taken_back_when_paused_is_told(hass: HomeAssistant, bambu, cache) -> None:
    make_3mf(cache / "99-Benchy.gcode.3mf", {1: gcode((40,))})
    entry, sent = await _setup(hass, bambu)
    nid = f"{D}_pause_soon_{entry.entry_id}"
    await printing(hass)
    await at(hass, 44)
    assert nid in notes(hass)
    await _state(hass, P + "stav_tlace", "pause")
    assert nid in notes(hass)
    await _wait(hass)
    assert nid not in notes(hass) and _titles(sent)[-1] == "Print paused"
    assert entry.runtime_data.data["job"]["soon"]["open"] is None


async def test_stays_when_paused_type_is_off_and_taken_back_at_the_end(hass: HomeAssistant, bambu, cache) -> None:
    make_3mf(cache / "99-Benchy.gcode.3mf", {1: gcode((40,))})
    entry, _sent = await _setup(hass, bambu, {"notify_kinds": ["pause_soon"], "notify_v": 2})
    nid = f"{D}_pause_soon_{entry.entry_id}"
    await printing(hass)
    await at(hass, 44)
    await _state(hass, P + "stav_tlace", "pause")
    await _wait(hass)
    assert nid in notes(hass)
    await _finish(hass)
    assert nid not in notes(hass)


async def test_not_told_twice_after_a_reload(hass: HomeAssistant, bambu, cache) -> None:
    make_3mf(cache / "99-Benchy.gcode.3mf", {1: gcode((40,))})
    entry, sent = await _setup(hass, bambu)
    await printing(hass)
    await at(hass, 45)
    assert len(sent) == 1
    await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    await minute(hass, entry)
    assert entry.runtime_data._plan["found"]
    await at(hass, 43)
    assert len(soon(sent)) == 1


async def test_file_arrives_later(hass: HomeAssistant, bambu, cache) -> None:
    entry, sent = await _setup(hass, bambu)
    await printing(hass)
    await at(hass, 45)
    assert not sent and not entry.runtime_data._plan["found"]
    make_3mf(cache / "99-Benchy.gcode.3mf", {1: gcode((40,))})
    await minute(hass, entry)
    assert len(sent) == 1


async def test_gives_up_after_an_hour(hass: HomeAssistant, bambu, cache) -> None:
    entry, sent = await _setup(hass, bambu)
    await printing(hass)
    entry.runtime_data._plan["since"] -= const.PLAN_GIVE_UP
    make_3mf(cache / "99-Benchy.gcode.3mf", {1: gcode((40,))})
    await at(hass, 45)
    await minute(hass, entry)
    assert not sent


async def test_old_file_of_the_same_name_waits(hass: HomeAssistant, bambu, cache) -> None:
    path = make_3mf(cache / "99-Benchy.gcode.3mf", {1: gcode((40,))})
    os.utime(path, (time.time() - 3600, time.time() - 3600))
    entry, sent = await _setup(hass, bambu)
    await printing(hass)
    await at(hass, 45)
    await minute(hass, entry)
    assert not sent
    later(entry, const.PLAN_GRACE)
    await minute(hass, entry)
    assert len(sent) == 1


def make_gcode(path: Path, data: bytes, age: float = 0) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    os.utime(path, (time.time() - age, time.time() - age))
    return path


async def test_gcode_in_the_cache(hass: HomeAssistant, bambu, cache) -> None:
    make_gcode(cache / "123-Benchy.plate.1.gcode", gcode((40,)))
    entry, sent = await _setup(hass, bambu)
    await printing(hass)
    await at(hass, 45)
    assert len(sent) == 1 and entry.runtime_data._plan["sure"]


async def test_gcode_written_before_the_start_waits(hass: HomeAssistant, bambu, cache) -> None:
    make_gcode(cache / "123-Benchy.plate.1.gcode", gcode((40,)), age=180)
    entry, sent = await _setup(hass, bambu)
    await printing(hass)
    await at(hass, 45)
    await minute(hass, entry)
    assert not sent
    later(entry, const.PLAN_GRACE)
    await minute(hass, entry)
    assert len(sent) == 1


async def test_half_written_gcode_with_the_same_time(hass: HomeAssistant, bambu, cache) -> None:
    whole, stamp = gcode((40,)), time.time()
    path = make_gcode(cache / "123-Benchy.plate.1.gcode", whole[: len(whole) // 2])
    os.utime(path, (stamp, stamp))
    entry, sent = await _setup(hass, bambu)
    await printing(hass)
    await at(hass, 45)
    assert not sent and not entry.runtime_data._plan["found"]
    path.write_bytes(whole)
    os.utime(path, (stamp, stamp))
    await minute(hass, entry)
    assert len(sent) == 1


async def test_gcode_of_another_plate_tells_nothing(hass: HomeAssistant, bambu, cache) -> None:
    make_gcode(cache / "123-Benchy.plate.1.gcode", gcode((40,)))
    entry, sent = await _setup(hass, bambu)
    await printing(hass, name="Benchy plate 2")
    await at(hass, 45)
    await minute(hass, entry)
    assert not sent and not entry.runtime_data._plan["found"]


async def test_another_file_tells_nothing(hass: HomeAssistant, bambu, cache) -> None:
    make_3mf(cache / "99-Vase.gcode.3mf", {1: gcode((250,), total=300)})
    entry, sent = await _setup(hass, bambu)
    await printing(hass)
    await at(hass, 45)
    await minute(hass, entry)
    assert not sent


async def test_unsure_file_is_replaced_by_the_right_one(hass: HomeAssistant, bambu, cache, monkeypatch) -> None:
    make_3mf(cache / "1-Vase.gcode.3mf", {1: gcode((10,))})
    reads = []
    real = logic.read_plan
    monkeypatch.setattr(logic, "read_plan", lambda *a: reads.append(a) or real(*a))
    entry, sent = await _setup(hass, bambu)
    await printing(hass)
    plan = entry.runtime_data._plan
    assert plan["found"] and not plan["sure"]
    await minute(hass, entry)
    assert len(reads) == 1 and plan["tries"] == 2  # looked again, the file in use is not read again
    make_3mf(cache / "99-Benchy.gcode.3mf", {1: gcode((40,))})
    await minute(hass, entry)
    assert plan["sure"] and plan["stops"] == [[40, 5]] and len(reads) == 2
    await minute(hass, entry)
    assert plan["tries"] == 3  # a sure one ends the search
    await at(hass, 45)
    assert len(sent) == 1
    assert "Benchy" not in str(await async_get_config_entry_diagnostics(hass, entry))


async def test_unsure_file_in_the_folder_is_not_read_again(hass: HomeAssistant, bambu, tmp_path, monkeypatch) -> None:
    make_3mf(tmp_path / "Benchy v2.gcode.3mf", {1: gcode((40,))})
    reads = []
    real = logic.read_plan
    monkeypatch.setattr(logic, "read_plan", lambda *a: reads.append(a) or real(*a))
    entry, _sent = await _setup(hass, bambu, {"gcode_dir": str(tmp_path)})
    await printing(hass)
    await minute(hass, entry)
    plan = entry.runtime_data._plan
    assert plan["found"] and not plan["sure"] and len(reads) == 1


async def test_error_without_a_pause_keeps_the_notice(hass: HomeAssistant, bambu, cache) -> None:
    make_3mf(cache / "99-Benchy.gcode.3mf", {1: gcode((40,))})
    add_remaining(hass, bambu)
    entry, sent, _stage, error = await _alert_setup(hass, bambu)
    nid = f"{D}_pause_soon_{entry.entry_id}"
    await printing(hass)
    await at(hass, 44)
    await _state(hass, error, "on", {"code": "0700_8001", "error": "Filament ran out"})
    await _wait(hass)
    assert _titles(sent)[-1] == "Printer error" and nid in notes(hass)
    await _state(hass, P + "stav_tlace", "pause")
    await _state(hass, error, "on", {"code": "0700_8002", "error": "Again"})
    await _wait(hass)
    assert nid not in notes(hass)


async def test_folder_alone(hass: HomeAssistant, bambu, tmp_path) -> None:
    make_3mf(tmp_path / "Benchy.gcode.3mf", {1: gcode((40,))})
    entry, sent = await _setup(hass, bambu, {"gcode_dir": str(tmp_path)})
    await printing(hass)
    await at(hass, 45)
    assert len(sent) == 1 and entry.runtime_data._plan["src"] == "folder" and entry.runtime_data._plan["sure"]


async def test_folder_waits_when_the_cache_is_in_use(hass: HomeAssistant, bambu, cache, tmp_path) -> None:
    make_3mf(tmp_path / "own" / "Benchy.gcode.3mf", {1: gcode((40,))})
    path = make_3mf(cache / "1-Vase.3mf", {1: gcode((10,))})
    os.utime(path, (time.time() - 3600, time.time() - 3600))
    entry, sent = await _setup(hass, bambu, {"gcode_dir": str(tmp_path / "own")})
    await printing(hass)
    await at(hass, 45)
    assert not sent
    later(entry, const.PLAN_GRACE)
    await minute(hass, entry)
    assert len(sent) == 1


async def test_broken_file_breaks_nothing(hass: HomeAssistant, bambu, cache, monkeypatch) -> None:
    cache.mkdir(parents=True)
    (cache / "1-Benchy.gcode.3mf").write_bytes(b"broken")
    reads = []
    real = logic.read_plan
    monkeypatch.setattr(logic, "read_plan", lambda *a: reads.append(a) or real(*a))
    entry, sent = await _setup(hass, bambu)
    await printing(hass)
    await at(hass, 45)
    await minute(hass, entry)
    await minute(hass, entry)
    assert not sent and len(reads) == 1  # not read again while it stays the same
    await _finish(hass)
    assert entry.runtime_data.data["job"] is None and len(entry.runtime_data.data["prints"]) == 1


async def test_search_that_fails_breaks_nothing(hass: HomeAssistant, bambu, cache, monkeypatch) -> None:
    entry, sent = await _setup(hass, bambu)

    def boom(*_a):
        raise RuntimeError("boom")

    monkeypatch.setattr(logic, "plan_files", boom)
    make_3mf(cache / "99-Benchy.gcode.3mf", {1: gcode((40,))})
    await printing(hass)
    await minute(hass, entry)
    await _finish(hass)
    assert f"{D}_pause_soon_{entry.entry_id}" not in notes(hass) and len(entry.runtime_data.data["prints"]) == 1 and not entry.runtime_data._plan_busy


async def test_diagnostics(hass: HomeAssistant, bambu, cache) -> None:
    make_3mf(cache / "99-Benchy.gcode.3mf", {1: gcode((40, 20))})
    entry, _sent = await _setup(hass, bambu, {"pause_soon_min": 7})
    assert (await async_get_config_entry_diagnostics(hass, entry))["pause_plan"] is None
    await printing(hass)
    await at(hass, 45)
    result = await async_get_config_entry_diagnostics(hass, entry)
    assert result["pause_plan"] == {"found": True, "src": "cache", "sure": True, "tries": 1, "stops": 2, "told": 1, "plate": 1}
    assert result["options"]["pause_soon_min"] == 7


async def test_options_form(hass: HomeAssistant, bambu) -> None:
    entry = await setup(hass, bambu)
    assert entry.options["pause_soon_min"] == const.DEFAULT_PAUSE_SOON
    result = await hass.config_entries.options.async_init(entry.entry_id)
    keys = [str(k) for k in result["data_schema"].schema]
    assert keys.index("pause_soon_min") == keys.index("notify_kinds") + 1
