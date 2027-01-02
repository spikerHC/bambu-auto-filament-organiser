"""Unit tests of the pure logic."""

import json
from pathlib import Path
import shutil
import subprocess
import unicodedata
import zipfile

import pytest

from custom_components.bambu_filament_organiser import logic


def test_slots():
    assert logic.slot_from_weight_key("AMS 1 Tray 3") == "3"
    assert logic.slot_from_weight_key("AMS 2 Tray 1") == "2-1"
    assert logic.slot_from_weight_key("External Spool") == "ext"
    assert logic.slot_from_weight_key("External Spool 2") == "ext2"
    assert logic.slot_from_weight_key("unit_of_measurement") is None
    assert logic.slot_from_mapping({"ams": 0, "tray": 2}) == "3"
    assert logic.slot_from_mapping({"ams": 254, "tray": 0}) == "ext"
    assert logic.slot_from_mapping(5) == "2-2"
    assert logic.slot_from_mapping(None) is None


def test_split():
    assert logic.split_print(30, {"1": 20, "2": 10}, None, None, 0.5) == {"1": 10.0, "2": 5.0}
    assert logic.split_print(30, {}, [{"ams": 0, "tray": 1}, None], None, 1) == {"2": 30.0}
    assert logic.split_print(30, {}, [0, 1], ["3"], 1) == {"3": 30.0}
    assert logic.split_print(30, {}, [0, 1], ["1", "2"], 1) == {"unassigned": 30.0}
    assert logic.split_by_swaps(100, [{"progress": 30, "old": "a", "new": "b"}], "b") == [("a", 30.0), ("b", 70.0)]


def test_codes():
    spools = []
    s1 = {"id": "1", "material": "PLA", "color_name": "Čierna"}
    s1["code"] = logic.next_code(s1, spools)
    spools.append(s1)
    assert s1["code"] == "A-CIE"
    s2 = {"id": "2", "material": "PLA", "color_name": "Čierna"}
    assert logic.next_code(s2, spools) == "A-CIE-2"
    assert logic.next_code({"material": "PETG", "color_name": "Tmavo modrá"}, spools) == "G-TMO"
    assert logic.next_code({"material": "PLA Matte", "color_name": "Sivá"}, spools) == "AM-SIV"
    assert logic.next_code({"material": "PLA+", "color_name": "Oranžová"}, spools) == "AP-ORA"


def test_low_and_match():
    spools = [
        {"id": "a", "material": "PLA", "color_name": "Biela", "color": "#FFFFFF", "remaining_g": 120},
        {"id": "b", "material": "PLA", "color_name": "Biela", "color": "#FFFFFF", "remaining_g": 60},
        {"id": "c", "material": "PLA", "color_name": "Čierna", "color": "#000000", "remaining_g": 900},
    ]
    low = logic.low_groups(spools, 200)
    assert len(low) == 1 and low[0]["total_g"] == 180
    assert logic.tray_matches(spools[0], "PLA", "#FAFAFAFF")
    assert not logic.tray_matches(spools[0], "PETG", "#FFFFFFFF")
    cands = logic.candidates(spools, "PLA", "#FFFFFF", set())
    assert [c["id"] for c in cands][:2] in (["b", "a"], ["a", "b"])
    assert logic.pick_auto(cands, "#FFFFFF")["id"] == "b"  # open spool with less first
    assert logic.guess_color_name("#FF0000", "sk") == "Červená"


def test_cost():
    from custom_components.bambu_filament_organiser import logic

    a = {"material": "PLA", "price": 20, "net_g": 1000}
    b = {"material": "PLA"}  # no price: average of PLA
    c = {"material": "PETG", "price": 30, "net_g": 1000}
    total, guessed, each = logic.material_cost([(a, 10), (b, 10), (None, 10)], [a, b, c])
    assert each == [0.2, 0.2, 0.25] and guessed and round(total, 2) == 0.65
    assert logic.to_kwh("1500", "Wh") == 1.5 and logic.to_hours("90", "min") == 1.5
    used, whole, src = logic.energy_use(0, 3600, 100, None, None, 2)
    assert (round(used, 3), round(whole, 3), src) == (0.1, 0.3, "estimate")
    used, whole, src = logic.energy_use(0, 3600, 100, 5.0, 5.2, 1)
    assert (round(used, 3), round(whole, 3), src) == (0.2, 0.4, "meter")


def test_brand_codes_and_migration():
    spools = []
    a = {"id": "a", "material": "PLA", "color_name": "Čierna", "brand": "Alzament"}
    a["code"] = logic.next_code(a, spools)
    spools.append(a)
    assert a["code"] == "A-CIE-ALZ"
    b = {"id": "b", "material": "PLA", "color_name": "Čierna", "brand": "Alzament"}
    assert logic.next_code(b, spools) == "A-CIE-ALZ-2"
    assert logic.next_code({"material": "PLA", "color_name": "Čierna", "brand": "Bambu Lab"}, spools) == "A-CIE-BL"
    assert logic.next_code({"material": "PLA", "color_name": "Čierna", "brand": "Moja Firma"}, spools) == "A-CIE-MF"
    assert logic.next_code({"material": "PLA", "color_name": "Čierna", "brand": "Moja"}, spools, custom={"moja": "MJ"}) == "A-CIE-MJ"
    assert logic.next_code({"material": "PLA", "color_name": "Čierna"}, spools) == "A-CIE"
    assert logic.valid_abbr("ps-p") == "PSP" and logic.valid_abbr("123") is None and logic.valid_abbr("ABCDE") is None

    old = [
        {"id": "1", "code": "A-CIE", "material": "PLA", "color_name": "Čierna", "brand": "Alzament"},
        {"id": "2", "code": "A-CIE-2", "material": "PLA", "color_name": "Čierna", "brand": "Alzament"},
        {"id": "3", "code": "A-CIE-3", "material": "PLA", "color_name": "Čierna", "brand": "Sunlu"},
        {"id": "4", "code": "A-OLI", "material": "PLA", "color_name": "Olivovo zelená", "brand": "Professional LAB"},
        {"id": "5", "code": "A-OLI2", "material": "PLA", "color_name": "Olive Green", "brand": "Sunlu"},
        {"id": "6", "code": "A-ORA", "material": "PLA", "color_name": "Oranžová", "brand": ""},
        {"id": "7", "code": "MOJ-1X", "material": "PLA", "color_name": "Biela", "brand": "Sunlu"},
    ]
    new = {sp["id"]: code for sp, code in logic.migrate_codes(old)}
    assert new == {"1": "A-CIE-ALZ", "2": "A-CIE-ALZ-2", "3": "A-CIE-SUN", "4": "A-OLI-PLB", "5": "A-OLI-SUN", "7": "MOJ-1X-SUN"}


def test_technical_material_codes() -> None:
    from custom_components.bambu_filament_organiser.const import MATERIALS

    prefixes = [logic.code_prefix(m, "") for m in MATERIALS]
    assert len(prefixes) == len(set(prefixes))
    assert logic.code_prefix("PA6-GF", "") == "N6F"
    assert logic.code_prefix("PC-ABS", "") == "CB"
    assert logic.code_prefix("PLA", "galaxy") == "AG"
    assert logic.code_prefix("PEBA", "", {"peba": "PEB"}) == "PEB"
    assert logic.is_auto_code("A-ORA", {"material": "PLA", "color_name": "Oranžová"}, "")
    assert logic.is_auto_code("A-ORA2-ALZ-3", {"material": "PLA", "color_name": "Oranžová"}, "ALZ")
    assert not logic.is_auto_code("MOJA-1", {"material": "PLA", "color_name": "Modrá"}, "")
    assert logic.material_prefix_auto("PEBA", logic.builtin_prefixes()) == "PEB"


def test_chinese_japanese_russian_colour_codes() -> None:
    import json
    from pathlib import Path

    from custom_components.bambu_filament_organiser import messages

    assert logic.color_abbr("黑色") == "BLA"
    assert logic.color_abbr("浅红色") == "LRE"
    assert logic.color_abbr("赤") == "RED"
    assert logic.color_abbr("ライトグレー") == "LGR"
    assert logic.color_abbr("Чёрный") == "BLA"
    assert logic.color_abbr("Black") == "BLA"
    assert logic.guess_color_name("#ff8080", "zh-Hans") == "浅红色"
    assert logic.guess_color_name("#ff8080", "ja") == "明るい赤"
    assert logic.next_code({"material": "PLA", "color_name": "黑色", "brand": "Bambu Lab"}, []).startswith("A-BLA")
    assert messages.text("zh-Hans", "slot", n=2) == "槽位 2"
    assert messages.text("ja", "ext") == "外部スプール"
    for lang in ("zh", "ja"):
        assert set(messages.MESSAGES[lang]) == set(messages.MESSAGES["en"])
    folder = Path(__file__).parent.parent / "custom_components" / "bambu_filament_organiser" / "translations"
    en = json.loads((folder / "en.json").read_text(encoding="utf-8"))

    def keys(d, p=""):
        out = set()
        for k, v in d.items():
            out.add(p + k)
            if isinstance(v, dict):
                out |= keys(v, p + k + ".")
        return out

    for lang in ("zh-Hans", "ja"):
        assert keys(json.loads((folder / f"{lang}.json").read_text(encoding="utf-8"))) == keys(en)


LANGS = [
    "en", "de", "fr", "sk", "cs", "pl", "ru", "es", "zh-Hans", "ja", "it", "ro", "pt", "pt-BR", "nl", "sv", "da", "nb", "nn", "fi", "is",
    "uk", "hu", "ko", "zh-Hant", "tr", "hr", "sl", "sr", "sr-Latn", "bg", "el", "lt", "lv", "et", "ca", "vi", "id", "th",
]


