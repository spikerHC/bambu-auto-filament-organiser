# CLAUDE.md

Notes for working on this repository without reading all of it. Read this first, then open only the part of a file you change (`grep -n` for the name, then read that range). Keep this file current: when you add, move or rename a file, a function, a stored field or a language, update the matching section here in the same commit.

## What it is

Home Assistant custom integration (HACS Default) that keeps a filament inventory and subtracts the grams of every Bambu Lab print from the spool in the AMS slot that printed it. Domain `bambu_filament_organiser`. It only **reads** the printer through ha-bambulab (`bambu_lab`); it never controls the printer or writes AMS slots (Bambu Lab A1 firmware blocks that, and LAN mode is not wanted).

Owner: Tomas (GitHub `spikerHC`). Chat with him in Slovak; code, comments, README, release notes and translations source are English.

## Files

`custom_components/bambu_filament_organiser/`

| File | Lines | What is in it |
|---|---|---|
| `manager.py` | ~1700 | All behaviour. `Inventory` (one per HA: spools, brands, tares, materials, shared by all printers; QR/NFC tag handling `_on_tag`, `_on_tag_action`; daily Filament Manager check `_fm_daily`; phone notification buttons `_on_notice_action` (`ACT`: assign/new (spool from the AMS report)/past/ordered/snooze), `set_ordered`; backup `backup`/`async_backup_file` (nightly `_daily_backup`, `BACKUP_KEEP`)/`async_restore`). `PrinterData` (per printer view; keys in `SHARED_KEYS` live in the inventory). `FilamentManager` (one per printer entry): state listeners `_on_change`/`_on_status`, print start/finish `_start_job`/`_finish_job`/`_apply_usage`, not enough filament check `_check_enough` (gated by `_job_data_fresh`), energy `price_now`/`_energy_tick`/`_cost`, AMS checks `_check_tray`, low stock `_check_low` (buttons Ordered / Remind tomorrow, snooze in `low_snooze` checked by `_on_minute`), drying `_check_dry`, humidity `_on_humidity`, notifications `_notify`/`_dismiss` (type on/off `notify_on`, targets per type `notify_targets`, phone buttons `actions=` and `_open_action`, print finished `_notify_done`, `_cost_line`), power sensor (W) added up to kWh `_power_step` (`data["power"]`, `has_meter`), spool CRUD `async_add_spool`…, print history `async_revert_print`/`async_edit_print` (move grams to another spool), grams a slot printed without a spool in the last `PAST_DAYS` offered to the spool assigned later `_past_unassigned`/`_offer_past`/`async_assign_past` (phone button, `notices["past_<slot>"]` stops repeats), progress per active slot `job["seg"]` (in `_snapshot`, used by `split_print` when there are no grams per slot), `fm` flag in the snapshot `_fm_known` (cached a minute), Filament Manager import `fm_preview`/`async_fm_import`/`async_fm_undo`, exact filament type for spools imported before 1.2 `fm_fill_products` (2 min after start, daily, on preview; fills only an empty `product`), spool templates `templates`/`_template`/`async_save_template`/`async_remove_template` (`TEMPLATE_FIELDS`; `async_add_spool` takes `template`), statistics `stats`, card payload `snapshot_for_panel`/`_snapshot`. |
| `logic.py` | ~1000 | Pure functions, no HA (tested in `tests/test_logic.py`): grams per slot `weights_by_slot`/`split_print` (breakdown → single mapped slot → `segments` → single active slot → unassigned)/`split_by_swaps`, slot ids `slot_from_unit`/`slot_from_mapping`/`slot_from_weight_key` (rack AMS: weight keys `AMS 3H Tray n`/`AMS 3P Tray n` and flat ids 28–36/37–43 of ha-bambulab 3.0 go to AMS number `rack`), spool codes `code_prefix`/`color_abbr`/`next_code`/`is_auto_code`/`migrate_codes`, brand abbreviations, pairing `candidates`/`pick_auto`/`exact_matches`, Filament Manager plan `fm_plan`, product line `product_name` (used by `fm_spool` and AMS spools), default template name `template_name`, colour names `_COLOR_NAMES`/`guess_color_name`/`lang_key`, costs `material_cost`/`energy_cost`/`to_per_kwh`/`price_slice`, statistics `add_to_month`/`add_breakdown`/`backfill_breakdown`, CSV yes/no `truthy`, notification type of a notice id `notice_kind`, `duration_text`, power `integrate_power`/`to_watts`, backup check `backup_error`/`map_backup_printers`. |
| `__init__.py` | ~340 | Service handlers (`add_spool`, `update_spool`, … `revert_print`, `edit_print`, `filament_manager_*`, `set_brand`, `set_material`, `save_template`, `remove_template`, `mark_ordered`, `backup`, `restore`) with voluptuous schemas, websocket `ws_subscribe` (pushes the snapshot to the card), entry setup/unload, panel registration `_register_panel`. |
| `config_flow.py` | ~260 | Finds ha-bambulab printers (`discovery.py`), manual entity pick, options flow (`_default_options` lists every option; `notify_kinds` and the `notify_by_kind` section, one target list per type in `NOTIFY_KINDS`). |
| `discovery.py` | ~100 | Finds printer and AMS entities of ha-bambulab by unique_id (entity names can be in any language). |
| `const.py` | ~150 | Option keys `CONF_*`/`DEFAULT_*`, `MATERIALS`, `FINISHES`, `MULTI_COLOR`, `BRANDS`, tares, `COLOR_MATCH`. |
| `sensor.py`, `select.py`, `binary_sensor.py`, `entity.py` | small | Entities: slot, stock, low, last print, count, unassigned, print cost, month usage/cost; slot spool select; slot mismatch problem sensor. |
| `messages.py` | ~670 | Notification texts `MESSAGES[lang][key]` and `text()`, `slot_label()`. |
| `services.yaml` | | Action fields (names and descriptions come from translations). |
| `translations/*.json` | | Config, options, entities, actions, exceptions, selector options. 39 files. `strings.json` is generated locally and git-ignored; never commit it. |
| `frontend/card.js` | ~1500 | Lovelace card `custom:bambu-filament-organiser-card` and its editor. Top: constants (`ALERT`/`alertOf`/`ALERT_ICON`/`ALERT_COLOR`: paused amber and failed red badge, banner `.alertbar`, ring and overview tile; failed only for `ALERT_FAILED_MS` after the state changed, the badge stays), `langOf`, the text table `L` (one entry per language), helpers (`progressColor`/`progSteps`, `activeFrame` for the card options `progress_color`/`active_spool_color`), spool drawing (`reel`, `pile`, `FX`, `FLANGE`), `STYLE` (CSS). Class `FilamentOrganiserCard`: `render` (full) and `_renderLive` (only changed sections), sections `sec_overview` (tiles on top)/`liveHtml`/`sec_ams` (`slotHtml`: colour glow, remaining ring)/`sec_code`/`sec_low` (colour lines with `ordChip`, then single spools `lowSpools`/`lowSpoolsHtml`, `LOW_SHORT` rows until *Show more*)/`sec_shelf` (group by material/brand/`type`/colour; `type` = brand + `typeName` (finish words in the material folded into the localised finish) in a `.gflow` grid of blocks, `.s2`/`.s3` spans capped by `@container gf`; colour groups `colorGroup`/`CG`)/`sec_history` (`.hist` scroll window sized by `_fitHistory`, `_observeLayout`), `bind` (event handlers), history chip `.nosp` (grams without a spool, opens `openPrint`), empty shelf offers the Filament Manager import when `fm`, dialogs `openSpool` (*Save as template*)/`openEdit` (add mode: *From template* select, `tplPreset`)/`openTemplates`/`openWeigh`/`openPrint` (edit a print; parts without a spool get the spool now in the slot as a suggestion, `printSuggest`)/`openStats`/`openLabels`/`openBrands`/`openMaterials`/`openImport`/`openBackup`/`openFm` (per row *Link with an existing spool* select `data-lk`). Editor `FilamentOrganiserCardEditor`: `ha-form`; `flat` turns `progress_color`/`active_spool_color` into flat `pc_*`/`ac_*` fields (three steps, `PROG_PRESET`) and `_changed` writes them back. |
| `frontend/panel.js` | ~120 | Sidebar panel: the card with all sections, a colour scheme switch and a 🎨 popover for `progress_color`/`active_spool_color` (plain fields from `Card.colorFields`/`Card.colorConfig`, which share `FilamentOrganiserCardEditor.flat`/`unflat` with the card editor; stored in localStorage `bfo-panel-colors`, scheme in `bfo-scheme`). Preview: `tools/preview/panel.html`. `tools/preview/index.html?status=pause` (or `shot.js … <status>`) shows another print state. |
| `frontend/qrcode.js` | | Third-party QR generator (MIT). Do not edit or read. |
| `brand/` | | Integration icon shown by Home Assistant 2026.3+ (not in home-assistant/brands): `icon.png` 256 px, `icon@2x.png` 512 px, `dark_icon.png`/`dark_icon@2x.png` for dark themes, transparent background. Sources `docs/brand/icon.svg`/`dark_icon.svg` (spool with filament going to a nozzle, 1.3.2); render each at 256 and 512 px. No Bambu Lab logo or other trademarks. |

