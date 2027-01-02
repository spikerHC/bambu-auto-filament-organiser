"""Pure logic without Home Assistant imports, so it can be unit tested on its own."""

from __future__ import annotations

import datetime
import math
import re
import time
import unicodedata
import zipfile
from typing import Any, Iterable
from xml.etree import ElementTree

from .const import BRANDS, COLOR_MATCH, DEFAULT_NOTIFY_KINDS, DEFAULT_TARES, EXT, FINISHES, GENERIC_TARE, MATERIALS, NEW_KINDS, NOTIFY_V, PLAN_GRACE, UNASSIGNED

# ---------------------------------------------------------------- notification texts

_TELEGRAM_SPECIAL = {"markdown": r"_*`[", "markdownv2": r"\_*[]()~`>#+-=|{}.!"}


def telegram_escape(value: str, mode: str) -> str:
    """Text shown literally by a Telegram bot in this parse mode (an unpaired _ of 'vase_v2' makes Telegram refuse the message)."""
    if mode == "html":
        return value.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    special = _TELEGRAM_SPECIAL.get(mode, "")
    return "".join(f"\\{c}" if c in special else c for c in value)


# ---------------------------------------------------------------- numbers / colours


def num(value: Any) -> float | None:
    """Float or None for anything that is not a finite number."""
    try:
        out = float(value)
    except (TypeError, ValueError):
        return None
    return out if math.isfinite(out) else None


def extra_colors(value: Any, limit: int = 2) -> str:
    """Extra colours of a dual, tri-colour or gradient spool as '#RRGGBB,#RRGGBB' (from a list or a comma separated text)."""
    items = value if isinstance(value, (list, tuple)) else re.split(r"[,;\s]+", str(value or ""))
    out = [c for c in (hex_color(x) for x in items) if c]
    return ",".join(out[:limit])


def hex_color(value: Any) -> str | None:
    """'#RRGGBB' from '#RRGGBBAA', 'RRGGBB' and similar, else None."""
    if not isinstance(value, str):
        return None
    v = value.strip().lstrip("#")
    if len(v) >= 6 and re.fullmatch(r"[0-9a-fA-F]{6,8}", v):
        return "#" + v[:6].upper()
    return None


def _rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)


def color_distance(a: Any, b: Any) -> float:
    """Weighted RGB distance (same formula as the web app). 999 when a colour is unknown."""
    ha, hb = hex_color(a), hex_color(b)
    if not ha or not hb:
        return 999.0
    x, y = _rgb(ha), _rgb(hb)
    return math.sqrt((x[0] - y[0]) ** 2 * 0.3 + (x[1] - y[1]) ** 2 * 0.59 + (x[2] - y[2]) ** 2 * 0.11)


def mat_base(material: Any) -> str:
    """'PLA Matte' -> 'PLA', 'PETG-CF' -> 'PETG', 'PLA+' -> 'PLA'."""
    return re.split(r"[\s+\-]", str(material or "").upper().strip())[0] if material else ""


# Nordic letters that have no accent to strip (Rød, Grøn, Grænt)
_NORDIC = str.maketrans({"ø": "o", "Ø": "O", "æ": "ae", "Æ": "AE", "ð": "d", "Ð": "D", "þ": "th", "Þ": "TH", "œ": "oe", "Œ": "OE"})


def deacc(value: Any) -> str:
    """Upper case without diacritics."""
    text = unicodedata.normalize("NFD", str(value or "").translate(_NORDIC))
    return "".join(c for c in text if unicodedata.category(c) != "Mn").upper()


def code_key(value: Any) -> str:
    return re.sub(r"[^A-Z0-9]", "", deacc(value))


# ---------------------------------------------------------------- slots

# the AMS Lite of an A2L is unit 16 in ha-bambulab 3.0.2: AMS number 17, flat slot indexes 24-27
_LITE_UNIT = 16
_LITE_FLAT = 24
_LITE_TRAYS = 4


def slot_from_weight_key(key: str, rack: int | None = None) -> str | None:
    """Slot id from a key of the print_weight attributes of the Bambu Lab integration.

    'AMS 1 Tray 3' -> '3', 'AMS 2 Tray 1' -> '2-1', 'External Spool' -> 'ext',
    'External Spool 2' -> 'ext2', 'AMS HT 1' -> 'ht1', 'AMS Lite Tray 2' (A2L) -> '17-2'.
    A rack AMS (ha-bambulab 3.0: 'AMS 3H Tray 5', 'AMS 3P Tray 2') goes to the AMS number `rack`.
    Other keys return None.
    """
    k = str(key).strip()
    low = k.lower()
    if low.startswith("external spool"):
        return EXT + ("2" if low.rstrip().endswith("2") else "")
    m = re.fullmatch(r"ams\s+ht\s+(\d+)", low)
    if m:
        return f"ht{m.group(1)}"
    m = re.fullmatch(r"ams\s+lite\s+tray\s+([1-4])", low)
    if m:
        return slot_id(_LITE_UNIT + 1, int(m.group(1)))
    m = re.fullmatch(r"ams\s+3[hp]\s+tray\s+(\d+)", low)
    if m:
        return slot_id(rack, int(m.group(1))) if rack else None
    m = re.fullmatch(r"ams\s+(\d+)\s+tray\s+(\d+)", low)
    if m:
        return slot_id(int(m.group(1)), int(m.group(2)))
    return None


PRINTER_MODELS = ("A1", "A1mini", "A2L", "P1P", "P1S", "P2S", "P3C", "X1C", "X1E", "X2D", "H2S", "H2D", "H2C", "H3C")
_MODEL_KEYS = {m.lower(): m for m in PRINTER_MODELS} | {"h2dpro": "H2D", "x1": "X1C"}


def model_key(value: Any) -> str:
    """The model of the printer as the card names it; "" when it is not one the card knows (e.g. the R1 laser)."""
    return _MODEL_KEYS.get(re.sub(r"[\s_\-]", "", str(value or "")).lower(), "")


_UNIT_TYPES = {"ams": "ams", "amslite": "lite", "ams2pro": "ams2", "amsht": "ht", "ams3h": "ams3h", "ams3p": "ams3p"}


def unit_type(device_model: Any, slot_count: int, printer_model: str) -> str:
    """Type of an AMS unit from its device model, else guessed from its slots and the printer."""
    known = _UNIT_TYPES.get(re.sub(r"[\s_\-]", "", str(device_model or "")).lower())
    if known:
        return known
    if slot_count == 1:
        return "ht"
    if slot_count > 4:
        return {9: "ams3h", 7: "ams3p"}.get(slot_count, "ams")
    return "lite" if printer_model in ("A1", "A1mini", "A2L") else "ams"


def slot_id(ams_number: int, tray_number: int) -> str:
    """1-based AMS and tray numbers to a slot id. AMS 1 uses plain '1'..'4'."""
    return str(tray_number) if ams_number == 1 else f"{ams_number}-{tray_number}"


def slot_from_unit(ams: Any, tray: Any, slots: Any = None, rack: int | None = None) -> str | None:
    """Slot id from a 0-based unit and tray as ha-bambulab reports them (active tray, AMS mapping).

    Units 0-3 are the AMS units, 16 the AMS Lite of an A2L (AMS number 17), 128-135 the AMS HT
    units, 255 the external spool and 254 the second external spool of printers with two nozzles
    (on single nozzle printers 254 is the only external spool). Any other unit is a rack AMS
    (AMS 3H, AMS 3P); it gets the AMS number `rack`.
    """
    ams, tray = num(ams), num(tray)
    if ams is None:
        return None
    ams = int(ams)
    if ams == 255:
        return EXT
    if ams == 254:
        return EXT + "2" if slots is not None and EXT + "2" in slots else EXT
    if 128 <= ams < 136:
        return f"ht{ams - 127}"
    if tray is None or tray < 0 or tray > 30:
        return None
    if 0 <= ams < 4:
        return slot_id(ams + 1, int(tray) + 1)
    if ams == _LITE_UNIT:
        return slot_id(ams + 1, int(tray) + 1) if tray < _LITE_TRAYS else None
    return slot_id(rack, int(tray) + 1) if rack else None


# flat slot index of the first tray and number of trays of the rack AMS units: AMS 3H, AMS 3P
_RACK_FLAT = ((28, 9), (37, 7))