def test_every_language_is_complete() -> None:
    import json
    import re
    from pathlib import Path

    from custom_components.bambu_filament_organiser import messages

    folder = Path(__file__).parent.parent / "custom_components" / "bambu_filament_organiser" / "translations"
    assert sorted(p.stem for p in folder.glob("*.json")) == sorted(LANGS)

    def flat(d, p=""):
        out = {}
        for k, v in d.items():
            if isinstance(v, dict):
                out.update(flat(v, p + k + "."))
            else:
                out[p + k] = v
        return out

    ph = re.compile(r"\{(\w+)\}")
    en = flat(json.loads((folder / "en.json").read_text(encoding="utf-8")))
    for lang in LANGS:
        tr = flat(json.loads((folder / f"{lang}.json").read_text(encoding="utf-8")))
        assert set(tr) == set(en), lang
        for k, v in en.items():
            assert sorted(ph.findall(tr[k])) == sorted(ph.findall(v)), (lang, k)
    for lang, table in messages.MESSAGES.items():
        assert set(table) == set(messages.MESSAGES["en"]), lang
        for k, v in messages.MESSAGES["en"].items():
            assert sorted(ph.findall(table[k])) == sorted(ph.findall(v)), (lang, k)
    # both looks of the card have a text table for every language (zh-Hans uses zh, nn uses nb)
    for name in ("card.js", "card-classic.js"):
        card = (folder.parent / "frontend" / name).read_text(encoding="utf-8")
        for key in ["en", "de", "fr", "sk", "cs", "pl", "ru", "es", "zh", "ja", "it", "ro", "pt", '"pt-BR"', "nl", "sv", "da", "nb", "fi", "is",
                    "uk", "hu", "ko", '"zh-Hant"', "tr", "hr", "sl", "sr", '"sr-Latn"', "bg", "el", "lt", "lv", "et", "ca", "vi", "id", "th"]:
            assert f"\n  {key}: {{title:" in card, (name, key)


@pytest.mark.parametrize("name", ["card.js", "card-classic.js", "charts.js", "shopping.js", "now.js"])
def test_card_texts_have_the_same_keys(name) -> None:
    """Every language of a card's text table has the keys of English (the table is read by node)."""
    import json
    import shutil
    import subprocess
    from pathlib import Path

    node = shutil.which("node")
    if not node:
        pytest.skip("node not installed")
    card = Path(__file__).parent.parent / "custom_components" / "bambu_filament_organiser" / "frontend" / name
    script = r"""
const s = require("fs").readFileSync(process.argv[1], "utf8");
const a = s.indexOf("const L = {"), b = s.indexOf("\n};\n", a);
const keys = (o, p = "") => Object.entries(o).flatMap(([k, v]) => typeof v === "object" ? keys(v, p + k + ".") : [p + k]);
console.log(JSON.stringify(Object.fromEntries(Object.entries(eval("(" + s.slice(a + 10, b + 2) + ")")).map(([l, t]) => [l, keys(t).sort()]))));
"""
    tables = json.loads(subprocess.run([node, "-e", script, str(card)], capture_output=True, text=True, check=True).stdout)
    assert len(tables) == 38
    for lang, keys in tables.items():
        assert keys == tables["en"], (name, lang)


def test_new_languages_pick_the_right_table() -> None:
    from custom_components.bambu_filament_organiser import messages

    assert messages.text("pt-BR", "ext") == "Carretel externo"
    assert messages.text("pt", "ext") == "Bobina externa"
    assert messages.text("nn", "slot", n=1) == messages.text("nb", "slot", n=1) == "Plass 1"
    assert messages.text("it", "slot", n=3) == "Slot 3"
    assert messages.text("xx", "ext") == "External spool"
    assert logic.guess_color_name("#ff8080", "it") == "Rosso chiaro"
    assert logic.guess_color_name("#ff8080", "fr") == "Rouge clair"
    assert logic.guess_color_name("#ff8080", "de") == "Hellrot"
    assert logic.guess_color_name("#8080ff", "nl") == "Lichtblauw"
    assert logic.guess_color_name("#8080ff", "sv") == "Ljusblå"
    assert logic.guess_color_name("#8080ff", "fi") == "Vaaleansininen"
    assert logic.guess_color_name("#606060", "pt-BR") == "Cinza"
    assert logic.guess_color_name("#606060", "pt") == "Cinzento"


def test_languages_of_1_5() -> None:
    from custom_components.bambu_filament_organiser import messages

    assert messages.text("zh-Hant", "ext") == "外掛料盤"
    assert messages.text("zh-Hans", "ext") == "外挂料盘"
    assert messages.text("zh-TW", "ext") == messages.text("zh-Hant", "ext")
    assert messages.text("sr-Latn", "slot", n=1) == "Slot 1"
    assert logic.guess_color_name("#ff8080", "hu") == "Világospiros"
    assert logic.guess_color_name("#8080ff", "hr") == "Svijetloplava"
    assert logic.guess_color_name("#ff8080", "ca") == "Vermell clar"
    assert logic.guess_color_name("#ff8080", "th") == "แดงอ่อน"
    assert logic.guess_color_name("#ff8080", "zh-Hant") == "淺紅色"
    assert logic.guess_color_name("#ff8080", "el") == "Ανοιχτό κόκκινο"
    # names without Latin letters still get a readable code
    assert logic.color_abbr("แดงอ่อน") == logic.color_abbr("Light red")
    assert logic.color_abbr("Светлочервен") == logic.color_abbr("Light red")
    assert logic.color_abbr("파란색") == logic.color_abbr("Blue")
    assert logic.color_abbr("Κόκκινο") == logic.color_abbr("Red")
    assert logic.truthy("igen") and logic.truthy("ναι") and logic.truthy("так")
    assert logic.guess_color_name("#ff8080", "en") == "Light red"
    assert logic.truthy("sì") and logic.truthy("kyllä") and logic.truthy("já")


def test_units_ht_rack_and_second_external_spool() -> None:
    slots = {"1", "2-1", "ht1", "ext", "ext2"}
    assert logic.slot_from_unit(0, 2, slots) == "3"
    assert logic.slot_from_unit(1, 0, slots) == "2-1"
    assert logic.slot_from_unit(128, 0, slots) == "ht1"
    assert logic.slot_from_unit(255, 0, slots) == "ext"
    assert logic.slot_from_unit(254, 0, slots) == "ext2"
    assert logic.slot_from_unit(254, 0, {"1", "ext"}) == "ext"  # single nozzle printers
    assert logic.slot_from_unit(32, 6, slots, rack=1) == "7"  # AMS 3H slot 7
    assert logic.slot_from_unit(32, 6, slots) is None
    assert logic.slot_from_mapping({"ams": 129, "tray": 0}) == "ht2"
    assert logic.slot_from_mapping(17) == "ht2"
    assert logic.slot_from_mapping(250, rack=2) == "2-6"
    assert logic.split_print(30, {}, [{"ams": 254, "tray": 0}], None, 1, slots) == {"ext2": 30.0}
    assert logic.weights_by_slot({"AMS HT 1": 5, "External Spool 2": 3, "AMS 4 Tray 4": 2}) == {"ht1": 5.0, "ext2": 3.0, "4-4": 2.0}


def test_rack_ams_keys_of_ha_bambulab_3() -> None:
    """ha-bambulab 3.0 names rack AMS grams 'AMS 3H Tray n' / 'AMS 3P Tray n' and maps them to unit 32/33."""
    w = {"AMS 3H Tray 9": 12.5, "AMS 3P Tray 2": 3, "AMS 1 Tray 1": 4, "AMS HT 1": 1}
    assert logic.weights_by_slot(w, rack=2) == {"2-9": 12.5, "2-2": 3.0, "1": 4.0, "ht1": 1.0}
    assert logic.weights_by_slot(w, rack=1) == {"9": 12.5, "2": 3.0, "1": 4.0, "ht1": 1.0}
    assert logic.weights_by_slot(w) == {"1": 4.0, "ht1": 1.0}  # no rack AMS known: not guessed
    assert logic.slot_from_weight_key("ams 3h tray 5", rack=1) == "5"
    assert logic.slot_from_mapping({"ams": 33, "tray": 2}, rack=1) == "3"
    assert logic.slot_from_mapping(28, rack=1) == "1"  # AMS 3H tray 1
    assert logic.slot_from_mapping(36, rack=1) == "9"
    assert logic.slot_from_mapping(40, rack=2) == "2-4"  # AMS 3P tray 4
    assert logic.slot_from_mapping(44, rack=1) is None
    assert logic.slot_from_mapping(30) is None
    slots = {str(n) for n in range(1, 8)}
    assert logic.split_print(20, {}, [{"ams": 33, "tray": 6}], None, 1, slots, 1) == {"7": 20.0}


def test_ams_lite_of_a2l_is_unit_16() -> None:
    """ha-bambulab 3.0.2: the AMS Lite of an A2L is unit 16 (AMS number 17), flat slots 24-27 (issue #54)."""
    w = {"AMS Lite Tray 2": 136.95, "AMS Lite Tray 3": 113.35}
    assert logic.weights_by_slot(w) == {"17-2": 136.95, "17-3": 113.35}
    assert logic.slot_from_weight_key("ams lite tray 1") == "17-1"
    assert logic.slot_from_weight_key("AMS Lite Tray 4", rack=1) == "17-4"
    assert logic.slot_from_weight_key("AMS Lite Tray 5") is None
    assert logic.slot_from_unit(16, 0) == "17-1"
    assert logic.slot_from_unit(16, 3, rack=1) == "17-4"  # not the rack AMS
    assert logic.slot_from_unit(16, 4, rack=1) is None
    assert [logic.slot_from_mapping(n) for n in range(24, 28)] == ["17-1", "17-2", "17-3", "17-4"]
    assert logic.slot_from_mapping(24, rack=1) == "17-1"
    assert logic.slot_from_mapping({"ams": 16, "tray": 2}) == "17-3"
    # neighbours: AMS HT below, rack AMS above
    assert logic.slot_from_mapping(23) == "ht8"
    assert logic.slot_from_mapping(28, rack=1) == "1"
    assert logic.split_print(250.3, logic.weights_by_slot(w), None, None, 1) == {"17-2": 136.95, "17-3": 113.35}
    assert logic.split_print(20, {}, [{"ams": 16, "tray": 1}], None, 1) == {"17-2": 20.0}
    assert logic.split_print(20, {}, [25], None, 1) == {"17-2": 20.0}
    two = [{"ams": 16, "tray": 0}, {"ams": 16, "tray": 2}]
    assert logic.split_print(20, {}, two, None, 1, segments={"17-1": 25, "17-3": 75}) == {"17-1": 5.0, "17-3": 15.0}
    assert logic.trace_attrs("print_weight", w) == w