Other: `tests/` (pytest, `conftest.py` fakes a Bambu A1 with AMS lite), `tools/check.py` (quick check, see below), `tools/preview/` (card preview with demo data), `docs/images/` (README screenshots), `.github/workflows/validate.yml` (hassfest, HACS, pytest).

## Data flow

1. ha-bambulab entities (print status, print weight, per-slot weights, AMS trays, progress, temperatures) change.
2. `FilamentManager._on_change`/`_on_status` start a job (`_start_job`, energy counted each minute by `_energy_tick`) and at the end `_finish_job` splits the grams per slot (`logic.split_print`, swaps by progress) and subtracts them from the assigned spools (`_apply_usage`), records the print with its cost, updates monthly statistics, checks low stock and saves.
3. `_update` pushes a new snapshot (`_snapshot`) to every subscribed card over the websocket; the card re-renders only changed sections.
4. Card actions call the services in `__init__.py`, which call `FilamentManager`/`Inventory` methods.

Storage: one HA `Store` for the domain. Inventory data (spools, brands, tares, materials, `templates`, `fm_seen`, `fm_offer`, `ordered`, `low_snooze` …) is shared; slots, prints, months, current job and `last_job` (what the printer still shows after the last print) are per printer entry. Add new stored fields with a default in `_empty_data` and, for spools, in `SPOOL_FIELDS`; old stores must keep loading. Spool `material` is the base material (codes, AMS pairing, statistics); `product` (1.2.0) is the exact product line ("PLA Basic", "PLA+ 2.0"), empty when it only repeats the material; the card shows `product || material`.

