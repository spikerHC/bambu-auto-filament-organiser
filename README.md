# Bambu Auto Filament Organiser

[![Support me on Ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/spikerhc)

[![hacs_badge](https://img.shields.io/badge/HACS-Default-41BDF5.svg)](https://github.com/hacs/integration)
[![Validate](https://github.com/spikerHC/bambu-auto-filament-organiser/actions/workflows/validate.yml/badge.svg)](https://github.com/spikerHC/bambu-auto-filament-organiser/actions/workflows/validate.yml)
[![Release](https://img.shields.io/github/v/release/spikerHC/bambu-auto-filament-organiser)](https://github.com/spikerHC/bambu-auto-filament-organiser/releases/latest)
[![Ko-fi](https://img.shields.io/badge/Ko--fi-support-FF5E5B?logo=ko-fi&logoColor=white)](https://ko-fi.com/spikerhc)

A filament inventory for Home Assistant that **counts down the grams after every print** on a Bambu Lab printer with AMS, warns you when a colour is running low and notices when somebody puts a spool into the AMS without adding it to the inventory.

No helpers, no automations, no YAML: install it from HACS, pick your printer, add your spools.

**38 languages:** English · Deutsch · Français · Español · Italiano · Português · Português (Brasil) · Română · Nederlands · Svenska · Dansk · Norsk · Suomi · Íslenska · Polski · Čeština · Slovenčina · Slovenščina · Hrvatski · Srpski (ćirilica i latinica) · Magyar · Українська · Русский · Български · Ελληνικά · Türkçe · Lietuvių · Latviešu · Eesti · Català · Tiếng Việt · Bahasa Indonesia · ไทย · 한국어 · 简体中文 · 繁體中文 · 日本語. The integration, the dashboard card, the side panel and the notifications follow the language of your Home Assistant profile. Norwegian Nynorsk shows the Bokmål texts.

![A print runs to the end: the grams come off the spools in the AMS, the colours running low and the print history update](https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/live-print.gif)

## New in 1.12.0

- **Know about a planned pause ahead of time.** A pause you added in Bambu Studio or OrcaSlicer is announced 5 minutes before it comes (you can change the time). See [Planned pauses](#planned-pauses).
- **Print paused, printer error or failed print.** A notification with the reason, when the printer gives one.
- **A picture of the model** in the notifications, in the Home Assistant app and in Telegram.
- **Print started** (off by default). Which print, the grams per spool and the estimated time.
- **Your own texts.** Write your own title and text for six notifications. See [Notifications](#notifications).
- **Four tabs in the *Filament* panel.** *Printer*, *Stock*, *Charts* and *Shopping list*. See [The Filament panel](#the-filament-panel).
- **See what is being printed.** Under the printer you switch between the model and the camera of the printer, and see how much every filament has used, still needs and leaves on the spool.
- **A shopping list.** Colours that run low are on it by themselves, with a price estimate, and you add whatever else you need. Set how many pieces you want and mark what you ordered; when it arrives, the new spool goes into stock with everything filled in.
- **Charts.** Costs, filament by colour and finished or failed prints by week, month and year.
- **A printer card.** Your printer drawn with its AMS and the spools in their colours, the model filling up as it prints, and lines to the nozzle, chamber and bed temperatures. All Bambu Lab models from the A1 mini to the H3C. If your printer accepts commands from Home Assistant, it also has pause, stop, speed and temperatures. See [Printer card](#printer-card).
- **A stock card.** The spool shelf on its own, to put beside the printer card or on another dashboard. See [Stock card](#stock-card).
- **Your own ratings.** Give a filament 1 to 5 stars, rate its colour, surface, adhesion and stringing, add a note, and see on the shopping list whether you would buy it again. See [Filament ratings](#filament-ratings).
- **Several build plates.** Each has its own name, print hours and cleaning reminder, and you choose which one is in the printer.
- **Humidity per AMS.** Each AMS can have its own sensor and limit, with its own notification.
- **Same filters on every screen, and a shelf to hang on the wall** (both off by default). The shelf filters can be shared by all devices and set from automations, and the shelf can be shown without any buttons. See [Same filters on every screen](#same-filters-on-every-screen).

![The Printer tab of the Filament panel: a P2S with its AMS 2 Pro and the temperatures, the running print at 62 %, the model filling up and the grams of both filaments](https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/panel-printer.png)

<details>
<summary><b>New in 1.10.0 and 1.7.0</b></summary>

### New in 1.10.0

- **A small card for your dashboards.** The running print and the AMS slots with their grams in one row; a tap opens the *Filament* panel. See [Small card](#small-card).
- **Spools on the shelf come alive too.** Point at one, or tap it on the phone: it grows, turns and glows like the spools in the AMS. On a touch screen the first tap turns the spool and the second opens its details.
- **A clearer ☰ menu.** The section names stand out from the options.

### New in 1.7.0

- **A new look for the card.** What is printing comes first: the spool that feeds the print gets smaller as you print, and the picture of your model fills up with the percentage. Spools are drawn as transparent 3D spools in the real colour of your filament.
- **The old look stays.** Switch between the new and the classic look any time, both do the same things. See [New or classic look](#new-or-classic-look).
- **Spools in the AMS come alive.** Point at one, or tap it on the phone: it grows, turns and glows in its filament colour. An AMS with 5 to 9 slots shows them all at once.
- **Several printers at a glance.** A printing printer glows in the colour of its filament and shows the percent; paused and failed ones are marked.
- **Gallery of prints.** A wall of model pictures with the spools, grams and price of each print.
- **Every function in one menu** behind the **☰** button, and **+** adds a spool in one tap.

</details>

What changed in older versions is in the [releases](https://github.com/spikerHC/bambu-auto-filament-organiser/releases).

## Installation

Bambu Auto Filament Organiser is in the default HACS store.

[![Open your Home Assistant instance and open this repository in HACS.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=spikerHC&repository=bambu-auto-filament-organiser&category=integration)

1. Open **HACS**, search for **Bambu Auto Filament Organiser** (or use the button above) and press **Download**.
2. Restart Home Assistant.
3. **Settings → Devices & services → Add integration → Bambu Auto Filament Organiser.**

Updates show up in HACS like for any other integration. If you added this repository as a custom repository before it was in the store, you can remove it from **HACS → ⋮ → Custom repositories**; your spools and settings stay.

<details>
<summary>Manual installation without HACS</summary>

Copy `custom_components/bambu_filament_organiser` from the [latest release](https://github.com/spikerHC/bambu-auto-filament-organiser/releases/latest) into `config/custom_components/` and restart Home Assistant.
</details>

### Requirements

- Home Assistant 2025.1 or newer.
- A Bambu Lab printer added with the [Bambu Lab integration (ha-bambulab)](https://github.com/greghesp/ha-bambulab), also from HACS, in cloud or LAN mode. Read-only access is enough: the integration sends nothing to the printer by itself. Only the buttons of the [printer card](#printer-card) do, when you tap them.

## Setup

1. Add the integration. It finds the printer and the AMS slots by itself and shows what it found; confirm.
2. Open **Filament** in the sidebar and add your spools, or press *New spool from AMS* on a slot the AMS reports.
3. Choose which spool is in which slot (on the card, in the panel or with the `select.filament_slot_N_spool` entities). When the AMS reports a filament that clearly matches one spool in stock, it is assigned by itself.
4. Another printer? Add the integration again and pick it. It gets its own slots and entities (`sensor.filament_p1s_slot_1` …) and uses the same spools.
5. **Configure** the integration (Settings → Devices & services → Bambu Auto Filament Organiser → Configure): the warning limit, your phone (`mobile_app_…`) for notifications, which notifications you want and where each type goes, the electricity price per kWh (or an entity with the current price), and how the printer's energy is known: the average printer power (about 100 W for an A1 or P1 with PLA), or the energy sensor (kWh) or power sensor (W) of the smart plug the printer is on.

## How it works

1. **It only reads.** The integration watches the entities of ha-bambulab: print status, print weight (with the grams per AMS slot from the slicer), the AMS mapping of the job, the active tray, progress, and every AMS slot (material, colour, RFID). Nothing is ever sent to the printer.
2. **A print starts.** The job is remembered with its grams per slot. Until the printer really shows the new print, the values of the last print are ignored. As soon as the grams and slots of the new print are known, every spool in a used slot is compared with what the print needs; if one is short, you get the *Not enough filament* warning with the expected cost.
3. **During the print** the energy is added up every minute (from the energy meter, the power sensor or the average power) at the electricity price of that minute. If you swap a spool in a slot, the grams are split between the old and the new spool by progress.
4. **The print ends.** The grams are split per slot (see [How the grams are found](#how-the-grams-are-found)) and subtracted from the spool assigned to each slot. A failed or cancelled print subtracts only the printed part, by progress. The print is recorded with its cost (filament from the spool prices plus energy), the monthly statistics are updated, the low stock limits are checked, and the optional *Print finished* notification goes out.
5. **Between prints** it compares what the AMS reports with the inventory: a spool that matches exactly is assigned by itself, anything else gives a warning with suggestions. QR/NFC labels, the camera, the scale and the Filament Manager import keep the inventory right.
6. **Storage.** Everything lives in Home Assistant's own storage (`.storage/bambu_filament_organiser`), shared by all printers: spools, brands, templates. Each printer keeps its own slots, prints and statistics. The card gets live updates over the Home Assistant websocket. The pictures of your printed models for the gallery are small files in `config/bambu_filament_organiser/pictures`. What the phone camera sees when it reads a colour is processed on the phone and never stored or sent.

## What it does

- **Finds your printer by itself.** It reads the entities of ha-bambulab: print status, print weight and every AMS slot. Entity names in any language work, because it matches them by their internal ids. If it cannot find them, you can pick the entities by hand.
- **Counts the grams per slot.** When a print finishes, the weight from the slicer is split per AMS slot and subtracted from the spool in that slot. A multicolour print subtracts from every spool it used. Failed, cancelled or stopped prints subtract only the part that was printed, by the print progress (40 % of a 50 g print subtracts about 20 g); you can turn this off in the options. Home Assistant restarts during a print are handled.
- **Spool swapped during a print?** Change the spool of the slot while printing and the grams are split between the old and the new spool by print progress.
- **Inventory in Home Assistant.** A *Filament* panel in the sidebar lists your spools (brand, material, colour, finish, net weight, remaining, empty spool weight, price, location, note) with short codes like `A-BLA-BL` (black PLA from Bambu Lab) or `G-RED-SUN-2` (second full spool of red PETG from Sunlu). About 50 well known brands are built in, and you can add your own.
- **Every common material.** Everyday materials, engineering materials for enclosed printers, high-temperature and support materials, plus materials of your own. The spool editor tells you when a material needs an enclosed printer, a hardened nozzle or drying.
- **Spool templates.** Buying the same filament again in another colour? Tap *Save as template* in the spool details: the template keeps the brand, material, finish, net weight, price and empty spool weight. *Add spool → From template* then fills all of that in, and you only pick the colour and its name; the code follows as usual (`B-YEL-GEM`, `B-RED-GEM`). **☰** → *Templates* renames or deletes them. All printers share the templates.
- **Weigh a spool.** Put it on a kitchen scale and type the weight; the empty spool weight is subtracted (known values for Bambu Lab 250 g, Sunlu 200 g, Prusament 193 g, eSun 220 g, Alzament 146 g, otherwise 200 g; you can save your own per brand).
- **Spool put into the AMS without the inventory?** If the AMS reports a filament that does not match the spool in the inventory, you get a notification and a problem sensor turns on. The card suggests matching spools ("Is it …?"), and when exactly one spool in stock matches, it is assigned automatically.
- **It remembers your spools.** When you pick a spool for a slot by hand, the colour the AMS reports (and the RFID chip of a Bambu Lab spool) is remembered, so next time the same spool is recognised exactly, even when you have several of the same colour. A spool added from the AMS gets the Bambu colour name and brand when the AMS reports them.
- **QR and NFC spool labels.** Every spool has a label with a QR code. Print it, or write the tag to an NFC sticker. Scan it with the Home Assistant app and your phone asks which slot you put the spool into; one tap and the inventory is right. Scanning a spool that is already in a slot also offers *Took it out*.
- **Import from the Bambu Filament Manager.** If you keep your spools in the Filament Manager of Bambu Handy or Bambu Studio, import them in one go. You see a preview first: new spools, spools you probably already have, and where the weights differ. Any entry can be linked to a spool you already have instead of being added (*Link with an existing spool*). Nothing in your inventory is ever overwritten, and the last import can be undone.
- **Check before a print.** When a print starts and a spool has less filament than the print needs, you get a notification right away, not when it runs out. The check waits until the printer shows the grams and slots of the new print, and a warning that no longer holds (the print's grams changed) is taken back.
- **Print cost.** Every print gets its cost: the filament it used (spool price divided by its net weight) plus the energy (printer power × print time, or the real use measured by the energy sensor of a smart plug). A plug that has only a power sensor (W) works too: pick it as *Power sensor of the printer plug* and its readings are added up to kWh during every print, so no *Integral* helper is needed. If your plug updates its kWh counter only once an hour, short prints get no energy: make an *Integral* helper (Settings → Devices & services → Helpers → Create helper → Integral sensor, method *Left*, unit prefix *k*, time unit hours) from the plug's power sensor (W) and pick that helper as the energy sensor.
- **Time-of-use and dynamic tariffs.** Instead of one fixed price, pick an entity with the current electricity price (Tempo, peak/off-peak, Tibber, Octopus Agile, Nord Pool, ENTSO-E, a template sensor or an `input_number`). The energy of a print is added up minute by minute at the price of that minute, so a print that runs through a tariff change is counted right. Prices per kWh, MWh, Wh and in cents work. When the entity has no number, the fixed price is used. The print record shows the average price (`energy_price_avg`) and where it came from (`energy_price_source`: `entity` or `fixed`).
- **Drying reminder and humidity.** Set the date a spool was dried in the spool editor (*Today* button). With *Drying reminder after (days)* in the options, a spool in the AMS dried longer ago gets a *Dry it* mark on the card and one notification. Pick a humidity sensor (the AMS humidity or a sensor in your dry box) to see it on the card and get a notification above your limit. Each AMS can have its own sensor and limit: tap the humidity on the card, or **☰** → *AMS humidity*.
- **Camera picture (optional, off by default).** Pick the camera of your printer in the options (from ha-bambulab, for example `camera.p2s_..._camera`; an image entity works too). While a print is running, paused or failed, the printer section shows a still picture with its time, renewed once a minute and only while the card is on screen. Tap it for the live view of Home Assistant.
- **Statistics.** On the card, **Statistics** shows a week, a month, a year or all time: the cost with filament and electricity apart in a bar chart (tap a bar to open that period), grams, prints, the success rate, failed and cancelled prints and the filament and money they wasted, split by material, brand, colour or printer, plus the most expensive prints. In *Edit* on a print you can set its result (finished, failed, cancelled). Sensors give the grams and costs of this month, the costs of this week and this year, the waste and the success rate of this month, ready for statistics graphs and automations.
- **Prints started on the printer.** A print started from the printer screen often comes without grams. It is still recorded, marked *Grams missing*, and you can type the grams in or read them from the sliced file. See [Prints without grams](#prints-without-grams).
- **Gallery of prints.** The ☰ menu (and the grid button next to *Prints*) opens a wall of model pictures, newest first and grouped by month, each with its spools, grams, price and date; search it by name, material, brand or colour, and tap a print to edit it. The picture is the one ha-bambulab shows during the print, saved small in `config/bambu_filament_organiser/pictures`. Pictures start with prints made after the update; older prints show a plain cube. Backup files do not contain them.
- **Projects.** Group prints into a project, for example an order for a customer: it shows the filament and electricity costs, your other costs (packaging, labour …), the selling price with your margin, the price per piece and the profit. Choose *New prints go to* and every new print lands in that project; older prints can be moved in *Edit*.
- **Monthly report.** Prints, grams, hours and costs of a month per material, brand and project, as CSV (Excel, Numbers) or PDF.
- **Price per kg.** **☰** → *Price per kg* compares brands and filament types by the price and net weight of your spools.
- **Printer maintenance.** Print hours are counted per printer. The 🔧 dialog next to the printer has reminders to clean the build plate (every 25 h), lubricate the rods (200 h) and check the nozzle (500 h), with your own intervals and tasks. A due task sends a notification with a *Done* button and turns on a problem sensor. Swapping build plates? Add each one: it gets its own print hours and cleaning reminder, and you choose the plate that is in the printer.
- **Stock check.** Spools not weighed for a long time (60 days by default, set in the options) are listed in *Stock check* (a button on the spool shelf and in **☰**): type the weight from the scale or confirm *Still right*. A notification reminds you once a week.
- **Filament type.** Besides the material, every spool can have its exact product line (*Filament type*: PLA Basic, PLA Tough+, PLA+ 2.0 …). The material stays the base one, so AMS pairing, codes and statistics do not depend on it. See [Filament type and brand + type](#filament-type-and-brand--type).
- **Colour from the camera.** In the spool editor, *From camera* reads the filament colour with the phone camera and suggests a colour name. See [Colour from the camera](#colour-from-the-camera).
- **Low filament warnings** when the total of one colour (all spools of the same material, colour and finish) drops to 200 g (configurable), as a Home Assistant notification and on your phone through the Home Assistant app.
- **Shopping list** in the *Filament* panel: colours running low by themselves, your own items, what is ordered, and an estimate of the price. See [The Filament panel](#the-filament-panel).
- **Filament ratings.** Your own stars and notes per filament, on the shelf and on the shopping list. See [Filament ratings](#filament-ratings).
- **Notifications your way.** In the options, choose which notifications you get (running low, not enough filament for a print, spool empty, spool in the AMS, drying, humidity, new spools in the Filament Manager …) and, under *Notification targets per type*, send any type to its own notify actions or notify entities (another phone, a Telegram bot chat …); a type left empty goes to the mobile notifications. The optional *Print finished* notification (off by default) tells you the grams, the time, how much each spool used and has left, and the cost. The not enough filament warning also shows the expected cost of the print.
- **Print started** (optional). A notification when a print starts, with the grams per spool and the estimated time. *Print started* and *Print finished* carry a picture of the model in the Home Assistant app and in Telegram.
- **Planned pause ahead of time.** A pause you planned in Bambu Studio or OrcaSlicer (to insert a magnet or change filament by hand) is announced a few minutes before it comes, on the phone and in Telegram.
- **Print paused or printer error.** A phone notification when a print stays paused (with the reason), when the printer reports an error or when a print fails. And you can write your own titles and texts for some notifications. See [Notifications](#notifications).
- **Export and import.** Save the whole inventory as a CSV file, or fill it from a CSV file (Excel, LibreOffice, Google Sheets). Spools whose code is already in stock are updated.

### Supported printers

Every Bambu Lab printer that ha-bambulab supports, open or enclosed, with or without AMS:

| Series | Printers |
|---|---|
| A | A1, A1 mini, A2L |
| P | P1P, P1S, P2S, P3C |
| X | X1, X1 Carbon, X1E, X2D |
| H | H2C, H2D, H2D Pro, H2S, H3C |

- **AMS, AMS 2 Pro and AMS Lite**: up to four units with 4 slots each (slots `1`–`4`, `2-1`–`2-4`, `3-1` …). Each unit gets its own box on the card.
- **AMS HT**: every unit is a slot of its own (`ht1`, `ht2` …).
- **External spools**: the external spool holder, and on printers with two nozzles (H2D, H2C, X2D …) the second external spool too.
- **AMS 3H (H3C, 9 slots) and AMS 3P (P3C, 7 slots)**: shown with all their slots. With ha-bambulab 3.0 or newer the grams of a multicolour print are counted per slot (the *print weight* sensor names them `AMS 3H Tray 1` …). This is not verified on a real printer yet; if you have one, a screenshot of the attributes of the *print weight* sensor after a multicolour print helps a lot ([open an issue](https://github.com/spikerHC/bambu-auto-filament-organiser/issues)).
- **Several printers** in one Home Assistant: add the integration once per printer. All printers share one spool inventory; slots, prints, costs and monthly statistics are kept per printer. Prints running on several printers at the same time are counted separately.

It is tested on an A1 with AMS Lite; reports from other printers are welcome.

> **Print weight on newer firmware.** The grams come from the *print weight* sensor of ha-bambulab. On newer firmware (H2D, H2S, P2S and later models) the printer only reports it when a USB drive or SD card is inserted and *Store Sent Files on External Storage* is turned on in the printer settings. Without it there is nothing to count. Logging in to ha-bambulab with your Bambu account (cloud mode) also gives the print weight from your print history.

## Dashboard card

The integration brings its own card, nothing else to install. **Edit dashboard → Add card → Bambu Auto Filament Organiser**. The card has a visual editor for the title, the look, the colour scheme, the sections, hiding the external spool, and the progress and printing spool colours.

![Dashboard card on a wide screen: overview tiles, live print with cost and grams per slot, two AMS with their humidity, spool code, colours running low, prints of the month and the spool shelf with the stars of rated filaments, with every section turned on](https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/card-wide.png)

In the AMS section, point at a spool (or tap it; slide a finger to the next one) and it grows, turns and glows in its filament colour with its name and grams; click or tap it again for its details. An AMS with more than four slots shows them all at once. With several printers, the chips at the top show which ones print (in the colour of the filament, with the percent), and which are paused or failed.

![An AMS with seven slots and the external spool: the spool of slot 4 has grown and glows green, with its name and grams above it](https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/ams-7.png)

The same options in YAML, all of them optional:

```yaml
type: custom:bambu-filament-organiser-card
# look: classic          # new or classic for this card; without it each user chooses (see below)
# sections: [printer, ams, shelf]   # the default; code, low, history and overview can be added, all of them are in the ☰ menu too
# title: Filament
# history_rows: 50       # how many recent prints the list keeps
# scheme: bambu          # default (Home Assistant), bambu (dark, green accent) or bambu_light
# printer: P1S           # with several printers: always show this one (otherwise the card has a printer switch)
# hide_external: true    # hide the external spool tile in the AMS section
# shelf_display: true    # the shelf only shows the spools: no buttons, filters or spool codes, see below
# progress_color: "#00ae42"          # colour of the progress percentage and overview tile
# active_spool_color: filament       # frame of the printing spool: filament (its own colour) or a colour like "#2196f3"
```

**Colours of the print progress and the printing spool.** Both default to the accent colour of the scheme and are in the visual editor too. The progress can change colour with the percentage; `interpolate: true` blends between the steps:

```yaml
type: custom:bambu-filament-organiser-card
progress_color:
  mode: thresholds        # or fixed, with color: "#00ae42"
  thresholds:
    - value: 0
      color: "#e53935"    # red
    - value: 50
      color: "#fb8c00"    # orange
    - value: 90
      color: "#43a047"    # green
  interpolate: true
active_spool_color: filament
```

With `active_spool_color: filament` a very light (white) or very dark (black) filament gets a thin contrasting outline so the frame stays visible. The visual editor edits up to three steps; more can be written in YAML.

- **overview**: four tiles: filament in stock (spools and value), this month (grams, prints, cost), how many colours are running low, and the print running now (progress) or the last print.
- **printer**: the spool that feeds the print, getting smaller as it prints, and the picture of your model from ha-bambulab filling up with the percentage; layer, time left and finish time, expected cost, the grams of the job per slot (on the spool / still needed), nozzle and bed temperature, and a warning when a spool will not have enough filament. When nothing prints it is one thin line. The **+** button adds a spool, the **☰** button opens every function of the card.
- **ams**: every AMS slot and the external spool, drawn as real spools whose filament winds down as it runs out, with their finish (see [Spools that look like yours](#spools-that-look-like-yours)). A bar under the spool shows how much is left (green, orange under 35 %, red at the warning limit). The slot that is printing is highlighted. Warnings with "Is it …?" suggestions and *New spool from AMS*.
- **code**: type the code from the spool label (for example `A-BLA-BL-2`) to find the spool and put it into a slot with one tap. An unknown code opens *Add spool* with material and finish filled in from the code.
- **low**: colours at or under the warning limit (material, colour name and finish, all brands together), and below them every single spool at or under its limit (*Almost empty spools*, in a slot or on the shelf), so you see a nearly empty spool even when another spool of the same colour is still full. Tap a spool to open it.
- **shelf**: all spools, with *Show only these* when something runs low, grouped by material, brand, brand + type (Bambu Lab PLA Basic, SUNLU PLA+ 2.0 …), colour or your rating, identical spools on one pile, with search and filters by material, brand and colour (white, grey, black, beige, brown, red … taken from the spool colour); click a spool (on a touch screen tap it twice, the first tap turns it) for details, weighing, editing and moving it to a slot. Buttons on the shelf open the camera, the spool code, *Import CSV*, *Export CSV* and *Bambu Filament Manager*; **☰** *All functions* has the rest: *Brands* and *Materials* (code abbreviations and empty spool weights), *Templates* (add a spool from one, rename, delete), *Labels* (QR labels of many spools at once), *Backup* and more. In the spool details, *QR / NFC* shows and prints the label of one spool.
- **history**: grams and cost of this month, recent prints with the grams per spool and the cost (on a wide screen the list scrolls next to the printer and AMS, on a phone it shows the last five with *Show more*), an **Edit** button (move the grams to the spool that really printed them, or correct them; grams that no spool got are marked and the spool now in the slot is suggested) and an undo button, and the **Statistics** button.

| Statistics | Drying reminder and humidity |
|---|---|
| <img src="https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/stats.png" alt="Statistics: grams and cost per material for one month" width="380"> | <img src="https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/ams-dry.png" alt="AMS slots with a Dry it mark on a spool dried long ago and the humidity in red" width="420"> |

| Build plates and maintenance | Humidity per AMS |
|---|---|
| <img src="https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/maintenance.png" alt="Printer maintenance: two build plates, each with its own print hours and cleaning reminder, one of them in the printer" width="400"> | <img src="https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/humidity.png" alt="A humidity sensor and a limit for each AMS, AMS 2 is above its limit" width="400"> |

The *Filament* side panel shows all of this in tabs, see [The Filament panel](#the-filament-panel).

| Phone | Spool code | Spool editor with the scale |
|---|---|---|
| <img src="https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/card-phone.png" alt="The card on a phone" width="260"> | <img src="https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/code.png" alt="A spool found by its code, with buttons to put it into a slot" width="300"> | <img src="https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/spool-editor.png" alt="Spool editor: the weight on the scale minus the empty spool gives the remaining filament" width="300"> |

The *Bambu dark* colour scheme:

![The card in the Bambu dark colour scheme](https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/card-bambu.png)

### Small card

A second card for places where the big one is too long, such as a phone: the print (name, percent, time left, a progress bar) and every AMS slot with its grams, in one row when there is room. It also warns when a spool will not have enough filament. Tap it to open the *Filament* side panel. **Edit dashboard → Add card → Bambu Auto Filament Organiser – small**, or in YAML (everything but `type` is optional):

![The small card in the light and the Bambu dark colour scheme: name of the print, 62 % and the time left, and the four AMS slots with their grams](https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/card-small.png)

```yaml
type: custom:bambu-filament-organiser-mini
# title: Workshop          # a line above the print; without it the printer name shows when you have several printers
# printer: P1S             # with several printers: always show this one (otherwise the one you chose last)
# scheme: bambu            # default (Home Assistant), bambu or bambu_light
# hide_external: true      # never show the external spool (without it, it shows when it holds a spool or is printing)
# progress_color: "#00ae42"          # as in the big card; without it the bar has the colour of the printing filament
# active_spool_color: filament       # as in the big card
```

### Printer card

Your printer with everything about the running print: the drawn printer with its AMS and the spools in the colours that are really in the slots, the picture of your model filling up from the bed, and lines to the nozzle (both on printers with two), the chamber and the bed. Under it every AMS slot with its grams; tap one to change or open its spool. When nothing prints, the card gets smaller and shows the last print. **Edit dashboard → Add card → Bambu Auto Filament Organiser – printer**, or in YAML (everything but `type` is optional):

![The printer card: an H2D with an AMS 2 Pro and an AMS HT in the light scheme, and an A1 with an AMS lite in the Bambu dark scheme on a phone, both printing with lines to the temperatures](https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/card-printer.png)

```yaml
type: custom:bambu-filament-organiser-printer
# title: Workshop          # instead of the printer name
# printer: P1S             # with several printers: always show this one (otherwise the card has a printer switch)
# model: P1S               # picture to draw; without it the connected printer decides (A1, A1mini, A2L, P1P, P1S, P2S, P3C, X1C, X1E, X2D, H2S, H2D, H2C, H3C)
# scheme: bambu            # default (Home Assistant), bambu or bambu_light
# hide_external: true      # never show the external spool
# progress_color: "#00ae42"          # as in the big card
# active_spool_color: filament       # as in the big card
```

The buttons come from ha-bambulab, and the card shows only those that your printer has there. **The light works on most printers. Pause, stop, speed and target temperatures need a printer that accepts commands from Home Assistant:** on firmware with the Bambu Lab authorization control that means *LAN only* mode with *Developer mode*; in cloud mode the card then only shows the values. *Stop* always asks first.

The pictures are our own drawings and simplified. The A2L is drawn from its published size only.

### Stock card

The spool shelf without the printer: search, filters, grouping, *Running low*, the **+** button and the **☰** menu with every function. **Edit dashboard → Add card → Bambu Auto Filament Organiser – stock**:

![The stock card: search, filters and the spools grouped by material with their grams and slots](https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/card-stock.png)

```yaml
type: custom:bambu-filament-organiser-stock
# title: Stock             # another heading
# scheme: bambu            # default (Home Assistant), bambu or bambu_light
# shelf_display: true      # only show the spools: no buttons, filters or spool codes, see below
```

### Same filters on every screen

Normally each card keeps its own shelf filters. Turn on *Share the shelf filters between devices* in the integration options of your first printer (**Settings → Devices & services → Bambu Auto Filament Organiser → Configure**; off by default) and the material, brand, colour and *Group by* are the same on every screen. A change on the phone shows on the tablet at once. Search and *Show only these* stay on the screen you use them on. Home Assistant then has four entities for them:

| Entity | Values |
|---|---|
| `select.filament_shelf_filter_material` | `all`, or a material you have in stock: `PLA`, `PETG` … |
| `select.filament_shelf_filter_brand` | `all`, or a brand of your spools |
| `select.filament_shelf_filter_color` | `all`, or a colour you have in stock: `white`, `grey`, `black`, `beige`, `brown`, `red`, `orange`, `yellow`, `green`, `turquoise`, `blue`, `purple`, `pink` |
| `select.filament_shelf_filter_group` | `mat` (material), `brand`, `type` (brand + type), `color`, `rating` |

You can set them from automations, scripts and dashboards. A value that is no longer in the inventory goes back to `all`. For example, show all materials again every evening:

```yaml
alias: Shelf shows all materials in the evening
triggers:
  - trigger: time
    at: "20:00:00"
actions:
  - action: select.select_option
    target:
      entity_id: select.filament_shelf_filter_material
    data:
      option: all
```

**A shelf for a wall screen.** With `shelf_display: true` (also in the visual editor) the shelf has no buttons, search or filters, shows no spool codes and nothing opens on a tap; one line says how it is grouped and which filters are on. With the shared filters you choose on your phone what the wall shows:

```yaml
type: custom:bambu-filament-organiser-card
sections: [shelf]
shelf_display: true
```

The gallery of prints:

<img src="https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/gallery.png" alt="Gallery of prints: model pictures with the spools, grams, price and date of each print" width="520">

### The Filament panel

**Filament** in the sidebar has four tabs. Nothing needs to be added to a dashboard.

- **Printer**: the [printer card](#printer-card). Under it is the model that is being printed, filling up with the percentage, or the camera of the printer: switch with *Model* and *Camera* (the picture is refreshed every 10 seconds while you look at it, a tap opens the live view; the switch is there only when ha-bambulab has a camera of your printer). Beside it is every filament of the print with the grams used so far, the grams it needs and what will be left on the spool. When nothing prints, the last print is shown with its spools, time and cost, and *Edit* corrects it. *All prints* opens the whole history, which is also in the **☰** menu.
- **Stock**: the [stock card](#stock-card).
- **Charts**: for a week, a month, a year or all time the costs (filament and electricity), the filament by colour and the finished, failed and cancelled prints; under them the split by material, brand, colour or printer and the most expensive prints. Tap a column to open its period.
- **Shopping list**: what to buy and what is on the way.

![The Charts tab: the costs, the filament by colour and the prints of the last twelve months](https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/panel-charts.png)

![The Shopping list tab: colours running low and own items with their number and price, and what is ordered](https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/panel-shopping.png)

How the shopping list works:

- A colour at or under the warning limit is on the list by itself and leaves it when there is enough again. The eye hides one that you do not want to buy; *Hidden* at the end of the list brings it back.
- Type anything else into the field, for example a nozzle. A filament that you have or had is offered while you type and comes with its price.
- **−** and **+** next to the field set how many pieces you add. The same buttons on every row change the number later, also after you marked it as ordered. Adding the same thing again raises its number, there is no second row.
- The estimate adds up the price of the last spool of each filament. *At least* means that some items have no price.
- *Mark ordered* moves an item to *Ordered*, also from the *Ordered* button of a low filament notification. *Arrived* on a filament opens *Add spool* with everything known filled in, also from a name you typed, such as "Black PLA Bambu Lab", and each spool you save takes one piece off. Other things leave the list at once.
- The list is shared by all printers and users and is part of the [backup](#backup-and-restore).

The header has the colour scheme and a **🎨** button with the look (new or classic) and, on the *Printer* tab, the progress colour and the frame of the printing spool (the `progress_color` and `active_spool_color` options). The panel remembers the tab, the colour scheme and the colours in this browser. With the classic look, *Overview* (the classic card with everything) replaces the first two tabs.

### New or classic look

Since 1.7.0 the card has a new look. If you liked the old one better, switch back any time, as often as you like; your spools, prints and settings are the same in both.

- **In the card:** **☰** → *Classic look* (at the end of the menu). Under the classic card, *Try the new look* brings you back.
- **In the side panel:** **🎨** → *Look*.
- The choice is remembered for your Home Assistant user, on every device (other devices pick it up when the page is reloaded), for all cards and the panel.
- To fix one card to one look, use **Look** in its visual editor, or `look: new` / `look: classic` in YAML; the switch is then hidden on that card.

Both looks do the same things, only the appearance differs: the classic one looks like the card of 1.6.6, and it has the gallery of prints, the live grams, the state of every printer and *Running low* on the shelf too. It has no **☰** menu: where this page says **☰**, the classic card has buttons above the spool shelf and next to *Prints*. [Tell me on GitHub](https://github.com/spikerHC/bambu-auto-filament-organiser/issues) which one you prefer, and what you miss.

<img src="https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/classic.png" alt="The classic look of the card with the Try the new look button under it" width="520">

### Spools that look like yours

Every spool is drawn as a transparent reusable spool (the classic look keeps its spool with four windows). The wound filament shrinks with the grams that are left, and its surface shows the finish you set in the spool editor:

- **Matte, Silk, Wood, Marble, Stone, Galaxy, Rainbow, Neon, Clear**: each with its own texture (speckles, sheen, wood grain, veins, glitter …).
- **Dual colour** and **Tri-colour**: coextruded silk filament with two or three colours side by side along the strand.
- **Gradient**: the colour changes along the length, so the inner layers have one colour and the outer layers the next (two or three colours).

For dual, tri-colour and gradient filament, choose the finish and the editor shows pickers for the second and third colour, with a small preview. In actions the extra colours go in `colors`, for example `colors: "#C8CCD2"` or `colors: "#FF6A2B,#B0207A"`.

**Piles.** Spools of the same brand, material, finish and colour that are not empty lie on one pile with their count (×3), the grams of all of them together and a bar for the spool in front (the one in a slot, otherwise the one with the least left; red under the warning limit). Tap the pile to open it and see every spool, tap it again to close it.

![The spool shelf: piles of identical spools, finishes from matte to stone, dual, tri-colour and gradient filament](https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/shelf.png)

![Filter the shelf by material, open a pile, spool details with the QR label, filter by colour and search](https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/shelf.gif)

| An open pile | Second and third colour in the spool editor |
|---|---|
| <img src="https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/pile-open.png" alt="A pile of three black spools opened to show each spool" width="520"> | <img src="https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/multicolour-editor.png" alt="Spool editor of a tri-colour filament with the extra colours and a preview" width="300"> |

On a wide screen (card wider than about 1200 px) the card splits into two columns, with the shelf across the whole width below. To give the card the whole page, put it in its own view with the view type **Panel (single card)**. In a Sections view it takes the full width of its section. More examples are in [`examples/dashboard-card.yaml`](examples/dashboard-card.yaml).

## Filament type and brand + type

The Bambu Filament Manager knows products, not only materials: *Bambu Lab PLA Basic*, *PLA Matte*, *PLA Tough+*, *SUNLU PLA+ 2.0*, *Polymaker PLA Pro*. Each spool has two fields for this:

- **Material**: the base material (PLA, PETG, PLA Matte, PETG HF …). It is used to pair spools with what the AMS reports, for the spool code and for the statistics.
- **Filament type**: the exact product line, as text. The import fills it from the Filament Manager name (the brand in front is dropped); a spool added from an AMS slot with a Bambu RFID chip gets it from the AMS (*Bambu PLA Basic* → *PLA Basic*). When the name only repeats the material (*PLA*, *PLA Matte*), the type stays empty and the material is shown.

Spools imported before 1.2.0 keep their ids, codes, RFID links, grams and slots; for the ones still linked to the Filament Manager the type is filled in a couple of minutes after Home Assistant starts, and whenever you open the import dialog. Only an empty type is filled in. You can always change it in the spool editor, which suggests the types you already use.

On the shelf, **Group by → Brand + type** puts the spools into groups like *Bambu Lab PLA Basic*, *Bambu Lab PETG HF* or *SUNLU PLA+ 2.0*, each with its material badge, the number of spools, the grams left and the spools themselves. Spools without a type are grouped by brand, material and finish (*Sunlu PLA Silk*).

![The spool shelf grouped by brand and filament type](https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/shelf-type.png)

## Filament ratings

<img src="https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/rating.png" alt="Spool details with a rating of four stars, stars for colour, surface, bed adhesion and stringing, would you buy it again and a note" width="340" align="right">

Open a spool and tap the stars. The rating belongs to the filament, meaning its brand, type and colour, not to that one spool: every spool of it shows the rating, and a new one you buy later has it from the start, even when the old spools are deleted.

- **Rating**: 1 to 5 stars. Tap the same star again to remove it.
- **Details and note**: stars for colour consistency, surface quality, bed adhesion and no stringing (5 = no strings at all), *Would you buy it again?*, and a note such as "print at 215 °C". All optional, saved as you tap.
- **On the shelf** rated spools carry their stars, and **Group by → Rating** puts the best ones first.
- **On the shopping list** the row shows the stars and whether you would buy the filament again.

If you correct the brand, type or colour name of the only spool of a filament, its rating moves along. The action `rate_filament` does the same from automations.

<br clear="right">

## Colour from the camera

<img src="https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/camera.png" alt="Colour from the camera in the spool editor: live picture with a circle, the colour found, its name and Use this colour" width="340" align="right">

1. Open a spool (or *Add spool*) and tap **📷 From camera** under the colour.
2. The back camera opens with a circle in the middle. Hold the spool in daylight, without flash, so that the filament fills the circle, and tap **Capture**. Without a live camera, **Take a photo** uses the phone's camera app.
3. The card looks at the pixels in the circle, leaves out the brightest and the darkest 15 % (reflections and shadows) and averages the rest in linear light. You see the colour, its hex code and a suggested name (Blue, Dark grey …).
4. **Use this colour** puts it into the spool. The colour name is filled in only when it is empty or was one of these suggested names.

**White balance.** Phone cameras shift colours towards warm or cool depending on the light. Tap **Calibrate on white paper**, capture a sheet of white paper in the same light, and the correction is remembered on that phone (*Reset calibration* removes it).

**Good to know.** The live camera needs Home Assistant over HTTPS (Nabu Casa or your own certificate); over plain http only *Take a photo* is offered. Shiny, silk, translucent and multicolour filament can only be approximate, so check the colour against the spool and adjust it in the colour picker if needed. The picture is processed on the phone and is never stored or sent anywhere.

<br clear="right">

## Notifications

Notifications go to the Home Assistant notification list (*Notifications in Home Assistant*) and to the targets under *Mobile notifications*. A target is a notify action (`notify.mobile_app_…` and others) or a notify entity (a Telegram bot chat, or another integration that creates one). Entities get no buttons. In the options you choose:

- **Notifications to send**: each type on or off. Running low, Not enough filament for a print, Spool is empty, Filament use not assigned, Spool in the AMS (unknown or assigned automatically), Planned pause soon, Print paused, Printer error or failed print, Time to dry filament, Humidity is high, New spools in the Filament Manager, Maintenance is due, Stock check, and **Print started**, **Print finished** and **Monthly summary**, which are off until you turn them on.
- **Notification targets per type** (a folded section): pick notify actions or entities for a type to send it somewhere else, for example low stock to the whole family or *Print finished* to a Telegram chat. A type left empty uses *Mobile notifications*.

What they tell you:

- **Not enough filament**: the print, every short slot with its spool, the grams on the spool, the grams the print needs and how much is missing, and the expected cost of the print. When another spool of the same material and colour has enough, the warning names it and says where it is; the card shows it under the short slot, and a click opens that spool. The warning is taken back when it no longer holds.
- **Print started** (off by default): which print, on which printer, the grams per spool and the estimated time. It comes once the print really runs, up to a minute later.
- **Print finished** (or *Print stopped*): the print, its grams and time, how much each spool used and has left, and the cost (filament and energy).
- **Running low**: the colour, its code, the grams left in stock and your limit.
- **Planned pause soon**: which print, on which printer, in about how many minutes and at which layer. It comes 5 minutes before the pause (*Tell a planned pause ahead*, 1 to 60) and is taken back when the pause comes. See [Planned pauses](#planned-pauses).
- **Print paused**: the print, the printer, how far it got and, when the printer says it, why it paused. It comes when the pause lasts 10 seconds or more, once, and is taken back when the print goes on.
- **Printer error or failed print**: the error the printer reports during a print, or that the print failed. A print you stop yourself is no error. When a print fails and *Print finished* is on too, a phone that got the error notification does not get a second one. Both need the print status of ha-bambulab; the reason and the error text also need its *Stage* and *Print error* entities (not disabled).
- **Monthly summary** (on the 1st at 9:00): last month's prints, grams, costs (filament and energy), success rate, failed and cancelled prints and the waste.

**Picture of the model.** *Print started* and *Print finished* (also *Print stopped*) come with a picture of the model in the Home Assistant app and in a Telegram chat (a notify entity of the Telegram bot integration). Other targets get text. The phone has to reach Home Assistant to load the picture (for example through Nabu Casa or a VPN), otherwise only the text comes. For Telegram a temporary copy of the picture is written to the media folder and deleted after sending.

**Your own texts** (a folded section in the options): your own title and text for *Print started*, *Print finished*, *Running low*, *Planned pause soon*, *Print paused* and *Printer error*. A field left empty keeps the standard text. Values in curly brackets are replaced when the notification is sent:

| Notification | Values |
|---|---|
| Print started | `{job}` `{printer}` `{grams}` `{time}` `{spools}` |
| Print finished | `{job}` `{printer}` `{grams}` `{time}` `{cost}` `{spools}` |
| Running low | `{name}` `{code}` `{grams}` `{limit}` |
| Planned pause soon | `{job}` `{printer}` `{time}` `{layer}` `{progress}` |
| Print paused | `{job}` `{printer}` `{reason}` `{progress}` |
| Printer error or failed print | `{job}` `{printer}` `{error}` `{code}` `{progress}` |

For example, the *Print finished* text `{printer} is done: {job}, {grams} g, {cost}` with the spools on the next line as `{spools}`. `{grams}`, `{limit}`, `{progress}` and the `{time}` of a planned pause (minutes) are numbers without the unit; `{cost}` includes the currency. A stopped print keeps the standard text. The buttons on the phone stay the same.

The phone that scans a spool label always gets its question, whatever the settings.

**Buttons on the phone** (Home Assistant app, `notify.mobile_app_…` targets):

- **Running low**: *Ordered* marks the colour as ordered (the card shows *Ordered* with the date in *Running low*; tap the mark there to switch it, or use the `mark_ordered` action). The mark goes away once the colour has enough again. *Remind me tomorrow* sends the notice again in 24 hours unless the colour was ordered or refilled meanwhile.
- **Unknown spool in the AMS**: up to two *It's …* buttons with the spools in stock that fit; one tap puts that spool into the slot.
- **Open** opens the *Filament* side panel.

### Planned pauses

The pauses are read from the sliced file of the running print, so Home Assistant needs that file. One of these is enough:

- **From the printer.** The printer needs an SD card or USB drive, and ha-bambulab its IP address and access code. Up to ha-bambulab 3.0.2 there is nothing else to set. Since 3.0.3 ha-bambulab no longer downloads the whole file, so enable its sensor *Gcode filename* on the printer's device page (it is disabled by default); ha-bambulab then keeps the G-code of the newest print. Limits since 3.0.3: when an older file is printed again, the pause is usually not known. On A1 and P1 printers ha-bambulab cannot keep G-code over 128 MB, and then it may also report no grams for prints not sent through the cloud. The folder below has none of these limits.
- **From your folder.** Export the sliced file to the folder set under *Folder with sliced files* (see [Prints without grams](#prints-without-grams)). The file must have the name of the print.

It works with files from Bambu Studio and OrcaSlicer: pauses added to a layer, and `M400 U1`, `M600` or `M601` in your own G-code. The time is the slicer's estimate, so it can be off by a minute or more, and a pause in the first minutes of a print may come before the file is read. When no file is found, no notification comes. A pause nobody planned (filament ran out, an error) cannot be told ahead; *Print paused* tells you about it.

## Backup and restore

**☰** → *Backup* downloads the whole inventory as one JSON file: spools, brands, materials, templates, the shopping list, your ratings and, for each printer, the slots, prints and monthly statistics. *Restore from a backup* in the same dialog loads such a file back; the current state is saved first as `before-restore-….json`, so a wrong file can be undone. Every night at 3:30 a backup file is also written to `config/bambu_filament_organiser/backups` (the last 7 are kept), and Home Assistant backups contain the inventory as well. The actions `backup` (returns the backup, or saves a file with `save_file: true`) and `restore` do the same from automations. *Export CSV* / *Import CSV* remain for editing the spools in a spreadsheet.

## Energy and print cost

The cost of a print is the filament (spool price ÷ net weight × grams; spools without a price use the average of the same material) plus the energy. The energy comes from, in this order:

1. **Energy sensor (kWh)** of the smart plug the printer is on: the real use of each print.
2. **Power sensor (W)** of the plug: its readings are added up to kWh during every print (every change and every minute; a gap of more than 15 minutes, when Home Assistant was off, is not counted). Use it when your plug has no energy counter or updates it only rarely.
3. **Average printer power (W)** × print time, when neither is set.

The price per kWh is the fixed price in the options, or an entity with the current price for time-of-use and dynamic tariffs; the energy is priced minute by minute. During a print the card and `sensor.filament_print_cost` show the expected cost until the end.

## QR and NFC labels

1. Open a spool on the shelf and tap **QR / NFC**. Print the label (a small label printer or plain paper and tape both work) and stick it on the spool.
2. Or write the tag shown under the code (for example `bfo-a1b2c3d4e5f6`) to an NFC sticker in Home Assistant: **Settings → Tags → Add tag**, enter the tag as its id, open it in the Home Assistant app on your phone and choose **Write tag**.
3. When you put the spool into the AMS, scan the label with the Home Assistant app. A notification on the phone that scanned it lists the slots (the free slot that reports the same material first). Tap the slot and the spool is assigned.

**All labels at once.** When you set up your stock, open **☰** → *Labels*. All spools in stock are ticked (untick the ones you do not need) and you choose the layout: an **A4 sheet** with 3 × 8 labels to cut apart (or to print on A4 sticker paper), or a **label printer** with one 62 × 29 mm label per spool. Each label has the QR code, the spool code, the colours, the name, the brand and the weight.

![An A4 sheet of spool labels with QR codes](https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/labels-sheet.png)

The notification goes to the phone that scanned the tag. If Home Assistant cannot tell which phone it was, it goes to the phones chosen under *Mobile notifications* in the integration options. The code printed on an older label (for example `A-BLA-BL`) works as a tag too.

## Import from the Bambu Filament Manager

1. Install **ha-bambulab 3.0** or newer (update *Bambu Lab* in HACS). The printer has to be connected through the Bambu cloud.
2. **Settings → Devices & services → Add integration → Bambu Lab** and choose **Filament Inventory**. It uses the Bambu account of your printer; no extra login. A *Filament inventory* sensor appears.
3. On the shelf tap **Bambu Filament Manager**. Tick the spools to add and press **Import**.

**Link with an existing spool.** Every entry in the dialog has a list of your spools. Pick one and the entry is linked to it instead of being added: your spool keeps its grams, gets the Filament Manager id (so it is skipped next time) and its filament type. For *probably already in stock* entries the list starts with the spool that was found, and you can choose another one.

<img src="https://raw.githubusercontent.com/spikerHC/bambu-auto-filament-organiser/main/docs/images/fm-import.png" alt="The Filament Manager import with a new entry linked to a spool in stock" width="520">

Spools that look like ones you already have (same material, colour and brand) are not added unless you tick them; they are only linked, so the next import skips them. When Bambu replaces an entry with a new one (for example once the spool's RFID chip is read), a spool linked to the old entry is offered as *probably already in stock* again and linking moves it to the new entry; nothing is added twice. Your weights always win: where the Filament Manager has a different weight, the preview shows it and your value is kept. **Undo last import** removes the spools the last import added, except the ones you already used in a print or put into a slot. The same is available as the actions `filament_manager_preview`, `filament_manager_import` and `filament_manager_undo`.

**Exact filament type.** The import keeps the product line of each entry as its *Filament type*; see [Filament type and brand + type](#filament-type-and-brand--type).

**Daily check.** Turn on *Check the Bambu Filament Manager every day* in the options. Once a day (10:00) new spools there are looked for. Nothing is added on its own: you get a notification with an **Add them** button on your phone, or you add them from the card as above. Each spool is offered only once.

## Spool codes

`<material><variant>-<colour>-<brand>[-n]`

- **Material:** A = PLA, G = PETG, L = PCTG, T = TPU, B = ABS, S = ASA, C = PC, N = PA (N6 = PA6, N12 = PA12, NH = PAHT), Q = PPA, E = PET, F = PPS, Y = PP, M = POM, K = PEEK, J = PEKK, I = PEI, V = PVA, O = BVOH, H = HIPS. Materials of your own use the code start you give them.
- **Variant:** P = PLA+, K = carbon fibre, F = glass fibre, B = PC-ABS, H = HF, M = matte, S = silk, W = wood, R = marble, G = galaxy, D = rainbow, N = neon, C = clear. Stone, dual, tri-colour and gradient have no letter of their own.
- **Colour:** the first three letters of the colour name. Colour names in Chinese, Japanese or Russian get English letters (黑色 → `BLA`, 赤 → `RED`), and ø, æ, ð, þ become o, ae, d, th (Rød → `ROD`). A light or dark shade puts its first letter in front (Light blue → `LBL`, Lichtblauw → `LBL`, Rosso chiaro → `CRO`).
- **Brand:** the brand abbreviation (BL = Bambu Lab, PRU = Prusament, POL = Polymaker, SUN = Sunlu …), left out for spools without a brand.
- A second full spool of the same colour and brand gets `-2`.

The code is created when you leave the code field empty. Brands of your own get an abbreviation made from the name, which you can change under **☰** → *Brands* or with the `set_brand` action. When you pick another brand for a spool with an automatic code, the code follows (`A-ORA` becomes `A-ORA-ALZ`); the old code printed on a label still finds the spool.

## Entities

| Entity | Meaning |
|---|---|
| `sensor.filament_slot_1` …, `sensor.filament_slot_2_1` …, `sensor.filament_slot_ht1` …, `sensor.filament_slot_ext`, `sensor.filament_slot_ext2` | grams left on the spool in the slot, attributes: code, material, colour, brand, AMS report |
| `select.filament_slot_N_spool` | which spool from the inventory is in the slot |
| `binary_sensor.filament_slot_N_check` | on when the AMS reports a different filament than the inventory |
| `sensor.filament_stock` | grams in stock, all spools in the attributes |
| `sensor.filament_low` | number of colours at or under the limit, list in the attributes |
| `sensor.filament_last_print` | grams of the last print, split per spool |
| `sensor.filament_print_count`, `sensor.filament_unassigned` | recorded prints, grams that could not be matched to a slot |
| `sensor.filament_print_cost` | expected cost of the running print, otherwise the cost of the last one (filament, energy, average electricity price and its source in the attributes) |
| `sensor.filament_month_usage`, `sensor.filament_month_cost` | grams and cost of the prints this month (reset on the 1st, last 12 months in the attributes; the cost sensor also has failed/cancelled counts and waste) |
| `sensor.filament_week_cost`, `sensor.filament_year_cost` | cost of the prints this week (from Monday) and this year, filament and energy in the attributes |
| `sensor.filament_month_waste`, `sensor.filament_month_success_rate` | grams wasted by failed and cancelled prints this month (cost in the attributes), share of finished prints this month in % |
| `sensor.filament_print_hours` | print hours of the printer, for maintenance |
| `binary_sensor.filament_maintenance` | on when a maintenance task is due |

## Actions

`add_spool`, `update_spool`, `remove_spool`, `assign_slot`, `weigh_spool`, `set_empty_spool_weight`, `set_brand`, `set_material`, `save_template`, `remove_template`, `import_spools`, `add_spool_from_slot`, `filament_manager_preview`, `filament_manager_import`, `filament_manager_undo`, `revert_print`, `edit_print`, `get_inventory`, `mark_ordered`, `save_shopping_item`, `remove_shopping_item`, `set_shopping_line`, `rate_filament`, `backup`, `restore`, `save_maintenance`, `maintenance_done`, `remove_maintenance`, `set_plate`, `set_ams_humidity`, `save_project`, `remove_project`, `set_print_project`, `report` (all under `bambu_filament_organiser.`). Spool actions take `product` for the filament type. `edit_print` takes an optional `state` (finish, failed, cancelled). `add_spool` takes an optional `template` (its name or id): everything except the colour comes from the template, and fields given in the action win. `save_template` makes a template from a `spool` and/or the fields you give; with `template` it changes or renames that one. With several printers, the slot actions take an optional `printer` (its name or serial number); without it the first printer is used. They are described in **Developer tools → Actions**.

## Events

- `bambu_filament_organiser_print_recorded` after every counted print
- `bambu_filament_organiser_low_filament` when a colour drops under the limit
- `bambu_filament_organiser_not_enough_filament` when a print starts and a spool has less filament than it needs, again if other slots turn out short while it starts (`job`, `slots` with `slot`, `needed_g`, `left_g` and, when another spool of the same filament has enough, `substitute`)

## How the grams are found

1. the per-slot weights ha-bambulab publishes on the *print weight* sensor (from the slicer),
2. otherwise the single slot in the AMS mapping of the job,
3. otherwise by the print progress made while each slot was the active tray (a multicolour print without per-slot weights: 40 % on slot 1 and 60 % on slot 3 splits the grams 40 : 60),
4. otherwise the single slot that was active during the print,
5. otherwise the grams are recorded as *without slot* and you get a notification.

The grams are an estimate: the slicer weight is calculated, not measured, and a stopped print is counted by its progress (time, not filament). For an exact check, put the spool on a kitchen scale and use **Weigh** in the spool details; the empty spool weight is subtracted and the remaining grams are set to the real value. When a print was counted on the wrong spool or on none (nobody entered the spool), **Edit** in the print history moves its grams to the right spool, also days later; a wrong print can also be taken back with the undo button.

### Prints without grams

When you start a print on the printer screen (from its memory, a USB drive or an SD card), it often reports no grams at all. Such a print is not lost: it is in *Prints* with the mark *Grams missing*, and you get a notification. There are two ways to complete it with **Edit**:

- **Type the grams** for each slot that was active during the print.
- **Read them from the sliced file.** In Bambu Studio export the plate (*Export plate sliced file*, `.gcode.3mf`, or *Export G-code*, `.gcode`) into a folder Home Assistant can read, list that folder in `allowlist_external_dirs` and enter it in the options as *Folder with sliced files*. From then on the file of a print without grams is looked up by its name, also a shortened one, or, when no name fits, by the print time. When it cannot tell, the notification on your phone offers up to three likely files and one tap finishes the job.

As soon as the grams are known, they are subtracted from the spools that were in the slots, like for any other print.

## Limitations

- Bambu Lab printers only.
- The integration never controls the printer by itself; the only controls are the buttons of the [printer card](#printer-card). AMS slot settings (type, colour) are still set in Bambu Studio or Bambu Handy.

## Help and feedback

Found a bug or missing a feature? Open an [issue](https://github.com/spikerHC/bambu-auto-filament-organiser/issues). Corrections to the translations are welcome too.

For a bug, attach the diagnostics file to the issue: **Settings → Devices & services → Bambu Auto Filament Organiser → ⋮** next to the printer → **Download diagnostics**. Best do it right after the problem, before you restart Home Assistant: the record of what the printer reported is kept in memory only.

The file holds what is needed to find the problem, such as settings, the state of slots, spools and recent prints, and that record. Names of prints and files are replaced; serial numbers, notes, locations and phone names are left out. The code, brand, type and colour name of each spool are in it as you typed them. Home Assistant itself adds system information to the file, including your time zone and the list of installed custom integrations, so look through it before you post it.

## Support

If the organiser saves you filament and time, you can buy me a coffee on Ko-fi. The cup at the spool shelf heading in the card opens the same page.

[![Support me on Ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/spikerhc)

## License

MIT

QR codes on spool labels are made with [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase (MIT).