def test_split_by_progress_per_active_slot() -> None:
    two = [{"ams": 0, "tray": 0}, {"ams": 0, "tray": 2}]
    assert logic.split_print(100, {}, two, ["1", "3"], 1, None, None, {"1": 40, "3": 60}) == {"1": 40.0, "3": 60.0}
    assert logic.split_print(100, {}, two, ["1", "3"], 0.5, None, None, {"1": 30, "3": 10}) == {"1": 37.5, "3": 12.5}
    assert logic.split_print(100, {"1": 70, "3": 30}, two, None, 1, None, None, {"1": 50, "3": 50}) == {"1": 70.0, "3": 30.0}
    assert logic.split_print(100, {}, two, ["1", "3"], 1, None, None, {}) == {logic.UNASSIGNED: 100.0}


def test_rfid_and_exact_matches() -> None:
    assert logic.rfid_id("", "0000000000000000", "ab12") == "AB12"
    assert logic.rfid_id(None, "00000000") is None
    a = {"id": "a", "material": "PLA", "remaining_g": 500, "ams_color": logic.hex_color("#FF0000FF")}
    b = {"id": "b", "material": "PLA", "remaining_g": 200, "ams_color": logic.hex_color("#FF0000FF")}
    c = {"id": "c", "material": "PLA", "remaining_g": 900, "ams_tag": "AB12"}
    spools = [a, b, c]
    assert [s["id"] for s in logic.exact_matches(spools, "PLA", "#FF0000FF", None, set())] == ["b", "a"]
    assert [s["id"] for s in logic.exact_matches(spools, "PLA", "#FF0000FF", None, {"b"})] == ["a"]
    assert logic.exact_matches(spools, "PETG", "#FF0000FF", None, set()) == []
    assert logic.exact_matches(spools, "PLA", "#00FF00FF", "AB12", set()) == [c]
    assert logic.bambu_brand("Bambu PLA Basic") == "Bambu Lab" and logic.bambu_brand("Generic PLA") == ""


def test_filament_manager_spool_fields() -> None:
    f = logic.fm_spool({"vendor": "Bambu Lab", "name": "PLA Silk+", "type": "PLA", "color": "FFD700FF", "remaining_g": 420, "total_g": 1000})
    assert (f["material"], f["finish"], f["color"], f["remaining_g"]) == ("PLA", "silk", "#FFD700", 420)
    assert logic.fm_spool({"name": "PLA Matte", "type": "PLA"})["material"] == "PLA Matte"
    assert logic.fm_spool({"name": "PETG Translucent", "type": "PETG"})["finish"] == "clear"


def test_product_name_keeps_the_exact_filament_type() -> None:
    """1.2.0: "PLA Basic", "PLA Tough+", "PLA+ 2.0" are kept; the base material stays for AMS pairing."""
    cases = {
        ("Bambu Lab", "PLA Basic", "PLA"): ("PLA", "PLA Basic"),
        ("Bambu Lab", "PLA Tough+", "PLA"): ("PLA", "PLA Tough+"),
        ("SUNLU", "PLA+ 2.0", "PLA"): ("PLA", "PLA+ 2.0"),
        ("Polymaker", "PLA Pro", "PLA"): ("PLA", "PLA Pro"),
        ("Bambu Lab", "PLA Matte", "PLA"): ("PLA Matte", ""),  # the material already says it
        ("Generic", "PLA", "PLA"): ("PLA", ""),
    }
    for (vendor, name, typ), (material, product) in cases.items():
        f = logic.fm_spool({"vendor": vendor, "name": name, "type": typ})
        assert (f["material"], f["product"]) == (material, product), name
        assert logic.mat_base(f["material"]) == "PLA"
    assert logic.product_name("Bambu PLA Basic", "", "PLA") == "PLA Basic"
    assert logic.product_name("SUNLU PLA+ 2.0", "SUNLU", "PLA") == "PLA+ 2.0"
    assert logic.product_name("  ", "Bambu Lab", "PLA") == ""
    assert logic.template_name({"brand": "Bambu Lab", "material": "PLA", "product": "PLA Basic", "net_g": 1000}) == "Bambu Lab PLA Basic 1 kg"


def test_filament_manager_pairs_generic_spools_by_colour_and_weight() -> None:
    ours = [
        {"id": "o1", "brand": "Alzament", "material": "PLA", "color": "#F98C36", "remaining_g": 200},
        {"id": "o2", "brand": "Alzament", "material": "PLA", "color": "#F98C36", "remaining_g": 1000},
        {"id": "o3", "brand": "Sunlu", "material": "PLA", "color": "#FFFFFF", "remaining_g": 300},
    ]
    fm = [
        {"id": "f1", "vendor": "Generic", "type": "PLA", "name": "PLA", "color": "F98C36FF", "remaining_g": 1000},
        {"id": "f2", "vendor": "Generic", "type": "PLA", "name": "PLA", "color": "F98C36FF", "remaining_g": 200},
        {"id": "f3", "vendor": "Generic", "type": "PLA", "name": "PLA", "color": "FFFFFFFF", "remaining_g": 300},
        {"id": "f4", "vendor": "Generic", "type": "PLA", "name": "PLA", "color": "FFFFFFFF", "remaining_g": 1000},
        {"id": "f5", "vendor": "Generic", "type": "PETG", "name": "PETG", "color": "00FF00FF", "remaining_g": 1000},
    ]
    plan = logic.fm_plan(fm, ours)
    assert {r["fm_id"]: r["spool_id"] for r in plan["same"]} == {"f1": "o2", "f2": "o1", "f3": "o3"}
    assert plan["diff"] == []
    add = {r["fm_id"]: r for r in plan["add"]}
    assert set(add) == {"f4", "f5"} and add["f4"]["similar"] and not add["f5"]["similar"]
    assert add["f5"]["brand"] == ""


def test_filament_manager_pairs_a_spool_whose_entry_was_replaced() -> None:
    """Bambu replaced the entry our spool was linked to (new id, now with RFID): pair it again, not as a new spool."""
    ours = [
        {"id": "o1", "brand": "Bambu Lab", "material": "PLA", "color": "#0A2989", "remaining_g": 640, "fm_id": "18680513"},
        {"id": "o2", "brand": "Bambu Lab", "material": "PLA", "color": "#0A2989", "remaining_g": 1000, "fm_id": "f9"},
    ]
    fm = [
        {"id": "24530856", "vendor": "Bambu Lab", "type": "PLA", "name": "PLA Basic", "color": "0A2989FF", "remaining_g": 1000, "rfid": "A1B2C3D4"},
        {"id": "f9", "vendor": "Bambu Lab", "type": "PLA", "name": "PLA Basic", "color": "0A2989FF", "remaining_g": 1000},
    ]
    plan = logic.fm_plan(fm, ours)
    assert plan["add"] == []
    assert {r["fm_id"]: r["spool_id"] for r in plan["same"]} == {"24530856": "o1"}
    assert {r["fm_id"]: r["spool_id"] for r in plan["linked"]} == {"f9": "o2"}


def test_brand_spelling():
    known = ["eSun", "Bambu Lab", "esun"]
    assert logic.brand_spelling(" eSUN ", known) == "eSun"  # the first match wins
    assert logic.brand_spelling("BAMBU LAB", iter(known)) == "Bambu Lab"
    assert logic.brand_spelling("  Moja Firma ", known) == "Moja Firma"
    assert logic.brand_spelling(None, known) == ""
    assert logic.brand_spelling("   ", known) == ""


def test_unify_brands():
    spools = [{"brand": "eSUN", "code": "x"}, {"brand": "Acme"}, {"brand": "ACME "}, {"brand": None}, {}]
    templates = [{"brand": "acme"}, {"brand": "ESUN"}, {"brand": ""}, {}]
    assert logic.unify_brands(spools, templates, ["eSun"]) == 4
    assert spools == [{"brand": "eSun", "code": "x"}, {"brand": "Acme"}, {"brand": "Acme"}, {"brand": None}, {}]
    assert templates == [{"brand": "Acme"}, {"brand": "eSun"}, {"brand": ""}, {}]
    assert logic.unify_brands(spools, templates, ["eSun"]) == 0


def test_known_empty_spool_weights() -> None:
    assert logic.tare_for({"brand": "Alzament"}, {}) == (146.0, "web")
    assert logic.tare_for({"brand": "alzament"}, {"Alzament": 150}) == (150.0, "brand")
    assert logic.tare_for({"brand": "Alzament", "tare_g": 140}, {}) == (140.0, "spool")
    assert logic.tare_for({"brand": "Gembird"}, {}) == (200.0, "generic")


def test_template_name() -> None:
    assert logic.template_name({"brand": "Gembird", "material": "ABS", "net_g": 1000}) == "Gembird ABS 1 kg"
    assert logic.template_name({"brand": "Sunlu", "material": "PLA", "finish": "silk", "net_g": 250}) == "Sunlu PLA silk 250 g"
    assert logic.template_name({"material": "PLA Matte", "finish": "matte", "net_g": 1500}) == "PLA Matte 1.5 kg"
    assert logic.template_name({"brand": "Bambu Lab", "material": "PETG HF"}) == "Bambu Lab PETG HF"
    assert logic.template_name({}) == "Template"


def test_extra_colors():
    assert logic.extra_colors("#d4a640, c8ccd2") == "#D4A640,#C8CCD2"
    assert logic.extra_colors(["#111111", "bad", "#222222", "#333333"]) == "#111111,#222222"
    assert logic.extra_colors(None) == ""


