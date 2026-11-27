# Bambu Auto Filament Organiser

[![hacs_badge](https://img.shields.io/badge/HACS-Default-41BDF5.svg)](https://github.com/hacs/integration)
[![Validate](https://github.com/spikerHC/bambu-auto-filament-organiser/actions/workflows/validate.yml/badge.svg)](https://github.com/spikerHC/bambu-auto-filament-organiser/actions/workflows/validate.yml)

A filament inventory for Home Assistant that **counts down the grams after every print** on a Bambu Lab printer with AMS, warns you when a colour is running low and notices when somebody puts a spool into the AMS without adding it to the inventory.

No helpers, no automations, no YAML: install it, pick your printer, add your spools.

Languages (10): English, Deutsch, Français, Slovenčina, Čeština, Polski, Русский, Español, 简体中文 (Simplified Chinese), 日本語 (Japanese). The integration, the dashboard card, the panel and the notifications follow the language of your Home Assistant profile.

![Dashboard card on a wide screen: live print with cost, AMS slots, spool code, colours running low, prints of the month and the spool shelf](https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/card-wide.png)

## What it does

- **Finds your printer by itself.** It reads the entities of the [Bambu Lab integration (ha-bambulab)](https://github.com/greghesp/ha-bambulab): print status, print weight and every AMS slot. Entity names in any language work, because it matches them by their internal ids. If it cannot find them, you can pick the entities by hand.
- **Counts the grams per slot.** When a print finishes, the weight from the slicer is split per AMS slot and subtracted from the spool that is in that slot. Failed or cancelled prints subtract only the part that was printed. Home Assistant restarts during a print are handled.
- **Spool swapped during a print?** Change the spool of the slot while printing and the grams are split between the old and the new spool by print progress.
- **Inventory in Home Assistant.** A *Filament* panel in the sidebar lists your spools (brand, material, colour, finish, net weight, remaining, empty spool weight, price, location, note) with short codes like `A-BLA-BL` (black PLA from Bambu Lab) or `G-RED-SUN-2` (second full spool of red PETG from Sunlu). About 50 well known brands are built in, and you can add your own.
- **Weigh a spool.** Put it on a kitchen scale and type the weight, in the spool editor or with *Weigh*; the empty spool weight is subtracted (known values for Bambu Lab 250 g, Sunlu 200 g, Prusament 193 g, eSun 220 g, otherwise 200 g; you can save your own per brand).
- **Spool put into the AMS without the inventory?** If the AMS reports a filament that does not match the spool in the inventory, you get a notification and a problem sensor turns on. When exactly one spool in stock matches (material and colour), it is assigned automatically.
- **Print cost.** Every print gets its cost: the filament it used (spool price divided by its net weight) plus the energy (printer power × print time, or the real use measured by the energy sensor of a smart plug). The running print shows the expected cost, the history keeps the cost of each print.
- **Check before a print.** When a print starts and the spool in a slot has less filament than the print needs, you get a notification right away (and an event for your own automations), not when it runs out.
- **Monthly statistics.** Filament used and print costs of the current month as sensors, ready for statistics graphs; the last 12 months are in the attributes.
- **Export and import.** Save the whole inventory as a CSV file, or fill the inventory from a CSV file (Excel, LibreOffice, Google Sheets). Spools whose code is already in stock are updated.
- **Low filament warnings** when the total of one colour (all spools of the same material, colour and finish) drops to 200 g (configurable), as a Home Assistant notification and on your phone through the Home Assistant app.

## Requirements

- Home Assistant 2025.1 or newer
- A Bambu Lab printer added with the [Bambu Lab integration](https://github.com/greghesp/ha-bambulab) (cloud or LAN mode). Works with read-only access to the printer: nothing is ever sent to the printer.
- Only Bambu Lab printers are supported.

## Installation

### HACS (recommended)

[![Open your Home Assistant instance and open this repository in HACS.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=spikerHC&repository=bambu-auto-filament-organiser&category=integration)

1. Open HACS and search for **Bambu Auto Filament Organiser** (or use the button above).
2. **Download**, then restart Home Assistant.
3. **Settings → Devices & services → Add integration → Bambu Auto Filament Organiser.**

### Manual

Copy `custom_components/bambu_filament_organiser` into `config/custom_components/` and restart Home Assistant.

## Setup

1. Add the integration. It shows the printer and AMS slots it found; confirm.
2. Open **Filament** in the sidebar and add your spools (or press *Add as new spool* on a slot the AMS reports).
3. Choose which spool is in which slot (panel, or the `select.filament_slot_N_spool` entities).
4. **Configure** the integration to set the warning limit and pick your phone (`mobile_app_…`) for notifications. There you also set the electricity price per kWh, the average printer power (about 100 W for an A1 or P1 with PLA) and, if the printer is on a smart plug, its energy sensor.

## Dashboard card

The integration brings its own card, nothing else to install. **Edit dashboard → Add card → Bambu Auto Filament Organiser**, or in YAML:

```yaml
type: custom:bambu-filament-organiser-card
sections: [printer, ams, code, low, shelf, history]   # pick and order what you want
# title: Filament
# history_rows: 10
# scheme: bambu          # colour scheme: default (Home Assistant), bambu (dark, green accent) or bambu_light
```

The card also has a visual editor for the title, the colour scheme and the sections. The *Filament* panel has a scheme picker in its header.

- **printer**: live progress, layer, time left and finish time, grams for the job and still needed, nozzle and bed temperature, and whether the spool that is printing has enough filament left.
- **ams**: every AMS slot and the external spool with a spool drawing that empties as the filament runs out, what the AMS reports, warnings with "Is it …?" suggestions and *New spool from AMS*.
- **code**: type the code from the spool label (for example `A-BLA-BL-2`) to find the spool and put it into a slot with one tap. An unknown code opens *Add spool* with material and finish already filled in from the code.
- **low**: colours at or under the warning limit.
- **shelf**: all spools grouped by material with search and filters; tap a spool for details, weighing, editing and moving it to a slot. *Brands* edits brand abbreviations and empty spool weights, *Export CSV* and *Import CSV* save and load the inventory.
- **history**: grams and cost of this month, recent prints with the grams per spool, the cost and an undo button.

The *Filament* side panel shows the same card with every section.

| Phone | Spool code | Spool editor with the scale |
|---|---|---|
| <img src="https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/card-phone.png" alt="The card on a phone" width="260"> | <img src="https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/code.png" alt="A spool found by its code, with buttons to put it into a slot" width="300"> | <img src="https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/spool-editor.png" alt="Spool editor: the weight on the scale minus the empty spool gives the remaining filament" width="300"> |

On a wide screen (card wider than about 1200 px) the card splits into two columns: printer and AMS on the left, spool code, low colours and prints on the right, and the shelf across the whole width below. To give the card the whole page on a dashboard, put it in its own view with the view type **Panel (single card)**. In a Sections view it takes the full width of its section.

### Spool codes

`<material><variant>-<colour>-<brand>[-n]`: material A = PLA, G = PETG, L = PCTG, T = TPU, B = ABS, S = ASA, C = PC, N = PA (N6 = PA6, N12 = PA12, NH = PAHT), Q = PPA, E = PET, F = PPS, Y = PP, M = POM, K = PEEK, J = PEKK, I = PEI, V = PVA, O = BVOH, H = HIPS; variant P = PLA+, K = carbon fibre, F = glass fibre, B = PC-ABS, H = HF, M = matte, S = silk, W = wood, R = marble, G = galaxy, D = rainbow, N = neon, C = clear; colour = first three letters of the colour name; brand = abbreviation of the brand (BL = Bambu Lab, PRU = Prusament, POL = Polymaker, SUN = Sunlu …), left out for spools without a brand. A second full spool of the same colour and brand gets `-2`.

The code is created when you leave the code field empty. Brands of your own get an abbreviation made from the name (initials of several words, otherwise the first three letters), which you can change under **Brands** on the shelf or with the `set_brand` action. Codes made by version 0.3 and older got the brand added when you updated; the old code printed on a label still finds the spool. When you pick another brand for a spool with an automatic code, the code follows (`A-ORA` becomes `A-ORA-ALZ`) and the old code keeps working.

### Materials

Besides everyday materials (PLA, PETG, PCTG, TPU) the list has engineering materials that print best in an enclosed printer (ABS, ASA, PC, PC-ABS, PA, PA6/PA12/PAHT with carbon or glass fibre, PPA-CF, PET-CF, PPS, PP, POM), high-temperature materials (PEEK, PEKK, PEI) and support materials (PVA, BVOH, HIPS). The spool editor says when a material needs an enclosed printer, a hardened nozzle or drying. Add a material of your own with *+ New material* in the spool editor, under **Materials** on the shelf or with the `set_material` action; its codes start with the abbreviation you give it.

## Entities

| Entity | Meaning |
|---|---|
| `sensor.filament_slot_1` … `_4`, `sensor.filament_slot_ext` | grams left on the spool in the slot, attributes: code, material, colour, brand, AMS report |
| `select.filament_slot_N_spool` | which spool from the inventory is in the slot |
| `binary_sensor.filament_slot_N_check` | on when the AMS reports a different filament than the inventory |
| `sensor.filament_stock` | grams in stock, all spools in the attributes |
| `sensor.filament_low` | number of colours at or under the limit, list in the attributes |
| `sensor.filament_last_print` | grams of the last print, split per spool |
| `sensor.filament_print_count`, `sensor.filament_unassigned` | recorded prints, grams that could not be matched to a slot |
| `sensor.filament_print_cost` | expected cost of the running print, otherwise the cost of the last one (filament and energy in the attributes) |
| `sensor.filament_month_usage`, `sensor.filament_month_cost` | grams and cost of the prints this month (reset on the 1st, last 12 months in the attributes) |

An example dashboard card is in [`examples/dashboard-card.yaml`](examples/dashboard-card.yaml).

## Services

`add_spool`, `update_spool`, `remove_spool`, `assign_slot`, `weigh_spool`, `set_empty_spool_weight`, `set_brand`, `set_material`, `import_spools`, `add_spool_from_slot`, `revert_print`, `get_inventory` (all under `bambu_filament_organiser.`). They are described in **Developer tools → Actions**.

## Events

- `bambu_filament_organiser_print_recorded` after every counted print
- `bambu_filament_organiser_low_filament` when a colour drops under the limit
- `bambu_filament_organiser_not_enough_filament` when a print starts and a spool has less filament than it needs (`job`, `slots` with `slot`, `needed_g`, `left_g`)

## How the grams are found

1. the per-slot weights the Bambu Lab integration publishes on the *print weight* sensor (from the slicer),
2. otherwise the single slot in the AMS mapping of the job,
3. otherwise the single slot that was active during the print,
4. otherwise the grams are recorded as *without slot* and you get a notification.

The slicer weight is an estimate, so weigh a spool now and then to correct it.

## Limitations

- One printer for now.
- Bambu Lab printers only.
- The printer is never controlled; AMS slot settings (type, colour) are still set in Bambu Studio / Handy.

## License

MIT
