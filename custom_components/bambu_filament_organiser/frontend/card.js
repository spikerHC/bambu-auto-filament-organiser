// Bambu Auto Filament Organiser – dashboard card (also used by the side panel)
// type: custom:bambu-filament-organiser-card
// sections: [printer, ams, shelf, code, low, history, overview]   (default: printer, ams, shelf)
const DOMAIN = "bambu_filament_organiser";
const TAG = "bambu-filament-organiser-card";
const MATERIALS = ["PLA","PLA+","PLA Matte","PLA Silk","PLA Wood","PLA Marble","PLA-CF","PLA HF","PETG","PETG HF","PETG-CF","PCTG","TPU",
  "ABS","ABS-GF","ASA","ASA-CF","PC","PC-CF","PC-ABS","PA","PA-CF","PA6-CF","PA6-GF","PA12-CF","PAHT-CF","PPA-CF","PET-CF","PPS","PPS-CF","PP","PP-GF","POM",
  "PEEK","PEKK","PEI","PVA","BVOH","HIPS","Other"];
const MAT_GROUPS = ["basic","tech","hot","support","own","other"];
const SCHEMES = ["default","bambu","bambu_light"];
// what a material needs: enclosure, hardened nozzle, drying, a high temperature printer
function matNeeds(m) {
  const n = String(m?.name || "").toUpperCase(), out = [];
  if (m?.group === "hot") out.push("hot"); else if (m?.group === "tech") out.push("enclosure");
  if (/CF|GF/.test(n)) out.push("hardened");
  if (/^(PA|PPA|PC(?!TG)|PVA|BVOH|TPU|PET-CF|PEEK|PEKK|PEI)/.test(n)) out.push("dry");
  return out;
}
const FINISHES = ["","matte","silk","wood","marble","stone","galaxy","rainbow","neon","clear","dual","tri","gradient"];
const FINISH_EN = {matte: "Matte", silk: "Silk", wood: "Wood", marble: "Marble", stone: "Stone", galaxy: "Galaxy", rainbow: "Rainbow", neon: "Neon", clear: "Clear", dual: "Dual Color", tri: "Tri Color", gradient: "Gradient"};
const ALL_SECTIONS = ["printer","ams","shelf","code","low","history","overview"];
const DEFAULT_SECTIONS = ["printer","ams","shelf"];
// the card picker of earlier versions always wrote this list: it counts as "not chosen"
const OLD_STUB = ["overview","printer","ams","code","low","shelf","history"];
const sectionsOf = list => !Array.isArray(list) || JSON.stringify(list) === JSON.stringify(OLD_STUB) ? [...DEFAULT_SECTIONS] : list.filter(s => ALL_SECTIONS.includes(s));
const RUNNING = ["running","pause","prepare","slicing","init"];
// until the print starts, ha-bambulab still reports the progress of the last one
const PREPARING = ["prepare","slicing","init"];
// print states that need the user: shown as a coloured badge and banner (amber paused, red failed)
const ALERT = {pause: "pause", failed: "failed"};
// A failed print stays "failed" until the next print starts: the banner and the overview tile show it for a day, the red badge stays
const ALERT_FAILED_MS = 24 * 3600 * 1000;
const CAM_MS = 60000;   // camera picture
const alertOf = st => { const s = (st?.state || "").toLowerCase(), a = ALERT[s]; if (a !== "failed") return a;
  const at = Date.parse(st?.last_changed || ""); return isNaN(at) || Date.now() - at < ALERT_FAILED_MS ? a : undefined; };
const ALERT_ICON = {
  pause: `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>`,
  failed: `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 15h-2v-2h2v2Zm0-4h-2V7h2v6Z"/></svg>`};
const ALERT_COLOR = {pause: "#f5a524", failed: "var(--error-color,#db4437)"};

// texts by Home Assistant language: pt-BR first, then pt, then English; nn reads nb
// a text missing in a language falls back to English for that key only
const LC = {};
const langKey = (table, lang) => { const c = lang || "en", b = c.split("-")[0].toLowerCase(), a = {nn: "nb", no: "nb", "zh-TW": "zh-Hant", "zh-HK": "zh-Hant"}; return table[a[c] || c] ? a[c] || c : table[a[b] || b] ? a[b] || b : "en"; };
const langOf = lang => { const k = langKey(L, lang); return LC[k] ||= {...L.en, ...L[k]}; };
// support link of the author, a small cup at the spool shelf heading
const KOFI = "https://ko-fi.com/spikerhc";
const KOFI_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 5h14a1 1 0 0 1 1 1v1h1.5a3.5 3.5 0 0 1 0 7H18v.5A4.5 4.5 0 0 1 13.5 19h-6A4.5 4.5 0 0 1 3 14.5V6a1 1 0 0 1 1-1Zm15 4v3h1.5a1.5 1.5 0 0 0 0-3H18Z"/><path fill="#ff5e5b" d="M10.5 15.6 7.9 13.1a1.9 1.9 0 0 1 2.6-2.8 1.9 1.9 0 0 1 2.6 2.8Z"/></svg>`;
const L = {
  en: {title:"Filament Organiser", chamber:"chamber", nozzleL:"left nozzle", nozzleR:"right nozzle", speedL:"speed", fanL:"fan", lightL:"Printer light", pauseP:"Pause", resumeP:"Resume", stopP:"Stop", stopAsk:"Stop the print? It cannot be resumed afterwards.", stopYes:"Stop the print", stopNo:"Keep printing", setT:"Set", lowerT:"Lower", higherT:"Higher", spoolIn:"Spool in the slot", spoolMore:"Spool details", modelL:"Printer picture", modelAuto:"By the connected printer", stockT:"Stock", lookL:"Look", lookUser:"As chosen by each user", lookNew:"New", lookClassic:"Classic", lookMenu:"Classic look", lookTry:"Try the new look", miniOpen:"Open Filament Organiser", gallery:"Gallery", galleryEmpty:"Model pictures appear here from your next print on.", ready:"The printer is ready", onSpool:"{g} on the spool, {r} left after the print", lowOnly:"Show only these", showAll:"Show all", fnAll:"All functions", camera:"Camera", impExp:"Import and export", modelPic:"Print preview, {p} % done", grams_missing:"Grams missing", from_file:"Read grams from a file", plate:"Plate", pausedHint:"Print paused. The remaining time stops until it resumes.", failedHint:"Print failed. Check the printer.", printSuggest:"The spool now in the slot is suggested for grams without a spool. Check it before saving.", fmEmpty:"Do you keep your spools in Bambu Handy or Bambu Studio? Import them from the Filament Manager.", noSpoolG:"{g} g without a spool · assign", pcL:"Progress colour", pcMode:{accent:"Accent colour (default)", fixed:"One colour", thresholds:"By progress"}, colorL:"Colour", stepFrom:"Step {n}: from %", stepColor:"Step {n}: colour", smooth:"Smooth transition between colours", acL:"Frame of the printing spool", acMode:{accent:"Accent colour (default)", filament:"Filament colour", custom:"Own colour"}, backup:"Backup", bkTitle:"Backup and restore", bkHint:"A backup holds the whole inventory: spools, brands, materials, templates, and for each printer the slots, prints and monthly statistics. A backup file is also saved every night to {dir} (the last 7 are kept), and Home Assistant backups include the inventory too.", bkDownload:"Download backup", bkRestore:"Restore from a backup", bkFound:"Backup from {date}: {n} spools, {p} prints.", bkWarn:"Restoring replaces the current inventory. The current state is saved first, so you can go back.", bkGo:"Restore", bkDone:"Restored {n} spools. The previous state was saved as {file}.", bkBad:"This file is not a backup of this integration.", markOrdered:"Mark as ordered", ordered:"Ordered {d}", kofi:"Support on Ko-fi", overview:"Overview", stock:"In stock", lastPrint:"Last print", showMore:"Show more", showLess:"Show less", lowSpools:"Almost empty spools", templates:"Templates", fromTpl:"From template", saveTpl:"Save as template", tplSaved:"Template saved: {name}", tplName:"Template name", tplHint:"A template keeps everything of a spool except the colour: brand, material, finish, net weight, price and empty spool weight. Save one in the spool details, then pick it in Add spool → From template.", noTpl:"No templates yet. Open a spool and tap Save as template.", byColor:"Colour", leftPct:"{p} % left", cg:{white:"White", grey:"Grey", black:"Black", beige:"Beige", brown:"Brown", red:"Red", orange:"Orange", yellow:"Yellow", green:"Green", turquoise:"Turquoise", blue:"Blue", purple:"Purple", pink:"Pink"}, printHint:"Pick the spool that really printed each part and correct the grams if needed. The spools get their grams back or lose them.", edited:"edited", stats:"Statistics", allTime:"All time", dried:"Dried", driedToday:"Today", dryDue:"Dry it", daysAgo:"{n} days ago", humidity:"Humidity", noData:"No prints in this period", labels:"Labels", labelsT:"Print labels", labelsHint:"Labels with a QR code for the ticked spools. Print them on a sheet and cut them apart, or one by one on a label printer.", sheet:"A4 sheet (3 × 8)", roll:"Label printer (one per label)", selAll:"All", selNone:"None", third:"Third colour", collapse:"Collapse", fmSimilar:"a similar spool is in stock", fmLinkTo:"Link with an existing spool", fmAsNew:"add as a new spool", camBtn:"From camera", camHint:"Hold the spool in daylight without flash, fill the circle with filament and tap Capture. Shiny, silk and clear filament is only approximate.", camNoLive:"The live camera needs HTTPS (for example Nabu Casa). Take a photo instead.", camCapture:"Capture", camPhoto:"Take a photo", camWhite:"Calibrate on white paper", camReset:"Reset calibration", camWhiteHint:"Point the circle at white paper in the same light and tap Capture or take a photo.", camWhiteDone:"White balance saved. Now capture the filament.", camUse:"Use this colour", printersL:"Printers", groupBy:"Group by", byMat:"Material", byBrand:"Brand", byType:"Brand + type", allBrands:"All brands", noBrand:"No brand", fm:"Bambu Filament Manager", fmHint:"Spools from the Filament Manager in Bambu Handy or Bambu Studio. Nothing in your stock is overwritten: spools you already have keep their weight. Tick what should be added.", fmNew:"New spools", fmSame:"Probably already in stock", fmSameHint:"Tick to add it anyway as another spool. Unticked, it is only linked to your spool.", fmLinked:"{n} spools were imported before and are skipped.", fmDiff:"Weights differ, your weight is kept", fmDone:"Added {a}, linked {l}.", fmUndo:"Undo last import", fmUndone:"Removed {r} spools, {k} kept because they were used meanwhile.", fmNothing:"Nothing new to import.", label:"QR / NFC", labelHint:"Stick the label on the spool. Scan the QR code with the Home Assistant app, or write tag {id} to an NFC sticker. After scanning, your phone asks which slot the spool went into.", print:"Print", copyTag:"Copy tag", copied:"Copied", printer:"Printer", ams:"AMS and external spool", low:"Running low", shelf:"Spool shelf", history:"Prints", code:"Spool code", maint:"Maintenance", maintT:"Printer maintenance", maintHint:"Print hours are added up from the prints recorded here. When a task is due, you get a notification; tap Done after you did it.", maintKind:{plate:"Clean the build plate", lube:"Lubricate the rods and lead screws", nozzle:"Check or replace the nozzle"}, maintDue:"Due", maintLeft:"{h} h left", maintEvery:"Every {h} h", maintLast:"Last done {d}", maintNever:"Not done yet", maintDone:"Done", maintAdd:"Add a task", maintName:"Task name", hoursL:"Print hours", remove:"Remove", intervalH:"Interval (h)", projects:"Projects", projectsT:"Projects", projNew:"New project", projName:"Project name", customer:"Customer", pieces:"Pieces", extraCost:"Other costs (packaging, labour…)", margin:"Margin (%)", note:"Note", closedL:"Project closed", activeProj:"New prints go to", noneL:"— none —", projCost:"Filament and energy", projTotal:"Total cost", projPrice:"Selling price", projPiece:"Per piece", projProfit:"Profit", projEmpty:"No projects yet. Create one to group prints and see what to charge.", project:"Project", projConfirm:"Tap again to remove", prices:"/kg", pricesT:"Price per kg", pricesHint:"From spool prices and net weights, including empty spools you bought before.", byBrandType:"By brand and type", perKg:"/kg", pricesEmpty:"No spool has a price yet.", spoolsN:"spools", check:"Stock check", checkT:"Stock check", checkHint:"These spools were not weighed for a long time. Weigh each one with its spool on the scale, or confirm that the weight is still right.", checkAgo:"weighed {n} days ago", checkNever:"never weighed", checkOk:"Still right", checkEmpty:"All spools were weighed in the last {days} days.", report:"Report", reportT:"Monthly report", csv:"Download CSV", pdf:"PDF / print", reportHint:"The month's prints and costs for your bookkeeping. PDF opens the print window: choose Save as PDF.", reportTotal:"Total", dateL:"Date", gramsL:"Grams", hoursH:"Hours", statWeek:"Week", statMonth:"Month", statYear:"Year", costTotal:"Cost", grams:"Filament used", successRate:"Success rate", failedN:"Failed", cancelledN:"Cancelled", wasted:"Wasted", wasteRow:"{g} wasted", topPrints:"Most expensive prints", weekNote:"The weekly breakdown comes from the prints list.", cancelled:"Cancelled", resultP:"Result",
    platesT:"Build plates", plateHint:"Choose the plate that is in the printer now. Print hours are added to that plate only.", plateNow:"In the printer", plateAdd:"Add a plate", plateName:"Plate name", plateHours:"{h} h printed", humT:"AMS humidity", humHint:"Choose a humidity sensor and a limit for each AMS. You get a notification when the humidity is above the limit.", humSensor:"Sensor", humMax:"Limit (%)", humOwn:"Sensor of the AMS", humReset:"Reset",
    add:"Add spool", edit:"Edit", weigh:"Weigh", save:"Save", cancel:"Cancel", del:"Delete", archive:"Archive", close:"Close", search:"Search colour, brand, code…",
    none:"— no spool —", reports:"In AMS", unknown:"The AMS reports {t}, but the slot has no spool from stock.", changed:"The AMS reports a different colour than {n}. Was the spool swapped?",
    isIt:"Is it {n}?", addAms:"New spool from AMS", empty:"Empty", showEmpty:"empty", gross:"Weight on scale (g)", tare:"Empty spool (g)", remember:"Remember for brand",
    result:"Remaining", revert:"Revert", reverted:"reverted", unassigned:"without slot", printing:"printing", spools:"spools", value:"value",
    noSpools:"No spools yet. Add the first one.", confirmDel:"Delete this spool for good?", estimate:"estimate",
    scaleHint:"Put the spool on the scale and type the weight. The remaining filament is calculated from the empty spool weight.", byScale:"By weight {r} left ({g} − {t} empty spool)",
    cost:"print cost", lastCost:"last print cost", costMat:"filament", costEnergy:"energy", measured:"measured", guessed:"spool without price, average used",
    brands:"Brands", newBrand:"+ New brand…", brandName:"Brand name", abbr:"Code abbreviation", abbrHint:"Added to the spool code, e.g. A-BLA-{a}.", brandsHint:"Tap a brand to change its abbreviation or empty spool weight, or type a new brand.",
    exportCsv:"Export CSV", importCsv:"Import CSV", importTitle:"Import spools from CSV", importHint:"A CSV file with a header row: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. A file from Export CSV fits as it is. Empty cells leave the value as it is.", importFound:"{n} spools in the file: {a} new, {u} already in stock.", updateExisting:"Update spools that are already in stock", doImport:"Import", importDone:"Added {a}, updated {u}, skipped {s}.", importRow:"Row {r}: {e}", importNone:"No spools found in the file.", month:"This month", printsN:"prints",
    tareSrc:{spool:"weighed for this spool", brand:"weighed for the brand", web:"known value for the brand (±10 g)", generic:"generic estimate"},
    all:"All", slot:"Slot", nothing:"Nothing printed yet.", ext:"External", hideExt:"Hide the external spool", shelfDisp:"Shelf only for display, without buttons and filters",
    st:{running:"Printing", pause:"Paused", prepare:"Preparing", slicing:"Slicing", init:"Starting", finish:"Finished", failed:"Failed", idle:"Idle", offline:"Offline", unknown:"Unknown"},
    left:"left", doneAt:"done at", perJob:"grams for the job", needs:"still needed", nozzle:"nozzle", bed:"bed", target:"target", layer:"layer",
    notEnough:"Not enough: about {g} g missing", camLive:"Printer camera, open the live view", subSpool:"Another spool has enough: {spool}", feeds:"feeds {s}", materials:"Materials", newMaterial:"+ New material", matName:"Material name", codeStart:"Code start", codeStartHint:"Codes of this material start with {p}, e.g. {p}-BLA-BL", matsHint:"Built-in materials and materials of your own. Click a material of your own to change the start of its code.", removeMat:"Remove", grp:{basic:"Everyday", tech:"Engineering (enclosed printer)", hot:"High temperature", support:"Support", own:"Your own", other:"Other"}, need:{enclosure:"best in an enclosed printer", hardened:"hardened nozzle", dry:"dry before printing", hot:"needs a high-temperature printer"}, scheme:"Colour scheme", schemes:{default:"Home Assistant", bambu:"Bambu dark", bambu_light:"Bambu light"}, sectionsL:"Sections", cardTitle:"Title", bySlot:"By slot · on spool / still needed",
    codePh:"Spool code, e.g. A-BLA-BL-2", codeHint:"Type the code from the spool label to find it and put it into a slot.", notFound:"Spool {c} is not in stock.",
    newWithCode:"Add new spool {c}", toSlot:"Into slot", inSlot:"in {s}", allAbove:"All colours are above {g}.", spool1:"spool", spoolsN:"spools", fromAms:"Load from AMS"},
  sk: {title:"Filament Organiser", chamber:"komora", nozzleL:"ľavá tryska", nozzleR:"pravá tryska", speedL:"rýchlosť", fanL:"ventilátor", lightL:"Svetlo tlačiarne", pauseP:"Pozastaviť", resumeP:"Pokračovať", stopP:"Zastaviť", stopAsk:"Naozaj zastaviť tlač? Nedá sa v nej potom pokračovať.", stopYes:"Zastaviť tlač", stopNo:"Nechať tlačiť", setT:"Nastaviť", lowerT:"Znížiť", higherT:"Zvýšiť", spoolIn:"Cievka v slote", spoolMore:"Podrobnosti cievky", modelL:"Obrázok tlačiarne", modelAuto:"Podľa pripojenej tlačiarne", stockT:"Sklad", lookL:"Vzhľad", lookUser:"Podľa voľby každého používateľa", lookNew:"Nový", lookClassic:"Klasický", lookMenu:"Klasický vzhľad", lookTry:"Vyskúšať nový vzhľad", miniOpen:"Otvoriť Filament Organiser", gallery:"Galéria", galleryEmpty:"Obrázky modelov sa tu začnú zobrazovať od ďalšej tlače.", ready:"Tlačiareň je pripravená", onSpool:"Na cievke je {g}, po tlači zostane {r}", lowOnly:"Zobraziť len tie", showAll:"Zobraziť všetky", fnAll:"Všetky funkcie", camera:"Fotoaparát", impExp:"Import a export", modelPic:"Náhľad tlače, hotové na {p} %", grams_missing:"Chýbajú gramy", from_file:"Načítať gramy zo súboru", plate:"Podložka", platesT:"Tlačové podložky", plateHint:"Vyberte podložku, ktorá je teraz v tlačiarni. Hodiny tlače sa pripočítavajú len k tejto podložke.", plateNow:"V tlačiarni", plateAdd:"Pridať podložku", plateName:"Názov podložky", plateHours:"vytlačené {h} h", humT:"Vlhkosť AMS", humHint:"Vyberte pre každé AMS senzor vlhkosti a limit. Keď vlhkosť prekročí limit, dostanete upozornenie.", humSensor:"Senzor", humMax:"Limit (%)", humOwn:"Senzor AMS", humReset:"Obnoviť predvolené", maint:"Údržba", maintT:"Údržba tlačiarne", maintHint:"Hodiny tlače sa sčítavajú z tlačí zaznamenaných tu. Keď je úloha na rade, dostanete upozornenie; po vykonaní ťuknite na Hotovo.", maintKind:{plate:"Vyčistite tlačovú podložku", lube:"Namažte tyče a vodiace skrutky", nozzle:"Skontrolujte alebo vymeňte trysku"}, maintDue:"Na rade", maintLeft:"Zostáva {h} h", maintEvery:"Každých {h} h", maintLast:"Naposledy vykonané {d}", maintNever:"Ešte nevykonané", maintDone:"Hotovo", maintAdd:"Pridať úlohu", maintName:"Názov úlohy", hoursL:"Hodiny tlače", remove:"Odstrániť", intervalH:"Interval (h)", projects:"Projekty", projectsT:"Projekty", projNew:"Nový projekt", projName:"Názov projektu", customer:"Zákazník", pieces:"Kusy", extraCost:"Ostatné náklady (balenie, práca…)", margin:"Marža (%)", note:"Poznámka", closedL:"Projekt uzavretý", activeProj:"Nové tlače patria do", noneL:"— žiadny —", projCost:"Filament a energia", projTotal:"Celkové náklady", projPrice:"Predajná cena", projPiece:"Za kus", projProfit:"Zisk", projEmpty:"Zatiaľ žiadne projekty. Vytvorte projekt, aby ste mohli tlače zoskupiť a zistiť, koľko účtovať.", project:"Projekt", projConfirm:"Ťuknutím znova odstránite", prices:"/kg", pricesT:"Cena za kg", pricesHint:"Z cien cievok a čistých hmotností, vrátane prázdnych cievok, ktoré ste predtým kúpili.", byBrandType:"Podľa výrobcu a typu", perKg:"/kg", pricesEmpty:"Žiadna cievka zatiaľ nemá cenu.", check:"Kontrola skladu", checkT:"Kontrola skladu", checkHint:"Tieto cievky neboli dlho odvážené. Odvážte každú aj s cievkou na váhe, alebo potvrďte, že hmotnosť stále sedí.", checkAgo:"odvážené pred {n} dňami", checkNever:"nikdy neodvážené", checkOk:"Stále sedí", checkEmpty:"Všetky cievky boli odvážené za posledných {days} dní.", report:"Report", reportT:"Mesačný report", csv:"Stiahnuť CSV", pdf:"PDF / tlač", reportHint:"Tlače a náklady za mesiac pre vaše účtovníctvo. PDF otvorí okno tlače: zvoľte Uložiť ako PDF.", reportTotal:"Spolu", dateL:"Dátum", gramsL:"Gramy", hoursH:"Hodiny", pausedHint:"Tlač je pozastavená. Zostávajúci čas stojí, kým sa nespustí.", failedHint:"Tlač zlyhala. Skontrolujte tlačiareň.", printSuggest:"Pre gramy bez cievky je navrhnutá cievka, ktorá je teraz v slote. Pred uložením ju skontrolujte.", fmEmpty:"Máte cievky v Bambu Handy alebo Bambu Studiu? Importujte ich z Filament Managera.", noSpoolG:"{g} g bez cievky · priradiť", pcL:"Farba priebehu", pcMode:{accent:"Farba zvýraznenia (predvolená)", fixed:"Jedna farba", thresholds:"Podľa priebehu"}, colorL:"Farba", stepFrom:"Krok {n}: od %", stepColor:"Krok {n}: farba", smooth:"Plynulý prechod medzi farbami", acL:"Rámik tlačiacej cievky", acMode:{accent:"Farba zvýraznenia (predvolená)", filament:"Farba filamentu", custom:"Vlastná farba"}, backup:"Záloha", bkTitle:"Záloha a obnovenie", bkHint:"Záloha obsahuje celý sklad: cievky, výrobcov, materiály, šablóny a pri každej tlačiarni sloty, tlače a mesačné štatistiky. Súbor zálohy sa ukladá aj každú noc do {dir} (ostáva posledných 7) a sklad je aj v zálohách Home Assistanta.", bkDownload:"Stiahnuť zálohu", bkRestore:"Obnoviť zo zálohy", bkFound:"Záloha z {date}: {n} cievok, {p} tlačí.", bkWarn:"Obnovenie nahradí súčasný sklad. Súčasný stav sa najprv uloží, takže sa môžete vrátiť.", bkGo:"Obnoviť", bkDone:"Obnovených {n} cievok. Predchádzajúci stav je uložený ako {file}.", bkBad:"Tento súbor nie je záloha tejto integrácie.", markOrdered:"Označiť ako objednané", ordered:"Objednané {d}", kofi:"Podporiť na Ko-fi", overview:"Prehľad", stock:"Na sklade", lastPrint:"Posledná tlač", showMore:"Zobraziť viac", showLess:"Zobraziť menej", lowSpools:"Takmer prázdne cievky", templates:"Šablóny", fromTpl:"Zo šablóny", saveTpl:"Uložiť ako šablónu", tplSaved:"Šablóna uložená: {name}", tplName:"Názov šablóny", tplHint:"Šablóna si pamätá všetko z cievky okrem farby: výrobcu, materiál, povrch, čistú váhu, cenu a váhu prázdnej cievky. Ulož ju v detaile cievky a potom ju vyber v Pridať cievku → Zo šablóny.", noTpl:"Zatiaľ žiadne šablóny. Otvor cievku a klikni na Uložiť ako šablónu.", byColor:"Farba", leftPct:"Zostáva {p} %", cg:{white:"Biela", grey:"Sivá", black:"Čierna", beige:"Béžová", brown:"Hnedá", red:"Červená", orange:"Oranžová", yellow:"Žltá", green:"Zelená", turquoise:"Tyrkysová", blue:"Modrá", purple:"Fialová", pink:"Ružová"}, printHint:"Vyberte cievku, ktorá naozaj tlačila každú časť, a ak treba, opravte gramy. Cievky dostanú gramy späť alebo o ne prídu.", edited:"upravené", stats:"Štatistiky", allTime:"Celé obdobie", dried:"Sušená", driedToday:"Dnes", dryDue:"Vysušiť", daysAgo:"pred {n} dňami", humidity:"Vlhkosť", noData:"V tomto období nie sú žiadne tlače", labels:"Štítky", labelsT:"Tlač štítkov", labelsHint:"Štítky s QR kódom pre označené cievky. Vytlačte ich na hárok a rozstrihajte, alebo po jednom na tlačiarni štítkov.", sheet:"Hárok A4 (3 × 8)", roll:"Tlačiareň štítkov (po jednom)", selAll:"Všetky", selNone:"Žiadne", third:"Tretia farba", collapse:"Zbaliť", fmSimilar:"podobná cievka už je v sklade", fmLinkTo:"Prepojiť s existujúcou cievkou", fmAsNew:"pridať ako novú cievku", camBtn:"Z kamery", camHint:"Drž cievku pri dennom svetle bez blesku, vyplň krúžok filamentom a ťukni na Odfotiť. Lesklý, silk a priehľadný filament je len približný.", camNoLive:"Živá kamera potrebuje HTTPS (napr. Nabu Casa). Namiesto toho urob fotku.", camCapture:"Odfotiť", camPhoto:"Urobiť fotku", camWhite:"Kalibrovať na bielom papieri", camReset:"Zrušiť kalibráciu", camWhiteHint:"Namier krúžok na biely papier pri tom istom svetle a ťukni na Odfotiť alebo urob fotku.", camWhiteDone:"Vyváženie bielej je uložené. Teraz odfoť filament.", camUse:"Použiť túto farbu", printersL:"Tlačiarne", groupBy:"Zoskupiť podľa", byMat:"Materiál", byBrand:"Výrobca", byType:"Výrobca + typ", allBrands:"Všetci výrobcovia", noBrand:"Bez výrobcu", fm:"Bambu Filament Manager", fmHint:"Cievky z Filament Managera v Bambu Handy alebo Bambu Studiu. Nič vo vašom sklade sa neprepíše: cievky, ktoré už máte, si nechajú svoje gramy. Zaškrtnite, čo sa má pridať.", fmNew:"Nové cievky", fmSame:"Pravdepodobne už sú v sklade", fmSameHint:"Zaškrtnite, ak ju chcete aj tak pridať ako ďalšiu cievku. Nezaškrtnutá sa len prepojí s vašou cievkou.", fmLinked:"{n} cievok už bolo importovaných a preskočia sa.", fmDiff:"Gramy sa líšia, ostanú vaše", fmDone:"Pridané {a}, prepojené {l}.", fmUndo:"Vrátiť posledný import", fmUndone:"Odstránených {r} cievok, {k} ostalo, lebo sa medzitým použili.", fmNothing:"Nič nové na import.", label:"QR / NFC", labelHint:"Nalepte štítok na cievku. QR kód naskenujte aplikáciou Home Assistant alebo zapíšte tag {id} na NFC nálepku. Po naskenovaní sa vás telefón opýta, do ktorého slotu ste cievku vložili.", print:"Tlačiť", copyTag:"Kopírovať tag", copied:"Skopírované", printer:"Tlačiareň", ams:"AMS a vonkajšia cievka", low:"Dochádza", shelf:"Polica cievok", history:"Tlače", code:"Kód cievky", statWeek:"Týždeň", statMonth:"Mesiac", statYear:"Rok", costTotal:"Náklady", grams:"Spotrebovaný filament", successRate:"Úspešnosť", failedN:"Zlyhalo", cancelledN:"Zrušené", wasted:"Odpad", wasteRow:"odpad {g}", topPrints:"Najdrahšie tlače", weekNote:"Týždenný prehľad vychádza zo zoznamu tlačí.", cancelled:"Zrušená", resultP:"Výsledok",
    add:"Pridať cievku", edit:"Upraviť", weigh:"Odvážiť", save:"Uložiť", cancel:"Zrušiť", del:"Zmazať", archive:"Archivovať", close:"Zavrieť", search:"Hľadať farbu, výrobcu, kód…",
    none:"— nepriradené —", reports:"V AMS", unknown:"AMS hlási {t}, ale slot nemá cievku zo skladu.", changed:"AMS hlási inú farbu ako {n}. Bola cievka vymenená?",
    isIt:"Je to {n}?", addAms:"Nová cievka podľa AMS", empty:"Prázdna", showEmpty:"prázdne", gross:"Váha na váhe (g)", tare:"Prázdna cievka (g)", remember:"Zapamätať pre výrobcu",
    result:"Zostatok", revert:"Vrátiť", reverted:"vrátené", unassigned:"bez slotu", printing:"tlačí", spools:"cievok", value:"hodnota",
    noSpools:"Zatiaľ žiadne cievky. Pridaj prvú.", confirmDel:"Natrvalo zmazať túto cievku?", estimate:"odhad",
    scaleHint:"Polož cievku na váhu a zadaj, koľko ukazuje. Zostatok sa vypočíta podľa váhy prázdnej cievky.", byScale:"Podľa váhy zostáva {r} ({g} − {t} prázdna cievka)",
    cost:"cena tlače", lastCost:"cena poslednej tlače", costMat:"filament", costEnergy:"energia", measured:"merané", guessed:"cievka bez ceny, použitý priemer",
    brands:"Výrobcovia", newBrand:"+ Nový výrobca…", brandName:"Názov výrobcu", abbr:"Skratka v kóde", abbrHint:"Pridá sa do kódu cievky, napr. A-CIE-{a}.", brandsHint:"Klikni na výrobcu a zmeň jeho skratku alebo váhu prázdnej cievky, alebo napíš nového.",
    exportCsv:"Export CSV", importCsv:"Import CSV", importTitle:"Import cievok z CSV", importHint:"Súbor CSV s hlavičkou: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Súbor z Export CSV sedí tak, ako je. Prázdne bunky hodnotu nemenia.", importFound:"V súbore je {n} cievok: {a} nových, {u} už je v sklade.", updateExisting:"Aktualizovať cievky, ktoré už sú v sklade", doImport:"Importovať", importDone:"Pridané {a}, aktualizované {u}, preskočené {s}.", importRow:"Riadok {r}: {e}", importNone:"V súbore sa nenašli žiadne cievky.", month:"Tento mesiac", printsN:"tlačí",
    tareSrc:{spool:"odvážená pri tejto cievke", brand:"odvážená pre výrobcu", web:"známa hodnota výrobcu (±10 g)", generic:"bežný odhad"},
    all:"Všetky", slot:"Slot", nothing:"Zatiaľ žiadna tlač.", ext:"Vonkajšia", hideExt:"Skryť vonkajšiu cievku", shelfDisp:"Polica len na zobrazenie, bez tlačidiel a filtrov",
    st:{running:"Tlačí", pause:"Pozastavené", prepare:"Pripravuje", slicing:"Slicuje", init:"Spúšťa", finish:"Dokončené", failed:"Zlyhalo", idle:"Nečinná", offline:"Offline", unknown:"Neznámy"},
    left:"zostáva", doneAt:"hotové o", perJob:"gramov na úlohu", needs:"ešte spotrebuje", nozzle:"tryska", bed:"podložka", target:"cieľ", layer:"vrstva",
    notEnough:"Nevystačí: chýba asi {g} g", camLive:"Kamera tlačiarne, otvoriť živý obraz", subSpool:"Stačí iná cievka: {spool}", feeds:"podáva {s}", materials:"Materiály", newMaterial:"+ Nový materiál", matName:"Názov materiálu", codeStart:"Začiatok kódu", codeStartHint:"Kódy tohto materiálu začínajú {p}, napr. {p}-CIE-BL", matsHint:"Vstavané materiály a tvoje vlastné. Klikni na vlastný materiál a zmeníš začiatok jeho kódu.", removeMat:"Odstrániť", grp:{basic:"Bežné", tech:"Technické (uzavretá tlačiareň)", hot:"Vysokoteplotné", support:"Podporné", own:"Vlastné", other:"Iné"}, need:{enclosure:"najlepšie v uzavretej tlačiarni", hardened:"kalená tryska", dry:"pred tlačou vysušiť", hot:"potrebuje vysokoteplotnú tlačiareň"}, scheme:"Farebná schéma", schemes:{default:"Home Assistant", bambu:"Bambu tmavá", bambu_light:"Bambu svetlá"}, sectionsL:"Sekcie", cardTitle:"Nadpis", bySlot:"Podľa slotov · na cievke / ešte treba",
    codePh:"Kód cievky, napr. A-CIE-BL-2", codeHint:"Zadaj kód zo štítku cievky, nájdeš ju a vložíš do slotu.", notFound:"Cievka {c} nie je v sklade.",
    newWithCode:"Pridať novú cievku {c}", toSlot:"Do slotu", inSlot:"v {s}", allAbove:"Všetky farby sú nad limitom {g}.", spool1:"cievka", spoolsN:"cievok", fromAms:"Načítať z AMS"},
  cs: {title:"Filament Organiser", chamber:"komora", nozzleL:"levá tryska", nozzleR:"pravá tryska", speedL:"rychlost", fanL:"ventilátor", lightL:"Světlo tiskárny", pauseP:"Pozastavit", resumeP:"Pokračovat", stopP:"Zastavit", stopAsk:"Opravdu zastavit tisk? Nebude v něm možné pokračovat.", stopYes:"Zastavit tisk", stopNo:"Nechat tisknout", setT:"Nastavit", lowerT:"Snížit", higherT:"Zvýšit", spoolIn:"Cívka ve slotu", spoolMore:"Podrobnosti cívky", modelL:"Obrázek tiskárny", modelAuto:"Podle připojené tiskárny", stockT:"Sklad", lookL:"Vzhled", lookUser:"Podle volby každého uživatele", lookNew:"Nový", lookClassic:"Klasický", lookMenu:"Klasický vzhled", lookTry:"Vyzkoušet nový vzhled", miniOpen:"Otevřít Filament Organiser", gallery:"Galerie", galleryEmpty:"Obrázky modelů se zde začnou zobrazovat od příštího tisku.", ready:"Tiskárna je připravená", onSpool:"Na cívce je {g}, po tisku zůstane {r}", lowOnly:"Zobrazit jen tyto", showAll:"Zobrazit všechny", fnAll:"Všechny funkce", camera:"Fotoaparát", impExp:"Import a export", modelPic:"Náhled tisku, hotovo {p} %", grams_missing:"Chybí gramy", from_file:"Načíst gramy ze souboru", plate:"Podložka", platesT:"Tiskové podložky", plateHint:"Vyberte podložku, která je teď v tiskárně. Hodiny tisku se přičítají jen k této podložce.", plateNow:"V tiskárně", plateAdd:"Přidat podložku", plateName:"Název podložky", plateHours:"vytištěno {h} h", humT:"Vlhkost AMS", humHint:"Vyberte pro každé AMS senzor vlhkosti a limit. Když vlhkost překročí limit, dostanete oznámení.", humSensor:"Senzor", humMax:"Limit (%)", humOwn:"Senzor AMS", humReset:"Obnovit", maint:"Údržba", maintT:"Údržba tiskárny", maintHint:"Hodiny tisku se sčítají z tisků zaznamenaných zde. Když je úkol na řadě, dostanete oznámení; po provedení klepněte na Hotovo.", maintKind:{plate:"Vyčistěte tiskovou podložku", lube:"Namažte tyče a vodicí šrouby", nozzle:"Zkontrolujte nebo vyměňte trysku"}, maintDue:"Na řadě", maintLeft:"Zbývá {h} h", maintEvery:"Každých {h} h", maintLast:"Naposledy provedeno {d}", maintNever:"Ještě neprovedeno", maintDone:"Hotovo", maintAdd:"Přidat úkol", maintName:"Název úkolu", hoursL:"Hodiny tisku", remove:"Odebrat", intervalH:"Interval (h)", projects:"Projekty", projectsT:"Projekty", projNew:"Nový projekt", projName:"Název projektu", customer:"Zákazník", pieces:"Kusy", extraCost:"Ostatní náklady (balení, práce…)", margin:"Marže (%)", note:"Poznámka", closedL:"Projekt uzavřen", activeProj:"Nové tisky patří do", noneL:"— žádný —", projCost:"Filament a energie", projTotal:"Celkové náklady", projPrice:"Prodejní cena", projPiece:"Za kus", projProfit:"Zisk", projEmpty:"Zatím žádné projekty. Vytvořte projekt, abyste mohli tisky seskupit a zjistit, kolik účtovat.", project:"Projekt", projConfirm:"Klepnutím znovu odeberete", prices:"/kg", pricesT:"Cena za kg", pricesHint:"Z cen cívek a čistých hmotností, včetně prázdných cívek, které jste dříve koupili.", byBrandType:"Podle značky a typu", perKg:"/kg", pricesEmpty:"Žádná cívka zatím nemá cenu.", check:"Kontrola skladu", checkT:"Kontrola skladu", checkHint:"Tyto cívky nebyly dlouho zvážené. Zvažte každou i s cívkou na váze, nebo potvrďte, že hmotnost stále sedí.", checkAgo:"zváženo před {n} dny", checkNever:"nikdy nezváženo", checkOk:"Stále sedí", checkEmpty:"Všechny cívky byly zváženy za posledních {days} dní.", report:"Report", reportT:"Měsíční report", csv:"Stáhnout CSV", pdf:"PDF / tisk", reportHint:"Tisky a náklady za měsíc pro vaše účetnictví. PDF otevře okno tisku: zvolte Uložit jako PDF.", reportTotal:"Celkem", dateL:"Datum", gramsL:"Gramy", hoursH:"Hodiny", pausedHint:"Tisk je pozastaven. Zbývající čas stojí, dokud se znovu nespustí.", failedHint:"Tisk selhal. Zkontrolujte tiskárnu.", printSuggest:"Pro gramy bez cívky je navržena cívka, která je teď ve slotu. Před uložením ji zkontrolujte.", fmEmpty:"Máte cívky v Bambu Handy nebo Bambu Studiu? Importujte je z Filament Manageru.", noSpoolG:"{g} g bez cívky · přiřadit", pcL:"Barva průběhu", pcMode:{accent:"Barva zvýraznění (výchozí)", fixed:"Jedna barva", thresholds:"Podle průběhu"}, colorL:"Barva", stepFrom:"Krok {n}: od %", stepColor:"Krok {n}: barva", smooth:"Plynulý přechod mezi barvami", acL:"Rámeček tiskoucí cívky", acMode:{accent:"Barva zvýraznění (výchozí)", filament:"Barva filamentu", custom:"Vlastní barva"}, backup:"Záloha", bkTitle:"Záloha a obnovení", bkHint:"Záloha obsahuje celý sklad: cívky, výrobce, materiály, šablony a u každé tiskárny sloty, tisky a měsíční statistiky. Soubor zálohy se ukládá také každou noc do {dir} (zůstává posledních 7) a sklad je i v zálohách Home Assistantu.", bkDownload:"Stáhnout zálohu", bkRestore:"Obnovit ze zálohy", bkFound:"Záloha z {date}: {n} cívek, {p} tisků.", bkWarn:"Obnovení nahradí současný sklad. Současný stav se nejdřív uloží, takže se můžete vrátit.", bkGo:"Obnovit", bkDone:"Obnoveno {n} cívek. Předchozí stav je uložen jako {file}.", bkBad:"Tento soubor není záloha této integrace.", markOrdered:"Označit jako objednané", ordered:"Objednáno {d}", kofi:"Podpořit na Ko-fi", overview:"Přehled", stock:"Na skladě", lastPrint:"Poslední tisk", showMore:"Zobrazit více", showLess:"Zobrazit méně", lowSpools:"Téměř prázdné cívky", templates:"Šablony", fromTpl:"Ze šablony", saveTpl:"Uložit jako šablonu", tplSaved:"Šablona uložena: {name}", tplName:"Název šablony", tplHint:"Šablona si pamatuje vše z cívky kromě barvy: výrobce, materiál, povrch, čistou hmotnost, cenu a hmotnost prázdné cívky. Ulož ji v detailu cívky a pak ji vyber v Přidat cívku → Ze šablony.", noTpl:"Zatím žádné šablony. Otevři cívku a klikni na Uložit jako šablonu.", byColor:"Barva", leftPct:"Zbývá {p} %", cg:{white:"Bílá", grey:"Šedá", black:"Černá", beige:"Béžová", brown:"Hnědá", red:"Červená", orange:"Oranžová", yellow:"Žlutá", green:"Zelená", turquoise:"Tyrkysová", blue:"Modrá", purple:"Fialová", pink:"Růžová"}, printHint:"Vyberte cívku, která opravdu tiskla každou část, a v případě potřeby opravte gramy. Cívky dostanou gramy zpět nebo o ně přijdou.", edited:"upraveno", stats:"Statistiky", allTime:"Celé období", dried:"Sušená", driedToday:"Dnes", dryDue:"Vysušit", daysAgo:"před {n} dny", humidity:"Vlhkost", noData:"V tomto období nejsou žádné tisky", labels:"Štítky", labelsT:"Tisk štítků", labelsHint:"Štítky s QR kódem pro označené cívky. Vytiskněte je na arch a rozstříhejte, nebo po jednom na tiskárně štítků.", sheet:"Arch A4 (3 × 8)", roll:"Tiskárna štítků (po jednom)", selAll:"Všechny", selNone:"Žádné", third:"Třetí barva", collapse:"Sbalit", fmSimilar:"podobná cívka už je na skladě", fmLinkTo:"Propojit s existující cívkou", fmAsNew:"přidat jako novou cívku", camBtn:"Z kamery", camHint:"Drž cívku na denním světle bez blesku, vyplň kroužek filamentem a klepni na Vyfotit. Lesklý, silk a průhledný filament je jen přibližný.", camNoLive:"Živá kamera potřebuje HTTPS (např. Nabu Casa). Místo toho pořiď fotku.", camCapture:"Vyfotit", camPhoto:"Pořídit fotku", camWhite:"Kalibrovat na bílém papíře", camReset:"Zrušit kalibraci", camWhiteHint:"Namiř kroužek na bílý papír při stejném světle a klepni na Vyfotit nebo pořiď fotku.", camWhiteDone:"Vyvážení bílé je uloženo. Teď vyfoť filament.", camUse:"Použít tuto barvu", printersL:"Tiskárny", groupBy:"Seskupit podle", byMat:"Materiál", byBrand:"Výrobce", byType:"Výrobce + typ", allBrands:"Všichni výrobci", noBrand:"Bez výrobce", fm:"Bambu Filament Manager", fmHint:"Cívky z Filament Manageru v Bambu Handy nebo Bambu Studiu. Nic ve vašem skladu se nepřepíše: cívky, které už máte, si nechají své gramy. Zaškrtněte, co se má přidat.", fmNew:"Nové cívky", fmSame:"Pravděpodobně už jsou na skladě", fmSameHint:"Zaškrtněte, pokud ji chcete přesto přidat jako další cívku. Nezaškrtnutá se jen propojí s vaší cívkou.", fmLinked:"{n} cívek už bylo importováno a přeskočí se.", fmDiff:"Gramy se liší, zůstanou vaše", fmDone:"Přidáno {a}, propojeno {l}.", fmUndo:"Vrátit poslední import", fmUndone:"Odstraněno {r} cívek, {k} zůstalo, protože se mezitím použily.", fmNothing:"Nic nového k importu.", label:"QR / NFC", labelHint:"Nalepte štítek na cívku. QR kód naskenujte aplikací Home Assistant nebo zapište tag {id} na NFC samolepku. Po naskenování se vás telefon zeptá, do kterého slotu jste cívku vložili.", print:"Tisknout", copyTag:"Kopírovat tag", copied:"Zkopírováno", printer:"Tiskárna", ams:"AMS a externí cívka", low:"Dochází", shelf:"Police cívek", history:"Tisky", code:"Kód cívky", statWeek:"Týden", statMonth:"Měsíc", statYear:"Rok", costTotal:"Náklady", grams:"Spotřebovaný filament", successRate:"Úspěšnost", failedN:"Selhalo", cancelledN:"Zrušeno", wasted:"Odpad", wasteRow:"odpad {g}", topPrints:"Nejdražší tisky", weekNote:"Týdenní přehled vychází ze seznamu tisků.", cancelled:"Zrušen", resultP:"Výsledek",
    add:"Přidat cívku", edit:"Upravit", weigh:"Zvážit", save:"Uložit", cancel:"Zrušit", del:"Smazat", archive:"Archivovat", close:"Zavřít", search:"Hledat barvu, výrobce, kód…",
    none:"— nepřiřazeno —", reports:"V AMS", unknown:"AMS hlásí {t}, ale slot nemá cívku ze skladu.", changed:"AMS hlásí jinou barvu než {n}. Byla cívka vyměněna?",
    isIt:"Je to {n}?", addAms:"Nová cívka podle AMS", empty:"Prázdná", showEmpty:"prázdné", gross:"Hmotnost na váze (g)", tare:"Prázdná cívka (g)", remember:"Zapamatovat pro výrobce",
    result:"Zbývá", revert:"Vrátit", reverted:"vráceno", unassigned:"bez slotu", printing:"tiskne", spools:"cívek", value:"hodnota",
    noSpools:"Zatím žádné cívky. Přidejte první.", confirmDel:"Trvale smazat tuto cívku?", estimate:"odhad",
    scaleHint:"Polož cívku na váhu a zadej, kolik ukazuje. Zbytek se spočítá podle hmotnosti prázdné cívky.", byScale:"Podle váhy zbývá {r} ({g} − {t} prázdná cívka)",
    cost:"cena tisku", lastCost:"cena posledního tisku", costMat:"filament", costEnergy:"energie", measured:"měřeno", guessed:"cívka bez ceny, použit průměr",
    brands:"Výrobci", newBrand:"+ Nový výrobce…", brandName:"Název výrobce", abbr:"Zkratka v kódu", abbrHint:"Přidá se do kódu cívky, např. A-CER-{a}.", brandsHint:"Klikni na výrobce a změň jeho zkratku nebo hmotnost prázdné cívky, nebo napiš nového.",
    exportCsv:"Export CSV", importCsv:"Import CSV", importTitle:"Import cívek z CSV", importHint:"Soubor CSV s hlavičkou: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Soubor z Export CSV sedí tak, jak je. Prázdné buňky hodnotu nemění.", importFound:"V souboru je {n} cívek: {a} nových, {u} už je na skladě.", updateExisting:"Aktualizovat cívky, které už jsou na skladě", doImport:"Importovat", importDone:"Přidáno {a}, aktualizováno {u}, přeskočeno {s}.", importRow:"Řádek {r}: {e}", importNone:"V souboru nebyly nalezeny žádné cívky.", month:"Tento měsíc", printsN:"tisků",
    tareSrc:{spool:"zvážená u této cívky", brand:"zvážená pro výrobce", web:"známá hodnota výrobce (±10 g)", generic:"běžný odhad"},
    all:"Všechny", slot:"Slot", nothing:"Zatím žádný tisk.", ext:"Externí", hideExt:"Skrýt externí cívku", shelfDisp:"Police jen pro zobrazení, bez tlačítek a filtrů",
    st:{running:"Tiskne", pause:"Pozastaveno", prepare:"Připravuje", slicing:"Sliceuje", init:"Spouští", finish:"Dokončeno", failed:"Selhalo", idle:"Nečinná", offline:"Offline", unknown:"Neznámý"},
    left:"zbývá", doneAt:"hotovo v", perJob:"gramů na úlohu", needs:"ještě spotřebuje", nozzle:"tryska", bed:"podložka", target:"cíl", layer:"vrstva",
    notEnough:"Nevystačí: chybí asi {g} g", camLive:"Kamera tiskárny, otevřít živý obraz", subSpool:"Stačí jiná cívka: {spool}", feeds:"podává {s}", materials:"Materiály", newMaterial:"+ Nový materiál", matName:"Název materiálu", codeStart:"Začátek kódu", codeStartHint:"Kódy tohoto materiálu začínají {p}, např. {p}-CER-BL", matsHint:"Vestavěné materiály a tvoje vlastní. Klikni na vlastní materiál a změníš začátek jeho kódu.", removeMat:"Odstranit", grp:{basic:"Běžné", tech:"Technické (uzavřená tiskárna)", hot:"Vysokoteplotní", support:"Podpůrné", own:"Vlastní", other:"Jiné"}, need:{enclosure:"nejlépe v uzavřené tiskárně", hardened:"kalená tryska", dry:"před tiskem vysušit", hot:"potřebuje vysokoteplotní tiskárnu"}, scheme:"Barevné schéma", schemes:{default:"Home Assistant", bambu:"Bambu tmavé", bambu_light:"Bambu světlé"}, sectionsL:"Sekce", cardTitle:"Nadpis", bySlot:"Podle slotů · na cívce / ještě potřeba",
    codePh:"Kód cívky, např. A-CER-BL-2", codeHint:"Zadejte kód ze štítku cívky, najdete ji a vložíte do slotu.", notFound:"Cívka {c} není na skladě.",
    newWithCode:"Přidat novou cívku {c}", toSlot:"Do slotu", inSlot:"v {s}", allAbove:"Všechny barvy jsou nad limitem {g}.", spool1:"cívka", spoolsN:"cívek", fromAms:"Načíst z AMS"},
  de: {title:"Filament Organiser", chamber:"Bauraum", nozzleL:"linke Düse", nozzleR:"rechte Düse", speedL:"Geschwindigkeit", fanL:"Lüfter", lightL:"Druckerlicht", pauseP:"Pause", resumeP:"Fortsetzen", stopP:"Stoppen", stopAsk:"Druck stoppen? Er kann danach nicht fortgesetzt werden.", stopYes:"Druck stoppen", stopNo:"Weiterdrucken", setT:"Einstellen", lowerT:"Niedriger", higherT:"Höher", spoolIn:"Spule im Slot", spoolMore:"Spulendetails", modelL:"Druckerbild", modelAuto:"Nach verbundenem Drucker", stockT:"Lager", lookL:"Design", lookUser:"Wie von jedem Benutzer gewählt", lookNew:"Neu", lookClassic:"Klassisch", lookMenu:"Klassisches Design", lookTry:"Neues Design ausprobieren", miniOpen:"Filament Organiser öffnen", gallery:"Galerie", galleryEmpty:"Modellbilder erscheinen hier ab deinem nächsten Druck.", ready:"Der Drucker ist bereit", onSpool:"{g} auf der Spule, {r} Rest nach dem Druck", lowOnly:"Nur diese anzeigen", showAll:"Alle anzeigen", fnAll:"Alle Funktionen", camera:"Kamera", impExp:"Import und Export", modelPic:"Druckvorschau, {p} % fertig", grams_missing:"Gramm fehlen", from_file:"Gramm aus Datei lesen", plate:"Platte", platesT:"Druckplatten", plateHint:"Wähle die Platte, die jetzt im Drucker ist. Die Druckstunden werden nur dieser Platte angerechnet.", plateNow:"Im Drucker", plateAdd:"Platte hinzufügen", plateName:"Name der Platte", plateHours:"{h} h gedruckt", humT:"AMS-Feuchtigkeit", humHint:"Wähle für jedes AMS einen Feuchtigkeitssensor und einen Grenzwert. Wenn die Luftfeuchtigkeit darüber liegt, bekommst du eine Benachrichtigung.", humSensor:"Sensor", humMax:"Grenzwert (%)", humOwn:"Sensor des AMS", humReset:"Zurücksetzen", maint:"Wartung", maintT:"Druckerwartung", maintHint:"Die Druckstunden werden aus den hier aufgezeichneten Drucken addiert. Wenn eine Aufgabe fällig ist, bekommst du eine Benachrichtigung; tippe auf Erledigt, wenn du sie gemacht hast.", maintKind:{plate:"Druckplatte reinigen", lube:"Stangen und Gewindespindeln schmieren", nozzle:"Düse prüfen oder wechseln"}, maintDue:"Fällig", maintLeft:"Noch {h} h", maintEvery:"Alle {h} h", maintLast:"Zuletzt erledigt: {d}", maintNever:"Noch nicht erledigt", maintDone:"Erledigt", maintAdd:"Aufgabe hinzufügen", maintName:"Name der Aufgabe", hoursL:"Druckstunden", remove:"Entfernen", intervalH:"Intervall (h)", projects:"Projekte", projectsT:"Projekte", projNew:"Neues Projekt", projName:"Projektname", customer:"Kunde", pieces:"Stück", extraCost:"Sonstige Kosten (Verpackung, Arbeit …)", margin:"Marge (%)", note:"Notiz", closedL:"Projekt abgeschlossen", activeProj:"Neue Drucke gehen an", noneL:"— keins —", projCost:"Filament und Energie", projTotal:"Gesamtkosten", projPrice:"Verkaufspreis", projPiece:"Pro Stück", projProfit:"Gewinn", projEmpty:"Noch keine Projekte. Lege eines an, um Drucke zu gruppieren und zu sehen, was du verlangen solltest.", project:"Projekt", projConfirm:"Zum Entfernen erneut tippen", prices:"/kg", pricesT:"Preis pro kg", pricesHint:"Aus Spulenpreisen und Nettogewichten, einschließlich leerer Spulen, die du früher gekauft hast.", byBrandType:"Nach Marke und Typ", perKg:"/kg", pricesEmpty:"Keine Spule hat bisher einen Preis.", check:"Bestandskontrolle", checkT:"Bestandskontrolle", checkHint:"Diese Spulen wurden lange nicht gewogen. Wiege jede Spule samt Spulenkörper auf der Waage oder bestätige, dass das Gewicht noch stimmt.", checkAgo:"vor {n} Tagen gewogen", checkNever:"nie gewogen", checkOk:"Stimmt noch", checkEmpty:"Alle Spulen wurden in den letzten {days} Tagen gewogen.", report:"Bericht", reportT:"Monatsbericht", csv:"CSV herunterladen", pdf:"PDF / drucken", reportHint:"Die Drucke und Kosten des Monats für deine Buchhaltung. PDF öffnet den Druckdialog: Wähle Als PDF speichern.", reportTotal:"Gesamt", dateL:"Datum", gramsL:"Gramm", hoursH:"Stunden", pausedHint:"Druck pausiert. Die Restzeit steht, bis er weiterläuft.", failedHint:"Druck fehlgeschlagen. Prüfen Sie den Drucker.", printSuggest:"Für Gramm ohne Spule ist die Spule vorgeschlagen, die jetzt im Slot ist. Prüfen Sie sie vor dem Speichern.", fmEmpty:"Pflegen Sie Ihre Spulen in Bambu Handy oder Bambu Studio? Importieren Sie sie aus dem Filament Manager.", noSpoolG:"{g} g ohne Spule · zuordnen", pcL:"Farbe des Fortschritts", pcMode:{accent:"Akzentfarbe (Standard)", fixed:"Eine Farbe", thresholds:"Nach Fortschritt"}, colorL:"Farbe", stepFrom:"Stufe {n}: ab %", stepColor:"Stufe {n}: Farbe", smooth:"Weicher Übergang zwischen den Farben", acL:"Rahmen der druckenden Spule", acMode:{accent:"Akzentfarbe (Standard)", filament:"Filamentfarbe", custom:"Eigene Farbe"}, backup:"Sicherung", bkTitle:"Sichern und wiederherstellen", bkHint:"Eine Sicherung enthält das ganze Lager: Spulen, Hersteller, Materialien, Vorlagen und für jeden Drucker die Slots, Drucke und Monatsstatistiken. Jede Nacht wird außerdem eine Sicherungsdatei in {dir} gespeichert (die letzten 7 bleiben), und Home-Assistant-Backups enthalten das Lager ebenfalls.", bkDownload:"Sicherung herunterladen", bkRestore:"Aus einer Sicherung wiederherstellen", bkFound:"Sicherung vom {date}: {n} Spulen, {p} Drucke.", bkWarn:"Die Wiederherstellung ersetzt das aktuelle Lager. Der aktuelle Stand wird vorher gespeichert, Sie können also zurück.", bkGo:"Wiederherstellen", bkDone:"{n} Spulen wiederhergestellt. Der vorherige Stand wurde als {file} gespeichert.", bkBad:"Diese Datei ist keine Sicherung dieser Integration.", markOrdered:"Als bestellt markieren", ordered:"Bestellt {d}", kofi:"Auf Ko-fi unterstützen", overview:"Übersicht", stock:"Auf Lager", lastPrint:"Letzter Druck", showMore:"Mehr anzeigen", showLess:"Weniger anzeigen", lowSpools:"Fast leere Spulen", templates:"Vorlagen", fromTpl:"Aus Vorlage", saveTpl:"Als Vorlage speichern", tplSaved:"Vorlage gespeichert: {name}", tplName:"Name der Vorlage", tplHint:"Eine Vorlage merkt sich alles einer Spule außer der Farbe: Hersteller, Material, Oberfläche, Nettogewicht, Preis und Leerspulengewicht. Speichere sie in den Spulendetails und wähle sie dann unter Spule hinzufügen → Aus Vorlage.", noTpl:"Noch keine Vorlagen. Öffne eine Spule und tippe auf Als Vorlage speichern.", byColor:"Farbe", leftPct:"Noch {p} %", cg:{white:"Weiß", grey:"Grau", black:"Schwarz", beige:"Beige", brown:"Braun", red:"Rot", orange:"Orange", yellow:"Gelb", green:"Grün", turquoise:"Türkis", blue:"Blau", purple:"Lila", pink:"Rosa"}, printHint:"Wählen Sie die Spule, die jeden Teil wirklich gedruckt hat, und korrigieren Sie bei Bedarf die Gramm. Die Spulen bekommen ihre Gramm zurück oder verlieren sie.", edited:"bearbeitet", stats:"Statistik", allTime:"Gesamter Zeitraum", dried:"Getrocknet", driedToday:"Heute", dryDue:"Trocknen", daysAgo:"vor {n} Tagen", humidity:"Luftfeuchtigkeit", noData:"Keine Drucke in diesem Zeitraum", labels:"Etiketten", labelsT:"Etiketten drucken", labelsHint:"Etiketten mit QR-Code für die markierten Spulen. Auf einem Bogen drucken und ausschneiden, oder einzeln auf einem Etikettendrucker.", sheet:"A4-Bogen (3 × 8)", roll:"Etikettendrucker (einzeln)", selAll:"Alle", selNone:"Keine", third:"Dritte Farbe", collapse:"Einklappen", fmSimilar:"eine ähnliche Spule ist im Lager", fmLinkTo:"Mit vorhandener Spule verknüpfen", fmAsNew:"als neue Spule hinzufügen", camBtn:"Mit Kamera", camHint:"Halte die Spule ins Tageslicht ohne Blitz, fülle den Kreis mit Filament und tippe auf Aufnehmen. Glänzendes, Silk- und transparentes Filament ist nur ungefähr.", camNoLive:"Die Live-Kamera braucht HTTPS (zum Beispiel Nabu Casa). Mach stattdessen ein Foto.", camCapture:"Aufnehmen", camPhoto:"Foto machen", camWhite:"Auf weißem Papier kalibrieren", camReset:"Kalibrierung zurücksetzen", camWhiteHint:"Richte den Kreis im gleichen Licht auf weißes Papier und tippe auf Aufnehmen oder mach ein Foto.", camWhiteDone:"Weißabgleich gespeichert. Jetzt das Filament aufnehmen.", camUse:"Diese Farbe übernehmen", printersL:"Drucker", groupBy:"Gruppieren nach", byMat:"Material", byBrand:"Hersteller", byType:"Hersteller + Typ", allBrands:"Alle Hersteller", noBrand:"Ohne Hersteller", fm:"Bambu Filament Manager", fmHint:"Spulen aus dem Filament Manager in Bambu Handy oder Bambu Studio. In Ihrem Lager wird nichts überschrieben: vorhandene Spulen behalten ihr Gewicht. Haken Sie an, was hinzugefügt werden soll.", fmNew:"Neue Spulen", fmSame:"Wahrscheinlich schon im Lager", fmSameHint:"Anhaken, um sie trotzdem als weitere Spule hinzuzufügen. Ohne Haken wird sie nur mit Ihrer Spule verknüpft.", fmLinked:"{n} Spulen wurden schon importiert und werden übersprungen.", fmDiff:"Gewichte weichen ab, Ihr Gewicht bleibt", fmDone:"Hinzugefügt {a}, verknüpft {l}.", fmUndo:"Letzten Import rückgängig", fmUndone:"{r} Spulen entfernt, {k} behalten, weil sie inzwischen benutzt wurden.", fmNothing:"Nichts Neues zu importieren.", label:"QR / NFC", labelHint:"Kleben Sie das Etikett auf die Spule. Scannen Sie den QR-Code mit der Home-Assistant-App oder schreiben Sie den Tag {id} auf einen NFC-Aufkleber. Nach dem Scannen fragt Ihr Handy, in welchen Slot die Spule kam.", print:"Drucken", copyTag:"Tag kopieren", copied:"Kopiert", printer:"Drucker", ams:"AMS und externe Spule", low:"Wird knapp", shelf:"Spulenregal", history:"Drucke", code:"Spulencode", statWeek:"Woche", statMonth:"Monat", statYear:"Jahr", costTotal:"Kosten", grams:"Verbrauchtes Filament", successRate:"Erfolgsquote", failedN:"Fehlgeschlagen", cancelledN:"Abgebrochen", wasted:"Verschwendet", wasteRow:"{g} verschwendet", topPrints:"Teuerste Drucke", weekNote:"Die Wochenaufteilung stammt aus der Druckliste.", cancelled:"Abgebrochen", resultP:"Ergebnis",
    add:"Spule hinzufügen", edit:"Bearbeiten", weigh:"Wiegen", save:"Speichern", cancel:"Abbrechen", del:"Löschen", archive:"Archivieren", close:"Schließen", search:"Farbe, Hersteller, Code suchen…",
    none:"— nicht zugeordnet —", reports:"Im AMS", unknown:"Das AMS meldet {t}, aber der Slot hat keine Spule aus dem Lager.", changed:"Das AMS meldet eine andere Farbe als {n}. Wurde die Spule gewechselt?",
    isIt:"Ist es {n}?", addAms:"Neue Spule laut AMS", empty:"Leer", showEmpty:"leere", gross:"Gewicht auf der Waage (g)", tare:"Leere Spule (g)", remember:"Für Hersteller merken",
    result:"Rest", revert:"Zurücknehmen", reverted:"zurückgenommen", unassigned:"ohne Slot", printing:"druckt", spools:"Spulen", value:"Wert",
    noSpools:"Noch keine Spulen. Lege die erste an.", confirmDel:"Diese Spule endgültig löschen?", estimate:"Schätzung",
    scaleHint:"Spule auf die Waage legen und das Gewicht eingeben. Der Rest wird mit dem Gewicht der leeren Spule berechnet.", byScale:"Laut Waage noch {r} ({g} − {t} leere Spule)",
    cost:"Druckkosten", lastCost:"Kosten letzter Druck", costMat:"Filament", costEnergy:"Energie", measured:"gemessen", guessed:"Spule ohne Preis, Durchschnitt verwendet",
    brands:"Hersteller", newBrand:"+ Neuer Hersteller…", brandName:"Name des Herstellers", abbr:"Kürzel im Code", abbrHint:"Wird an den Spulencode angehängt, z. B. A-SCH-{a}.", brandsHint:"Tippe auf einen Hersteller, um Kürzel oder Leerspulengewicht zu ändern, oder gib einen neuen ein.",
    exportCsv:"CSV exportieren", importCsv:"CSV importieren", importTitle:"Spulen aus CSV importieren", importHint:"Eine CSV-Datei mit Kopfzeile: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Eine Datei aus „CSV exportieren“ passt unverändert. Leere Zellen ändern den Wert nicht.", importFound:"{n} Spulen in der Datei: {a} neu, {u} schon im Lager.", updateExisting:"Spulen aktualisieren, die schon im Lager sind", doImport:"Importieren", importDone:"Hinzugefügt {a}, aktualisiert {u}, übersprungen {s}.", importRow:"Zeile {r}: {e}", importNone:"In der Datei wurden keine Spulen gefunden.", month:"Diesen Monat", printsN:"Drucke",
    tareSrc:{spool:"für diese Spule gewogen", brand:"für den Hersteller gewogen", web:"bekannter Herstellerwert (±10 g)", generic:"allgemeine Schätzung"},
    all:"Alle", slot:"Slot", nothing:"Noch nichts gedruckt.", ext:"Extern", hideExt:"Externe Spule ausblenden", shelfDisp:"Regal nur zur Anzeige, ohne Tasten und Filter",
    st:{running:"Druckt", pause:"Pausiert", prepare:"Bereitet vor", slicing:"Slicing", init:"Startet", finish:"Fertig", failed:"Fehlgeschlagen", idle:"Bereit", offline:"Offline", unknown:"Unbekannt"},
    left:"verbleibend", doneAt:"fertig um", perJob:"Gramm für den Auftrag", needs:"noch benötigt", nozzle:"Düse", bed:"Bett", target:"Ziel", layer:"Schicht",
    notEnough:"Reicht nicht: es fehlen etwa {g} g", camLive:"Druckerkamera, Live-Ansicht öffnen", subSpool:"Eine andere Spule reicht aus: {spool}", feeds:"fördert {s}", materials:"Materialien", newMaterial:"+ Neues Material", matName:"Materialname", codeStart:"Codeanfang", codeStartHint:"Codes dieses Materials beginnen mit {p}, z. B. {p}-SCH-BL", matsHint:"Eingebaute und eigene Materialien. Klicke auf ein eigenes Material, um seinen Codeanfang zu ändern.", removeMat:"Entfernen", grp:{basic:"Alltag", tech:"Technisch (geschlossener Drucker)", hot:"Hochtemperatur", support:"Stützmaterial", own:"Eigene", other:"Sonstiges"}, need:{enclosure:"am besten im geschlossenen Drucker", hardened:"gehärtete Düse", dry:"vor dem Druck trocknen", hot:"braucht einen Hochtemperaturdrucker"}, scheme:"Farbschema", schemes:{default:"Home Assistant", bambu:"Bambu dunkel", bambu_light:"Bambu hell"}, sectionsL:"Bereiche", cardTitle:"Titel", bySlot:"Nach Slot · auf der Spule / noch nötig",
    codePh:"Spulencode, z. B. A-SCH-BL-2", codeHint:"Gib den Code vom Spulenetikett ein, um sie zu finden und in einen Slot zu setzen.", notFound:"Spule {c} ist nicht im Lager.",
    newWithCode:"Neue Spule {c} anlegen", toSlot:"In Slot", inSlot:"in {s}", allAbove:"Alle Farben liegen über {g}.", spool1:"Spule", spoolsN:"Spulen", fromAms:"Aus AMS laden"},
  fr: {title:"Filament Organiser", chamber:"enceinte", nozzleL:"buse gauche", nozzleR:"buse droite", speedL:"vitesse", fanL:"ventilateur", lightL:"Éclairage de l'imprimante", pauseP:"Pause", resumeP:"Reprendre", stopP:"Arrêter", stopAsk:"Arrêter l'impression ? Elle ne pourra pas être reprise ensuite.", stopYes:"Arrêter l'impression", stopNo:"Continuer l'impression", setT:"Appliquer", lowerT:"Diminuer", higherT:"Augmenter", spoolIn:"Bobine dans l'emplacement", spoolMore:"Détails de la bobine", modelL:"Image de l'imprimante", modelAuto:"Selon l'imprimante connectée", stockT:"Stock", lookL:"Apparence", lookUser:"Selon le choix de chaque utilisateur", lookNew:"Nouvelle", lookClassic:"Classique", lookMenu:"Apparence classique", lookTry:"Essayer la nouvelle apparence", miniOpen:"Ouvrir Filament Organiser", gallery:"Galerie", galleryEmpty:"Les images des modèles apparaîtront ici à partir de votre prochaine impression.", ready:"L’imprimante est prête", onSpool:"{g} sur la bobine, reste {r} après l’impression", lowOnly:"Afficher seulement celles-ci", showAll:"Tout afficher", fnAll:"Toutes les fonctions", camera:"Caméra", impExp:"Import et export", modelPic:"Aperçu de l’impression, {p} % terminé", grams_missing:"Grammes manquants", from_file:"Lire les grammes d'un fichier", plate:"Plateau", platesT:"Plateaux d'impression", plateHint:"Choisissez le plateau qui est maintenant dans l'imprimante. Les heures d'impression ne sont ajoutées qu'à ce plateau.", plateNow:"Dans l'imprimante", plateAdd:"Ajouter un plateau", plateName:"Nom du plateau", plateHours:"{h} h imprimées", humT:"Humidité de l'AMS", humHint:"Choisissez un capteur d'humidité et une limite pour chaque AMS. Vous recevez une notification quand l'humidité dépasse la limite.", humSensor:"Capteur", humMax:"Limite (%)", humOwn:"Capteur de l'AMS", humReset:"Réinitialiser", maint:"Entretien", maintT:"Entretien de l'imprimante", maintHint:"Les heures d'impression sont additionnées à partir des impressions enregistrées ici. Quand une tâche est à faire, vous recevez une notification ; appuyez sur Fait une fois la tâche effectuée.", maintKind:{plate:"Nettoyer le plateau d'impression", lube:"Lubrifier les tiges et les vis mères", nozzle:"Vérifier ou remplacer la buse"}, maintDue:"À faire", maintLeft:"Encore {h} h", maintEvery:"Toutes les {h} h", maintLast:"Dernière fois : {d}", maintNever:"Pas encore fait", maintDone:"Fait", maintAdd:"Ajouter une tâche", maintName:"Nom de la tâche", hoursL:"Heures d'impression", remove:"Supprimer", intervalH:"Intervalle (h)", projects:"Projets", projectsT:"Projets", projNew:"Nouveau projet", projName:"Nom du projet", customer:"Client", pieces:"Pièces", extraCost:"Autres coûts (emballage, main-d'œuvre…)", margin:"Marge (%)", note:"Note", closedL:"Projet clos", activeProj:"Les nouvelles impressions vont dans", noneL:"— aucun —", projCost:"Filament et énergie", projTotal:"Coût total", projPrice:"Prix de vente", projPiece:"Par pièce", projProfit:"Bénéfice", projEmpty:"Aucun projet pour l'instant. Créez-en un pour regrouper des impressions et voir combien facturer.", project:"Projet", projConfirm:"Appuyez à nouveau pour supprimer", prices:"/kg", pricesT:"Prix au kg", pricesHint:"D'après les prix des bobines et les poids nets, y compris les bobines vides achetées auparavant.", byBrandType:"Par marque et type", perKg:"/kg", pricesEmpty:"Aucune bobine n'a encore de prix.", check:"Contrôle du stock", checkT:"Contrôle du stock", checkHint:"Ces bobines n'ont pas été pesées depuis longtemps. Pesez chacune avec son support sur la balance, ou confirmez que le poids est toujours correct.", checkAgo:"pesée il y a {n} jours", checkNever:"jamais pesée", checkOk:"Toujours correct", checkEmpty:"Toutes les bobines ont été pesées au cours des {days} derniers jours.", report:"Rapport", reportT:"Rapport mensuel", csv:"Télécharger le CSV", pdf:"PDF / imprimer", reportHint:"Les impressions et les coûts du mois pour votre comptabilité. PDF ouvre la fenêtre d'impression : choisissez Enregistrer au format PDF.", reportTotal:"Total", dateL:"Date", gramsL:"Grammes", hoursH:"Heures", pausedHint:"Impression en pause. Le temps restant est figé jusqu'à la reprise.", failedHint:"Échec de l'impression. Vérifiez l'imprimante.", printSuggest:"Pour les grammes sans bobine, la bobine actuellement dans l'emplacement est proposée. Vérifiez-la avant d'enregistrer.", fmEmpty:"Vous gérez vos bobines dans Bambu Handy ou Bambu Studio ? Importez-les depuis le Filament Manager.", noSpoolG:"{g} g sans bobine · attribuer", pcL:"Couleur de la progression", pcMode:{accent:"Couleur d'accent (par défaut)", fixed:"Une couleur", thresholds:"Selon la progression"}, colorL:"Couleur", stepFrom:"Palier {n} : à partir de %", stepColor:"Palier {n} : couleur", smooth:"Transition douce entre les couleurs", acL:"Cadre de la bobine en impression", acMode:{accent:"Couleur d'accent (par défaut)", filament:"Couleur du filament", custom:"Couleur personnalisée"}, backup:"Sauvegarde", bkTitle:"Sauvegarde et restauration", bkHint:"Une sauvegarde contient tout l'inventaire : bobines, marques, matériaux, modèles et, pour chaque imprimante, les emplacements, les impressions et les statistiques mensuelles. Un fichier de sauvegarde est aussi enregistré chaque nuit dans {dir} (les 7 derniers sont conservés), et les sauvegardes de Home Assistant contiennent aussi l'inventaire.", bkDownload:"Télécharger la sauvegarde", bkRestore:"Restaurer depuis une sauvegarde", bkFound:"Sauvegarde du {date} : {n} bobines, {p} impressions.", bkWarn:"La restauration remplace l'inventaire actuel. L'état actuel est d'abord enregistré, vous pouvez donc revenir en arrière.", bkGo:"Restaurer", bkDone:"{n} bobines restaurées. L'état précédent a été enregistré sous {file}.", bkBad:"Ce fichier n'est pas une sauvegarde de cette intégration.", markOrdered:"Marquer comme commandé", ordered:"Commandé le {d}", kofi:"Soutenir sur Ko-fi", overview:"Aperçu", stock:"En stock", lastPrint:"Dernière impression", showMore:"Afficher plus", showLess:"Afficher moins", lowSpools:"Bobines presque vides", templates:"Modèles", fromTpl:"Depuis un modèle", saveTpl:"Enregistrer comme modèle", tplSaved:"Modèle enregistré : {name}", tplName:"Nom du modèle", tplHint:"Un modèle garde tout d'une bobine sauf la couleur : marque, matériau, finition, poids net, prix et poids de la bobine vide. Enregistrez-le dans les détails de la bobine, puis choisissez-le dans Ajouter une bobine → Depuis un modèle.", noTpl:"Pas encore de modèle. Ouvrez une bobine et touchez Enregistrer comme modèle.", byColor:"Couleur", leftPct:"Reste {p} %", cg:{white:"Blanc", grey:"Gris", black:"Noir", beige:"Beige", brown:"Marron", red:"Rouge", orange:"Orange", yellow:"Jaune", green:"Vert", turquoise:"Turquoise", blue:"Bleu", purple:"Violet", pink:"Rose"}, printHint:"Choisissez la bobine qui a vraiment imprimé chaque partie et corrigez les grammes si besoin. Les bobines récupèrent leurs grammes ou les perdent.", edited:"modifiée", stats:"Statistiques", allTime:"Toute la période", dried:"Séchée", driedToday:"Aujourd'hui", dryDue:"À sécher", daysAgo:"il y a {n} jours", humidity:"Humidité", noData:"Aucune impression sur cette période", labels:"Étiquettes", labelsT:"Imprimer les étiquettes", labelsHint:"Étiquettes avec code QR pour les bobines cochées. Imprimez-les sur une feuille et découpez-les, ou une par une sur une imprimante d'étiquettes.", sheet:"Feuille A4 (3 × 8)", roll:"Imprimante d'étiquettes (une par étiquette)", selAll:"Toutes", selNone:"Aucune", third:"Troisième couleur", collapse:"Replier", fmSimilar:"une bobine similaire est en stock", fmLinkTo:"Lier à une bobine existante", fmAsNew:"ajouter comme nouvelle bobine", camBtn:"Depuis la caméra", camHint:"Tenez la bobine à la lumière du jour sans flash, remplissez le cercle de filament et touchez Capturer. Les filaments brillants, silk et transparents restent approximatifs.", camNoLive:"La caméra en direct nécessite HTTPS (par exemple Nabu Casa). Prenez plutôt une photo.", camCapture:"Capturer", camPhoto:"Prendre une photo", camWhite:"Calibrer sur du papier blanc", camReset:"Réinitialiser la calibration", camWhiteHint:"Visez du papier blanc avec le cercle sous la même lumière et touchez Capturer ou prenez une photo.", camWhiteDone:"Balance des blancs enregistrée. Capturez maintenant le filament.", camUse:"Utiliser cette couleur", printersL:"Imprimantes", groupBy:"Grouper par", byMat:"Matériau", byBrand:"Marque", byType:"Marque + type", allBrands:"Toutes les marques", noBrand:"Sans marque", fm:"Bambu Filament Manager", fmHint:"Bobines du Filament Manager de Bambu Handy ou Bambu Studio. Rien n'est écrasé dans votre stock : les bobines existantes gardent leur poids. Cochez ce qui doit être ajouté.", fmNew:"Nouvelles bobines", fmSame:"Probablement déjà en stock", fmSameHint:"Cochez pour l'ajouter quand même comme une autre bobine. Non cochée, elle est seulement liée à votre bobine.", fmLinked:"{n} bobines ont déjà été importées et sont ignorées.", fmDiff:"Les poids diffèrent, votre poids est conservé", fmDone:"Ajoutées {a}, liées {l}.", fmUndo:"Annuler le dernier import", fmUndone:"{r} bobines supprimées, {k} conservées car utilisées entre-temps.", fmNothing:"Rien de nouveau à importer.", label:"QR / NFC", labelHint:"Collez l'étiquette sur la bobine. Scannez le QR code avec l'app Home Assistant ou écrivez le tag {id} sur un autocollant NFC. Après le scan, votre téléphone demande dans quel emplacement la bobine a été mise.", print:"Imprimer", copyTag:"Copier le tag", copied:"Copié", printer:"Imprimante", ams:"AMS et bobine externe", low:"Bientôt épuisé", shelf:"Étagère de bobines", history:"Impressions", code:"Code de bobine", statWeek:"Semaine", statMonth:"Mois", statYear:"Année", costTotal:"Coût", grams:"Filament utilisé", successRate:"Taux de réussite", failedN:"Échouées", cancelledN:"Annulées", wasted:"Gaspillé", wasteRow:"{g} gaspillés", topPrints:"Impressions les plus chères", weekNote:"Le détail hebdomadaire provient de la liste des impressions.", cancelled:"Annulée", resultP:"Résultat",
    add:"Ajouter une bobine", edit:"Modifier", weigh:"Peser", save:"Enregistrer", cancel:"Annuler", del:"Supprimer", archive:"Archiver", close:"Fermer", search:"Chercher couleur, marque, code…",
    none:"— non associée —", reports:"Dans l'AMS", unknown:"L'AMS signale {t}, mais l'emplacement n'a pas de bobine du stock.", changed:"L'AMS signale une autre couleur que {n}. La bobine a-t-elle été changée ?",
    isIt:"Est-ce {n} ?", addAms:"Nouvelle bobine selon l'AMS", empty:"Vide", showEmpty:"vides", gross:"Poids sur la balance (g)", tare:"Bobine vide (g)", remember:"Mémoriser pour la marque",
    result:"Reste", revert:"Annuler", reverted:"annulée", unassigned:"sans emplacement", printing:"impression", spools:"bobines", value:"valeur",
    noSpools:"Aucune bobine. Ajoutez la première.", confirmDel:"Supprimer définitivement cette bobine ?", estimate:"estimation",
    scaleHint:"Posez la bobine sur la balance et saisissez le poids. Le reste est calculé avec le poids de la bobine vide.", byScale:"D'après la balance, il reste {r} ({g} − {t} bobine vide)",
    cost:"coût d'impression", lastCost:"coût de la dernière impression", costMat:"filament", costEnergy:"énergie", measured:"mesurée", guessed:"bobine sans prix, moyenne utilisée",
    brands:"Marques", newBrand:"+ Nouvelle marque…", brandName:"Nom de la marque", abbr:"Abréviation dans le code", abbrHint:"Ajoutée au code de la bobine, p. ex. A-NOI-{a}.", brandsHint:"Touchez une marque pour changer son abréviation ou le poids de la bobine vide, ou saisissez une nouvelle marque.",
    exportCsv:"Exporter en CSV", importCsv:"Importer un CSV", importTitle:"Importer des bobines depuis un CSV", importHint:"Un fichier CSV avec une ligne d'en-tête : code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Un fichier issu de « Exporter en CSV » convient tel quel. Les cellules vides ne changent pas la valeur.", importFound:"{n} bobines dans le fichier : {a} nouvelles, {u} déjà en stock.", updateExisting:"Mettre à jour les bobines déjà en stock", doImport:"Importer", importDone:"Ajoutées {a}, mises à jour {u}, ignorées {s}.", importRow:"Ligne {r} : {e}", importNone:"Aucune bobine trouvée dans le fichier.", month:"Ce mois-ci", printsN:"impressions",
    tareSrc:{spool:"pesée pour cette bobine", brand:"pesée pour la marque", web:"valeur connue de la marque (±10 g)", generic:"estimation générale"},
    all:"Toutes", slot:"Emplacement", nothing:"Aucune impression pour l'instant.", ext:"Externe", hideExt:"Masquer la bobine externe", shelfDisp:"Étagère en affichage seul, sans boutons ni filtres",
    st:{running:"Impression", pause:"En pause", prepare:"Préparation", slicing:"Découpage", init:"Démarrage", finish:"Terminée", failed:"Échec", idle:"Inactive", offline:"Hors ligne", unknown:"Inconnu"},
    left:"restant", doneAt:"fini à", perJob:"grammes pour la tâche", needs:"encore nécessaires", nozzle:"buse", bed:"plateau", target:"cible", layer:"couche",
    notEnough:"Insuffisant : il manque environ {g} g", camLive:"Caméra de l'imprimante, ouvrir la vue en direct", subSpool:"Une autre bobine suffit : {spool}", feeds:"alimente {s}", materials:"Matériaux", newMaterial:"+ Nouveau matériau", matName:"Nom du matériau", codeStart:"Début du code", codeStartHint:"Les codes de ce matériau commencent par {p}, p. ex. {p}-NOI-BL", matsHint:"Matériaux intégrés et matériaux personnalisés. Cliquez sur un matériau personnalisé pour changer le début de son code.", removeMat:"Supprimer", grp:{basic:"Courants", tech:"Techniques (imprimante fermée)", hot:"Haute température", support:"Support", own:"Personnalisés", other:"Autre"}, need:{enclosure:"idéal en imprimante fermée", hardened:"buse trempée", dry:"sécher avant impression", hot:"nécessite une imprimante haute température"}, scheme:"Jeu de couleurs", schemes:{default:"Home Assistant", bambu:"Bambu sombre", bambu_light:"Bambu clair"}, sectionsL:"Sections", cardTitle:"Titre", bySlot:"Par emplacement · sur la bobine / encore nécessaire",
    codePh:"Code de bobine, p. ex. A-NOI-BL-2", codeHint:"Saisissez le code de l'étiquette pour trouver la bobine et la placer dans un emplacement.", notFound:"La bobine {c} n'est pas en stock.",
    newWithCode:"Ajouter la nouvelle bobine {c}", toSlot:"Dans l'emplacement", inSlot:"dans {s}", allAbove:"Toutes les couleurs sont au-dessus de {g}.", spool1:"bobine", spoolsN:"bobines", fromAms:"Charger depuis l'AMS"},
  pl: {title:"Filament Organiser", chamber:"komora", nozzleL:"lewa dysza", nozzleR:"prawa dysza", speedL:"prędkość", fanL:"wentylator", lightL:"Światło drukarki", pauseP:"Wstrzymaj", resumeP:"Wznów", stopP:"Zatrzymaj", stopAsk:"Zatrzymać wydruk? Nie będzie można go potem wznowić.", stopYes:"Zatrzymaj wydruk", stopNo:"Drukuj dalej", setT:"Ustaw", lowerT:"Obniż", higherT:"Podwyższ", spoolIn:"Szpula w slocie", spoolMore:"Szczegóły szpuli", modelL:"Obraz drukarki", modelAuto:"Według podłączonej drukarki", stockT:"Magazyn", lookL:"Wygląd", lookUser:"Zgodnie z wyborem każdego użytkownika", lookNew:"Nowy", lookClassic:"Klasyczny", lookMenu:"Klasyczny wygląd", lookTry:"Wypróbuj nowy wygląd", miniOpen:"Otwórz Filament Organiser", gallery:"Galeria", galleryEmpty:"Obrazki modeli będą się tu pojawiać od następnego wydruku.", ready:"Drukarka jest gotowa", onSpool:"Na szpuli jest {g}, po wydruku zostanie {r}", lowOnly:"Pokaż tylko te", showAll:"Pokaż wszystkie", fnAll:"Wszystkie funkcje", camera:"Aparat", impExp:"Import i eksport", modelPic:"Podgląd wydruku, gotowe {p} %", grams_missing:"Brak gramów", from_file:"Odczytaj gramy z pliku", plate:"Płyta", platesT:"Płyty robocze", plateHint:"Wybierz płytę, która jest teraz w drukarce. Godziny druku są dodawane tylko do tej płyty.", plateNow:"W drukarce", plateAdd:"Dodaj płytę", plateName:"Nazwa płyty", plateHours:"wydrukowano {h} godz.", humT:"Wilgotność AMS", humHint:"Wybierz czujnik wilgotności i limit dla każdego AMS. Dostajesz powiadomienie, gdy wilgotność przekracza limit.", humSensor:"Czujnik", humMax:"Limit (%)", humOwn:"Czujnik AMS", humReset:"Przywróć", maint:"Konserwacja", maintT:"Konserwacja drukarki", maintHint:"Godziny druku są sumowane z wydruków zapisanych tutaj. Gdy zadanie jest wymagane, dostajesz powiadomienie; po wykonaniu stuknij Gotowe.", maintKind:{plate:"Wyczyść płytę roboczą", lube:"Nasmaruj prowadnice i śruby pociągowe", nozzle:"Sprawdź lub wymień dyszę"}, maintDue:"Do wykonania", maintLeft:"Zostało {h} godz.", maintEvery:"Co {h} godz.", maintLast:"Ostatnio wykonano {d}", maintNever:"Jeszcze nie wykonano", maintDone:"Gotowe", maintAdd:"Dodaj zadanie", maintName:"Nazwa zadania", hoursL:"Godziny druku", remove:"Usuń", intervalH:"Odstęp (godz.)", projects:"Projekty", projectsT:"Projekty", projNew:"Nowy projekt", projName:"Nazwa projektu", customer:"Klient", pieces:"Sztuki", extraCost:"Inne koszty (opakowanie, robocizna…)", margin:"Marża (%)", note:"Notatka", closedL:"Projekt zamknięty", activeProj:"Nowe wydruki trafiają do", noneL:"— brak —", projCost:"Filament i energia", projTotal:"Koszt całkowity", projPrice:"Cena sprzedaży", projPiece:"Za sztukę", projProfit:"Zysk", projEmpty:"Brak projektów. Utwórz projekt, aby grupować wydruki i zobaczyć, ile policzyć.", project:"Projekt", projConfirm:"Stuknij ponownie, aby usunąć", prices:"/kg", pricesT:"Cena za kg", pricesHint:"Na podstawie cen szpul i wag netto, także pustych szpul kupionych wcześniej.", byBrandType:"Według marki i typu", perKg:"/kg", pricesEmpty:"Żadna szpula nie ma jeszcze ceny.", check:"Kontrola zapasów", checkT:"Kontrola zapasów", checkHint:"Te szpule nie były ważone od dawna. Zważ każdą z nich razem z szpulą na wadze albo potwierdź, że waga jest nadal prawidłowa.", checkAgo:"ważono {n} dni temu", checkNever:"nigdy nie ważono", checkOk:"Nadal się zgadza", checkEmpty:"Wszystkie szpule zważono w ciągu ostatnich {days} dni.", report:"Raport", reportT:"Raport miesięczny", csv:"Pobierz CSV", pdf:"PDF / drukuj", reportHint:"Wydruki i koszty z miesiąca na potrzeby księgowości. PDF otwiera okno drukowania: wybierz Zapisz jako PDF.", reportTotal:"Razem", dateL:"Data", gramsL:"Gramy", hoursH:"Godziny", pausedHint:"Wydruk wstrzymany. Pozostały czas stoi do wznowienia.", failedHint:"Wydruk nie powiódł się. Sprawdź drukarkę.", printSuggest:"Dla gramów bez szpuli proponowana jest szpula, która jest teraz w slocie. Sprawdź ją przed zapisaniem.", fmEmpty:"Masz szpule w Bambu Handy lub Bambu Studio? Zaimportuj je z Filament Managera.", noSpoolG:"{g} g bez szpuli · przypisz", pcL:"Kolor postępu", pcMode:{accent:"Kolor akcentu (domyślny)", fixed:"Jeden kolor", thresholds:"Według postępu"}, colorL:"Kolor", stepFrom:"Próg {n}: od %", stepColor:"Próg {n}: kolor", smooth:"Płynne przejście między kolorami", acL:"Ramka drukującej szpuli", acMode:{accent:"Kolor akcentu (domyślny)", filament:"Kolor filamentu", custom:"Własny kolor"}, backup:"Kopia zapasowa", bkTitle:"Kopia zapasowa i przywracanie", bkHint:"Kopia zapasowa zawiera cały magazyn: szpule, producentów, materiały, szablony, a dla każdej drukarki sloty, wydruki i statystyki miesięczne. Plik kopii jest też zapisywany co noc w {dir} (zostaje ostatnich 7), a kopie zapasowe Home Assistanta również zawierają magazyn.", bkDownload:"Pobierz kopię zapasową", bkRestore:"Przywróć z kopii zapasowej", bkFound:"Kopia z {date}: {n} szpul, {p} wydruków.", bkWarn:"Przywrócenie zastępuje obecny magazyn. Obecny stan zostanie najpierw zapisany, więc można wrócić.", bkGo:"Przywróć", bkDone:"Przywrócono {n} szpul. Poprzedni stan zapisano jako {file}.", bkBad:"Ten plik nie jest kopią zapasową tej integracji.", markOrdered:"Oznacz jako zamówione", ordered:"Zamówiono {d}", kofi:"Wesprzyj na Ko-fi", overview:"Przegląd", stock:"Na stanie", lastPrint:"Ostatni wydruk", showMore:"Pokaż więcej", showLess:"Pokaż mniej", lowSpools:"Prawie puste szpule", templates:"Szablony", fromTpl:"Z szablonu", saveTpl:"Zapisz jako szablon", tplSaved:"Zapisano szablon: {name}", tplName:"Nazwa szablonu", tplHint:"Szablon zapamiętuje wszystko ze szpuli oprócz koloru: producenta, materiał, wykończenie, wagę netto, cenę i wagę pustej szpuli. Zapisz go w szczegółach szpuli, a potem wybierz w Dodaj szpulę → Z szablonu.", noTpl:"Nie ma jeszcze szablonów. Otwórz szpulę i kliknij Zapisz jako szablon.", byColor:"Kolor", leftPct:"Zostało {p} %", cg:{white:"Biały", grey:"Szary", black:"Czarny", beige:"Beżowy", brown:"Brązowy", red:"Czerwony", orange:"Pomarańczowy", yellow:"Żółty", green:"Zielony", turquoise:"Turkusowy", blue:"Niebieski", purple:"Fioletowy", pink:"Różowy"}, printHint:"Wybierz szpulę, która naprawdę drukowała każdą część, i w razie potrzeby popraw gramy. Szpule odzyskują gramy albo je tracą.", edited:"edytowano", stats:"Statystyki", allTime:"Cały okres", dried:"Suszona", driedToday:"Dziś", dryDue:"Wysusz", daysAgo:"{n} dni temu", humidity:"Wilgotność", noData:"Brak wydruków w tym okresie", labels:"Etykiety", labelsT:"Drukuj etykiety", labelsHint:"Etykiety z kodem QR dla zaznaczonych szpul. Wydrukuj je na arkuszu i wytnij albo pojedynczo na drukarce etykiet.", sheet:"Arkusz A4 (3 × 8)", roll:"Drukarka etykiet (pojedynczo)", selAll:"Wszystkie", selNone:"Żadne", third:"Trzeci kolor", collapse:"Zwiń", fmSimilar:"podobna szpula jest w magazynie", fmLinkTo:"Połącz z istniejącą szpulą", fmAsNew:"dodaj jako nową szpulę", camBtn:"Z aparatu", camHint:"Trzymaj szpulę w świetle dziennym bez lampy błyskowej, wypełnij kółko filamentem i stuknij Zrób zdjęcie. Błyszczący, silk i przezroczysty filament będzie tylko przybliżony.", camNoLive:"Kamera na żywo wymaga HTTPS (np. Nabu Casa). Zrób zamiast tego zdjęcie.", camCapture:"Zrób zdjęcie", camPhoto:"Zdjęcie z aparatu", camWhite:"Kalibruj na białym papierze", camReset:"Usuń kalibrację", camWhiteHint:"Skieruj kółko na biały papier w tym samym świetle i stuknij Zrób zdjęcie.", camWhiteDone:"Balans bieli zapisany. Teraz sfotografuj filament.", camUse:"Użyj tego koloru", printersL:"Drukarki", groupBy:"Grupuj wg", byMat:"Materiał", byBrand:"Producent", byType:"Producent + typ", allBrands:"Wszyscy producenci", noBrand:"Bez producenta", fm:"Bambu Filament Manager", fmHint:"Szpule z Filament Managera w Bambu Handy lub Bambu Studio. Nic w magazynie nie zostanie nadpisane: istniejące szpule zachowują swoje gramy. Zaznacz, co dodać.", fmNew:"Nowe szpule", fmSame:"Prawdopodobnie już w magazynie", fmSameHint:"Zaznacz, aby mimo to dodać ją jako kolejną szpulę. Niezaznaczona zostanie tylko połączona z twoją szpulą.", fmLinked:"{n} szpul zaimportowano wcześniej, zostaną pominięte.", fmDiff:"Gramy się różnią, zostają twoje", fmDone:"Dodano {a}, połączono {l}.", fmUndo:"Cofnij ostatni import", fmUndone:"Usunięto {r} szpul, {k} zostało, bo w międzyczasie ich użyto.", fmNothing:"Nic nowego do importu.", label:"QR / NFC", labelHint:"Naklej etykietę na szpulę. Zeskanuj kod QR aplikacją Home Assistant albo zapisz tag {id} na naklejce NFC. Po skanowaniu telefon zapyta, do którego slotu włożono szpulę.", print:"Drukuj", copyTag:"Kopiuj tag", copied:"Skopiowano", printer:"Drukarka", ams:"AMS i szpula zewnętrzna", low:"Kończy się", shelf:"Półka ze szpulami", history:"Wydruki", code:"Kod szpuli", statWeek:"Tydzień", statMonth:"Miesiąc", statYear:"Rok", costTotal:"Koszt", grams:"Zużyty filament", successRate:"Skuteczność", failedN:"Nieudane", cancelledN:"Anulowane", wasted:"Zmarnowane", wasteRow:"{g} zmarnowano", topPrints:"Najdroższe wydruki", weekNote:"Podział tygodniowy pochodzi z listy wydruków.", cancelled:"Anulowany", resultP:"Wynik",
    add:"Dodaj szpulę", edit:"Edytuj", weigh:"Zważ", save:"Zapisz", cancel:"Anuluj", del:"Usuń", archive:"Archiwizuj", close:"Zamknij", search:"Szukaj koloru, producenta, kodu…",
    none:"— nieprzypisana —", reports:"W AMS", unknown:"AMS zgłasza {t}, ale slot nie ma szpuli z magazynu.", changed:"AMS zgłasza inny kolor niż {n}. Czy szpula została wymieniona?",
    isIt:"Czy to {n}?", addAms:"Nowa szpula według AMS", empty:"Pusta", showEmpty:"puste", gross:"Waga na wadze (g)", tare:"Pusta szpula (g)", remember:"Zapamiętaj dla producenta",
    result:"Pozostało", revert:"Cofnij", reverted:"cofnięto", unassigned:"bez slotu", printing:"drukuje", spools:"szpul", value:"wartość",
    noSpools:"Brak szpul. Dodaj pierwszą.", confirmDel:"Usunąć tę szpulę na stałe?", estimate:"szacunek",
    scaleHint:"Połóż szpulę na wadze i wpisz wynik. Pozostała ilość zostanie obliczona z wagi pustej szpuli.", byScale:"Według wagi zostało {r} ({g} − {t} pusta szpula)",
    cost:"koszt wydruku", lastCost:"koszt ostatniego wydruku", costMat:"filament", costEnergy:"energia", measured:"zmierzona", guessed:"szpula bez ceny, użyto średniej",
    brands:"Producenci", newBrand:"+ Nowy producent…", brandName:"Nazwa producenta", abbr:"Skrót w kodzie", abbrHint:"Dodawany do kodu szpuli, np. A-CZA-{a}.", brandsHint:"Kliknij producenta, aby zmienić skrót lub wagę pustej szpuli, albo wpisz nowego.",
    exportCsv:"Eksport CSV", importCsv:"Import CSV", importTitle:"Import szpul z CSV", importHint:"Plik CSV z wierszem nagłówka: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Plik z „Eksport CSV” pasuje bez zmian. Puste komórki nie zmieniają wartości.", importFound:"W pliku jest {n} szpul: {a} nowych, {u} już w magazynie.", updateExisting:"Aktualizuj szpule, które już są w magazynie", doImport:"Importuj", importDone:"Dodano {a}, zaktualizowano {u}, pominięto {s}.", importRow:"Wiersz {r}: {e}", importNone:"W pliku nie znaleziono szpul.", month:"W tym miesiącu", printsN:"wydruków",
    tareSrc:{spool:"zważona dla tej szpuli", brand:"zważona dla producenta", web:"znana wartość producenta (±10 g)", generic:"ogólny szacunek"},
    all:"Wszystkie", slot:"Slot", nothing:"Jeszcze nic nie wydrukowano.", ext:"Zewnętrzna", hideExt:"Ukryj szpulę zewnętrzną", shelfDisp:"Półka tylko do wyświetlania, bez przycisków i filtrów",
    st:{running:"Drukuje", pause:"Wstrzymano", prepare:"Przygotowuje", slicing:"Slicing", init:"Uruchamia", finish:"Zakończono", failed:"Błąd", idle:"Bezczynna", offline:"Offline", unknown:"Nieznany"},
    left:"zostało", doneAt:"gotowe o", perJob:"gramów na zadanie", needs:"jeszcze zużyje", nozzle:"dysza", bed:"stół", target:"cel", layer:"warstwa",
    notEnough:"Nie wystarczy: brakuje ok. {g} g", camLive:"Kamera drukarki, otwórz podgląd na żywo", subSpool:"Wystarczy inna szpula: {spool}", feeds:"podaje {s}", materials:"Materiały", newMaterial:"+ Nowy materiał", matName:"Nazwa materiału", codeStart:"Początek kodu", codeStartHint:"Kody tego materiału zaczynają się od {p}, np. {p}-CZA-BL", matsHint:"Materiały wbudowane i własne. Kliknij własny materiał, aby zmienić początek jego kodu.", removeMat:"Usuń", grp:{basic:"Codzienne", tech:"Techniczne (drukarka zamknięta)", hot:"Wysokotemperaturowe", support:"Podporowe", own:"Własne", other:"Inne"}, need:{enclosure:"najlepiej w zamkniętej drukarce", hardened:"hartowana dysza", dry:"wysuszyć przed drukiem", hot:"wymaga drukarki wysokotemperaturowej"}, scheme:"Schemat kolorów", schemes:{default:"Home Assistant", bambu:"Bambu ciemny", bambu_light:"Bambu jasny"}, sectionsL:"Sekcje", cardTitle:"Tytuł", bySlot:"Według slotów · na szpuli / jeszcze potrzeba",
    codePh:"Kod szpuli, np. A-CZA-BL-2", codeHint:"Wpisz kod z etykiety szpuli, aby ją znaleźć i włożyć do slotu.", notFound:"Szpuli {c} nie ma w magazynie.",
    newWithCode:"Dodaj nową szpulę {c}", toSlot:"Do slotu", inSlot:"w {s}", allAbove:"Wszystkie kolory są powyżej {g}.", spool1:"szpula", spoolsN:"szpul", fromAms:"Wczytaj z AMS"},
  ru: {title:"Filament Organiser", chamber:"камера", nozzleL:"левое сопло", nozzleR:"правое сопло", speedL:"скорость", fanL:"вентилятор", lightL:"Подсветка принтера", pauseP:"Пауза", resumeP:"Продолжить", stopP:"Остановить", stopAsk:"Остановить печать? Продолжить её потом будет нельзя.", stopYes:"Остановить печать", stopNo:"Продолжить печать", setT:"Задать", lowerT:"Уменьшить", higherT:"Увеличить", spoolIn:"Катушка в слоте", spoolMore:"Подробности о катушке", modelL:"Изображение принтера", modelAuto:"По подключённому принтеру", stockT:"Склад", lookL:"Оформление", lookUser:"По выбору каждого пользователя", lookNew:"Новое", lookClassic:"Классическое", lookMenu:"Классический вид", lookTry:"Попробовать новый вид", miniOpen:"Открыть Filament Organiser", gallery:"Галерея", galleryEmpty:"Изображения моделей будут появляться здесь начиная со следующей печати.", ready:"Принтер готов", onSpool:"На катушке {g}, после печати останется {r}", lowOnly:"Показать только их", showAll:"Показать все", fnAll:"Все функции", camera:"Камера", impExp:"Импорт и экспорт", modelPic:"Предпросмотр печати, готово {p} %", grams_missing:"Граммы не указаны", from_file:"Взять граммы из файла", plate:"Пластина", platesT:"Рабочие пластины", plateHint:"Выберите пластину, которая сейчас стоит в принтере. Часы печати добавляются только к этой пластине.", plateNow:"В принтере", plateAdd:"Добавить пластину", plateName:"Название пластины", plateHours:"напечатано {h} ч", humT:"Влажность AMS", humHint:"Выберите датчик влажности и предел для каждого AMS. Когда влажность выше предела, приходит уведомление.", humSensor:"Датчик", humMax:"Предел (%)", humOwn:"Датчик AMS", humReset:"Сбросить", maint:"Обслуживание", maintT:"Обслуживание принтера", maintHint:"Часы печати суммируются по печатям, записанным здесь. Когда задача наступает, вы получаете уведомление; после выполнения нажмите «Готово».", maintKind:{plate:"Очистить рабочую пластину", lube:"Смазать направляющие и ходовые винты", nozzle:"Проверить или заменить сопло"}, maintDue:"Пора", maintLeft:"Осталось {h} ч", maintEvery:"Каждые {h} ч", maintLast:"Выполнено {d}", maintNever:"Ещё не выполнялось", maintDone:"Готово", maintAdd:"Добавить задачу", maintName:"Название задачи", hoursL:"Часы печати", remove:"Удалить", intervalH:"Интервал (ч)", projects:"Проекты", projectsT:"Проекты", projNew:"Новый проект", projName:"Название проекта", customer:"Клиент", pieces:"Штуки", extraCost:"Прочие расходы (упаковка, работа…)", margin:"Наценка (%)", note:"Заметка", closedL:"Проект закрыт", activeProj:"Новые печати попадают в", noneL:"— нет —", projCost:"Филамент и электроэнергия", projTotal:"Общая стоимость", projPrice:"Цена продажи", projPiece:"За штуку", projProfit:"Прибыль", projEmpty:"Проектов пока нет. Создайте проект, чтобы группировать печати и видеть, сколько брать.", project:"Проект", projConfirm:"Нажмите ещё раз, чтобы удалить", prices:"/кг", pricesT:"Цена за кг", pricesHint:"По ценам катушек и массе нетто, включая пустые катушки, купленные раньше.", byBrandType:"По бренду и типу", perKg:"/кг", pricesEmpty:"Ни у одной катушки пока нет цены.", check:"Проверка склада", checkT:"Проверка склада", checkHint:"Эти катушки давно не взвешивались. Взвесьте каждую вместе с катушкой на весах или подтвердите, что вес по-прежнему верный.", checkAgo:"взвешено {n} дн. назад", checkNever:"ни разу не взвешено", checkOk:"Всё верно", checkEmpty:"Все катушки взвешены за последние {days} дн.", report:"Отчёт", reportT:"Отчёт за месяц", csv:"Скачать CSV", pdf:"PDF / печать", reportHint:"Печати и расходы за месяц для бухгалтерии. PDF открывает окно печати: выберите «Сохранить как PDF».", reportTotal:"Итого", dateL:"Дата", gramsL:"Граммы", hoursH:"Часы", pausedHint:"Печать приостановлена. Оставшееся время не идёт до возобновления.", failedHint:"Печать завершилась ошибкой. Проверьте принтер.", printSuggest:"Для граммов без катушки предложена катушка, которая сейчас в слоте. Проверьте её перед сохранением.", fmEmpty:"Ведёте катушки в Bambu Handy или Bambu Studio? Импортируйте их из Filament Manager.", noSpoolG:"{g} г без катушки · назначить", pcL:"Цвет прогресса", pcMode:{accent:"Акцентный цвет (по умолчанию)", fixed:"Один цвет", thresholds:"По прогрессу"}, colorL:"Цвет", stepFrom:"Шаг {n}: от %", stepColor:"Шаг {n}: цвет", smooth:"Плавный переход между цветами", acL:"Рамка печатающей катушки", acMode:{accent:"Акцентный цвет (по умолчанию)", filament:"Цвет филамента", custom:"Свой цвет"}, backup:"Резервная копия", bkTitle:"Резервная копия и восстановление", bkHint:"Резервная копия содержит весь склад: катушки, производителей, материалы, шаблоны, а для каждого принтера слоты, печати и месячную статистику. Файл резервной копии также сохраняется каждую ночь в {dir} (хранятся последние 7), и резервные копии Home Assistant тоже содержат склад.", bkDownload:"Скачать резервную копию", bkRestore:"Восстановить из резервной копии", bkFound:"Резервная копия от {date}: {n} катушек, {p} печатей.", bkWarn:"Восстановление заменяет текущий склад. Текущее состояние сначала сохраняется, поэтому можно вернуться.", bkGo:"Восстановить", bkDone:"Восстановлено катушек: {n}. Прежнее состояние сохранено как {file}.", bkBad:"Этот файл не является резервной копией этой интеграции.", markOrdered:"Отметить как заказанное", ordered:"Заказано {d}", kofi:"Поддержать на Ko-fi", overview:"Обзор", stock:"На складе", lastPrint:"Последняя печать", showMore:"Показать больше", showLess:"Показать меньше", lowSpools:"Почти пустые катушки", templates:"Шаблоны", fromTpl:"Из шаблона", saveTpl:"Сохранить как шаблон", tplSaved:"Шаблон сохранён: {name}", tplName:"Название шаблона", tplHint:"Шаблон хранит всё о катушке, кроме цвета: производителя, материал, поверхность, вес нетто, цену и вес пустой катушки. Сохраните его в карточке катушки, а затем выберите в «Добавить катушку → Из шаблона».", noTpl:"Шаблонов пока нет. Откройте катушку и нажмите «Сохранить как шаблон».", byColor:"Цвет", leftPct:"Осталось {p} %", cg:{white:"Белый", grey:"Серый", black:"Чёрный", beige:"Бежевый", brown:"Коричневый", red:"Красный", orange:"Оранжевый", yellow:"Жёлтый", green:"Зелёный", turquoise:"Бирюзовый", blue:"Синий", purple:"Фиолетовый", pink:"Розовый"}, printHint:"Выберите катушку, которая на самом деле напечатала каждую часть, и при необходимости исправьте граммы. Катушки получают граммы обратно или теряют их.", edited:"изменено", stats:"Статистика", allTime:"За всё время", dried:"Просушена", driedToday:"Сегодня", dryDue:"Просушить", daysAgo:"{n} дн. назад", humidity:"Влажность", noData:"Нет печатей за этот период", labels:"Этикетки", labelsT:"Печать этикеток", labelsHint:"Этикетки с QR-кодом для отмеченных катушек. Напечатайте их на листе и разрежьте или по одной на принтере этикеток.", sheet:"Лист A4 (3 × 8)", roll:"Принтер этикеток (по одной)", selAll:"Все", selNone:"Ни одной", third:"Третий цвет", collapse:"Свернуть", fmSimilar:"похожая катушка есть на складе", fmLinkTo:"Связать с имеющейся катушкой", fmAsNew:"добавить как новую катушку", camBtn:"С камеры", camHint:"Держите катушку при дневном свете без вспышки, заполните круг филаментом и нажмите «Снять». Блестящий, silk и прозрачный филамент определяется лишь приблизительно.", camNoLive:"Для камеры в реальном времени нужен HTTPS (например, Nabu Casa). Сделайте фото.", camCapture:"Снять", camPhoto:"Сделать фото", camWhite:"Калибровать по белой бумаге", camReset:"Сбросить калибровку", camWhiteHint:"Наведите круг на белую бумагу при том же освещении и нажмите «Снять» или сделайте фото.", camWhiteDone:"Баланс белого сохранён. Теперь снимите филамент.", camUse:"Использовать этот цвет", printersL:"Принтеры", groupBy:"Группировать по", byMat:"Материал", byBrand:"Производитель", byType:"Производитель + тип", allBrands:"Все производители", noBrand:"Без производителя", fm:"Bambu Filament Manager", fmHint:"Катушки из Filament Manager в Bambu Handy или Bambu Studio. На складе ничего не перезаписывается: существующие катушки сохраняют свой вес. Отметьте, что добавить.", fmNew:"Новые катушки", fmSame:"Вероятно, уже на складе", fmSameHint:"Отметьте, чтобы всё равно добавить как ещё одну катушку. Без отметки она только связывается с вашей катушкой.", fmLinked:"{n} катушек уже импортированы и пропускаются.", fmDiff:"Вес отличается, остаётся ваш", fmDone:"Добавлено {a}, связано {l}.", fmUndo:"Отменить последний импорт", fmUndone:"Удалено {r} катушек, {k} оставлено, так как их уже использовали.", fmNothing:"Нечего импортировать.", label:"QR / NFC", labelHint:"Наклейте этикетку на катушку. Отсканируйте QR-код приложением Home Assistant или запишите метку {id} на NFC-наклейку. После сканирования телефон спросит, в какой слот вставлена катушка.", print:"Печать", copyTag:"Копировать метку", copied:"Скопировано", printer:"Принтер", ams:"AMS и внешняя катушка", low:"Заканчивается", shelf:"Полка катушек", history:"Печати", code:"Код катушки", statWeek:"Неделя", statMonth:"Месяц", statYear:"Год", costTotal:"Затраты", grams:"Расход филамента", successRate:"Успешность", failedN:"Не удалось", cancelledN:"Отменено", wasted:"Впустую", wasteRow:"{g} впустую", topPrints:"Самые дорогие печати", weekNote:"Недельная разбивка берётся из списка печатей.", cancelled:"Отменена", resultP:"Результат",
    add:"Добавить катушку", edit:"Изменить", weigh:"Взвесить", save:"Сохранить", cancel:"Отмена", del:"Удалить", archive:"В архив", close:"Закрыть", search:"Поиск по цвету, производителю, коду…",
    none:"— не привязана —", reports:"В AMS", unknown:"AMS сообщает {t}, но в слоте нет катушки со склада.", changed:"AMS сообщает другой цвет, чем {n}. Катушку заменили?",
    isIt:"Это {n}?", addAms:"Новая катушка по AMS", empty:"Пустая", showEmpty:"пустые", gross:"Вес на весах (г)", tare:"Пустая катушка (г)", remember:"Запомнить для производителя",
    result:"Остаток", revert:"Отменить", reverted:"отменено", unassigned:"без слота", printing:"печатает", spools:"катушек", value:"стоимость",
    noSpools:"Катушек пока нет. Добавьте первую.", confirmDel:"Удалить эту катушку навсегда?", estimate:"оценка",
    scaleHint:"Положите катушку на весы и введите вес. Остаток рассчитается по весу пустой катушки.", byScale:"По весам осталось {r} ({g} − {t} пустая катушка)",
    cost:"стоимость печати", lastCost:"стоимость последней печати", costMat:"филамент", costEnergy:"энергия", measured:"измерено", guessed:"катушка без цены, взято среднее",
    brands:"Производители", newBrand:"+ Новый производитель…", brandName:"Название производителя", abbr:"Сокращение в коде", abbrHint:"Добавляется к коду катушки, например A-CHE-{a}.", brandsHint:"Нажмите на производителя, чтобы изменить сокращение или вес пустой катушки, или введите нового.",
    exportCsv:"Экспорт CSV", importCsv:"Импорт CSV", importTitle:"Импорт катушек из CSV", importHint:"Файл CSV со строкой заголовков: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Файл из «Экспорт CSV» подходит без изменений. Пустые ячейки не меняют значение.", importFound:"В файле {n} катушек: {a} новых, {u} уже на складе.", updateExisting:"Обновлять катушки, которые уже есть на складе", doImport:"Импортировать", importDone:"Добавлено {a}, обновлено {u}, пропущено {s}.", importRow:"Строка {r}: {e}", importNone:"В файле не найдено катушек.", month:"В этом месяце", printsN:"печатей",
    tareSrc:{spool:"взвешена для этой катушки", brand:"взвешена для производителя", web:"известное значение производителя (±10 г)", generic:"общая оценка"},
    all:"Все", slot:"Слот", nothing:"Печатей пока нет.", ext:"Внешняя", hideExt:"Скрыть внешнюю катушку", shelfDisp:"Полка только для просмотра, без кнопок и фильтров",
    st:{running:"Печать", pause:"Пауза", prepare:"Подготовка", slicing:"Нарезка", init:"Запуск", finish:"Готово", failed:"Ошибка", idle:"Простой", offline:"Не в сети", unknown:"Неизвестно"},
    left:"осталось", doneAt:"готово в", perJob:"грамм на задание", needs:"ещё потребуется", nozzle:"сопло", bed:"стол", target:"цель", layer:"слой",
    notEnough:"Не хватит: нужно ещё около {g} г", camLive:"Камера принтера, открыть изображение в реальном времени", subSpool:"Хватит другой катушки: {spool}", feeds:"подаёт {s}", materials:"Материалы", newMaterial:"+ Новый материал", matName:"Название материала", codeStart:"Начало кода", codeStartHint:"Коды этого материала начинаются с {p}, например {p}-CHE-BL", matsHint:"Встроенные и свои материалы. Нажмите на свой материал, чтобы изменить начало его кода.", removeMat:"Удалить", grp:{basic:"Повседневные", tech:"Инженерные (закрытый принтер)", hot:"Высокотемпературные", support:"Поддержки", own:"Свои", other:"Другое"}, need:{enclosure:"лучше в закрытом принтере", hardened:"закалённое сопло", dry:"высушить перед печатью", hot:"нужен высокотемпературный принтер"}, scheme:"Цветовая схема", schemes:{default:"Home Assistant", bambu:"Bambu тёмная", bambu_light:"Bambu светлая"}, sectionsL:"Разделы", cardTitle:"Заголовок", bySlot:"По слотам · на катушке / ещё нужно",
    codePh:"Код катушки, например A-CHE-BL-2", codeHint:"Введите код с этикетки катушки, чтобы найти её и поставить в слот.", notFound:"Катушки {c} нет на складе.",
    newWithCode:"Добавить новую катушку {c}", toSlot:"В слот", inSlot:"в {s}", allAbove:"Все цвета выше {g}.", spool1:"катушка", spoolsN:"катушек", fromAms:"Загрузить из AMS"},
  es: {title:"Filament Organiser", chamber:"cámara", nozzleL:"boquilla izquierda", nozzleR:"boquilla derecha", speedL:"velocidad", fanL:"ventilador", lightL:"Luz de la impresora", pauseP:"Pausar", resumeP:"Reanudar", stopP:"Detener", stopAsk:"¿Detener la impresión? Después no se podrá reanudar.", stopYes:"Detener la impresión", stopNo:"Seguir imprimiendo", setT:"Aplicar", lowerT:"Bajar", higherT:"Subir", spoolIn:"Bobina en la ranura", spoolMore:"Detalles de la bobina", modelL:"Imagen de la impresora", modelAuto:"Según la impresora conectada", stockT:"Stock", lookL:"Aspecto", lookUser:"Según elija cada usuario", lookNew:"Nuevo", lookClassic:"Clásico", lookMenu:"Aspecto clásico", lookTry:"Probar el nuevo aspecto", miniOpen:"Abrir Filament Organiser", gallery:"Galería", galleryEmpty:"Las imágenes de los modelos aparecerán aquí a partir de tu próxima impresión.", ready:"La impresora está lista", onSpool:"{g} en la bobina, quedarán {r} tras la impresión", lowOnly:"Mostrar solo estas", showAll:"Mostrar todo", fnAll:"Todas las funciones", camera:"Cámara", impExp:"Importar y exportar", modelPic:"Vista previa de la impresión, {p} % completado", grams_missing:"Faltan gramos", from_file:"Leer los gramos de un archivo", plate:"Placa", platesT:"Placas de impresión", plateHint:"Elige la placa que está ahora en la impresora. Las horas de impresión se suman solo a esa placa.", plateNow:"En la impresora", plateAdd:"Añadir una placa", plateName:"Nombre de la placa", plateHours:"{h} h impresas", humT:"Humedad del AMS", humHint:"Elige un sensor de humedad y un límite para cada AMS. Recibes una notificación cuando la humedad supera el límite.", humSensor:"Sensor", humMax:"Límite (%)", humOwn:"Sensor del AMS", humReset:"Restablecer", maint:"Mantenimiento", maintT:"Mantenimiento de la impresora", maintHint:"Las horas de impresión se suman a partir de las impresiones registradas aquí. Cuando toca una tarea, recibes una notificación; pulsa Hecho cuando la hayas realizado.", maintKind:{plate:"Limpiar la placa de impresión", lube:"Lubricar las varillas y los husillos", nozzle:"Revisar o cambiar la boquilla"}, maintDue:"Pendiente", maintLeft:"Faltan {h} h", maintEvery:"Cada {h} h", maintLast:"Última vez: {d}", maintNever:"Aún no hecho", maintDone:"Hecho", maintAdd:"Añadir una tarea", maintName:"Nombre de la tarea", hoursL:"Horas de impresión", remove:"Eliminar", intervalH:"Intervalo (h)", projects:"Proyectos", projectsT:"Proyectos", projNew:"Nuevo proyecto", projName:"Nombre del proyecto", customer:"Cliente", pieces:"Piezas", extraCost:"Otros costes (embalaje, mano de obra…)", margin:"Margen (%)", note:"Nota", closedL:"Proyecto cerrado", activeProj:"Las nuevas impresiones van a", noneL:"— ninguno —", projCost:"Filamento y energía", projTotal:"Coste total", projPrice:"Precio de venta", projPiece:"Por pieza", projProfit:"Beneficio", projEmpty:"Aún no hay proyectos. Crea uno para agrupar impresiones y ver cuánto cobrar.", project:"Proyecto", projConfirm:"Pulsa de nuevo para eliminar", prices:"/kg", pricesT:"Precio por kg", pricesHint:"A partir de los precios de las bobinas y los pesos netos, incluidas las bobinas vacías que compraste antes.", byBrandType:"Por marca y tipo", perKg:"/kg", pricesEmpty:"Ninguna bobina tiene precio todavía.", check:"Control de existencias", checkT:"Control de existencias", checkHint:"Estas bobinas llevan mucho tiempo sin pesarse. Pesa cada una con su carrete en la báscula o confirma que el peso sigue siendo correcto.", checkAgo:"pesada hace {n} días", checkNever:"nunca pesada", checkOk:"Sigue correcto", checkEmpty:"Todas las bobinas se pesaron en los últimos {days} días.", report:"Informe", reportT:"Informe mensual", csv:"Descargar CSV", pdf:"PDF / imprimir", reportHint:"Las impresiones y los costes del mes para tu contabilidad. PDF abre la ventana de impresión: elige Guardar como PDF.", reportTotal:"Total", dateL:"Fecha", gramsL:"Gramos", hoursH:"Horas", pausedHint:"Impresión en pausa. El tiempo restante se detiene hasta que se reanude.", failedHint:"La impresión ha fallado. Revisa la impresora.", printSuggest:"Para los gramos sin bobina se propone la bobina que está ahora en la ranura. Revísala antes de guardar.", fmEmpty:"¿Llevas tus bobinas en Bambu Handy o Bambu Studio? Impórtalas desde el Filament Manager.", noSpoolG:"{g} g sin bobina · asignar", pcL:"Color del progreso", pcMode:{accent:"Color de acento (predeterminado)", fixed:"Un color", thresholds:"Según el progreso"}, colorL:"Color", stepFrom:"Tramo {n}: desde %", stepColor:"Tramo {n}: color", smooth:"Transición suave entre colores", acL:"Marco de la bobina que imprime", acMode:{accent:"Color de acento (predeterminado)", filament:"Color del filamento", custom:"Color propio"}, backup:"Copia de seguridad", bkTitle:"Copia de seguridad y restauración", bkHint:"Una copia de seguridad contiene todo el inventario: bobinas, marcas, materiales, plantillas y, para cada impresora, las ranuras, las impresiones y las estadísticas mensuales. Además se guarda cada noche un archivo de copia en {dir} (se conservan los 7 últimos), y las copias de seguridad de Home Assistant también incluyen el inventario.", bkDownload:"Descargar copia de seguridad", bkRestore:"Restaurar desde una copia", bkFound:"Copia del {date}: {n} bobinas, {p} impresiones.", bkWarn:"Restaurar sustituye el inventario actual. Antes se guarda el estado actual, así que puedes volver atrás.", bkGo:"Restaurar", bkDone:"{n} bobinas restauradas. El estado anterior se guardó como {file}.", bkBad:"Este archivo no es una copia de seguridad de esta integración.", markOrdered:"Marcar como pedido", ordered:"Pedido el {d}", kofi:"Apoyar en Ko-fi", overview:"Resumen", stock:"En stock", lastPrint:"Última impresión", showMore:"Mostrar más", showLess:"Mostrar menos", lowSpools:"Bobinas casi vacías", templates:"Plantillas", fromTpl:"Desde plantilla", saveTpl:"Guardar como plantilla", tplSaved:"Plantilla guardada: {name}", tplName:"Nombre de la plantilla", tplHint:"Una plantilla guarda todo de una bobina excepto el color: marca, material, acabado, peso neto, precio y peso de la bobina vacía. Guárdala en los detalles de la bobina y elígela luego en Añadir bobina → Desde plantilla.", noTpl:"Aún no hay plantillas. Abre una bobina y toca Guardar como plantilla.", byColor:"Color", leftPct:"Quedan {p} %", cg:{white:"Blanco", grey:"Gris", black:"Negro", beige:"Beige", brown:"Marrón", red:"Rojo", orange:"Naranja", yellow:"Amarillo", green:"Verde", turquoise:"Turquesa", blue:"Azul", purple:"Morado", pink:"Rosa"}, printHint:"Elija la bobina que realmente imprimió cada parte y corrija los gramos si hace falta. Las bobinas recuperan sus gramos o los pierden.", edited:"editada", stats:"Estadísticas", allTime:"Todo el periodo", dried:"Secada", driedToday:"Hoy", dryDue:"Secar", daysAgo:"hace {n} días", humidity:"Humedad", noData:"No hay impresiones en este periodo", labels:"Etiquetas", labelsT:"Imprimir etiquetas", labelsHint:"Etiquetas con código QR para las bobinas marcadas. Imprímelas en una hoja y recórtalas, o de una en una en una impresora de etiquetas.", sheet:"Hoja A4 (3 × 8)", roll:"Impresora de etiquetas (una por etiqueta)", selAll:"Todas", selNone:"Ninguna", third:"Tercer color", collapse:"Contraer", fmSimilar:"hay una bobina parecida en stock", fmLinkTo:"Vincular con una bobina existente", fmAsNew:"añadir como bobina nueva", camBtn:"Con la cámara", camHint:"Sostén la bobina con luz natural y sin flash, llena el círculo con filamento y toca Capturar. El filamento brillante, silk o transparente solo es aproximado.", camNoLive:"La cámara en directo necesita HTTPS (por ejemplo Nabu Casa). Haz una foto en su lugar.", camCapture:"Capturar", camPhoto:"Hacer una foto", camWhite:"Calibrar con papel blanco", camReset:"Borrar calibración", camWhiteHint:"Apunta el círculo a un papel blanco con la misma luz y toca Capturar o haz una foto.", camWhiteDone:"Balance de blancos guardado. Ahora captura el filamento.", camUse:"Usar este color", printersL:"Impresoras", groupBy:"Agrupar por", byMat:"Material", byBrand:"Marca", byType:"Marca + tipo", allBrands:"Todas las marcas", noBrand:"Sin marca", fm:"Bambu Filament Manager", fmHint:"Bobinas del Filament Manager de Bambu Handy o Bambu Studio. No se sobrescribe nada en su stock: las bobinas existentes conservan sus gramos. Marque lo que se debe añadir.", fmNew:"Bobinas nuevas", fmSame:"Probablemente ya en stock", fmSameHint:"Márquela para añadirla igualmente como otra bobina. Sin marcar, solo se vincula a su bobina.", fmLinked:"{n} bobinas ya se importaron y se omiten.", fmDiff:"Los gramos difieren, se conservan los suyos", fmDone:"Añadidas {a}, vinculadas {l}.", fmUndo:"Deshacer la última importación", fmUndone:"Quitadas {r} bobinas, {k} se mantienen porque se usaron mientras tanto.", fmNothing:"Nada nuevo que importar.", label:"QR / NFC", labelHint:"Pegue la etiqueta en la bobina. Escanee el código QR con la app de Home Assistant o grabe la etiqueta {id} en una pegatina NFC. Tras escanear, el teléfono le pregunta en qué ranura puso la bobina.", print:"Imprimir", copyTag:"Copiar etiqueta", copied:"Copiado", printer:"Impresora", ams:"AMS y bobina externa", low:"Se acaba", shelf:"Estante de bobinas", history:"Impresiones", code:"Código de bobina", statWeek:"Semana", statMonth:"Mes", statYear:"Año", costTotal:"Coste", grams:"Filamento usado", successRate:"Tasa de éxito", failedN:"Fallidas", cancelledN:"Canceladas", wasted:"Desperdiciado", wasteRow:"{g} desperdiciados", topPrints:"Impresiones más caras", weekNote:"El desglose semanal viene de la lista de impresiones.", cancelled:"Cancelada", resultP:"Resultado",
    add:"Añadir bobina", edit:"Editar", weigh:"Pesar", save:"Guardar", cancel:"Cancelar", del:"Borrar", archive:"Archivar", close:"Cerrar", search:"Buscar color, marca, código…",
    none:"— sin asignar —", reports:"En el AMS", unknown:"El AMS indica {t}, pero la ranura no tiene bobina del inventario.", changed:"El AMS indica otro color que {n}. ¿Se cambió la bobina?",
    isIt:"¿Es {n}?", addAms:"Bobina nueva según el AMS", empty:"Vacía", showEmpty:"vacías", gross:"Peso en báscula (g)", tare:"Bobina vacía (g)", remember:"Recordar para la marca",
    result:"Restante", revert:"Deshacer", reverted:"deshecha", unassigned:"sin ranura", printing:"imprimiendo", spools:"bobinas", value:"valor",
    noSpools:"Aún no hay bobinas. Añade la primera.", confirmDel:"¿Borrar esta bobina definitivamente?", estimate:"estimación",
    scaleHint:"Pon la bobina en la báscula y escribe el peso. El restante se calcula con el peso de la bobina vacía.", byScale:"Según la báscula quedan {r} ({g} − {t} bobina vacía)",
    cost:"coste de impresión", lastCost:"coste de la última impresión", costMat:"filamento", costEnergy:"energía", measured:"medida", guessed:"bobina sin precio, se usó la media",
    brands:"Marcas", newBrand:"+ Nueva marca…", brandName:"Nombre de la marca", abbr:"Abreviatura en el código", abbrHint:"Se añade al código de la bobina, p. ej. A-NEG-{a}.", brandsHint:"Toca una marca para cambiar su abreviatura o el peso de la bobina vacía, o escribe una nueva.",
    exportCsv:"Exportar CSV", importCsv:"Importar CSV", importTitle:"Importar bobinas desde CSV", importHint:"Un archivo CSV con fila de encabezado: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Un archivo de «Exportar CSV» sirve tal cual. Las celdas vacías no cambian el valor.", importFound:"{n} bobinas en el archivo: {a} nuevas, {u} ya en stock.", updateExisting:"Actualizar las bobinas que ya están en stock", doImport:"Importar", importDone:"Añadidas {a}, actualizadas {u}, omitidas {s}.", importRow:"Fila {r}: {e}", importNone:"No se encontraron bobinas en el archivo.", month:"Este mes", printsN:"impresiones",
    tareSrc:{spool:"pesada para esta bobina", brand:"pesada para la marca", web:"valor conocido de la marca (±10 g)", generic:"estimación general"},
    all:"Todas", slot:"Ranura", nothing:"Todavía no hay impresiones.", ext:"Externa", hideExt:"Ocultar la bobina externa", shelfDisp:"Estantería solo para mostrar, sin botones ni filtros",
    st:{running:"Imprimiendo", pause:"En pausa", prepare:"Preparando", slicing:"Laminando", init:"Iniciando", finish:"Terminada", failed:"Fallida", idle:"Inactiva", offline:"Sin conexión", unknown:"Desconocido"},
    left:"restante", doneAt:"lista a las", perJob:"gramos para el trabajo", needs:"aún necesita", nozzle:"boquilla", bed:"cama", target:"objetivo", layer:"capa",
    notEnough:"No alcanza: faltan unos {g} g", camLive:"Cámara de la impresora, abrir la vista en directo", subSpool:"Otra bobina tiene suficiente: {spool}", feeds:"alimenta {s}", materials:"Materiales", newMaterial:"+ Material nuevo", matName:"Nombre del material", codeStart:"Inicio del código", codeStartHint:"Los códigos de este material empiezan por {p}, p. ej. {p}-NEG-BL", matsHint:"Materiales integrados y materiales propios. Pulsa un material propio para cambiar el inicio de su código.", removeMat:"Eliminar", grp:{basic:"Habituales", tech:"Técnicos (impresora cerrada)", hot:"Alta temperatura", support:"Soporte", own:"Propios", other:"Otro"}, need:{enclosure:"mejor en impresora cerrada", hardened:"boquilla endurecida", dry:"secar antes de imprimir", hot:"necesita una impresora de alta temperatura"}, scheme:"Esquema de colores", schemes:{default:"Home Assistant", bambu:"Bambu oscuro", bambu_light:"Bambu claro"}, sectionsL:"Secciones", cardTitle:"Título", bySlot:"Por ranura · en la bobina / aún necesario",
    codePh:"Código de bobina, p. ej. A-NEG-BL-2", codeHint:"Escribe el código de la etiqueta para encontrar la bobina y ponerla en una ranura.", notFound:"La bobina {c} no está en el inventario.",
    newWithCode:"Añadir bobina nueva {c}", toSlot:"A la ranura", inSlot:"en {s}", allAbove:"Todos los colores están por encima de {g}.", spool1:"bobina", spoolsN:"bobinas", fromAms:"Cargar desde el AMS"},
  zh: {title:"Filament Organiser", chamber:"腔室", nozzleL:"左喷嘴", nozzleR:"右喷嘴", speedL:"速度", fanL:"风扇", lightL:"打印机照明灯", pauseP:"暂停", resumeP:"继续", stopP:"停止", stopAsk:"要停止打印吗？停止后无法继续。", stopYes:"停止打印", stopNo:"继续打印", setT:"设置", lowerT:"降低", higherT:"升高", spoolIn:"槽位中的料盘", spoolMore:"料盘详情", modelL:"打印机图片", modelAuto:"按已连接的打印机", stockT:"库存", lookL:"外观", lookUser:"由每位用户自行选择", lookNew:"新版", lookClassic:"经典版", lookMenu:"经典外观", lookTry:"试试新外观", miniOpen:"打开 Filament Organiser", gallery:"图库", galleryEmpty:"从下一次打印起，模型图片将显示在这里。", ready:"打印机已就绪", onSpool:"料盘上有 {g}，打印后剩余 {r}", lowOnly:"仅显示这些", showAll:"显示全部", fnAll:"全部功能", camera:"相机", impExp:"导入和导出", modelPic:"打印预览，已完成 {p} %", grams_missing:"缺少克数", from_file:"从文件读取克数", plate:"盘", platesT:"打印板", plateHint:"选择当前装在打印机中的打印板。打印时长只计入该打印板。", plateNow:"在打印机中", plateAdd:"添加打印板", plateName:"打印板名称", plateHours:"已打印 {h} 小时", humT:"AMS 湿度", humHint:"为每个 AMS 选择湿度传感器和上限。湿度超过上限时你会收到通知。", humSensor:"传感器", humMax:"上限（%）", humOwn:"AMS 自带传感器", humReset:"重置", maint:"保养", maintT:"打印机保养", maintHint:"打印时长根据此处记录的打印累计。任务到期时你会收到通知；完成后点按“完成”。", maintKind:{plate:"清洁打印板", lube:"润滑导杆和丝杠", nozzle:"检查或更换喷嘴"}, maintDue:"到期", maintLeft:"还剩 {h} 小时", maintEvery:"每 {h} 小时", maintLast:"上次完成 {d}", maintNever:"尚未完成", maintDone:"完成", maintAdd:"添加任务", maintName:"任务名称", hoursL:"打印时长", remove:"删除", intervalH:"间隔（小时）", projects:"项目", projectsT:"项目", projNew:"新项目", projName:"项目名称", customer:"客户", pieces:"件数", extraCost:"其他成本（包装、人工…）", margin:"利润率（%）", note:"备注", closedL:"项目已关闭", activeProj:"新打印放入", noneL:"— 无 —", projCost:"耗材和电费", projTotal:"总成本", projPrice:"售价", projPiece:"单件", projProfit:"利润", projEmpty:"还没有项目。创建一个来归集打印并查看该如何定价。", project:"项目", projConfirm:"再次点按以删除", prices:"/kg", pricesT:"每 kg 价格", pricesHint:"根据料盘价格和净重计算，包括你之前购买的空料盘。", byBrandType:"按品牌和类型", perKg:"/kg", pricesEmpty:"还没有料盘设置价格。", check:"库存检查", checkT:"库存检查", checkHint:"这些料盘很久没有称重了。请连同料盘一起放在秤上逐个称重，或确认重量仍然正确。", checkAgo:"{n} 天前称重", checkNever:"从未称重", checkOk:"仍然正确", checkEmpty:"所有料盘在最近 {days} 天内都已称重。", report:"报告", reportT:"月度报告", csv:"下载 CSV", pdf:"PDF / 打印", reportHint:"该月的打印和成本，便于记账。PDF 会打开打印窗口：选择“另存为 PDF”。", reportTotal:"合计", dateL:"日期", gramsL:"克数", hoursH:"小时", pausedHint:"打印已暂停。恢复前剩余时间不会减少。", failedHint:"打印失败。请检查打印机。", printSuggest:"没有料盘的克数会建议使用当前槽位中的料盘。保存前请检查。", fmEmpty:"你在 Bambu Handy 或 Bambu Studio 中管理料盘吗？可从 Filament Manager 导入。", noSpoolG:"{g} g 无料盘 · 分配", pcL:"进度颜色", pcMode:{accent:"强调色（默认）", fixed:"单一颜色", thresholds:"按进度"}, colorL:"颜色", stepFrom:"第 {n} 段：从 %", stepColor:"第 {n} 段：颜色", smooth:"颜色之间平滑过渡", acL:"正在打印的料盘边框", acMode:{accent:"强调色（默认）", filament:"耗材颜色", custom:"自定义颜色"}, backup:"备份", bkTitle:"备份与恢复", bkHint:"备份包含整个库存：料盘、品牌、材料、模板，以及每台打印机的槽位、打印记录和月度统计。每天夜里还会在 {dir} 保存一个备份文件（保留最近 7 个），Home Assistant 的备份也包含库存。", bkDownload:"下载备份", bkRestore:"从备份恢复", bkFound:"{date} 的备份：{n} 个料盘，{p} 次打印。", bkWarn:"恢复会替换当前库存。当前状态会先保存，因此可以回退。", bkGo:"恢复", bkDone:"已恢复 {n} 个料盘。之前的状态已保存为 {file}。", bkBad:"此文件不是本集成的备份。", markOrdered:"标记为已订购", ordered:"已订购 {d}", kofi:"在 Ko-fi 上支持", overview:"概览", stock:"库存", lastPrint:"上次打印", showMore:"显示更多", showLess:"收起", lowSpools:"即将用完的料盘", templates:"模板", fromTpl:"从模板", saveTpl:"保存为模板", tplSaved:"模板已保存：{name}", tplName:"模板名称", tplHint:"模板保存料盘除颜色外的所有信息：品牌、材料、表面、净重、价格和空盘重量。在料盘详情中保存模板，然后在“添加料盘 → 从模板”中选择。", noTpl:"还没有模板。打开一个料盘并点击“保存为模板”。", byColor:"颜色", leftPct:"剩余 {p} %", cg:{white:"白色", grey:"灰色", black:"黑色", beige:"米色", brown:"棕色", red:"红色", orange:"橙色", yellow:"黄色", green:"绿色", turquoise:"青色", blue:"蓝色", purple:"紫色", pink:"粉色"}, printHint:"为每个部分选择实际打印它的料盘，如有需要可更正克数。料盘会退回或扣除相应的克数。", edited:"已编辑", stats:"统计", allTime:"全部时间", dried:"烘干日期", driedToday:"今天", dryDue:"需烘干", daysAgo:"{n} 天前", humidity:"湿度", noData:"此期间没有打印", labels:"标签", labelsT:"打印标签", labelsHint:"为勾选的料盘生成带二维码的标签。可打印在一张纸上再剪开，或用标签打印机逐张打印。", sheet:"A4 纸（3 × 8）", roll:"标签打印机（逐张）", selAll:"全部", selNone:"全不选", third:"第三种颜色", collapse:"收起", fmSimilar:"库存中有类似料盘", fmLinkTo:"关联到现有料盘", fmAsNew:"作为新料盘添加", camBtn:"用相机识别", camHint:"在自然光下（不开闪光灯）拿着料盘，让耗材填满圆圈，然后点“拍摄”。亮面、丝绸和透明耗材只能得到近似颜色。", camNoLive:"实时相机需要 HTTPS（例如 Nabu Casa）。可以改为拍照。", camCapture:"拍摄", camPhoto:"拍照", camWhite:"用白纸校准", camReset:"清除校准", camWhiteHint:"在相同光线下把圆圈对准白纸，点“拍摄”或拍照。", camWhiteDone:"白平衡已保存。现在拍摄耗材。", camUse:"使用此颜色", printersL:"打印机", groupBy:"分组方式", byMat:"材料", byBrand:"品牌", byType:"品牌 + 类型", allBrands:"所有品牌", noBrand:"无品牌", fm:"Bambu 耗材管理器", fmHint:"来自 Bambu Handy 或 Bambu Studio 耗材管理器的料盘。不会覆盖您库存中的任何内容：已有料盘保留原有重量。勾选要添加的料盘。", fmNew:"新料盘", fmSame:"可能已在库存中", fmSameHint:"勾选则仍作为另一个料盘添加。不勾选则只与您的料盘关联。", fmLinked:"{n} 个料盘之前已导入，将跳过。", fmDiff:"重量不同，保留您的重量", fmDone:"已添加 {a}，已关联 {l}。", fmUndo:"撤销上次导入", fmUndone:"已删除 {r} 个料盘，{k} 个因期间已使用而保留。", fmNothing:"没有新的可导入内容。", label:"二维码 / NFC", labelHint:"把标签贴在料盘上。用 Home Assistant 应用扫描二维码，或把标签 {id} 写入 NFC 贴纸。扫描后手机会询问料盘放进了哪个槽位。", print:"打印", copyTag:"复制标签", copied:"已复制", printer:"打印机", ams:"AMS 和外挂料盘", low:"即将用完", shelf:"料盘架", history:"打印记录", code:"料盘代码", statWeek:"周", statMonth:"月", statYear:"年", costTotal:"成本", grams:"耗材用量", successRate:"成功率", failedN:"失败", cancelledN:"已取消", wasted:"浪费", wasteRow:"浪费 {g}", topPrints:"最贵的打印", weekNote:"每周明细来自打印列表。", cancelled:"已取消", resultP:"结果",
    add:"添加料盘", edit:"编辑", weigh:"称重", save:"保存", cancel:"取消", del:"删除", archive:"归档", close:"关闭", search:"搜索颜色、品牌、代码…",
    none:"— 无料盘 —", reports:"AMS 中", unknown:"AMS 报告 {t}，但该槽位没有库存中的料盘。", changed:"AMS 报告的颜色与 {n} 不同。是否换过料盘？",
    isIt:"是 {n} 吗？", addAms:"从 AMS 新建料盘", empty:"已用完", showEmpty:"已用完", gross:"秤上重量（g）", tare:"空盘（g）", remember:"为品牌记住",
    result:"剩余", revert:"撤销", reverted:"已撤销", unassigned:"未分配槽位", printing:"打印中", spools:"个料盘", value:"价值",
    noSpools:"还没有料盘。添加第一个吧。", confirmDel:"永久删除此料盘？", estimate:"估算",
    scaleHint:"把料盘放到秤上并输入重量。剩余耗材会根据空盘重量计算。", byScale:"按重量剩余 {r}（{g} − {t} 空盘）",
    cost:"打印成本", lastCost:"上次打印成本", costMat:"耗材", costEnergy:"电费", measured:"实测", guessed:"料盘无价格，使用平均值",
    brands:"品牌", newBrand:"+ 新品牌…", brandName:"品牌名称", abbr:"代码缩写", abbrHint:"加在料盘代码中，例如 A-BLA-{a}。", brandsHint:"点击品牌可修改其缩写或空盘重量，也可以输入新品牌。",
    exportCsv:"导出 CSV", importCsv:"导入 CSV", importTitle:"从 CSV 导入料盘", importHint:"带表头行的 CSV 文件：code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note。“导出 CSV”生成的文件可直接使用。空单元格保持原值不变。", importFound:"文件中有 {n} 个料盘：{a} 个新的，{u} 个已在库存中。", updateExisting:"更新已在库存中的料盘", doImport:"导入", importDone:"已添加 {a}，已更新 {u}，已跳过 {s}。", importRow:"第 {r} 行：{e}", importNone:"文件中没有找到料盘。", month:"本月", printsN:"次打印",
    tareSrc:{spool:"此料盘的称重值", brand:"该品牌的称重值", web:"该品牌的已知值（±10 g）", generic:"通用估算"},
    all:"全部", slot:"槽位", nothing:"还没有打印记录。", ext:"外挂", hideExt:"隐藏外挂料盘", shelfDisp:"料架仅用于展示，不显示按钮和筛选器",
    st:{running:"打印中", pause:"已暂停", prepare:"准备中", slicing:"切片中", init:"启动中", finish:"已完成", failed:"失败", idle:"空闲", offline:"离线", unknown:"未知"},
    left:"剩余", doneAt:"完成于", perJob:"本任务克数", needs:"还需要", nozzle:"喷嘴", bed:"热床", target:"目标", layer:"层",
    notEnough:"不够：约缺 {g} g", camLive:"打印机摄像头，打开实时画面", subSpool:"另一个料盘的耗材足够：{spool}", feeds:"供料 {s}", materials:"材料", newMaterial:"+ 新材料", matName:"材料名称", codeStart:"代码开头", codeStartHint:"此材料的代码以 {p} 开头，例如 {p}-BLA-BL", matsHint:"内置材料和自定义材料。点击自定义材料可修改其代码开头。", removeMat:"移除", grp:{basic:"常用", tech:"工程材料（封闭式打印机）", hot:"高温", support:"支撑", own:"自定义", other:"其他"}, need:{enclosure:"最好使用封闭式打印机", hardened:"需要硬化钢喷嘴", dry:"打印前需烘干", hot:"需要高温打印机"}, scheme:"配色方案", schemes:{default:"Home Assistant", bambu:"Bambu 深色", bambu_light:"Bambu 浅色"}, sectionsL:"板块", cardTitle:"标题", bySlot:"按槽位 · 料盘剩余 / 还需要",
    codePh:"料盘代码，例如 A-BLA-BL-2", codeHint:"输入料盘标签上的代码，即可找到料盘并放入槽位。", notFound:"库存中没有料盘 {c}。",
    newWithCode:"添加新料盘 {c}", toSlot:"放入槽位", inSlot:"在 {s}", allAbove:"所有颜色都高于 {g}。", spool1:"个料盘", spoolsN:"个料盘", fromAms:"从 AMS 读取"},
  ja: {title:"Filament Organiser", chamber:"チャンバー", nozzleL:"左ノズル", nozzleR:"右ノズル", speedL:"速度", fanL:"ファン", lightL:"プリンターのライト", pauseP:"一時停止", resumeP:"再開", stopP:"停止", stopAsk:"印刷を停止しますか？停止すると再開できません。", stopYes:"印刷を停止", stopNo:"印刷を続ける", setT:"設定", lowerT:"下げる", higherT:"上げる", spoolIn:"スロットのスプール", spoolMore:"スプールの詳細", modelL:"プリンターの画像", modelAuto:"接続中のプリンターに合わせる", stockT:"在庫", lookL:"デザイン", lookUser:"各ユーザーの選択に従う", lookNew:"新", lookClassic:"クラシック", lookMenu:"クラシックデザイン", lookTry:"新しいデザインを試す", miniOpen:"Filament Organiser を開く", gallery:"ギャラリー", galleryEmpty:"次の印刷から、モデルの画像がここに表示されます。", ready:"プリンターは準備完了です", onSpool:"スプール残量 {g}、印刷後の残り {r}", lowOnly:"これらだけ表示", showAll:"すべて表示", fnAll:"すべての機能", camera:"カメラ", impExp:"インポートとエクスポート", modelPic:"印刷プレビュー、{p} % 完了", grams_missing:"グラム数なし", from_file:"ファイルからグラム数を読み取る", plate:"プレート", platesT:"ビルドプレート", plateHint:"現在プリンターに装着しているプレートを選んでください。印刷時間はそのプレートにのみ加算されます。", plateNow:"装着中", plateAdd:"プレートを追加", plateName:"プレート名", plateHours:"印刷 {h} 時間", humT:"AMS の湿度", humHint:"AMS ごとに湿度センサーと上限を選んでください。湿度が上限を超えると通知が届きます。", humSensor:"センサー", humMax:"上限（%）", humOwn:"AMS 本体のセンサー", humReset:"リセット", maint:"メンテナンス", maintT:"プリンターのメンテナンス", maintHint:"印刷時間は、ここに記録された印刷から集計されます。タスクの時期になると通知が届きます。作業後に「完了」をタップしてください。", maintKind:{plate:"ビルドプレートを清掃", lube:"ロッドとリードスクリューに給油", nozzle:"ノズルを点検または交換"}, maintDue:"時期", maintLeft:"あと {h} 時間", maintEvery:"{h} 時間ごと", maintLast:"前回の実施 {d}", maintNever:"未実施", maintDone:"完了", maintAdd:"タスクを追加", maintName:"タスク名", hoursL:"印刷時間", remove:"削除", intervalH:"間隔（時間）", projects:"プロジェクト", projectsT:"プロジェクト", projNew:"新規プロジェクト", projName:"プロジェクト名", customer:"顧客", pieces:"個数", extraCost:"その他の費用（梱包、人件費など）", margin:"利益率（%）", note:"メモ", closedL:"プロジェクト終了", activeProj:"新しい印刷の追加先", noneL:"— なし —", projCost:"フィラメントと電気代", projTotal:"総コスト", projPrice:"販売価格", projPiece:"1 個あたり", projProfit:"利益", projEmpty:"プロジェクトはまだありません。作成すると、印刷をまとめて価格の目安を確認できます。", project:"プロジェクト", projConfirm:"もう一度タップして削除", prices:"/kg", pricesT:"kg あたりの価格", pricesHint:"スプールの価格と正味重量から計算します。以前に購入した空のスプールも含みます。", byBrandType:"ブランドと種類別", perKg:"/kg", pricesEmpty:"価格が設定されたスプールはありません。", check:"在庫チェック", checkT:"在庫チェック", checkHint:"これらのスプールは長い間計量されていません。スプールごと秤に載せて計量するか、重量が正しいことを確認してください。", checkAgo:"{n} 日前に計量", checkNever:"未計量", checkOk:"問題なし", checkEmpty:"すべてのスプールが過去 {days} 日以内に計量されています。", report:"レポート", reportT:"月次レポート", csv:"CSV をダウンロード", pdf:"PDF / 印刷", reportHint:"帳簿付け用の、その月の印刷とコスト。PDF は印刷ウィンドウを開くので、「PDF として保存」を選んでください。", reportTotal:"合計", dateL:"日付", gramsL:"グラム", hoursH:"時間", pausedHint:"印刷は一時停止中です。再開するまで残り時間は進みません。", failedHint:"印刷に失敗しました。プリンターを確認してください。", printSuggest:"スプールのないグラム数には、いまスロットにあるスプールを提案しています。保存前に確認してください。", fmEmpty:"Bambu Handy や Bambu Studio でスプールを管理していますか？Filament Manager からインポートできます。", noSpoolG:"{g} g スプールなし · 割り当て", pcL:"進捗の色", pcMode:{accent:"アクセントカラー（既定）", fixed:"1 色", thresholds:"進捗に応じて"}, colorL:"色", stepFrom:"段階 {n}：開始 %", stepColor:"段階 {n}：色", smooth:"色の間をなめらかに変化", acL:"印刷中スプールの枠", acMode:{accent:"アクセントカラー（既定）", filament:"フィラメントの色", custom:"任意の色"}, backup:"バックアップ", bkTitle:"バックアップと復元", bkHint:"バックアップには在庫全体が含まれます：スプール、メーカー、材料、テンプレート、各プリンターのスロット、印刷履歴、月別統計。毎晩 {dir} にもバックアップファイルが保存され（最新 7 件を保持）、Home Assistant のバックアップにも在庫が含まれます。", bkDownload:"バックアップをダウンロード", bkRestore:"バックアップから復元", bkFound:"{date} のバックアップ：スプール {n} 個、印刷 {p} 回。", bkWarn:"復元すると現在の在庫が置き換えられます。現在の状態は先に保存されるので、元に戻せます。", bkGo:"復元", bkDone:"スプール {n} 個を復元しました。以前の状態は {file} として保存されています。", bkBad:"このファイルはこの統合のバックアップではありません。", markOrdered:"注文済みにする", ordered:"注文済み {d}", kofi:"Ko-fi で応援する", overview:"概要", stock:"在庫", lastPrint:"前回の印刷", showMore:"もっと見る", showLess:"閉じる", lowSpools:"残りわずかのスプール", templates:"テンプレート", fromTpl:"テンプレートから", saveTpl:"テンプレートとして保存", tplSaved:"テンプレートを保存しました: {name}", tplName:"テンプレート名", tplHint:"テンプレートは色以外のスプールの情報（ブランド、素材、仕上げ、正味重量、価格、空スプールの重さ）を記憶します。スプールの詳細で保存し、「スプールを追加 → テンプレートから」で選びます。", noTpl:"テンプレートはまだありません。スプールを開いて「テンプレートとして保存」をタップしてください。", byColor:"色", leftPct:"残り {p} %", cg:{white:"白", grey:"グレー", black:"黒", beige:"ベージュ", brown:"茶色", red:"赤", orange:"オレンジ", yellow:"黄", green:"緑", turquoise:"ターコイズ", blue:"青", purple:"紫", pink:"ピンク"}, printHint:"各パーツを実際に印刷したスプールを選び、必要ならグラム数を修正してください。スプールのグラム数は戻されるか差し引かれます。", edited:"編集済み", stats:"統計", allTime:"全期間", dried:"乾燥日", driedToday:"今日", dryDue:"乾燥が必要", daysAgo:"{n} 日前", humidity:"湿度", noData:"この期間の印刷はありません", labels:"ラベル", labelsT:"ラベルを印刷", labelsHint:"チェックしたスプールの QR コード付きラベルです。用紙に印刷して切り分けるか、ラベルプリンターで 1 枚ずつ印刷します。", sheet:"A4 用紙（3 × 8）", roll:"ラベルプリンター（1 枚ずつ）", selAll:"すべて", selNone:"なし", third:"3番目の色", collapse:"折りたたむ", fmSimilar:"似たスプールが在庫にあります", fmLinkTo:"既存のスプールと関連付け", fmAsNew:"新しいスプールとして追加", camBtn:"カメラで取得", camHint:"フラッシュなしの自然光でスプールを持ち、円をフィラメントで埋めて「撮影」をタップします。光沢・シルク・透明のフィラメントは近い色になります。", camNoLive:"ライブカメラには HTTPS（Nabu Casa など）が必要です。代わりに写真を撮ってください。", camCapture:"撮影", camPhoto:"写真を撮る", camWhite:"白い紙で補正", camReset:"補正をリセット", camWhiteHint:"同じ光の下で円を白い紙に向け、「撮影」をタップするか写真を撮ってください。", camWhiteDone:"ホワイトバランスを保存しました。次にフィラメントを撮影してください。", camUse:"この色を使う", printersL:"プリンター", groupBy:"グループ化", byMat:"素材", byBrand:"ブランド", byType:"ブランド + 種類", allBrands:"すべてのブランド", noBrand:"ブランドなし", fm:"Bambu フィラメントマネージャー", fmHint:"Bambu Handy または Bambu Studio のフィラメントマネージャーのスプールです。在庫は上書きされず、既存のスプールは重さをそのまま保ちます。追加するものにチェックを入れてください。", fmNew:"新しいスプール", fmSame:"すでに在庫にある可能性", fmSameHint:"チェックすると別のスプールとして追加します。チェックなしの場合は、お使いのスプールとリンクするだけです。", fmLinked:"{n} 個のスプールは以前にインポート済みのためスキップします。", fmDiff:"重さが違います。お使いの重さを保持します", fmDone:"追加 {a}、リンク {l}。", fmUndo:"前回のインポートを元に戻す", fmUndone:"{r} 個のスプールを削除し、{k} 個はその間に使われたため残しました。", fmNothing:"新しくインポートするものはありません。", label:"QR / NFC", labelHint:"ラベルをスプールに貼ってください。Home Assistant アプリで QR コードを読み取るか、タグ {id} を NFC シールに書き込みます。読み取り後、スプールを入れたスロットをスマホが尋ねます。", print:"印刷", copyTag:"タグをコピー", copied:"コピーしました", printer:"プリンター", ams:"AMS と外部スプール", low:"残りわずか", shelf:"スプール棚", history:"印刷履歴", code:"スプールコード", statWeek:"週", statMonth:"月", statYear:"年", costTotal:"コスト", grams:"使用フィラメント", successRate:"成功率", failedN:"失敗", cancelledN:"キャンセル", wasted:"無駄", wasteRow:"無駄 {g}", topPrints:"高コストの印刷", weekNote:"週ごとの内訳は印刷履歴から集計されます。", cancelled:"キャンセル", resultP:"結果",
    add:"スプールを追加", edit:"編集", weigh:"計量", save:"保存", cancel:"キャンセル", del:"削除", archive:"アーカイブ", close:"閉じる", search:"色、ブランド、コードで検索…",
    none:"— スプールなし —", reports:"AMS 内", unknown:"AMS は {t} を報告していますが、スロットに在庫のスプールがありません。", changed:"AMS が {n} と違う色を報告しています。スプールを交換しましたか？",
    isIt:"{n} ですか？", addAms:"AMS から新しいスプール", empty:"空", showEmpty:"空", gross:"はかりの重さ（g）", tare:"空スプール（g）", remember:"ブランドに記憶",
    result:"残り", revert:"取り消す", reverted:"取り消し済み", unassigned:"スロットなし", printing:"印刷中", spools:"スプール", value:"金額",
    noSpools:"まだスプールがありません。最初のスプールを追加しましょう。", confirmDel:"このスプールを完全に削除しますか？", estimate:"推定",
    scaleHint:"スプールをはかりに載せて重さを入力してください。残りのフィラメントは空スプールの重さから計算されます。", byScale:"重さから残り {r}（{g} − 空スプール {t}）",
    cost:"印刷コスト", lastCost:"前回の印刷コスト", costMat:"フィラメント", costEnergy:"電気代", measured:"実測", guessed:"価格なしのスプール、平均値を使用",
    brands:"ブランド", newBrand:"+ 新しいブランド…", brandName:"ブランド名", abbr:"コードの略称", abbrHint:"スプールコードに付きます。例：A-BLA-{a}。", brandsHint:"ブランドをタップすると略称や空スプールの重さを変更できます。新しいブランドも入力できます。",
    exportCsv:"CSV をエクスポート", importCsv:"CSV をインポート", importTitle:"CSV からスプールをインポート", importHint:"見出し行のある CSV ファイル：code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note。「CSV をエクスポート」のファイルはそのまま使えます。空のセルは値を変更しません。", importFound:"ファイル内のスプール {n} 個：新規 {a}、在庫済み {u}。", updateExisting:"在庫にあるスプールを更新する", doImport:"インポート", importDone:"追加 {a}、更新 {u}、スキップ {s}。", importRow:"{r} 行目：{e}", importNone:"ファイルにスプールが見つかりません。", month:"今月", printsN:"回の印刷",
    tareSrc:{spool:"このスプールで計量", brand:"ブランドで計量", web:"ブランドの既知の値（±10 g）", generic:"一般的な推定値"},
    all:"すべて", slot:"スロット", nothing:"まだ印刷がありません。", ext:"外部", hideExt:"外部スプールを非表示", shelfDisp:"棚は表示専用（ボタンとフィルターなし）",
    st:{running:"印刷中", pause:"一時停止", prepare:"準備中", slicing:"スライス中", init:"開始中", finish:"完了", failed:"失敗", idle:"待機中", offline:"オフライン", unknown:"不明"},
    left:"残り", doneAt:"完了予定", perJob:"このジョブのグラム数", needs:"あと必要", nozzle:"ノズル", bed:"ベッド", target:"目標", layer:"レイヤー",
    notEnough:"足りません：約 {g} g 不足", camLive:"プリンターのカメラ、ライブ映像を開く", subSpool:"別のスプールなら足ります：{spool}", feeds:"{s} に供給", materials:"素材", newMaterial:"+ 新しい素材", matName:"素材名", codeStart:"コードの頭文字", codeStartHint:"この素材のコードは {p} で始まります。例：{p}-BLA-BL", matsHint:"内蔵の素材と独自の素材。独自の素材をクリックするとコードの頭文字を変更できます。", removeMat:"削除", grp:{basic:"一般", tech:"エンジニアリング（密閉型プリンター）", hot:"高温", support:"サポート", own:"独自", other:"その他"}, need:{enclosure:"密閉型プリンター推奨", hardened:"硬化ノズルが必要", dry:"印刷前に乾燥", hot:"高温対応プリンターが必要"}, scheme:"配色", schemes:{default:"Home Assistant", bambu:"Bambu ダーク", bambu_light:"Bambu ライト"}, sectionsL:"セクション", cardTitle:"タイトル", bySlot:"スロット別 · スプール残量 / あと必要",
    codePh:"スプールコード、例：A-BLA-BL-2", codeHint:"スプールのラベルのコードを入力すると、スプールを見つけてスロットに入れられます。", notFound:"スプール {c} は在庫にありません。",
    newWithCode:"新しいスプール {c} を追加", toSlot:"スロットへ", inSlot:"{s} 内", allAbove:"すべての色が {g} を上回っています。", spool1:"スプール", spoolsN:"スプール", fromAms:"AMS から読み込む"},
  it: {title:"Filament Organiser", chamber:"camera", nozzleL:"ugello sinistro", nozzleR:"ugello destro", speedL:"velocità", fanL:"ventola", lightL:"Luce della stampante", pauseP:"Pausa", resumeP:"Riprendi", stopP:"Interrompi", stopAsk:"Interrompere la stampa? Dopo non potrà essere ripresa.", stopYes:"Interrompi la stampa", stopNo:"Continua a stampare", setT:"Imposta", lowerT:"Diminuisci", higherT:"Aumenta", spoolIn:"Bobina nello slot", spoolMore:"Dettagli bobina", modelL:"Immagine della stampante", modelAuto:"In base alla stampante collegata", stockT:"Magazzino", lookL:"Aspetto", lookUser:"Come scelto da ogni utente", lookNew:"Nuovo", lookClassic:"Classico", lookMenu:"Aspetto classico", lookTry:"Prova il nuovo aspetto", miniOpen:"Apri Filament Organiser", gallery:"Galleria", galleryEmpty:"Le immagini dei modelli compariranno qui a partire dalla prossima stampa.", ready:"La stampante è pronta", onSpool:"{g} sulla bobina, ne restano {r} dopo la stampa", lowOnly:"Mostra solo queste", showAll:"Mostra tutto", fnAll:"Tutte le funzioni", camera:"Fotocamera", impExp:"Importa ed esporta", modelPic:"Anteprima di stampa, completata al {p} %", grams_missing:"Grammi mancanti", from_file:"Leggi i grammi da un file", plate:"Piatto", platesT:"Piatti di stampa", plateHint:"Scegli il piatto che è ora nella stampante. Le ore di stampa vengono aggiunte solo a quel piatto.", plateNow:"Nella stampante", plateAdd:"Aggiungi un piatto", plateName:"Nome del piatto", plateHours:"{h} h stampate", humT:"Umidità dell'AMS", humHint:"Scegli un sensore di umidità e un limite per ogni AMS. Ricevi una notifica quando l'umidità supera il limite.", humSensor:"Sensore", humMax:"Limite (%)", humOwn:"Sensore dell'AMS", humReset:"Ripristina", maint:"Manutenzione", maintT:"Manutenzione della stampante", maintHint:"Le ore di stampa vengono sommate dalle stampe registrate qui. Quando un'attività scade ricevi una notifica; tocca Fatto dopo averla eseguita.", maintKind:{plate:"Pulire il piatto di stampa", lube:"Lubrificare le aste e le viti senza fine", nozzle:"Controllare o sostituire l'ugello"}, maintDue:"In scadenza", maintLeft:"Mancano {h} h", maintEvery:"Ogni {h} h", maintLast:"Ultima volta: {d}", maintNever:"Non ancora eseguita", maintDone:"Fatto", maintAdd:"Aggiungi un'attività", maintName:"Nome dell'attività", hoursL:"Ore di stampa", remove:"Rimuovi", intervalH:"Intervallo (h)", projects:"Progetti", projectsT:"Progetti", projNew:"Nuovo progetto", projName:"Nome del progetto", customer:"Cliente", pieces:"Pezzi", extraCost:"Altri costi (imballaggio, manodopera…)", margin:"Margine (%)", note:"Nota", closedL:"Progetto chiuso", activeProj:"Le nuove stampe vanno a", noneL:"— nessuno —", projCost:"Filamento ed energia", projTotal:"Costo totale", projPrice:"Prezzo di vendita", projPiece:"Per pezzo", projProfit:"Guadagno", projEmpty:"Nessun progetto per ora. Creane uno per raggruppare le stampe e vedere quanto far pagare.", project:"Progetto", projConfirm:"Tocca di nuovo per rimuovere", prices:"/kg", pricesT:"Prezzo al kg", pricesHint:"Dai prezzi delle bobine e dai pesi netti, comprese le bobine vuote acquistate in precedenza.", byBrandType:"Per marca e tipo", perKg:"/kg", pricesEmpty:"Nessuna bobina ha ancora un prezzo.", check:"Controllo scorte", checkT:"Controllo scorte", checkHint:"Queste bobine non vengono pesate da molto tempo. Pesa ognuna con il suo rocchetto sulla bilancia, oppure conferma che il peso è ancora corretto.", checkAgo:"pesata {n} giorni fa", checkNever:"mai pesata", checkOk:"Ancora corretto", checkEmpty:"Tutte le bobine sono state pesate negli ultimi {days} giorni.", report:"Report", reportT:"Report mensile", csv:"Scarica CSV", pdf:"PDF / stampa", reportHint:"Le stampe e i costi del mese per la tua contabilità. PDF apre la finestra di stampa: scegli Salva come PDF.", reportTotal:"Totale", dateL:"Data", gramsL:"Grammi", hoursH:"Ore", pausedHint:"Stampa in pausa. Il tempo rimanente si ferma finché non riprende.", failedHint:"Stampa fallita. Controlla la stampante.", printSuggest:"Per i grammi senza bobina è proposta la bobina che ora è nello slot. Controllala prima di salvare.", fmEmpty:"Gestisci le bobine in Bambu Handy o Bambu Studio? Importale dal Filament Manager.", noSpoolG:"{g} g senza bobina · assegna", pcL:"Colore dell'avanzamento", pcMode:{accent:"Colore di accento (predefinito)", fixed:"Un colore", thresholds:"In base all'avanzamento"}, colorL:"Colore", stepFrom:"Soglia {n}: da %", stepColor:"Soglia {n}: colore", smooth:"Passaggio graduale tra i colori", acL:"Cornice della bobina in stampa", acMode:{accent:"Colore di accento (predefinito)", filament:"Colore del filamento", custom:"Colore personalizzato"}, backup:"Backup", bkTitle:"Backup e ripristino", bkHint:"Un backup contiene tutto il magazzino: bobine, marche, materiali, modelli e, per ogni stampante, slot, stampe e statistiche mensili. Ogni notte viene salvato anche un file di backup in {dir} (si tengono gli ultimi 7), e anche i backup di Home Assistant includono il magazzino.", bkDownload:"Scarica backup", bkRestore:"Ripristina da un backup", bkFound:"Backup del {date}: {n} bobine, {p} stampe.", bkWarn:"Il ripristino sostituisce il magazzino attuale. Lo stato attuale viene salvato prima, quindi puoi tornare indietro.", bkGo:"Ripristina", bkDone:"{n} bobine ripristinate. Lo stato precedente è stato salvato come {file}.", bkBad:"Questo file non è un backup di questa integrazione.", markOrdered:"Segna come ordinato", ordered:"Ordinato il {d}", kofi:"Sostieni su Ko-fi", overview:"Panoramica", stock:"In magazzino", lastPrint:"Ultima stampa", showMore:"Mostra di più", showLess:"Mostra meno", lowSpools:"Bobine quasi vuote", templates:"Modelli", fromTpl:"Da modello", saveTpl:"Salva come modello", tplSaved:"Modello salvato: {name}", tplName:"Nome del modello", tplHint:"Un modello ricorda tutto di una bobina tranne il colore: marca, materiale, finitura, peso netto, prezzo e peso della bobina vuota. Salvalo nei dettagli della bobina, poi sceglilo in Aggiungi bobina → Da modello.", noTpl:"Ancora nessun modello. Apri una bobina e tocca Salva come modello.", byColor:"Colore", leftPct:"Restano {p} %", cg:{white:"Bianco", grey:"Grigio", black:"Nero", beige:"Beige", brown:"Marrone", red:"Rosso", orange:"Arancione", yellow:"Giallo", green:"Verde", turquoise:"Turchese", blue:"Blu", purple:"Viola", pink:"Rosa"}, printHint:"Scegli la bobina che ha davvero stampato ogni parte e correggi i grammi se serve. Le bobine riavranno i grammi o li perderanno.", edited:"modificata", stats:"Statistiche", allTime:"Tutto il periodo", dried:"Essiccata", driedToday:"Oggi", dryDue:"Da essiccare", daysAgo:"{n} giorni fa", humidity:"Umidità", noData:"Nessuna stampa in questo periodo", labels:"Etichette", labelsT:"Stampa etichette", labelsHint:"Etichette con codice QR per le bobine selezionate. Stampale su un foglio e ritagliale, oppure una alla volta su una stampante di etichette.", sheet:"Foglio A4 (3 × 8)", roll:"Stampante di etichette (una per etichetta)", selAll:"Tutte", selNone:"Nessuna", third:"Terzo colore", collapse:"Comprimi", fmSimilar:"in magazzino c'è una bobina simile", fmLinkTo:"Collega a una bobina esistente", fmAsNew:"aggiungi come nuova bobina", camBtn:"Dalla fotocamera", camHint:"Tieni la bobina alla luce del giorno senza flash, riempi il cerchio di filamento e tocca Scatta. Il filamento lucido, silk o trasparente è solo approssimativo.", camNoLive:"La fotocamera dal vivo richiede HTTPS (ad esempio Nabu Casa). Scatta invece una foto.", camCapture:"Scatta", camPhoto:"Fai una foto", camWhite:"Calibra su carta bianca", camReset:"Azzera la calibrazione", camWhiteHint:"Punta il cerchio su un foglio bianco con la stessa luce e tocca Scatta o fai una foto.", camWhiteDone:"Bilanciamento del bianco salvato. Ora inquadra il filamento.", camUse:"Usa questo colore", printersL:"Stampanti", statWeek:"Settimana", statMonth:"Mese", statYear:"Anno", costTotal:"Costo", grams:"Filamento usato", successRate:"Tasso di successo", failedN:"Fallite", cancelledN:"Annullate", wasted:"Sprecato", wasteRow:"{g} sprecati", topPrints:"Stampe più costose", weekNote:"Il dettaglio settimanale deriva dall'elenco delle stampe.", cancelled:"Annullata", resultP:"Risultato",
    groupBy:"Raggruppa per", byMat:"Materiale", byBrand:"Marca", byType:"Marca + tipo", allBrands:"Tutte le marche", noBrand:"Senza marca", fm:"Bambu Filament Manager", fmHint:"Bobine dal Filament Manager in Bambu Handy o Bambu Studio. Nulla nel tuo magazzino viene sovrascritto: le bobine che hai già mantengono il loro peso. Seleziona cosa aggiungere.", fmNew:"Bobine nuove", fmSame:"Probabilmente già in magazzino", fmSameHint:"Selezionala per aggiungerla comunque come un'altra bobina. Se non è selezionata, viene solo collegata alla tua bobina.", fmLinked:"{n} bobine sono state importate in precedenza e vengono saltate.", fmDiff:"I pesi differiscono, resta il tuo peso",
    fmDone:"Aggiunte {a}, collegate {l}.", fmUndo:"Annulla l'ultima importazione", fmUndone:"Rimosse {r} bobine, {k} mantenute perché usate nel frattempo.", fmNothing:"Niente di nuovo da importare.", label:"QR / NFC", labelHint:"Attacca l'etichetta sulla bobina. Scansiona il codice QR con l'app Home Assistant, oppure scrivi il tag {id} su un adesivo NFC. Dopo la scansione, il telefono chiede in quale slot è andata la bobina.", print:"Stampa", copyTag:"Copia tag", copied:"Copiato", printer:"Stampante", ams:"AMS e bobina esterna", low:"In esaurimento", shelf:"Scaffale bobine", history:"Stampe", code:"Codice bobina", add:"Aggiungi bobina",
    edit:"Modifica", weigh:"Pesa", save:"Salva", cancel:"Annulla", del:"Elimina", archive:"Archivia", close:"Chiudi", search:"Cerca colore, marca, codice…", none:"— nessuna bobina —", reports:"Nell'AMS", unknown:"L'AMS segnala {t}, ma lo slot non ha una bobina del magazzino.", changed:"L'AMS segnala un colore diverso da {n}. La bobina è stata cambiata?", isIt:"È {n}?", addAms:"Nuova bobina dall'AMS", empty:"Vuota", showEmpty:"vuote", gross:"Peso sulla bilancia (g)", tare:"Bobina vuota (g)", remember:"Ricorda per la marca", result:"Rimanente", revert:"Annulla", reverted:"annullata", unassigned:"senza slot", printing:"in stampa", spools:"bobine", value:"valore",
    noSpools:"Ancora nessuna bobina. Aggiungi la prima.", confirmDel:"Eliminare definitivamente questa bobina?", estimate:"stima", scaleHint:"Metti la bobina sulla bilancia e scrivi il peso. Il filamento rimasto viene calcolato dal peso della bobina vuota.", byScale:"Dal peso restano {r} ({g} − {t} bobina vuota)", cost:"costo di stampa", lastCost:"costo dell'ultima stampa", costMat:"filamento", costEnergy:"energia", measured:"misurata", guessed:"bobina senza prezzo, usata la media", brands:"Marche", newBrand:"+ Nuova marca…", brandName:"Nome della marca", abbr:"Abbreviazione nel codice", abbrHint:"Aggiunta al codice della bobina, ad es. A-BLA-{a}.",
    brandsHint:"Tocca una marca per cambiarne l'abbreviazione o il peso della bobina vuota, oppure scrivi una nuova marca.", exportCsv:"Esporta CSV", importCsv:"Importa CSV", importTitle:"Importa bobine da CSV", importHint:"Un file CSV con una riga di intestazione: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Un file da Esporta CSV va bene così com'è. Le celle vuote lasciano il valore invariato.", importFound:"{n} bobine nel file: {a} nuove, {u} già in magazzino.", updateExisting:"Aggiorna le bobine già in magazzino", doImport:"Importa", importDone:"Aggiunte {a}, aggiornate {u}, saltate {s}.",
    importRow:"Riga {r}: {e}", importNone:"Nessuna bobina trovata nel file.", month:"Questo mese", printsN:"stampe", tareSrc:{spool:"pesata per questa bobina", brand:"pesata per la marca", web:"valore noto per la marca (±10 g)", generic:"stima generica"}, all:"Tutte", slot:"Slot", nothing:"Ancora nessuna stampa.", ext:"Esterna", hideExt:"Nascondi la bobina esterna", shelfDisp:"Scaffale solo in visualizzazione, senza pulsanti né filtri", st:{running:"In stampa", pause:"In pausa", prepare:"In preparazione", slicing:"Slicing", init:"Avvio", finish:"Completata", failed:"Fallita", idle:"Inattiva", offline:"Offline", unknown:"Sconosciuto"}, left:"rimanenti", doneAt:"fine alle", perJob:"grammi per il lavoro", needs:"ancora necessari", nozzle:"ugello",
    bed:"piatto", target:"obiettivo", layer:"strato", notEnough:"Non basta: mancano circa {g} g", camLive:"Telecamera della stampante, apri la vista in diretta", subSpool:"Un'altra bobina è sufficiente: {spool}", feeds:"alimenta {s}", materials:"Materiali", newMaterial:"+ Nuovo materiale", matName:"Nome del materiale", codeStart:"Inizio del codice", codeStartHint:"I codici di questo materiale iniziano con {p}, ad es. {p}-BLA-BL", matsHint:"Materiali integrati e materiali tuoi. Fai clic su un tuo materiale per cambiare l'inizio del suo codice.", removeMat:"Rimuovi", grp:{basic:"Uso quotidiano", tech:"Tecnici (stampante chiusa)", hot:"Alta temperatura", support:"Supporto", own:"Tuoi", other:"Altro"}, need:{enclosure:"meglio in una stampante chiusa", hardened:"ugello temprato", dry:"essiccare prima di stampare", hot:"serve una stampante ad alta temperatura"},
    scheme:"Schema colori", schemes:{default:"Home Assistant", bambu:"Bambu scuro", bambu_light:"Bambu chiaro"}, sectionsL:"Sezioni", cardTitle:"Titolo", bySlot:"Per slot · sulla bobina / ancora necessari", codePh:"Codice bobina, ad es. A-BLA-BL-2", codeHint:"Scrivi il codice dall'etichetta della bobina per trovarla e metterla in uno slot.", notFound:"La bobina {c} non è in magazzino.", newWithCode:"Aggiungi nuova bobina {c}", toSlot:"Nello slot", inSlot:"in {s}", allAbove:"Tutti i colori sono sopra {g}.", spool1:"bobina", spoolsN:"bobine", fromAms:"Carica dall'AMS"},
  ro: {title:"Filament Organiser", chamber:"incintă", nozzleL:"duza stângă", nozzleR:"duza dreaptă", speedL:"viteză", fanL:"ventilator", lightL:"Lumina imprimantei", pauseP:"Pauză", resumeP:"Reia", stopP:"Oprește", stopAsk:"Opriți imprimarea? După aceea nu mai poate fi reluată.", stopYes:"Oprește imprimarea", stopNo:"Continuă imprimarea", setT:"Setează", lowerT:"Scade", higherT:"Crește", spoolIn:"Bobina din slot", spoolMore:"Detalii bobină", modelL:"Imaginea imprimantei", modelAuto:"După imprimanta conectată", stockT:"Stoc", lookL:"Aspect", lookUser:"Cum alege fiecare utilizator", lookNew:"Nou", lookClassic:"Clasic", lookMenu:"Aspect clasic", lookTry:"Încearcă noul aspect", miniOpen:"Deschide Filament Organiser", gallery:"Galerie", galleryEmpty:"Imaginile modelelor vor apărea aici începând cu următoarea imprimare.", ready:"Imprimanta este pregătită", onSpool:"{g} pe bobină, rămân {r} după imprimare", lowOnly:"Arată doar acestea", showAll:"Arată tot", fnAll:"Toate funcțiile", camera:"Cameră", impExp:"Import și export", modelPic:"Previzualizarea imprimării, {p} % gata", grams_missing:"Lipsesc gramele", from_file:"Citește gramele dintr-un fișier", plate:"Placă", platesT:"Plăci de construcție", plateHint:"Alege placa aflată acum în imprimantă. Orele de imprimare se adaugă doar acelei plăci.", plateNow:"În imprimantă", plateAdd:"Adaugă o placă", plateName:"Numele plăcii", plateHours:"{h} h imprimate", humT:"Umiditate AMS", humHint:"Alege un senzor de umiditate și o limită pentru fiecare AMS. Primești o notificare când umiditatea depășește limita.", humSensor:"Senzor", humMax:"Limită (%)", humOwn:"Senzorul AMS-ului", humReset:"Resetează", maint:"Întreținere", maintT:"Întreținerea imprimantei", maintHint:"Orele de imprimare se adună din imprimările înregistrate aici. Când o sarcină este scadentă, primești o notificare; atinge Gata după ce ai făcut-o.", maintKind:{plate:"Curăță placa de construcție", lube:"Lubrifiază tijele și șuruburile conducătoare", nozzle:"Verifică sau înlocuiește duza"}, maintDue:"Scadent", maintLeft:"Mai rămân {h} h", maintEvery:"La fiecare {h} h", maintLast:"Ultima dată: {d}", maintNever:"Încă nefăcută", maintDone:"Gata", maintAdd:"Adaugă o sarcină", maintName:"Numele sarcinii", hoursL:"Ore de imprimare", remove:"Elimină", intervalH:"Interval (h)", projects:"Proiecte", projectsT:"Proiecte", projNew:"Proiect nou", projName:"Numele proiectului", customer:"Client", pieces:"Bucăți", extraCost:"Alte costuri (ambalaj, manoperă…)", margin:"Marjă (%)", note:"Notă", closedL:"Proiect închis", activeProj:"Imprimările noi merg la", noneL:"— niciunul —", projCost:"Filament și energie", projTotal:"Cost total", projPrice:"Preț de vânzare", projPiece:"Pe bucată", projProfit:"Profit", projEmpty:"Niciun proiect încă. Creează unul pentru a grupa imprimări și a vedea cât să ceri.", project:"Proiect", projConfirm:"Atinge din nou pentru a elimina", prices:"/kg", pricesT:"Preț pe kg", pricesHint:"Din prețurile bobinelor și greutățile nete, inclusiv bobinele goale cumpărate înainte.", byBrandType:"După marcă și tip", perKg:"/kg", pricesEmpty:"Nicio bobină nu are încă un preț.", check:"Verificare stoc", checkT:"Verificare stoc", checkHint:"Aceste bobine nu au fost cântărite de mult timp. Cântărește fiecare bobină cu suportul ei pe cântar sau confirmă că greutatea este încă corectă.", checkAgo:"cântărită acum {n} zile", checkNever:"niciodată cântărită", checkOk:"Încă e corect", checkEmpty:"Toate bobinele au fost cântărite în ultimele {days} zile.", report:"Raport", reportT:"Raport lunar", csv:"Descarcă CSV", pdf:"PDF / tipărire", reportHint:"Imprimările și costurile lunii pentru contabilitate. PDF deschide fereastra de tipărire: alege Salvează ca PDF.", reportTotal:"Total", dateL:"Data", gramsL:"Grame", hoursH:"Ore", pausedHint:"Imprimare în pauză. Timpul rămas stă până la reluare.", failedHint:"Imprimarea a eșuat. Verificați imprimanta.", printSuggest:"Pentru gramele fără bobină este propusă bobina aflată acum în slot. Verificați-o înainte de salvare.", fmEmpty:"Țineți bobinele în Bambu Handy sau Bambu Studio? Importați-le din Filament Manager.", noSpoolG:"{g} g fără bobină · atribuie", pcL:"Culoarea progresului", pcMode:{accent:"Culoare de accent (implicită)", fixed:"O singură culoare", thresholds:"După progres"}, colorL:"Culoare", stepFrom:"Pragul {n}: de la %", stepColor:"Pragul {n}: culoare", smooth:"Trecere lină între culori", acL:"Chenarul bobinei care printează", acMode:{accent:"Culoare de accent (implicită)", filament:"Culoarea filamentului", custom:"Culoare proprie"}, backup:"Copie de rezervă", bkTitle:"Copie de rezervă și restaurare", bkHint:"O copie de rezervă conține tot stocul: bobine, mărci, materiale, șabloane și, pentru fiecare imprimantă, sloturile, printările și statisticile lunare. În fiecare noapte se salvează și un fișier de rezervă în {dir} (se păstrează ultimele 7), iar copiile de rezervă Home Assistant includ și ele stocul.", bkDownload:"Descarcă copia de rezervă", bkRestore:"Restaurează dintr-o copie", bkFound:"Copie din {date}: {n} bobine, {p} printări.", bkWarn:"Restaurarea înlocuiește stocul actual. Starea actuală este salvată mai întâi, deci poți reveni.", bkGo:"Restaurează", bkDone:"Au fost restaurate {n} bobine. Starea anterioară a fost salvată ca {file}.", bkBad:"Acest fișier nu este o copie de rezervă a acestei integrări.", markOrdered:"Marchează ca comandat", ordered:"Comandat {d}", kofi:"Susține pe Ko-fi", overview:"Prezentare", stock:"În stoc", lastPrint:"Ultima imprimare", showMore:"Arată mai mult", showLess:"Arată mai puțin", lowSpools:"Bobine aproape goale", templates:"Șabloane", fromTpl:"Din șablon", saveTpl:"Salvează ca șablon", tplSaved:"Șablon salvat: {name}", tplName:"Numele șablonului", tplHint:"Un șablon păstrează tot ce ține de o bobină în afară de culoare: marcă, material, finisaj, greutate netă, preț și greutatea bobinei goale. Salvați-l în detaliile bobinei, apoi alegeți-l în Adaugă bobină → Din șablon.", noTpl:"Încă nu există șabloane. Deschideți o bobină și atingeți Salvează ca șablon.", byColor:"Culoare", leftPct:"Rămân {p} %", cg:{white:"Alb", grey:"Gri", black:"Negru", beige:"Bej", brown:"Maro", red:"Roșu", orange:"Portocaliu", yellow:"Galben", green:"Verde", turquoise:"Turcoaz", blue:"Albastru", purple:"Mov", pink:"Roz"}, printHint:"Alegeți bobina care a imprimat cu adevărat fiecare parte și corectați gramele dacă e nevoie. Bobinele primesc gramele înapoi sau le pierd.", edited:"editată", stats:"Statistici", allTime:"Toată perioada", dried:"Uscată", driedToday:"Azi", dryDue:"De uscat", daysAgo:"acum {n} zile", humidity:"Umiditate", noData:"Nicio imprimare în această perioadă", labels:"Etichete", labelsT:"Tipărește etichete", labelsHint:"Etichete cu cod QR pentru bobinele bifate. Tipăriți-le pe o foaie și decupați-le sau pe rând la o imprimantă de etichete.", sheet:"Foaie A4 (3 × 8)", roll:"Imprimantă de etichete (câte una)", selAll:"Toate", selNone:"Niciuna", third:"A treia culoare", collapse:"Restrânge", fmSimilar:"o bobină asemănătoare este în stoc", fmLinkTo:"Leagă de o bobină existentă", fmAsNew:"adaugă ca bobină nouă", camBtn:"Din cameră", camHint:"Țineți bobina la lumina zilei fără bliț, umpleți cercul cu filament și atingeți Captură. Filamentul lucios, silk sau transparent este doar aproximativ.", camNoLive:"Camera live are nevoie de HTTPS (de exemplu Nabu Casa). Faceți în schimb o fotografie.", camCapture:"Captură", camPhoto:"Faceți o fotografie", camWhite:"Calibrare pe hârtie albă", camReset:"Resetați calibrarea", camWhiteHint:"Îndreptați cercul spre o hârtie albă în aceeași lumină și atingeți Captură sau faceți o fotografie.", camWhiteDone:"Balansul de alb a fost salvat. Acum capturați filamentul.", camUse:"Folosește această culoare", printersL:"Imprimante", groupBy:"Grupează după", statWeek:"Săptămână", statMonth:"Lună", statYear:"An", costTotal:"Cost", grams:"Filament folosit", successRate:"Rata de succes", failedN:"Eșuate", cancelledN:"Anulate", wasted:"Irosit", wasteRow:"{g} irosite", topPrints:"Cele mai scumpe imprimări", weekNote:"Defalcarea săptămânală provine din lista imprimărilor.", cancelled:"Anulată", resultP:"Rezultat",
    byMat:"Material", byBrand:"Marcă", byType:"Marcă + tip", allBrands:"Toate mărcile", noBrand:"Fără marcă", fm:"Bambu Filament Manager", fmHint:"Bobine din Filament Manager din Bambu Handy sau Bambu Studio. Nimic din stocul dvs. nu este suprascris: bobinele pe care le aveți deja își păstrează greutatea. Bifați ce trebuie adăugat.", fmNew:"Bobine noi", fmSame:"Probabil deja în stoc", fmSameHint:"Bifați pentru a o adăuga oricum ca altă bobină. Nebifată, este doar legată de bobina dvs.", fmLinked:"{n} bobine au fost importate anterior și sunt sărite.", fmDiff:"Greutățile diferă, se păstrează greutatea dvs.", fmDone:"Adăugate {a}, legate {l}.",
    fmUndo:"Anulează ultimul import", fmUndone:"Eliminate {r} bobine, {k} păstrate pentru că au fost folosite între timp.", fmNothing:"Nimic nou de importat.", label:"QR / NFC", labelHint:"Lipiți eticheta pe bobină. Scanați codul QR cu aplicația Home Assistant sau scrieți tagul {id} pe un autocolant NFC. După scanare, telefonul întreabă în ce slot a ajuns bobina.", print:"Tipărește", copyTag:"Copiază tagul", copied:"Copiat", printer:"Imprimantă", ams:"AMS și bobina externă", low:"Pe terminate", shelf:"Raft cu bobine", history:"Imprimări", code:"Cod bobină", add:"Adaugă bobină", edit:"Editează", weigh:"Cântărește", save:"Salvează", cancel:"Renunță",
    del:"Șterge", archive:"Arhivează", close:"Închide", search:"Caută culoare, marcă, cod…", none:"— nicio bobină —", reports:"În AMS", unknown:"AMS raportează {t}, dar slotul nu are nicio bobină din stoc.", changed:"AMS raportează altă culoare decât {n}. A fost schimbată bobina?", isIt:"Este {n}?", addAms:"Bobină nouă din AMS", empty:"Goală", showEmpty:"goale", gross:"Greutate pe cântar (g)", tare:"Bobină goală (g)", remember:"Reține pentru marcă", result:"Rămas", revert:"Anulează", reverted:"anulată", unassigned:"fără slot", printing:"imprimă", spools:"bobine", value:"valoare", noSpools:"Încă nu există bobine. Adăugați prima.", confirmDel:"Ștergeți definitiv această bobină?",
    estimate:"estimare", scaleHint:"Puneți bobina pe cântar și scrieți greutatea. Filamentul rămas se calculează din greutatea bobinei goale.", byScale:"După greutate rămân {r} ({g} − {t} bobină goală)", cost:"costul imprimării", lastCost:"costul ultimei imprimări", costMat:"filament", costEnergy:"energie", measured:"măsurată", guessed:"bobină fără preț, s-a folosit media", brands:"Mărci", newBrand:"+ Marcă nouă…", brandName:"Numele mărcii", abbr:"Abreviere în cod", abbrHint:"Adăugată la codul bobinei, de ex. A-BLA-{a}.", brandsHint:"Atingeți o marcă pentru a-i schimba abrevierea sau greutatea bobinei goale, sau scrieți o marcă nouă.",
    exportCsv:"Exportă CSV", importCsv:"Importă CSV", importTitle:"Importă bobine din CSV", importHint:"Un fișier CSV cu un rând de antet: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Un fișier din Exportă CSV se potrivește așa cum este. Celulele goale lasă valoarea neschimbată.", importFound:"{n} bobine în fișier: {a} noi, {u} deja în stoc.", updateExisting:"Actualizează bobinele care sunt deja în stoc", doImport:"Importă", importDone:"Adăugate {a}, actualizate {u}, sărite {s}.", importRow:"Rândul {r}: {e}", importNone:"Nu s-au găsit bobine în fișier.", month:"Luna aceasta",
    printsN:"imprimări", tareSrc:{spool:"cântărită pentru această bobină", brand:"cântărită pentru marcă", web:"valoare cunoscută pentru marcă (±10 g)", generic:"estimare generică"}, all:"Toate", slot:"Slot", nothing:"Încă nu s-a imprimat nimic.", ext:"Externă", hideExt:"Ascunde bobina externă", shelfDisp:"Raft doar pentru afișare, fără butoane și filtre", st:{running:"Imprimă", pause:"Pauză", prepare:"Pregătire", slicing:"Slicing", init:"Pornire", finish:"Terminată", failed:"Eșuată", idle:"Inactivă", offline:"Offline", unknown:"Necunoscut"}, left:"rămas", doneAt:"gata la", perJob:"grame pentru lucrare", needs:"încă necesar", nozzle:"duză", bed:"pat", target:"țintă", layer:"strat", notEnough:"Nu ajunge: lipsesc aproximativ {g} g", camLive:"Camera imprimantei, deschide imaginea în direct", subSpool:"O altă bobină are suficient: {spool}",
    feeds:"alimentează {s}", materials:"Materiale", newMaterial:"+ Material nou", matName:"Numele materialului", codeStart:"Începutul codului", codeStartHint:"Codurile acestui material încep cu {p}, de ex. {p}-BLA-BL", matsHint:"Materiale integrate și materiale proprii. Faceți clic pe un material propriu pentru a schimba începutul codului său.", removeMat:"Elimină", grp:{basic:"Uz zilnic", tech:"Tehnice (imprimantă închisă)", hot:"Temperatură înaltă", support:"Suport", own:"Proprii", other:"Altele"}, need:{enclosure:"cel mai bine într-o imprimantă închisă", hardened:"duză călită", dry:"uscați înainte de imprimare", hot:"necesită o imprimantă pentru temperaturi înalte"},
    scheme:"Schemă de culori", schemes:{default:"Home Assistant", bambu:"Bambu întunecat", bambu_light:"Bambu luminos"}, sectionsL:"Secțiuni", cardTitle:"Titlu", bySlot:"Pe slot · pe bobină / încă necesar", codePh:"Codul bobinei, de ex. A-BLA-BL-2", codeHint:"Scrieți codul de pe eticheta bobinei pentru a o găsi și a o pune într-un slot.", notFound:"Bobina {c} nu este în stoc.", newWithCode:"Adaugă bobina nouă {c}", toSlot:"În slot", inSlot:"în {s}", allAbove:"Toate culorile sunt peste {g}.", spool1:"bobină", spoolsN:"bobine", fromAms:"Încarcă din AMS"},
  pt: {title:"Filament Organiser", chamber:"câmara", nozzleL:"bico esquerdo", nozzleR:"bico direito", speedL:"velocidade", fanL:"ventoinha", lightL:"Luz da impressora", pauseP:"Pausar", resumeP:"Retomar", stopP:"Parar", stopAsk:"Parar a impressão? Depois não poderá ser retomada.", stopYes:"Parar a impressão", stopNo:"Continuar a imprimir", setT:"Definir", lowerT:"Baixar", higherT:"Subir", spoolIn:"Bobina na ranhura", spoolMore:"Detalhes da bobina", modelL:"Imagem da impressora", modelAuto:"Conforme a impressora ligada", stockT:"Stock", lookL:"Aspeto", lookUser:"Conforme a escolha de cada utilizador", lookNew:"Novo", lookClassic:"Clássico", lookMenu:"Aspeto clássico", lookTry:"Experimentar o novo aspeto", miniOpen:"Abrir o Filament Organiser", gallery:"Galeria", galleryEmpty:"As imagens dos modelos aparecem aqui a partir da próxima impressão.", ready:"A impressora está pronta", onSpool:"{g} na bobina, restam {r} após a impressão", lowOnly:"Mostrar só estas", showAll:"Mostrar tudo", fnAll:"Todas as funções", camera:"Câmara", impExp:"Importar e exportar", modelPic:"Pré-visualização da impressão, {p} % concluído", grams_missing:"Faltam gramas", from_file:"Ler os gramas de um ficheiro", plate:"Placa", platesT:"Placas de impressão", plateHint:"Escolha a placa que está agora na impressora. As horas de impressão são somadas apenas a essa placa.", plateNow:"Na impressora", plateAdd:"Adicionar uma placa", plateName:"Nome da placa", plateHours:"{h} h impressas", humT:"Humidade do AMS", humHint:"Escolha um sensor de humidade e um limite para cada AMS. Recebe uma notificação quando a humidade ultrapassa o limite.", humSensor:"Sensor", humMax:"Limite (%)", humOwn:"Sensor do AMS", humReset:"Repor", maint:"Manutenção", maintT:"Manutenção da impressora", maintHint:"As horas de impressão são somadas a partir das impressões registadas aqui. Quando uma tarefa é devida, recebe uma notificação; toque em Feito depois de a realizar.", maintKind:{plate:"Limpar a placa de impressão", lube:"Lubrificar as varetas e os fusos", nozzle:"Verificar ou substituir o bico"}, maintDue:"Em atraso", maintLeft:"Faltam {h} h", maintEvery:"A cada {h} h", maintLast:"Última vez: {d}", maintNever:"Ainda não feito", maintDone:"Feito", maintAdd:"Adicionar uma tarefa", maintName:"Nome da tarefa", hoursL:"Horas de impressão", remove:"Remover", intervalH:"Intervalo (h)", projects:"Projetos", projectsT:"Projetos", projNew:"Novo projeto", projName:"Nome do projeto", customer:"Cliente", pieces:"Peças", extraCost:"Outros custos (embalagem, mão de obra…)", margin:"Margem (%)", note:"Nota", closedL:"Projeto fechado", activeProj:"As novas impressões vão para", noneL:"— nenhum —", projCost:"Filamento e energia", projTotal:"Custo total", projPrice:"Preço de venda", projPiece:"Por peça", projProfit:"Lucro", projEmpty:"Ainda não há projetos. Crie um para agrupar impressões e ver quanto cobrar.", project:"Projeto", projConfirm:"Toque novamente para remover", prices:"/kg", pricesT:"Preço por kg", pricesHint:"A partir dos preços das bobinas e dos pesos líquidos, incluindo bobinas vazias que comprou anteriormente.", byBrandType:"Por marca e tipo", perKg:"/kg", pricesEmpty:"Nenhuma bobina tem preço ainda.", check:"Verificação de stock", checkT:"Verificação de stock", checkHint:"Estas bobinas não são pesadas há muito tempo. Pese cada uma com o seu carretel na balança ou confirme que o peso continua certo.", checkAgo:"pesada há {n} dias", checkNever:"nunca pesada", checkOk:"Continua certo", checkEmpty:"Todas as bobinas foram pesadas nos últimos {days} dias.", report:"Relatório", reportT:"Relatório mensal", csv:"Transferir CSV", pdf:"PDF / imprimir", reportHint:"As impressões e os custos do mês para a sua contabilidade. PDF abre a janela de impressão: escolha Guardar como PDF.", reportTotal:"Total", dateL:"Data", gramsL:"Gramas", hoursH:"Horas", pausedHint:"Impressão em pausa. O tempo restante para até ser retomada.", failedHint:"A impressão falhou. Verifique a impressora.", printSuggest:"Para os gramas sem bobina é sugerida a bobina que está agora na ranhura. Verifique-a antes de guardar.", fmEmpty:"Guarda as suas bobinas no Bambu Handy ou no Bambu Studio? Importe-as do Filament Manager.", noSpoolG:"{g} g sem bobina · atribuir", pcL:"Cor do progresso", pcMode:{accent:"Cor de destaque (predefinida)", fixed:"Uma cor", thresholds:"Conforme o progresso"}, colorL:"Cor", stepFrom:"Patamar {n}: a partir de %", stepColor:"Patamar {n}: cor", smooth:"Transição suave entre cores", acL:"Moldura da bobina a imprimir", acMode:{accent:"Cor de destaque (predefinida)", filament:"Cor do filamento", custom:"Cor própria"}, backup:"Cópia de segurança", bkTitle:"Cópia de segurança e restauro", bkHint:"Uma cópia de segurança contém todo o inventário: bobinas, marcas, materiais, modelos e, para cada impressora, as ranhuras, as impressões e as estatísticas mensais. Todas as noites é também guardado um ficheiro de cópia em {dir} (ficam os últimos 7), e as cópias de segurança do Home Assistant também incluem o inventário.", bkDownload:"Transferir cópia de segurança", bkRestore:"Restaurar a partir de uma cópia", bkFound:"Cópia de {date}: {n} bobinas, {p} impressões.", bkWarn:"O restauro substitui o inventário atual. O estado atual é guardado antes, por isso pode voltar atrás.", bkGo:"Restaurar", bkDone:"{n} bobinas restauradas. O estado anterior foi guardado como {file}.", bkBad:"Este ficheiro não é uma cópia de segurança desta integração.", markOrdered:"Marcar como encomendado", ordered:"Encomendado {d}", kofi:"Apoiar no Ko-fi", overview:"Resumo", stock:"Em stock", lastPrint:"Última impressão", showMore:"Mostrar mais", showLess:"Mostrar menos", lowSpools:"Bobinas quase vazias", templates:"Modelos", fromTpl:"A partir de modelo", saveTpl:"Guardar como modelo", tplSaved:"Modelo guardado: {name}", tplName:"Nome do modelo", tplHint:"Um modelo guarda tudo de uma bobina exceto a cor: marca, material, acabamento, peso líquido, preço e peso da bobina vazia. Guarde-o nos detalhes da bobina e depois escolha-o em Adicionar bobina → A partir de modelo.", noTpl:"Ainda não há modelos. Abra uma bobina e toque em Guardar como modelo.", byColor:"Cor", leftPct:"Restam {p} %", cg:{white:"Branco", grey:"Cinzento", black:"Preto", beige:"Bege", brown:"Castanho", red:"Vermelho", orange:"Laranja", yellow:"Amarelo", green:"Verde", turquoise:"Turquesa", blue:"Azul", purple:"Roxo", pink:"Rosa"}, printHint:"Escolha a bobina que imprimiu realmente cada parte e corrija os gramas se for preciso. As bobinas recuperam os gramas ou perdem-nos.", edited:"editada", stats:"Estatísticas", allTime:"Todo o período", dried:"Seca", driedToday:"Hoje", dryDue:"Secar", daysAgo:"há {n} dias", humidity:"Humidade", noData:"Nenhuma impressão neste período", labels:"Etiquetas", labelsT:"Imprimir etiquetas", labelsHint:"Etiquetas com código QR para as bobinas assinaladas. Imprima-as numa folha e recorte-as, ou uma a uma numa impressora de etiquetas.", sheet:"Folha A4 (3 × 8)", roll:"Impressora de etiquetas (uma por etiqueta)", selAll:"Todas", selNone:"Nenhuma", third:"Terceira cor", collapse:"Recolher", fmSimilar:"há uma bobina parecida em stock", fmLinkTo:"Ligar a uma bobina existente", fmAsNew:"adicionar como bobina nova", camBtn:"Pela câmara", camHint:"Segure a bobina à luz do dia sem flash, preencha o círculo com filamento e toque em Capturar. Filamento brilhante, silk ou transparente é apenas aproximado.", camNoLive:"A câmara em direto precisa de HTTPS (por exemplo Nabu Casa). Tire antes uma fotografia.", camCapture:"Capturar", camPhoto:"Tirar fotografia", camWhite:"Calibrar em papel branco", camReset:"Repor calibração", camWhiteHint:"Aponte o círculo para papel branco com a mesma luz e toque em Capturar ou tire uma fotografia.", camWhiteDone:"Equilíbrio de brancos guardado. Agora capture o filamento.", camUse:"Usar esta cor", printersL:"Impressoras", groupBy:"Agrupar por", statWeek:"Semana", statMonth:"Mês", statYear:"Ano", costTotal:"Custo", grams:"Filamento usado", successRate:"Taxa de sucesso", failedN:"Falhadas", cancelledN:"Canceladas", wasted:"Desperdiçado", wasteRow:"{g} desperdiçados", topPrints:"Impressões mais caras", weekNote:"A divisão semanal vem da lista de impressões.", cancelled:"Cancelada", resultP:"Resultado",
    byMat:"Material", byBrand:"Marca", byType:"Marca + tipo", allBrands:"Todas as marcas", noBrand:"Sem marca", fm:"Bambu Filament Manager", fmHint:"Bobinas do Filament Manager no Bambu Handy ou no Bambu Studio. Nada no seu stock é substituído: as bobinas que já tem mantêm o peso. Assinale o que deve ser adicionado.", fmNew:"Bobinas novas", fmSame:"Provavelmente já em stock", fmSameHint:"Assinale para a adicionar mesmo assim como outra bobina. Sem estar assinalada, fica apenas associada à sua bobina.", fmLinked:"{n} bobinas já foram importadas antes e são ignoradas.", fmDiff:"Os pesos diferem, mantém-se o seu peso", fmDone:"Adicionadas {a}, associadas {l}.",
    fmUndo:"Anular a última importação", fmUndone:"Removidas {r} bobinas, {k} mantidas porque foram usadas entretanto.", fmNothing:"Nada de novo para importar.", label:"QR / NFC", labelHint:"Cole a etiqueta na bobina. Leia o código QR com a aplicação Home Assistant ou grave a tag {id} num autocolante NFC. Depois da leitura, o telemóvel pergunta em que ranhura a bobina foi colocada.", print:"Imprimir", copyTag:"Copiar tag", copied:"Copiado", printer:"Impressora", ams:"AMS e bobina externa", low:"A acabar", shelf:"Prateleira de bobinas", history:"Impressões", code:"Código da bobina", add:"Adicionar bobina", edit:"Editar", weigh:"Pesar",
    save:"Guardar", cancel:"Cancelar", del:"Eliminar", archive:"Arquivar", close:"Fechar", search:"Procurar cor, marca, código…", none:"— nenhuma bobina —", reports:"No AMS", unknown:"O AMS indica {t}, mas a ranhura não tem nenhuma bobina do stock.", changed:"O AMS indica uma cor diferente de {n}. A bobina foi trocada?", isIt:"É {n}?", addAms:"Nova bobina do AMS", empty:"Vazia", showEmpty:"vazias", gross:"Peso na balança (g)", tare:"Bobina vazia (g)", remember:"Memorizar para a marca", result:"Restante", revert:"Anular", reverted:"anulada", unassigned:"sem ranhura", printing:"a imprimir", spools:"bobinas", value:"valor", noSpools:"Ainda não há bobinas. Adicione a primeira.",
    confirmDel:"Eliminar esta bobina definitivamente?", estimate:"estimativa", scaleHint:"Coloque a bobina na balança e escreva o peso. O filamento restante é calculado a partir do peso da bobina vazia.", byScale:"Pelo peso restam {r} ({g} − {t} bobina vazia)", cost:"custo da impressão", lastCost:"custo da última impressão", costMat:"filamento", costEnergy:"energia", measured:"medida", guessed:"bobina sem preço, foi usada a média", brands:"Marcas", newBrand:"+ Nova marca…", brandName:"Nome da marca", abbr:"Abreviatura no código", abbrHint:"Acrescentada ao código da bobina, p. ex. A-BLA-{a}.", brandsHint:"Toque numa marca para alterar a abreviatura ou o peso da bobina vazia, ou escreva uma nova marca.",
    exportCsv:"Exportar CSV", importCsv:"Importar CSV", importTitle:"Importar bobinas de CSV", importHint:"Um ficheiro CSV com uma linha de cabeçalho: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Um ficheiro de Exportar CSV serve tal como está. As células vazias deixam o valor como está.", importFound:"{n} bobinas no ficheiro: {a} novas, {u} já em stock.", updateExisting:"Atualizar as bobinas que já estão em stock", doImport:"Importar", importDone:"Adicionadas {a}, atualizadas {u}, ignoradas {s}.", importRow:"Linha {r}: {e}", importNone:"Não foram encontradas bobinas no ficheiro.",
    month:"Este mês", printsN:"impressões", tareSrc:{spool:"pesada para esta bobina", brand:"pesada para a marca", web:"valor conhecido da marca (±10 g)", generic:"estimativa genérica"}, all:"Todas", slot:"Ranhura", nothing:"Ainda nada impresso.", ext:"Externa", hideExt:"Ocultar a bobina externa", shelfDisp:"Prateleira apenas para visualização, sem botões nem filtros", st:{running:"A imprimir", pause:"Em pausa", prepare:"A preparar", slicing:"A fatiar", init:"A iniciar", finish:"Concluída", failed:"Falhada", idle:"Inativa", offline:"Offline", unknown:"Desconhecido"}, left:"restante", doneAt:"pronta às", perJob:"gramas para o trabalho", needs:"ainda necessário", nozzle:"bico", bed:"base", target:"alvo", layer:"camada", notEnough:"Não chega: faltam cerca de {g} g", camLive:"Câmara da impressora, abrir a vista em direto", subSpool:"Outra bobina tem o suficiente: {spool}",
    feeds:"alimenta {s}", materials:"Materiais", newMaterial:"+ Novo material", matName:"Nome do material", codeStart:"Início do código", codeStartHint:"Os códigos deste material começam por {p}, p. ex. {p}-BLA-BL", matsHint:"Materiais incluídos e materiais próprios. Clique num material próprio para alterar o início do código.", removeMat:"Remover", grp:{basic:"Dia a dia", tech:"Engenharia (impressora fechada)", hot:"Alta temperatura", support:"Suporte", own:"Próprios", other:"Outros"}, need:{enclosure:"melhor numa impressora fechada", hardened:"bico endurecido", dry:"secar antes de imprimir", hot:"precisa de uma impressora de alta temperatura"},
    scheme:"Esquema de cores", schemes:{default:"Home Assistant", bambu:"Bambu escuro", bambu_light:"Bambu claro"}, sectionsL:"Secções", cardTitle:"Título", bySlot:"Por ranhura · na bobina / ainda necessário", codePh:"Código da bobina, p. ex. A-BLA-BL-2", codeHint:"Escreva o código da etiqueta da bobina para a encontrar e colocar numa ranhura.", notFound:"A bobina {c} não está em stock.", newWithCode:"Adicionar nova bobina {c}", toSlot:"Na ranhura", inSlot:"em {s}", allAbove:"Todas as cores estão acima de {g}.", spool1:"bobina", spoolsN:"bobinas", fromAms:"Carregar do AMS"},
  "pt-BR": {title:"Filament Organiser", chamber:"câmara", nozzleL:"bico esquerdo", nozzleR:"bico direito", speedL:"velocidade", fanL:"ventoinha", lightL:"Luz da impressora", pauseP:"Pausar", resumeP:"Retomar", stopP:"Parar", stopAsk:"Parar a impressão? Depois não será possível retomá-la.", stopYes:"Parar a impressão", stopNo:"Continuar imprimindo", setT:"Definir", lowerT:"Diminuir", higherT:"Aumentar", spoolIn:"Carretel no slot", spoolMore:"Detalhes do carretel", modelL:"Imagem da impressora", modelAuto:"De acordo com a impressora conectada", stockT:"Estoque", lookL:"Visual", lookUser:"Conforme a escolha de cada usuário", lookNew:"Novo", lookClassic:"Clássico", lookMenu:"Visual clássico", lookTry:"Experimentar o novo visual", miniOpen:"Abrir o Filament Organiser", gallery:"Galeria", galleryEmpty:"As imagens dos modelos aparecerão aqui a partir da sua próxima impressão.", ready:"A impressora está pronta", onSpool:"{g} no carretel, restam {r} após a impressão", lowOnly:"Mostrar só estes", showAll:"Mostrar tudo", fnAll:"Todas as funções", camera:"Câmera", impExp:"Importar e exportar", modelPic:"Prévia da impressão, {p} % concluído", grams_missing:"Faltam gramas", from_file:"Ler os gramas de um arquivo", plate:"Mesa", platesT:"Mesas de impressão", plateHint:"Escolha a mesa que está agora na impressora. As horas de impressão são somadas somente a essa mesa.", plateNow:"Na impressora", plateAdd:"Adicionar uma mesa", plateName:"Nome da mesa", plateHours:"{h} h impressas", humT:"Umidade do AMS", humHint:"Escolha um sensor de umidade e um limite para cada AMS. Você recebe uma notificação quando a umidade passa do limite.", humSensor:"Sensor", humMax:"Limite (%)", humOwn:"Sensor do AMS", humReset:"Redefinir", maint:"Manutenção", maintT:"Manutenção da impressora", maintHint:"As horas de impressão são somadas a partir das impressões registradas aqui. Quando uma tarefa fica pendente, você recebe uma notificação; toque em Feito depois de realizá-la.", maintKind:{plate:"Limpar a mesa de impressão", lube:"Lubrificar as hastes e os fusos", nozzle:"Verificar ou trocar o bico"}, maintDue:"Pendente", maintLeft:"Faltam {h} h", maintEvery:"A cada {h} h", maintLast:"Última vez: {d}", maintNever:"Ainda não feito", maintDone:"Feito", maintAdd:"Adicionar uma tarefa", maintName:"Nome da tarefa", hoursL:"Horas de impressão", remove:"Remover", intervalH:"Intervalo (h)", projects:"Projetos", projectsT:"Projetos", projNew:"Novo projeto", projName:"Nome do projeto", customer:"Cliente", pieces:"Peças", extraCost:"Outros custos (embalagem, mão de obra…)", margin:"Margem (%)", note:"Observação", closedL:"Projeto encerrado", activeProj:"As novas impressões vão para", noneL:"— nenhum —", projCost:"Filamento e energia", projTotal:"Custo total", projPrice:"Preço de venda", projPiece:"Por peça", projProfit:"Lucro", projEmpty:"Ainda não há projetos. Crie um para agrupar impressões e ver quanto cobrar.", project:"Projeto", projConfirm:"Toque novamente para remover", prices:"/kg", pricesT:"Preço por kg", pricesHint:"A partir dos preços dos carretéis e dos pesos líquidos, incluindo carretéis vazios que você comprou antes.", byBrandType:"Por marca e tipo", perKg:"/kg", pricesEmpty:"Nenhum carretel tem preço ainda.", check:"Conferência de estoque", checkT:"Conferência de estoque", checkHint:"Estes carretéis não são pesados há muito tempo. Pese cada um com o suporte na balança ou confirme que o peso continua certo.", checkAgo:"pesado há {n} dias", checkNever:"nunca pesado", checkOk:"Continua certo", checkEmpty:"Todos os carretéis foram pesados nos últimos {days} dias.", report:"Relatório", reportT:"Relatório mensal", csv:"Baixar CSV", pdf:"PDF / imprimir", reportHint:"As impressões e os custos do mês para a sua contabilidade. PDF abre a janela de impressão: escolha Salvar como PDF.", reportTotal:"Total", dateL:"Data", gramsL:"Gramas", hoursH:"Horas", pausedHint:"Impressão pausada. O tempo restante fica parado até ela ser retomada.", failedHint:"A impressão falhou. Verifique a impressora.", printSuggest:"Para os gramas sem carretel é sugerido o carretel que está agora no slot. Confira antes de salvar.", fmEmpty:"Você controla seus carretéis no Bambu Handy ou no Bambu Studio? Importe-os do Filament Manager.", noSpoolG:"{g} g sem carretel · atribuir", pcL:"Cor do progresso", pcMode:{accent:"Cor de destaque (padrão)", fixed:"Uma cor", thresholds:"Conforme o progresso"}, colorL:"Cor", stepFrom:"Faixa {n}: a partir de %", stepColor:"Faixa {n}: cor", smooth:"Transição suave entre as cores", acL:"Moldura do carretel imprimindo", acMode:{accent:"Cor de destaque (padrão)", filament:"Cor do filamento", custom:"Cor própria"}, backup:"Backup", bkTitle:"Backup e restauração", bkHint:"Um backup contém todo o estoque: carretéis, marcas, materiais, modelos e, para cada impressora, os slots, as impressões e as estatísticas mensais. Toda noite um arquivo de backup também é salvo em {dir} (os 7 últimos são mantidos), e os backups do Home Assistant também incluem o estoque.", bkDownload:"Baixar backup", bkRestore:"Restaurar de um backup", bkFound:"Backup de {date}: {n} carretéis, {p} impressões.", bkWarn:"A restauração substitui o estoque atual. O estado atual é salvo antes, então você pode voltar.", bkGo:"Restaurar", bkDone:"{n} carretéis restaurados. O estado anterior foi salvo como {file}.", bkBad:"Este arquivo não é um backup desta integração.", markOrdered:"Marcar como pedido", ordered:"Pedido em {d}", kofi:"Apoie no Ko-fi", overview:"Resumo", stock:"Em estoque", lastPrint:"Última impressão", showMore:"Mostrar mais", showLess:"Mostrar menos", lowSpools:"Carretéis quase vazios", templates:"Modelos", fromTpl:"A partir de modelo", saveTpl:"Salvar como modelo", tplSaved:"Modelo salvo: {name}", tplName:"Nome do modelo", tplHint:"Um modelo guarda tudo de um carretel exceto a cor: marca, material, acabamento, peso líquido, preço e peso do carretel vazio. Salve-o nos detalhes do carretel e depois escolha-o em Adicionar carretel → A partir de modelo.", noTpl:"Ainda não há modelos. Abra um carretel e toque em Salvar como modelo.", byColor:"Cor", leftPct:"Restam {p} %", cg:{white:"Branco", grey:"Cinza", black:"Preto", beige:"Bege", brown:"Marrom", red:"Vermelho", orange:"Laranja", yellow:"Amarelo", green:"Verde", turquoise:"Turquesa", blue:"Azul", purple:"Roxo", pink:"Rosa"}, printHint:"Escolha o carretel que realmente imprimiu cada parte e corrija os gramas se precisar. Os carretéis recebem os gramas de volta ou os perdem.", edited:"editada", stats:"Estatísticas", allTime:"Todo o período", dried:"Secado", driedToday:"Hoje", dryDue:"Secar", daysAgo:"há {n} dias", humidity:"Umidade", noData:"Nenhuma impressão neste período", labels:"Etiquetas", labelsT:"Imprimir etiquetas", labelsHint:"Etiquetas com código QR para os carretéis marcados. Imprima em uma folha e recorte, ou uma a uma em uma impressora de etiquetas.", sheet:"Folha A4 (3 × 8)", roll:"Impressora de etiquetas (uma por etiqueta)", selAll:"Todos", selNone:"Nenhum", third:"Terceira cor", collapse:"Recolher", fmSimilar:"há um carretel parecido no estoque", fmLinkTo:"Vincular a um carretel existente", fmAsNew:"adicionar como carretel novo", camBtn:"Pela câmera", camHint:"Segure o carretel na luz do dia sem flash, preencha o círculo com filamento e toque em Capturar. Filamento brilhante, silk ou transparente é apenas aproximado.", camNoLive:"A câmera ao vivo precisa de HTTPS (por exemplo Nabu Casa). Tire uma foto em vez disso.", camCapture:"Capturar", camPhoto:"Tirar foto", camWhite:"Calibrar em papel branco", camReset:"Limpar calibração", camWhiteHint:"Aponte o círculo para um papel branco na mesma luz e toque em Capturar ou tire uma foto.", camWhiteDone:"Balanço de branco salvo. Agora capture o filamento.", camUse:"Usar esta cor", printersL:"Impressoras", groupBy:"Agrupar por", statWeek:"Semana", statMonth:"Mês", statYear:"Ano", costTotal:"Custo", grams:"Filamento usado", successRate:"Taxa de sucesso", failedN:"Falharam", cancelledN:"Canceladas", wasted:"Desperdiçado", wasteRow:"{g} desperdiçados", topPrints:"Impressões mais caras", weekNote:"O detalhamento semanal vem da lista de impressões.", cancelled:"Cancelada", resultP:"Resultado",
    byMat:"Material", byBrand:"Marca", byType:"Marca + tipo", allBrands:"Todas as marcas", noBrand:"Sem marca", fm:"Bambu Filament Manager", fmHint:"Carretéis do Filament Manager no Bambu Handy ou no Bambu Studio. Nada no seu estoque é sobrescrito: os carretéis que você já tem mantêm o peso. Marque o que deve ser adicionado.", fmNew:"Carretéis novos", fmSame:"Provavelmente já no estoque", fmSameHint:"Marque para adicioná-lo mesmo assim como outro carretel. Desmarcado, ele só é vinculado ao seu carretel.", fmLinked:"{n} carretéis já foram importados antes e são ignorados.", fmDiff:"Os pesos diferem, o seu peso é mantido", fmDone:"Adicionados {a}, vinculados {l}.",
    fmUndo:"Desfazer a última importação", fmUndone:"Removidos {r} carretéis, {k} mantidos porque foram usados nesse meio-tempo.", fmNothing:"Nada novo para importar.", label:"QR / NFC", labelHint:"Cole a etiqueta no carretel. Leia o código QR com o app Home Assistant ou grave a tag {id} em um adesivo NFC. Depois da leitura, o celular pergunta em qual slot o carretel foi colocado.", print:"Imprimir", copyTag:"Copiar tag", copied:"Copiado", printer:"Impressora", ams:"AMS e carretel externo", low:"Acabando", shelf:"Prateleira de carretéis", history:"Impressões", code:"Código do carretel", add:"Adicionar carretel", edit:"Editar", weigh:"Pesar",
    save:"Salvar", cancel:"Cancelar", del:"Excluir", archive:"Arquivar", close:"Fechar", search:"Buscar cor, marca, código…", none:"— nenhum carretel —", reports:"No AMS", unknown:"O AMS informa {t}, mas o slot não tem nenhum carretel do estoque.", changed:"O AMS informa uma cor diferente de {n}. O carretel foi trocado?", isIt:"É {n}?", addAms:"Carretel novo do AMS", empty:"Vazio", showEmpty:"vazios", gross:"Peso na balança (g)", tare:"Carretel vazio (g)", remember:"Lembrar para a marca", result:"Restante", revert:"Desfazer", reverted:"desfeita", unassigned:"sem slot", printing:"imprimindo", spools:"carretéis", value:"valor", noSpools:"Ainda não há carretéis. Adicione o primeiro.",
    confirmDel:"Excluir este carretel de vez?", estimate:"estimativa", scaleHint:"Coloque o carretel na balança e digite o peso. O filamento restante é calculado a partir do peso do carretel vazio.", byScale:"Pelo peso restam {r} ({g} − {t} carretel vazio)", cost:"custo da impressão", lastCost:"custo da última impressão", costMat:"filamento", costEnergy:"energia", measured:"medida", guessed:"carretel sem preço, foi usada a média", brands:"Marcas", newBrand:"+ Nova marca…", brandName:"Nome da marca", abbr:"Abreviação no código", abbrHint:"Adicionada ao código do carretel, por ex. A-BLA-{a}.", brandsHint:"Toque em uma marca para alterar a abreviação ou o peso do carretel vazio, ou digite uma nova marca.",
    exportCsv:"Exportar CSV", importCsv:"Importar CSV", importTitle:"Importar carretéis de CSV", importHint:"Um arquivo CSV com uma linha de cabeçalho: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Um arquivo de Exportar CSV serve como está. Células vazias deixam o valor como está.", importFound:"{n} carretéis no arquivo: {a} novos, {u} já no estoque.", updateExisting:"Atualizar carretéis que já estão no estoque", doImport:"Importar", importDone:"Adicionados {a}, atualizados {u}, ignorados {s}.", importRow:"Linha {r}: {e}", importNone:"Nenhum carretel encontrado no arquivo.",
    month:"Este mês", printsN:"impressões", tareSrc:{spool:"pesado para este carretel", brand:"pesado para a marca", web:"valor conhecido da marca (±10 g)", generic:"estimativa genérica"}, all:"Todos", slot:"Slot", nothing:"Nada impresso ainda.", ext:"Externo", hideExt:"Ocultar o carretel externo", shelfDisp:"Prateleira somente para exibição, sem botões nem filtros", st:{running:"Imprimindo", pause:"Pausada", prepare:"Preparando", slicing:"Fatiando", init:"Iniciando", finish:"Concluída", failed:"Falhou", idle:"Ociosa", offline:"Offline", unknown:"Desconhecido"}, left:"restante", doneAt:"pronta às", perJob:"gramas para a tarefa", needs:"ainda necessário", nozzle:"bico", bed:"mesa", target:"alvo", layer:"camada", notEnough:"Não é suficiente: faltam cerca de {g} g", camLive:"Câmera da impressora, abrir a visualização ao vivo", subSpool:"Outro carretel tem o suficiente: {spool}",
    feeds:"alimenta {s}", materials:"Materiais", newMaterial:"+ Novo material", matName:"Nome do material", codeStart:"Início do código", codeStartHint:"Os códigos deste material começam com {p}, por ex. {p}-BLA-BL", matsHint:"Materiais incluídos e materiais próprios. Clique em um material próprio para alterar o início do código.", removeMat:"Remover", grp:{basic:"Dia a dia", tech:"Engenharia (impressora fechada)", hot:"Alta temperatura", support:"Suporte", own:"Próprios", other:"Outros"}, need:{enclosure:"melhor em impressora fechada", hardened:"bico endurecido", dry:"secar antes de imprimir", hot:"precisa de impressora de alta temperatura"},
    scheme:"Esquema de cores", schemes:{default:"Home Assistant", bambu:"Bambu escuro", bambu_light:"Bambu claro"}, sectionsL:"Seções", cardTitle:"Título", bySlot:"Por slot · no carretel / ainda necessário", codePh:"Código do carretel, por ex. A-BLA-BL-2", codeHint:"Digite o código da etiqueta do carretel para encontrá-lo e colocá-lo em um slot.", notFound:"O carretel {c} não está no estoque.", newWithCode:"Adicionar novo carretel {c}", toSlot:"No slot", inSlot:"em {s}", allAbove:"Todas as cores estão acima de {g}.", spool1:"carretel", spoolsN:"carretéis", fromAms:"Carregar do AMS"},
  nl: {title:"Filament Organiser", chamber:"kamer", nozzleL:"linker nozzle", nozzleR:"rechter nozzle", speedL:"snelheid", fanL:"ventilator", lightL:"Printerverlichting", pauseP:"Pauzeren", resumeP:"Hervatten", stopP:"Stoppen", stopAsk:"De print stoppen? Daarna kan hij niet meer worden hervat.", stopYes:"Print stoppen", stopNo:"Doorgaan met printen", setT:"Instellen", lowerT:"Lager", higherT:"Hoger", spoolIn:"Spoel in het slot", spoolMore:"Spoeldetails", modelL:"Printerafbeelding", modelAuto:"Volgens de verbonden printer", stockT:"Voorraad", lookL:"Weergave", lookUser:"Zoals elke gebruiker kiest", lookNew:"Nieuw", lookClassic:"Klassiek", lookMenu:"Klassieke weergave", lookTry:"Probeer de nieuwe weergave", miniOpen:"Filament Organiser openen", gallery:"Galerij", galleryEmpty:"Afbeeldingen van modellen verschijnen hier vanaf je volgende print.", ready:"De printer is klaar", onSpool:"{g} op de spoel, {r} over na de print", lowOnly:"Alleen deze tonen", showAll:"Alles tonen", fnAll:"Alle functies", camera:"Camera", impExp:"Importeren en exporteren", modelPic:"Printvoorbeeld, {p} % klaar", grams_missing:"Grammen ontbreken", from_file:"Grammen uit een bestand lezen", plate:"Plaat", platesT:"Bouwplaten", plateHint:"Kies de plaat die nu in de printer zit. De printuren worden alleen bij die plaat opgeteld.", plateNow:"In de printer", plateAdd:"Plaat toevoegen", plateName:"Naam van de plaat", plateHours:"{h} u geprint", humT:"AMS-luchtvochtigheid", humHint:"Kies voor elke AMS een vochtigheidssensor en een grenswaarde. Je krijgt een melding als de luchtvochtigheid daarboven komt.", humSensor:"Sensor", humMax:"Grenswaarde (%)", humOwn:"Sensor van de AMS", humReset:"Herstellen", maint:"Onderhoud", maintT:"Printeronderhoud", maintHint:"De printuren worden opgeteld uit de hier vastgelegde prints. Als een taak aan de beurt is, krijg je een melding; tik op Gedaan als je het hebt gedaan.", maintKind:{plate:"Bouwplaat reinigen", lube:"Stangen en geleideschroeven smeren", nozzle:"Nozzle controleren of vervangen"}, maintDue:"Aan de beurt", maintLeft:"Nog {h} u", maintEvery:"Elke {h} u", maintLast:"Laatst gedaan: {d}", maintNever:"Nog niet gedaan", maintDone:"Gedaan", maintAdd:"Taak toevoegen", maintName:"Taaknaam", hoursL:"Printuren", remove:"Verwijderen", intervalH:"Interval (u)", projects:"Projecten", projectsT:"Projecten", projNew:"Nieuw project", projName:"Projectnaam", customer:"Klant", pieces:"Stuks", extraCost:"Overige kosten (verpakking, arbeid…)", margin:"Marge (%)", note:"Notitie", closedL:"Project afgesloten", activeProj:"Nieuwe prints gaan naar", noneL:"— geen —", projCost:"Filament en energie", projTotal:"Totale kosten", projPrice:"Verkoopprijs", projPiece:"Per stuk", projProfit:"Winst", projEmpty:"Nog geen projecten. Maak er een om prints te groeperen en te zien wat je moet rekenen.", project:"Project", projConfirm:"Tik nogmaals om te verwijderen", prices:"/kg", pricesT:"Prijs per kg", pricesHint:"Uit spoelprijzen en nettogewichten, inclusief lege spoelen die je eerder hebt gekocht.", byBrandType:"Per merk en type", perKg:"/kg", pricesEmpty:"Nog geen enkele spoel heeft een prijs.", check:"Voorraadcontrole", checkT:"Voorraadcontrole", checkHint:"Deze spoelen zijn al lang niet gewogen. Weeg elke spoel met de houder op de weegschaal, of bevestig dat het gewicht nog klopt.", checkAgo:"{n} dagen geleden gewogen", checkNever:"nooit gewogen", checkOk:"Klopt nog", checkEmpty:"Alle spoelen zijn de afgelopen {days} dagen gewogen.", report:"Rapport", reportT:"Maandrapport", csv:"CSV downloaden", pdf:"PDF / afdrukken", reportHint:"De prints en kosten van de maand voor je boekhouding. PDF opent het afdrukvenster: kies Opslaan als PDF.", reportTotal:"Totaal", dateL:"Datum", gramsL:"Gram", hoursH:"Uren", pausedHint:"Print gepauzeerd. De resterende tijd staat stil tot hij verdergaat.", failedHint:"Print mislukt. Controleer de printer.", printSuggest:"Voor grammen zonder spoel wordt de spoel voorgesteld die nu in het slot zit. Controleer die voor het opslaan.", fmEmpty:"Houdt u uw spoelen bij in Bambu Handy of Bambu Studio? Importeer ze uit de Filament Manager.", noSpoolG:"{g} g zonder spoel · toewijzen", pcL:"Kleur van de voortgang", pcMode:{accent:"Accentkleur (standaard)", fixed:"Eén kleur", thresholds:"Volgens voortgang"}, colorL:"Kleur", stepFrom:"Stap {n}: vanaf %", stepColor:"Stap {n}: kleur", smooth:"Vloeiende overgang tussen kleuren", acL:"Kader van de printende spoel", acMode:{accent:"Accentkleur (standaard)", filament:"Filamentkleur", custom:"Eigen kleur"}, backup:"Back-up", bkTitle:"Back-up en herstel", bkHint:"Een back-up bevat de hele voorraad: spoelen, merken, materialen, sjablonen en per printer de slots, prints en maandstatistieken. Elke nacht wordt ook een back-upbestand opgeslagen in {dir} (de laatste 7 blijven bewaard), en Home Assistant-back-ups bevatten de voorraad ook.", bkDownload:"Back-up downloaden", bkRestore:"Herstellen uit een back-up", bkFound:"Back-up van {date}: {n} spoelen, {p} prints.", bkWarn:"Herstellen vervangt de huidige voorraad. De huidige stand wordt eerst opgeslagen, dus je kunt terug.", bkGo:"Herstellen", bkDone:"{n} spoelen hersteld. De vorige stand is opgeslagen als {file}.", bkBad:"Dit bestand is geen back-up van deze integratie.", markOrdered:"Markeren als besteld", ordered:"Besteld {d}", kofi:"Steun op Ko-fi", overview:"Overzicht", stock:"Op voorraad", lastPrint:"Laatste print", showMore:"Meer tonen", showLess:"Minder tonen", lowSpools:"Bijna lege spoelen", templates:"Sjablonen", fromTpl:"Uit sjabloon", saveTpl:"Opslaan als sjabloon", tplSaved:"Sjabloon opgeslagen: {name}", tplName:"Naam van het sjabloon", tplHint:"Een sjabloon onthoudt alles van een spoel behalve de kleur: merk, materiaal, afwerking, nettogewicht, prijs en gewicht van de lege spoel. Sla het op in de spoeldetails en kies het daarna bij Spoel toevoegen → Uit sjabloon.", noTpl:"Nog geen sjablonen. Open een spoel en tik op Opslaan als sjabloon.", byColor:"Kleur", leftPct:"Nog {p} %", cg:{white:"Wit", grey:"Grijs", black:"Zwart", beige:"Beige", brown:"Bruin", red:"Rood", orange:"Oranje", yellow:"Geel", green:"Groen", turquoise:"Turquoise", blue:"Blauw", purple:"Paars", pink:"Roze"}, printHint:"Kies de spoel die elk deel echt heeft geprint en corrigeer zo nodig de grammen. De spoelen krijgen hun grammen terug of verliezen ze.", edited:"bewerkt", stats:"Statistieken", allTime:"Hele periode", dried:"Gedroogd", driedToday:"Vandaag", dryDue:"Drogen", daysAgo:"{n} dagen geleden", humidity:"Luchtvochtigheid", noData:"Geen prints in deze periode", labels:"Labels", labelsT:"Labels printen", labelsHint:"Labels met een QR-code voor de aangevinkte spoelen. Print ze op een vel en knip ze los, of één voor één op een labelprinter.", sheet:"A4-vel (3 × 8)", roll:"Labelprinter (één per label)", selAll:"Alle", selNone:"Geen", third:"Derde kleur", collapse:"Inklappen", fmSimilar:"er is een vergelijkbare spoel op voorraad", fmLinkTo:"Koppelen aan een bestaande spoel", fmAsNew:"toevoegen als nieuwe spoel", camBtn:"Met camera", camHint:"Houd de spoel in daglicht zonder flitser, vul de cirkel met filament en tik op Vastleggen. Glanzend, silk en transparant filament is maar bij benadering.", camNoLive:"De livecamera heeft HTTPS nodig (bijvoorbeeld Nabu Casa). Maak in plaats daarvan een foto.", camCapture:"Vastleggen", camPhoto:"Foto maken", camWhite:"Kalibreren op wit papier", camReset:"Kalibratie wissen", camWhiteHint:"Richt de cirkel in hetzelfde licht op wit papier en tik op Vastleggen of maak een foto.", camWhiteDone:"Witbalans opgeslagen. Leg nu het filament vast.", camUse:"Deze kleur gebruiken", printersL:"Printers", groupBy:"Groeperen op", statWeek:"Week", statMonth:"Maand", statYear:"Jaar", costTotal:"Kosten", grams:"Gebruikt filament", successRate:"Slagingspercentage", failedN:"Mislukt", cancelledN:"Geannuleerd", wasted:"Verspild", wasteRow:"{g} verspild", topPrints:"Duurste prints", weekNote:"De weekindeling komt uit de printlijst.", cancelled:"Geannuleerd", resultP:"Resultaat",
    byMat:"Materiaal", byBrand:"Merk", byType:"Merk + type", allBrands:"Alle merken", noBrand:"Geen merk", fm:"Bambu Filament Manager", fmHint:"Spoelen uit de Filament Manager in Bambu Handy of Bambu Studio. Niets in je voorraad wordt overschreven: spoelen die je al hebt, houden hun gewicht. Vink aan wat toegevoegd moet worden.", fmNew:"Nieuwe spoelen", fmSame:"Waarschijnlijk al op voorraad", fmSameHint:"Vink aan om hem toch als extra spoel toe te voegen. Niet aangevinkt wordt hij alleen aan je spoel gekoppeld.", fmLinked:"{n} spoelen zijn eerder geïmporteerd en worden overgeslagen.", fmDiff:"Gewichten verschillen, jouw gewicht blijft", fmDone:"{a} toegevoegd, {l} gekoppeld.",
    fmUndo:"Laatste import ongedaan maken", fmUndone:"{r} spoelen verwijderd, {k} behouden omdat ze intussen gebruikt zijn.", fmNothing:"Niets nieuws om te importeren.", label:"QR / NFC", labelHint:"Plak het label op de spoel. Scan de QR-code met de Home Assistant-app, of schrijf tag {id} op een NFC-sticker. Na het scannen vraagt je telefoon in welk slot de spoel is gegaan.", print:"Printen", copyTag:"Tag kopiëren", copied:"Gekopieerd", printer:"Printer", ams:"AMS en externe spoel", low:"Raakt op", shelf:"Spoelenplank", history:"Prints", code:"Spoelcode", add:"Spoel toevoegen", edit:"Bewerken", weigh:"Wegen", save:"Opslaan", cancel:"Annuleren",
    del:"Verwijderen", archive:"Archiveren", close:"Sluiten", search:"Zoek kleur, merk, code…", none:"— geen spoel —", reports:"In AMS", unknown:"De AMS meldt {t}, maar het slot heeft geen spoel uit de voorraad.", changed:"De AMS meldt een andere kleur dan {n}. Is de spoel gewisseld?", isIt:"Is het {n}?", addAms:"Nieuwe spoel uit AMS", empty:"Leeg", showEmpty:"lege", gross:"Gewicht op weegschaal (g)", tare:"Lege spoel (g)", remember:"Onthouden voor het merk", result:"Resterend", revert:"Terugdraaien", reverted:"teruggedraaid", unassigned:"zonder slot", printing:"print", spools:"spoelen", value:"waarde", noSpools:"Nog geen spoelen. Voeg de eerste toe.",
    confirmDel:"Deze spoel definitief verwijderen?", estimate:"schatting", scaleHint:"Zet de spoel op de weegschaal en typ het gewicht. Het resterende filament wordt berekend uit het gewicht van de lege spoel.", byScale:"Op gewicht {r} over ({g} − {t} lege spoel)", cost:"printkosten", lastCost:"kosten laatste print", costMat:"filament", costEnergy:"energie", measured:"gemeten", guessed:"spoel zonder prijs, gemiddelde gebruikt", brands:"Merken", newBrand:"+ Nieuw merk…", brandName:"Merknaam", abbr:"Afkorting in de code", abbrHint:"Toegevoegd aan de spoelcode, bijv. A-BLA-{a}.", brandsHint:"Tik op een merk om de afkorting of het gewicht van de lege spoel te wijzigen, of typ een nieuw merk.",
    exportCsv:"CSV exporteren", importCsv:"CSV importeren", importTitle:"Spoelen importeren uit CSV", importHint:"Een CSV-bestand met een kopregel: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Een bestand uit CSV exporteren past zoals het is. Lege cellen laten de waarde ongewijzigd.", importFound:"{n} spoelen in het bestand: {a} nieuw, {u} al op voorraad.", updateExisting:"Spoelen bijwerken die al op voorraad zijn", doImport:"Importeren", importDone:"{a} toegevoegd, {u} bijgewerkt, {s} overgeslagen.", importRow:"Regel {r}: {e}", importNone:"Geen spoelen gevonden in het bestand.",
    month:"Deze maand", printsN:"prints", tareSrc:{spool:"gewogen voor deze spoel", brand:"gewogen voor het merk", web:"bekende waarde voor het merk (±10 g)", generic:"algemene schatting"}, all:"Alle", slot:"Slot", nothing:"Nog niets geprint.", ext:"Extern", hideExt:"Externe spoel verbergen", shelfDisp:"Plank alleen ter weergave, zonder knoppen en filters", st:{running:"Bezig met printen", pause:"Gepauzeerd", prepare:"Voorbereiden", slicing:"Slicen", init:"Starten", finish:"Klaar", failed:"Mislukt", idle:"Inactief", offline:"Offline", unknown:"Onbekend"}, left:"resterend", doneAt:"klaar om", perJob:"grammen voor de taak", needs:"nog nodig", nozzle:"nozzle", bed:"bed", target:"doel", layer:"laag", notEnough:"Niet genoeg: ongeveer {g} g tekort", camLive:"Printercamera, livebeeld openen", subSpool:"Een andere spoel heeft genoeg: {spool}",
    feeds:"voedt {s}", materials:"Materialen", newMaterial:"+ Nieuw materiaal", matName:"Naam van het materiaal", codeStart:"Codebegin", codeStartHint:"Codes van dit materiaal beginnen met {p}, bijv. {p}-BLA-BL", matsHint:"Ingebouwde materialen en eigen materialen. Klik op een eigen materiaal om het begin van de code te wijzigen.", removeMat:"Verwijderen", grp:{basic:"Dagelijks", tech:"Technisch (gesloten printer)", hot:"Hoge temperatuur", support:"Support", own:"Eigen", other:"Overig"}, need:{enclosure:"best in een gesloten printer", hardened:"geharde nozzle", dry:"drogen voor het printen", hot:"vereist een hogetemperatuurprinter"},
    scheme:"Kleurenschema", schemes:{default:"Home Assistant", bambu:"Bambu donker", bambu_light:"Bambu licht"}, sectionsL:"Secties", cardTitle:"Titel", bySlot:"Per slot · op spoel / nog nodig", codePh:"Spoelcode, bijv. A-BLA-BL-2", codeHint:"Typ de code van het spoellabel om de spoel te vinden en in een slot te zetten.", notFound:"Spoel {c} is niet op voorraad.", newWithCode:"Nieuwe spoel {c} toevoegen", toSlot:"In slot", inSlot:"in {s}", allAbove:"Alle kleuren liggen boven {g}.", spool1:"spoel", spoolsN:"spoelen", fromAms:"Laden uit AMS"},
  sv: {title:"Filament Organiser", chamber:"kammare", nozzleL:"vänster munstycke", nozzleR:"höger munstycke", speedL:"hastighet", fanL:"fläkt", lightL:"Skrivarens belysning", pauseP:"Pausa", resumeP:"Fortsätt", stopP:"Stoppa", stopAsk:"Stoppa utskriften? Den kan inte återupptas efteråt.", stopYes:"Stoppa utskriften", stopNo:"Fortsätt skriva ut", setT:"Ställ in", lowerT:"Sänk", higherT:"Höj", spoolIn:"Spole i facket", spoolMore:"Spoldetaljer", modelL:"Skrivarbild", modelAuto:"Efter den anslutna skrivaren", stockT:"Lager", lookL:"Utseende", lookUser:"Som varje användare väljer", lookNew:"Nytt", lookClassic:"Klassiskt", lookMenu:"Klassiskt utseende", lookTry:"Testa det nya utseendet", miniOpen:"Öppna Filament Organiser", gallery:"Galleri", galleryEmpty:"Bilder på modellerna visas här från och med nästa utskrift.", ready:"Skrivaren är redo", onSpool:"{g} på spolen, {r} kvar efter utskriften", lowOnly:"Visa bara dessa", showAll:"Visa alla", fnAll:"Alla funktioner", camera:"Kamera", impExp:"Import och export", modelPic:"Förhandsvisning av utskriften, {p} % klart", grams_missing:"Gram saknas", from_file:"Läs gram från en fil", plate:"Platta", platesT:"Byggplattor", plateHint:"Välj plattan som sitter i skrivaren nu. Utskriftstimmarna läggs bara till på den plattan.", plateNow:"I skrivaren", plateAdd:"Lägg till en platta", plateName:"Plattans namn", plateHours:"{h} h utskrivet", humT:"AMS-luftfuktighet", humHint:"Välj en fuktsensor och ett gränsvärde för varje AMS. Du får en avisering när luftfuktigheten är över gränsvärdet.", humSensor:"Sensor", humMax:"Gränsvärde (%)", humOwn:"AMS-enhetens sensor", humReset:"Återställ", maint:"Underhåll", maintT:"Skrivarunderhåll", maintHint:"Utskriftstimmarna räknas ihop från utskrifterna som registrerats här. När en uppgift är aktuell får du en avisering; tryck på Klart när du har gjort den.", maintKind:{plate:"Rengör byggplattan", lube:"Smörj stängerna och gängstängerna", nozzle:"Kontrollera eller byt nozzeln"}, maintDue:"Aktuell", maintLeft:"{h} h kvar", maintEvery:"Var {h} h", maintLast:"Senast utfört {d}", maintNever:"Inte utfört ännu", maintDone:"Klart", maintAdd:"Lägg till en uppgift", maintName:"Uppgiftens namn", hoursL:"Utskriftstimmar", remove:"Ta bort", intervalH:"Intervall (h)", projects:"Projekt", projectsT:"Projekt", projNew:"Nytt projekt", projName:"Projektnamn", customer:"Kund", pieces:"Antal", extraCost:"Övriga kostnader (förpackning, arbete…)", margin:"Marginal (%)", note:"Anteckning", closedL:"Projektet är avslutat", activeProj:"Nya utskrifter går till", noneL:"— ingen —", projCost:"Filament och energi", projTotal:"Total kostnad", projPrice:"Försäljningspris", projPiece:"Per del", projProfit:"Vinst", projEmpty:"Inga projekt än. Skapa ett för att gruppera utskrifter och se vad du bör ta betalt.", project:"Projekt", projConfirm:"Tryck igen för att ta bort", prices:"/kg", pricesT:"Pris per kg", pricesHint:"Från spolpriser och nettovikter, inklusive tomma spolar som du köpt tidigare.", byBrandType:"Efter märke och typ", perKg:"/kg", pricesEmpty:"Ingen spole har något pris än.", check:"Lagerkontroll", checkT:"Lagerkontroll", checkHint:"De här spolarna har inte vägts på länge. Väg varje spole med hållaren på vågen eller bekräfta att vikten fortfarande stämmer.", checkAgo:"vägd för {n} dagar sedan", checkNever:"aldrig vägd", checkOk:"Stämmer fortfarande", checkEmpty:"Alla spolar har vägts under de senaste {days} dagarna.", report:"Rapport", reportT:"Månadsrapport", csv:"Ladda ner CSV", pdf:"PDF / skriv ut", reportHint:"Månadens utskrifter och kostnader för din bokföring. PDF öppnar utskriftsfönstret: välj Spara som PDF.", reportTotal:"Totalt", dateL:"Datum", gramsL:"Gram", hoursH:"Timmar", pausedHint:"Utskriften är pausad. Återstående tid står still tills den fortsätter.", failedHint:"Utskriften misslyckades. Kontrollera skrivaren.", printSuggest:"För gram utan spole föreslås spolen som nu sitter i facket. Kontrollera den innan du sparar.", fmEmpty:"Har du dina spolar i Bambu Handy eller Bambu Studio? Importera dem från Filament Manager.", noSpoolG:"{g} g utan spole · tilldela", pcL:"Färg på förloppet", pcMode:{accent:"Accentfärg (standard)", fixed:"En färg", thresholds:"Efter förlopp"}, colorL:"Färg", stepFrom:"Steg {n}: från %", stepColor:"Steg {n}: färg", smooth:"Mjuk övergång mellan färgerna", acL:"Ram runt spolen som skriver ut", acMode:{accent:"Accentfärg (standard)", filament:"Filamentets färg", custom:"Egen färg"}, backup:"Säkerhetskopia", bkTitle:"Säkerhetskopiera och återställ", bkHint:"En säkerhetskopia innehåller hela lagret: spolar, märken, material, mallar och för varje skrivare platserna, utskrifterna och månadsstatistiken. Varje natt sparas också en säkerhetskopia i {dir} (de senaste 7 behålls), och Home Assistants säkerhetskopior innehåller också lagret.", bkDownload:"Ladda ner säkerhetskopia", bkRestore:"Återställ från en säkerhetskopia", bkFound:"Säkerhetskopia från {date}: {n} spolar, {p} utskrifter.", bkWarn:"Återställningen ersätter det nuvarande lagret. Det nuvarande läget sparas först, så du kan gå tillbaka.", bkGo:"Återställ", bkDone:"{n} spolar återställda. Det tidigare läget sparades som {file}.", bkBad:"Den här filen är ingen säkerhetskopia av den här integrationen.", markOrdered:"Markera som beställd", ordered:"Beställd {d}", kofi:"Stöd på Ko-fi", overview:"Översikt", stock:"I lager", lastPrint:"Senaste utskrift", showMore:"Visa fler", showLess:"Visa färre", lowSpools:"Nästan tomma spolar", templates:"Mallar", fromTpl:"Från mall", saveTpl:"Spara som mall", tplSaved:"Mallen sparad: {name}", tplName:"Mallens namn", tplHint:"En mall minns allt om en spole utom färgen: märke, material, yta, nettovikt, pris och vikt för tom spole. Spara den i spolens detaljer och välj den sedan under Lägg till spole → Från mall.", noTpl:"Inga mallar ännu. Öppna en spole och tryck på Spara som mall.", byColor:"Färg", leftPct:"{p} % kvar", cg:{white:"Vit", grey:"Grå", black:"Svart", beige:"Beige", brown:"Brun", red:"Röd", orange:"Orange", yellow:"Gul", green:"Grön", turquoise:"Turkos", blue:"Blå", purple:"Lila", pink:"Rosa"}, printHint:"Välj spolen som verkligen skrev ut varje del och rätta grammen vid behov. Spolarna får tillbaka sina gram eller förlorar dem.", edited:"redigerad", stats:"Statistik", allTime:"Hela perioden", dried:"Torkad", driedToday:"I dag", dryDue:"Torka", daysAgo:"för {n} dagar sedan", humidity:"Luftfuktighet", noData:"Inga utskrifter under den här perioden", labels:"Etiketter", labelsT:"Skriv ut etiketter", labelsHint:"Etiketter med QR-kod för de markerade spolarna. Skriv ut dem på ett ark och klipp isär, eller en i taget på en etikettskrivare.", sheet:"A4-ark (3 × 8)", roll:"Etikettskrivare (en per etikett)", selAll:"Alla", selNone:"Inga", third:"Tredje färg", collapse:"Fäll ihop", fmSimilar:"en liknande spole finns i lager", fmLinkTo:"Koppla till en befintlig spole", fmAsNew:"lägg till som ny spole", camBtn:"Från kameran", camHint:"Håll spolen i dagsljus utan blixt, fyll cirkeln med filament och tryck på Fånga. Blankt, silk och genomskinligt filament blir bara ungefärligt.", camNoLive:"Livekameran kräver HTTPS (till exempel Nabu Casa). Ta ett foto i stället.", camCapture:"Fånga", camPhoto:"Ta ett foto", camWhite:"Kalibrera mot vitt papper", camReset:"Återställ kalibrering", camWhiteHint:"Rikta cirkeln mot vitt papper i samma ljus och tryck på Fånga eller ta ett foto.", camWhiteDone:"Vitbalansen är sparad. Fånga nu filamentet.", camUse:"Använd den här färgen", printersL:"Skrivare", groupBy:"Gruppera efter", statWeek:"Vecka", statMonth:"Månad", statYear:"År", costTotal:"Kostnad", grams:"Använt filament", successRate:"Andel lyckade", failedN:"Misslyckade", cancelledN:"Avbrutna", wasted:"Bortslösat", wasteRow:"{g} bortslösat", topPrints:"Dyraste utskrifterna", weekNote:"Veckofördelningen kommer från utskriftslistan.", cancelled:"Avbruten", resultP:"Resultat",
    byMat:"Material", byBrand:"Märke", byType:"Märke + typ", allBrands:"Alla märken", noBrand:"Inget märke", fm:"Bambu Filament Manager", fmHint:"Spolar från Filament Manager i Bambu Handy eller Bambu Studio. Ingenting i ditt lager skrivs över: spolar du redan har behåller sin vikt. Markera det som ska läggas till.", fmNew:"Nya spolar", fmSame:"Finns troligen redan i lager", fmSameHint:"Markera för att ändå lägga till den som en till spole. Omarkerad kopplas den bara till din spole.", fmLinked:"{n} spolar har importerats tidigare och hoppas över.", fmDiff:"Vikterna skiljer sig, din vikt behålls", fmDone:"{a} tillagda, {l} kopplade.", fmUndo:"Ångra senaste import",
    fmUndone:"{r} spolar borttagna, {k} behölls eftersom de har använts under tiden.", fmNothing:"Inget nytt att importera.", label:"QR / NFC", labelHint:"Sätt etiketten på spolen. Skanna QR-koden med Home Assistant-appen, eller skriv taggen {id} till en NFC-dekal. Efter skanningen frågar telefonen vilket fack spolen hamnade i.", print:"Skriv ut", copyTag:"Kopiera tagg", copied:"Kopierad", printer:"Skrivare", ams:"AMS och extern spole", low:"Tar snart slut", shelf:"Spolhylla", history:"Utskrifter", code:"Spolkod", add:"Lägg till spole", edit:"Redigera", weigh:"Väg", save:"Spara", cancel:"Avbryt", del:"Radera", archive:"Arkivera", close:"Stäng",
    search:"Sök färg, märke, kod…", none:"— ingen spole —", reports:"I AMS", unknown:"AMS rapporterar {t}, men facket har ingen spole från lagret.", changed:"AMS rapporterar en annan färg än {n}. Har spolen bytts?", isIt:"Är det {n}?", addAms:"Ny spole från AMS", empty:"Tom", showEmpty:"tomma", gross:"Vikt på våg (g)", tare:"Tom spole (g)", remember:"Kom ihåg för märket", result:"Kvar", revert:"Ångra", reverted:"ångrad", unassigned:"utan fack", printing:"skriver ut", spools:"spolar", value:"värde", noSpools:"Inga spolar än. Lägg till den första.", confirmDel:"Radera den här spolen för gott?", estimate:"uppskattning", scaleHint:"Lägg spolen på vågen och skriv in vikten. Kvarvarande filament räknas ut från den tomma spolens vikt.",
    byScale:"Enligt vikt {r} kvar ({g} − {t} tom spole)", cost:"utskriftskostnad", lastCost:"kostnad senaste utskrift", costMat:"filament", costEnergy:"energi", measured:"uppmätt", guessed:"spole utan pris, snittpris användes", brands:"Märken", newBrand:"+ Nytt märke…", brandName:"Märkesnamn", abbr:"Förkortning i koden", abbrHint:"Läggs till i spolkoden, t.ex. A-BLA-{a}.", brandsHint:"Tryck på ett märke för att ändra dess förkortning eller vikt för tom spole, eller skriv ett nytt märke.", exportCsv:"Exportera CSV", importCsv:"Importera CSV", importTitle:"Importera spolar från CSV", importHint:"En CSV-fil med en rubrikrad: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. En fil från Exportera CSV passar som den är. Tomma celler lämnar värdet som det är.",
    importFound:"{n} spolar i filen: {a} nya, {u} finns redan i lager.", updateExisting:"Uppdatera spolar som redan finns i lager", doImport:"Importera", importDone:"{a} tillagda, {u} uppdaterade, {s} överhoppade.", importRow:"Rad {r}: {e}", importNone:"Inga spolar hittades i filen.", month:"Den här månaden", printsN:"utskrifter", tareSrc:{spool:"vägd för den här spolen", brand:"vägd för märket", web:"känt värde för märket (±10 g)", generic:"allmän uppskattning"}, all:"Alla", slot:"Fack", nothing:"Inget utskrivet än.", ext:"Extern", hideExt:"Dölj den externa spolen", shelfDisp:"Hylla endast för visning, utan knappar och filter", st:{running:"Skriver ut", pause:"Pausad", prepare:"Förbereder", slicing:"Slicar", init:"Startar", finish:"Klar", failed:"Misslyckades", idle:"Inaktiv", offline:"Offline", unknown:"Okänd"},
    left:"kvar", doneAt:"klar kl.", perJob:"gram för jobbet", needs:"behövs ännu", nozzle:"munstycke", bed:"bädd", target:"mål", layer:"lager", notEnough:"Räcker inte: cirka {g} g saknas", camLive:"Skrivarkamera, öppna livebilden", subSpool:"En annan spole räcker: {spool}", feeds:"matar {s}", materials:"Material", newMaterial:"+ Nytt material", matName:"Materialnamn", codeStart:"Kodbörjan", codeStartHint:"Koder för det här materialet börjar med {p}, t.ex. {p}-BLA-BL", matsHint:"Inbyggda material och egna material. Klicka på ett eget material för att ändra början på dess kod.", removeMat:"Ta bort", grp:{basic:"Vardag", tech:"Teknik (sluten skrivare)", hot:"Hög temperatur", support:"Support", own:"Egna", other:"Övrigt"},
    need:{enclosure:"bäst i en sluten skrivare", hardened:"härdat munstycke", dry:"torka före utskrift", hot:"kräver en högtemperaturskrivare"}, scheme:"Färgschema", schemes:{default:"Home Assistant", bambu:"Bambu mörkt", bambu_light:"Bambu ljust"}, sectionsL:"Sektioner", cardTitle:"Rubrik", bySlot:"Per fack · på spolen / behövs ännu", codePh:"Spolkod, t.ex. A-BLA-BL-2", codeHint:"Skriv koden från spolens etikett för att hitta den och sätta den i ett fack.", notFound:"Spolen {c} finns inte i lager.", newWithCode:"Lägg till ny spole {c}", toSlot:"Till fack", inSlot:"i {s}", allAbove:"Alla färger ligger över {g}.", spool1:"spole",
    spoolsN:"spolar", fromAms:"Hämta från AMS"},
  da: {title:"Filament Organiser", chamber:"kammer", nozzleL:"venstre dyse", nozzleR:"højre dyse", speedL:"hastighed", fanL:"blæser", lightL:"Printerens lys", pauseP:"Pause", resumeP:"Fortsæt", stopP:"Stop", stopAsk:"Stop printet? Det kan ikke genoptages bagefter.", stopYes:"Stop printet", stopNo:"Fortsæt med at printe", setT:"Indstil", lowerT:"Sænk", higherT:"Hæv", spoolIn:"Spole i pladsen", spoolMore:"Spoledetaljer", modelL:"Printerbillede", modelAuto:"Efter den tilsluttede printer", stockT:"Lager", lookL:"Udseende", lookUser:"Som hver bruger vælger", lookNew:"Nyt", lookClassic:"Klassisk", lookMenu:"Klassisk udseende", lookTry:"Prøv det nye udseende", miniOpen:"Åbn Filament Organiser", gallery:"Galleri", galleryEmpty:"Billeder af modellerne vises her fra og med dit næste print.", ready:"Printeren er klar", onSpool:"{g} på spolen, {r} tilbage efter printet", lowOnly:"Vis kun disse", showAll:"Vis alle", fnAll:"Alle funktioner", camera:"Kamera", impExp:"Import og eksport", modelPic:"Forhåndsvisning af print, {p} % færdig", grams_missing:"Gram mangler", from_file:"Læs gram fra en fil", plate:"Plade", platesT:"Byggeplader", plateHint:"Vælg den plade, der sidder i printeren nu. Printtimerne lægges kun til den plade.", plateNow:"I printeren", plateAdd:"Tilføj en plade", plateName:"Pladens navn", plateHours:"{h} t printet", humT:"AMS-luftfugtighed", humHint:"Vælg en fugtsensor og en grænse for hver AMS. Du får en notifikation, når luftfugtigheden er over grænsen.", humSensor:"Sensor", humMax:"Grænse (%)", humOwn:"AMS-enhedens sensor", humReset:"Nulstil", maint:"Vedligeholdelse", maintT:"Vedligeholdelse af printer", maintHint:"Printtimer lægges sammen fra de prints, der er registreret her. Når en opgave forfalder, får du en notifikation. Tryk på Udført, når du har gjort det.", maintKind:{plate:"Rens byggepladen", lube:"Smør stængerne og trapezspindlerne", nozzle:"Tjek eller udskift dysen"}, maintDue:"Forfalder", maintLeft:"{h} t tilbage", maintEvery:"Hver {h} t", maintLast:"Sidst udført {d}", maintNever:"Ikke udført endnu", maintDone:"Udført", maintAdd:"Tilføj en opgave", maintName:"Opgavens navn", hoursL:"Printtimer", remove:"Fjern", intervalH:"Interval (t)", projects:"Projekter", projectsT:"Projekter", projNew:"Nyt projekt", projName:"Projektets navn", customer:"Kunde", pieces:"Stk.", extraCost:"Andre omkostninger (emballage, arbejdsløn…)", margin:"Avance (%)", note:"Note", closedL:"Projekt afsluttet", activeProj:"Nye prints kommer til", noneL:"— ingen —", projCost:"Filament og strøm", projTotal:"Samlede omkostninger", projPrice:"Salgspris", projPiece:"Pr. stk.", projProfit:"Overskud", projEmpty:"Ingen projekter endnu. Opret et for at samle prints og se, hvad du skal tage.", project:"Projekt", projConfirm:"Tryk igen for at fjerne", prices:"/kg", pricesT:"Pris pr. kg", pricesHint:"Ud fra spolepriser og nettovægt, også tomme spoler, du har købt tidligere.", byBrandType:"Efter mærke og type", perKg:"/kg", pricesEmpty:"Ingen spole har en pris endnu.", check:"Lagertjek", checkT:"Lagertjek", checkHint:"Disse spoler er ikke vejet i lang tid. Vej hver enkelt med spolen på vægten, eller bekræft, at vægten stadig stemmer.", checkAgo:"vejet for {n} dage siden", checkNever:"aldrig vejet", checkOk:"Stemmer stadig", checkEmpty:"Alle spoler er vejet inden for de seneste {days} dage.", report:"Rapport", reportT:"Månedsrapport", csv:"Download CSV", pdf:"PDF / udskriv", reportHint:"Månedens prints og omkostninger til din bogføring. PDF åbner udskriftsvinduet: vælg Gem som PDF.", reportTotal:"I alt", dateL:"Dato", gramsL:"Gram", hoursH:"Timer", pausedHint:"Printet er sat på pause. Den resterende tid står stille, til det fortsætter.", failedHint:"Printet mislykkedes. Tjek printeren.", printSuggest:"Til gram uden spole foreslås den spole, der nu er på pladsen. Tjek den, før du gemmer.", fmEmpty:"Har du dine spoler i Bambu Handy eller Bambu Studio? Importér dem fra Filament Manager.", noSpoolG:"{g} g uden spole · tildel", pcL:"Farve på fremskridt", pcMode:{accent:"Accentfarve (standard)", fixed:"Én farve", thresholds:"Efter fremskridt"}, colorL:"Farve", stepFrom:"Trin {n}: fra %", stepColor:"Trin {n}: farve", smooth:"Blød overgang mellem farverne", acL:"Ramme om spolen, der printer", acMode:{accent:"Accentfarve (standard)", filament:"Filamentets farve", custom:"Egen farve"}, backup:"Sikkerhedskopi", bkTitle:"Sikkerhedskopi og gendannelse", bkHint:"En sikkerhedskopi indeholder hele lageret: spoler, mærker, materialer, skabeloner og for hver printer pladserne, printene og månedsstatistikken. Hver nat gemmes der også en sikkerhedskopi i {dir} (de seneste 7 beholdes), og Home Assistants sikkerhedskopier indeholder også lageret.", bkDownload:"Download sikkerhedskopi", bkRestore:"Gendan fra en sikkerhedskopi", bkFound:"Sikkerhedskopi fra {date}: {n} spoler, {p} print.", bkWarn:"Gendannelsen erstatter det nuværende lager. Den nuværende tilstand gemmes først, så du kan gå tilbage.", bkGo:"Gendan", bkDone:"{n} spoler gendannet. Den tidligere tilstand blev gemt som {file}.", bkBad:"Denne fil er ikke en sikkerhedskopi af denne integration.", markOrdered:"Markér som bestilt", ordered:"Bestilt {d}", kofi:"Støt på Ko-fi", overview:"Oversigt", stock:"På lager", lastPrint:"Seneste print", showMore:"Vis flere", showLess:"Vis færre", lowSpools:"Næsten tomme spoler", templates:"Skabeloner", fromTpl:"Fra skabelon", saveTpl:"Gem som skabelon", tplSaved:"Skabelon gemt: {name}", tplName:"Skabelonens navn", tplHint:"En skabelon husker alt ved en spole undtagen farven: mærke, materiale, overflade, nettovægt, pris og vægt af tom spole. Gem den i spolens detaljer, og vælg den derefter under Tilføj spole → Fra skabelon.", noTpl:"Ingen skabeloner endnu. Åbn en spole, og tryk på Gem som skabelon.", byColor:"Farve", leftPct:"{p} % tilbage", cg:{white:"Hvid", grey:"Grå", black:"Sort", beige:"Beige", brown:"Brun", red:"Rød", orange:"Orange", yellow:"Gul", green:"Grøn", turquoise:"Turkis", blue:"Blå", purple:"Lilla", pink:"Rosa"}, printHint:"Vælg den spole, der faktisk printede hver del, og ret grammene om nødvendigt. Spolerne får deres gram tilbage eller mister dem.", edited:"redigeret", stats:"Statistik", allTime:"Hele perioden", dried:"Tørret", driedToday:"I dag", dryDue:"Skal tørres", daysAgo:"for {n} dage siden", humidity:"Luftfugtighed", noData:"Ingen print i denne periode", labels:"Etiketter", labelsT:"Udskriv etiketter", labelsHint:"Etiketter med QR-kode til de markerede spoler. Udskriv dem på et ark og klip dem fra hinanden, eller én ad gangen på en etiketprinter.", sheet:"A4-ark (3 × 8)", roll:"Etiketprinter (én pr. etiket)", selAll:"Alle", selNone:"Ingen", third:"Tredje farve", collapse:"Fold sammen", fmSimilar:"en lignende spole er på lager", fmLinkTo:"Knyt til en eksisterende spole", fmAsNew:"tilføj som ny spole", camBtn:"Fra kameraet", camHint:"Hold spolen i dagslys uden blitz, fyld cirklen med filament og tryk på Optag. Blankt, silk og gennemsigtigt filament er kun omtrentligt.", camNoLive:"Live-kameraet kræver HTTPS (for eksempel Nabu Casa). Tag et billede i stedet.", camCapture:"Optag", camPhoto:"Tag et billede", camWhite:"Kalibrer på hvidt papir", camReset:"Nulstil kalibrering", camWhiteHint:"Ret cirklen mod hvidt papir i samme lys og tryk på Optag eller tag et billede.", camWhiteDone:"Hvidbalance gemt. Optag nu filamentet.", camUse:"Brug denne farve", printersL:"Printere", groupBy:"Gruppér efter", statWeek:"Uge", statMonth:"Måned", statYear:"År", costTotal:"Pris", grams:"Brugt filament", successRate:"Succesrate", failedN:"Mislykkede", cancelledN:"Annullerede", wasted:"Spildt", wasteRow:"{g} spildt", topPrints:"Dyreste print", weekNote:"Ugeopdelingen kommer fra printlisten.", cancelled:"Annulleret", resultP:"Resultat",
    byMat:"Materiale", byBrand:"Mærke", byType:"Mærke + type", allBrands:"Alle mærker", noBrand:"Intet mærke", fm:"Bambu Filament Manager", fmHint:"Spoler fra Filament Manager i Bambu Handy eller Bambu Studio. Intet på dit lager overskrives: spoler, du allerede har, beholder deres vægt. Markér det, der skal tilføjes.", fmNew:"Nye spoler", fmSame:"Sandsynligvis allerede på lager", fmSameHint:"Markér for alligevel at tilføje den som en ekstra spole. Umarkeret forbindes den kun med din spole.", fmLinked:"{n} spoler er importeret før og springes over.", fmDiff:"Vægtene er forskellige, din vægt beholdes", fmDone:"{a} tilføjet, {l} forbundet.", fmUndo:"Fortryd seneste import",
    fmUndone:"{r} spoler fjernet, {k} beholdt, fordi de er brugt i mellemtiden.", fmNothing:"Intet nyt at importere.", label:"QR / NFC", labelHint:"Sæt etiketten på spolen. Scan QR-koden med Home Assistant-appen, eller skriv tagget {id} til et NFC-mærke. Efter scanningen spørger telefonen, hvilken plads spolen kom på.", print:"Udskriv", copyTag:"Kopiér tag", copied:"Kopieret", printer:"Printer", ams:"AMS og ekstern spole", low:"Ved at slippe op", shelf:"Spolehylde", history:"Print", code:"Spolekode", add:"Tilføj spole", edit:"Redigér", weigh:"Vej", save:"Gem", cancel:"Annuller", del:"Slet", archive:"Arkivér", close:"Luk", search:"Søg farve, mærke, kode…",
    none:"— ingen spole —", reports:"I AMS", unknown:"AMS melder {t}, men pladsen har ingen spole fra lageret.", changed:"AMS melder en anden farve end {n}. Er spolen skiftet?", isIt:"Er det {n}?", addAms:"Ny spole fra AMS", empty:"Tom", showEmpty:"tomme", gross:"Vægt på vægten (g)", tare:"Tom spole (g)", remember:"Husk for mærket", result:"Tilbage", revert:"Fortryd", reverted:"fortrudt", unassigned:"uden plads", printing:"printer", spools:"spoler", value:"værdi", noSpools:"Ingen spoler endnu. Tilføj den første.", confirmDel:"Slet denne spole for altid?", estimate:"skøn", scaleHint:"Læg spolen på vægten og skriv vægten. Det resterende filament beregnes ud fra den tomme spoles vægt.",
    byScale:"Efter vægt {r} tilbage ({g} − {t} tom spole)", cost:"printpris", lastCost:"pris for seneste print", costMat:"filament", costEnergy:"energi", measured:"målt", guessed:"spole uden pris, gennemsnit brugt", brands:"Mærker", newBrand:"+ Nyt mærke…", brandName:"Mærkenavn", abbr:"Forkortelse i koden", abbrHint:"Tilføjes til spolekoden, f.eks. A-BLA-{a}.", brandsHint:"Tryk på et mærke for at ændre dets forkortelse eller vægt for tom spole, eller skriv et nyt mærke.", exportCsv:"Eksportér CSV", importCsv:"Importér CSV", importTitle:"Importér spoler fra CSV", importHint:"En CSV-fil med en overskriftslinje: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. En fil fra Eksportér CSV passer, som den er. Tomme celler lader værdien være, som den er.",
    importFound:"{n} spoler i filen: {a} nye, {u} allerede på lager.", updateExisting:"Opdater spoler, der allerede er på lager", doImport:"Importér", importDone:"{a} tilføjet, {u} opdateret, {s} sprunget over.", importRow:"Række {r}: {e}", importNone:"Ingen spoler fundet i filen.", month:"Denne måned", printsN:"print", tareSrc:{spool:"vejet for denne spole", brand:"vejet for mærket", web:"kendt værdi for mærket (±10 g)", generic:"generelt skøn"}, all:"Alle", slot:"Plads", nothing:"Intet printet endnu.", ext:"Ekstern", hideExt:"Skjul den eksterne spole", shelfDisp:"Hylde kun til visning, uden knapper og filtre", st:{running:"Printer", pause:"På pause", prepare:"Forbereder", slicing:"Slicer", init:"Starter", finish:"Færdig", failed:"Mislykkedes", idle:"Inaktiv", offline:"Offline", unknown:"Ukendt"},
    left:"tilbage", doneAt:"færdig kl.", perJob:"gram til opgaven", needs:"mangler stadig", nozzle:"dyse", bed:"plade", target:"mål", layer:"lag", notEnough:"Ikke nok: ca. {g} g mangler", camLive:"Printerkamera, åbn livevisningen", subSpool:"En anden spole har nok: {spool}", feeds:"fører {s}", materials:"Materialer", newMaterial:"+ Nyt materiale", matName:"Materialets navn", codeStart:"Kodestart", codeStartHint:"Koder for dette materiale starter med {p}, f.eks. {p}-BLA-BL", matsHint:"Indbyggede materialer og egne materialer. Klik på et eget materiale for at ændre starten på dets kode.", removeMat:"Fjern", grp:{basic:"Hverdag", tech:"Teknisk (lukket printer)", hot:"Høj temperatur", support:"Support", own:"Egne", other:"Andet"},
    need:{enclosure:"bedst i en lukket printer", hardened:"hærdet dyse", dry:"tørres før print", hot:"kræver en højtemperaturprinter"}, scheme:"Farveskema", schemes:{default:"Home Assistant", bambu:"Bambu mørk", bambu_light:"Bambu lys"}, sectionsL:"Sektioner", cardTitle:"Titel", bySlot:"Pr. plads · på spolen / mangler stadig", codePh:"Spolekode, f.eks. A-BLA-BL-2", codeHint:"Skriv koden fra spolens etiket for at finde den og sætte den på en plads.", notFound:"Spolen {c} er ikke på lager.", newWithCode:"Tilføj ny spole {c}", toSlot:"På plads", inSlot:"på {s}", allAbove:"Alle farver ligger over {g}.", spool1:"spole", spoolsN:"spoler",
    fromAms:"Hent fra AMS"},
  nb: {title:"Filament Organiser", chamber:"kammer", nozzleL:"venstre dyse", nozzleR:"høyre dyse", speedL:"hastighet", fanL:"vifte", lightL:"Skriverlys", pauseP:"Pause", resumeP:"Fortsett", stopP:"Stopp", stopAsk:"Stoppe utskriften? Den kan ikke gjenopptas etterpå.", stopYes:"Stopp utskriften", stopNo:"Fortsett å skrive ut", setT:"Still inn", lowerT:"Senk", higherT:"Øk", spoolIn:"Spole i plassen", spoolMore:"Spoledetaljer", modelL:"Skriverbilde", modelAuto:"Etter den tilkoblede skriveren", stockT:"Lager", lookL:"Utseende", lookUser:"Slik hver bruker velger", lookNew:"Nytt", lookClassic:"Klassisk", lookMenu:"Klassisk utseende", lookTry:"Prøv det nye utseendet", miniOpen:"Åpne Filament Organiser", gallery:"Galleri", galleryEmpty:"Bilder av modellene vises her fra og med neste utskrift.", ready:"Printeren er klar", onSpool:"{g} på spolen, {r} igjen etter utskriften", lowOnly:"Vis bare disse", showAll:"Vis alle", fnAll:"Alle funksjoner", camera:"Kamera", impExp:"Import og eksport", modelPic:"Forhåndsvisning av utskriften, {p} % ferdig", grams_missing:"Gram mangler", from_file:"Les gram fra en fil", plate:"Plate", platesT:"Byggeplater", plateHint:"Velg platen som står i printeren nå. Utskriftstimene legges bare til på den platen.", plateNow:"I printeren", plateAdd:"Legg til en plate", plateName:"Platens navn", plateHours:"{h} t skrevet ut", humT:"AMS-luftfuktighet", humHint:"Velg en fuktsensor og en grense for hver AMS. Du får et varsel når luftfuktigheten er over grensen.", humSensor:"Sensor", humMax:"Grense (%)", humOwn:"AMS-enhetens sensor", humReset:"Tilbakestill", maint:"Vedlikehold", maintT:"Vedlikehold av printer", maintHint:"Utskriftstimene summeres fra utskriftene som er registrert her. Når en oppgave forfaller, får du et varsel. Trykk på Utført når du har gjort den.", maintKind:{plate:"Rengjør byggeplaten", lube:"Smør stengene og styreskruene", nozzle:"Sjekk eller bytt dysen"}, maintDue:"Forfaller", maintLeft:"{h} t igjen", maintEvery:"Hver {h} t", maintLast:"Sist utført {d}", maintNever:"Ikke utført ennå", maintDone:"Utført", maintAdd:"Legg til en oppgave", maintName:"Oppgavens navn", hoursL:"Utskriftstimer", remove:"Fjern", intervalH:"Intervall (t)", projects:"Prosjekter", projectsT:"Prosjekter", projNew:"Nytt prosjekt", projName:"Prosjektnavn", customer:"Kunde", pieces:"Antall", extraCost:"Andre kostnader (emballasje, arbeid …)", margin:"Margin (%)", note:"Notat", closedL:"Prosjekt avsluttet", activeProj:"Nye utskrifter havner i", noneL:"— ingen —", projCost:"Filament og strøm", projTotal:"Totalkostnad", projPrice:"Salgspris", projPiece:"Per stykk", projProfit:"Fortjeneste", projEmpty:"Ingen prosjekter ennå. Opprett ett for å gruppere utskrifter og se hva du bør ta betalt.", project:"Prosjekt", projConfirm:"Trykk igjen for å fjerne", prices:"/kg", pricesT:"Pris per kg", pricesHint:"Fra spolepriser og nettovekt, også tomme spoler du har kjøpt tidligere.", byBrandType:"Etter merke og type", perKg:"/kg", pricesEmpty:"Ingen spole har pris ennå.", check:"Lagersjekk", checkT:"Lagersjekk", checkHint:"Disse spolene er ikke veid på lenge. Vei hver enkelt med spolen på vekten, eller bekreft at vekten fortsatt stemmer.", checkAgo:"veid for {n} dager siden", checkNever:"aldri veid", checkOk:"Stemmer fortsatt", checkEmpty:"Alle spoler er veid de siste {days} dagene.", report:"Rapport", reportT:"Månedsrapport", csv:"Last ned CSV", pdf:"PDF / skriv ut", reportHint:"Månedens utskrifter og kostnader til regnskapet. PDF åpner utskriftsvinduet: velg Lagre som PDF.", reportTotal:"Totalt", dateL:"Dato", gramsL:"Gram", hoursH:"Timer", pausedHint:"Utskriften er satt på pause. Gjenstående tid står stille til den fortsetter.", failedHint:"Utskriften mislyktes. Sjekk skriveren.", printSuggest:"For gram uten spole foreslås spolen som nå står på plassen. Sjekk den før du lagrer.", fmEmpty:"Har du spolene dine i Bambu Handy eller Bambu Studio? Importer dem fra Filament Manager.", noSpoolG:"{g} g uten spole · tildel", pcL:"Farge på fremdriften", pcMode:{accent:"Aksentfarge (standard)", fixed:"Én farge", thresholds:"Etter fremdrift"}, colorL:"Farge", stepFrom:"Trinn {n}: fra %", stepColor:"Trinn {n}: farge", smooth:"Myk overgang mellom fargene", acL:"Ramme rundt spolen som skriver ut", acMode:{accent:"Aksentfarge (standard)", filament:"Filamentets farge", custom:"Egen farge"}, backup:"Sikkerhetskopi", bkTitle:"Sikkerhetskopi og gjenoppretting", bkHint:"En sikkerhetskopi inneholder hele lageret: spoler, merker, materialer, maler og for hver skriver plassene, utskriftene og månedsstatistikken. Hver natt lagres det også en sikkerhetskopi i {dir} (de siste 7 beholdes), og sikkerhetskopiene til Home Assistant inneholder også lageret.", bkDownload:"Last ned sikkerhetskopi", bkRestore:"Gjenopprett fra en sikkerhetskopi", bkFound:"Sikkerhetskopi fra {date}: {n} spoler, {p} utskrifter.", bkWarn:"Gjenopprettingen erstatter det nåværende lageret. Den nåværende tilstanden lagres først, så du kan gå tilbake.", bkGo:"Gjenopprett", bkDone:"{n} spoler gjenopprettet. Den forrige tilstanden ble lagret som {file}.", bkBad:"Denne filen er ikke en sikkerhetskopi av denne integrasjonen.", markOrdered:"Merk som bestilt", ordered:"Bestilt {d}", kofi:"Støtt på Ko-fi", overview:"Oversikt", stock:"På lager", lastPrint:"Siste utskrift", showMore:"Vis flere", showLess:"Vis færre", lowSpools:"Nesten tomme spoler", templates:"Maler", fromTpl:"Fra mal", saveTpl:"Lagre som mal", tplSaved:"Malen er lagret: {name}", tplName:"Navn på malen", tplHint:"En mal husker alt ved en spole unntatt fargen: merke, materiale, overflate, nettovekt, pris og vekt av tom spole. Lagre den i spoledetaljene, og velg den så under Legg til spole → Fra mal.", noTpl:"Ingen maler ennå. Åpne en spole og trykk på Lagre som mal.", byColor:"Farge", leftPct:"{p} % igjen", cg:{white:"Hvit", grey:"Grå", black:"Svart", beige:"Beige", brown:"Brun", red:"Rød", orange:"Oransje", yellow:"Gul", green:"Grønn", turquoise:"Turkis", blue:"Blå", purple:"Lilla", pink:"Rosa"}, printHint:"Velg spolen som faktisk skrev ut hver del, og rett grammene om nødvendig. Spolene får grammene tilbake eller mister dem.", edited:"redigert", stats:"Statistikk", allTime:"Hele perioden", dried:"Tørket", driedToday:"I dag", dryDue:"Må tørkes", daysAgo:"for {n} dager siden", humidity:"Luftfuktighet", noData:"Ingen utskrifter i denne perioden", labels:"Etiketter", labelsT:"Skriv ut etiketter", labelsHint:"Etiketter med QR-kode for de avkryssede spolene. Skriv dem ut på et ark og klipp dem fra hverandre, eller én om gangen på en etikettskriver.", sheet:"A4-ark (3 × 8)", roll:"Etikettskriver (én per etikett)", selAll:"Alle", selNone:"Ingen", third:"Tredje farge", collapse:"Skjul", fmSimilar:"en lignende spole er på lager", fmLinkTo:"Knytt til en eksisterende spole", fmAsNew:"legg til som ny spole", camBtn:"Fra kamera", camHint:"Hold spolen i dagslys uten blits, fyll sirkelen med filament og trykk på Ta bilde. Blankt, silk og gjennomsiktig filament blir bare omtrentlig.", camNoLive:"Livekameraet krever HTTPS (for eksempel Nabu Casa). Ta et bilde i stedet.", camCapture:"Ta bilde", camPhoto:"Ta et foto", camWhite:"Kalibrer på hvitt papir", camReset:"Nullstill kalibrering", camWhiteHint:"Rett sirkelen mot hvitt papir i samme lys og trykk på Ta bilde eller ta et foto.", camWhiteDone:"Hvitbalanse lagret. Ta nå bilde av filamentet.", camUse:"Bruk denne fargen", printersL:"Printere", groupBy:"Grupper etter", statWeek:"Uke", statMonth:"Måned", statYear:"År", costTotal:"Kostnad", grams:"Brukt filament", successRate:"Suksessrate", failedN:"Mislyktes", cancelledN:"Avbrutt", wasted:"Bortkastet", wasteRow:"{g} bortkastet", topPrints:"Dyreste utskrifter", weekNote:"Ukefordelingen kommer fra utskriftslisten.", cancelled:"Avbrutt", resultP:"Resultat",
    byMat:"Materiale", byBrand:"Merke", byType:"Merke + type", allBrands:"Alle merker", noBrand:"Uten merke", fm:"Bambu Filament Manager", fmHint:"Spoler fra Filament Manager i Bambu Handy eller Bambu Studio. Ingenting på lageret ditt overskrives: spoler du allerede har, beholder vekten sin. Kryss av det som skal legges til.", fmNew:"Nye spoler", fmSame:"Sannsynligvis allerede på lager", fmSameHint:"Kryss av for likevel å legge den til som en ekstra spole. Uten avkrysning kobles den bare til spolen din.", fmLinked:"{n} spoler er importert tidligere og hoppes over.", fmDiff:"Vektene er forskjellige, din vekt beholdes", fmDone:"{a} lagt til, {l} koblet.",
    fmUndo:"Angre siste import", fmUndone:"{r} spoler fjernet, {k} beholdt fordi de er brukt i mellomtiden.", fmNothing:"Ingenting nytt å importere.", label:"QR / NFC", labelHint:"Fest etiketten på spolen. Skann QR-koden med Home Assistant-appen, eller skriv taggen {id} til et NFC-klistremerke. Etter skanningen spør telefonen hvilken plass spolen havnet på.", print:"Skriv ut", copyTag:"Kopier tagg", copied:"Kopiert", printer:"Printer", ams:"AMS og ekstern spole", low:"Snart tom", shelf:"Spolehylle", history:"Utskrifter", code:"Spolekode", add:"Legg til spole", edit:"Rediger", weigh:"Vei", save:"Lagre", cancel:"Avbryt", del:"Slett", archive:"Arkiver",
    close:"Lukk", search:"Søk farge, merke, kode…", none:"— ingen spole —", reports:"I AMS", unknown:"AMS melder {t}, men plassen har ingen spole fra lageret.", changed:"AMS melder en annen farge enn {n}. Er spolen byttet?", isIt:"Er det {n}?", addAms:"Ny spole fra AMS", empty:"Tom", showEmpty:"tomme", gross:"Vekt på vekten (g)", tare:"Tom spole (g)", remember:"Husk for merket", result:"Igjen", revert:"Angre", reverted:"angret", unassigned:"uten plass", printing:"skriver ut", spools:"spoler", value:"verdi", noSpools:"Ingen spoler ennå. Legg til den første.", confirmDel:"Slette denne spolen for godt?", estimate:"anslag", scaleHint:"Legg spolen på vekten og skriv inn vekten. Gjenværende filament regnes ut fra vekten av den tomme spolen.",
    byScale:"Etter vekt {r} igjen ({g} − {t} tom spole)", cost:"utskriftskostnad", lastCost:"kostnad for siste utskrift", costMat:"filament", costEnergy:"energi", measured:"målt", guessed:"spole uten pris, snitt brukt", brands:"Merker", newBrand:"+ Nytt merke…", brandName:"Merkenavn", abbr:"Forkortelse i koden", abbrHint:"Legges til i spolekoden, f.eks. A-BLA-{a}.", brandsHint:"Trykk på et merke for å endre forkortelsen eller vekten for tom spole, eller skriv et nytt merke.", exportCsv:"Eksporter CSV", importCsv:"Importer CSV", importTitle:"Importer spoler fra CSV", importHint:"En CSV-fil med en overskriftsrad: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. En fil fra Eksporter CSV passer som den er. Tomme celler lar verdien være som den er.",
    importFound:"{n} spoler i filen: {a} nye, {u} allerede på lager.", updateExisting:"Oppdater spoler som allerede er på lager", doImport:"Importer", importDone:"{a} lagt til, {u} oppdatert, {s} hoppet over.", importRow:"Rad {r}: {e}", importNone:"Fant ingen spoler i filen.", month:"Denne måneden", printsN:"utskrifter", tareSrc:{spool:"veid for denne spolen", brand:"veid for merket", web:"kjent verdi for merket (±10 g)", generic:"generelt anslag"}, all:"Alle", slot:"Plass", nothing:"Ingenting skrevet ut ennå.", ext:"Ekstern", hideExt:"Skjul den eksterne spolen", shelfDisp:"Hylle kun for visning, uten knapper og filtre", st:{running:"Skriver ut", pause:"På pause", prepare:"Forbereder", slicing:"Slicer", init:"Starter", finish:"Ferdig", failed:"Mislyktes", idle:"Inaktiv", offline:"Frakoblet", unknown:"Ukjent"},
    left:"igjen", doneAt:"ferdig kl.", perJob:"gram for jobben", needs:"trengs fortsatt", nozzle:"dyse", bed:"plate", target:"mål", layer:"lag", notEnough:"Ikke nok: omtrent {g} g mangler", camLive:"Skriverkamera, åpne direktevisningen", subSpool:"En annen spole har nok: {spool}", feeds:"mater {s}", materials:"Materialer", newMaterial:"+ Nytt materiale", matName:"Navn på materialet", codeStart:"Kodestart", codeStartHint:"Koder for dette materialet starter med {p}, f.eks. {p}-BLA-BL", matsHint:"Innebygde materialer og egne materialer. Klikk på et eget materiale for å endre starten på koden.", removeMat:"Fjern", grp:{basic:"Hverdag", tech:"Teknisk (lukket printer)", hot:"Høy temperatur", support:"Støtte", own:"Egne", other:"Annet"},
    need:{enclosure:"best i en lukket printer", hardened:"herdet dyse", dry:"tørkes før utskrift", hot:"krever en høytemperaturprinter"}, scheme:"Fargeskjema", schemes:{default:"Home Assistant", bambu:"Bambu mørk", bambu_light:"Bambu lys"}, sectionsL:"Seksjoner", cardTitle:"Tittel", bySlot:"Per plass · på spolen / trengs fortsatt", codePh:"Spolekode, f.eks. A-BLA-BL-2", codeHint:"Skriv koden fra spolens etikett for å finne den og sette den på en plass.", notFound:"Spolen {c} er ikke på lager.", newWithCode:"Legg til ny spole {c}", toSlot:"Til plass", inSlot:"på {s}", allAbove:"Alle farger er over {g}.", spool1:"spole", spoolsN:"spoler",
    fromAms:"Hent fra AMS"},
  fi: {title:"Filament Organiser", chamber:"kammio", nozzleL:"vasen suutin", nozzleR:"oikea suutin", speedL:"nopeus", fanL:"tuuletin", lightL:"Tulostimen valo", pauseP:"Keskeytä", resumeP:"Jatka", stopP:"Pysäytä", stopAsk:"Pysäytetäänkö tulostus? Sitä ei voi jatkaa jälkeenpäin.", stopYes:"Pysäytä tulostus", stopNo:"Jatka tulostusta", setT:"Aseta", lowerT:"Laske", higherT:"Nosta", spoolIn:"Kela paikassa", spoolMore:"Kelan tiedot", modelL:"Tulostimen kuva", modelAuto:"Yhdistetyn tulostimen mukaan", stockT:"Varasto", lookL:"Ulkoasu", lookUser:"Kunkin käyttäjän valinnan mukaan", lookNew:"Uusi", lookClassic:"Perinteinen", lookMenu:"Perinteinen ulkoasu", lookTry:"Kokeile uutta ulkoasua", miniOpen:"Avaa Filament Organiser", gallery:"Galleria", galleryEmpty:"Mallien kuvat näkyvät täällä seuraavasta tulosteesta alkaen.", ready:"Tulostin on valmis", onSpool:"Kelalla {g}, tulostuksen jälkeen jäljellä {r}", lowOnly:"Näytä vain nämä", showAll:"Näytä kaikki", fnAll:"Kaikki toiminnot", camera:"Kamera", impExp:"Tuonti ja vienti", modelPic:"Tulostuksen esikatselu, {p} % valmis", grams_missing:"Grammat puuttuvat", from_file:"Lue grammat tiedostosta", plate:"Alusta", platesT:"Tulostusalustat", plateHint:"Valitse alusta, joka on nyt tulostimessa. Tulostustunnit lisätään vain sille alustalle.", plateNow:"Tulostimessa", plateAdd:"Lisää alusta", plateName:"Alustan nimi", plateHours:"{h} h tulostettu", humT:"AMS:n kosteus", humHint:"Valitse jokaiselle AMS-yksikölle kosteusanturi ja raja. Saat ilmoituksen, kun kosteus ylittää rajan.", humSensor:"Anturi", humMax:"Raja (%)", humOwn:"AMS:n anturi", humReset:"Nollaa", maint:"Huolto", maintT:"Tulostimen huolto", maintHint:"Tulostustunnit lasketaan tähän tallennetuista tulostuksista. Kun tehtävä erääntyy, saat ilmoituksen. Napauta Tehty, kun olet tehnyt sen.", maintKind:{plate:"Puhdista alusta", lube:"Voitele tangot ja johtoruuvit", nozzle:"Tarkista tai vaihda suutin"}, maintDue:"Erääntyy", maintLeft:"{h} h jäljellä", maintEvery:"Joka {h} h", maintLast:"Tehty viimeksi {d}", maintNever:"Ei vielä tehty", maintDone:"Tehty", maintAdd:"Lisää tehtävä", maintName:"Tehtävän nimi", hoursL:"Tulostustunnit", remove:"Poista", intervalH:"Väli (h)", projects:"Projektit", projectsT:"Projektit", projNew:"Uusi projekti", projName:"Projektin nimi", customer:"Asiakas", pieces:"Kappaleet", extraCost:"Muut kulut (pakkaus, työ…)", margin:"Kate (%)", note:"Muistiinpano", closedL:"Projekti suljettu", activeProj:"Uudet tulostukset menevät", noneL:"— ei mitään —", projCost:"Filamentti ja sähkö", projTotal:"Kokonaiskustannus", projPrice:"Myyntihinta", projPiece:"Per kappale", projProfit:"Voitto", projEmpty:"Ei vielä projekteja. Luo projekti, niin voit ryhmitellä tulostukset ja nähdä, mitä kannattaa veloittaa.", project:"Projekti", projConfirm:"Poista napauttamalla uudelleen", prices:"/kg", pricesT:"Hinta per kg", pricesHint:"Kelojen hinnoista ja nettopainoista, myös aiemmin ostetuista tyhjistä keloista.", byBrandType:"Valmistajan ja tyypin mukaan", perKg:"/kg", pricesEmpty:"Yhdelläkään kelalla ei ole vielä hintaa.", check:"Varastotarkistus", checkT:"Varastotarkistus", checkHint:"Näitä keloja ei ole punnittu pitkään aikaan. Punnitse jokainen kela vaa'alla tai vahvista, että paino pitää yhä paikkansa.", checkAgo:"punnittu {n} päivää sitten", checkNever:"ei koskaan punnittu", checkOk:"Pitää yhä paikkansa", checkEmpty:"Kaikki kelat on punnittu viimeisten {days} päivän aikana.", report:"Raportti", reportT:"Kuukausiraportti", csv:"Lataa CSV", pdf:"PDF / tulosta", reportHint:"Kuukauden tulostukset ja kustannukset kirjanpitoa varten. PDF avaa tulostusikkunan: valitse Tallenna PDF-tiedostona.", reportTotal:"Yhteensä", dateL:"Päivä", gramsL:"Grammat", hoursH:"Tunnit", pausedHint:"Tulostus on tauolla. Jäljellä oleva aika ei kulu ennen kuin se jatkuu.", failedHint:"Tulostus epäonnistui. Tarkista tulostin.", printSuggest:"Grammoille ilman kelaa ehdotetaan kelaa, joka on nyt paikassa. Tarkista se ennen tallennusta.", fmEmpty:"Pidätkö kelat Bambu Handyssa tai Bambu Studiossa? Tuo ne Filament Managerista.", noSpoolG:"{g} g ilman kelaa · määritä", pcL:"Edistymisen väri", pcMode:{accent:"Korostusväri (oletus)", fixed:"Yksi väri", thresholds:"Edistymisen mukaan"}, colorL:"Väri", stepFrom:"Vaihe {n}: alkaen %", stepColor:"Vaihe {n}: väri", smooth:"Pehmeä siirtymä värien välillä", acL:"Tulostavan kelan kehys", acMode:{accent:"Korostusväri (oletus)", filament:"Filamentin väri", custom:"Oma väri"}, backup:"Varmuuskopio", bkTitle:"Varmuuskopiointi ja palautus", bkHint:"Varmuuskopio sisältää koko varaston: kelat, merkit, materiaalit, mallipohjat sekä jokaisen tulostimen paikat, tulostukset ja kuukausitilastot. Joka yö varmuuskopiotiedosto tallennetaan myös kansioon {dir} (7 viimeisintä säilytetään), ja Home Assistantin varmuuskopiot sisältävät myös varaston.", bkDownload:"Lataa varmuuskopio", bkRestore:"Palauta varmuuskopiosta", bkFound:"Varmuuskopio {date}: {n} kelaa, {p} tulostusta.", bkWarn:"Palautus korvaa nykyisen varaston. Nykyinen tila tallennetaan ensin, joten voit palata takaisin.", bkGo:"Palauta", bkDone:"{n} kelaa palautettu. Edellinen tila tallennettiin nimellä {file}.", bkBad:"Tämä tiedosto ei ole tämän integraation varmuuskopio.", markOrdered:"Merkitse tilatuksi", ordered:"Tilattu {d}", kofi:"Tue Ko-fissa", overview:"Yleiskatsaus", stock:"Varastossa", lastPrint:"Edellinen tulostus", showMore:"Näytä lisää", showLess:"Näytä vähemmän", lowSpools:"Lähes tyhjät kelat", templates:"Mallit", fromTpl:"Mallista", saveTpl:"Tallenna malliksi", tplSaved:"Malli tallennettu: {name}", tplName:"Mallin nimi", tplHint:"Malli muistaa kelasta kaiken paitsi värin: merkin, materiaalin, pinnan, nettopainon, hinnan ja tyhjän kelan painon. Tallenna se kelan tiedoissa ja valitse se sitten kohdassa Lisää kela → Mallista.", noTpl:"Ei vielä malleja. Avaa kela ja napauta Tallenna malliksi.", byColor:"Väri", leftPct:"{p} % jäljellä", cg:{white:"Valkoinen", grey:"Harmaa", black:"Musta", beige:"Beige", brown:"Ruskea", red:"Punainen", orange:"Oranssi", yellow:"Keltainen", green:"Vihreä", turquoise:"Turkoosi", blue:"Sininen", purple:"Violetti", pink:"Pinkki"}, printHint:"Valitse kela, joka todella tulosti kunkin osan, ja korjaa grammat tarvittaessa. Kelat saavat grammat takaisin tai menettävät ne.", edited:"muokattu", stats:"Tilastot", allTime:"Koko aika", dried:"Kuivattu", driedToday:"Tänään", dryDue:"Kuivattava", daysAgo:"{n} päivää sitten", humidity:"Kosteus", noData:"Ei tulostuksia tällä jaksolla", labels:"Tarrat", labelsT:"Tulosta tarrat", labelsHint:"QR-koodilla varustetut tarrat valituille keloille. Tulosta ne arkille ja leikkaa irti, tai yksi kerrallaan tarratulostimella.", sheet:"A4-arkki (3 × 8)", roll:"Tarratulostin (yksi tarra kerrallaan)", selAll:"Kaikki", selNone:"Ei mitään", third:"Kolmas väri", collapse:"Pienennä", fmSimilar:"varastossa on samanlainen kela", fmLinkTo:"Yhdistä olemassa olevaan kelaan", fmAsNew:"lisää uutena kelana", camBtn:"Kamerasta", camHint:"Pidä kelaa päivänvalossa ilman salamaa, täytä ympyrä filamentilla ja napauta Kuvaa. Kiiltävä, silk- ja läpinäkyvä filamentti on vain likimääräinen.", camNoLive:"Livekamera vaatii HTTPS:n (esimerkiksi Nabu Casa). Ota sen sijaan valokuva.", camCapture:"Kuvaa", camPhoto:"Ota valokuva", camWhite:"Kalibroi valkoisella paperilla", camReset:"Nollaa kalibrointi", camWhiteHint:"Suuntaa ympyrä valkoiseen paperiin samassa valossa ja napauta Kuvaa tai ota valokuva.", camWhiteDone:"Valkotasapaino tallennettu. Kuvaa nyt filamentti.", camUse:"Käytä tätä väriä", printersL:"Tulostimet", groupBy:"Ryhmittely", byMat:"Materiaali", statWeek:"Viikko", statMonth:"Kuukausi", statYear:"Vuosi", costTotal:"Kustannus", grams:"Käytetty filamentti", successRate:"Onnistumisprosentti", failedN:"Epäonnistui", cancelledN:"Peruttu", wasted:"Hukkaan", wasteRow:"{g} hukkaan", topPrints:"Kalleimmat tulostukset", weekNote:"Viikkojako perustuu tulostuslistaan.", cancelled:"Peruttu", resultP:"Tulos",
    byBrand:"Merkki", byType:"Merkki + tyyppi", allBrands:"Kaikki merkit", noBrand:"Ei merkkiä", fm:"Bambu Filament Manager", fmHint:"Kelat Bambu Handyn tai Bambu Studion Filament Managerista. Mitään varastossasi ei korvata: olemassa olevat kelat säilyttävät painonsa. Valitse, mitä lisätään.", fmNew:"Uudet kelat", fmSame:"Luultavasti jo varastossa", fmSameHint:"Valitse, jos haluat silti lisätä sen uutena kelana. Valitsematta se vain linkitetään kelaasi.", fmLinked:"{n} kelaa on tuotu aiemmin, ja ne ohitetaan.", fmDiff:"Painot eroavat, sinun painosi säilyy", fmDone:"Lisätty {a}, linkitetty {l}.", fmUndo:"Peru viimeisin tuonti", fmUndone:"Poistettu {r} kelaa, {k} säilytetty, koska niitä on käytetty sillä välin.",
    fmNothing:"Ei mitään uutta tuotavaksi.", label:"QR / NFC", labelHint:"Kiinnitä tarra kelaan. Skannaa QR-koodi Home Assistant -sovelluksella tai kirjoita tagi {id} NFC-tarraan. Skannauksen jälkeen puhelin kysyy, mihin paikkaan kela meni.", print:"Tulosta", copyTag:"Kopioi tagi", copied:"Kopioitu", printer:"Tulostin", ams:"AMS ja ulkoinen kela", low:"Loppumassa", shelf:"Kelahylly", history:"Tulostukset", code:"Kelakoodi", add:"Lisää kela", edit:"Muokkaa", weigh:"Punnitse", save:"Tallenna", cancel:"Peruuta", del:"Poista", archive:"Arkistoi", close:"Sulje", search:"Hae väriä, merkkiä, koodia…", none:"— ei kelaa —", reports:"AMS:ssä", unknown:"AMS ilmoittaa {t}, mutta paikassa ei ole kelaa varastosta.",
    changed:"AMS ilmoittaa eri värin kuin {n}. Vaihdettiinko kela?", isIt:"Onko se {n}?", addAms:"Uusi kela AMS:stä", empty:"Tyhjä", showEmpty:"tyhjät", gross:"Paino vaa'alla (g)", tare:"Tyhjä kela (g)", remember:"Muista merkille", result:"Jäljellä", revert:"Peru", reverted:"peruttu", unassigned:"ilman paikkaa", printing:"tulostaa", spools:"kelaa", value:"arvo", noSpools:"Ei vielä keloja. Lisää ensimmäinen.", confirmDel:"Poistetaanko tämä kela pysyvästi?", estimate:"arvio", scaleHint:"Aseta kela vaa'alle ja kirjoita paino. Jäljellä oleva filamentti lasketaan tyhjän kelan painon avulla.", byScale:"Painon mukaan jäljellä {r} ({g} − {t} tyhjä kela)",
    cost:"tulostuksen hinta", lastCost:"viimeisimmän tulostuksen hinta", costMat:"filamentti", costEnergy:"energia", measured:"mitattu", guessed:"kela ilman hintaa, käytetty keskiarvoa", brands:"Merkit", newBrand:"+ Uusi merkki…", brandName:"Merkin nimi", abbr:"Lyhenne koodissa", abbrHint:"Lisätään kelakoodiin, esim. A-BLA-{a}.", brandsHint:"Napauta merkkiä muuttaaksesi sen lyhennettä tai tyhjän kelan painoa, tai kirjoita uusi merkki.", exportCsv:"Vie CSV", importCsv:"Tuo CSV", importTitle:"Tuo keloja CSV-tiedostosta", importHint:"CSV-tiedosto, jossa on otsikkorivi: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Vie CSV -toiminnolla tehty tiedosto sopii sellaisenaan. Tyhjät solut jättävät arvon ennalleen.",
    importFound:"Tiedostossa {n} kelaa: {a} uutta, {u} jo varastossa.", updateExisting:"Päivitä kelat, jotka ovat jo varastossa", doImport:"Tuo", importDone:"Lisätty {a}, päivitetty {u}, ohitettu {s}.", importRow:"Rivi {r}: {e}", importNone:"Tiedostosta ei löytynyt keloja.", month:"Tämä kuukausi", printsN:"tulostusta", tareSrc:{spool:"punnittu tälle kelalle", brand:"punnittu merkille", web:"merkin tunnettu arvo (±10 g)", generic:"yleinen arvio"}, all:"Kaikki", slot:"Paikka", nothing:"Ei vielä tulostuksia.", ext:"Ulkoinen", hideExt:"Piilota ulkoinen kela", shelfDisp:"Hylly vain näytöksi, ilman painikkeita ja suodattimia", st:{running:"Tulostaa", pause:"Tauolla", prepare:"Valmistelee", slicing:"Viipaloi", init:"Käynnistyy", finish:"Valmis", failed:"Epäonnistui", idle:"Joutilas", offline:"Ei yhteyttä", unknown:"Tuntematon"},
    left:"jäljellä", doneAt:"valmis klo", perJob:"grammaa työhön", needs:"tarvitaan vielä", nozzle:"suutin", bed:"alusta", target:"tavoite", layer:"kerros", notEnough:"Ei riitä: noin {g} g puuttuu", camLive:"Tulostimen kamera, avaa suora näkymä", subSpool:"Toinen kela riittää: {spool}", feeds:"syöttää {s}", materials:"Materiaalit", newMaterial:"+ Uusi materiaali", matName:"Materiaalin nimi", codeStart:"Koodin alku", codeStartHint:"Tämän materiaalin koodit alkavat {p}, esim. {p}-BLA-BL", matsHint:"Sisäänrakennetut ja omat materiaalit. Napsauta omaa materiaalia muuttaaksesi sen koodin alkua.", removeMat:"Poista", grp:{basic:"Arkikäyttö", tech:"Tekniset (suljettu tulostin)", hot:"Korkea lämpötila", support:"Tuki", own:"Omat", other:"Muut"},
    need:{enclosure:"parhaiten suljetussa tulostimessa", hardened:"karkaistu suutin", dry:"kuivaa ennen tulostusta", hot:"vaatii korkean lämpötilan tulostimen"}, scheme:"Värimaailma", schemes:{default:"Home Assistant", bambu:"Bambu tumma", bambu_light:"Bambu vaalea"}, sectionsL:"Osiot", cardTitle:"Otsikko", bySlot:"Paikoittain · kelalla / tarvitaan vielä", codePh:"Kelakoodi, esim. A-BLA-BL-2", codeHint:"Kirjoita kelan tarran koodi löytääksesi kelan ja asettaaksesi sen paikkaan.", notFound:"Kelaa {c} ei ole varastossa.", newWithCode:"Lisää uusi kela {c}", toSlot:"Paikkaan", inSlot:"paikassa {s}", allAbove:"Kaikki värit ovat yli {g}.",
    spool1:"kela", spoolsN:"kelaa", fromAms:"Lataa AMS:stä"},
  is: {title:"Filament Organiser", chamber:"prenthólf", nozzleL:"vinstri stútur", nozzleR:"hægri stútur", speedL:"hraði", fanL:"vifta", lightL:"Ljós prentarans", pauseP:"Gera hlé", resumeP:"Halda áfram", stopP:"Stöðva", stopAsk:"Stöðva prentunina? Ekki er hægt að halda henni áfram eftir það.", stopYes:"Stöðva prentun", stopNo:"Prenta áfram", setT:"Stilla", lowerT:"Lækka", higherT:"Hækka", spoolIn:"Kefli í hólfinu", spoolMore:"Upplýsingar um kefli", modelL:"Mynd af prentara", modelAuto:"Eftir tengdum prentara", stockT:"Lager", lookL:"Útlit", lookUser:"Eins og hver notandi velur", lookNew:"Nýtt", lookClassic:"Sígilt", lookMenu:"Sígilt útlit", lookTry:"Prófa nýja útlitið", miniOpen:"Opna Filament Organiser", gallery:"Myndasafn", galleryEmpty:"Myndir af líkönum birtast hér frá og með næstu prentun.", ready:"Prentarinn er tilbúinn", onSpool:"{g} á keflinu, {r} eftir að prentun lokinni", lowOnly:"Sýna aðeins þessi", showAll:"Sýna allt", fnAll:"Allar aðgerðir", camera:"Myndavél", impExp:"Inn- og útflutningur", modelPic:"Forskoðun prentunar, {p} % lokið", grams_missing:"Grömm vantar", from_file:"Lesa grömm úr skrá", plate:"Plata", platesT:"Prentfletir", plateHint:"Veldu plötuna sem er í prentaranum núna. Prenttímar bætast aðeins við þá plötu.", plateNow:"Í prentaranum", plateAdd:"Bæta við plötu", plateName:"Heiti plötu", plateHours:"{h} klst. prentaðar", humT:"Rakastig AMS", humHint:"Veldu rakaskynjara og mörk fyrir hvert AMS. Þú færð tilkynningu þegar rakastigið fer yfir mörkin.", humSensor:"Skynjari", humMax:"Mörk (%)", humOwn:"Skynjari AMS", humReset:"Endurstilla", maint:"Viðhald", maintT:"Viðhald prentara", maintHint:"Prenttímar eru lagðir saman úr prentunum sem eru skráðar hér. Þegar verkefni er á gjalddaga færðu tilkynningu. Ýttu á Lokið þegar þú hefur gert það.", maintKind:{plate:"Hreinsa prentflötinn", lube:"Smyrja stengur og skrúfstangir", nozzle:"Athuga eða skipta um stútinn"}, maintDue:"Á gjalddaga", maintLeft:"{h} klst. eftir", maintEvery:"Á hverjum {h} klst.", maintLast:"Síðast lokið {d}", maintNever:"Ekki lokið enn", maintDone:"Lokið", maintAdd:"Bæta við verkefni", maintName:"Heiti verkefnis", hoursL:"Prenttímar", remove:"Fjarlægja", intervalH:"Bil (klst.)", projects:"Verkefni", projectsT:"Verkefni", projNew:"Nýtt verkefni", projName:"Heiti verkefnis", customer:"Viðskiptavinur", pieces:"Stykki", extraCost:"Annar kostnaður (umbúðir, vinna …)", margin:"Álagning (%)", note:"Athugasemd", closedL:"Verkefni lokað", activeProj:"Nýjar prentanir fara í", noneL:"— ekkert —", projCost:"Filament og rafmagn", projTotal:"Heildarkostnaður", projPrice:"Söluverð", projPiece:"Á stykki", projProfit:"Hagnaður", projEmpty:"Engin verkefni enn. Búðu til eitt til að flokka prentanir og sjá hvað á að rukka.", project:"Verkefni", projConfirm:"Ýttu aftur til að fjarlægja", prices:"/kg", pricesT:"Verð á kg", pricesHint:"Út frá verði kefla og nettóþyngd, líka tóm kefli sem þú keyptir áður.", byBrandType:"Eftir merki og tegund", perKg:"/kg", pricesEmpty:"Ekkert kefli er með verð enn.", check:"Birgðaathugun", checkT:"Birgðaathugun", checkHint:"Þessi kefli hafa ekki verið vigtuð lengi. Vigtaðu hvert og eitt með keflið á vigtinni eða staðfestu að þyngdin sé enn rétt.", checkAgo:"vigtað fyrir {n} dögum", checkNever:"aldrei vigtað", checkOk:"Enn rétt", checkEmpty:"Öll kefli voru vigtuð síðustu {days} daga.", report:"Skýrsla", reportT:"Mánaðarskýrsla", csv:"Sækja CSV", pdf:"PDF / prenta", reportHint:"Prentanir og kostnaður mánaðarins fyrir bókhaldið. PDF opnar prentgluggann: veldu Vista sem PDF.", reportTotal:"Samtals", dateL:"Dagsetning", gramsL:"Grömm", hoursH:"Klukkustundir", pausedHint:"Prentun er í biðstöðu. Tíminn sem eftir er stendur í stað þar til hún heldur áfram.", failedHint:"Prentun mistókst. Athugaðu prentarann.", printSuggest:"Fyrir grömm án spólu er stungið upp á spólunni sem er nú í hólfinu. Athugaðu hana áður en þú vistar.", fmEmpty:"Heldurðu utan um spólurnar í Bambu Handy eða Bambu Studio? Fluttu þær inn úr Filament Manager.", noSpoolG:"{g} g án spólu · úthluta", pcL:"Litur framvindu", pcMode:{accent:"Áherslulitur (sjálfgefið)", fixed:"Einn litur", thresholds:"Eftir framvindu"}, colorL:"Litur", stepFrom:"Þrep {n}: frá %", stepColor:"Þrep {n}: litur", smooth:"Mjúk skipti milli lita", acL:"Rammi keflisins sem prentar", acMode:{accent:"Áherslulitur (sjálfgefið)", filament:"Litur filamentsins", custom:"Eigin litur"}, backup:"Öryggisafrit", bkTitle:"Öryggisafrit og endurheimt", bkHint:"Öryggisafrit geymir allan lagerinn: kefli, vörumerki, efni, sniðmát og fyrir hvern prentara raufar, prentanir og mánaðartölfræði. Á hverri nóttu er líka vistuð afritsskrá í {dir} (síðustu 7 eru geymdar), og öryggisafrit Home Assistant innihalda líka lagerinn.", bkDownload:"Sækja öryggisafrit", bkRestore:"Endurheimta úr öryggisafriti", bkFound:"Öryggisafrit frá {date}: {n} kefli, {p} prentanir.", bkWarn:"Endurheimt kemur í stað núverandi lagers. Núverandi staða er vistuð fyrst svo þú getur farið til baka.", bkGo:"Endurheimta", bkDone:"{n} kefli endurheimt. Fyrri staða var vistuð sem {file}.", bkBad:"Þessi skrá er ekki öryggisafrit af þessari samþættingu.", markOrdered:"Merkja sem pantað", ordered:"Pantað {d}", kofi:"Styðja á Ko-fi", overview:"Yfirlit", stock:"Á lager", lastPrint:"Síðasta prentun", showMore:"Sýna meira", showLess:"Sýna minna", lowSpools:"Næstum tóm kefli", templates:"Sniðmát", fromTpl:"Úr sniðmáti", saveTpl:"Vista sem sniðmát", tplSaved:"Sniðmát vistað: {name}", tplName:"Heiti sniðmáts", tplHint:"Sniðmát geymir allt um kefli nema litinn: vörumerki, efni, áferð, nettóþyngd, verð og þyngd tóms keflis. Vistaðu það í upplýsingum keflisins og veldu það svo í Bæta við kefli → Úr sniðmáti.", noTpl:"Engin sniðmát enn. Opnaðu kefli og ýttu á Vista sem sniðmát.", byColor:"Litur", leftPct:"{p} % eftir", cg:{white:"Hvítt", grey:"Grátt", black:"Svart", beige:"Drapplitað", brown:"Brúnt", red:"Rautt", orange:"Appelsínugult", yellow:"Gult", green:"Grænt", turquoise:"Grænblátt", blue:"Blátt", purple:"Fjólublátt", pink:"Bleikt"}, printHint:"Veldu keflið sem prentaði í raun hvern hluta og leiðréttu grömmin ef þarf. Keflin fá grömmin til baka eða missa þau.", edited:"breytt", stats:"Tölfræði", allTime:"Allur tíminn", dried:"Þurrkað", driedToday:"Í dag", dryDue:"Þarf að þurrka", daysAgo:"fyrir {n} dögum", humidity:"Rakastig", noData:"Engar prentanir á þessu tímabili", labels:"Merkimiðar", labelsT:"Prenta merkimiða", labelsHint:"Merkimiðar með QR-kóða fyrir keflin sem hakað er við. Prentaðu þá á blað og klipptu í sundur, eða einn í einu á miðaprentara.", sheet:"A4-blað (3 × 8)", roll:"Miðaprentari (einn í einu)", selAll:"Öll", selNone:"Ekkert", third:"Þriðji litur", collapse:"Fella saman", fmSimilar:"svipað kefli er á lager", fmLinkTo:"Tengja við kefli sem er til", fmAsNew:"bæta við sem nýju kefli", camBtn:"Úr myndavél", camHint:"Haltu keflinu í dagsbirtu án flass, fylltu hringinn með filamenti og ýttu á Taka. Glansandi, silk og gegnsætt filament verður aðeins nálægt.", camNoLive:"Lifandi myndavél þarf HTTPS (til dæmis Nabu Casa). Taktu frekar mynd.", camCapture:"Taka", camPhoto:"Taka mynd", camWhite:"Kvarða á hvítum pappír", camReset:"Hreinsa kvörðun", camWhiteHint:"Beindu hringnum að hvítum pappír í sömu birtu og ýttu á Taka eða taktu mynd.", camWhiteDone:"Hvítjöfnun vistuð. Taktu nú mynd af filamentinu.", camUse:"Nota þennan lit", printersL:"Prentarar", groupBy:"Flokka eftir", byMat:"Efni", statWeek:"Vika", statMonth:"Mánuður", statYear:"Ár", costTotal:"Kostnaður", grams:"Notað þráðefni", successRate:"Árangurshlutfall", failedN:"Mistókust", cancelledN:"Hætt við", wasted:"Sóað", wasteRow:"{g} sóað", topPrints:"Dýrustu prentanir", weekNote:"Vikuskiptingin kemur úr prentlistanum.", cancelled:"Hætt við", resultP:"Niðurstaða",
    byBrand:"Vörumerki", byType:"Vörumerki + gerð", allBrands:"Öll vörumerki", noBrand:"Ekkert vörumerki", fm:"Bambu Filament Manager", fmHint:"Kefli úr Filament Manager í Bambu Handy eða Bambu Studio. Engu á lagernum þínum er skrifað yfir: kefli sem þú átt nú þegar halda þyngd sinni. Hakaðu við það sem á að bæta við.", fmNew:"Ný kefli", fmSame:"Líklega þegar á lager", fmSameHint:"Hakaðu við til að bæta því samt við sem öðru kefli. Án haks er það aðeins tengt við keflið þitt.", fmLinked:"{n} kefli voru flutt inn áður og er sleppt.", fmDiff:"Þyngdir eru ólíkar, þín þyngd helst", fmDone:"Bætt við {a}, tengd {l}.", fmUndo:"Afturkalla síðasta innflutning",
    fmUndone:"Fjarlægði {r} kefli, {k} haldið því þau voru notuð í millitíðinni.", fmNothing:"Ekkert nýtt til að flytja inn.", label:"QR / NFC", labelHint:"Límdu merkimiðann á keflið. Skannaðu QR-kóðann með Home Assistant-forritinu, eða skrifaðu merkið {id} á NFC-límmiða. Eftir skönnun spyr síminn í hvaða hólf keflið fór.", print:"Prenta", copyTag:"Afrita merki", copied:"Afritað", printer:"Prentari", ams:"AMS og ytra kefli", low:"Að klárast", shelf:"Keflahilla", history:"Prentanir", code:"Keflakóði", add:"Bæta við kefli", edit:"Breyta", weigh:"Vigta", save:"Vista", cancel:"Hætta við", del:"Eyða", archive:"Setja í safn", close:"Loka", search:"Leita að lit, vörumerki, kóða…",
    none:"— ekkert kefli —", reports:"Í AMS", unknown:"AMS tilkynnir {t}, en hólfið er ekki með kefli af lager.", changed:"AMS tilkynnir annan lit en {n}. Var skipt um kefli?", isIt:"Er það {n}?", addAms:"Nýtt kefli úr AMS", empty:"Tómt", showEmpty:"tóm", gross:"Þyngd á vog (g)", tare:"Tómt kefli (g)", remember:"Muna fyrir vörumerki", result:"Eftir", revert:"Afturkalla", reverted:"afturkallað", unassigned:"án hólfs", printing:"prentar", spools:"kefli", value:"virði", noSpools:"Engin kefli enn. Bættu við því fyrsta.", confirmDel:"Eyða þessu kefli endanlega?", estimate:"áætlun", scaleHint:"Settu keflið á vogina og sláðu inn þyngdina. Eftirstandandi filament er reiknað út frá þyngd tóma keflisins.",
    byScale:"Samkvæmt þyngd eru {r} eftir ({g} − {t} tómt kefli)", cost:"prentkostnaður", lastCost:"kostnaður síðustu prentunar", costMat:"filament", costEnergy:"orka", measured:"mælt", guessed:"kefli án verðs, meðaltal notað", brands:"Vörumerki", newBrand:"+ Nýtt vörumerki…", brandName:"Heiti vörumerkis", abbr:"Skammstöfun í kóða", abbrHint:"Bætt við keflakóðann, t.d. A-BLA-{a}.", brandsHint:"Ýttu á vörumerki til að breyta skammstöfun þess eða þyngd tóms keflis, eða sláðu inn nýtt vörumerki.", exportCsv:"Flytja út CSV", importCsv:"Flytja inn CSV", importTitle:"Flytja inn kefli úr CSV", importHint:"CSV-skrá með fyrirsagnarlínu: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Skrá úr Flytja út CSV passar eins og hún er. Auðir reitir láta gildið haldast óbreytt.",
    importFound:"{n} kefli í skránni: {a} ný, {u} þegar á lager.", updateExisting:"Uppfæra kefli sem eru þegar á lager", doImport:"Flytja inn", importDone:"Bætt við {a}, uppfærð {u}, sleppt {s}.", importRow:"Lína {r}: {e}", importNone:"Engin kefli fundust í skránni.", month:"Þessi mánuður", printsN:"prentanir", tareSrc:{spool:"vigtað fyrir þetta kefli", brand:"vigtað fyrir vörumerkið", web:"þekkt gildi vörumerkisins (±10 g)", generic:"almenn áætlun"}, all:"Allt", slot:"Hólf", nothing:"Ekkert prentað enn.", ext:"Ytra", hideExt:"Fela ytra keflið", shelfDisp:"Hilla eingöngu til sýnis, án hnappa og sía", st:{running:"Prentar", pause:"Í biðstöðu", prepare:"Undirbýr", slicing:"Sneiðir", init:"Ræsir", finish:"Lokið", failed:"Mistókst", idle:"Aðgerðalaus", offline:"Ótengdur", unknown:"Óþekkt"},
    left:"eftir", doneAt:"tilbúið kl.", perJob:"grömm fyrir verkið", needs:"þarf enn", nozzle:"stútur", bed:"plata", target:"markmið", layer:"lag", notEnough:"Dugar ekki: um {g} g vantar", camLive:"Myndavél prentarans, opna beint streymi", subSpool:"Annað kefli dugar: {spool}", feeds:"matar {s}", materials:"Efni", newMaterial:"+ Nýtt efni", matName:"Heiti efnis", codeStart:"Upphaf kóða", codeStartHint:"Kóðar þessa efnis byrja á {p}, t.d. {p}-BLA-BL", matsHint:"Innbyggð efni og eigin efni. Smelltu á eigið efni til að breyta upphafi kóða þess.", removeMat:"Fjarlægja", grp:{basic:"Daglegt", tech:"Tæknileg (lokaður prentari)", hot:"Hár hiti", support:"Stoðefni", own:"Eigin", other:"Annað"}, need:{enclosure:"best í lokuðum prentara", hardened:"hertur stútur", dry:"þurrka fyrir prentun", hot:"þarf prentara fyrir háan hita"},
    scheme:"Litaþema", schemes:{default:"Home Assistant", bambu:"Bambu dökkt", bambu_light:"Bambu ljóst"}, sectionsL:"Hlutar", cardTitle:"Titill", bySlot:"Eftir hólfum · á kefli / þarf enn", codePh:"Keflakóði, t.d. A-BLA-BL-2", codeHint:"Sláðu inn kóðann af merkimiða keflisins til að finna það og setja í hólf.", notFound:"Keflið {c} er ekki á lager.", newWithCode:"Bæta við nýju kefli {c}", toSlot:"Í hólf", inSlot:"í {s}", allAbove:"Allir litir eru yfir {g}.", spool1:"kefli", spoolsN:"kefli", fromAms:"Sækja úr AMS"},
  uk: {title:"Filament Organiser", chamber:"камера", nozzleL:"ліве сопло", nozzleR:"праве сопло", speedL:"швидкість", fanL:"вентилятор", lightL:"Підсвітка принтера", pauseP:"Пауза", resumeP:"Продовжити", stopP:"Зупинити", stopAsk:"Зупинити друк? Потім його не можна буде продовжити.", stopYes:"Зупинити друк", stopNo:"Друкувати далі", setT:"Задати", lowerT:"Зменшити", higherT:"Збільшити", spoolIn:"Котушка в слоті", spoolMore:"Подробиці про котушку", modelL:"Зображення принтера", modelAuto:"За підключеним принтером", stockT:"Склад", lookL:"Вигляд", lookUser:"Як обрав кожен користувач", lookNew:"Новий", lookClassic:"Класичний", lookMenu:"Класичний вигляд", lookTry:"Спробувати новий вигляд", miniOpen:"Відкрити Filament Organiser", gallery:"Галерея", galleryEmpty:"Зображення моделей з’являтимуться тут, починаючи з наступного друку.", ready:"Принтер готовий", onSpool:"На котушці {g}, після друку залишиться {r}", lowOnly:"Показати лише їх", showAll:"Показати все", fnAll:"Усі функції", camera:"Камера", impExp:"Імпорт та експорт", modelPic:"Попередній перегляд друку, готово {p} %", grams_missing:"Грамів немає", from_file:"Взяти грами з файлу", plate:"Пластина", platesT:"Робочі пластини", plateHint:"Виберіть пластину, яка зараз у принтері. Години друку додаються лише до цієї пластини.", plateNow:"У принтері", plateAdd:"Додати пластину", plateName:"Назва пластини", plateHours:"надруковано {h} год", humT:"Вологість AMS", humHint:"Виберіть датчик вологості та межу для кожного AMS. Ви отримаєте сповіщення, коли вологість вища за межу.", humSensor:"Датчик", humMax:"Межа (%)", humOwn:"Датчик AMS", humReset:"Скинути", maint:"Обслуговування", maintT:"Обслуговування принтера", maintHint:"Години друку підсумовуються за друками, записаними тут. Коли завдання настає, ви отримуєте сповіщення; після виконання натисніть «Готово».", maintKind:{plate:"Очистити робочу пластину", lube:"Змастити напрямні та ходові гвинти", nozzle:"Перевірити або замінити сопло"}, maintDue:"Час настав", maintLeft:"Залишилось {h} год", maintEvery:"Кожні {h} год", maintLast:"Виконано {d}", maintNever:"Ще не виконувалось", maintDone:"Готово", maintAdd:"Додати завдання", maintName:"Назва завдання", hoursL:"Години друку", remove:"Видалити", intervalH:"Інтервал (год)", projects:"Проєкти", projectsT:"Проєкти", projNew:"Новий проєкт", projName:"Назва проєкту", customer:"Клієнт", pieces:"Штуки", extraCost:"Інші витрати (пакування, робота…)", margin:"Націнка (%)", note:"Нотатка", closedL:"Проєкт закрито", activeProj:"Нові друки потрапляють до", noneL:"— немає —", projCost:"Філамент та електроенергія", projTotal:"Загальна вартість", projPrice:"Ціна продажу", projPiece:"За штуку", projProfit:"Прибуток", projEmpty:"Проєктів ще немає. Створіть проєкт, щоб групувати друки та бачити, скільки брати.", project:"Проєкт", projConfirm:"Натисніть ще раз, щоб видалити", prices:"/кг", pricesT:"Ціна за кг", pricesHint:"За цінами котушок і масою нетто, враховуючи з порожніми котушками, купленими раніше.", byBrandType:"За брендом і типом", perKg:"/кг", pricesEmpty:"Жодна котушка ще не має ціни.", check:"Перевірка складу", checkT:"Перевірка складу", checkHint:"Ці котушки давно не зважували. Зважте кожну разом із котушкою на вагах або підтвердьте, що вага досі правильна.", checkAgo:"зважено {n} дн. тому", checkNever:"жодного разу не зважено", checkOk:"Усе вірно", checkEmpty:"Усі котушки зважено за останні {days} дн.", report:"Звіт", reportT:"Звіт за місяць", csv:"Завантажити CSV", pdf:"PDF / друк", reportHint:"Друки та витрати за місяць для бухгалтерії. PDF відкриває вікно друку: виберіть «Зберегти як PDF».", reportTotal:"Разом", dateL:"Дата", gramsL:"Грами", hoursH:"Години", pausedHint:"Друк призупинено. Залишок часу стоїть, доки друк не продовжиться.", failedHint:"Друк не вдався. Перевірте принтер.", printSuggest:"Для грамів без котушки запропоновано котушку, що зараз у слоті. Перевірте її перед збереженням.", fmEmpty:"Ведете котушки в Bambu Handy або Bambu Studio? Імпортуйте їх із Filament Manager.", noSpoolG:"{g} г без котушки · призначити", pcL:"Колір прогресу", pcMode:{accent:"Акцентний колір (типово)", fixed:"Один колір", thresholds:"За прогресом"}, colorL:"Колір", stepFrom:"Крок {n}: від %", stepColor:"Крок {n}: колір", smooth:"Плавний перехід між кольорами", acL:"Рамка котушки, що друкує", acMode:{accent:"Акцентний колір (типово)", filament:"Колір філаменту", custom:"Власний колір"}, backup:"Резервна копія", bkTitle:"Резервне копіювання та відновлення", bkHint:"Резервна копія містить увесь склад: котушки, бренди, матеріали, шаблони, а для кожного принтера слоти, друки та місячну статистику. Щоночі файл резервної копії також зберігається в {dir} (останні 7 зберігаються), і резервні копії Home Assistant теж містять склад.", bkDownload:"Завантажити резервну копію", bkRestore:"Відновити з резервної копії", bkFound:"Резервна копія від {date}: {n} котушок, {p} друків.", bkWarn:"Відновлення замінює поточний склад. Поточний стан спершу зберігається, тож можна повернутися.", bkGo:"Відновити", bkDone:"Відновлено {n} котушок. Попередній стан збережено як {file}.", bkBad:"Цей файл не є резервною копією цієї інтеграції.", markOrdered:"Позначити як замовлене", ordered:"Замовлено {d}", kofi:"Підтримати на Ko-fi", overview:"Огляд", stock:"На складі", lastPrint:"Останній друк", showMore:"Показати більше", showLess:"Показати менше", lowSpools:"Майже порожні котушки", templates:"Шаблони", fromTpl:"Із шаблону", saveTpl:"Зберегти як шаблон", tplSaved:"Шаблон збережено: {name}", tplName:"Назва шаблону", tplHint:"Шаблон зберігає все про котушку, крім кольору: бренд, матеріал, поверхню, вагу нетто, ціну та вагу порожньої котушки. Збережіть його в деталях котушки, потім виберіть у Додати котушку → Із шаблону.", noTpl:"Шаблонів ще немає. Відкрийте котушку й натисніть Зберегти як шаблон.", byColor:"Колір", leftPct:"Залишилось {p} %", cg:{white:"Білий", grey:"Сірий", black:"Чорний", beige:"Бежевий", brown:"Коричневий", red:"Червоний", orange:"Помаранчевий", yellow:"Жовтий", green:"Зелений", turquoise:"Бірюзовий", blue:"Синій", purple:"Фіолетовий", pink:"Рожевий"}, printHint:"Виберіть котушку, яка справді друкувала кожну частину, і за потреби виправте грами. Котушки отримають грами назад або втратять їх.", edited:"змінено", stats:"Статистика", allTime:"За весь час", dried:"Висушено", driedToday:"Сьогодні", dryDue:"Висушити", daysAgo:"{n} днів тому", humidity:"Вологість", noData:"Немає друків за цей період", labels:"Етикетки", labelsT:"Друк етикеток", labelsHint:"Етикетки з QR-кодом для позначених котушок. Надрукуйте їх на аркуші й розріжте або по одній на принтері етикеток.", sheet:"Аркуш A4 (3 × 8)", roll:"Принтер етикеток (по одній)", selAll:"Усі", selNone:"Жодної", third:"Третій колір", collapse:"Згорнути", fmSimilar:"схожа котушка є на складі", fmLinkTo:"Зв’язати з наявною котушкою", fmAsNew:"додати як нову котушку", camBtn:"З камери", camHint:"Тримайте котушку при денному світлі без спалаху, заповніть коло філаментом і натисніть Зняти. Блискучий, шовковий і прозорий філамент визначається лише приблизно.", camNoLive:"Жива камера потребує HTTPS (наприклад, Nabu Casa). Натомість зробіть фото.", camCapture:"Зняти", camPhoto:"Зробити фото", camWhite:"Калібрувати на білому папері", camReset:"Скинути калібрування", camWhiteHint:"Наведіть коло на білий папір при тому самому світлі й натисніть Зняти або зробіть фото.", camWhiteDone:"Баланс білого збережено. Тепер зніміть філамент.", camUse:"Використати цей колір", printersL:"Принтери", groupBy:"Групувати за", byMat:"Матеріал", byBrand:"Бренд", byType:"Бренд + тип", allBrands:"Усі бренди", noBrand:"Без бренду", fm:"Bambu Filament Manager", fmHint:"Котушки з Filament Manager у Bambu Handy або Bambu Studio. На вашому складі нічого не перезаписується: наявні котушки зберігають свою вагу. Позначте, що слід додати.", fmNew:"Нові котушки", fmSame:"Імовірно, вже на складі", fmSameHint:"Позначте, щоб усе одно додати як ще одну котушку. Без позначки її лише буде зв’язано з вашою котушкою.", fmLinked:"{n} котушок уже імпортовано раніше, їх пропущено.", fmDiff:"Вага відрізняється, ваша вага зберігається", fmDone:"Додано {a}, зв’язано {l}.", fmUndo:"Скасувати останній імпорт", fmUndone:"Видалено {r} котушок, {k} залишено, бо їх тим часом використали.", fmNothing:"Нічого нового для імпорту.", label:"QR / NFC", labelHint:"Наклейте етикетку на котушку. Скануйте QR-код застосунком Home Assistant або запишіть тег {id} на NFC-наклейку. Після сканування телефон запитає, в який слот пішла котушка.", print:"Друкувати", copyTag:"Копіювати тег", copied:"Скопійовано", printer:"Принтер", ams:"AMS і зовнішня котушка", low:"Закінчується", shelf:"Полиця котушок", history:"Друки", code:"Код котушки", add:"Додати котушку", edit:"Змінити", weigh:"Зважити", save:"Зберегти", cancel:"Скасувати", del:"Видалити", archive:"В архів", close:"Закрити", search:"Пошук кольору, бренду, коду…", none:"— без котушки —", reports:"В AMS", unknown:"AMS повідомляє {t}, але в слоті немає котушки зі складу.", changed:"AMS повідомляє інший колір, ніж {n}. Котушку замінили?", isIt:"Це {n}?", addAms:"Нова котушка з AMS", empty:"Порожня", showEmpty:"порожні", gross:"Вага на вагах (г)", tare:"Порожня котушка (г)", remember:"Запам’ятати для бренду", result:"Залишок", revert:"Скасувати", reverted:"скасовано", unassigned:"без слота", printing:"друкує", spools:"котушок", value:"вартість", noSpools:"Котушок ще немає. Додайте першу.", confirmDel:"Видалити цю котушку назавжди?", estimate:"оцінка", scaleHint:"Покладіть котушку на ваги й введіть вагу. Залишок філаменту обчислюється з ваги порожньої котушки.", byScale:"За вагою залишилось {r} ({g} − {t} порожня котушка)", cost:"вартість друку", lastCost:"вартість останнього друку", costMat:"філамент", costEnergy:"енергія", measured:"виміряно", guessed:"котушка без ціни, використано середню", brands:"Бренди", newBrand:"+ Новий бренд…", brandName:"Назва бренду", abbr:"Скорочення в коді", abbrHint:"Додається до коду котушки, напр. A-BLA-{a}.", brandsHint:"Натисніть бренд, щоб змінити його скорочення або вагу порожньої котушки, або введіть новий бренд.", exportCsv:"Експорт CSV", importCsv:"Імпорт CSV", importTitle:"Імпорт котушок із CSV", importHint:"CSV-файл із рядком заголовків: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Файл з Експорт CSV підходить як є. Порожні клітинки залишають значення без змін.", importFound:"{n} котушок у файлі: {a} нових, {u} уже на складі.", updateExisting:"Оновити котушки, які вже є на складі", doImport:"Імпортувати", importDone:"Додано {a}, оновлено {u}, пропущено {s}.", importRow:"Рядок {r}: {e}", importNone:"У файлі не знайдено котушок.", month:"Цей місяць", printsN:"друків", tareSrc:{spool:"зважено для цієї котушки", brand:"зважено для бренду", web:"відоме значення для бренду (±10 г)", generic:"загальна оцінка"}, all:"Усі", slot:"Слот", nothing:"Ще нічого не надруковано.", ext:"Зовнішня", hideExt:"Приховати зовнішню котушку", shelfDisp:"Полиця лише для перегляду, без кнопок і фільтрів", st:{running:"Друкує", pause:"Призупинено", prepare:"Підготовка", slicing:"Нарізка", init:"Запуск", finish:"Завершено", failed:"Помилка", idle:"Простій", offline:"Офлайн", unknown:"Невідомо"}, left:"залишилось", doneAt:"готово о", perJob:"грамів на завдання", needs:"ще потрібно", nozzle:"сопло", bed:"стіл", target:"ціль", layer:"шар", notEnough:"Недостатньо: бракує близько {g} г", camLive:"Камера принтера, відкрити перегляд наживо", subSpool:"Вистачить іншої котушки: {spool}", feeds:"подає {s}", materials:"Матеріали", newMaterial:"+ Новий матеріал", matName:"Назва матеріалу", codeStart:"Початок коду", codeStartHint:"Коди цього матеріалу починаються з {p}, напр. {p}-BLA-BL", matsHint:"Вбудовані та власні матеріали. Натисніть власний матеріал, щоб змінити початок його коду.", removeMat:"Видалити", grp:{basic:"Повсякденні", tech:"Інженерні (закритий принтер)", hot:"Високотемпературні", support:"Підтримки", own:"Власні", other:"Інше"}, need:{enclosure:"найкраще в закритому принтері", hardened:"загартоване сопло", dry:"висушити перед друком", hot:"потрібен високотемпературний принтер"}, scheme:"Колірна схема", schemes:{default:"Home Assistant", bambu:"Bambu темна", bambu_light:"Bambu світла"}, sectionsL:"Розділи", cardTitle:"Заголовок", bySlot:"За слотом · на котушці / ще потрібно", codePh:"Код котушки, напр. A-BLA-BL-2", codeHint:"Введіть код з етикетки котушки, щоб знайти її та поставити в слот.", notFound:"Котушки {c} немає на складі.", newWithCode:"Додати нову котушку {c}", toSlot:"У слот", inSlot:"у {s}", allAbove:"Усі кольори вище {g}.", spool1:"котушка", spoolsN:"котушок", fromAms:"Завантажити з AMS", statWeek:"Тиждень", statMonth:"Місяць", statYear:"Рік", costTotal:"Вартість", grams:"Витрачений філамент", successRate:"Успішність", failedN:"Невдало", cancelledN:"Скасовано", wasted:"Змарновано", wasteRow:"{g} змарновано", topPrints:"Найдорожчі друки", weekNote:"Тижневий розподіл береться зі списку друків.", cancelled:"Скасовано", resultP:"Результат"},
  hu: {title:"Filament Organiser", chamber:"kamra", nozzleL:"bal fúvóka", nozzleR:"jobb fúvóka", speedL:"sebesség", fanL:"ventilátor", lightL:"Nyomtató világítása", pauseP:"Szünet", resumeP:"Folytatás", stopP:"Leállítás", stopAsk:"Leállítja a nyomtatást? Utána nem lehet folytatni.", stopYes:"Nyomtatás leállítása", stopNo:"Nyomtatás folytatása", setT:"Beállítás", lowerT:"Csökkentés", higherT:"Növelés", spoolIn:"Orsó ezen a helyen", spoolMore:"Orsó részletei", modelL:"Nyomtató képe", modelAuto:"A csatlakoztatott nyomtató szerint", stockT:"Raktár", lookL:"Megjelenés", lookUser:"Ahogy az egyes felhasználók választják", lookNew:"Új", lookClassic:"Klasszikus", lookMenu:"Klasszikus megjelenés", lookTry:"Az új megjelenés kipróbálása", miniOpen:"Filament Organiser megnyitása", gallery:"Galéria", galleryEmpty:"A modellek képei a következő nyomtatástól jelennek meg itt.", ready:"A nyomtató készen áll", onSpool:"{g} van az orsón, nyomtatás után {r} marad", lowOnly:"Csak ezek megjelenítése", showAll:"Összes megjelenítése", fnAll:"Összes funkció", camera:"Kamera", impExp:"Importálás és exportálás", modelPic:"Nyomtatási előnézet, {p} % kész", grams_missing:"Hiányzó grammok", from_file:"Grammok beolvasása fájlból", plate:"Lemez", platesT:"Nyomtatótálcák", plateHint:"Válassza ki a nyomtatóban lévő tálcát. A nyomtatási órák csak ahhoz a tálcához adódnak hozzá.", plateNow:"A nyomtatóban", plateAdd:"Tálca hozzáadása", plateName:"Tálca neve", plateHours:"{h} óra nyomtatva", humT:"AMS páratartalom", humHint:"Válasszon minden AMS-hez páratartalom-érzékelőt és határértéket. Értesítést kap, ha a páratartalom a határérték fölé emelkedik.", humSensor:"Érzékelő", humMax:"Határérték (%)", humOwn:"Az AMS érzékelője", humReset:"Visszaállítás", maint:"Karbantartás", maintT:"Nyomtatókarbantartás", maintHint:"A nyomtatási órák az itt rögzített nyomtatásokból adódnak össze. Ha egy feladat esedékes, értesítést kap; az elvégzés után koppintson a Kész gombra.", maintKind:{plate:"A nyomtatótálca tisztítása", lube:"A rudak és a menetes orsók kenése", nozzle:"A fúvóka ellenőrzése vagy cseréje"}, maintDue:"Esedékes", maintLeft:"Még {h} óra", maintEvery:"{h} óránként", maintLast:"Utoljára elvégezve: {d}", maintNever:"Még nem végezte el", maintDone:"Kész", maintAdd:"Feladat hozzáadása", maintName:"Feladat neve", hoursL:"Nyomtatási órák", remove:"Eltávolítás", intervalH:"Gyakoriság (óra)", projects:"Projektek", projectsT:"Projektek", projNew:"Új projekt", projName:"Projekt neve", customer:"Ügyfél", pieces:"Darabszám", extraCost:"Egyéb költségek (csomagolás, munkaerő…)", margin:"Árrés (%)", note:"Megjegyzés", closedL:"Projekt lezárva", activeProj:"Az új nyomtatások ide kerülnek", noneL:"— nincs —", projCost:"Filament és energia", projTotal:"Teljes költség", projPrice:"Eladási ár", projPiece:"Darabonként", projProfit:"Nyereség", projEmpty:"Még nincs projekt. Hozzon létre egyet a nyomtatások csoportosításához, és nézze meg, mennyit érdemes kérni.", project:"Projekt", projConfirm:"Koppintson újra az eltávolításhoz", prices:"/kg", pricesT:"Ár kilogrammonként", pricesHint:"Az orsók árából és nettó tömegéből számolva, a korábban vásárolt üres orsókat is beleértve.", byBrandType:"Márka és típus szerint", perKg:"/kg", pricesEmpty:"Egyik orsónak sincs még ára.", check:"Készletellenőrzés", checkT:"Készletellenőrzés", checkHint:"Ezeket az orsókat régóta nem mérték meg. Mérje meg mindegyiket az orsóval együtt a mérlegen, vagy erősítse meg, hogy a tömeg még helyes.", checkAgo:"{n} napja megmérve", checkNever:"soha nem mérték", checkOk:"Még helyes", checkEmpty:"Minden orsót megmértek az elmúlt {days} napban.", report:"Jelentés", reportT:"Havi jelentés", csv:"CSV letöltése", pdf:"PDF / nyomtatás", reportHint:"A hónap nyomtatásai és költségei a könyveléshez. A PDF megnyitja a nyomtatási ablakot: válassza a Mentés PDF-ként lehetőséget.", reportTotal:"Összesen", dateL:"Dátum", gramsL:"Gramm", hoursH:"Órák", pausedHint:"Nyomtatás szüneteltetve. A hátralévő idő áll, amíg folytatódik.", failedHint:"A nyomtatás sikertelen. Ellenőrizze a nyomtatót.", printSuggest:"Az orsó nélküli grammokhoz a most a helyen lévő orsó a javaslat. Mentés előtt ellenőrizze.", fmEmpty:"A Bambu Handyben vagy a Bambu Studióban tartja nyilván az orsóit? Importálja őket a Filament Managerből.", noSpoolG:"{g} g orsó nélkül · hozzárendelés", pcL:"Haladás színe", pcMode:{accent:"Kiemelőszín (alapértelmezett)", fixed:"Egy szín", thresholds:"Haladás szerint"}, colorL:"Szín", stepFrom:"{n}. lépés: ettől %", stepColor:"{n}. lépés: szín", smooth:"Lágy átmenet a színek között", acL:"A nyomtató orsó kerete", acMode:{accent:"Kiemelőszín (alapértelmezett)", filament:"Filament színe", custom:"Saját szín"}, backup:"Mentés", bkTitle:"Mentés és visszaállítás", bkHint:"A mentés a teljes raktárat tartalmazza: orsók, márkák, anyagok, sablonok, valamint nyomtatónként a helyek, nyomtatások és havi statisztikák. Minden éjjel egy mentésfájl is készül ide: {dir} (az utolsó 7 megmarad), és a Home Assistant mentései is tartalmazzák a raktárat.", bkDownload:"Mentés letöltése", bkRestore:"Visszaállítás mentésből", bkFound:"Mentés ekkor: {date}: {n} orsó, {p} nyomtatás.", bkWarn:"A visszaállítás lecseréli a jelenlegi raktárat. A jelenlegi állapot előbb mentésre kerül, így visszaléphet.", bkGo:"Visszaállítás", bkDone:"{n} orsó visszaállítva. Az előző állapot mentve: {file}.", bkBad:"Ez a fájl nem ennek az integrációnak a mentése.", markOrdered:"Megjelölés rendeltként", ordered:"Megrendelve {d}", kofi:"Támogatás a Ko-fin", overview:"Áttekintés", stock:"Raktáron", lastPrint:"Utolsó nyomtatás", showMore:"Több", showLess:"Kevesebb", lowSpools:"Majdnem üres orsók", templates:"Sablonok", fromTpl:"Sablonból", saveTpl:"Mentés sablonként", tplSaved:"Sablon mentve: {name}", tplName:"Sablon neve", tplHint:"A sablon egy orsó mindenét megőrzi a szín kivételével: márka, anyag, felület, nettó tömeg, ár és üres orsó tömege. Mentse az orsó részleteinél, majd válassza az Orsó hozzáadása → Sablonból menüben.", noTpl:"Még nincsenek sablonok. Nyisson meg egy orsót, és koppintson a Mentés sablonként gombra.", byColor:"Szín", leftPct:"{p} % maradt", cg:{white:"Fehér", grey:"Szürke", black:"Fekete", beige:"Bézs", brown:"Barna", red:"Piros", orange:"Narancs", yellow:"Sárga", green:"Zöld", turquoise:"Türkiz", blue:"Kék", purple:"Lila", pink:"Rózsaszín"}, printHint:"Válassza ki az orsót, amely ténylegesen nyomtatta az egyes részeket, és szükség esetén javítsa a grammokat. Az orsók visszakapják vagy elveszítik a grammokat.", edited:"szerkesztve", stats:"Statisztika", allTime:"Mindenkori", dried:"Szárítva", driedToday:"Ma", dryDue:"Szárítandó", daysAgo:"{n} napja", humidity:"Páratartalom", noData:"Nincs nyomtatás ebben az időszakban", labels:"Címkék", labelsT:"Címkék nyomtatása", labelsHint:"QR-kódos címkék a kijelölt orsókhoz. Nyomtassa ki egy lapra és vágja szét, vagy egyenként címkenyomtatón.", sheet:"A4-es lap (3 × 8)", roll:"Címkenyomtató (egyenként)", selAll:"Mind", selNone:"Egyik sem", third:"Harmadik szín", collapse:"Összecsukás", fmSimilar:"hasonló orsó van raktáron", fmLinkTo:"Összekapcsolás meglévő orsóval", fmAsNew:"hozzáadás új orsóként", camBtn:"Kamerával", camHint:"Tartsa az orsót nappali fényben vaku nélkül, töltse ki a kört filamenttel, és koppintson a Rögzítés gombra. Fényes, selyem és átlátszó filamentnél csak közelítő.", camNoLive:"Az élő kamerához HTTPS kell (például Nabu Casa). Készítsen inkább fotót.", camCapture:"Rögzítés", camPhoto:"Fotó készítése", camWhite:"Kalibrálás fehér papíron", camReset:"Kalibrálás törlése", camWhiteHint:"Irányítsa a kört fehér papírra ugyanabban a fényben, és koppintson a Rögzítés gombra, vagy készítsen fotót.", camWhiteDone:"Fehéregyensúly mentve. Most rögzítse a filamentet.", camUse:"Ennek a színnek a használata", printersL:"Nyomtatók", groupBy:"Csoportosítás", byMat:"Anyag", byBrand:"Márka", byType:"Márka + típus", allBrands:"Minden márka", noBrand:"Márka nélkül", fm:"Bambu Filament Manager", fmHint:"Orsók a Bambu Handy vagy Bambu Studio Filament Managerjéből. A raktárában semmi nem íródik felül: a meglévő orsók megtartják tömegüket. Jelölje be, mit kell hozzáadni.", fmNew:"Új orsók", fmSame:"Valószínűleg már raktáron", fmSameHint:"Jelölje be, ha mégis újabb orsóként adná hozzá. Bejelölés nélkül csak összekapcsolódik az Ön orsójával.", fmLinked:"{n} orsót már korábban importált, ezek kimaradnak.", fmDiff:"A tömegek eltérnek, az Ön tömege marad", fmDone:"Hozzáadva {a}, összekapcsolva {l}.", fmUndo:"Utolsó importálás visszavonása", fmUndone:"{r} orsó eltávolítva, {k} megmaradt, mert közben használták.", fmNothing:"Nincs új importálnivaló.", label:"QR / NFC", labelHint:"Ragassza a címkét az orsóra. Olvassa be a QR-kódot a Home Assistant alkalmazással, vagy írja a(z) {id} címkét egy NFC-matricára. Beolvasás után a telefon megkérdezi, melyik helyre került az orsó.", print:"Nyomtatás", copyTag:"Címke másolása", copied:"Másolva", printer:"Nyomtató", ams:"AMS és külső orsó", low:"Fogyóban", shelf:"Orsópolc", history:"Nyomtatások", code:"Orsókód", add:"Orsó hozzáadása", edit:"Szerkesztés", weigh:"Mérés", save:"Mentés", cancel:"Mégse", del:"Törlés", archive:"Archiválás", close:"Bezárás", search:"Szín, márka, kód keresése…", none:"— nincs orsó —", reports:"Az AMS-ben", unknown:"Az AMS ezt jelzi: {t}, de a helyen nincs raktári orsó.", changed:"Az AMS más színt jelez, mint {n}. Kicserélték az orsót?", isIt:"Ez {n}?", addAms:"Új orsó az AMS-ből", empty:"Üres", showEmpty:"üresek", gross:"Tömeg a mérlegen (g)", tare:"Üres orsó (g)", remember:"Megjegyzés a márkához", result:"Maradék", revert:"Visszavonás", reverted:"visszavonva", unassigned:"hely nélkül", printing:"nyomtat", spools:"orsó", value:"érték", noSpools:"Még nincsenek orsók. Adja hozzá az elsőt.", confirmDel:"Véglegesen törli ezt az orsót?", estimate:"becslés", scaleHint:"Tegye az orsót a mérlegre, és írja be a tömeget. A maradék filament az üres orsó tömegéből számolódik.", byScale:"Tömeg szerint {r} maradt ({g} − {t} üres orsó)", cost:"nyomtatási költség", lastCost:"utolsó nyomtatás költsége", costMat:"filament", costEnergy:"energia", measured:"mért", guessed:"ár nélküli orsó, átlag alapján", brands:"Márkák", newBrand:"+ Új márka…", brandName:"Márka neve", abbr:"Kódrövidítés", abbrHint:"Az orsókódhoz adódik, pl. A-BLA-{a}.", brandsHint:"Koppintson egy márkára a rövidítés vagy az üres orsó tömegének módosításához, vagy írjon be új márkát.", exportCsv:"CSV exportálása", importCsv:"CSV importálása", importTitle:"Orsók importálása CSV-ből", importHint:"CSV-fájl fejléccel: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. A CSV exportálása fájlja változtatás nélkül megfelel. Az üres cellák nem módosítják az értéket.", importFound:"{n} orsó a fájlban: {a} új, {u} már raktáron.", updateExisting:"A már raktáron lévő orsók frissítése", doImport:"Importálás", importDone:"Hozzáadva {a}, frissítve {u}, kihagyva {s}.", importRow:"{r}. sor: {e}", importNone:"Nem található orsó a fájlban.", month:"Ebben a hónapban", printsN:"nyomtatás", tareSrc:{spool:"ehhez az orsóhoz mérve", brand:"a márkához mérve", web:"a márka ismert értéke (±10 g)", generic:"általános becslés"}, all:"Mind", slot:"Hely", nothing:"Még nem volt nyomtatás.", ext:"Külső", hideExt:"Külső orsó elrejtése", shelfDisp:"A polc csak megjelenítésre, gombok és szűrők nélkül", st:{running:"Nyomtat", pause:"Szüneteltetve", prepare:"Előkészítés", slicing:"Szeletelés", init:"Indítás", finish:"Kész", failed:"Sikertelen", idle:"Tétlen", offline:"Offline", unknown:"Ismeretlen"}, left:"hátra", doneAt:"kész ekkor", perJob:"gramm a feladathoz", needs:"még szükséges", nozzle:"fúvóka", bed:"tálca", target:"cél", layer:"réteg", notEnough:"Nem elég: kb. {g} g hiányzik", camLive:"Nyomtatókamera, élőkép megnyitása", subSpool:"Egy másik orsó elég: {spool}", feeds:"adagol: {s}", materials:"Anyagok", newMaterial:"+ Új anyag", matName:"Anyag neve", codeStart:"Kód eleje", codeStartHint:"Ennek az anyagnak a kódjai így kezdődnek: {p}, pl. {p}-BLA-BL", matsHint:"Beépített és saját anyagok. Kattintson egy saját anyagra a kódja elejének módosításához.", removeMat:"Eltávolítás", grp:{basic:"Mindennapi", tech:"Műszaki (zárt nyomtató)", hot:"Magas hőmérsékletű", support:"Támasz", own:"Saját", other:"Egyéb"}, need:{enclosure:"legjobb zárt nyomtatóban", hardened:"edzett fúvóka", dry:"nyomtatás előtt szárítani", hot:"magas hőmérsékletű nyomtató kell"}, scheme:"Színséma", schemes:{default:"Home Assistant", bambu:"Bambu sötét", bambu_light:"Bambu világos"}, sectionsL:"Szakaszok", cardTitle:"Cím", bySlot:"Helyenként · orsón / még szükséges", codePh:"Orsókód, pl. A-BLA-BL-2", codeHint:"Írja be az orsó címkéjén lévő kódot, hogy megtalálja és helyre tegye.", notFound:"A(z) {c} orsó nincs raktáron.", newWithCode:"Új orsó hozzáadása: {c}", toSlot:"Helyre", inSlot:"itt: {s}", allAbove:"Minden szín {g} felett van.", spool1:"orsó", spoolsN:"orsó", fromAms:"Betöltés az AMS-ből", statWeek:"Hét", statMonth:"Hónap", statYear:"Év", costTotal:"Költség", grams:"Felhasznált filament", successRate:"Sikerességi arány", failedN:"Sikertelen", cancelledN:"Megszakítva", wasted:"Elpazarolt", wasteRow:"{g} elpazarolva", topPrints:"Legdrágább nyomtatások", weekNote:"A heti bontás a nyomtatások listájából származik.", cancelled:"Megszakítva", resultP:"Eredmény"},
  ko: {title:"Filament Organiser", chamber:"챔버", nozzleL:"왼쪽 노즐", nozzleR:"오른쪽 노즐", speedL:"속도", fanL:"팬", lightL:"프린터 조명", pauseP:"일시 중지", resumeP:"재개", stopP:"중지", stopAsk:"출력을 중지할까요? 중지하면 다시 이어서 출력할 수 없습니다.", stopYes:"출력 중지", stopNo:"계속 출력", setT:"설정", lowerT:"낮추기", higherT:"높이기", spoolIn:"슬롯의 스풀", spoolMore:"스풀 세부 정보", modelL:"프린터 그림", modelAuto:"연결된 프린터에 따름", stockT:"재고", lookL:"화면 스타일", lookUser:"각 사용자의 선택에 따름", lookNew:"새 디자인", lookClassic:"클래식", lookMenu:"클래식 디자인", lookTry:"새 디자인 사용해 보기", miniOpen:"Filament Organiser 열기", gallery:"갤러리", galleryEmpty:"다음 출력부터 모델 이미지가 여기에 표시됩니다.", ready:"프린터가 준비되었습니다", onSpool:"스풀에 {g}, 출력 후 {r} 남음", lowOnly:"이것만 보기", showAll:"모두 보기", fnAll:"모든 기능", camera:"카메라", impExp:"가져오기 및 내보내기", modelPic:"출력 미리보기, {p} % 완료", grams_missing:"그램 수 없음", from_file:"파일에서 그램 수 읽기", plate:"플레이트", platesT:"빌드 플레이트", plateHint:"지금 프린터에 있는 플레이트를 선택하세요. 출력 시간은 해당 플레이트에만 더해집니다.", plateNow:"프린터에 장착됨", plateAdd:"플레이트 추가", plateName:"플레이트 이름", plateHours:"{h}시간 출력", humT:"AMS 습도", humHint:"AMS마다 습도 센서와 상한을 선택하세요. 습도가 상한을 넘으면 알림을 받습니다.", humSensor:"센서", humMax:"상한 (%)", humOwn:"AMS 자체 센서", humReset:"초기화", maint:"정비", maintT:"프린터 정비", maintHint:"출력 시간은 여기에 기록된 출력에서 합산됩니다. 작업 시기가 되면 알림이 오며, 작업을 마친 뒤 완료를 누르세요.", maintKind:{plate:"빌드 플레이트 청소", lube:"로드와 리드 스크류 윤활", nozzle:"노즐 점검 또는 교체"}, maintDue:"필요", maintLeft:"{h}시간 남음", maintEvery:"{h}시간마다", maintLast:"마지막 완료 {d}", maintNever:"아직 안 함", maintDone:"완료", maintAdd:"작업 추가", maintName:"작업 이름", hoursL:"출력 시간", remove:"삭제", intervalH:"주기(시간)", projects:"프로젝트", projectsT:"프로젝트", projNew:"새 프로젝트", projName:"프로젝트 이름", customer:"고객", pieces:"수량", extraCost:"기타 비용(포장, 인건비 등)", margin:"마진(%)", note:"메모", closedL:"프로젝트 종료", activeProj:"새 출력 저장 위치", noneL:"— 없음 —", projCost:"필라멘트와 전기", projTotal:"총비용", projPrice:"판매 가격", projPiece:"개당", projProfit:"수익", projEmpty:"아직 프로젝트가 없습니다. 만들어서 출력을 묶고 얼마를 받아야 할지 확인하세요.", project:"프로젝트", projConfirm:"다시 누르면 삭제", prices:"/kg", pricesT:"kg당 가격", pricesHint:"스풀 가격과 순중량으로 계산하며, 이전에 구매한 빈 스풀도 포함합니다.", byBrandType:"브랜드 및 종류별", perKg:"/kg", pricesEmpty:"가격이 있는 스풀이 없습니다.", check:"재고 확인", checkT:"재고 확인", checkHint:"이 스풀들은 오랫동안 무게를 재지 않았습니다. 스풀째 저울에 올려 각각 무게를 재거나, 무게가 여전히 맞는지 확인하세요.", checkAgo:"{n}일 전 측정", checkNever:"측정한 적 없음", checkOk:"그대로 맞음", checkEmpty:"모든 스풀의 무게를 최근 {days}일 안에 측정했습니다.", report:"보고서", reportT:"월간 보고서", csv:"CSV 다운로드", pdf:"PDF / 인쇄", reportHint:"장부 정리를 위한 해당 월의 출력과 비용. PDF는 인쇄 창을 엽니다. 'PDF로 저장'을 선택하세요.", reportTotal:"합계", dateL:"날짜", gramsL:"그램", hoursH:"시간", pausedHint:"출력이 일시 중지되었습니다. 재개될 때까지 남은 시간이 멈춥니다.", failedHint:"출력에 실패했습니다. 프린터를 확인하세요.", printSuggest:"스풀 없는 그램에는 현재 슬롯에 있는 스풀이 제안됩니다. 저장하기 전에 확인하세요.", fmEmpty:"Bambu Handy나 Bambu Studio에서 스풀을 관리하시나요? Filament Manager에서 가져오세요.", noSpoolG:"스풀 없는 {g} g · 할당", pcL:"진행률 색상", pcMode:{accent:"강조 색상 (기본)", fixed:"단일 색상", thresholds:"진행률에 따라"}, colorL:"색상", stepFrom:"{n}단계: 시작 %", stepColor:"{n}단계: 색상", smooth:"색상 간 부드러운 전환", acL:"출력 중인 스풀의 테두리", acMode:{accent:"강조 색상 (기본)", filament:"필라멘트 색상", custom:"사용자 색상"}, backup:"백업", bkTitle:"백업 및 복원", bkHint:"백업에는 전체 재고가 포함됩니다: 스풀, 브랜드, 재료, 템플릿, 그리고 프린터별 슬롯, 출력, 월별 통계. 매일 밤 {dir}에 백업 파일도 저장되며(최근 7개 보관), Home Assistant 백업에도 재고가 포함됩니다.", bkDownload:"백업 다운로드", bkRestore:"백업에서 복원", bkFound:"{date} 백업: 스풀 {n}개, 출력 {p}건.", bkWarn:"복원하면 현재 재고가 대체됩니다. 현재 상태가 먼저 저장되므로 되돌릴 수 있습니다.", bkGo:"복원", bkDone:"스풀 {n}개를 복원했습니다. 이전 상태는 {file}(으)로 저장되었습니다.", bkBad:"이 파일은 이 통합의 백업이 아닙니다.", markOrdered:"주문함으로 표시", ordered:"주문함 {d}", kofi:"Ko-fi에서 후원", overview:"개요", stock:"재고", lastPrint:"마지막 출력", showMore:"더 보기", showLess:"접기", lowSpools:"거의 빈 스풀", templates:"템플릿", fromTpl:"템플릿에서", saveTpl:"템플릿으로 저장", tplSaved:"템플릿 저장됨: {name}", tplName:"템플릿 이름", tplHint:"템플릿은 색상을 제외한 스풀의 모든 것을 저장합니다: 브랜드, 재료, 표면, 순중량, 가격, 빈 스풀 무게. 스풀 상세에서 저장한 다음 스풀 추가 → 템플릿에서를 선택하세요.", noTpl:"아직 템플릿이 없습니다. 스풀을 열고 템플릿으로 저장을 누르세요.", byColor:"색상", leftPct:"{p} % 남음", cg:{white:"흰색", grey:"회색", black:"검정", beige:"베이지", brown:"갈색", red:"빨강", orange:"주황", yellow:"노랑", green:"초록", turquoise:"청록", blue:"파랑", purple:"보라", pink:"분홍"}, printHint:"각 부분을 실제로 출력한 스풀을 선택하고 필요하면 그램을 수정하세요. 스풀은 그램을 돌려받거나 잃습니다.", edited:"수정됨", stats:"통계", allTime:"전체 기간", dried:"건조일", driedToday:"오늘", dryDue:"건조 필요", daysAgo:"{n}일 전", humidity:"습도", noData:"이 기간에 출력이 없습니다", labels:"라벨", labelsT:"라벨 인쇄", labelsHint:"선택한 스풀용 QR 코드 라벨. 한 장에 인쇄해 잘라 쓰거나 라벨 프린터로 하나씩 인쇄하세요.", sheet:"A4 용지 (3 × 8)", roll:"라벨 프린터 (하나씩)", selAll:"전체", selNone:"없음", third:"세 번째 색상", collapse:"접기", fmSimilar:"비슷한 스풀이 재고에 있음", fmLinkTo:"기존 스풀과 연결", fmAsNew:"새 스풀로 추가", camBtn:"카메라로", camHint:"플래시 없이 자연광에서 스풀을 들고 원을 필라멘트로 채운 뒤 촬영을 누르세요. 광택, 실크, 투명 필라멘트는 근사치일 뿐입니다.", camNoLive:"실시간 카메라는 HTTPS가 필요합니다(예: Nabu Casa). 대신 사진을 찍으세요.", camCapture:"촬영", camPhoto:"사진 찍기", camWhite:"흰 종이로 보정", camReset:"보정 초기화", camWhiteHint:"같은 조명에서 원을 흰 종이에 맞추고 촬영을 누르거나 사진을 찍으세요.", camWhiteDone:"화이트 밸런스가 저장되었습니다. 이제 필라멘트를 촬영하세요.", camUse:"이 색상 사용", printersL:"프린터", groupBy:"그룹 기준", byMat:"재료", byBrand:"브랜드", byType:"브랜드 + 종류", allBrands:"모든 브랜드", noBrand:"브랜드 없음", fm:"Bambu Filament Manager", fmHint:"Bambu Handy 또는 Bambu Studio의 Filament Manager에 있는 스풀. 재고의 어떤 것도 덮어쓰지 않으며, 이미 있는 스풀은 무게를 유지합니다. 추가할 항목을 선택하세요.", fmNew:"새 스풀", fmSame:"이미 재고에 있을 수 있음", fmSameHint:"선택하면 그래도 다른 스풀로 추가합니다. 선택하지 않으면 내 스풀과 연결만 됩니다.", fmLinked:"스풀 {n}개는 이전에 가져왔으므로 건너뜁니다.", fmDiff:"무게가 다르며, 내 무게가 유지됩니다", fmDone:"{a}개 추가, {l}개 연결.", fmUndo:"마지막 가져오기 취소", fmUndone:"스풀 {r}개 제거, 그 사이 사용된 {k}개는 유지.", fmNothing:"가져올 새 항목이 없습니다.", label:"QR / NFC", labelHint:"라벨을 스풀에 붙이세요. Home Assistant 앱으로 QR 코드를 스캔하거나 태그 {id}를 NFC 스티커에 기록하세요. 스캔 후 휴대폰이 스풀을 어느 슬롯에 넣었는지 묻습니다.", print:"인쇄", copyTag:"태그 복사", copied:"복사됨", printer:"프린터", ams:"AMS 및 외부 스풀", low:"부족", shelf:"스풀 선반", history:"출력", code:"스풀 코드", add:"스풀 추가", edit:"수정", weigh:"무게 측정", save:"저장", cancel:"취소", del:"삭제", archive:"보관", close:"닫기", search:"색상, 브랜드, 코드 검색…", none:"— 스풀 없음 —", reports:"AMS 보고", unknown:"AMS가 {t}을(를) 보고하지만 슬롯에 재고 스풀이 없습니다.", changed:"AMS가 {n}과(와) 다른 색상을 보고합니다. 스풀을 바꿨나요?", isIt:"{n}인가요?", addAms:"AMS에서 새 스풀", empty:"비었음", showEmpty:"빈 스풀", gross:"저울 무게 (g)", tare:"빈 스풀 (g)", remember:"브랜드에 저장", result:"남은 양", revert:"되돌리기", reverted:"되돌림", unassigned:"슬롯 없음", printing:"출력 중", spools:"스풀", value:"가치", noSpools:"아직 스풀이 없습니다. 첫 스풀을 추가하세요.", confirmDel:"이 스풀을 영구 삭제할까요?", estimate:"추정", scaleHint:"스풀을 저울에 올리고 무게를 입력하세요. 남은 필라멘트는 빈 스풀 무게로 계산됩니다.", byScale:"무게 기준 {r} 남음 ({g} − 빈 스풀 {t})", cost:"출력 비용", lastCost:"마지막 출력 비용", costMat:"필라멘트", costEnergy:"에너지", measured:"측정됨", guessed:"가격 없는 스풀, 평균 사용", brands:"브랜드", newBrand:"+ 새 브랜드…", brandName:"브랜드 이름", abbr:"코드 약어", abbrHint:"스풀 코드에 추가됩니다, 예: A-BLA-{a}.", brandsHint:"브랜드를 눌러 약어나 빈 스풀 무게를 변경하거나 새 브랜드를 입력하세요.", exportCsv:"CSV 내보내기", importCsv:"CSV 가져오기", importTitle:"CSV에서 스풀 가져오기", importHint:"머리글 행이 있는 CSV 파일: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. CSV 내보내기로 만든 파일은 그대로 사용할 수 있습니다. 빈 셀은 값을 그대로 둡니다.", importFound:"파일에 스풀 {n}개: 새 스풀 {a}개, 이미 재고에 {u}개.", updateExisting:"이미 재고에 있는 스풀 업데이트", doImport:"가져오기", importDone:"{a}개 추가, {u}개 업데이트, {s}개 건너뜀.", importRow:"{r}행: {e}", importNone:"파일에서 스풀을 찾을 수 없습니다.", month:"이번 달", printsN:"출력", tareSrc:{spool:"이 스풀로 측정", brand:"브랜드로 측정", web:"브랜드의 알려진 값 (±10 g)", generic:"일반 추정치"}, all:"전체", slot:"슬롯", nothing:"아직 출력한 것이 없습니다.", ext:"외부", hideExt:"외부 스풀 숨기기", shelfDisp:"버튼과 필터 없이 표시 전용 선반", st:{running:"출력 중", pause:"일시 중지", prepare:"준비 중", slicing:"슬라이싱", init:"시작 중", finish:"완료", failed:"실패", idle:"대기", offline:"오프라인", unknown:"알 수 없음"}, left:"남음", doneAt:"완료 예정", perJob:"작업 그램", needs:"추가 필요", nozzle:"노즐", bed:"베드", target:"목표", layer:"레이어", notEnough:"부족: 약 {g} g 모자람", camLive:"프린터 카메라, 실시간 화면 열기", subSpool:"다른 스풀이면 충분합니다: {spool}", feeds:"{s} 공급", materials:"재료", newMaterial:"+ 새 재료", matName:"재료 이름", codeStart:"코드 시작", codeStartHint:"이 재료의 코드는 {p}(으)로 시작합니다, 예: {p}-BLA-BL", matsHint:"기본 재료와 자체 재료. 자체 재료를 클릭하면 코드 시작 부분을 변경할 수 있습니다.", removeMat:"제거", grp:{basic:"일상용", tech:"엔지니어링 (밀폐형 프린터)", hot:"고온", support:"서포트", own:"자체", other:"기타"}, need:{enclosure:"밀폐형 프린터 권장", hardened:"경화 노즐", dry:"출력 전 건조", hot:"고온 프린터 필요"}, scheme:"색 구성", schemes:{default:"Home Assistant", bambu:"Bambu 다크", bambu_light:"Bambu 라이트"}, sectionsL:"섹션", cardTitle:"제목", bySlot:"슬롯별 · 스풀에 있음 / 추가 필요", codePh:"스풀 코드, 예: A-BLA-BL-2", codeHint:"스풀 라벨의 코드를 입력하면 스풀을 찾아 슬롯에 넣을 수 있습니다.", notFound:"스풀 {c}이(가) 재고에 없습니다.", newWithCode:"새 스풀 {c} 추가", toSlot:"슬롯에 넣기", inSlot:"{s}에 있음", allAbove:"모든 색상이 {g} 이상입니다.", spool1:"스풀", spoolsN:"스풀", fromAms:"AMS에서 불러오기", statWeek:"주", statMonth:"월", statYear:"연", costTotal:"비용", grams:"사용한 필라멘트", successRate:"성공률", failedN:"실패", cancelledN:"취소됨", wasted:"낭비", wasteRow:"{g} 낭비", topPrints:"가장 비싼 출력", weekNote:"주간 내역은 출력 목록에서 가져옵니다.", cancelled:"취소됨", resultP:"결과"},
  "zh-Hant": {title:"Filament Organiser", chamber:"腔室", nozzleL:"左噴嘴", nozzleR:"右噴嘴", speedL:"速度", fanL:"風扇", lightL:"印表機照明燈", pauseP:"暫停", resumeP:"繼續", stopP:"停止", stopAsk:"要停止列印嗎？停止後無法繼續。", stopYes:"停止列印", stopNo:"繼續列印", setT:"設定", lowerT:"降低", higherT:"升高", spoolIn:"槽位中的料盤", spoolMore:"料盤詳情", modelL:"印表機圖片", modelAuto:"依已連接的印表機", stockT:"庫存", lookL:"外觀", lookUser:"依各使用者的選擇", lookNew:"新版", lookClassic:"經典版", lookMenu:"經典外觀", lookTry:"試試新外觀", miniOpen:"開啟 Filament Organiser", gallery:"圖庫", galleryEmpty:"從下一次列印起，模型圖片將顯示在這裡。", ready:"印表機已就緒", onSpool:"料盤上有 {g}，列印後剩餘 {r}", lowOnly:"僅顯示這些", showAll:"顯示全部", fnAll:"全部功能", camera:"相機", impExp:"匯入與匯出", modelPic:"列印預覽，已完成 {p} %", grams_missing:"缺少克數", from_file:"從檔案讀取克數", plate:"列印板", platesT:"列印板", plateHint:"選擇目前裝在印表機中的列印板。列印時數只計入該列印板。", plateNow:"在印表機中", plateAdd:"新增列印板", plateName:"列印板名稱", plateHours:"已列印 {h} 小時", humT:"AMS 濕度", humHint:"為每個 AMS 選擇濕度感測器和上限。濕度超過上限時你會收到通知。", humSensor:"感測器", humMax:"上限（%）", humOwn:"AMS 本身的感測器", humReset:"重設", maint:"保養", maintT:"印表機保養", maintHint:"列印時數根據此處記錄的列印累計。任務到期時你會收到通知；完成後點選「完成」。", maintKind:{plate:"清潔列印板", lube:"潤滑導桿和導螺桿", nozzle:"檢查或更換噴嘴"}, maintDue:"到期", maintLeft:"還剩 {h} 小時", maintEvery:"每 {h} 小時", maintLast:"上次完成 {d}", maintNever:"尚未完成", maintDone:"完成", maintAdd:"新增任務", maintName:"任務名稱", hoursL:"列印時數", remove:"移除", intervalH:"間隔（小時）", projects:"專案", projectsT:"專案", projNew:"新專案", projName:"專案名稱", customer:"客戶", pieces:"件數", extraCost:"其他成本（包裝、人工…）", margin:"利潤率（%）", note:"備註", closedL:"專案已結案", activeProj:"新列印放入", noneL:"— 無 —", projCost:"線材和電費", projTotal:"總成本", projPrice:"售價", projPiece:"單件", projProfit:"利潤", projEmpty:"還沒有專案。建立一個來歸集列印並查看該如何定價。", project:"專案", projConfirm:"再點一次以移除", prices:"/kg", pricesT:"每 kg 價格", pricesHint:"根據料盤價格和淨重計算，包括你之前購買的空料盤。", byBrandType:"依品牌和類型", perKg:"/kg", pricesEmpty:"還沒有料盤設定價格。", check:"庫存檢查", checkT:"庫存檢查", checkHint:"這些料盤很久沒有稱重了。請連同料盤一起放在秤上逐個稱重，或確認重量仍然正確。", checkAgo:"{n} 天前稱重", checkNever:"從未稱重", checkOk:"仍然正確", checkEmpty:"所有料盤在最近 {days} 天內都已稱重。", report:"報表", reportT:"月報表", csv:"下載 CSV", pdf:"PDF / 列印", reportHint:"該月的列印和成本，方便記帳。PDF 會開啟列印視窗：選擇「另存為 PDF」。", reportTotal:"合計", dateL:"日期", gramsL:"克數", hoursH:"小時", pausedHint:"列印已暫停。恢復前剩餘時間不會減少。", failedHint:"列印失敗。請檢查印表機。", printSuggest:"沒有料盤的克數會建議使用目前槽位中的料盤。儲存前請檢查。", fmEmpty:"你在 Bambu Handy 或 Bambu Studio 中管理料盤嗎？可從 Filament Manager 匯入。", noSpoolG:"{g} g 無料盤 · 分配", pcL:"進度顏色", pcMode:{accent:"強調色（預設）", fixed:"單一顏色", thresholds:"依進度"}, colorL:"顏色", stepFrom:"第 {n} 段：從 %", stepColor:"第 {n} 段：顏色", smooth:"顏色之間平滑過渡", acL:"列印中料盤的邊框", acMode:{accent:"強調色（預設）", filament:"線材顏色", custom:"自訂顏色"}, backup:"備份", bkTitle:"備份與還原", bkHint:"備份包含整個庫存：料盤、品牌、材料、範本，以及每台印表機的槽位、列印紀錄和每月統計。每天夜裡還會在 {dir} 儲存一個備份檔案（保留最近 7 個），Home Assistant 的備份也包含庫存。", bkDownload:"下載備份", bkRestore:"從備份還原", bkFound:"{date} 的備份：{n} 個料盤，{p} 次列印。", bkWarn:"還原會取代目前的庫存。目前狀態會先儲存，因此可以復原。", bkGo:"還原", bkDone:"已還原 {n} 個料盤。先前的狀態已儲存為 {file}。", bkBad:"此檔案不是本整合的備份。", markOrdered:"標記為已訂購", ordered:"已訂購 {d}", kofi:"在 Ko-fi 上支持", overview:"概覽", stock:"庫存", lastPrint:"上次列印", showMore:"顯示更多", showLess:"收合", lowSpools:"快用完的料盤", templates:"範本", fromTpl:"從範本", saveTpl:"儲存為範本", tplSaved:"範本已儲存：{name}", tplName:"範本名稱", tplHint:"範本會保存料盤除顏色外的所有資訊：品牌、材料、表面、淨重、價格和空盤重量。在料盤詳情中儲存範本，然後在「新增料盤 → 從範本」中選擇。", noTpl:"尚無範本。開啟一個料盤並點選「儲存為範本」。", byColor:"顏色", leftPct:"剩餘 {p} %", cg:{white:"白色", grey:"灰色", black:"黑色", beige:"米色", brown:"棕色", red:"紅色", orange:"橙色", yellow:"黃色", green:"綠色", turquoise:"青色", blue:"藍色", purple:"紫色", pink:"粉紅色"}, printHint:"為每個部分選擇實際列印它的料盤，如有需要可修正克數。料盤會退回或扣除相應的克數。", edited:"已編輯", stats:"統計", allTime:"全部期間", dried:"烘乾日期", driedToday:"今天", dryDue:"需烘乾", daysAgo:"{n} 天前", humidity:"濕度", noData:"此期間沒有列印", labels:"標籤", labelsT:"列印標籤", labelsHint:"為勾選的料盤產生帶 QR 碼的標籤。可列印在一張紙上再剪開，或用標籤機逐張列印。", sheet:"A4 紙（3 × 8）", roll:"標籤機（逐張）", selAll:"全部", selNone:"全不選", third:"第三種顏色", collapse:"收合", fmSimilar:"庫存中有類似料盤", fmLinkTo:"連結到現有料盤", fmAsNew:"新增為新料盤", camBtn:"用相機辨識", camHint:"在自然光下（不開閃光燈）拿著料盤，讓線材填滿圓圈，然後點「拍攝」。亮面、絲綢和透明線材只能得到近似顏色。", camNoLive:"即時相機需要 HTTPS（例如 Nabu Casa）。可以改為拍照。", camCapture:"拍攝", camPhoto:"拍照", camWhite:"用白紙校正", camReset:"清除校正", camWhiteHint:"在相同光線下把圓圈對準白紙，點「拍攝」或拍照。", camWhiteDone:"白平衡已儲存。現在拍攝線材。", camUse:"使用此顏色", printersL:"印表機", groupBy:"分組方式", byMat:"材料", byBrand:"品牌", byType:"品牌 + 類型", allBrands:"所有品牌", noBrand:"無品牌", fm:"Bambu 線材管理器", fmHint:"來自 Bambu Handy 或 Bambu Studio 線材管理器的料盤。不會覆寫你庫存中的任何內容：已有料盤保留原有重量。勾選要新增的料盤。", fmNew:"新料盤", fmSame:"可能已在庫存中", fmSameHint:"勾選則仍作為另一個料盤新增。不勾選則只與你的料盤連結。", fmLinked:"{n} 個料盤之前已匯入，將略過。", fmDiff:"重量不同，保留你的重量", fmDone:"已新增 {a}，已連結 {l}。", fmUndo:"撤銷上次匯入", fmUndone:"已移除 {r} 個料盤，{k} 個因期間已使用而保留。", fmNothing:"沒有新的可匯入內容。", label:"QR 碼 / NFC", labelHint:"把標籤貼在料盤上。用 Home Assistant App 掃描 QR 碼，或把標籤 {id} 寫入 NFC 貼紙。掃描後手機會詢問料盤放進了哪個槽位。", print:"列印", copyTag:"複製標籤", copied:"已複製", printer:"印表機", ams:"AMS 和外掛料盤", low:"即將用完", shelf:"料盤架", history:"列印紀錄", code:"料盤代碼", add:"新增料盤", edit:"編輯", weigh:"秤重", save:"儲存", cancel:"取消", del:"刪除", archive:"封存", close:"關閉", search:"搜尋顏色、品牌、代碼…", none:"— 無料盤 —", reports:"AMS 回報", unknown:"AMS 回報 {t}，但槽位中沒有庫存料盤。", changed:"AMS 回報的顏色與 {n} 不同。料盤換過了嗎？", isIt:"是 {n} 嗎？", addAms:"從 AMS 新增料盤", empty:"已空", showEmpty:"已空", gross:"秤上重量（g）", tare:"空盤（g）", remember:"記住此品牌", result:"剩餘", revert:"撤銷", reverted:"已撤銷", unassigned:"無槽位", printing:"列印中", spools:"個料盤", value:"價值", noSpools:"尚無料盤。新增第一個吧。", confirmDel:"永久刪除此料盤？", estimate:"估計", scaleHint:"將料盤放在秤上並輸入重量。剩餘線材會根據空盤重量計算。", byScale:"依重量剩餘 {r}（{g} − 空盤 {t}）", cost:"列印成本", lastCost:"上次列印成本", costMat:"線材", costEnergy:"電費", measured:"實測", guessed:"料盤無價格，使用平均值", brands:"品牌", newBrand:"+ 新品牌…", brandName:"品牌名稱", abbr:"代碼縮寫", abbrHint:"加入料盤代碼，例如 A-BLA-{a}。", brandsHint:"點選品牌以變更縮寫或空盤重量，或輸入新品牌。", exportCsv:"匯出 CSV", importCsv:"匯入 CSV", importTitle:"從 CSV 匯入料盤", importHint:"帶標題列的 CSV 檔案：code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note。「匯出 CSV」產生的檔案可直接使用。空白儲存格保持原值。", importFound:"檔案中有 {n} 個料盤：{a} 個新的，{u} 個已在庫存中。", updateExisting:"更新已在庫存中的料盤", doImport:"匯入", importDone:"已新增 {a}，已更新 {u}，已略過 {s}。", importRow:"第 {r} 列：{e}", importNone:"檔案中找不到料盤。", month:"本月", printsN:"次列印", tareSrc:{spool:"此料盤實測", brand:"此品牌實測", web:"品牌已知值（±10 g）", generic:"一般估計"}, all:"全部", slot:"槽位", nothing:"尚未列印任何內容。", ext:"外掛", hideExt:"隱藏外掛料盤", shelfDisp:"料架僅供展示，不顯示按鈕和篩選器", st:{running:"列印中", pause:"已暫停", prepare:"準備中", slicing:"切片中", init:"啟動中", finish:"已完成", failed:"失敗", idle:"閒置", offline:"離線", unknown:"未知"}, left:"剩餘", doneAt:"完成於", perJob:"本任務克數", needs:"仍需", nozzle:"噴嘴", bed:"熱床", target:"目標", layer:"層", notEnough:"不足：約缺 {g} g", camLive:"印表機攝影機，開啟即時畫面", subSpool:"另一個料盤的線材足夠：{spool}", feeds:"供料 {s}", materials:"材料", newMaterial:"+ 新材料", matName:"材料名稱", codeStart:"代碼開頭", codeStartHint:"此材料的代碼以 {p} 開頭，例如 {p}-BLA-BL", matsHint:"內建材料和自訂材料。點選自訂材料可變更其代碼開頭。", removeMat:"移除", grp:{basic:"日常", tech:"工程（封閉式印表機）", hot:"高溫", support:"支撐", own:"自訂", other:"其他"}, need:{enclosure:"最好使用封閉式印表機", hardened:"硬化噴嘴", dry:"列印前需烘乾", hot:"需要高溫印表機"}, scheme:"配色方案", schemes:{default:"Home Assistant", bambu:"Bambu 深色", bambu_light:"Bambu 淺色"}, sectionsL:"區塊", cardTitle:"標題", bySlot:"依槽位 · 料盤上 / 仍需", codePh:"料盤代碼，例如 A-BLA-BL-2", codeHint:"輸入料盤標籤上的代碼來找到它並放入槽位。", notFound:"庫存中沒有料盤 {c}。", newWithCode:"新增料盤 {c}", toSlot:"放入槽位", inSlot:"在 {s}", allAbove:"所有顏色都高於 {g}。", spool1:"個料盤", spoolsN:"個料盤", fromAms:"從 AMS 載入", statWeek:"週", statMonth:"月", statYear:"年", costTotal:"成本", grams:"耗材用量", successRate:"成功率", failedN:"失敗", cancelledN:"已取消", wasted:"浪費", wasteRow:"浪費 {g}", topPrints:"最貴的列印", weekNote:"每週明細來自列印清單。", cancelled:"已取消", resultP:"結果"},
  tr: {title:"Filament Organiser", chamber:"hazne", nozzleL:"sol nozül", nozzleR:"sağ nozül", speedL:"hız", fanL:"fan", lightL:"Yazıcı ışığı", pauseP:"Duraklat", resumeP:"Devam et", stopP:"Durdur", stopAsk:"Baskı durdurulsun mu? Sonradan devam ettirilemez.", stopYes:"Baskıyı durdur", stopNo:"Baskıya devam et", setT:"Ayarla", lowerT:"Düşür", higherT:"Yükselt", spoolIn:"Yuvadaki makara", spoolMore:"Makara ayrıntıları", modelL:"Yazıcı görseli", modelAuto:"Bağlı yazıcıya göre", stockT:"Stok", lookL:"Görünüm", lookUser:"Her kullanıcının seçimine göre", lookNew:"Yeni", lookClassic:"Klasik", lookMenu:"Klasik görünüm", lookTry:"Yeni görünümü dene", miniOpen:"Filament Organiser'ı aç", gallery:"Galeri", galleryEmpty:"Model görselleri bir sonraki baskıdan itibaren burada görünür.", ready:"Yazıcı hazır", onSpool:"Makarada {g} var, baskıdan sonra {r} kalacak", lowOnly:"Yalnızca bunları göster", showAll:"Tümünü göster", fnAll:"Tüm işlevler", camera:"Kamera", impExp:"İçe ve dışa aktarma", modelPic:"Baskı önizlemesi, %{p} tamamlandı", grams_missing:"Gramlar eksik", from_file:"Gramları dosyadan oku", plate:"Plaka", platesT:"Baskı plakaları", plateHint:"Şu anda yazıcıda olan plakayı seçin. Baskı saatleri yalnızca o plakaya eklenir.", plateNow:"Yazıcıda", plateAdd:"Plaka ekle", plateName:"Plaka adı", plateHours:"{h} saat baskı", humT:"AMS nemi", humHint:"Her AMS için bir nem sensörü ve sınır seçin. Nem sınırın üzerine çıktığında bildirim alırsınız.", humSensor:"Sensör", humMax:"Sınır (%)", humOwn:"AMS'nin sensörü", humReset:"Sıfırla", maint:"Bakım", maintT:"Yazıcı bakımı", maintHint:"Baskı saatleri burada kaydedilen baskılardan toplanır. Bir görevin zamanı gelince bildirim alırsınız; yaptıktan sonra Tamam'a dokunun.", maintKind:{plate:"Baskı plakasını temizle", lube:"Milleri ve vidalı milleri yağla", nozzle:"Nozulu kontrol et veya değiştir"}, maintDue:"Zamanı geldi", maintLeft:"{h} saat kaldı", maintEvery:"Her {h} saatte", maintLast:"Son yapılan: {d}", maintNever:"Henüz yapılmadı", maintDone:"Tamam", maintAdd:"Görev ekle", maintName:"Görev adı", hoursL:"Baskı saatleri", remove:"Kaldır", intervalH:"Aralık (saat)", projects:"Projeler", projectsT:"Projeler", projNew:"Yeni proje", projName:"Proje adı", customer:"Müşteri", pieces:"Adet", extraCost:"Diğer maliyetler (ambalaj, işçilik…)", margin:"Kâr marjı (%)", note:"Not", closedL:"Proje kapalı", activeProj:"Yeni baskılar şuraya gider", noneL:"— yok —", projCost:"Filament ve enerji", projTotal:"Toplam maliyet", projPrice:"Satış fiyatı", projPiece:"Adet başına", projProfit:"Kâr", projEmpty:"Henüz proje yok. Baskıları gruplamak ve ne kadar isteyeceğinizi görmek için bir tane oluşturun.", project:"Proje", projConfirm:"Kaldırmak için tekrar dokunun", prices:"/kg", pricesT:"Kg başına fiyat", pricesHint:"Makara fiyatlarından ve net ağırlıklardan hesaplanır; daha önce satın aldığınız boş makaralar dahildir.", byBrandType:"Marka ve türe göre", perKg:"/kg", pricesEmpty:"Henüz hiçbir makaranın fiyatı yok.", check:"Stok kontrolü", checkT:"Stok kontrolü", checkHint:"Bu makaralar uzun süredir tartılmadı. Her birini makarasıyla birlikte tartıya koyarak tartın veya ağırlığın hâlâ doğru olduğunu onaylayın.", checkAgo:"{n} gün önce tartıldı", checkNever:"hiç tartılmadı", checkOk:"Hâlâ doğru", checkEmpty:"Tüm makaralar son {days} gün içinde tartıldı.", report:"Rapor", reportT:"Aylık rapor", csv:"CSV indir", pdf:"PDF / yazdır", reportHint:"Muhasebeniz için ayın baskıları ve maliyetleri. PDF yazdırma penceresini açar: PDF olarak kaydet'i seçin.", reportTotal:"Toplam", dateL:"Tarih", gramsL:"Gram", hoursH:"Saat", pausedHint:"Baskı duraklatıldı. Kalan süre devam edene kadar durur.", failedHint:"Baskı başarısız oldu. Yazıcıyı kontrol edin.", printSuggest:"Makarasız gramlar için şu an yuvada olan makara önerilir. Kaydetmeden önce kontrol edin.", fmEmpty:"Makaralarınızı Bambu Handy veya Bambu Studio'da mı tutuyorsunuz? Onları Filament Manager'dan içe aktarın.", noSpoolG:"{g} g makarasız · ata", pcL:"İlerleme rengi", pcMode:{accent:"Vurgu rengi (varsayılan)", fixed:"Tek renk", thresholds:"İlerlemeye göre"}, colorL:"Renk", stepFrom:"Adım {n}: % itibaren", stepColor:"Adım {n}: renk", smooth:"Renkler arasında yumuşak geçiş", acL:"Basan makaranın çerçevesi", acMode:{accent:"Vurgu rengi (varsayılan)", filament:"Filament rengi", custom:"Özel renk"}, backup:"Yedek", bkTitle:"Yedekle ve geri yükle", bkHint:"Bir yedek tüm stoku içerir: makaralar, markalar, malzemeler, şablonlar ve her yazıcı için yuvalar, baskılar ve aylık istatistikler. Her gece {dir} içine de bir yedek dosyası kaydedilir (son 7'si tutulur) ve Home Assistant yedekleri de stoku içerir.", bkDownload:"Yedeği indir", bkRestore:"Yedekten geri yükle", bkFound:"{date} tarihli yedek: {n} makara, {p} baskı.", bkWarn:"Geri yükleme mevcut stoku değiştirir. Mevcut durum önce kaydedilir, böylece geri dönebilirsiniz.", bkGo:"Geri yükle", bkDone:"{n} makara geri yüklendi. Önceki durum {file} olarak kaydedildi.", bkBad:"Bu dosya bu entegrasyonun yedeği değil.", markOrdered:"Sipariş edildi olarak işaretle", ordered:"Sipariş edildi {d}", kofi:"Ko-fi'de destekle", overview:"Genel bakış", stock:"Stokta", lastPrint:"Son baskı", showMore:"Daha fazla göster", showLess:"Daha az göster", lowSpools:"Neredeyse boş makaralar", templates:"Şablonlar", fromTpl:"Şablondan", saveTpl:"Şablon olarak kaydet", tplSaved:"Şablon kaydedildi: {name}", tplName:"Şablon adı", tplHint:"Şablon, bir makaranın renk dışındaki her şeyini tutar: marka, malzeme, yüzey, net ağırlık, fiyat ve boş makara ağırlığı. Makara ayrıntılarında kaydedin, sonra Makara ekle → Şablondan içinde seçin.", noTpl:"Henüz şablon yok. Bir makara açın ve Şablon olarak kaydet'e dokunun.", byColor:"Renk", leftPct:"%{p} kaldı", cg:{white:"Beyaz", grey:"Gri", black:"Siyah", beige:"Bej", brown:"Kahverengi", red:"Kırmızı", orange:"Turuncu", yellow:"Sarı", green:"Yeşil", turquoise:"Turkuaz", blue:"Mavi", purple:"Mor", pink:"Pembe"}, printHint:"Her parçayı gerçekten basan makarayı seçin ve gerekirse gramları düzeltin. Makaralar gramlarını geri alır veya kaybeder.", edited:"düzenlendi", stats:"İstatistikler", allTime:"Tüm zamanlar", dried:"Kurutuldu", driedToday:"Bugün", dryDue:"Kurut", daysAgo:"{n} gün önce", humidity:"Nem", noData:"Bu dönemde baskı yok", labels:"Etiketler", labelsT:"Etiket yazdır", labelsHint:"İşaretli makaralar için QR kodlu etiketler. Bir sayfaya yazdırıp kesin veya etiket yazıcısında tek tek yazdırın.", sheet:"A4 sayfa (3 × 8)", roll:"Etiket yazıcısı (tek tek)", selAll:"Tümü", selNone:"Hiçbiri", third:"Üçüncü renk", collapse:"Daralt", fmSimilar:"stokta benzer bir makara var", fmLinkTo:"Mevcut bir makarayla bağla", fmAsNew:"yeni makara olarak ekle", camBtn:"Kameradan", camHint:"Makarayı flaş olmadan gün ışığında tutun, daireyi filamentle doldurun ve Çek'e dokunun. Parlak, ipek ve şeffaf filament yalnızca yaklaşık olur.", camNoLive:"Canlı kamera HTTPS gerektirir (örneğin Nabu Casa). Bunun yerine fotoğraf çekin.", camCapture:"Çek", camPhoto:"Fotoğraf çek", camWhite:"Beyaz kağıtla kalibre et", camReset:"Kalibrasyonu sıfırla", camWhiteHint:"Daireyi aynı ışıkta beyaz kağıda tutun ve Çek'e dokunun veya fotoğraf çekin.", camWhiteDone:"Beyaz dengesi kaydedildi. Şimdi filamenti çekin.", camUse:"Bu rengi kullan", printersL:"Yazıcılar", groupBy:"Gruplama", byMat:"Malzeme", byBrand:"Marka", byType:"Marka + tür", allBrands:"Tüm markalar", noBrand:"Markasız", fm:"Bambu Filament Manager", fmHint:"Bambu Handy veya Bambu Studio'daki Filament Manager'dan makaralar. Stokunuzda hiçbir şeyin üzerine yazılmaz: mevcut makaralar ağırlıklarını korur. Eklenecekleri işaretleyin.", fmNew:"Yeni makaralar", fmSame:"Muhtemelen zaten stokta", fmSameHint:"Yine de başka bir makara olarak eklemek için işaretleyin. İşaretsizse yalnızca makaranızla bağlanır.", fmLinked:"{n} makara daha önce içe aktarıldı ve atlandı.", fmDiff:"Ağırlıklar farklı, sizin ağırlığınız korunur", fmDone:"{a} eklendi, {l} bağlandı.", fmUndo:"Son içe aktarmayı geri al", fmUndone:"{r} makara kaldırıldı, {k} bu arada kullanıldığı için tutuldu.", fmNothing:"İçe aktarılacak yeni bir şey yok.", label:"QR / NFC", labelHint:"Etiketi makaraya yapıştırın. QR kodunu Home Assistant uygulamasıyla tarayın veya {id} etiketini bir NFC çıkartmasına yazın. Taramadan sonra telefonunuz makaranın hangi yuvaya gittiğini sorar.", print:"Yazdır", copyTag:"Etiketi kopyala", copied:"Kopyalandı", printer:"Yazıcı", ams:"AMS ve harici makara", low:"Azalıyor", shelf:"Makara rafı", history:"Baskılar", code:"Makara kodu", add:"Makara ekle", edit:"Düzenle", weigh:"Tart", save:"Kaydet", cancel:"İptal", del:"Sil", archive:"Arşivle", close:"Kapat", search:"Renk, marka, kod ara…", none:"— makara yok —", reports:"AMS'de", unknown:"AMS {t} bildiriyor, ancak yuvada stoktan makara yok.", changed:"AMS {n} ile farklı bir renk bildiriyor. Makara değiştirildi mi?", isIt:"Bu {n} mi?", addAms:"AMS'den yeni makara", empty:"Boş", showEmpty:"boş", gross:"Terazideki ağırlık (g)", tare:"Boş makara (g)", remember:"Marka için hatırla", result:"Kalan", revert:"Geri al", reverted:"geri alındı", unassigned:"yuvasız", printing:"basıyor", spools:"makara", value:"değer", noSpools:"Henüz makara yok. İlkini ekleyin.", confirmDel:"Bu makara kalıcı olarak silinsin mi?", estimate:"tahmin", scaleHint:"Makarayı teraziye koyun ve ağırlığı yazın. Kalan filament boş makara ağırlığından hesaplanır.", byScale:"Ağırlığa göre {r} kaldı ({g} − {t} boş makara)", cost:"baskı maliyeti", lastCost:"son baskı maliyeti", costMat:"filament", costEnergy:"enerji", measured:"ölçüldü", guessed:"fiyatsız makara, ortalama kullanıldı", brands:"Markalar", newBrand:"+ Yeni marka…", brandName:"Marka adı", abbr:"Kod kısaltması", abbrHint:"Makara koduna eklenir, ör. A-BLA-{a}.", brandsHint:"Kısaltmasını veya boş makara ağırlığını değiştirmek için bir markaya dokunun ya da yeni bir marka yazın.", exportCsv:"CSV dışa aktar", importCsv:"CSV içe aktar", importTitle:"CSV'den makara içe aktar", importHint:"Başlık satırı olan bir CSV dosyası: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. CSV dışa aktar dosyası olduğu gibi uyar. Boş hücreler değeri olduğu gibi bırakır.", importFound:"Dosyada {n} makara: {a} yeni, {u} zaten stokta.", updateExisting:"Zaten stokta olan makaraları güncelle", doImport:"İçe aktar", importDone:"{a} eklendi, {u} güncellendi, {s} atlandı.", importRow:"Satır {r}: {e}", importNone:"Dosyada makara bulunamadı.", month:"Bu ay", printsN:"baskı", tareSrc:{spool:"bu makara için tartıldı", brand:"marka için tartıldı", web:"markanın bilinen değeri (±10 g)", generic:"genel tahmin"}, all:"Tümü", slot:"Yuva", nothing:"Henüz baskı yok.", ext:"Harici", hideExt:"Harici makarayı gizle", shelfDisp:"Raf yalnızca görüntüleme için, düğmeler ve filtreler olmadan", st:{running:"Basıyor", pause:"Duraklatıldı", prepare:"Hazırlanıyor", slicing:"Dilimleniyor", init:"Başlatılıyor", finish:"Bitti", failed:"Başarısız", idle:"Boşta", offline:"Çevrimdışı", unknown:"Bilinmiyor"}, left:"kaldı", doneAt:"bitiş", perJob:"iş için gram", needs:"hâlâ gerekli", nozzle:"nozül", bed:"tabla", target:"hedef", layer:"katman", notEnough:"Yetersiz: yaklaşık {g} g eksik", camLive:"Yazıcı kamerası, canlı görüntüyü aç", subSpool:"Başka bir makara yeterli: {spool}", feeds:"besliyor {s}", materials:"Malzemeler", newMaterial:"+ Yeni malzeme", matName:"Malzeme adı", codeStart:"Kod başlangıcı", codeStartHint:"Bu malzemenin kodları {p} ile başlar, ör. {p}-BLA-BL", matsHint:"Yerleşik malzemeler ve kendi malzemeleriniz. Kod başlangıcını değiştirmek için kendi malzemenize tıklayın.", removeMat:"Kaldır", grp:{basic:"Günlük", tech:"Mühendislik (kapalı yazıcı)", hot:"Yüksek sıcaklık", support:"Destek", own:"Kendi", other:"Diğer"}, need:{enclosure:"en iyisi kapalı yazıcıda", hardened:"sertleştirilmiş nozül", dry:"baskıdan önce kurutun", hot:"yüksek sıcaklık yazıcısı gerekir"}, scheme:"Renk şeması", schemes:{default:"Home Assistant", bambu:"Bambu koyu", bambu_light:"Bambu açık"}, sectionsL:"Bölümler", cardTitle:"Başlık", bySlot:"Yuvaya göre · makarada / hâlâ gerekli", codePh:"Makara kodu, ör. A-BLA-BL-2", codeHint:"Makarayı bulup bir yuvaya koymak için etiketindeki kodu yazın.", notFound:"{c} makarası stokta yok.", newWithCode:"Yeni makara ekle: {c}", toSlot:"Yuvaya", inSlot:"{s} içinde", allAbove:"Tüm renkler {g} üzerinde.", spool1:"makara", spoolsN:"makara", fromAms:"AMS'den yükle", statWeek:"Hafta", statMonth:"Ay", statYear:"Yıl", costTotal:"Maliyet", grams:"Kullanılan filament", successRate:"Başarı oranı", failedN:"Başarısız", cancelledN:"İptal edildi", wasted:"Boşa giden", wasteRow:"{g} boşa gitti", topPrints:"En pahalı baskılar", weekNote:"Haftalık döküm baskı listesinden gelir.", cancelled:"İptal edildi", resultP:"Sonuç"},
  hr: {title:"Filament Organiser", chamber:"komora", nozzleL:"lijeva mlaznica", nozzleR:"desna mlaznica", speedL:"brzina", fanL:"ventilator", lightL:"Svjetlo pisača", pauseP:"Pauziraj", resumeP:"Nastavi", stopP:"Zaustavi", stopAsk:"Zaustaviti ispis? Nakon toga ga nije moguće nastaviti.", stopYes:"Zaustavi ispis", stopNo:"Nastavi ispisivati", setT:"Postavi", lowerT:"Smanji", higherT:"Povećaj", spoolIn:"Kolut u utoru", spoolMore:"Pojedinosti o kolutu", modelL:"Slika pisača", modelAuto:"Prema povezanom pisaču", stockT:"Zaliha", lookL:"Izgled", lookUser:"Prema odabiru svakog korisnika", lookNew:"Novi", lookClassic:"Klasični", lookMenu:"Klasični izgled", lookTry:"Isprobaj novi izgled", miniOpen:"Otvori Filament Organiser", gallery:"Galerija", galleryEmpty:"Slike modela pojavljivat će se ovdje od sljedećeg ispisa.", ready:"Pisač je spreman", onSpool:"Na kolutu je {g}, nakon ispisa ostaje {r}", lowOnly:"Prikaži samo ove", showAll:"Prikaži sve", fnAll:"Sve funkcije", camera:"Kamera", impExp:"Uvoz i izvoz", modelPic:"Pregled ispisa, dovršeno {p} %", grams_missing:"Nedostaju grami", from_file:"Pročitaj grame iz datoteke", plate:"Ploča", platesT:"Podloge za ispis", plateHint:"Odaberite podlogu koja je sada u pisaču. Sati ispisa dodaju se samo toj podlozi.", plateNow:"U pisaču", plateAdd:"Dodaj podlogu", plateName:"Naziv podloge", plateHours:"ispisano {h} h", humT:"Vlaga AMS-a", humHint:"Odaberite senzor vlage i granicu za svaki AMS. Dobivate obavijest kad je vlaga iznad granice.", humSensor:"Senzor", humMax:"Granica (%)", humOwn:"Senzor AMS-a", humReset:"Vrati", maint:"Održavanje", maintT:"Održavanje pisača", maintHint:"Sati ispisa zbrajaju se iz ovdje zabilježenih ispisa. Kad je zadatak potreban, dobivate obavijest; dodirnite Gotovo kad ga obavite.", maintKind:{plate:"Očistite podlogu za ispis", lube:"Podmažite vodilice i vretena", nozzle:"Provjerite ili zamijenite mlaznicu"}, maintDue:"Potrebno", maintLeft:"Još {h} h", maintEvery:"Svakih {h} h", maintLast:"Zadnji put obavljeno {d}", maintNever:"Još nije obavljeno", maintDone:"Gotovo", maintAdd:"Dodaj zadatak", maintName:"Naziv zadatka", hoursL:"Sati ispisa", remove:"Ukloni", intervalH:"Interval (h)", projects:"Projekti", projectsT:"Projekti", projNew:"Novi projekt", projName:"Naziv projekta", customer:"Kupac", pieces:"Komadi", extraCost:"Ostali troškovi (pakiranje, rad…)", margin:"Marža (%)", note:"Bilješka", closedL:"Projekt zatvoren", activeProj:"Novi ispisi idu u", noneL:"— nema —", projCost:"Filament i energija", projTotal:"Ukupni trošak", projPrice:"Prodajna cijena", projPiece:"Po komadu", projProfit:"Zarada", projEmpty:"Još nema projekata. Napravite jedan da grupirate ispise i vidite koliko naplatiti.", project:"Projekt", projConfirm:"Dodirnite ponovno za uklanjanje", prices:"/kg", pricesT:"Cijena po kg", pricesHint:"Iz cijena kolutova i neto težina, uključujući prazne kolutove koje ste ranije kupili.", byBrandType:"Po marki i vrsti", perKg:"/kg", pricesEmpty:"Nijedan kolut još nema cijenu.", check:"Provjera zalihe", checkT:"Provjera zalihe", checkHint:"Ovi kolutovi dugo nisu vagani. Izvažite svaki kolut zajedno s tijelom koluta na vagi ili potvrdite da je težina još točna.", checkAgo:"vagano prije {n} dana", checkNever:"nikad vagano", checkOk:"Još točno", checkEmpty:"Svi kolutovi vagani su u zadnjih {days} dana.", report:"Izvješće", reportT:"Mjesečno izvješće", csv:"Preuzmi CSV", pdf:"PDF / ispis", reportHint:"Ispisi i troškovi mjeseca za vaše knjigovodstvo. PDF otvara prozor za ispis: odaberite Spremi kao PDF.", reportTotal:"Ukupno", dateL:"Datum", gramsL:"Grami", hoursH:"Sati", pausedHint:"Ispis je pauziran. Preostalo vrijeme stoji dok se ne nastavi.", failedHint:"Ispis nije uspio. Provjerite pisač.", printSuggest:"Za grame bez koluta predlaže se kolut koji je sada u utoru. Provjerite ga prije spremanja.", fmEmpty:"Vodite kolute u Bambu Handyju ili Bambu Studiju? Uvezite ih iz Filament Managera.", noSpoolG:"{g} g bez koluta · dodijeli", pcL:"Boja napretka", pcMode:{accent:"Naglasna boja (zadano)", fixed:"Jedna boja", thresholds:"Prema napretku"}, colorL:"Boja", stepFrom:"Korak {n}: od %", stepColor:"Korak {n}: boja", smooth:"Glatki prijelaz između boja", acL:"Okvir koluta koji ispisuje", acMode:{accent:"Naglasna boja (zadano)", filament:"Boja filamenta", custom:"Vlastita boja"}, backup:"Sigurnosna kopija", bkTitle:"Sigurnosna kopija i vraćanje", bkHint:"Sigurnosna kopija sadrži cijelu zalihu: kolute, marke, materijale, predloške, a za svaki pisač utore, ispise i mjesečnu statistiku. Svake noći datoteka sigurnosne kopije sprema se i u {dir} (čuva se zadnjih 7), a sigurnosne kopije Home Assistanta također sadrže zalihu.", bkDownload:"Preuzmi sigurnosnu kopiju", bkRestore:"Vrati iz sigurnosne kopije", bkFound:"Sigurnosna kopija od {date}: {n} koluta, {p} ispisa.", bkWarn:"Vraćanje zamjenjuje trenutačnu zalihu. Trenutačno stanje najprije se sprema, pa se možete vratiti.", bkGo:"Vrati", bkDone:"Vraćeno {n} koluta. Prethodno stanje spremljeno je kao {file}.", bkBad:"Ova datoteka nije sigurnosna kopija ove integracije.", markOrdered:"Označi kao naručeno", ordered:"Naručeno {d}", kofi:"Podrži na Ko-fi", overview:"Pregled", stock:"Na zalihi", lastPrint:"Zadnji ispis", showMore:"Prikaži više", showLess:"Prikaži manje", lowSpools:"Gotovo prazni koluti", templates:"Predlošci", fromTpl:"Iz predloška", saveTpl:"Spremi kao predložak", tplSaved:"Predložak spremljen: {name}", tplName:"Naziv predloška", tplHint:"Predložak čuva sve o kolutu osim boje: marku, materijal, površinu, neto težinu, cijenu i težinu praznog koluta. Spremite ga u detaljima koluta, zatim ga odaberite u Dodaj kolut → Iz predloška.", noTpl:"Još nema predložaka. Otvorite kolut i dodirnite Spremi kao predložak.", byColor:"Boja", leftPct:"Ostalo {p} %", cg:{white:"Bijela", grey:"Siva", black:"Crna", beige:"Bež", brown:"Smeđa", red:"Crvena", orange:"Narančasta", yellow:"Žuta", green:"Zelena", turquoise:"Tirkizna", blue:"Plava", purple:"Ljubičasta", pink:"Ružičasta"}, printHint:"Odaberite kolut koji je stvarno ispisao svaki dio i po potrebi ispravite grame. Koluti dobivaju grame natrag ili ih gube.", edited:"uređeno", stats:"Statistika", allTime:"Cijelo vrijeme", dried:"Osušeno", driedToday:"Danas", dryDue:"Osušiti", daysAgo:"prije {n} dana", humidity:"Vlaga", noData:"Nema ispisa u ovom razdoblju", labels:"Naljepnice", labelsT:"Ispis naljepnica", labelsHint:"Naljepnice s QR kodom za označene kolute. Ispišite ih na arak i izrežite ili jednu po jednu na pisaču naljepnica.", sheet:"Arak A4 (3 × 8)", roll:"Pisač naljepnica (jedna po jedna)", selAll:"Sve", selNone:"Ništa", third:"Treća boja", collapse:"Sažmi", fmSimilar:"sličan kolut je na zalihi", fmLinkTo:"Poveži s postojećim kolutom", fmAsNew:"dodaj kao novi kolut", camBtn:"Kamerom", camHint:"Držite kolut na dnevnom svjetlu bez bljeskalice, ispunite krug filamentom i dodirnite Snimi. Sjajni, svileni i prozirni filament samo je približan.", camNoLive:"Kamera uživo treba HTTPS (na primjer Nabu Casa). Umjesto toga snimite fotografiju.", camCapture:"Snimi", camPhoto:"Snimi fotografiju", camWhite:"Kalibriraj na bijelom papiru", camReset:"Poništi kalibraciju", camWhiteHint:"Usmjerite krug na bijeli papir pri istom svjetlu i dodirnite Snimi ili snimite fotografiju.", camWhiteDone:"Balans bijele spremljen. Sada snimite filament.", camUse:"Koristi ovu boju", printersL:"Pisači", groupBy:"Grupiraj po", byMat:"Materijal", byBrand:"Marka", byType:"Marka + vrsta", allBrands:"Sve marke", noBrand:"Bez marke", fm:"Bambu Filament Manager", fmHint:"Koluti iz Filament Managera u Bambu Handyju ili Bambu Studiju. Ništa u vašoj zalihi se ne prepisuje: koluti koje već imate zadržavaju težinu. Označite što treba dodati.", fmNew:"Novi koluti", fmSame:"Vjerojatno već na zalihi", fmSameHint:"Označite da se ipak doda kao još jedan kolut. Neoznačen se samo povezuje s vašim kolutom.", fmLinked:"{n} koluta već je uvezeno ranije i preskače se.", fmDiff:"Težine se razlikuju, zadržava se vaša težina", fmDone:"Dodano {a}, povezano {l}.", fmUndo:"Poništi zadnji uvoz", fmUndone:"Uklonjeno {r} koluta, {k} zadržano jer su u međuvremenu korišteni.", fmNothing:"Nema ništa novo za uvoz.", label:"QR / NFC", labelHint:"Zalijepite naljepnicu na kolut. Skenirajte QR kod aplikacijom Home Assistant ili zapišite oznaku {id} na NFC naljepnicu. Nakon skeniranja telefon pita u koji je utor kolut otišao.", print:"Ispiši", copyTag:"Kopiraj oznaku", copied:"Kopirano", printer:"Pisač", ams:"AMS i vanjski kolut", low:"Ponestaje", shelf:"Polica koluta", history:"Ispisi", code:"Kod koluta", add:"Dodaj kolut", edit:"Uredi", weigh:"Izvaži", save:"Spremi", cancel:"Odustani", del:"Izbriši", archive:"Arhiviraj", close:"Zatvori", search:"Traži boju, marku, kod…", none:"— bez koluta —", reports:"U AMS-u", unknown:"AMS prijavljuje {t}, ali utor nema kolut iz zalihe.", changed:"AMS prijavljuje drugu boju od {n}. Je li kolut zamijenjen?", isIt:"Je li to {n}?", addAms:"Novi kolut iz AMS-a", empty:"Prazan", showEmpty:"prazni", gross:"Težina na vagi (g)", tare:"Prazan kolut (g)", remember:"Zapamti za marku", result:"Preostalo", revert:"Poništi", reverted:"poništeno", unassigned:"bez utora", printing:"ispisuje", spools:"koluta", value:"vrijednost", noSpools:"Još nema koluta. Dodajte prvi.", confirmDel:"Trajno izbrisati ovaj kolut?", estimate:"procjena", scaleHint:"Stavite kolut na vagu i upišite težinu. Preostali filament izračunava se iz težine praznog koluta.", byScale:"Prema težini ostalo {r} ({g} − {t} prazan kolut)", cost:"trošak ispisa", lastCost:"trošak zadnjeg ispisa", costMat:"filament", costEnergy:"energija", measured:"izmjereno", guessed:"kolut bez cijene, korišten prosjek", brands:"Marke", newBrand:"+ Nova marka…", brandName:"Naziv marke", abbr:"Kratica u kodu", abbrHint:"Dodaje se kodu koluta, npr. A-BLA-{a}.", brandsHint:"Dodirnite marku da promijenite kraticu ili težinu praznog koluta ili upišite novu marku.", exportCsv:"Izvoz CSV", importCsv:"Uvoz CSV", importTitle:"Uvoz koluta iz CSV-a", importHint:"CSV datoteka s retkom zaglavlja: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Datoteka iz Izvoz CSV odgovara takva kakva jest. Prazne ćelije ostavljaju vrijednost nepromijenjenom.", importFound:"{n} koluta u datoteci: {a} novih, {u} već na zalihi.", updateExisting:"Ažuriraj kolute koji su već na zalihi", doImport:"Uvezi", importDone:"Dodano {a}, ažurirano {u}, preskočeno {s}.", importRow:"Redak {r}: {e}", importNone:"U datoteci nisu pronađeni koluti.", month:"Ovaj mjesec", printsN:"ispisa", tareSrc:{spool:"izvagano za ovaj kolut", brand:"izvagano za marku", web:"poznata vrijednost za marku (±10 g)", generic:"opća procjena"}, all:"Sve", slot:"Utor", nothing:"Još ništa nije ispisano.", ext:"Vanjski", hideExt:"Sakrij vanjski kolut", shelfDisp:"Polica samo za prikaz, bez gumba i filtara", st:{running:"Ispisuje", pause:"Pauzirano", prepare:"Priprema", slicing:"Rezanje", init:"Pokretanje", finish:"Završeno", failed:"Neuspjelo", idle:"Neaktivan", offline:"Izvan mreže", unknown:"Nepoznato"}, left:"preostalo", doneAt:"gotovo u", perJob:"grama za zadatak", needs:"još potrebno", nozzle:"mlaznica", bed:"podloga", target:"cilj", layer:"sloj", notEnough:"Nedovoljno: nedostaje oko {g} g", camLive:"Kamera pisača, otvori prikaz uživo", subSpool:"Dovoljan je drugi kolut: {spool}", feeds:"uvlači {s}", materials:"Materijali", newMaterial:"+ Novi materijal", matName:"Naziv materijala", codeStart:"Početak koda", codeStartHint:"Kodovi ovog materijala počinju s {p}, npr. {p}-BLA-BL", matsHint:"Ugrađeni i vlastiti materijali. Kliknite vlastiti materijal da promijenite početak njegova koda.", removeMat:"Ukloni", grp:{basic:"Svakodnevni", tech:"Tehnički (zatvoreni pisač)", hot:"Visoka temperatura", support:"Potpora", own:"Vlastiti", other:"Ostalo"}, need:{enclosure:"najbolje u zatvorenom pisaču", hardened:"kaljena mlaznica", dry:"osušiti prije ispisa", hot:"potreban pisač za visoke temperature"}, scheme:"Shema boja", schemes:{default:"Home Assistant", bambu:"Bambu tamna", bambu_light:"Bambu svijetla"}, sectionsL:"Odjeljci", cardTitle:"Naslov", bySlot:"Po utoru · na kolutu / još potrebno", codePh:"Kod koluta, npr. A-BLA-BL-2", codeHint:"Upišite kod s naljepnice koluta da ga pronađete i stavite u utor.", notFound:"Kolut {c} nije na zalihi.", newWithCode:"Dodaj novi kolut {c}", toSlot:"U utor", inSlot:"u {s}", allAbove:"Sve boje su iznad {g}.", spool1:"kolut", spoolsN:"koluta", fromAms:"Učitaj iz AMS-a", statWeek:"Tjedan", statMonth:"Mjesec", statYear:"Godina", costTotal:"Trošak", grams:"Utrošen filament", successRate:"Uspješnost", failedN:"Neuspješni", cancelledN:"Otkazani", wasted:"Uzalud", wasteRow:"{g} uzalud", topPrints:"Najskuplji ispisi", weekNote:"Tjedna raspodjela dolazi iz popisa ispisa.", cancelled:"Otkazan", resultP:"Rezultat"},
  sl: {title:"Filament Organiser", chamber:"komora", nozzleL:"leva šoba", nozzleR:"desna šoba", speedL:"hitrost", fanL:"ventilator", lightL:"Luč tiskalnika", pauseP:"Začasno ustavi", resumeP:"Nadaljuj", stopP:"Ustavi", stopAsk:"Želite ustaviti tiskanje? Pozneje ga ni mogoče nadaljevati.", stopYes:"Ustavi tiskanje", stopNo:"Tiskaj naprej", setT:"Nastavi", lowerT:"Znižaj", higherT:"Zvišaj", spoolIn:"Tuljava v reži", spoolMore:"Podrobnosti tuljave", modelL:"Slika tiskalnika", modelAuto:"Glede na povezani tiskalnik", stockT:"Zaloga", lookL:"Videz", lookUser:"Po izbiri vsakega uporabnika", lookNew:"Novi", lookClassic:"Klasični", lookMenu:"Klasični videz", lookTry:"Preizkusi novi videz", miniOpen:"Odpri Filament Organiser", gallery:"Galerija", galleryEmpty:"Slike modelov se bodo tu prikazovale od naslednjega tiska.", ready:"Tiskalnik je pripravljen", onSpool:"Na tuljavi je {g}, po tisku ostane {r}", lowOnly:"Pokaži samo te", showAll:"Pokaži vse", fnAll:"Vse funkcije", camera:"Kamera", impExp:"Uvoz in izvoz", modelPic:"Predogled tiska, dokončano {p} %", grams_missing:"Manjkajo grami", from_file:"Preberi grame iz datoteke", plate:"Plošča", platesT:"Tiskalne plošče", plateHint:"Izberite ploščo, ki je zdaj v tiskalniku. Ure tiskanja se prištejejo samo tej plošči.", plateNow:"V tiskalniku", plateAdd:"Dodaj ploščo", plateName:"Ime plošče", plateHours:"natisnjeno {h} h", humT:"Vlaga AMS", humHint:"Za vsak AMS izberite senzor vlage in mejo. Ko je vlaga nad mejo, prejmete obvestilo.", humSensor:"Senzor", humMax:"Meja (%)", humOwn:"Senzor AMS", humReset:"Ponastavi", maint:"Vzdrževanje", maintT:"Vzdrževanje tiskalnika", maintHint:"Ure tiskanja se seštevajo iz tukaj zabeleženih tiskov. Ko je naloga potrebna, prejmete obvestilo; ko jo opravite, tapnite Opravljeno.", maintKind:{plate:"Očistite tiskalno ploščo", lube:"Podmažite vodila in vretena", nozzle:"Preverite ali zamenjajte šobo"}, maintDue:"Potrebno", maintLeft:"Še {h} h", maintEvery:"Vsakih {h} h", maintLast:"Nazadnje opravljeno {d}", maintNever:"Še ni opravljeno", maintDone:"Opravljeno", maintAdd:"Dodaj nalogo", maintName:"Ime naloge", hoursL:"Ure tiskanja", remove:"Odstrani", intervalH:"Interval (h)", projects:"Projekti", projectsT:"Projekti", projNew:"Nov projekt", projName:"Ime projekta", customer:"Stranka", pieces:"Kosi", extraCost:"Drugi stroški (embalaža, delo …)", margin:"Marža (%)", note:"Opomba", closedL:"Projekt zaprt", activeProj:"Novi tiski gredo v", noneL:"— brez —", projCost:"Filament in energija", projTotal:"Skupni stroški", projPrice:"Prodajna cena", projPiece:"Na kos", projProfit:"Dobiček", projEmpty:"Še ni projektov. Ustvarite enega, da združite tiske in vidite, koliko zaračunati.", project:"Projekt", projConfirm:"Tapnite znova za odstranitev", prices:"/kg", pricesT:"Cena na kg", pricesHint:"Iz cen tuljav in neto teže, vključno s praznimi tuljavami, ki ste jih kupili prej.", byBrandType:"Po znamki in vrsti", perKg:"/kg", pricesEmpty:"Nobena tuljava še nima cene.", check:"Pregled zaloge", checkT:"Pregled zaloge", checkHint:"Te tuljave dolgo niso bile tehtane. Stehtajte vsako skupaj z navitjem na tehtnici ali potrdite, da je teža še pravilna.", checkAgo:"stehtano pred {n} dnevi", checkNever:"nikoli stehtano", checkOk:"Še pravilno", checkEmpty:"Vse tuljave so bile stehtane v zadnjih {days} dneh.", report:"Poročilo", reportT:"Mesečno poročilo", csv:"Prenesi CSV", pdf:"PDF / tiskanje", reportHint:"Tiski in stroški meseca za vaše knjigovodstvo. PDF odpre okno za tiskanje: izberite Shrani kot PDF.", reportTotal:"Skupaj", dateL:"Datum", gramsL:"Grami", hoursH:"Ure", pausedHint:"Tiskanje je začasno ustavljeno. Preostali čas stoji, dokler se ne nadaljuje.", failedHint:"Tiskanje ni uspelo. Preverite tiskalnik.", printSuggest:"Za grame brez tuljave je predlagana tuljava, ki je zdaj v reži. Preverite jo pred shranjevanjem.", fmEmpty:"Ali tuljave vodite v Bambu Handy ali Bambu Studio? Uvozite jih iz Filament Managerja.", noSpoolG:"{g} g brez tuljave · dodeli", pcL:"Barva napredka", pcMode:{accent:"Poudarna barva (privzeto)", fixed:"Ena barva", thresholds:"Po napredku"}, colorL:"Barva", stepFrom:"Korak {n}: od %", stepColor:"Korak {n}: barva", smooth:"Gladek prehod med barvami", acL:"Okvir tuljave, ki tiska", acMode:{accent:"Poudarna barva (privzeto)", filament:"Barva filamenta", custom:"Lastna barva"}, backup:"Varnostna kopija", bkTitle:"Varnostna kopija in obnovitev", bkHint:"Varnostna kopija vsebuje celotno zalogo: tuljave, znamke, materiale, predloge ter za vsak tiskalnik reže, tiske in mesečno statistiko. Vsako noč se datoteka varnostne kopije shrani tudi v {dir} (ohrani se zadnjih 7), varnostne kopije Home Assistanta pa prav tako vsebujejo zalogo.", bkDownload:"Prenesi varnostno kopijo", bkRestore:"Obnovi iz varnostne kopije", bkFound:"Varnostna kopija z dne {date}: {n} tuljav, {p} tiskov.", bkWarn:"Obnovitev zamenja trenutno zalogo. Trenutno stanje se najprej shrani, zato se lahko vrnete.", bkGo:"Obnovi", bkDone:"Obnovljenih {n} tuljav. Prejšnje stanje je shranjeno kot {file}.", bkBad:"Ta datoteka ni varnostna kopija te integracije.", markOrdered:"Označi kot naročeno", ordered:"Naročeno {d}", kofi:"Podpri na Ko-fi", overview:"Pregled", stock:"Na zalogi", lastPrint:"Zadnji tisk", showMore:"Pokaži več", showLess:"Pokaži manj", lowSpools:"Skoraj prazne tuljave", templates:"Predloge", fromTpl:"Iz predloge", saveTpl:"Shrani kot predlogo", tplSaved:"Predloga shranjena: {name}", tplName:"Ime predloge", tplHint:"Predloga hrani vse o tuljavi razen barve: znamko, material, površino, neto težo, ceno in težo prazne tuljave. Shranite jo v podrobnostih tuljave, nato jo izberite v Dodaj tuljavo → Iz predloge.", noTpl:"Še ni predlog. Odprite tuljavo in tapnite Shrani kot predlogo.", byColor:"Barva", leftPct:"Ostalo {p} %", cg:{white:"Bela", grey:"Siva", black:"Črna", beige:"Bež", brown:"Rjava", red:"Rdeča", orange:"Oranžna", yellow:"Rumena", green:"Zelena", turquoise:"Turkizna", blue:"Modra", purple:"Vijolična", pink:"Roza"}, printHint:"Izberite tuljavo, ki je res natisnila vsak del, in po potrebi popravite grame. Tuljave dobijo grame nazaj ali jih izgubijo.", edited:"urejeno", stats:"Statistika", allTime:"Ves čas", dried:"Posušeno", driedToday:"Danes", dryDue:"Posušiti", daysAgo:"pred {n} dnevi", humidity:"Vlaga", noData:"V tem obdobju ni tiskov", labels:"Nalepke", labelsT:"Natisni nalepke", labelsHint:"Nalepke s kodo QR za označene tuljave. Natisnite jih na list in razrežite ali eno za drugo na tiskalniku nalepk.", sheet:"List A4 (3 × 8)", roll:"Tiskalnik nalepk (po ena)", selAll:"Vse", selNone:"Nič", third:"Tretja barva", collapse:"Strni", fmSimilar:"podobna tuljava je na zalogi", fmLinkTo:"Poveži z obstoječo tuljavo", fmAsNew:"dodaj kot novo tuljavo", camBtn:"S kamero", camHint:"Tuljavo držite na dnevni svetlobi brez bliskavice, zapolnite krog s filamentom in tapnite Zajemi. Sijoč, svilen in prozoren filament je le približen.", camNoLive:"Kamera v živo potrebuje HTTPS (na primer Nabu Casa). Namesto tega posnemite fotografijo.", camCapture:"Zajemi", camPhoto:"Posnemi fotografijo", camWhite:"Umeri na belem papirju", camReset:"Ponastavi umerjanje", camWhiteHint:"Usmerite krog na bel papir pri enaki svetlobi in tapnite Zajemi ali posnemite fotografijo.", camWhiteDone:"Ravnovesje beline shranjeno. Zdaj zajemite filament.", camUse:"Uporabi to barvo", printersL:"Tiskalniki", groupBy:"Združi po", byMat:"Material", byBrand:"Znamka", byType:"Znamka + vrsta", allBrands:"Vse znamke", noBrand:"Brez znamke", fm:"Bambu Filament Manager", fmHint:"Tuljave iz Filament Managerja v Bambu Handy ali Bambu Studio. V vaši zalogi se nič ne prepiše: tuljave, ki jih že imate, obdržijo težo. Označite, kaj naj se doda.", fmNew:"Nove tuljave", fmSame:"Verjetno že na zalogi", fmSameHint:"Označite, da jo vseeno dodate kot še eno tuljavo. Neoznačena se samo poveže z vašo tuljavo.", fmLinked:"{n} tuljav je bilo uvoženih že prej, zato se preskočijo.", fmDiff:"Teže se razlikujejo, vaša teža ostane", fmDone:"Dodano {a}, povezano {l}.", fmUndo:"Razveljavi zadnji uvoz", fmUndone:"Odstranjenih {r} tuljav, {k} ohranjenih, ker so bile medtem uporabljene.", fmNothing:"Nič novega za uvoz.", label:"QR / NFC", labelHint:"Nalepko nalepite na tuljavo. Kodo QR skenirajte z aplikacijo Home Assistant ali zapišite oznako {id} na nalepko NFC. Po skeniranju telefon vpraša, v katero režo je šla tuljava.", print:"Natisni", copyTag:"Kopiraj oznako", copied:"Kopirano", printer:"Tiskalnik", ams:"AMS in zunanja tuljava", low:"Zmanjkuje", shelf:"Polica tuljav", history:"Tiski", code:"Koda tuljave", add:"Dodaj tuljavo", edit:"Uredi", weigh:"Stehtaj", save:"Shrani", cancel:"Prekliči", del:"Izbriši", archive:"Arhiviraj", close:"Zapri", search:"Išči barvo, znamko, kodo…", none:"— brez tuljave —", reports:"V AMS", unknown:"AMS sporoča {t}, vendar v reži ni tuljave iz zaloge.", changed:"AMS sporoča drugo barvo kot {n}. Ste tuljavo zamenjali?", isIt:"Je to {n}?", addAms:"Nova tuljava iz AMS", empty:"Prazna", showEmpty:"prazne", gross:"Teža na tehtnici (g)", tare:"Prazna tuljava (g)", remember:"Zapomni si za znamko", result:"Preostanek", revert:"Razveljavi", reverted:"razveljavljeno", unassigned:"brez reže", printing:"tiska", spools:"tuljav", value:"vrednost", noSpools:"Še ni tuljav. Dodajte prvo.", confirmDel:"Trajno izbrišem to tuljavo?", estimate:"ocena", scaleHint:"Tuljavo postavite na tehtnico in vpišite težo. Preostali filament se izračuna iz teže prazne tuljave.", byScale:"Po teži ostalo {r} ({g} − {t} prazna tuljava)", cost:"strošek tiska", lastCost:"strošek zadnjega tiska", costMat:"filament", costEnergy:"energija", measured:"izmerjeno", guessed:"tuljava brez cene, uporabljeno povprečje", brands:"Znamke", newBrand:"+ Nova znamka…", brandName:"Ime znamke", abbr:"Okrajšava v kodi", abbrHint:"Doda se kodi tuljave, npr. A-BLA-{a}.", brandsHint:"Tapnite znamko, da spremenite okrajšavo ali težo prazne tuljave, ali vpišite novo znamko.", exportCsv:"Izvozi CSV", importCsv:"Uvozi CSV", importTitle:"Uvoz tuljav iz CSV", importHint:"Datoteka CSV z vrstico glave: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Datoteka iz Izvozi CSV ustreza takšna, kot je. Prazne celice pustijo vrednost nespremenjeno.", importFound:"{n} tuljav v datoteki: {a} novih, {u} že na zalogi.", updateExisting:"Posodobi tuljave, ki so že na zalogi", doImport:"Uvozi", importDone:"Dodano {a}, posodobljeno {u}, preskočeno {s}.", importRow:"Vrstica {r}: {e}", importNone:"V datoteki ni bilo najdenih tuljav.", month:"Ta mesec", printsN:"tiskov", tareSrc:{spool:"stehtano za to tuljavo", brand:"stehtano za znamko", web:"znana vrednost za znamko (±10 g)", generic:"splošna ocena"}, all:"Vse", slot:"Reža", nothing:"Še nič ni natisnjeno.", ext:"Zunanja", hideExt:"Skrij zunanjo tuljavo", shelfDisp:"Polica samo za prikaz, brez gumbov in filtrov", st:{running:"Tiska", pause:"Začasno ustavljeno", prepare:"Pripravlja", slicing:"Razrezovanje", init:"Zaganjanje", finish:"Končano", failed:"Neuspešno", idle:"Nedejaven", offline:"Brez povezave", unknown:"Neznano"}, left:"ostalo", doneAt:"končano ob", perJob:"gramov za nalogo", needs:"še potrebno", nozzle:"šoba", bed:"plošča", target:"cilj", layer:"plast", notEnough:"Premalo: manjka približno {g} g", camLive:"Kamera tiskalnika, odpri prikaz v živo", subSpool:"Zadošča druga tuljava: {spool}", feeds:"podaja {s}", materials:"Materiali", newMaterial:"+ Nov material", matName:"Ime materiala", codeStart:"Začetek kode", codeStartHint:"Kode tega materiala se začnejo s {p}, npr. {p}-BLA-BL", matsHint:"Vgrajeni in lastni materiali. Kliknite lasten material, da spremenite začetek njegove kode.", removeMat:"Odstrani", grp:{basic:"Vsakdanji", tech:"Tehnični (zaprt tiskalnik)", hot:"Visoka temperatura", support:"Podpore", own:"Lastni", other:"Drugo"}, need:{enclosure:"najbolje v zaprtem tiskalniku", hardened:"kaljena šoba", dry:"posušiti pred tiskanjem", hot:"potreben tiskalnik za visoke temperature"}, scheme:"Barvna shema", schemes:{default:"Home Assistant", bambu:"Bambu temna", bambu_light:"Bambu svetla"}, sectionsL:"Razdelki", cardTitle:"Naslov", bySlot:"Po reži · na tuljavi / še potrebno", codePh:"Koda tuljave, npr. A-BLA-BL-2", codeHint:"Vpišite kodo z nalepke tuljave, da jo najdete in postavite v režo.", notFound:"Tuljave {c} ni na zalogi.", newWithCode:"Dodaj novo tuljavo {c}", toSlot:"V režo", inSlot:"v {s}", allAbove:"Vse barve so nad {g}.", spool1:"tuljava", spoolsN:"tuljav", fromAms:"Naloži iz AMS", statWeek:"Teden", statMonth:"Mesec", statYear:"Leto", costTotal:"Strošek", grams:"Porabljen filament", successRate:"Uspešnost", failedN:"Neuspešno", cancelledN:"Preklicano", wasted:"Zapravljeno", wasteRow:"{g} zapravljeno", topPrints:"Najdražji tiski", weekNote:"Tedenska razčlenitev izhaja iz seznama tiskov.", cancelled:"Preklicano", resultP:"Rezultat"},
  sr: {title:"Filament Organiser", chamber:"комора", nozzleL:"лева млазница", nozzleR:"десна млазница", speedL:"брзина", fanL:"вентилатор", lightL:"Светло штампача", pauseP:"Паузирај", resumeP:"Настави", stopP:"Заустави", stopAsk:"Зауставити штампу? Након тога не може да се настави.", stopYes:"Заустави штампу", stopNo:"Настави да штампаш", setT:"Постави", lowerT:"Смањи", higherT:"Повећај", spoolIn:"Калем у слоту", spoolMore:"Детаљи калема", modelL:"Слика штампача", modelAuto:"Према повезаном штампачу", stockT:"Залиха", lookL:"Изглед", lookUser:"По избору сваког корисника", lookNew:"Нови", lookClassic:"Класични", lookMenu:"Класични изглед", lookTry:"Испробај нови изглед", miniOpen:"Отвори Filament Organiser", gallery:"Галерија", galleryEmpty:"Слике модела појављиваће се овде од следеће штампе.", ready:"Штампач је спреман", onSpool:"На калему је {g}, после штампе остаје {r}", lowOnly:"Прикажи само ове", showAll:"Прикажи све", fnAll:"Све функције", camera:"Камера", impExp:"Увоз и извоз", modelPic:"Преглед штампе, завршено {p} %", grams_missing:"Недостају грами", from_file:"Прочитај граме из датотеке", plate:"Плоча", platesT:"Радне плоче", plateHint:"Изаберите плочу која је сада у штампачу. Сати штампе се додају само тој плочи.", plateNow:"У штампачу", plateAdd:"Додај плочу", plateName:"Назив плоче", plateHours:"одштампано {h} ч", humT:"Влажност AMS-а", humHint:"Изаберите сензор влажности и границу за сваки AMS. Добијате обавештење када је влажност изнад границе.", humSensor:"Сензор", humMax:"Граница (%)", humOwn:"Сензор AMS-а", humReset:"Ресетуј", maint:"Одржавање", maintT:"Одржавање штампача", maintHint:"Сати штампе се сабирају из штампи евидентираних овде. Када задатак дође на ред, добијате обавештење; додирните Готово када га обавите.", maintKind:{plate:"Очистите радну плочу", lube:"Подмажите вођице и навојна вретена", nozzle:"Проверите или замените млазницу"}, maintDue:"На реду", maintLeft:"Остало {h} ч", maintEvery:"На сваких {h} ч", maintLast:"Последњи пут обављено {d}", maintNever:"Још није обављено", maintDone:"Готово", maintAdd:"Додај задатак", maintName:"Назив задатка", hoursL:"Сати штампе", remove:"Уклони", intervalH:"Интервал (ч)", projects:"Пројекти", projectsT:"Пројекти", projNew:"Нови пројекат", projName:"Назив пројекта", customer:"Купац", pieces:"Комада", extraCost:"Остали трошкови (амбалажа, рад…)", margin:"Маржа (%)", note:"Белешка", closedL:"Пројекат је затворен", activeProj:"Нове штампе иду у", noneL:"— ниједан —", projCost:"Филамент и енергија", projTotal:"Укупан трошак", projPrice:"Продајна цена", projPiece:"По комаду", projProfit:"Профит", projEmpty:"Још нема пројеката. Направите један да групишете штампе и видите шта да наплатите.", project:"Пројекат", projConfirm:"Додирните поново да уклоните", prices:"/kg", pricesT:"Цена по kg", pricesHint:"Из цена калемова и нето тежина, укључујући празне калемове које сте раније купили.", byBrandType:"По марки и врсти", perKg:"/kg", pricesEmpty:"Ниједан калем још нема цену.", check:"Провера залиха", checkT:"Провера залиха", checkHint:"Ови калемови нису вагани дуже време. Извагајте сваки заједно са калемом на ваги или потврдите да је тежина и даље тачна.", checkAgo:"извагано пре {n} дана", checkNever:"никад вагано", checkOk:"И даље тачно", checkEmpty:"Сви калемови су вагани у последњих {days} дана.", report:"Извештај", reportT:"Месечни извештај", csv:"Преузми CSV", pdf:"PDF / штампа", reportHint:"Штампе и трошкови месеца за ваше књиговодство. PDF отвара прозор за штампу: изаберите Сачувај као PDF.", reportTotal:"Укупно", dateL:"Датум", gramsL:"Грами", hoursH:"Сати", pausedHint:"Штампа је паузирана. Преостало време стоји док се не настави.", failedHint:"Штампа није успела. Проверите штампач.", printSuggest:"За граме без калема предлаже се калем који је сада у слоту. Проверите га пре чувања.", fmEmpty:"Да ли водите калемове у Bambu Handy или Bambu Studio? Увезите их из Filament Manager-а.", noSpoolG:"{g} g без калема · додели", pcL:"Боја напретка", pcMode:{accent:"Наглашена боја (подразумевано)", fixed:"Једна боја", thresholds:"Према напретку"}, colorL:"Боја", stepFrom:"Корак {n}: од %", stepColor:"Корак {n}: боја", smooth:"Гладак прелаз између боја", acL:"Оквир калема који штампа", acMode:{accent:"Наглашена боја (подразумевано)", filament:"Боја филамента", custom:"Сопствена боја"}, backup:"Резервна копија", bkTitle:"Резервна копија и враћање", bkHint:"Резервна копија садржи целу залиху: калемове, марке, материјале, шаблоне, а за сваки штампач слотове, штампе и месечну статистику. Сваке ноћи датотека резервне копије се чува и у {dir} (чува се последњих 7), а резервне копије Home Assistant-а такође садрже залиху.", bkDownload:"Преузми резервну копију", bkRestore:"Врати из резервне копије", bkFound:"Резервна копија од {date}: {n} калемова, {p} штампи.", bkWarn:"Враћање замењује тренутну залиху. Тренутно стање се прво чува, па се можете вратити.", bkGo:"Врати", bkDone:"Враћено {n} калемова. Претходно стање је сачувано као {file}.", bkBad:"Ова датотека није резервна копија ове интеграције.", markOrdered:"Означи као наручено", ordered:"Наручено {d}", kofi:"Подржи на Ko-fi", overview:"Преглед", stock:"На залихи", lastPrint:"Последња штампа", showMore:"Прикажи више", showLess:"Прикажи мање", lowSpools:"Скоро празни калемови", templates:"Шаблони", fromTpl:"Из шаблона", saveTpl:"Сачувај као шаблон", tplSaved:"Шаблон сачуван: {name}", tplName:"Назив шаблона", tplHint:"Шаблон чува све о калему осим боје: марку, материјал, површину, нето тежину, цену и тежину празног калема. Сачувајте га у детаљима калема, затим га изаберите у Додај калем → Из шаблона.", noTpl:"Још нема шаблона. Отворите калем и додирните Сачувај као шаблон.", byColor:"Боја", leftPct:"Остало {p} %", cg:{white:"Бела", grey:"Сива", black:"Црна", beige:"Беж", brown:"Браон", red:"Црвена", orange:"Наранџаста", yellow:"Жута", green:"Зелена", turquoise:"Тиркизна", blue:"Плава", purple:"Љубичаста", pink:"Розе"}, printHint:"Изаберите калем који је стварно одштампао сваки део и по потреби исправите граме. Калемови добијају граме назад или их губе.", edited:"уређено", stats:"Статистика", allTime:"Све време", dried:"Осушено", driedToday:"Данас", dryDue:"Осушити", daysAgo:"пре {n} дана", humidity:"Влажност", noData:"Нема штампи у овом периоду", labels:"Налепнице", labelsT:"Штампај налепнице", labelsHint:"Налепнице са QR кодом за означене калемове. Одштампајте их на табак и исеците или једну по једну на штампачу налепница.", sheet:"Табак A4 (3 × 8)", roll:"Штампач налепница (једна по једна)", selAll:"Све", selNone:"Ништа", third:"Трећа боја", collapse:"Скупи", fmSimilar:"сличан калем је на залихи", fmLinkTo:"Повежи са постојећим калемом", fmAsNew:"додај као нови калем", camBtn:"Камером", camHint:"Држите калем на дневном светлу без блица, испуните круг филаментом и додирните Сними. Сјајни, свилени и провидни филамент је само приближан.", camNoLive:"Камера уживо захтева HTTPS (на пример Nabu Casa). Уместо тога сликајте фотографију.", camCapture:"Сними", camPhoto:"Сликај", camWhite:"Калибриши на белом папиру", camReset:"Поништи калибрацију", camWhiteHint:"Усмерите круг на бели папир при истом светлу и додирните Сними или сликајте.", camWhiteDone:"Баланс беле сачуван. Сада снимите филамент.", camUse:"Користи ову боју", printersL:"Штампачи", groupBy:"Групиши по", byMat:"Материјал", byBrand:"Марка", byType:"Марка + врста", allBrands:"Све марке", noBrand:"Без марке", fm:"Bambu Filament Manager", fmHint:"Калемови из Filament Manager-а у Bambu Handy или Bambu Studio. Ништа у вашој залихи се не преписује: калемови које већ имате задржавају тежину. Означите шта треба додати.", fmNew:"Нови калемови", fmSame:"Вероватно већ на залихи", fmSameHint:"Означите да се ипак дода као још један калем. Неозначен се само повезује са вашим калемом.", fmLinked:"{n} калемова је већ увезено раније и прескаче се.", fmDiff:"Тежине се разликују, задржава се ваша тежина", fmDone:"Додато {a}, повезано {l}.", fmUndo:"Поништи последњи увоз", fmUndone:"Уклоњено {r} калемова, {k} задржано јер су у међувремену коришћени.", fmNothing:"Нема ничег новог за увоз.", label:"QR / NFC", labelHint:"Залепите налепницу на калем. Скенирајте QR код апликацијом Home Assistant или упишите ознаку {id} на NFC налепницу. После скенирања телефон пита у који слот је калем отишао.", print:"Штампај", copyTag:"Копирај ознаку", copied:"Копирано", printer:"Штампач", ams:"AMS и спољни калем", low:"При крају", shelf:"Полица калемова", history:"Штампе", code:"Код калема", add:"Додај калем", edit:"Уреди", weigh:"Измери", save:"Сачувај", cancel:"Откажи", del:"Обриши", archive:"Архивирај", close:"Затвори", search:"Тражи боју, марку, код…", none:"— без калема —", reports:"У AMS-у", unknown:"AMS пријављује {t}, али слот нема калем из залихе.", changed:"AMS пријављује другу боју од {n}. Да ли је калем замењен?", isIt:"Да ли је то {n}?", addAms:"Нови калем из AMS-а", empty:"Празан", showEmpty:"празни", gross:"Тежина на ваги (g)", tare:"Празан калем (g)", remember:"Запамти за марку", result:"Преостало", revert:"Поништи", reverted:"поништено", unassigned:"без слота", printing:"штампа", spools:"калемова", value:"вредност", noSpools:"Још нема калемова. Додајте први.", confirmDel:"Трајно обрисати овај калем?", estimate:"процена", scaleHint:"Ставите калем на вагу и упишите тежину. Преостали филамент се израчунава из тежине празног калема.", byScale:"Према тежини остало {r} ({g} − {t} празан калем)", cost:"трошак штампе", lastCost:"трошак последње штампе", costMat:"филамент", costEnergy:"енергија", measured:"измерено", guessed:"калем без цене, коришћен просек", brands:"Марке", newBrand:"+ Нова марка…", brandName:"Назив марке", abbr:"Скраћеница у коду", abbrHint:"Додаје се коду калема, нпр. A-BLA-{a}.", brandsHint:"Додирните марку да промените скраћеницу или тежину празног калема или упишите нову марку.", exportCsv:"Извоз CSV", importCsv:"Увоз CSV", importTitle:"Увоз калемова из CSV-а", importHint:"CSV датотека са редом заглавља: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Датотека из Извоз CSV одговара таква каква јесте. Празне ћелије остављају вредност непромењеном.", importFound:"{n} калемова у датотеци: {a} нових, {u} већ на залихи.", updateExisting:"Ажурирај калемове који су већ на залихи", doImport:"Увези", importDone:"Додато {a}, ажурирано {u}, прескочено {s}.", importRow:"Ред {r}: {e}", importNone:"У датотеци нису пронађени калемови.", month:"Овај месец", printsN:"штампи", tareSrc:{spool:"измерено за овај калем", brand:"измерено за марку", web:"позната вредност за марку (±10 g)", generic:"општа процена"}, all:"Све", slot:"Слот", nothing:"Још ништа није одштампано.", ext:"Спољни", hideExt:"Сакриј спољни калем", shelfDisp:"Полица само за приказ, без дугмади и филтера", st:{running:"Штампа", pause:"Паузирано", prepare:"Припрема", slicing:"Сечење", init:"Покретање", finish:"Завршено", failed:"Неуспело", idle:"Неактиван", offline:"Ван мреже", unknown:"Непознато"}, left:"преостало", doneAt:"готово у", perJob:"грама за задатак", needs:"још потребно", nozzle:"млазница", bed:"подлога", target:"циљ", layer:"слој", notEnough:"Недовољно: недостаје око {g} g", camLive:"Камера штампача, отвори приказ уживо", subSpool:"Довољан је други калем: {spool}", feeds:"увлачи {s}", materials:"Материјали", newMaterial:"+ Нови материјал", matName:"Назив материјала", codeStart:"Почетак кода", codeStartHint:"Кодови овог материјала почињу са {p}, нпр. {p}-BLA-BL", matsHint:"Уграђени и сопствени материјали. Кликните сопствени материјал да промените почетак његовог кода.", removeMat:"Уклони", grp:{basic:"Свакодневни", tech:"Технички (затворени штампач)", hot:"Висока температура", support:"Потпора", own:"Сопствени", other:"Остало"}, need:{enclosure:"најбоље у затвореном штампачу", hardened:"каљена млазница", dry:"осушити пре штампе", hot:"потребан штампач за високе температуре"}, scheme:"Шема боја", schemes:{default:"Home Assistant", bambu:"Bambu тамна", bambu_light:"Bambu светла"}, sectionsL:"Одељци", cardTitle:"Наслов", bySlot:"По слоту · на калему / још потребно", codePh:"Код калема, нпр. A-BLA-BL-2", codeHint:"Упишите код са налепнице калема да га пронађете и ставите у слот.", notFound:"Калем {c} није на залихи.", newWithCode:"Додај нови калем {c}", toSlot:"У слот", inSlot:"у {s}", allAbove:"Све боје су изнад {g}.", spool1:"калем", spoolsN:"калемова", fromAms:"Учитај из AMS-а", statWeek:"Недеља", statMonth:"Месец", statYear:"Година", costTotal:"Трошак", grams:"Утрошен филамент", successRate:"Успешност", failedN:"Неуспеле", cancelledN:"Отказане", wasted:"Бачено", wasteRow:"{g} бачено", topPrints:"Најскупље штампе", weekNote:"Недељна расподела долази са списка штампи.", cancelled:"Отказана", resultP:"Резултат"},
  "sr-Latn": {title:"Filament Organiser", chamber:"komora", nozzleL:"leva mlaznica", nozzleR:"desna mlaznica", speedL:"brzina", fanL:"ventilator", lightL:"Svetlo štampača", pauseP:"Pauziraj", resumeP:"Nastavi", stopP:"Zaustavi", stopAsk:"Zaustaviti štampu? Nakon toga ne može da se nastavi.", stopYes:"Zaustavi štampu", stopNo:"Nastavi da štampaš", setT:"Postavi", lowerT:"Smanji", higherT:"Povećaj", spoolIn:"Kalem u slotu", spoolMore:"Detalji kalema", modelL:"Slika štampača", modelAuto:"Prema povezanom štampaču", stockT:"Zaliha", lookL:"Izgled", lookUser:"Po izboru svakog korisnika", lookNew:"Novi", lookClassic:"Klasični", lookMenu:"Klasični izgled", lookTry:"Isprobaj novi izgled", miniOpen:"Otvori Filament Organiser", gallery:"Galerija", galleryEmpty:"Slike modela pojavljivaće se ovde od sledeće štampe.", ready:"Štampač je spreman", onSpool:"Na kalemu je {g}, posle štampe ostaje {r}", lowOnly:"Prikaži samo ove", showAll:"Prikaži sve", fnAll:"Sve funkcije", camera:"Kamera", impExp:"Uvoz i izvoz", modelPic:"Pregled štampe, završeno {p} %", grams_missing:"Nedostaju grami", from_file:"Pročitaj grame iz datoteke", plate:"Ploča", platesT:"Radne ploče", plateHint:"Izaberite ploču koja je sada u štampaču. Sati štampe se dodaju samo toj ploči.", plateNow:"U štampaču", plateAdd:"Dodaj ploču", plateName:"Naziv ploče", plateHours:"odštampano {h} č", humT:"Vlažnost AMS-a", humHint:"Izaberite senzor vlažnosti i granicu za svaki AMS. Dobijate obaveštenje kada je vlažnost iznad granice.", humSensor:"Senzor", humMax:"Granica (%)", humOwn:"Senzor AMS-a", humReset:"Resetuj", maint:"Održavanje", maintT:"Održavanje štampača", maintHint:"Sati štampe se sabiraju iz štampi evidentiranih ovde. Kada zadatak dođe na red, dobijate obaveštenje; dodirnite Gotovo kada ga obavite.", maintKind:{plate:"Očistite radnu ploču", lube:"Podmažite vođice i navojna vretena", nozzle:"Proverite ili zamenite mlaznicu"}, maintDue:"Na redu", maintLeft:"Ostalo {h} č", maintEvery:"Na svakih {h} č", maintLast:"Poslednji put obavljeno {d}", maintNever:"Još nije obavljeno", maintDone:"Gotovo", maintAdd:"Dodaj zadatak", maintName:"Naziv zadatka", hoursL:"Sati štampe", remove:"Ukloni", intervalH:"Interval (č)", projects:"Projekti", projectsT:"Projekti", projNew:"Novi projekat", projName:"Naziv projekta", customer:"Kupac", pieces:"Komada", extraCost:"Ostali troškovi (ambalaža, rad…)", margin:"Marža (%)", note:"Beleška", closedL:"Projekat je zatvoren", activeProj:"Nove štampe idu u", noneL:"— nijedan —", projCost:"Filament i energija", projTotal:"Ukupan trošak", projPrice:"Prodajna cena", projPiece:"Po komadu", projProfit:"Profit", projEmpty:"Još nema projekata. Napravite jedan da grupišete štampe i vidite šta da naplatite.", project:"Projekat", projConfirm:"Dodirnite ponovo da uklonite", prices:"/kg", pricesT:"Cena po kg", pricesHint:"Iz cena kalemova i neto težina, uključujući prazne kalemove koje ste ranije kupili.", byBrandType:"Po marki i vrsti", perKg:"/kg", pricesEmpty:"Nijedan kalem još nema cenu.", check:"Provera zaliha", checkT:"Provera zaliha", checkHint:"Ovi kalemovi nisu vagani duže vreme. Izvagajte svaki zajedno sa kalemom na vagi ili potvrdite da je težina i dalje tačna.", checkAgo:"izvagano pre {n} dana", checkNever:"nikad vagano", checkOk:"I dalje tačno", checkEmpty:"Svi kalemovi su vagani u poslednjih {days} dana.", report:"Izveštaj", reportT:"Mesečni izveštaj", csv:"Preuzmi CSV", pdf:"PDF / štampa", reportHint:"Štampe i troškovi meseca za vaše knjigovodstvo. PDF otvara prozor za štampu: izaberite Sačuvaj kao PDF.", reportTotal:"Ukupno", dateL:"Datum", gramsL:"Grami", hoursH:"Sati", pausedHint:"Štampa je pauzirana. Preostalo vreme stoji dok se ne nastavi.", failedHint:"Štampa nije uspela. Proverite štampač.", printSuggest:"Za grame bez kalema predlaže se kalem koji je sada u slotu. Proverite ga pre čuvanja.", fmEmpty:"Da li vodite kalemove u Bambu Handy ili Bambu Studio? Uvezite ih iz Filament Manager-a.", noSpoolG:"{g} g bez kalema · dodeli", pcL:"Boja napretka", pcMode:{accent:"Naglašena boja (podrazumevano)", fixed:"Jedna boja", thresholds:"Prema napretku"}, colorL:"Boja", stepFrom:"Korak {n}: od %", stepColor:"Korak {n}: boja", smooth:"Gladak prelaz između boja", acL:"Okvir kalema koji štampa", acMode:{accent:"Naglašena boja (podrazumevano)", filament:"Boja filamenta", custom:"Sopstvena boja"}, backup:"Rezervna kopija", bkTitle:"Rezervna kopija i vraćanje", bkHint:"Rezervna kopija sadrži celu zalihu: kalemove, marke, materijale, šablone, a za svaki štampač slotove, štampe i mesečnu statistiku. Svake noći datoteka rezervne kopije se čuva i u {dir} (čuva se poslednjih 7), a rezervne kopije Home Assistant-a takođe sadrže zalihu.", bkDownload:"Preuzmi rezervnu kopiju", bkRestore:"Vrati iz rezervne kopije", bkFound:"Rezervna kopija od {date}: {n} kalemova, {p} štampi.", bkWarn:"Vraćanje zamenjuje trenutnu zalihu. Trenutno stanje se prvo čuva, pa se možete vratiti.", bkGo:"Vrati", bkDone:"Vraćeno {n} kalemova. Prethodno stanje je sačuvano kao {file}.", bkBad:"Ova datoteka nije rezervna kopija ove integracije.", markOrdered:"Označi kao naručeno", ordered:"Naručeno {d}", kofi:"Podrži na Ko-fi", overview:"Pregled", stock:"Na zalihi", lastPrint:"Poslednja štampa", showMore:"Prikaži više", showLess:"Prikaži manje", lowSpools:"Skoro prazni kalemovi", templates:"Šabloni", fromTpl:"Iz šablona", saveTpl:"Sačuvaj kao šablon", tplSaved:"Šablon sačuvan: {name}", tplName:"Naziv šablona", tplHint:"Šablon čuva sve o kalemu osim boje: marku, materijal, površinu, neto težinu, cenu i težinu praznog kalema. Sačuvajte ga u detaljima kalema, zatim ga izaberite u Dodaj kalem → Iz šablona.", noTpl:"Još nema šablona. Otvorite kalem i dodirnite Sačuvaj kao šablon.", byColor:"Boja", leftPct:"Ostalo {p} %", cg:{white:"Bela", grey:"Siva", black:"Crna", beige:"Bež", brown:"Braon", red:"Crvena", orange:"Narandžasta", yellow:"Žuta", green:"Zelena", turquoise:"Tirkizna", blue:"Plava", purple:"Ljubičasta", pink:"Roze"}, printHint:"Izaberite kalem koji je stvarno odštampao svaki deo i po potrebi ispravite grame. Kalemovi dobijaju grame nazad ili ih gube.", edited:"uređeno", stats:"Statistika", allTime:"Sve vreme", dried:"Osušeno", driedToday:"Danas", dryDue:"Osušiti", daysAgo:"pre {n} dana", humidity:"Vlažnost", noData:"Nema štampi u ovom periodu", labels:"Nalepnice", labelsT:"Štampaj nalepnice", labelsHint:"Nalepnice sa QR kodom za označene kalemove. Odštampajte ih na tabak i isecite ili jednu po jednu na štampaču nalepnica.", sheet:"Tabak A4 (3 × 8)", roll:"Štampač nalepnica (jedna po jedna)", selAll:"Sve", selNone:"Ništa", third:"Treća boja", collapse:"Skupi", fmSimilar:"sličan kalem je na zalihi", fmLinkTo:"Poveži sa postojećim kalemom", fmAsNew:"dodaj kao novi kalem", camBtn:"Kamerom", camHint:"Držite kalem na dnevnom svetlu bez blica, ispunite krug filamentom i dodirnite Snimi. Sjajni, svileni i providni filament je samo približan.", camNoLive:"Kamera uživo zahteva HTTPS (na primer Nabu Casa). Umesto toga slikajte fotografiju.", camCapture:"Snimi", camPhoto:"Slikaj", camWhite:"Kalibriši na belom papiru", camReset:"Poništi kalibraciju", camWhiteHint:"Usmerite krug na beli papir pri istom svetlu i dodirnite Snimi ili slikajte.", camWhiteDone:"Balans bele sačuvan. Sada snimite filament.", camUse:"Koristi ovu boju", printersL:"Štampači", groupBy:"Grupiši po", byMat:"Materijal", byBrand:"Marka", byType:"Marka + vrsta", allBrands:"Sve marke", noBrand:"Bez marke", fm:"Bambu Filament Manager", fmHint:"Kalemovi iz Filament Manager-a u Bambu Handy ili Bambu Studio. Ništa u vašoj zalihi se ne prepisuje: kalemovi koje već imate zadržavaju težinu. Označite šta treba dodati.", fmNew:"Novi kalemovi", fmSame:"Verovatno već na zalihi", fmSameHint:"Označite da se ipak doda kao još jedan kalem. Neoznačen se samo povezuje sa vašim kalemom.", fmLinked:"{n} kalemova je već uvezeno ranije i preskače se.", fmDiff:"Težine se razlikuju, zadržava se vaša težina", fmDone:"Dodato {a}, povezano {l}.", fmUndo:"Poništi poslednji uvoz", fmUndone:"Uklonjeno {r} kalemova, {k} zadržano jer su u međuvremenu korišćeni.", fmNothing:"Nema ničeg novog za uvoz.", label:"QR / NFC", labelHint:"Zalepite nalepnicu na kalem. Skenirajte QR kod aplikacijom Home Assistant ili upišite oznaku {id} na NFC nalepnicu. Posle skeniranja telefon pita u koji slot je kalem otišao.", print:"Štampaj", copyTag:"Kopiraj oznaku", copied:"Kopirano", printer:"Štampač", ams:"AMS i spoljni kalem", low:"Pri kraju", shelf:"Polica kalemova", history:"Štampe", code:"Kod kalema", add:"Dodaj kalem", edit:"Uredi", weigh:"Izmeri", save:"Sačuvaj", cancel:"Otkaži", del:"Obriši", archive:"Arhiviraj", close:"Zatvori", search:"Traži boju, marku, kod…", none:"— bez kalema —", reports:"U AMS-u", unknown:"AMS prijavljuje {t}, ali slot nema kalem iz zalihe.", changed:"AMS prijavljuje drugu boju od {n}. Da li je kalem zamenjen?", isIt:"Da li je to {n}?", addAms:"Novi kalem iz AMS-a", empty:"Prazan", showEmpty:"prazni", gross:"Težina na vagi (g)", tare:"Prazan kalem (g)", remember:"Zapamti za marku", result:"Preostalo", revert:"Poništi", reverted:"poništeno", unassigned:"bez slota", printing:"štampa", spools:"kalemova", value:"vrednost", noSpools:"Još nema kalemova. Dodajte prvi.", confirmDel:"Trajno obrisati ovaj kalem?", estimate:"procena", scaleHint:"Stavite kalem na vagu i upišite težinu. Preostali filament se izračunava iz težine praznog kalema.", byScale:"Prema težini ostalo {r} ({g} − {t} prazan kalem)", cost:"trošak štampe", lastCost:"trošak poslednje štampe", costMat:"filament", costEnergy:"energija", measured:"izmereno", guessed:"kalem bez cene, korišćen prosek", brands:"Marke", newBrand:"+ Nova marka…", brandName:"Naziv marke", abbr:"Skraćenica u kodu", abbrHint:"Dodaje se kodu kalema, npr. A-BLA-{a}.", brandsHint:"Dodirnite marku da promenite skraćenicu ili težinu praznog kalema ili upišite novu marku.", exportCsv:"Izvoz CSV", importCsv:"Uvoz CSV", importTitle:"Uvoz kalemova iz CSV-a", importHint:"CSV datoteka sa redom zaglavlja: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Datoteka iz Izvoz CSV odgovara takva kakva jeste. Prazne ćelije ostavljaju vrednost nepromenjenom.", importFound:"{n} kalemova u datoteci: {a} novih, {u} već na zalihi.", updateExisting:"Ažuriraj kalemove koji su već na zalihi", doImport:"Uvezi", importDone:"Dodato {a}, ažurirano {u}, preskočeno {s}.", importRow:"Red {r}: {e}", importNone:"U datoteci nisu pronađeni kalemovi.", month:"Ovaj mesec", printsN:"štampi", tareSrc:{spool:"izmereno za ovaj kalem", brand:"izmereno za marku", web:"poznata vrednost za marku (±10 g)", generic:"opšta procena"}, all:"Sve", slot:"Slot", nothing:"Još ništa nije odštampano.", ext:"Spoljni", hideExt:"Sakrij spoljni kalem", shelfDisp:"Polica samo za prikaz, bez dugmadi i filtera", st:{running:"Štampa", pause:"Pauzirano", prepare:"Priprema", slicing:"Sečenje", init:"Pokretanje", finish:"Završeno", failed:"Neuspelo", idle:"Neaktivan", offline:"Van mreže", unknown:"Nepoznato"}, left:"preostalo", doneAt:"gotovo u", perJob:"grama za zadatak", needs:"još potrebno", nozzle:"mlaznica", bed:"podloga", target:"cilj", layer:"sloj", notEnough:"Nedovoljno: nedostaje oko {g} g", camLive:"Kamera štampača, otvori prikaz uživo", subSpool:"Dovoljan je drugi kalem: {spool}", feeds:"uvlači {s}", materials:"Materijali", newMaterial:"+ Novi materijal", matName:"Naziv materijala", codeStart:"Početak koda", codeStartHint:"Kodovi ovog materijala počinju sa {p}, npr. {p}-BLA-BL", matsHint:"Ugrađeni i sopstveni materijali. Kliknite sopstveni materijal da promenite početak njegovog koda.", removeMat:"Ukloni", grp:{basic:"Svakodnevni", tech:"Tehnički (zatvoreni štampač)", hot:"Visoka temperatura", support:"Potpora", own:"Sopstveni", other:"Ostalo"}, need:{enclosure:"najbolje u zatvorenom štampaču", hardened:"kaljena mlaznica", dry:"osušiti pre štampe", hot:"potreban štampač za visoke temperature"}, scheme:"Šema boja", schemes:{default:"Home Assistant", bambu:"Bambu tamna", bambu_light:"Bambu svetla"}, sectionsL:"Odeljci", cardTitle:"Naslov", bySlot:"Po slotu · na kalemu / još potrebno", codePh:"Kod kalema, npr. A-BLA-BL-2", codeHint:"Upišite kod sa nalepnice kalema da ga pronađete i stavite u slot.", notFound:"Kalem {c} nije na zalihi.", newWithCode:"Dodaj novi kalem {c}", toSlot:"U slot", inSlot:"u {s}", allAbove:"Sve boje su iznad {g}.", spool1:"kalem", spoolsN:"kalemova", fromAms:"Učitaj iz AMS-a", statWeek:"Nedelja", statMonth:"Mesec", statYear:"Godina", costTotal:"Trošak", grams:"Utrošen filament", successRate:"Uspešnost", failedN:"Neuspele", cancelledN:"Otkazane", wasted:"Bačeno", wasteRow:"{g} bačeno", topPrints:"Najskuplje štampe", weekNote:"Nedeljna raspodela dolazi sa spiska štampi.", cancelled:"Otkazana", resultP:"Rezultat"},
  bg: {title:"Filament Organiser", chamber:"камера", nozzleL:"лява дюза", nozzleR:"дясна дюза", speedL:"скорост", fanL:"вентилатор", lightL:"Осветление на принтера", pauseP:"Пауза", resumeP:"Продължи", stopP:"Спри", stopAsk:"Да спра ли печата? След това не може да бъде продължен.", stopYes:"Спри печата", stopNo:"Продължи печата", setT:"Задай", lowerT:"Намали", higherT:"Увеличи", spoolIn:"Макара в слота", spoolMore:"Подробности за макарата", modelL:"Изображение на принтера", modelAuto:"Според свързания принтер", stockT:"Склад", lookL:"Изглед", lookUser:"Според избора на всеки потребител", lookNew:"Нов", lookClassic:"Класически", lookMenu:"Класически изглед", lookTry:"Изпробване на новия изглед", miniOpen:"Отваряне на Filament Organiser", gallery:"Галерия", galleryEmpty:"Изображенията на моделите ще се показват тук от следващия печат.", ready:"Принтерът е готов", onSpool:"{g} на макарата, след печата остават {r}", lowOnly:"Покажи само тези", showAll:"Покажи всички", fnAll:"Всички функции", camera:"Камера", impExp:"Импортиране и експортиране", modelPic:"Преглед на печата, готово {p} %", grams_missing:"Липсват грамове", from_file:"Прочети грамовете от файл", plate:"Плоча", platesT:"Печатни платформи", plateHint:"Изберете платформата, която сега е в принтера. Часовете печат се добавят само към нея.", plateNow:"В принтера", plateAdd:"Добавяне на платформа", plateName:"Име на платформата", plateHours:"{h} ч печат", humT:"Влажност на AMS", humHint:"Изберете сензор за влажност и граница за всеки AMS. Получавате известие, когато влажността е над границата.", humSensor:"Сензор", humMax:"Граница (%)", humOwn:"Сензор на AMS", humReset:"Нулиране", maint:"Поддръжка", maintT:"Поддръжка на принтера", maintHint:"Часовете печат се събират от печатите, записани тук. Когато дойде време за задача, получавате известие; след като я извършите, натиснете Готово.", maintKind:{plate:"Почистване на печатната платформа", lube:"Смазване на водачите и винтовете", nozzle:"Проверка или смяна на дюзата"}, maintDue:"Дължимо", maintLeft:"Остават {h} ч", maintEvery:"На всеки {h} ч", maintLast:"Последно извършена {d}", maintNever:"Още не е извършена", maintDone:"Готово", maintAdd:"Добавяне на задача", maintName:"Име на задачата", hoursL:"Часове печат", remove:"Премахване", intervalH:"Интервал (ч)", projects:"Проекти", projectsT:"Проекти", projNew:"Нов проект", projName:"Име на проекта", customer:"Клиент", pieces:"Бройки", extraCost:"Други разходи (опаковка, труд…)", margin:"Марж (%)", note:"Бележка", closedL:"Проектът е затворен", activeProj:"Новите печати отиват в", noneL:"— няма —", projCost:"Филамент и енергия", projTotal:"Обща цена", projPrice:"Продажна цена", projPiece:"На брой", projProfit:"Печалба", projEmpty:"Още няма проекти. Създайте един, за да групирате печати и да видите каква цена да поискате.", project:"Проект", projConfirm:"Натиснете отново за премахване", prices:"/kg", pricesT:"Цена за kg", pricesHint:"От цените на макарите и нетните тегла, включително празните макари, купени преди.", byBrandType:"По марка и тип", perKg:"/kg", pricesEmpty:"Още никоя макара няма цена.", check:"Проверка на склада", checkT:"Проверка на склада", checkHint:"Тези макари не са претегляни отдавна. Претеглете всяка заедно с макарата ѝ на кантара или потвърдете, че теглото още е вярно.", checkAgo:"претеглена преди {n} дни", checkNever:"никога не е претегляна", checkOk:"Още е вярно", checkEmpty:"Всички макари са претеглени през последните {days} дни.", report:"Отчет", reportT:"Месечен отчет", csv:"Изтегляне на CSV", pdf:"PDF / печат", reportHint:"Печатите и разходите за месеца за вашето счетоводство. PDF отваря прозореца за печат: изберете Запази като PDF.", reportTotal:"Общо", dateL:"Дата", gramsL:"Грамове", hoursH:"Часове", pausedHint:"Печатът е на пауза. Оставащото време спира, докато не продължи.", failedHint:"Печатът е неуспешен. Проверете принтера.", printSuggest:"За грамовете без макара се предлага макарата, която сега е в слота. Проверете я преди запазване.", fmEmpty:"Водите ли макарите си в Bambu Handy или Bambu Studio? Импортирайте ги от Filament Manager.", noSpoolG:"{g} g без макара · назначи", pcL:"Цвят на напредъка", pcMode:{accent:"Акцентен цвят (по подразбиране)", fixed:"Един цвят", thresholds:"Според напредъка"}, colorL:"Цвят", stepFrom:"Стъпка {n}: от %", stepColor:"Стъпка {n}: цвят", smooth:"Плавен преход между цветовете", acL:"Рамка на печатащата макара", acMode:{accent:"Акцентен цвят (по подразбиране)", filament:"Цвят на филамента", custom:"Собствен цвят"}, backup:"Резервно копие", bkTitle:"Резервно копие и възстановяване", bkHint:"Резервното копие съдържа целия склад: макари, марки, материали, шаблони, а за всеки принтер слотовете, печатите и месечната статистика. Всяка нощ се записва и файл с резервно копие в {dir} (пазят се последните 7), а резервните копия на Home Assistant също съдържат склада.", bkDownload:"Изтегляне на резервно копие", bkRestore:"Възстановяване от резервно копие", bkFound:"Резервно копие от {date}: {n} макари, {p} печата.", bkWarn:"Възстановяването заменя текущия склад. Текущото състояние първо се записва, така че можете да се върнете.", bkGo:"Възстанови", bkDone:"Възстановени {n} макари. Предишното състояние е записано като {file}.", bkBad:"Този файл не е резервно копие на тази интеграция.", markOrdered:"Отбележи като поръчано", ordered:"Поръчано {d}", kofi:"Подкрепете в Ko-fi", overview:"Преглед", stock:"В склада", lastPrint:"Последен печат", showMore:"Покажи още", showLess:"Покажи по-малко", lowSpools:"Почти празни макари", templates:"Шаблони", fromTpl:"От шаблон", saveTpl:"Запази като шаблон", tplSaved:"Шаблонът е запазен: {name}", tplName:"Име на шаблона", tplHint:"Шаблонът пази всичко за макарата освен цвета: марка, материал, повърхност, нето тегло, цена и тегло на празната макара. Запазете го в детайлите на макарата, после го изберете в Добавяне на макара → От шаблон.", noTpl:"Все още няма шаблони. Отворете макара и докоснете Запази като шаблон.", byColor:"Цвят", leftPct:"Остават {p} %", cg:{white:"Бял", grey:"Сив", black:"Черен", beige:"Бежов", brown:"Кафяв", red:"Червен", orange:"Оранжев", yellow:"Жълт", green:"Зелен", turquoise:"Тюркоазен", blue:"Син", purple:"Лилав", pink:"Розов"}, printHint:"Изберете макарата, която наистина е отпечатала всяка част, и при нужда поправете грамовете. Макарите получават обратно или губят грамове.", edited:"редактиран", stats:"Статистика", allTime:"За цялото време", dried:"Изсушена", driedToday:"Днес", dryDue:"За сушене", daysAgo:"преди {n} дни", humidity:"Влажност", noData:"Няма печати в този период", labels:"Етикети", labelsT:"Печат на етикети", labelsHint:"Етикети с QR код за отметнатите макари. Отпечатайте ги на лист и ги изрежете или един по един на етикетен принтер.", sheet:"Лист A4 (3 × 8)", roll:"Етикетен принтер (по един)", selAll:"Всички", selNone:"Нито една", third:"Трети цвят", collapse:"Свий", fmSimilar:"подобна макара има в склада", fmLinkTo:"Свържи със съществуваща макара", fmAsNew:"добави като нова макара", camBtn:"С камера", camHint:"Дръжте макарата на дневна светлина без светкавица, запълнете кръга с филамент и докоснете Заснеми. Лъскав, копринен и прозрачен филамент е само приблизителен.", camNoLive:"Камерата на живо изисква HTTPS (например Nabu Casa). Вместо това направете снимка.", camCapture:"Заснеми", camPhoto:"Направи снимка", camWhite:"Калибриране на бяла хартия", camReset:"Нулиране на калибрирането", camWhiteHint:"Насочете кръга към бяла хартия при същата светлина и докоснете Заснеми или направете снимка.", camWhiteDone:"Балансът на бялото е запазен. Сега заснемете филамента.", camUse:"Използвай този цвят", printersL:"Принтери", groupBy:"Групиране по", byMat:"Материал", byBrand:"Марка", byType:"Марка + вид", allBrands:"Всички марки", noBrand:"Без марка", fm:"Bambu Filament Manager", fmHint:"Макари от Filament Manager в Bambu Handy или Bambu Studio. Нищо в склада ви не се презаписва: макарите, които вече имате, запазват теглото си. Отметнете какво да се добави.", fmNew:"Нови макари", fmSame:"Вероятно вече в склада", fmSameHint:"Отметнете, за да я добавите все пак като още една макара. Без отметка само се свързва с вашата макара.", fmLinked:"{n} макари са импортирани по-рано и се пропускат.", fmDiff:"Теглата се различават, вашето тегло се запазва", fmDone:"Добавени {a}, свързани {l}.", fmUndo:"Отмяна на последния импорт", fmUndone:"Премахнати {r} макари, {k} запазени, защото междувременно са използвани.", fmNothing:"Няма нищо ново за импорт.", label:"QR / NFC", labelHint:"Залепете етикета на макарата. Сканирайте QR кода с приложението Home Assistant или запишете таг {id} на NFC стикер. След сканиране телефонът пита в кой слот е отишла макарата.", print:"Печат", copyTag:"Копирай тага", copied:"Копирано", printer:"Принтер", ams:"AMS и външна макара", low:"Свършва", shelf:"Рафт с макари", history:"Печати", code:"Код на макарата", add:"Добави макара", edit:"Редактирай", weigh:"Претегли", save:"Запази", cancel:"Отказ", del:"Изтрий", archive:"Архивирай", close:"Затвори", search:"Търсене на цвят, марка, код…", none:"— без макара —", reports:"В AMS", unknown:"AMS отчита {t}, но в слота няма макара от склада.", changed:"AMS отчита различен цвят от {n}. Сменена ли е макарата?", isIt:"Това ли е {n}?", addAms:"Нова макара от AMS", empty:"Празна", showEmpty:"празни", gross:"Тегло на кантара (g)", tare:"Празна макара (g)", remember:"Запомни за марката", result:"Остатък", revert:"Отмени", reverted:"отменен", unassigned:"без слот", printing:"печата", spools:"макари", value:"стойност", noSpools:"Все още няма макари. Добавете първата.", confirmDel:"Да се изтрие ли тази макара завинаги?", estimate:"приблизително", scaleHint:"Поставете макарата на кантара и въведете теглото. Оставащият филамент се изчислява от теглото на празната макара.", byScale:"По тегло остават {r} ({g} − {t} празна макара)", cost:"цена на печата", lastCost:"цена на последния печат", costMat:"филамент", costEnergy:"енергия", measured:"измерено", guessed:"макара без цена, използвана е средна", brands:"Марки", newBrand:"+ Нова марка…", brandName:"Име на марката", abbr:"Съкращение в кода", abbrHint:"Добавя се към кода на макарата, напр. A-BLA-{a}.", brandsHint:"Докоснете марка, за да промените съкращението или теглото на празната макара, или въведете нова марка.", exportCsv:"Експорт CSV", importCsv:"Импорт CSV", importTitle:"Импорт на макари от CSV", importHint:"CSV файл с ред със заглавия: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Файл от Експорт CSV става както е. Празните клетки оставят стойността непроменена.", importFound:"{n} макари във файла: {a} нови, {u} вече в склада.", updateExisting:"Обнови макарите, които вече са в склада", doImport:"Импортирай", importDone:"Добавени {a}, обновени {u}, пропуснати {s}.", importRow:"Ред {r}: {e}", importNone:"Във файла не са намерени макари.", month:"Този месец", printsN:"печата", tareSrc:{spool:"претеглено за тази макара", brand:"претеглено за марката", web:"известна стойност за марката (±10 g)", generic:"обща оценка"}, all:"Всички", slot:"Слот", nothing:"Все още нищо не е отпечатано.", ext:"Външна", hideExt:"Скриване на външната макара", shelfDisp:"Рафт само за показване, без бутони и филтри", st:{running:"Печата", pause:"На пауза", prepare:"Подготовка", slicing:"Слайсване", init:"Стартиране", finish:"Завършен", failed:"Неуспешен", idle:"Неактивен", offline:"Офлайн", unknown:"Неизвестно"}, left:"остават", doneAt:"готово в", perJob:"грама за задачата", needs:"още нужни", nozzle:"дюза", bed:"плоча", target:"цел", layer:"слой", notEnough:"Недостатъчно: липсват около {g} g", camLive:"Камера на принтера, отваряне на изгледа на живо", subSpool:"Друга макара е достатъчна: {spool}", feeds:"подава {s}", materials:"Материали", newMaterial:"+ Нов материал", matName:"Име на материала", codeStart:"Начало на кода", codeStartHint:"Кодовете на този материал започват с {p}, напр. {p}-BLA-BL", matsHint:"Вградени и собствени материали. Щракнете върху собствен материал, за да промените началото на кода му.", removeMat:"Премахни", grp:{basic:"Ежедневни", tech:"Технически (затворен принтер)", hot:"Високотемпературни", support:"Поддръжки", own:"Собствени", other:"Други"}, need:{enclosure:"най-добре в затворен принтер", hardened:"закалена дюза", dry:"изсушете преди печат", hot:"нужен е високотемпературен принтер"}, scheme:"Цветова схема", schemes:{default:"Home Assistant", bambu:"Bambu тъмна", bambu_light:"Bambu светла"}, sectionsL:"Секции", cardTitle:"Заглавие", bySlot:"По слот · на макарата / още нужни", codePh:"Код на макарата, напр. A-BLA-BL-2", codeHint:"Въведете кода от етикета на макарата, за да я намерите и поставите в слот.", notFound:"Макара {c} не е в склада.", newWithCode:"Добави нова макара {c}", toSlot:"В слот", inSlot:"в {s}", allAbove:"Всички цветове са над {g}.", spool1:"макара", spoolsN:"макари", fromAms:"Зареди от AMS", statWeek:"Седмица", statMonth:"Месец", statYear:"Година", costTotal:"Разход", grams:"Използван филамент", successRate:"Успеваемост", failedN:"Неуспешни", cancelledN:"Отменени", wasted:"Пропиляно", wasteRow:"{g} пропилени", topPrints:"Най-скъпи печати", weekNote:"Седмичната разбивка идва от списъка с печати.", cancelled:"Отменен", resultP:"Резултат"},
  el: {title:"Filament Organiser", chamber:"θάλαμος", nozzleL:"αριστερό ακροφύσιο", nozzleR:"δεξί ακροφύσιο", speedL:"ταχύτητα", fanL:"ανεμιστήρας", lightL:"Φως εκτυπωτή", pauseP:"Παύση", resumeP:"Συνέχιση", stopP:"Διακοπή", stopAsk:"Διακοπή της εκτύπωσης; Δεν μπορεί να συνεχιστεί μετά.", stopYes:"Διακοπή εκτύπωσης", stopNo:"Συνέχιση εκτύπωσης", setT:"Ορισμός", lowerT:"Μείωση", higherT:"Αύξηση", spoolIn:"Καρούλι στη θέση", spoolMore:"Λεπτομέρειες καρουλιού", modelL:"Εικόνα εκτυπωτή", modelAuto:"Σύμφωνα με τον συνδεδεμένο εκτυπωτή", stockT:"Απόθεμα", lookL:"Εμφάνιση", lookUser:"Όπως επιλέγει κάθε χρήστης", lookNew:"Νέα", lookClassic:"Κλασική", lookMenu:"Κλασική εμφάνιση", lookTry:"Δοκιμή της νέας εμφάνισης", miniOpen:"Άνοιγμα του Filament Organiser", gallery:"Συλλογή", galleryEmpty:"Οι εικόνες των μοντέλων θα εμφανίζονται εδώ από την επόμενη εκτύπωση.", ready:"Ο εκτυπωτής είναι έτοιμος", onSpool:"{g} στο καρούλι, απομένουν {r} μετά την εκτύπωση", lowOnly:"Εμφάνιση μόνο αυτών", showAll:"Εμφάνιση όλων", fnAll:"Όλες οι λειτουργίες", camera:"Κάμερα", impExp:"Εισαγωγή και εξαγωγή", modelPic:"Προεπισκόπηση εκτύπωσης, ολοκληρώθηκε το {p} %", grams_missing:"Λείπουν γραμμάρια", from_file:"Ανάγνωση γραμμαρίων από αρχείο", plate:"Πλάκα", platesT:"Πλάκες εκτύπωσης", plateHint:"Επιλέξτε την πλάκα που βρίσκεται τώρα στον εκτυπωτή. Οι ώρες εκτύπωσης προστίθενται μόνο σε εκείνη την πλάκα.", plateNow:"Στον εκτυπωτή", plateAdd:"Προσθήκη πλάκας", plateName:"Όνομα πλάκας", plateHours:"{h} ώρες εκτύπωσης", humT:"Υγρασία AMS", humHint:"Επιλέξτε αισθητήρα υγρασίας και όριο για κάθε AMS. Λαμβάνετε ειδοποίηση όταν η υγρασία ξεπερνά το όριο.", humSensor:"Αισθητήρας", humMax:"Όριο (%)", humOwn:"Αισθητήρας του AMS", humReset:"Επαναφορά", maint:"Συντήρηση", maintT:"Συντήρηση εκτυπωτή", maintHint:"Οι ώρες εκτύπωσης αθροίζονται από τις εκτυπώσεις που καταγράφονται εδώ. Όταν μια εργασία απαιτείται, λαμβάνετε ειδοποίηση· πατήστε Έγινε αφού την κάνετε.", maintKind:{plate:"Καθαρισμός της πλάκας εκτύπωσης", lube:"Λίπανση των ράβδων και των κοχλιών", nozzle:"Έλεγχος ή αντικατάσταση του ακροφυσίου"}, maintDue:"Απαιτείται", maintLeft:"Απομένουν {h} ώρες", maintEvery:"Κάθε {h} ώρες", maintLast:"Τελευταία φορά {d}", maintNever:"Δεν έχει γίνει ακόμη", maintDone:"Έγινε", maintAdd:"Προσθήκη εργασίας", maintName:"Όνομα εργασίας", hoursL:"Ώρες εκτύπωσης", remove:"Αφαίρεση", intervalH:"Διάστημα (ώρες)", projects:"Έργα", projectsT:"Έργα", projNew:"Νέο έργο", projName:"Όνομα έργου", customer:"Πελάτης", pieces:"Τεμάχια", extraCost:"Άλλα κόστη (συσκευασία, εργασία…)", margin:"Περιθώριο κέρδους (%)", note:"Σημείωση", closedL:"Το έργο έκλεισε", activeProj:"Οι νέες εκτυπώσεις πηγαίνουν σε", noneL:"— κανένα —", projCost:"Νήμα και ενέργεια", projTotal:"Συνολικό κόστος", projPrice:"Τιμή πώλησης", projPiece:"Ανά τεμάχιο", projProfit:"Κέρδος", projEmpty:"Δεν υπάρχουν έργα ακόμη. Δημιουργήστε ένα για να ομαδοποιήσετε εκτυπώσεις και να δείτε τι να χρεώσετε.", project:"Έργο", projConfirm:"Πατήστε ξανά για αφαίρεση", prices:"/kg", pricesT:"Τιμή ανά kg", pricesHint:"Από τις τιμές των καρουλιών και τα καθαρά βάρη, συμπεριλαμβανομένων των άδειων καρουλιών που αγοράσατε παλαιότερα.", byBrandType:"Ανά μάρκα και τύπο", perKg:"/kg", pricesEmpty:"Κανένα καρούλι δεν έχει ακόμη τιμή.", check:"Έλεγχος αποθέματος", checkT:"Έλεγχος αποθέματος", checkHint:"Αυτά τα καρούλια δεν έχουν ζυγιστεί εδώ και καιρό. Ζυγίστε το καθένα μαζί με το καρούλι του στη ζυγαριά ή επιβεβαιώστε ότι το βάρος είναι ακόμη σωστό.", checkAgo:"ζυγίστηκε πριν από {n} ημέρες", checkNever:"δεν έχει ζυγιστεί ποτέ", checkOk:"Ακόμη σωστό", checkEmpty:"Όλα τα καρούλια ζυγίστηκαν τις τελευταίες {days} ημέρες.", report:"Αναφορά", reportT:"Μηνιαία αναφορά", csv:"Λήψη CSV", pdf:"PDF / εκτύπωση", reportHint:"Οι εκτυπώσεις και τα κόστη του μήνα για τη λογιστική σας. Το PDF ανοίγει το παράθυρο εκτύπωσης: επιλέξτε Αποθήκευση ως PDF.", reportTotal:"Σύνολο", dateL:"Ημερομηνία", gramsL:"Γραμμάρια", hoursH:"Ώρες", pausedHint:"Η εκτύπωση είναι σε παύση. Ο υπολειπόμενος χρόνος σταματά μέχρι να συνεχιστεί.", failedHint:"Η εκτύπωση απέτυχε. Ελέγξτε τον εκτυπωτή.", printSuggest:"Για τα γραμμάρια χωρίς καρούλι προτείνεται το καρούλι που είναι τώρα στη θέση. Ελέγξτε το πριν την αποθήκευση.", fmEmpty:"Κρατάτε τα καρούλια σας στο Bambu Handy ή στο Bambu Studio; Εισαγάγετέ τα από το Filament Manager.", noSpoolG:"{g} g χωρίς καρούλι · αντιστοίχιση", pcL:"Χρώμα προόδου", pcMode:{accent:"Χρώμα έμφασης (προεπιλογή)", fixed:"Ένα χρώμα", thresholds:"Ανάλογα με την πρόοδο"}, colorL:"Χρώμα", stepFrom:"Βήμα {n}: από %", stepColor:"Βήμα {n}: χρώμα", smooth:"Ομαλή μετάβαση μεταξύ χρωμάτων", acL:"Πλαίσιο του καρουλιού που εκτυπώνει", acMode:{accent:"Χρώμα έμφασης (προεπιλογή)", filament:"Χρώμα νήματος", custom:"Δικό σας χρώμα"}, backup:"Αντίγραφο", bkTitle:"Αντίγραφο ασφαλείας και επαναφορά", bkHint:"Ένα αντίγραφο ασφαλείας περιέχει όλο το απόθεμα: καρούλια, μάρκες, υλικά, πρότυπα και για κάθε εκτυπωτή τις θέσεις, τις εκτυπώσεις και τα μηνιαία στατιστικά. Κάθε νύχτα αποθηκεύεται επίσης ένα αρχείο αντιγράφου στο {dir} (κρατιούνται τα τελευταία 7), και τα αντίγραφα ασφαλείας του Home Assistant περιέχουν επίσης το απόθεμα.", bkDownload:"Λήψη αντιγράφου", bkRestore:"Επαναφορά από αντίγραφο", bkFound:"Αντίγραφο από {date}: {n} καρούλια, {p} εκτυπώσεις.", bkWarn:"Η επαναφορά αντικαθιστά το τρέχον απόθεμα. Η τρέχουσα κατάσταση αποθηκεύεται πρώτα, ώστε να μπορείτε να επιστρέψετε.", bkGo:"Επαναφορά", bkDone:"Επαναφέρθηκαν {n} καρούλια. Η προηγούμενη κατάσταση αποθηκεύτηκε ως {file}.", bkBad:"Αυτό το αρχείο δεν είναι αντίγραφο ασφαλείας αυτής της ενσωμάτωσης.", markOrdered:"Σήμανση ως παραγγελμένο", ordered:"Παραγγέλθηκε {d}", kofi:"Υποστήριξη στο Ko-fi", overview:"Επισκόπηση", stock:"Σε απόθεμα", lastPrint:"Τελευταία εκτύπωση", showMore:"Εμφάνιση περισσότερων", showLess:"Εμφάνιση λιγότερων", lowSpools:"Σχεδόν άδεια καρούλια", templates:"Πρότυπα", fromTpl:"Από πρότυπο", saveTpl:"Αποθήκευση ως πρότυπο", tplSaved:"Το πρότυπο αποθηκεύτηκε: {name}", tplName:"Όνομα προτύπου", tplHint:"Ένα πρότυπο κρατά τα πάντα ενός καρουλιού εκτός από το χρώμα: μάρκα, υλικό, φινίρισμα, καθαρό βάρος, τιμή και βάρος άδειου καρουλιού. Αποθηκεύστε το στις λεπτομέρειες του καρουλιού και επιλέξτε το στο Προσθήκη καρουλιού → Από πρότυπο.", noTpl:"Δεν υπάρχουν ακόμη πρότυπα. Ανοίξτε ένα καρούλι και πατήστε Αποθήκευση ως πρότυπο.", byColor:"Χρώμα", leftPct:"Απομένει {p} %", cg:{white:"Λευκό", grey:"Γκρι", black:"Μαύρο", beige:"Μπεζ", brown:"Καφέ", red:"Κόκκινο", orange:"Πορτοκαλί", yellow:"Κίτρινο", green:"Πράσινο", turquoise:"Τιρκουάζ", blue:"Μπλε", purple:"Μωβ", pink:"Ροζ"}, printHint:"Επιλέξτε το καρούλι που πραγματικά εκτύπωσε κάθε μέρος και διορθώστε τα γραμμάρια αν χρειάζεται. Τα καρούλια παίρνουν πίσω ή χάνουν γραμμάρια.", edited:"επεξεργάστηκε", stats:"Στατιστικά", allTime:"Όλο το διάστημα", dried:"Στεγνώθηκε", driedToday:"Σήμερα", dryDue:"Για στέγνωμα", daysAgo:"πριν από {n} ημέρες", humidity:"Υγρασία", noData:"Καμία εκτύπωση σε αυτή την περίοδο", labels:"Ετικέτες", labelsT:"Εκτύπωση ετικετών", labelsHint:"Ετικέτες με κωδικό QR για τα επιλεγμένα καρούλια. Εκτυπώστε τις σε φύλλο και κόψτε τις ή μία μία σε εκτυπωτή ετικετών.", sheet:"Φύλλο A4 (3 × 8)", roll:"Εκτυπωτής ετικετών (μία μία)", selAll:"Όλα", selNone:"Κανένα", third:"Τρίτο χρώμα", collapse:"Σύμπτυξη", fmSimilar:"παρόμοιο καρούλι υπάρχει στο απόθεμα", fmLinkTo:"Σύνδεση με υπάρχον καρούλι", fmAsNew:"προσθήκη ως νέο καρούλι", camBtn:"Από κάμερα", camHint:"Κρατήστε το καρούλι στο φως της ημέρας χωρίς φλας, γεμίστε τον κύκλο με νήμα και πατήστε Λήψη. Γυαλιστερό, μεταξωτό και διάφανο νήμα είναι μόνο κατά προσέγγιση.", camNoLive:"Η ζωντανή κάμερα χρειάζεται HTTPS (για παράδειγμα Nabu Casa). Τραβήξτε φωτογραφία αντί γι' αυτό.", camCapture:"Λήψη", camPhoto:"Λήψη φωτογραφίας", camWhite:"Βαθμονόμηση σε λευκό χαρτί", camReset:"Επαναφορά βαθμονόμησης", camWhiteHint:"Στρέψτε τον κύκλο σε λευκό χαρτί με τον ίδιο φωτισμό και πατήστε Λήψη ή τραβήξτε φωτογραφία.", camWhiteDone:"Η ισορροπία λευκού αποθηκεύτηκε. Τώρα τραβήξτε το νήμα.", camUse:"Χρήση αυτού του χρώματος", printersL:"Εκτυπωτές", groupBy:"Ομαδοποίηση κατά", byMat:"Υλικό", byBrand:"Μάρκα", byType:"Μάρκα + τύπος", allBrands:"Όλες οι μάρκες", noBrand:"Χωρίς μάρκα", fm:"Bambu Filament Manager", fmHint:"Καρούλια από το Filament Manager στο Bambu Handy ή στο Bambu Studio. Τίποτα στο απόθεμά σας δεν αντικαθίσταται: τα καρούλια που έχετε ήδη κρατούν το βάρος τους. Επιλέξτε τι θα προστεθεί.", fmNew:"Νέα καρούλια", fmSame:"Πιθανώς ήδη στο απόθεμα", fmSameHint:"Επιλέξτε για να προστεθεί ούτως ή άλλως ως ακόμη ένα καρούλι. Χωρίς επιλογή απλώς συνδέεται με το καρούλι σας.", fmLinked:"{n} καρούλια εισήχθησαν παλαιότερα και παραλείπονται.", fmDiff:"Τα βάρη διαφέρουν, κρατιέται το δικό σας βάρος", fmDone:"Προστέθηκαν {a}, συνδέθηκαν {l}.", fmUndo:"Αναίρεση τελευταίας εισαγωγής", fmUndone:"Αφαιρέθηκαν {r} καρούλια, {k} κρατήθηκαν επειδή χρησιμοποιήθηκαν στο μεταξύ.", fmNothing:"Τίποτα νέο για εισαγωγή.", label:"QR / NFC", labelHint:"Κολλήστε την ετικέτα στο καρούλι. Σαρώστε τον κωδικό QR με την εφαρμογή Home Assistant ή γράψτε την ετικέτα {id} σε αυτοκόλλητο NFC. Μετά τη σάρωση το τηλέφωνο ρωτά σε ποια θέση μπήκε το καρούλι.", print:"Εκτύπωση", copyTag:"Αντιγραφή ετικέτας", copied:"Αντιγράφηκε", printer:"Εκτυπωτής", ams:"AMS και εξωτερικό καρούλι", low:"Τελειώνει", shelf:"Ράφι καρουλιών", history:"Εκτυπώσεις", code:"Κωδικός καρουλιού", add:"Προσθήκη καρουλιού", edit:"Επεξεργασία", weigh:"Ζύγιση", save:"Αποθήκευση", cancel:"Άκυρο", del:"Διαγραφή", archive:"Αρχειοθέτηση", close:"Κλείσιμο", search:"Αναζήτηση χρώματος, μάρκας, κωδικού…", none:"— χωρίς καρούλι —", reports:"Στο AMS", unknown:"Το AMS αναφέρει {t}, αλλά η θέση δεν έχει καρούλι από το απόθεμα.", changed:"Το AMS αναφέρει διαφορετικό χρώμα από το {n}. Άλλαξε το καρούλι;", isIt:"Είναι το {n};", addAms:"Νέο καρούλι από AMS", empty:"Άδειο", showEmpty:"άδεια", gross:"Βάρος στη ζυγαριά (g)", tare:"Άδειο καρούλι (g)", remember:"Απομνημόνευση για τη μάρκα", result:"Υπόλοιπο", revert:"Αναίρεση", reverted:"αναιρέθηκε", unassigned:"χωρίς θέση", printing:"εκτυπώνει", spools:"καρούλια", value:"αξία", noSpools:"Δεν υπάρχουν ακόμη καρούλια. Προσθέστε το πρώτο.", confirmDel:"Οριστική διαγραφή αυτού του καρουλιού;", estimate:"εκτίμηση", scaleHint:"Βάλτε το καρούλι στη ζυγαριά και πληκτρολογήστε το βάρος. Το υπόλοιπο νήμα υπολογίζεται από το βάρος του άδειου καρουλιού.", byScale:"Κατά βάρος απομένουν {r} ({g} − {t} άδειο καρούλι)", cost:"κόστος εκτύπωσης", lastCost:"κόστος τελευταίας εκτύπωσης", costMat:"νήμα", costEnergy:"ενέργεια", measured:"μετρημένο", guessed:"καρούλι χωρίς τιμή, χρήση μέσου όρου", brands:"Μάρκες", newBrand:"+ Νέα μάρκα…", brandName:"Όνομα μάρκας", abbr:"Συντομογραφία κωδικού", abbrHint:"Προστίθεται στον κωδικό καρουλιού, π.χ. A-BLA-{a}.", brandsHint:"Πατήστε μια μάρκα για να αλλάξετε τη συντομογραφία ή το βάρος άδειου καρουλιού, ή πληκτρολογήστε νέα μάρκα.", exportCsv:"Εξαγωγή CSV", importCsv:"Εισαγωγή CSV", importTitle:"Εισαγωγή καρουλιών από CSV", importHint:"Αρχείο CSV με γραμμή κεφαλίδων: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Ένα αρχείο από την Εξαγωγή CSV ταιριάζει ως έχει. Τα κενά κελιά αφήνουν την τιμή ως έχει.", importFound:"{n} καρούλια στο αρχείο: {a} νέα, {u} ήδη στο απόθεμα.", updateExisting:"Ενημέρωση καρουλιών που είναι ήδη στο απόθεμα", doImport:"Εισαγωγή", importDone:"Προστέθηκαν {a}, ενημερώθηκαν {u}, παραλείφθηκαν {s}.", importRow:"Γραμμή {r}: {e}", importNone:"Δεν βρέθηκαν καρούλια στο αρχείο.", month:"Αυτόν τον μήνα", printsN:"εκτυπώσεις", tareSrc:{spool:"ζυγίστηκε για αυτό το καρούλι", brand:"ζυγίστηκε για τη μάρκα", web:"γνωστή τιμή για τη μάρκα (±10 g)", generic:"γενική εκτίμηση"}, all:"Όλα", slot:"Θέση", nothing:"Δεν έχει εκτυπωθεί τίποτα ακόμη.", ext:"Εξωτερικό", hideExt:"Απόκρυψη του εξωτερικού καρουλιού", shelfDisp:"Ράφι μόνο για προβολή, χωρίς κουμπιά και φίλτρα", st:{running:"Εκτυπώνει", pause:"Σε παύση", prepare:"Προετοιμασία", slicing:"Τεμαχισμός", init:"Εκκίνηση", finish:"Ολοκληρώθηκε", failed:"Απέτυχε", idle:"Αδράνεια", offline:"Εκτός σύνδεσης", unknown:"Άγνωστο"}, left:"απομένουν", doneAt:"τέλος στις", perJob:"γραμμάρια για την εργασία", needs:"χρειάζονται ακόμη", nozzle:"ακροφύσιο", bed:"πλάκα", target:"στόχος", layer:"στρώση", notEnough:"Δεν αρκεί: λείπουν περίπου {g} g", camLive:"Κάμερα εκτυπωτή, άνοιγμα ζωντανής προβολής", subSpool:"Ένα άλλο καρούλι επαρκεί: {spool}", feeds:"τροφοδοτεί {s}", materials:"Υλικά", newMaterial:"+ Νέο υλικό", matName:"Όνομα υλικού", codeStart:"Αρχή κωδικού", codeStartHint:"Οι κωδικοί αυτού του υλικού ξεκινούν με {p}, π.χ. {p}-BLA-BL", matsHint:"Ενσωματωμένα και δικά σας υλικά. Κάντε κλικ σε δικό σας υλικό για να αλλάξετε την αρχή του κωδικού του.", removeMat:"Αφαίρεση", grp:{basic:"Καθημερινά", tech:"Τεχνικά (κλειστός εκτυπωτής)", hot:"Υψηλής θερμοκρασίας", support:"Στηρίγματα", own:"Δικά σας", other:"Άλλα"}, need:{enclosure:"καλύτερα σε κλειστό εκτυπωτή", hardened:"σκληρυμένο ακροφύσιο", dry:"στέγνωμα πριν την εκτύπωση", hot:"χρειάζεται εκτυπωτή υψηλής θερμοκρασίας"}, scheme:"Χρωματικός συνδυασμός", schemes:{default:"Home Assistant", bambu:"Bambu σκοτεινό", bambu_light:"Bambu φωτεινό"}, sectionsL:"Ενότητες", cardTitle:"Τίτλος", bySlot:"Ανά θέση · στο καρούλι / χρειάζονται ακόμη", codePh:"Κωδικός καρουλιού, π.χ. A-BLA-BL-2", codeHint:"Πληκτρολογήστε τον κωδικό από την ετικέτα του καρουλιού για να το βρείτε και να το βάλετε σε θέση.", notFound:"Το καρούλι {c} δεν είναι στο απόθεμα.", newWithCode:"Προσθήκη νέου καρουλιού {c}", toSlot:"Σε θέση", inSlot:"στη {s}", allAbove:"Όλα τα χρώματα είναι πάνω από {g}.", spool1:"καρούλι", spoolsN:"καρούλια", fromAms:"Φόρτωση από AMS", statWeek:"Εβδομάδα", statMonth:"Μήνας", statYear:"Έτος", costTotal:"Κόστος", grams:"Νήμα που χρησιμοποιήθηκε", successRate:"Ποσοστό επιτυχίας", failedN:"Απέτυχαν", cancelledN:"Ακυρώθηκαν", wasted:"Σπατάλη", wasteRow:"{g} σπατάλη", topPrints:"Ακριβότερες εκτυπώσεις", weekNote:"Η εβδομαδιαία ανάλυση προέρχεται από τη λίστα εκτυπώσεων.", cancelled:"Ακυρώθηκε", resultP:"Αποτέλεσμα"},
  lt: {title:"Filament Organiser", chamber:"kamera", nozzleL:"kairysis antgalis", nozzleR:"dešinysis antgalis", speedL:"greitis", fanL:"ventiliatorius", lightL:"Spausdintuvo šviesa", pauseP:"Pristabdyti", resumeP:"Tęsti", stopP:"Stabdyti", stopAsk:"Sustabdyti spausdinimą? Vėliau jo tęsti nebus galima.", stopYes:"Sustabdyti spausdinimą", stopNo:"Spausdinti toliau", setT:"Nustatyti", lowerT:"Sumažinti", higherT:"Padidinti", spoolIn:"Ritė lizde", spoolMore:"Ritės informacija", modelL:"Spausdintuvo paveikslėlis", modelAuto:"Pagal prijungtą spausdintuvą", stockT:"Atsargos", lookL:"Išvaizda", lookUser:"Pagal kiekvieno naudotojo pasirinkimą", lookNew:"Nauja", lookClassic:"Klasikinė", lookMenu:"Klasikinė išvaizda", lookTry:"Išbandyti naują išvaizdą", miniOpen:"Atidaryti Filament Organiser", gallery:"Galerija", galleryEmpty:"Modelių paveikslėliai čia bus rodomi nuo kito spausdinimo.", ready:"Spausdintuvas paruoštas", onSpool:"Ritėje {g}, po spausdinimo liks {r}", lowOnly:"Rodyti tik šias", showAll:"Rodyti viską", fnAll:"Visos funkcijos", camera:"Kamera", impExp:"Importas ir eksportas", modelPic:"Spaudinio peržiūra, atlikta {p} %", grams_missing:"Trūksta gramų", from_file:"Nuskaityti gramus iš failo", plate:"Plokštė", platesT:"Spausdinimo pagrindai", plateHint:"Pasirinkite pagrindą, kuris dabar yra spausdintuve. Spausdinimo valandos pridedamos tik tam pagrindui.", plateNow:"Spausdintuve", plateAdd:"Pridėti pagrindą", plateName:"Pagrindo pavadinimas", plateHours:"atspausdinta {h} h", humT:"AMS drėgmė", humHint:"Kiekvienam AMS pasirinkite drėgmės jutiklį ir ribą. Kai drėgmė viršija ribą, gaunate pranešimą.", humSensor:"Jutiklis", humMax:"Riba (%)", humOwn:"AMS jutiklis", humReset:"Atstatyti", maint:"Priežiūra", maintT:"Spausdintuvo priežiūra", maintHint:"Spausdinimo valandos sumuojamos iš čia užfiksuotų spaudinių. Kai užduotį reikia atlikti, gausite pranešimą; atlikę palieskite Atlikta.", maintKind:{plate:"Nuvalykite spausdinimo pagrindą", lube:"Sutepkite ašis ir sraigtus", nozzle:"Patikrinkite arba pakeiskite purkštuką"}, maintDue:"Reikia atlikti", maintLeft:"Liko {h} h", maintEvery:"Kas {h} h", maintLast:"Paskutinį kartą atlikta {d}", maintNever:"Dar neatlikta", maintDone:"Atlikta", maintAdd:"Pridėti užduotį", maintName:"Užduoties pavadinimas", hoursL:"Spausdinimo valandos", remove:"Pašalinti", intervalH:"Intervalas (h)", projects:"Projektai", projectsT:"Projektai", projNew:"Naujas projektas", projName:"Projekto pavadinimas", customer:"Klientas", pieces:"Vienetai", extraCost:"Kitos išlaidos (pakuotė, darbas…)", margin:"Marža (%)", note:"Pastaba", closedL:"Projektas uždarytas", activeProj:"Nauji spaudiniai eina į", noneL:"— nėra —", projCost:"Filamentas ir energija", projTotal:"Bendra savikaina", projPrice:"Pardavimo kaina", projPiece:"Už vienetą", projProfit:"Pelnas", projEmpty:"Projektų dar nėra. Sukurkite, kad sugrupuotumėte spaudinius ir pamatytumėte, kiek imti.", project:"Projektas", projConfirm:"Palieskite dar kartą, kad pašalintumėte", prices:"/kg", pricesT:"Kaina už kg", pricesHint:"Pagal ričių kainas ir grynąjį svorį, įskaitant tuščias rites, kurias pirkote anksčiau.", byBrandType:"Pagal prekės ženklą ir tipą", perKg:"/kg", pricesEmpty:"Nė viena ritė dar neturi kainos.", check:"Atsargų patikra", checkT:"Atsargų patikra", checkHint:"Šios ritės ilgai nebuvo sveriamos. Pasverkite kiekvieną su jos šerdimi ant svarstyklių arba patvirtinkite, kad svoris vis dar teisingas.", checkAgo:"pasverta prieš {n} d.", checkNever:"niekada nesverta", checkOk:"Vis dar teisinga", checkEmpty:"Visos ritės buvo pasverstos per pastarąsias {days} d.", report:"Ataskaita", reportT:"Mėnesio ataskaita", csv:"Atsisiųsti CSV", pdf:"PDF / spausdinti", reportHint:"Mėnesio spaudiniai ir išlaidos jūsų buhalterijai. PDF atveria spausdinimo langą: pasirinkite Išsaugoti kaip PDF.", reportTotal:"Iš viso", dateL:"Data", gramsL:"Gramai", hoursH:"Valandos", pausedHint:"Spausdinimas pristabdytas. Likęs laikas stovi, kol jis bus tęsiamas.", failedHint:"Spausdinimas nepavyko. Patikrinkite spausdintuvą.", printSuggest:"Gramams be ritės siūloma ritė, kuri dabar yra lizde. Patikrinkite ją prieš išsaugodami.", fmEmpty:"Ar rites tvarkote Bambu Handy ar Bambu Studio? Importuokite jas iš Filament Manager.", noSpoolG:"{g} g be ritės · priskirti", pcL:"Eigos spalva", pcMode:{accent:"Akcento spalva (numatyta)", fixed:"Viena spalva", thresholds:"Pagal eigą"}, colorL:"Spalva", stepFrom:"{n} žingsnis: nuo %", stepColor:"{n} žingsnis: spalva", smooth:"Sklandus perėjimas tarp spalvų", acL:"Spausdinančios ritės rėmelis", acMode:{accent:"Akcento spalva (numatyta)", filament:"Gijos spalva", custom:"Sava spalva"}, backup:"Atsarginė kopija", bkTitle:"Atsarginė kopija ir atkūrimas", bkHint:"Atsarginėje kopijoje yra visos atsargos: ritės, prekės ženklai, medžiagos, šablonai ir kiekvieno spausdintuvo lizdai, spaudiniai bei mėnesio statistika. Kiekvieną naktį atsarginės kopijos failas taip pat išsaugomas į {dir} (laikomi paskutiniai 7), o Home Assistant atsarginėse kopijose taip pat yra atsargos.", bkDownload:"Atsisiųsti atsarginę kopiją", bkRestore:"Atkurti iš atsarginės kopijos", bkFound:"Atsarginė kopija iš {date}: ritės {n}, spaudiniai {p}.", bkWarn:"Atkūrimas pakeičia dabartines atsargas. Dabartinė būsena pirmiausia išsaugoma, todėl galite grįžti.", bkGo:"Atkurti", bkDone:"Atkurta ričių: {n}. Ankstesnė būsena išsaugota kaip {file}.", bkBad:"Šis failas nėra šios integracijos atsarginė kopija.", markOrdered:"Pažymėti kaip užsakytą", ordered:"Užsakyta {d}", kofi:"Paremti per Ko-fi", overview:"Apžvalga", stock:"Atsargose", lastPrint:"Paskutinis spaudinys", showMore:"Rodyti daugiau", showLess:"Rodyti mažiau", lowSpools:"Beveik tuščios ritės", templates:"Šablonai", fromTpl:"Iš šablono", saveTpl:"Išsaugoti kaip šabloną", tplSaved:"Šablonas išsaugotas: {name}", tplName:"Šablono pavadinimas", tplHint:"Šablonas išsaugo viską apie ritę, išskyrus spalvą: prekės ženklą, medžiagą, paviršių, grynąjį svorį, kainą ir tuščios ritės svorį. Išsaugokite jį ritės informacijoje, tada pasirinkite Pridėti ritę → Iš šablono.", noTpl:"Šablonų dar nėra. Atidarykite ritę ir bakstelėkite Išsaugoti kaip šabloną.", byColor:"Spalva", leftPct:"Liko {p} %", cg:{white:"Balta", grey:"Pilka", black:"Juoda", beige:"Smėlio", brown:"Ruda", red:"Raudona", orange:"Oranžinė", yellow:"Geltona", green:"Žalia", turquoise:"Turkio", blue:"Mėlyna", purple:"Violetinė", pink:"Rožinė"}, printHint:"Pasirinkite ritę, kuri iš tikrųjų spausdino kiekvieną dalį, ir prireikus pataisykite gramus. Ritės atgauna arba praranda gramus.", edited:"redaguota", stats:"Statistika", allTime:"Visas laikas", dried:"Išdžiovinta", driedToday:"Šiandien", dryDue:"Išdžiovinti", daysAgo:"prieš {n} d.", humidity:"Drėgmė", noData:"Šiuo laikotarpiu spaudinių nėra", labels:"Etiketės", labelsT:"Spausdinti etiketes", labelsHint:"Etiketės su QR kodu pažymėtoms ritėms. Atspausdinkite jas ant lapo ir iškirpkite arba po vieną etikečių spausdintuvu.", sheet:"A4 lapas (3 × 8)", roll:"Etikečių spausdintuvas (po vieną)", selAll:"Visos", selNone:"Nė vienos", third:"Trečia spalva", collapse:"Suskleisti", fmSimilar:"atsargose yra panaši ritė", fmLinkTo:"Susieti su esama rite", fmAsNew:"pridėti kaip naują ritę", camBtn:"Iš kameros", camHint:"Laikykite ritę dienos šviesoje be blykstės, užpildykite apskritimą gija ir bakstelėkite Fiksuoti. Blizgi, šilkinė ir skaidri gija yra tik apytikslė.", camNoLive:"Tiesioginei kamerai reikia HTTPS (pavyzdžiui, Nabu Casa). Vietoj to nufotografuokite.", camCapture:"Fiksuoti", camPhoto:"Nufotografuoti", camWhite:"Kalibruoti ant balto popieriaus", camReset:"Atstatyti kalibravimą", camWhiteHint:"Nukreipkite apskritimą į baltą popierių toje pačioje šviesoje ir bakstelėkite Fiksuoti arba nufotografuokite.", camWhiteDone:"Baltos spalvos balansas išsaugotas. Dabar užfiksuokite giją.", camUse:"Naudoti šią spalvą", printersL:"Spausdintuvai", groupBy:"Grupuoti pagal", byMat:"Medžiaga", byBrand:"Prekės ženklas", byType:"Prekės ženklas + tipas", allBrands:"Visi prekės ženklai", noBrand:"Be prekės ženklo", fm:"Bambu Filament Manager", fmHint:"Ritės iš Filament Manager programose Bambu Handy ar Bambu Studio. Jūsų atsargose niekas neperrašoma: jau turimos ritės išlaiko savo svorį. Pažymėkite, ką pridėti.", fmNew:"Naujos ritės", fmSame:"Tikriausiai jau atsargose", fmSameHint:"Pažymėkite, kad vis tiek pridėtumėte kaip dar vieną ritę. Nepažymėta ji tik susiejama su jūsų rite.", fmLinked:"{n} ritės importuotos anksčiau ir praleidžiamos.", fmDiff:"Svoriai skiriasi, paliekamas jūsų svoris", fmDone:"Pridėta {a}, susieta {l}.", fmUndo:"Atšaukti paskutinį importą", fmUndone:"Pašalinta ričių {r}, {k} palikta, nes per tą laiką buvo naudotos.", fmNothing:"Nėra nieko naujo importuoti.", label:"QR / NFC", labelHint:"Užklijuokite etiketę ant ritės. Nuskaitykite QR kodą Home Assistant programėle arba įrašykite žymą {id} į NFC lipduką. Nuskaitęs telefonas paklaus, į kurį lizdą ritė įdėta.", print:"Spausdinti", copyTag:"Kopijuoti žymą", copied:"Nukopijuota", printer:"Spausdintuvas", ams:"AMS ir išorinė ritė", low:"Baigiasi", shelf:"Ričių lentyna", history:"Spaudiniai", code:"Ritės kodas", add:"Pridėti ritę", edit:"Redaguoti", weigh:"Pasverti", save:"Išsaugoti", cancel:"Atšaukti", del:"Ištrinti", archive:"Archyvuoti", close:"Uždaryti", search:"Ieškoti spalvos, prekės ženklo, kodo…", none:"— be ritės —", reports:"AMS", unknown:"AMS praneša {t}, bet lizde nėra atsargų ritės.", changed:"AMS praneša kitą spalvą nei {n}. Ar ritė pakeista?", isIt:"Ar tai {n}?", addAms:"Nauja ritė iš AMS", empty:"Tuščia", showEmpty:"tuščios", gross:"Svoris ant svarstyklių (g)", tare:"Tuščia ritė (g)", remember:"Įsiminti prekės ženklui", result:"Likutis", revert:"Atšaukti", reverted:"atšaukta", unassigned:"be lizdo", printing:"spausdina", spools:"ritės", value:"vertė", noSpools:"Ričių dar nėra. Pridėkite pirmąją.", confirmDel:"Ištrinti šią ritę visam laikui?", estimate:"įvertis", scaleHint:"Padėkite ritę ant svarstyklių ir įveskite svorį. Likusi gija apskaičiuojama pagal tuščios ritės svorį.", byScale:"Pagal svorį liko {r} ({g} − {t} tuščia ritė)", cost:"spaudinio kaina", lastCost:"paskutinio spaudinio kaina", costMat:"gija", costEnergy:"energija", measured:"išmatuota", guessed:"ritė be kainos, naudotas vidurkis", brands:"Prekės ženklai", newBrand:"+ Naujas prekės ženklas…", brandName:"Prekės ženklo pavadinimas", abbr:"Kodo santrumpa", abbrHint:"Pridedama prie ritės kodo, pvz., A-BLA-{a}.", brandsHint:"Bakstelėkite prekės ženklą, kad pakeistumėte santrumpą ar tuščios ritės svorį, arba įveskite naują prekės ženklą.", exportCsv:"Eksportuoti CSV", importCsv:"Importuoti CSV", importTitle:"Importuoti rites iš CSV", importHint:"CSV failas su antraštės eilute: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Failas iš Eksportuoti CSV tinka toks, koks yra. Tuščios ląstelės palieka reikšmę nepakitusią.", importFound:"Faile ričių: {n}: naujų {a}, jau atsargose {u}.", updateExisting:"Atnaujinti rites, kurios jau yra atsargose", doImport:"Importuoti", importDone:"Pridėta {a}, atnaujinta {u}, praleista {s}.", importRow:"Eilutė {r}: {e}", importNone:"Faile ričių nerasta.", month:"Šį mėnesį", printsN:"spaudiniai", tareSrc:{spool:"pasverta šiai ritei", brand:"pasverta prekės ženklui", web:"žinoma prekės ženklo reikšmė (±10 g)", generic:"bendras įvertis"}, all:"Visi", slot:"Lizdas", nothing:"Dar nieko neatspausdinta.", ext:"Išorinė", hideExt:"Slėpti išorinę ritę", shelfDisp:"Lentyna tik rodymui, be mygtukų ir filtrų", st:{running:"Spausdina", pause:"Pristabdyta", prepare:"Ruošiama", slicing:"Pjaustoma", init:"Paleidžiama", finish:"Baigta", failed:"Nepavyko", idle:"Neveikia", offline:"Neprisijungęs", unknown:"Nežinoma"}, left:"liko", doneAt:"baigsis", perJob:"gramų užduočiai", needs:"dar reikia", nozzle:"antgalis", bed:"pagrindas", target:"tikslas", layer:"sluoksnis", notEnough:"Nepakanka: trūksta apie {g} g", camLive:"Spausdintuvo kamera, atidaryti tiesioginį vaizdą", subSpool:"Pakanka kitos ritės: {spool}", feeds:"tiekia {s}", materials:"Medžiagos", newMaterial:"+ Nauja medžiaga", matName:"Medžiagos pavadinimas", codeStart:"Kodo pradžia", codeStartHint:"Šios medžiagos kodai prasideda {p}, pvz., {p}-BLA-BL", matsHint:"Integruotos ir savos medžiagos. Spustelėkite savą medžiagą, kad pakeistumėte jos kodo pradžią.", removeMat:"Pašalinti", grp:{basic:"Kasdienės", tech:"Inžinerinės (uždaras spausdintuvas)", hot:"Aukštos temperatūros", support:"Atramos", own:"Savos", other:"Kitos"}, need:{enclosure:"geriausia uždarame spausdintuve", hardened:"grūdintas antgalis", dry:"išdžiovinti prieš spausdinant", hot:"reikia aukštos temperatūros spausdintuvo"}, scheme:"Spalvų schema", schemes:{default:"Home Assistant", bambu:"Bambu tamsi", bambu_light:"Bambu šviesi"}, sectionsL:"Skiltys", cardTitle:"Pavadinimas", bySlot:"Pagal lizdą · ritėje / dar reikia", codePh:"Ritės kodas, pvz., A-BLA-BL-2", codeHint:"Įveskite kodą nuo ritės etiketės, kad ją rastumėte ir įdėtumėte į lizdą.", notFound:"Ritės {c} atsargose nėra.", newWithCode:"Pridėti naują ritę {c}", toSlot:"Į lizdą", inSlot:"{s}", allAbove:"Visos spalvos viršija {g}.", spool1:"ritė", spoolsN:"ritės", fromAms:"Įkelti iš AMS", statWeek:"Savaitė", statMonth:"Mėnuo", statYear:"Metai", costTotal:"Kaina", grams:"Sunaudotas filamentas", successRate:"Sėkmės rodiklis", failedN:"Nepavyko", cancelledN:"Atšaukta", wasted:"Veltui", wasteRow:"{g} veltui", topPrints:"Brangiausi spaudiniai", weekNote:"Savaitės skirstinys imamas iš spaudinių sąrašo.", cancelled:"Atšauktas", resultP:"Rezultatas"},
  lv: {title:"Filament Organiser", chamber:"kamera", nozzleL:"kreisā sprausla", nozzleR:"labā sprausla", speedL:"ātrums", fanL:"ventilators", lightL:"Printera apgaismojums", pauseP:"Pauzēt", resumeP:"Turpināt", stopP:"Apturēt", stopAsk:"Vai apturēt druku? Pēc tam to nevarēs turpināt.", stopYes:"Apturēt druku", stopNo:"Turpināt drukāt", setT:"Iestatīt", lowerT:"Samazināt", higherT:"Palielināt", spoolIn:"Spole slotā", spoolMore:"Informācija par spoli", modelL:"Printera attēls", modelAuto:"Atbilstoši pievienotajam printerim", stockT:"Krājumi", lookL:"Izskats", lookUser:"Kā izvēlas katrs lietotājs", lookNew:"Jaunais", lookClassic:"Klasiskais", lookMenu:"Klasiskais izskats", lookTry:"Izmēģināt jauno izskatu", miniOpen:"Atvērt Filament Organiser", gallery:"Galerija", galleryEmpty:"Modeļu attēli šeit parādīsies, sākot ar nākamo druku.", ready:"Printeris ir gatavs", onSpool:"Uz spoles {g}, pēc drukas paliks {r}", lowOnly:"Rādīt tikai šīs", showAll:"Rādīt visu", fnAll:"Visas funkcijas", camera:"Kamera", impExp:"Imports un eksports", modelPic:"Drukas priekšskatījums, pabeigti {p} %", grams_missing:"Trūkst gramu", from_file:"Nolasīt gramus no faila", plate:"Plāksne", platesT:"Drukas pamatnes", plateHint:"Izvēlieties pamatni, kas pašlaik ir printerī. Drukas stundas tiek pieskaitītas tikai šai pamatnei.", plateNow:"Printerī", plateAdd:"Pievienot pamatni", plateName:"Pamatnes nosaukums", plateHours:"nodrukātas {h} h", humT:"AMS mitrums", humHint:"Katram AMS izvēlieties mitruma sensoru un robežu. Kad mitrums pārsniedz robežu, saņemat paziņojumu.", humSensor:"Sensors", humMax:"Robeža (%)", humOwn:"AMS sensors", humReset:"Atiestatīt", maint:"Apkope", maintT:"Printera apkope", maintHint:"Drukas stundas tiek summētas no šeit ierakstītajām drukām. Kad uzdevums jāveic, saņemat paziņojumu; pēc izpildes pieskarieties Gatavs.", maintKind:{plate:"Notīriet drukas pamatni", lube:"Ieeļļojiet stieņus un skrūves", nozzle:"Pārbaudiet vai nomainiet sprauslu"}, maintDue:"Jāveic", maintLeft:"Atlikušas {h} h", maintEvery:"Ik pēc {h} h", maintLast:"Pēdējo reizi veikts {d}", maintNever:"Vēl nav veikts", maintDone:"Gatavs", maintAdd:"Pievienot uzdevumu", maintName:"Uzdevuma nosaukums", hoursL:"Drukas stundas", remove:"Noņemt", intervalH:"Intervāls (h)", projects:"Projekti", projectsT:"Projekti", projNew:"Jauns projekts", projName:"Projekta nosaukums", customer:"Klients", pieces:"Gabali", extraCost:"Citas izmaksas (iepakojums, darbs…)", margin:"Uzcenojums (%)", note:"Piezīme", closedL:"Projekts slēgts", activeProj:"Jaunās drukas nonāk", noneL:"— nav —", projCost:"Filaments un enerģija", projTotal:"Kopējās izmaksas", projPrice:"Pārdošanas cena", projPiece:"Par gabalu", projProfit:"Peļņa", projEmpty:"Projektu vēl nav. Izveidojiet projektu, lai grupētu drukas un redzētu, cik pieprasīt.", project:"Projekts", projConfirm:"Pieskarieties vēlreiz, lai noņemtu", prices:"/kg", pricesT:"Cena par kg", pricesHint:"No spoļu cenām un neto svara, ieskaitot tukšās spoles, ko pirms tam nopirkāt.", byBrandType:"Pēc zīmola un veida", perKg:"/kg", pricesEmpty:"Nevienai spolei vēl nav cenas.", check:"Krājumu pārbaude", checkT:"Krājumu pārbaude", checkHint:"Šīs spoles sen nav svērtas. Nosveriet katru kopā ar tās korpusu uz svariem vai apstipriniet, ka svars joprojām ir pareizs.", checkAgo:"nosvērta pirms {n} dienām", checkNever:"nekad nav svērta", checkOk:"Joprojām pareizi", checkEmpty:"Visas spoles nosvērtas pēdējo {days} dienu laikā.", report:"Pārskats", reportT:"Mēneša pārskats", csv:"Lejupielādēt CSV", pdf:"PDF / drukāt", reportHint:"Mēneša drukas un izmaksas jūsu grāmatvedībai. PDF atver drukas logu: izvēlieties Saglabāt kā PDF.", reportTotal:"Kopā", dateL:"Datums", gramsL:"Grami", hoursH:"Stundas", pausedHint:"Druka pauzēta. Atlikušais laiks apstājas, līdz tā turpinās.", failedHint:"Druka neizdevās. Pārbaudiet printeri.", printSuggest:"Gramiem bez spoles tiek ieteikta spole, kas tagad ir slotā. Pārbaudiet to pirms saglabāšanas.", fmEmpty:"Vai spoles uzskaitāt Bambu Handy vai Bambu Studio? Importējiet tās no Filament Manager.", noSpoolG:"{g} g bez spoles · piešķirt", pcL:"Progresa krāsa", pcMode:{accent:"Akcenta krāsa (noklusējums)", fixed:"Viena krāsa", thresholds:"Pēc progresa"}, colorL:"Krāsa", stepFrom:"Solis {n}: no %", stepColor:"Solis {n}: krāsa", smooth:"Vienmērīga pāreja starp krāsām", acL:"Drukājošās spoles rāmis", acMode:{accent:"Akcenta krāsa (noklusējums)", filament:"Filamenta krāsa", custom:"Sava krāsa"}, backup:"Rezerves kopija", bkTitle:"Rezerves kopija un atjaunošana", bkHint:"Rezerves kopijā ir viss krājums: spoles, zīmoli, materiāli, veidnes un katram printerim sloti, drukas un mēneša statistika. Katru nakti rezerves kopijas fails tiek saglabāts arī mapē {dir} (glabā pēdējos 7), un Home Assistant rezerves kopijās arī ir krājums.", bkDownload:"Lejupielādēt rezerves kopiju", bkRestore:"Atjaunot no rezerves kopijas", bkFound:"Rezerves kopija no {date}: {n} spoles, {p} drukas.", bkWarn:"Atjaunošana aizstāj pašreizējo krājumu. Pašreizējais stāvoklis vispirms tiek saglabāts, tāpēc varat atgriezties.", bkGo:"Atjaunot", bkDone:"Atjaunotas {n} spoles. Iepriekšējais stāvoklis saglabāts kā {file}.", bkBad:"Šis fails nav šīs integrācijas rezerves kopija.", markOrdered:"Atzīmēt kā pasūtītu", ordered:"Pasūtīts {d}", kofi:"Atbalstīt Ko-fi", overview:"Pārskats", stock:"Krājumā", lastPrint:"Pēdējā druka", showMore:"Rādīt vairāk", showLess:"Rādīt mazāk", lowSpools:"Gandrīz tukšas spoles", templates:"Veidnes", fromTpl:"No veidnes", saveTpl:"Saglabāt kā veidni", tplSaved:"Veidne saglabāta: {name}", tplName:"Veidnes nosaukums", tplHint:"Veidne saglabā visu par spoli, izņemot krāsu: zīmolu, materiālu, virsmu, neto svaru, cenu un tukšās spoles svaru. Saglabājiet to spoles informācijā, pēc tam izvēlieties sadaļā Pievienot spoli → No veidnes.", noTpl:"Veidņu vēl nav. Atveriet spoli un pieskarieties Saglabāt kā veidni.", byColor:"Krāsa", leftPct:"Atlikuši {p} %", cg:{white:"Balta", grey:"Pelēka", black:"Melna", beige:"Bēša", brown:"Brūna", red:"Sarkana", orange:"Oranža", yellow:"Dzeltena", green:"Zaļa", turquoise:"Tirkīza", blue:"Zila", purple:"Violeta", pink:"Rozā"}, printHint:"Izvēlieties spoli, kas patiešām drukāja katru daļu, un vajadzības gadījumā izlabojiet gramus. Spoles atgūst vai zaudē gramus.", edited:"rediģēts", stats:"Statistika", allTime:"Viss laiks", dried:"Izžāvēts", driedToday:"Šodien", dryDue:"Jāžāvē", daysAgo:"pirms {n} dienām", humidity:"Mitrums", noData:"Šajā periodā nav drukas", labels:"Etiķetes", labelsT:"Drukāt etiķetes", labelsHint:"Etiķetes ar QR kodu atzīmētajām spolēm. Izdrukājiet tās uz lapas un izgrieziet vai pa vienai uz etiķešu printera.", sheet:"A4 lapa (3 × 8)", roll:"Etiķešu printeris (pa vienai)", selAll:"Visas", selNone:"Nevienu", third:"Trešā krāsa", collapse:"Sakļaut", fmSimilar:"krājumā ir līdzīga spole", fmLinkTo:"Sasaistīt ar esošu spoli", fmAsNew:"pievienot kā jaunu spoli", camBtn:"No kameras", camHint:"Turiet spoli dienas gaismā bez zibspuldzes, aizpildiet apli ar filamentu un pieskarieties Uzņemt. Spīdīgs, zīdains un caurspīdīgs filaments ir tikai aptuvens.", camNoLive:"Tiešraides kamerai vajag HTTPS (piemēram, Nabu Casa). Tā vietā uzņemiet foto.", camCapture:"Uzņemt", camPhoto:"Uzņemt foto", camWhite:"Kalibrēt uz balta papīra", camReset:"Atiestatīt kalibrēšanu", camWhiteHint:"Pavērsiet apli pret baltu papīru tajā pašā gaismā un pieskarieties Uzņemt vai uzņemiet foto.", camWhiteDone:"Baltā balanss saglabāts. Tagad uzņemiet filamentu.", camUse:"Izmantot šo krāsu", printersL:"Printeri", groupBy:"Grupēt pēc", byMat:"Materiāls", byBrand:"Zīmols", byType:"Zīmols + veids", allBrands:"Visi zīmoli", noBrand:"Bez zīmola", fm:"Bambu Filament Manager", fmHint:"Spoles no Filament Manager lietotnē Bambu Handy vai Bambu Studio. Jūsu krājumā nekas netiek pārrakstīts: esošās spoles saglabā savu svaru. Atzīmējiet, ko pievienot.", fmNew:"Jaunas spoles", fmSame:"Iespējams, jau krājumā", fmSameHint:"Atzīmējiet, lai tomēr pievienotu kā vēl vienu spoli. Neatzīmēta tā tikai tiek sasaistīta ar jūsu spoli.", fmLinked:"{n} spoles importētas jau agrāk un tiek izlaistas.", fmDiff:"Svari atšķiras, paliek jūsu svars", fmDone:"Pievienotas {a}, sasaistītas {l}.", fmUndo:"Atsaukt pēdējo importu", fmUndone:"Noņemtas {r} spoles, {k} paturētas, jo pa to laiku izmantotas.", fmNothing:"Nav nekā jauna, ko importēt.", label:"QR / NFC", labelHint:"Uzlīmējiet etiķeti uz spoles. Noskenējiet QR kodu ar Home Assistant lietotni vai ierakstiet birku {id} NFC uzlīmē. Pēc skenēšanas tālrunis jautā, kurā slotā spole ievietota.", print:"Drukāt", copyTag:"Kopēt birku", copied:"Nokopēts", printer:"Printeris", ams:"AMS un ārējā spole", low:"Beidzas", shelf:"Spoļu plaukts", history:"Drukas", code:"Spoles kods", add:"Pievienot spoli", edit:"Rediģēt", weigh:"Nosvērt", save:"Saglabāt", cancel:"Atcelt", del:"Dzēst", archive:"Arhivēt", close:"Aizvērt", search:"Meklēt krāsu, zīmolu, kodu…", none:"— bez spoles —", reports:"AMS", unknown:"AMS ziņo {t}, bet slotā nav krājuma spoles.", changed:"AMS ziņo citu krāsu nekā {n}. Vai spole nomainīta?", isIt:"Vai tā ir {n}?", addAms:"Jauna spole no AMS", empty:"Tukša", showEmpty:"tukšās", gross:"Svars uz svariem (g)", tare:"Tukša spole (g)", remember:"Atcerēties zīmolam", result:"Atlikums", revert:"Atsaukt", reverted:"atsaukts", unassigned:"bez slota", printing:"drukā", spools:"spoles", value:"vērtība", noSpools:"Spoļu vēl nav. Pievienojiet pirmo.", confirmDel:"Dzēst šo spoli neatgriezeniski?", estimate:"aptuveni", scaleHint:"Novietojiet spoli uz svariem un ievadiet svaru. Atlikušais filaments tiek aprēķināts no tukšās spoles svara.", byScale:"Pēc svara atlikuši {r} ({g} − {t} tukša spole)", cost:"drukas izmaksas", lastCost:"pēdējās drukas izmaksas", costMat:"filaments", costEnergy:"enerģija", measured:"izmērīts", guessed:"spole bez cenas, izmantots vidējais", brands:"Zīmoli", newBrand:"+ Jauns zīmols…", brandName:"Zīmola nosaukums", abbr:"Koda saīsinājums", abbrHint:"Pievieno spoles kodam, piem., A-BLA-{a}.", brandsHint:"Pieskarieties zīmolam, lai mainītu saīsinājumu vai tukšās spoles svaru, vai ievadiet jaunu zīmolu.", exportCsv:"Eksportēt CSV", importCsv:"Importēt CSV", importTitle:"Importēt spoles no CSV", importHint:"CSV fails ar galvenes rindu: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Fails no Eksportēt CSV der tāds, kāds ir. Tukšas šūnas atstāj vērtību nemainītu.", importFound:"Failā {n} spoles: {a} jaunas, {u} jau krājumā.", updateExisting:"Atjaunināt spoles, kas jau ir krājumā", doImport:"Importēt", importDone:"Pievienotas {a}, atjauninātas {u}, izlaistas {s}.", importRow:"Rinda {r}: {e}", importNone:"Failā nav atrastas spoles.", month:"Šomēnes", printsN:"drukas", tareSrc:{spool:"nosvērts šai spolei", brand:"nosvērts zīmolam", web:"zīmola zināmā vērtība (±10 g)", generic:"vispārējs novērtējums"}, all:"Visas", slot:"Slots", nothing:"Vēl nekas nav nodrukāts.", ext:"Ārējā", hideExt:"Paslēpt ārējo spoli", shelfDisp:"Plaukts tikai apskatei, bez pogām un filtriem", st:{running:"Drukā", pause:"Pauzēts", prepare:"Sagatavo", slicing:"Sagriež", init:"Startē", finish:"Pabeigts", failed:"Neizdevās", idle:"Dīkstāvē", offline:"Bezsaistē", unknown:"Nezināms"}, left:"atlicis", doneAt:"gatavs", perJob:"grami uzdevumam", needs:"vēl vajag", nozzle:"sprausla", bed:"pamatne", target:"mērķis", layer:"slānis", notEnough:"Nepietiek: trūkst ap {g} g", camLive:"Printera kamera, atvērt tiešraidi", subSpool:"Pietiek ar citu spoli: {spool}", feeds:"padod {s}", materials:"Materiāli", newMaterial:"+ Jauns materiāls", matName:"Materiāla nosaukums", codeStart:"Koda sākums", codeStartHint:"Šī materiāla kodi sākas ar {p}, piem., {p}-BLA-BL", matsHint:"Iebūvētie un savi materiāli. Noklikšķiniet uz sava materiāla, lai mainītu tā koda sākumu.", removeMat:"Noņemt", grp:{basic:"Ikdienas", tech:"Inženiertehniskie (slēgts printeris)", hot:"Augstas temperatūras", support:"Balsti", own:"Savi", other:"Citi"}, need:{enclosure:"vislabāk slēgtā printerī", hardened:"rūdīta sprausla", dry:"izžāvēt pirms drukas", hot:"vajag augstas temperatūras printeri"}, scheme:"Krāsu shēma", schemes:{default:"Home Assistant", bambu:"Bambu tumšā", bambu_light:"Bambu gaišā"}, sectionsL:"Sadaļas", cardTitle:"Virsraksts", bySlot:"Pēc slota · uz spoles / vēl vajag", codePh:"Spoles kods, piem., A-BLA-BL-2", codeHint:"Ievadiet kodu no spoles etiķetes, lai to atrastu un ievietotu slotā.", notFound:"Spole {c} nav krājumā.", newWithCode:"Pievienot jaunu spoli {c}", toSlot:"Slotā", inSlot:"{s}", allAbove:"Visas krāsas ir virs {g}.", spool1:"spole", spoolsN:"spoles", fromAms:"Ielādēt no AMS", statWeek:"Nedēļa", statMonth:"Mēnesis", statYear:"Gads", costTotal:"Izmaksas", grams:"Izmantotais filaments", successRate:"Sekmīgums", failedN:"Neizdevās", cancelledN:"Atceltas", wasted:"Veltīgi", wasteRow:"{g} veltīgi", topPrints:"Dārgākās drukas", weekNote:"Nedēļas sadalījums ņemts no drukas saraksta.", cancelled:"Atcelta", resultP:"Rezultāts"},
  et: {title:"Filament Organiser", chamber:"kamber", nozzleL:"vasak otsik", nozzleR:"parem otsik", speedL:"kiirus", fanL:"ventilaator", lightL:"Printeri valgus", pauseP:"Peata ajutiselt", resumeP:"Jätka", stopP:"Lõpeta", stopAsk:"Kas lõpetada print? Seda ei saa hiljem jätkata.", stopYes:"Lõpeta print", stopNo:"Prindi edasi", setT:"Määra", lowerT:"Langeta", higherT:"Tõsta", spoolIn:"Pool pesas", spoolMore:"Pooli üksikasjad", modelL:"Printeri pilt", modelAuto:"Ühendatud printeri järgi", stockT:"Ladu", lookL:"Välimus", lookUser:"Iga kasutaja valiku järgi", lookNew:"Uus", lookClassic:"Klassikaline", lookMenu:"Klassikaline välimus", lookTry:"Proovi uut välimust", miniOpen:"Ava Filament Organiser", gallery:"Galerii", galleryEmpty:"Mudelite pildid ilmuvad siia alates järgmisest printimisest.", ready:"Printer on valmis", onSpool:"Poolil on {g}, pärast printimist jääb {r}", lowOnly:"Näita ainult neid", showAll:"Näita kõiki", fnAll:"Kõik funktsioonid", camera:"Kaamera", impExp:"Import ja eksport", modelPic:"Prindi eelvaade, valmis {p} %", grams_missing:"Grammid puuduvad", from_file:"Loe grammid failist", plate:"Plaat", platesT:"Printimisplatvormid", plateHint:"Valige platvorm, mis on praegu printeris. Printimistunnid lisatakse ainult sellele platvormile.", plateNow:"Printeris", plateAdd:"Lisa platvorm", plateName:"Platvormi nimi", plateHours:"prinditud {h} h", humT:"AMS-i niiskus", humHint:"Valige igale AMS-ile niiskusandur ja piir. Kui niiskus ületab piiri, saate teavituse.", humSensor:"Andur", humMax:"Piir (%)", humOwn:"AMS-i andur", humReset:"Lähtesta", maint:"Hooldus", maintT:"Printeri hooldus", maintHint:"Printimistunnid liidetakse siin salvestatud printidest. Kui ülesanne on vajalik, saate teavituse; pärast tegemist puudutage Tehtud.", maintKind:{plate:"Puhasta printimisplatvorm", lube:"Määri võllid ja kruvid", nozzle:"Kontrolli või vaheta otsik"}, maintDue:"Vaja teha", maintLeft:"Jäänud {h} h", maintEvery:"Iga {h} h", maintLast:"Viimati tehtud {d}", maintNever:"Pole veel tehtud", maintDone:"Tehtud", maintAdd:"Lisa ülesanne", maintName:"Ülesande nimi", hoursL:"Printimistunnid", remove:"Eemalda", intervalH:"Intervall (h)", projects:"Projektid", projectsT:"Projektid", projNew:"Uus projekt", projName:"Projekti nimi", customer:"Klient", pieces:"Tükke", extraCost:"Muud kulud (pakend, töö…)", margin:"Juurdehindlus (%)", note:"Märkus", closedL:"Projekt suletud", activeProj:"Uued printid lähevad", noneL:"— puudub —", projCost:"Filament ja energia", projTotal:"Kogukulu", projPrice:"Müügihind", projPiece:"Tüki kohta", projProfit:"Kasum", projEmpty:"Projekte veel pole. Looge üks, et printe rühmitada ja näha, kui palju küsida.", project:"Projekt", projConfirm:"Eemaldamiseks puudutage uuesti", prices:"/kg", pricesT:"Hind kg kohta", pricesHint:"Pooli hindadest ja netokaalust, sealhulgas varem ostetud tühjad poolid.", byBrandType:"Margi ja tüübi järgi", perKg:"/kg", pricesEmpty:"Ühelgi poolil pole veel hinda.", check:"Laoseisu kontroll", checkT:"Laoseisu kontroll", checkHint:"Neid poole pole pikka aega kaalutud. Kaaluge iga pool koos pooliga kaalul või kinnitage, et kaal on endiselt õige.", checkAgo:"kaalutud {n} päeva tagasi", checkNever:"pole kunagi kaalutud", checkOk:"On õige", checkEmpty:"Kõik poolid kaaluti viimase {days} päeva jooksul.", report:"Aruanne", reportT:"Kuuaruanne", csv:"Laadi alla CSV", pdf:"PDF / prindi", reportHint:"Kuu printid ja kulud teie raamatupidamiseks. PDF avab prindiakna: valige Salvesta PDF-ina.", reportTotal:"Kokku", dateL:"Kuupäev", gramsL:"Grammid", hoursH:"Tunnid", pausedHint:"Print on peatatud. Järelejäänud aeg seisab, kuni print jätkub.", failedHint:"Print nurjus. Kontrollige printerit.", printSuggest:"Poolita grammide jaoks pakutakse pooli, mis on praegu pesas. Kontrollige seda enne salvestamist.", fmEmpty:"Kas peate poole arvel Bambu Handys või Bambu Studios? Importige need Filament Managerist.", noSpoolG:"{g} g ilma poolita · määra", pcL:"Edenemise värv", pcMode:{accent:"Rõhuvärv (vaikimisi)", fixed:"Üks värv", thresholds:"Edenemise järgi"}, colorL:"Värv", stepFrom:"Samm {n}: alates %", stepColor:"Samm {n}: värv", smooth:"Sujuv üleminek värvide vahel", acL:"Printiva pooli raam", acMode:{accent:"Rõhuvärv (vaikimisi)", filament:"Filamendi värv", custom:"Oma värv"}, backup:"Varukoopia", bkTitle:"Varundamine ja taastamine", bkHint:"Varukoopias on kogu laoseis: poolid, kaubamärgid, materjalid, mallid ning iga printeri pesad, prindid ja kuustatistika. Igal ööl salvestatakse varukoopiafail ka kausta {dir} (alles jäävad viimased 7) ja Home Assistanti varukoopiad sisaldavad samuti laoseisu.", bkDownload:"Laadi varukoopia alla", bkRestore:"Taasta varukoopiast", bkFound:"Varukoopia kuupäevaga {date}: {n} pooli, {p} printi.", bkWarn:"Taastamine asendab praeguse laoseisu. Praegune olek salvestatakse esmalt, seega saate tagasi minna.", bkGo:"Taasta", bkDone:"Taastati {n} pooli. Eelmine olek salvestati nimega {file}.", bkBad:"See fail pole selle integratsiooni varukoopia.", markOrdered:"Märgi tellituks", ordered:"Tellitud {d}", kofi:"Toeta Ko-fis", overview:"Ülevaade", stock:"Laos", lastPrint:"Viimane print", showMore:"Näita rohkem", showLess:"Näita vähem", lowSpools:"Peaaegu tühjad poolid", templates:"Mallid", fromTpl:"Mallist", saveTpl:"Salvesta mallina", tplSaved:"Mall salvestatud: {name}", tplName:"Malli nimi", tplHint:"Mall hoiab pooli kohta kõike peale värvi: kaubamärki, materjali, pinda, netokaalu, hinda ja tühja pooli kaalu. Salvestage see pooli üksikasjades, seejärel valige Lisa pool → Mallist.", noTpl:"Malle veel pole. Avage pool ja puudutage Salvesta mallina.", byColor:"Värv", leftPct:"Järel {p} %", cg:{white:"Valge", grey:"Hall", black:"Must", beige:"Beež", brown:"Pruun", red:"Punane", orange:"Oranž", yellow:"Kollane", green:"Roheline", turquoise:"Türkiis", blue:"Sinine", purple:"Lilla", pink:"Roosa"}, printHint:"Valige pool, mis tegelikult iga osa printis, ja vajaduse korral parandage gramme. Poolid saavad grammid tagasi või kaotavad need.", edited:"muudetud", stats:"Statistika", allTime:"Kogu aeg", dried:"Kuivatatud", driedToday:"Täna", dryDue:"Kuivatada", daysAgo:"{n} päeva tagasi", humidity:"Niiskus", noData:"Sel perioodil prinditud pole", labels:"Sildid", labelsT:"Prindi sildid", labelsHint:"QR-koodiga sildid märgitud poolidele. Printige need lehele ja lõigake lahti või ükshaaval sildiprinteril.", sheet:"A4-leht (3 × 8)", roll:"Sildiprinter (ükshaaval)", selAll:"Kõik", selNone:"Mitte ühtki", third:"Kolmas värv", collapse:"Ahenda", fmSimilar:"laos on sarnane pool", fmLinkTo:"Seo olemasoleva pooliga", fmAsNew:"lisa uue poolina", camBtn:"Kaamerast", camHint:"Hoidke pooli päevavalguses ilma välguta, täitke ring filamendiga ja puudutage Jäädvusta. Läikiv, siid- ja läbipaistev filament on vaid ligikaudne.", camNoLive:"Otsekaamera vajab HTTPS-i (näiteks Nabu Casa). Tehke selle asemel foto.", camCapture:"Jäädvusta", camPhoto:"Tee foto", camWhite:"Kalibreeri valgel paberil", camReset:"Lähtesta kalibreerimine", camWhiteHint:"Suunake ring samas valguses valgele paberile ja puudutage Jäädvusta või tehke foto.", camWhiteDone:"Valge tasakaal salvestatud. Nüüd jäädvustage filament.", camUse:"Kasuta seda värvi", printersL:"Printerid", groupBy:"Rühmita", byMat:"Materjal", byBrand:"Kaubamärk", byType:"Kaubamärk + tüüp", allBrands:"Kõik kaubamärgid", noBrand:"Kaubamärgita", fm:"Bambu Filament Manager", fmHint:"Poolid Bambu Handy või Bambu Studio Filament Managerist. Teie laos ei kirjutata midagi üle: olemasolevad poolid säilitavad oma kaalu. Märkige, mida lisada.", fmNew:"Uued poolid", fmSame:"Tõenäoliselt juba laos", fmSameHint:"Märkige, et lisada see siiski veel ühe poolina. Märkimata seotakse see ainult teie pooliga.", fmLinked:"{n} pooli imporditi juba varem ja jäetakse vahele.", fmDiff:"Kaalud erinevad, teie kaal jääb", fmDone:"Lisatud {a}, seotud {l}.", fmUndo:"Võta viimane import tagasi", fmUndone:"Eemaldati {r} pooli, {k} jäeti alles, sest neid vahepeal kasutati.", fmNothing:"Pole midagi uut importida.", label:"QR / NFC", labelHint:"Kleepige silt poolile. Skannige QR-kood Home Assistanti rakendusega või kirjutage silt {id} NFC-kleebisele. Pärast skannimist küsib telefon, millisesse pessa pool läks.", print:"Prindi", copyTag:"Kopeeri silt", copied:"Kopeeritud", printer:"Printer", ams:"AMS ja väline pool", low:"Saab otsa", shelf:"Poolide riiul", history:"Prindid", code:"Poolikood", add:"Lisa pool", edit:"Muuda", weigh:"Kaalu", save:"Salvesta", cancel:"Tühista", del:"Kustuta", archive:"Arhiveeri", close:"Sulge", search:"Otsi värvi, kaubamärki, koodi…", none:"— poolita —", reports:"AMS-is", unknown:"AMS teatab {t}, kuid pesas pole laos olevat pooli.", changed:"AMS teatab teistsugust värvi kui {n}. Kas pool vahetati?", isIt:"Kas see on {n}?", addAms:"Uus pool AMS-ist", empty:"Tühi", showEmpty:"tühjad", gross:"Kaal kaalul (g)", tare:"Tühi pool (g)", remember:"Jäta kaubamärgile meelde", result:"Järel", revert:"Võta tagasi", reverted:"tagasi võetud", unassigned:"pesata", printing:"prindib", spools:"pooli", value:"väärtus", noSpools:"Pole veel pooli. Lisage esimene.", confirmDel:"Kas kustutada see pool jäädavalt?", estimate:"hinnang", scaleHint:"Pange pool kaalule ja sisestage kaal. Järelejäänud filament arvutatakse tühja pooli kaalust.", byScale:"Kaalu järgi järel {r} ({g} − {t} tühi pool)", cost:"prindi kulu", lastCost:"viimase prindi kulu", costMat:"filament", costEnergy:"energia", measured:"mõõdetud", guessed:"hinnata pool, kasutati keskmist", brands:"Kaubamärgid", newBrand:"+ Uus kaubamärk…", brandName:"Kaubamärgi nimi", abbr:"Koodi lühend", abbrHint:"Lisatakse poolikoodile, nt A-BLA-{a}.", brandsHint:"Puudutage kaubamärki, et muuta selle lühendit või tühja pooli kaalu, või sisestage uus kaubamärk.", exportCsv:"Ekspordi CSV", importCsv:"Impordi CSV", importTitle:"Impordi poolid CSV-st", importHint:"CSV-fail päisereaga: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Ekspordi CSV fail sobib sellisena, nagu on. Tühjad lahtrid jätavad väärtuse muutmata.", importFound:"Failis {n} pooli: {a} uut, {u} juba laos.", updateExisting:"Uuenda poole, mis on juba laos", doImport:"Impordi", importDone:"Lisatud {a}, uuendatud {u}, vahele jäetud {s}.", importRow:"Rida {r}: {e}", importNone:"Failist ei leitud poole.", month:"See kuu", printsN:"printi", tareSrc:{spool:"kaalutud selle pooli jaoks", brand:"kaalutud kaubamärgi jaoks", web:"kaubamärgi teadaolev väärtus (±10 g)", generic:"üldine hinnang"}, all:"Kõik", slot:"Pesa", nothing:"Midagi pole veel prinditud.", ext:"Väline", hideExt:"Peida väline pool", shelfDisp:"Riiul ainult kuvamiseks, ilma nuppude ja filtriteta", st:{running:"Prindib", pause:"Peatatud", prepare:"Valmistub", slicing:"Viilutab", init:"Käivitub", finish:"Valmis", failed:"Nurjus", idle:"Ootel", offline:"Võrguühenduseta", unknown:"Teadmata"}, left:"järel", doneAt:"valmis", perJob:"grammi ülesandeks", needs:"veel vaja", nozzle:"otsik", bed:"alus", target:"siht", layer:"kiht", notEnough:"Ei piisa: puudu umbes {g} g", camLive:"Printeri kaamera, ava otsepilt", subSpool:"Teisest poolist piisab: {spool}", feeds:"söödab {s}", materials:"Materjalid", newMaterial:"+ Uus materjal", matName:"Materjali nimi", codeStart:"Koodi algus", codeStartHint:"Selle materjali koodid algavad tähistega {p}, nt {p}-BLA-BL", matsHint:"Sisseehitatud ja oma materjalid. Klõpsake oma materjali, et muuta selle koodi algust.", removeMat:"Eemalda", grp:{basic:"Igapäevased", tech:"Tehnilised (suletud printer)", hot:"Kõrge temperatuur", support:"Toed", own:"Omad", other:"Muu"}, need:{enclosure:"parim suletud printeris", hardened:"karastatud otsik", dry:"kuivatada enne printimist", hot:"vajab kõrge temperatuuri printerit"}, scheme:"Värviskeem", schemes:{default:"Home Assistant", bambu:"Bambu tume", bambu_light:"Bambu hele"}, sectionsL:"Jaotised", cardTitle:"Pealkiri", bySlot:"Pesa järgi · poolil / veel vaja", codePh:"Poolikood, nt A-BLA-BL-2", codeHint:"Sisestage pooli sildil olev kood, et see leida ja pessa panna.", notFound:"Pooli {c} pole laos.", newWithCode:"Lisa uus pool {c}", toSlot:"Pessa", inSlot:"{s}", allAbove:"Kõik värvid on üle {g}.", spool1:"pool", spoolsN:"pooli", fromAms:"Laadi AMS-ist", statWeek:"Nädal", statMonth:"Kuu", statYear:"Aasta", costTotal:"Kulu", grams:"Kasutatud filament", successRate:"Edukuse määr", failedN:"Nurjus", cancelledN:"Tühistatud", wasted:"Raisku", wasteRow:"{g} raisku", topPrints:"Kallimad printid", weekNote:"Nädalane jaotus pärineb printide loendist.", cancelled:"Tühistatud", resultP:"Tulemus"},
  ca: {title:"Filament Organiser", chamber:"cambra", nozzleL:"broquet esquerre", nozzleR:"broquet dret", speedL:"velocitat", fanL:"ventilador", lightL:"Llum de la impressora", pauseP:"Posa en pausa", resumeP:"Reprèn", stopP:"Atura", stopAsk:"Vols aturar la impressió? Després no es podrà reprendre.", stopYes:"Atura la impressió", stopNo:"Continua imprimint", setT:"Aplica", lowerT:"Abaixa", higherT:"Apuja", spoolIn:"Bobina a la ranura", spoolMore:"Detalls de la bobina", modelL:"Imatge de la impressora", modelAuto:"Segons la impressora connectada", stockT:"Estoc", lookL:"Aparença", lookUser:"Segons triï cada usuari", lookNew:"Nova", lookClassic:"Clàssica", lookMenu:"Aparença clàssica", lookTry:"Prova la nova aparença", miniOpen:"Obre Filament Organiser", gallery:"Galeria", galleryEmpty:"Les imatges dels models apareixeran aquí a partir de la propera impressió.", ready:"La impressora està a punt", onSpool:"{g} a la bobina, en quedaran {r} després de la impressió", lowOnly:"Mostra només aquestes", showAll:"Mostra-ho tot", fnAll:"Totes les funcions", camera:"Càmera", impExp:"Importació i exportació", modelPic:"Vista prèvia de la impressió, {p} % completat", grams_missing:"Falten grams", from_file:"Llegeix els grams d'un fitxer", plate:"Placa", platesT:"Plaques d'impressió", plateHint:"Tria la placa que hi ha ara a la impressora. Les hores d'impressió només se sumen a aquella placa.", plateNow:"A la impressora", plateAdd:"Afegeix una placa", plateName:"Nom de la placa", plateHours:"{h} h impreses", humT:"Humitat de l'AMS", humHint:"Tria un sensor d'humitat i un límit per a cada AMS. Reps una notificació quan la humitat supera el límit.", humSensor:"Sensor", humMax:"Límit (%)", humOwn:"Sensor de l'AMS", humReset:"Restableix", maint:"Manteniment", maintT:"Manteniment de la impressora", maintHint:"Les hores d'impressió se sumen a partir de les impressions registrades aquí. Quan cal fer una tasca, rebràs una notificació; toca Fet quan l'hagis feta.", maintKind:{plate:"Neteja la placa d'impressió", lube:"Greixa les guies i els cargols", nozzle:"Revisa o canvia el broquet"}, maintDue:"Pendent", maintLeft:"Queden {h} h", maintEvery:"Cada {h} h", maintLast:"Última vegada fet {d}", maintNever:"Encara no fet", maintDone:"Fet", maintAdd:"Afegeix una tasca", maintName:"Nom de la tasca", hoursL:"Hores d'impressió", remove:"Elimina", intervalH:"Interval (h)", projects:"Projectes", projectsT:"Projectes", projNew:"Projecte nou", projName:"Nom del projecte", customer:"Client", pieces:"Peces", extraCost:"Altres costos (embalatge, mà d'obra…)", margin:"Marge (%)", note:"Nota", closedL:"Projecte tancat", activeProj:"Les noves impressions van a", noneL:"— cap —", projCost:"Filament i energia", projTotal:"Cost total", projPrice:"Preu de venda", projPiece:"Per peça", projProfit:"Benefici", projEmpty:"Encara no hi ha projectes. Crea'n un per agrupar impressions i veure quant cobrar.", project:"Projecte", projConfirm:"Toca de nou per eliminar", prices:"/kg", pricesT:"Preu per kg", pricesHint:"A partir dels preus de les bobines i els pesos nets, incloses les bobines buides que has comprat abans.", byBrandType:"Per marca i tipus", perKg:"/kg", pricesEmpty:"Cap bobina té preu encara.", check:"Revisió d'estoc", checkT:"Revisió d'estoc", checkHint:"Fa molt que no es pesen aquestes bobines. Pesa-les una per una amb el suport de la bobina a la bàscula o confirma que el pes encara és correcte.", checkAgo:"pesada fa {n} dies", checkNever:"mai pesada", checkOk:"Encara correcte", checkEmpty:"Totes les bobines s'han pesat en els últims {days} dies.", report:"Informe", reportT:"Informe mensual", csv:"Baixa el CSV", pdf:"PDF / imprimeix", reportHint:"Les impressions i els costos del mes per a la teva comptabilitat. El PDF obre la finestra d'impressió: tria Desa com a PDF.", reportTotal:"Total", dateL:"Data", gramsL:"Grams", hoursH:"Hores", pausedHint:"Impressió en pausa. El temps restant s'atura fins que es reprengui.", failedHint:"La impressió ha fallat. Comprova la impressora.", printSuggest:"Per als grams sense bobina es proposa la bobina que ara és a la ranura. Comprova-la abans de desar.", fmEmpty:"Portes les bobines a Bambu Handy o Bambu Studio? Importa-les des del Filament Manager.", noSpoolG:"{g} g sense bobina · assigna", pcL:"Color del progrés", pcMode:{accent:"Color d'èmfasi (per defecte)", fixed:"Un color", thresholds:"Segons el progrés"}, colorL:"Color", stepFrom:"Pas {n}: des del %", stepColor:"Pas {n}: color", smooth:"Transició suau entre colors", acL:"Marc de la bobina que imprimeix", acMode:{accent:"Color d'èmfasi (per defecte)", filament:"Color del filament", custom:"Color propi"}, backup:"Còpia", bkTitle:"Còpia de seguretat i restauració", bkHint:"Una còpia de seguretat conté tot l'inventari: bobines, marques, materials, plantilles i, per a cada impressora, les ranures, impressions i estadístiques mensuals. Cada nit també es desa un fitxer de còpia a {dir} (es conserven els últims 7), i les còpies de Home Assistant també inclouen l'inventari.", bkDownload:"Baixa la còpia", bkRestore:"Restaura des d'una còpia", bkFound:"Còpia del {date}: {n} bobines, {p} impressions.", bkWarn:"La restauració substitueix l'inventari actual. L'estat actual es desa primer, així que pots tornar enrere.", bkGo:"Restaura", bkDone:"S'han restaurat {n} bobines. L'estat anterior s'ha desat com a {file}.", bkBad:"Aquest fitxer no és una còpia de seguretat d'aquesta integració.", markOrdered:"Marca com a demanat", ordered:"Demanat {d}", kofi:"Dona suport a Ko-fi", overview:"Resum", stock:"En estoc", lastPrint:"Última impressió", showMore:"Mostra'n més", showLess:"Mostra'n menys", lowSpools:"Bobines gairebé buides", templates:"Plantilles", fromTpl:"Des d'una plantilla", saveTpl:"Desa com a plantilla", tplSaved:"Plantilla desada: {name}", tplName:"Nom de la plantilla", tplHint:"Una plantilla guarda tot d'una bobina excepte el color: marca, material, acabat, pes net, preu i pes de la bobina buida. Desa-la als detalls de la bobina i després tria-la a Afegeix una bobina → Des d'una plantilla.", noTpl:"Encara no hi ha plantilles. Obre una bobina i toca Desa com a plantilla.", byColor:"Color", leftPct:"Queda el {p} %", cg:{white:"Blanc", grey:"Gris", black:"Negre", beige:"Beix", brown:"Marró", red:"Vermell", orange:"Taronja", yellow:"Groc", green:"Verd", turquoise:"Turquesa", blue:"Blau", purple:"Lila", pink:"Rosa"}, printHint:"Tria la bobina que realment va imprimir cada part i corregeix els grams si cal. Les bobines recuperen o perden els grams.", edited:"editat", stats:"Estadístiques", allTime:"Sempre", dried:"Assecada", driedToday:"Avui", dryDue:"Cal assecar", daysAgo:"fa {n} dies", humidity:"Humitat", noData:"Cap impressió en aquest període", labels:"Etiquetes", labelsT:"Imprimeix etiquetes", labelsHint:"Etiquetes amb codi QR per a les bobines marcades. Imprimeix-les en un full i retalla-les, o una a una en una impressora d'etiquetes.", sheet:"Full A4 (3 × 8)", roll:"Impressora d'etiquetes (una a una)", selAll:"Totes", selNone:"Cap", third:"Tercer color", collapse:"Redueix", fmSimilar:"hi ha una bobina semblant en estoc", fmLinkTo:"Enllaça amb una bobina existent", fmAsNew:"afegeix com a bobina nova", camBtn:"Amb la càmera", camHint:"Sosté la bobina amb llum de dia sense flaix, omple el cercle amb filament i toca Captura. El filament brillant, de seda i transparent només és aproximat.", camNoLive:"La càmera en directe necessita HTTPS (per exemple Nabu Casa). Fes una foto en lloc d'això.", camCapture:"Captura", camPhoto:"Fes una foto", camWhite:"Calibra amb paper blanc", camReset:"Restableix el calibratge", camWhiteHint:"Apunta el cercle a un paper blanc amb la mateixa llum i toca Captura o fes una foto.", camWhiteDone:"Balanç de blancs desat. Ara captura el filament.", camUse:"Utilitza aquest color", printersL:"Impressores", groupBy:"Agrupa per", byMat:"Material", byBrand:"Marca", byType:"Marca + tipus", allBrands:"Totes les marques", noBrand:"Sense marca", fm:"Bambu Filament Manager", fmHint:"Bobines del Filament Manager a Bambu Handy o Bambu Studio. No se sobreescriu res del teu inventari: les bobines que ja tens conserven el pes. Marca què s'ha d'afegir.", fmNew:"Bobines noves", fmSame:"Probablement ja en estoc", fmSameHint:"Marca-ho per afegir-la igualment com una altra bobina. Sense marcar, només s'enllaça amb la teva bobina.", fmLinked:"{n} bobines ja es van importar abans i s'ometen.", fmDiff:"Els pesos difereixen, es manté el teu pes", fmDone:"Afegides {a}, enllaçades {l}.", fmUndo:"Desfés l'última importació", fmUndone:"S'han eliminat {r} bobines, se n'han conservat {k} perquè s'han fet servir mentrestant.", fmNothing:"No hi ha res nou per importar.", label:"QR / NFC", labelHint:"Enganxa l'etiqueta a la bobina. Escaneja el codi QR amb l'app de Home Assistant, o escriu l'etiqueta {id} en un adhesiu NFC. Després d'escanejar, el telèfon pregunta a quina ranura ha anat la bobina.", print:"Imprimeix", copyTag:"Copia l'etiqueta", copied:"Copiat", printer:"Impressora", ams:"AMS i bobina externa", low:"S'acaba", shelf:"Prestatge de bobines", history:"Impressions", code:"Codi de bobina", add:"Afegeix una bobina", edit:"Edita", weigh:"Pesa", save:"Desa", cancel:"Cancel·la", del:"Esborra", archive:"Arxiva", close:"Tanca", search:"Cerca color, marca, codi…", none:"— sense bobina —", reports:"A l'AMS", unknown:"L'AMS indica {t}, però la ranura no té cap bobina de l'inventari.", changed:"L'AMS indica un color diferent de {n}. S'ha canviat la bobina?", isIt:"És {n}?", addAms:"Bobina nova des de l'AMS", empty:"Buida", showEmpty:"buides", gross:"Pes a la bàscula (g)", tare:"Bobina buida (g)", remember:"Recorda per a la marca", result:"Restant", revert:"Desfés", reverted:"desfet", unassigned:"sense ranura", printing:"imprimint", spools:"bobines", value:"valor", noSpools:"Encara no hi ha bobines. Afegeix-ne la primera.", confirmDel:"Vols esborrar aquesta bobina definitivament?", estimate:"estimació", scaleHint:"Posa la bobina a la bàscula i escriu el pes. El filament restant es calcula a partir del pes de la bobina buida.", byScale:"Pel pes en queden {r} ({g} − {t} bobina buida)", cost:"cost de la impressió", lastCost:"cost de l'última impressió", costMat:"filament", costEnergy:"energia", measured:"mesurat", guessed:"bobina sense preu, s'ha fet servir la mitjana", brands:"Marques", newBrand:"+ Marca nova…", brandName:"Nom de la marca", abbr:"Abreviatura del codi", abbrHint:"S'afegeix al codi de bobina, p. ex. A-BLA-{a}.", brandsHint:"Toca una marca per canviar-ne l'abreviatura o el pes de la bobina buida, o escriu una marca nova.", exportCsv:"Exporta CSV", importCsv:"Importa CSV", importTitle:"Importa bobines des de CSV", importHint:"Un fitxer CSV amb una fila de capçalera: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Un fitxer d'Exporta CSV serveix tal com és. Les cel·les buides deixen el valor igual.", importFound:"{n} bobines al fitxer: {a} noves, {u} ja en estoc.", updateExisting:"Actualitza les bobines que ja són en estoc", doImport:"Importa", importDone:"Afegides {a}, actualitzades {u}, omeses {s}.", importRow:"Fila {r}: {e}", importNone:"No s'han trobat bobines al fitxer.", month:"Aquest mes", printsN:"impressions", tareSrc:{spool:"pesat per a aquesta bobina", brand:"pesat per a la marca", web:"valor conegut de la marca (±10 g)", generic:"estimació genèrica"}, all:"Totes", slot:"Ranura", nothing:"Encara no s'ha imprès res.", ext:"Externa", hideExt:"Amaga la bobina externa", shelfDisp:"Prestatge només per mostrar, sense botons ni filtres", st:{running:"Imprimint", pause:"En pausa", prepare:"Preparant", slicing:"Laminant", init:"Iniciant", finish:"Acabada", failed:"Fallida", idle:"Inactiva", offline:"Fora de línia", unknown:"Desconegut"}, left:"restant", doneAt:"acaba a les", perJob:"grams per a la tasca", needs:"encara calen", nozzle:"broquet", bed:"llit", target:"objectiu", layer:"capa", notEnough:"No n'hi ha prou: en falten uns {g} g", camLive:"Càmera de la impressora, obre la vista en directe", subSpool:"Una altra bobina en té prou: {spool}", feeds:"alimenta {s}", materials:"Materials", newMaterial:"+ Material nou", matName:"Nom del material", codeStart:"Inici del codi", codeStartHint:"Els codis d'aquest material comencen per {p}, p. ex. {p}-BLA-BL", matsHint:"Materials integrats i propis. Fes clic en un material propi per canviar l'inici del seu codi.", removeMat:"Elimina", grp:{basic:"Quotidians", tech:"Tècnics (impressora tancada)", hot:"Alta temperatura", support:"Suport", own:"Propis", other:"Altres"}, need:{enclosure:"millor en una impressora tancada", hardened:"broquet endurit", dry:"assecar abans d'imprimir", hot:"cal una impressora d'alta temperatura"}, scheme:"Esquema de colors", schemes:{default:"Home Assistant", bambu:"Bambu fosc", bambu_light:"Bambu clar"}, sectionsL:"Seccions", cardTitle:"Títol", bySlot:"Per ranura · a la bobina / encara calen", codePh:"Codi de bobina, p. ex. A-BLA-BL-2", codeHint:"Escriu el codi de l'etiqueta de la bobina per trobar-la i posar-la en una ranura.", notFound:"La bobina {c} no és en estoc.", newWithCode:"Afegeix la bobina nova {c}", toSlot:"A la ranura", inSlot:"a {s}", allAbove:"Tots els colors estan per sobre de {g}.", spool1:"bobina", spoolsN:"bobines", fromAms:"Carrega des de l'AMS", statWeek:"Setmana", statMonth:"Mes", statYear:"Any", costTotal:"Cost", grams:"Filament utilitzat", successRate:"Taxa d'èxit", failedN:"Fallides", cancelledN:"Cancel·lades", wasted:"Malbaratat", wasteRow:"{g} malbaratats", topPrints:"Impressions més cares", weekNote:"El desglossament setmanal ve de la llista d'impressions.", cancelled:"Cancel·lada", resultP:"Resultat"},
  vi: {title:"Filament Organiser", chamber:"buồng in", nozzleL:"đầu phun trái", nozzleR:"đầu phun phải", speedL:"tốc độ", fanL:"quạt", lightL:"Đèn máy in", pauseP:"Tạm dừng", resumeP:"Tiếp tục", stopP:"Dừng", stopAsk:"Dừng lần in? Sau đó không thể in tiếp.", stopYes:"Dừng in", stopNo:"Tiếp tục in", setT:"Đặt", lowerT:"Giảm", higherT:"Tăng", spoolIn:"Cuộn trong khe", spoolMore:"Chi tiết cuộn", modelL:"Hình máy in", modelAuto:"Theo máy in đã kết nối", stockT:"Kho", lookL:"Giao diện", lookUser:"Theo lựa chọn của từng người dùng", lookNew:"Mới", lookClassic:"Cổ điển", lookMenu:"Giao diện cổ điển", lookTry:"Dùng thử giao diện mới", miniOpen:"Mở Filament Organiser", gallery:"Thư viện ảnh", galleryEmpty:"Ảnh mô hình sẽ xuất hiện ở đây từ lần in tiếp theo.", ready:"Máy in đã sẵn sàng", onSpool:"{g} trên cuộn, còn {r} sau khi in", lowOnly:"Chỉ hiện những mục này", showAll:"Hiện tất cả", fnAll:"Tất cả chức năng", camera:"Camera", impExp:"Nhập và xuất", modelPic:"Xem trước bản in, đã xong {p} %", grams_missing:"Thiếu số gam", from_file:"Đọc số gam từ tệp", plate:"Tấm in", platesT:"Bàn in", plateHint:"Chọn bàn in đang lắp trong máy in. Giờ in chỉ được cộng cho bàn in đó.", plateNow:"Đang trong máy in", plateAdd:"Thêm bàn in", plateName:"Tên bàn in", plateHours:"đã in {h} h", humT:"Độ ẩm AMS", humHint:"Chọn cảm biến độ ẩm và giới hạn cho mỗi AMS. Bạn sẽ nhận thông báo khi độ ẩm vượt giới hạn.", humSensor:"Cảm biến", humMax:"Giới hạn (%)", humOwn:"Cảm biến của AMS", humReset:"Đặt lại", maint:"Bảo trì", maintT:"Bảo trì máy in", maintHint:"Giờ in được cộng dồn từ các lần in ghi tại đây. Khi một tác vụ đến hạn, bạn sẽ nhận thông báo; chạm Xong sau khi làm.", maintKind:{plate:"Lau bàn in", lube:"Bôi trơn thanh trượt và trục vít", nozzle:"Kiểm tra hoặc thay đầu phun"}, maintDue:"Đến hạn", maintLeft:"Còn {h} h", maintEvery:"Mỗi {h} h", maintLast:"Làm lần cuối {d}", maintNever:"Chưa làm", maintDone:"Xong", maintAdd:"Thêm tác vụ", maintName:"Tên tác vụ", hoursL:"Giờ in", remove:"Xóa", intervalH:"Chu kỳ (h)", projects:"Dự án", projectsT:"Dự án", projNew:"Dự án mới", projName:"Tên dự án", customer:"Khách hàng", pieces:"Số lượng", extraCost:"Chi phí khác (bao bì, nhân công…)", margin:"Biên lợi nhuận (%)", note:"Ghi chú", closedL:"Dự án đã đóng", activeProj:"Lần in mới vào", noneL:"— không —", projCost:"Filament và điện", projTotal:"Tổng chi phí", projPrice:"Giá bán", projPiece:"Mỗi sản phẩm", projProfit:"Lợi nhuận", projEmpty:"Chưa có dự án. Hãy tạo một dự án để gom các lần in và xem nên tính giá bao nhiêu.", project:"Dự án", projConfirm:"Chạm lại để xóa", prices:"/kg", pricesT:"Giá mỗi kg", pricesHint:"Tính từ giá cuộn và khối lượng tịnh, gồm cả các cuộn rỗng bạn đã mua trước đó.", byBrandType:"Theo hãng và loại", perKg:"/kg", pricesEmpty:"Chưa có cuộn nào có giá.", check:"Kiểm kho", checkT:"Kiểm kho", checkHint:"Những cuộn này đã lâu chưa được cân. Hãy cân từng cuộn cùng lõi trên cân hoặc xác nhận khối lượng vẫn đúng.", checkAgo:"đã cân {n} ngày trước", checkNever:"chưa từng cân", checkOk:"Vẫn đúng", checkEmpty:"Tất cả cuộn đã được cân trong {days} ngày qua.", report:"Báo cáo", reportT:"Báo cáo tháng", csv:"Tải CSV", pdf:"PDF / in", reportHint:"Các lần in và chi phí của tháng cho kế toán của bạn. PDF mở cửa sổ in: chọn Lưu dưới dạng PDF.", reportTotal:"Tổng", dateL:"Ngày", gramsL:"Gram", hoursH:"Giờ", pausedHint:"Lần in đang tạm dừng. Thời gian còn lại dừng lại cho đến khi in tiếp.", failedHint:"In thất bại. Hãy kiểm tra máy in.", printSuggest:"Với số gam không có cuộn, cuộn đang ở trong khe được đề xuất. Hãy kiểm tra trước khi lưu.", fmEmpty:"Bạn quản lý cuộn trong Bambu Handy hoặc Bambu Studio? Hãy nhập chúng từ Filament Manager.", noSpoolG:"{g} g không có cuộn · gán", pcL:"Màu tiến độ", pcMode:{accent:"Màu nhấn (mặc định)", fixed:"Một màu", thresholds:"Theo tiến độ"}, colorL:"Màu", stepFrom:"Bước {n}: từ %", stepColor:"Bước {n}: màu", smooth:"Chuyển mượt giữa các màu", acL:"Khung của cuộn đang in", acMode:{accent:"Màu nhấn (mặc định)", filament:"Màu sợi nhựa", custom:"Màu riêng"}, backup:"Sao lưu", bkTitle:"Sao lưu và khôi phục", bkHint:"Bản sao lưu chứa toàn bộ kho: cuộn, thương hiệu, vật liệu, mẫu, và với mỗi máy in là các khe, lần in và thống kê tháng. Mỗi đêm cũng có một tệp sao lưu được lưu vào {dir} (giữ 7 tệp gần nhất), và bản sao lưu của Home Assistant cũng bao gồm kho.", bkDownload:"Tải bản sao lưu", bkRestore:"Khôi phục từ bản sao lưu", bkFound:"Bản sao lưu ngày {date}: {n} cuộn, {p} lần in.", bkWarn:"Khôi phục sẽ thay thế kho hiện tại. Trạng thái hiện tại được lưu trước, nên bạn có thể quay lại.", bkGo:"Khôi phục", bkDone:"Đã khôi phục {n} cuộn. Trạng thái trước đó đã được lưu thành {file}.", bkBad:"Tệp này không phải bản sao lưu của tích hợp này.", markOrdered:"Đánh dấu đã đặt hàng", ordered:"Đã đặt hàng {d}", kofi:"Ủng hộ trên Ko-fi", overview:"Tổng quan", stock:"Trong kho", lastPrint:"Lần in gần nhất", showMore:"Xem thêm", showLess:"Thu gọn", lowSpools:"Cuộn gần hết", templates:"Mẫu", fromTpl:"Từ mẫu", saveTpl:"Lưu thành mẫu", tplSaved:"Đã lưu mẫu: {name}", tplName:"Tên mẫu", tplHint:"Mẫu giữ mọi thứ của một cuộn trừ màu: thương hiệu, vật liệu, bề mặt, khối lượng tịnh, giá và khối lượng cuộn rỗng. Lưu mẫu trong chi tiết cuộn, rồi chọn nó ở Thêm cuộn → Từ mẫu.", noTpl:"Chưa có mẫu nào. Mở một cuộn và chạm Lưu thành mẫu.", byColor:"Màu", leftPct:"Còn {p} %", cg:{white:"Trắng", grey:"Xám", black:"Đen", beige:"Be", brown:"Nâu", red:"Đỏ", orange:"Cam", yellow:"Vàng", green:"Xanh lá", turquoise:"Ngọc lam", blue:"Xanh dương", purple:"Tím", pink:"Hồng"}, printHint:"Chọn cuộn đã thực sự in từng phần và sửa số gam nếu cần. Các cuộn được trả lại hoặc bị trừ gam.", edited:"đã sửa", stats:"Thống kê", allTime:"Toàn bộ", dried:"Đã sấy", driedToday:"Hôm nay", dryDue:"Cần sấy", daysAgo:"{n} ngày trước", humidity:"Độ ẩm", noData:"Không có lần in nào trong khoảng này", labels:"Nhãn", labelsT:"In nhãn", labelsHint:"Nhãn có mã QR cho các cuộn đã chọn. In trên một tờ rồi cắt ra, hoặc in từng nhãn trên máy in nhãn.", sheet:"Tờ A4 (3 × 8)", roll:"Máy in nhãn (từng nhãn)", selAll:"Tất cả", selNone:"Không chọn", third:"Màu thứ ba", collapse:"Thu gọn", fmSimilar:"có cuộn tương tự trong kho", fmLinkTo:"Liên kết với cuộn hiện có", fmAsNew:"thêm như cuộn mới", camBtn:"Từ camera", camHint:"Cầm cuộn dưới ánh sáng ban ngày, không dùng đèn flash, để sợi nhựa lấp đầy vòng tròn rồi chạm Chụp. Sợi bóng, lụa và trong suốt chỉ cho màu gần đúng.", camNoLive:"Camera trực tiếp cần HTTPS (ví dụ Nabu Casa). Hãy chụp ảnh thay thế.", camCapture:"Chụp", camPhoto:"Chụp ảnh", camWhite:"Hiệu chỉnh trên giấy trắng", camReset:"Đặt lại hiệu chỉnh", camWhiteHint:"Hướng vòng tròn vào giấy trắng dưới cùng ánh sáng rồi chạm Chụp hoặc chụp ảnh.", camWhiteDone:"Đã lưu cân bằng trắng. Giờ hãy chụp sợi nhựa.", camUse:"Dùng màu này", printersL:"Máy in", groupBy:"Nhóm theo", byMat:"Vật liệu", byBrand:"Thương hiệu", byType:"Thương hiệu + loại", allBrands:"Mọi thương hiệu", noBrand:"Không thương hiệu", fm:"Bambu Filament Manager", fmHint:"Cuộn từ Filament Manager trong Bambu Handy hoặc Bambu Studio. Không có gì trong kho của bạn bị ghi đè: các cuộn bạn đã có giữ nguyên khối lượng. Đánh dấu những gì cần thêm.", fmNew:"Cuộn mới", fmSame:"Có thể đã có trong kho", fmSameHint:"Đánh dấu để vẫn thêm như một cuộn khác. Không đánh dấu thì chỉ liên kết với cuộn của bạn.", fmLinked:"{n} cuộn đã được nhập trước đó và được bỏ qua.", fmDiff:"Khối lượng khác nhau, giữ khối lượng của bạn", fmDone:"Đã thêm {a}, đã liên kết {l}.", fmUndo:"Hoàn tác lần nhập gần nhất", fmUndone:"Đã xóa {r} cuộn, giữ lại {k} vì chúng đã được dùng trong lúc đó.", fmNothing:"Không có gì mới để nhập.", label:"QR / NFC", labelHint:"Dán nhãn lên cuộn. Quét mã QR bằng ứng dụng Home Assistant, hoặc ghi thẻ {id} vào nhãn dán NFC. Sau khi quét, điện thoại sẽ hỏi cuộn đã được đặt vào khe nào.", print:"In", copyTag:"Sao chép thẻ", copied:"Đã sao chép", printer:"Máy in", ams:"AMS và cuộn ngoài", low:"Sắp hết", shelf:"Kệ cuộn", history:"Lần in", code:"Mã cuộn", add:"Thêm cuộn", edit:"Sửa", weigh:"Cân", save:"Lưu", cancel:"Hủy", del:"Xóa", archive:"Lưu trữ", close:"Đóng", search:"Tìm màu, thương hiệu, mã…", none:"— không có cuộn —", reports:"Trong AMS", unknown:"AMS báo {t}, nhưng khe không có cuộn nào từ kho.", changed:"AMS báo màu khác với {n}. Cuộn đã được thay?", isIt:"Đây là {n}?", addAms:"Cuộn mới từ AMS", empty:"Đã hết", showEmpty:"đã hết", gross:"Khối lượng trên cân (g)", tare:"Cuộn rỗng (g)", remember:"Ghi nhớ cho thương hiệu", result:"Còn lại", revert:"Hoàn tác", reverted:"đã hoàn tác", unassigned:"không có khe", printing:"đang in", spools:"cuộn", value:"giá trị", noSpools:"Chưa có cuộn nào. Hãy thêm cuộn đầu tiên.", confirmDel:"Xóa vĩnh viễn cuộn này?", estimate:"ước tính", scaleHint:"Đặt cuộn lên cân và nhập khối lượng. Lượng sợi còn lại được tính từ khối lượng cuộn rỗng.", byScale:"Theo khối lượng còn {r} ({g} − {t} cuộn rỗng)", cost:"chi phí in", lastCost:"chi phí lần in gần nhất", costMat:"sợi nhựa", costEnergy:"điện", measured:"đã đo", guessed:"cuộn không có giá, dùng giá trung bình", brands:"Thương hiệu", newBrand:"+ Thương hiệu mới…", brandName:"Tên thương hiệu", abbr:"Viết tắt trong mã", abbrHint:"Được thêm vào mã cuộn, ví dụ A-BLA-{a}.", brandsHint:"Chạm vào một thương hiệu để đổi viết tắt hoặc khối lượng cuộn rỗng, hoặc nhập thương hiệu mới.", exportCsv:"Xuất CSV", importCsv:"Nhập CSV", importTitle:"Nhập cuộn từ CSV", importHint:"Tệp CSV có dòng tiêu đề: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Tệp từ Xuất CSV dùng được nguyên trạng. Ô trống giữ nguyên giá trị.", importFound:"{n} cuộn trong tệp: {a} mới, {u} đã có trong kho.", updateExisting:"Cập nhật các cuộn đã có trong kho", doImport:"Nhập", importDone:"Đã thêm {a}, cập nhật {u}, bỏ qua {s}.", importRow:"Dòng {r}: {e}", importNone:"Không tìm thấy cuộn nào trong tệp.", month:"Tháng này", printsN:"lần in", tareSrc:{spool:"đã cân cho cuộn này", brand:"đã cân cho thương hiệu", web:"giá trị đã biết của thương hiệu (±10 g)", generic:"ước tính chung"}, all:"Tất cả", slot:"Khe", nothing:"Chưa in gì.", ext:"Ngoài", hideExt:"Ẩn cuộn ngoài", shelfDisp:"Kệ chỉ để hiển thị, không có nút và bộ lọc", st:{running:"Đang in", pause:"Tạm dừng", prepare:"Đang chuẩn bị", slicing:"Đang cắt lớp", init:"Đang khởi động", finish:"Hoàn tất", failed:"Thất bại", idle:"Rảnh", offline:"Ngoại tuyến", unknown:"Không rõ"}, left:"còn lại", doneAt:"xong lúc", perJob:"gam cho tác vụ", needs:"còn cần", nozzle:"đầu phun", bed:"bàn in", target:"mục tiêu", layer:"lớp", notEnough:"Không đủ: thiếu khoảng {g} g", camLive:"Camera máy in, mở hình ảnh trực tiếp", subSpool:"Cuộn khác đủ dùng: {spool}", feeds:"cấp {s}", materials:"Vật liệu", newMaterial:"+ Vật liệu mới", matName:"Tên vật liệu", codeStart:"Đầu mã", codeStartHint:"Mã của vật liệu này bắt đầu bằng {p}, ví dụ {p}-BLA-BL", matsHint:"Vật liệu có sẵn và vật liệu riêng. Nhấp vào vật liệu riêng để đổi phần đầu mã của nó.", removeMat:"Xóa", grp:{basic:"Thông dụng", tech:"Kỹ thuật (máy in kín)", hot:"Nhiệt độ cao", support:"Vật liệu đỡ", own:"Riêng", other:"Khác"}, need:{enclosure:"tốt nhất trong máy in kín", hardened:"đầu phun tôi cứng", dry:"sấy trước khi in", hot:"cần máy in nhiệt độ cao"}, scheme:"Bảng màu", schemes:{default:"Home Assistant", bambu:"Bambu tối", bambu_light:"Bambu sáng"}, sectionsL:"Mục", cardTitle:"Tiêu đề", bySlot:"Theo khe · trên cuộn / còn cần", codePh:"Mã cuộn, ví dụ A-BLA-BL-2", codeHint:"Nhập mã trên nhãn cuộn để tìm và đặt nó vào khe.", notFound:"Cuộn {c} không có trong kho.", newWithCode:"Thêm cuộn mới {c}", toSlot:"Vào khe", inSlot:"ở {s}", allAbove:"Mọi màu đều trên {g}.", spool1:"cuộn", spoolsN:"cuộn", fromAms:"Tải từ AMS", statWeek:"Tuần", statMonth:"Tháng", statYear:"Năm", costTotal:"Chi phí", grams:"Sợi nhựa đã dùng", successRate:"Tỷ lệ thành công", failedN:"Thất bại", cancelledN:"Đã hủy", wasted:"Lãng phí", wasteRow:"Lãng phí {g}", topPrints:"Lần in đắt nhất", weekNote:"Phân tích theo tuần lấy từ danh sách các lần in.", cancelled:"Đã hủy", resultP:"Kết quả"},
  id: {title:"Filament Organiser", chamber:"ruang cetak", nozzleL:"nozzle kiri", nozzleR:"nozzle kanan", speedL:"kecepatan", fanL:"kipas", lightL:"Lampu printer", pauseP:"Jeda", resumeP:"Lanjutkan", stopP:"Hentikan", stopAsk:"Hentikan cetakan? Setelah itu tidak bisa dilanjutkan.", stopYes:"Hentikan cetakan", stopNo:"Terus mencetak", setT:"Atur", lowerT:"Turunkan", higherT:"Naikkan", spoolIn:"Spool di slot", spoolMore:"Detail spool", modelL:"Gambar printer", modelAuto:"Sesuai printer yang terhubung", stockT:"Stok", lookL:"Tampilan", lookUser:"Sesuai pilihan setiap pengguna", lookNew:"Baru", lookClassic:"Klasik", lookMenu:"Tampilan klasik", lookTry:"Coba tampilan baru", miniOpen:"Buka Filament Organiser", gallery:"Galeri", galleryEmpty:"Gambar model akan muncul di sini mulai dari cetakan berikutnya.", ready:"Printer siap", onSpool:"{g} di spool, sisa {r} setelah mencetak", lowOnly:"Tampilkan ini saja", showAll:"Tampilkan semua", fnAll:"Semua fungsi", camera:"Kamera", impExp:"Impor dan ekspor", modelPic:"Pratinjau cetakan, {p} % selesai", grams_missing:"Gram belum ada", from_file:"Baca gram dari file", plate:"Plate", platesT:"Plat cetak", plateHint:"Pilih plat yang sekarang ada di printer. Jam cetak hanya ditambahkan ke plat tersebut.", plateNow:"Di printer", plateAdd:"Tambah plat", plateName:"Nama plat", plateHours:"{h} jam dicetak", humT:"Kelembapan AMS", humHint:"Pilih sensor kelembapan dan batas untuk setiap AMS. Anda mendapat notifikasi saat kelembapan melebihi batas.", humSensor:"Sensor", humMax:"Batas (%)", humOwn:"Sensor AMS", humReset:"Atur ulang", maint:"Perawatan", maintT:"Perawatan printer", maintHint:"Jam cetak dijumlahkan dari cetakan yang tercatat di sini. Saat tugas jatuh tempo, Anda mendapat notifikasi; ketuk Selesai setelah mengerjakannya.", maintKind:{plate:"Bersihkan plat cetak", lube:"Lumasi batang dan lead screw", nozzle:"Periksa atau ganti nozel"}, maintDue:"Jatuh tempo", maintLeft:"Sisa {h} jam", maintEvery:"Setiap {h} jam", maintLast:"Terakhir dikerjakan {d}", maintNever:"Belum pernah dikerjakan", maintDone:"Selesai", maintAdd:"Tambah tugas", maintName:"Nama tugas", hoursL:"Jam cetak", remove:"Hapus", intervalH:"Interval (jam)", projects:"Proyek", projectsT:"Proyek", projNew:"Proyek baru", projName:"Nama proyek", customer:"Pelanggan", pieces:"Jumlah", extraCost:"Biaya lain (kemasan, tenaga kerja…)", margin:"Margin (%)", note:"Catatan", closedL:"Proyek ditutup", activeProj:"Cetakan baru masuk ke", noneL:"— tidak ada —", projCost:"Filamen dan energi", projTotal:"Total biaya", projPrice:"Harga jual", projPiece:"Per buah", projProfit:"Laba", projEmpty:"Belum ada proyek. Buat satu untuk mengelompokkan cetakan dan melihat berapa yang harus ditagih.", project:"Proyek", projConfirm:"Ketuk lagi untuk menghapus", prices:"/kg", pricesT:"Harga per kg", pricesHint:"Dari harga spool dan berat bersih, termasuk spool kosong yang Anda beli sebelumnya.", byBrandType:"Menurut merek dan jenis", perKg:"/kg", pricesEmpty:"Belum ada spool yang punya harga.", check:"Cek stok", checkT:"Cek stok", checkHint:"Spool ini sudah lama tidak ditimbang. Timbang masing-masing bersama spool-nya di timbangan, atau konfirmasi bahwa beratnya masih benar.", checkAgo:"ditimbang {n} hari lalu", checkNever:"belum pernah ditimbang", checkOk:"Masih benar", checkEmpty:"Semua spool sudah ditimbang dalam {days} hari terakhir.", report:"Laporan", reportT:"Laporan bulanan", csv:"Unduh CSV", pdf:"PDF / cetak", reportHint:"Cetakan dan biaya bulan ini untuk pembukuan Anda. PDF membuka jendela cetak: pilih Simpan sebagai PDF.", reportTotal:"Total", dateL:"Tanggal", gramsL:"Gram", hoursH:"Jam", pausedHint:"Cetakan dijeda. Sisa waktu berhenti sampai dilanjutkan.", failedHint:"Cetakan gagal. Periksa printer.", printSuggest:"Untuk gram tanpa spool, spool yang sekarang ada di slot disarankan. Periksa sebelum menyimpan.", fmEmpty:"Apakah Anda mencatat spool di Bambu Handy atau Bambu Studio? Impor dari Filament Manager.", noSpoolG:"{g} g tanpa spool · tetapkan", pcL:"Warna progres", pcMode:{accent:"Warna aksen (bawaan)", fixed:"Satu warna", thresholds:"Berdasarkan progres"}, colorL:"Warna", stepFrom:"Langkah {n}: dari %", stepColor:"Langkah {n}: warna", smooth:"Transisi halus antarwarna", acL:"Bingkai spool yang sedang mencetak", acMode:{accent:"Warna aksen (bawaan)", filament:"Warna filamen", custom:"Warna sendiri"}, backup:"Cadangan", bkTitle:"Cadangkan dan pulihkan", bkHint:"Cadangan berisi seluruh stok: spool, merek, bahan, templat, dan untuk setiap printer slot, cetakan, serta statistik bulanan. Setiap malam file cadangan juga disimpan ke {dir} (7 terakhir disimpan), dan cadangan Home Assistant juga berisi stok.", bkDownload:"Unduh cadangan", bkRestore:"Pulihkan dari cadangan", bkFound:"Cadangan dari {date}: {n} spool, {p} cetakan.", bkWarn:"Pemulihan mengganti stok saat ini. Keadaan saat ini disimpan dulu, jadi Anda bisa kembali.", bkGo:"Pulihkan", bkDone:"{n} spool dipulihkan. Keadaan sebelumnya disimpan sebagai {file}.", bkBad:"File ini bukan cadangan dari integrasi ini.", markOrdered:"Tandai sudah dipesan", ordered:"Dipesan {d}", kofi:"Dukung di Ko-fi", overview:"Ringkasan", stock:"Di stok", lastPrint:"Cetakan terakhir", showMore:"Tampilkan lebih banyak", showLess:"Tampilkan lebih sedikit", lowSpools:"Spool hampir kosong", templates:"Templat", fromTpl:"Dari templat", saveTpl:"Simpan sebagai templat", tplSaved:"Templat disimpan: {name}", tplName:"Nama templat", tplHint:"Templat menyimpan semua dari sebuah spool kecuali warnanya: merek, bahan, permukaan, berat bersih, harga, dan berat spool kosong. Simpan di detail spool, lalu pilih di Tambah spool → Dari templat.", noTpl:"Belum ada templat. Buka spool dan ketuk Simpan sebagai templat.", byColor:"Warna", leftPct:"Sisa {p} %", cg:{white:"Putih", grey:"Abu-abu", black:"Hitam", beige:"Krem", brown:"Cokelat", red:"Merah", orange:"Oranye", yellow:"Kuning", green:"Hijau", turquoise:"Toska", blue:"Biru", purple:"Ungu", pink:"Merah muda"}, printHint:"Pilih spool yang benar-benar mencetak tiap bagian dan koreksi gram jika perlu. Spool mendapatkan kembali atau kehilangan gramnya.", edited:"diedit", stats:"Statistik", allTime:"Sepanjang waktu", dried:"Dikeringkan", driedToday:"Hari ini", dryDue:"Perlu dikeringkan", daysAgo:"{n} hari lalu", humidity:"Kelembapan", noData:"Tidak ada cetakan pada periode ini", labels:"Label", labelsT:"Cetak label", labelsHint:"Label dengan kode QR untuk spool yang dicentang. Cetak di satu lembar lalu gunting, atau satu per satu di printer label.", sheet:"Lembar A4 (3 × 8)", roll:"Printer label (satu per label)", selAll:"Semua", selNone:"Tidak ada", third:"Warna ketiga", collapse:"Ciutkan", fmSimilar:"spool serupa ada di stok", fmLinkTo:"Tautkan dengan spool yang ada", fmAsNew:"tambahkan sebagai spool baru", camBtn:"Dari kamera", camHint:"Pegang spool di cahaya siang tanpa lampu kilat, isi lingkaran dengan filamen, lalu ketuk Ambil. Filamen mengilap, sutra, dan bening hanya perkiraan.", camNoLive:"Kamera langsung membutuhkan HTTPS (misalnya Nabu Casa). Ambil foto sebagai gantinya.", camCapture:"Ambil", camPhoto:"Ambil foto", camWhite:"Kalibrasi pada kertas putih", camReset:"Atur ulang kalibrasi", camWhiteHint:"Arahkan lingkaran ke kertas putih di cahaya yang sama lalu ketuk Ambil atau ambil foto.", camWhiteDone:"Keseimbangan putih disimpan. Sekarang ambil gambar filamen.", camUse:"Gunakan warna ini", printersL:"Printer", groupBy:"Kelompokkan menurut", byMat:"Bahan", byBrand:"Merek", byType:"Merek + jenis", allBrands:"Semua merek", noBrand:"Tanpa merek", fm:"Bambu Filament Manager", fmHint:"Spool dari Filament Manager di Bambu Handy atau Bambu Studio. Tidak ada yang ditimpa di stok Anda: spool yang sudah ada tetap mempertahankan beratnya. Centang yang perlu ditambahkan.", fmNew:"Spool baru", fmSame:"Mungkin sudah di stok", fmSameHint:"Centang untuk tetap menambahkannya sebagai spool lain. Tanpa centang, spool hanya ditautkan ke spool Anda.", fmLinked:"{n} spool sudah diimpor sebelumnya dan dilewati.", fmDiff:"Berat berbeda, berat Anda dipertahankan", fmDone:"Ditambahkan {a}, ditautkan {l}.", fmUndo:"Batalkan impor terakhir", fmUndone:"{r} spool dihapus, {k} dipertahankan karena sudah dipakai sementara itu.", fmNothing:"Tidak ada yang baru untuk diimpor.", label:"QR / NFC", labelHint:"Tempelkan label pada spool. Pindai kode QR dengan aplikasi Home Assistant, atau tulis tag {id} ke stiker NFC. Setelah dipindai, ponsel Anda menanyakan ke slot mana spool dipasang.", print:"Cetak", copyTag:"Salin tag", copied:"Disalin", printer:"Printer", ams:"AMS dan spool eksternal", low:"Hampir habis", shelf:"Rak spool", history:"Cetakan", code:"Kode spool", add:"Tambah spool", edit:"Edit", weigh:"Timbang", save:"Simpan", cancel:"Batal", del:"Hapus", archive:"Arsipkan", close:"Tutup", search:"Cari warna, merek, kode…", none:"— tanpa spool —", reports:"Di AMS", unknown:"AMS melaporkan {t}, tetapi slot tidak memiliki spool dari stok.", changed:"AMS melaporkan warna yang berbeda dari {n}. Apakah spool diganti?", isIt:"Apakah ini {n}?", addAms:"Spool baru dari AMS", empty:"Kosong", showEmpty:"kosong", gross:"Berat di timbangan (g)", tare:"Spool kosong (g)", remember:"Ingat untuk merek", result:"Sisa", revert:"Batalkan", reverted:"dibatalkan", unassigned:"tanpa slot", printing:"mencetak", spools:"spool", value:"nilai", noSpools:"Belum ada spool. Tambahkan yang pertama.", confirmDel:"Hapus spool ini secara permanen?", estimate:"perkiraan", scaleHint:"Letakkan spool di timbangan dan ketik beratnya. Sisa filamen dihitung dari berat spool kosong.", byScale:"Berdasarkan berat sisa {r} ({g} − {t} spool kosong)", cost:"biaya cetak", lastCost:"biaya cetakan terakhir", costMat:"filamen", costEnergy:"energi", measured:"terukur", guessed:"spool tanpa harga, memakai rata-rata", brands:"Merek", newBrand:"+ Merek baru…", brandName:"Nama merek", abbr:"Singkatan kode", abbrHint:"Ditambahkan ke kode spool, mis. A-BLA-{a}.", brandsHint:"Ketuk merek untuk mengubah singkatan atau berat spool kosongnya, atau ketik merek baru.", exportCsv:"Ekspor CSV", importCsv:"Impor CSV", importTitle:"Impor spool dari CSV", importHint:"File CSV dengan baris judul: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. File dari Ekspor CSV langsung cocok. Sel kosong membiarkan nilainya tetap.", importFound:"{n} spool di file: {a} baru, {u} sudah di stok.", updateExisting:"Perbarui spool yang sudah ada di stok", doImport:"Impor", importDone:"Ditambahkan {a}, diperbarui {u}, dilewati {s}.", importRow:"Baris {r}: {e}", importNone:"Tidak ada spool ditemukan di file.", month:"Bulan ini", printsN:"cetakan", tareSrc:{spool:"ditimbang untuk spool ini", brand:"ditimbang untuk merek", web:"nilai yang diketahui untuk merek (±10 g)", generic:"perkiraan umum"}, all:"Semua", slot:"Slot", nothing:"Belum ada yang dicetak.", ext:"Eksternal", hideExt:"Sembunyikan spool eksternal", shelfDisp:"Rak hanya untuk tampilan, tanpa tombol dan filter", st:{running:"Mencetak", pause:"Dijeda", prepare:"Menyiapkan", slicing:"Slicing", init:"Memulai", finish:"Selesai", failed:"Gagal", idle:"Siaga", offline:"Offline", unknown:"Tidak diketahui"}, left:"tersisa", doneAt:"selesai pukul", perJob:"gram untuk tugas", needs:"masih dibutuhkan", nozzle:"nozzle", bed:"bed", target:"target", layer:"lapisan", notEnough:"Tidak cukup: kurang sekitar {g} g", camLive:"Kamera printer, buka tampilan langsung", subSpool:"Spool lain cukup: {spool}", feeds:"memasok {s}", materials:"Bahan", newMaterial:"+ Bahan baru", matName:"Nama bahan", codeStart:"Awal kode", codeStartHint:"Kode bahan ini diawali {p}, mis. {p}-BLA-BL", matsHint:"Bahan bawaan dan bahan sendiri. Klik bahan sendiri untuk mengubah awal kodenya.", removeMat:"Hapus", grp:{basic:"Sehari-hari", tech:"Teknik (printer tertutup)", hot:"Suhu tinggi", support:"Penyangga", own:"Milik sendiri", other:"Lainnya"}, need:{enclosure:"terbaik di printer tertutup", hardened:"nozzle keras", dry:"keringkan sebelum mencetak", hot:"butuh printer suhu tinggi"}, scheme:"Skema warna", schemes:{default:"Home Assistant", bambu:"Bambu gelap", bambu_light:"Bambu terang"}, sectionsL:"Bagian", cardTitle:"Judul", bySlot:"Per slot · di spool / masih dibutuhkan", codePh:"Kode spool, mis. A-BLA-BL-2", codeHint:"Ketik kode dari label spool untuk menemukannya dan memasangnya ke slot.", notFound:"Spool {c} tidak ada di stok.", newWithCode:"Tambah spool baru {c}", toSlot:"Ke slot", inSlot:"di {s}", allAbove:"Semua warna di atas {g}.", spool1:"spool", spoolsN:"spool", fromAms:"Muat dari AMS", statWeek:"Minggu", statMonth:"Bulan", statYear:"Tahun", costTotal:"Biaya", grams:"Filamen terpakai", successRate:"Tingkat keberhasilan", failedN:"Gagal", cancelledN:"Dibatalkan", wasted:"Terbuang", wasteRow:"{g} terbuang", topPrints:"Cetakan termahal", weekNote:"Rincian mingguan berasal dari daftar cetakan.", cancelled:"Dibatalkan", resultP:"Hasil"},
  th: {title:"Filament Organiser", chamber:"ห้องพิมพ์", nozzleL:"หัวฉีดซ้าย", nozzleR:"หัวฉีดขวา", speedL:"ความเร็ว", fanL:"พัดลม", lightL:"ไฟเครื่องพิมพ์", pauseP:"หยุดชั่วคราว", resumeP:"พิมพ์ต่อ", stopP:"หยุด", stopAsk:"หยุดงานพิมพ์หรือไม่ หลังจากนั้นจะพิมพ์ต่อไม่ได้", stopYes:"หยุดงานพิมพ์", stopNo:"พิมพ์ต่อไป", setT:"ตั้งค่า", lowerT:"ลด", higherT:"เพิ่ม", spoolIn:"ม้วนในช่อง", spoolMore:"รายละเอียดม้วน", modelL:"รูปเครื่องพิมพ์", modelAuto:"ตามเครื่องพิมพ์ที่เชื่อมต่อ", stockT:"คลัง", lookL:"รูปลักษณ์", lookUser:"ตามที่ผู้ใช้แต่ละคนเลือก", lookNew:"ใหม่", lookClassic:"คลาสสิก", lookMenu:"รูปลักษณ์คลาสสิก", lookTry:"ลองรูปลักษณ์ใหม่", miniOpen:"เปิด Filament Organiser", gallery:"แกลเลอรี", galleryEmpty:"รูปโมเดลจะแสดงที่นี่ตั้งแต่การพิมพ์ครั้งถัดไป", ready:"เครื่องพิมพ์พร้อมแล้ว", onSpool:"บนม้วนมี {g} เหลือ {r} หลังพิมพ์เสร็จ", lowOnly:"แสดงเฉพาะรายการเหล่านี้", showAll:"แสดงทั้งหมด", fnAll:"ฟังก์ชันทั้งหมด", camera:"กล้อง", impExp:"นำเข้าและส่งออก", modelPic:"ตัวอย่างงานพิมพ์ เสร็จแล้ว {p} %", grams_missing:"ไม่มีจำนวนกรัม", from_file:"อ่านกรัมจากไฟล์", plate:"เพลต", platesT:"แผ่นพิมพ์", plateHint:"เลือกแผ่นพิมพ์ที่อยู่ในเครื่องพิมพ์ตอนนี้ ชั่วโมงการพิมพ์จะนับให้แผ่นนั้นเท่านั้น", plateNow:"อยู่ในเครื่องพิมพ์", plateAdd:"เพิ่มแผ่นพิมพ์", plateName:"ชื่อแผ่นพิมพ์", plateHours:"พิมพ์แล้ว {h} ชม.", humT:"ความชื้น AMS", humHint:"เลือกเซนเซอร์ความชื้นและขีดจำกัดสำหรับ AMS แต่ละเครื่อง คุณจะได้รับการแจ้งเตือนเมื่อความชื้นเกินขีดจำกัด", humSensor:"เซนเซอร์", humMax:"ขีดจำกัด (%)", humOwn:"เซนเซอร์ของ AMS", humReset:"รีเซ็ต", maint:"บำรุงรักษา", maintT:"การบำรุงรักษาเครื่องพิมพ์", maintHint:"ชั่วโมงการพิมพ์รวมจากงานพิมพ์ที่บันทึกไว้ที่นี่ เมื่องานถึงกำหนด คุณจะได้รับการแจ้งเตือน แตะเสร็จแล้วหลังจากทำเสร็จ", maintKind:{plate:"ทำความสะอาดแผ่นพิมพ์", lube:"หล่อลื่นแกนและสกรูนำ", nozzle:"ตรวจหรือเปลี่ยนหัวฉีด"}, maintDue:"ถึงกำหนด", maintLeft:"เหลืออีก {h} ชม.", maintEvery:"ทุก {h} ชม.", maintLast:"ทำล่าสุด {d}", maintNever:"ยังไม่เคยทำ", maintDone:"เสร็จแล้ว", maintAdd:"เพิ่มงาน", maintName:"ชื่องาน", hoursL:"ชั่วโมงการพิมพ์", remove:"ลบ", intervalH:"ช่วงเวลา (ชม.)", projects:"โปรเจกต์", projectsT:"โปรเจกต์", projNew:"โปรเจกต์ใหม่", projName:"ชื่อโปรเจกต์", customer:"ลูกค้า", pieces:"จำนวนชิ้น", extraCost:"ค่าใช้จ่ายอื่น (บรรจุภัณฑ์ ค่าแรง…)", margin:"กำไรส่วนเพิ่ม (%)", note:"หมายเหตุ", closedL:"โปรเจกต์ปิดแล้ว", activeProj:"งานพิมพ์ใหม่ไปที่", noneL:"— ไม่มี —", projCost:"เส้นพลาสติกและพลังงาน", projTotal:"ต้นทุนรวม", projPrice:"ราคาขาย", projPiece:"ต่อชิ้น", projProfit:"กำไร", projEmpty:"ยังไม่มีโปรเจกต์ สร้างหนึ่งโปรเจกต์เพื่อจัดกลุ่มงานพิมพ์และดูว่าควรคิดราคาเท่าไร", project:"โปรเจกต์", projConfirm:"แตะอีกครั้งเพื่อลบ", prices:"/กก.", pricesT:"ราคาต่อกก.", pricesHint:"คำนวณจากราคาม้วนและน้ำหนักสุทธิ รวมม้วนเปล่าที่คุณซื้อไว้ก่อนหน้านี้", byBrandType:"ตามยี่ห้อและชนิด", perKg:"/กก.", pricesEmpty:"ยังไม่มีม้วนไหนที่มีราคา", check:"ตรวจสต็อก", checkT:"ตรวจสต็อก", checkHint:"ม้วนเหล่านี้ไม่ได้ชั่งมานานแล้ว ชั่งแต่ละม้วนพร้อมแกนบนเครื่องชั่ง หรือยืนยันว่าน้ำหนักยังถูกต้อง", checkAgo:"ชั่งเมื่อ {n} วันที่แล้ว", checkNever:"ไม่เคยชั่ง", checkOk:"ยังถูกต้อง", checkEmpty:"ม้วนทั้งหมดถูกชั่งภายใน {days} วันที่ผ่านมา", report:"รายงาน", reportT:"รายงานรายเดือน", csv:"ดาวน์โหลด CSV", pdf:"PDF / พิมพ์", reportHint:"งานพิมพ์และต้นทุนของเดือนสำหรับการทำบัญชีของคุณ PDF จะเปิดหน้าต่างพิมพ์: เลือกบันทึกเป็น PDF", reportTotal:"รวม", dateL:"วันที่", gramsL:"กรัม", hoursH:"ชั่วโมง", pausedHint:"งานพิมพ์หยุดชั่วคราว เวลาที่เหลือจะหยุดจนกว่าจะพิมพ์ต่อ", failedHint:"งานพิมพ์ล้มเหลว ตรวจเครื่องพิมพ์", printSuggest:"สำหรับกรัมที่ไม่มีม้วน จะแนะนำม้วนที่อยู่ในช่องตอนนี้ ตรวจก่อนบันทึก", fmEmpty:"คุณบันทึกม้วนใน Bambu Handy หรือ Bambu Studio หรือไม่? นำเข้าจาก Filament Manager", noSpoolG:"{g} g ไม่มีม้วน · กำหนด", pcL:"สีความคืบหน้า", pcMode:{accent:"สีเน้น (ค่าเริ่มต้น)", fixed:"สีเดียว", thresholds:"ตามความคืบหน้า"}, colorL:"สี", stepFrom:"ขั้น {n}: จาก %", stepColor:"ขั้น {n}: สี", smooth:"เปลี่ยนสีอย่างนุ่มนวล", acL:"กรอบม้วนที่กำลังพิมพ์", acMode:{accent:"สีเน้น (ค่าเริ่มต้น)", filament:"สีฟิลาเมนต์", custom:"สีของตนเอง"}, backup:"สำรองข้อมูล", bkTitle:"สำรองและกู้คืน", bkHint:"ข้อมูลสำรองมีคลังทั้งหมด: ม้วน ยี่ห้อ วัสดุ เทมเพลต และสำหรับแต่ละเครื่องพิมพ์ ช่อง งานพิมพ์ และสถิติรายเดือน ทุกคืนจะบันทึกไฟล์สำรองไปที่ {dir} ด้วย (เก็บ 7 ไฟล์ล่าสุด) และการสำรองของ Home Assistant ก็มีคลังด้วย", bkDownload:"ดาวน์โหลดข้อมูลสำรอง", bkRestore:"กู้คืนจากข้อมูลสำรอง", bkFound:"ข้อมูลสำรองจาก {date}: {n} ม้วน {p} งานพิมพ์", bkWarn:"การกู้คืนจะแทนที่คลังปัจจุบัน สถานะปัจจุบันจะถูกบันทึกก่อน คุณจึงย้อนกลับได้", bkGo:"กู้คืน", bkDone:"กู้คืน {n} ม้วนแล้ว สถานะก่อนหน้าบันทึกเป็น {file}", bkBad:"ไฟล์นี้ไม่ใช่ข้อมูลสำรองของการผสานรวมนี้", markOrdered:"ทำเครื่องหมายว่าสั่งแล้ว", ordered:"สั่งแล้ว {d}", kofi:"สนับสนุนบน Ko-fi", overview:"ภาพรวม", stock:"ในคลัง", lastPrint:"งานพิมพ์ล่าสุด", showMore:"แสดงเพิ่ม", showLess:"แสดงน้อยลง", lowSpools:"ม้วนใกล้หมด", templates:"เทมเพลต", fromTpl:"จากเทมเพลต", saveTpl:"บันทึกเป็นเทมเพลต", tplSaved:"บันทึกเทมเพลตแล้ว: {name}", tplName:"ชื่อเทมเพลต", tplHint:"เทมเพลตเก็บทุกอย่างของม้วนยกเว้นสี: ยี่ห้อ วัสดุ พื้นผิว น้ำหนักสุทธิ ราคา และน้ำหนักม้วนเปล่า บันทึกในรายละเอียดม้วน แล้วเลือกใน เพิ่มม้วน → จากเทมเพลต", noTpl:"ยังไม่มีเทมเพลต เปิดม้วนแล้วแตะ บันทึกเป็นเทมเพลต", byColor:"สี", leftPct:"เหลือ {p} %", cg:{white:"ขาว", grey:"เทา", black:"ดำ", beige:"เบจ", brown:"น้ำตาล", red:"แดง", orange:"ส้ม", yellow:"เหลือง", green:"เขียว", turquoise:"เขียวอมฟ้า", blue:"น้ำเงิน", purple:"ม่วง", pink:"ชมพู"}, printHint:"เลือกม้วนที่พิมพ์แต่ละส่วนจริงและแก้กรัมหากจำเป็น ม้วนจะได้คืนหรือเสียกรัม", edited:"แก้ไขแล้ว", stats:"สถิติ", allTime:"ทั้งหมด", dried:"อบแห้ง", driedToday:"วันนี้", dryDue:"ควรอบ", daysAgo:"{n} วันที่แล้ว", humidity:"ความชื้น", noData:"ไม่มีงานพิมพ์ในช่วงนี้", labels:"ฉลาก", labelsT:"พิมพ์ฉลาก", labelsHint:"ฉลากพร้อมรหัส QR สำหรับม้วนที่เลือก พิมพ์บนแผ่นเดียวแล้วตัด หรือทีละแผ่นบนเครื่องพิมพ์ฉลาก", sheet:"แผ่น A4 (3 × 8)", roll:"เครื่องพิมพ์ฉลาก (ทีละฉลาก)", selAll:"ทั้งหมด", selNone:"ไม่เลือก", third:"สีที่สาม", collapse:"ย่อ", fmSimilar:"มีม้วนที่คล้ายกันในคลัง", fmLinkTo:"เชื่อมโยงกับม้วนที่มีอยู่", fmAsNew:"เพิ่มเป็นม้วนใหม่", camBtn:"จากกล้อง", camHint:"ถือม้วนในแสงกลางวันโดยไม่ใช้แฟลช ให้ฟิลาเมนต์เต็มวงกลม แล้วแตะ จับภาพ ฟิลาเมนต์มันวาว ซิลค์ และใส เป็นเพียงค่าประมาณ", camNoLive:"กล้องสดต้องใช้ HTTPS (เช่น Nabu Casa) ถ่ายรูปแทน", camCapture:"จับภาพ", camPhoto:"ถ่ายรูป", camWhite:"ปรับเทียบบนกระดาษขาว", camReset:"รีเซ็ตการปรับเทียบ", camWhiteHint:"เล็งวงกลมไปที่กระดาษขาวในแสงเดียวกันแล้วแตะ จับภาพ หรือถ่ายรูป", camWhiteDone:"บันทึกสมดุลแสงขาวแล้ว ตอนนี้จับภาพฟิลาเมนต์", camUse:"ใช้สีนี้", printersL:"เครื่องพิมพ์", groupBy:"จัดกลุ่มตาม", byMat:"วัสดุ", byBrand:"ยี่ห้อ", byType:"ยี่ห้อ + ประเภท", allBrands:"ทุกยี่ห้อ", noBrand:"ไม่มียี่ห้อ", fm:"Bambu Filament Manager", fmHint:"ม้วนจาก Filament Manager ใน Bambu Handy หรือ Bambu Studio ไม่มีการเขียนทับในคลังของคุณ ม้วนที่มีอยู่คงน้ำหนักเดิม เลือกสิ่งที่จะเพิ่ม", fmNew:"ม้วนใหม่", fmSame:"อาจมีในคลังแล้ว", fmSameHint:"เลือกเพื่อเพิ่มเป็นม้วนอื่น หากไม่เลือก จะเชื่อมโยงกับม้วนของคุณเท่านั้น", fmLinked:"{n} ม้วนนำเข้าแล้วก่อนหน้านี้และถูกข้าม", fmDiff:"น้ำหนักต่างกัน คงน้ำหนักของคุณไว้", fmDone:"เพิ่ม {a} เชื่อมโยง {l}", fmUndo:"ยกเลิกการนำเข้าล่าสุด", fmUndone:"ลบ {r} ม้วน เก็บไว้ {k} ม้วนเพราะถูกใช้ระหว่างนั้น", fmNothing:"ไม่มีอะไรใหม่ให้นำเข้า", label:"QR / NFC", labelHint:"ติดฉลากบนม้วน สแกนรหัส QR ด้วยแอป Home Assistant หรือเขียนแท็ก {id} ลงสติกเกอร์ NFC หลังสแกน โทรศัพท์จะถามว่าใส่ม้วนในช่องใด", print:"พิมพ์", copyTag:"คัดลอกแท็ก", copied:"คัดลอกแล้ว", printer:"เครื่องพิมพ์", ams:"AMS และม้วนภายนอก", low:"ใกล้หมด", shelf:"ชั้นม้วน", history:"งานพิมพ์", code:"รหัสม้วน", add:"เพิ่มม้วน", edit:"แก้ไข", weigh:"ชั่ง", save:"บันทึก", cancel:"ยกเลิก", del:"ลบ", archive:"เก็บถาวร", close:"ปิด", search:"ค้นหาสี ยี่ห้อ รหัส…", none:"— ไม่มีม้วน —", reports:"ใน AMS", unknown:"AMS รายงาน {t} แต่ช่องไม่มีม้วนจากคลัง", changed:"AMS รายงานสีที่ต่างจาก {n} เปลี่ยนม้วนหรือไม่?", isIt:"นี่คือ {n} หรือไม่?", addAms:"ม้วนใหม่จาก AMS", empty:"ว่าง", showEmpty:"หมด", gross:"น้ำหนักบนตาชั่ง (g)", tare:"ม้วนเปล่า (g)", remember:"จำไว้สำหรับยี่ห้อ", result:"คงเหลือ", revert:"ยกเลิก", reverted:"ยกเลิกแล้ว", unassigned:"ไม่มีช่อง", printing:"กำลังพิมพ์", spools:"ม้วน", value:"มูลค่า", noSpools:"ยังไม่มีม้วน เพิ่มม้วนแรก", confirmDel:"ลบม้วนนี้ถาวรหรือไม่?", estimate:"ประมาณ", scaleHint:"วางม้วนบนตาชั่งแล้วพิมพ์น้ำหนัก ฟิลาเมนต์ที่เหลือคำนวณจากน้ำหนักม้วนเปล่า", byScale:"ตามน้ำหนัก เหลือ {r} ({g} − ม้วนเปล่า {t})", cost:"ค่าพิมพ์", lastCost:"ค่าพิมพ์งานล่าสุด", costMat:"ฟิลาเมนต์", costEnergy:"พลังงาน", measured:"วัดจริง", guessed:"ม้วนไม่มีราคา ใช้ค่าเฉลี่ย", brands:"ยี่ห้อ", newBrand:"+ ยี่ห้อใหม่…", brandName:"ชื่อยี่ห้อ", abbr:"ตัวย่อรหัส", abbrHint:"เพิ่มในรหัสม้วน เช่น A-BLA-{a}", brandsHint:"แตะยี่ห้อเพื่อเปลี่ยนตัวย่อหรือน้ำหนักม้วนเปล่า หรือพิมพ์ยี่ห้อใหม่", exportCsv:"ส่งออก CSV", importCsv:"นำเข้า CSV", importTitle:"นำเข้าม้วนจาก CSV", importHint:"ไฟล์ CSV ที่มีแถวหัว: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note ไฟล์จาก ส่งออก CSV ใช้ได้ทันที เซลล์ว่างจะคงค่าเดิม", importFound:"{n} ม้วนในไฟล์: ใหม่ {a} มีในคลังแล้ว {u}", updateExisting:"อัปเดตม้วนที่มีในคลังแล้ว", doImport:"นำเข้า", importDone:"เพิ่ม {a} อัปเดต {u} ข้าม {s}", importRow:"แถว {r}: {e}", importNone:"ไม่พบม้วนในไฟล์", month:"เดือนนี้", printsN:"งานพิมพ์", tareSrc:{spool:"ชั่งสำหรับม้วนนี้", brand:"ชั่งสำหรับยี่ห้อ", web:"ค่าที่ทราบของยี่ห้อ (±10 g)", generic:"ค่าประมาณทั่วไป"}, all:"ทั้งหมด", slot:"ช่อง", nothing:"ยังไม่มีงานพิมพ์", ext:"ภายนอก", hideExt:"ซ่อนม้วนภายนอก", shelfDisp:"ชั้นวางสำหรับแสดงผลอย่างเดียว ไม่มีปุ่มและตัวกรอง", st:{running:"กำลังพิมพ์", pause:"หยุดชั่วคราว", prepare:"กำลังเตรียม", slicing:"กำลังสไลซ์", init:"กำลังเริ่ม", finish:"เสร็จสิ้น", failed:"ล้มเหลว", idle:"ว่าง", offline:"ออฟไลน์", unknown:"ไม่ทราบ"}, left:"เหลือ", doneAt:"เสร็จเวลา", perJob:"กรัมสำหรับงาน", needs:"ยังต้องใช้", nozzle:"หัวฉีด", bed:"ฐานพิมพ์", target:"เป้าหมาย", layer:"ชั้น", notEnough:"ไม่พอ: ขาดประมาณ {g} g", camLive:"กล้องเครื่องพิมพ์ เปิดดูภาพสด", subSpool:"ม้วนอื่นมีพอ: {spool}", feeds:"ป้อน {s}", materials:"วัสดุ", newMaterial:"+ วัสดุใหม่", matName:"ชื่อวัสดุ", codeStart:"จุดเริ่มต้นรหัส", codeStartHint:"รหัสของวัสดุนี้เริ่มด้วย {p} เช่น {p}-BLA-BL", matsHint:"วัสดุในตัวและวัสดุของตนเอง คลิกวัสดุของตนเองเพื่อเปลี่ยนจุดเริ่มต้นรหัส", removeMat:"ลบ", grp:{basic:"ใช้ทั่วไป", tech:"วิศวกรรม (เครื่องพิมพ์แบบปิด)", hot:"อุณหภูมิสูง", support:"ซัพพอร์ต", own:"ของตนเอง", other:"อื่นๆ"}, need:{enclosure:"ดีที่สุดในเครื่องพิมพ์แบบปิด", hardened:"หัวฉีดชุบแข็ง", dry:"อบก่อนพิมพ์", hot:"ต้องใช้เครื่องพิมพ์อุณหภูมิสูง"}, scheme:"ชุดสี", schemes:{default:"Home Assistant", bambu:"Bambu มืด", bambu_light:"Bambu สว่าง"}, sectionsL:"ส่วน", cardTitle:"ชื่อเรื่อง", bySlot:"ตามช่อง · บนม้วน / ยังต้องใช้", codePh:"รหัสม้วน เช่น A-BLA-BL-2", codeHint:"พิมพ์รหัสจากฉลากม้วนเพื่อค้นหาและใส่ในช่อง", notFound:"ไม่มีม้วน {c} ในคลัง", newWithCode:"เพิ่มม้วนใหม่ {c}", toSlot:"ไปที่ช่อง", inSlot:"ใน {s}", allAbove:"ทุกสีมากกว่า {g}", spool1:"ม้วน", spoolsN:"ม้วน", fromAms:"โหลดจาก AMS", statWeek:"สัปดาห์", statMonth:"เดือน", statYear:"ปี", costTotal:"ค่าใช้จ่าย", grams:"เส้นพลาสติกที่ใช้", successRate:"อัตราสำเร็จ", failedN:"ล้มเหลว", cancelledN:"ยกเลิกแล้ว", wasted:"สูญเปล่า", wasteRow:"สูญเปล่า {g}", topPrints:"งานพิมพ์ที่แพงที่สุด", weekNote:"รายสัปดาห์คำนวณจากรายการงานพิมพ์", cancelled:"ยกเลิกแล้ว", resultP:"ผลลัพธ์"},
};

// ---------------------------------------------------------------- filament ratings (shared with card-classic.js and shopping.js)
// the texts of the rating, one line per language
const RATE_L = {
  en: {rating:"Rating", none:"Not rated", applies:"Applies to every spool of {n}, including ones you buy later.", more:"Details and note", color:"Colour consistency", surface:"Surface quality", bed:"Bed adhesion", strings:"No stringing", again:"Would you buy it again?", yes:"Yes", no:"No", note:"Note", notePh:"e.g. print at 215 °C", nOf5:"{n} of 5", would:"would buy again", wouldNot:"would not buy again"},
  sk: {rating:"Hodnotenie", none:"Bez hodnotenia", applies:"Platí pre každú cievku {n}, aj pre tie, ktoré kúpiš neskôr.", more:"Podrobnosti a poznámka", color:"Stálosť farby", surface:"Kvalita povrchu", bed:"Priľnavosť k podložke", strings:"Bez stringovania", again:"Kúpiť ho znova?", yes:"Áno", no:"Nie", note:"Poznámka", notePh:"napr. tlačiť na 215 °C", nOf5:"{n} z 5", would:"kúpiť znova", wouldNot:"znova nekupovať"},
  cs: {rating:"Hodnocení", none:"Bez hodnocení", applies:"Platí pro každou cívku {n}, i pro ty, které koupíte později.", more:"Podrobnosti a poznámka", color:"Stálost barvy", surface:"Kvalita povrchu", bed:"Přilnavost k podložce", strings:"Bez stringování", again:"Koupit ho znovu?", yes:"Ano", no:"Ne", note:"Poznámka", notePh:"např. tisknout na 215 °C", nOf5:"{n} z 5", would:"koupit znovu", wouldNot:"znovu nekupovat"},
  de: {rating:"Bewertung", none:"Nicht bewertet", applies:"Gilt für jede Spule von {n}, auch für später gekaufte.", more:"Details und Notiz", color:"Farbkonstanz", surface:"Oberflächenqualität", bed:"Betthaftung", strings:"Kein Stringing", again:"Wieder kaufen?", yes:"Ja", no:"Nein", note:"Notiz", notePh:"z. B. mit 215 °C drucken", nOf5:"{n} von 5", would:"wieder kaufen", wouldNot:"nicht wieder kaufen"},
  fr: {rating:"Évaluation", none:"Pas évalué", applies:"S'applique à toutes les bobines de {n}, y compris celles achetées plus tard.", more:"Détails et note", color:"Constance de la couleur", surface:"Qualité de surface", bed:"Adhérence au plateau", strings:"Pas de stringing", again:"Le racheter ?", yes:"Oui", no:"Non", note:"Note", notePh:"p. ex. imprimer à 215 °C", nOf5:"{n} sur 5", would:"à racheter", wouldNot:"à ne pas racheter"},
  pl: {rating:"Ocena", none:"Bez oceny", applies:"Dotyczy każdej szpuli {n}, także kupionych później.", more:"Szczegóły i notatka", color:"Powtarzalność koloru", surface:"Jakość powierzchni", bed:"Przyczepność do stołu", strings:"Brak nitkowania", again:"Kupić go ponownie?", yes:"Tak", no:"Nie", note:"Notatka", notePh:"np. drukować w 215 °C", nOf5:"{n} na 5", would:"kupić ponownie", wouldNot:"nie kupować ponownie"},
  ru: {rating:"Оценка", none:"Без оценки", applies:"Действует для всех катушек {n}, включая купленные позже.", more:"Подробности и заметка", color:"Стабильность цвета", surface:"Качество поверхности", bed:"Адгезия к столу", strings:"Без паутины", again:"Купить ещё раз?", yes:"Да", no:"Нет", note:"Заметка", notePh:"напр. печатать при 215 °C", nOf5:"{n} из 5", would:"куплю ещё", wouldNot:"больше не куплю"},
  es: {rating:"Valoración", none:"Sin valorar", applies:"Vale para todas las bobinas de {n}, también las que compres más adelante.", more:"Detalles y nota", color:"Uniformidad del color", surface:"Calidad de la superficie", bed:"Adherencia a la cama", strings:"Sin hilos", again:"¿Volverías a comprarlo?", yes:"Sí", no:"No", note:"Nota", notePh:"p. ej. imprimir a 215 °C", nOf5:"{n} de 5", would:"volvería a comprarlo", wouldNot:"no volvería a comprarlo"},
  zh: {rating:"评价", none:"未评价", applies:"适用于 {n} 的所有料盘，包括以后购买的。", more:"详细评分和备注", color:"颜色稳定性", surface:"表面质量", bed:"热床附着力", strings:"无拉丝", again:"还会再买吗？", yes:"会", no:"不会", note:"备注", notePh:"例如：用 215 °C 打印", nOf5:"{n} 分（满分 5 分）", would:"会回购", wouldNot:"不会回购"},
  ja: {rating:"評価", none:"未評価", applies:"{n} のすべてのスプールに適用されます。今後購入するものも含みます。", more:"詳細とメモ", color:"色の安定性", surface:"表面の品質", bed:"ベッドへの定着", strings:"糸引きの少なさ", again:"また買いますか？", yes:"はい", no:"いいえ", note:"メモ", notePh:"例：215 °C で印刷", nOf5:"5段階中{n}", would:"また買う", wouldNot:"もう買わない"},
  it: {rating:"Valutazione", none:"Non valutato", applies:"Vale per tutte le bobine di {n}, anche quelle comprate in futuro.", more:"Dettagli e nota", color:"Costanza del colore", surface:"Qualità della superficie", bed:"Adesione al piatto", strings:"Niente stringing", again:"Lo ricompreresti?", yes:"Sì", no:"No", note:"Nota", notePh:"ad es. stampare a 215 °C", nOf5:"{n} su 5", would:"da ricomprare", wouldNot:"da non ricomprare"},
  ro: {rating:"Evaluare", none:"Neevaluat", applies:"Se aplică tuturor bobinelor {n}, inclusiv celor cumpărate mai târziu.", more:"Detalii și notă", color:"Constanța culorii", surface:"Calitatea suprafeței", bed:"Aderența la pat", strings:"Fără fire (stringing)", again:"L-ați mai cumpăra?", yes:"Da", no:"Nu", note:"Notă", notePh:"de ex. imprimare la 215 °C", nOf5:"{n} din 5", would:"aș mai cumpăra", wouldNot:"nu aș mai cumpăra"},
  pt: {rating:"Avaliação", none:"Sem avaliação", applies:"Aplica-se a todas as bobinas de {n}, incluindo as que comprar mais tarde.", more:"Detalhes e nota", color:"Consistência da cor", surface:"Qualidade da superfície", bed:"Aderência à placa", strings:"Sem fiapos", again:"Voltaria a comprá-lo?", yes:"Sim", no:"Não", note:"Nota", notePh:"p. ex. imprimir a 215 °C", nOf5:"{n} de 5", would:"voltaria a comprar", wouldNot:"não voltaria a comprar"},
  "pt-BR": {rating:"Avaliação", none:"Sem avaliação", applies:"Vale para todos os carretéis de {n}, inclusive os que você comprar depois.", more:"Detalhes e observação", color:"Consistência da cor", surface:"Qualidade da superfície", bed:"Adesão à mesa", strings:"Sem fiapos", again:"Compraria de novo?", yes:"Sim", no:"Não", note:"Observação", notePh:"por ex. imprimir a 215 °C", nOf5:"{n} de 5", would:"compraria de novo", wouldNot:"não compraria de novo"},
  nl: {rating:"Beoordeling", none:"Niet beoordeeld", applies:"Geldt voor elke spoel {n}, ook voor spoelen die je later koopt.", more:"Details en notitie", color:"Kleurconsistentie", surface:"Oppervlaktekwaliteit", bed:"Hechting op het bed", strings:"Geen stringing", again:"Zou je het opnieuw kopen?", yes:"Ja", no:"Nee", note:"Notitie", notePh:"bijv. printen op 215 °C", nOf5:"{n} van 5", would:"opnieuw kopen", wouldNot:"niet meer kopen"},
  sv: {rating:"Betyg", none:"Inget betyg", applies:"Gäller alla spolar av {n}, även sådana du köper senare.", more:"Detaljer och anteckning", color:"Jämn färg", surface:"Ytkvalitet", bed:"Vidhäftning mot bädden", strings:"Ingen trådning", again:"Skulle du köpa det igen?", yes:"Ja", no:"Nej", note:"Anteckning", notePh:"t.ex. skriv ut på 215 °C", nOf5:"{n} av 5", would:"köper gärna igen", wouldNot:"köper inte igen"},
  da: {rating:"Bedømmelse", none:"Ikke bedømt", applies:"Gælder for alle spoler med {n}, også dem du køber senere.", more:"Detaljer og note", color:"Ensartet farve", surface:"Overfladekvalitet", bed:"Vedhæftning til pladen", strings:"Ingen tråde", again:"Ville du købe det igen?", yes:"Ja", no:"Nej", note:"Note", notePh:"f.eks. print ved 215 °C", nOf5:"{n} af 5", would:"køber gerne igen", wouldNot:"køber ikke igen"},
  nb: {rating:"Vurdering", none:"Ikke vurdert", applies:"Gjelder alle spoler med {n}, også dem du kjøper senere.", more:"Detaljer og notat", color:"Jevn farge", surface:"Overflatekvalitet", bed:"Heft til platen", strings:"Ingen tråder", again:"Ville du kjøpt det igjen?", yes:"Ja", no:"Nei", note:"Notat", notePh:"f.eks. skriv ut på 215 °C", nOf5:"{n} av 5", would:"kjøper gjerne igjen", wouldNot:"kjøper ikke igjen"},
  fi: {rating:"Arvio", none:"Ei arvioitu", applies:"Koskee jokaista tämän filamentin kelaa ({n}), myös myöhemmin ostettuja.", more:"Tarkemmat tiedot ja muistiinpano", color:"Värin tasalaatuisuus", surface:"Pinnan laatu", bed:"Tarttuvuus alustaan", strings:"Ei lankoja", again:"Ostaisitko uudelleen?", yes:"Kyllä", no:"Ei", note:"Muistiinpano", notePh:"esim. tulosta 215 °C:ssa", nOf5:"{n}/5", would:"ostaisin uudelleen", wouldNot:"en ostaisi uudelleen"},
  is: {rating:"Einkunn", none:"Engin einkunn", applies:"Gildir um öll kefli af {n}, líka þau sem þú kaupir síðar.", more:"Nánar og athugasemd", color:"Stöðugleiki litar", surface:"Gæði yfirborðs", bed:"Viðloðun við prentflötinn", strings:"Engir þræðir", again:"Myndirðu kaupa það aftur?", yes:"Já", no:"Nei", note:"Athugasemd", notePh:"t.d. prenta við 215 °C", nOf5:"{n} af 5", would:"myndi kaupa aftur", wouldNot:"myndi ekki kaupa aftur"},
  uk: {rating:"Оцінка", none:"Без оцінки", applies:"Діє для всіх котушок {n}, зокрема куплених пізніше.", more:"Подробиці та нотатка", color:"Стабільність кольору", surface:"Якість поверхні", bed:"Адгезія до столу", strings:"Без павутиння", again:"Купити ще раз?", yes:"Так", no:"Ні", note:"Нотатка", notePh:"напр. друкувати за 215 °C", nOf5:"{n} з 5", would:"куплю ще", wouldNot:"більше не куплю"},
  hu: {rating:"Értékelés", none:"Nincs értékelve", applies:"A(z) {n} minden orsójára érvényes, a később vásároltakra is.", more:"Részletek és megjegyzés", color:"Színállandóság", surface:"Felületminőség", bed:"Tapadás az asztalhoz", strings:"Nincs szálazás", again:"Megvenné újra?", yes:"Igen", no:"Nem", note:"Megjegyzés", notePh:"pl. nyomtatás 215 °C-on", nOf5:"5-ből {n}", would:"újra megvenném", wouldNot:"nem venném meg újra"},
  ko: {rating:"평가", none:"평가 없음", applies:"{n}의 모든 스풀에 적용되며, 나중에 구입하는 스풀도 포함됩니다.", more:"세부 평가 및 메모", color:"색상 균일성", surface:"표면 품질", bed:"베드 접착력", strings:"스트링 없음", again:"다시 구매하시겠어요?", yes:"예", no:"아니요", note:"메모", notePh:"예: 215 °C로 출력", nOf5:"5점 중 {n}점", would:"재구매 의사 있음", wouldNot:"재구매 의사 없음"},
  "zh-Hant": {rating:"評價", none:"尚未評價", applies:"適用於 {n} 的所有料盤，包括日後購買的。", more:"詳細評分與備註", color:"顏色穩定性", surface:"表面品質", bed:"熱床附著力", strings:"無拉絲", again:"還會再買嗎？", yes:"會", no:"不會", note:"備註", notePh:"例如：用 215 °C 列印", nOf5:"{n} 分（滿分 5 分）", would:"會回購", wouldNot:"不會回購"},
  tr: {rating:"Değerlendirme", none:"Değerlendirilmedi", applies:"Sonradan alacaklarınız dahil tüm {n} makaraları için geçerlidir.", more:"Ayrıntılar ve not", color:"Renk tutarlılığı", surface:"Yüzey kalitesi", bed:"Tablaya yapışma", strings:"İplenme yok", again:"Tekrar alır mıydınız?", yes:"Evet", no:"Hayır", note:"Not", notePh:"ör. 215 °C'de bas", nOf5:"5 üzerinden {n}", would:"tekrar alırım", wouldNot:"tekrar almam"},
  hr: {rating:"Ocjena", none:"Nije ocijenjeno", applies:"Vrijedi za svaki kolut {n}, i za one koje kupite kasnije.", more:"Pojedinosti i bilješka", color:"Ujednačenost boje", surface:"Kvaliteta površine", bed:"Prianjanje na podlogu", strings:"Bez končanja", again:"Kupiti ga ponovno?", yes:"Da", no:"Ne", note:"Bilješka", notePh:"npr. ispis na 215 °C", nOf5:"{n} od 5", would:"kupiti ponovno", wouldNot:"ne kupovati ponovno"},
  sl: {rating:"Ocena", none:"Brez ocene", applies:"Velja za vsako tuljavo {n}, tudi za tiste, ki jih kupite pozneje.", more:"Podrobnosti in opomba", color:"Enakomernost barve", surface:"Kakovost površine", bed:"Oprijem na ploščo", strings:"Brez nitk", again:"Bi ga kupili znova?", yes:"Da", no:"Ne", note:"Opomba", notePh:"npr. tiskati pri 215 °C", nOf5:"{n} od 5", would:"kupiti znova", wouldNot:"ne kupiti znova"},
  sr: {rating:"Оцена", none:"Без оцене", applies:"Важи за сваки калем {n}, и за оне које купите касније.", more:"Детаљи и белешка", color:"Уједначеност боје", surface:"Квалитет површине", bed:"Пријањање за подлогу", strings:"Без нити", again:"Купити га поново?", yes:"Да", no:"Не", note:"Белешка", notePh:"нпр. штампати на 215 °C", nOf5:"{n} од 5", would:"купити поново", wouldNot:"не куповати поново"},
  "sr-Latn": {rating:"Ocena", none:"Bez ocene", applies:"Važi za svaki kalem {n}, i za one koje kupite kasnije.", more:"Detalji i beleška", color:"Ujednačenost boje", surface:"Kvalitet površine", bed:"Prijanjanje za podlogu", strings:"Bez niti", again:"Kupiti ga ponovo?", yes:"Da", no:"Ne", note:"Beleška", notePh:"npr. štampati na 215 °C", nOf5:"{n} od 5", would:"kupiti ponovo", wouldNot:"ne kupovati ponovo"},
  bg: {rating:"Оценка", none:"Без оценка", applies:"Важи за всяка макара {n}, включително купените по-късно.", more:"Подробности и бележка", color:"Постоянство на цвета", surface:"Качество на повърхността", bed:"Адхезия към платформата", strings:"Без нишки", again:"Бихте ли го купили отново?", yes:"Да", no:"Не", note:"Бележка", notePh:"напр. печат на 215 °C", nOf5:"{n} от 5", would:"ще купя пак", wouldNot:"няма да купя пак"},
  el: {rating:"Αξιολόγηση", none:"Χωρίς αξιολόγηση", applies:"Ισχύει για κάθε καρούλι {n}, και για όσα αγοράσετε αργότερα.", more:"Λεπτομέρειες και σημείωση", color:"Σταθερότητα χρώματος", surface:"Ποιότητα επιφάνειας", bed:"Πρόσφυση στην πλάκα", strings:"Χωρίς τριχίδια", again:"Θα το αγοράζατε ξανά;", yes:"Ναι", no:"Όχι", note:"Σημείωση", notePh:"π.χ. εκτύπωση στους 215 °C", nOf5:"{n} από 5", would:"θα το ξαναέπαιρνα", wouldNot:"δεν θα το ξαναέπαιρνα"},
  lt: {rating:"Įvertinimas", none:"Neįvertinta", applies:"Galioja visoms {n} ritėms, taip pat ir įsigytoms vėliau.", more:"Išsamiau ir pastaba", color:"Spalvos pastovumas", surface:"Paviršiaus kokybė", bed:"Sukibimas su pagrindu", strings:"Be siūlų", again:"Ar pirktumėte vėl?", yes:"Taip", no:"Ne", note:"Pastaba", notePh:"pvz., spausdinti 215 °C temperatūroje", nOf5:"{n} iš 5", would:"pirkčiau vėl", wouldNot:"nebepirkčiau"},
  lv: {rating:"Vērtējums", none:"Nav novērtēts", applies:"Attiecas uz visām {n} spolēm, arī vēlāk pirktajām.", more:"Sīkāk un piezīme", color:"Krāsas vienmērīgums", surface:"Virsmas kvalitāte", bed:"Saķere ar pamatni", strings:"Bez diedziņiem", again:"Vai pirktu vēlreiz?", yes:"Jā", no:"Nē", note:"Piezīme", notePh:"piem., drukāt 215 °C", nOf5:"{n} no 5", would:"pirktu vēlreiz", wouldNot:"vairs nepirktu"},
  et: {rating:"Hinnang", none:"Hindamata", applies:"Kehtib kõigile {n} poolidele, ka hiljem ostetutele.", more:"Üksikasjad ja märkus", color:"Värvi ühtlus", surface:"Pinna kvaliteet", bed:"Nakkumine alusega", strings:"Ei tõmba niite", again:"Kas ostaksid uuesti?", yes:"Jah", no:"Ei", note:"Märkus", notePh:"nt prindi 215 °C juures", nOf5:"{n} 5-st", would:"ostaksin uuesti", wouldNot:"uuesti ei ostaks"},
  ca: {rating:"Valoració", none:"Sense valorar", applies:"S'aplica a totes les bobines de {n}, també les que compris més endavant.", more:"Detalls i nota", color:"Uniformitat del color", surface:"Qualitat de la superfície", bed:"Adherència al llit", strings:"Sense fils", again:"El tornaries a comprar?", yes:"Sí", no:"No", note:"Nota", notePh:"p. ex. imprimir a 215 °C", nOf5:"{n} de 5", would:"el tornaria a comprar", wouldNot:"no el tornaria a comprar"},
  vi: {rating:"Đánh giá", none:"Chưa đánh giá", applies:"Áp dụng cho mọi cuộn {n}, kể cả cuộn bạn mua sau này.", more:"Chi tiết và ghi chú", color:"Độ ổn định màu", surface:"Chất lượng bề mặt", bed:"Độ bám bàn in", strings:"Không kéo tơ", again:"Bạn có mua lại không?", yes:"Có", no:"Không", note:"Ghi chú", notePh:"ví dụ: in ở 215 °C", nOf5:"{n} trên 5", would:"sẽ mua lại", wouldNot:"sẽ không mua lại"},
  id: {rating:"Penilaian", none:"Belum dinilai", applies:"Berlaku untuk setiap spool {n}, termasuk yang Anda beli nanti.", more:"Rincian dan catatan", color:"Konsistensi warna", surface:"Kualitas permukaan", bed:"Daya rekat ke bed", strings:"Tanpa stringing", again:"Mau membelinya lagi?", yes:"Ya", no:"Tidak", note:"Catatan", notePh:"mis. cetak pada 215 °C", nOf5:"{n} dari 5", would:"akan beli lagi", wouldNot:"tidak akan beli lagi"},
  th: {rating:"คะแนน", none:"ยังไม่ได้ให้คะแนน", applies:"ใช้กับทุกม้วนของ {n} รวมถึงม้วนที่ซื้อภายหลัง", more:"รายละเอียดและบันทึก", color:"ความสม่ำเสมอของสี", surface:"คุณภาพพื้นผิว", bed:"การยึดเกาะฐานพิมพ์", strings:"ไม่ยืดเป็นใย", again:"จะซื้ออีกไหม", yes:"ซื้อ", no:"ไม่ซื้อ", note:"บันทึก", notePh:"เช่น พิมพ์ที่ 215 °C", nOf5:"{n} จาก 5", would:"จะซื้ออีก", wouldNot:"จะไม่ซื้ออีก"},
};
const RC = {};
const rateText = lang => { const k = langKey(RATE_L, lang); return RC[k] ||= {...RATE_L.en, ...RATE_L[k]}; };
const RATE_PARTS = ["color", "surface", "bed", "strings"];
const starsText = n => "★".repeat(n || 0) + "☆".repeat(5 - (n || 0));
// "★ 4", "" without stars
const rateChip = (spool, lang) => { const n = spool?.rating?.stars; if (!n) return "";
  const rt = rateText(lang), label = esc(`${rt.rating}: ${fmt(rt.nOf5, {n})}`);
  return `<span class="rchip" role="img" aria-label="${label}" title="${label}"><i>★</i> ${n}</span>`; };
// the filament a rating belongs to, as in the backend (logic.rating_key): brand, type and colour
const rateNorm = v => String(v ?? "").normalize("NFD").replace(/\p{M}/gu, "").toUpperCase().replace(/\|/g, " ").split(/\s+/).filter(Boolean).join(" ");
const rateKey = s => [s.brand, FilamentOrganiserCard.prototype.typeName(s), rateNorm(s.color_name) || `${s.color || ""} ${s.colors || ""}`].map(rateNorm).join("|");
// the block of the spool dialog; bindRate() fills in the values
function rateHtml(spool, lang) {
  const rt = rateText(lang), r = spool.rating || {};
  const stars = (f, label) => `<div class="rstars" role="group" data-f="${f}" aria-label="${esc(label)}">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-v="${n}" aria-label="${esc(fmt(rt.nOf5, {n}))}" aria-pressed="false">☆</button>`).join("")}</div>`;
  const name = [spool.brand, FilamentOrganiserCard.prototype.typeName(spool), spool.color_name].filter(Boolean).join(" ");
  const open = RATE_PARTS.some(f => r[f]) || r.again != null || r.note;
  return `<div class="rate"><h4>${esc(rt.rating)}</h4>${stars("stars", rt.rating)}
    <p class="muted rapp">${esc(fmt(rt.applies, {n: name}))}</p>
    <details ${open ? "open" : ""}><summary>${esc(rt.more)}</summary>
      ${RATE_PARTS.map(f => `<div class="rrow"><span>${esc(rt[f])}</span>${stars(f, rt[f])}</div>`).join("")}
      <div class="rrow"><span>${esc(rt.again)}</span><div class="ryn" role="group" data-f="again" aria-label="${esc(rt.again)}"><button type="button" data-v="1" aria-pressed="false">${esc(rt.yes)}</button><button type="button" data-v="0" aria-pressed="false">${esc(rt.no)}</button></div></div>
      <label class="rnote">${esc(rt.note)}<textarea rows="2" maxlength="500" placeholder="${esc(rt.notePh)}"></textarea></label>
    </details></div>`;
}
// Saves at once and repaints in place. Unanswered changes are kept per filament in card._rates, so a dialog opened
// again meanwhile shows them; only the newest answer counts, whatever order the answers arrive in.
function bindRate(root, spool, card) {
  const box = root.querySelector(".rate"); if (!box) return;
  const key = rateKey(spool), all = card._rates ||= new Map();
  const fresh = () => ({base: (card.spool(spool.id) || spool).rating || {}, pend: {}, seq: 0, seen: 0, open: 0});
  const value = () => { const st = all.get(key) || fresh(), r = {...st.base}; for (const f in st.pend) r[f] = st.pend[f].v; return r; };
  const paint = (k, err) => {
    if (k !== key) return;
    const r = value();
    box.querySelectorAll("[data-f]").forEach(g => g.querySelectorAll("button").forEach(b => {
      const f = g.dataset.f, v = +b.dataset.v;
      if (f === "again") return b.setAttribute("aria-pressed", r.again === !!v);
      const on = v <= (r[f] || 0);
      b.classList.toggle("on", on); b.textContent = on ? "★" : "☆"; b.setAttribute("aria-pressed", v === r[f]);
    }));
    if (err == null) return;
    box.querySelector(".err")?.remove();
    if (err) box.insertAdjacentHTML("beforeend", `<div class="err" role="alert">${esc(err)}</div>`);
  };
  const send = async (f, v) => {
    let st = all.get(key); if (!st) all.set(key, st = fresh());
    const seq = ++st.seq; st.open++; st.pend[f] = {v, seq};
    card._ratePaint(key, "");
    const res = await card.call("rate_filament", {spool: spool.id, [f]: v}, true), err = res ? null : card._err;
    st.open--;
    if (res && seq > st.seen) {
      st.seen = seq; st.base = res === true ? {...st.base, [f]: v} : res.rating || {};
      // the next snapshot brings the same; until then every spool of the filament has it here
      for (const s of card._data?.spools || []) if (rateKey(s) === key) s.rating = Object.keys(st.base).length ? {...st.base} : null;
    }
    if (st.pend[f]?.seq === seq) delete st.pend[f];
    if (!st.open) all.delete(key);
    card._ratePaint(key, err);
    if (!card._dlg) card.render();
    return !!res;
  };
  box.querySelectorAll("[data-f] button").forEach(b => b.onclick = () => {
    const f = b.parentElement.dataset.f, v = f === "again" ? b.dataset.v === "1" : +b.dataset.v;
    b.focus();   // Safari does not focus a clicked button
    send(f, value()[f] !== v ? v : f === "again" ? null : 0);
  });
  // the note: a moment after the last key, on leaving the field and when the dialog goes away; only what was typed
  const note = box.querySelector("textarea"); let timer = 0, typed = false;
  note.value = value().note || "";
  const flush = () => {
    clearTimeout(timer);
    if (!typed) return;
    typed = false;
    const v = note.value.trim();
    if (v !== (value().note || "")) send("note", v).then(ok => { if (!ok) typed = true; });   // tried again on the next occasion
  };
  note.oninput = () => { typed = true; clearTimeout(timer); timer = setTimeout(flush, 700); };
  note.onchange = flush;
  card._rateFlush = flush; card._ratePaint = paint;
  paint(key);
}
const RATE_CSS = `
  .rate{margin:0 0 14px;padding-top:10px;border-top:1px solid var(--divider-color)}
  .rate h4{margin:0;font-size:14px;font-weight:600}
  .rate .rapp{margin:0 0 4px;font-size:12px;overflow-wrap:anywhere}
  .rstars{display:flex;flex:none}
  .rstars button{width:44px;height:44px;flex:none;padding:0;border:0;border-radius:8px;background:none;color:var(--secondary-text-color);font:inherit;font-size:30px;line-height:1;cursor:pointer}
  .rrow .rstars button{width:36px;height:36px;font-size:23px}
  .rstars button.on,.rchip i,.rhs{color:#e8960c}
  .rate summary{cursor:pointer;padding:9px 0;font-size:14px;font-weight:500}
  .rrow{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0 10px;min-height:40px;margin-bottom:4px}
  .rrow>span{flex:1 1 120px;min-width:0;font-size:13px;overflow-wrap:anywhere}
  .ryn{display:flex;gap:6px}
  .ryn button{min-width:56px;min-height:36px;padding:4px 14px;border:1px solid var(--divider-color);border-radius:18px;background:none;color:inherit;font:inherit;font-size:13px;cursor:pointer}
  .ryn button[aria-pressed=true]{background:var(--primary-text-color);border-color:var(--primary-text-color);color:var(--card-background-color)}
  .rate button:focus-visible,.rate summary:focus-visible{outline:2px solid var(--bfo-accent);outline-offset:-2px}
  .rnote{display:flex;flex-direction:column;gap:4px;margin-top:4px;font-size:13px}
  .rnote textarea{resize:vertical}
  .rate .err{margin:8px 0 0}
  .dlg h3:focus{outline:none}
  .sp-item{position:relative}
  .sp-item>.rchip{position:absolute;top:2px;left:2px;padding:1px 5px;border-radius:9px;background:var(--card-background-color);box-shadow:0 0 0 1px var(--divider-color);font-size:11px;font-weight:600;line-height:14px;white-space:nowrap;pointer-events:none}
  .rchip{white-space:nowrap}.rchip i{font-style:normal}
  .rhs{letter-spacing:1px;white-space:nowrap}`;

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : null; };
const g0 = v => `${Math.round(num(v) || 0).toLocaleString().replace(/,/g, " ")} g`;
const hex = v => /^#[0-9a-f]{6}/i.test(v || "") ? v.slice(0, 7) : "#888888";
const GENERIC_TARE = 200;
const HIST_SHORT = 5, HIST_MIN = 260, LOW_SHORT = 4, GAL_SHORT = 24, SNAP_PRINTS = 50;   // SNAP_PRINTS: prints in the snapshot
// colour groups of the shelf, from the spool colour (the same limits as the colour names of spools from the AMS)
const CG = ["white","grey","black","beige","brown","red","orange","yellow","green","turquoise","blue","purple","pink"];
const CG_SWATCH = {white:"#f4f4f4", grey:"#9a9a9a", black:"#161616", beige:"#dfc6a4", brown:"#7b4a2a", red:"#d93636", orange:"#f07a1a", yellow:"#f2cf1d", green:"#2fa84f", turquoise:"#1fb5ad", blue:"#2d6fd6", purple:"#8448c9", pink:"#e66aa6"};
// filament colour from a camera picture: the pixels in the centre circle, without the brightest and darkest
// 15 % (reflections, shadows), averaged in linear light; gains from a white paper correct the white balance
const CAM_WHITE = 235;
function camSample(data, w, h, gains) {
  const r0 = Math.min(w, h) * 0.18, cx = w / 2, cy = h / 2, px = [];
  const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  for (let y = Math.max(0, Math.floor(cy - r0)); y < Math.min(h, cy + r0); y++)
    for (let x = Math.max(0, Math.floor(cx - r0)); x < Math.min(w, cx + r0); x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 > r0 * r0) continue;
      const i = (y * w + x) * 4, c = [0, 1, 2].map(k => Math.min(255, data[i + k] * ((gains && gains[k]) || 1)));
      px.push([0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], c]);
    }
  if (!px.length) return null;
  px.sort((a, b) => a[0] - b[0]);
  const cut = Math.floor(px.length * 0.15), keep = px.slice(cut, px.length - cut || undefined), sum = [0, 0, 0];
  for (const [, c] of keep) for (let k = 0; k < 3; k++) sum[k] += lin(c[k]);
  const out = sum.map(v => { const l = v / keep.length, g = l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055; return Math.round(Math.max(0, Math.min(1, g)) * 255); });
  return "#" + out.map(v => v.toString(16).padStart(2, "0")).join("");
}
function camGains(white) {
  const x = hex(white), c = [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16) || 1);
  return c.map(v => Math.max(0.5, Math.min(3, CAM_WHITE / v)));
}

function colorGroup(c) {
  const x = hex(c), r = parseInt(x.slice(1, 3), 16), g = parseInt(x.slice(3, 5), 16), b = parseInt(x.slice(5, 7), 16);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 510, s = mx === mn ? 0 : (mx - mn) / (255 - Math.abs(mx + mn - 255));
  if (l > 0.9) return "white";
  if (l < 0.12) return "black";
  if (s < 0.15) return "grey";
  const d = mx - mn, h = ((mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360;
  if (h >= 10 && h < 50 && l > 0.65 && s < 0.75) return "beige";
  if (h >= 10 && h < 50 && (l < 0.45 || (s < 0.5 && l < 0.65))) return "brown";
  return [[15, "red"], [40, "orange"], [65, "yellow"], [160, "green"], [200, "turquoise"], [255, "blue"], [290, "purple"], [335, "pink"], [360, "red"]].find(([lim]) => h < lim)[1];
}
const CSV_COLS = ["code","brand","material","product","finish","color_name","color","colors","net_g","remaining_g","tare_g","price","location","low_g","note","empty","archived","slot"];
const CSV_NUM = ["net_g","remaining_g","tare_g","price","low_g"];
function csvParse(text) {
  text = String(text || "").replace(/^\uFEFF/, "");
  const first = text.split(/\r?\n/, 1)[0] || "";
  const sep = [";", "\t", ","].map(c => [c, first.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  const head = (rows.shift() || []).map(h => h.trim().toLowerCase().replace(/\s+/g, "_"));
  return rows.filter(r => r.some(c => c.trim() !== "")).map(r => {
    const o = {};
    head.forEach((h, i) => {
      const v = (r[i] ?? "").trim();
      if (!h || v === "" || h === "slot") return;
      o[h] = CSV_NUM.includes(h) ? (num(v.replace(/\s/g, "").replace(",", ".")) ?? v) : v;
    });
    return o;
  });
}
const autoAbbr = name => {
  const w = String(name || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().match(/[A-Z0-9]+/g) || [];
  return !w.length ? "" : w.length === 1 ? w[0].slice(0, 3) : w.map(x => x[0]).join("").slice(0, 3);
};
// QR codes for spool labels: qrcode-generator by Kazuhiko Arase (MIT), served next to this card
const QR_URL = new URL("./qrcode.js", import.meta.url).href;
let qrLoad = null;
function qrSvg(text) {
  qrLoad = qrLoad || new Promise((res, rej) => {
    if (window.qrcode) return res();
    const sc = document.createElement("script"); sc.src = QR_URL; sc.onload = res; sc.onerror = () => { qrLoad = null; rej(new Error("qr")); };
    document.head.appendChild(sc);
  });
  return qrLoad.then(() => { const q = window.qrcode(0, "M"); q.addData(text); q.make(); return q.createSvgTag({cellSize: 4, margin: 2, scalable: true}); });
}
const tagOf = s => `bfo-${s.id}`;
const tagUrl = s => `https://www.home-assistant.io/tag/${tagOf(s)}`;
// print html in a hidden frame
function printHtml(css, body) {
  const f = document.createElement("iframe"); f.style.cssText = "position:fixed;width:0;height:0;border:0;right:0;bottom:0";
  document.body.appendChild(f);
  const d = f.contentDocument;
  d.open(); d.write(`<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${body}</body></html>`); d.close();
  setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 1000); }, 300);
}
const LABEL_CSS = `body{margin:0;font-family:sans-serif;color:#111}.qrlabel{display:flex;gap:3mm;align-items:center;box-sizing:border-box;overflow:hidden}.qr{width:24mm;height:24mm;flex:none}.qr svg{width:100%;height:100%;display:block}
  .mono{font-family:monospace;font-size:12pt;white-space:nowrap}.muted{color:#555;font-size:8pt}.qrtxt div{font-size:9pt;line-height:1.25}.sw{display:inline-block;width:3mm;height:3mm;border-radius:50%;border:.2mm solid #999;vertical-align:-.3mm;margin-right:1mm;-webkit-print-color-adjust:exact;print-color-adjust:exact}`;
const stackKey = x => [String(x.brand || "").trim().toLowerCase(), String(x.material || "").toLowerCase(), String(x.product || "").trim().toLowerCase(), x.finish || "", hex(x.color), String(x.colors || "").toLowerCase(), String(x.color_name || "").trim().toLowerCase()].join("|");
const PRINTER_SVCS = ["add_spool", "update_spool", "assign_slot", "add_spool_from_slot", "revert_print", "edit_print",
  "set_plate", "set_ams_humidity", "save_maintenance", "maintenance_done", "remove_maintenance"];
// brings the node `a` up to `b` without replacing it: what has the focus `at` and can be typed in or is open stays as it is
const morph = (a, b, at) => {
  if (a === at && (a.tagName === "SELECT" || a.type === "text" || a.type === "number")) return;
  if (a.nodeName !== b.nodeName) return a.replaceWith(b);
  if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; }
  if (a.nodeType !== 1) return;
  for (const {name} of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  for (const {name, value} of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  const x = [...a.childNodes], y = [...b.childNodes];
  x.slice(y.length).forEach(n => n.remove());
  y.forEach((n, i) => x[i] ? morph(x[i], n, at) : a.append(n));
  if (a.tagName === "INPUT") { if (a.type === "radio") a.checked = a.hasAttribute("checked"); else a.value = a.getAttribute("value") ?? ""; }
  else if (a.tagName === "SELECT") a.value = ([...a.options].find(o => o.hasAttribute("selected")) || a.options[0])?.value ?? "";
};
const extName = (t, slot) => t.ext + (slot === "ext2" ? " 2" : "");
const fmt = (s, o) => String(s).replace(/\{(\w+)\}/g, (_, k) => o[k] ?? "");

// statistics helpers: records of months and days (missing numbers count as 0, missing "ok" as prints - failed - cancelled)
const pad2 = n => String(n).padStart(2, "0");
const dKey = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const dParse = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
const mondayOf = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; };
const weekRange = k => { const a = dParse(k); return [a.getTime(), new Date(a.getFullYear(), a.getMonth(), a.getDate() + 7).getTime()]; };
const sNorm = r => { r = r || {}; const n = k => num(r[k]) || 0, pr = n("prints"), f = n("failed"), c = n("cancelled");
  return {g: n("grams"), pr, cost: n("cost"), mat: n("material"), en: n("energy"), f, c, ok: r.ok != null ? n("ok") : Math.max(0, pr - f - c), wg: n("waste_g"), wc: n("waste_cost")}; };
const sAdd = (a, b) => { for (const k in b) a[k] += b[k]; return a; };
// [key, record] pairs of a printer inside one period: week = its 7 days, month, year or all = months
const statKeys = (p, mode, key) => {
  if (mode === "week") { const a = dParse(key); return Array.from({length: 7}, (_, i) => dKey(new Date(a.getFullYear(), a.getMonth(), a.getDate() + i))).filter(k => p.days?.[k]).map(k => [k, p.days[k]]); }
  return Object.entries(p.months || {}).filter(([k]) => mode === "all" || k === key || (mode === "year" && k.startsWith(key + "-")));
};
const matBase = m => String(m || "").toUpperCase().split(/[\s+-]/)[0];
// base materials in the order of MATERIALS (PLA, PETG, …), unknown ones alphabetically at the end
const matRank = b => { const i = MATERIALS.findIndex(m => matBase(m) === b); return i < 0 ? MATERIALS.length : i; };
const byMaterial = (a, b) => matRank(a) - matRank(b) || a.localeCompare(b);
const codeKey = v => String(v || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const isActive = s => !s.archived && !s.empty;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const daysSince = day => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(day || ""); if (!m) return null; const a = new Date(+m[1], m[2] - 1, +m[3]), b = new Date(); b.setHours(0, 0, 0, 0); return Math.round((b - a) / 864e5); };
// card options progress_color and active_spool_color: a colour from YAML goes into a style attribute, so only plain colour syntax passes
const cssColor = v => { const x = String(v ?? "").trim(); return x && x.length < 80 && /^[#\w\s(),.%-]+$/.test(x) ? x : ""; };
const hex6 = v => { const x = String(v ?? "").trim(); return /^#[0-9a-f]{6}$/i.test(x) ? x.toLowerCase() : /^#[0-9a-f]{3}$/i.test(x) ? "#" + [...x.slice(1)].map(c => c + c).join("").toLowerCase() : ""; };
const rgbOf = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const toHex = c => "#" + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
// thresholds sorted by value; a plain list or {thresholds: [...]} both work
function progSteps(cfg) {
  const list = Array.isArray(cfg) ? cfg : Array.isArray(cfg?.thresholds) ? cfg.thresholds : [];
  return list.map(x => ({value: Number(x?.value), color: cssColor(x?.color)})).filter(x => Number.isFinite(x.value) && x.color).sort((a, b) => a.value - b.value);
}
// colour of the print progress for p %: "" keeps the accent colour
function progressColor(cfg, p) {
  if (cfg == null || cfg === "") return "";
  if (typeof cfg === "string") return cssColor(cfg);
  const mode = cfg.mode || (cfg.thresholds || Array.isArray(cfg) ? "thresholds" : "fixed");
  if (mode === "fixed") return cssColor(cfg.color);
  const st = progSteps(cfg);
  if (!st.length) return "";
  let i = 0;
  while (i + 1 < st.length && p >= st[i + 1].value) i++;
  if (p < st[0].value) return st[0].color;
  const a = st[i], b = st[i + 1];
  if (!cfg.interpolate || !b) return a.color;
  const ha = hex6(a.color), hb = hex6(b.color);
  if (!ha || !hb || b.value <= a.value) return a.color;
  const f = Math.max(0, Math.min(1, (p - a.value) / (b.value - a.value))), ca = rgbOf(ha), cb = rgbOf(hb);
  return toHex(ca.map((v, k) => v + (cb[k] - v) * f));
}
// frame of the printing spool: "" = accent, "filament" = the spool colour with an outline when it is very light or very dark
function activeFrame(cfg, color) {
  const v = String(cfg ?? "").trim();
  if (!v || v === "accent" || v === "default") return "";
  if (v.toLowerCase() === "filament") {
    const h = hex6(color);
    if (!h) return "";
    const [r, g, b] = rgbOf(h), y = (r * 299 + g * 587 + b * 114) / 1000;
    return `--bfo-on:${h};--bfo-on-ring:${y > 200 ? "rgba(0,0,0,.45)" : y < 45 ? "rgba(255,255,255,.5)" : "transparent"}`;
  }
  const c = cssColor(v);
  return c ? `--bfo-on:${c}` : "";
}

// material and finish from the first letters of a code (A = PLA, G = PETG, AP = PLA+, AM = PLA matte, …)
function fromCode(code, mats) {
  const head = String(code || "").toUpperCase().split("-")[0];
  const known = (mats || []).filter(m => m.prefix && m.prefix === head).sort((a, b) => (b.group === "own") - (a.group === "own"))[0];
  if (known) return {material: known.name, finish: ""};
  const c = codeKey(code), base = {A:"PLA", G:"PETG", B:"ABS", S:"ASA", T:"TPU", N:"PA", C:"PC", V:"PVA", E:"PET", L:"PCTG", Q:"PPA", F:"PPS", Y:"PP", M:"POM", K:"PEEK", J:"PEKK", I:"PEI", H:"HIPS", O:"BVOH"}[c[0]] || "PLA";
  const v = head.length > 1 ? head[1] : "";
  const out = {material: base, finish: ""};
  if (v === "P") out.material = base + "+";
  else if (v === "K") out.material = base + "-CF";
  else if (v === "H") out.material = base + " HF";
  else {
    const fin = {S:"silk", M:"matte", W:"wood", R:"marble", G:"galaxy", D:"rainbow", N:"neon", C:"clear"}[v];
    if (fin) { out.finish = fin; const m = {silk:"PLA Silk", matte:"PLA Matte", wood:"PLA Wood", marble:"PLA Marble"}[fin]; if (m && base === "PLA") out.material = m; }
  }
  if (!MATERIALS.includes(out.material)) out.material = base;
  return out;
}

// Spool pictures (spool-*.webp next to this file): a transparent spool and on it the winding, a neutral shading
// tinted with the filament colour. Edge view: 10 fill levels, face view: 16; one small picture per level (never one large
// atlas, iOS reloads the page), its upper half the shading and its lower half the highlights.
const ASSET = n => new URL(`./${n}.webp${new URL(import.meta.url).search}`, import.meta.url).href;
// for a custom property in a style attribute: single quotes, as the attribute has the double ones
const imURL = n => `url('${ASSET(n).replace(/'/g, "%27")}')`;
const svgURI = s => `url('data:image/svg+xml,${encodeURIComponent(s).replace(/'/g, "%27")}')`;
// stitched noise tile: speckles and veins of a finish
const noise = (freq, matrix) => svgURI(`<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='${freq}' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='${matrix}'/></filter><rect width='120' height='120' filter='url(#n)'/></svg>`);
const TEX = {
  matte: noise(".8", "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1.2 -.5"),
  silk: "repeating-linear-gradient(104deg, rgba(255,255,255,0) 0 5%, rgba(255,255,255,.55) 9%, rgba(0,0,0,.22) 14%, rgba(255,255,255,0) 19%)",
  wood: noise(".02 .35", "0 0 0 0 .2  0 0 0 0 .1  0 0 0 0 .04  0 0 0 3 -1.35"),
  marble: noise(".05", "0 0 0 0 .3  0 0 0 0 .3  0 0 0 0 .32  0 0 0 7 -3.7"),
  stone: noise(".55", "0 0 0 0 .16  0 0 0 0 .14  0 0 0 0 .12  0 0 0 9 -4.9"),
  galaxy: noise(".9", "0 0 0 0 .85  0 0 0 0 .9  0 0 0 0 1  0 0 0 16 -11.6"),
  rainbow: "linear-gradient(100deg, #ff3b30, #ff9500 20%, #ffcc00 35%, #34c759 52%, #0a84ff 68%, #5e5ce6 82%, #bf5af2)",
};
const MAT_FINISH = {"PLA WOOD": "wood", "PLA MARBLE": "marble", "PLA SILK": "silk", "PLA MATTE": "matte", "PLA STONE": "stone", "PLA GALAXY": "galaxy", "PLA GRADIENT": "gradient", "PLA SILK DUAL": "dual", "PLA SILK TRI": "tri"};
const MULTI = {dual: 2, tri: 3, gradient: 3};
const EDGE_LEVELS = [.03, .08, .15, .25, .37, .5, .65, .8, .92, 1];
const GLOSS = {matte: .1, wood: .12, marble: .15, stone: .12, silk: 1, dual: .9, tri: .9, clear: .9};
// all colours of a spool: the main colour, then the extra ones of dual, tri-colour and gradient filament
function spoolColors(s, fin) {
  const extra = String(s?.colors || "").split(",").map(x => x.trim()).filter(x => /^#?[0-9a-f]{6}$/i.test(x)).map(hex);
  return [hex(s?.color), ...extra].slice(0, MULTI[fin] || 1);
}
// near black filament is lifted a little, so the winding keeps its shape
const lifted = c => { const [r, g, b] = rgbOf(c), y = (r * 299 + g * 587 + b * 114) / 1000; return y < 44 ? toHex([r, g, b].map(v => v + 44 - y)) : c; };
// colour of the glow behind a spool: black, white and grey glow grey
const glowOf = c => { const x = rgbOf(c); return Math.max(...x) - Math.min(...x) < 32 ? "#8c8c8c" : c; };
// dual and tri colour lie side by side along the strand, a gradient changes along its length
function multiTex(cs, fin, face) {
  const n = cs.length;
  if (fin === "gradient") return face ? `radial-gradient(circle at 42% 50%, ${cs.map((c, i) => `${c} ${14 + i * 24 / (n - 1)}%`).join(",")})`
    : `linear-gradient(100deg, ${cs.map((c, i) => `${c} ${34 + i * 32 / (n - 1)}%`).join(",")})`;
  if (face) return `repeating-radial-gradient(circle at 42% 50%, ${cs.map((c, i) => `${c} ${i * 1.6}% ${(i + 1) * 1.6}%`).join(",")})`;
  return `repeating-linear-gradient(90deg, ${cs.map((c, i) => `${c} ${i * 3}% ${(i + 1) * 3}%`).join(",")})`;
}
const finishOf = (s, opts = {}) => s ? (opts.finish || s.finish || MAT_FINISH[String(s.material || "").toUpperCase()] || "") : "";

// one spool, `size` = its width (px or a CSS length): the winding shrinks with the remaining grams (opts.g overrides them);
// opts.face shows it from the front; an unknown spool in the AMS (opts.ams) is a faint full winding in the reported colour
function reel(s, size = 96, opts = {}) {
  const pct = s ? Math.max(0, Math.min(1, (num(opts.g ?? s.remaining_g) || 0) / (num(s.net_g) || 1000))) : (opts.ams ? 1 : 0);
  let fin = finishOf(s, opts);
  const cs = s ? spoolColors(s, fin) : (opts.ams ? [hex(opts.ams)] : []);
  if (MULTI[fin] && cs.length < 2) fin = fin === "gradient" ? "" : "silk";
  const face = !!opts.face, st = [`width:${typeof size === "number" ? `${size}px` : size}`];
  let wind = "";
  if (cs.length && pct > 0) {
    const lvl = face ? Math.max(1, Math.round(pct * 15))
      : EDGE_LEVELS.reduce((a, v, i) => Math.abs(v - pct) < Math.abs(EDGE_LEVELS[a] - pct) ? i : a, 0);
    st.push(`--im:${imURL(`spool-${face ? "face" : "edge"}-${lvl}`)}`);
    st.push(`--c:${lifted(cs[0])}`, `--h:${GLOSS[fin] ?? .5}`);
    if (!s) st.push("--a:.38"); else if (fin === "clear") st.push("--a:.5");
    if (MULTI[fin]) st.push(`--t:${multiTex(cs.map(lifted), fin, face)}`);
    if (fin === "neon") st.push(`filter:drop-shadow(0 0 ${typeof size === "number" ? Math.max(3, Math.round(size / 18)) : 9}px ${cs[0]})`);
    wind = "<i></i><u></u>";
  }
  if (opts.style) st.push(opts.style);
  // the popped spool is painted on a canvas and takes the finish and the colours from here
  const tx = `${TEX[fin] || MULTI[fin] ? ` data-fin="${fin}"` : ""}${MULTI[fin] ? ` data-cs="${cs.map(lifted)}"` : ""}`;
  return `<span class="reel${face ? " f" : ""}${TEX[fin] ? ` tx-${fin}` : ""}${MULTI[fin] ? " multi" : ""} ${opts.cls || ""}" style="${st.join(";")}"${tx} data-pct="${pct.toFixed(3)}" aria-hidden="true">${wind}</span>`;
}

// turn pictures of the popped AMS spool, one per fill level (8): 8 angles (frame 7 = front view, the same as the face
// spool), shading above gloss; a square tile covers FX_W of the face spool's width, centred at 50 % / FX_Y
const FX_LEVELS = [.06, .15, .28, .42, .56, .7, .85, 1], FX_W = .7875, FX_Y = .523, FX_SCALE = 1.45, FX_SWING = 1100;
// a shelf spool shows the side view: it rests near frame 1, where the tile covers FX_EW of its width, centred at FX_EX
// (and FX_Y); it swings to the front, while an AMS spool starts there (7) and swings towards the side
const FX_EW = .85, FX_EX = .495, FX_DELAY = 120, FX_IDLE = 15000;
// keys of the spools that can be popped: an AMS slot id, "s:<spool id>" or "p:<pile>" on the shelf
const fxShelf = key => /^[sp]:/.test(key);
// loaded and decoded pictures by name, the least recently used first; only a few levels are held besides the body
const FX_BODY = "spool-turn-body", FX_KEEP = 4, fxPics = new Map(), fxDone = new Map();
// the decoded pictures are let go once no card has had a popped spool for a while (they come back from the browser cache)
const fxLive = new Set();
let fxTimer = 0;
const fxIdle = () => {
  clearTimeout(fxTimer);
  fxTimer = fxLive.size ? 0 : setTimeout(() => { fxPics.clear(); fxDone.clear(); }, FX_IDLE);
};
const fxNames = lvl => lvl === undefined ? [FX_BODY] : [FX_BODY, `spool-turn-${lvl}`];
// `fin`: the finish of the winding, which may need its noise tile too
const fxReady = (lvl, fin) => fxNames(lvl).every(n => fxDone.has(n)) && (!fxNoisy(lvl, fin) || fxNoises.has(fin));
// resolves to the image, or to null when it failed (and can be tried again)
const fxLoad = n => {
  let pic = fxPics.get(n);
  fxPics.delete(n);
  pic ||= new Promise(ok => {
    const im = new Image(), done = () => { if (fxPics.has(n)) fxDone.set(n, im); ok(im); };
    im.onload = () => im.decode ? im.decode().then(done, done) : done();
    im.onerror = () => { fxPics.delete(n); ok(null); };
    im.src = ASSET(n);
  });
  fxPics.set(n, pic);
  fxIdle();
  const levels = [...fxPics.keys()].filter(k => k !== FX_BODY);
  if (levels.length > FX_KEEP) { fxPics.delete(levels[0]); fxDone.delete(levels[0]); }
  return pic;
};
// noise tiles of the finishes, decoded once
const fxNoises = new Map(), fxNoiseWait = new Map();
const fxNoisy = (lvl, fin) => lvl !== undefined && !!TEX[fin]?.startsWith("url(");
const fxNoise = fin => {
  if (!fxNoiseWait.has(fin)) fxNoiseWait.set(fin, new Promise(ok => {
    const im = new Image(), done = () => { fxNoises.set(fin, im); ok(im); };
    im.onload = () => im.decode ? im.decode().then(done, done) : done();
    im.onerror = () => { fxNoiseWait.delete(fin); ok(null); };
    im.src = TEX[fin].slice(5, -2);
  }));
  return fxNoiseWait.get(fin);
};
// CSS blends gradient stops with premultiplied alpha, a canvas does not: the steps between two stops are filled in.
// A stop is [position 0…1, r, g, b, alpha]
const fxStops = (grad, stops) => stops.forEach((b, i) => {
  const a = stops[i - 1];
  if (a && a[4] !== b[4] && b[0] > a[0]) for (let k = 1; k < 8; k++) {
    const u = k / 8, al = a[4] + (b[4] - a[4]) * u;
    const rgb = [1, 2, 3].map(j => Math.round(al ? (a[j] * a[4] * (1 - u) + b[j] * b[4] * u) / al : b[j]));
    grad.addColorStop(a[0] + (b[0] - a[0]) * u, `rgba(${rgb},${al})`);
  }
  grad.addColorStop(Math.max(0, Math.min(1, b[0])), `rgba(${b.slice(1)})`);
});
// a CSS linear gradient at `deg` over a box of w × h: its line spans the box
const fxLinear = (ctx, w, h, deg, stops) => {
  const a = deg * Math.PI / 180, x = Math.sin(a), y = -Math.cos(a), r = (Math.abs(w * x) + Math.abs(h * y)) / 2;
  const g = ctx.createLinearGradient(w / 2 - x * r, h / 2 - y * r, w / 2 + x * r, h / 2 + y * r);
  fxStops(g, stops);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
};
const fxOpaque = (at, c) => [at, ...rgbOf(c), 1];
// one period of the silk shine [position %, grey, alpha] and the rainbow, as in TEX
const FX_SILK = [[0, 255, 0], [5, 255, 0], [9, 255, .55], [14, 0, .22], [19, 255, 0]];
const fxRainbow = () => [["#ff3b30", 0], ["#ff9500", .2], ["#ffcc00", .35], ["#34c759", .52], ["#0a84ff", .68], ["#5e5ce6", .82], ["#bf5af2", 1]].map(([c, at]) => fxOpaque(at, c));
// The finish texture over one tile of `T` css px, the same as on the face spool of w × h css px (see TEX and multiTex).
// `side`: [width, height] of a shelf spool, whose colours lie differently: stripes and slopes over its whole box
function fxTexture(ctx, fin, cs, T, w, h, side) {
  if (side && (MULTI[fin] || fin === "silk" || fin === "rainbow")) {
    const [sw, sh] = side, n = cs?.length;
    ctx.translate(T / 2 - FX_EX * sw, T / 2 - FX_Y * sh);   // the tile's place on the shelf spool
    if (fin === "gradient") fxLinear(ctx, sw, sh, 100, cs.map((c, i) => fxOpaque((34 + i * 32 / (n - 1)) / 100, c)));
    else if (MULTI[fin]) for (let k = 0; k * .03 < 1; k++) { ctx.fillStyle = cs[k % n]; ctx.fillRect(k * .03 * sw, 0, .03 * sw, sh); }
    else if (fin === "rainbow") fxLinear(ctx, sw, sh, 100, fxRainbow());
    else {
      const stops = [];
      for (let k = 0; k < 6; k++) for (const [at, v, al] of FX_SILK) stops.push([(k * 19 + at) / 114, v, v, v, al]);
      const a = 104 * Math.PI / 180, x = Math.sin(a), y = -Math.cos(a), len = Math.abs(sw * x) + Math.abs(sh * y);
      const x0 = sw / 2 - x * len / 2, y0 = sh / 2 - y * len / 2;
      const g = ctx.createLinearGradient(x0, y0, x0 + x * len * 1.14, y0 + y * len * 1.14);
      fxStops(g, stops);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, sw, sh);
    }
    return;
  }
  if (fxNoisy(0, fin)) {
    for (let y = 0; y < T; y += 120) for (let x = 0; x < T; x += 120) ctx.drawImage(fxNoises.get(fin), x, y, 120, 120);
  } else if (fin === "silk") {
    // one period is 19 % of the gradient line
    const stops = [];
    for (let k = 0; k < 6; k++) for (const [at, v, al] of FX_SILK) stops.push([(k * 19 + at) / 114, v, v, v, al]);
    const a = 104 * Math.PI / 180, x = Math.sin(a), y = -Math.cos(a), len = T * (Math.abs(x) + Math.abs(y));
    const x0 = T / 2 - x * len / 2, y0 = T / 2 - y * len / 2;
    const g = ctx.createLinearGradient(x0, y0, x0 + x * len * 1.14, y0 + y * len * 1.14);
    fxStops(g, stops);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, T, T);
  } else if (fin === "rainbow") {
    fxLinear(ctx, T, T, 100, fxRainbow());
  } else if (MULTI[fin]) {
    // the tile's place on the face spool
    ctx.translate(-(.5 - FX_W / 2) * w, -(FX_Y * h - FX_W * w / 2));
    const cx = .42 * w, cy = .5 * h, R = Math.hypot(Math.max(cx, w - cx), cy), n = cs.length;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    if (fin === "gradient") cs.forEach((c, i) => g.addColorStop((14 + i * 24 / (n - 1)) / 100, c));
    else for (let k = 0; k * 1.6 < 100; k++) {
      g.addColorStop(k * 1.6 / 100, cs[k % n]);
      g.addColorStop(Math.min(1, (k + 1) * 1.6 / 100), cs[k % n]);
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
}
const fxFree = cv => { if (cv) cv.width = cv.height = 0; };
const fxCanvas = (w, h) => { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; return cv; };
// All 8 angles of the popped spool on one strip, painted once: WebKit repaints a moved background or mask without
// the picture while it decodes it, so during the swing the strip is only moved. Null without a 2d context (iOS over
// its canvas memory limit).
function fxStrip(o) {
  const strip = fxCanvas(2400, 300), ctx = strip.getContext("2d");
  if (!ctx) { fxFree(strip); return null; }
  ctx.drawImage(fxDone.get(FX_BODY), 0, 0, 2400, 300);
  if (o.lvl === undefined) return strip;
  const tile = fxCanvas(300, 300), wind = fxCanvas(2400, 300), tc = tile.getContext("2d"), wc = wind.getContext("2d");
  if (tc && wc) {
    const T = FX_W * o.w;
    tc.scale(300 / T, 300 / T);
    tc.fillStyle = o.c;
    tc.fillRect(0, 0, T, T);
    fxTexture(tc, o.fin, o.cs, T, o.w, o.h, o.side);
    for (let i = 0; i < 8; i++) wc.drawImage(tile, i * 300, 0);
    // the picture of a level: shading above gloss; the shading's alpha is also the outline of the winding
    const pic = fxDone.get(`spool-turn-${o.lvl}`), pw = pic.naturalWidth, ph = pic.naturalHeight / 2;
    for (const op of ["multiply", "destination-in"]) {
      wc.globalCompositeOperation = op;
      wc.drawImage(pic, 0, 0, pw, ph, 0, 0, 2400, 300);
    }
    ctx.globalAlpha = o.a;
    ctx.drawImage(wind, 0, 0);
    ctx.globalAlpha = o.gloss;
    ctx.drawImage(pic, 0, ph, pw, ph, 0, 0, 2400, 300);
  }
  fxFree(tile); fxFree(wind);
  if (tc && wc) return strip;
  fxFree(strip);
  return null;
}
const stillMotion = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// identical spools on one pile: the current one in front, up to two behind it, slightly darker.
// The pile takes the box of a single spool (CSS), so the texts of a shelf row line up
function pile(items, cur) {
  const back = Math.min(items.length - 1, 2), w = `${100 - back * 7}%`;
  let out = "";
  for (let k = back; k >= 1; k--) out += reel({...cur, remaining_g: cur.net_g || 1000}, w, {cls: "back", style: `left:${k * 7}%;bottom:${k * 3.5}%`});
  return `<span class="pile">${out}${reel(cur, w)}</span>`;
}

// icons of the buttons (stroke paths, 24 px grid)
const ICONS = {plus: "M12 5v14M5 12h14", menu: "M4 7h16M4 12h16M4 17h16", cam: "M4 8h3l2-3h6l2 3h3v11H4zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7",
  qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 20h1", imp: "M12 4v11M7 11l5 5 5-5M4 20h16", exp: "M12 16V5M7 9l5-5 5 5M4 20h16",
  swap: "M4 8h13M13 4l4 4-4 4M20 16H7M11 12l-4 4 4 4",
  gallery: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  box: "M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10", check: "M5 4h14v16H5zM8.5 12l2.5 2.5 4.5-5",
  bulb: "M9 18h6M10 21h4M8.5 14.5a6 6 0 1 1 7 0c-.8.7-1 1.5-1 2h-5c0-.5-.2-1.3-1-2z", play: "M8 5v14l11-7z", pause: "M7 5h3v14H7zM14 5h3v14h-3z", stop: "M6 6h12v12H6z",
  printer: "M4 4v16h16V4zM4 8h16M12 8v4M10.5 12h3l-1.5 2zM8 17h8", spool: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  chart: "M4 20h16M7 20v-7M12 20V5M17 20v-10", cart: "M3 4h2.5l2 11h10l2-8H6.3M9 19.5h.01M16 19.5h.01"};
const icon = n => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;
// a cube in layers: the model when the printer has no picture of the print
const CUBE = cls => `<svg class="${cls}" viewBox="0 0 200 220" aria-hidden="true"><path fill="currentColor" d="M100 6 190 56V164L100 214 10 164V56Z"/><path fill="#000" opacity=".16" d="M10 56 100 106V214L10 164Z"/><path fill="#000" opacity=".34" d="M190 56 100 106V214L190 164Z"/><path fill="#fff" opacity=".22" d="M100 6 190 56 100 106 10 56Z"/><path fill="none" stroke="#000" stroke-opacity=".2" d="${Array.from({length: 11}, (_, i) => `M10 ${65 + i * 9}l90 50 90-50`).join("")}"/></svg>`;

// shared by the card and the small card: the accent and the colour schemes, and the spool drawing
const SCHEME_CSS = `
  :host{--bfo-accent:#d9541e;display:block}
  /* colour schemes in the style of Bambu Studio: green accent, dark or light */
  :host([scheme=bambu]){--bfo-accent:#00ae42;--primary-color:#00ae42;--card-background-color:#242428;--ha-card-background:#242428;--secondary-background-color:#2f2f35;
    --primary-text-color:#efeff0;--secondary-text-color:#a3a3ab;--divider-color:#3e3e45;--gl:32%;color-scheme:dark}
  :host([scheme=bambu_light]){--bfo-accent:#00ae42;--primary-color:#00ae42;--card-background-color:#ffffff;--ha-card-background:#ffffff;--secondary-background-color:#f2f3f5;
    --primary-text-color:#262e30;--secondary-text-color:#6b7075;--divider-color:#dcdee2;color-scheme:light}
  :host([scheme]) ha-card{background:var(--card-background-color);color:var(--primary-text-color)}`;
const REEL_CSS = `
  .reel{position:relative;display:inline-block;flex:none;vertical-align:middle;aspect-ratio:336/344;background:url(${ASSET("spool-edge-body")}) 0 0/100% 100%;--t:none;--h:.5;--a:1}
  .reel.f{aspect-ratio:560/524;background-image:url(${ASSET("spool-face-body")})}
  .reel i,.reel u{position:absolute;inset:0;opacity:var(--a)}
  .reel i{background:var(--im) 0 0/100% 200%,var(--t),var(--c);background-blend-mode:multiply,normal,normal;-webkit-mask:var(--im) 0 0/100% 200%;mask:var(--im) 0 0/100% 200%}
  .reel u{background:var(--im) 0 100%/100% 200%;opacity:var(--h)}
  ${Object.entries(TEX).map(([k, v]) => `.reel.tx-${k}{--t:${v}}`).join("")}`;

const STYLE = `${SCHEME_CSS}${RATE_CSS}
  ha-card{display:block;padding:16px;overflow:hidden;container-type:inline-size}
  :host([scheme=bambu]) .badge{filter:brightness(1.7) saturate(.9)}
${REEL_CSS}
  .pile{position:relative;display:block;flex:none;aspect-ratio:336/344}.pile .reel{position:absolute;left:0;bottom:0}.reel.back{filter:brightness(.72) saturate(.85)}
  .sp-item .cnt{display:inline-block;background:var(--bfo-accent);color:#fff;border-radius:9px;padding:0 6px;font-size:10.5px;font-weight:700;margin-left:4px;vertical-align:1px}
  .sp-item .bar{width:70%;height:4px;border-radius:2px;background:var(--divider-color);overflow:hidden;margin-top:2px}.sp-item .bar i{display:block;height:100%;border-radius:2px}
  .sp-item.stk.on{background:var(--secondary-background-color)}
  .xc{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.xc input[type=color]{width:56px;height:34px;padding:2px}.xc .ck{display:flex;gap:6px;align-items:center}.xc[hidden],.xc [hidden]{display:none!important}
  .camrow{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.cam{display:grid;gap:8px;justify-items:center;padding:8px;border:1px solid var(--divider-color);border-radius:10px}.cam .vw{position:relative;width:100%;max-width:360px;aspect-ratio:4/3;background:#000;border-radius:8px;overflow:hidden}.cam video,.cam img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}[hidden]{display:none!important}.cam .ring{display:block;position:absolute;left:50%;top:50%;width:27%;height:0;padding-top:27%;transform:translate(-50%,-50%);border:3px solid #fff;border-radius:50%;box-shadow:0 0 0 2px rgba(0,0,0,.6)}.cam .sw{display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:center}.cam .chip-c{width:44px;height:44px;border-radius:50%;border:2px solid var(--divider-color)}.cam .acts{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}
  .sec{margin-bottom:22px}.sec:last-child{margin-bottom:0}
  .lay{display:flex;flex-direction:column;gap:22px}.lay .sec{margin:0}.lay .col{display:contents}
  @container (min-width:1200px){
    .lay:not(.one){display:grid;grid-template-columns:minmax(0,2fr) minmax(300px,1fr);gap:26px 28px;align-items:start}
    .lay:not(.one) .col{display:flex;flex-direction:column;gap:22px;min-width:0}
    .lay:not(.one) .side{border-left:1px solid var(--divider-color);padding-left:28px}
    .lay:not(.one) .full{grid-column:1/-1}
    .lay:not(.one) .hist tr:nth-child(n+6){display:table-row}
    .lay:not(.one) .more{display:none}
  }
  h2{font-size:16px;font-weight:600;margin:0 0 12px;display:flex;align-items:center;gap:8px}
  h2 .n{font-weight:400;color:var(--secondary-text-color);font-size:13px}
  h2 .sp{flex:1}
  h2.hwrap{flex-wrap:wrap;row-gap:6px}
  .kofi{display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:50%;color:var(--secondary-text-color);opacity:.75;flex:none}
  .kofi:hover,.kofi:focus-visible{opacity:1;color:#ff5e5b;background:rgba(255,94,91,.12)}
  .kofi svg{width:22px;height:22px}
  .muted{color:var(--secondary-text-color);font-size:13px}
  .mono{font-family:var(--code-font-family,ui-monospace,Menlo,monospace);font-variant-numeric:tabular-nums}
  .pill{display:inline-flex;align-items:center;gap:6px;font-size:12px;padding:3px 10px;border-radius:12px;background:var(--secondary-background-color)}
  .pill.run{background:color-mix(in srgb,var(--bfo-accent) 14%,transparent);color:var(--bfo-accent)} .pill.run:before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor}
  .pill.al{font-size:15px;font-weight:700;padding:5px 12px 5px 9px;border-radius:14px} .pill.al svg{flex:none}
  .pill.pause{background:#f5a524;color:#1f1300} .pill.failed{background:var(--error-color,#db4437);color:#fff}
  .alertbar{display:flex;gap:8px;align-items:center;margin:0 0 12px;padding:8px 12px;border-radius:10px;font-size:14px;font-weight:600;line-height:1.3;overflow-wrap:anywhere}
  .alertbar svg{flex:none;width:20px;height:20px}
  .alertbar.pause{background:color-mix(in srgb,#f5a524 18%,transparent);border-left:4px solid #f5a524} .alertbar.pause svg{color:#f5a524}
  .alertbar.failed{background:color-mix(in srgb,var(--error-color,#db4437) 16%,transparent);border-left:4px solid var(--error-color,#db4437)} .alertbar.failed svg{color:var(--error-color,#db4437)}
  .badge{font-size:11px;padding:1px 6px;border-radius:6px;background:rgba(76,175,80,.16);color:#2e7d32;font-weight:600}
  .badge.PA,.badge.PA6,.badge.PA12,.badge.PAHT,.badge.PPA,.badge.PC,.badge.PET,.badge.PPS,.badge.PP,.badge.POM,.badge.PCTG{background:rgba(96,125,139,.2);color:#37474f}
  .badge.PEEK,.badge.PEKK,.badge.PEI{background:rgba(121,85,72,.2);color:#5d4037}.badge.PVA,.badge.BVOH,.badge.HIPS{background:rgba(158,158,158,.22);color:#424242}
  .needs{font-size:12px;margin-top:-4px}.needs:empty{display:none}
  .mgrp{padding:8px 10px;font-size:15px;font-weight:700;line-height:1.3;color:var(--primary-text-color);background:var(--secondary-background-color);background:color-mix(in srgb,var(--bfo-accent) 16%,transparent);overflow-wrap:anywhere}
  .brow.ro{cursor:default}
  .brow.mrow{grid-template-columns:minmax(90px,130px) 52px minmax(0,1fr) 40px;overflow-wrap:anywhere;hyphens:auto}
  .badge.PETG{background:rgba(33,150,243,.16);color:#1565c0}.badge.ASA,.badge.ABS{background:rgba(156,39,176,.14);color:#7b1fa2}.badge.TPU{background:rgba(255,152,0,.18);color:#e65100}
  button.b{border:0;border-radius:8px;padding:8px 12px;cursor:pointer;font:inherit;font-size:13px;background:var(--bfo-accent);color:#fff}
  button.s{background:var(--card-background-color);color:var(--primary-text-color);border:1px solid var(--divider-color)}
  button.d{background:var(--error-color,#db4437)}
  button.chip{border:1px solid var(--divider-color);background:var(--card-background-color);color:var(--primary-text-color);border-radius:16px;padding:5px 12px;cursor:pointer;font:inherit;font-size:13px}
  button.chip.on{background:var(--primary-text-color);color:var(--card-background-color)}
  select,input,textarea{font:inherit;font-size:14px;color:var(--primary-text-color);background:var(--card-background-color);border:1px solid var(--divider-color);border-radius:8px;padding:7px 8px;box-sizing:border-box;width:100%}
  .err{margin-bottom:12px;padding:10px;border-radius:8px;background:rgba(219,68,55,.14);color:var(--error-color)}
  /* printer */
  .ib{width:44px;height:44px;border-radius:50%;border:0;padding:0;background:none;color:inherit;display:inline-grid;place-items:center;cursor:pointer;flex:none}
  .ib:hover{background:var(--secondary-background-color)}.ib.add{background:var(--bfo-accent);color:#fff}.ib.add:hover{filter:brightness(1.1)}
  h2.ph,h2.sh{position:relative;z-index:1}h2.sh>.n{min-width:0}
  h2.ph{font-size:19px;min-height:44px;margin-bottom:6px}h2.ph>.nm{min-width:0;overflow-wrap:anywhere}h2.ph .sp{min-width:0}
  h2.ph .b{min-height:40px;white-space:nowrap;flex:none}h2.ph .ib{flex:none}
  #live{position:relative}
  .stw{container:st/inline-size;position:relative}
  .stage{position:relative;display:grid;grid-template-columns:minmax(0,36fr) minmax(0,36fr) minmax(0,28fr);grid-template-areas:"spool say mdl";align-items:center;column-gap:16px;max-width:1100px;margin:0 auto;padding-top:22px}
  .glow{position:absolute;pointer-events:none;width:80%;aspect-ratio:1;left:-22%;top:50%;transform:translateY(-50%);background:radial-gradient(closest-side,color-mix(in srgb,var(--g) var(--gl,17%),transparent) 25%,transparent)}
  .glow.m{width:80cqw;left:50%;transform:translate(-50%,-50%)}
  .big{grid-area:spool;position:relative;border:0;background:none;padding:0;min-width:0;width:100%;cursor:pointer;color:inherit}.big:disabled{cursor:default}.big .reel{display:block}
  .say{grid-area:say;position:relative;min-width:0;overflow-wrap:anywhere;padding-top:8px}
  .job{font-size:22px;font-weight:500;line-height:1.25;margin:10px 0 0}
  .pct{font-size:clamp(56px,9cqw,92px);line-height:1.08;font-weight:500;letter-spacing:-.03em;font-variant-numeric:tabular-nums;white-space:nowrap}
  .say p{font-variant-numeric:tabular-nums;margin:4px 0 0;color:var(--secondary-text-color)}.say p b{color:var(--primary-text-color)}.say .tm{font-size:18px;color:var(--primary-text-color)}.say .fl{margin-top:10px}
  .say .tm.pause b{color:#c27c00}.say .tm.failed b{color:var(--error-color,#db4437);text-decoration:line-through}
  .say .alertbar{margin:10px 0 0}
  .mdl{grid-area:mdl;position:relative;display:flex;justify-content:center;min-width:0;--mh:min(30cqw,330px)}
  .obj{position:relative;width:min(100%,calc(var(--mh) * var(--ar)));aspect-ratio:var(--ar);color:var(--f)}
  .obj img,.obj svg{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block}
  .obj .ghost{filter:grayscale(1);opacity:.2}
  .obj .done{clip-path:inset(var(--y) 0 0 0);transition:clip-path 1s}
  .obj .edge{position:absolute;left:6%;right:6%;top:var(--y);height:2px;margin-top:-1px;border-radius:2px;background:var(--f);box-shadow:0 0 8px 2px var(--f);opacity:.75;transition:top 1s}
  @media (prefers-reduced-motion:reduce){.obj .done,.obj .edge{transition:none}}
  .stage.wc{grid-template-areas:"spool say mdl" "spool say cam";row-gap:12px}
  .wc .mdl{--mh:min(19cqw,210px);align-self:end}.wc .pcam{grid-area:cam;align-self:start}
  .pcam{display:block;position:relative;width:100%;min-width:0;border:0;padding:0;background:none;border-radius:10px;overflow:hidden;cursor:pointer;color:inherit;font:inherit}
  .pcam:focus-visible{outline:2px solid var(--bfo-accent);outline-offset:2px}
  .pcam img{display:block;width:100%;height:auto;max-height:260px;object-fit:cover}
  .pcam span{position:absolute;right:6px;bottom:6px;padding:1px 6px;border-radius:6px;font-size:11px;color:#fff;background:rgba(0,0,0,.55)}
  @container st (max-width:727px){
    .stage{grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-areas:"spool mdl" "say say"}
    .mdl{--mh:44cqw}.say{margin-top:8px}.glow{width:125%;top:28%}.glow.m{width:125cqw;top:50%}
    /* with the camera: percent and time left beside it, everything else over the full width */
    .stage.wc{grid-template-areas:none;grid-template-rows:auto auto auto auto 1fr;row-gap:0}.wc .say{display:contents}
    .wc .say>*{position:relative;grid-column:1/-1;align-self:start;min-width:0}
    .wc .big{grid-area:1/1}.wc .mdl{grid-area:1/2;--mh:min(44cqw,210px);align-self:center}
    .wc .say>.pill{grid-row:2;justify-self:start;margin-top:16px}.wc .job{grid-row:3}
    .wc .pct{grid-area:4/1;font-size:clamp(40px,15cqw,64px)}.wc .tm{grid-area:5/1}
    .wc .pcam{grid-area:4/2/span 2;align-self:center}.wc .alertbar{grid-row:6}.wc .fl{grid-row:7}
  }
  .facts{position:relative;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:12px;max-width:1100px;margin:16px auto 0}
  .facts div{display:flex;flex-direction:column-reverse;justify-content:flex-end;min-width:0}
  .facts dt{font-size:13px;color:var(--secondary-text-color);overflow-wrap:anywhere}.facts dt::first-letter{text-transform:uppercase}
  .facts dd{margin:0;font-size:18px;font-weight:500;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
  @container (max-width:759px){.facts{grid-template-columns:repeat(3,minmax(0,1fr))}.facts dd{font-size:17px}}
  .costline{position:relative;max-width:1100px;margin:10px auto 0;font-size:12px}
  .idle{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center;min-height:28px;font-size:14px;overflow-wrap:anywhere}
  .idle .sd{width:9px;height:9px;border-radius:50%;background:#30a46c;flex:none}.idle .sd.off{background:var(--secondary-text-color)}
  .monthline{display:flex;gap:14px;flex-wrap:wrap;align-items:baseline;font-size:13px;padding:8px 10px;border-radius:8px;background:var(--secondary-background-color);margin-bottom:8px}
  .feeds{position:relative;max-width:1100px;margin:0 auto}
  .feed{margin-top:8px;padding:8px 12px;border-radius:10px;background:var(--secondary-background-color);border-left:3px solid var(--divider-color)}
  .feed.bad{border-left-color:var(--error-color,#db4437)}
  .feed.now{border-left-color:var(--bfo-accent)}
  .feed .on{color:var(--bfo-accent);font-weight:600;font-size:12px;margin-left:4px}
  .feedh{margin-top:14px;font-size:12px}
  .feed .row{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap}
  .bar{height:6px;border-radius:3px;background:var(--divider-color);overflow:hidden;margin-top:8px}
  .bar i{display:block;height:100%;background:var(--c,#333)}
  .bad-t{color:var(--error-color,#db4437);font-size:12px}
  .subsp{display:flex;gap:6px;align-items:flex-start;max-width:100%;margin:0;padding:4px 0 2px;border:0;background:none;color:var(--primary-text-color);font:inherit;font-size:12px;text-align:left;cursor:pointer}
  .subsp .dot{margin-top:1px}.subsp span:last-child{min-width:0;overflow-wrap:anywhere}
  .subsp:hover span:last-child,.subsp:focus-visible span:last-child{text-decoration:underline}
  .subsp:focus-visible{outline:2px solid var(--bfo-accent);outline-offset:2px;border-radius:4px}
  /* ams */
  .amswrap{display:flex;gap:8px;flex-wrap:wrap;container:amsc/inline-size}
  .ams{flex:var(--n) 1 0;min-width:min(100%,calc(var(--n) * 140px));display:flex;flex-direction:column}
  .ams .slots{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:8px;flex:1}
  .amswrap.many .ams{border:1px solid var(--divider-color);border-radius:16px;padding:6px}
  .extbox{flex:1 1 0;min-width:130px;display:flex;flex-direction:column}.amswrap.many .extbox{padding:7px 0}.amswrap.many .extbox,.amswrap.many .ams.ht{max-width:280px}.extbox .slot{flex:1}
  @container amsc (max-width:599px){.ams:not(.ht),.extbox{flex-basis:100%}.ams:not(.ht) .slots{grid-template-columns:repeat(var(--m),minmax(0,1fr))}.extbox .reel{width:96px!important}.extbox .amsfoot{display:none}}
  .fmrow{display:flex;gap:8px;align-items:center;margin:4px 0;flex-wrap:wrap}
.fmline{display:flex;gap:4px 10px;align-items:center;flex-wrap:wrap;margin:2px 0 6px}.fmline .fmrow{margin:0}.fmlk{width:auto;max-width:100%;font-size:13px}
  /* printer chips: a printing one glows softly in the colour of its filament; the text never blinks */
  .psw{display:flex;gap:8px;flex-wrap:wrap;margin:-8px -8px 2px;padding:8px}
  .psw .chip{position:relative;display:inline-flex;align-items:center;gap:7px;min-height:36px;flex:none;max-width:100%;--g:var(--bfo-accent)}
  .psw .pn{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:16em}.psw b{font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
  .psw .chip svg{width:16px;height:16px;flex:none}
  .psw .pd{width:10px;height:10px;border-radius:50%;flex:none;background:var(--f,var(--bfo-accent));box-shadow:0 0 0 1.5px var(--card-background-color,#fff),0 0 0 3px #8c8c8c}
  .psw .chip.run{border-color:var(--g)}
  .psw .chip.run::after{content:"";position:absolute;inset:-1px;border-radius:inherit;pointer-events:none;box-shadow:0 0 0 1px var(--g),0 0 9px 2px var(--g);animation:bfo-pulse 2.4s ease-in-out infinite}
  .psw .chip.pause{border-color:#f5a524;box-shadow:0 0 0 1px #f5a524}.psw .chip.pause svg{color:#f5a524}
  .psw .chip.failed{border-color:var(--error-color,#db4437);box-shadow:0 0 0 1px var(--error-color,#db4437)}.psw .chip.failed svg{color:var(--error-color,#db4437)}
  @keyframes bfo-pulse{0%,100%{opacity:.25}50%{opacity:.9}}
  @media (prefers-reduced-motion:reduce){.psw .chip.run::after{animation:none;opacity:.7}}
  @container (max-width:599px){
    .psw{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;overscroll-behavior-x:contain}.psw::-webkit-scrollbar{display:none}
    .psw .chip{min-height:40px}
    .psw.fr{-webkit-mask:linear-gradient(90deg,#000 calc(100% - 32px),transparent);mask:linear-gradient(90deg,#000 calc(100% - 32px),transparent)}
    .psw.fl{-webkit-mask:linear-gradient(90deg,transparent,#000 32px);mask:linear-gradient(90deg,transparent,#000 32px)}
    .psw.fl.fr{-webkit-mask:linear-gradient(90deg,transparent,#000 32px,#000 calc(100% - 32px),transparent);mask:linear-gradient(90deg,transparent,#000 32px,#000 calc(100% - 32px),transparent)}
  }
  .drychip{display:inline-block;margin-top:4px;font-size:11px;font-weight:600;color:#b45309;background:rgba(245,158,11,.15);border-radius:8px;padding:1px 7px}
  .hum{font-size:12px;font-weight:500;color:var(--secondary-text-color)}.hum.hi{color:#e5484d;font-weight:700}
  .plsel{display:flex;align-items:center;gap:10px;margin:0 0 10px;font-size:13px;color:var(--secondary-text-color)}.plsel select{width:auto;min-width:0;flex:0 1 260px;min-height:40px}
  button.hum{border:0;background:none;padding:8px 0;margin:-8px 0;cursor:pointer;font-family:inherit;text-decoration:underline dotted;text-underline-offset:3px}
  button.humb{border:0;background:none;padding:6px 0;margin:-6px 0;cursor:pointer;font:inherit;color:inherit;letter-spacing:inherit;text-transform:inherit;text-decoration:underline dotted;text-underline-offset:3px}button.humb.hi{color:#e5484d;font-weight:700}
  .dlg h4.mh{margin:16px 0 4px;font-size:14px;font-weight:600}
  .mplate,.humu{border:1px solid var(--divider-color);border-radius:10px;padding:10px;margin-bottom:10px}.mplate.now{border-color:var(--bfo-accent)}
  .mnow{display:flex;align-items:center;gap:8px;min-height:32px;font-size:13px;margin-bottom:4px;cursor:pointer}.mnow input{width:auto;margin:0}
  .mph,.humh{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px}.mph input{flex:1 1 150px;width:auto;min-width:0}
  .mplate .statl{margin:10px 0 8px}.mplate .tools{margin:0}
  .mpadd{display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px;margin-bottom:16px;padding-bottom:16px;border-bottom:1px solid var(--divider-color)}
  .mpadd label{flex:1 1 150px;min-width:0;display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--secondary-text-color)}.mpadd label.ivl{flex:0 1 110px}
  .humh b{flex:1;min-width:0}.humh .hi{color:#e5484d;font-weight:700}.humu .form{margin-top:8px}.humu label{min-width:0}.humr{display:flex;justify-content:flex-end;margin-top:8px}
  @media (min-width:601px){.humu .form{grid-template-columns:minmax(0,2fr) minmax(0,1fr)}}
  .drow{display:flex;gap:6px}.drow input{flex:1;min-width:0}
  .prow{display:flex;gap:6px;align-items:center}.prow select{flex:1;min-width:0}.prow input{width:84px;flex:none}
  .pacts{display:flex;flex-direction:column;gap:4px;align-items:flex-end}
  .statl{display:flex;flex-direction:column;gap:6px;margin:10px 0}.statl .st{display:grid;grid-template-columns:minmax(80px,1.2fr) 2fr 64px 64px;gap:10px;align-items:center;font-size:13px}
  .statl .st .mono{text-align:right}.statl .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.statl .bar{height:8px;border-radius:4px;background:var(--divider-color);overflow:hidden}.statl .bar i{display:block;height:100%;background:var(--bfo-accent);border-radius:4px}
  .crow{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:8px 0;border-top:1px solid var(--divider-color)}.crow .ci{flex:1 1 160px;min-width:0;font-size:13px}.crow input{width:84px}
  .sxm{display:flex;gap:6px;flex-wrap:wrap}
  .sxg{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:10px 12px;margin:2px 0 6px}
  .sxg b{display:block;font-size:17px;font-weight:500;overflow-wrap:anywhere}.sxg .muted{font-size:12px;line-height:1.25;display:block}
  .sxg .wide{grid-column:span 2}.sxg .bad b{color:var(--error-color,#db4437)}.sxg .warnc b{color:#b45309}
  .sxs{margin-bottom:6px}.sxn{margin:-4px 0 8px;font-size:12px}
  .sxc{display:flex;gap:4px;align-items:stretch;justify-content:center;margin:12px 0 4px}
  .sxb{flex:1 1 0;min-width:0;max-width:64px;border:0;background:none;padding:0;cursor:pointer;display:flex;flex-direction:column;gap:3px;font:inherit;font-size:10px;color:var(--secondary-text-color)}
  .sxc.one .sxb{max-width:48px}
  .sxb .cl{height:84px;display:flex;flex-direction:column;justify-content:flex-end;border-radius:4px;background:rgba(127,127,127,.1);overflow:hidden}
  .sxb .cl i,.sxl i{display:block}.sxb .mt,.sxl .mt{background:var(--bfo-accent)}.sxb .en,.sxl .en{background:#f5a524}
  .sxb .lb{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center}
  .sxb.on .cl{outline:2px solid var(--primary-text-color);outline-offset:1px}.sxb.on .lb{color:var(--primary-text-color);font-weight:600}
  .sxl{display:flex;gap:14px;flex-wrap:wrap;font-size:12px;margin-bottom:10px}.sxl span{display:flex;gap:5px;align-items:center}.sxl i{width:10px;height:10px;border-radius:3px}
  .sxt{margin:12px 0 0;gap:6px}.sxh{margin:14px 0 0;font-size:14px;font-weight:600}
  .statl .st .w{grid-column:1/-1;margin-top:-4px;font-size:12px}.statl .nm .dot{margin-right:6px;vertical-align:-1px}
  .statl .st.tp{grid-template-columns:minmax(0,1fr) auto auto}.statl .tp .nm{white-space:normal;overflow-wrap:anywhere}.statl .tp .tpd{display:block;font-size:11px}
  .xm{font-size:11px;padding:1px 6px;border-radius:6px;background:rgba(219,68,55,.14);color:var(--error-color,#db4437);font-weight:600;white-space:nowrap}.xm.c{background:rgba(245,158,11,.16);color:#b45309}
  .lbl-list{max-height:46vh;overflow:auto;display:flex;flex-direction:column;gap:2px;margin:8px 0;border:1px solid var(--divider-color);border-radius:8px;padding:6px 8px}
  .lbl-list .ck{display:flex;gap:8px;align-items:center;font-size:13px;padding:3px 0}.lbl-list .dot{width:12px;height:12px;border-radius:50%;flex:none;border:1px solid var(--divider-color)}
  .qrlabel .sw{display:inline-block;width:10px;height:10px;border-radius:50%;border:1px solid #999;margin-right:4px;vertical-align:-1px}
  .qrlabel{display:flex;gap:14px;align-items:center;background:#fff;color:#111;border-radius:10px;padding:10px;margin:8px 0}
  .qrlabel .qr{width:120px;height:120px;flex:none}.qrlabel .qr svg{width:100%;height:100%}.qrlabel .muted{color:#555}
  .slot{border-radius:14px;padding:8px 6px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;min-width:0;font-size:13px;line-height:1.3;overflow-wrap:anywhere}
  .slot.on{background:var(--secondary-background-color);box-shadow:inset 0 0 0 2px var(--bfo-on,var(--bfo-accent)),inset 0 0 0 3px var(--bfo-on-ring,transparent)}
  @supports (background:color-mix(in srgb,red 50%,blue)){.slot.on{background:color-mix(in srgb,var(--g) 14%,transparent)}}
  .slot .hd{font-weight:500}
  .slot .open{border:0;background:none;padding:0;width:100%;display:flex;justify-content:center;cursor:pointer;color:inherit;position:relative}.slot .open:disabled{cursor:default}
  .slot .open .on{position:absolute;bottom:-2px;max-width:100%;padding:0 8px;border-radius:9px;background:var(--card-background-color);color:var(--bfo-accent);font-weight:600;font-size:12px}
  .dot{width:12px;height:12px;border-radius:50%;border:1px solid rgba(0,0,0,.25);display:inline-block;flex:none}
  .slot .g{font-size:16px;font-weight:600;font-variant-numeric:tabular-nums}.slot .g.lo{color:var(--error-color,#db4437)}
  .slot .lvl{display:flex;align-items:center;gap:6px;width:100%;max-width:140px;font-size:11px}.slot .lvl .bar{flex:1;margin:0;height:5px}
  .slot .cd{font-size:11px}
  .slot select{min-height:40px;font-size:13px;padding:6px 4px}
  .warn{align-self:stretch;text-align:left;overflow-wrap:anywhere;font-size:12px;padding:8px;border-radius:8px;background:rgba(255,152,0,.14);border-left:3px solid #f0a020;display:flex;flex-direction:column;gap:6px}
  .warn.info{background:rgba(3,169,244,.10);border-left-color:#03a9f4}
  /* more than four slots in one AMS */
  .slot .hs,.slot .selc,.gwarns{display:none}
  .slot .slw{position:relative;margin-top:auto;align-self:stretch}
  .ams.g{min-width:min(100%,calc(var(--n) * 123px))}
  .ams.g .slots{display:flex;flex-wrap:wrap;justify-content:center;align-items:stretch}
  .ams.g .slot{box-sizing:border-box;flex:0 0 calc((100% - (var(--m) - 1) * 8px) / var(--m) - .02px)}
  .amswrap.big-u .extbox{max-width:280px;margin:0 auto}
  ${[5, 6, 7, 8, 9].map(n => `@container amsc (min-width:${n * 123}px){.ams.g.n${n}{--m:${n}!important}}`).join("")}
  @container amsc (max-width:599px){
    .ams.g .slots{gap:8px 4px}
    .ams.g .slot{flex-basis:calc((100% - (var(--sm) - 1) * 4px) / var(--sm) - .02px);padding:6px 2px;gap:2px;font-size:11.5px;line-height:1.25}
    .ams.g .hf,.ams.g .lvl,.ams.g .br,.ams.g .cd,.ams.g .rp,.ams.g .slot .warn{display:none}
    .ams.g .hs{display:inline}.ams.g .hd{font-size:12px}
    .ams.g .slot .g{font-size:14px}.ams.g .drychip{font-size:10px;padding:0 5px;margin-top:0}
    .ams.g .slot .open .on{font-size:10px;padding:0 5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .ams.g .slot.mm{box-shadow:inset 0 0 0 2px #f0a020}
    .ams.g .slot select{color:transparent;-webkit-appearance:none;appearance:none;padding:6px 0}
    .ams.g .slot option{color:var(--primary-text-color)}
    .ams.g .selc{display:flex;position:absolute;inset:0;align-items:center;justify-content:center;pointer-events:none;font-size:10px;white-space:nowrap;overflow:hidden;padding:0 2px}
    .ams.g .gwarns{display:flex;flex-direction:column;gap:6px;margin-top:8px}
  }
  /* the popped spool: an overlay of the card that takes no pointer events */
  ha-card{position:relative}
  .slot .open[data-fx]{touch-action:pan-y;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
  .slot .open.fxon>.reel,.sp-item.fxon>.reel,.sp-item.fxon>.pile>.reel:not(.back){opacity:0}
  .sp-item[data-fx]{-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
  .slot{transition:opacity .2s}.amswrap.popping .slot:not(.hot){opacity:.72}
  .fxlayer{position:absolute;inset:0;overflow:hidden;overflow:clip}
  .fxlayer,.fxlayer *{pointer-events:none}
  .fxs{position:absolute;z-index:6;will-change:transform}
  .fx .shade{position:absolute;border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.28),transparent)}
  .fx .halo{position:absolute;left:50%;top:52%;width:158%;aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;opacity:0;
    background:radial-gradient(closest-side,color-mix(in srgb,var(--g) 85%,transparent) 25%,color-mix(in srgb,var(--g) 50%,transparent) 55%,transparent)}
  .fxs>.reel{position:absolute;left:0;top:0}
  .fx .tn{position:absolute;left:50%;top:${FX_Y * 100}%;width:${FX_W * 100}%;aspect-ratio:1;transform:translate(-50%,-50%);overflow:hidden}
  .fx.sh .tn{left:${FX_EX * 100}%;width:${FX_EW * 100}%}
  .fx .tn canvas{position:absolute;left:0;top:0;width:800%;height:100%;will-change:transform}
  .fxl{position:absolute;z-index:7;display:flex;flex-direction:column;align-items:center;text-align:center;box-sizing:border-box;width:max-content;padding:5px 11px;border-radius:11px;font-size:13px;line-height:1.3;overflow-wrap:anywhere;
    background:var(--card-background-color,#fff);color:var(--primary-text-color);box-shadow:0 0 0 2px var(--g),0 5px 18px rgba(0,0,0,.3);opacity:0}
  .fxl small{font-size:11px;color:var(--secondary-text-color)}
  .amsfoot{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 12px;font-size:13px;color:var(--secondary-text-color);padding:6px 6px 0}.amsfoot:empty{display:none}
  /* code */
  .codebar{display:flex;gap:8px}
  .codebar input{font-family:var(--code-font-family,ui-monospace,monospace);text-transform:uppercase;font-size:16px}
  .found{margin-top:10px;padding:12px;border-radius:12px;background:var(--secondary-background-color);display:flex;gap:12px;align-items:center;flex-wrap:wrap}
  .found .acts{display:flex;gap:6px;flex-wrap:wrap}
  /* low */
  .ordc{flex:none;border:1px solid var(--divider-color);background:transparent;color:var(--secondary-text-color);border-radius:12px;padding:2px 9px;font:inherit;font-size:11.5px;cursor:pointer;max-width:42%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ordc.on{background:color-mix(in srgb,#3e8ed0 16%,transparent);border-color:#3e8ed0;color:#3e8ed0;font-weight:600}
  .lowrow{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:10px;background:var(--secondary-background-color);border-left:3px solid #f0a020;margin-bottom:6px}
  .lowrow .sp{flex:1}
  .lowh{margin:14px 0 6px;font-size:13px;font-weight:600;color:var(--secondary-text-color)}
  .lowh .n{font-weight:400}
  .lowrow.sg{padding:7px 12px;border-left-color:#e5484d;cursor:pointer}
  .lowrow.sg .sp{min-width:0;overflow-wrap:anywhere}
  .lowmore{margin-top:2px}
  /* shelf */
  h2.sh{font-size:24px;gap:4px 10px;flex-wrap:wrap}h2.sh .kofi,h2.sh .ib{flex:none}h2.sh .sp{min-width:0}
  @container (max-width:480px){h2.sh>.n{order:2;flex-basis:100%}}
  .tools{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}
  .tbtn{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 16px 0 13px;border-radius:22px;border:0;background:var(--secondary-background-color);color:var(--primary-text-color);font:inherit;font-size:14px;cursor:pointer;max-width:100%;text-align:left}
  .tbtn:hover{filter:brightness(.95)}.tbtn svg{flex:none}.tbtn span{min-width:0;overflow-wrap:anywhere}
  @container (max-width:480px){.tbar{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:1fr;align-items:stretch}}
  .flt input[type=search]{flex:1 1 200px;width:auto;min-height:44px}
  .flt select{width:auto;max-width:100%;min-height:44px}
  .flt label{display:flex;gap:8px;align-items:center;min-height:44px;min-width:0;max-width:100%}
  .flt input[type=checkbox]{width:18px;height:18px}
  button.chip.mc{min-height:40px;padding:5px 16px}
  .lowline{display:flex;flex-wrap:wrap;align-items:center;gap:0 14px;margin-bottom:8px;color:var(--error-color,#db4437);font-weight:500}
  .lowline button{border:0;background:none;padding:0;min-height:40px;font:inherit;color:var(--primary-text-color);text-decoration:underline;text-underline-offset:3px;cursor:pointer}
  .lowbox{margin-bottom:14px}
  .group{margin-bottom:14px}
  .group .gh{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline;margin:10px 0 6px}.group .gh h3{margin:0;font-size:19px;font-weight:500;overflow-wrap:anywhere}
  .group .gh .cgdot{align-self:center}
.gwrap{container:gf/inline-size}.gflow{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));grid-auto-flow:row dense;gap:4px 14px;align-items:stretch}.gflow>.s2{grid-column:span 2}.gflow>.s3{grid-column:span 3}
  @container gf (max-width:477px){.gflow>.s3{grid-column:span 2}}@container gf (max-width:313px){.gflow>.s2,.gflow>.s3{grid-column:auto}}.gflow>.group{min-width:0;display:flex;flex-direction:column;margin-bottom:10px}.gflow .shelf{flex:1;align-content:start;align-items:start}
  .gflow .gth{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:8px;row-gap:2px;align-items:center;align-content:start;min-height:3.4em}.gth .gtn{overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;line-height:1.2}.gth .gtc{grid-column:1/-1}
  .shelf{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:14px 4px;padding:4px 0 8px;align-items:start}
  @container (min-width:340px) and (max-width:480px){.sec>.group>.shelf{grid-template-columns:repeat(4,minmax(0,1fr))}.sec>.group>.shelf .sp-item{position:relative}.sec>.group>.shelf .cnt{position:absolute;top:2px;right:0;z-index:1;margin:0}}
  .sp-item{display:flex;flex-direction:column;align-items:center;text-align:center;gap:1px;cursor:pointer;border:0;background:none;color:inherit;font:inherit;padding:6px 2px 8px;border-radius:14px;min-width:0;font-size:13px;line-height:1.3;overflow-wrap:anywhere}
  .sp-item:hover{background:var(--secondary-background-color)}
  .sp-item>.reel{width:min(128px,132%)!important;margin:-8px -18px -6px}
  .sp-item>.pile{width:min(128px,132%);margin:-8px -18px -6px}
  .sp-item .tn{font-weight:600}
  .sp-item .br{color:var(--secondary-text-color);font-size:12px}
  .sp-item .cd{font-size:10.5px;color:var(--secondary-text-color)}
  .sp-item .gg{font-size:12.5px;font-weight:600;font-variant-numeric:tabular-nums}
  .sp-item .lo{color:var(--error-color,#db4437)}
  .sp-item .sl{font-size:11px;color:var(--bfo-accent);font-weight:600}
  .sp-item.off{opacity:.45}
  .sp-item.ro{cursor:default}.sp-item.ro:hover{background:none}.shdisp{margin:-4px 0 12px;font-size:13px;color:var(--secondary-text-color);overflow-wrap:anywhere}
  /* history */
  table{width:100%;border-collapse:collapse;font-size:13px}
  td{padding:7px 4px;border-bottom:1px solid var(--divider-color);vertical-align:top}
  tr.off{opacity:.5}
  td.nw{white-space:nowrap}
  td.pn{overflow-wrap:anywhere;width:100%}td.pn .parts{display:flex;flex-wrap:wrap;gap:0 10px;font-size:12px;margin-top:2px}td.pn .parts span{white-space:nowrap}td.pn .parts .nosp{font:inherit;font-size:12px;border:0;border-radius:6px;padding:0 6px;cursor:pointer;background:rgba(255,152,0,.18);color:inherit;white-space:normal;text-align:left;max-width:100%}
  @container (max-width:520px){td.nw{white-space:normal}table{font-size:12px}td{padding:6px 2px}}
  /* gallery of prints */
  .gbtn svg{width:18px;height:18px;display:block}
  .gal h3 .muted{font-weight:400}.gal input[type=search]{min-height:44px}
  .gal h4{margin:14px 0 8px;font-size:14px;font-weight:600;color:var(--secondary-text-color)}.gal h4::first-letter{text-transform:uppercase}
  .ggrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(46%,190px),1fr));gap:10px}
  button.gtile{display:flex;flex-direction:column;gap:5px;min-width:0;padding:8px;border:1px solid var(--divider-color);border-radius:12px;background:none;color:var(--primary-text-color);font:inherit;text-align:left;cursor:pointer}
  button.gtile:hover{background:var(--secondary-background-color)}button.gtile:focus-visible{outline:2px solid var(--bfo-accent);outline-offset:1px}
  .gpic{position:relative;display:block;width:100%;aspect-ratio:1;background:radial-gradient(closest-side,color-mix(in srgb,var(--g) var(--gl,17%),transparent) 45%,transparent)}
  .gpic svg{position:absolute;left:20%;top:17%;width:60%;height:66%}.gpic img{position:absolute;inset:4%;width:92%;height:92%;object-fit:contain;opacity:0}
  .gpic.has img{opacity:1}.gpic.has svg{display:none}
  .gname{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere;font-size:14px;font-weight:600;line-height:1.3}
  .gsp{display:flex;flex-direction:column;gap:2px;font-size:12px;color:var(--secondary-text-color)}.gsp>span{display:flex;gap:6px;align-items:center;min-width:0}.gsp>span>span{min-width:0;overflow-wrap:anywhere}
  .gchips{display:flex;flex-wrap:wrap;gap:4px}.gmiss{font-size:11px;padding:1px 6px;border-radius:6px;background:rgba(255,152,0,.18);font-weight:600}
  .gfoot{display:flex;flex-wrap:wrap;gap:0 8px;margin-top:auto;font-size:12px}
  /* dialog */
  dialog{border:0;border-radius:14px;padding:0;max-width:540px;width:calc(100% - 24px);background:var(--card-background-color);color:var(--primary-text-color)}
  dialog::backdrop{background:rgba(0,0,0,.45)}
  dialog.wide{max-width:760px}.sdlg .sec{margin:0}
  .mnu{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:20px 22px;align-items:start}
  .mnu h4{margin:0 0 2px;padding:8px 10px;border-radius:8px;font-size:15px;font-weight:700;line-height:1.3;color:var(--primary-text-color);background:var(--secondary-background-color);background:color-mix(in srgb,var(--bfo-accent) 16%,transparent);overflow-wrap:anywhere}
  .mnu button{display:block;width:100%;min-height:44px;border:0;border-top:1px solid var(--divider-color);background:none;color:inherit;font:inherit;font-size:14px;text-align:left;cursor:pointer;padding:6px 10px;overflow-wrap:anywhere}
  .mnu h4+button{border-top:0}
  .mnu button:hover{color:var(--bfo-accent)}
  .lookb{display:flex;align-items:center;gap:8px;width:100%;min-height:44px;margin-top:12px;padding:6px 0;border:0;border-top:1px solid var(--divider-color);background:none;color:inherit;font:inherit;font-size:14px;text-align:left;cursor:pointer}
  .lookb:hover{color:var(--bfo-accent)} .lookb svg{flex:none}
  .dacts .kofil{margin-right:auto;display:inline-flex;align-items:center;gap:8px;min-height:40px;color:inherit;font-size:13px;text-decoration:none}.kofil svg{width:22px;height:22px}
  .dlg{padding:18px}
  .dlg h3{margin:0 0 14px;font-size:18px;font-weight:600}
  .form{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .form label{font-size:12px;color:var(--secondary-text-color);display:flex;flex-direction:column;gap:4px}
  .form .full{grid-column:1/-1}
  .form3{display:grid;grid-template-columns:2fr 1fr 1fr;gap:10px}
  .form3 label{font-size:12px;color:var(--secondary-text-color);display:flex;flex-direction:column;gap:4px}
  .nb{padding:10px;border-radius:10px;background:var(--secondary-background-color)}
  .blist{max-height:300px;overflow:auto;border:1px solid var(--divider-color);border-radius:10px}
  .brow{display:grid;grid-template-columns:1fr 56px 64px 44px;gap:8px;width:100%;text-align:left;padding:8px 10px;border:0;border-bottom:1px solid var(--divider-color);background:none;color:inherit;font:inherit;font-size:13px;cursor:pointer}
  .brow:hover{background:var(--secondary-background-color)}
  .trow{display:flex;align-items:center;gap:8px;padding:6px 10px;border-bottom:1px solid var(--divider-color)}
  .trow.on{background:var(--secondary-background-color)}
  .tsel{flex:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;border:0;background:none;color:inherit;font:inherit;cursor:pointer;padding:2px 0;overflow-wrap:anywhere}
  .tsel .muted{font-size:12px}
  .okmsg{margin-top:12px;padding:10px;border-radius:8px;background:rgba(48,164,108,.14);color:var(--success-color,#30a46c)}
  .scale{font-size:12px;padding:8px 10px;border-radius:8px;background:var(--secondary-background-color)}
  .scale.on{color:var(--primary-text-color);border-left:3px solid var(--bfo-accent);font-weight:500}
  .form label.ck{flex-direction:row;align-items:center;gap:8px;font-size:14px;color:var(--primary-text-color)}
  .form label.ck input{width:auto}
  .dacts{display:flex;gap:8px;justify-content:flex-end;margin-top:16px;flex-wrap:wrap}
  .dacts .left{margin-right:auto;display:flex;gap:8px;flex-wrap:wrap}
  .detail{display:flex;gap:16px;align-items:center;margin-bottom:12px;flex-wrap:wrap}
  .kv{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;font-size:13px}
  .kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:12px}
  .kpi{background:var(--secondary-background-color);border-radius:14px;padding:12px 14px 14px;position:relative;overflow:hidden;min-width:0}
  .kpi .l{font-size:12px;color:var(--secondary-text-color);text-transform:uppercase;letter-spacing:.06em;overflow-wrap:anywhere}
  .kpi.pause,.kpi.failed{outline:2px solid currentColor;outline-offset:-2px} .kpi.pause{color:#f5a524} .kpi.failed{color:var(--error-color,#db4437)}
  .kpi.pause .l,.kpi.failed .l{color:inherit;font-weight:700;display:flex;gap:5px;align-items:center} .kpi.pause .v,.kpi.failed .v{color:var(--primary-text-color)}
  .kpi .v{font-size:26px;font-weight:700;margin:4px 0 2px;white-space:nowrap}
  .kpi .s{font-size:12px;color:var(--secondary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .kpi i{position:absolute;left:0;bottom:0;height:3px}
  .cgs{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:-4px 0 12px;font-size:13px}
  .cgb{width:24px;height:24px;border-radius:50%;border:1px solid rgba(127,127,127,.5);background:var(--c);cursor:pointer;padding:0;flex:none}
  .cgb.on{box-shadow:0 0 0 2px var(--card-background-color),0 0 0 4px var(--bfo-accent)}
  .cgdot{width:14px;height:14px;border-radius:50%;border:1px solid rgba(127,127,127,.5);display:inline-block;flex:none}
  .hist{scrollbar-width:thin}
  .hist:not(.all) tr:nth-child(n+6){display:none}
  button.b.more{display:block;width:100%;margin-top:8px}
  @container (max-width:520px){td.pn .parts span{white-space:normal}.pacts .b{padding:6px 9px}}
  @media (max-width:600px){.form{grid-template-columns:1fr}.form3{grid-template-columns:1fr 1fr}.form3 label:first-child{grid-column:1/-1}}
`;

// ---------------------------------------------------------------- new or classic look
// The card option `look` wins, else the user's own choice (stored per Home Assistant user, mirrored in
// localStorage so there is no flash on load), else new. The classic look (the appearance of 1.6.6, the same functions) is in
// card-classic.js: this element then only shows it and keeps nothing of its own running.
const LOOK_EVENT = "bfo-look", CLASSIC_TAG = TAG + "-classic";
const lookOf = v => v === "classic" ? "classic" : "new";
let userLook = (() => { try { return lookOf(localStorage.getItem("bfo-look")); } catch (e) { return "new"; } })();
let lookAsked = false, lookChosen = false, lookSaving = Promise.resolve(), classicLoad = null, classicFailed = false;
const lookChanged = () => window.dispatchEvent(new CustomEvent(LOOK_EVENT));
const keepLook = look => { userLook = look; try { localStorage.setItem("bfo-look", look); } catch (e) { /* private mode */ } };
const userData = async hass => (await hass.callWS({type: "frontend/get_user_data", key: DOMAIN}))?.value;
// once per page: what this user chose, also on another device
function askLook(hass) {
  if (lookAsked || !hass?.callWS) return;
  lookAsked = true;
  userData(hass).then(v => {
    const look = lookOf(v?.look);
    if (!lookChosen && look !== userLook) { keepLook(look); lookChanged(); }
  }).catch(() => {});
}
// every card and the panel on the page follow at once
function chooseLook(value, hass) {
  const look = lookOf(value);
  lookChosen = true; classicFailed = false;
  keepLook(look);
  if (hass?.callWS) lookSaving = lookSaving.then(async () => {
    const old = await userData(hass);
    await hass.callWS({type: "frontend/set_user_data", key: DOMAIN, value: {...(old && typeof old === "object" ? old : {}), look}});
  }).catch(e => console.warn("bambu-filament-organiser: the chosen look was not saved", e));
  lookChanged();
}
// same version query as this file, so an update never mixes old and new code
function loadClassic() {
  return classicLoad ||= import(new URL("./card-classic.js" + new URL(import.meta.url).search, import.meta.url).href)
    .then(() => { if (!customElements.get(CLASSIC_TAG)) throw new Error("not registered"); })
    .catch(e => {
      classicLoad = null; classicFailed = true;
      console.warn("bambu-filament-organiser: the classic look could not be loaded, showing the new one", e);
      lookChanged();
      throw e;
    });
}
// what the classic look needs around it: a small way back under the card
const CLASSIC_STYLE = `:host{display:block}
  .trynew{display:flex;align-items:center;gap:6px;margin:4px 0 0 auto;min-height:32px;padding:4px 8px;border:0;border-radius:8px;background:none;color:var(--secondary-text-color,#727272);font:inherit;font-size:12.5px;cursor:pointer;text-align:right}
  .trynew:hover{color:var(--primary-color,#03a9f4)} .trynew svg{flex:none;width:16px;height:16px}
  [hidden]{display:none!important}`;

class FilamentOrganiserCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode: "open"});
    this._data = null; this._q = ""; this._mat = ""; this._brand = ""; this._by = (() => { try { return localStorage.getItem("bfo-group-by") || "mat"; } catch (e) { return "mat"; } })(); this._showEmpty = false; this._cg = ""; this._histAll = false; this._open = new Set(); this._dlg = null; this._err = ""; this._code = ""; this._codeRes = null;
    this._vPending = 0;                                                               // own changes of the shared shelf filters on their way
    this._cam = null; this._pics = new Map(); this._older = null; this._gq = ""; this._galAll = false;   // gallery: pictures as blob URLs per entry/print
    this._pops = []; this._hot = null; this._wait = null; this._raf = 0; this._pswLeft = 0;              // spool effect (AMS, shelf), printer chips
    this._classic = null; this._cl = false;                                          // showing the classic look
    this._onLook = () => this._applyLook();
    this._fxListen();
  }
  static userLook() { return userLook; }
  static setLook(look, hass) { chooseLook(look, hass); }
  static getStubConfig() { return {sections: [...DEFAULT_SECTIONS]}; }
  static getConfigElement() { return document.createElement(TAG + "-editor"); }
  static schemeNames(lang) { return langOf(lang).schemes; }
  // for the side panel, which has no card editor: texts and the colour options as flat fields
  static texts(lang) { return langOf(lang); }
  static colorFields(config) { return FilamentOrganiserCardEditor.flat(config || {}); }
  static colorConfig(value, prev) { return FilamentOrganiserCardEditor.unflat({}, value, prev || {}); }
  setConfig(config) {
    this._config = {...(config || {})};
    const want = this._wantPrinter();
    if (want !== this._printer) { this._printer = want; this._resubscribe(); }
    this._sections = sectionsOf(this._config.sections);
    this._scheme = this._wantScheme();
    if (!this._cl && !this._wantClassic()) { this._paintScheme(); this.render(); return; }
    if (this._applyLook() || !this._cl) return;
    this._classic?.setConfig(this._classicConfig());
    this._classicButton();
  }
  // (the classic card shows all seven sections without the option)
  getCardSize() { return this._classic ? this._classic.getCardSize() : 4 + 3 * (this._cl ? this._classicConfig().sections || ALL_SECTIONS : this._sections || DEFAULT_SECTIONS).length; }
  getGridOptions() { return this._classic ? this._classic.getGridOptions() : {columns: "full", min_columns: 6}; }
  // the three default sections of the new look reach everything else through the menu; the classic look has no menu,
  // so there they mean its own default: every section
  _classicConfig() {
    const {sections, ...rest} = this._config;
    return Array.isArray(sections) && String(ALL_SECTIONS.filter(x => sections.includes(x))) !== String(ALL_SECTIONS.filter(x => DEFAULT_SECTIONS.includes(x))) ? {...rest, sections} : rest;
  }
  // the printer to show: the card option, else the one chosen last
  _wantPrinter() { return this._config.printer || (() => { try { return localStorage.getItem("bfo-printer") || ""; } catch (e) { return ""; } })(); }
  _wantScheme() { return SCHEMES.includes(this._config.scheme) && this._config.scheme !== "default" ? this._config.scheme : ""; }
  _paintScheme() { if (this._scheme) this.setAttribute("scheme", this._scheme); else this.removeAttribute("scheme"); }
  // the card option `look` fixes the look (the editor decides, so no switch is shown)
  get _lookFixed() { return this._config?.look != null && this._config.look !== ""; }
  _wantClassic() { return !classicFailed && (this._lookFixed ? lookOf(this._config.look) : userLook) === "classic"; }
  // switches between the two looks; true when it did
  _applyLook() {
    if (!this._config || this._wantClassic() === this._cl) return false;
    this._cl = !this._cl;
    if (this._cl) this._toClassic(); else this._toNew();
    return true;
  }
  // nothing of the new card stays behind: no subscription, listener, observer, picture or dialog
  _toClassic() {
    this._fxClear(); this._ro?.disconnect(); this._dropPics(); this._dropCam();
    document.removeEventListener("pointerdown", this._outside, true);
    this._unsubscribe();
    const dlg = this._dlg;
    this._seq = (this._seq || 0) + 1;
    this._dlg = this._onData = this._dlgRender = this._sect = null;
    if (dlg?.open) dlg.close();
    this._data = this._older = this._skel = this._amsKey = null;
    this._err = ""; this._stale = this._later = this._redraw = false;
    this.removeAttribute("scheme"); this.style.minHeight = "";
    this.shadowRoot.innerHTML = "";
    this._mountClassic();
  }
  // mounted only while on the page, so it is always disconnected (and unsubscribed) together with this element
  _mountClassic() {
    loadClassic().then(() => {
      if (!this._cl || this._classic || !this.isConnected) return;
      const el = this._classic = document.createElement(CLASSIC_TAG);
      el.setConfig(this._classicConfig());
      this.shadowRoot.innerHTML = `<style>${CLASSIC_STYLE}</style>`;
      this.shadowRoot.appendChild(el);
      if (this._hass) el.hass = this._hass;
      this._classicButton();
    }).catch(() => {});   // loadClassic has warned and switches every card back to the new look
  }
  _classicButton() {
    if (!this._classic) return;
    let b = this.shadowRoot.querySelector(".trynew");
    if (!b) {
      b = document.createElement("button"); b.className = "trynew"; b.type = "button";
      b.onclick = () => chooseLook("new", this._hass);
      this.shadowRoot.appendChild(b);
    }
    const html = `${icon("swap")}<span>${esc(this.t.lookTry)}</span>`;
    if (b._html !== html) { b._html = html; b.innerHTML = html; }
    b.hidden = this._lookFixed;
  }
  _toNew() {
    this._classic = null;
    this.shadowRoot.innerHTML = "";   // removing the classic element disconnects it, which ends its subscription
    // a printer picked in the classic look stays
    try { if (!this._config.printer) this._printer = localStorage.getItem("bfo-printer") || ""; } catch (e) { /* private mode */ }
    this._paintScheme();
    if (this.isConnected) {
      document.addEventListener("pointerdown", this._outside, true);
      this._subscribe();
    }
    this.render();
  }
  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first) {
      this._subscribe();
      Promise.all([hass.loadBackendTranslation?.("services", DOMAIN), hass.loadBackendTranslation?.("selector", DOMAIN)])
        .then(() => this.render()).catch(() => {});
    }
    askLook(hass);
    if (this._cl) {
      if (this._classic) { this._classic.hass = hass; this._classicButton(); }
    } else if (!first && (this._sections?.includes("printer") || this._sections?.includes("ams") || this._dlg)) {
      this._renderLive();
    }
  }
  get t() { return langOf(this._hass?.language); }
  field(name) { const k = `component.${DOMAIN}.services.add_spool.fields.${name}.name`; const v = this._hass?.localize?.(k); return v && v !== k ? v : name.replace(/_g$/, "").replace(/_/g, " "); }
  finishName(f) { if (!f) return "—"; const k = `component.${DOMAIN}.selector.finish.options.${f}`; const v = this._hass?.localize?.(k); return v && v !== k ? v : f; }
  // the promise is kept at once: set hass and connectedCallback come right after each other and must not open two subscriptions
  _subscribe() {
    if (this._unsub || !this._hass || this._cl) return;
    const msg = {type: `${DOMAIN}/subscribe`}; if (this._printer) msg.printer = this._printer;
    const sub = Promise.resolve(this._hass.connection.subscribeMessage(d => { this._data = d; this._takeView(); this.onSnapshot?.(d); if (this.isConnected) this.render(); else this._stale = true; if (this._dlg && this._onData) this._onData(); }, msg));
    this._unsub = sub;
    sub.catch(e => { if (this._unsub === sub) this._unsub = null; this._err = e.message || String(e); this.render(); });
  }
  connectedCallback() {
    window.addEventListener(LOOK_EVENT, this._onLook);
    this._applyLook();   // chosen while the card was away
    if (this._cl) { if (!this._classic) this._mountClassic(); return; }
    document.addEventListener("pointerdown", this._outside, true); if (this._hass) this._subscribe(); if (this._stale) { this._stale = false; this.render(); } if (this.shadowRoot.querySelector("ha-card")) this._observeLayout();
  }
  _resubscribe() {
    if (!this._unsub) return;
    const u = this._unsub; this._unsub = null; Promise.resolve(u).then(f => f && f()).catch(() => {});
    this._fxClear(); this._data = null; this._subscribe();
  }
  pickPrinter(id) {
    this._printer = id;
    try { localStorage.setItem("bfo-printer", id); } catch (e) { /* private mode */ }
    this._resubscribe(); this.render();
  }
  _unsubscribe() { if (!this._unsub) return; const u = this._unsub; this._unsub = null; Promise.resolve(u).then(f => f && f()).catch(() => {}); }
  disconnectedCallback() { window.removeEventListener(LOOK_EVENT, this._onLook); document.removeEventListener("pointerdown", this._outside, true); this._fxClear(); this._ro?.disconnect(); this._dropPics(); this._dropCam(); this._unsubscribe(); }
  async call(service, data, ret = false) {
    if (PRINTER_SVCS.includes(service) && (this._data?.printers || []).length > 1 && this._data.entry_id) data = {...data, printer: this._data.entry_id};
    try {
      this._err = "";
      if (ret) { const r = await this._hass.callService(DOMAIN, service, data, undefined, false, true); return r?.response || true; }
      await this._hass.callService(DOMAIN, service, data); return true;
    } catch (e) { this._err = e.message || String(e); this.render(); return false; }
  }
  // shelf filters shared between devices (integration option): the snapshot's `shelf_view`, null when off.
  // While an own change is on its way incoming values are ignored, so the shelf does not flicker back
  _takeView() {
    const v = this._data?.shelf_view;
    if (!v || this._vPending) return;
    this._mat = v.mat || ""; this._brand = v.brand || ""; this._cg = v.cg || ""; this._by = v.by || "mat";
  }
  // a filter or the grouping chosen here (`change`: mat, brand, cg, by)
  async _setView(change) {
    const field = {mat: "_mat", brand: "_brand", cg: "_cg", by: "_by"};
    for (const [k, v] of Object.entries(change)) this[field[k]] = v;
    if (!this._data?.shelf_view) {
      if ("by" in change) { try { localStorage.setItem("bfo-group-by", change.by); } catch (e) { /* private mode */ } }
      this.render(); return;
    }
    this._err = ""; this._vPending++; this.render();
    try { await this._hass.callWS({type: `${DOMAIN}/shelf_view`, ...change}); }
    catch (e) { this._err = e.message || String(e); }
    if (!--this._vPending) this._takeView();
    if (this.isConnected) this.render(); else this._stale = true;
  }
  spool(id) { return (this._data?.spools || []).find(s => s.id === id); }
  mats() { return this._data?.materials || MATERIALS.map(name => ({name, prefix: "", group: name === "Other" ? "other" : "basic"})); }
  matInfo(name) { const n = String(name || "").trim().toLowerCase(); return this.mats().find(m => m.name.toLowerCase() === n); }
  needsText(name) { const m = this.matInfo(name); return m ? matNeeds(m).map(k => this.t.need[k]).join(" · ") : ""; }
  matOptions(cur) {
    const t = this.t, list = this.mats().slice();
    if (cur && !this.matInfo(cur)) list.push({name: cur, prefix: "", group: "own"});
    return MAT_GROUPS.map(g => { const ms = list.filter(m => m.group === g); return ms.length ? `<optgroup label="${esc(t.grp[g])}">${ms.map(m => `<option value="${esc(m.name)}" ${m.name === cur ? "selected" : ""}>${esc(m.name)}</option>`).join("")}</optgroup>` : ""; }).join("")
      + `<option value="__newmat">${esc(t.newMaterial)}</option>`;
  }
  name(s) { return [s.color_name, s.product || s.material].filter(Boolean).join(" "); }
  // Product line names are never translated (issue #28): the product as entered, else the material with an
  // English finish word ("PLA Matte"); a finish word in the material is kept as written, only capitalised
  // like FINISH_EN, so "PLA matte", "PLA Matte" and PLA + finish matte land in the same group
  typeName(s) {
    const p = String(s.product || "").trim(); if (p) return p;
    const en = k => FINISH_EN[k] || k.charAt(0).toUpperCase() + k.slice(1);
    const words = String(s.material || "").trim().split(/\s+/).filter(Boolean);
    let has = false;
    const out = words.map((w, i) => { const lw = w.toLowerCase(); if (i > 0 && lw && FINISHES.includes(lw)) { has = true; return en(lw); } return w; });
    if (!has && s.finish && FINISHES.includes(s.finish)) out.push(en(s.finish));
    return out.join(" ");
  }
  stateName(s) { return s === "cancelled" ? this.t.cancelled : this.t.st[s] || s; }
  label(s) { return [s.code, this.name(s), s.brand].filter(Boolean).join(" · "); }
  slotName(slot) { return (this._data?.slots?.[slot] || {}).label || slot; }
  st(e) { const id = this._data?.printer?.entities?.[e]; return id ? this._hass?.states?.[id] : undefined; }
  // a number a person reads, with the decimal mark of the language; without d the number keeps its own decimals.
  // Not for CSS, SVG, input values or anything sent back: those need the dot
  _n(v, d) {
    const n = num(v) || 0, o = d == null ? {maximumFractionDigits: 4} : {minimumFractionDigits: d, maximumFractionDigits: d};
    try { return n.toLocaleString(this._hass?.language || "en", o); }
    catch (e) { return d == null ? String(n) : n.toFixed(d); }
  }
  money(v) {
    const cur = this._data?.currency || "EUR", n = num(v) || 0;
    try { return new Intl.NumberFormat(this._hass?.language || "en", {style: "currency", currency: cur, minimumFractionDigits: 2, maximumFractionDigits: 2}).format(n); }
    catch (e) { return `${this._n(n, 2)} ${cur}`; }
  }
  costText(c) {
    const t = this.t;
    return `${t.costMat} ${this.money(c.material)} · ${t.costEnergy} ${this.money(c.energy)} (${this._n(c.kwh, 2)} kWh${c.energy_price_avg != null ? ` × ${this._n(c.energy_price_avg, 3)} ${esc(c.currency || this._data?.currency || "")}/kWh` : ""}, ${c.energy_source === "meter" ? t.measured : t.estimate})${c.price_guessed ? ` · ${t.guessed}` : ""}`;
  }
  tareFor(brand, own, brandTare) {
    if (own !== "" && own != null && num(own) != null) return [num(own), "spool"];
    if (brandTare !== "" && brandTare != null && num(brandTare) != null) return [num(brandTare), "brand"];
    const b = this.brand(brand);
    return b ? [num(b.tare) ?? GENERIC_TARE, b.tare_src || "generic"] : [GENERIC_TARE, "generic"];
  }
  brand(name) { const n = String(name || "").trim().toLowerCase(); return n ? (this._data?.brands || []).find(b => b.name.toLowerCase() === n) : undefined; }
  brandFromCode(code) {
    const seg = String(code || "").toUpperCase().split("-"), a = seg[2] && /[A-Z]/.test(seg[2]) ? seg[2] : null;
    const b = a && (this._data?.brands || []).find(x => x.abbr === a);
    return b ? {brand: b.name} : {};
  }

  // ---------------------------------------------------------------- render
  render() {
    if (!this._config || this._cl) return;
    if (this._dlg) { this._dlgRender?.(); return; }
    const t = this.t, d = this._data, r = this.shadowRoot;
    const title = this._config.title;
    let head = "", cells = [], one = false;
    if (this._err) head += `<div class="err">${esc(this._err)}</div>`;
    if (!d) head += `<div class="muted">…</div>`;
    if (d) head += this._pswHtml();
    if (d) {
      // Narrow: one column in the configured order. Wide: printer and AMS on the left,
      // code, low colours and prints on the right, the shelf across the whole width below.
      const pick = (group, col, cls = "") => this._sections.filter(s => group.includes(s)).map(s => ({s, col, cls, html: this["sec_" + s]()}));
      cells = [...pick(["overview"], "top", "full"), ...pick(["printer", "ams"], "main"), ...pick(["code", "low", "history"], "side"), ...pick(["shelf"], "full", "full")];
      one = !(cells.some(c => c.col === "main") && cells.some(c => c.col === "side"));
    }
    // Only the sections whose content changed are replaced, so the page does not jump
    // while a print updates the printer and AMS every few seconds.
    const skel = JSON.stringify([title, head, one, cells.map(c => c.s), this._scheme]);
    const card = r.querySelector("ha-card");
    // a drop-down or field the user is using is not redrawn under the hand; it is done when the focus leaves
    const busy = r.activeElement && ["SELECT", "TEXTAREA"].includes(r.activeElement.tagName) ? r.activeElement : null;
    if (!this._focusHook) { this._focusHook = true; r.addEventListener("focusout", () => setTimeout(() => { if (this._later) { this._later = false; this.render(); } }, 0)); }
    this._redraw = true;
    if (card && skel === this._skel) {
      this._keepScroll(() => {
        for (const c of cells) {
          const el = r.querySelector(`.cell[data-s="${c.s}"]`);
          if (!el || el._html === c.html) continue;
          if (busy && el.contains(busy)) { this._later = true; continue; }
          const top = el.querySelector(".hist")?.scrollTop;
          el.innerHTML = c.html; el._html = c.html;
          if (top) { this._fitHistory(); const h = el.querySelector(".hist"); if (h) h.scrollTop = top; }
        }
      });
    } else {
      const h = card?.offsetHeight;
      if (h) { this.style.minHeight = `${h}px`; requestAnimationFrame(() => { this.style.minHeight = ""; }); }
      const cell = c => `<div class="cell ${c.cls}" data-s="${c.s}" style="order:${this._sections.indexOf(c.s)}">${c.html}</div>`;
      const col = k => cells.filter(c => c.col === k).map(cell).join("");
      const body = d ? `<div class="lay${one ? " one" : ""}">${col("top")}<div class="col">${col("main")}</div><div class="col side">${col("side")}</div>${col("full")}</div>` : "";
      this._keepScroll(() => r.innerHTML = `<style>${STYLE}</style><ha-card>${title ? `<h2 style="font-size:20px">${esc(title)}</h2>` : ""}${head}${body}</ha-card><dialog id="dlg"></dialog>`);
      for (const c of cells) { const el = r.querySelector(`.cell[data-s="${c.s}"]`); if (el) el._html = c.html; }
      this._skel = skel;
      this._observeLayout();
    }
    this._redraw = false;
    this._chips();
    this._fitHistory();
    const lv = r.getElementById("live"); if (lv && !lv._html && d) lv._html = this.liveHtml();
    this.bind();
    this._fxSync();
  }
  // one chip per printer, filled by _chips()
  _pswHtml() {
    const d = this._data;
    if ((d?.printers || []).length < 2 || this._config.printer) return "";
    return `<div class="psw" role="tablist" aria-label="${esc(this.t.printersL)}">${d.printers.map(p => `<button class="chip ${p.entry_id === d.entry_id ? "on" : ""}" data-printer="${esc(p.entry_id)}" role="tab" aria-selected="${p.entry_id === d.entry_id}"><span class="pn">${esc(p.name)}</span></button>`).join("")}</div>`;
  }
  // state of every printer on its chip; printing ones come first, then paused and failed, the rest as they are.
  // The order follows the states only, never the percent, so a chip does not move under the finger
  _chips() {
    const row = this.shadowRoot.querySelector(".psw"), list = this._data?.printers;
    if (!row || !list) return;
    const t = this.t, chips = new Map([...row.children].map(el => [el.dataset.printer, el]));
    const rank = p => p.status === "pause" || p.status === "failed" ? 1 : RUNNING.includes(p.status) ? 0 : 2;
    for (const p of list) {
      const el = chips.get(p.entry_id); if (!el) continue;
      const k = rank(p), pct = k < 2 && p.status !== "failed" ? Math.round(num(p.progress) || 0) : null;
      const sig = `${p.status}|${pct}|${p.color}|${t.printersL}`;
      if (el._sig === sig) continue;
      el._sig = sig;
      el.classList.toggle("run", k === 0); el.classList.toggle("pause", p.status === "pause"); el.classList.toggle("failed", p.status === "failed");
      if (k === 0 && p.color) el.style.setProperty("--g", glowOf(hex(p.color))); else el.style.removeProperty("--g");
      if (k === 0 && p.color) el.style.setProperty("--f", hex(p.color)); else el.style.removeProperty("--f");
      const mark = k === 0 ? `<i class="pd"></i>` : k === 1 ? ALERT_ICON[p.status] : "";
      el.innerHTML = `${mark}<span class="pn">${esc(p.name)}</span>${pct === null ? "" : `<b>${pct} %</b>`}`;
      el.setAttribute("aria-label", [p.name, p.status ? t.st[p.status] || p.status : "", pct === null ? "" : `${pct} %`].filter(Boolean).join(", "));
    }
    const want = list.map((p, i) => [rank(p), i, p.entry_id]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
    const focused = this.shadowRoot.activeElement;
    if (want.join() !== [...row.children].map(el => el.dataset.printer).join()) {
      for (const id of want) if (chips.has(id)) row.appendChild(chips.get(id));
      if (focused && row.contains(focused)) focused.focus({preventScroll: true});
    }
    const fade = () => { const max = row.scrollWidth - row.clientWidth; row.classList.toggle("fl", row.scrollLeft > 1); row.classList.toggle("fr", row.scrollLeft < max - 1); };
    if (!row._seen) {   // a new row: keep the place, and show the chosen printer (the page itself does not move)
      row._seen = true;
      row.scrollLeft = this._pswLeft;
      const on = row.querySelector(".chip.on");
      if (on) {
        const a = on.getBoundingClientRect(), b = row.getBoundingClientRect();
        if (a.left < b.left + 8) row.scrollLeft += a.left - b.left - 24; else if (a.right > b.right - 8) row.scrollLeft += a.right - b.right + 24;
      }
      row.onscroll = () => { this._pswLeft = row.scrollLeft; fade(); };
    }
    fade();
  }
  _renderLive() {
    // Home Assistant sends new states many times a second: redraw only when the text changed
    if (this._dlg) { this._dlgRender?.(); return; }
    this._renderAms();
    const box = this.shadowRoot.getElementById("live");
    if (!box) return;
    const html = this.liveHtml();
    if (box._html === html) return;
    this._keepScroll(() => {
      const tmp = document.createElement("div"); tmp.innerHTML = html;
      const fresh = tmp.firstElementChild; fresh._html = html;
      // the model: keep its loaded pictures (no flicker) and let the fill grow from the old level
      const was = box.querySelector(".obj"), now = fresh.querySelector(".obj");
      if (was && now) {
        const old = was.querySelectorAll("img");
        now.querySelectorAll("img").forEach((im, i) => { if (old[i]?.getAttribute("src") === im.getAttribute("src")) im.replaceWith(old[i]); });
      }
      const at = this.shadowRoot.activeElement, focused = box.contains(at) && [".big", ".pcam"].find(s => at.matches(s));
      const to = now?.style.getPropertyValue("--y");
      if (was && now) now.style.setProperty("--y", was.style.getPropertyValue("--y"));
      box.replaceWith(fresh);
      if (was && now) { fresh.offsetWidth; now.style.setProperty("--y", to); }
      this.bind(fresh);
      if (focused) fresh.querySelector(focused)?.focus({preventScroll: true});
    });
    const pc = this.shadowRoot.querySelector('.cell[data-s="printer"]'); if (pc) pc._html = undefined;
  }
  // the AMS row follows the print too; redrawn only when its live grams changed
  _renderAms() {
    const r = this.shadowRoot, cell = r.querySelector('.cell[data-s="ams"]');
    if (!cell || !this._data || this._liveKey() === this._amsKey) return;
    const at = r.activeElement;
    // not under the hand: an open drop-down is redrawn when the focus leaves
    if (at?.tagName === "SELECT" && cell.contains(at)) { this._later = true; return; }
    const all = () => [...cell.querySelectorAll("button,select")], i = all().indexOf(at);
    const html = this.sec_ams();
    this._redraw = true;
    this._keepScroll(() => { cell.innerHTML = html; cell._html = html; });
    this.bind(cell);
    if (i >= 0) all()[i]?.focus({preventScroll: true});
    this._redraw = false;
    this._fxSync();
  }

  // ---------------------------------------------------------------- spool effect (AMS and shelf)
  // The popped spool is an overlay of the whole card (not of the tile): it survives live redraws of the AMS row,
  // is not clipped by the tile and never takes a pointer event
  _fxListen() {
    const r = this.shadowRoot, spool = e => e.target?.closest?.("[data-fx]");
    const mouse = e => e.pointerType === "mouse";
    this._outside = e => { if (!e.composedPath().some(x => x.dataset?.fx)) this._unpop(); };
    r.addEventListener("pointerover", e => {
      if (e.target?.closest?.(".amswrap")) this._fxImages();
      const b = spool(e);
      if (!b || !mouse(e) || b.contains(e.relatedTarget)) return;
      this._mx = e.clientX;
      if (fxShelf(b.dataset.fx)) this._fxSoon(b.dataset.fx, e); else this._pop(b.dataset.fx);
    });
    r.addEventListener("pointerout", e => { const b = spool(e); if (b && mouse(e) && !b.contains(e.relatedTarget)) this._fxLeave(b.dataset.fx); });
    r.addEventListener("pointerdown", e => {
      this._swallow = false;
      const b = spool(e), key = b?.dataset.fx;
      if (e.target?.closest?.(".amswrap")) this._fxImages();
      // a pile opens and closes on the first tap, so a finger never pops it
      const pile = !mouse(e) && key?.startsWith("p:");
      if (pile) this._unpop();
      this._tp = b && !mouse(e) && !pile ? {id: e.pointerId, x: e.clientX, y: e.clientY, key, was: this._hot === key, slid: false} : null;
    });
    r.addEventListener("pointermove", e => {
      if (mouse(e)) {
        const b = spool(e), p = b && b.dataset.fx === this._hot && this._pops.find(x => x.key === this._hot);
        if (p && p.swung) { p.frame = Math.max(0, Math.min(7, p.frame + (e.clientX - this._mx) / Math.max(40, p.w) * 8)); this._fxDraw(p); }
        this._mx = e.clientX;
        // the pointer has to rest on a shelf spool: moving on starts the wait again
        const w = this._wait;
        if (w && b?.dataset.fx === w.key && Math.hypot(e.clientX - w.x, e.clientY - w.y) > 6) this._fxSoon(w.key, e, true);
        return;
      }
      const g = this._tp; if (!g || g.id !== e.pointerId) return;
      const dx = e.clientX - g.x, dy = e.clientY - g.y;
      // on the shelf a moving finger scrolls: no sliding from spool to spool there
      if (fxShelf(g.key)) { if (Math.hypot(dx, dy) > 10) g.slid = true; return; }
      if (!g.slid && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) g.slid = true;
      if (!g.slid) return;
      const under = r.elementFromPoint(e.clientX, e.clientY)?.closest?.(".slot")?.querySelector("[data-fx]");
      if (under) this._pop(under.dataset.fx);
    });
    r.addEventListener("pointerup", e => {
      const g = this._tp; this._tp = null;
      if (!g || g.id !== e.pointerId) return;
      // the first tap only shows the spool; a tap on the shown one opens its detail
      this._swallow = g.slid || !g.was;
      if (!g.slid) this._pop(g.key);
    });
    r.addEventListener("pointercancel", () => { this._tp = null; });
    r.addEventListener("click", e => { if (this._swallow && e.detail && spool(e)) { e.stopPropagation(); e.preventDefault(); } this._swallow = false; }, true);
    r.addEventListener("focusin", e => {
      const b = spool(e);
      if (!b || !b.matches(":focus-visible")) return;
      if (fxShelf(b.dataset.fx)) this._fxSoon(b.dataset.fx); else { this._fxImages(); this._pop(b.dataset.fx); }
    });
    r.addEventListener("focusout", e => { const b = spool(e); if (b && !this._redraw) this._fxLeave(b.dataset.fx); });
  }
  // a shelf spool pops only after a short rest, so sweeping over the shelf loads and paints nothing
  _fxSoon(key, e, again = false) {
    if (!again && this._wait?.key === key) return;
    this._fxWaitEnd();
    this._wait = {key, x: e?.clientX, y: e?.clientY, t: setTimeout(() => { this._wait = null; this._pop(key); }, FX_DELAY)};
  }
  _fxWaitEnd() { clearTimeout(this._wait?.t); this._wait = null; }
  _fxLeave(key) {
    if (this._wait?.key === key) this._fxWaitEnd();
    if (key === this._hot) this._unpop();
  }
  // the turn pictures are loaded only once somebody comes to the AMS (the body) and pops a spool (its fill level);
  // until then the spool is just enlarged
  _fxImages(lvl, fin) {
    if (!fxReady(lvl, fin)) Promise.all([...fxNames(lvl).map(fxLoad), ...(fxNoisy(lvl, fin) ? [fxNoise(fin)] : [])]).then(ims => { if (ims.every(Boolean)) { this._fxSync(); this._fxRun(); } });
  }
  _pop(key) {
    this._fxWaitEnd();
    if (this._hot === key || this._dlg) return;
    // on the shelf only the last spool fades out, older ones give their canvas back at once
    if (fxShelf(key)) for (const p of [...this._pops]) if (!p.to && p.key !== key && fxShelf(p.key)) this._fxDrop(p);
    for (const p of this._pops) p.to = 0;
    this._hot = key;
    let p = this._pops.find(x => x.key === key);
    if (!p) {
      const rest = fxShelf(key) ? 1 : 7;
      this._pops.push(p = {key, rest, T: 0, V: 0, frame: rest, t0: null, swung: false});
      fxLive.add(p); fxIdle();
    }
    p.to = 1; p.t0 = null; p.swung = stillMotion();
    this._fxSync();
    this._fxRun();
  }
  _unpop() {
    if (this._hot === null) return;
    this._hot = null;
    for (const p of this._pops) p.to = 0;
    this._fxMark();
    this._fxRun();
  }
  _fxDrop(p) {
    fxFree(p.el?.querySelector("canvas")); p.el?.remove(); p.btn?.classList.remove("fxon");
    this._pops = this._pops.filter(x => x !== p);
    fxLive.delete(p); fxIdle();
    if (this._hot === p.key) this._hot = null;
    this._fxMark();
  }
  _fxClear() {
    cancelAnimationFrame(this._raf); this._raf = 0; this._hot = null; this._tp = null;
    this._fxWaitEnd();
    for (const p of [...this._pops]) this._fxDrop(p);
  }
  // the button of a popped spool, found by value: pile keys hold any characters
  _fxButton(key, root = this.shadowRoot) { return [...root.querySelectorAll("[data-fx]")].find(x => x.dataset.fx === key); }
  // the neighbours of the popped AMS spool step back a little (the shelf stays as it is)
  _fxMark() {
    this.shadowRoot.querySelectorAll(".slot.hot,.amswrap.popping").forEach(x => x.classList.remove("hot", "popping"));
    const b = this._hot !== null && !fxShelf(this._hot) && this._fxButton(this._hot);
    if (b) { b.closest(".slot").classList.add("hot"); b.closest(".amswrap").classList.add("popping"); }
  }
  // (re)build the overlays over the spools as they are now: after a redraw, new grams or the pictures arriving
  _fxSync() {
    const card = this.shadowRoot.querySelector("ha-card");
    for (const p of [...this._pops]) {
      const btn = card && this._fxButton(p.key, card), reelEl = btn?.querySelector(".reel:not(.back)"), shelf = fxShelf(p.key);
      if (!reelEl) { this._fxDrop(p); continue; }
      if (!p.el?.isConnected) {
        fxFree(p.el?.querySelector("canvas"));
        p.el = document.createElement("div"); p.el.className = shelf ? "fx sh" : "fx"; p.el.setAttribute("aria-hidden", "true"); p.sig = "";
        let layer = card.querySelector(":scope > .fxlayer");   // clips at the card's edge without making the card scroll
        if (!layer) { layer = document.createElement("div"); layer.className = "fxlayer"; card.appendChild(layer); }
        layer.appendChild(p.el);
      }
      p.btn = btn;
      p.lvl = FX_LEVELS.reduce((best, v, i) => Math.abs(v - reelEl.dataset.pct) < Math.abs(FX_LEVELS[best] - reelEl.dataset.pct) ? i : best, 0);
      // an empty spool has no winding and needs the body only
      const lvl = reelEl.firstElementChild ? p.lvl : undefined;
      const fin = reelEl.dataset.fin;
      p.ready = fxReady(lvl, fin);
      // asked for the popped spool only, so the ones fading out cannot push each other out of the cache
      if (!p.ready && p.to) this._fxImages(lvl, fin);
      const label = this._fxLabel(p.key, btn.dataset.fxs);
      btn.classList.remove("fxon");   // measure and read the spool as it rests
      const a = reelEl.getBoundingClientRect(), c = card.getBoundingClientRect(), cs = getComputedStyle(reelEl);
      const w = a.width, h = a.height, left = a.left - c.left - card.clientLeft, top = a.top - c.top - card.clientTop;
      // the size too: the textures are painted for it
      const sig = [reelEl.outerHTML, label, p.ready, Math.round(w)].join("|");
      if (p.sig !== sig) {
        p.sig = sig;
        const v = k => cs.getPropertyValue(k).trim();
        // textures are sized after the face spool: on the shelf the one whose tile is as big as this one
        const fw = shelf ? w * FX_EW / FX_W : w, fh = shelf ? fw * 524 / 560 : h;
        const strip = p.ready && w ? fxStrip({lvl, fin, cs: reelEl.dataset.cs?.split(","), w: fw, h: fh, side: shelf && [w, h], c: v("--c"), a: +v("--a"), gloss: +v("--h")}) : null;
        fxFree(p.el.querySelector("canvas"));
        p.el.innerHTML = `<i class="shade"></i><div class="fxs"><i class="halo"></i>${strip ? '<span class="tn"></span>' : reelEl.outerHTML}</div><div class="fxl">${label}</div>`;
        const copy = p.el.querySelector(".fxs>.reel"); if (copy) copy.style.width = "100%";
        const tn = p.el.querySelector(".tn");
        if (tn) { tn.appendChild(strip); tn.style.filter = reelEl.style.filter; }
        p.el.style.setProperty("--g", btn.closest(".slot,.sp-item").style.getPropertyValue("--g") || "#8c8c8c");
      }
      btn.classList.add("fxon");
      // grown, the spool stays inside the card: the outer ones move inwards
      const room = card.clientWidth, half = w * FX_SCALE / 2, mid = left + w / 2;
      p.w = w; p.rise = h * .12;
      p.dx = Math.max(half + 2 - mid, Math.min(room - half - 2 - mid, 0));
      const s = p.el.querySelector(".fxs");
      Object.assign(s.style, {left: `${left}px`, top: `${top}px`, width: `${w}px`, height: `${h}px`});
      // the floor shadow stays where the spool stood and fades as it lifts off
      Object.assign(p.el.querySelector(".shade").style, {left: `${left + w * .12}px`, top: `${top + h * .86}px`, width: `${w * .8}px`, height: `${h * .13}px`});
      // the name above the grown spool; below it only where there is no room above (it never takes clicks)
      const l = p.el.querySelector(".fxl"); l.style.maxWidth = `${room - 8}px`; l.style.left = "0px";
      const lw = l.offsetWidth, lh = l.offsetHeight;
      let ly = top + h / 2 - p.rise - h * FX_SCALE * .4 - lh;
      if (ly < 2) ly = top + h / 2 - p.rise + h * FX_SCALE * .42;
      l.style.left = `${Math.max(4, Math.min(room - lw - 4, mid + p.dx - lw / 2))}px`; l.style.top = `${ly}px`;
      this._fxDraw(p);
    }
    this._fxMark();
  }
  // `id`: the spool in front, on the shelf (its stored grams, as the tile shows them)
  _fxLabel(key, id) {
    const shelf = fxShelf(key), info = (!shelf && this._data?.slots?.[key]) || {}, sp = this.spool(shelf ? id : info.spool_id);
    if (!sp) return `<b>${esc(info.tray?.type || "–")}</b>`;
    const g = g0(shelf ? sp.remaining_g : this._job().grams(key, sp));
    return `<b>${esc([this.typeName(sp), sp.brand].filter(Boolean).join(" "))}</b><span>${sp.color_name ? `${esc(sp.color_name)} · ` : ""}${g}</span>${sp.code ? `<small class="mono">${esc(sp.code)}</small>` : ""}`;
  }
  _fxDraw(p) {
    if (!p.el) return;
    const T = p.T, o = Math.max(0, Math.min(1, T));
    p.el.querySelector(".fxs").style.transform = `translate(${p.dx * T}px,${-p.rise * T}px) scale(${1 + (FX_SCALE - 1) * T})`;
    p.el.querySelector(".halo").style.opacity = o;
    p.el.querySelector(".shade").style.opacity = 1 - .6 * o;
    const l = p.el.querySelector(".fxl"); l.style.opacity = p.to ? o : 0;
    const tn = p.el.querySelector(".tn");
    if (tn) {
      const f = Math.round(p.frame);
      tn.firstElementChild.style.transform = `translateX(${-f * 12.5}%)`;
      tn.dataset.f = f;
    }
  }
  _fxRun() {
    if (this._raf || !this._pops.length) return;
    let last = performance.now();
    const step = ts => {
      const dt = Math.max(0, Math.min(.032, (ts - last) / 1000)), still = stillMotion();
      last = ts; let go = false;
      for (const p of [...this._pops]) {
        if (still) { p.T = p.to; p.V = 0; p.frame = p.rest; }
        else {   // a soft spring, and one swing to the other view (AMS: towards the side, shelf: to the front) and back
          p.V += ((p.to - p.T) * 170 - p.V * 21) * dt; p.T += p.V * dt;
          if (p.to && !p.swung && p.ready) {
            p.t0 ??= ts;
            const u = Math.min(1, (ts - p.t0) / FX_SWING);
            p.frame = p.rest + ((p.rest === 7 ? 2 : 7) - p.rest) * (1 - Math.cos(2 * Math.PI * u)) / 2;
            if (u < 1) go = true; else p.swung = true;
          } else if (!p.to) p.frame += (p.rest - p.frame) * Math.min(1, dt * 14);
        }
        if (Math.abs(p.to - p.T) > .002 || Math.abs(p.V) > .02) go = true; else { p.T = p.to; p.V = 0; }
        if (!p.to && !p.T) this._fxDrop(p); else this._fxDraw(p);
      }
      this._raf = go ? requestAnimationFrame(step) : 0;
    };
    this._raf = requestAnimationFrame(step);
  }
  // picture of the running print (cover_image of ha-bambulab), cropped to the object; loaded once per state of the
  // entity, a failed load is tried again only when the state or the signed address changes
  _cover() {
    const id = this._data?.printer?.entities?.cover_image, s = this.st("cover_image"), pic = s?.attributes?.entity_picture;
    if (!pic || ["unknown", "unavailable"].includes(s.state)) return null;
    const key = `${id}|${s.state}`;
    let c = this._cov;
    if (!c || c.key !== key || (c.err && c.pic !== pic)) {
      if (c?.img) URL.revokeObjectURL(c.img.url);
      c = this._cov = {key, pic, img: null, err: false};
      this._loadCover(c);
    }
    return c.img;
  }
  async _loadCover(c) {
    try {
      const r = await fetch(this._hass.hassUrl ? this._hass.hassUrl(c.pic) : c.pic);
      if (!r.ok) throw new Error(r.status);
      const bmp = await createImageBitmap(await r.blob()), {width: w, height: h} = bmp;
      const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
      const ctx = cv.getContext("2d", {willReadFrequently: true}); ctx.drawImage(bmp, 0, 0);
      const a = ctx.getImageData(0, 0, w, h).data;
      let x0 = w, y0 = h, x1 = -1, y1 = -1;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (a[(y * w + x) * 4 + 3] > 16) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = y; }
      if (x1 < 0) throw new Error("empty");
      const out = document.createElement("canvas"); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
      out.getContext("2d").drawImage(cv, -x0, -y0);
      const blob = await new Promise(res => out.toBlob(res));
      if (this._cov !== c || !blob) return;
      c.img = {url: URL.createObjectURL(blob), w: out.width, h: out.height};
      this._renderLive();
    } catch (e) { c.err = true; }
  }
  // cube: no picture of the running print, for a print the printer does not show
  _model(p, cube = false) {
    const img = cube ? null : this._cover(), label = fmt(this.t.modelPic, {p: Math.round(p)});
    const inner = img ? `<img class="ghost" src="${img.url}" alt=""><img class="done" src="${img.url}" alt="">` : CUBE("ghost") + CUBE("done");
    return `<div class="mdl" role="img" aria-label="${esc(label)}"><div class="glow m"></div><div class="obj" style="--ar:${img ? (img.w / img.h).toFixed(4) : (200 / 220).toFixed(4)};--y:${(100 - p).toFixed(1)}%">${inner}<i class="edge"></i></div></div>`;
  }
  // Wide layout: the prints list scrolls inside the height of the printer and AMS column,
  // so the shelf below starts right under the AMS and no empty space is left on the left.
  _fitHistory() {
    const r = this.shadowRoot, box = r.querySelector(".lay .hist"), main = r.querySelector(".lay:not(.one) > .col:not(.side)");
    if (!box) return;
    const wide = main && getComputedStyle(main).display !== "contents" && main.offsetHeight > 0;
    const h = wide ? `${Math.max(HIST_MIN, Math.floor(main.getBoundingClientRect().bottom - box.getBoundingClientRect().top))}px` : "";
    if (box.style.maxHeight !== h) box.style.maxHeight = h;
    // Scroll inside only when the height is capped; an uncapped scroll box swallowed the
    // wheel and touch scroll of the page (no overscroll-behavior: the page scrolls on at the end)
    const o = h ? "auto" : "";
    if (box.style.overflowY !== o) box.style.overflowY = o;
  }
  _observeLayout() {
    if (!window.ResizeObserver) return;
    this._ro ||= new ResizeObserver(() => requestAnimationFrame(() => { this._fitHistory(); this._fxSync(); }));
    this._ro.disconnect();
    const r = this.shadowRoot;
    for (const el of [r.querySelector(".lay > .col:not(.side)"), r.querySelector("ha-card")]) if (el) this._ro.observe(el);
  }
  // The page must not move when parts of the card are redrawn (Safari has no scroll anchoring):
  // remember the scroll position of every scrolling ancestor and put it back after the change.
  _keepScroll(fn) {
    const keep = [];
    let n = this;
    while (n) {
      if (n.nodeType === 1 && n.scrollHeight > n.clientHeight && n.scrollTop > 0) keep.push([n, n.scrollTop]);
      n = n.parentNode || n.host;
    }
    const se = document.scrollingElement;
    if (se && !keep.some(([e]) => e === se)) keep.push([se, se.scrollTop]);
    fn();
    for (const [e, top] of keep) if (Math.abs(e.scrollTop - top) > 1) e.scrollTop = top;
  }

  // The print as the printer shows it: progress, grams per slot, the slots used and the one feeding now.
  // The inventory is only reduced when a print ends, so grams() takes off what is printed already
  _job() {
    const d = this._data, wg = this.st("print_weight");
    const status = (this.st("print_status")?.state || "unknown").toLowerCase(), running = RUNNING.includes(status);
    const p = PREPARING.includes(status) ? 0 : Math.max(0, Math.min(100, num(this.st("print_progress")?.state) ?? (num(d.job?.progress) || 0)));
    const weight = num(wg?.state) || d.job?.total || 0;
    const per = {};
    for (const [k, v] of Object.entries(wg?.attributes || {})) { const m = k.match(/^AMS (\d+) Tray (\d+)$/i); const g = num(v); if (!g) continue; const sl = m ? (m[1] === "1" ? m[2] : `${m[1]}-${m[2]}`) : /^external/i.test(k) ? "ext" : null; if (sl) per[sl] = (per[sl] || 0) + g; }
    const active = Object.entries(d.slots || {}).filter(([, v]) => v.tray?.active).map(([k]) => k);
    let used = active;
    if (running) {
      if (!Object.keys(per).length) for (const [k, v] of Object.entries(d.job?.weights || {})) { const g = num(v); if (g) per[k] = g; }
      const order = Object.keys(d.slots || {});
      used = [...new Set([...Object.keys(per), ...active])].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    }
    // grams of the whole print from this slot, and what of them is still to be printed
    const needOf = sl => used.includes(sl) ? per[sl] ?? (used.length === 1 ? weight : 0) : 0;
    const still = sl => running ? needOf(sl) * (1 - p / 100) : 0;
    // after a spool change in the slot only what was printed since then came from the spool in it
    const usedNow = sl => running ? needOf(sl) * Math.max(0, p - (num([...(d.job?.swaps || [])].reverse().find(x => x.slot === sl)?.progress) || 0)) / 100 : 0;
    const grams = (sl, sp) => Math.max(0, (num(sp?.remaining_g) || 0) - usedNow(sl));
    return {status, running, p, weight, active, used, need: needOf, still, grams};
  }
  // changes when the live grams of a slot change
  _liveKey() {
    const job = this._job();
    return Object.entries(this._data.slots || {}).map(([k, v]) => Math.round(job.grams(k, this.spool(v.spool_id)))).join(" ");
  }

  sec_overview() {
    const t = this.t, d = this._data, s = d.summary || {}, m = (d.months || [])[0] || {grams: 0, prints: 0, cost: 0}, low = d.low || [], few = this.lowSpools();
    const mass = g => { const v = num(g) || 0; return v >= 1000 ? `${this._n(v / 1000, 1)} kg` : g0(v); };
    const status = (this.st("print_status")?.state || "").toLowerCase(), running = RUNNING.includes(status) && d.job, alert = alertOf(this.st("print_status"));
    const last = (d.prints || []).find(p => !p.reverted);
    const tile = (label, value, sub, color, width = 100, cls = "") => `<div class="kpi${cls ? ` ${cls}` : ""}"><div class="l">${cls ? ALERT_ICON[cls] : ""}${esc(label)}</div><div class="v mono">${esc(value)}</div><div class="s" title="${esc(sub)}">${esc(sub) || "&nbsp;"}</div><i style="width:${width}%;background:${color}"></i></div>`;
    const p = running || alert ? this._job().p : 0;
    const task = this.st("subtask_name")?.state, jobName = d.job?.name || (task && !["unknown","unavailable"].includes(task) ? task : "");
    return `<div class="kpis">
      ${tile(t.stock, mass(s.total_g), `${s.spools ?? 0} ${t.spools}${s.value ? ` · ${this.money(s.value)}` : ""}`, "#30a46c")}
      ${tile(t.month, mass(m.grams), `${m.prints || 0} ${t.printsN} · ${this.money(m.cost)}`, "#3e8ed0")}
      ${tile(t.low, String(low.length), low.length ? low.map(g => [g.color_name, g.material].filter(Boolean).join(" ")).join(", ") : few.length ? `${t.lowSpools} · ${few.length}` : fmt(t.allAbove, {g: g0(d.threshold)}), low.length ? "#f5a524" : "#30a46c")}
      ${alert ? tile(t.st[status] || status, `${Math.round(p)} %`, jobName, ALERT_COLOR[alert], p, alert)
        : running ? tile(t.st[status] || status, `${Math.round(p)} %`, d.job.name || "", progressColor(this._config.progress_color, p) || "var(--bfo-accent)", p)
        : tile(t.lastPrint, last ? g0(last.total_g) : "–", last?.name || "", "var(--secondary-text-color)", last ? 100 : 0)}
    </div>`;
  }

  // the + and menu buttons at the right of a heading
  headButtons() {
    const t = this.t;
    return `<button class="ib add" data-add="1" title="${esc(t.add)}" aria-label="${esc(t.add)}">${icon("plus")}</button><button class="ib" data-menu="1" title="${esc(t.fnAll)}" aria-label="${esc(t.fnAll)}">${icon("menu")}</button>`;
  }
  sec_printer() {
    const t = this.t, d = this._data, due = (d.maint || []).filter(x => x.due);
    const mb = d.print_hours != null || (d.maint || []).length ? `<button class="b s" data-maint="1" ${due.length ? `style="color:${ALERT_COLOR.pause}"` : ""} title="${esc(due.length ? due.map(x => this.maintName(x)).join("\n") : t.maintT)}">🔧 ${this._n(d.print_hours, 1)} h</button>` : "";
    return `<div class="sec"><h2 class="ph"><span class="nm">${esc(d.printer?.name || t.printer)}</span><span class="sp"></span>${mb}${this.headButtons()}</h2>${this.plateRow()}${this.liveHtml()}</div>`;
  }
  // another spool with enough filament for a slot that is short (snapshot `subs`)
  subSpoolHtml(id) {
    const sp = this.spool(id);
    if (!sp) return "";
    const place = sp.slot ? this.slotName(sp.slot) : sp.elsewhere || sp.location;
    const text = fmt(this.t.subSpool, {spool: [[sp.code, this.name(sp)].filter(Boolean).join(" "), g0(sp.remaining_g), place].filter(Boolean).join(" · ")});
    return `<button class="subsp" data-open="${esc(sp.id)}"><span class="dot" style="background:${hex(sp.color)}"></span><span>${esc(text)}</span></button>`;
  }
  // the side panel's camera view takes another entity, period and size
  _camRole() { return "camera"; }
  get _camEvery() { return CAM_MS; }
  get _camSize() { return [640, 360]; }
  // camera picture of the printer section (option camera_entity): a still, fetched from liveHtml while the card is
  // on screen, at most once in CAM_MS (no timers); the one <img> lives outside the html so redraws do not flicker
  _camera() {
    const role = this._camRole(), id = this._data?.printer?.entities?.[role], s = this.st(role), pic = s?.attributes?.entity_picture;
    if (this._cam && this._cam.id !== id) this._dropCam();
    if (!pic || ["unknown", "unavailable"].includes(s.state)) return null;
    const c = this._cam ||= {id, img: null, url: "", at: 0, busy: false, t: ""};
    if (!c.busy && Date.now() - c.at >= this._camEvery && this._camSeen()) this._loadCam(c, pic);
    return c.img ? c : null;
  }
  _camSeen() {
    if (!this.isConnected || document.visibilityState !== "visible") return false;
    const r = (this.shadowRoot.getElementById("live") || this).getBoundingClientRect();
    return r.bottom > -200 && r.top < innerHeight + 200 && r.right > -200 && r.left < innerWidth + 200;
  }
  async _loadCam(c, pic) {
    c.busy = true; c.at = Date.now();
    let url = "";
    try {
      const u = `${pic}${pic.includes("?") ? "&" : "?"}width=${this._camSize[0]}&height=${this._camSize[1]}&_=${c.at}`;
      const r = await fetch(this._hass.hassUrl ? this._hass.hassUrl(u) : u, {cache: "no-store", signal: AbortSignal.timeout?.(30000)});
      if (!r.ok) throw new Error(r.status);
      url = URL.createObjectURL(await r.blob());
      const img = new Image(); img.alt = ""; img.src = url;
      await img.decode();
      if (this._cam !== c) return;
      c.img?.replaceWith(img);
      if (c.url) URL.revokeObjectURL(c.url);
      c.img = img; c.url = url;
      c.t = new Date().toLocaleTimeString(this._hass?.language, {hour: "2-digit", minute: "2-digit"});
      this._renderLive();
    } catch (e) { if (this._cam === c && !c.img) this._camFailed?.(c); }   // else the old picture stays, its time shows its age
    finally { if (url && c.url !== url) URL.revokeObjectURL(url); c.busy = false; }
  }
  _dropCam() { if (this._cam?.url) URL.revokeObjectURL(this._cam.url); this._cam = null; }
  camHtml() {
    const c = this._camera(), l = c && esc(this.t.camLive);
    return c ? `<button class="pcam" data-camera="1" title="${l}" aria-label="${l}"><span class="mono">${esc(c.t)}</span></button>` : "";
  }
  liveHtml() {
    const t = this.t, d = this._data, S = k => this.st(k);
    const job = this._job(), {status, running, p, weight, active, used} = job;
    const alert = alertOf(S("print_status")), badge = ALERT[status];
    const num_ = a => num(S(a)?.state);
    const temp = a => { const x = num_(a); return x == null ? "–" : `${Math.round(x)} °C`; };
    const pill = `<span class="pill ${badge ? `al ${badge}` : running ? "run" : ""}">${badge ? ALERT_ICON[badge] : ""}${esc(t.st[status] || status)}</span>`;
    // nothing is printing: one line
    if (!running && !alert) {
      const last = (d.prints || []).find(x => !x.reverted), quiet = status === "idle" || status === "finish";
      const temps = [["nozzle_temp", t.nozzle], ["bed_temp", t.bed]].filter(([k]) => num_(k) != null).map(([k, l]) => `<span class="muted">${esc(l)} ${temp(k)}</span>`).join("");
      return `<div id="live"><div class="idle">${badge ? pill : `<span class="sd${quiet ? "" : " off"}"></span><b>${esc(quiet ? t.ready : t.st[status] || status)}</b>`}
        ${last ? `<span class="muted">${esc(t.lastPrint)}: ${esc(last.name || "—")} · ${g0(last.total_g)}${last.cost ? ` · <span title="${esc(this.costText(last.cost))}">${this.money(last.cost.total)}</span>` : ""}</span>` : ""}${temps}</div></div>`;
    }
    const task = S("subtask_name")?.state;
    const remMin = this._remMin();
    const end = S("end_time")?.state;
    const endTxt = end && !["unknown","unavailable"].includes(end) ? new Date(end).toLocaleTimeString(this._hass?.language, {hour: "2-digit", minute: "2-digit"}) : "–";
    const tgt = (label, b) => { const y = num_(b); return y ? `${label} · ${t.target} ${Math.round(y)}` : label; };
    const layer = num_("current_layer"), layers = num_("total_layers");
    const pc = alert ? ALERT_COLOR[alert] : progressColor(this._config.progress_color, p);
    const needs = running ? weight * (1 - p / 100) : 0;
    // cost: expected for the running print, otherwise the last recorded one
    const jc = running ? d.job_cost : null, cc = jc || (d.prints || []).find(x => !x.reverted && x.cost)?.cost;
    let feed = "", short = false;
    if (running) for (const sl of used) {
      const slot = d.slots?.[sl] || {};
      const sp = this.spool(slot.spool_id), on = active.includes(sl);
      const need = job.still(sl);
      const rem = sp ? job.grams(sl, sp) : null;
      const bad = rem != null && rem < need;
      short ||= bad;
      feed += `<div class="feed ${bad ? "bad" : ""} ${on ? "now" : ""}"><div class="row"><span><span class="dot" style="background:${hex(sp?.color || slot.tray?.color)}"></span> <b>${esc(this.slotName(sl))}</b>${sp ? ` · ${esc(this.name(sp))}` : ""}${on && used.length > 1 ? ` <span class="on">${t.printing}</span>` : ""}</span>
        <span class="mono">${sp ? `${g0(rem)} / ${g0(need)}` : g0(need)}</span></div>
        ${sp ? `<div class="bar" style="--c:${hex(sp.color)}"><i style="width:${Math.min(100, rem / Math.max(1, num(sp.net_g) || 1000) * 100)}%"></i></div>` : ""}
        ${bad ? `<div class="bad-t">${esc(fmt(t.notEnough, {g: Math.ceil(need - rem)}))}</div>${this.subSpoolHtml(d.subs?.[sl])}` : ""}</div>`;
    }
    if (used.length < 2 && !short) feed = "";
    else if (used.length > 1) feed = `<div class="feedh muted">${esc(t.bySlot)}</div>` + feed;
    // the big spool: the one feeding now
    const at = active[0] ?? used[0], slot = d.slots?.[at] || {}, sp = this.spool(slot.spool_id), tray = slot.tray || {};
    const now = sp ? job.grams(at, sp) : 0;
    const col = sp ? hex(sp.color) : !tray.empty && tray.color ? hex(tray.color) : "#888888";
    const big = reel(sp, "100%", {face: true, ams: tray.empty ? null : tray.color, finish: sp?.finish, g: sp ? now : undefined});
    const bigLabel = sp ? `${this.label(sp)} · ${g0(now)}` : at ? this.slotName(at) : t.none;
    const what = sp ? `<b>${esc([this.typeName(sp), sp.brand].filter(Boolean).join(" "))}</b>${sp.color_name ? `, ${esc(sp.color_name)}` : ""}` : !tray.empty && tray.type ? `<b>${esc(tray.type)}</b>` : "";
    const fact = (v, l, cls = "") => `<div${cls}><dt>${esc(l)}</dt><dd>${v}</dd></div>`;
    const cam = this.camHtml();
    return `<div id="live"><div class="stw" style="--f:${col};--g:${glowOf(col)}"><div class="glow"></div><div class="stage${cam ? " wc" : ""}">
      <button class="big" data-open="${esc(sp?.id || "")}" ${sp ? "" : "disabled"} title="${esc(bigLabel)}" aria-label="${esc(bigLabel)}">${big}</button>
      <div class="say">${pill}
        <div class="job">${esc(task && !["unknown","unavailable"].includes(task) ? task : "–")}</div>
        <div class="pct"${pc ? ` style="color:${pc}"` : ""}>${Math.round(p)} %</div>
        <p class="tm${alert ? ` ${alert}` : ""}"><b>${this._hm(remMin)}</b> ${esc(t.left)}${running ? ` · ${esc(t.doneAt)} <b>${endTxt}</b>` : ""}</p>
        ${alert ? `<div class="alertbar ${alert}" role="status">${ALERT_ICON[alert]}<span>${esc(alert === "pause" ? t.pausedHint : t.failedHint)}</span></div>` : ""}
        ${what ? `<p class="fl">${what}${sp && running ? `<br>${esc(fmt(t.onSpool, {g: g0(now), r: g0(Math.max(0, now - job.still(at)))}))}` : ""}</p>` : ""}
      </div>
      ${this._model(p)}
      ${cam}
    </div></div>
    <dl class="facts">
      ${fact(layers ? `${layer ?? "–"} / ${layers}` : "–", t.layer)}
      ${fact(g0(weight), t.perJob)}
      ${fact(running ? g0(needs) : "–", t.needs)}
      ${fact(temp("nozzle_temp"), tgt(t.nozzle, "target_nozzle_temp"))}
      ${fact(temp("bed_temp"), tgt(t.bed, "target_bed_temp"))}
      ${fact(cc ? `${jc ? "≈ " : ""}${this.money(cc.total)}` : "–", running ? t.cost : t.lastCost)}
    </dl>
    ${cc ? `<div class="costline muted">${esc(this.costText(cc))}</div>` : ""}
    ${feed ? `<div class="feeds">${feed}</div>` : ""}</div>`;
  }

  // minutes left of the print, whatever unit the sensor has; null when unknown
  _remMin() {
    const s = this.st("remaining_time"), v = num(s?.state), unit = s?.attributes?.unit_of_measurement;
    return v == null ? null : unit === "h" ? v * 60 : unit === "s" ? v / 60 : v;
  }
  _hm(m) { return m == null ? "–" : (m >= 60 ? `${Math.floor(m / 60)} h ${Math.round(m % 60)} min` : `${Math.round(m)} min`); }
  // at or under the low limit of the spool
  _isLowG(sp, g) { return g <= (num(sp.low_g) ?? num(this._data?.threshold) ?? 0); }

  dryDue(s) { const n = num(this._data?.dry_days) || 0, a = daysSince(s?.dried); return n > 0 && a !== null && a >= n; }

  // the question of a slot whose filament changed or is unknown
  warnHtml(slot, info, name = "") {
    const t = this.t, d = this._data, sp = this.spool(info.spool_id), mm = info.mismatch;
    if (!mm) return "";
    const cands = (mm.candidates || []).map(code => (d.spools || []).find(x => x.code === code)).filter(Boolean).slice(0, 2);
    return `<div class="warn ${mm.problem ? "" : "info"}">${name ? `<span>${esc(name)}</span>` : ""}<b>${esc(sp ? fmt(t.changed, {n: sp.color_name || sp.code}) : fmt(t.unknown, {t: mm.type || ""}))}</b>
          ${cands.map(c => `<button class="b s" data-pick="${esc(slot)}" data-id="${esc(c.id)}">${esc(fmt(t.isIt, {n: `${c.code} ${this.name(c)}`}))}</button>`).join("")}
          <button class="b" data-fromams="${esc(slot)}">${t.addAms}</button></div>`;
  }
  // the spools a slot can take; `sp` is in it now and has `g` grams left
  _slotOpts(sp, g) {
    const active = (this._data.spools || []).filter(isActive);
    return `<option value="">${this.t.none}</option>` + active.concat(sp && !active.includes(sp) ? [sp] : [])
      .map(x => `<option value="${esc(x.id)}" ${sp && x.id === sp.id ? "selected" : ""}>${esc(this.label(x))} · ${g0(x === sp ? g : x.remaining_g)}</option>`).join("");
  }
  slotHtml(slot, info, job) {
    const t = this.t, d = this._data, sp = this.spool(info.spool_id), tray = info.tray || {};
    const g = sp ? job.grams(slot, sp) : 0;
    const opts = this._slotOpts(sp, g);
    const ext = slot.startsWith("ext");
    const col = sp ? hex(sp.color) : !tray.empty && tray.color ? hex(tray.color) : "";
    // what is left of the spool: red under the low limit, orange under 35 %
    let left = "", low = false;
    if (sp) {
      const f = Math.max(0, Math.min(1, g / (num(sp.net_g) || 1000))), pc = Math.round(f * 100);
      low = this._isLowG(sp, g);
      const label = fmt(t.leftPct, {p: pc});
      left = `<div class="lvl" role="img" aria-label="${esc(label)}" title="${esc(label)}"><span class="bar"><i style="width:${pc}%;--c:${low ? "#e5484d" : f < 0.35 ? "#f5a524" : "#30a46c"}"></i></span><span class="mono">${pc} %</span></div>`;
    }
    const name = ext ? extName(t, slot) : info.label;
    const frame = tray.active ? activeFrame(this._config.active_spool_color, col) : "", sty = [col ? `--g:${glowOf(col)}` : "", frame].filter(Boolean).join(";");
    // a spool to show (also an unknown one in the colour the AMS reports) can be looked at; an empty slot cannot
    const fx = !!sp || (!tray.empty && !!tray.color);
    const bl = sp ? this.label(sp) : fx && tray.type ? `${name}: ${tray.type}` : name;
    const short = String(name).split(" · ").pop();
    return `<div class="slot ${tray.active ? "on" : ""}${info.mismatch ? " mm" : ""}"${sty ? ` style="${sty}"` : ""}>
      <div class="hd"><span class="hf">${esc(name)}</span><span class="hs">${esc(short)}</span></div>
      <button class="open" data-open="${esc(sp?.id || "")}"${fx ? ` data-fx="${esc(slot)}"` : " disabled"} title="${esc(bl)}" aria-label="${esc(bl)}">${reel(sp, "min(132px,100%)", {face: true, ams: tray.empty ? null : tray.color, finish: sp?.finish, g: sp ? g : undefined})}${tray.active ? `<span class="on">${t.printing}</span>` : ""}</button>
      ${sp ? `<div class="g${low ? " lo" : ""}">${g0(g)}</div>${left}<div><b>${esc(this.typeName(sp))}</b> <span class="br">${esc(sp.brand || "")}</span></div><div class="muted cd">${esc(sp.color_name || "")} <span class="mono">${esc(sp.code || "")}</span></div>${this.dryDue(sp) ? `<div class="drychip" title="${esc(t.dried)}: ${esc(sp.dried)}, ${esc(fmt(t.daysAgo, {n: daysSince(sp.dried)}))}">${t.dryDue}</div>` : ""}`
           : `<div class="muted">${tray.empty ? "" : `<span class="dot" style="background:${hex(tray.color)}"></span> `}<span class="rp">${t.reports}: </span>${tray.empty ? t.empty : esc(tray.type || "–")}</div>`}
      ${this.warnHtml(slot, info)}
      <div class="slw"><select data-assign="${esc(slot)}" aria-label="${esc(name)}">${opts}</select><span class="selc mono" aria-hidden="true">${esc(sp?.code || "—")}</span></div>
    </div>`;
  }
  sec_ams() {
    const t = this.t, slots = Object.entries(this._data.slots || {});
    const ams = slots.filter(([k]) => !k.startsWith("ext"));
    const ext = this._config.hide_external === true ? [] : slots.filter(([k]) => k.startsWith("ext"));
    // one box per AMS unit: '1'..'9' = AMS 1, '2-1' = AMS 2, 'ht1' = AMS HT 1
    const units = [];
    for (const e of ams) {
      const k = e[0], u = k.startsWith("ht") ? "HT " + k.slice(2) : k.includes("-") ? k.split("-")[0] : "1";
      let box = units.find(b => b.u === u);
      if (!box) units.push(box = {u, slots: []});
      box.slots.push(e);
    }
    const many = units.length > 1, job = this._job();
    this._amsKey = this._liveKey();
    // the external spool gets an empty footer beside units that have one, so the drop-downs stay in one line
    const foot = many || ams.some(([, v]) => v.tray?.active) || units.some(u => this._humFoot(u.u));
    const unitBox = box => {
      // more than four slots (AMS 3P, 3H …): all in one row where it fits, else in centred rows
      const feeding = box.slots.find(([, v]) => v.tray?.active), n = box.slots.length, big = n > 4;
      const mid = n <= 6 ? 3 : n <= 8 ? 4 : 5, small = n <= 6 || n === 9 ? 3 : 4;
      return `<div class="ams${box.u.startsWith("HT") ? " ht" : ""}${big ? ` g n${n}` : ""}" style="--n:${n};--m:${big ? mid : Math.min(2, n)}${big ? `;--sm:${small}` : ""}"><div class="slots">${box.slots.map(([k, v]) => this.slotHtml(k, v, job)).join("")}</div>
        ${big && box.slots.some(([, v]) => v.mismatch) ? `<div class="gwarns">${box.slots.map(([k, v]) => this.warnHtml(k, v, v.label)).join("")}</div>` : ""}
        <div class="amsfoot">${many ? `<span>AMS ${esc(box.u)}</span>` : ""}${this._humFoot(box.u)}${feeding ? `<span>${esc(fmt(t.feeds, {s: feeding[1].label}))}</span>` : ""}</div></div>`;
    };
    return `<div class="sec"><h2>${this._config.hide_external === true ? "AMS" : t.ams}${this._humHead()}</h2><div class="amswrap${many ? " many" : ""}${units.some(u => u.slots.length > 4) ? " big-u" : ""}">
      ${units.map(unitBox).join("")}
      ${ext.map(([k, v]) => `<div class="extbox">${this.slotHtml(k, v, job)}${foot ? `<div class="amsfoot" aria-hidden="true">&nbsp;</div>` : ""}</div>`).join("")}
    </div>${this._data.unassigned_g > 0 ? `<p class="muted">${g0(this._data.unassigned_g)} ${t.unassigned}</p>` : ""}</div>`;
  }

  sec_code() {
    const t = this.t, r = this._codeRes;
    let res = "";
    if (r && r.spool) {
      const s = r.spool;
      res = `<div class="found">${reel(s, 84, {face: true, finish: s.finish})}<div style="flex:1;min-width:160px"><b class="mono">${esc(s.code)}</b> · ${esc(this.name(s))}<div class="muted">${esc([s.brand, g0(s.remaining_g), s.slot ? fmt(t.inSlot, {s: this.slotName(s.slot)}) : ""].filter(Boolean).join(" · "))}</div></div>
        <div class="acts"><span class="muted" style="align-self:center">${t.toSlot}:</span>${Object.entries(this._data.slots || {}).map(([k, v]) => `<button class="b ${s.slot === k ? "" : "s"}" data-codeslot="${esc(k)}">${esc(k.startsWith("ext") ? extName(t, k) : k)}</button>`).join("")}
        <button class="b s" data-weigh="${esc(s.id)}">${t.weigh}</button><button class="b s" data-edit="${esc(s.id)}">${t.edit}</button></div></div>`;
    } else if (r && r.code) {
      res = `<div class="found"><span>${esc(fmt(t.notFound, {c: r.code}))}</span><button class="b" data-newcode="${esc(r.code)}">${esc(fmt(t.newWithCode, {c: r.code}))}</button></div>`;
    }
    return `<div class="sec"><h2>${t.code}</h2><form class="codebar" id="codef"><input id="code" autocomplete="off" placeholder="${esc(t.codePh)}" value="${esc(this._code)}"><button class="b" type="submit">OK</button></form>
      ${res || `<div class="muted" style="margin-top:6px">${t.codeHint}</div>`}</div>`;
  }
  findCode(c) {
    const k = codeKey(c); if (!k) return null;
    const hit = (this._data.spools || []).filter(s => codeKey(s.code) === k || (s.old_codes || []).some(c => codeKey(c) === k));
    return hit.find(isActive) || hit.find(s => !s.archived) || hit[0] || null;
  }

  sec_low() {
    const t = this.t, low = this._data.low || [];
    return `<div class="sec"><h2>${t.low} <span class="n">· ${low.length}</span><span class="sp"></span>${this._sections.includes("shelf") ? "" : `<button class="b s" data-add="1">+ ${t.add}</button>`}</h2>
      ${low.length ? this.lowRows() : `<div class="muted">${esc(fmt(t.allAbove, {g: g0(this._data.threshold)}))}</div>`}${this.lowSpoolsHtml()}</div>`;
  }
  // one row per colour that runs low
  lowRows() {
    const t = this.t;
    return (this._data.low || []).map(g => `<div class="lowrow"><span class="dot" style="background:${hex(g.color)}"></span><span class="sp"><b>${esc([g.color_name, g.material].filter(Boolean).join(" "))}</b> <span class="muted">· ${g.spools} ${g.spools === 1 ? t.spool1 : t.spoolsN} · ${esc((g.codes || [g.code]).filter(Boolean).join(", "))}</span></span><span class="mono">${g0(g.total_g)}</span>${this.ordChip(g.key)}</div>`).join("");
  }
  // "ordered" mark of a colour running low (also set from the phone notification); tap to switch it
  ordChip(key) {
    if (!key) return "";
    const t = this.t, when = (this._data.ordered || {})[key];
    const d = when ? new Date(when + "T12:00:00").toLocaleDateString(this._hass?.language, {day: "numeric", month: "numeric"}) : "";
    return `<button class="ordc ${when ? "on" : ""}" data-ord="${esc(key)}" title="${esc(when ? fmt(t.ordered, {d}) : t.markOrdered)}">${esc(when ? fmt(t.ordered, {d}) : t.markOrdered)}</button>`;
  }
  // single spools at or under their limit (own limit, else the threshold), even when the colour line has enough
  lowSpools() {
    const d = this._data, limit = x => num(x.low_g) ?? num(d.threshold) ?? 0;
    return (d.spools || []).filter(x => isActive(x) && (num(x.remaining_g) || 0) <= limit(x))
      .sort((a, b) => (num(a.remaining_g) || 0) - (num(b.remaining_g) || 0));
  }
  lowSpoolsHtml() {
    const t = this.t, few = this.lowSpools();
    if (!few.length) return "";
    const shown = this._lowAll ? few : few.slice(0, LOW_SHORT);
    return `<div class="lowh">${esc(t.lowSpools)} <span class="n">· ${few.length}</span></div>
      ${shown.map(x => `<div class="lowrow sg" data-open="${esc(x.id)}"><span class="dot" style="background:${hex(x.color)}"></span><span class="sp"><b class="mono">${esc(x.code || "")}</b> <span class="muted">· ${esc([x.color_name, x.material, x.brand].filter(Boolean).join(" "))}${x.slot ? ` · ${esc(this.slotName(x.slot))}` : ""}</span></span><span class="mono">${g0(x.remaining_g)}</span></div>`).join("")}
      ${few.length > LOW_SHORT ? `<button class="b s lowmore" data-lowmore="1">${this._lowAll ? t.showLess : `${t.showMore} (${few.length - LOW_SHORT})`}</button>` : ""}`;
  }

  // identical spools (brand, material, finish, colours) in stock lie on one pile; empty ones stay single
  piles(items) {
    const out = [], at = {};
    for (const x of items) {
      if (!isActive(x)) { out.push([x]); continue; }
      const k = stackKey(x);
      if (at[k] == null) { at[k] = out.length; out.push([]); }
      out[at[k]].push(x);
    }
    return out;
  }

  pileTile(b, low, byBrand, open = false, byType = false) {
    const t = this.t, x = b[0], total = b.reduce((a, y) => a + (num(y.remaining_g) || 0), 0);
    // in front: the spool in a slot, else the open one with the least left
    const cur = b.find(y => y.slot) || b.slice().sort((p, q) => (num(p.remaining_g) || 0) - (num(q.remaining_g) || 0))[0];
    const pct = Math.max(0, Math.min(100, (num(cur.remaining_g) || 0) / (num(cur.net_g) || 1000) * 100));
    const isLow = this.isLow(cur, low);
    const disp = this._config.shelf_display === true;   // no codes, not a button
    const cnt = `<span class="cnt">${open ? "▴ " : ""}×${b.length}</span>`;
    const tag = disp ? `<div class="sp-item ro stk" style="--g:${glowOf(hex(cur.color))}" title="${esc([this.name(x), x.brand].filter(Boolean).join(" · "))}">`
      : `<button class="sp-item stk ${open ? "on" : ""}" data-stack="${esc(stackKey(x))}" data-fx="p:${esc(stackKey(x))}" data-fxs="${esc(cur.id)}" style="--g:${glowOf(hex(cur.color))}" title="${esc(open ? t.collapse : [this.label(x), ...(cur.rating?.stars ? [`★ ${cur.rating.stars}`] : []), ...b.map(y => `${y.code} · ${g0(y.remaining_g)}`)].join("\n"))}">`;
    return `${tag}${pile(b, cur)}
      ${byType ? `<span class="tn">${esc(x.color_name || x.material)}${cnt}</span>${disp ? "" : `<span class="cd mono">${esc(b.map(y => y.code).filter(Boolean).slice(0, 3).join(" "))}</span>`}`
        : `<span class="tn">${esc(this.typeName(x))}${cnt}</span>${byBrand || !x.brand ? "" : `<span class="br">${esc(x.brand)}</span>`}<span class="br">${esc(x.color_name || "")}</span>`}
      <span class="gg ${isLow ? "lo" : ""}">${g0(total)}</span><span class="bar"><i style="width:${pct.toFixed(0)}%;background:${isLow ? "#e5484d" : "#30a46c"}"></i></span>${cur.slot ? `<span class="sl">${esc(this.slotName(cur.slot))}</span>` : ""}${rateChip(cur, this._hass?.language)}</${disp ? "div" : "button"}>`;
  }

  // a spool is shown as low when its colour runs low or it is at its own limit (else the threshold)
  isLow(x, lines) { return lines.has(x.line) || (isActive(x) && (num(x.remaining_g) || 0) <= (num(x.low_g) ?? num(this._data.threshold) ?? 0)); }

  _shelfName() { return this.t.shelf; }
  // the row of tool pills; `check` is the stock check pill, "" while nothing is stale
  _shelfTools(tb, check) {
    const t = this.t;
    return `<div class="tools tbar">${tb('data-cam="1"', "cam", t.camera)}${tb('data-sect="code"', "qr", t.code)}${tb('data-import="1"', "imp", t.importCsv)}${tb('data-export="1"', "exp", t.exportCsv)}${this._data.fm ? tb('data-fm="1"', "box", t.fm) : ""}${check}${tb('data-menu="1"', "menu", t.fnAll)}</div>`;
  }
  // heading of a group of the shelf grouped by rating ("0" = not rated)
  _rateHead(n) { const rt = rateText(this._hass?.language); return +n ? `<span class="rhs" role="img" aria-label="${esc(fmt(rt.nOf5, {n}))}">${starsText(+n)}</span>` : esc(rt.none); }
  sec_shelf() {
    // display only (card option, for a wall screen): no controls, no spool codes, nothing to tap
    const disp = this._config.shelf_display === true;
    const t = this.t, d = this._data, q = disp ? "" : this._q.trim().toLowerCase(), s = d.summary || {};
    const all = (d.spools || []).filter(x => !x.archived);
    const mats = [...new Set(all.filter(isActive).map(x => matBase(x.material)))].sort(byMaterial);
    let list = all.filter(x => (!disp && this._showEmpty) || isActive(x));
    if (this._mat) list = list.filter(x => matBase(x.material) === this._mat);
    const brandOf = x => String(x.brand || "").trim();
    const brands = [...new Set(all.map(brandOf).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    if (this._brand) list = list.filter(x => brandOf(x) === this._brand);
    const byBrand = this._by === "brand", byColor = this._by === "color", byType = this._by === "type", byRating = this._by === "rating";
    const typeKey = x => [brandOf(x), this.typeName(x)].filter(Boolean).join(" ");
    const cgs = CG.filter(g => all.some(x => isActive(x) && colorGroup(x.color) === g));
    if (this._cg) list = list.filter(x => colorGroup(x.color) === this._cg);
    if (q) list = list.filter(x => [x.code, x.color_name, x.material, x.product, x.brand, x.location, x.note].join(" ").toLowerCase().includes(q));
    const low = new Set((d.low || []).map(g => g.key));
    const nLow = low.size || this.lowSpools().length;
    if (!nLow) this._lowOnly = false;
    if (!disp && this._lowOnly) list = list.filter(x => this.isLow(x, low));
    const groups = {};
    for (const x of list) (groups[(byRating ? String(x.rating?.stars || 0) : byColor ? colorGroup(x.color) : byBrand ? brandOf(x) || "\uffff" : byType ? typeKey(x) : matBase(x.material)) || "?"] ||= []).push(x);
    const nStale = this.staleSpools().length;
    const tile = x => `${disp ? `<div class="sp-item ro ${isActive(x) ? "" : "off"}" style="--g:${glowOf(hex(x.color))}" title="${esc([this.name(x), x.brand, g0(x.remaining_g)].filter(Boolean).join(" · "))}">`
        : `<button class="sp-item ${isActive(x) ? "" : "off"}" data-open="${esc(x.id)}" data-fx="s:${esc(x.id)}" data-fxs="${esc(x.id)}" style="--g:${glowOf(hex(x.color))}" title="${esc([this.label(x), g0(x.remaining_g), x.rating?.stars ? `★ ${x.rating.stars}` : ""].filter(Boolean).join(" · "))}">`}${reel(x, 116)}
          ${byType ? `<span class="tn">${esc(x.color_name || x.material)}</span>${disp ? "" : `<span class="cd mono">${esc(x.code || "")}</span>`}`
            : `<span class="tn">${esc(this.typeName(x))}</span>${byBrand || !x.brand ? "" : `<span class="br">${esc(x.brand)}</span>`}<span class="br">${esc(x.color_name || "")}</span>`}
          <span class="gg ${this.isLow(x, low) ? "lo" : ""}">${g0(x.remaining_g)}</span>${x.slot ? `<span class="sl">${esc(this.slotName(x.slot))}</span>` : x.elsewhere ? `<span class="sl muted">${esc(x.elsewhere)}</span>` : ""}${byType || disp ? "" : `<span class="cd mono">${esc(x.code || "")}</span>`}${rateChip(x, this._hass?.language)}</${disp ? "div" : "button"}>`;
    const keys = Object.keys(groups).sort(byRating ? (a, b) => b - a : byColor ? (a, b) => CG.indexOf(a) - CG.indexOf(b) : byType ? (a, b) => a.localeCompare(b) : byBrand ? undefined : byMaterial);
    // inside a group by colour: the order of the colour groups, then light to dark
    const luma = x => { const [r, g, b] = rgbOf(hex(x.color)); return r * 299 + g * 587 + b * 114; };
    const byShade = (a, b) => CG.indexOf(colorGroup(a.color)) - CG.indexOf(colorGroup(b.color)) || luma(b) - luma(a) || String(a.color_name).localeCompare(String(b.color_name)) || String(a.code).localeCompare(String(b.code));
    // piles opened by a tap (never on a display)
    const open = b => !disp && this._open.has(stackKey(b[0]));
    const html = keys.map(m => {
      const items = groups[m].sort(byShade);
      const total = items.filter(isActive).reduce((a, x) => a + (num(x.remaining_g) || 0), 0);
      const sum = `<span class="muted mono">${items.length} · ${g0(total)}</span>`;
      const head = byType ? `<div class="gh gth"><span class="badge ${esc(matBase(items[0].material))}">${esc(matBase(items[0].material))}</span><b class="gtn" title="${esc(m)}">${esc(m)}</b><span class="muted mono gtc">${items.length} · ${g0(total)}</span></div>`
        : `<div class="gh">${byColor ? `<span class="cgdot" style="background:${CG_SWATCH[m]}"></span>` : ""}<h3>${byRating ? this._rateHead(m) : esc(byColor ? t.cg[m] || m : byBrand && m === "\uffff" ? t.noBrand : m)}</h3>${sum}</div>`;
      const piles = this.piles(items), n = piles.reduce((a, b) => a + (b.length === 1 || open(b) ? b.length + (b.length > 1) : 1), 0);
      return `<div class="group${byType ? (n > 2 ? " s3" : n > 1 ? " s2" : "") : ""}">${head}
        <div class="shelf">${piles.map(b => b.length === 1 || open(b) ? (b.length > 1 ? this.pileTile(b, low, byBrand, true, byType) : "") + b.map(tile).join("") : this.pileTile(b, low, byBrand, false, byType)).join("")}</div></div>`;
    }).join("");
    if (disp) {
      const line = [`${t.groupBy}: ${byBrand ? t.byBrand : byType ? t.byType : byColor ? t.byColor : byRating ? rateText(this._hass?.language).rating : t.byMat}`,
        this._mat && `${t.byMat}: ${this._mat}`, this._brand && `${t.byBrand}: ${this._brand}`, this._cg && `${t.byColor}: ${t.cg[this._cg] || this._cg}`].filter(Boolean).join(" · ");
      return `<div class="sec"><h2 class="sh">${esc(this._shelfName())} <span class="n">${s.spools ?? 0} ${t.spools} · ${g0(s.total_g)}${s.value ? ` · ${this.money(s.value)}` : ""}</span></h2>
      <div class="shdisp">${esc(line)}</div>
      ${html ? (byType ? `<div class="gwrap"><div class="gflow">${html}</div></div>` : html) : `<p class="muted">${t.noSpools}</p>`}</div>`;
    }
    const tb = (attr, ic, label, style = "") => `<button class="tbtn" ${attr}${style}>${ic ? icon(ic) : ""}<span>${esc(label)}</span></button>`;
    const sel = (id, cur, opts) => `<select id="${id}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${cur === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
    return `<div class="sec"><h2 class="sh">${esc(this._shelfName())} <span class="n">${s.spools ?? 0} ${t.spools} · ${g0(s.total_g)}${s.value ? ` · ${this.money(s.value)}` : ""}</span><span class="sp"></span><a class="kofi" href="${KOFI}" target="_blank" rel="noopener" title="${esc(t.kofi)}" aria-label="${esc(t.kofi)}">${KOFI_ICON}</a>${this._sections.includes("printer") ? "" : this.headButtons()}</h2>
      ${this._shelfTools(tb, nStale ? tb('data-check="1"', "check", `${t.check} · ${nStale}`, ` style="color:${ALERT_COLOR.pause}"`) : "")}
      <div class="tools flt"><input type="search" id="q" placeholder="${esc(t.search)}" aria-label="${esc(t.search)}" value="${esc(this._q)}">
        <label class="muted">${t.groupBy} ${sel("by", byBrand ? "brand" : byType ? "type" : byColor ? "color" : byRating ? "rating" : "mat", [["mat", t.byMat], ["brand", t.byBrand], ["type", t.byType], ["color", t.byColor], ["rating", rateText(this._hass?.language).rating]])}</label>
        ${brands.length ? sel("brand", this._brand, [["", t.allBrands], ...brands.map(b => [b, b])]) : ""}
        <label class="muted"><input type="checkbox" id="emp" ${this._showEmpty ? "checked" : ""}>${t.showEmpty}</label></div>
      <div class="tools"><button class="chip mc ${this._mat ? "" : "on"}" data-mat="">${t.all}</button>${mats.map(m => `<button class="chip mc ${this._mat === m ? "on" : ""}" data-mat="${esc(m)}">${esc(m)}</button>`).join("")}</div>
      ${cgs.length > 1 ? `<div class="cgs" role="group" aria-label="${esc(t.byColor)}"><span class="muted">${t.byColor}</span>${cgs.map(g => `<button class="cgb ${this._cg === g ? "on" : ""}" data-cg="${g}" style="--c:${CG_SWATCH[g]}" title="${esc(t.cg[g])}" aria-label="${esc(t.cg[g])}" aria-pressed="${this._cg === g}"></button>`).join("")}</div>` : ""}
      ${nLow ? `<div class="lowline"><span>${esc(t.low)}: ${nLow}</span><button data-lowonly="1" aria-pressed="${!!this._lowOnly}">${esc(this._lowOnly ? t.showAll : t.lowOnly)}</button></div>` : ""}
      ${this._lowOnly ? `<div class="lowbox">${this.lowRows()}${this.lowSpoolsHtml()}</div>` : ""}
      ${html ? (byType ? `<div class="gwrap"><div class="gflow">${html}</div></div>` : html) : !(this._data.spools || []).length && this._data.fm ? `<div class="warn info"><span>${esc(t.fmEmpty)}</span><span><button class="b" data-fm="1">${t.fm}</button></span></div>` : `<p class="muted">${t.noSpools}</p>`}</div>`;
  }

  sec_history() {
    const t = this.t, d = this._data, lang = this._hass?.language;
    const when = ts => { if (!ts) return ""; const x = new Date(ts * 1000); return `${x.toLocaleDateString(lang, {day: "numeric", month: "numeric"})}<br>${x.toLocaleTimeString(lang, {hour: "2-digit", minute: "2-digit"})}`; };
    const list = (d.prints || []).slice(0, this._config.history_rows || 50);
    const rows = list.map(p => `<tr class="${p.reverted ? "off" : ""}">
      <td class="mono nw">${when(p.ended)}</td><td class="pn">${esc(p.name || "—")}<div class="muted">${p.state === "failed" || p.state === "cancelled" ? `<span class="xm${p.state === "cancelled" ? " c" : ""}">${esc(this.stateName(p.state))}</span>` : esc(this.stateName(p.state))}${p.factor < 1 ? ` · ${Math.round(p.factor * 100)} %` : ""}${p.edited ? ` · ${t.edited}` : ""}${p.project ? ` · ${esc(this.projName(p.project))}` : ""}</div>
        <div class="parts mono">${(p.parts || []).filter(x => x.spool_id).map(x => `<span>${esc(x.code || "?")} ${this._n(x.grams, 1)} g</span>`).join("")}${p.missing && !p.reverted ? `<button class="nosp" data-pedit="${esc(p.id)}">${esc(t.grams_missing)}</button>` : ""}${p.unassigned_g > 0 ? (p.reverted ? `<span class="muted">${this._n(p.unassigned_g, 1)} g ${t.unassigned}</span>` : `<button class="nosp" data-pedit="${esc(p.id)}">${esc(fmt(t.noSpoolG, {g: this._n(p.unassigned_g, 1)}))}</button>`) : ""}</div></td>
      <td class="mono nw" style="text-align:right"><b>${this._n(p.total_g, 1)}&nbsp;g</b>${p.cost ? `<div title="${esc(this.costText(p.cost))}">${this.money(p.cost.total)}</div>` : ""}</td>
      <td style="text-align:right">${p.reverted ? `<span class="muted">${t.reverted}</span>` : `<div class="pacts"><button class="b s" data-pedit="${esc(p.id)}">${t.edit}</button><button class="b s" data-revert="${esc(p.id)}">${t.revert}</button></div>`}</td></tr>`).join("");
    const m = (d.months || [])[0];
    const month = m ? `<div class="monthline"><b>${t.month}</b><span class="mono">${g0(m.grams)}</span><span class="mono">${this.money(m.cost)}</span><span class="muted">${m.prints} ${t.printsN}</span></div>` : "";
    return `<div class="sec"><h2 class="hwrap">${t.history} <span class="n">· ${d.print_count || 0}</span><span class="sp"></span><button class="b s gbtn" data-gallery="1" title="${esc(t.gallery)}" aria-label="${esc(t.gallery)}">${icon("gallery")}</button><button class="b s" data-projects="1">${t.projects}</button>${(d.stats || []).length || (d.prints || []).length ? `<button class="b s" data-report="1">${t.report}</button>` : ""}${(d.stats || []).length ? `<button class="b s" data-stats="1">${t.stats}</button>` : ""}</h2>${month}${rows ? `<div class="hist${this._histAll ? " all" : ""}"><table>${rows}</table></div>${list.length > HIST_SHORT ? `<button class="b s more" data-more="1">${this._histAll ? t.showLess : `${t.showMore} (${list.length - HIST_SHORT})`}</button>` : ""}` : `<p class="muted">${t.nothing}</p>`}</div>`;
  }

  // ---------------------------------------------------------------- events
  // handlers of the elements inside `r`: the whole card, the redrawn printer part, or a section dialog
  bind(r = this.shadowRoot) {
    const $ = s => r.querySelector(s), $$ = s => r.querySelectorAll(s);
    $$("[data-menu]").forEach(el => el.onclick = () => this.openMenu());
    $$("[data-cam]").forEach(el => el.onclick = () => this.openCamera());
    $$("[data-sect]").forEach(el => el.onclick = () => this.openSection(el.dataset.sect));
    $$("[data-lowonly]").forEach(el => el.onclick = () => { this._lowOnly = !this._lowOnly; this.render(); });
    $$("[data-assign]").forEach(el => el.onchange = () => this.call("assign_slot", {slot: el.dataset.assign, spool: el.value || null}));
    $$("[data-pick]").forEach(el => el.onclick = () => this.call("assign_slot", {slot: el.dataset.pick, spool: el.dataset.id}));
    $$("[data-fromams]").forEach(el => el.onclick = () => this.call("add_spool_from_slot", {slot: el.dataset.fromams}));
    $$("[data-camera]").forEach(el => {
      if (this._cam?.img) el.prepend(this._cam.img);
      el.onclick = () => this.dispatchEvent(new CustomEvent("hass-more-info", {bubbles: true, composed: true, detail: {entityId: this._cam?.id}}));
    });
    $$("[data-open]").forEach(el => el.onclick = () => el.dataset.open && this.openSpool(el.dataset.open));
    $$("[data-edit]").forEach(el => el.onclick = () => this.openEdit(el.dataset.edit));
    $$("[data-weigh]").forEach(el => el.onclick = () => this.openWeigh(el.dataset.weigh));
    $$("[data-add]").forEach(el => el.onclick = () => this.openEdit(null));
    $$("[data-brands]").forEach(el => el.onclick = () => this.openBrands());
    $$("[data-mats]").forEach(el => el.onclick = () => this.openMaterials());
    $$("[data-tpls]").forEach(el => el.onclick = () => this.openTemplates());
    $$("[data-export]").forEach(el => el.onclick = () => this.exportCsv());
    $$("[data-import]").forEach(el => el.onclick = () => this.openImport());
    $$("[data-backup]").forEach(el => el.onclick = () => this.openBackup());
    $$("[data-ord]").forEach(el => el.onclick = ev => { ev.stopPropagation(); this.call("mark_ordered", {key: el.dataset.ord, ordered: !(this._data.ordered || {})[el.dataset.ord]}); });
    $$("[data-fm]").forEach(el => el.onclick = () => this.openFm());
    $$("[data-labels]").forEach(el => el.onclick = () => this.openLabels());
    $$("[data-stats]").forEach(el => el.onclick = () => this.openStats());
    $$("[data-maint]").forEach(el => el.onclick = () => this.openMaint());
    $$("[data-hum]").forEach(el => el.onclick = () => this.openHumidity());
    $$("[data-plate]").forEach(el => el.onchange = () => { el.blur(); this.call("set_plate", {plate: el.value}); });
    $$("[data-projects]").forEach(el => el.onclick = () => this.openProjects());
    $$("[data-report]").forEach(el => el.onclick = () => this.openReport());
    $$("[data-prices]").forEach(el => el.onclick = () => this.openPrices());
    $$("[data-check]").forEach(el => el.onclick = () => this.openCheck());
    $$("[data-revert]").forEach(el => el.onclick = () => this.call("revert_print", {print_id: el.dataset.revert}));
    $$("[data-pedit]").forEach(el => el.onclick = () => {
      // a gallery tile: come back to the same place
      if (el.dataset.gal) { this._galTop = this._dlg?.scrollTop || 0; this._galBack = el.dataset.pedit; }
      this.openPrint(el.dataset.pedit);
    });
    $$("[data-gallery]").forEach(el => el.onclick = () => this.openGallery());
    $$("[data-gmore]").forEach(el => el.onclick = () => { this._galAll = !this._galAll; this._dlgRender?.(); });
    const gq = $("#gq"); if (gq) gq.oninput = () => { this._gq = gq.value; this._dlgRender?.(); };
    this._bindPics(r);
    $$("[data-mat]").forEach(el => el.onclick = () => this._setView({mat: el.dataset.mat}));
    $$("[data-cg]").forEach(el => el.onclick = () => this._setView({cg: this._cg === el.dataset.cg ? "" : el.dataset.cg}));
    $$("[data-more]").forEach(el => el.onclick = () => { this._histAll = !this._histAll; this.render(); });
    $$("[data-lowmore]").forEach(el => el.onclick = () => { this._lowAll = !this._lowAll; this.render(); });
    $$("[data-stack]").forEach(el => el.onclick = () => { const k = el.dataset.stack; this._open.has(k) ? this._open.delete(k) : this._open.add(k); this.render(); });
    $$("[data-printer]").forEach(el => el.onclick = () => this.pickPrinter(el.dataset.printer));
    const br = $("#brand"); if (br) br.onchange = () => this._setView({brand: br.value});
    const by = $("#by"); if (by) by.onchange = () => this._setView({by: by.value});
    const q = $("#q"); if (q) q.oninput = () => { this._q = q.value; const pos = q.selectionStart; this.render(); const n = r.querySelector("#q"); n.focus(); n.setSelectionRange(pos, pos); };
    const emp = $("#emp"); if (emp) emp.onchange = () => { this._showEmpty = emp.checked; this.render(); };
    const cf = $("#codef");
    if (cf) {
      const ci = $("#code"); ci.oninput = () => { this._code = ci.value; };
      cf.onsubmit = ev => { ev.preventDefault(); const c = ci.value.trim(); if (!c) { this._codeRes = null; this.render(); return; } const s = this.findCode(c); this._codeRes = s ? {spool: s} : {code: c.toUpperCase()}; this.render(); };
    }
    $$("[data-codeslot]").forEach(el => el.onclick = async () => { const s = this._codeRes?.spool; if (s && await this.call("assign_slot", {slot: el.dataset.codeslot, spool: s.id})) { this._codeRes = null; this._code = ""; } });
    $$("[data-newcode]").forEach(el => el.onclick = () => this.openEdit(null, {code: el.dataset.newcode, ...fromCode(el.dataset.newcode, this._data?.materials), ...this.brandFromCode(el.dataset.newcode)}));
  }
  refreshCode() { if (this._codeRes?.spool) this._codeRes.spool = this.spool(this._codeRes.spool.id) || this._codeRes.spool; }

  dialog(html, onReady, section = false) {
    this._rateFlush?.(); this._rateFlush = null;   // a note still waiting goes out first
    this._fxClear();
    const dlg = this.shadowRoot.getElementById("dlg");
    dlg.innerHTML = `<div class="dlg">${html}</div>`;
    dlg.className = ""; dlg.onclick = dlg.onchange = null; // left from an earlier dialog in the same element
    this._dlg = dlg; this._onData = this._dlgRender = null;
    const seq = this._seq = (this._seq || 0) + 1;
    dlg.onclose = () => {
      this._rateFlush?.();   // also closed with Esc
      if (this._seq !== seq) return;
      this._dlg = this._onData = this._dlgRender = null;
      if (section) dlg.innerHTML = "";
      this.refreshCode();
      // a dialog opened from a section dialog goes back to that section
      if (!section && this._sect) return this.openSection(this._sect);
      this._sect = null; this.render();
    };
    if (!dlg.open) dlg.showModal();
    onReady(dlg);
  }

  // code lookup, low colours, prints, gallery or overview in a dialog, kept up to date while it is open
  openSection(name) {
    this._sect = name;
    if (name === "gallery") this._fetchPrints();
    this.dialog(`${name === "overview" ? `<h3>${this.t.overview}</h3>` : ""}<div class="sdlg"></div><div class="dacts"><button class="b s" id="c">${this.t.close}</button></div>`, dlg => {
      dlg.className = "wide";
      const box = dlg.querySelector(".sdlg");
      const draw = () => {
        const html = this["sec_" + name]();
        if (box._html === html) return;
        const a = this.shadowRoot.activeElement, id = a && box.contains(a) ? a.id : "", pos = id ? a.selectionStart : null;
        const top = dlg.scrollTop, list = box.querySelector(".hist")?.scrollTop;
        box.innerHTML = html; box._html = html;
        this.bind(box);
        if (id) { const n = box.querySelector(`#${id}`); n?.focus(); if (pos != null) n?.setSelectionRange(pos, pos); }
        const h = box.querySelector(".hist"); if (h && list) h.scrollTop = list;
        dlg.scrollTop = top;
      };
      this._onData = this._dlgRender = draw;
      draw();
      dlg.querySelector("#c").onclick = () => dlg.close();
      if (name === "gallery" && this._galBack) {
        const tile = [...box.querySelectorAll("[data-gal]")].find(x => x.dataset.pedit === this._galBack);
        tile?.focus({preventScroll: true});
        dlg.scrollTop = this._galTop || 0;
        this._galBack = null;
      }
    }, true);
  }

  // add a spool with the camera already open
  openCamera() { this.openEdit(null); this._dlg?.querySelector("#camb")?.click(); }

  // ---------------------------------------------------------------- gallery of prints (1.7.0)
  openGallery() {
    this._gq = ""; this._galAll = false; this._galBack = null;
    for (const [k, c] of this._pics) if (!c.url) this._pics.delete(k);   // a picture that failed is tried again
    this.openSection("gallery");
  }
  // the snapshot has only the newest prints; the gallery asks for the older ones when there may be some
  async _fetchPrints() {
    const d = this._data;
    if (!this._hass?.callWS || (d?.prints || []).length < SNAP_PRINTS) return;
    try {
      const msg = {type: `${DOMAIN}/prints`}; if (d.entry_id) msg.printer = d.entry_id;
      this._older = await this._hass.callWS(msg);
    } catch (e) { return; }
    if (this._sect === "gallery") this._dlgRender?.();
  }
  _allPrints() {
    const d = this._data, now = d?.prints || [];
    if (now.length < SNAP_PRINTS || !this._older || this._older.entry_id !== d.entry_id) return now;
    const have = new Set(now.map(p => p.id));
    return now.concat(this._older.prints.filter(p => !have.has(p.id)));
  }
  // spools of a print as the gallery shows them; a deleted spool falls back to what the record stores
  _galParts(p) {
    let src = p.parts || [];
    if (!src.length && p.missing) src = (p.active || []).map(s => ({spool_id: p.slots?.[s], grams: 0})).filter(x => x.spool_id);
    return src.map(x => {
      const sp = x.spool_id ? this.spool(x.spool_id) : null;
      const cs = sp ? spoolColors(sp, finishOf(sp)) : x.color ? [hex(x.color)] : [];
      const text = [sp ? sp.product || sp.material : x.material, sp ? sp.brand : x.brand].filter(Boolean).join(" ");
      return {grams: x.grams || 0, cs, text: text || x.code || this.t.unassigned, color: (sp ? sp.color_name : x.color_name) || "", code: sp?.code || x.code || ""};
    });
  }
  _galTile(p, parts) {
    const t = this.t, lang = this._hass?.language, name = p.name || "—";
    const main = [...parts].sort((a, b) => b.grams - a.grams).find(x => x.cs.length)?.cs[0];
    const dot = x => { const n = x.cs.length, c = n > 1 ? `conic-gradient(${x.cs.map((v, i) => `${v} ${i * 360 / n}deg ${(i + 1) * 360 / n}deg`).join(",")})` : x.cs[0] || "transparent";
      return `<i class="dot" style="background:${c}" title="${esc(x.color)}"></i>`; };
    const uniq = [...new Map(parts.map(x => [`${x.text}|${x.cs}`, x])).values()];
    const chips = (p.state === "failed" || p.state === "cancelled" ? `<span class="xm${p.state === "cancelled" ? " c" : ""}">${esc(this.stateName(p.state))}</span>` : "")
      + (p.missing ? `<span class="gmiss">${esc(t.grams_missing)}</span>` : "");
    const day = p.ended ? new Date(p.ended * 1000).toLocaleDateString(lang, {day: "numeric", month: "numeric"}) : "";
    const foot = [p.total_g > 0 || !p.missing ? `<b>${this._n(p.total_g, 1)}&nbsp;g</b>` : "", p.cost ? `<span>${this.money(p.cost.total)}</span>` : "", day ? `<span>${esc(day)}</span>` : ""].filter(Boolean).join("");
    return `<button class="gtile" data-gal="1" data-pedit="${esc(p.id)}">
      <span class="gpic" style="--g:${main ? glowOf(main) : "#8c8c8c"};color:${main ? lifted(main) : "var(--secondary-text-color)"}"${p.pic ? ` data-pic="${esc(`${this._data.entry_id}/${p.id}`)}" data-alt="${esc(name)}"` : ""}>${CUBE("gcube")}</span>
      <span class="gname">${esc(name)}</span>
      ${uniq.length ? `<span class="gsp">${uniq.slice(0, 3).map(x => `<span>${dot(x)}<span>${esc(x.text)}</span></span>`).join("")}${uniq.length > 3 ? `<span>+${uniq.length - 3}</span>` : ""}</span>` : ""}
      ${chips ? `<span class="gchips">${chips}</span>` : ""}
      <span class="gfoot mono">${foot}</span></button>`;
  }
  sec_gallery() {
    const t = this.t, lang = this._hass?.language;
    const all = this._allPrints().filter(p => !p.reverted).sort((a, b) => (b.ended || 0) - (a.ended || 0));
    const q = this._gq.trim().toLowerCase();
    const items = all.map(p => ({p, parts: this._galParts(p)}))
      .filter(({p, parts}) => !q || [p.name, ...parts.flatMap(x => [x.text, x.color, x.code])].join(" ").toLowerCase().includes(q));
    const months = [];
    for (const it of items.slice(0, this._galAll ? items.length : GAL_SHORT)) {
      const m = it.p.ended ? new Date(it.p.ended * 1000).toLocaleDateString(lang, {month: "long", year: "numeric"}) : "";
      if (months.at(-1)?.m !== m) months.push({m, tiles: []});
      months.at(-1).tiles.push(this._galTile(it.p, it.parts));
    }
    return `<div class="sec gal"><h3>${esc(t.gallery)} <span class="muted">· ${all.length}</span></h3>
      ${all.length ? `<input type="search" id="gq" placeholder="${esc(t.search)}" aria-label="${esc(t.search)}" value="${esc(this._gq)}">` : `<p class="muted">${esc(t.nothing)}</p>`}
      ${all.some(p => p.pic) ? "" : `<p class="muted">${esc(t.galleryEmpty)}</p>`}
      ${months.map(g => `<h4>${esc(g.m)}</h4><div class="ggrid">${g.tiles.join("")}</div>`).join("")}
      ${all.length && !items.length ? `<p class="muted">—</p>` : ""}
      ${items.length > GAL_SHORT ? `<button class="b s more" data-gmore="1">${esc(this._galAll ? t.showLess : `${t.showMore} (${items.length - GAL_SHORT})`)}</button>` : ""}</div>`;
  }
  // pictures need the user's token: fetched when a tile comes near the screen, kept as blob URLs until the card goes
  _bindPics(r) {
    const els = r.querySelectorAll("[data-pic]");
    if (!els.length || !this._hass?.fetchWithAuth) return;
    this._io?.disconnect();
    if (window.IntersectionObserver) this._io ||= new IntersectionObserver(list => {
      for (const e of list) if (e.isIntersecting) { this._io.unobserve(e.target); this._loadPic(e.target.dataset.pic); }
    }, {rootMargin: "200px"});
    for (const el of els) {
      const c = this._pics.get(el.dataset.pic);
      if (c) { if (c.url) this._showPic(el, c.url); }
      else if (this._io) this._io.observe(el);
      else this._loadPic(el.dataset.pic);
    }
  }
  async _loadPic(key) {
    if (this._pics.has(key)) return;
    const c = {url: ""};
    this._pics.set(key, c);
    try {
      const res = await this._hass.fetchWithAuth(`/api/${DOMAIN}/picture/${key}`);
      if (!res.ok) return;
      const blob = await res.blob();
      if (this._pics.get(key) !== c) return;   // dropped meanwhile
      c.url = URL.createObjectURL(blob);
    } catch (e) { return; }
    for (const el of this.shadowRoot.querySelectorAll("[data-pic]")) if (el.dataset.pic === key) this._showPic(el, c.url);
  }
  _showPic(el, url) {
    if (el.querySelector("img")) return;
    const img = document.createElement("img");
    img.alt = el.dataset.alt || "";
    img.onload = () => el.classList.add("has");
    img.onerror = () => img.remove();
    img.src = url;
    el.appendChild(img);
  }
  _dropPics() {
    this._io?.disconnect();
    for (const c of this._pics.values()) if (c.url) URL.revokeObjectURL(c.url);
    this._pics.clear();
  }

  // every function of the card
  openMenu() {
    const t = this.t, d = this._data;
    this._sect = null;
    const stats = (d.stats || []).length;
    const groups = [
      [t.shelf, [["add", t.add], ["camera", t.camera], ["code", t.code], ["low", t.low], ["labels", t.labels], ["check", t.check], ["brands", t.brands], ["materials", t.materials], ["templates", t.templates], ["prices", t.pricesT]]],
      [t.history, [["history", t.history], ["gallery", t.gallery], stats && ["stats", t.stats], ["projects", t.projects], (stats || (d.prints || []).length) && ["report", t.reportT], (d.print_hours != null || (d.maint || []).length) && ["maint", t.maintT], Object.keys(this._hums()).length && ["humidity", t.humT], ["overview", t.overview]]],
      [t.impExp, [["fm", t.fm], ["import", t.importCsv], ["export", t.exportCsv], ["backup", t.backup]]],
    ];
    const run = {
      add: () => this.openEdit(null), camera: () => this.openCamera(), code: () => this.openSection("code"), low: () => this.openSection("low"),
      labels: () => this.openLabels(), check: () => this.openCheck(), brands: () => this.openBrands(), materials: () => this.openMaterials(), templates: () => this.openTemplates(), prices: () => this.openPrices(),
      history: () => this.openSection("history"), gallery: () => this.openGallery(), stats: () => this.openStats(), projects: () => this.openProjects(), report: () => this.openReport(), maint: () => this.openMaint(), humidity: () => this.openHumidity(), overview: () => this.openSection("overview"),
      fm: () => this.openFm(), import: () => this.openImport(), export: () => { this._dlg?.close(); this.exportCsv(); }, backup: () => this.openBackup(),
    };
    this.dialog(`<h3>${t.fnAll}</h3><div class="mnu">${groups.map(([h, l]) => `<div><h4>${esc(h)}</h4>${l.filter(Boolean).map(([k, n]) => `<button data-fn="${k}">${esc(n)}</button>`).join("")}</div>`).join("")}</div>
      ${this._lookFixed ? "" : `<button class="lookb" data-look>${icon("swap")}<span>${esc(t.lookMenu)}</span></button>`}
      <div class="dacts"><a class="kofil" href="${KOFI}" target="_blank" rel="noopener">${KOFI_ICON}<span>${esc(t.kofi)}</span></a><button class="b s" id="c">${t.close}</button></div>`, dlg => {
      dlg.className = "wide";
      dlg.querySelectorAll("[data-fn]").forEach(el => el.onclick = () => run[el.dataset.fn]());
      const look = dlg.querySelector("[data-look]"); if (look) look.onclick = () => chooseLook("classic", this._hass);
      dlg.querySelector("#c").onclick = () => dlg.close();
    });
  }

  openSpool(id) {
    const t = this.t, s = this.spool(id); if (!s) return;
    const row = (k, v) => v || v === 0 ? `<span class="muted">${esc(k)}</span><span>${esc(v)}</span>` : "";
    this.dialog(`<h3 tabindex="-1" autofocus>${esc(s.code)} · ${esc(this.name(s))}</h3>
      <div class="detail">${reel(s, 150, {face: true, finish: s.finish})}<div class="kv">
        ${row(this.field("remaining_g"), `${g0(s.remaining_g)} / ${g0(s.net_g)}${s.estimate ? ` (${t.estimate})` : ""}`)}${row(this.field("brand"), s.brand)}${row(this.field("product"), s.product)}${row(this.field("finish"), s.finish ? this.finishName(s.finish) : "")}${row(t.dried, s.dried ? `${s.dried} (${fmt(t.daysAgo, {n: daysSince(s.dried)})})` : "")}
        ${row(this.field("slot"), s.slot ? this.slotName(s.slot) : "")}${row(this.field("tare_g"), `${g0(s.tare_eff)} · ${t.tareSrc[s.tare_src] || ""}`)}${row(this.field("price"), s.price != null ? `${this._n(s.price)} €` : "")}
        ${row(this.field("location"), s.location)}${row(this.field("note"), s.note)}</div></div>
      ${rateHtml(s, this._hass?.language)}
      <div class="form"><label class="full">${t.toSlot}<select id="slot"><option value="">${t.none}</option>${Object.entries(this._data.slots || {}).map(([k, v]) => `<option value="${esc(k)}" ${s.slot === k ? "selected" : ""}>${esc(v.label)}</option>`).join("")}</select></label></div>
      <div class="dacts"><span class="left"><button class="b s" id="w">${t.weigh}</button><button class="b s" id="e">${t.edit}</button><button class="b s" id="q">${t.label}</button><button class="b s" id="tpl">${t.saveTpl}</button></span><button class="b s" id="c">${t.close}</button></div>`, dlg => {
      bindRate(dlg, s, this);
      dlg.querySelector("#c").onclick = () => dlg.close();
      dlg.querySelector("#tpl").onclick = async () => {
        const r = await this.call("save_template", {spool: id}, true);
        dlg.querySelectorAll(".okmsg, .err").forEach(x => x.remove());
        dlg.querySelector(".dacts").insertAdjacentHTML("beforebegin", r ? `<div class="okmsg">${esc(fmt(t.tplSaved, {name: r.template?.name || ""}))}</div>` : `<div class="err">${esc(this._err)}</div>`);
      };
      dlg.querySelector("#q").onclick = () => { this._seq++; this.openLabel(id); };
      dlg.querySelector("#slot").onchange = async ev => { const v = ev.target.value; if (v) await this.call("assign_slot", {slot: v, spool: id}); else if (s.slot) await this.call("assign_slot", {slot: s.slot, spool: null}); dlg.close(); };
      dlg.querySelector("#w").onclick = () => { this._seq++; this.openWeigh(id); };
      dlg.querySelector("#e").onclick = () => { this._seq++; this.openEdit(id); };
    });
  }

  labelHtml(s, svg) {
    const sw = spoolColors(s, finishOf(s)).map(c => `<span class="sw" style="background:${c}"></span>`).join("");
    return `<div class="qrlabel"><div class="qr">${svg}</div><div class="qrtxt"><b class="mono">${esc(s.code)}</b><div>${sw}${esc(this.name(s))}</div><div class="muted">${esc([s.brand, s.net_g ? g0(s.net_g) : ""].filter(Boolean).join(" · "))}</div></div></div>`;
  }

  async openLabel(id) {
    const t = this.t, s = this.spool(id); if (!s) return;
    const tag = tagOf(s);
    let svg = "";
    try { svg = await qrSvg(tagUrl(s)); } catch (e) { svg = ""; }
    const label = this.labelHtml(s, svg);
    this.dialog(`<h3>${t.label}</h3>${label}
      <p class="muted">${esc(fmt(t.labelHint, {id: tag}))}</p>
      <div class="dacts"><span class="left"><button class="b" id="p">${t.print}</button><button class="b s" id="cp">${t.copyTag}</button></span><button class="b s" id="c">${t.close}</button></div>`, dlg => {
      dlg.querySelector("#c").onclick = () => dlg.close();
      dlg.querySelector("#cp").onclick = async ev => { try { await navigator.clipboard.writeText(tag); ev.target.textContent = t.copied; } catch (e) { ev.target.textContent = tag; } };
      dlg.querySelector("#p").onclick = () => printHtml(`@page{margin:6mm}${LABEL_CSS}.qrlabel{width:62mm}`, label);
    });
  }

  // ---- statistics. A month or day record may lack the newer fields: missing numbers count as 0, missing ok as prints - failed - cancelled
  statsSrc() { return this._data.stats || []; }
  // sum of one period over all printers (or one printer). Week: keys of `days`; month/year/all: keys of `months`
  statTotal(mode, key, only) {
    const tot = sNorm();
    for (const p of this.statsSrc()) {
      if (only && p.printer !== only) continue;
      for (const [k, r] of statKeys(p, mode, key)) sAdd(tot, sNorm(r));
    }
    return tot;
  }
  // grams, cost and waste per name for one dimension; the week has no breakdown in `days`, so it comes from the prints list
  statRows(mode, key, dim) {
    const rows = {}, add = (name, g, c, w) => { const r = rows[name] ||= [0, 0, 0]; r[0] += g; r[1] += c; r[2] += w; };
    if (dim === "printer") {
      for (const p of this.statsSrc()) { const x = this.statTotal(mode, key, p.printer); add(p.printer, x.g, x.cost, x.wg); }
    } else if (mode === "week") {
      const [a, b] = weekRange(key);
      for (const p of this._data.prints || []) {
        if (p.reverted || !p.ended || p.ended * 1000 < a || p.ended * 1000 >= b) continue;
        const tg = num(p.total_g) || 0, tc = num(p.cost?.total) || 0;
        for (const x of p.parts || []) {
          const g = num(x.grams) || 0; if (g <= 0) continue;
          const sp = x.spool_id ? this.spool(x.spool_id) : null, c = tg > 0 ? tc * g / tg : 0, w = p.state && p.state !== "finish" ? g : 0;
          const name = dim === "mat" ? (x.material || sp?.material) : dim === "brand" ? (x.brand || sp?.brand)
            : (() => { const h = x.color || sp?.color || "", n = x.color_name || sp?.color_name || ""; return h || n ? `${String(h).toLowerCase()}|${n}` : ""; })();
          add(name || "?", g, c, w);
        }
      }
    } else {
      for (const p of this.statsSrc()) for (const [, m] of statKeys(p, mode, key))
        for (const [name, v] of Object.entries(m[dim] || {})) add(name, num(v?.[0]) || 0, num(v?.[1]) || 0, num(v?.[2]) || 0);
    }
    return Object.entries(rows).filter(([, [g]]) => g > 0).sort((a, b) => b[1][0] - a[1][0]);
  }
  // most expensive prints of the period
  statTop(mode, key) {
    let list = [];
    if (mode === "week") {
      const [a, b] = weekRange(key);
      list = (this._data.prints || []).filter(p => !p.reverted && p.ended && p.ended * 1000 >= a && p.ended * 1000 < b && p.cost)
        .map(p => ({id: p.id, name: p.name, cost: num(p.cost.total) || 0, grams: num(p.total_g) || 0, ended: p.ended, state: p.state}));
    } else {
      for (const p of this.statsSrc()) for (const [, m] of statKeys(p, mode, key)) list.push(...(m.top || []));
    }
    return list.sort((x, y) => (num(y.cost) || 0) - (num(x.cost) || 0)).slice(0, 5);
  }

  openStats() {
    const t = this.t, lang = this._hass?.language, src = this.statsSrc(), many = src.length > 1;
    const now = new Date(), curWeek = dKey(mondayOf(now));
    const mkeys = [...new Set(src.flatMap(p => Object.keys(p.months || {})))].sort().reverse();
    const wkeys = [...new Set([curWeek, ...src.flatMap(p => Object.keys(p.days || {}).map(k => dKey(mondayOf(dParse(k)))))])].sort().reverse();
    const years = [...new Set(mkeys.map(k => k.slice(0, 4)))];
    const D = (d, o) => d.toLocaleDateString(lang, o);
    const mname = k => { const [y, m] = k.split("-"); return D(new Date(+y, m - 1, 1), {month: "long", year: "numeric"}); };
    const wname = k => { const a = dParse(k), b = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 6);
      return `${D(a, {day: "numeric", month: "numeric"})} – ${D(b, {day: "numeric", month: "numeric", year: "numeric"})}`; };
    const keysOf = {week: wkeys, month: mkeys.length ? mkeys : [dKey(now).slice(0, 7)], year: years.length ? years : [String(now.getFullYear())], all: ["all"]};
    const label = (mode, k) => mode === "week" ? wname(k) : mode === "month" ? mname(k) : mode === "year" ? k : t.allTime;
    let mode = "month", key = keysOf.month[0], dim = "mat";
    const dims = [["mat", t.byMat], ["brand", t.byBrand], ["col", t.byColor], ...(many ? [["printer", t.printer]] : [])];
    // bars of the chart: last 8 weeks, last 12 months, every year
    const buckets = () => {
      if (mode === "week") { const sel = keysOf.week.includes(key) ? key : curWeek; let end = dParse(curWeek);
        if (dParse(sel) < new Date(end.getFullYear(), end.getMonth(), end.getDate() - 49)) end = new Date(dParse(sel).getFullYear(), dParse(sel).getMonth(), dParse(sel).getDate() + 49);
        return Array.from({length: 8}, (_, i) => { const d = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 7 * (7 - i)); return ["week", dKey(d), D(d, {day: "numeric", month: "numeric"})]; }); }
      if (mode === "month") { let y = now.getFullYear(), m = now.getMonth(); const [ky, km] = key.split("-").map(Number);
        if (ky * 12 + km - 1 < y * 12 + m - 11) { y = ky; m = km - 1 + 11; y += Math.floor(m / 12); m %= 12; }
        return Array.from({length: 12}, (_, i) => { const d = new Date(y, m - 11 + i, 1); return ["month", `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`, D(d, {month: "short"})]; }); }
      if (mode === "year") { const y = /^\d{4}$/.test(key) ? +key : now.getFullYear();
        return Array.from({length: 12}, (_, i) => ["month", `${y}-${pad2(i + 1)}`, D(new Date(y, i, 1), {month: "short"})]); }
      const ys = keysOf.year.slice().reverse(); return ys.map(y => ["year", y, y]);
    };
    const chart = () => {
      const bs = buckets().map(([m, k, lb]) => [m, k, lb, this.statTotal(m, k)]), mx = Math.max(...bs.map(b => b[3].cost), 0.01);
      const sel = mode === "all" || mode === "year" ? null : key;
      return `<div class="sxc${mode === "all" ? " one" : ""}">${bs.map(([m, k, lb, x]) => `<button class="sxb${k === sel ? " on" : ""}" data-bar="${m}|${k}" title="${esc(label(m, k))}: ${esc(this.money(x.cost))}"><span class="cl"><i class="en" style="height:${(x.en / mx * 100).toFixed(1)}%"></i><i class="mt" style="height:${(x.mat / mx * 100).toFixed(1)}%"></i></span><span class="lb">${esc(lb)}</span></button>`).join("")}</div>
        <div class="muted sxl"><span><i class="mt"></i>${t.costMat}</span><span><i class="en"></i>${t.costEnergy}</span></div>`;
    };
    const body = () => {
      const x = this.statTotal(mode, key), rows = this.statRows(mode, key, dim), top = rows.length ? rows[0][1][0] : 1, tops = this.statTop(mode, key);
      const rate = x.pr > 0 ? `${Math.round(x.ok / x.pr * 100)} %` : "—", cell = (v, l, cls = "") => `<div class="${cls}"><b>${v}</b><span class="muted">${esc(l)}</span></div>`;
      const dot = k => { const h = k.split("|")[0]; return /^#[0-9a-f]{3,8}$/i.test(h) ? `<span class="dot" style="background:${esc(h)}"></span>` : ""; };
      const nm = n => dim === "col" ? (n.includes("|") ? n.split("|").slice(1).join("|") || n.split("|")[0] : n) : n;
      const dt = ts => ts ? D(new Date((num(ts) || 0) * (num(ts) > 1e11 ? 1 : 1000)), {day: "numeric", month: "numeric", year: "numeric"}) : "";
      return `<div class="monthline"><b>${esc(label(mode, key))}</b><span class="muted">${x.pr} ${t.printsN}</span></div>
        <div class="sxg">${cell(this.money(x.cost), t.costTotal, "wide")}${cell(g0(x.g), t.grams)}${cell(rate, t.successRate)}${cell(x.f, t.failedN, x.f ? "bad" : "")}${cell(x.c, t.cancelledN, x.c ? "warnc" : "")}${cell(g0(x.wg), `${t.wasted}${x.wc > 0 ? ` · ${this.money(x.wc)}` : ""}`, x.wg ? "bad wide" : "wide")}</div>
        <div class="muted sxs">${t.costMat} ${this.money(x.mat)} · ${t.costEnergy} ${this.money(x.en)}</div>
        ${chart()}
        <div class="tools sxt"><span class="muted">${t.groupBy}</span>${dims.map(([k, n]) => `<button class="chip${k === dim ? " on" : ""}" data-dim="${k}">${esc(n)}</button>`).join("")}</div>
        ${rows.length ? `<div class="statl">${rows.map(([name, [g, c, w]]) => `<div class="st"><span class="nm" title="${esc(nm(name))}">${dim === "col" ? dot(name) : ""}${esc(name === "?" ? "—" : nm(name))}</span><span class="bar"><i style="width:${(g / top * 100).toFixed(1)}%"></i></span><span class="mono">${g0(g)}</span><span class="mono">${this.money(c)}</span>${w > 0 ? `<span class="w bad-t">${esc(fmt(t.wasteRow, {g: g0(w)}))}</span>` : ""}</div>`).join("")}</div>${mode === "week" && dim !== "printer" ? `<p class="muted sxn">${t.weekNote}</p>` : ""}` : `<p class="muted">${t.noData}</p>`}
        ${tops.length ? `<h4 class="sxh">${t.topPrints}</h4><div class="statl">${tops.map(p => `<div class="st tp"><span class="nm"><span class="tpn">${esc(p.name || "—")}</span>${p.state === "failed" || p.state === "cancelled" ? ` <span class="xm ${p.state === "cancelled" ? "c" : ""}">${esc(this.stateName(p.state))}</span>` : ""}<span class="muted tpd">${esc(dt(p.ended))}</span></span><span class="mono">${g0(p.grams)}</span><span class="mono">${this.money(p.cost)}</span></div>`).join("")}</div>` : ""}`;
    };
    const head = () => `<div class="tools"><span class="sxm">${[["week", t.statWeek], ["month", t.statMonth], ["year", t.statYear], ["all", t.allTime]].map(([m, n]) => `<button class="chip${m === mode ? " on" : ""}" data-mode="${m}">${esc(n)}</button>`).join("")}</span>
        ${mode === "all" ? "" : `<select id="per" class="chip" style="width:auto;max-width:100%">${keysOf[mode].map(k => `<option value="${k}"${k === key ? " selected" : ""}>${esc(label(mode, k))}</option>`).join("")}</select>`}</div>`;
    this.dialog(`<h3>${t.stats}</h3><div id="sh">${head()}</div><div id="sb">${body()}</div>
      <div class="dacts"><button class="b s" id="c">${t.close}</button></div>`, dlg => {
      const sh = dlg.querySelector("#sh"), sb = dlg.querySelector("#sb");
      const draw = (all = true) => { if (all) sh.innerHTML = head(); sb.innerHTML = body(); };
      dlg.onclick = e => {
        const b = e.target.closest?.("[data-mode],[data-dim],[data-bar]"); if (!b) return;
        if (b.dataset.mode) { mode = b.dataset.mode; key = mode === "week" ? curWeek : keysOf[mode][0]; draw(); }
        else if (b.dataset.dim) { dim = b.dataset.dim; draw(); }
        else if (b.dataset.bar) { [mode, key] = b.dataset.bar.split("|"); draw(); }
      };
      dlg.onchange = e => { if (e.target.id === "per") { key = e.target.value; draw(false); } };
      dlg.querySelector("#c").onclick = () => dlg.close();
    });
  }

  // labels of many spools at once, e.g. when setting up the stock: an A4 sheet to cut apart or a label printer roll
  openLabels() {
    const t = this.t, list = (this._data.spools || []).filter(isActive).sort((a, b) => String(a.code).localeCompare(String(b.code)));
    const layout = (() => { try { return localStorage.getItem("bfo-label-layout") || "sheet"; } catch (e) { return "sheet"; } })();
    this.dialog(`<h3>${t.labelsT}</h3><p class="muted">${esc(t.labelsHint)}</p>
      <div class="tools"><select id="lay" class="chip" style="width:auto">${[["sheet", t.sheet], ["roll", t.roll]].map(([v, l]) => `<option value="${v}" ${v === layout ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>
        <button class="b s" id="all">${t.selAll}</button><button class="b s" id="none">${t.selNone}</button><span class="muted mono" id="cnt"></span></div>
      <div class="lbl-list">${list.map(s => `<label class="ck"><input type="checkbox" value="${esc(s.id)}" checked style="width:auto"><span class="dot" style="background:${hex(s.color)}"></span><b class="mono">${esc(s.code)}</b> <span class="muted">${esc(this.name(s))}${s.brand ? ` · ${esc(s.brand)}` : ""}</span></label>`).join("") || `<p class="muted">${t.noSpools}</p>`}</div>
      <div class="dacts"><span class="left"><button class="b" id="p">${t.print}</button></span><button class="b s" id="c">${t.close}</button></div>`, dlg => {
      const boxes = [...dlg.querySelectorAll(".lbl-list input")], cnt = dlg.querySelector("#cnt"), pb = dlg.querySelector("#p");
      const upd = () => { const n = boxes.filter(b => b.checked).length; cnt.textContent = `${n} / ${boxes.length}`; pb.disabled = !n; };
      boxes.forEach(b => b.onchange = upd);
      dlg.querySelector("#all").onclick = () => { boxes.forEach(b => b.checked = true); upd(); };
      dlg.querySelector("#none").onclick = () => { boxes.forEach(b => b.checked = false); upd(); };
      dlg.querySelector("#c").onclick = () => dlg.close();
      upd();
      pb.onclick = async () => {
        const lay = dlg.querySelector("#lay").value;
        try { localStorage.setItem("bfo-label-layout", lay); } catch (e) { /* private mode */ }
        const pick = boxes.filter(b => b.checked).map(b => this.spool(b.value)).filter(Boolean);
        let labels;
        try { labels = await Promise.all(pick.map(async s => this.labelHtml(s, await qrSvg(tagUrl(s))))); } catch (e) { labels = pick.map(s => this.labelHtml(s, "")); }
        if (lay === "roll") printHtml(`@page{size:62mm 29mm;margin:0}${LABEL_CSS}.qrlabel{width:62mm;height:29mm;padding:2mm 3mm;break-after:page}.mono{font-size:10pt}.qrlabel:last-child{break-after:auto}`, labels.join(""));
        else printHtml(`@page{size:A4;margin:8mm}${LABEL_CSS}.sheet{display:grid;grid-template-columns:repeat(3,1fr);grid-auto-rows:35mm}
          .qrlabel{border:.2mm dashed #bbb;padding:2mm 3mm;break-inside:avoid}.qrtxt{min-width:0}.qrtxt div{overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}`, `<div class="sheet">${labels.join("")}</div>`);
      };
    });
  }

  openEdit(id, preset = {}) {
    const t = this.t, s = id ? this.spool(id) : {material: "PLA", net_g: 1000, remaining_g: 1000, color: "#000000", ...preset};
    const f = (k, type = "text", extra = "", cls = "") => `<label class="${cls}">${esc(this.field(k))}<input name="${k}" type="${type}" value="${esc(s[k] ?? "")}" ${extra}></label>`;
    const brands = (this._data.brands || []).slice();
    if (s.brand && !this.brand(s.brand)) brands.push({name: s.brand, abbr: autoAbbr(s.brand)});
    const cur = this.brand(s.brand)?.name || s.brand || "";
    const slots = Object.entries(this._data.slots || {});
    const xs = String(s.colors || "").split(",").map(x => x.trim()).filter(Boolean);
    const tpls = id ? [] : (this._data.templates || []);
    this.dialog(`<h3>${id ? `${t.edit}: ${esc(s.code)}` : t.add}</h3>
      <form class="form" id="f">
        ${tpls.length ? `<label class="full">${esc(t.fromTpl)}<select name="tpl"><option value="">—</option>${tpls.map(p => `<option value="${esc(p.id)}" ${p.id === s._tpl ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></label>` : ""}
        ${f("code", "text", `placeholder="auto" style="text-transform:uppercase"`)}
        <label>${esc(this.field("brand"))}<select name="brand"><option value="">—</option>${brands.map(b => `<option value="${esc(b.name)}" ${b.name === cur ? "selected" : ""}>${esc(b.name)}${b.abbr ? ` (${esc(b.abbr)})` : ""}</option>`).join("")}<option value="__new">${esc(t.newBrand)}</option></select></label>
        <label>${esc(this.field("material"))}<select name="material">${this.matOptions(s.material)}</select></label>
        <label>${esc(this.field("product"))}<input name="product" list="bfo-products" value="${esc(s.product ?? "")}" placeholder="${esc(s.material || "PLA Basic")}" autocomplete="off"><datalist id="bfo-products">${[...new Set((this._data.spools || []).map(x => String(x.product || "").trim()).filter(Boolean))].sort().map(x => `<option value="${esc(x)}">`).join("")}</datalist></label>
        <label>${esc(this.field("finish"))}<select name="finish">${FINISHES.map(x => `<option value="${x}" ${x === (s.finish || "") ? "selected" : ""}>${esc(this.finishName(x))}</option>`).join("")}</select></label>
        <div class="full nb" id="nb" hidden><div class="form3">
          <label>${esc(t.brandName)}<input name="nb_name" autocomplete="off"></label>
          <label>${esc(t.abbr)}<input name="nb_abbr" maxlength="4" style="text-transform:uppercase"></label>
          <label>${esc(t.tare)}<input name="nb_tare" type="number" min="0" step="1" placeholder="${GENERIC_TARE}"></label></div>
          <div class="muted" id="nbh"></div></div>
        <div class="full nb" id="nm" hidden><div class="form3">
          <label>${esc(t.matName)}<input name="nm_name" autocomplete="off"></label>
          <label>${esc(t.codeStart)}<input name="nm_prefix" maxlength="4" style="text-transform:uppercase"></label></div>
          <div class="muted" id="nmh"></div></div>
        <div class="full muted needs" id="mh"></div>
        ${f("color_name")}
        <label>${esc(this.field("color"))}<input name="color" type="color" value="${hex(s.color)}" style="height:38px;padding:2px"></label>
        <div class="full camrow"><button type="button" class="b s" id="camb">📷 ${esc(t.camBtn)}</button></div>
        <div class="full cam" id="cam" hidden><div class="muted">${esc(t.camHint)}</div>
          <div class="vw"><video id="camv" playsinline muted autoplay></video><img id="cami" alt="" hidden><span class="ring"></span></div>
          <div class="muted" id="camnote" hidden>${esc(t.camNoLive)}</div>
          <div class="acts"><button type="button" class="b" id="camgo">${esc(t.camCapture)}</button><button type="button" class="b s" id="campb">${esc(t.camPhoto)}</button><input type="file" id="camf" accept="image/*" capture="environment" hidden><button type="button" class="b s" id="camwb">${esc(t.camWhite)}</button><button type="button" class="b s" id="camwr" hidden>${esc(t.camReset)}</button></div>
          <div class="sw" id="camres" hidden><span class="chip-c" id="camc"></span><span><b id="camn"></b> <span class="mono muted" id="camh"></span></span><button type="button" class="b" id="camuse">${esc(t.camUse)}</button></div>
          <div class="muted" id="camwmsg"></div></div>
        <div class="full xc" id="xc" hidden><span>${esc(this.field("colors"))}</span><input name="c2" type="color" value="${hex(xs[0] || "#ffffff")}">
          <label class="ck" id="c3w"><input type="checkbox" name="use3" style="width:auto" ${xs[1] ? "checked" : ""}>${esc(t.third)}</label><input name="c3" type="color" value="${hex(xs[1] || "#ffffff")}">${reel({...s, remaining_g: 1000, net_g: 1000}, 64, {face: true, cls: "xprev"})}</div>
        ${f("net_g", "number", `min="0" step="1"`)}${f("remaining_g", "number", `min="0" step="0.1"`)}
        <label>${esc(t.gross)}<input name="gross_g" type="number" min="0" step="1" inputmode="decimal"></label>
        ${f("tare_g", "number", `min="0" step="1" placeholder="${esc(s.tare_eff != null ? this._n(s.tare_eff) : "")}"`)}
        <div class="scale full" id="wres"></div>
        ${f("price", "number", `min="0" step="0.01"`)}${f("low_g", "number", `min="0" step="10" placeholder="${esc(this._data.threshold)}"`)}
        ${f("location", "text", "")}
        <label>${esc(t.dried)}<span class="drow"><input name="dried" type="date" value="${esc(s.dried || "")}"><button type="button" class="b s" id="dtoday">${esc(t.driedToday)}</button></span></label>
        <label class="full">${esc(this.field("slot"))}<select name="slot"><option value="">${t.none}</option>${slots.map(([k, v]) => `<option value="${esc(k)}" ${s.slot === k ? "selected" : ""}>${esc(v.label)}</option>`).join("")}</select></label>
        <label class="full">${esc(this.field("note"))}<textarea name="note" rows="2">${esc(s.note || "")}</textarea></label>
        ${id ? `<label class="ck"><input type="checkbox" name="empty" ${s.empty ? "checked" : ""}>${t.empty}</label>` : ""}
      </form>
      <div class="dacts">${id ? `<span class="left"><button class="b s" id="arch">${t.archive}</button><button class="b d" id="del">${t.del}</button></span>` : ""}
        <button class="b s" id="cancel">${t.cancel}</button><button class="b" id="save">${t.save}</button></div>`, dlg => {
      const form = dlg.querySelector("#f");
      const E = form.elements, wres = dlg.querySelector("#wres"), nb = dlg.querySelector("#nb"), nbh = dlg.querySelector("#nbh");
      const isNew = () => E.brand.value === "__new";
      const isNewMat = () => E.material.value === "__newmat";
      const nm = dlg.querySelector("#nm"), nmh = dlg.querySelector("#nmh"), mh = dlg.querySelector("#mh");
      const matUi = () => {
        nm.hidden = !isNewMat();
        const p = codeKey(E.nm_prefix.value) || codeKey(E.nm_name.value).slice(0, 3);
        nmh.textContent = isNewMat() && p ? fmt(t.codeStartHint, {p}) : "";
        mh.textContent = isNewMat() ? "" : this.needsText(E.material.value);
      };
      E.material.onchange = () => { matUi(); if (isNewMat()) E.nm_name.focus(); };
      dlg.querySelector("#dtoday").onclick = () => { E.dried.value = today(); };
      const xc = dlg.querySelector("#xc"), c3w = dlg.querySelector("#c3w");
      const extra = () => { const f = E.finish.value, three = f === "tri" || (f === "gradient" && E.use3.checked); return MULTI[f] ? [E.c2.value, ...(three ? [E.c3.value] : [])].join(",") : ""; };
      const xcUi = () => {
        const f = E.finish.value;
        xc.hidden = !MULTI[f]; c3w.hidden = f !== "gradient"; E.c3.hidden = f === "dual" || (f === "gradient" && !E.use3.checked);
        if (MULTI[f]) xc.querySelector(".reel").outerHTML = reel({...s, color: E.color.value, colors: extra(), finish: f, remaining_g: 1000, net_g: 1000}, 64, {face: true, cls: "xprev"});
      };
      E.finish.onchange = E.use3.onchange = E.c2.oninput = E.c3.oninput = E.color.oninput = xcUi;
      this.camUi(dlg, E, xcUi);
      xcUi();
      E.nm_name.oninput = E.nm_prefix.oninput = matUi;
      matUi();
      let abbrTouched = false;
      const brandUi = () => {
        nb.hidden = !isNew();
        if (isNew() && !abbrTouched) E.nb_abbr.value = autoAbbr(E.nb_name.value);
        nbh.textContent = E.nb_abbr.value ? fmt(t.abbrHint, {a: codeKey(E.nb_abbr.value)}) : "";
        scale();
      };
      E.brand.onchange = () => { brandUi(); if (isNew()) E.nb_name.focus(); };
      E.nb_name.oninput = brandUi;
      E.nb_abbr.oninput = () => { abbrTouched = !!E.nb_abbr.value; brandUi(); };
      E.nb_tare.oninput = () => scale();
      const scale = () => {
        const [tv, src] = isNew() ? this.tareFor(null, E.tare_g.value, E.nb_tare.value) : this.tareFor(E.brand.value, E.tare_g.value);
        E.tare_g.placeholder = this._n(tv);
        if (E.gross_g.value === "") { wres.className = "scale full muted"; wres.textContent = t.scaleHint; return; }
        const r = Math.max(0, Math.round((Number(E.gross_g.value) - tv) * 10) / 10);
        E.remaining_g.value = r;
        wres.className = "scale full on";
        wres.innerHTML = `<div>${esc(fmt(t.byScale, {r: g0(r), g: g0(E.gross_g.value), t: g0(tv)}))}</div>
          <div class="muted">${esc(t.tare.replace(/\s*\(.*\)$/, ""))}: ${esc(g0(tv))} · ${esc(t.tareSrc[src] || "")}</div>`;
      };
      E.gross_g.oninput = E.tare_g.oninput = scale;
      E.remaining_g.oninput = () => { if (E.gross_g.value !== "") { E.gross_g.value = ""; scale(); } };
      scale();
      if (E.tpl) {
        // a template fills in everything except the colour; what was typed for this spool stays
        E.tpl.onchange = () => {
          const p = tpls.find(x => x.id === E.tpl.value), keep = {};
          for (const k of ["code", "color", "color_name", "slot", "location", "note"]) if (E[k]?.value) keep[k] = E[k].value;
          this._seq++; this.openEdit(null, p ? this.tplPreset(p, keep) : keep);
        };
        if (s._tpl) E.color_name.focus();
      }
      dlg.querySelector("#cancel").onclick = () => dlg.close();
      dlg.querySelector("#save").onclick = async () => {
        const fd = new FormData(form), data = {};
        for (const k of ["code","brand","material","product","finish","color_name","location","note","dried"]) data[k] = (fd.get(k) || "").toString().trim();
        data.colors = extra();
        if (isNew()) {
          data.brand = (fd.get("nb_name") || "").toString().trim();
          const nbt = fd.get("nb_tare");
          const made = data.brand && await this.call("set_brand", {brand: data.brand, ...(E.nb_abbr.value ? {abbreviation: E.nb_abbr.value} : {}), ...(nbt !== "" && nbt != null ? {tare_g: Number(nbt)} : {})}, true);
          if (!made) { dlg.querySelector(".dacts").insertAdjacentHTML("beforebegin", `<div class="err">${esc(this._err || t.brandName)}</div>`); return; }
        }
        if (isNewMat()) {
          const name = (fd.get("nm_name") || "").toString().trim();
          if (!name) { E.nm_name.focus(); return; }
          const pre = (fd.get("nm_prefix") || "").toString().trim();
          const made = this.matInfo(name) || await this.call("set_material", {material: name, ...(pre ? {code_prefix: pre} : {})}, true);
          if (!made) { dlg.querySelector(".err")?.remove(); dlg.querySelector(".dacts").insertAdjacentHTML("beforebegin", `<div class="err">${esc(this._err)}</div>`); return; }
          data.material = this.matInfo(name)?.name || name;
        }
        data.code = data.code.toUpperCase();
        for (const k of ["net_g","remaining_g","tare_g","price","low_g"]) { const v = fd.get(k); data[k] = v === "" || v == null ? null : Number(v); }
        const c = fd.get("color"); data.color = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
        data.slot = fd.get("slot") || null;
        if (id) data.empty = !!fd.get("empty");
        else for (const k of Object.keys(data)) if (data[k] === null || data[k] === "") delete data[k];
        if (data.net_g == null) delete data.net_g; if (data.remaining_g == null) delete data.remaining_g;
        const gross = fd.get("gross_g");
        if (gross !== "" && gross != null) { data.gross_g = Number(gross); delete data.remaining_g; }
        const ok = id ? await this.call("update_spool", {spool: id, ...data}) : await this.call("add_spool", data, true);
        if (ok) { if (!id && ok.spool) { this._codeRes = {spool: ok.spool}; this._code = ok.spool.code; } dlg.close(); }
        else dlg.querySelector(".dacts").insertAdjacentHTML("beforebegin", `<div class="err">${esc(this._err)}</div>`);
      };
      if (id) {
        dlg.querySelector("#arch").onclick = async () => { if (await this.call("remove_spool", {spool: id})) dlg.close(); };
        dlg.querySelector("#del").onclick = async () => { if (confirm(t.confirmDel) && await this.call("remove_spool", {spool: id, delete: true})) { this._codeRes = null; dlg.close(); } };
      }
    });
  }

  openBrands() {
    const t = this.t, list = this._data.brands || [];
    this.dialog(`<h3>${t.brands}</h3><div class="muted" style="margin-bottom:10px">${esc(t.brandsHint)}</div>
      <div class="blist">${list.map(b => `<button class="brow" data-b="${esc(b.name)}"><span>${esc(b.name)}</span><span class="mono">${esc(b.abbr)}</span>
        <span class="muted mono">${g0(b.tare)}${b.tare_src === "generic" ? " ?" : ""}</span><span class="muted mono">${b.spools ? `${b.spools} ×` : ""}</span></button>`).join("")}</div>
      <div class="form3" style="margin-top:12px"><label>${esc(t.brandName)}<input id="bn" autocomplete="off"></label>
        <label>${esc(t.abbr)}<input id="ba" maxlength="4" style="text-transform:uppercase"></label>
        <label>${esc(t.tare)}<input id="bt" type="number" min="0" step="1" placeholder="${GENERIC_TARE}"></label></div>
      <div class="muted" id="bh" style="margin-top:6px"></div>
      <div class="dacts"><button class="b s" id="cancel">${t.close}</button><button class="b" id="save">${t.save}</button></div>`, dlg => {
      const bn = dlg.querySelector("#bn"), ba = dlg.querySelector("#ba"), bt = dlg.querySelector("#bt"), bh = dlg.querySelector("#bh");
      let touched = false;
      const hint = () => { bh.textContent = ba.value ? fmt(t.abbrHint, {a: codeKey(ba.value)}) : ""; };
      bn.oninput = () => { const b = this.brand(bn.value); if (!touched) ba.value = b ? b.abbr : autoAbbr(bn.value); hint(); };
      ba.oninput = () => { touched = !!ba.value; hint(); };
      dlg.querySelectorAll("[data-b]").forEach(el => el.onclick = () => {
        const b = this.brand(el.dataset.b); if (!b) return;
        bn.value = b.name; ba.value = b.abbr; touched = true;
        bt.value = b.tare_src === "brand" ? b.tare : ""; bt.placeholder = this._n(b.tare); hint(); ba.focus();
      });
      dlg.querySelector("#cancel").onclick = () => dlg.close();
      dlg.querySelector("#save").onclick = async () => {
        if (!bn.value.trim()) { bn.focus(); return; }
        const ok = await this.call("set_brand", {brand: bn.value.trim(), ...(ba.value ? {abbreviation: ba.value} : {}), ...(bt.value !== "" ? {tare_g: Number(bt.value)} : {})}, true);
        if (ok) dlg.close();
        else { dlg.querySelector(".err")?.remove(); dlg.querySelector(".dacts").insertAdjacentHTML("beforebegin", `<div class="err">${esc(this._err)}</div>`); }
      };
    });
  }

  // colour from the phone camera (live picture needs HTTPS; a photo works everywhere); nothing leaves the phone
  camUi(dlg, E, after) {
    const t = this.t, $ = id => dlg.querySelector("#" + id), box = $("cam"), video = $("camv"), img = $("cami");
    const key = "bfo-cam-white";
    let stream = null, white = false, found = null;
    const gains = () => { try { return JSON.parse(localStorage.getItem(key) || "null"); } catch (e) { return null; } };
    const wbUi = () => { $("camwr").hidden = !gains(); };
    const stop = () => { if (stream) stream.getTracks().forEach(x => x.stop()); stream = null; };
    dlg.addEventListener("close", stop);
    const show = (hexv) => {
      if (white) {
        try { localStorage.setItem(key, JSON.stringify(camGains(hexv))); } catch (e) { /* private mode */ }
        white = false; $("camwmsg").textContent = t.camWhiteDone; wbUi(); return;
      }
      found = hexv; $("camres").hidden = false; $("camc").style.background = hexv; $("camh").textContent = hexv.toUpperCase();
      $("camn").textContent = t.cg[colorGroup(hexv)] || "";
    };
    const grab = (src, w, h) => {
      const c = document.createElement("canvas"), sc = Math.min(1, 480 / Math.max(w, h));
      c.width = Math.round(w * sc); c.height = Math.round(h * sc);
      const ctx = c.getContext("2d", {willReadFrequently: true}); ctx.drawImage(src, 0, 0, c.width, c.height);
      const v = camSample(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height, white ? null : gains());
      if (v) show(v);
    };
    $("camb").onclick = async () => {
      box.hidden = !box.hidden; wbUi();
      if (box.hidden) { stop(); return; }
      if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) { $("camnote").hidden = false; $("camgo").hidden = true; video.hidden = true; return; }
      try {
        stream = await navigator.mediaDevices.getUserMedia({video: {facingMode: {ideal: "environment"}, width: {ideal: 1280}}, audio: false});
        video.srcObject = stream; video.hidden = false; img.hidden = true; await video.play().catch(() => {});
      } catch (e) { $("camnote").hidden = false; $("camgo").hidden = true; video.hidden = true; }
    };
    $("camgo").onclick = () => { if (video.videoWidth) grab(video, video.videoWidth, video.videoHeight); };
    $("camf").onchange = () => {
      const f = $("camf").files?.[0]; if (!f) return;
      const url = URL.createObjectURL(f);
      img.onload = () => { img.hidden = false; video.hidden = true; grab(img, img.naturalWidth, img.naturalHeight); };
      img.src = url; $("camf").value = "";
    };
    $("campb").onclick = () => $("camf").click();
    $("camwb").onclick = () => { white = true; $("camwmsg").textContent = t.camWhiteHint; };
    $("camwr").onclick = () => { try { localStorage.removeItem(key); } catch (e) { /* private mode */ } $("camwmsg").textContent = ""; wbUi(); };
    $("camuse").onclick = () => {
      if (!found) return;
      E.color.value = found;
      const name = String(E.color_name.value || "").trim();
      if (!name || Object.values(t.cg).includes(name)) E.color_name.value = t.cg[colorGroup(found)] || name;
      after(); stop(); box.hidden = true;
    };
  }

  tplPreset(p, keep = {}) {
    const o = {...keep, _tpl: p.id};
    for (const k of ["brand", "material", "product", "finish", "net_g", "price", "tare_g"]) if (p[k] != null && p[k] !== "") o[k] = p[k];
    if (o.net_g != null) o.remaining_g = o.net_g;
    return o;
  }

  openTemplates() {
    const t = this.t, list = this._data.templates || [];
    const sum = p => [p.brand, p.material, p.finish ? this.finishName(p.finish) : "", p.net_g ? g0(p.net_g) : "", p.price != null ? this.money(p.price) : "",
      p.tare_g != null ? `${t.tare.replace(/\s*\(.*\)$/, "")} ${g0(p.tare_g)}` : ""].filter(Boolean).join(" · ");
    this.dialog(`<h3>${t.templates}</h3><div class="muted" style="margin-bottom:10px">${esc(t.tplHint)}</div>
      ${list.length ? `<div class="blist">${list.map(p => `<div class="trow" data-t="${esc(p.id)}"><button class="tsel" data-t="${esc(p.id)}"><b>${esc(p.name)}</b><span class="muted">${esc(sum(p))}</span></button><button class="b s" data-tadd="${esc(p.id)}">${t.add}</button></div>`).join("")}</div>`
        : `<p class="muted">${esc(t.noTpl)}</p>`}
      <div class="form" id="tf" hidden style="margin-top:12px"><label class="full">${esc(t.tplName)}<input id="tn" autocomplete="off"></label></div>
      <div class="dacts"><span class="left"><button class="b d" id="tdel" hidden>${t.del}</button></span><button class="b s" id="cancel">${t.close}</button><button class="b" id="save" hidden>${t.save}</button></div>`, dlg => {
      let cur = null;
      const tn = dlg.querySelector("#tn");
      const fail = () => { dlg.querySelector(".err")?.remove(); dlg.querySelector(".dacts").insertAdjacentHTML("beforebegin", `<div class="err">${esc(this._err)}</div>`); };
      dlg.querySelectorAll(".tsel").forEach(el => el.onclick = () => {
        cur = list.find(p => p.id === el.dataset.t); if (!cur) return;
        dlg.querySelectorAll(".trow").forEach(r => r.classList.toggle("on", r.dataset.t === cur.id));
        dlg.querySelector("#tf").hidden = dlg.querySelector("#tdel").hidden = dlg.querySelector("#save").hidden = false;
        tn.value = cur.name; tn.focus();
      });
      dlg.querySelectorAll("[data-tadd]").forEach(el => el.onclick = () => { const p = list.find(x => x.id === el.dataset.tadd); if (p) { this._seq++; this.openEdit(null, this.tplPreset(p)); } });
      dlg.querySelector("#cancel").onclick = () => dlg.close();
      dlg.querySelector("#save").onclick = async () => {
        if (!cur) return;
        if (!tn.value.trim()) { tn.focus(); return; }
        if (await this.call("save_template", {template: cur.id, name: tn.value.trim()}, true)) dlg.close(); else fail();
      };
      dlg.querySelector("#tdel").onclick = async () => { if (cur && await this.call("remove_template", {template: cur.id}, true)) dlg.close(); else fail(); };
    });
  }

  openMaterials() {
    const t = this.t, list = this.mats();
    const used = {};
    for (const sp of this._data?.spools || []) if (isActive(sp)) used[String(sp.material || "").toLowerCase()] = (used[String(sp.material || "").toLowerCase()] || 0) + 1;
    const rows = MAT_GROUPS.map(g => { const ms = list.filter(m => m.group === g); return ms.length ? `<div class="mgrp">${esc(t.grp[g])}</div>` + ms.map(m => `<button class="brow mrow ${m.group === "own" ? "" : "ro"}" ${m.group === "own" ? `data-m="${esc(m.name)}"` : ""}><span>${esc(m.name)}</span><span class="mono">${esc(m.prefix)}</span>
        <span class="muted">${esc(matNeeds(m).map(k => t.need[k]).join(" · "))}</span><span class="muted mono">${used[m.name.toLowerCase()] ? `${used[m.name.toLowerCase()]} ×` : ""}</span></button>`).join("") : ""; }).join("");
    this.dialog(`<h3>${t.materials}</h3><div class="muted" style="margin-bottom:10px">${esc(t.matsHint)}</div>
      <div class="blist">${rows}</div>
      <div class="form3" style="margin-top:12px"><label>${esc(t.matName)}<input id="mn" autocomplete="off"></label>
        <label>${esc(t.codeStart)}<input id="mp" maxlength="4" style="text-transform:uppercase"></label></div>
      <div class="muted" id="mph" style="margin-top:6px"></div>
      <div class="dacts"><span class="left"><button class="b d" id="mdel" hidden>${t.removeMat}</button></span><button class="b s" id="cancel">${t.close}</button><button class="b" id="save">${t.save}</button></div>`, dlg => {
      const mn = dlg.querySelector("#mn"), mp = dlg.querySelector("#mp"), mph = dlg.querySelector("#mph"), del = dlg.querySelector("#mdel");
      const own = () => { const m = this.matInfo(mn.value); return m && m.group === "own" ? m : null; };
      const hint = () => { const p = codeKey(mp.value) || codeKey(mn.value).slice(0, 3); mph.textContent = mn.value.trim() && p ? fmt(t.codeStartHint, {p}) : ""; del.hidden = !own(); };
      mn.oninput = mp.oninput = hint;
      dlg.querySelectorAll("[data-m]").forEach(el => el.onclick = () => { const m = this.matInfo(el.dataset.m); if (!m) return; mn.value = m.name; mp.value = m.prefix; hint(); mp.focus(); });
      const fail = () => { dlg.querySelector(".err")?.remove(); dlg.querySelector(".dacts").insertAdjacentHTML("beforebegin", `<div class="err">${esc(this._err)}</div>`); };
      dlg.querySelector("#cancel").onclick = () => dlg.close();
      del.onclick = async () => { const m = own(); if (m && await this.call("set_material", {material: m.name, remove: true}, true)) dlg.close(); else fail(); };
      dlg.querySelector("#save").onclick = async () => {
        if (!mn.value.trim()) { mn.focus(); return; }
        if (await this.call("set_material", {material: mn.value.trim(), ...(mp.value ? {code_prefix: mp.value} : {})}, true)) dlg.close(); else fail();
      };
    });
  }

  exportCsv() {
    const comma = (1.5).toLocaleString(this._hass?.language || "en").includes(","), sep = comma ? ";" : ",";
    const cell = (k, v) => {
      if (v == null) return "";
      if (typeof v === "boolean") return v ? "1" : "";
      let x = String(v);
      if (comma && CSV_NUM.includes(k)) x = x.replace(".", ",");
      return x.includes(sep) || /["\n\r]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x;
    };
    const lines = [CSV_COLS.join(sep)].concat((this._data.spools || []).map(sp => CSV_COLS.map(k => cell(k, sp[k])).join(sep)));
    const blob = new Blob(["\uFEFF" + lines.join("\r\n") + "\r\n"], {type: "text/csv;charset=utf-8"});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `filament-${new Date().toISOString().slice(0, 10)}.csv`;
    this.shadowRoot.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  openImport() {
    const t = this.t;
    this.dialog(`<h3>${t.importTitle}</h3><div class="muted" style="margin-bottom:12px">${esc(t.importHint)}</div>
      <input type="file" id="file" accept=".csv,text/csv,text/plain">
      <div id="prev" style="margin:12px 0"></div>
      <label class="ck" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="upd" checked style="width:auto">${t.updateExisting}</label>
      <div class="dacts"><button class="b s" id="cancel">${t.close}</button><button class="b" id="go" disabled>${t.doImport}</button></div>`, dlg => {
      let items = [];
      const prev = dlg.querySelector("#prev"), go = dlg.querySelector("#go");
      dlg.querySelector("#cancel").onclick = () => dlg.close();
      dlg.querySelector("#file").onchange = async ev => {
        const f = ev.target.files?.[0]; if (!f) return;
        items = csvParse(await f.text());
        const known = items.filter(x => x.code && this.findCode(x.code)).length;
        prev.innerHTML = items.length ? `<b>${esc(fmt(t.importFound, {n: items.length, a: items.length - known, u: known}))}</b>` : `<span class="err">${esc(t.importNone)}</span>`;
        go.disabled = !items.length;
      };
      go.onclick = async () => {
        go.disabled = true;
        const r = await this.call("import_spools", {spools: items, update_existing: dlg.querySelector("#upd").checked}, true);
        if (!r) { prev.innerHTML = `<div class="err">${esc(this._err)}</div>`; go.disabled = false; return; }
        prev.innerHTML = `<b>${esc(fmt(t.importDone, {a: r.added ?? 0, u: r.updated ?? 0, s: r.skipped ?? 0}))}</b>` +
          (r.errors || []).map(e => `<div class="err" style="margin:6px 0 0">${esc(fmt(t.importRow, {r: e.row, e: e.error}))}</div>`).join("");
      };
    });
  }

  // whole inventory as one JSON file, and back
  openBackup() {
    const t = this.t;
    this.dialog(`<h3>${t.bkTitle}</h3><div class="muted" style="margin-bottom:12px">${esc(fmt(t.bkHint, {dir: "config/bambu_filament_organiser/backups"}))}</div>
      <div class="dacts" style="justify-content:flex-start;margin:0 0 16px"><button class="b" id="dl">${t.bkDownload}</button></div>
      <h4 style="margin:0 0 8px">${t.bkRestore}</h4>
      <input type="file" id="file" accept=".json,application/json">
      <div id="prev" style="margin:12px 0"></div>
      <div class="dacts"><button class="b s" id="cancel">${t.close}</button><button class="b" id="go" disabled>${t.bkGo}</button></div>`, dlg => {
      let backup = null;
      const prev = dlg.querySelector("#prev"), go = dlg.querySelector("#go");
      dlg.querySelector("#cancel").onclick = () => dlg.close();
      dlg.querySelector("#dl").onclick = async () => {
        const r = await this.call("backup", {}, true);
        if (!r || r === true) { prev.innerHTML = `<div class="err">${esc(this._err)}</div>`; return; }
        const blob = new Blob([JSON.stringify(r, null, 1)], {type: "application/json"}), a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `filament-backup-${today()}.json`;
        this.shadowRoot.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      };
      dlg.querySelector("#file").onchange = async ev => {
        const f = ev.target.files?.[0]; if (!f) return;
        try { backup = JSON.parse(await f.text()); } catch (e) { backup = null; }
        const ok = backup && backup.format === "bambu_filament_organiser_backup" && backup.inventory && typeof backup.inventory.spools === "object";
        if (!ok) { backup = null; prev.innerHTML = `<span class="err">${esc(t.bkBad)}</span>`; go.disabled = true; return; }
        const prints = (backup.printers || []).reduce((a, p) => a + ((p && p.data && p.data.prints) || []).length, 0);
        const date = backup.created ? new Date(backup.created).toLocaleString(this._hass?.language) : "–";
        prev.innerHTML = `<b>${esc(fmt(t.bkFound, {date, n: Object.keys(backup.inventory.spools || {}).length, p: prints}))}</b><div class="muted" style="margin-top:6px">${esc(t.bkWarn)}</div>`;
        go.disabled = false;
      };
      go.onclick = async () => {
        go.disabled = true;
        const r = await this.call("restore", {backup}, true);
        if (!r || r === true) { prev.innerHTML = `<div class="err">${esc(this._err)}</div>`; go.disabled = false; return; }
        prev.innerHTML = `<b>${esc(fmt(t.bkDone, {n: r.spools ?? 0, file: String(r.before || "").split("/").pop()}))}</b>`;
      };
    });
  }

  async openFm() {
    const t = this.t;
    const plan = await this.call("filament_manager_preview", {}, true);
    if (!plan || plan === true) {
      this.dialog(`<h3>${t.fm}</h3><p class="err">${esc(this._err)}</p><div class="dacts"><button class="b s" id="c">${t.close}</button></div>`, dlg => { dlg.querySelector("#c").onclick = () => dlg.close(); });
      return;
    }
    // "link with an existing spool": any spool in stock that is not linked to an entry still in the Filament Manager
    const live = new Set([...plan.add, ...plan.same, ...plan.linked].map(r => String(r.fm_id)));
    const cands = r => (this._data.spools || []).filter(x => !x.archived && isActive(x) && x.id !== r.spool_id && !(x.fm_id && live.has(String(x.fm_id))))
      .sort((a, b) => (matBase(a.material) !== matBase(r.material)) - (matBase(b.material) !== matBase(r.material)) || String(a.code).localeCompare(String(b.code)));
    const opt = (x, sel = false) => `<option value="${esc(x.id)}" ${sel ? "selected" : ""}>${esc([x.code, x.color_name, x.product || x.material, x.brand].filter(Boolean).join(" · "))} (${g0(x.remaining_g)})</option>`;
    const linkSel = r => { const mine = r.spool_id && this.spool(r.spool_id);
      return `<select class="fmlk" data-lk="${esc(r.fm_id)}" title="${esc(t.fmLinkTo)}" aria-label="${esc(t.fmLinkTo)}">${mine ? opt(mine, true) : `<option value="">${esc(t.fmLinkTo)}: ${esc(t.fmAsNew)}</option>`}${cands(r).map(x => opt(x)).join("")}</select>`; };
    const row = (r, on, extra = "") => `<div class="fmline"><label class="ck fmrow"><input type="checkbox" data-fid="${esc(r.fm_id)}" ${on ? "checked" : ""} style="width:auto">
      <span class="dot" style="background:${esc(r.color)}"></span><span>${esc([r.brand, r.name || r.material].filter(Boolean).join(" "))}</span><span class="muted">${g0(r.remaining_g)}</span>${extra}</label>${linkSel(r)}</div>`;
    const same = plan.same.map(r => row(r, false, `<span class="muted">=</span>`)).join("");
    const diff = plan.diff.map(r => `<div class="muted"><b class="mono">${esc(r.code || "")}</b>: ${g0(r.ours_g)} · Filament Manager ${g0(r.remaining_g)}</div>`).join("");
    const nothing = !plan.add.length && !plan.same.length;
    this.dialog(`<h3>${t.fm}</h3><div class="muted" style="margin-bottom:10px">${esc(t.fmHint)}</div>
      ${plan.add.length ? `<h4>${t.fmNew}</h4>${plan.add.map(r => row(r, !r.similar, r.similar ? `<span class="muted">· ${esc(t.fmSimilar)}</span>` : "")).join("")}` : ""}
      ${plan.same.length ? `<h4>${t.fmSame}</h4><div class="muted">${esc(t.fmSameHint)}</div>${same}` : ""}
      ${plan.linked.length ? `<p class="muted">${esc(fmt(t.fmLinked, {n: plan.linked.length}))}</p>` : ""}
      ${diff ? `<h4>${t.fmDiff}</h4>${diff}` : ""}
      ${nothing ? `<p><b>${esc(t.fmNothing)}</b></p>` : ""}
      <div id="res" style="margin:10px 0"></div>
      <div class="dacts"><span class="left">${plan.can_undo ? `<button class="b s" id="undo">${t.fmUndo}</button>` : ""}</span><button class="b s" id="c">${t.close}</button>${nothing ? "" : `<button class="b" id="go">${t.doImport}</button>`}</div>`, dlg => {
      const res = dlg.querySelector("#res");
      dlg.querySelector("#c").onclick = () => dlg.close();
      dlg.querySelectorAll("[data-lk]").forEach(sel => sel.onchange = () => { const box = dlg.querySelector(`[data-fid="${CSS.escape(sel.dataset.lk)}"]`); if (box && sel.value && plan.add.some(r => r.fm_id === sel.dataset.lk)) box.checked = false; });
      const go = dlg.querySelector("#go");
      if (go) go.onclick = async () => {
        go.disabled = true;
        const ticked = new Set([...dlg.querySelectorAll("[data-fid]")].filter(x => x.checked).map(x => x.dataset.fid));
        const chosen = Object.fromEntries([...dlg.querySelectorAll("[data-lk]")].map(x => [x.dataset.lk, x.value]));
        // a new entry linked to a spool in stock is only linked; a "same" entry is linked unless ticked to be added
        const link = Object.fromEntries([...plan.add.filter(r => chosen[r.fm_id]), ...plan.same.filter(r => !ticked.has(r.fm_id) && chosen[r.fm_id])].map(r => [r.fm_id, chosen[r.fm_id]]));
        const add = [...plan.add, ...plan.same].filter(r => ticked.has(r.fm_id) && !(r.fm_id in link)).map(r => r.fm_id);
        const r = await this.call("filament_manager_import", {add, link}, true);
        if (!r) { res.innerHTML = `<div class="err">${esc(this._err)}</div>`; go.disabled = false; return; }
        res.innerHTML = `<b>${esc(fmt(t.fmDone, {a: r.added ?? 0, l: r.linked ?? 0}))}</b>`;
      };
      const undo = dlg.querySelector("#undo");
      if (undo) undo.onclick = async () => {
        undo.disabled = true;
        const r = await this.call("filament_manager_undo", {}, true);
        res.innerHTML = r ? `<b>${esc(fmt(t.fmUndone, {r: r.removed ?? 0, k: r.kept ?? 0}))}</b>` : `<div class="err">${esc(this._err)}</div>`;
      };
    });
  }

  // correct a recorded print: which spool printed each part, and how many grams
  openPrint(id) {
    const t = this.t, d = this._data, p = this._allPrints().find(x => x.id === id); if (!p) return;
    const slots = d.slots || {}, active = (d.spools || []).filter(isActive);
    // a part without a spool gets the spool now in its slot as a suggestion
    const rows = (p.parts || []).map(x => ({slot: x.slot || "", spool: x.spool_id || "", code: x.code || "", grams: x.grams}));
    // a print still waiting for its grams (1.6.2): one row per slot that printed, to type the grams by hand
    if (p.missing && !rows.length) {
      const was = p.slots || {};
      (p.active?.length ? p.active : [""]).forEach(s => rows.push({slot: s, spool: was[s] && this.spool(was[s]) ? was[s] : "", code: "", grams: 0}));
    }
    const suggest = rows.filter(r => !r.spool && r.slot && slots[r.slot]?.spool_id && this.spool(slots[r.slot].spool_id));
    suggest.forEach(r => { r.spool = slots[r.slot].spool_id; });
    const loose = Math.round(((p.unassigned_g || 0) - rows.filter(x => !x.spool).reduce((a, x) => a + x.grams, 0)) * 100) / 100;
    if (loose > 0) rows.push({slot: "", spool: "", code: "", grams: loose});
    const opts = r => {
      const cur = r.spool, sp = cur && this.spool(cur), list = active.concat(sp && !active.includes(sp) ? [sp] : []);
      return `<option value="">${t.none}</option>` + (cur && !sp ? `<option value="${esc(cur)}" selected>${esc(r.code || cur)}</option>` : "")
        + list.map(x => `<option value="${esc(x.id)}" ${x.id === cur ? "selected" : ""}>${esc(this.label(x))} · ${g0(x.remaining_g)}</option>`).join("");
    };
    this.dialog(`<h3>${t.edit}: ${esc(p.name || "—")}</h3><p class="muted">${esc(t.printHint)}</p>${suggest.length ? `<p class="warn info">${esc(t.printSuggest)}</p>` : ""}
<div class="form"><label class="full">${t.resultP}<select id="pst">${["finish", "failed", "cancelled"].map(k => `<option value="${k}" ${k === (p.state || "finish") ? "selected" : ""}>${esc(this.stateName(k))}</option>`).join("")}</select></label>${(d.projects || []).length || p.project ? `<label class="full">${t.project}<select id="proj"><option value="">${t.noneL}</option>${(d.projects || []).filter(x => !x.closed || x.id === p.project).map(x => `<option value="${esc(x.id)}" ${x.id === p.project ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>` : ""}${rows.map((r, i) => `<label class="full">${esc(slots[r.slot]?.label || r.slot || t.unassigned)}
        <span class="prow"><select data-ps="${i}">${opts(r)}</select><input data-pg="${i}" type="number" min="0" step="0.1" value="${r.grams}"><span>g</span></span></label>`).join("")}${d.gcode_on ? `<label class="full">${t.from_file}<select id="pfile"><option value="">—</option>${(d.gcode_files || []).map(f => `<option value="${esc(f)}">${esc(f)}</option>`).join("")}</select></label><label class="full">${t.plate}<input id="pplate" type="number" min="1" step="1" value=""></label>` : ""}</div>
      <div class="dacts"><button class="b s" id="cancel">${t.cancel}</button><button class="b" id="save">${t.save}</button></div>`, dlg => {
      dlg.querySelector("#cancel").onclick = () => dlg.close();
      dlg.querySelector("#save").onclick = async () => {
        const file = dlg.querySelector("#pfile")?.value;
        if (file) {
          const fd = {print_id: id, file}, plate = Math.floor(Number(dlg.querySelector("#pplate").value) || 0);
          if (plate > 0) fd.plate = plate;
          const st0 = dlg.querySelector("#pst").value;
          if (st0 !== (p.state || "finish")) fd.state = st0;
          const pj0 = dlg.querySelector("#proj");
          if (pj0 && pj0.value !== (p.project || "") && !(await this.call("set_print_project", {print_id: id, project: pj0.value || null}))) return;
          if (await this.call("edit_print", fd)) dlg.close();
          return;
        }
        const parts = rows.map((r, i) => ({slot: r.slot, spool: dlg.querySelector(`[data-ps="${i}"]`).value || null, grams: Math.max(0, Number(dlg.querySelector(`[data-pg="${i}"]`).value) || 0)}));
        const state = dlg.querySelector("#pst").value, data = {print_id: id, parts};
        if (state !== (p.state || "finish")) data.state = state;
        const pj = dlg.querySelector("#proj");
        if (pj && pj.value !== (p.project || "") && !(await this.call("set_print_project", {print_id: id, project: pj.value || null}))) return;
        if (await this.call("edit_print", data)) dlg.close();
      };
    });
  }

  // ---------------------------------------------------------------- 1.5.0: maintenance, projects, prices, stock check, report
  maintName(x) {
    const kind = this.t.maintKind?.[x.kind];
    if (x.kind === "custom") return x.name || "—";
    if (x.kind === "plate" && x.name && kind) return `${kind}: ${x.name}`;
    return kind || x.name || x.kind;
  }
  // build plates in a stable order (the maintenance list is sorted by what is due next); [] for a backend without them
  _plates() {
    const d = this._data, list = (d?.maint || []).filter(x => x.kind === "plate");
    if (d?.ams_humidity === undefined && !list.some(x => x.now !== undefined)) return [];
    return list.sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")) || String(a.id).localeCompare(String(b.id)));
  }
  // with two or more plates: which one is in the printer now
  plateRow() {
    const plates = this._plates(), t = this.t;
    if (plates.length < 2) return "";
    return `<label class="plsel"><span>${esc(t.plate)}</span><select data-plate="1" data-k="plate">${plates.map(x => `<option value="${esc(x.id)}" ${x.now ? "selected" : ""}>${esc(x.name || t.plate)}</option>`).join("")}</select></label>`;
  }
  // humidity per AMS (snapshot `ams_humidity`); the name of a unit as its footer has it
  _hums() { return this._data?.ams_humidity || {}; }
  _humName(id) {
    const ht = String(id).startsWith("ht");
    if (Object.keys(this._hums()).length < 2) return ht ? "AMS HT" : "AMS";
    return ht ? `AMS HT ${String(id).slice(2)}` : `AMS ${id}`;
  }
  // the humidity of an AMS box, shown with two or more units or when the unit has its own settings
  _humFoot(unit) {
    const id = unit.startsWith("HT ") ? `ht${unit.slice(3)}` : unit, h = this._hums()[id], t = this.t;
    if (!h || !(h.set || (Object.keys(this._hums()).length > 1 && h.value != null))) return "";
    return `<button class="humb${h.high ? " hi" : ""}" data-hum="${esc(id)}" title="max ${esc(this._n(h.max))} %">${esc(t.humidity)} ${h.value == null ? "–" : `${Math.round(h.value)} %`}</button>`;
  }
  // the humidity in the AMS heading (the common sensor); it opens the settings when there are units
  _humHead() {
    const hum = this._data.humidity, t = this.t;
    if (!hum) return "";
    const tag = Object.keys(this._hums()).length ? "button" : "span";
    return `<span class="sp"></span><${tag} class="hum ${hum.high ? "hi" : ""}"${tag === "button" ? ` data-hum="1"` : ""} title="max ${esc(this._n(hum.max))} %">${esc(t.humidity)} ${esc(Math.round(hum.value))} %</${tag}>`;
  }
  // the rows of `box` brought up to `html` in place, matched by data-row. A field being edited keeps the focus,
  // a button stays under the finger, and the order of the rows changes only while the focus is elsewhere
  _patch(box, html) {
    const tpl = document.createElement("template"); tpl.innerHTML = html;
    const at = this.shadowRoot.activeElement;
    const old = new Map([...box.children].map(el => [el.dataset.row, el]));
    const rows = [...tpl.content.children].map(n => { const o = old.get(n.dataset.row); if (!o) return n; old.delete(n.dataset.row); morph(o, n, at); return o; });
    old.forEach(el => el.remove());
    if (box.contains(at)) rows.filter(el => el.parentNode !== box).forEach(el => box.append(el));
    else if (rows.some((el, i) => box.children[i] !== el)) box.replaceChildren(...rows);
  }
  projName(id) { const p = (this._data?.projects || []).find(x => x.id === id); return p ? p.name : ""; }
  // active spools not weighed for more than `stock_days` days (same rule as logic.stale_spools), never weighed first, then the oldest
  staleSpools() {
    const days = num(this._data?.stock_days) || 0;
    if (days <= 0) return [];
    return (this._data?.spools || []).filter(isActive).map(s => ({s, n: daysSince(s.weighed)})).filter(x => x.n == null || x.n > days)
      .sort((a, b) => (a.n == null ? 1e9 : 0) - (b.n == null ? 1e9 : 0) || (b.n ?? 0) - (a.n ?? 0) || String(a.s.code).localeCompare(String(b.s.code)));
  }
  _hrs(v) { return this._n(Math.round((num(v) || 0) * 10) / 10, 1); }
  _err_(dlg) { dlg.querySelectorAll(".err").forEach(x => x.remove()); if (this._err) dlg.querySelector(".dacts")?.insertAdjacentHTML("beforebegin", `<div class="err">${esc(this._err)}</div>`); }

  openMaint() {
    const t = this.t;
    const bar = x => `<div class="statl"><div class="st" style="grid-template-columns:minmax(0,1fr) auto"><span class="bar"><i style="width:${Math.min(100, num(x.pct) || 0).toFixed(0)}%;${x.due ? "background:#f5a524" : ""}"></i></span>
          <span class="mono" ${x.due ? 'style="color:#f5a524"' : ""}>${x.due ? esc(t.maintDue) : esc(fmt(t.maintLeft, {h: this._hrs(x.left_h)}))}</span></div></div>`;
    const tools = (x, remove) => `<div class="tools muted"><span>${esc(fmt(t.maintEvery, {h: this._hrs(x.every_h)}))} · ${esc(x.last_at ? fmt(t.maintLast, {d: x.last_at}) : t.maintNever)}</span><span class="sp"></span>
          <input data-mi="${esc(x.id)}" type="number" min="0" step="1" value="${esc(x.every_h)}" style="width:76px" title="${esc(t.intervalH)}" aria-label="${esc(t.intervalH)}">
          <button class="b s" data-md="${esc(x.id)}">${t.maintDone}</button><button class="b s" data-mr="${esc(x.id)}" ${remove ? "" : "hidden"}>${t.remove}</button></div>`;
    const plates = () => {
      const list = this._plates(), many = list.length > 1;
      return list.map(x => `<div class="mplate${many && x.now ? " now" : ""}" data-row="${esc(x.id)}">
        <label class="mnow" ${many ? "" : "hidden"}><input type="radio" name="mnow" data-pl="${esc(x.id)}" ${x.now ? "checked" : ""}><span>${esc(t.plateNow)}</span></label>
        <div class="mph"><input data-pn="${esc(x.id)}" type="text" maxlength="40" value="${esc(x.name || "")}" placeholder="${esc(t.plate)}" aria-label="${esc(t.plateName)}"><span class="muted mono">${x.hours == null ? "" : esc(fmt(t.plateHours, {h: this._hrs(x.hours)}))}</span></div>
        ${bar(x)}${tools(x, many)}</div>`).join("");
    };
    const others = () => {
      const mine = new Set(this._plates().map(x => x.id));
      return (this._data.maint || []).filter(x => !mine.has(x.id)).map(x => `<div data-row="${esc(x.id)}"><div class="statl"><div class="st" style="grid-template-columns:minmax(0,1.4fr) 1fr auto"><span class="nm" style="white-space:normal"><b>${esc(this.maintName(x))}</b></span>
          <span class="bar"><i style="width:${Math.min(100, num(x.pct) || 0).toFixed(0)}%;${x.due ? "background:#f5a524" : ""}"></i></span>
          <span class="mono" ${x.due ? 'style="color:#f5a524"' : ""}>${x.due ? esc(t.maintDue) : esc(fmt(t.maintLeft, {h: this._hrs(x.left_h)}))}</span></div></div>
        ${tools(x, x.kind === "custom" || x.kind === "plate" && !this._plates().length)}</div>`).join("");
    };
    const newer = this._data.ams_humidity !== undefined || this._plates().length > 0;
    this.dialog(`<h3>${t.maintT}</h3>
      <div class="monthline"><b>${t.hoursL}</b><span class="mono">${this._hrs(this._data.print_hours)} h</span></div>
      <p class="muted">${esc(t.maintHint)}</p>
      ${newer ? `<h4 class="mh">${esc(t.platesT)}</h4><p class="muted">${esc(t.plateHint)}</p><div id="mp">${plates()}</div>
      <div class="mpadd"><label>${esc(t.plateName)}<input id="pn" type="text" maxlength="40"></label><label class="ivl">${esc(t.intervalH)}<input id="pe" type="number" min="1" step="1" value="25"></label><button class="b s" id="pa">${esc(t.plateAdd)}</button></div>` : ""}
      <div id="ml">${others()}</div>
      <h4 class="mh">${t.maintAdd}</h4>
      <div class="form"><label>${t.maintName}<input id="mn" type="text"></label><label>${t.intervalH}<input id="me" type="number" min="1" step="1" value="50"></label></div>
      <div class="dacts"><span class="left"><button class="b" id="ma">${t.maintAdd}</button></span><button class="b s" id="c">${t.close}</button></div>`, dlg => {
      const ml = dlg.querySelector("#ml"), mp = dlg.querySelector("#mp");
      const find = id => (this._data.maint || []).find(x => x.id === id);
      const draw = () => { if (mp) this._patch(mp, plates()); this._patch(ml, others()); };
      this._onData = draw;
      for (const box of [mp, ml]) if (box) {
        box.onchange = async ev => {
          const el = ev.target, x = find(el.dataset.mi || el.dataset.pn || el.dataset.pl);
          if (!x) return;
          let ok;
          if (el.dataset.pl) ok = await this.call("set_plate", {plate: x.id});
          else if (el.dataset.pn) {
            const name = el.value.trim();
            if (!name) { el.value = x.name || ""; return; }   // a blank name keeps the old one
            ok = await this.call("save_maintenance", {task: x.id, kind: x.kind, name, every_h: x.every_h});
          } else ok = await this.call("save_maintenance", {task: x.id, kind: x.kind, name: x.name || undefined, every_h: Math.max(0, Number(el.value) || 0)});
          if (!ok) { el.blur(); draw(); }
          this._err_(dlg);
        };
        box.onclick = async ev => {
          const b = ev.target.closest("button"); if (!b) return;
          if (b.dataset.md) await this.call("maintenance_done", {task: b.dataset.md});
          else if (b.dataset.mr) await this.call("remove_maintenance", {task: b.dataset.mr});
          this._err_(dlg);
        };
      }
      const pa = dlg.querySelector("#pa");
      if (pa) pa.onclick = async () => {
        const name = dlg.querySelector("#pn").value.trim(), h = Number(dlg.querySelector("#pe").value) || 0;
        if (h <= 0) return;
        if (await this.call("save_maintenance", {kind: "plate", name: name || undefined, every_h: h})) dlg.querySelector("#pn").value = "";
        this._err_(dlg);
      };
      dlg.querySelector("#ma").onclick = async () => {
        const name = dlg.querySelector("#mn").value.trim(), h = Number(dlg.querySelector("#me").value) || 0;
        if (!name || h <= 0) return;
        if (await this.call("save_maintenance", {kind: "custom", name, every_h: h})) { dlg.querySelector("#mn").value = ""; this._err_(dlg); }
      };
      dlg.querySelector("#c").onclick = () => dlg.close();
    });
  }

  // a humidity sensor and a limit for each AMS; every change is saved at once
  openHumidity() {
    const t = this.t;
    const list = () => {
      const states = this._hass.states;
      const friendly = id => String(states[id]?.attributes?.friendly_name || id);
      const sensors = Object.keys(states).filter(id => id.startsWith("sensor.") && states[id].attributes?.device_class === "humidity").sort((a, b) => friendly(a).localeCompare(friendly(b)));
      return Object.entries(this._hums()).map(([id, h]) => {
        const ids = sensors.filter(x => x !== h.own);
        if (h.chosen && !ids.includes(h.chosen)) ids.unshift(h.chosen);   // kept, also when it is missing now
        const first = h.own ? `<option value="" ${h.chosen ? "" : "selected"}>${esc(t.humOwn)}</option>` : h.chosen ? "" : `<option value="" selected>—</option>`;
        return `<div class="humu" data-row="${esc(id)}">
          <div class="humh"><b>${esc(this._humName(id))}</b><span class="mono${h.high ? " hi" : ""}">${h.value == null ? "–" : `${Math.round(h.value)} %`}</span></div>
          <div class="form"><label>${esc(t.humSensor)}<select data-hs="${esc(id)}">${first}${ids.map(x => `<option value="${esc(x)}" ${x === h.chosen ? "selected" : ""}>${esc(friendly(x))}</option>`).join("")}</select></label>
          <label>${esc(t.humMax)}<input data-hm="${esc(id)}" type="number" min="0" max="100" step="1" value="${h.set ? esc(h.max) : ""}" placeholder="–"></label></div>
          <div class="humr" ${h.set ? "" : "hidden"}><button class="b s" data-hr="${esc(id)}">${esc(t.humReset)}</button></div></div>`;
      }).join("");
    };
    this.dialog(`<h3>${esc(t.humT)}</h3><p class="muted">${esc(t.humHint)}</p><div id="hl">${list()}</div>
      <div class="dacts"><button class="b s" id="c">${t.close}</button></div>`, dlg => {
      const hl = dlg.querySelector("#hl");
      const draw = () => this._patch(hl, list());
      this._onData = this._dlgRender = draw;
      hl.onchange = async ev => {
        const el = ev.target, id = el.dataset.hs || el.dataset.hm, h = this._hums()[id];
        if (!h) return;
        const row = el.closest("[data-row]"), sensor = row.querySelector("[data-hs]").value, max = row.querySelector("[data-hm]");
        const valid = max.value.trim() !== "" && Number.isFinite(Number(max.value)), limit = Math.max(0, Math.min(100, Number(max.value)));
        const data = {ams: id, sensor};
        if (el === max) {
          if (!valid) { max.value = h.set ? h.max : ""; return; }
          max.value = data.max = limit;
        } else if (h.set && valid) data.max = limit;
        if (!await this.call("set_ams_humidity", data)) { el.blur(); draw(); }
        this._err_(dlg);
      };
      hl.onclick = async ev => {
        const b = ev.target.closest("[data-hr]"); if (!b) return;
        b.blur();
        await this.call("set_ams_humidity", {ams: b.dataset.hr});
        this._err_(dlg);
      };
      dlg.querySelector("#c").onclick = () => dlg.close();
    });
  }

  openProjects() {
    const t = this.t;
    const pjs = () => this._data.projects || [];
    const sumRow = (k, v, b) => `<span class="muted">${esc(k)}</span><span class="mono" ${b ? 'style="font-weight:700"' : ""}>${v}</span>`;
    const overview = dlg => {
      const d = this._data, open = pjs().filter(x => !x.closed);
      dlg.querySelector(".dlg").innerHTML = `<h3>${t.projectsT}</h3>
        <div class="form"><label class="full">${t.activeProj}<select id="act"><option value="">${t.noneL}</option>${open.map(x => `<option value="${esc(x.id)}" ${x.id === d.active_project ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label></div>
        <div style="margin-top:12px">${pjs().map(x => `<div class="monthline" data-pj="${esc(x.id)}" tabindex="0" role="button" style="cursor:pointer;${x.closed ? "opacity:.55" : ""}"><b>${esc(x.name)}</b>${x.customer ? `<span class="muted">${esc(x.customer)}</span>` : ""}
          <span class="muted">${x.prints || 0} ${t.printsN}</span><span class="mono">${g0(x.grams)}</span><span class="mono">${this.money(x.total_cost)}</span><span class="mono"><b>${this.money(x.price)}</b></span><span class="muted">${esc(t.projPiece)} ${this.money(x.price_piece)}</span></div>`).join("") || `<p class="muted">${esc(t.projEmpty)}</p>`}</div>
        <div class="dacts"><span class="left"><button class="b" id="new">${t.projNew}</button></span><button class="b s" id="c">${t.close}</button></div>`;
      this._onData = () => { if (this._pjView === "list" && !dlg.querySelector("#act:focus")) overview(dlg); };
      this._pjView = "list";
      dlg.querySelector("#act").onchange = async ev => {
        const id = ev.target.value, cur = pjs().find(x => x.id === (id || this._data.active_project));
        if (cur) await this.call("save_project", {project: cur.id, name: cur.name, active: !!id});
        this._err_(dlg);
      };
      dlg.querySelectorAll("[data-pj]").forEach(el => { const go = () => form(dlg, el.dataset.pj); el.onclick = go; el.onkeydown = ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); go(); } }; });
      dlg.querySelector("#new").onclick = () => form(dlg, null);
      dlg.querySelector("#c").onclick = () => dlg.close();
    };
    const form = (dlg, id) => {
      const p = id ? pjs().find(x => x.id === id) : null; if (id && !p) return overview(dlg);
      const v = p || {name: "", customer: "", pieces: 1, extra: 0, margin: 30, closed: false, note: ""}, mat = (num(p?.material) || 0) + (num(p?.energy) || 0);
      this._pjView = "form"; this._onData = null;
      dlg.querySelector(".dlg").innerHTML = `<h3>${esc(p ? p.name : t.projNew)}</h3>
        <div class="form"><label class="full">${t.projName}<input id="pn" type="text" value="${esc(v.name)}"></label>
          <label>${t.customer}<input id="pc" type="text" value="${esc(v.customer)}"></label><label>${t.pieces}<input id="pp" type="number" min="1" step="1" value="${esc(v.pieces)}"></label>
          <label>${t.extraCost}<input id="pe" type="number" min="0" step="0.01" value="${esc(v.extra)}"></label><label>${t.margin}<input id="pm" type="number" min="0" step="1" value="${esc(v.margin)}"></label>
          <label class="full">${t.note}<textarea id="pt" rows="2">${esc(v.note)}</textarea></label>
          <label class="ck full"><input type="checkbox" id="px" ${v.closed ? "checked" : ""}>${t.closedL}</label></div>
        <div class="monthline" style="margin-top:12px"><b>${t.projTotal}</b><span class="muted">${p ? `${p.prints || 0} ${t.printsN} · ${g0(p.grams)} · ${this._hrs(p.hours)} h` : ""}</span></div>
        <div class="kv" id="sum"></div>
        <div class="dacts"><span class="left">${p ? `<button class="b s" id="rm">${t.remove}</button>` : ""}</span><button class="b s" id="back">${t.cancel}</button><button class="b" id="save">${t.save}</button></div>`;
      const $ = s => dlg.querySelector(s), sum = $("#sum");
      const upd = () => {
        const extra = Math.max(0, Number($("#pe").value) || 0), mg = Math.max(0, Number($("#pm").value) || 0), n = Math.max(1, Math.round(Number($("#pp").value) || 1));
        const total = mat + extra, price = total * (1 + mg / 100);
        sum.innerHTML = sumRow(t.projCost, this.money(mat)) + sumRow(t.extraCost, this.money(extra)) + sumRow(t.projTotal, this.money(total)) + sumRow(t.projPrice, this.money(price), 1) + sumRow(t.projPiece, this.money(price / n)) + sumRow(t.projProfit, this.money(price - total));
      };
      ["#pe", "#pm", "#pp"].forEach(s => { $(s).oninput = upd; }); upd();
      $("#back").onclick = () => overview(dlg);
      $("#save").onclick = async () => {
        const name = $("#pn").value.trim(); if (!name) { $("#pn").focus(); return; }
        const data = {name, customer: $("#pc").value.trim(), pieces: Math.max(1, Math.round(Number($("#pp").value) || 1)), extra: Math.max(0, Number($("#pe").value) || 0), margin: Math.max(0, Number($("#pm").value) || 0), closed: $("#px").checked, note: $("#pt").value.trim()};
        if (p) data.project = p.id;
        if (await this.call("save_project", data)) overview(dlg); else this._err_(dlg);
      };
      const rm = $("#rm");
      if (rm) rm.onclick = async () => {
        if (!rm._arm) { rm._arm = true; rm.textContent = t.projConfirm; return; }
        if (await this.call("remove_project", {project: p.id})) overview(dlg); else this._err_(dlg);
      };
    };
    this.dialog(``, dlg => overview(dlg));
  }

  openPrices() {
    const t = this.t, pk = this._data.price_kg || {};
    const rows = l => (l || []).length ? `<div class="statl">${l.map(r => `<div class="st" style="grid-template-columns:minmax(0,1fr) auto"><span class="nm" style="white-space:normal"><b>${esc(r.name || t.noBrand)}</b><br><span class="muted">${this.money(r.min)} – ${this.money(r.max)} · ${r.spools} ${esc(t.spoolsN)}</span></span><span class="mono"><b>${this.money(r.avg)}${esc(t.perKg)}</b></span></div>`).join("")}</div>` : "";
    const any = (pk.brand || []).length || (pk.type || []).length;
    this.dialog(`<h3>${t.pricesT}</h3><p class="muted">${esc(t.pricesHint)}</p>
      ${any ? `<h3 style="font-size:14px;margin:12px 0 4px">${t.byBrand}</h3>${rows(pk.brand)}<h3 style="font-size:14px;margin:16px 0 4px">${t.byBrandType}</h3>${rows(pk.type)}` : `<p class="muted">${esc(t.pricesEmpty)}</p>`}
      <div class="dacts"><button class="b s" id="c">${t.close}</button></div>`, dlg => { dlg.querySelector("#c").onclick = () => dlg.close(); });
  }

  openCheck() {
    const t = this.t, days = num(this._data.stock_days) || 0;
    const list = () => {
      const st = this.staleSpools();
      return st.length ? st.map(({s, n}) => `<div class="crow" data-sp="${esc(s.id)}">${reel(s, 56, {face: true, finish: s.finish})}<div class="ci"><b class="mono">${esc(s.code)}</b> <span class="muted">${esc(this.name(s))}${s.brand ? ` · ${esc(s.brand)}` : ""}</span>
          <div class="muted">${esc(n == null ? t.checkNever : fmt(t.checkAgo, {n}))} · ${esc(t.tare)}: ${g0(s.tare_eff)}</div></div>
          <input type="number" min="0" step="1" placeholder="${esc(t.gross)}" aria-label="${esc(t.gross)}" data-gr="${esc(s.id)}"><button class="b s" data-sv="${esc(s.id)}">${t.save}</button><button class="b s" data-ok="${esc(s.id)}">${t.checkOk}</button></div>`).join("")
        : `<p class="muted">${esc(fmt(t.checkEmpty, {days}))}</p>`;
    };
    this.dialog(`<h3>${t.checkT}</h3><p class="muted">${esc(t.checkHint)}</p><div id="cl">${list()}</div><div class="dacts"><button class="b s" id="c">${t.close}</button></div>`, dlg => {
      const cl = dlg.querySelector("#cl");
      this._onData = () => { if (!cl.contains(dlg.getRootNode().activeElement)) cl.innerHTML = list(); };
      cl.onclick = async ev => {
        const b = ev.target.closest("button"); if (!b) return;
        if (b.dataset.ok) await this.call("update_spool", {spool: b.dataset.ok, weighed: today()});
        else if (b.dataset.sv) {
          const inp = cl.querySelector(`[data-gr="${CSS.escape(b.dataset.sv)}"]`), s = this.spool(b.dataset.sv);
          if (!inp || inp.value === "" || !s) { inp?.focus(); return; }
          await this.call("weigh_spool", {spool: s.id, gross_g: Number(inp.value), tare_g: num(s.tare_eff)});
        }
        this._err_(dlg);
      };
      dlg.querySelector("#c").onclick = () => dlg.close();
    });
  }

  openReport() {
    const t = this.t, lang = this._hass?.language;
    const cur = today().slice(0, 7);
    const keys = [...new Set([cur, ...(this._data.stats || []).flatMap(p => Object.keys(p.months || {}))])].sort().reverse();
    const mname = k => { const [y, m] = k.split("-"); return new Date(+y, m - 1, 1).toLocaleDateString(lang, {month: "long", year: "numeric"}); };
    let rep = null;
    const body = () => {
      if (!rep) return `<p class="muted">…</p>`;
      const tot = rep.totals || {}, sec = (title, rows) => (rows || []).length ? `<h3 style="font-size:14px;margin:12px 0 4px">${esc(title)}</h3><div class="statl">${rows.map(([name, g, c]) => { const top = rows[0][1] || 1; return `<div class="st"><span class="nm">${esc(name || "—")}</span><span class="bar"><i style="width:${((g / top) * 100).toFixed(1)}%"></i></span><span class="mono">${g0(g)}</span><span class="mono">${this.money(c)}</span></div>`; }).join("")}</div>` : "";
      if (!(tot.prints > 0)) return `<p class="muted">${t.noData}</p>`;
      return `<div class="monthline"><b>${esc(t.reportTotal)}</b><span class="mono">${g0(tot.grams)}</span><span class="mono">${this.money(tot.total)}</span><span class="muted">${tot.prints} ${t.printsN} · ${this._hrs(tot.hours)} h</span></div>
        <div class="monthline"><span class="muted">${esc(t.costMat)}</span><span class="mono">${this.money(tot.material)}</span><span class="muted">${esc(t.costEnergy)}</span><span class="mono">${this.money(tot.energy)}</span></div>
        ${sec(t.byMat, rep.by_material)}${sec(t.byBrand, rep.by_brand)}${sec(t.projects, (rep.by_project || []).map(r => [r[0], r[2], r[3]]))}`;
    };
    this.dialog(`<h3>${t.reportT}</h3><p class="muted">${esc(t.reportHint)}</p>
      <div class="tools"><select id="mo" class="chip" style="width:auto">${keys.map(k => `<option value="${k}">${esc(mname(k))}</option>`).join("")}</select></div>
      <div id="rb">${body()}</div>
      <div class="dacts"><span class="left"><button class="b s" id="csv" disabled>${t.csv}</button><button class="b s" id="pdf" disabled>${t.pdf}</button></span><button class="b s" id="c">${t.close}</button></div>`, dlg => {
      const rb = dlg.querySelector("#rb"), sel = dlg.querySelector("#mo");
      const load = async () => {
        rep = null; rb.innerHTML = body(); dlg.querySelector("#csv").disabled = dlg.querySelector("#pdf").disabled = true;
        const month = sel.value, r = await this.call("report", {month}, true);
        if (sel.value !== month) return;
        rep = r && typeof r === "object" ? (r.report || r) : {totals: {}};
        rb.innerHTML = body();
        dlg.querySelector("#csv").disabled = dlg.querySelector("#pdf").disabled = !((rep.totals || {}).prints > 0);
        this._err_(dlg);
      };
      sel.onchange = load; load();
      dlg.querySelector("#csv").onclick = () => this.reportCsv(rep, sel.value);
      dlg.querySelector("#pdf").onclick = () => this.reportPdf(rep, sel.value, mname(sel.value));
      dlg.querySelector("#c").onclick = () => dlg.close();
    });
  }
  _rday(ts) {
    if (typeof ts === "string") return ts.slice(0, 16).replace("T", " ");
    const x = new Date((num(ts) || 0) * 1000), p = n => String(n).padStart(2, "0");
    return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())} ${p(x.getHours())}:${p(x.getMinutes())}`;
  }
  // UTF-8 with BOM, comma separated, every field quoted; English column names so a bookkeeping import always works
  reportCsv(rep, month) {
    const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`, line = a => a.map(q).join(",");
    const r2 = v => (Math.round((num(v) || 0) * 100) / 100).toFixed(2);
    const tot = rep.totals || {};
    const lines = [line(["date", "printer", "name", "state", "grams", "hours", "material_cost", "energy_cost", "total_cost", "project"])]
      .concat((rep.prints || []).map(p => line([this._rday(p.ended), p.printer, p.name, p.state, (num(p.grams) || 0).toFixed(1), (num(p.hours) || 0).toFixed(2), r2(p.material), r2(p.energy), r2(p.total), p.project])));
    lines.push("", line(["summary", month, "prints", "grams", "hours", "material_cost", "energy_cost", "total_cost", "currency"]),
      line(["total", "", tot.prints, (num(tot.grams) || 0).toFixed(1), (num(tot.hours) || 0).toFixed(2), r2(tot.material), r2(tot.energy), r2(tot.total), this._data.currency || ""]));
    for (const [k, rows] of [["material", rep.by_material], ["brand", rep.by_brand], ["project", rep.by_project]])
      for (const r of rows || []) lines.push(k === "project" ? line([`by_${k}`, r[0], r[1], (num(r[2]) || 0).toFixed(1), "", "", "", r2(r[3])]) : line([`by_${k}`, r[0], "", (num(r[1]) || 0).toFixed(1), "", "", "", r2(r[2])]));
    const blob = new Blob(["﻿" + lines.join("\r\n") + "\r\n"], {type: "text/csv;charset=utf-8"});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `filament-report-${month}.csv`;
    this.shadowRoot.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  reportPdf(rep, month, title) {
    const t = this.t, tot = rep.totals || {}, cur = this._data.currency || "";
    const sec = (name, rows, three) => (rows || []).length ? `<h2>${esc(name)}</h2><table>${rows.map(r => `<tr><td>${esc(r[0] || "—")}</td>${three ? `<td class="n">${r[1]}</td>` : ""}<td class="n">${g0(r[three ? 2 : 1])}</td><td class="n">${this.money(r[three ? 3 : 2])}</td></tr>`).join("")}</table>` : "";
    const css = `@page{size:A4;margin:12mm}body{font-family:sans-serif;color:#111;font-size:10pt}h1{font-size:16pt;margin:0 0 2mm}h2{font-size:11pt;margin:6mm 0 1.5mm}table{border-collapse:collapse;width:100%}td,th{padding:1mm 1.5mm;border-bottom:.2mm solid #ccc;text-align:left;vertical-align:top}th{font-size:8.5pt;color:#444}.n{text-align:right;white-space:nowrap}.m{color:#555;font-size:9pt}`;
    const body = `<h1>${esc(t.reportT)} · ${esc(title)}</h1><div class="m">${esc(cur)} · ${esc(this._data.printer?.name || "")}</div>
      <h2>${esc(t.reportTotal)}</h2><table><tr><td>${tot.prints} ${esc(t.printsN)} · ${g0(tot.grams)} · ${this._hrs(tot.hours)} h</td><td class="n">${esc(t.costMat)} ${this.money(tot.material)}</td><td class="n">${esc(t.costEnergy)} ${this.money(tot.energy)}</td><td class="n"><b>${this.money(tot.total)}</b></td></tr></table>
      ${sec(t.byMat, rep.by_material)}${sec(t.byBrand, rep.by_brand)}${sec(t.projects, rep.by_project, true)}
      <h2>${esc(t.printsN)}</h2><table><tr><th>${esc(t.dateL)}</th><th>${esc(t.printer)}</th><th>${esc(t.history)}</th><th class="n">${esc(t.gramsL)}</th><th class="n">${esc(t.hoursH)}</th><th class="n">${esc(t.costMat)}</th><th class="n">${esc(t.costEnergy)}</th><th class="n">${esc(t.reportTotal)}</th></tr>
      ${(rep.prints || []).map(p => `<tr><td class="n">${esc(this._rday(p.ended))}</td><td>${esc(p.printer)}</td><td>${esc(p.name || "—")}${p.project ? `<div class="m">${esc(p.project)}</div>` : ""}</td><td class="n">${this._n(p.grams, 1)}</td><td class="n">${this._n(p.hours, 2)}</td><td class="n">${this.money(p.material)}</td><td class="n">${this.money(p.energy)}</td><td class="n">${this.money(p.total)}</td></tr>`).join("")}</table>`;
    printHtml(css, body);
  }

  openWeigh(id) {
    const t = this.t, s = this.spool(id); if (!s) return;
    this.dialog(`<h3>${t.weigh}: ${esc(s.code)} · ${esc(this.name(s))}</h3>
      <div class="detail">${reel(s, 96, {face: true, finish: s.finish})}<div class="muted">${esc(s.brand || "")}<br>${g0(s.remaining_g)}${s.estimate ? ` (${t.estimate})` : ""}</div></div>
      <div class="form">
        <label>${t.gross}<input id="gross" type="number" min="0" step="1" autofocus></label>
        <label>${t.tare}<input id="tare" type="number" min="0" step="1" value="${esc(s.tare_eff)}"></label>
        <div class="muted full">${esc(t.tareSrc[s.tare_src] || "")}</div>
        <label class="ck full"><input type="checkbox" id="rem">${t.remember}${s.brand ? ` (${esc(s.brand)})` : ""}</label>
        <div class="full">${t.result}: <b id="res" class="mono">—</b></div>
      </div>
      <div class="dacts"><button class="b s" id="cancel">${t.cancel}</button><button class="b" id="save">${t.save}</button></div>`, dlg => {
      const gross = dlg.querySelector("#gross"), tare = dlg.querySelector("#tare"), res = dlg.querySelector("#res");
      const upd = () => { res.textContent = gross.value === "" ? "—" : g0(Math.max(0, Number(gross.value) - (Number(tare.value) || 0))); };
      gross.oninput = upd; tare.oninput = upd;
      dlg.querySelector("#cancel").onclick = () => dlg.close();
      dlg.querySelector("#save").onclick = async () => {
        if (gross.value === "") return;
        if (await this.call("weigh_spool", {spool: id, gross_g: Number(gross.value), tare_g: tare.value === "" ? null : Number(tare.value), remember_tare: dlg.querySelector("#rem").checked})) dlg.close();
      };
    });
  }
}

// ---------------------------------------------------------------- small card
// Print progress and the AMS slots in one row, a tap opens the side panel. It has one look (nothing in card-classic.js).
const MINI_TAG = "bambu-filament-organiser-mini", PANEL_PATH = "/filament-organiser";
const MINI_ITEM = 46, MINI_GAP = 2;
// the slots sit next to the text while there is room for both: from this card width for n slots (4 slots: 330 px)
const miniRowAt = n => 330 + (n - 4) * (MINI_ITEM + MINI_GAP);
const MINI_STYLE = `${SCHEME_CSS}${REEL_CSS}
  ha-card{display:block;position:relative;overflow:hidden;container-type:inline-size}
  a{display:flex;flex-direction:column;gap:6px;padding:10px 12px 12px;color:var(--primary-text-color);text-decoration:none;font-size:13px;line-height:1.35;border-radius:var(--ha-card-border-radius,12px);-webkit-tap-highlight-color:transparent}
  a:focus-visible{outline:2px solid var(--bfo-accent);outline-offset:-2px}
  .txt{min-width:0;overflow-wrap:anywhere}
  .txt>div{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .pr,.sub{color:var(--secondary-text-color);font-size:12px}
  .job{font-weight:600;font-size:14px}
  .job svg,.st svg{vertical-align:-3px;margin-right:4px}
  .txt{overflow:hidden}.txt>.job.free{white-space:normal}
  /* the dot sits before each part; at the start of a line it is left of the text block, where it is cut off */
  .txt>.st{display:flex;flex-wrap:wrap;margin-left:-12px}.st>span{position:relative;padding-left:12px;white-space:nowrap}.st>span::before{content:"·";position:absolute;left:4px}
  .txt>.sub,.txt>.warn{white-space:normal;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3}
  .warn{color:var(--error-color,#db4437);font-size:12px}
  .sd{display:inline-block;width:9px;height:9px;border-radius:50%;background:#30a46c;margin-right:6px}.sd.off{background:#8c8c8c}
  .slots{display:flex;flex-wrap:wrap;justify-content:center;gap:4px ${MINI_GAP}px;margin:0 auto;max-width:100%;width:calc(var(--c6) * ${MINI_ITEM + MINI_GAP}px)}
  .slots:empty{display:none}
  .it{position:relative;box-sizing:border-box;width:${MINI_ITEM}px;flex:none;display:flex;flex-direction:column;align-items:center;padding:3px 0 1px;border-radius:9px}
  .it.on{background:var(--secondary-background-color);box-shadow:inset 0 0 0 2px var(--bfo-on,var(--bfo-accent)),inset 0 0 0 3px var(--bfo-on-ring,transparent)}
  .it.short:not(.on){box-shadow:inset 0 0 0 2px var(--error-color,#db4437)}
  .it.none .reel{opacity:.4}
  .g{font-size:11px;white-space:nowrap;font-variant-numeric:tabular-nums}.g.lo{color:var(--error-color,#db4437);font-weight:700}
  .mm{position:absolute;top:2px;left:3px;width:9px;height:9px;border-radius:50%;background:#f5a524;box-shadow:0 0 0 1.5px var(--card-background-color,#fff)}
  .ex{position:absolute;top:1px;right:2px;width:14px;height:14px;border-radius:50%;background:var(--error-color,#db4437);color:#fff;font-size:11px;font-weight:700;line-height:14px;text-align:center}
  .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
  .pbar{position:absolute;left:0;right:0;bottom:0;height:4px;background:rgba(127,127,127,.28)}
  .pbar i{display:block;height:100%;box-shadow:inset 0 0 0 1px rgba(128,128,128,.65);transition:width .6s}
  /* beside the slots of a phone the time alone keeps the percent and the time in one line */
  .lf{font-style:normal}@container (max-width:419px){.lf{display:none}}
  @container (min-width:470px){.slots{width:calc(var(--c9) * ${MINI_ITEM + MINI_GAP}px)}}
  @container (max-width:309px){.slots{width:calc(var(--c4) * ${MINI_ITEM + MINI_GAP}px)}}
  @container (max-width:215px){.slots{width:calc(var(--c3) * ${MINI_ITEM + MINI_GAP}px)}}
  ${Array.from({length: 12}, (_, i) => `@container (min-width:${miniRowAt(i + 1)}px){a.n${i + 1}{flex-direction:row;align-items:center;gap:10px}a.n${i + 1} .txt{flex:1 1 0}a.n${i + 1} .slots{width:auto;flex:none;flex-wrap:nowrap;margin:0}}`).join("")}
  @media (prefers-reduced-motion:reduce){.pbar i{transition:none}}
  [hidden]{display:none!important}`;

class FilamentOrganiserMini extends FilamentOrganiserCard {
  static getStubConfig() { return {}; }
  static getConfigElement() { return document.createElement(MINI_TAG + "-editor"); }
  setConfig(config) {
    this._config = {...(config || {})};
    this._scheme = this._wantScheme();
    this._paintScheme();
    const want = this._wantPrinter();
    if (want !== this._printer) {
      this._printer = want;
      this._unsubscribe(); this._data = null; this._err = "";
      if (this.isConnected) this._subscribe();
    }
    this.render();
  }
  getCardSize() { return 1; }
  getGridOptions() { return {columns: 12, min_columns: 6}; }
  // nothing of the big card: no look to choose, no spool effect, no page listeners, no camera or print picture
  _wantClassic() { return false; }
  _fxListen() {}
  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    // subscribed only while on the page, so disconnectedCallback always ends it
    if (first && this.isConnected) this._subscribe();
    this.render();
  }
  connectedCallback() {
    if (this._hass) this._subscribe();
    if (this._stale) { this._stale = false; this.render(); }
  }
  disconnectedCallback() { this._unsubscribe(); }
  _renderLive() { this.render(); }
  // Home Assistant sends new states many times a second: only the parts whose text changed are touched
  render() {
    if (!this._config) return;
    const r = this.shadowRoot;
    let a = r.querySelector("a");
    if (!a) {
      r.innerHTML = `<style>${MINI_STYLE}</style><ha-card><a href="${PANEL_PATH}"><div class="txt"></div><div class="slots"></div><div class="pbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" hidden><i></i></div></a></ha-card>`;
      a = r.querySelector("a");
      a.addEventListener("click", e => this._openPanel(e));
    }
    const t = this.t, v = this._data ? this._view() : {txt: `<div class="${this._err ? "warn" : "sub"}">${esc(this._err || "…")}</div>`, slots: "", n: 0, bar: null};
    const set = (el, key, value, apply) => { el._is ||= {}; if (el._is[key] !== value) { el._is[key] = value; apply(value); } };
    const [txt, slots, bar] = [".txt", ".slots", ".pbar"].map(x => a.querySelector(x));
    set(a, "title", t.miniOpen, x => a.title = x);
    set(a, "n", v.n, n => {
      a.className = `n${n}`;
      // wrapped slots in even rows, for each width of the card
      for (const max of [3, 4, 6, 9]) slots.style.setProperty(`--c${max}`, Math.ceil(n / Math.max(1, Math.ceil(n / max))));
    });
    set(txt, "html", v.txt, x => txt.innerHTML = x);
    set(slots, "html", v.slots, x => slots.innerHTML = x);
    set(bar, "bar", v.bar ? `${v.bar.p}|${v.bar.color}|${v.bar.label}` : "", x => {
      bar.hidden = !x;
      if (!x) return;
      bar.setAttribute("aria-valuenow", v.bar.p); bar.setAttribute("aria-label", v.bar.label);
      bar.firstElementChild.style.width = `${v.bar.p}%`; bar.firstElementChild.style.background = v.bar.color;
    });
  }
  // the text, the slots and the progress bar as they should be now
  _view() {
    const t = this.t, d = this._data, job = this._job(), {status, running, p, active, used} = job;
    const state = this.st("print_status"), alert = alertOf(state), badge = ALERT[status], pct = Math.round(p);
    const stText = t.st[status] || status;
    // slots without enough filament for the rest of the print (the rule of the big card)
    const short = new Map();
    if (running) for (const sl of used) {
      const sp = this.spool(d.slots?.[sl]?.spool_id);
      if (sp && job.grams(sl, sp) < job.still(sl)) short.set(sl, job.still(sl) - job.grams(sl, sp));
    }
    const printer = this._config.title || ((d.printers || []).length > 1 ? d.printer?.name : "");
    let txt = printer ? `<div class="pr">${esc(printer)}</div>` : "", bar = null;
    if (!running && !alert) {
      const last = (d.prints || []).find(x => !x.reverted), quiet = status === "idle" || status === "finish";
      txt += `<div class="job free">${badge ? ALERT_ICON[badge].replace("<svg", `<svg style="color:${ALERT_COLOR[badge]}"`) : `<span class="sd${quiet ? "" : " off"}"></span>`}${esc(quiet ? t.ready : stText)}</div>`
        + (last ? `<div class="sub">${esc(t.lastPrint)}: ${esc(last.name || "—")} · <span style="white-space:nowrap">${g0(last.total_g)}</span></div>` : "");
    } else {
      const task = this.st("subtask_name")?.state, name = task && !["unknown", "unavailable"].includes(task) ? task : d.job?.name || stText;
      const color = alert ? ALERT_COLOR[alert] : progressColor(this._config.progress_color, p) || "var(--bfo-accent)";
      const big = `<b style="color:${esc(color)}">${pct} %</b>`;
      const rem = this._remMin();
      // each part stays whole; a long line wraps between them
      const line = (alert ? [`${ALERT_ICON[alert].replace("<svg", `<svg style="color:${ALERT_COLOR[alert]}"`)}${esc(stText)}`, big]
        : [PREPARING.includes(status) && !pct ? esc(stText) : big, rem == null ? "" : `${this._hm(rem)}<i class="lf"> ${esc(t.left)}</i>`])
        .filter(Boolean).map(x => `<span>${x}</span>`).join("");
      txt += `<div class="job">${esc(name)}</div><div class="st">${line}</div>`;
      // (the number keeps its unit)
      if (short.size) txt += `<div class="warn">${esc(fmt(t.notEnough, {g: Math.ceil([...short.values()].reduce((x, y) => x + y, 0))}).replace(/(\d) /g, "$1\u00a0"))}</div>`;
      const feeds = d.slots?.[active[0] ?? used[0]] || {}, col = this.spool(feeds.spool_id)?.color || (!feeds.tray?.empty && feeds.tray?.color);
      bar = {p: pct, label: `${stText} ${pct} %`, color: alert ? color : progressColor(this._config.progress_color, p) || (col ? hex(col) : "var(--bfo-accent)")};
    }
    const shown = Object.entries(d.slots || {}).filter(([sl, info]) => !sl.startsWith("ext")
      || (this._config.hide_external !== true && (this.spool(info.spool_id) || info.tray?.active)));
    return {txt, slots: shown.map(([sl, info]) => this._miniSlot(sl, info, job, short.get(sl))).join(""), n: shown.length, bar};
  }
  _miniSlot(slot, info, job, missing) {
    const t = this.t, sp = this.spool(info.spool_id), tray = info.tray || {};
    const g = sp ? job.grams(slot, sp) : 0, empty = !sp && !!tray.empty;
    const col = sp ? hex(sp.color) : !tray.empty && tray.color ? hex(tray.color) : "";
    const name = slot.startsWith("ext") ? extName(t, slot) : this.slotName(slot);
    const grams = sp ? g0(g) : empty ? "–" : "?";
    const label = [name, sp ? this.label(sp) : empty ? t.empty : `${t.reports}: ${tray.type || "–"}`, sp ? g0(g) : "",
      tray.active ? t.printing : "", missing == null ? "" : fmt(t.notEnough, {g: Math.ceil(missing)})].filter(Boolean).join(", ");
    const frame = tray.active ? activeFrame(this._config.active_spool_color, col) : "";
    const cls = ["it", tray.active ? "on" : "", empty ? "none" : "", missing == null ? "" : "short"].filter(Boolean).join(" ");
    return `<span class="${cls}"${frame ? ` style="${frame}"` : ""} title="${esc(label)}">${reel(sp, 40, {face: true, ams: tray.empty ? null : tray.color, finish: sp?.finish, g: sp ? g : undefined})}<span class="g${sp && this._isLowG(sp, g) ? " lo" : ""}" aria-hidden="true">${grams}</span>${info.mismatch ? `<i class="mm"></i>` : ""}${missing == null ? "" : `<i class="ex" aria-hidden="true">!</i>`}<span class="sr">${esc(label)}</span></span>`;
  }
  // a tap opens the side panel the way Home Assistant navigates; with a modifier or the middle button the link works as usual
  _openPanel(e) {
    // the panel shows the printer of this card
    if ((this._data?.printers || []).length > 1 && this._data.entry_id) {
      try { localStorage.setItem("bfo-printer", this._data.entry_id); } catch (err) { /* private mode */ }
    }
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    history.pushState(null, "", PANEL_PATH);
    window.dispatchEvent(new CustomEvent("location-changed", {detail: {replace: false}, bubbles: true, composed: true}));
  }
}

// ---------------------------------------------------------------- printer card
// The drawn printer with its AMS units, the running print and the controls. New look only (nothing in card-classic.js).
const PRN_TAG = "bambu-filament-organiser-printer", STOCK_TAG = "bambu-filament-organiser-stock";
const PRN_MODELS = {A1: "A1", A1mini: "A1 mini", A2L: "A2L", P1P: "P1P", P1S: "P1S", P2S: "P2S", P3C: "P3C", X1C: "X1 Carbon", X1E: "X1E", X2D: "X2D", H2S: "H2S", H2D: "H2D", H2C: "H2C", H3C: "H3C"};
const PRN_UNITS = {lite: "AMS lite", ams: "AMS", ams2: "AMS 2 Pro", ht: "AMS HT", ams3h: "AMS 3H", ams3p: "AMS 3P"};
const PRN_NO_TOP = ["A1", "A1mini", "A2L"];   // no flat top: every AMS stands beside the printer
// pictures in frontend/printers/: size and anchor points in their pixels (`vis`: the part that is not transparent, `half`: half width of an AMS in 100 px)
const PRN_GEO = {
  A1:{vis:[6,132,453,642],w:595,h:727,org:[226.8,605.3],top:[226.8,183.2],bed:[269.7,529.4],bedc:[218.2,507.6],bedl:[95.1,499.1],bedr:[341.3,516.2],nozzle:[223.4,402.7],gl:[-61.8,626.8],gr:[515.4,583.7]},
  A1mini:{vis:[6,131,375,571],w:485,h:578,org:[175.1,543.7],top:[175.1,185.4],bed:[170.2,459.0],bedc:[133.7,443.8],bedl:[46.3,437.8],bedr:[221.1,449.9],nozzle:[138.8,379.7],gl:[-41.8,560.7],gr:[392.0,526.8]},
  A2L:{vis:[6,134,527,725],w:669,h:803,org:[263.9,678.9],top:[263.9,183.2],bed:[321.3,609.4],bedc:[255.4,581.3],bedl:[97.5,570.3],bedr:[413.2,592.2],nozzle:[260.5,429.2],gl:[-82.2,708.6],gr:[610.0,649.2]},
  P1P:{vis:[15,6,500,547],w:510,h:554,org:[255.3,501.9],top:[255.3,52.4],bed:[292.6,425.7],bedc:[251.9,401.1],bedl:[119.8,391.9],bedr:[383.9,410.2],nozzle:[251.9,259.3],nl:[237.8,258.3],nr:[266.0,260.3],gl:[6.0,524.1],gr:[504.6,479.8]},
  P1S:{vis:[15,7,500,547],w:510,h:554,org:[255.3,501.9],top:[255.3,52.4],bed:[292.9,425.9],bedc:[251.9,401.1],bedl:[118.9,391.8],bedr:[384.8,410.3],nozzle:[251.9,259.3],nl:[237.8,258.3],nr:[266.0,260.3],gl:[6.0,524.1],gr:[504.6,479.8]},
  P2S:{vis:[15,7,508,570],w:518,h:577,org:[259.6,523.2],top:[259.6,54.0],bed:[297.4,443.3],bedc:[256.2,418.4],bedl:[122.8,409.1],bedr:[389.6,427.7],nozzle:[256.2,260.9],nl:[242.1,260.0],nr:[270.3,261.9],gl:[6.0,546.8],gr:[513.2,499.6]},
  P3C:{vis:[15,6,573,656],w:583,h:663,org:[292.0,596.6],top:[292.0,66.5],bed:[330.4,508.0],bedc:[288.6,482.7],bedl:[153.3,473.3],bedr:[423.9,492.1],nozzle:[297.2,328.8],nl:[283.1,327.9],nr:[311.3,329.8],gl:[6.0,631.3],gr:[578.1,561.8]},
  X1C:{vis:[15,7,500,546],w:510,h:553,org:[255.3,501.0],top:[255.3,52.4],bed:[292.9,425.1],bedc:[251.9,400.3],bedl:[118.9,391.0],bedr:[384.8,409.5],nozzle:[251.9,259.3],nl:[237.8,258.3],nr:[266.0,260.3],gl:[6.0,523.1],gr:[504.6,478.8]},
  X1E:{vis:[15,7,500,546],w:510,h:553,org:[255.3,501.0],top:[255.3,52.4],bed:[292.9,425.1],bedc:[251.9,400.3],bedl:[118.9,391.0],bedr:[384.8,409.5],nozzle:[251.9,259.3],nl:[237.8,258.3],nr:[266.0,260.3],gl:[6.0,523.1],gr:[504.6,478.8]},
  X2D:{vis:[15,7,508,570],w:518,h:577,org:[259.6,523.2],top:[259.6,54.0],bed:[297.4,443.3],bedc:[256.2,418.4],bedl:[122.8,409.1],bedr:[389.6,427.7],nozzle:[256.2,260.9],nl:[242.1,260.0],nr:[270.3,261.9],gl:[6.0,546.8],gr:[513.2,499.6]},
  H2S:{vis:[15,6,639,741],w:649,h:748,org:[325.1,681.4],top:[325.1,66.9],bed:[374.5,588.5],bedc:[321.6,556.2],bedl:[150.6,544.3],bedr:[492.7,568.1],nozzle:[321.6,323.0],nl:[307.5,322.0],nr:[335.7,323.9],gl:[6.0,711.4],gr:[644.1,651.4]},
  H2D:{vis:[15,6,639,741],w:649,h:748,org:[325.1,681.4],top:[325.1,66.9],bed:[374.5,588.5],bedc:[321.6,556.2],bedl:[150.6,544.3],bedr:[492.7,568.1],nozzle:[321.6,323.0],nl:[307.5,322.0],nr:[335.7,323.9],gl:[6.0,711.4],gr:[644.1,651.4]},
  H2C:{vis:[15,6,639,741],w:649,h:748,org:[325.1,681.4],top:[325.1,66.9],bed:[374.5,588.5],bedc:[321.6,556.2],bedl:[150.6,544.3],bedr:[492.7,568.1],nozzle:[321.6,323.0],nl:[307.5,322.0],nr:[335.7,323.9],gl:[6.0,711.4],gr:[644.1,651.4]},
  H3C:{vis:[15,6,660,713],w:670,h:720,org:[335.3,648.3],top:[335.3,72.1],bed:[384.8,557.5],bedc:[331.9,525.2],bedl:[160.5,513.3],bedr:[503.3,537.1],nozzle:[340.4,334.4],nl:[326.3,333.4],nr:[354.5,335.4],gl:[6.0,683.4],gr:[664.6,613.2]},
  lite:{vis:[6,129,411,580],w:451,h:587,org:[208.4,564.9],slot:[[135.4,220.8],[334.6,234.6],[135.4,424.0],[334.6,437.8]],half:2.02},
  ams:{vis:[120,144,557,429],w:678,h:447,org:[338.7,395.4],slot:[[211.7,187.4],[290.7,192.9],[369.6,198.4],[448.5,203.9]],half:2.18},
  ams2:{vis:[120,144,557,429],w:678,h:447,org:[338.7,395.4],slot:[[211.7,187.4],[290.7,192.9],[369.6,198.4],[448.5,203.9]],half:2.18},
  ht:{vis:[125,144,322,439],w:448,h:445,org:[223.5,411.9],slot:[[214.9,185.7]],half:0.98},
  ams3h:{vis:[105,147,734,634],w:840,h:717,org:[420.3,572.2],slot:[[195.9,252.9],[326.4,176.4],[277.8,258.6],[408.4,182.1],[359.7,264.3],[490.3,187.8],[441.7,270.0],[572.3,193.5],[523.6,275.7]],half:3.15},
  ams3p:{vis:[104,148,652,625],w:758,h:710,org:[379.4,567.4],slot:[[196.9,248.5],[324.3,174.3],[281.0,254.4],[408.4,180.2],[365.1,260.2],[492.5,186.0],[449.2,266.0]],half:2.74},
};
// the pictures' camera: a point x, y of the floor (100 px units) on the picture
const prnAt = (x, y) => { const r = Math.PI / 180, sy = Math.sin(20 * r), cy = Math.cos(20 * r), p = Math.sin(11 * r); return [(x * cy + y * sy) * 100, (p * sy * x - p * cy * y) * 100]; };
// where the printer and up to two AMS stand on a stage 1000 wide and H high; `labels` = labels on the fuller side.
// A narrow stage with an AMS beside the printer (`stack`): the picture takes the width, a band of `band` above and below for labels
function prnScene(model, units, {busy, dual, narrow, gap, labels, band}) {
  const p = PRN_GEO[model], lay = [{g: p, x: 0, y: 0}];
  const side = units.filter(u => u.type === "lite" || PRN_NO_TOP.includes(model)), top = units.filter(u => !side.includes(u));
  let right = (p.gr[0] - p.gl[0]) / 200 - .67;
  for (const u of side) {
    const g = PRN_GEO[u.type], x = right + g.half, o = prnAt(x, -.2);
    lay.push({g, unit: u, x: p.org[0] + o[0] - g.org[0], y: p.org[1] + o[1] - g.org[1]});
    right = x + g.half + .47;
  }
  // two on top: an HT sits at the right of a full AMS, two others stand side by side
  if (top.length > 1 && top[0].type === "ht" && top[1].type !== "ht") top.reverse();
  top.forEach((u, i) => {
    const g = PRN_GEO[u.type];
    const x = top.length < 2 ? 0 : top.some(v => v.type === "ht") && top.some(v => v.type !== "ht") ? (i ? 1.87 : -.58) : i ? PRN_GEO[top[0].type].half : -PRN_GEO[top[1].type].half;
    const o = prnAt(x, 0);
    lay.push({g, unit: u, x: p.top[0] + o[0] - g.org[0], y: p.top[1] + o[1] - g.org[1]});
  });
  const at = (ox, oy, s) => (l, q) => [ox + s * (l.x + q[0]), oy + s * (l.y + q[1])];
  if (busy && narrow && side.length) {
    const edge = (i, f) => f(...lay.map(l => (i % 2 ? l.y : l.x) + l.g.vis[i]));
    const vx0 = edge(0, Math.min), vy0 = edge(1, Math.min), vx1 = edge(2, Math.max), vy1 = edge(3, Math.max), s = 940 / (vx1 - vx0);
    const H = Math.round(s * (vy1 - vy0) + 2 * band);
    return {s, H, lay, side, stack: true, at: at(500 - s * (vx0 + vx1) / 2, band - s * vy0, s)};
  }
  const x0 = Math.min(...lay.map(l => l.x)), y0 = Math.min(...lay.map(l => l.y)), x1 = Math.max(...lay.map(l => l.x + l.g.w)), y1 = Math.max(...lay.map(l => l.y + l.g.h));
  const s = Math.min((busy ? (side.length ? 590 : 500) : 960) / (x1 - x0), (busy ? 860 : 1300) / (y1 - y0));
  const H = Math.round(Math.max(busy ? (dual ? 620 : 520) : 0, s * (y1 - y0) + 45, busy ? labels * gap + 10 : 0));
  const ox = 500 - s * (x0 + x1) / 2, oy = H - 25 - s * y1;
  return {s, H, lay, side, at: at(ox, oy, s)};
}

const PRN_STYLE = `
  .prn{display:flex;flex-direction:column;--line:var(--divider-color);--soft:var(--secondary-background-color);--mut:var(--secondary-text-color);--card:var(--card-background-color,#fff);--ink:var(--primary-text-color)}
  .prn button{color:inherit;font:inherit;cursor:pointer}.prn :focus-visible{outline:2px solid var(--bfo-accent);outline-offset:2px}
  .prn [data-p]:empty{display:none}
  .prn .err{margin:0 0 8px}
  .p-hd{display:flex;align-items:center;gap:8px;min-height:44px}.p-hd h2{margin:0;font-size:20px;font-weight:500;line-height:1.2;min-width:0;overflow-wrap:anywhere}.p-hd .sp{flex:1}
  .p-st{display:inline-flex;align-items:center;gap:4px;font-weight:500;color:var(--mut)}.p-st.run{color:var(--bfo-accent)}.p-st.pause{color:#b87400}.p-st.failed{color:var(--error-color,#db4437)}
  .prn .ib.on{background:#ffe08a;color:#4a3500}
  .prn .psw{margin:-8px -8px 0}
  .p-job{display:flex;flex-wrap:wrap;gap:4px 16px;align-items:flex-end;justify-content:space-between;margin-top:4px}.p-job>div:first-child{min-width:0;flex:1 1 140px}
  .p-nm{font-size:16px;font-weight:500;overflow-wrap:anywhere}.p-pc{font-size:46px;line-height:1.05;font-weight:500;letter-spacing:-.02em;font-variant-numeric:tabular-nums;white-space:nowrap}
  .p-btns{display:flex;gap:8px}.p-btns button{border:1px solid var(--line);background:none;border-radius:999px;min-width:44px;min-height:44px;padding:0 16px;display:flex;gap:8px;align-items:center;justify-content:center}.p-btns button:hover{background:var(--soft)}
  .p-btns .stop{color:var(--error-color,#db4437)}
  .p-bar{height:5px;border-radius:3px;background:var(--line);margin-top:12px;overflow:hidden}.p-bar i{display:block;height:100%;border-radius:3px;box-shadow:inset 0 0 0 1px rgba(128,128,128,.55)}
  .p-tm{margin-top:8px;color:var(--mut)}.p-tm b{color:var(--ink);font-weight:500}
  .prn .alertbar{margin:8px 0 0}
  .p-stage{position:relative;width:100%;max-width:820px;margin:6px auto 0}.p-stage [data-p]{position:absolute;inset:0;pointer-events:none}.p-stage [data-p]>*{position:absolute}.p-stage button{pointer-events:auto}
  .p-stage.blind [data-p]{position:static}.p-stage.blind [data-p]>*{position:relative}
  .p-glow{left:2%;top:0;width:96%;height:100%;background:radial-gradient(closest-side,color-mix(in srgb,var(--g) var(--gl,17%),transparent) 30%,transparent)}
  .p-floor{border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.34),transparent)}
  .p-pr{display:block}.p-pr.off{filter:brightness(.72)}
  .p-iso{isolation:isolate}.p-iso img,.p-iso i{position:absolute;inset:0;width:100%;height:100%;display:block}.p-iso i{mix-blend-mode:multiply;background:var(--c);-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat}
  :host([scheme=bambu]) .p-pr:not(.off),:host([scheme=bambu]) .p-iso{filter:brightness(1.12)}
  .prn [data-p=obj] .obj{position:absolute;aspect-ratio:auto}
  .p-ln{inset:0;width:100%;height:100%;overflow:visible}.p-ln path{fill:none;vector-effect:non-scaling-stroke;stroke-linejoin:round}.p-ln .a{stroke:var(--card);stroke-width:4;opacity:.75}.p-ln .b{stroke:var(--ink);stroke-width:1.3}
  .p-dot{width:9px;height:9px;margin:-6.5px 0 0 -6.5px;border-radius:50%;background:#fff;border:2px solid #1d1d1f;box-shadow:0 0 0 1.5px #fff}
  .p-dot.act{background:var(--bfo-accent)}
  .p-lb{transform:translateY(-50%);border:0;background:none;padding:0;min-height:44px;text-align:left;line-height:1.25;overflow-wrap:anywhere;hyphens:auto}
  .p-lb span{display:block;color:var(--mut);font-size:13px}.p-lb span::first-letter{text-transform:uppercase}.p-lb b{display:block;font-weight:500;font-size:20px;font-variant-numeric:tabular-nums}
  .p-lb.sm b{font-size:15px;line-height:1.2;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}.p-lb.act .k{color:var(--bfo-accent);font-weight:600}
  .p-lb.up,.p-lb.dn{display:flex;flex-direction:column;text-align:center}.p-lb.up{transform:translate(-50%,-100%);justify-content:flex-end}.p-lb.dn{transform:translateX(-50%)}
  button.p-lb b{text-decoration:underline;text-decoration-color:var(--mut);text-underline-offset:4px;text-decoration-thickness:1px}
  .narrow .p-lb span,.narrow .p-lb.sm b{font-size:11.5px}.narrow .p-lb b{font-size:15px}.narrow .p-dot{width:7px;height:7px;margin:-5px 0 0 -5px;border-width:1.5px}
  .p-art.idle{display:flex;flex-wrap:nowrap;align-items:center;gap:16px}.p-art.idle [data-p=rest]{flex:1;min-width:0}.p-art.idle .p-stage{flex:0 0 42%;max-width:280px;margin:0}.p-art.idle.blind .p-stage{display:none}
  .p-rest{min-width:0;overflow-wrap:anywhere;color:var(--mut)}.p-rest b{display:block;font-size:18px;font-weight:500;color:var(--ink)}.p-rest div{margin-top:6px}.p-rest div::first-letter{text-transform:uppercase}.p-rest .nm{color:var(--ink);margin-top:14px}.p-rest .last{margin-top:0}
  .prn .stage.duo{grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-areas:"spool mdl";padding-top:8px;max-width:620px}
  .prn .duo .glow{width:80%;top:50%}.prn .duo .mdl{--mh:min(40cqw,300px)}.prn .duo .glow.m{width:80cqw;top:50%}
  .p-pick{margin-top:8px;background:var(--soft);border-radius:12px;padding:12px 14px;display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;overflow-wrap:anywhere}
  .p-pick>span,.p-pick label{min-width:0}.p-pick label{flex:1 1 200px;font-size:13px;color:var(--mut)}.p-pick b{font-weight:500}.p-pick .warn,.p-pick .subsp{flex:1 1 100%}
  .prn select,.p-pick select{min-height:44px;border:1px solid var(--line);border-radius:10px;background:var(--card);padding:0 8px;max-width:100%}
  .p-stp{display:flex;align-items:center;gap:6px}.p-stp b{min-width:64px;text-align:center;font-size:18px;font-variant-numeric:tabular-nums}.p-stp button{width:44px;height:44px;border-radius:50%;border:1px solid var(--line);background:var(--card);font-size:20px}
  .prn .pbtn{border:0;border-radius:999px;min-height:44px;padding:0 18px;background:var(--ink);color:var(--card)}.prn .pbtn.dan{background:var(--error-color,#c62828);color:#fff}.prn .pbtn.gh{background:none;color:var(--ink)}
  .p-us{display:flex;flex-wrap:wrap;gap:10px 12px;margin-top:14px}
  .p-unit{flex:var(--f) var(--f) 0;min-width:min(100%,var(--mw));display:flex;flex-direction:column;container:pu/inline-size}
  .p-unit.one{max-width:124px}.p-uh i{font-style:normal}@container pu (max-width:149px){.p-uh i{display:none}}
  .p-uh{display:flex;gap:0 4px;color:var(--mut);font-size:13px;margin-bottom:6px;white-space:nowrap}.p-uh b{flex:none;color:var(--ink);font-weight:500}.p-uh span{min-width:0;overflow:hidden;text-overflow:ellipsis}.p-uh .hi{color:var(--error-color,#db4437);font-weight:600}.p-uh button{border:0;background:none;padding:8px 0;margin:-8px 0;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-decoration:underline dotted;text-underline-offset:3px}
  .p-sl{display:grid;flex:1;gap:6px;grid-template-columns:repeat(var(--n),minmax(0,1fr))}
  .p-sl button{position:relative;border:0;background:var(--soft);border-radius:12px;padding:6px 3px 8px;display:flex;flex-direction:column;align-items:center;min-width:0;line-height:1.25;outline:2px solid transparent;outline-offset:-2px}
  .p-sl button.on{outline-color:var(--bfo-on,var(--fc));box-shadow:0 0 0 1px var(--bfo-on-ring,transparent)}.p-sl button[aria-expanded=true]{background:var(--line)}
  .p-sl .no,.p-sl .m{font-size:12px;color:var(--mut);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .p-sl .reel{width:min(78px,96%)!important}.p-sl .none .reel{opacity:.4}
  .p-sl .g{font-weight:500;margin-top:2px;white-space:nowrap;font-variant-numeric:tabular-nums}.p-sl .g.lo{color:var(--error-color,#db4437)}
  .p-sl .mm{position:absolute;top:5px;left:5px;width:9px;height:9px;border-radius:50%;background:#f5a524;box-shadow:0 0 0 1.5px var(--card)}
  .p-sl .ex{position:absolute;top:4px;right:4px;width:14px;height:14px;border-radius:50%;background:var(--error-color,#db4437);color:#fff;font-size:11px;font-weight:700;font-style:normal;line-height:14px;text-align:center}
  @container pu (max-width:559px){.p-sl.many{grid-template-columns:repeat(5,minmax(0,1fr))}}
  @container pu (min-width:150px) and (max-width:240px){.p-sl .g{font-size:12px}}
  .p-warns button{display:flex;gap:8px;align-items:center;width:100%;min-height:44px;margin-top:8px;padding:4px 12px;text-align:left;border:0;border-left:3px solid #f0a020;border-radius:8px;background:rgba(255,152,0,.14);font-size:13px;overflow-wrap:anywhere}
  .p-warns button span{min-width:0}.p-warns button.bad{border-left-color:var(--error-color,#db4437);background:rgba(219,68,55,.12)}
  .p-ft{display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:12px 16px;margin:16px 0 0;padding-top:14px;border-top:1px solid var(--line)}
  .p-ft div{min-width:0;overflow-wrap:anywhere}.p-ft dt{color:var(--mut);font-size:13px}.p-ft dt::first-letter{text-transform:uppercase}.p-ft dd{margin:0;font-weight:500;font-size:16px;font-variant-numeric:tabular-nums}.p-ft select{width:100%}.p-ft small{display:block;color:var(--mut);font-weight:400;font-size:13px}
  .p-ft button{border:0;background:none;padding:0;min-height:44px;text-decoration:underline;text-underline-offset:4px;font-weight:500}
  @container (max-width:479px){.p-pc{font-size:38px}.p-btns span{display:none}.p-btns button{padding:0}.p-ft{grid-template-columns:repeat(2,minmax(0,1fr))}}
  @container (min-width:900px){
    .prn.busy{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);grid-template-rows:auto auto 1fr;column-gap:24px;align-items:start}
    .prn.busy>[data-p=head]{grid-column:1/-1}.prn.busy>.p-art{grid-column:1;grid-row:2/span 2}
    .prn.busy>.p-top,.prn.busy>.p-bot{grid-column:2;min-width:0}
  }`;

class FilamentOrganiserPrinter extends FilamentOrganiserCard {
  static getStubConfig() { return {}; }
  static getConfigElement() { return document.createElement(PRN_TAG + "-editor"); }
  setConfig(config) {
    this._config = {...(config || {})};
    this._sections = ["printer", "ams"];   // the states of both are followed
    this._scheme = this._wantScheme();
    this._paintScheme();
    const want = this._wantPrinter();
    if (want !== this._printer) { this._printer = want; this._pick = this._ed = null; this._stopAsk = false; this._resubscribe(); }
    this.render();
  }
  getCardSize() { return 8; }
  getGridOptions() { return {columns: 12, min_columns: 6}; }
  _wantClassic() { return false; }
  get _lookFixed() { return true; }
  _fxListen() {}   // no spool effect
  _renderLive() { this.render(); }
  pickPrinter(id) { this._pick = this._ed = null; this._stopAsk = false; super.pickPrinter(id); }
  // the stage is laid out for its width: again when that changes
  _observeLayout() {
    const card = this.shadowRoot.querySelector("ha-card");
    if (!window.ResizeObserver || !card) return;
    this._ro ||= new ResizeObserver(() => requestAnimationFrame(() => { const c = this.shadowRoot.querySelector("ha-card"); if (c && c.clientWidth !== this._w) this.render(); }));
    this._ro.disconnect();
    this._ro.observe(card);
  }
  async _do(domain, service, data) {
    try { this._err = ""; this.render(); await this._hass.callService(domain, service, data); }
    catch (e) { this._err = e.message || String(e); this.render(); }
  }
  // a control of the printer the card can use now: its entity id, else ""
  _ctl(role) { const s = this.st(role); return s && s.state !== "unavailable" ? this._data.printer.entities[role] : ""; }
  _val(role) { return num(this.st(role)?.state); }
  _deg(v) { return v == null ? "–" : `${Math.round(v)} °C`; }
  // the name Home Assistant shows for a state or an option of a select
  _stateText(s, option) {
    const raw = option ?? s.state;
    const v = this._hass.formatEntityState?.(s, option);
    return v && v !== raw ? v : String(raw).replace(/_/g, " ").replace(/^./, c => c.toUpperCase());
  }

  // ------------------------------------------------ render
  // one skeleton; each part is replaced only when its html changed, so the pictures stay while temperatures tick
  render() {
    if (!this._config) return;
    if (this._dlg) { this._dlgRender?.(); return; }
    const r = this.shadowRoot;
    if (!r.querySelector(".prn")) {
      r.innerHTML = `<style>${STYLE}${PRN_STYLE}</style><ha-card><div class="prn"><div data-p="head"></div>
        <div class="p-top"><div data-p="plate"></div><div data-p="job"></div><div data-p="stop"></div></div>
        <div class="p-art"><div class="p-stage"><div data-p="pic"></div><div data-p="obj"></div><div data-p="lab"></div></div><div data-p="rest"></div><div data-p="edit"></div></div>
        <div class="p-bot"><div data-p="ams"></div><div data-p="pick"></div><div data-p="warns"></div><div data-p="facts"></div></div></div></ha-card><dialog id="dlg"></dialog>`;
      if (!this._focusHook) { this._focusHook = true; r.addEventListener("focusout", () => setTimeout(() => { if (this._later) { this._later = false; this.render(); } }, 0)); }
      this._observeLayout();
    }
    this._w = r.querySelector("ha-card").clientWidth;
    this._keepScroll(() => this._draw());
  }
  _part(name, html) {
    const el = this.shadowRoot.querySelector(`[data-p="${name}"]`);
    if (el._html === html) return el;
    const a = this.shadowRoot.activeElement, held = a && el.contains(a);
    // not under the hand: a drop-down in use is redrawn when the focus leaves
    if (held && ["SELECT", "INPUT"].includes(a.tagName)) { this._later = true; return el; }
    const key = held && a.dataset.k;
    el.innerHTML = html; el._html = html;
    this.bind(el);
    if (key) el.querySelector(`[data-k="${key}"]`)?.focus({preventScroll: true});
    return el;
  }
  _draw() {
    const t = this.t, d = this._data, r = this.shadowRoot, cfg = this._config;
    if (!d) {
      this._part("head", `${this._err ? `<div class="err">${esc(this._err)}</div>` : ""}<div class="muted">…</div>`);
      return;
    }
    const job = this._job(), {status, running, p, active, used, weight} = job, pr = d.printer || {};
    const alert = alertOf(this.st("print_status")), badge = ALERT[status], stText = t.st[status] || status;
    if (!running) { this._stopAsk = false; this._ed = null; }
    // the slot that feeds now, its spool and colour
    const at = active[0] ?? used[0], slot = d.slots?.[at] || {}, sp = this.spool(slot.spool_id);
    const fil = sp ? hex(sp.color) : !slot.tray?.empty && slot.tray?.color ? hex(slot.tray.color) : "var(--bfo-accent)";
    const units = this._units();
    const chosen = cfg.model || pr.model, model = PRN_MODELS[chosen] ? chosen : "";

    const light = this._ctl("light"), lit = this.st("light")?.state === "on";
    this._part("head", `${this._err ? `<div class="err">${esc(this._err)}</div>` : ""}${this._pswHtml()}
      <div class="p-hd"><h2>${esc(cfg.title || pr.name || t.printer)}</h2><span class="p-st ${badge || (running ? "run" : "")}">${badge ? ALERT_ICON[badge] : ""}${esc(stText)}</span><span class="sp"></span>
      ${light ? `<button class="ib${lit ? " on" : ""}" data-light="1" data-k="light" aria-pressed="${lit}" title="${esc(t.lightL)}" aria-label="${esc(t.lightL)}">${icon("bulb")}</button>` : ""}<button class="ib" data-menu="1" data-k="menu" title="${esc(t.fnAll)}" aria-label="${esc(t.fnAll)}">${icon("menu")}</button></div>`);
    this._chips();
    this._part("plate", this.plateRow());

    // the running print
    const task = this.st("subtask_name")?.state, name = task && !["unknown", "unavailable"].includes(task) ? task : d.job?.name || "–";
    const end = this.st("end_time")?.state;
    const endTxt = end && !["unknown", "unavailable"].includes(end) ? new Date(end).toLocaleTimeString(this._hass?.language, {hour: "2-digit", minute: "2-digit"}) : "–";
    const pc = alert ? ALERT_COLOR[alert] : progressColor(cfg.progress_color, p);
    const bar = progressColor(cfg.progress_color, p) || fil;
    const btn = (role, act, text, ic, cls = "") => this._ctl(role) ? `<button class="${cls}" data-act="${role}" data-k="${act}" title="${esc(text)}" aria-label="${esc(text)}">${icon(ic)}<span>${esc(text)}</span></button>` : "";
    const btns = running ? (status === "pause" ? btn("btn_resume", "resume", t.resumeP, "play") : btn("btn_pause", "pause", t.pauseP, "pause")) + btn("btn_stop", "stop", t.stopP, "stop", "stop") : "";
    const hint = alert ? `<div class="alertbar ${alert}" role="status">${ALERT_ICON[alert]}<span>${esc(alert === "pause" ? t.pausedHint : t.failedHint)}</span></div>` : "";
    this._part("job", !running ? hint : `<div class="p-job"><div><div class="p-nm">${esc(name)}</div><div class="p-pc"${pc ? ` style="color:${esc(pc)}"` : ""}>${Math.round(p)} %</div></div>${btns ? `<div class="p-btns">${btns}</div>` : ""}</div>
      <div class="p-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(p)}"><i style="width:${Math.round(p)}%;background:${esc(bar)}"></i></div>
      <div class="p-tm">${PREPARING.includes(status) ? `<b>${esc(stText)}</b>` : `<b>${this._hm(this._remMin())}</b> ${esc(t.left)} · ${esc(t.doneAt)} <b>${endTxt}</b>`}</div>${hint}`);
    this._part("stop", this._stopAsk && this._ctl("btn_stop") ? `<div class="p-pick" role="alertdialog"><span>${esc(t.stopAsk)}</span><button class="pbtn dan" data-stopyes="1" data-k="stopyes">${esc(t.stopYes)}</button><button class="pbtn gh" data-stopno="1" data-k="stopno">${esc(t.stopNo)}</button></div>` : "");

    this._art({job, model, units, at, sp, fil, lit: !light || lit, stText});
    this._ams(job, units, fil);

    // facts under the slots
    const fact = (k, v) => v ? `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>` : "";
    let facts = "";
    if (running) {
      const layer = this._val("current_layer"), layers = this._val("total_layers"), fan = this._val("cooling_fan_speed");
      const sel = this._ctl("sel_speed") && this.st("sel_speed"), prof = this.st("speed_profile");
      const speed = sel?.attributes?.options ? `<select data-speed="1" data-k="speed" aria-label="${esc(t.speedL)}">${sel.attributes.options.map(o => `<option value="${esc(o)}" ${o === sel.state ? "selected" : ""}>${esc(this._stateText(sel, o))}</option>`).join("")}</select>`
        : prof && !["unknown", "unavailable"].includes(prof.state) ? esc(this._stateText(prof)) : "";
      const cost = d.job_cost || (d.prints || []).find(x => !x.reverted && x.cost)?.cost;
      facts = fact(t.layer, layers ? `${layer ?? "–"} / ${layers}` : "") + fact(t.perJob, weight ? g0(weight) : "") + fact(t.speedL, speed) + fact(t.fanL, fan == null ? "" : `${Math.round(fan)} %`)
        + fact(d.job_cost ? t.cost : t.lastCost, cost ? `<span title="${esc(this.costText(cost))}">${d.job_cost ? "≈ " : ""}${this.money(cost.total)}</span>` : "");
      // without a drawn printer the labels of the picture are facts here
      if (!model) facts = this._labels(job, at, sp).map(l => fact(l.k, (l.id ? `<button data-temp="${l.id}" data-k="${l.id}">${esc(l.v)}</button>` : esc(l.v)) + (l.s ? `<small>${esc(l.s)}</small>` : ""))).join("") + facts;
    }
    this._part("facts", facts ? `<dl class="p-ft">${facts}</dl>` : "");

    const ed = this._ed && this._ctl(this._ed.id) && this._labels(job, at, sp).find(l => l.id === this._ed.id);
    this._part("edit", ed ? `<div class="p-pick"><span><b>${esc(ed.k.replace(/^./, c => c.toUpperCase()))}</b> · ${esc(t.target)}</span><span class="p-stp"><button data-step="-5" data-k="less" aria-label="${esc(t.lowerT)}">−</button><b>${Math.round(this._ed.v)} °C</b><button data-step="5" data-k="more" aria-label="${esc(t.higherT)}">+</button></span><button class="pbtn" data-set="1" data-k="set">${esc(t.setT)}</button></div>` : "");
  }
  // AMS units with their slots, in slot order (slots the snapshot puts in none make one more)
  _units() {
    const d = this._data, ids = Object.keys(d.slots || {}).filter(k => !k.startsWith("ext"));
    const units = (d.printer?.units || []).map(u => ({...u, type: PRN_UNITS[u.type] ? u.type : "ams", slots: u.slots.filter(k => ids.includes(k))})).filter(u => u.slots.length);
    const rest = ids.filter(k => !units.some(u => u.slots.includes(k)));
    if (rest.length) units.push({id: "", type: "ams", slots: rest});
    return units;
  }
  // the temperatures (and the feeding slot) as labels of the picture: {k, v, s, id of the number that sets it, side, anchor}
  _labels(job, at, sp) {
    const t = this.t, out = [];
    const tgt = v => v > 0 ? `${t.target} ${Math.round(v)}\u00a0°C` : "";
    const dual = !!(this.st("left_nozzle_temp") && this.st("right_nozzle_temp")), act = this.st("active_nozzle")?.state;
    const temp = (kind, k, role, target, num_, extra) => out.push({kind, k, v: this._deg(this._val(role)), s: tgt(this._val(target)), id: num_ && this._ctl(num_) ? num_ : "", ...extra});
    if (dual) {
      temp("nl", t.nozzleL, "left_nozzle_temp", "left_target_nozzle_temp", act === "left" ? "set_nozzle" : "", {act: act === "left"});
      temp("nr", t.nozzleR, "right_nozzle_temp", "right_target_nozzle_temp", act === "right" ? "set_nozzle" : "", {act: act === "right"});
    } else if (this.st("nozzle_temp")) temp("nozzle", t.nozzle, "nozzle_temp", "target_nozzle_temp", "set_nozzle");
    if (this.st("chamber_temp")) temp("chamber", t.chamber, "chamber_temp", "target_chamber_temp", "set_chamber");
    if (this.st("bed_temp")) temp("bed", t.bed, "bed_temp", "target_bed_temp", "set_bed");
    if (at && sp) out.push({kind: "slot", k: this.slotName(at).split(" · ").pop(), v: this.name(sp), s: g0(job.grams(at, sp)), id: ""});
    return out;
  }
  // the picture part: printer, AMS, printed model and labels; or the big spool for a model without a picture
  _art({job, model, units, at, sp, fil, lit, stText}) {
    const t = this.t, d = this._data, r = this.shadowRoot, {running, p, status} = job;
    const art = r.querySelector(".p-art"), stage = r.querySelector(".p-stage");
    r.querySelector(".prn").classList.toggle("busy", running);
    art.classList.toggle("idle", !running); art.classList.toggle("blind", !model); stage.classList.toggle("blind", !model);
    this._part("rest", running ? "" : this._rest(stText, status));
    if (!model) {
      stage.style.aspectRatio = ""; stage.style.maxWidth = "none"; stage.classList.remove("narrow");
      this._part("lab", ""); this._part("obj", "");
      let html = "";
      if (running) {
        const tray = d.slots?.[at]?.tray || {}, col = fil.startsWith("#") ? fil : "#888888";
        const label = sp ? `${this.label(sp)} · ${g0(job.grams(at, sp))}` : at ? this.slotName(at) : t.none;
        html = `<div class="stw" style="--f:${col};--g:${glowOf(col)}"><div class="stage duo"><div class="glow"></div><button class="big" data-open="${esc(sp?.id || "")}" data-k="big" ${sp ? "" : "disabled"} title="${esc(label)}" aria-label="${esc(label)}">${reel(sp, "100%", {face: true, ams: tray.empty ? null : tray.color, finish: sp?.finish, g: sp ? job.grams(at, sp) : undefined})}</button>${this._model(p)}</div></div>`;
      }
      this._part("pic", html);
      return;
    }
    stage.style.maxWidth = "";
    // at most two AMS are drawn: the feeding one, then in their order
    const feeds = units.find(u => u.slots.includes(at));
    const drawn = units.length > 2 ? units.filter(u => [feeds || units[0], ...units.filter(u => u !== (feeds || units[0]))].slice(0, 2).includes(u)) : units;
    const labels = running ? this._labels(job, at, sp).filter(l => l.kind !== "slot" || drawn.includes(feeds)) : [];
    const width = stage.clientWidth || 500, narrow = width < 440;
    stage.classList.toggle("narrow", narrow);
    // room a label needs, in stage units
    const gap = Math.max(160, Math.ceil((narrow ? 76 : 70) * 1000 / width));
    // the bed's label goes to the side the AMS does not take
    const beside = PRN_NO_TOP.includes(model) || drawn.some(u => u.type === "lite");
    const sides = l => l.kind === "nr" || l.kind === "slot" || (l.kind === "bed" && !beside) ? 1 : 0;
    const count = Math.max(labels.filter(l => !sides(l)).length, labels.filter(sides).length);
    const sc = prnScene(model, drawn, {busy: running, dual: labels.some(l => l.kind === "nl"), narrow, gap, labels: count, band: Math.ceil(66 * 1000 / width)});
    const {H, s, lay} = sc, P = lay[0], g = P.g;
    stage.style.aspectRatio = `1000 / ${H}`;
    const px = v => `${(v / 10).toFixed(2)}%`, py = v => `${(v / H * 100).toFixed(2)}%`;
    const box = (l, extra = "") => { const a = sc.at(l, [0, 0]); return `left:${px(a[0])};top:${py(a[1])};width:${px(l.g.w * s)};height:${py(l.g.h * s)}${extra}`; };

    // floor shadows, printer, AMS with the slots in their colours
    const floors = lay.filter(l => l === P || sc.side.includes(l.unit)).map(l => { const o = sc.at(l, l.g.org), w = l.g.w * s * 1.12, h = w * .24; return `<div class="p-floor" style="left:${px(o[0] - w / 2)};top:${py(o[1] - h / 2)};width:${px(w)};height:${py(h)}"></div>`; }).join("");
    const unitHtml = l => {
      const type = l.unit.type, n = l.g.slot.length, mask = imURL(`printers/${type}-mask`);
      const tints = l.unit.slots.map(k => {
        const c = this._tint(k), pos = n > 1 ? this._place(k, n) / (n - 1) * 100 : 0;
        return c ? `<i style="--c:${c};-webkit-mask-image:${mask};mask-image:${mask};-webkit-mask-size:${n * 100}% 100%;mask-size:${n * 100}% 100%;-webkit-mask-position:${pos}% 0;mask-position:${pos}% 0"></i>` : "";
      }).join("");
      return `<div class="p-iso" style="${box(l)}"><img src="${ASSET(`printers/${type}`)}" alt="">${tints}</div>`;
    };
    this._part("pic", `${running ? `<div class="p-glow" style="--g:${esc(fil)}"></div>` : ""}${floors}<img class="p-pr" style="${box(P)}" src="${ASSET(`printers/${model}`)}" alt="${esc(`Bambu Lab ${PRN_MODELS[model]}`)}">${lay.slice(1).map(unitHtml).join("")}`);
    // in place: the light dims the printer without loading it again
    r.querySelector(".p-pr")?.classList.toggle("off", !lit);

    // the model being printed stands on the plate and reaches up to the nozzle
    if (running) {
      const img = this._cover(), ar = img ? img.w / img.h : 200 / 220, b = sc.at(P, g.bedc), nz = sc.at(P, g.nozzle);
      const oh = Math.max(20, Math.min((b[1] - nz[1]) * 1.02, (g.bedr[0] - g.bedl[0]) * s * .62 / ar)), ow = oh * ar;
      const inner = img ? `<img class="ghost" src="${img.url}" alt=""><img class="done" src="${img.url}" alt="">` : CUBE("ghost") + CUBE("done");
      const el = this._part("obj", `<div class="obj" role="img" style="left:${px(b[0] - ow / 2)};top:${py(b[1] - oh + 6 * s)};width:${px(ow)};height:${py(oh)}">${inner}<i class="edge"></i></div>`);
      const obj = el.firstElementChild;
      obj.style.color = fil; obj.style.setProperty("--f", fil); obj.style.setProperty("--y", `${(100 - p).toFixed(1)}%`);
      obj.setAttribute("aria-label", fmt(t.modelPic, {p: Math.round(p)}));
    } else this._part("obj", "");

    // labels in two columns beside the picture (stacked: a row above it and one below), a line from each to its place
    const anchor = l => {
      if (l.kind === "nl" || l.kind === "nr") return sc.at(P, g[l.kind] || g.nozzle);
      if (l.kind === "nozzle") return sc.at(P, g.nozzle);
      if (l.kind === "chamber") return sc.at(P, [g.bedl[0] * .8 + g.bedc[0] * .2, g.nozzle[1] * .4 + g.bedc[1] * .6]);
      if (l.kind === "bed") return sc.at(P, g.bed);
      const u = lay.find(x => x.unit === feeds);
      return sc.at(u, u.g.slot[this._place(at, u.g.slot.length)]);
    };
    const lines = [], dots = [], texts = [];
    // one label: its line through `pts` to its place, its box at left/right and top
    const put = (l, pts, pos, width, extra = "") => {
      const [ax, ay] = l.a, d_ = `M${[...pts, l.a].map(q => `${q[0].toFixed(0)} ${q[1].toFixed(0)}`).join(" L")}`;
      lines.push(`<path class="a" d="${d_}"/><path class="b" d="${d_}"/>`);
      dots.push(`<span class="p-dot${l.act ? " act" : ""}" style="left:${px(ax)};top:${py(ay)}"></span>`);
      const tag = l.id ? "button" : "div", cls = `p-lb${l.kind === "slot" ? " sm" : ""}${l.act ? " act" : ""}${extra}`;
      texts.push(`<${tag} class="${cls}" data-l="${l.kind}"${l.id ? ` data-temp="${l.id}" data-k="${l.id}"` : ""}${l.act ? ` aria-current="true"` : ""} style="${pos};width:${width / 10}%"><span class="k">${esc(l.k)}</span><b>${esc(l.v)}</b><span>${esc(l.s)}</span></${tag}>`);
    };
    const placed = labels.map(l => ({...l, a: anchor(l)}));
    if (sc.stack) {
      const band = Math.ceil(66 * 1000 / width);
      for (const up of [true, false]) {
        const list = placed.filter(l => (l.kind !== "bed" && l.kind !== "chamber") === up).sort((a, b) => a.a[0] - b.a[0]);
        // each above or below its place, moved apart where two would meet
        const w = list.length > 2 ? 320 : 430, xs = [];
        list.forEach((l, k) => xs.push(Math.max(k ? xs[k - 1] + w + 10 : w / 2, l.a[0])));
        for (let k = xs.length - 1; k >= 0; k--) xs[k] = Math.min(xs[k], k === xs.length - 1 ? 1000 - w / 2 : xs[k + 1] - w - 10);
        const y = up ? band - 8 : H - band + 8;
        list.forEach((l, k) => put(l, [[xs[k], y], [xs[k], y + (up ? 24 : -24)]], `left:${px(xs[k])};top:${py(y)}`, w, up ? " up" : " dn"));
      }
    } else {
      const lw = narrow ? 228 : 190;
      for (const right of [0, 1]) {
        const list = placed.filter(l => sides(l) === right).sort((a, b) => a.a[1] - b.a[1]);
        const edge = gap / 2 + 5, ys = [];
        list.forEach((l, k) => ys.push(Math.max(k ? ys[k - 1] + gap : edge, l.a[1] - 20)));
        for (let k = ys.length - 1; k >= 0; k--) ys[k] = Math.min(ys[k], k === ys.length - 1 ? H - edge : ys[k + 1] - gap);
        list.forEach((l, k) => {
          const y = ys[k], [ax, ay] = l.a, hx = right ? 1000 - lw + 6 : lw - 6, e = right ? 1000 - lw - 20 : lw + 20, dx = Math.abs(ay - y) * .6;
          const bx = right ? Math.max(ax, e - dx) : Math.min(ax, e + dx);
          put(l, [[hx, y], [e, y], [bx, ay]], `${right ? "right:0" : "left:0"};top:${py(y)}`, lw - 8);
        });
      }
    }
    this._part("lab", labels.length ? `<svg class="p-ln" viewBox="0 0 1000 ${H}" preserveAspectRatio="none" aria-hidden="true">${lines.join("")}</svg>${dots.join("")}${texts.join("")}` : "");
  }
  // which of the n places of an AMS a slot is: "2-3" is the third, "ht1" the only one
  _place(k, n) { return n > 1 ? (+String(k).match(/\d+$/)[0] - 1) % n : 0; }
  // colour a slot of the drawn AMS gets: its spool, else what the AMS reports; "" for an empty one
  _tint(k) {
    const info = this._data.slots[k] || {}, sp = this.spool(info.spool_id), tray = info.tray || {};
    if (sp) return lifted(hex(sp.color));
    return tray.empty || !tray.color || /^#.{6}00$/.test(tray.color) ? "" : lifted(hex(tray.color));
  }
  // nothing is printing: ready (or the state), temperatures, the last print
  _rest(stText, status) {
    // last_print: false = the side panel shows it under this card
    const t = this.t, last = this._config.last_print === false ? null : (this._data.prints || []).find(x => !x.reverted), quiet = status === "idle" || status === "finish";
    const dual = this.st("left_nozzle_temp") && this.st("right_nozzle_temp");
    const temps = [...(dual ? [["left_nozzle_temp", t.nozzleL], ["right_nozzle_temp", t.nozzleR]] : [["nozzle_temp", t.nozzle]]), ["bed_temp", t.bed], ["chamber_temp", t.chamber]]
      .filter(([k]) => this._val(k) != null).map(([k, l]) => `${l} ${this._deg(this._val(k))}`).join(", ");
    const took = last?.started && last.ended > last.started ? this._hm((last.ended - last.started) / 60) : "";
    return `<div class="p-rest"><b>${esc(quiet ? t.ready : stText)}</b>${temps ? `<div>${esc(temps)}</div>` : ""}
      ${last ? `<div class="nm">${esc(t.lastPrint)}: ${esc(last.name || "—")}</div><div class="last">${[last.missing ? "" : g0(last.total_g), took, last.cost ? `<span title="${esc(this.costText(last.cost))}">${this.money(last.cost.total)}</span>` : ""].filter(Boolean).join(" · ")}</div>` : ""}</div>`;
  }
  // the slots, the one opened by a tap, and the warnings that must be seen without one
  _ams(job, units, fil) {
    const t = this.t, d = this._data, hum = d.humidity;
    // (the external spool only when there is something to show)
    const ext = this._config.hide_external === true ? [] : Object.keys(d.slots || {}).filter(k => k.startsWith("ext"))
      .filter(k => this.spool(d.slots[k].spool_id) || !d.slots[k].tray?.empty || d.slots[k].tray?.active);
    const shown = [...units.flatMap(u => u.slots), ...ext];
    if (!shown.includes(this._pick)) this._pick = null;
    const missing = k => {
      const sp = this.spool(d.slots[k]?.spool_id);
      return job.running && sp && job.used.includes(k) && job.grams(k, sp) < job.still(k) ? Math.ceil(job.still(k) - job.grams(k, sp)) : 0;
    };
    const tile = (k, no) => {
      const info = d.slots[k] || {}, sp = this.spool(info.spool_id), tray = info.tray || {};
      const g = sp ? job.grams(k, sp) : 0, empty = !sp && !!tray.empty;
      const col = sp ? hex(sp.color) : !tray.empty && tray.color ? hex(tray.color) : "";
      const name = k.startsWith("ext") ? extName(t, k) : this.slotName(k), short = missing(k);
      const label = [name, sp ? this.label(sp) : empty ? t.empty : `${t.reports}: ${tray.type || "–"}`, sp ? g0(g) : "", tray.active ? t.printing : "", short ? fmt(t.notEnough, {g: short}) : ""].filter(Boolean).join(", ");
      const style = tray.active ? [`--fc:${col || "var(--bfo-accent)"}`, activeFrame(this._config.active_spool_color, col)].filter(Boolean).join(";") : "";
      return `<button class="${[tray.active ? "on" : "", empty ? "none" : ""].filter(Boolean).join(" ")}"${style ? ` style="${style}"` : ""} data-pslot="${esc(k)}" data-k="slot-${esc(k)}" aria-expanded="${this._pick === k}" title="${esc(label)}" aria-label="${esc(label)}">
        <span class="no">${esc(no)}</span>${reel(sp, 78, {face: true, ams: tray.empty ? null : tray.color, finish: sp?.finish, g: sp ? g : undefined})}<span class="g${sp && this._isLowG(sp, g) ? " lo" : ""}">${sp ? g0(g) : empty ? "–" : "?"}</span><span class="m">${esc(sp ? this.typeName(sp) : empty ? t.empty : tray.type || "–")}</span>${info.mismatch ? `<i class="mm"></i>` : ""}${short ? `<i class="ex">!</i>` : ""}</button>`;
    };
    // the AMS's humidity (its chosen sensor or its own), else for the first unit the common sensor
    const humHtml = (u, i) => {
      const h = this._hums()[u.id];
      let v = h ? h.value : null, high = !!h?.high, title = h ? `max ${this._n(h.max)} %` : t.humidity;
      if (v == null && !h?.set) {
        const own = u.humidity ? num(this._hass.states[u.humidity]?.state) : null;
        v = own ?? (i === 0 ? num(hum?.value) : null);
        high = own == null ? !!hum?.high : num(hum?.max) != null && v > hum.max;
        title = t.humidity;
      }
      if (v == null && !h?.set) return "";
      const tag = h ? "button" : "span";
      return `<${tag} class="${high ? "hi" : ""}"${h ? ` data-hum="${esc(u.id)}" data-k="hum-${esc(u.id)}"` : ""} title="${esc(title)}"><i>${esc(t.humidity)} </i>${v == null ? "–" : `${Math.round(v)} %`}</${tag}>`;
    };
    // a single spool (HT, external) keeps the width of a tile, also alone on a row
    const box = (name, extra, n, tiles) => `<div class="p-unit${n < 2 ? " one" : ""}" style="--f:${n};--mw:${n < 2 ? 88 : Math.min(n, 5) * 56}px"><div class="p-uh"><b>${esc(name)}</b>${extra}</div><div class="p-sl${n > 4 ? " many" : ""}" style="--n:${n}">${tiles}</div></div>`;
    const seen = {};
    const html = units.map((u, i) => {
      const nth = seen[u.type] = (seen[u.type] || 0) + 1, more = units.filter(x => x.type === u.type).length > 1;
      return box(`${PRN_UNITS[u.type]}${more ? ` ${nth}` : ""}`, humHtml(u, i), u.slots.length, u.slots.map(k => tile(k, u.type === "ht" ? "HT" : String(k).split("-").pop())).join(""));
    }).join("") + ext.map(k => box(extName(t, k), "", 1, tile(k, "\u00a0"))).join("");
    this._part("ams", shown.length ? `<div class="p-us">${html}</div>` : "");

    // the opened slot
    let pick = "";
    const k = this._pick;
    if (k) {
      const info = d.slots[k] || {}, sp = this.spool(info.spool_id), tray = info.tray || {}, short = missing(k);
      const name = k.startsWith("ext") ? extName(t, k) : this.slotName(k), g = sp ? job.grams(k, sp) : 0;
      pick = `<div class="p-pick"><span><b>${esc(sp ? this.label(sp) : name)}</b><br><span class="muted">${esc(sp ? `${name} · ${g0(g)} ${t.left}` : tray.empty ? t.empty : `${t.reports}: ${tray.type || "–"}`)}</span></span>
        <label>${esc(t.spoolIn)}<br><select data-assign="${esc(k)}" data-k="assign" style="width:100%">${this._slotOpts(sp, g)}</select></label>
        ${sp ? `<button class="b s" data-open="${esc(sp.id)}" data-k="more">${esc(t.spoolMore)}</button>` : ""}
        ${this.warnHtml(k, info)}${short ? `<span class="bad-t">${esc(fmt(t.notEnough, {g: short}))}</span>${this.subSpoolHtml(d.subs?.[k])}` : ""}</div>`;
    }
    this._part("pick", pick);
    const warns = shown.filter(x => x !== k).map(x => {
      const info = d.slots[x] || {}, sp = this.spool(info.spool_id), mm = info.mismatch, short = missing(x);
      if (!mm && !short) return "";
      const text = [mm ? (sp ? fmt(t.changed, {n: sp.color_name || sp.code}) : fmt(t.unknown, {t: mm.type || ""})) : "", short ? fmt(t.notEnough, {g: short}) : ""].filter(Boolean).join(" ");
      return `<button class="${short ? "bad" : ""}" data-pslot="${esc(x)}" data-k="warn-${esc(x)}"><span><b>${esc(x.startsWith("ext") ? extName(t, x) : this.slotName(x))}</b>: ${esc(text)}</span></button>`;
    }).join("");
    this._part("warns", warns ? `<div class="p-warns">${warns}</div>` : "");
  }

  // ------------------------------------------------ events
  bind(r = this.shadowRoot) {
    super.bind(r);
    const on = (sel, ev, fn) => r.querySelectorAll(sel).forEach(el => el[ev] = () => fn(el));
    const entity = role => ({entity_id: this._data.printer.entities[role]});
    on("[data-light]", "onclick", () => this._do("light", "toggle", entity("light")));
    on("[data-act]", "onclick", el => {
      if (el.dataset.act === "btn_stop") { this._stopAsk = true; this.render(); this.shadowRoot.querySelector("[data-stopno]")?.focus({preventScroll: true}); }
      else this._do("button", "press", entity(el.dataset.act));
    });
    on("[data-stopno]", "onclick", () => { this._stopAsk = false; this.render(); });
    on("[data-stopyes]", "onclick", () => { this._stopAsk = false; this._do("button", "press", entity("btn_stop")); });
    on("[data-pslot]", "onclick", el => { this._pick = this._pick === el.dataset.pslot ? null : el.dataset.pslot; this.render(); });
    on("[data-speed]", "onchange", el => { el.blur(); this._do("select", "select_option", {...entity("sel_speed"), option: el.value}); });
    on("[data-temp]", "onclick", el => {
      const id = el.dataset.temp;
      // starts at the target of now
      const target = {set_nozzle: this.st("left_nozzle_temp") ? `${this.st("active_nozzle")?.state}_target_nozzle_temp` : "target_nozzle_temp", set_bed: "target_bed_temp", set_chamber: "target_chamber_temp"}[id];
      this._ed = this._ed?.id === id ? null : {id, v: this._val(id) ?? this._val(target) ?? 0};
      this.render();
    });
    on("[data-step]", "onclick", el => {
      const a = this.st(this._ed.id)?.attributes || {};
      this._ed.v = Math.max(num(a.min) ?? 0, Math.min(num(a.max) ?? 350, this._ed.v + +el.dataset.step));
      this.render();
    });
    on("[data-set]", "onclick", () => { const {id, v} = this._ed; this._ed = null; this._do("number", "set_value", {...entity(id), value: v}); });
  }
}

// ---------------------------------------------------------------- stock card
// The spool shelf of the big card on its own; everything else is behind its menu
class FilamentOrganiserStock extends FilamentOrganiserCard {
  static getStubConfig() { return {}; }
  static getConfigElement() { return document.createElement(STOCK_TAG + "-editor"); }
  setConfig(config) {
    const {title, sections, ...rest} = config || {};
    this._heading = title;   // the heading of the shelf, not a second one above it
    super.setConfig({...rest, sections: ["shelf"]});
  }
  _wantClassic() { return false; }
  get _lookFixed() { return true; }
  _pswHtml() { return ""; }   // the stock is shared by all printers
  _shelfName() { return this._heading || this.t.stockT; }
  _shelfTools(tb, check) { return check ? `<div class="tools">${check}</div>` : ""; }
}

// visual editor of the card: title, colour scheme and sections
class FilamentOrganiserCardEditor extends HTMLElement {
  setConfig(config) { this._config = {...(config || {})}; this.render(); }
  set hass(hass) { this._hass = hass; this.render(); }
  // progress_color and active_spool_color are shown as flat fields (mode, colour, three steps) and written back as in the README
  static flat(c) {
    const out = {}, pc = c.progress_color, ac = String(c.active_spool_color ?? "").trim();
    const rgb = v => { const h = hex6(v); return h ? rgbOf(h) : undefined; };
    out.ac_mode = !ac || ac === "accent" ? "accent" : ac.toLowerCase() === "filament" ? "filament" : "custom";
    if (out.ac_mode === "custom") out.ac_color = rgb(ac);
    const mode = pc == null || pc === "" ? "accent" : typeof pc === "string" ? "fixed" : pc.mode || (Array.isArray(pc) || pc.thresholds ? "thresholds" : "fixed");
    out.pc_mode = mode;
    if (mode === "fixed") out.pc_color = rgb(typeof pc === "string" ? pc : pc.color);
    const st = mode === "thresholds" ? progSteps(pc) : PROG_PRESET;
    st.slice(0, 3).forEach((x, i) => { out[`pc_v${i}`] = x.value; out[`pc_c${i}`] = rgb(x.color); });
    out.pc_smooth = mode === "thresholds" ? !!pc.interpolate : true;
    return out;
  }
  // flat fields `value` (changed ones only) back into progress_color / active_spool_color of `config`; `prev` is the config before
  static unflat(config, value, prev) {
    const hx = c => Array.isArray(c) && c.length === 3 ? toHex(c) : "";
    const old = FilamentOrganiserCardEditor.flat(prev), v = {...old, ...value};
    if (v.pc_mode === "fixed") config.progress_color = hx(v.pc_color) || (typeof prev.progress_color === "string" ? prev.progress_color : "#00ae42");
    else if (v.pc_mode === "thresholds") {
      // more than three steps can only be edited in YAML: keep them as they are
      const cur = progSteps(prev.progress_color);
      const thresholds = old.pc_mode === "thresholds" && cur.length > 3 ? cur
        : [0, 1, 2].map(i => ({value: Number(v[`pc_v${i}`]) || 0, color: hx(v[`pc_c${i}`]) || PROG_PRESET[i].color}));
      config.progress_color = {mode: "thresholds", thresholds, interpolate: !!v.pc_smooth};
    } else delete config.progress_color;
    if (v.ac_mode === "filament") config.active_spool_color = "filament";
    else if (v.ac_mode === "custom") config.active_spool_color = hx(v.ac_color) || (old.ac_mode === "custom" ? prev.active_spool_color : "#2196f3");
    else delete config.active_spool_color;
    return config;
  }
  render() {
    if (!this._hass || !this._config) return;
    const t = langOf(this._hass.language);
    if (!this._form) { this._form = document.createElement("ha-form"); this._form.addEventListener("value-changed", e => this._changed(e.detail.value)); this.appendChild(this._form); }
    const flat = FilamentOrganiserCardEditor.flat(this._config);
    const steps = flat.pc_mode === "thresholds" && progSteps(this._config.progress_color).length <= 3;
    this._form.hass = this._hass;
    this._form.schema = this._schema(t, flat, steps);
    this._form.data = this._formData(flat);
    this._form.computeLabel = s => {
      const m = /^pc_([vc])(\d)$/.exec(s.name);
      if (m) return fmt(m[1] === "v" ? t.stepFrom : t.stepColor, {n: +m[2] + 1});
      return ({title: t.cardTitle, printer: t.printer, look: t.lookL, model: t.modelL, scheme: t.scheme, sections: t.sectionsL, hide_external: t.hideExt, shelf_display: t.shelfDisp, pc_mode: t.pcL, pc_color: t.colorL, pc_smooth: t.smooth, ac_mode: t.acL, ac_color: t.colorL})[s.name] || s.name;
    };
  }
  // the fields of the form; the small card has its own choice of them
  _schema(t, flat, steps) {
    return [
      {name: "title", selector: {text: {}}},
      {name: "look", selector: {select: {mode: "dropdown", options: [["user", t.lookUser], ["new", t.lookNew], ["classic", t.lookClassic]].map(([value, label]) => ({value, label}))}}},
      {name: "scheme", selector: {select: {mode: "dropdown", options: SCHEMES.map(v => ({value: v, label: t.schemes[v]}))}}},
      {name: "sections", selector: {select: {multiple: true, mode: "list", options: ALL_SECTIONS.map(v => ({value: v, label: t[v] || v}))}}},
      {name: "hide_external", selector: {boolean: {}}},
      {name: "shelf_display", selector: {boolean: {}}},
      {name: "pc_mode", selector: {select: {mode: "dropdown", options: ["accent", "fixed", "thresholds"].map(v => ({value: v, label: t.pcMode[v]}))}}},
      ...(flat.pc_mode === "fixed" ? [{name: "pc_color", selector: {color_rgb: {}}}] : []),
      ...(steps ? [0, 1, 2].map(i => ({type: "grid", name: "", schema: [{name: `pc_v${i}`, selector: {number: {min: 0, max: 100, step: 1, mode: "box", unit_of_measurement: "%"}}}, {name: `pc_c${i}`, selector: {color_rgb: {}}}]})).concat([{name: "pc_smooth", selector: {boolean: {}}}]) : []),
      {name: "ac_mode", selector: {select: {mode: "dropdown", options: ["accent", "filament", "custom"].map(v => ({value: v, label: t.acMode[v]}))}}},
      ...(flat.ac_mode === "custom" ? [{name: "ac_color", selector: {color_rgb: {}}}] : []),
    ];
  }
  _formData(flat) {
    const look = this._config.look == null || this._config.look === "" ? "user" : lookOf(this._config.look);
    return {scheme: "default", hide_external: false, ...this._config, shelf_display: this._config.shelf_display === true, look, sections: sectionsOf(this._config.sections), ...flat};
  }
  _tidy() {}
  _changed(value) {
    const config = {...this._config, ...value};
    for (const k of Object.keys(config)) if (/^(pc|ac)_/.test(k)) delete config[k];
    if (!config.title) delete config.title;
    if (!config.look || config.look === "user") delete config.look;
    if (!config.hide_external) delete config.hide_external;
    if (!config.shelf_display) delete config.shelf_display;
    if (!config.scheme || config.scheme === "default") delete config.scheme;
    if (Array.isArray(config.sections)) {
      config.sections = ALL_SECTIONS.filter(x => config.sections.includes(x));
      // untouched sections stay as they were written: without the option the classic look has its own default
      const shown = ALL_SECTIONS.filter(x => sectionsOf(this._config.sections).includes(x));
      if (String(config.sections) === String(shown)) {
        if (this._config.sections === undefined) delete config.sections; else config.sections = this._config.sections;
      }
    }
    FilamentOrganiserCardEditor.unflat(config, value, this._config);
    this._tidy(config);
    this._config = config;
    this.render();
    this.dispatchEvent(new CustomEvent("config-changed", {detail: {config}, bubbles: true, composed: true}));
  }
}
// red, orange, green: what the editor offers when thresholds are switched on
const PROG_PRESET = [{value: 0, color: "#e53935"}, {value: 50, color: "#fb8c00"}, {value: 90, color: "#43a047"}];

// editor of the small card: no look and no sections, but the printer
class FilamentOrganiserMiniEditor extends FilamentOrganiserCardEditor {
  _schema(t, flat, steps) {
    const [title, ...rest] = super._schema(t, flat, steps).filter(x => !["look", "sections", "shelf_display"].includes(x.name));
    return [title, {name: "printer", selector: {config_entry: {integration: DOMAIN}}}, ...rest];
  }
  _formData(flat) {
    const {look, sections, shelf_display, ...data} = super._formData(flat);
    return data;
  }
  _tidy(config) { if (!config.printer) delete config.printer; }
}

// editor of the printer card: the printer and the picture of its model
class FilamentOrganiserPrinterEditor extends FilamentOrganiserMiniEditor {
  _schema(t, flat, steps) {
    const [title, printer, ...rest] = super._schema(t, flat, steps);
    const options = [["auto", t.modelAuto], ...Object.entries(PRN_MODELS)].map(([value, label]) => ({value, label}));
    return [title, printer, {name: "model", selector: {select: {mode: "dropdown", options}}}, ...rest];
  }
  _formData(flat) { return {...super._formData(flat), model: this._config.model || "auto"}; }
  _tidy(config) { super._tidy(config); if (!config.model || config.model === "auto") delete config.model; }
}

// editor of the stock card: the printer is kept, its slots are named on the shelf
class FilamentOrganiserStockEditor extends FilamentOrganiserMiniEditor {
  _schema(t, flat, steps) { return [...super._schema(t, flat, steps).filter(x => ["title", "printer", "scheme"].includes(x.name)), {name: "shelf_display", selector: {boolean: {}}}]; }
  _formData(flat) { return {...super._formData(flat), shelf_display: this._config.shelf_display === true}; }
}

if (!customElements.get(TAG)) {
  customElements.define(TAG, FilamentOrganiserCard);
  customElements.define(TAG + "-editor", FilamentOrganiserCardEditor);
  window.customCards = window.customCards || [];
  window.customCards.push({type: TAG, name: "Bambu Auto Filament Organiser", description: "Live print, AMS slots, spool codes, low colours and the spool shelf.", preview: false, documentationURL: "https://github.com/spikerHC/bambu-auto-filament-organiser"});
}

if (!customElements.get(MINI_TAG)) {
  customElements.define(MINI_TAG, FilamentOrganiserMini);
  customElements.define(MINI_TAG + "-editor", FilamentOrganiserMiniEditor);
  window.customCards = window.customCards || [];
  window.customCards.push({type: MINI_TAG, name: "Bambu Auto Filament Organiser – small", description: "Print progress and the AMS slots in one row; tap it to open the panel.", preview: false, documentationURL: "https://github.com/spikerHC/bambu-auto-filament-organiser"});
}

for (const [tag, card, editor, name, description] of [
  [PRN_TAG, FilamentOrganiserPrinter, FilamentOrganiserPrinterEditor, "printer", "The drawn printer with its AMS, the running print and its controls."],
  [STOCK_TAG, FilamentOrganiserStock, FilamentOrganiserStockEditor, "stock", "The spool shelf."],
]) {
  if (customElements.get(tag)) continue;
  customElements.define(tag, card);
  customElements.define(tag + "-editor", editor);
  window.customCards = window.customCards || [];
  window.customCards.push({type: tag, name: `Bambu Auto Filament Organiser – ${name}`, description, preview: false, documentationURL: "https://github.com/spikerHC/bambu-auto-filament-organiser"});
}

// for the panel's own modules (panel.js, charts.js, shopping.js), which load this file with the same version query
export {RATE_CSS, rateText, starsText, rateChip, rateHtml, bindRate, FilamentOrganiserCard, STYLE, langKey, langOf, esc, num, g0, hex, hex6, rgbOf, toHex, fmt, pad2, dKey, dParse, mondayOf, weekRange, sNorm, sAdd, statKeys, codeKey, isActive, today, colorGroup, CG, CG_SWATCH, byMaterial, matBase, finishOf, spoolColors, reel, icon, activeFrame, progressColor};