def test_price_units_and_running_cost():
    assert logic.to_per_kwh("120", "EUR/MWh") == 0.12
    assert logic.to_per_kwh("25", "ct/kWh") == 0.25
    assert logic.to_per_kwh("0.0002", "€/Wh") == 0.2
    assert logic.to_per_kwh("0.3", None) == 0.3
    assert logic.to_per_kwh("x", "EUR/kWh") is None
    acc = {}
    logic.price_slice(1.0, 0.1, acc)
    logic.price_slice(1.0, 0.3, acc)
    cost, avg = logic.energy_cost(2.0, 3.0, acc, 0.5)
    assert round(cost, 3) == 0.9 and round(avg, 3) == 0.3
    assert logic.energy_cost(1.0, 1.0, {}, 0.2) == (0.2, 0.2)


def test_colour_codes_in_new_languages() -> None:
    assert logic.color_abbr("Rød") == "ROD"
    assert logic.color_abbr("Lysegrøn") == "LGR"
    assert logic.color_abbr("Grænt") == "GRA"
    assert logic.color_abbr("Lichtblauw") == "LBL"
    assert logic.color_abbr("Rosso chiaro") == "CRO"
    assert logic.color_abbr("Gri deschis") == "DGR"
    assert logic.color_abbr("Bleu foncé") == "FBL"
    assert logic.color_abbr("Opaco nero") == "NER"
    # names that worked before keep their codes
    assert logic.color_abbr("Light red") == "LRE"
    assert logic.color_abbr("Hellblau") == "HBL"
    assert logic.color_abbr("Żółty") == "ZOT"


def test_notice_kinds_duration_and_power() -> None:
    assert logic.notice_kind("low_a-bla-bl") == "low" and logic.notice_kind("slot_2-1") == "slot"
    assert logic.notice_kind("not_enough") == "not_enough" and logic.notice_kind("print_done") == "print_done"
    assert logic.notice_kind("print_started_abc123") == "print_started"
    assert logic.notice_kind("tag_x") is None and logic.notice_kind("lowx") is None
    assert logic.duration_text(3900) == "1:05 h" and logic.duration_text(1500) == "25 min"
    assert logic.integrate_power(1.0, 1000, 0, 3600 / 4) == 1.25
    assert logic.integrate_power(1.0, 1000, 0, 3600) == 1.0  # gap: Home Assistant was off
    assert logic.integrate_power(1.0, 1000, None, 10) == 1.0
    assert logic.to_watts("0.12", "kW") == 120 and logic.to_watts("unavailable") == 0.0


def test_backup_checks_and_printer_mapping():
    from custom_components.bambu_filament_organiser.logic import BACKUP_FORMAT, backup_error, map_backup_printers

    assert backup_error({"format": BACKUP_FORMAT, "inventory": {"spools": {}}, "printers": []}) is None
    assert backup_error({"spools": []}) == "format"
    assert backup_error({"format": BACKUP_FORMAT, "inventory": []}) == "inventory"
    saved = [{"entry_id": "a", "name": "A1"}, {"entry_id": "b", "name": "P1S"}]
    assert map_backup_printers(saved, [("b", "x"), ("a", "y")]) == {"b": 1, "a": 0}
    assert map_backup_printers(saved, [("n1", "p1s"), ("n2", "X1C")]) == {"n1": 1, "n2": 0}
    assert map_backup_printers(saved[:1], [("new", "Other")]) == {"new": 0}


def test_maint_status():
    tasks = {
        "plate": {"id": "plate", "kind": "plate", "every_h": 25, "last_h": 0},
        "lube": {"id": "lube", "kind": "lube", "every_h": 200, "last_h": 10},
        "off": {"id": "off", "kind": "custom", "name": "x", "every_h": 0, "last_h": 0},
    }
    rows = logic.maint_status(tasks, 30.0)
    assert [r["id"] for r in rows] == ["plate", "lube", "off"]
    plate = rows[0]
    assert plate["used_h"] == 30 and plate["left_h"] == -5 and plate["due"] and plate["pct"] == 120
    assert rows[1]["used_h"] == 20 and not rows[1]["due"] and rows[1]["pct"] == 10
    assert not rows[2]["due"]
    assert logic.maint_status(tasks, 5)[1]["used_h"] == 0  # never negative


def test_project_totals():
    proj = {"id": "p1", "pieces": 4, "extra": 2.0, "margin": 50}
    recs = [
        {"project": "p1", "total_g": 10, "started": 1000, "ended": 4600, "cost": {"material": 1.0, "energy": 0.5, "total": 1.5}},
        {"project": "p1", "total_g": 5, "started": 1000, "ended": 2800, "cost": {"total": 1.0, "material": 0.8, "energy": 0.2}},
        {"project": "p1", "total_g": 99, "reverted": True, "cost": {"total": 50}},
        {"project": "other", "total_g": 99, "cost": {"total": 50}},
        {"total_g": 99},
    ]
    t = logic.project_totals(proj, recs)
    assert t["prints"] == 2 and t["grams"] == 15 and t["hours"] == 1.5
    assert t["material"] == 1.8 and t["energy"] == 0.7 and t["cost"] == 2.5
    assert t["total_cost"] == 4.5 and t["price"] == 6.75 and t["price_piece"] == 1.69 and t["profit"] == 2.25
    empty = logic.project_totals({"id": "z"}, [])
    assert empty["prints"] == 0 and empty["price"] == 0 and empty["price_piece"] == 0


def test_price_per_kg():
    spools = [
        {"brand": "A", "material": "PLA", "net_g": 1000, "price": 20},
        {"brand": "A", "material": "PLA", "product": "PLA Matte", "net_g": 500, "price": 15, "empty": True},
        {"brand": "B", "material": "PETG", "net_g": 1000, "price": 15},
        {"brand": "B", "material": "PETG", "net_g": 1000, "price": None},
        {"brand": "", "material": "ABS", "net_g": 0, "price": 10},
    ]
    res = logic.price_per_kg(spools)
    assert [r["name"] for r in res["brand"]] == ["B", "A"]
    a = res["brand"][1]
    assert a["spools"] == 2 and a["avg"] == 23.33 and a["min"] == 20 and a["max"] == 30
    assert [r["name"] for r in res["type"]] == ["B PETG", "A PLA", "A PLA Matte"]


def test_stale_spools():
    from datetime import date

    today = date(2026, 6, 1)
    spools = [
        {"id": "1", "code": "A", "weighed": "2026-05-30"},
        {"id": "2", "code": "B", "weighed": "2026-01-01"},
        {"id": "3", "code": "C"},
        {"id": "4", "code": "D", "weighed": "junk"},
        {"id": "5", "code": "E", "weighed": "2025-01-01", "empty": True},
        {"id": "6", "code": "F", "weighed": "2025-01-01", "archived": True},
        {"id": "7", "code": "G", "weighed": "2026-04-02"},
    ]
    out = logic.stale_spools(spools, today, 60)
    assert [(r["code"], r["days"]) for r in out] == [("C", None), ("D", None), ("B", 151)]
    assert logic.stale_spools(spools, today, 0) == []


def test_notice_kinds_maint_and_stock():
    assert logic.notice_kind("maint_plate") == "maint" and logic.notice_kind("stock_check") == "stock_check"


def test_report():
    import datetime as dt

    def month_of(ts):
        return dt.datetime.fromtimestamp(ts, dt.timezone.utc).strftime("%Y-%m")

    jan = dt.datetime(2026, 1, 10, 12, tzinfo=dt.timezone.utc).timestamp()
    feb = dt.datetime(2026, 2, 10, 12, tzinfo=dt.timezone.utc).timestamp()
    rec = lambda **k: {"name": "x", "state": "finish", "ended": jan, "started": jan - 3600, "total_g": 10, "cost": {"material": 1, "energy": 0.5, "total": 1.5, "kwh": 0.2}, "parts": [{"grams": 10, "cost": 1, "material": "PLA", "brand": "A"}], **k}  # noqa: E731
    printers = [("P1", [rec(), rec(project="p", total_g=30, parts=[{"grams": 30, "cost": 3, "material": "PETG", "brand": "B"}]), rec(ended=feb), rec(reverted=True)])]
    res = logic.report("2026-01", printers, {"p": {"name": "Lamp"}}, month_of)
    assert len(res["prints"]) == 2 and res["prints"][0]["printer"] == "P1" and res["prints"][1]["project"] == "Lamp"
    assert res["totals"]["prints"] == 2 and res["totals"]["grams"] == 40 and res["totals"]["hours"] == 2 and res["totals"]["total"] == 3 and res["totals"]["kwh"] == 0.4
    assert res["by_material"] == [["PETG", 30, 3], ["PLA", 10, 1]]
    assert [r[0] for r in res["by_brand"]] == ["B", "A"]
    assert res["by_project"] == [["Lamp", 1, 30, 1.5]]
    assert logic.report("2026-03", printers, {}, month_of)["prints"] == []


# ---- 1.5 statistics: outcomes, waste, days, top prints ----


def _rec(pid="p1", state="finish", grams=10.0, cost=2.0, energy=0.5, color="#FF0000", cname="Red", material="PLA", brand="Bambu"):
    return {
        "id": pid,
        "name": f"job {pid}",
        "ended": 1000.0,
        "state": state,
        "total_g": grams,
        "cost": {"total": cost, "material": cost - energy, "energy": energy, "kwh": 0.1},
        "parts": [{"grams": grams, "cost": cost - energy, "material": material, "brand": brand, "color": color, "color_name": cname}],
    }


def test_add_to_month_outcomes_and_waste():
    months: dict = {}
    logic.add_to_month(months, "2026-05", _rec("a"))
    logic.add_to_month(months, "2026-05", _rec("b", "failed", grams=4.0, cost=1.0))
    logic.add_to_month(months, "2026-05", _rec("c", "cancelled", grams=0.0, cost=0.3, energy=0.3))
    m = months["2026-05"]
    assert (m["prints"], m["ok"], m["failed"], m["cancelled"]) == (3, 1, 1, 1)
    assert m["waste_g"] == 4.0 and m["waste_cost"] == 1.3
    assert m["mat"]["PLA"][0] == 14.0 and m["mat"]["PLA"][2] == 4.0
    assert m["col"]["#ff0000|Red"][0] == 14.0 and m["col"]["#ff0000|Red"][2] == 4.0
    logic.add_to_month(months, "2026-05", _rec("b", "failed", grams=4.0, cost=1.0), -1)
    assert (m["prints"], m["failed"], m["waste_g"], m["waste_cost"]) == (2, 0, 0.0, 0.3)
    assert m["col"]["#ff0000|Red"][2] == 0.0


