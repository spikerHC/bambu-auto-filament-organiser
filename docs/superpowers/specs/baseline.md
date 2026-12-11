# Baseline: what the integration already does (1.3.0)

Starting point for brainstorming and plans (Superpowers `brainstorming`, `writing-plans`). Read this instead of the code to learn what exists; open code only for the part a change touches. File map, conventions and pitfalls are in [`CLAUDE.md`](../../../CLAUDE.md) and are not repeated here. Keep this file current when a release adds or removes a feature (update the version in the title).

## Purpose and hard limits

- Home Assistant custom integration (HACS Default since 27 Nov 2026), domain `bambu_filament_organiser`. Keeps a filament inventory and subtracts the grams of every Bambu Lab print from the spool in the AMS slot that printed it; warns when a colour runs low.
- **Read only.** Reads the printer through ha-bambulab (`bambu_lab`). It never controls the printer and never writes AMS slots: A1 firmware (Bambu authorization since 1/2025) blocks `bambu_lab.set_filament` over the cloud, and the owner does not want LAN/Developer mode. Slot type/colour are set in Bambu Studio or Handy.
- Bambu Lab printers only. Several printers can share one inventory.
- No runtime requirements (`manifest.json` `requirements: []`); after_dependencies `bambu_lab`, `mobile_app`, `notify`.

## Architecture in one picture

```
ha-bambulab entities ──state changes──▶ FilamentManager (one per printer entry)
                                         │  _start_job / _finish_job / _apply_usage
                                         │  checks: _check_enough, _check_low, _check_tray, _check_dry, humidity
                                         ▼
                                   Inventory (one per HA, shared) ──▶ HA Store (one file for the domain)
                                         │
             services (__init__.py) ◀────┼────▶ websocket bambu_filament_organiser/subscribe ──▶ card.js / panel.js
                                         └────▶ entities (sensor, select, binary_sensor), events, notifications
```

- `manager.py` holds all behaviour; `logic.py` holds pure, HA-free functions (unit tested). Everything user-visible is translated (see Languages).
- Timers: per-minute tick (`_on_minute`: energy, snooze), midnight (`_on_midnight`), daily Filament Manager check (`FM_DAILY_HOUR`), nightly backup (`BACKUP_HOUR`), 2 min after start `fm_fill_products`. Bus listeners: `tag_scanned`, `mobile_app_notification_action`.

## Setup (config flow)

- Finds ha-bambulab printers and their AMS entities by unique_id (`discovery.py`, works with any entity language); manual entity pick as fallback.
- Options (`_default_options` in `config_flow.py`): low threshold (200 g), notify targets + per-type targets (`notify_by_kind`), notification types on/off (`notify_kinds`, all on except `print_done`), persistent notification, auto assign, count failed prints, check before print, energy price (fixed or price entity), printer power (W) or energy sensor or power sensor (W summed to kWh), daily FM check, dry reminder days, humidity sensor + max.

## Inventory (shared)

- **Spool** fields: see `SPOOL_FIELDS`. Key ones: `code`, `material` (base material: codes, pairing, stats), `product` (exact line, e.g. "PLA Basic"; empty when it repeats the material; since 1.2.0), `brand`, colour + colour name, finish, net/remaining grams, tare, price, slot, archived, `fm_id`.
- **Spool codes**: material letter + variant + colour abbreviation, ~50 brand abbreviations (`logic.next_code`, `color_abbr`). Printed labels must keep their code: never change existing outputs of `color_abbr`.
- Brands with empty spool weights (tares), custom materials, **templates** (`templates`, `TEMPLATE_FIELDS`; `add_spool` takes `template`), ordered marks (`ordered`), low snooze (`low_snooze`).
- Weighing: kitchen scale weight minus tare sets remaining grams exactly.
- QR/NFC labels (`tag_scanned`), label sheet in the card (`openLabels`, vendored `qrcode.js`).
- CSV import (`import_spools`, yes words `logic._TRUE`).
- **Bambu Filament Manager import** (ha-bambulab 3.0 `Filament Inventory`): preview, import, undo, link with an existing spool, optional daily check for new spools, fills empty `product`. Never overwrites user spools/weights; handles Bambu replacing entry ids (see CLAUDE.md pitfall).
- AMS pairing: unknown spool in a slot gets candidates (`logic.candidates`/`pick_auto`); auto assign when exactly one fits; otherwise a notification with "It is …" phone buttons. Spools new from the AMS get a colour name from `_COLOR_NAMES`.

## Per printer

- Slots (AMS 1–4 per unit, external spool `ext`), prints history, monthly statistics, current job, `last_job`.
- **Gram counting** (in order): per-slot weights from the *print weight* sensor → single slot in the job AMS mapping → single active slot → recorded *without slot* + notification. Spool swaps during a print split grams by progress (`split_by_swaps`). Stopped prints counted by progress; failed prints counted unless `count_failed` is off. Stale values from the last print at job start are ignored (`job["stale"]`, `_job_data_fresh`).
- Print history: revert (`revert_print`), edit / move grams to another spool (`edit_print`).
- **Costs**: filament cost per print from spool price; energy from fixed price or price entity (time of use), from printer power, energy meter or power sensor. Print cost and monthly cost entities.
- **Statistics**: monthly usage by material/brand/colour (`add_to_month`, `add_breakdown`), statistics dialog.

