"""Quick check of the integration without Home Assistant installed.

Run from the repository root:  python tools/check.py
It checks Python and JavaScript syntax, the translation files, the notification texts
and the text tables of both card looks and the panel's own tabs in every language. The full tests (pytest) need
pytest-homeassistant-custom-component; GitHub runs them on every push.
"""
from __future__ import annotations

import ast
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
COMP = ROOT / "custom_components" / "bambu_filament_organiser"
PH = re.compile(r"\{(\w+)\}")
errors: list[str] = []


def flat(d: dict, p: str = "") -> dict:
    out = {}
    for k, v in d.items():
        if isinstance(v, dict):
            out.update(flat(v, p + k + "."))
        else:
            out[p + k] = v
    return out


def same(name: str, en: dict, tr: dict) -> None:
    for k in sorted(set(en) - set(tr)):
        errors.append(f"{name}: missing {k}")
    for k in sorted(set(tr) - set(en)):
        errors.append(f"{name}: extra {k}")
    for k in set(en) & set(tr):
        if isinstance(en[k], str) and isinstance(tr[k], str) and sorted(PH.findall(en[k])) != sorted(PH.findall(tr[k])):
            errors.append(f"{name}: {k} placeholders differ")


# Python syntax
for p in sorted([*COMP.glob("*.py"), *(ROOT / "tests").glob("*.py"), *(ROOT / "tools").glob("*.py")]):
    try:
        ast.parse(p.read_text(encoding="utf-8"), str(p))
    except SyntaxError as e:
        errors.append(f"{p.relative_to(ROOT)}: {e}")

# manifest
manifest = json.loads((COMP / "manifest.json").read_text(encoding="utf-8"))
if not re.fullmatch(r"\d+\.\d+\.\d+(b\d+)?", manifest.get("version", "")):
    errors.append("manifest.json: version must look like 1.2.3 (or 1.2.3b1 for a trial version)")

# translations: every file has the keys and placeholders of en.json
folder = COMP / "translations"
en = flat(json.loads((folder / "en.json").read_text(encoding="utf-8")))
langs = sorted(p.stem for p in folder.glob("*.json"))
for p in folder.glob("*.json"):
    try:
        same(f"translations/{p.name}", en, flat(json.loads(p.read_text(encoding="utf-8"))))
    except json.JSONDecodeError as e:
        errors.append(f"translations/{p.name}: {e}")
services = (COMP / "services.yaml").read_text(encoding="utf-8")
for name in re.findall(r"^([a-z_]+):\s*$", services, re.M):
    if f"services.{name}.name" not in en:
        errors.append(f"translations/en.json: service {name} has no name")

# notification texts (messages.py), loaded without Home Assistant
src = (COMP / "messages.py").read_text(encoding="utf-8")
tree = ast.parse(src)
msgs = next(ast.literal_eval(n.value) for n in tree.body if isinstance(n, ast.AnnAssign) and getattr(n.target, "id", "") == "MESSAGES")
for lang, table in msgs.items():
    same(f"messages.py {lang}", msgs["en"], table)

# the frontend: syntax, and the text tables in every language
card = COMP / "frontend" / "card.js"
classic = COMP / "frontend" / "card-classic.js"
node = shutil.which("node")
if node:
    views = [COMP / "frontend" / name for name in ("charts.js", "shopping.js", "now.js")]  # views of the panel, own text tables
    for js in (card, classic, *views, COMP / "frontend" / "panel.js"):
        r = subprocess.run([node, "--check", str(js)], capture_output=True, text=True)
        if r.returncode:
            errors.append(f"{js.name}: {r.stderr.strip()[:300]}")
    script = r"""
const s = require("fs").readFileSync(process.argv[1], "utf8");
const head = `const ${process.argv[2]} = {`, a = s.indexOf(head), b = s.indexOf("\n};\n", a);
const L = eval("(" + s.slice(a + head.length - 1, b + 2) + ")");
const flat = (o, p = "") => Object.entries(o).flatMap(([k, v]) => typeof v === "object" ? flat(v, p + k + ".") : [[p + k, v]]);
console.log(JSON.stringify(Object.fromEntries(Object.entries(L).map(([l, t]) => [l, Object.fromEntries(flat(t))]))));
"""
    # (RATE_L: the texts of the filament ratings, in card.js only)
    for js, var in ((card, "L"), (card, "RATE_L"), *((j, "L") for j in (classic, *views))):
        name = js.name if var == "L" else f"{js.name} {var}"
        r = subprocess.run([node, "-e", script, str(js), var], capture_output=True, text=True)
        if r.returncode:
            errors.append(f"{name} text table: {r.stderr.strip()[:300]}")
            continue
        tables = json.loads(r.stdout)
        for lang, table in tables.items():
            same(f"{name} {lang}", tables["en"], table)
        # every language of the translation files has a card table (zh-Hans -> zh, nn -> nb)
        for lang in langs:
            key = {"zh-Hans": "zh", "nn": "nb"}.get(lang, lang)
            if key not in tables:
                errors.append(f"{name}: no text table for {lang}")
        for lang in tables:
            if lang not in {"zh", *langs}:
                errors.append(f"{name}: {lang} has no translations/{lang}.json")
else:
    print("node not found: the card files are not checked")

for lang in langs:
    key = {"zh-Hans": "zh", "nn": "nb"}.get(lang, lang)
    if key not in msgs:
        errors.append(f"messages.py: no texts for {lang}")

if errors:
    print("\n".join(errors))
    sys.exit(1)
print(f"ok: version {manifest['version']}, {len(langs)} languages ({', '.join(langs)})")