def test_add_to_month_top_list():
    months: dict = {}
    for i in range(7):
        logic.add_to_month(months, "2026-05", _rec(f"p{i}", cost=1.0 + i))
    top = months["2026-05"]["top"]
    assert [t["id"] for t in top] == ["p6", "p5", "p4", "p3", "p2"]
    assert top[0] == {"id": "p6", "name": "job p6", "cost": 7.0, "grams": 10.0, "ended": 1000.0, "state": "finish"}
    logic.add_to_month(months, "2026-05", _rec("p6", cost=7.0), -1)
    assert [t["id"] for t in months["2026-05"]["top"]] == ["p5", "p4", "p3", "p2"]


def test_color_key_unknown():
    assert logic.color_key({}) == "?"
    assert logic.color_key({"color": "#00FF00"}) == "#00ff00|"


def test_old_month_without_ok_keeps_counts():
    months = {"2026-04": {"grams": 20.0, "prints": 3, "cost": 3.0, "material": 2.0, "energy": 1.0, "kwh": 0.3, "mat": {"PLA": [20.0, 2.0]}, "brand": {}}}
    assert logic.ok_prints(months["2026-04"]) == 3
    logic.add_to_month(months, "2026-04", _rec("x", "failed", grams=5.0))
    m = months["2026-04"]
    assert (m["prints"], m["ok"], m["failed"]) == (4, 3, 1)
    assert m["mat"]["PLA"][2] == 5.0  # the old two-element row grew a waste column


def test_add_to_day_prune_and_sum():
    days: dict = {}
    logic.add_to_day(days, "2026-05-04", _rec("a"))
    logic.add_to_day(days, "2026-05-05", _rec("b", "failed"))
    logic.add_to_day(days, "2026-05-12", _rec("c"))
    t = logic.sum_days(days, "2026-05-04", "2026-05-10")
    assert (t["prints"], t["ok"], t["failed"], t["grams"], t["waste_g"]) == (2, 1, 1, 20.0, 10.0)
    assert t["cost"] == 4.0
    logic.add_to_day(days, "2026-05-12", _rec("c"), -1)
    assert "2026-05-12" not in days
    for i in range(1, 30):
        days[f"2025-01-{i:02d}"] = {"grams": 1.0, "prints": 1}
    logic.prune_days(days, keep=5)
    assert len(days) == 5 and "2026-05-05" in days and "2025-01-01" not in days
    # old entries without ok count prints - failed - cancelled
    assert logic.sum_days({"2025-01-29": {"grams": 1.0, "prints": 3, "failed": 1}}, "2025-01-01", "2025-01-31")["ok"] == 2


def test_backfill_outcomes():
    month_of = lambda ts: "2026-05"  # noqa: E731
    day_of = lambda ts: "2026-05-04"  # noqa: E731
    months = {"2026-05": {"grams": 30.0, "prints": 4, "cost": 6.0, "material": 5.0, "energy": 1.0, "kwh": 0.2, "mat": {"PLA": [30.0, 5.0]}, "brand": {"Bambu": [30.0, 5.0]}}}
    prints = [
        {**_rec("a"), "parts": [{"spool_id": "s1", "grams": 10.0, "cost": 1.5, "material": "PLA", "brand": "Bambu"}]},
        _rec("b", "failed", grams=6.0, cost=1.0),
        {**_rec("c"), "reverted": True},
    ]
    spools = {"s1": {"color": "#0000ff", "color_name": "Blue"}}
    days: dict = {}
    logic.backfill_outcomes(months, days, prints, spools, month_of, day_of)
    m = months["2026-05"]
    assert (m["prints"], m["ok"], m["failed"], m["cancelled"]) == (4, 3, 1, 0)
    assert m["waste_g"] == 6.0 and m["waste_cost"] == 1.0
    assert "#0000ff|Blue" in m["col"] and [t["id"] for t in m["top"]] == ["a", "b"]
    assert m["mat"]["PLA"][2] == 6.0
    assert days["2026-05-04"]["prints"] == 2 and days["2026-05-04"]["failed"] == 1
    # running again changes nothing
    before = {k: v for k, v in m.items()}
    logic.backfill_outcomes(months, days, prints, spools, month_of, day_of)
    assert months["2026-05"] == before and days["2026-05-04"]["prints"] == 2


# ---------------------------------------------------------------- sliced files (.gcode.3mf)


def make_3mf(path, plates, name="Metadata/slice_info.config", pad=0):
    body = "".join(
        f'<plate><metadata key="index" value="{i}"/><metadata key="prediction" value="{pred}"/><metadata key="weight" value="{sum(f[2] for f in fl)}"/>'
        + "".join(f'<filament id="{n}" tray_info_idx="GFA00" type="{t}" color="{c}" used_m="1.0" used_g="{g}"/>' for n, (t, c, g) in enumerate(fl, 1))
        + "</plate>"
        for i, pred, fl in plates
    )
    with zipfile.ZipFile(path, "w") as zf:
        zf.writestr(name, f"<config><header/>{body}</config>" + " " * pad)
    return str(path)


def test_read_3mf(tmp_path):
    one = make_3mf(tmp_path / "a.gcode.3mf", [(1, 1234, [("PLA", "#FFFFFF", 3.5), ("PETG", "#FF0000", 0)])])
    info = logic.read_3mf(one)
    assert info["plates"][0]["index"] == 1 and info["plates"][0]["prediction"] == 1234.0 and info["plates"][0]["weight"] == 3.5
    assert info["plates"][0]["filaments"] == [{"id": 1, "type": "PLA", "color": "#FFFFFF", "used_g": 3.5, "tray_info_idx": "GFA00"}]
    multi = make_3mf(tmp_path / "m.3mf", [(1, 60, [("PLA", "#000000", 1)]), (2, 90, [("PLA", "#111111", 2)])])
    assert [p["index"] for p in logic.read_3mf(multi)["plates"]] == [1, 2]
    assert logic.read_3mf(make_3mf(tmp_path / "x.3mf", [(1, 1, [("PLA", "#000000", 1)])], name="Metadata/other.config")) == {}
    (tmp_path / "bad.3mf").write_bytes(b"not a zip")
    assert logic.read_3mf(tmp_path / "bad.3mf") == {}
    assert logic.read_3mf(tmp_path / "nothing.3mf") == {}
    big = make_3mf(tmp_path / "big.3mf", [(1, 1, [("PLA", "#000000", 1)])], pad=2 * 1024 * 1024 + 10)
    assert logic.read_3mf(big) == {}
    with zipfile.ZipFile(tmp_path / "xml.3mf", "w") as zf:
        zf.writestr("Metadata/slice_info.config", "<config><plate>")
    assert logic.read_3mf(tmp_path / "xml.3mf") == {}


def test_plate_from_name():
    assert logic.plate_from_name("Benchy Plate 3") == 3
    assert logic.plate_from_name("benchy_plate_12.gcode.3mf") == 12
    assert logic.plate_from_name("PLATE3") == 3
    assert logic.plate_from_name("Benchy") is None
    assert logic.plate_from_name(None) is None


def test_match_3mf():
    files = ["Benchy_plate_1.gcode.3mf", "Cube v2.gcode.3mf", "other.3mf"]
    assert logic.match_3mf(files, "Cube v2", None) == "Cube v2.gcode.3mf"
    assert logic.match_3mf(files, "whatever", "/sdcard/Cube_v2.gcode") == "Cube v2.gcode.3mf"
    assert logic.match_3mf(files, "Benchy", None) == "Benchy_plate_1.gcode.3mf"
    assert logic.match_3mf(files, "benchy plate 1", "Benchy_plate_1.gcode.3mf") == "Benchy_plate_1.gcode.3mf"
    assert logic.match_3mf(files, "Cu", None) is None
    assert logic.match_3mf(files, "Cube", None) == "Cube v2.gcode.3mf"  # beginning of the file name, on a word boundary
    assert logic.match_3mf(files, "", "") is None


def test_rank_3mf():
    now = 1_000_000.0
    entries = [
        {"name": "far", "mtime": now - 100, "prediction": 5000},
        {"name": "close", "mtime": now - 500, "prediction": 3700},
        {"name": "none-new", "mtime": now - 10, "prediction": None},
        {"name": "none-old", "mtime": now - 900, "prediction": None},
        {"name": "ancient", "mtime": now - 30 * 86400, "prediction": 3600},
    ]
    assert logic.rank_3mf(entries, 3600, 3, now) == ["close", "far", "none-new"]
    assert logic.rank_3mf(entries, None, 2, now) == ["none-new", "far"]
    assert logic.rank_3mf(entries[-1:], 3600, 3, now) == ["ancient"]


def test_assign_3mf():
    trays = {
        "1": {"type": "PLA", "color": "#000000"},
        "2": {"type": "PLA", "color": "#FFFFFF"},
        "3": {"type": "PETG", "color": "#FF0000"},
        "4": {"type": None, "color": None, "empty": True},
    }
    # one filament and one active slot: that slot, whatever it is
    assert logic.assign_3mf([{"type": "PLA", "color": "#FFFFFF", "used_g": 3.456}], 1.0, trays, ["1"]) == {"1": 3.46}
    # several filaments: material, then nearest colour
    two = [{"type": "PETG", "color": "#EE0000", "used_g": 10}, {"type": "PLA", "color": "#F0F0F0", "used_g": 5}]
    assert logic.assign_3mf(two, 0.5, trays, ["1", "2", "3"]) == {"3": 5.0, "2": 2.5}
    # a slot is used once; a filament with no matching slot is unassigned
    three = two + [{"type": "TPU", "color": "#00FF00", "used_g": 1}]
    assert logic.assign_3mf(three, 1.0, trays, ["2", "3"]) == {"3": 10.0, "2": 5.0, "unassigned": 1.0}
    # the slot that was not active is used when no active slot fits
    assert logic.assign_3mf([{"type": "PETG", "color": "#FF0000", "used_g": 4}, {"type": "PLA", "color": "#000000", "used_g": 2}], 1.0, trays, ["1"]) == {"3": 4.0, "1": 2.0}
    assert logic.assign_3mf([{"type": "PLA", "color": "#000000", "used_g": 2}], 1.0, {}, []) == {"unassigned": 2.0}