## Languages (39 files, 37 languages + 2 variants)

en, de, fr, es, it, pt, pt-BR, ro, nl, sv, da, nb, nn, fi, is, pl, cs, sk, ru, zh-Hans, ja, and since 1.5.0 uk, hu, ko, zh-Hant, tr, hr, sl, sr, sr-Latn, bg, el, lt, lv, et, ca, vi, id, th. `nn` is a copy of `nb`; `sr-Latn` is `sr` (Cyrillic) transliterated to Latin. Tomas does not want Hindi, Arabic or Hebrew (no right-to-left layout).

Every new or changed user-visible text goes into **all** of these places, never with English left in another language:

1. `translations/<lang>.json` – all 39 files, same keys and same `{placeholders}` as `en.json`.
2. `messages.py` `MESSAGES` – keys en, de, fr, sk, cs, pl, ru, es, zh, ja, it, ro, pt, pt-BR, nl, sv, da, nb, fi, is, uk, hu, ko, zh-Hant, tr, hr, sl, sr, sr-Latn, bg, el, lt, lv, et, ca, vi, id, th.
3. `frontend/card.js` `L` – same keys as `messages.py` (zh for zh-Hans; `"pt-BR"`, `"zh-Hant"`, `"sr-Latn"` quoted).
4. Colour names for spools from the AMS: `logic._COLOR_NAMES` (13 entries per language) and, for a new language, where "light" goes: before with a space (default), `_NO_SPACE` (zh, zh-Hant, ja), `_LIGHT_AFTER` (Rosso chiaro), `_LIGHT_JOINED` (Hellrot, Világospiros, Светлоцрвена), `_LIGHT_AFTER_JOINED` (Thai แดงอ่อน); CSV yes words in `logic._TRUE`. `_latin_color` turns names without Latin letters back into English for spool codes, so a new script needs its names in `_COLOR_NAMES`.

Lookup: full code first (pt-BR, zh-Hant, sr-Latn), then the base (pt, zh → Simplified), `nn`/`no` → `nb`, `zh-TW`/`zh-HK` → `zh-Hant`, else en (`logic.lang_key`/`_LANG_ALIAS`, `langOf` in card.js). CSV column names in the import hint stay English (they are the real headers). `tools/check.py` and `tests/test_logic.py` (`LANGS`, card keys) list every language; add a new one there too.

## Versions and releases

- Version is `version` in `manifest.json` (semver). Every change users should get needs a bump.
- Claude commits and pushes to `main`. **Tomas creates the GitHub release/tag** (`vX.Y.Z`) himself. HACS installs only releases and shows the README of the release, so nothing reaches users until he releases.
- Write the release text to `/mnt/project-files/bambu-auto-filament-organiser/release-vX.Y.Z.md` (Tag, Title, then "What's new"; end with the HACS update line) and attach it in the reply.
- Commit messages: `X.Y.Z: what changed`. GitHub GraphQL is blocked here, so `gh release list`/`gh pr` fail; use `gh api repos/spikerHC/bambu-auto-filament-organiser/...` (REST). CI status: `gh api repos/spikerHC/bambu-auto-filament-organiser/commits/<sha>/check-runs`.
- Do not ask HACS maintainers for reviews.