## Checks and notifications

Types (`const.NOTIFY_KINDS`): `low`, `not_enough`, `print_done`, `empty`, `unassigned`, `slot`, `dry`, `humidity`, `fm_new`. Each type can be switched off and has its own targets; tag scan notices always go out. Persistent notification optional; mobile notifications use tags so a warning can be taken back (`_dismiss`).

- Low stock per colour (threshold), phone buttons *Ordered* / *Remind tomorrow* / *Open*.
- Not enough filament at print start (gated by fresh job data; withdrawn when it no longer holds).
- Slot mismatch (AMS tray type/colour vs assigned spool) → binary sensor + notification.
- Dry reminder N days after drying; AMS humidity above max.
- Print finished with cost line (off by default).

Events: `bambu_filament_organiser_print_recorded`, `_low_filament`, `_not_enough_filament`.

## Entities

Per slot: sensor `slot` (assigned spool, remaining), select `spool` (assign), binary sensor `mismatch` (`_ext` variants for the external spool). Per printer: `stock`, `low`, `last_print`, `print_count`, `unassigned`, `print_cost`, `month_usage`, `month_cost`.

## Services (`bambu_filament_organiser.*`)

`add_spool`, `update_spool`, `remove_spool`, `assign_slot`, `weigh_spool`, `set_empty_spool_weight`, `set_brand`, `set_material`, `save_template`, `remove_template`, `import_spools`, `add_spool_from_slot`, `filament_manager_preview`, `filament_manager_import`, `filament_manager_undo`, `revert_print`, `edit_print`, `get_inventory`, `mark_ordered`, `backup`, `restore`. Slot actions take optional `printer` (name or serial).

## Backup

`backup` returns the inventory JSON (optionally saves a file); `restore` checks it (`logic.backup_error`) and maps printers (`map_backup_printers`). Nightly file backup to `config/bambu_filament_organiser/backups`, keeps `BACKUP_KEEP` = 7. Card dialog `openBackup`.

## Card and panel

- Lovelace card `custom:bambu-filament-organiser-card`, live over the websocket, renders only changed sections. Config: `title`, `sections` (`overview`, `printer`, `ams`, `code`, `low`, `shelf`, `history`), `scheme` (`default`, `bambu`, `bambu_light`), optional printer, `progress_color` (fixed / thresholds with interpolation), `active_spool_color` (filament colour / hex). Visual editor via `ha-form`.
- Sections: overview tiles; live print (progress, grams, cost); AMS with colour glow and remaining ring; code field (type a spool code to open/assign); low stock (colour lines with ordered chip, then single spools); shelf grouped by material / brand / brand + type / colour; prints history.
- Dialogs: spool details (weigh, save as template), add/edit (from template, camera colour with white paper calibration), templates, edit print, statistics, labels, brands, materials, CSV import, backup, Filament Manager.
- Sidebar panel `panel.js`: the card with all sections plus a colour scheme select (stored in `localStorage` `bfo-scheme`). Ko-fi cup next to the shelf heading.
- Preview without HA: `tools/preview/` (demo data, `shot.js` screenshots).

## Languages

20 languages, 21 translation files (`nn` copies `nb`): en, de, fr, es, it, pt, pt-BR, ro, nl, sv, da, nb, nn, fi, is, pl, cs, sk, ru, zh-Hans, ja. No Hindi. Every text change goes into translations, `messages.py` and the card `L` table (details in CLAUDE.md).

## Verification

- `python tools/check.py` (syntax, version, every language table) must print `ok`.
- `pytest` (needs `pytest-homeassistant-custom-component`, use a venv): `tests/test_logic.py` (23 tests, pure logic), `tests/test_integration.py` (37 tests, fake A1 + AMS lite in `conftest.py`).
- Card screenshots: `node tools/preview/shot.js <lang> <scheme> <width> <out.png>` (en 1470, fi 390).
- CI (`.github/workflows/validate.yml`): hassfest, HACS, pytest.

## Known limitations and open issues

- AMS slots cannot be written (firmware, see above).
- Grams are the slicer estimate, not measured; weigh for exact values.
- AMS 3H/3P racks (slots 5–9): grams not verified. ha-bambulab 3.0 beta4+ publishes them as `AMS 3H Tray n` / `AMS 3P Tray n` with mapping `ams` 33/32, which our slot parsing does not know yet. Decision: wait for stable ha-bambulab 3.0.0, then fix.
- Card websocket: `_subscribe` sets `_unsub` only after `await`, so `set hass` followed by `connectedCallback` can open two subscriptions (more renders over time). Known, not fixed yet.

## Backlog (agreed, not built)

- Panel header: add *Progress colour* (`progress_color`) and *Printing spool frame* (`active_spool_color`) next to the colour scheme, stored in `localStorage` like the scheme (panel has no card editor).
- AMS 3H/3P key support after stable ha-bambulab 3.0.0.
- Spoolman only if users ask for it.

Rejected (do not propose): shopping list, run-out prediction, waste % surcharge, HA to-do list, controlling the printer.

## Release process

Version in `manifest.json`; commit `X.Y.Z: …`; PR to `main`; the owner creates the GitHub release/tag. Ask before preparing a release. Release text goes to project files `release-vX.Y.Z.md`.