def test_match_3mf_generic_names_and_prefixes():
    task = "嗨~（3.2g上色仅需一根记号笔）"
    assert logic._file_key("嗨.gcode.3mf", False) == "嗨" and logic._file_key(task, False) == "嗨 3 2g上色仅需一根记号笔"
    # the printer's own name carries no file name, but still gives the plate
    for generic in ("/data/Metadata/plate_1.gcode", "plate_2.gcode", "Metadata/x.gcode", "plate3"):
        assert logic._generic_gcode_name(generic)
    assert not logic._generic_gcode_name("/sdcard/Cube_v2.gcode") and not logic._generic_gcode_name("plate_cover.gcode")
    assert logic.plate_from_name("/data/Metadata/plate_1.gcode") == 1
    assert logic.match_3mf(["plate_1.gcode.3mf", "x.gcode.3mf"], "nothing", "/data/Metadata/plate_1.gcode") is None
    assert logic.match_3mf(["嗨.gcode.3mf", "other.gcode.3mf"], task, "/data/Metadata/plate_1.gcode") == "嗨.gcode.3mf"
    # the file name is shorter, or longer, than the task name
    assert logic.match_3mf(["Benchy tugboat.gcode.3mf"], "Benchy tugboat final v2", None) == "Benchy tugboat.gcode.3mf"
    assert logic.match_3mf(["Benchy tugboat final v2.gcode.3mf"], "Benchy tugboat", None) == "Benchy tugboat final v2.gcode.3mf"
    # Latin prefixes need a word boundary and 3 characters; exact equality still wins
    assert logic.match_3mf(["abc.gcode.3mf"], "ab", None) is None
    assert logic.match_3mf(["abcd e.gcode.3mf"], "abc", None) is None
    assert logic.match_3mf(["ab cd.gcode.3mf"], "ab", None) is None
    assert logic.match_3mf(["Cube.gcode.3mf", "Cube big.gcode.3mf"], "Cube big", None) == "Cube big.gcode.3mf"
    assert logic.match_3mf(["Cube.gcode.3mf", "Cube big.gcode.3mf"], "Cube big thing", None) == "Cube big.gcode.3mf"  # longest wins
    # a tie goes to the closest predicted time, else the first (newest)
    two = ["Part new.gcode.3mf", "Part old.gcode.3mf"]
    assert logic.match_3mf(two, "Part", None) == "Part new.gcode.3mf"
    assert logic.match_3mf(two, "Part", None, {"Part new.gcode.3mf": 100, "Part old.gcode.3mf": 1190}, 1200) == "Part old.gcode.3mf"


def test_pick_by_time():
    now = 1_000_000.0
    e = lambda n, age, pred: {"name": n, "mtime": now - age, "prediction": pred}  # noqa: E731
    assert logic.pick_by_time([e("a", 3600, 1206), e("b", 3600, 5000)], 1190, now) == "a"
    assert logic.pick_by_time([e("a", 3600, 1206), e("b", 7200, 1100)], 1190, now) is None  # two fit
    assert logic.pick_by_time([e("a", 90000, 1206)], 1190, now) is None  # older than 24 h
    assert logic.pick_by_time([e("a", 3600, 1500)], 1190, now) is None  # 26 % off
    assert logic.pick_by_time([e("a", 3600, 1368)], 1190, now) == "a"  # 15 % is still fine
    assert logic.pick_by_time([e("a", 3600, None)], 1190, now) is None
    assert logic.pick_by_time([e("a", 3600, 1206)], 0, now) is None and logic.pick_by_time([], 1190, now) is None
    assert logic.pick_by_time([e("a", 60, 100), e("b", 60, 5000)], 5100, now, tolerance=0.05) == "b"


GCODE_HEAD = """; HEADER_BLOCK_START
; BambuStudio 02.01.00.00
; model printing time: 17m 30s; total estimated time: 20m 6s
; total layer number: 50
; total filament length [mm] : 450.2,1500.1
; total filament weight [g] : 1.37,4.47,0.00
; HEADER_BLOCK_END
"""
GCODE_TAIL = "; filament_colour = #FFFFFF;#FF0000;#00FF00\n; filament_type = PLA;PETG;PLA\n; CONFIG_BLOCK_END\n"


def test_read_gcode(tmp_path):
    f = tmp_path / "a.gcode"
    f.write_text(GCODE_HEAD + "G1 X0\n" * 120000 + GCODE_TAIL)  # the settings are past the first 256 KB
    assert f.stat().st_size > 2 * logic.GCODE_PART
    info = logic.read_gcode(f)
    plate = info["plates"][0]
    assert plate["index"] == 1 and plate["prediction"] == 1206 and plate["weight"] == 5.84
    assert plate["filaments"] == [
        {"id": 1, "type": "PLA", "color": "#FFFFFF", "used_g": 1.37, "tray_info_idx": ""},
        {"id": 2, "type": "PETG", "color": "#FF0000", "used_g": 4.47, "tray_info_idx": ""},
    ]
    assert logic.read_sliced(f) == info
    # Orca style time, no settings block
    o = tmp_path / "o.gcode"
    o.write_text("; total filament weight [g] : 2.5\n; estimated printing time (normal mode) = 1d 2h 3m 4s\n")
    assert logic.read_gcode(o)["plates"][0]["prediction"] == 86400 + 7200 + 180 + 4
    assert logic.read_gcode(o)["plates"][0]["filaments"][0]["type"] == ""
    assert logic.read_gcode(tmp_path / "missing.gcode") == {}
    z = tmp_path / "zero.gcode"
    z.write_text("; total filament weight [g] : 0.00,0\n")
    assert logic.read_gcode(z) == {}
    (tmp_path / "bin.gcode").write_bytes(b"\xff\xfe\x00garbage")
    assert logic.read_gcode(tmp_path / "bin.gcode") == {}
    assert logic.read_sliced(make_3mf(tmp_path / "s.gcode.3mf", [(1, 60, [("PLA", "#000000", 1)])]))["plates"][0]["prediction"] == 60


def test_read_gcode_orca_variants(tmp_path):
    a = tmp_path / "a.gcode"
    a.write_text("; filament used [g] = 1.37, 4.47\n; filament_type = PLA;PETG\n; filament_colour = #FFFFFF;#FF0000\n")
    got = logic.read_gcode(a)["plates"][0]
    assert [f["used_g"] for f in got["filaments"]] == [1.37, 4.47] and got["filaments"][1]["type"] == "PETG" and got["weight"] == 5.84
    b = tmp_path / "b.gcode"
    b.write_text("; total filament used [g] = 3.2\n")
    assert logic.read_gcode(b)["plates"][0]["weight"] == 3.2
    c = tmp_path / "c.gcode"  # Bambu total wins over the per-filament list
    c.write_text("; filament used [g] = 9\n; total filament weight [g] : 2.5\n")
    assert logic.read_gcode(c)["plates"][0]["weight"] == 2.5
    # settings 200 KB from the end are still found now (256 KB window)
    d = tmp_path / "d.gcode"
    d.write_text("; HEADER\n" + "G1 X0\n" * 60000 + "; filament_type = ABS\n; total filament weight [g] : 7\n" + "G1 X0\n" * 30000)
    assert logic.read_gcode(d)["plates"][0]["filaments"][0]["type"] == "ABS"


def test_read_3mf_damaged_never_raises(tmp_path):
    import zipfile as zf

    xml = b"<config>" + b'<plate><metadata key="index" value="1"/></plate>' * 3000 + b"</config>"
    p = tmp_path / "Bad.gcode.3mf"
    with zf.ZipFile(p, "w", zf.ZIP_DEFLATED) as z:
        z.writestr("Metadata/slice_info.config", xml)
    d = bytearray(p.read_bytes())
    for i in range(60, 200):
        d[i] ^= 0x5A
    p.write_bytes(d)
    assert logic.read_3mf(p) == {} and logic.read_sliced(p) == {}


def test_plate_needs_a_word_start():
    assert logic.plate_from_name("Wall template 2") is None
    assert logic.plate_from_name("Nameplate 3") is None
    assert logic.plate_from_name("Benchy Plate 3") == 3
    assert logic.plate_from_name("benchy_plate_3") == 3
    assert logic.plate_from_name("plate3") == 3
    assert logic.match_3mf(["Nameplate.gcode.3mf", "Nameplate 3.gcode.3mf"], "Nameplate 3", None) == "Nameplate 3.gcode.3mf"
    assert logic._file_key("Wall template 2", True) == "wall template 2" and logic._file_key("Nameplate 3.gcode.3mf", True) == "nameplate 3"
    assert logic._file_key("Benchy_plate_3.gcode.3mf", True) == "benchy"
    assert logic.match_3mf(["Benchy.gcode.3mf"], "Benchy plate 3", None) == "Benchy.gcode.3mf"


def test_match_unicode_normalisation():
    nfd = unicodedata.normalize("NFD", "Držiak kábla")
    nfc = unicodedata.normalize("NFC", "Držiak kábla")
    assert nfd != nfc
    assert logic.match_3mf([nfc + ".gcode.3mf"], nfd, None) == nfc + ".gcode.3mf"
    assert logic.match_3mf([nfd + ".gcode.3mf"], nfc + " plate 1", None) == nfd + ".gcode.3mf"


def test_match_exact_only_and_extension_order():
    files = ["Cube v2.gcode.3mf"]
    assert logic.match_3mf(files, "Cube", None) == "Cube v2.gcode.3mf"
    assert logic.match_3mf(files, "Cube", None, exact_only=True) is None
    assert logic.match_3mf(files, "Cube v2", None, exact_only=True) == "Cube v2.gcode.3mf"
    both = ["Big.3mf", "Big.gcode", "Big.gcode.3mf"]
    assert logic.match_3mf(both, "Big", None) == "Big.gcode.3mf"
    assert logic.match_3mf(["Big.3mf", "Big.gcode"], "Big", None) == "Big.gcode"
    assert logic.match_3mf(["Big.3mf", "Big 2.gcode.3mf"], "Big", None) == "Big.3mf"