## Known pitfalls

- **Card CSS lives in one shadow DOM.** Class names collide across sections: `.stats` is the print figures in the printer section, the statistics dialog list is `.statl`. Search `STYLE` for a class before adding one.
- **Wide layout heights.** The prints list (`.hist`) gets a `max-height` from `_fitHistory` so the side column ends with the printer/AMS column (min `HIST_MIN`); a ResizeObserver re-fits it. `.hist` scrolls (`overflow-y:auto`, set by `_fitHistory`) only while it has that cap, and has no `overscroll-behavior`: an uncapped scroll box with `contain` blocked page scrolling over the list (1.3.1). On narrow cards CSS hides rows after the fifth until *Show more* (`HIST_SHORT`, keep the `nth-child(n+6)` rules in sync).
- `_subscribe` keeps the subscription promise in `_unsub` at once (set hass + connectedCallback come back to back; awaiting first opened two subscriptions) and does not render while the card is out of the DOM (`_stale`).
- `display:flex` on a class overrides the `hidden` attribute; the card has `[hidden]{display:none!important}`, keep it.
- Long texts in other languages (Finnish, Icelandic, Portuguese) must wrap; check the card at phone width (390 px) after layout changes.
- The card file is cached by browsers and the HA app; the panel loads `card.js` with the version query, so a version bump is what makes users see a new card.
- **Stale values at the start of a print.** Until the next print really starts, ha-bambulab still shows the last print: progress 100 % and its grams. `_start_job` stores them in `job["stale"]` (total, weights, AMS mapping from `data["last_job"]`, else what the sensors show at the start; progress else 100 %); `_snapshot` ignores that progress until it changes. Without this, a spool changed while the print prepares got none of the grams (fixed in 1.0.1). The task name changes a moment before the AMS mapping, and progress can reset to 0 while the grams are still the last print's, so the not enough filament check (`_check_enough`) runs only when `_job_data_fresh`: new grams per slot (or a new total with a new mapping), or the status is `running`/`pause` (`PRINTING_STATES`, `_printing`) with fresh progress. Active trays are collected only while printing. The check runs again when the job's grams or slots change and takes a warning back (`_dismiss`, mobile tag) when it no longer holds (issue #2, fixed in 1.0.2).
- Grams per slot on AMS 3H/3P racks are read from the ha-bambulab 3.0 keys (`AMS 3H Tray n`, units 32/33 in the mapping) but not verified on a real printer yet; do not change that mapping without a report from a user with such a printer. Only one rack AMS per printer is supported (`discovery.rack_number`).
- The Filament Manager import needs ha-bambulab 3.0 (`Filament Inventory` entry); it must never overwrite spools or weights the user already has. Bambu replaces entries (new id, e.g. once the RFID is read): `fm_plan` lets a spool whose `fm_id` is no longer in the Filament Manager pair as *same* again, `async_fm_import` lets a link replace such a stale id (never a live one), a link wins over an add of the same entry, and `fm_last.before` puts the old id back on undo (issue #2).
- Spool codes: `color_abbr` must keep giving the same code for names that already worked (existing labels are printed); add new behaviour only for cases that were not handled.
- A new notification type needs its notice id in `logic.notice_kind`, the type in `const.NOTIFY_KINDS` and its name in every translation (`selector.notify_kind` and `options.step.init.sections.notify_by_kind.data`); notices without a type (tag scans) always go out.
- `qrcode.js` is vendored; leave it alone.

## Mandatory last step of every session that changed code

Before the final reply, always:

1. `python tools/check.py` – Python and JS syntax, manifest version, every translation file, `messages.py` and the card text tables in every language. Must print `ok`.
2. `python -m pytest -q -p no:logging` if `pytest-homeassistant-custom-component` is installed (`pip install pytest-homeassistant-custom-component` takes a few minutes). If it cannot run here, say so and rely on step 4.
3. When the card changed: serve the repo root (`python3 -m http.server 8766`) and run `node tools/preview/shot.js <lang> <scheme> <width> <out.png>` for at least `en` at 1470 and `fi` at 390; it fails on page errors, buttons outside the card or horizontal scrolling. Look at the screenshot.
4. After pushing, check that the GitHub checks (hassfest, HACS, tests) pass for the commit and fix them before telling Tomas the version is ready.

Report what was checked in the reply. Never say something works without having run it.