def slot_from_mapping(entry: Any, slots: Any = None, rack: int | None = None) -> str | None:
    """Slot id from one ams_mapping entry (dict {'ams':0,'tray':2} or a flat slot index).

    Flat indexes: 0-15 = AMS unit * 4 + tray, 16-23 = AMS HT units, 24-27 = AMS Lite of an
    A2L, 28-36 = AMS 3H and 37-43 = AMS 3P trays (ha-bambulab 3.0, Bambu Studio's flat ids),
    247-253 = rack AMS slots reported as 255 - tray (H3C, P3C), 254/255 = external spools.
    """
    if isinstance(entry, dict):
        return slot_from_unit(entry.get("ams"), entry.get("tray"), slots, rack)
    value = num(entry)
    if value is None or value < 0:
        return None
    value = int(value)
    if value in (254, 255):
        return slot_from_unit(value, 0, slots, rack)
    if 247 <= value <= 253:
        return slot_id(rack, 255 - value + 1) if rack else None
    if 16 <= value < 24:
        return f"ht{value - 15}"
    if _LITE_FLAT <= value < _LITE_FLAT + _LITE_TRAYS:
        return slot_id(_LITE_UNIT + 1, value - _LITE_FLAT + 1)
    for base, count in _RACK_FLAT:
        if base <= value < base + count:
            return slot_id(rack, value - base + 1) if rack else None
    if value >= 24:
        return None
    return slot_id(value // 4 + 1, value % 4 + 1)


def weights_by_slot(attributes: dict | None, rack: int | None = None) -> dict[str, float]:
    """Grams per slot from the print_weight attributes; `rack` is the AMS number of a rack AMS."""
    out: dict[str, float] = {}
    for key, value in (attributes or {}).items():
        grams = num(value)
        if grams is None or grams <= 0:
            continue
        slot = slot_from_weight_key(key, rack)
        if slot is None:
            continue
        out[slot] = out.get(slot, 0.0) + grams
    return out


_WEIGHT_KEY = re.compile(r"\s*(ams(\s+ht)?\s+\d+(\s+tray\s+\d+)?|ams\s+3[hp]\s+tray\s+\d+|ams\s+lite\s+tray\s+\d+|external spool(\s*\d)?)\s*", re.I)


def is_weight_key(key: Any) -> bool:
    return _WEIGHT_KEY.fullmatch(str(key)) is not None


def trace_attrs(role: str, attributes: Any) -> dict[str, Any]:
    """The attributes of a printer entity that matter for counting grams, numbers only (for the diagnostics)."""
    a = attributes or {}

    def number(v: Any) -> Any:
        if v is None:
            return None
        n = num(v)
        if n is None or not math.isfinite(n):
            return "other"
        return v if isinstance(v, int) else n

    if role == "print_weight":
        return {str(k): number(v) for k, v in a.items() if is_weight_key(k)}
    if role == "subtask_name" and isinstance(a.get("ams_mapping"), (list, tuple)):
        return {
            "ams_mapping": [
                {k: number(m[k]) for k in ("ams", "tray") if k in m} if isinstance(m, dict) else number(m) for m in a["ams_mapping"]
            ]
        }
    if role == "active_tray":
        return {k: number(a[k]) for k in ("ams_index", "tray_index") if k in a}
    return {}


def split_print(
    total: float | None,
    breakdown: dict[str, float],
    mapping: list | None,
    active_slots: list[str] | None,
    factor: float,
    slots: Any = None,
    rack: int | None = None,
    segments: dict[str, float] | None = None,
) -> dict[str, float]:
    """Decide how many grams each slot used.

    1. per slot breakdown from the slicer (print_weight attributes),
    2. the only slot named in ams_mapping,
    3. by the progress each slot fed while it was the active tray (`segments`, % per slot),
    4. the only slot that was active during the print,
    5. otherwise everything goes to 'unassigned'.
    """
    if breakdown:
        return {s: round(g * factor, 2) for s, g in breakdown.items() if g * factor > 0}
    total = num(total) or 0.0
    if total <= 0:
        return {}
    used = {s for s in (slot_from_mapping(m, slots, rack) for m in (mapping or [])) if s}
    if len(used) == 1:
        return {used.pop(): round(total * factor, 2)}
    seg = {k: v for k, v in (segments or {}).items() if k and (num(v) or 0) > 0}
    if seg:
        whole = sum(seg.values())
        return {k: round(total * factor * v / whole, 2) for k, v in seg.items()}
    active = {s for s in (active_slots or []) if s}
    if len(active) == 1:
        return {active.pop(): round(total * factor, 2)}
    return {UNASSIGNED: round(total * factor, 2)}


def split_by_swaps(grams: float, swaps: list[dict], end_spool: str | None) -> list[tuple[str | None, float]]:
    """Split one slot's grams between spools that were swapped during the print.

    swaps: [{'progress': 40, 'old': id, 'new': id}, ...] in time order. Grams are
    shared in proportion to print progress, the slicer weight is spread evenly.
    """
    if not swaps:
        return [(end_spool, grams)]
    parts: list[tuple[str | None, float]] = []
    last = 0.0
    for sw in sorted(swaps, key=lambda s: num(s.get("progress")) or 0):
        p = max(last, min(100.0, num(sw.get("progress")) or 0.0))
        if p > last:
            parts.append((sw.get("old"), grams * (p - last) / 100))
        last = p
    if last < 100:
        parts.append((end_spool, grams * (100 - last) / 100))
    merged: dict[Any, float] = {}
    for sp, g in parts:
        merged[sp] = merged.get(sp, 0.0) + g
    return [(sp, round(g, 2)) for sp, g in merged.items() if g > 0]


# ---------------------------------------------------------------- spools


def is_active(spool: dict) -> bool:
    return not spool.get("archived") and not spool.get("empty")


def line_key(spool: dict) -> str:
    """Same material, colour name and finish = the same filament line (colour group)."""
    return "|".join([deacc(spool.get("material")), deacc(spool.get("color_name")).strip(), spool.get("finish") or ""])


CODE_LETTER = {
    "PLA": "A", "PETG": "G", "ABS": "B", "ASA": "S", "TPU": "T", "PA": "N", "PC": "C", "PVA": "V",
    # technical and support materials
    "PA6": "N6", "PA11": "N11", "PA12": "N12", "PAHT": "NH", "NYLON": "N", "PET": "E", "PCTG": "L", "PPA": "Q",
    "PPS": "F", "PP": "Y", "POM": "M", "PEEK": "K", "PEKK": "J", "PEI": "I", "HIPS": "H", "BVOH": "O",
}
FIN_LETTER = {"silk": "S", "matte": "M", "wood": "W", "marble": "R", "galaxy": "G", "rainbow": "D", "neon": "N", "clear": "C"}
MAT_FINISH = {"PLA WOOD": "wood", "PLA MARBLE": "marble", "PLA SILK": "silk", "PLA MATTE": "matte"}
_SHADE = re.compile(
    r"^(TMAVO|SVETLO|TMAVA|SVETLA|TMAVY|SVETLY|DARK|LIGHT|DUNKEL|HELL|LICHT|DONKER|LJUS|MORKE|MORK|LYSE|VAALEAN|TUMMAN|LJOS|DOKK)\s*(.*)$"
)
# light and dark written after the colour: Rosso chiaro, Gri deschis, Azul claro, Bleu foncé
_SHADE_AFTER = re.compile(r"^(.+?)\s+(CHIAR[OA]|SCUR[OA]|DESCHISA?|INCHISA?|CLAR[OA]|ESCUR[OA]|OSCUR[OA]|CLAIRE?|FONCEE?)$")
_FIN_WORDS = re.compile(
    r"\b(GALAXY|MARBLE|MATNA|MATNY|MATTE|MATT|MAT|MATE|MATTA|OPACO|FOSCO|SILK|SETA|SILKE|SILKI|SILKKI|ZIJDE|MATASE|LESKLA|LESKLY|NEON|RAINBOW)\b"
)


def code_prefix(material: Any, finish: Any, mats: dict[str, str] | None = None) -> str:
    """First part of the spool code: material letter and variant, e.g. A, AP (PLA+), NK (PA-CF).

    Materials of your own use the prefix set for them.
    """
    own = own_material_prefix(material, mats)
    if own:
        return own
    u = str(material or "").upper()
    if "+" in u:
        variant = "P"
    elif "CF" in u:
        variant = "K"
    elif re.search(r"\bGF\b", u):
        variant = "F"
    elif re.search(r"\bHF\b", u):
        variant = "H"
    elif mat_base(u) == "PC" and re.search(r"-ABS\b", u):
        variant = "B"
    else:
        variant = FIN_LETTER.get(finish or "") or FIN_LETTER.get(MAT_FINISH.get(u.strip(), ""), "")
    return CODE_LETTER.get(mat_base(material), "X") + variant


def own_material_prefix(material: Any, mats: dict[str, str] | None) -> str:
    low = str(material or "").strip().lower()
    if not low:
        return ""
    for name, prefix in (mats or {}).items():
        if name.lower() == low and prefix:
            return str(prefix)
    return ""


def builtin_prefixes() -> set[str]:
    """Code prefixes the built-in materials use, also with a finish letter (AG = PLA galaxy)."""
    from .const import MATERIALS

    out = {code_prefix(m, "") for m in MATERIALS}
    out |= {letter + v for letter in set(CODE_LETTER.values()) for v in [*FIN_LETTER.values(), "P", "K", "F", "H", "B"]}
    return out | set(CODE_LETTER.values()) | {"X"}


def material_prefix_auto(name: Any, taken: set[str]) -> str:
    """Prefix for a material of your own: first letters of the name, made unique."""
    key = code_key(name)
    if not re.search(r"[A-Z]", key):
        key = "M" + key
    for cand in (key[:3], key[:4], key[:2]):
        if cand and cand not in taken:
            return cand
    for n in range(2, 100):
        cand = f"{key[:3 if n < 10 else 2]}{n}"
        if cand not in taken:
            return cand
    return key[:4]


# colour words of scripts without Latin letters, so their spool codes get letters too
_CJK_COLORS = [
    ("ターコイズ", "Turquoise"), ("オレンジ", "Orange"), ("ピンク", "Pink"), ("グレー", "Grey"), ("ブラック", "Black"),
    ("ホワイト", "White"), ("レッド", "Red"), ("ブルー", "Blue"), ("グリーン", "Green"), ("イエロー", "Yellow"),
    ("パープル", "Purple"), ("ブラウン", "Brown"), ("ゴールド", "Gold"), ("シルバー", "Silver"), ("ベージュ", "Beige"),
    ("透明", "Clear"), ("クリア", "Clear"), ("咖啡", "Brown"), ("米色", "Beige"),
    ("白", "White"), ("黑", "Black"), ("黒", "Black"), ("灰", "Grey"), ("红", "Red"), ("紅", "Red"), ("赤", "Red"),
    ("橙", "Orange"), ("黄", "Yellow"), ("黃", "Yellow"), ("绿", "Green"), ("綠", "Green"), ("緑", "Green"),
    ("蓝", "Blue"), ("藍", "Blue"), ("青", "Blue"), ("紫", "Purple"), ("粉", "Pink"), ("棕", "Brown"), ("茶", "Brown"),
    ("褐", "Brown"), ("金", "Gold"), ("银", "Silver"), ("銀", "Silver"),
]
_CJK_SHADE = [("浅", "Light"), ("淡", "Light"), ("明るい", "Light"), ("ライト", "Light"), ("薄", "Light"),
              ("深", "Dark"), ("暗", "Dark"), ("ダーク", "Dark"), ("濃", "Dark")]


def _latin_color(name: Any) -> str:
    """English colour name for a name written without Latin letters (Cyrillic, Greek, Chinese, Japanese, Korean, Thai)."""
    text = str(name or "").strip()
    low = text.lower()
    en = _COLOR_NAMES["en"]
    for names in _COLOR_NAMES.values():
        for i, word in enumerate(names[:12]):
            if low == word.lower():
                return en[i]
        light = names[12].lower()
        if low.startswith(light):
            rest = low[len(light):].strip()
            for i, word in enumerate(names[:12]):
                if rest == word.lower():
                    return f"Light {en[i]}"
        if low.endswith(light) and low != light:  # Thai puts "light" after the colour
            rest = low[: -len(light)].strip()
            for i, word in enumerate(names[:12]):
                if rest == word.lower():
                    return f"Light {en[i]}"
    shade = next((v for k, v in _CJK_SHADE if text.startswith(k)), "")
    base = next((v for k, v in _CJK_COLORS if k in text), "")
    return f"{shade} {base}".strip() if base else ""


def color_abbr(name: Any) -> str:
    if not re.search(r"[A-Z]", deacc(name)):
        name = _latin_color(name) or name
    t = re.sub(r"[^A-Z ]", "", deacc(name))
    t = re.sub(r"\s+", " ", _FIN_WORDS.sub("", t)).strip()
    m = _SHADE.match(t)
    if m and m.group(2):
        return m.group(1)[0] + m.group(2).replace(" ", "")[:2]
    m = _SHADE_AFTER.match(t)
    if m:
        return m.group(2)[0] + m.group(1).replace(" ", "")[:2]
    return (t.replace(" ", "") + "XXX")[:3]


def code_base(code: Any) -> str:
    return re.sub(r"-\d+$", "", str(code or ""))


def is_auto_code(code: Any, spool: dict, abbr: str, mats: dict[str, str] | None = None) -> bool:
    """True when the code is the one made automatically for this spool and brand abbreviation.

    'A-ORA' (no brand), 'A-ORA2-ALZ' or 'A-ORA-ALZ-2' are automatic, 'MOJA-ORANZ' is hand made.
    """
    core = code_prefix(spool.get("material"), spool.get("finish"), mats) + "-" + color_abbr(spool.get("color_name"))
    tail = f"-{abbr}" if abbr else ""
    return bool(re.fullmatch(re.escape(core) + r"\d*" + re.escape(tail), code_base(code), re.I))


_BRANDS_LOWER = {name.lower(): abbr for name, (abbr, _tare) in BRANDS.items()}


def auto_abbr(brand: Any) -> str:
    """Abbreviation for a brand that is not in the list: initials of several words, else 3 letters."""
    words = re.findall(r"[A-Z0-9]+", deacc(brand))
    if not words:
        return ""
    if len(words) == 1:
        return words[0][:3]
    return "".join(w[0] for w in words)[:3]


def brand_abbr(brand: Any, custom: dict[str, str] | None = None) -> str:
    """Brand part of the spool code: own abbreviation, the known one, or made from the name."""
    name = str(brand or "").strip()
    if not name:
        return ""
    low = name.lower()
    for k, v in (custom or {}).items():
        if k.lower() == low and v:
            return str(v)
    return _BRANDS_LOWER.get(low) or auto_abbr(name)


def brand_spelling(brand: Any, known: Iterable[str]) -> str:
    """The brand as the first name in `known` spells it (case ignored), else as given, stripped."""
    name = str(brand or "").strip()
    low = name.lower()
    return next((k for k in known if k.lower() == low), name)


def unify_brands(spools: Iterable[dict], templates: Iterable[dict], known: Iterable[str]) -> int:
    """One spelling per brand: that of `known`, else of the first spool. Returns the number of brands changed."""
    spellings: dict[str, str] = {}
    for name in known:
        spellings.setdefault(name.strip().lower(), name.strip())
    changed = 0
    for item in [*spools, *templates]:
        brand = item.get("brand")
        if not brand:
            continue
        name = str(brand).strip()
        name = spellings.setdefault(name.lower(), name)
        if name != brand:
            item["brand"] = name
            changed += 1
    return changed


def valid_abbr(value: Any) -> str | None:
    """Upper case letters and digits, 1 to 4 characters, at least one letter."""
    v = code_key(value)
    return v if 0 < len(v) <= 4 and re.search(r"[A-Z]", v) else None


def code_line(spool: dict, abbr: str) -> str:
    return f"{line_key(spool)}|{abbr}"


def next_code(
    spool: dict,
    spools: list[dict],
    self_id: str | None = None,
    custom: dict[str, str] | None = None,
    mats: dict[str, str] | None = None,
) -> str:
    """Spool code: PLA black from Bambu Lab = 'A-CIE-BL', a second full spool 'A-CIE-BL-2'.

    Without a brand the brand part is left out ('A-CIE').
    """
    abbr = brand_abbr(spool.get("brand"), custom)
    lk = code_line(spool, abbr)
    others = [o for o in spools if o.get("id") != self_id and o.get("code")]
    base = next((code_base(o["code"]) for o in others if code_line(o, brand_abbr(o.get("brand"), custom)) == lk), None)
    if not base:
        core = code_prefix(spool.get("material"), spool.get("finish"), mats) + "-" + color_abbr(spool.get("color_name"))
        tail = f"-{abbr}" if abbr else ""
        base, n = core + tail, 2
        while any(
            code_key(code_base(o["code"])) == code_key(base) and code_line(o, brand_abbr(o.get("brand"), custom)) != lk
            for o in others
        ):
            base, n = f"{core}{n}{tail}", n + 1
    if not is_active(spool):
        return base
    taken = {code_key(o["code"]) for o in others if is_active(o)}
    if code_key(base) not in taken:
        return base
    for n in range(2, 100):
        cand = f"{base}-{n}"
        if code_key(cand) not in taken:
            return cand
    return base


def tare_for(spool: dict, tares: dict[str, float]) -> tuple[float, str]:
    """Empty spool weight and where it came from: spool, brand, web or generic."""
    own = num(spool.get("tare_g"))
    if own is not None:
        return own, "spool"
    brand = str(spool.get("brand") or "").strip().lower()
    for k, v in (tares or {}).items():
        if brand and k.lower() == brand and num(v) is not None:
            return float(v), "brand"
    if brand in DEFAULT_TARES:
        return float(DEFAULT_TARES[brand]), "web"
    return float(GENERIC_TARE), "generic"


def low_groups(spools: list[dict], threshold: float) -> list[dict]:
    """Colour groups whose total remaining grams are at or under the limit."""
    groups: dict[str, dict] = {}
    for sp in spools:
        if not is_active(sp):
            continue
        g = groups.setdefault(
            line_key(sp),
            {
                "key": line_key(sp),
                "material": sp.get("material"),
                "color_name": sp.get("color_name"),
                "color": sp.get("color"),
                "finish": sp.get("finish") or "",
                "code": code_base(sp.get("code")),
                "total_g": 0.0,
                "limit_g": None,
                "spools": 0,
            },
        )
        g["total_g"] += max(0.0, num(sp.get("remaining_g")) or 0.0)
        g["spools"] += 1
        g.setdefault("codes", [])
        if code_base(sp.get("code")) and code_base(sp.get("code")) not in g["codes"]:
            g["codes"].append(code_base(sp.get("code")))
        own = num(sp.get("low_g"))
        if own is not None:
            g["limit_g"] = own if g["limit_g"] is None else min(g["limit_g"], own)
    out = []
    for g in groups.values():
        limit = g["limit_g"] if g["limit_g"] is not None else threshold
        g["limit_g"] = limit
        g["total_g"] = round(g["total_g"], 1)
        if g["total_g"] <= limit:
            out.append(g)
    return sorted(out, key=lambda g: g["total_g"])


def tray_matches(spool: dict | None, tray_type: Any, tray_color: Any) -> bool:
    """Does the spool in the inventory look like what the AMS reports?"""
    if not spool:
        return False
    if tray_type and spool.get("material") and mat_base(spool["material"]) != mat_base(tray_type):
        return False
    if hex_color(tray_color) and hex_color(spool.get("color")):
        return color_distance(tray_color, spool.get("color")) <= COLOR_MATCH
    return True


def candidates(spools: list[dict], tray_type: Any, tray_color: Any, exclude: set[str]) -> list[dict]:
    """Inventory spools that could be the one the AMS reports, best first."""
    out = []
    for sp in spools:
        if not is_active(sp) or sp.get("id") in exclude:
            continue
        if tray_type and mat_base(sp.get("material")) != mat_base(tray_type):
            continue
        d = color_distance(tray_color, sp.get("color"))
        if hex_color(tray_color) and d > COLOR_MATCH:
            continue
        out.append((d, -(num(sp.get("remaining_g")) or 0), sp))
    out.sort(key=lambda x: (x[0], x[1]))
    return [x[2] for x in out]


def pick_auto(cands: list[dict], tray_color: Any) -> dict | None:
    """Pick a candidate only when it is clearly the one: a single colour line, closest first.

    Several spools of the same line (same code base) are fine, the open one with less
    filament is taken first (people finish an open spool before opening a new one).
    """
    if not cands:
        return None
    best_line = line_key(cands[0])
    same = [c for c in cands if line_key(c) == best_line]
    if len(same) != len(cands):
        d0 = color_distance(tray_color, cands[0].get("color"))
        other = next(c for c in cands if line_key(c) != best_line)
        if color_distance(tray_color, other.get("color")) - d0 < 20:
            return None
    same.sort(key=lambda c: num(c.get("remaining_g")) or 0)
    return same[0]


def rfid_id(*values: Any) -> str | None:
    """First real RFID id (tray_uuid or tag_uid of a Bambu spool); empty or all zero ids are none."""
    for v in values:
        t = str(v or "").strip().upper()
        if t and t.strip("0") and t not in ("NONE", "UNKNOWN"):
            return t
    return None


def exact_matches(spools: list[dict], tray_type: Any, tray_color: Any, tag: str | None, exclude: set[str]) -> list[dict]:
    """Spools remembered for exactly this AMS report: same RFID chip, otherwise same reported colour and material.

    The AMS colour and the RFID id are remembered when a spool is put into a slot by hand or added from the AMS.
    """
    out = []
    color = hex_color(tray_color)
    base = mat_base(tray_type)
    for sp in spools:
        if not is_active(sp) or sp.get("id") in exclude:
            continue
        if tag and sp.get("ams_tag") == tag:
            return [sp]
        if not tag and color and sp.get("ams_color") == color and mat_base(sp.get("material")) == base:
            out.append(sp)
    out.sort(key=lambda c: num(c.get("remaining_g")) or 0)
    return out


def bambu_brand(tray_name: Any) -> str:
    """'Bambu PLA Basic' reported by the AMS for a Bambu Lab spool with RFID -> 'Bambu Lab'."""
    return "Bambu Lab" if str(tray_name or "").strip().lower().startswith("bambu") else ""


FM_GRAMS_DIFF = 20  # g; a smaller difference between our weight and the Filament Manager is not worth a mention


def _same_brand(a: Any, b: Any) -> bool:
    x, y = deacc(a).lower().strip(), deacc(b).lower().strip()
    if not x or not y:
        return True
    return x == y or (x.startswith("bambu") and y.startswith("bambu"))


def fm_spool(item: dict) -> dict:
    """A Filament Manager spool (ha-bambulab 'Filament inventory' sensor) as fields for a new spool."""
    from .const import MATERIALS

    name = str(item.get("name") or "").strip()
    known = {m.upper(): m for m in MATERIALS}
    material = known.get(name.upper()) or material_from_tray(item.get("type") or "PLA")
    words = [w.strip("+").lower() for w in re.split(r"[\s\-]+", name)]
    words = ["clear" if w in ("translucent", "transparent") else w for w in words]
    finish = next((w for w in words if w and w in FINISHES and w not in material.lower()), "")
    total = num(item.get("total_g"))
    remaining = num(item.get("remaining_g"))
    brand = "" if _generic(item.get("vendor")) else str(item.get("vendor") or "").strip()
    return {
        "brand": brand,
        "material": material,
        "product": product_name(name, item.get("vendor"), material),
        "finish": finish,
        "color": hex_color(item.get("color")) or "#888888",
        "net_g": total if total and total > 0 else 1000.0,
        "remaining_g": remaining if remaining is not None else (total if total and total > 0 else 1000.0),
        "note": str(item.get("note") or "").strip(),
    }


def notice_kind(notice_id: str) -> str | None:
    """Notification type of a notice id ("low_a-bla", "slot_1" ...); None for notices that always go out."""
    from .const import NOTIFY_KINDS

    nid = str(notice_id or "")
    if nid in NOTIFY_KINDS:
        return nid
    if nid.startswith("print_started_"):
        return "print_started"
    if nid.startswith("pause_soon_"):
        return "pause_soon"
    head = nid.split("_", 1)[0]
    if nid == "stock_check":
        return "stock_check"
    return head if head in ("low", "empty", "slot", "maint", "gcode", "humidity", "paused", "error") else None


def notify_kinds(options: Any) -> list[str]:
    """Notification types that are on. Options saved before a type existed never had the choice, so it is on for them."""
    stored = options.get("notify_kinds")
    if stored is None:
        return list(DEFAULT_NOTIFY_KINDS)
    kinds = list(stored or [])
    if (options.get("notify_v") or 0) < NOTIFY_V:
        kinds += [k for k in NEW_KINDS if k not in kinds]
    return kinds


def fill_text(template: str, values: dict[str, Any]) -> str:
    """A user's notification text with `{word}` replaced by known values. Never str.format: the text is the user's,
    and a value (a print name) with braces must stay as it is."""
    def one(m: re.Match) -> str:
        key = m.group(1).lower()
        return str(values[key]) if key in values else m.group(0)

    return re.sub(r"\{(\w+)\}", one, template)


def unknown_values(template: str, allowed: Iterable[str]) -> list[str]:
    """The `{...}` groups of a user's text that would not be replaced."""
    known = {f"{{{a}}}" for a in allowed}
    return [g for g in re.findall(r"\{[^{}]*\}", template) if g.lower() not in known]


def duration_text(seconds: Any) -> str:
    """1:05 h, or 25 min under an hour."""
    s = max(0, int(num(seconds) or 0))
    h, m = divmod(round(s / 60), 60)
    return f"{h}:{m:02d} h" if h else f"{m} min"


def product_name(name: Any, brand: Any, material: Any) -> str:
    """The exact product line, e.g. "PLA Basic", "PLA+ 2.0", "PLA Tough+", from a Filament Manager or AMS name.

    The brand in front is dropped ("Bambu PLA Basic" -> "PLA Basic"); a name that only repeats the material
    ("PLA") or is empty gives "", so the spool simply shows its material.
    """
    n = re.sub(r"\s+", " ", str(name or "")).strip()
    for prefix in sorted({str(brand or "").strip(), "Bambu Lab", "Bambu"}, key=len, reverse=True):
        if prefix and n.lower().startswith(prefix.lower() + " "):
            n = n[len(prefix):].strip()
            break
    if not n or n.lower() == str(material or "").strip().lower() or n.lower() in ("generic", "unknown"):
        return ""
    return n[:60]


def _generic(brand: Any) -> bool:
    return deacc(brand).lower().strip() in ("", "generic", "unknown", "other", "-")


def template_name(t: dict) -> str:
    """Default name of a spool template, e.g. "Gembird ABS 1 kg"."""
    net = num(t.get("net_g"))
    size = ""
    if net:
        size = f"{net / 1000:g} kg" if net >= 1000 and net % 100 == 0 else f"{net:g} g"
    parts = [str(t.get("brand") or "").strip(), str(t.get("product") or t.get("material") or "").strip()]
    finish = str(t.get("finish") or "").strip()
    if finish and finish.lower() not in parts[1].lower():
        parts.append(finish)
    return " ".join(p for p in [*parts, size] if p) or "Template"


def fm_plan(items: list[dict], spools: list[dict]) -> dict[str, list[dict]]:
    """What an import from the Filament Manager would do. Nothing in our inventory is ever changed.

    linked: imported before (same Filament Manager id or the same RFID chip) -> skipped
    same:   probably the same spool already in our inventory (material, colour, brand) -> skipped unless chosen;
            a spool linked to an entry that is gone from the Filament Manager (Bambu replaced it, for example
            with an RFID entry) can be paired again
    add:    new spools; "similar" when a spool like it is in stock, so it is not ticked by default
    diff:   linked or same spools whose weight differs; our weight is kept
    """
    plan: dict[str, list[dict]] = {"add": [], "same": [], "linked": [], "diff": []}
    ours = [sp for sp in spools if not sp.get("archived")]
    current = {str(i["id"]) for i in items if isinstance(i, dict) and i.get("id") not in (None, "")}
    by_fm = {str(sp["fm_id"]): sp for sp in spools if sp.get("fm_id")}
    by_tag = {sp["ams_tag"]: sp for sp in ours if sp.get("ams_tag")}
    rows: list[dict] = []
    hits: dict[int, tuple[str, dict]] = {}
    used: set[str] = set()
    for item in items:
        if not isinstance(item, dict) or item.get("id") in (None, ""):
            continue
        fid = str(item["id"])
        fields = fm_spool(item)
        rows.append({"fm_id": fid, "name": str(item.get("name") or ""), **fields})
        tag = rfid_id(item.get("rfid"))
        hit = by_fm.get(fid) or (by_tag.get(tag) if tag else None)
        if hit is not None and hit["id"] not in used:
            hits[len(rows) - 1] = ("linked", hit)
            used.add(hit["id"])

    def alike(sp: dict, row: dict) -> bool:
        return (
            mat_base(sp.get("material")) == mat_base(row["material"])
            and color_distance(sp.get("color"), row["color"]) <= COLOR_MATCH
            and (_generic(row["brand"]) or _same_brand(sp.get("brand"), row["brand"]))
        )

    # pair the rest with spools in stock, the closest colour and weight first (all pairs at once,
    # so a full Filament Manager spool does not take the nearly empty one of ours)
    pairs = []
    for i, row in enumerate(rows):
        if i in hits:
            continue
        for sp in ours:
            if sp["id"] in used or str(sp.get("fm_id") or "") in current or not alike(sp, row):
                continue
            d = color_distance(sp.get("color"), row["color"])
            dg = abs((num(sp.get("remaining_g")) or 0) - row["remaining_g"])
            pairs.append((round(d / 15), dg, d, i, sp))
    pairs.sort(key=lambda x: x[:4])
    for _b, _dg, _d, i, sp in pairs:
        if i in hits or sp["id"] in used:
            continue
        hits[i] = ("same", sp)
        used.add(sp["id"])
    for i, row in enumerate(rows):
        if i not in hits:
            row["similar"] = any(alike(sp, row) for sp in ours)
            plan["add"].append(row)
            continue
        kind, hit = hits[i]
        row.update(spool_id=hit["id"], code=hit.get("code"), ours_g=num(hit.get("remaining_g")))
        plan[kind].append(row)
        if row["ours_g"] is not None and abs(row["ours_g"] - row["remaining_g"]) >= FM_GRAMS_DIFF:
            plan["diff"].append(row)
    return plan


_COLOR_NAMES = {
    # (white, black, grey light, grey, hue names...) per language, used for spools added from the AMS
    "en": ["White", "Black", "Light grey", "Grey", "Red", "Orange", "Yellow", "Green", "Turquoise", "Blue", "Purple", "Pink", "Light"],
    "sk": ["Biela", "Čierna", "Svetlosivá", "Sivá", "Červená", "Oranžová", "Žltá", "Zelená", "Tyrkysová", "Modrá", "Fialová", "Ružová", "Svetlá"],
    "cs": ["Bílá", "Černá", "Světle šedá", "Šedá", "Červená", "Oranžová", "Žlutá", "Zelená", "Tyrkysová", "Modrá", "Fialová", "Růžová", "Světlá"],
    "de": ["Weiß", "Schwarz", "Hellgrau", "Grau", "Rot", "Orange", "Gelb", "Grün", "Türkis", "Blau", "Lila", "Rosa", "Hell"],
    "fr": ["Blanc", "Noir", "Gris clair", "Gris", "Rouge", "Orange", "Jaune", "Vert", "Turquoise", "Bleu", "Violet", "Rose", "Clair"],
    "pl": ["Biały", "Czarny", "Jasnoszary", "Szary", "Czerwony", "Pomarańczowy", "Żółty", "Zielony", "Turkusowy", "Niebieski", "Fioletowy", "Różowy", "Jasny"],
    "ru": ["Белый", "Чёрный", "Светло-серый", "Серый", "Красный", "Оранжевый", "Жёлтый", "Зелёный", "Бирюзовый", "Синий", "Фиолетовый", "Розовый", "Светлый"],
    "es": ["Blanco", "Negro", "Gris claro", "Gris", "Rojo", "Naranja", "Amarillo", "Verde", "Turquesa", "Azul", "Morado", "Rosa", "Claro"],
    "zh": ["白色", "黑色", "浅灰色", "灰色", "红色", "橙色", "黄色", "绿色", "青色", "蓝色", "紫色", "粉色", "浅"],
    "ja": ["白", "黒", "ライトグレー", "グレー", "赤", "オレンジ", "黄", "緑", "ターコイズ", "青", "紫", "ピンク", "明るい"],
    "it": ["Bianco", "Nero", "Grigio chiaro", "Grigio", "Rosso", "Arancione", "Giallo", "Verde", "Turchese", "Blu", "Viola", "Rosa", "Chiaro"],
    "ro": ["Alb", "Negru", "Gri deschis", "Gri", "Roșu", "Portocaliu", "Galben", "Verde", "Turcoaz", "Albastru", "Mov", "Roz", "Deschis"],
    "pt": ["Branco", "Preto", "Cinzento claro", "Cinzento", "Vermelho", "Laranja", "Amarelo", "Verde", "Turquesa", "Azul", "Roxo", "Rosa", "Claro"],
    "pt-BR": ["Branco", "Preto", "Cinza claro", "Cinza", "Vermelho", "Laranja", "Amarelo", "Verde", "Turquesa", "Azul", "Roxo", "Rosa", "Claro"],
    "nl": ["Wit", "Zwart", "Lichtgrijs", "Grijs", "Rood", "Oranje", "Geel", "Groen", "Turquoise", "Blauw", "Paars", "Roze", "Licht"],
    "sv": ["Vit", "Svart", "Ljusgrå", "Grå", "Röd", "Orange", "Gul", "Grön", "Turkos", "Blå", "Lila", "Rosa", "Ljus"],
    "da": ["Hvid", "Sort", "Lysegrå", "Grå", "Rød", "Orange", "Gul", "Grøn", "Turkis", "Blå", "Lilla", "Rosa", "Lyse"],
    "nb": ["Hvit", "Svart", "Lysegrå", "Grå", "Rød", "Oransje", "Gul", "Grønn", "Turkis", "Blå", "Lilla", "Rosa", "Lyse"],
    "fi": ["Valkoinen", "Musta", "Vaaleanharmaa", "Harmaa", "Punainen", "Oranssi", "Keltainen", "Vihreä", "Turkoosi", "Sininen", "Violetti", "Pinkki", "Vaalean"],
    "is": ["Hvítt", "Svart", "Ljósgrátt", "Grátt", "Rautt", "Appelsínugult", "Gult", "Grænt", "Grænblátt", "Blátt", "Fjólublátt", "Bleikt", "Ljós"],
    "uk": ["Білий", "Чорний", "Світло-сірий", "Сірий", "Червоний", "Помаранчевий", "Жовтий", "Зелений", "Бірюзовий", "Синій", "Фіолетовий", "Рожевий", "Світлий"],
    "hu": ["Fehér", "Fekete", "Világosszürke", "Szürke", "Piros", "Narancs", "Sárga", "Zöld", "Türkiz", "Kék", "Lila", "Rózsaszín", "Világos"],
    "ko": ["흰색", "검은색", "밝은 회색", "회색", "빨간색", "주황색", "노란색", "초록색", "청록색", "파란색", "보라색", "분홍색", "밝은"],
    "zh-Hant": ["白色", "黑色", "淺灰色", "灰色", "紅色", "橙色", "黃色", "綠色", "青色", "藍色", "紫色", "粉紅色", "淺"],
    "tr": ["Beyaz", "Siyah", "Açık gri", "Gri", "Kırmızı", "Turuncu", "Sarı", "Yeşil", "Turkuaz", "Mavi", "Mor", "Pembe", "Açık"],
    "hr": ["Bijela", "Crna", "Svijetlosiva", "Siva", "Crvena", "Narančasta", "Žuta", "Zelena", "Tirkizna", "Plava", "Ljubičasta", "Ružičasta", "Svijetlo"],
    "sl": ["Bela", "Črna", "Svetlo siva", "Siva", "Rdeča", "Oranžna", "Rumena", "Zelena", "Turkizna", "Modra", "Vijolična", "Roza", "Svetlo"],
    "sr": ["Бела", "Црна", "Светлосива", "Сива", "Црвена", "Наранџаста", "Жута", "Зелена", "Тиркизна", "Плава", "Љубичаста", "Розе", "Светло"],
    "sr-Latn": ["Bela", "Crna", "Svetlosiva", "Siva", "Crvena", "Narandžasta", "Žuta", "Zelena", "Tirkizna", "Plava", "Ljubičasta", "Roze", "Svetlo"],
    "bg": ["Бял", "Черен", "Светлосив", "Сив", "Червен", "Оранжев", "Жълт", "Зелен", "Тюркоазен", "Син", "Лилав", "Розов", "Светло"],
    "el": ["Λευκό", "Μαύρο", "Ανοιχτό γκρι", "Γκρι", "Κόκκινο", "Πορτοκαλί", "Κίτρινο", "Πράσινο", "Τιρκουάζ", "Μπλε", "Μωβ", "Ροζ", "Ανοιχτό"],
    "lt": ["Balta", "Juoda", "Šviesiai pilka", "Pilka", "Raudona", "Oranžinė", "Geltona", "Žalia", "Turkio", "Mėlyna", "Violetinė", "Rožinė", "Šviesiai"],
    "lv": ["Balts", "Melns", "Gaiši pelēks", "Pelēks", "Sarkans", "Oranžs", "Dzeltens", "Zaļš", "Tirkīzs", "Zils", "Violets", "Rozā", "Gaiši"],
    "et": ["Valge", "Must", "Helehall", "Hall", "Punane", "Oranž", "Kollane", "Roheline", "Türkiis", "Sinine", "Lilla", "Roosa", "Hele"],
    "ca": ["Blanc", "Negre", "Gris clar", "Gris", "Vermell", "Taronja", "Groc", "Verd", "Turquesa", "Blau", "Lila", "Rosa", "Clar"],
    "vi": ["Trắng", "Đen", "Xám nhạt", "Xám", "Đỏ", "Cam", "Vàng", "Xanh lá", "Xanh ngọc", "Xanh dương", "Tím", "Hồng", "Nhạt"],
    "id": ["Putih", "Hitam", "Abu-abu muda", "Abu-abu", "Merah", "Oranye", "Kuning", "Hijau", "Toska", "Biru", "Ungu", "Merah muda", "Muda"],
    "th": ["ขาว", "ดำ", "เทาอ่อน", "เทา", "แดง", "ส้ม", "เหลือง", "เขียว", "เขียวอมฟ้า", "น้ำเงิน", "ม่วง", "ชมพู", "อ่อน"],
}
_NO_SPACE = {"zh", "zh-Hant", "ja"}
# where "light" goes: after the colour (Rosso chiaro), joined to it (Hellrot), or after it without a space (Thai)
_LIGHT_AFTER = {"fr", "es", "it", "ro", "pt", "pt-BR", "ca", "vi", "id"}
_LIGHT_JOINED = {"de", "nl", "sv", "da", "nb", "fi", "is", "hu", "hr", "sr", "sr-Latn", "bg", "et"}
_LIGHT_AFTER_JOINED = {"th"}
_LANG_ALIAS = {"nn": "nb", "no": "nb", "zh-TW": "zh-Hant", "zh-HK": "zh-Hant"}


def lang_key(language: str | None, table: dict) -> str:
    """The key of `table` for a Home Assistant language code: pt-BR, then pt, then en."""
    code = language or "en"
    for k in (code, code.split("-")[0].lower()):
        k = _LANG_ALIAS.get(k, k)
        if k in table:
            return k
    return "en"


def guess_color_name(hex_value: Any, language: str = "en") -> str:
    lang = lang_key(language, _COLOR_NAMES)
    names = _COLOR_NAMES[lang]
    h = hex_color(hex_value)
    if not h:
        return "?"
    r, g, b = _rgb(h)
    mx, mn = max(r, g, b), min(r, g, b)
    light = (mx + mn) / 510
    sat = 0 if mx == mn else (mx - mn) / (255 - abs(mx + mn - 255))
    if light > 0.9:
        return names[0]
    if light < 0.12:
        return names[1]
    if sat < 0.15:
        return names[2] if light > 0.5 else names[3]
    d = mx - mn
    if mx == r:
        hue = ((g - b) / d) % 6
    elif mx == g:
        hue = (b - r) / d + 2
    else:
        hue = (r - g) / d + 4
    hue = (hue * 60 + 360) % 360
    bounds = [(15, 4), (40, 5), (65, 6), (160, 7), (200, 8), (255, 9), (290, 10), (335, 11), (360, 4)]
    idx = next(i for limit, i in bounds if hue < limit)
    name = names[idx]
    if light > 0.65 and idx != 6:
        if lang in _NO_SPACE:
            name = f"{names[12]}{name}"
        elif lang in _LIGHT_AFTER:
            name = f"{name} {names[12].lower()}"
        elif lang in _LIGHT_AFTER_JOINED:
            name = f"{name}{names[12]}"
        elif lang in _LIGHT_JOINED:
            name = f"{names[12]}{name.lower()}"
        else:
            name = f"{names[12]} {name[0].lower()}{name[1:]}"
    return name


# ---------------------------------------------------------------- shared shelf view

# colour groups of the shelf, in the order of CG in card.js
COLOR_GROUPS = ("white", "grey", "black", "beige", "brown", "red", "orange", "yellow", "green", "turquoise", "blue", "purple", "pink")
_HUE_GROUPS = ((15, "red"), (40, "orange"), (65, "yellow"), (160, "green"), (200, "turquoise"), (255, "blue"), (290, "purple"), (335, "pink"), (360, "red"))
SHELF_BY = ("mat", "brand", "type", "color", "rating")


def color_group(value: Any) -> str:
    """Exact port of colorGroup() in card.js (unlike guess_color_name it knows beige and brown)."""
    h = value[:7] if isinstance(value, str) and re.match(r"#[0-9a-fA-F]{6}", value) else "#888888"
    r, g, b = _rgb(h)
    mx, mn = max(r, g, b), min(r, g, b)
    light = (mx + mn) / 510
    sat = 0 if mx == mn else (mx - mn) / (255 - abs(mx + mn - 255))
    if light > 0.9:
        return "white"
    if light < 0.12:
        return "black"
    if sat < 0.15:
        return "grey"
    d = mx - mn
    # fmod keeps the sign like % in JavaScript
    part = math.fmod((g - b) / d, 6) if mx == r else (b - r) / d + 2 if mx == g else (r - g) / d + 4
    hue = math.fmod(part * 60 + 360, 360)
    if 10 <= hue < 50 and light > 0.65 and sat < 0.75:
        return "beige"
    if 10 <= hue < 50 and (light < 0.45 or (sat < 0.5 and light < 0.65)):
        return "brown"
    return next(name for limit, name in _HUE_GROUPS if hue < limit)


def empty_shelf_view() -> dict[str, str]:
    """Filters ("" = all) and grouping of the spool shelf."""
    return {"mat": "", "brand": "", "cg": "", "by": "mat"}


def shelf_choices(spools: Iterable[dict]) -> dict[str, list[str]]:
    """What the card's shelf offers: material and colour of the active spools, brand of every spool not archived."""
    stock = [s for s in spools if not s.get("archived")]
    active = [s for s in stock if is_active(s)]
    rank: dict[str, int] = {}
    for i, material in enumerate(MATERIALS):
        rank.setdefault(mat_base(material), i)
    groups = {color_group(s.get("color")) for s in active}
    return {
        "mat": sorted({mat_base(s.get("material")) for s in active} - {""}, key=lambda m: (rank.get(m, len(MATERIALS)), m)),
        "brand": sorted({str(s.get("brand") or "").strip() for s in stock} - {""}, key=lambda b: (b.casefold(), b)),
        "cg": [g for g in COLOR_GROUPS if g in groups],
    }


def clean_shelf_view(view: Any, spools: Iterable[dict]) -> dict[str, str]:
    """A stored or sent view with everything the inventory does not offer set back to "all"."""
    out = empty_shelf_view()
    if not isinstance(view, dict):
        return out
    for key, values in {**shelf_choices(spools), "by": SHELF_BY}.items():
        value = view.get(key)
        if isinstance(value, str) and value in values:
            out[key] = value
    return out


def material_from_tray(tray_type: Any) -> str:
    t = str(tray_type or "PLA").upper().strip()
    for m in MATERIALS:
        if m.upper() == t:
            return m
    for m in MATERIALS:
        if mat_base(m) == mat_base(t):
            return m
    return "Other"


# ---------------------------------------------------------------- print cost


def price_per_gram(spool: dict | None) -> float | None:
    """Spool price divided by its net filament weight."""
    if not spool:
        return None
    price, net = num(spool.get("price")), num(spool.get("net_g"))
    if price is None or price <= 0 or not net or net <= 0:
        return None
    return price / net


def average_price_per_gram(spools: list[dict], material: str | None = None) -> float | None:
    """Average price per gram of the spools with a price, optionally of one base material."""
    rates = [
        r
        for sp in spools
        if (material is None or mat_base(sp.get("material")) == material) and (r := price_per_gram(sp)) is not None
    ]
    return sum(rates) / len(rates) if rates else None


def material_cost(parts: list[tuple[dict | None, float]], spools: list[dict]) -> tuple[float, bool, list[float | None]]:
    """Cost of the grams taken from each spool.

    A spool without a price uses the average of the spools of the same material,
    grams without a spool the average of all spools. Returns the total, whether
    any price had to be guessed, and the cost of each part.
    """
    total, guessed, each = 0.0, False, []
    overall = average_price_per_gram(spools)
    for spool, grams in parts:
        rate = price_per_gram(spool)
        if rate is None:
            guessed = True
            rate = (average_price_per_gram(spools, mat_base(spool.get("material"))) if spool else None) or overall
        cost = (num(grams) or 0.0) * rate if rate is not None else None
        each.append(round(cost, 4) if cost is not None else None)
        total += cost or 0.0
    return total, guessed, each


def to_kwh(value: Any, unit: Any) -> float | None:
    """Energy sensor reading in kWh."""
    v = num(value)
    factor = {"wh": 0.001, "kwh": 1.0, "mwh": 1000.0}.get(str(unit or "kWh").strip().lower())
    return v * factor if v is not None and factor else None


def to_per_kwh(value: Any, unit: Any) -> float | None:
    """Electricity price per kWh from a price sensor: EUR/kWh as is, /MWh and /Wh converted, cents to the currency."""
    v = num(value)
    if v is None:
        return None
    u = str(unit or "").strip().lower().replace(" ", "")
    if u.endswith("/mwh"):
        v /= 1000
    elif u.endswith("/wh"):
        v *= 1000
    if u.startswith(("ct/", "c/", "cent", "¢", "p/", "pence")):
        v /= 100
    return v


def price_slice(kwh: float, price: float, acc: dict) -> None:
    """Add the energy of one time slice at the price of that moment to the running totals of a print."""
    if kwh <= 0:
        return
    acc["e_kwh"] = round((num(acc.get("e_kwh")) or 0.0) + kwh, 6)
    acc["e_cost"] = round((num(acc.get("e_cost")) or 0.0) + kwh * price, 6)


def energy_cost(used: float, total: float, acc: dict, price_now: float) -> tuple[float, float]:
    """Energy cost of a print: the slices summed so far, the rest at the current price. Returns (cost, average price)."""
    acc_kwh, acc_cost = num(acc.get("e_kwh")) or 0.0, num(acc.get("e_cost")) or 0.0
    if acc_kwh <= 0:
        return total * price_now, price_now
    avg = acc_cost / acc_kwh
    # what was measured but not yet summed (a restart, the last minute) goes at the average price so far
    cost = acc_cost + max(0.0, used - acc_kwh) * avg + max(0.0, total - max(used, acc_kwh)) * price_now
    return cost, (cost / total if total > 0 else avg)


def days_since(day: Any, today: Any) -> int | None:
    """Whole days from a YYYY-MM-DD date to today (a date)."""
    from datetime import date
    try:
        d = date.fromisoformat(str(day)[:10])
    except ValueError:
        return None
    return (today - d).days


def to_hours(value: Any, unit: Any) -> float | None:
    """Duration sensor reading in hours (the Bambu Lab remaining time is in minutes)."""
    v = num(value)
    factor = {"s": 1 / 3600, "min": 1 / 60, "h": 1.0, "d": 24.0}.get(str(unit or "min").strip().lower())
    return v * factor if v is not None and v >= 0 and factor else None


def energy_use(
    started: float,
    now: float,
    power_w: float,
    meter_start: float | None,
    meter_now: float | None,
    remaining_h: float | None = None,
) -> tuple[float, float, str]:
    """kWh used so far, kWh expected for the whole print, and the source (meter or estimate)."""
    elapsed_h = max(0.0, now - (now if started is None else started)) / 3600
    nominal = max(0.0, num(power_w) or 0.0) / 1000
    if meter_start is not None and meter_now is not None and meter_now >= meter_start:
        used = meter_now - meter_start
        rate = used / elapsed_h if elapsed_h >= 0.25 else nominal
        source = "meter"
    else:
        used, rate, source = nominal * elapsed_h, nominal, "estimate"
    return used, used + rate * (remaining_h or 0.0), source


def late_end(started: Any, seen: Any, progress: Any, now: float) -> tuple[str, float]:
    """How and when a print ended that was last seen at `seen` with `progress` %, when we only learn now that it is over.

    It finished when there was clearly time for the rest (90 % of it at the same pace), else it was stopped when last seen.
    Never seen printing: it ends where it started."""
    seen, started, p = num(seen), num(started), num(progress) or 0.0
    if started is None:
        started = seen if seen is not None else now
    last = started if seen is None else min(now, max(started, seen))
    if p >= 99:
        return "finish", last
    if p <= 0 or seen is None:
        return "cancelled", last
    remaining = (last - started) * (100 - p) / p
    if last + 0.9 * remaining <= now:
        return "finish", min(now, last + remaining)
    return "cancelled", last


POWER_GAP_S = 900  # s; a longer gap between two power readings (Home Assistant was off) is not counted


def integrate_power(kwh: float, watts: float, since: float | None, now: float) -> float:
    """kWh counter plus the last power from `since` until `now` (left Riemann sum)."""
    if since is None or now <= since or now - since > POWER_GAP_S:
        return kwh
    return kwh + max(0.0, watts) * (now - since) / 3_600_000


def to_watts(value: Any, unit: Any = "W") -> float:
    """Power in W from a sensor in W or kW; 0 when it has no number."""
    v = num(value)
    if v is None:
        return 0.0
    return v * 1000 if str(unit or "").strip().lower() == "kw" else v


def migrate_codes(spools: list[dict], custom: dict[str, str] | None = None) -> list[tuple[dict, str]]:
    """Add the brand to codes made before brands were part of them.

    'A-CIE' (Alzament) -> 'A-CIE-ALZ'. A colour number that was only needed because another
    brand had the same colour is dropped ('A-OLI2' Sunlu -> 'A-OLI-SUN'). Hand made codes keep
    their text and get the brand added. Returns (spool, new code) for every code that changes.
    """
    def order(sp: dict) -> tuple:
        code = str(sp.get("code") or "")
        m = re.search(r"-(\d+)$", code)
        return (code_base(code), int(m.group(1)) if m else 1, not is_active(sp))

    lines: dict[str, list[dict]] = {}
    for sp in sorted((s for s in spools if s.get("code")), key=order):
        abbr = brand_abbr(sp.get("brand"), custom)
        if abbr:
            lines.setdefault(code_line(sp, abbr), []).append(sp)
    used = {code_key(code_base(s["code"])) for s in spools if s.get("code") and not brand_abbr(s.get("brand"), custom)}
    out = []
    for members in lines.values():
        first = members[0]
        abbr = brand_abbr(first.get("brand"), custom)
        old_base = code_base(first["code"])
        core = code_prefix(first.get("material"), first.get("finish")) + "-" + color_abbr(first.get("color_name"))
        stem = core if re.fullmatch(re.escape(core) + r"\d*", old_base) else old_base
        base, n = f"{stem}-{abbr}", 2
        while code_key(base) in used:
            base, n = f"{stem}{n}-{abbr}", n + 1
        used.add(code_key(base))
        count = 0
        for sp in members:
            if is_active(sp):
                count += 1
                code = base if count == 1 else f"{base}-{count}"
            else:
                code = base
            if code != sp["code"]:
                out.append((sp, code))
    return out


_TRUE = {"1", "true", "yes", "y", "x", "ano", "áno", "ja", "oui", "si", "sí", "tak", "да", "on", "是", "はい", "da", "já", "kyllä", "sim", "sì", "так", "igen", "예", "네", "evet", "ναι", "taip", "jā", "jah", "có", "ya", "ใช่", "是的"}


def truthy(value: Any) -> bool:
    """Yes/no from a CSV cell in any of the supported languages."""
    if isinstance(value, bool):
        return value
    return str(value or "").strip().lower() in _TRUE


TOP_PRINTS = 5
STAT_KEYS = ("grams", "prints", "cost", "material", "energy", "kwh", "ok", "failed", "cancelled", "waste_g", "waste_cost")


def ok_prints(m: dict) -> int:
    """Successful prints of a month or day; totals from before 1.5 have no 'ok'."""
    if "ok" in m:
        return int(m["ok"])
    return max(0, int(m.get("prints") or 0) - int(m.get("failed") or 0) - int(m.get("cancelled") or 0))


def _add_totals(m: dict, record: dict, sign: int) -> None:
    """Grams, counts, costs and waste of one print in a month or day dict (shared by add_to_month/add_to_day)."""
    if "ok" not in m:
        m["ok"] = ok_prints(m)
    for k in ("failed", "cancelled", "waste_g", "waste_cost"):
        m.setdefault(k, 0)
    cost = record.get("cost") or {}
    state = record.get("state") or "finish"
    grams = num(record.get("total_g")) or 0.0
    m["grams"] = round(max(0.0, m["grams"] + sign * grams), 2)
    m["prints"] = max(0, m["prints"] + sign)
    for k, src in (("cost", "total"), ("material", "material"), ("energy", "energy"), ("kwh", "kwh")):
        m[k] = round(max(0.0, m[k] + sign * (num(cost.get(src)) or 0.0)), 3)
    which = state if state in ("failed", "cancelled") else "ok"
    m[which] = max(0, m[which] + sign)
    if which != "ok":  # what a failed or cancelled print used is wasted
        m["waste_g"] = round(max(0.0, m["waste_g"] + sign * grams), 2)
        m["waste_cost"] = round(max(0.0, m["waste_cost"] + sign * (num(cost.get("total")) or 0.0)), 3)


def _new_period() -> dict:
    return {"grams": 0.0, "prints": 0, "cost": 0.0, "material": 0.0, "energy": 0.0, "kwh": 0.0, "ok": 0, "failed": 0, "cancelled": 0, "waste_g": 0.0, "waste_cost": 0.0}


def add_to_month(months: dict[str, dict], key: str, record: dict, sign: int = 1) -> None:
    """Add (or with sign -1 take away) one print in the monthly totals, also per material, brand and colour, and the top list."""
    m = months.setdefault(key, {**_new_period(), "mat": {}, "brand": {}, "col": {}, "top": []})
    _add_totals(m, record, sign)
    add_breakdown(m, record, sign)
    top = [t for t in m.get("top") or [] if t.get("id") != record.get("id") or not record.get("id")]
    cost = num((record.get("cost") or {}).get("total")) or 0.0
    if sign > 0 and record.get("id") and cost > 0:
        top.append({"id": record["id"], "name": record.get("name") or "", "cost": round(cost, 2), "grams": round(num(record.get("total_g")) or 0.0, 2), "ended": record.get("ended"), "state": record.get("state") or "finish"})
    m["top"] = sorted(top, key=lambda t: -(t.get("cost") or 0))[:TOP_PRINTS]


def add_to_day(days: dict[str, dict], key: str, record: dict, sign: int = 1) -> None:
    """Same totals as a month for one local day ("YYYY-MM-DD"), without breakdown (for weeks and the charts)."""
    d = days.setdefault(key, _new_period())
    _add_totals(d, record, sign)
    if d["prints"] <= 0 and d["grams"] <= 0 and d["cost"] <= 0:
        days.pop(key)


def prune_days(days: dict[str, dict], keep: int = 400) -> None:
    """Keep only the newest `keep` days."""
    for key in sorted(days, reverse=True)[keep:]:
        days.pop(key)


def sum_days(days: dict[str, dict], first_key: str, last_key: str) -> dict:
    """Totals of the entries from first_key to last_key (inclusive; ISO keys, so days or months work)."""
    out = _new_period()
    for key, d in days.items():
        if first_key <= key <= last_key:
            for k in ("grams", "cost", "material", "energy", "kwh", "waste_g", "waste_cost"):
                out[k] += num(d.get(k)) or 0.0
            for k in ("prints", "failed", "cancelled"):
                out[k] += int(d.get(k) or 0)
            out["ok"] += ok_prints(d)
    for k in ("grams", "waste_g"):
        out[k] = round(out[k], 2)
    for k in ("cost", "material", "energy", "kwh", "waste_cost"):
        out[k] = round(out[k], 3)
    return out


def color_key(part: dict) -> str:
    """Key of the colour breakdown: "#rrggbb|Name", "?" when the spool has neither."""
    color, name = str(part.get("color") or "").strip().lower(), str(part.get("color_name") or "").strip()
    return f"{color}|{name}" if color or name else "?"


def add_breakdown(m: dict, record: dict, sign: int = 1, dims: tuple[str, ...] = ("mat", "brand", "col")) -> None:
    """Grams, filament cost and wasted grams of one print per material, brand and colour: {name: [grams, cost, waste_g]}."""
    wasted = (record.get("state") or "finish") != "finish"
    for dim in dims:
        out = m.setdefault(dim, {})
        for part in record.get("parts") or []:
            name = color_key(part) if dim == "col" else str(part.get("material" if dim == "mat" else "brand") or "").strip() or "?"
            row = out.setdefault(name, [0.0, 0.0, 0.0])
            if len(row) < 3:
                row.append(0.0)
            grams = num(part.get("grams")) or 0.0
            row[0] = round(max(0.0, row[0] + sign * grams), 2)
            row[1] = round(max(0.0, row[1] + sign * (num(part.get("cost")) or 0.0)), 3)
            if wasted:
                row[2] = round(max(0.0, row[2] + sign * grams), 2)
            if row[0] <= 0 and row[1] <= 0:
                out.pop(name)


def backfill_breakdown(months: dict[str, dict], prints: list[dict], spools: dict[str, dict], month_of) -> None:
    """Months recorded before 0.9 get the split per material and brand from the prints still in the history."""
    todo = {k for k, m in months.items() if "mat" not in m}
    for k in todo:
        months[k]["mat"], months[k]["brand"] = {}, {}
    for rec in prints:
        key = month_of(rec.get("ended") or 0)
        if key not in todo:
            continue
        for part in rec.get("parts") or []:
            sp = spools.get(part.get("spool_id") or "") or {}
            part.setdefault("material", sp.get("material") or "")
            part.setdefault("brand", sp.get("brand") or "")
        add_breakdown(months[key], rec, dims=("mat", "brand"))


def backfill_outcomes(months: dict[str, dict], days: dict[str, dict], prints: list[dict], spools: dict[str, dict], month_of, day_of) -> None:
    """Stores from before 1.5: months without 'ok' get counts, waste, colours and top list from the prints still in
    the history (older prints keep counting as successful); a store without days gets them from the history."""
    todo = {k for k, m in months.items() if "ok" not in m}
    for k in todo:
        m = months[k]
        m.update({"ok": m.get("prints", 0), "failed": 0, "cancelled": 0, "waste_g": 0.0, "waste_cost": 0.0, "col": {}, "top": []})
    for rec in prints:
        if rec.get("reverted") or not rec.get("ended"):
            continue
        for part in rec.get("parts") or []:
            sp = spools.get(part.get("spool_id") or "") or {}
            part.setdefault("color", sp.get("color") or "")
            part.setdefault("color_name", sp.get("color_name") or "")
        key = month_of(rec["ended"])
        if key in todo:
            m = months[key]
            state = rec.get("state") or "finish"
            cost = rec.get("cost") or {}
            add_breakdown(m, rec, dims=("col",))
            if state != "finish":
                m["failed"] += 1
                m["ok"] = max(0, m["ok"] - 1)
                m["waste_g"] = round(m["waste_g"] + (num(rec.get("total_g")) or 0.0), 2)
                m["waste_cost"] = round(m["waste_cost"] + (num(cost.get("total")) or 0.0), 3)
                for dim in ("mat", "brand"):  # rows from before 1.5 have no waste column
                    for part in rec.get("parts") or []:
                        row = m.setdefault(dim, {}).get(str(part.get("material" if dim == "mat" else "brand") or "").strip() or "?")
                        if row is not None:
                            if len(row) < 3:
                                row.append(0.0)
                            row[2] = round(row[2] + (num(part.get("grams")) or 0.0), 2)
            top = m["top"] + ([{"id": rec.get("id"), "name": rec.get("name") or "", "cost": round(num(cost.get("total")) or 0.0, 2), "grams": round(num(rec.get("total_g")) or 0.0, 2), "ended": rec["ended"], "state": state}] if rec.get("id") and (num(cost.get("total")) or 0) > 0 else [])
            m["top"] = sorted(top, key=lambda t: -t["cost"])[:TOP_PRINTS]
    if not days:
        for rec in prints:
            if not rec.get("reverted") and rec.get("ended"):
                add_to_day(days, day_of(rec["ended"]), rec)
        prune_days(days)


def shortfalls(split: dict[str, float], remaining: dict[str, float | None]) -> list[tuple[str, float, float]]:
    """Slots whose spool has less filament than the print needs: (slot, needed, left)."""
    out = []
    for slot, need in split.items():
        left = remaining.get(slot)
        if slot != UNASSIGNED and left is not None and need > 0 and left < need:
            out.append((slot, round(need, 1), round(left, 1)))
    return out


SUB_COLOR = 20  # colour distance for a substitute spool; much stricter than COLOR_MATCH, dark grey must not replace black


def _filament_kind(spool: dict) -> tuple[str, frozenset[str]]:
    """(material, finishes); a finish word inside the material counts as the finish ('PLA Matte' is PLA, matte)."""
    material = " ".join(str(spool.get("material") or "").upper().split())
    finishes = {str(spool.get("finish") or "").strip().lower()}
    if material in MAT_FINISH:
        finishes.add(MAT_FINISH[material])
        material = material.rsplit(" ", 1)[0]
    return material, frozenset(finishes - {""})


def same_filament(a: dict, b: dict) -> bool:
    """Spool b can replace spool a in a print: same material, finish and colours."""
    if _filament_kind(a) != _filament_kind(b):
        return False
    d = color_distance(a.get("color"), b.get("color"))
    if d > SUB_COLOR:
        name = deacc(a.get("color_name")).strip()
        unknown = not hex_color(a.get("color")) or not hex_color(b.get("color"))
        if not name or name != deacc(b.get("color_name")).strip() or not (unknown or d <= COLOR_MATCH):
            return False
    x, y = (extra_colors(s.get("colors")).split(",") for s in (a, b))
    return len(x) == len(y) and all(not c or color_distance(c, e) <= COLOR_MATCH for c, e in zip(x, y))


def substitutes(spools: list[dict], spool: dict, need: float, exclude: set[str]) -> list[dict]:
    """Spools that can print `need` grams instead of `spool`, best first: same brand and product, then same brand,
    then any; within a group the one with the least filament (open spools are used up first)."""
    brand, product = (deacc(spool.get(k)).strip() for k in ("brand", "product"))

    def order(s: dict) -> tuple:
        group = 2 if deacc(s.get("brand")).strip() != brand else 0 if deacc(s.get("product")).strip() == product else 1
        return group, num(s.get("remaining_g")), str(s.get("code") or "")

    out = [
        s
        for s in spools
        if is_active(s)
        and s.get("id") != spool.get("id")
        and s.get("id") not in exclude
        and (num(s.get("remaining_g")) or 0) > 0
        and num(s.get("remaining_g")) >= need
        and same_filament(spool, s)
    ]
    return sorted(out, key=order)


# ---------------------------------------------------------------- shopping list

SHOP_MAX_ITEMS = 200
SHOP_MAX_QTY = 99
SHOP_NAME_MAX = 120


def empty_shop() -> dict[str, Any]:
    return {"items": [], "qty": {}, "hidden": []}


def shop_name(value: Any) -> str | None:
    """The stripped name of a shopping list item, None when empty or too long."""
    name = value.strip() if isinstance(value, str) else ""
    return name if 0 < len(name) <= SHOP_NAME_MAX else None


def shop_key(item: dict[str, Any]) -> tuple[str, str | None, str | None]:
    """Items with the same key are the same thing: the name (however it is written), `like` and the order date."""
    name = unicodedata.normalize("NFC", unicodedata.normalize("NFC", item["name"]).casefold())
    return " ".join(name.split()), item["like"], item["ordered"]


def shop_fits(one: dict[str, Any], other: dict[str, Any]) -> bool:
    """Whether two items can become one: the same thing and not more pieces than one item holds."""
    return shop_key(one) == shop_key(other) and one["qty"] + other["qty"] <= SHOP_MAX_QTY


def merge_shop_items(items: Iterable[dict[str, Any]]) -> list[dict[str, Any]]:
    """The same things as one item with the pieces added up. The first one keeps its place, id and
    spelling; what would go over SHOP_MAX_QTY stays apart, so no pieces are lost."""
    out: list[dict[str, Any]] = []
    groups: dict[tuple, list[dict[str, Any]]] = {}
    for item in items:
        group = groups.setdefault(shop_key(item), [])
        into = next((i for i in group if shop_fits(i, item)), None)
        if into is None:
            into = dict(item)
            group.append(into)
            out.append(into)
        else:
            into["qty"] += item["qty"]
    return out


def clean_shop(value: Any, spool_ids: Iterable[str]) -> dict[str, Any]:
    """A stored or restored shopping list with everything malformed taken out."""
    out = empty_shop()
    if not isinstance(value, dict):
        return out
    spool_ids, seen = set(spool_ids), set()

    def qty(v: Any) -> int:
        n = num(v)
        return 1 if n is None else max(1, min(SHOP_MAX_QTY, int(n)))

    def date(v: Any) -> str | None:
        try:
            return datetime.date.fromisoformat(v).isoformat()
        except (TypeError, ValueError):
            return None

    items = value.get("items")
    for item in items if isinstance(items, list) else []:
        if not isinstance(item, dict):
            continue
        ident, name, like = item.get("id"), item.get("name"), item.get("like")
        name = shop_name(name.strip()[:SHOP_NAME_MAX]) if isinstance(name, str) else None
        if not isinstance(ident, str) or not ident or ident in seen or not name:
            continue
        seen.add(ident)
        out["items"].append(
            {
                "id": ident,
                "name": name,
                "qty": qty(item.get("qty")),
                "like": like if isinstance(like, str) and like in spool_ids else None,
                "ordered": date(item.get("ordered")),
            }
        )
    out["items"] = merge_shop_items(out["items"])[:SHOP_MAX_ITEMS]  # cut last: duplicates take no room
    counts = value.get("qty")
    for key, n in (counts if isinstance(counts, dict) else {}).items():
        if isinstance(key, str) and qty(n) > 1:  # 1 is the default, not stored
            out["qty"][key] = qty(n)
    hidden = value.get("hidden")
    out["hidden"] = list(dict.fromkeys(k for k in hidden if isinstance(k, str))) if isinstance(hidden, list) else []
    return out


# ---------------------------------------------------------------- filament ratings

RATING_PARTS = ("stars", "color", "surface", "bed", "strings")  # 1 to 5 each
RATING_NOTE_MAX = 500
_FINISH_NAMES = {"dual": "Dual Color", "tri": "Tri Color"}  # the others are the capitalised key (card.js FINISH_EN)


def filament_type(spool: dict) -> str:
    """The product line, else the material with the finish word unless it holds one already (card.js `typeName`)."""
    product = str(spool.get("product") or "").strip()
    if product:
        return product
    words = str(spool.get("material") or "").split()
    finish = spool.get("finish")
    if finish and finish in FINISHES and not any(w.lower() in FINISHES for w in words[1:]):
        words.append(finish)
    return " ".join(
        _FINISH_NAMES.get(w.lower(), w.capitalize()) if i and w.lower() in FINISHES else w for i, w in enumerate(words)
    )


def rating_key(spool: dict) -> str:
    """"brand|type|colour": spools with the same key are the same filament and share a rating."""
    color = str(spool.get("color_name") or "").strip() or f"{spool.get('color') or ''} {spool.get('colors') or ''}"
    parts = (spool.get("brand"), filament_type(spool), color)
    return "|".join(" ".join(deacc(p).replace("|", " ").split()) for p in parts)


def clean_rating(value: Any) -> dict[str, Any]:
    """A rating with everything malformed or empty taken out; {} when nothing is rated."""
    if not isinstance(value, dict):
        return {}
    out: dict[str, Any] = {}
    for part in RATING_PARTS:
        n = value.get(part)
        if isinstance(n, (int, float)) and not isinstance(n, bool) and n in (1, 2, 3, 4, 5):
            out[part] = int(n)
    if isinstance(value.get("again"), bool):
        out["again"] = value["again"]
    note = value.get("note")
    if isinstance(note, str) and note.strip():
        out["note"] = note.strip()[:RATING_NOTE_MAX].rstrip()
    if out:
        try:
            out["updated"] = datetime.date.fromisoformat(value.get("updated")).isoformat()
        except (TypeError, ValueError):
            pass
    return out


def clean_ratings(value: Any) -> dict[str, dict[str, Any]]:
    """Stored or restored ratings {rating_key: rating} with everything malformed taken out."""
    if not isinstance(value, dict):
        return {}
    cleaned = {k: clean_rating(v) for k, v in value.items() if isinstance(k, str) and k}
    return {k: v for k, v in cleaned.items() if v}


# ---------------------------------------------------------------- backup

BACKUP_FORMAT = "bambu_filament_organiser_backup"


def backup_error(backup: Any) -> str | None:
    """None when this looks like a backup of this integration, else why not ("format", "inventory")."""
    if not isinstance(backup, dict) or backup.get("format") != BACKUP_FORMAT:
        return "format"
    inv = backup.get("inventory")
    if not isinstance(inv, dict) or not isinstance(inv.get("spools"), dict):
        return "inventory"
    if not isinstance(backup.get("printers", []), list):
        return "inventory"
    return None


def map_backup_printers(saved: list[dict], current: list[tuple[str, str]]) -> dict[str, int]:
    """Which saved printer goes to which printer now: entry id, else the same name, else one to one.
    Returns {entry_id: index in saved}; a printer without a match keeps its own data."""
    out: dict[str, int] = {}
    used: set[int] = set()
    ids = {str(p.get("entry_id")): i for i, p in enumerate(saved) if isinstance(p, dict)}
    for entry_id, _name in current:
        if entry_id in ids:
            out[entry_id] = ids[entry_id]
            used.add(ids[entry_id])
    for entry_id, name in current:
        if entry_id in out:
            continue
        for i, p in enumerate(saved):
            if i not in used and isinstance(p, dict) and name and deacc(p.get("name")) == deacc(name):
                out[entry_id] = i
                used.add(i)
                break
    rest_now = [e for e, _n in current if e not in out]
    rest_saved = [i for i, p in enumerate(saved) if i not in used and isinstance(p, dict)]
    if len(rest_now) == 1 and len(rest_saved) == 1:
        out[rest_now[0]] = rest_saved[0]
    return out


# ---- printer maintenance, projects, price per kg, stock check, report (1.5.0)


def maint_status(tasks: dict, hours: float) -> list[dict]:
    """Maintenance tasks with the print hours used since last done and left until due, the most urgent first.
    A build plate with its own print seconds counts only those (`hours`), not the printer's."""
    out = []
    for t in (tasks or {}).values():
        every = num(t.get("every_h")) or 0.0
        own = round((num(t.get("print_s")) or 0.0) / 3600, 1) if t.get("kind") == "plate" and "print_s" in t else None
        used = max(0.0, (own if own is not None else num(hours) or 0.0) - (num(t.get("last_h")) or 0.0))
        out.append(
            {
                **t,
                **({} if own is None else {"hours": own}),
                "every_h": every,
                "used_h": round(used, 1),
                "left_h": round(every - used, 1),
                "due": every > 0 and used >= every,
                "pct": round(used / every * 100) if every > 0 else 0,
            }
        )
    return sorted(out, key=lambda t: (t["left_h"] if t["every_h"] > 0 else math.inf, str(t.get("id"))))


def project_totals(project: dict, records: list[dict]) -> dict:
    """Costs and selling price of a project from the prints assigned to it."""
    pid = project.get("id")
    mine = [r for r in records if r.get("project") == pid and not r.get("reverted")]
    grams = sum(num(r.get("total_g")) or 0.0 for r in mine)
    seconds = sum(max(0.0, (num(r.get("ended")) or 0.0) - (num(r.get("started")) or num(r.get("ended")) or 0.0)) for r in mine)
    material = sum(num((r.get("cost") or {}).get("material")) or 0.0 for r in mine)
    energy = sum(num((r.get("cost") or {}).get("energy")) or 0.0 for r in mine)
    cost = sum(num((r.get("cost") or {}).get("total")) or 0.0 for r in mine)
    extra = num(project.get("extra")) or 0.0
    margin = num(project.get("margin"))
    margin = 30.0 if margin is None else margin
    pieces = max(1, int(num(project.get("pieces")) or 1))
    total = cost + extra
    price = total * (1 + margin / 100)
    return {
        "prints": len(mine),
        "grams": round(grams, 1),
        "hours": round(seconds / 3600, 2),
        "material": round(material, 2),
        "energy": round(energy, 2),
        "cost": round(cost, 2),
        "extra": round(extra, 2),
        "total_cost": round(total, 2),
        "price": round(price, 2),
        "price_piece": round(price / pieces, 2),
        "profit": round(price - total, 2),
    }


def _kg_rows(groups: dict[str, list[dict]]) -> list[dict]:
    rows = []
    for name, items in groups.items():
        per = [(num(s["price"]) or 0.0) / ((num(s["net_g"]) or 1.0) / 1000) for s in items]
        kg = sum((num(s["net_g"]) or 0.0) / 1000 for s in items)
        total = sum(num(s["price"]) or 0.0 for s in items)
        rows.append({"name": name, "spools": len(items), "avg": round(total / kg, 2), "min": round(min(per), 2), "max": round(max(per), 2)})
    return sorted(rows, key=lambda r: (r["avg"], r["name"].lower()))


def price_per_kg(spools: list[dict]) -> dict:
    """Price per kg of what was bought, by brand and by brand + type (all spools, also empty ones)."""
    by_brand: dict[str, list[dict]] = {}
    by_type: dict[str, list[dict]] = {}
    for s in spools:
        if (num(s.get("price")) or 0) <= 0 or (num(s.get("net_g")) or 0) <= 0:
            continue
        brand = str(s.get("brand") or "").strip()
        by_brand.setdefault(brand, []).append(s)
        kind = str(s.get("product") or s.get("material") or "").strip()
        by_type.setdefault(f"{brand} {kind}".strip(), []).append(s)
    return {"brand": _kg_rows(by_brand), "type": _kg_rows(by_type)}


def stale_spools(spools: list[dict], today: Any, days: int) -> list[dict]:
    """Spools in stock that were not weighed for more than `days` days (or never), the oldest first."""
    if not days or days <= 0:
        return []
    out = []
    for s in spools:
        if not is_active(s):
            continue
        d = days_since(s.get("weighed"), today) if s.get("weighed") else None
        if d is None or d > days:
            out.append({"id": s.get("id"), "code": s.get("code"), "days": d})
    return sorted(out, key=lambda r: (0, 0, str(r["code"])) if r["days"] is None else (1, -r["days"], str(r["code"])))


def trim_prints(prints: list[dict], limit: int, projects: dict, months: set[str], month_of: Any) -> None:
    """Cut the history to `limit` prints (newest first, in place). Older ones stay while a project's costs or the
    monthly report need them: not reverted, and in an existing project or ended in one of `months`."""
    prints[limit:] = [
        r
        for r in prints[limit:]
        if not r.get("reverted") and (r.get("project") in projects or bool(r.get("ended")) and month_of(r["ended"]) in months)
    ]


def report(month: str, printers: list[tuple[str, list[dict]]], projects: dict, month_of: Any) -> dict:
    """The prints of a month (local time via month_of(timestamp)) with totals, for bookkeeping."""
    rows: list[dict] = []
    mats: dict[str, list[float]] = {}
    brands: dict[str, list[float]] = {}
    procs: dict[str, list[float]] = {}
    totals = {"prints": 0, "grams": 0.0, "hours": 0.0, "material": 0.0, "energy": 0.0, "total": 0.0, "kwh": 0.0}
    for printer, records in printers:
        for r in records:
            if r.get("reverted") or not r.get("ended") or month_of(r["ended"]) != month:
                continue
            cost = r.get("cost") or {}
            grams = num(r.get("total_g")) or 0.0
            hours = max(0.0, (r["ended"] - (num(r.get("started")) or r["ended"])) / 3600)
            pname = str((projects.get(r.get("project")) or {}).get("name") or "")
            row = {
                "ended": r["ended"],
                "printer": printer,
                "name": r.get("name") or "",
                "state": r.get("state") or "",
                "grams": round(grams, 1),
                "hours": round(hours, 2),
                "material": round(num(cost.get("material")) or 0.0, 2),
                "energy": round(num(cost.get("energy")) or 0.0, 2),
                "total": round(num(cost.get("total")) or 0.0, 2),
                "project": pname,
            }
            rows.append(row)
            totals["prints"] += 1
            totals["grams"] += grams
            totals["hours"] += hours
            totals["material"] += row["material"]
            totals["energy"] += row["energy"]
            totals["total"] += row["total"]
            totals["kwh"] += num(cost.get("kwh")) or 0.0
            for part in r.get("parts") or []:
                g, c = num(part.get("grams")) or 0.0, num(part.get("cost")) or 0.0
                for table, key in ((mats, part.get("material") or ""), (brands, part.get("brand") or "")):
                    t = table.setdefault(key, [0.0, 0.0])
                    t[0] += g
                    t[1] += c
            if pname:
                t = procs.setdefault(pname, [0.0, 0.0, 0.0])
                t[0] += 1
                t[1] += grams
                t[2] += row["total"]
    rows.sort(key=lambda x: x["ended"])
    by = lambda d: sorted(([k, round(v[0], 1), round(v[1], 2)] for k, v in d.items()), key=lambda x: -x[1])  # noqa: E731
    return {
        "month": month,
        "prints": rows,
        "totals": {k: round(v, 2) if isinstance(v, float) else v for k, v in totals.items()},
        "by_material": by(mats),
        "by_brand": by(brands),
        "by_project": sorted(([k, int(v[0]), round(v[1], 1), round(v[2], 2)] for k, v in procs.items()), key=lambda x: -x[2]),
    }


# ---------------------------------------------------------------- sliced files (.gcode.3mf)

SLICE_INFO = "Metadata/slice_info.config"
SLICE_INFO_MAX = 2 * 1024 * 1024
_PLATE_RE = re.compile(r"(?<![^\W_])plate[\s_\-]*(\d+)", re.I)  # "plate" at the start of a word ("Nameplate 3" has none)
_PLATE_END_RE = re.compile(r"(?:(?<![^\W_])|[\s_\-]+)plate[\s_\-]*\d+$")
_EXT_RANK = {".gcode.3mf": 0, ".gcode": 1, ".3mf": 2}  # on equal names: the sliced file before the plain gcode before a project file


def _ext_rank(name: Any) -> int:
    n = str(name or "").lower()
    return next((r for e, r in _EXT_RANK.items() if n.endswith(e)), 3)


def read_3mf(path: Any) -> dict[str, Any]:
    """Plates, predicted seconds and grams per filament from a sliced .gcode.3mf; {} when it cannot be read."""
    try:
        with zipfile.ZipFile(path) as zf:
            info = zf.getinfo(SLICE_INFO)
            if info.file_size > SLICE_INFO_MAX:
                return {}
            with zf.open(info) as fh:
                raw = fh.read(SLICE_INFO_MAX + 1)
            if len(raw) > SLICE_INFO_MAX:
                return {}
            root = ElementTree.fromstring(raw)
    except Exception:  # noqa: BLE001 - a damaged file (bad zip, CRC, XML, zlib ...) must never stop a print from being recorded
        return {}
    try:
        return _plates_of(root)
    except Exception:  # noqa: BLE001
        return {}


def _plates_of(root: Any) -> dict[str, Any]:
    plates: list[dict[str, Any]] = []
    for n, plate in enumerate(root.iter("plate"), 1):
        meta = {m.get("key"): m.get("value") for m in plate.findall("metadata")}
        index = num(meta.get("index"))
        filaments = []
        for f in plate.findall("filament"):
            grams, fid = num(f.get("used_g")), num(f.get("id"))
            if grams is None or grams <= 0:
                continue
            filaments.append(
                {
                    "id": int(fid) if fid is not None else len(filaments) + 1,
                    "type": str(f.get("type") or ""),
                    "color": hex_color(f.get("color")) or "",
                    "used_g": grams,
                    "tray_info_idx": str(f.get("tray_info_idx") or ""),
                }
            )
        plates.append(
            {
                "index": int(index) if index is not None else n,
                "prediction": num(meta.get("prediction")),
                "weight": num(meta.get("weight")),
                "filaments": filaments,
            }
        )
    return {"plates": plates} if plates else {}


GCODE_PART = 256 * 1024
_TIME_PARTS = {"d": 86400, "h": 3600, "m": 60, "s": 1}


def _gcode_seconds(text: str) -> float | None:
    parts = re.findall(r"(\d+(?:\.\d+)?)\s*([dhms])\b", text)
    return sum(float(v) * _TIME_PARTS[u] for v, u in parts) or None if parts else None


def read_gcode(path: Any) -> dict[str, Any]:
    """The same structure as read_3mf (one plate) from a plain .gcode of Bambu Studio/Orca; {} when it cannot be read.

    Only the first and last 256 KB are read: the header block is at the top, the settings at the end."""
    try:
        with open(path, "rb") as f:
            size = f.seek(0, 2)
            f.seek(0)
            head = f.read(GCODE_PART)
            tail = b""
            if size > GCODE_PART:
                f.seek(max(GCODE_PART, size - GCODE_PART))
                tail = f.read(GCODE_PART)
        text = (head + b"\n" + tail).decode("utf-8", "ignore")
        return _gcode_plate(text)
    except Exception:  # noqa: BLE001
        return {}


def _gcode_plate(text: str) -> dict[str, Any]:
    def field(key: str) -> str | None:
        m = re.search(rf"^;\s*{key}\s*[:=]\s*(.*)$", text, re.I | re.M)
        return m.group(1).strip() if m else None

    # Bambu Studio: total filament weight [g]; Orca: filament used [g] (one value per filament) or total filament used [g]
    raw = field(r"total filament weight \[g\]") or field(r"filament used \[g\]") or field(r"total filament used \[g\]") or ""
    weights = [num(x) for x in re.split(r"[,;]", raw)]
    types = [x.strip() for x in (field("filament_type") or "").split(";")]
    colors = [x.strip() for x in (field("filament_colou?r") or "").split(";")]
    filaments = []
    for i, grams in enumerate(weights):
        if grams is None or grams <= 0:
            continue
        filaments.append(
            {
                "id": i + 1,
                "type": types[i] if i < len(types) else "",
                "color": (hex_color(colors[i]) if i < len(colors) else "") or "",
                "used_g": grams,
                "tray_info_idx": "",
            }
        )
    if not filaments:
        return {}
    total = re.search(r"total estimated time:\s*([^;\n]+)", text, re.I) or re.search(r"estimated printing time[^=\n]*=\s*(.+)", text, re.I) or re.search(r"model printing time:\s*([^;\n]+)", text, re.I)
    return {"plates": [{"index": 1, "prediction": _gcode_seconds(total.group(1)) if total else None, "weight": round(sum(f["used_g"] for f in filaments), 2), "filaments": filaments}]}


def read_sliced(path: Any) -> dict[str, Any]:
    """read_gcode for a plain .gcode, else read_3mf."""
    return read_gcode(path) if str(path).lower().endswith(".gcode") else read_3mf(path)


def plate_from_name(name: Any) -> int | None:
    """3 from 'Benchy Plate 3', 'benchy_plate_3' or 'plate3'; None for 'Nameplate 3'."""
    m = _PLATE_RE.search(str(name or ""))
    return int(m.group(1)) if m and int(m.group(1)) > 0 else None


def _file_key(name: Any, strip_plate: bool) -> str:
    s = unicodedata.normalize("NFC", str(name or "")).replace("\\", "/").rsplit("/", 1)[-1].lower().strip()
    for ext in (".gcode.3mf", ".3mf", ".gcode"):
        if s.endswith(ext):
            s = s[: -len(ext)]
            break
    if strip_plate:
        s = _PLATE_END_RE.sub("", s)
    return re.sub(r"[\W_]+", " ", s).strip()


def _generic_gcode_name(name: Any) -> bool:
    """A printer-side name that carries no file name: plate_1.gcode, or anything under Metadata/ (prints from internal storage)."""
    s = str(name or "").replace("\\", "/").strip().lower()
    parts = s.split("/")
    if "metadata" in parts[:-1]:
        return True
    base = re.sub(r"\.(gcode\.3mf|3mf|gcode)$", "", parts[-1])
    return bool(re.fullmatch(r"plate[\s_\-]*\d+", base))


def _prefix_len(a: str, b: str) -> int:
    """Length of the shorter key when one is a prefix of the other (non-ASCII: from 1 character, else 3 and on a word boundary), else 0."""
    short, long_ = (a, b) if len(a) <= len(b) else (b, a)
    if not short or len(short) == len(long_) or not long_.startswith(short):
        return 0
    if short.isascii():
        return len(short) if len(short) >= 3 and long_[len(short)] == " " else 0
    return len(short)


def _prefer_ext(name: str, files: list[str]) -> str:
    """Of the files that differ from `name` only by the extension, the best one (.gcode.3mf, .gcode, .3mf)."""
    key = _file_key(name, False)
    same = [f for f in files if _file_key(f, False) == key]
    return min(same, key=_ext_rank) if same else name


def match_3mf(
    files: list[str],
    task_name: Any,
    gcode_name: Any,
    predictions: dict[str, Any] | None = None,
    duration_s: Any = None,
    exact_only: bool = False,
) -> str | None:
    """The file in the folder that belongs to this print: by the file name the printer reports (not a generic one), then by the task name.

    Exact (normalised) name first, then one name being the beginning of the other (Bambu Studio shortens names); the longest common
    beginning wins, a tie goes to the file whose predicted time is closest to the real one, else the first in the list (newest).
    On equal names .gcode.3mf comes before .gcode before .3mf. `exact_only` skips the beginning match (1.6.2)."""
    names = [task_name] if str(task_name or "").strip() else []
    if str(gcode_name or "").strip() and not _generic_gcode_name(gcode_name):
        names.insert(0, gcode_name)
    for name in names:
        for strip in (False, True):
            key = _file_key(name, strip)
            if not key:
                continue
            for f in sorted(files, key=lambda x: (_ext_rank(x), x)):
                if _file_key(f, strip) == key:
                    return f
    if exact_only:
        return None
    best: list[tuple[int, int, str]] = []
    for name in names:
        for strip in (False, True):
            key = _file_key(name, strip)
            if not key:
                continue
            for i, f in enumerate(files):
                n = _prefix_len(key, _file_key(f, strip))
                if n:
                    best.append((n, i, f))
    if not best:
        return None
    top = max(n for n, _i, _f in best)
    tied = sorted({(i, f) for n, i, f in best if n == top})
    real = num(duration_s) or 0.0
    if predictions and real > 0 and len(tied) > 1:
        def diff(item: tuple[int, str]) -> tuple[float, int]:
            pred = num(predictions.get(item[1]))
            return (abs(pred - real) / real if pred else math.inf, item[0])

        return _prefer_ext(min(tied, key=diff)[1], files)
    return _prefer_ext(tied[0][1], files)


def pick_by_time(
    entries: list[dict[str, Any]], duration_s: Any, now: float | None = None, window_s: float = 86400, tolerance: float = 0.15
) -> str | None:
    """The one recent file whose predicted print time is within the tolerance of the real duration; None when none or several."""
    now = time.time() if now is None else now
    real = num(duration_s) or 0.0
    if real <= 0:
        return None
    hits = []
    for e in entries:
        pred = num(e.get("prediction"))
        mtime = num(e.get("mtime"))
        if pred and pred > 0 and mtime is not None and 0 <= now - mtime <= window_s and abs(pred - real) / real <= tolerance:
            hits.append(e["name"])
    return hits[0] if len(hits) == 1 else None


def rank_3mf(entries: list[dict[str, Any]], duration_s: Any, limit: int = 3, now: float | None = None) -> list[str]:
    """Files whose predicted print time is closest to the real duration, newest first among equals."""
    now = time.time() if now is None else now
    recent = [e for e in entries if now - (num(e.get("mtime")) or 0) <= 7 * 86400]
    pool = recent or list(entries)
    real = num(duration_s) or 0.0

    def key(e: dict[str, Any]) -> tuple[float, float]:
        pred = num(e.get("prediction"))
        diff = abs(pred - real) / real if pred and real > 0 else math.inf
        return diff, -(num(e.get("mtime")) or 0.0)

    return [e["name"] for e in sorted(pool, key=key)[: max(0, limit)]]


def assign_3mf(
    filaments: list[dict[str, Any]], factor: float, trays: dict[str, Any] | None, active_slots: list[str] | None
) -> dict[str, float]:
    """Grams per slot from the filaments of a sliced file (material first, then nearest colour); what finds no slot is UNASSIGNED."""
    filaments = [f for f in filaments if (num(f.get("used_g")) or 0) > 0]
    trays = {s: (t or {}) for s, t in (trays or {}).items() if not (t or {}).get("empty")}
    active = [s for s in dict.fromkeys(active_slots or []) if s]
    out: dict[str, float] = {}

    def add(slot: str, f: dict[str, Any]) -> None:
        out[slot] = out.get(slot, 0.0) + (num(f.get("used_g")) or 0.0) * factor

    if len(filaments) == 1 and len(active) == 1:
        add(active[0], filaments[0])
    else:
        used: set[str] = set()
        left = list(range(len(filaments)))

        def fits(f: dict[str, Any], slot: str) -> bool:
            tray_mat = mat_base(trays[slot].get("type"))
            return not tray_mat or tray_mat == mat_base(f.get("type"))

        for tier in ([s for s in active if s in trays], list(trays)):
            pairs = [
                (color_distance(filaments[i].get("color"), trays[s].get("color")), i, n, s)
                for i in left
                for n, s in enumerate(tier)
                if s not in used and fits(filaments[i], s)
            ]
            for _d, i, _n, s in sorted(pairs):
                if i in left and s not in used:
                    left.remove(i)
                    used.add(s)
                    add(s, filaments[i])
        for i in left:
            if len(filaments) > len(trays):
                best = sorted((color_distance(filaments[i].get("color"), t.get("color")), n, s) for n, (s, t) in enumerate(trays.items()) if fits(filaments[i], s))
                if best:
                    add(best[0][2], filaments[i])
                    continue
            add(UNASSIGNED, filaments[i])
    return {s: round(g, 2) for s, g in out.items() if round(g, 2) > 0}


def looks_like_serial(name: str, serial: str | None = None) -> bool:
    """True for a printer serial number (not a name): equals the serial or is 10+ capitals/digits with a digit."""
    name = (name or "").strip()
    if not name:
        return False
    if serial and name.casefold() == str(serial).strip().casefold():
        return True
    return bool(re.fullmatch(r"[0-9A-Z]{10,}", name)) and any(c.isdigit() for c in name)


def custom_title(title: str, stored: str, name: str) -> str:
    """The name the user gave by renaming the config entry, else ''."""
    title = (title or "").strip()
    # the title the config flow made is "<name> (<printer>)": not renamed by the user
    if not title or (title.startswith(f"{name} (") and title.endswith(")")):
        return ""
    return "" if looks_like_serial(title) else title


# ---------------------------------------------------------------- pauses planned in the G-code

# progress and remaining minutes, layer changes, and whatever stops the printer. One pass over whole blocks of text:
# the files reach hundreds of MB and this runs on a Raspberry Pi. Only at the start of a line, so the settings
# comment "; machine_pause_gcode = M400 U1" is no pause.
_STOP_RE = re.compile(rb"\n(?:M73 (?:P(\d+) R(\d+)|L(\d+))|(; ?PAUSE_PRINTING\b|M400 U1\b|M60[01]\b))")
_PLATE_GCODE_RE = re.compile(r"Metadata/plate_(\d+)\.gcode")
_CACHE_PLATE_RE = re.compile(r"\.plate\.(\d+)(?=\.gcode$)", re.I)  # "<name>.plate.2.gcode", ha-bambulab 3.0.3
PLAN_CHUNK = 256 * 1024  # each chunk holds the GIL only for a moment
PLAN_MAX = 1024**3  # bytes unpacked
PLAN_LINE_MAX = 1024 * 1024  # no G-code line is this long: not a text file


def scan_gcode(chunks: Iterable[bytes]) -> dict[str, Any]:
    """{"stops": [[R, layer], ...], "marks": {percent: [max R, min R]}} of the G-code of one plate.

    R is the slicer's remaining minutes (M73) valid at the pause, layer 0 = unknown."""
    stops: list[list[int]] = []
    marks: dict[int, list[int]] = {}
    seen: set[int] = set()
    left: int | None = None
    layer = 0

    def scan(buf: bytes, end: int) -> None:
        nonlocal left, layer
        for m in _STOP_RE.finditer(buf, 0, end):
            percent, remaining, number, stop = m.groups()
            if percent is not None:
                p, left = int(percent), int(remaining)
                mark = marks.setdefault(p, [left, left])
                mark[0], mark[1] = max(mark[0], left), min(mark[1], left)
            elif number is not None:
                layer = int(number)
            elif left is not None and left not in seen:  # the comment and its command are one stop
                seen.add(left)
                stops.append([left, layer])

    buf = b"\n"
    for chunk in chunks:
        buf += chunk
        cut = buf.rfind(b"\n")
        if cut > 0:  # whole lines only; the rest begins with its newline and goes into the next round
            scan(buf, cut)
            buf = buf[cut:]
        elif len(buf) > PLAN_LINE_MAX:
            buf = b""
    scan(buf, len(buf))
    return {"stops": stops, "marks": marks}


def _cache_plate(name: Any) -> int | None:
    """2 from "Benchy.plate.2.gcode" (`plate_from_name` does not read this spelling)."""
    m = _CACHE_PLATE_RE.search(str(name or ""))
    return int(m.group(1)) if m else None


def read_plan(path: Any, names: Iterable[Any]) -> dict[str, Any] | None:
    """scan_gcode of the plate printed, from a .gcode or a sliced .3mf, plus "plate" and "sure" (of the plate).

    None without G-code or M73 marks, when too big or on any problem, and for a .gcode not (yet) written to the end."""
    try:
        chunked = lambda f: iter(lambda: f.read(PLAN_CHUNK), b"")  # noqa: E731
        names = list(names)
        sure = True
        if str(path).lower().endswith(".gcode"):
            plate = _cache_plate(path) or next((n for n in map(plate_from_name, [*names, path]) if n), 1)
            with open(path, "rb") as f:
                if f.seek(0, 2) > PLAN_MAX:
                    return None
                f.seek(0)
                plan = scan_gcode(chunked(f))
            if 100 not in plan["marks"]:  # the slicers end with "M73 P100 R0": the file may still be being written
                return None
        else:
            with zipfile.ZipFile(path) as zf:
                plates = {int(m.group(1)): i for i in zf.infolist() if (m := _PLATE_GCODE_RE.fullmatch(i.filename))}
                if not plates:
                    return None
                if len(plates) == 1:
                    plate = next(iter(plates))
                else:
                    plate = next((n for n in map(plate_from_name, names) if n in plates), None)
                    if plate is None:
                        plate, sure = 1 if 1 in plates else min(plates), False
                if plates[plate].file_size > PLAN_MAX:
                    return None
                with zf.open(plates[plate]) as f:
                    plan = scan_gcode(chunked(f))
        return {**plan, "plate": plate, "sure": sure} if plan["marks"] else None
    except Exception:  # noqa: BLE001 - a damaged or half written file must never get in the way of a print
        return None


def plan_files(
    files: list[tuple[str, str, float]], task_name: Any, gcode_name: Any, started: float, now: float
) -> list[tuple[str, bool]]:
    """Which files of ha-bambulab's cache, as (path, name, mtime), may be this print's: (path, sure), best first.

    A file touched since the print started counts; one of the same name from before only after PLAN_GRACE,
    because a newer one may still be downloading. A .gcode of another plate than the printed one never counts."""
    names = [task_name, None if _generic_gcode_name(gcode_name) else gcode_name]
    keys = {k for n in names if n and (k := _file_key(n, False))}
    plate = next((n for n in map(plate_from_name, (gcode_name, task_name)) if n), None)
    newest = sorted((f for f in files if plate is None or _cache_plate(f[1]) in (None, plate)), key=lambda f: -f[2])
    matches = [f for f in newest if _file_key(_CACHE_PLATE_RE.sub("", re.sub(r"^\d+-", "", f[1])), False) in keys]
    matches.sort(key=lambda f: f[1].lower().endswith(".gcode"))  # a .3mf first, else still newest first
    matched = {f[0] for f in matches}
    fresh = started - 60

    def of(name: str) -> bool:  # without a known plate only plate 1 is taken for sure
        return plate is not None or _cache_plate(name) in (None, 1)

    out = [(path, of(name)) for path, name, mtime in matches if mtime >= fresh]
    out += [(path, False) for path, _name, mtime in newest if mtime >= fresh and path not in matched][:1]
    if now - started >= PLAN_GRACE:
        out += [(path, of(name)) for path, name, mtime in matches if mtime < fresh]
    return out


def plan_scale(marks: dict[int, list[int]], percent: float, left: float, strict: bool = False) -> float | None:
    """How the printer's remaining minutes relate to the slicer's at the same percent; None = not this file.

    1.0 unless the print speed was changed on the printer and the firmware rescaled its time.
    `strict`, for a file that may be another print's: only times that agree count, never a rescaled one."""
    if not marks:
        return None
    below = [p for p in marks if p <= percent]
    high, low = marks[max(below) if below else min(marks)]
    if low - 2 <= left <= high + 2:
        return 1.0
    if high < 10 and not strict:  # too little left to compare ratios
        return 1.0 if max(low - left, left - high) <= 10 else None
    ratio = left / max(low if left < low else high, 1)
    if 0.9 <= ratio <= 1.1:
        return 1.0
    if strict:
        return None
    return ratio if 0.4 <= ratio <= 2.5 else None


def next_stop(stops: list[list[int]], left: float, scale: float) -> tuple[int, int, int] | None:
    """(R, layer, minutes to go) of the nearest pause that is still at least a whole minute away."""
    ahead = [(wait, r, layer) for r, layer in stops if (wait := round(left - r * scale)) >= 1]
    if not ahead:
        return None
    wait, r, layer = min(ahead)
    return r, layer, wait