def test_slot_label_multi_ams():
    from custom_components.bambu_filament_organiser.messages import slot_label

    assert slot_label("en", "1") == "Slot 1"
    assert slot_label("en", "1", multi=True) == "AMS 1 · Slot 1"
    assert slot_label("en", "2-1", multi=True) == "AMS 2 · Slot 1"
    assert slot_label("en", "2-1") == "AMS 2 · Slot 1"
    assert slot_label("en", "ht1", multi=True) == "AMS HT 1"
    assert slot_label("en", "ext", multi=True) == slot_label("en", "ext")


def test_looks_like_serial() -> None:
    assert logic.looks_like_serial("22E8BJ590800123")
    assert logic.looks_like_serial("03919C431400319")
    assert logic.looks_like_serial("anything-x", "ANYTHING-X")
    assert logic.looks_like_serial(" 01s00c123456789 ", "01S00C123456789")
    for name in ("Druckbimbo", "DRUCKBIMBO", "Bambu Lab A1", "P1S", "", "Dielňa"):
        assert not logic.looks_like_serial(name)


def test_custom_title() -> None:
    n, serial = "Bambu Auto Filament Organiser", "22E8BJ590800123"
    assert logic.custom_title(f"{n} ({serial})", serial, n) == ""
    assert logic.custom_title("", serial, n) == ""
    assert logic.custom_title("Druckbimbo", serial, n) == "Druckbimbo"
    assert logic.custom_title(f"{n} (Druckbimbo)", serial, n) == ""
    assert logic.custom_title(f"{n} (22E8BJ590800999)", serial, n) == ""
    assert logic.custom_title(serial, serial, n) == ""


def test_late_end():
    assert logic.late_end(1000, None, 50, 9999) == ("cancelled", 1000)
    assert logic.late_end(1000, None, 100, 9999) == ("finish", 1000)
    assert logic.late_end(1000, 2000, 99, 9999) == ("finish", 2000)
    assert logic.late_end(1000, 2000, 0, 9999) == ("cancelled", 2000)
    # half way after 1000 s: 1000 s were left
    assert logic.late_end(1000, 2000, 50, 9999) == ("finish", 3000)
    assert logic.late_end(1000, 2000, 50, 2950) == ("finish", 2950)
    assert logic.late_end(1000, 2000, 50, 2500) == ("cancelled", 2000)
    assert logic.late_end(1000, 2000, "x", 9999) == ("cancelled", 2000)
    assert logic.late_end(None, None, None, 9999) == ("cancelled", 9999)
    assert logic.late_end("x", 2000, 50, 9999) == ("finish", 2000)


def test_trim_prints():
    month_of = lambda ts: "now" if ts > 100 else "old"  # noqa: E731
    prints = [{"id": 1, "ended": 1}, {"id": 2, "ended": 1}, {"id": 3, "ended": 1, "project": "p"}, {"id": 4, "ended": 1, "project": "gone"},
              {"id": 5, "ended": 200}, {"id": 6, "ended": 200, "reverted": True, "project": "p"}, {"id": 7}]
    same = prints
    logic.trim_prints(prints, 2, {"p": {}}, {"now"}, month_of)
    assert prints is same and [p["id"] for p in prints] == [1, 2, 3, 5]


def test_classic_card_is_a_separate_element():
    """The classic look must not take over the public element, the editor or the card picker."""
    from pathlib import Path

    frontend = Path(__file__).parent.parent / "custom_components" / "bambu_filament_organiser" / "frontend"
    classic = (frontend / "card-classic.js").read_text(encoding="utf-8")
    assert 'const TAG = "bambu-filament-organiser-card-classic";' in classic
    assert classic.count("customElements.define(") == 1
    assert "customCards" not in classic
    card = (frontend / "card.js").read_text(encoding="utf-8")
    assert 'new URL("./card-classic.js" + new URL(import.meta.url).search, import.meta.url)' in card


def _sp(**kw):
    return {"id": kw.pop("id", "a"), "code": "A", "brand": "", "material": "PLA", "product": "", "finish": "", "color": "#000000", "color_name": "", "remaining_g": 500, **kw}


def test_same_filament_material_and_finish():
    same = logic.same_filament
    assert same(_sp(), _sp(material="pla "))
    assert same(_sp(material="PLA Matte"), _sp(finish="matte"))
    assert same(_sp(material="PLA  matte", finish="matte"), _sp(finish="matte"))
    for other in ({"material": "PLA+"}, {"material": "PLA-CF"}, {"material": "PETG"}, {"finish": "matte"}, {"finish": "silk"}):
        assert not same(_sp(), _sp(**other)), other
    assert not same(_sp(material="PETG"), _sp(material="PETG HF"))
    assert not same(_sp(finish="matte"), _sp(finish="silk"))
    assert not same(_sp(material="PLA Silk"), _sp(material="PLA Silk", finish="dual"))


def test_same_filament_color():
    same = logic.same_filament
    assert logic.SUB_COLOR == 20
    assert same(_sp(), _sp(color="#0A0A0A"))
    assert not same(_sp(), _sp(color="#404040"))  # dark grey is not black
    # the same colour name allows a slightly different measured colour, or an unknown one
    assert same(_sp(color_name="Čierna"), _sp(color_name=" cierna ", color="#303030"))
    assert not same(_sp(color_name="Čierna"), _sp(color_name="cierna", color="#909090"))
    assert same(_sp(color_name="Red", color=""), _sp(color_name="red", color="#FF0000"))
    assert not same(_sp(color=""), _sp(color="#000000"))
    assert not same(_sp(color=""), _sp(color=""))


def test_same_filament_multi_color():
    same = logic.same_filament
    a = _sp(finish="dual", colors="#FF0000")
    assert same(a, _sp(finish="dual", colors="#F01010"))
    assert not same(a, _sp(finish="dual", colors="#0000FF"))
    assert not same(a, _sp(finish="dual"))
    two = _sp(finish="tri", colors="#FF0000,#00FF00")
    assert not same(two, _sp(finish="tri", colors="#00FF00,#FF0000"))


def test_substitutes():
    spool = _sp(id="me", brand="Sunlu", product="PLA+ 2.0", remaining_g=10)
    spools = [
        spool,
        _sp(id="other", code="D", brand="eSun", remaining_g=60),
        _sp(id="brand", code="C", brand="sunlu", remaining_g=70),
        _sp(id="best2", code="B", brand="Sunlu", product="PLA+ 2.0", remaining_g=900),
        _sp(id="best", code="Z", brand="Sunlu", product="pla+ 2.0", remaining_g=80),
        _sp(id="tie", code="A", brand="eSun", remaining_g=60),
        _sp(id="small", brand="Sunlu", remaining_g=49),
        _sp(id="arch", brand="Sunlu", archived=True),
        _sp(id="empty", brand="Sunlu", empty=True),
        _sp(id="excl", brand="Sunlu"),
        _sp(id="white", color="#FFFFFF"),
    ]
    got = logic.substitutes(spools, spool, 50, {"excl"})
    assert [s["id"] for s in got] == ["best", "best2", "brand", "tie", "other"]
    assert logic.substitutes([_sp(id="z", remaining_g=0)], spool, 0, set()) == []


def test_trace_attrs():
    weights = {"AMS 1 Tray 2": "3.5", "AMS HT 1": 1, "AMS 3H Tray 4": 2, "External Spool 2": 4, "unit_of_measurement": "g", "friendly_name": "x"}
    assert logic.trace_attrs("print_weight", weights) == {"AMS 1 Tray 2": 3.5, "AMS HT 1": 1.0, "AMS 3H Tray 4": 2.0, "External Spool 2": 4.0}
    assert logic.trace_attrs("subtask_name", {"ams_mapping": [None, 5, {"ams": 0, "tray": 1, "name": "x"}, "x"], "other": 1}) == {
        "ams_mapping": [None, 5, {"ams": 0, "tray": 1}, "other"]
    }
    assert logic.trace_attrs("active_tray", {"ams_index": 0, "tray_index": 2, "name": "x"}) == {"ams_index": 0, "tray_index": 2}
    assert logic.trace_attrs("print_status", {"a": 1}) == {}


def test_telegram_escape():
    assert logic.telegram_escape("vase_v2 *x* `y` [z] (a-1.5)!", "markdown") == "vase\\_v2 \\*x\\* \\`y\\` \\[z] (a-1.5)!"
    assert logic.telegram_escape("a\\b _*[]()~`>#+-=|{}.!", "markdownv2") == "a\\\\b " + "".join("\\" + c for c in "_*[]()~`>#+-=|{}.!")
    assert logic.telegram_escape('<a & "b"> _', "html") == '&lt;a &amp; "b"&gt; _'
    for mode in ("plain_text", "", "other"):
        assert logic.telegram_escape("vase_v2 <&>", mode) == "vase_v2 <&>"


def test_clean_shop() -> None:
    assert logic.clean_shop(None, []) == {"items": [], "qty": {}, "hidden": []}
    shop = logic.clean_shop(
        {
            "items": [
                {"id": "a", "name": "  Glue  ", "qty": 500, "like": "s1", "ordered": "2026-01-02"},
                {"id": "a", "name": "twice"},
                {"id": "b", "name": "x" * 200, "qty": float("inf"), "like": "gone", "ordered": "soon"},
                {"id": "c", "name": "  "},
                {"name": "no id"},
                "junk",
            ],
            "qty": {"k": 3, "one": 1, "bad": None, "big": 1000},
            "hidden": ["k", "k", 5],
        },
        ["s1"],
    )
    assert shop["items"] == [
        {"id": "a", "name": "Glue", "qty": 99, "like": "s1", "ordered": "2026-01-02"},
        {"id": "b", "name": "x" * 120, "qty": 1, "like": None, "ordered": None},
    ]
    assert shop["qty"] == {"k": 3, "big": 99} and shop["hidden"] == ["k"]
    many = logic.clean_shop({"items": [{"id": str(i), "name": str(i)} for i in range(300)]}, [])
    assert len(many["items"]) == logic.SHOP_MAX_ITEMS
    # duplicates are joined before the limit, so they push nothing out
    stored = [{"id": f"d{i}", "name": "dup"} for i in range(250)] + [{"id": "last", "name": "other"}]
    joined = logic.clean_shop({"items": stored}, [])["items"]
    assert [(i["id"], i["qty"]) for i in joined] == [("d0", 99), ("d99", 99), ("d198", 52), ("last", 1)]


def test_merge_shop_items() -> None:
    def item(ident, name, qty=1, like=None, ordered=None):
        return {"id": ident, "name": name, "qty": qty, "like": like, "ordered": ordered}

    items = [
        item("a", "Lepidlo  Čierne"),
        item("b", "glue", like="s1"),
        item("c", " lepidlo\tC\u030cIERNE ", 2),  # decomposed Č
        item("d", "Lepidlo Čierne", ordered="2026-01-02"),
        item("e", "Lepidlo Čierne", ordered="2026-01-03"),
        item("f", "glue"),
        item("g", "Glue", 4, like="s1"),
    ]
    before = [dict(i) for i in items]
    out = logic.merge_shop_items(items)
    assert [(i["id"], i["name"], i["qty"]) for i in out] == [
        ("a", "Lepidlo  Čierne", 3), ("b", "glue", 5), ("d", "Lepidlo Čierne", 1), ("e", "Lepidlo Čierne", 1), ("f", "glue", 1),
    ]
    assert items == before
    out = logic.merge_shop_items([item("a", "x", 98), item("b", "x", 2), item("c", "x", 1)])
    assert [(i["id"], i["qty"]) for i in out] == [("a", 99), ("b", 2)]


def test_filament_type() -> None:
    for spool, name in [
        ({"material": "PLA"}, "PLA"),
        ({"material": "PLA", "product": " PLA Basic ", "finish": "matte"}, "PLA Basic"),
        ({"material": "PLA", "finish": "matte"}, "PLA Matte"),
        ({"material": "PLA matte", "finish": "matte"}, "PLA Matte"),
        ({"material": "PLA  Silk", "finish": "matte"}, "PLA Silk"),
        ({"material": "PETG", "finish": "dual"}, "PETG Dual Color"),
        ({"material": "Wood", "finish": "wood"}, "Wood Wood"),  # the first word is the material
        ({"material": "PLA", "finish": "glossy"}, "PLA"),
        ({}, ""),
    ]:
        assert logic.filament_type(spool) == name, spool


def test_rating_key() -> None:
    key = logic.rating_key
    spool = {"brand": "  Prusa |  Polymers ", "material": "PLA", "color_name": " Galaxy  Čierna", "color": "#000000"}
    assert key(spool) == "PRUSA POLYMERS|PLA|GALAXY CIERNA"
    assert key(spool) == key({**spool, "brand": "prusa polymers", "color_name": "galaxy cierna", "color": "#111111", "code": "X"})
    assert key({"material": "PLA", "finish": "matte", "color": "#ff0000"}) == "|PLA MATTE|#FF0000"
    assert key({"material": "PLA", "color": "#FF0000", "colors": "#00FF00,#0000FF"}) == "|PLA|#FF0000 #00FF00,#0000FF"
    assert key({"material": "PLA", "color": "#FF0000"}) != key({"material": "PLA", "color": "#FF0001"})
    assert key({}) == "||"


def test_clean_rating() -> None:
    full = {"stars": 1, "color": 2, "surface": 3, "bed": 4, "strings": 5, "again": False, "note": "a", "updated": "2026-02-03"}
    assert logic.clean_rating(full) == full
    assert logic.clean_rating({"stars": True, "color": 0, "surface": 6, "bed": "3", "strings": 2.5, "again": 1, "note": "  ", "updated": "2026-02-03"}) == {}
    assert logic.clean_rating({"stars": 4.0, "note": " " + "x" * 499 + " yz", "updated": "yesterday", "extra": 1}) == {"stars": 4, "note": "x" * 499}
    assert logic.clean_rating({"again": True, "updated": 5}) == {"again": True}
    for bad in (None, [], "x", 3):
        assert logic.clean_rating(bad) == {}
        assert logic.clean_ratings(bad) == {}
    assert logic.clean_ratings({"a": full, "b": {}, "c": 1, "": full, 2: full}) == {"a": full}


def test_maint_status_plate_uses_its_own_hours():
    tasks = {
        "plate": {"id": "plate", "kind": "plate", "every_h": 25, "last_h": 2, "print_s": 36000.0},
        "p2": {"id": "p2", "kind": "plate", "every_h": 25, "last_h": 0, "print_s": 100.0 * 3600},
        "lube": {"id": "lube", "kind": "lube", "every_h": 200, "last_h": 10},
    }
    rows = {r["id"]: r for r in logic.maint_status(tasks, 30.0)}
    assert rows["plate"]["hours"] == 10.0 and rows["plate"]["used_h"] == 8 and not rows["plate"]["due"]
    assert rows["p2"]["hours"] == 100.0 and rows["p2"]["due"]
    assert rows["lube"]["used_h"] == 20 and "hours" not in rows["lube"]


def test_notice_kind_humidity_of_a_unit():
    assert logic.notice_kind("humidity_1") == "humidity" and logic.notice_kind("humidity_ht1") == "humidity"
    assert logic.notice_kind("humidity") == "humidity"


def test_mat_base_as_the_card():
    assert [logic.mat_base(m) for m in ("PLA Matte", "PETG-CF", "PLA+", "pa6-cf", "", None)] == ["PLA", "PETG", "PLA", "PA6", "", ""]


_SHELF_SPOOLS = [
    {"material": "PETG-CF", "brand": " Sunlu ", "color": "#FF0000"},
    {"material": "PLA Matte", "brand": "eSUN", "color": "#000000"},
    {"material": "Zeta", "brand": "", "color": ""},
    {"material": "Alpha", "color": "#FFFFFF"},
    {"material": "ABS", "brand": "Devil Design", "color": "#0000FF", "empty": True},
    {"material": "TPU", "brand": "Gone", "color": "#00FF00", "archived": True},
]


def test_shelf_choices():
    # material and colour: active spools; brand: every spool not archived; material in the order of MATERIALS
    assert logic.shelf_choices(_SHELF_SPOOLS) == {
        "mat": ["PLA", "PETG", "ALPHA", "ZETA"],
        "brand": ["Devil Design", "eSUN", "Sunlu"],
        "cg": ["white", "grey", "black", "red"],
    }
    assert logic.shelf_choices([]) == {"mat": [], "brand": [], "cg": []}


def test_clean_shelf_view():
    empty = {"mat": "", "brand": "", "cg": "", "by": "mat"}
    assert logic.empty_shelf_view() == empty
    view = {"mat": "PETG", "brand": "Sunlu", "cg": "red", "by": "type"}
    assert logic.clean_shelf_view(view, _SHELF_SPOOLS) == view
    gone = {"mat": "ABS", "brand": "Gone", "cg": "blue", "by": "weight"}
    assert logic.clean_shelf_view(gone, _SHELF_SPOOLS) == empty
    for junk in (None, 5, "x", [], {"mat": 1, "brand": ["Sunlu"], "cg": None, "by": {}, "more": 1}):
        assert logic.clean_shelf_view(junk, _SHELF_SPOOLS) == empty


def test_color_group_matches_the_card():
    """The select entity and the card must put a spool into the same colour group."""
    node = shutil.which("node")
    if not node:
        pytest.skip("node not installed")
    card = (Path(__file__).parent.parent / "custom_components/bambu_filament_organiser/frontend/card.js").read_text(encoding="utf-8")

    def cut(start, end):
        a = card.index(start)
        return card[a : card.index(end, a) + len(end)]

    script = "\n".join(
        [
            cut("const hex = ", "\n"),
            cut("const CG = ", "\n"),
            cut("function colorGroup(", "\n}\n"),
            'const list = JSON.parse(require("fs").readFileSync(0, "utf8"));',
            "console.log(JSON.stringify([CG, list.map(colorGroup)]));",
        ]
    )
    levels = (0, 16, 40, 62, 90, 115, 140, 165, 190, 215, 240, 255)
    colors = [f"#{r:02X}{g:02X}{b:02X}" for r in levels for g in levels for b in levels]
    colors += ["", None, "red", "FF0000", "#FF0000AA", "#ff8800", "#12345"]
    out = subprocess.run([node, "-e", script], input=json.dumps(colors), capture_output=True, text=True, check=True)
    groups, expected = json.loads(out.stdout)
    assert list(logic.COLOR_GROUPS) == groups
    wrong = [(c, want, logic.color_group(c)) for c, want in zip(colors, expected) if logic.color_group(c) != want]
    assert not wrong, wrong[:10]
    assert set(expected) == set(groups)


def test_notify_kinds_of_old_options() -> None:
    assert "paused" in logic.notify_kinds({}) and "print_done" not in logic.notify_kinds({})
    assert logic.notify_kinds({"notify_kinds": ["low"]}) == ["low", "pause_soon", "paused", "error"]
    assert logic.notify_kinds({"notify_kinds": ["low"], "notify_v": 2}) == ["low"]
    assert logic.notice_kind("paused_abc") == "paused" and logic.notice_kind("error_abc") == "error"


def test_own_notification_texts() -> None:
    values = {"job": "a {grams} print", "grams": "5"}
    assert logic.fill_text("{Job}: {grams} g {foo} {{ job }} {} {0.x}", values) == "a {grams} print: 5 g {foo} {{ job }} {} {0.x}"
    assert logic.fill_text("{{job}}", {"job": "x"}) == "{x}"
    assert logic.unknown_values("{job} {GRAMS}", ("job", "grams")) == []
    assert logic.unknown_values("{{ job }} {foo} {}", ("job",)) == ["{ job }", "{foo}", "{}"]
