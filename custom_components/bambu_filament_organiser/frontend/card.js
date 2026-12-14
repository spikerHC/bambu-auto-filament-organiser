// Bambu Auto Filament Organiser – dashboard card (also used by the side panel)
// type: custom:bambu-filament-organiser-card
// sections: [printer, ams, code, low, shelf, history]   (default: all)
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
const ALL_SECTIONS = ["overview","printer","ams","code","low","shelf","history"];
const RUNNING = ["running","pause","prepare","slicing","init"];
// print states that need the user: shown as a coloured badge, banner and ring (amber paused, red failed)
const ALERT = {pause: "pause", failed: "failed"};
// A failed print stays "failed" until the next print starts: the banner and the overview tile show it for a day, the red badge stays
const ALERT_FAILED_MS = 24 * 3600 * 1000;
const alertOf = st => { const s = (st?.state || "").toLowerCase(), a = ALERT[s]; if (a !== "failed") return a;
  const at = Date.parse(st?.last_changed || ""); return isNaN(at) || Date.now() - at < ALERT_FAILED_MS ? a : undefined; };
const ALERT_ICON = {
  pause: `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>`,
  failed: `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 15h-2v-2h2v2Zm0-4h-2V7h2v6Z"/></svg>`};
const ALERT_COLOR = {pause: "#f5a524", failed: "var(--error-color,#db4437)"};

// texts by Home Assistant language: pt-BR first, then pt, then English; nn reads nb
const langOf = lang => { const c = lang || "en", b = c.split("-")[0].toLowerCase(), a = {nn: "nb", no: "nb"}; return L[a[c] || c] || L[a[b] || b] || L.en; };
// support link of the author, a small cup at the spool shelf heading
const KOFI = "https://ko-fi.com/spikerhc";
const KOFI_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 5h14a1 1 0 0 1 1 1v1h1.5a3.5 3.5 0 0 1 0 7H18v.5A4.5 4.5 0 0 1 13.5 19h-6A4.5 4.5 0 0 1 3 14.5V6a1 1 0 0 1 1-1Zm15 4v3h1.5a1.5 1.5 0 0 0 0-3H18Z"/><path fill="#ff5e5b" d="M10.5 15.6 7.9 13.1a1.9 1.9 0 0 1 2.6-2.8 1.9 1.9 0 0 1 2.6 2.8Z"/></svg>`;
const L = {
  en: {title:"Filament Organiser", pausedHint:"Print paused. The remaining time stops until it resumes.", failedHint:"Print failed. Check the printer.", printSuggest:"The spool now in the slot is suggested for grams without a spool. Check it before saving.", fmEmpty:"Do you keep your spools in Bambu Handy or Bambu Studio? Import them from the Filament Manager.", noSpoolG:"{g} g without a spool · assign", pcL:"Progress colour", pcMode:{accent:"Accent colour (default)", fixed:"One colour", thresholds:"By progress"}, colorL:"Colour", stepFrom:"Step {n}: from %", stepColor:"Step {n}: colour", smooth:"Smooth transition between colours", acL:"Frame of the printing spool", acMode:{accent:"Accent colour (default)", filament:"Filament colour", custom:"Own colour"}, backup:"Backup", bkTitle:"Backup and restore", bkHint:"A backup holds the whole inventory: spools, brands, materials, templates, and for each printer the slots, prints and monthly statistics. A backup file is also saved every night to {dir} (the last 7 are kept), and Home Assistant backups include the inventory too.", bkDownload:"Download backup", bkRestore:"Restore from a backup", bkFound:"Backup from {date}: {n} spools, {p} prints.", bkWarn:"Restoring replaces the current inventory. The current state is saved first, so you can go back.", bkGo:"Restore", bkDone:"Restored {n} spools. The previous state was saved as {file}.", bkBad:"This file is not a backup of this integration.", markOrdered:"Mark as ordered", ordered:"Ordered {d}", kofi:"Support on Ko-fi", overview:"Overview", stock:"In stock", lastPrint:"Last print", showMore:"Show more", showLess:"Show less", lowSpools:"Almost empty spools", templates:"Templates", fromTpl:"From template", saveTpl:"Save as template", tplSaved:"Template saved: {name}", tplName:"Template name", tplHint:"A template keeps everything of a spool except the colour: brand, material, finish, net weight, price and empty spool weight. Save one in the spool details, then pick it in Add spool → From template.", noTpl:"No templates yet. Open a spool and tap Save as template.", byColor:"Colour", leftPct:"{p} % left", cg:{white:"White", grey:"Grey", black:"Black", beige:"Beige", brown:"Brown", red:"Red", orange:"Orange", yellow:"Yellow", green:"Green", turquoise:"Turquoise", blue:"Blue", purple:"Purple", pink:"Pink"}, printHint:"Pick the spool that really printed each part and correct the grams if needed. The spools get their grams back or lose them.", edited:"edited", stats:"Statistics", allTime:"All time", dried:"Dried", driedToday:"Today", dryDue:"Dry it", daysAgo:"{n} days ago", humidity:"Humidity", noData:"No prints in this period", labels:"Labels", labelsT:"Print labels", labelsHint:"Labels with a QR code for the ticked spools. Print them on a sheet and cut them apart, or one by one on a label printer.", sheet:"A4 sheet (3 × 8)", roll:"Label printer (one per label)", selAll:"All", selNone:"None", third:"Third colour", collapse:"Collapse", fmSimilar:"a similar spool is in stock", fmLinkTo:"Link with an existing spool", fmAsNew:"add as a new spool", camBtn:"From camera", camHint:"Hold the spool in daylight without flash, fill the circle with filament and tap Capture. Shiny, silk and clear filament is only approximate.", camNoLive:"The live camera needs HTTPS (for example Nabu Casa). Take a photo instead.", camCapture:"Capture", camPhoto:"Take a photo", camWhite:"Calibrate on white paper", camReset:"Reset calibration", camWhiteHint:"Point the circle at white paper in the same light and tap Capture or take a photo.", camWhiteDone:"White balance saved. Now capture the filament.", camUse:"Use this colour", printersL:"Printers", groupBy:"Group by", byMat:"Material", byBrand:"Brand", byType:"Brand + type", allBrands:"All brands", noBrand:"No brand", fm:"Bambu Filament Manager", fmHint:"Spools from the Filament Manager in Bambu Handy or Bambu Studio. Nothing in your stock is overwritten: spools you already have keep their weight. Tick what should be added.", fmNew:"New spools", fmSame:"Probably already in stock", fmSameHint:"Tick to add it anyway as another spool. Unticked, it is only linked to your spool.", fmLinked:"{n} spools were imported before and are skipped.", fmDiff:"Weights differ, your weight is kept", fmDone:"Added {a}, linked {l}.", fmUndo:"Undo last import", fmUndone:"Removed {r} spools, {k} kept because they were used meanwhile.", fmNothing:"Nothing new to import.", label:"QR / NFC", labelHint:"Stick the label on the spool. Scan the QR code with the Home Assistant app, or write tag {id} to an NFC sticker. After scanning, your phone asks which slot the spool went into.", print:"Print", copyTag:"Copy tag", copied:"Copied", printer:"Printer", ams:"AMS and external spool", low:"Running low", shelf:"Spool shelf", history:"Prints", code:"Spool code",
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
    all:"All", slot:"Slot", nothing:"Nothing printed yet.", ext:"External",
    st:{running:"Printing", pause:"Paused", prepare:"Preparing", slicing:"Slicing", init:"Starting", finish:"Finished", failed:"Failed", idle:"Idle", offline:"Offline", unknown:"Unknown"},
    left:"left", doneAt:"done at", perJob:"grams for the job", needs:"still needed", nozzle:"nozzle", bed:"bed", target:"target", layer:"layer",
    notEnough:"Not enough: about {g} g missing", feeds:"feeds {s}", materials:"Materials", newMaterial:"+ New material", matName:"Material name", codeStart:"Code start", codeStartHint:"Codes of this material start with {p}, e.g. {p}-BLA-BL", matsHint:"Built-in materials and materials of your own. Click a material of your own to change the start of its code.", removeMat:"Remove", grp:{basic:"Everyday", tech:"Engineering (enclosed printer)", hot:"High temperature", support:"Support", own:"Your own", other:"Other"}, need:{enclosure:"best in an enclosed printer", hardened:"hardened nozzle", dry:"dry before printing", hot:"needs a high-temperature printer"}, scheme:"Colour scheme", schemes:{default:"Home Assistant", bambu:"Bambu dark", bambu_light:"Bambu light"}, sectionsL:"Sections", cardTitle:"Title", bySlot:"By slot · on spool / still needed",
    codePh:"Spool code, e.g. A-BLA-BL-2", codeHint:"Type the code from the spool label to find it and put it into a slot.", notFound:"Spool {c} is not in stock.",
    newWithCode:"Add new spool {c}", toSlot:"Into slot", inSlot:"in {s}", allAbove:"All colours are above {g}.", spool1:"spool", spoolsN:"spools", fromAms:"Load from AMS"},
  sk: {title:"Filament Organiser", pausedHint:"Tlač je pozastavená. Zostávajúci čas stojí, kým sa nespustí.", failedHint:"Tlač zlyhala. Skontrolujte tlačiareň.", printSuggest:"Pre gramy bez cievky je navrhnutá cievka, ktorá je teraz v slote. Pred uložením ju skontrolujte.", fmEmpty:"Máte cievky v Bambu Handy alebo Bambu Studiu? Importujte ich z Filament Managera.", noSpoolG:"{g} g bez cievky · priradiť", pcL:"Farba priebehu", pcMode:{accent:"Farba zvýraznenia (predvolená)", fixed:"Jedna farba", thresholds:"Podľa priebehu"}, colorL:"Farba", stepFrom:"Krok {n}: od %", stepColor:"Krok {n}: farba", smooth:"Plynulý prechod medzi farbami", acL:"Rámik tlačiacej cievky", acMode:{accent:"Farba zvýraznenia (predvolená)", filament:"Farba filamentu", custom:"Vlastná farba"}, backup:"Záloha", bkTitle:"Záloha a obnovenie", bkHint:"Záloha obsahuje celý sklad: cievky, výrobcov, materiály, šablóny a pri každej tlačiarni sloty, tlače a mesačné štatistiky. Súbor zálohy sa ukladá aj každú noc do {dir} (ostáva posledných 7) a sklad je aj v zálohách Home Assistanta.", bkDownload:"Stiahnuť zálohu", bkRestore:"Obnoviť zo zálohy", bkFound:"Záloha z {date}: {n} cievok, {p} tlačí.", bkWarn:"Obnovenie nahradí súčasný sklad. Súčasný stav sa najprv uloží, takže sa môžete vrátiť.", bkGo:"Obnoviť", bkDone:"Obnovených {n} cievok. Predchádzajúci stav je uložený ako {file}.", bkBad:"Tento súbor nie je záloha tejto integrácie.", markOrdered:"Označiť ako objednané", ordered:"Objednané {d}", kofi:"Podporiť na Ko-fi", overview:"Prehľad", stock:"Na sklade", lastPrint:"Posledná tlač", showMore:"Zobraziť viac", showLess:"Zobraziť menej", lowSpools:"Takmer prázdne cievky", templates:"Šablóny", fromTpl:"Zo šablóny", saveTpl:"Uložiť ako šablónu", tplSaved:"Šablóna uložená: {name}", tplName:"Názov šablóny", tplHint:"Šablóna si pamätá všetko z cievky okrem farby: výrobcu, materiál, povrch, čistú váhu, cenu a váhu prázdnej cievky. Ulož ju v detaile cievky a potom ju vyber v Pridať cievku → Zo šablóny.", noTpl:"Zatiaľ žiadne šablóny. Otvor cievku a klikni na Uložiť ako šablónu.", byColor:"Farba", leftPct:"Zostáva {p} %", cg:{white:"Biela", grey:"Sivá", black:"Čierna", beige:"Béžová", brown:"Hnedá", red:"Červená", orange:"Oranžová", yellow:"Žltá", green:"Zelená", turquoise:"Tyrkysová", blue:"Modrá", purple:"Fialová", pink:"Ružová"}, printHint:"Vyberte cievku, ktorá naozaj tlačila každú časť, a ak treba, opravte gramy. Cievky dostanú gramy späť alebo o ne prídu.", edited:"upravené", stats:"Štatistiky", allTime:"Celé obdobie", dried:"Sušená", driedToday:"Dnes", dryDue:"Vysušiť", daysAgo:"pred {n} dňami", humidity:"Vlhkosť", noData:"V tomto období nie sú žiadne tlače", labels:"Štítky", labelsT:"Tlač štítkov", labelsHint:"Štítky s QR kódom pre označené cievky. Vytlačte ich na hárok a rozstrihajte, alebo po jednom na tlačiarni štítkov.", sheet:"Hárok A4 (3 × 8)", roll:"Tlačiareň štítkov (po jednom)", selAll:"Všetky", selNone:"Žiadne", third:"Tretia farba", collapse:"Zbaliť", fmSimilar:"podobná cievka už je v sklade", fmLinkTo:"Prepojiť s existujúcou cievkou", fmAsNew:"pridať ako novú cievku", camBtn:"Z kamery", camHint:"Drž cievku pri dennom svetle bez blesku, vyplň krúžok filamentom a ťukni na Odfotiť. Lesklý, silk a priehľadný filament je len približný.", camNoLive:"Živá kamera potrebuje HTTPS (napr. Nabu Casa). Namiesto toho urob fotku.", camCapture:"Odfotiť", camPhoto:"Urobiť fotku", camWhite:"Kalibrovať na bielom papieri", camReset:"Zrušiť kalibráciu", camWhiteHint:"Namier krúžok na biely papier pri tom istom svetle a ťukni na Odfotiť alebo urob fotku.", camWhiteDone:"Vyváženie bielej je uložené. Teraz odfoť filament.", camUse:"Použiť túto farbu", printersL:"Tlačiarne", groupBy:"Zoskupiť podľa", byMat:"Materiál", byBrand:"Výrobca", byType:"Výrobca + typ", allBrands:"Všetci výrobcovia", noBrand:"Bez výrobcu", fm:"Bambu Filament Manager", fmHint:"Cievky z Filament Managera v Bambu Handy alebo Bambu Studiu. Nič vo vašom sklade sa neprepíše: cievky, ktoré už máte, si nechajú svoje gramy. Zaškrtnite, čo sa má pridať.", fmNew:"Nové cievky", fmSame:"Pravdepodobne už sú v sklade", fmSameHint:"Zaškrtnite, ak ju chcete aj tak pridať ako ďalšiu cievku. Nezaškrtnutá sa len prepojí s vašou cievkou.", fmLinked:"{n} cievok už bolo importovaných a preskočia sa.", fmDiff:"Gramy sa líšia, ostanú vaše", fmDone:"Pridané {a}, prepojené {l}.", fmUndo:"Vrátiť posledný import", fmUndone:"Odstránených {r} cievok, {k} ostalo, lebo sa medzitým použili.", fmNothing:"Nič nové na import.", label:"QR / NFC", labelHint:"Nalepte štítok na cievku. QR kód naskenujte aplikáciou Home Assistant alebo zapíšte tag {id} na NFC nálepku. Po naskenovaní sa vás telefón opýta, do ktorého slotu ste cievku vložili.", print:"Tlačiť", copyTag:"Kopírovať tag", copied:"Skopírované", printer:"Tlačiareň", ams:"AMS a vonkajšia cievka", low:"Dochádza", shelf:"Polica cievok", history:"Tlače", code:"Kód cievky",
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
    all:"Všetky", slot:"Slot", nothing:"Zatiaľ žiadna tlač.", ext:"Vonkajšia",
    st:{running:"Tlačí", pause:"Pozastavené", prepare:"Pripravuje", slicing:"Slicuje", init:"Spúšťa", finish:"Dokončené", failed:"Zlyhalo", idle:"Nečinná", offline:"Offline", unknown:"Neznámy"},
    left:"zostáva", doneAt:"hotové o", perJob:"gramov na úlohu", needs:"ešte spotrebuje", nozzle:"tryska", bed:"podložka", target:"cieľ", layer:"vrstva",
    notEnough:"Nevystačí: chýba asi {g} g", feeds:"podáva {s}", materials:"Materiály", newMaterial:"+ Nový materiál", matName:"Názov materiálu", codeStart:"Začiatok kódu", codeStartHint:"Kódy tohto materiálu začínajú {p}, napr. {p}-CIE-BL", matsHint:"Vstavané materiály a tvoje vlastné. Klikni na vlastný materiál a zmeníš začiatok jeho kódu.", removeMat:"Odstrániť", grp:{basic:"Bežné", tech:"Technické (uzavretá tlačiareň)", hot:"Vysokoteplotné", support:"Podporné", own:"Vlastné", other:"Iné"}, need:{enclosure:"najlepšie v uzavretej tlačiarni", hardened:"kalená tryska", dry:"pred tlačou vysušiť", hot:"potrebuje vysokoteplotnú tlačiareň"}, scheme:"Farebná schéma", schemes:{default:"Home Assistant", bambu:"Bambu tmavá", bambu_light:"Bambu svetlá"}, sectionsL:"Sekcie", cardTitle:"Nadpis", bySlot:"Podľa slotov · na cievke / ešte treba",
    codePh:"Kód cievky, napr. A-CIE-BL-2", codeHint:"Zadaj kód zo štítku cievky, nájdeš ju a vložíš do slotu.", notFound:"Cievka {c} nie je v sklade.",
    newWithCode:"Pridať novú cievku {c}", toSlot:"Do slotu", inSlot:"v {s}", allAbove:"Všetky farby sú nad limitom {g}.", spool1:"cievka", spoolsN:"cievok", fromAms:"Načítať z AMS"},
  cs: {title:"Filament Organiser", pausedHint:"Tisk je pozastaven. Zbývající čas stojí, dokud se znovu nespustí.", failedHint:"Tisk selhal. Zkontrolujte tiskárnu.", printSuggest:"Pro gramy bez cívky je navržena cívka, která je teď ve slotu. Před uložením ji zkontrolujte.", fmEmpty:"Máte cívky v Bambu Handy nebo Bambu Studiu? Importujte je z Filament Manageru.", noSpoolG:"{g} g bez cívky · přiřadit", pcL:"Barva průběhu", pcMode:{accent:"Barva zvýraznění (výchozí)", fixed:"Jedna barva", thresholds:"Podle průběhu"}, colorL:"Barva", stepFrom:"Krok {n}: od %", stepColor:"Krok {n}: barva", smooth:"Plynulý přechod mezi barvami", acL:"Rámeček tiskoucí cívky", acMode:{accent:"Barva zvýraznění (výchozí)", filament:"Barva filamentu", custom:"Vlastní barva"}, backup:"Záloha", bkTitle:"Záloha a obnovení", bkHint:"Záloha obsahuje celý sklad: cívky, výrobce, materiály, šablony a u každé tiskárny sloty, tisky a měsíční statistiky. Soubor zálohy se ukládá také každou noc do {dir} (zůstává posledních 7) a sklad je i v zálohách Home Assistantu.", bkDownload:"Stáhnout zálohu", bkRestore:"Obnovit ze zálohy", bkFound:"Záloha z {date}: {n} cívek, {p} tisků.", bkWarn:"Obnovení nahradí současný sklad. Současný stav se nejdřív uloží, takže se můžete vrátit.", bkGo:"Obnovit", bkDone:"Obnoveno {n} cívek. Předchozí stav je uložen jako {file}.", bkBad:"Tento soubor není záloha této integrace.", markOrdered:"Označit jako objednané", ordered:"Objednáno {d}", kofi:"Podpořit na Ko-fi", overview:"Přehled", stock:"Na skladě", lastPrint:"Poslední tisk", showMore:"Zobrazit více", showLess:"Zobrazit méně", lowSpools:"Téměř prázdné cívky", templates:"Šablony", fromTpl:"Ze šablony", saveTpl:"Uložit jako šablonu", tplSaved:"Šablona uložena: {name}", tplName:"Název šablony", tplHint:"Šablona si pamatuje vše z cívky kromě barvy: výrobce, materiál, povrch, čistou hmotnost, cenu a hmotnost prázdné cívky. Ulož ji v detailu cívky a pak ji vyber v Přidat cívku → Ze šablony.", noTpl:"Zatím žádné šablony. Otevři cívku a klikni na Uložit jako šablonu.", byColor:"Barva", leftPct:"Zbývá {p} %", cg:{white:"Bílá", grey:"Šedá", black:"Černá", beige:"Béžová", brown:"Hnědá", red:"Červená", orange:"Oranžová", yellow:"Žlutá", green:"Zelená", turquoise:"Tyrkysová", blue:"Modrá", purple:"Fialová", pink:"Růžová"}, printHint:"Vyberte cívku, která opravdu tiskla každou část, a v případě potřeby opravte gramy. Cívky dostanou gramy zpět nebo o ně přijdou.", edited:"upraveno", stats:"Statistiky", allTime:"Celé období", dried:"Sušená", driedToday:"Dnes", dryDue:"Vysušit", daysAgo:"před {n} dny", humidity:"Vlhkost", noData:"V tomto období nejsou žádné tisky", labels:"Štítky", labelsT:"Tisk štítků", labelsHint:"Štítky s QR kódem pro označené cívky. Vytiskněte je na arch a rozstříhejte, nebo po jednom na tiskárně štítků.", sheet:"Arch A4 (3 × 8)", roll:"Tiskárna štítků (po jednom)", selAll:"Všechny", selNone:"Žádné", third:"Třetí barva", collapse:"Sbalit", fmSimilar:"podobná cívka už je na skladě", fmLinkTo:"Propojit s existující cívkou", fmAsNew:"přidat jako novou cívku", camBtn:"Z kamery", camHint:"Drž cívku na denním světle bez blesku, vyplň kroužek filamentem a klepni na Vyfotit. Lesklý, silk a průhledný filament je jen přibližný.", camNoLive:"Živá kamera potřebuje HTTPS (např. Nabu Casa). Místo toho pořiď fotku.", camCapture:"Vyfotit", camPhoto:"Pořídit fotku", camWhite:"Kalibrovat na bílém papíře", camReset:"Zrušit kalibraci", camWhiteHint:"Namiř kroužek na bílý papír při stejném světle a klepni na Vyfotit nebo pořiď fotku.", camWhiteDone:"Vyvážení bílé je uloženo. Teď vyfoť filament.", camUse:"Použít tuto barvu", printersL:"Tiskárny", groupBy:"Seskupit podle", byMat:"Materiál", byBrand:"Výrobce", byType:"Výrobce + typ", allBrands:"Všichni výrobci", noBrand:"Bez výrobce", fm:"Bambu Filament Manager", fmHint:"Cívky z Filament Manageru v Bambu Handy nebo Bambu Studiu. Nic ve vašem skladu se nepřepíše: cívky, které už máte, si nechají své gramy. Zaškrtněte, co se má přidat.", fmNew:"Nové cívky", fmSame:"Pravděpodobně už jsou na skladě", fmSameHint:"Zaškrtněte, pokud ji chcete přesto přidat jako další cívku. Nezaškrtnutá se jen propojí s vaší cívkou.", fmLinked:"{n} cívek už bylo importováno a přeskočí se.", fmDiff:"Gramy se liší, zůstanou vaše", fmDone:"Přidáno {a}, propojeno {l}.", fmUndo:"Vrátit poslední import", fmUndone:"Odstraněno {r} cívek, {k} zůstalo, protože se mezitím použily.", fmNothing:"Nic nového k importu.", label:"QR / NFC", labelHint:"Nalepte štítek na cívku. QR kód naskenujte aplikací Home Assistant nebo zapište tag {id} na NFC samolepku. Po naskenování se vás telefon zeptá, do kterého slotu jste cívku vložili.", print:"Tisknout", copyTag:"Kopírovat tag", copied:"Zkopírováno", printer:"Tiskárna", ams:"AMS a externí cívka", low:"Dochází", shelf:"Police cívek", history:"Tisky", code:"Kód cívky",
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
    all:"Všechny", slot:"Slot", nothing:"Zatím žádný tisk.", ext:"Externí",
    st:{running:"Tiskne", pause:"Pozastaveno", prepare:"Připravuje", slicing:"Sliceuje", init:"Spouští", finish:"Dokončeno", failed:"Selhalo", idle:"Nečinná", offline:"Offline", unknown:"Neznámý"},
    left:"zbývá", doneAt:"hotovo v", perJob:"gramů na úlohu", needs:"ještě spotřebuje", nozzle:"tryska", bed:"podložka", target:"cíl", layer:"vrstva",
    notEnough:"Nevystačí: chybí asi {g} g", feeds:"podává {s}", materials:"Materiály", newMaterial:"+ Nový materiál", matName:"Název materiálu", codeStart:"Začátek kódu", codeStartHint:"Kódy tohoto materiálu začínají {p}, např. {p}-CER-BL", matsHint:"Vestavěné materiály a tvoje vlastní. Klikni na vlastní materiál a změníš začátek jeho kódu.", removeMat:"Odstranit", grp:{basic:"Běžné", tech:"Technické (uzavřená tiskárna)", hot:"Vysokoteplotní", support:"Podpůrné", own:"Vlastní", other:"Jiné"}, need:{enclosure:"nejlépe v uzavřené tiskárně", hardened:"kalená tryska", dry:"před tiskem vysušit", hot:"potřebuje vysokoteplotní tiskárnu"}, scheme:"Barevné schéma", schemes:{default:"Home Assistant", bambu:"Bambu tmavé", bambu_light:"Bambu světlé"}, sectionsL:"Sekce", cardTitle:"Nadpis", bySlot:"Podle slotů · na cívce / ještě potřeba",
    codePh:"Kód cívky, např. A-CER-BL-2", codeHint:"Zadejte kód ze štítku cívky, najdete ji a vložíte do slotu.", notFound:"Cívka {c} není na skladě.",
    newWithCode:"Přidat novou cívku {c}", toSlot:"Do slotu", inSlot:"v {s}", allAbove:"Všechny barvy jsou nad limitem {g}.", spool1:"cívka", spoolsN:"cívek", fromAms:"Načíst z AMS"},
  de: {title:"Filament Organiser", pausedHint:"Druck pausiert. Die Restzeit steht, bis er weiterläuft.", failedHint:"Druck fehlgeschlagen. Prüfen Sie den Drucker.", printSuggest:"Für Gramm ohne Spule ist die Spule vorgeschlagen, die jetzt im Slot ist. Prüfen Sie sie vor dem Speichern.", fmEmpty:"Pflegen Sie Ihre Spulen in Bambu Handy oder Bambu Studio? Importieren Sie sie aus dem Filament Manager.", noSpoolG:"{g} g ohne Spule · zuordnen", pcL:"Farbe des Fortschritts", pcMode:{accent:"Akzentfarbe (Standard)", fixed:"Eine Farbe", thresholds:"Nach Fortschritt"}, colorL:"Farbe", stepFrom:"Stufe {n}: ab %", stepColor:"Stufe {n}: Farbe", smooth:"Weicher Übergang zwischen den Farben", acL:"Rahmen der druckenden Spule", acMode:{accent:"Akzentfarbe (Standard)", filament:"Filamentfarbe", custom:"Eigene Farbe"}, backup:"Sicherung", bkTitle:"Sichern und wiederherstellen", bkHint:"Eine Sicherung enthält das ganze Lager: Spulen, Hersteller, Materialien, Vorlagen und für jeden Drucker die Slots, Drucke und Monatsstatistiken. Jede Nacht wird außerdem eine Sicherungsdatei in {dir} gespeichert (die letzten 7 bleiben), und Home-Assistant-Backups enthalten das Lager ebenfalls.", bkDownload:"Sicherung herunterladen", bkRestore:"Aus einer Sicherung wiederherstellen", bkFound:"Sicherung vom {date}: {n} Spulen, {p} Drucke.", bkWarn:"Die Wiederherstellung ersetzt das aktuelle Lager. Der aktuelle Stand wird vorher gespeichert, Sie können also zurück.", bkGo:"Wiederherstellen", bkDone:"{n} Spulen wiederhergestellt. Der vorherige Stand wurde als {file} gespeichert.", bkBad:"Diese Datei ist keine Sicherung dieser Integration.", markOrdered:"Als bestellt markieren", ordered:"Bestellt {d}", kofi:"Auf Ko-fi unterstützen", overview:"Übersicht", stock:"Auf Lager", lastPrint:"Letzter Druck", showMore:"Mehr anzeigen", showLess:"Weniger anzeigen", lowSpools:"Fast leere Spulen", templates:"Vorlagen", fromTpl:"Aus Vorlage", saveTpl:"Als Vorlage speichern", tplSaved:"Vorlage gespeichert: {name}", tplName:"Name der Vorlage", tplHint:"Eine Vorlage merkt sich alles einer Spule außer der Farbe: Hersteller, Material, Oberfläche, Nettogewicht, Preis und Leerspulengewicht. Speichere sie in den Spulendetails und wähle sie dann unter Spule hinzufügen → Aus Vorlage.", noTpl:"Noch keine Vorlagen. Öffne eine Spule und tippe auf Als Vorlage speichern.", byColor:"Farbe", leftPct:"Noch {p} %", cg:{white:"Weiß", grey:"Grau", black:"Schwarz", beige:"Beige", brown:"Braun", red:"Rot", orange:"Orange", yellow:"Gelb", green:"Grün", turquoise:"Türkis", blue:"Blau", purple:"Lila", pink:"Rosa"}, printHint:"Wählen Sie die Spule, die jeden Teil wirklich gedruckt hat, und korrigieren Sie bei Bedarf die Gramm. Die Spulen bekommen ihre Gramm zurück oder verlieren sie.", edited:"bearbeitet", stats:"Statistik", allTime:"Gesamter Zeitraum", dried:"Getrocknet", driedToday:"Heute", dryDue:"Trocknen", daysAgo:"vor {n} Tagen", humidity:"Luftfeuchtigkeit", noData:"Keine Drucke in diesem Zeitraum", labels:"Etiketten", labelsT:"Etiketten drucken", labelsHint:"Etiketten mit QR-Code für die markierten Spulen. Auf einem Bogen drucken und ausschneiden, oder einzeln auf einem Etikettendrucker.", sheet:"A4-Bogen (3 × 8)", roll:"Etikettendrucker (einzeln)", selAll:"Alle", selNone:"Keine", third:"Dritte Farbe", collapse:"Einklappen", fmSimilar:"eine ähnliche Spule ist im Lager", fmLinkTo:"Mit vorhandener Spule verknüpfen", fmAsNew:"als neue Spule hinzufügen", camBtn:"Mit Kamera", camHint:"Halte die Spule ins Tageslicht ohne Blitz, fülle den Kreis mit Filament und tippe auf Aufnehmen. Glänzendes, Silk- und transparentes Filament ist nur ungefähr.", camNoLive:"Die Live-Kamera braucht HTTPS (zum Beispiel Nabu Casa). Mach stattdessen ein Foto.", camCapture:"Aufnehmen", camPhoto:"Foto machen", camWhite:"Auf weißem Papier kalibrieren", camReset:"Kalibrierung zurücksetzen", camWhiteHint:"Richte den Kreis im gleichen Licht auf weißes Papier und tippe auf Aufnehmen oder mach ein Foto.", camWhiteDone:"Weißabgleich gespeichert. Jetzt das Filament aufnehmen.", camUse:"Diese Farbe übernehmen", printersL:"Drucker", groupBy:"Gruppieren nach", byMat:"Material", byBrand:"Hersteller", byType:"Hersteller + Typ", allBrands:"Alle Hersteller", noBrand:"Ohne Hersteller", fm:"Bambu Filament Manager", fmHint:"Spulen aus dem Filament Manager in Bambu Handy oder Bambu Studio. In Ihrem Lager wird nichts überschrieben: vorhandene Spulen behalten ihr Gewicht. Haken Sie an, was hinzugefügt werden soll.", fmNew:"Neue Spulen", fmSame:"Wahrscheinlich schon im Lager", fmSameHint:"Anhaken, um sie trotzdem als weitere Spule hinzuzufügen. Ohne Haken wird sie nur mit Ihrer Spule verknüpft.", fmLinked:"{n} Spulen wurden schon importiert und werden übersprungen.", fmDiff:"Gewichte weichen ab, Ihr Gewicht bleibt", fmDone:"Hinzugefügt {a}, verknüpft {l}.", fmUndo:"Letzten Import rückgängig", fmUndone:"{r} Spulen entfernt, {k} behalten, weil sie inzwischen benutzt wurden.", fmNothing:"Nichts Neues zu importieren.", label:"QR / NFC", labelHint:"Kleben Sie das Etikett auf die Spule. Scannen Sie den QR-Code mit der Home-Assistant-App oder schreiben Sie den Tag {id} auf einen NFC-Aufkleber. Nach dem Scannen fragt Ihr Handy, in welchen Slot die Spule kam.", print:"Drucken", copyTag:"Tag kopieren", copied:"Kopiert", printer:"Drucker", ams:"AMS und externe Spule", low:"Wird knapp", shelf:"Spulenregal", history:"Drucke", code:"Spulencode",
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
    all:"Alle", slot:"Slot", nothing:"Noch nichts gedruckt.", ext:"Extern",
    st:{running:"Druckt", pause:"Pausiert", prepare:"Bereitet vor", slicing:"Slicing", init:"Startet", finish:"Fertig", failed:"Fehlgeschlagen", idle:"Bereit", offline:"Offline", unknown:"Unbekannt"},
    left:"verbleibend", doneAt:"fertig um", perJob:"Gramm für den Auftrag", needs:"noch benötigt", nozzle:"Düse", bed:"Bett", target:"Ziel", layer:"Schicht",
    notEnough:"Reicht nicht: es fehlen etwa {g} g", feeds:"fördert {s}", materials:"Materialien", newMaterial:"+ Neues Material", matName:"Materialname", codeStart:"Codeanfang", codeStartHint:"Codes dieses Materials beginnen mit {p}, z. B. {p}-SCH-BL", matsHint:"Eingebaute und eigene Materialien. Klicke auf ein eigenes Material, um seinen Codeanfang zu ändern.", removeMat:"Entfernen", grp:{basic:"Alltag", tech:"Technisch (geschlossener Drucker)", hot:"Hochtemperatur", support:"Stützmaterial", own:"Eigene", other:"Sonstiges"}, need:{enclosure:"am besten im geschlossenen Drucker", hardened:"gehärtete Düse", dry:"vor dem Druck trocknen", hot:"braucht einen Hochtemperaturdrucker"}, scheme:"Farbschema", schemes:{default:"Home Assistant", bambu:"Bambu dunkel", bambu_light:"Bambu hell"}, sectionsL:"Bereiche", cardTitle:"Titel", bySlot:"Nach Slot · auf der Spule / noch nötig",
    codePh:"Spulencode, z. B. A-SCH-BL-2", codeHint:"Gib den Code vom Spulenetikett ein, um sie zu finden und in einen Slot zu setzen.", notFound:"Spule {c} ist nicht im Lager.",
    newWithCode:"Neue Spule {c} anlegen", toSlot:"In Slot", inSlot:"in {s}", allAbove:"Alle Farben liegen über {g}.", spool1:"Spule", spoolsN:"Spulen", fromAms:"Aus AMS laden"},
  fr: {title:"Filament Organiser", pausedHint:"Impression en pause. Le temps restant est figé jusqu'à la reprise.", failedHint:"Échec de l'impression. Vérifiez l'imprimante.", printSuggest:"Pour les grammes sans bobine, la bobine actuellement dans l'emplacement est proposée. Vérifiez-la avant d'enregistrer.", fmEmpty:"Vous gérez vos bobines dans Bambu Handy ou Bambu Studio ? Importez-les depuis le Filament Manager.", noSpoolG:"{g} g sans bobine · attribuer", pcL:"Couleur de la progression", pcMode:{accent:"Couleur d'accent (par défaut)", fixed:"Une couleur", thresholds:"Selon la progression"}, colorL:"Couleur", stepFrom:"Palier {n} : à partir de %", stepColor:"Palier {n} : couleur", smooth:"Transition douce entre les couleurs", acL:"Cadre de la bobine en impression", acMode:{accent:"Couleur d'accent (par défaut)", filament:"Couleur du filament", custom:"Couleur personnalisée"}, backup:"Sauvegarde", bkTitle:"Sauvegarde et restauration", bkHint:"Une sauvegarde contient tout l'inventaire : bobines, marques, matériaux, modèles et, pour chaque imprimante, les emplacements, les impressions et les statistiques mensuelles. Un fichier de sauvegarde est aussi enregistré chaque nuit dans {dir} (les 7 derniers sont conservés), et les sauvegardes de Home Assistant contiennent aussi l'inventaire.", bkDownload:"Télécharger la sauvegarde", bkRestore:"Restaurer depuis une sauvegarde", bkFound:"Sauvegarde du {date} : {n} bobines, {p} impressions.", bkWarn:"La restauration remplace l'inventaire actuel. L'état actuel est d'abord enregistré, vous pouvez donc revenir en arrière.", bkGo:"Restaurer", bkDone:"{n} bobines restaurées. L'état précédent a été enregistré sous {file}.", bkBad:"Ce fichier n'est pas une sauvegarde de cette intégration.", markOrdered:"Marquer comme commandé", ordered:"Commandé le {d}", kofi:"Soutenir sur Ko-fi", overview:"Aperçu", stock:"En stock", lastPrint:"Dernière impression", showMore:"Afficher plus", showLess:"Afficher moins", lowSpools:"Bobines presque vides", templates:"Modèles", fromTpl:"Depuis un modèle", saveTpl:"Enregistrer comme modèle", tplSaved:"Modèle enregistré : {name}", tplName:"Nom du modèle", tplHint:"Un modèle garde tout d'une bobine sauf la couleur : marque, matériau, finition, poids net, prix et poids de la bobine vide. Enregistrez-le dans les détails de la bobine, puis choisissez-le dans Ajouter une bobine → Depuis un modèle.", noTpl:"Pas encore de modèle. Ouvrez une bobine et touchez Enregistrer comme modèle.", byColor:"Couleur", leftPct:"Reste {p} %", cg:{white:"Blanc", grey:"Gris", black:"Noir", beige:"Beige", brown:"Marron", red:"Rouge", orange:"Orange", yellow:"Jaune", green:"Vert", turquoise:"Turquoise", blue:"Bleu", purple:"Violet", pink:"Rose"}, printHint:"Choisissez la bobine qui a vraiment imprimé chaque partie et corrigez les grammes si besoin. Les bobines récupèrent leurs grammes ou les perdent.", edited:"modifiée", stats:"Statistiques", allTime:"Toute la période", dried:"Séchée", driedToday:"Aujourd'hui", dryDue:"À sécher", daysAgo:"il y a {n} jours", humidity:"Humidité", noData:"Aucune impression sur cette période", labels:"Étiquettes", labelsT:"Imprimer les étiquettes", labelsHint:"Étiquettes avec code QR pour les bobines cochées. Imprimez-les sur une feuille et découpez-les, ou une par une sur une imprimante d'étiquettes.", sheet:"Feuille A4 (3 × 8)", roll:"Imprimante d'étiquettes (une par étiquette)", selAll:"Toutes", selNone:"Aucune", third:"Troisième couleur", collapse:"Replier", fmSimilar:"une bobine similaire est en stock", fmLinkTo:"Lier à une bobine existante", fmAsNew:"ajouter comme nouvelle bobine", camBtn:"Depuis la caméra", camHint:"Tenez la bobine à la lumière du jour sans flash, remplissez le cercle de filament et touchez Capturer. Les filaments brillants, silk et transparents restent approximatifs.", camNoLive:"La caméra en direct nécessite HTTPS (par exemple Nabu Casa). Prenez plutôt une photo.", camCapture:"Capturer", camPhoto:"Prendre une photo", camWhite:"Calibrer sur du papier blanc", camReset:"Réinitialiser la calibration", camWhiteHint:"Visez du papier blanc avec le cercle sous la même lumière et touchez Capturer ou prenez une photo.", camWhiteDone:"Balance des blancs enregistrée. Capturez maintenant le filament.", camUse:"Utiliser cette couleur", printersL:"Imprimantes", groupBy:"Grouper par", byMat:"Matériau", byBrand:"Marque", byType:"Marque + type", allBrands:"Toutes les marques", noBrand:"Sans marque", fm:"Bambu Filament Manager", fmHint:"Bobines du Filament Manager de Bambu Handy ou Bambu Studio. Rien n'est écrasé dans votre stock : les bobines existantes gardent leur poids. Cochez ce qui doit être ajouté.", fmNew:"Nouvelles bobines", fmSame:"Probablement déjà en stock", fmSameHint:"Cochez pour l'ajouter quand même comme une autre bobine. Non cochée, elle est seulement liée à votre bobine.", fmLinked:"{n} bobines ont déjà été importées et sont ignorées.", fmDiff:"Les poids diffèrent, votre poids est conservé", fmDone:"Ajoutées {a}, liées {l}.", fmUndo:"Annuler le dernier import", fmUndone:"{r} bobines supprimées, {k} conservées car utilisées entre-temps.", fmNothing:"Rien de nouveau à importer.", label:"QR / NFC", labelHint:"Collez l'étiquette sur la bobine. Scannez le QR code avec l'app Home Assistant ou écrivez le tag {id} sur un autocollant NFC. Après le scan, votre téléphone demande dans quel emplacement la bobine a été mise.", print:"Imprimer", copyTag:"Copier le tag", copied:"Copié", printer:"Imprimante", ams:"AMS et bobine externe", low:"Bientôt épuisé", shelf:"Étagère de bobines", history:"Impressions", code:"Code de bobine",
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
    all:"Toutes", slot:"Emplacement", nothing:"Aucune impression pour l'instant.", ext:"Externe",
    st:{running:"Impression", pause:"En pause", prepare:"Préparation", slicing:"Découpage", init:"Démarrage", finish:"Terminée", failed:"Échec", idle:"Inactive", offline:"Hors ligne", unknown:"Inconnu"},
    left:"restant", doneAt:"fini à", perJob:"grammes pour la tâche", needs:"encore nécessaires", nozzle:"buse", bed:"plateau", target:"cible", layer:"couche",
    notEnough:"Insuffisant : il manque environ {g} g", feeds:"alimente {s}", materials:"Matériaux", newMaterial:"+ Nouveau matériau", matName:"Nom du matériau", codeStart:"Début du code", codeStartHint:"Les codes de ce matériau commencent par {p}, p. ex. {p}-NOI-BL", matsHint:"Matériaux intégrés et matériaux personnalisés. Cliquez sur un matériau personnalisé pour changer le début de son code.", removeMat:"Supprimer", grp:{basic:"Courants", tech:"Techniques (imprimante fermée)", hot:"Haute température", support:"Support", own:"Personnalisés", other:"Autre"}, need:{enclosure:"idéal en imprimante fermée", hardened:"buse trempée", dry:"sécher avant impression", hot:"nécessite une imprimante haute température"}, scheme:"Jeu de couleurs", schemes:{default:"Home Assistant", bambu:"Bambu sombre", bambu_light:"Bambu clair"}, sectionsL:"Sections", cardTitle:"Titre", bySlot:"Par emplacement · sur la bobine / encore nécessaire",
    codePh:"Code de bobine, p. ex. A-NOI-BL-2", codeHint:"Saisissez le code de l'étiquette pour trouver la bobine et la placer dans un emplacement.", notFound:"La bobine {c} n'est pas en stock.",
    newWithCode:"Ajouter la nouvelle bobine {c}", toSlot:"Dans l'emplacement", inSlot:"dans {s}", allAbove:"Toutes les couleurs sont au-dessus de {g}.", spool1:"bobine", spoolsN:"bobines", fromAms:"Charger depuis l'AMS"},
  pl: {title:"Filament Organiser", pausedHint:"Wydruk wstrzymany. Pozostały czas stoi do wznowienia.", failedHint:"Wydruk nie powiódł się. Sprawdź drukarkę.", printSuggest:"Dla gramów bez szpuli proponowana jest szpula, która jest teraz w slocie. Sprawdź ją przed zapisaniem.", fmEmpty:"Masz szpule w Bambu Handy lub Bambu Studio? Zaimportuj je z Filament Managera.", noSpoolG:"{g} g bez szpuli · przypisz", pcL:"Kolor postępu", pcMode:{accent:"Kolor akcentu (domyślny)", fixed:"Jeden kolor", thresholds:"Według postępu"}, colorL:"Kolor", stepFrom:"Próg {n}: od %", stepColor:"Próg {n}: kolor", smooth:"Płynne przejście między kolorami", acL:"Ramka drukującej szpuli", acMode:{accent:"Kolor akcentu (domyślny)", filament:"Kolor filamentu", custom:"Własny kolor"}, backup:"Kopia zapasowa", bkTitle:"Kopia zapasowa i przywracanie", bkHint:"Kopia zapasowa zawiera cały magazyn: szpule, producentów, materiały, szablony, a dla każdej drukarki sloty, wydruki i statystyki miesięczne. Plik kopii jest też zapisywany co noc w {dir} (zostaje ostatnich 7), a kopie zapasowe Home Assistanta również zawierają magazyn.", bkDownload:"Pobierz kopię zapasową", bkRestore:"Przywróć z kopii zapasowej", bkFound:"Kopia z {date}: {n} szpul, {p} wydruków.", bkWarn:"Przywrócenie zastępuje obecny magazyn. Obecny stan zostanie najpierw zapisany, więc można wrócić.", bkGo:"Przywróć", bkDone:"Przywrócono {n} szpul. Poprzedni stan zapisano jako {file}.", bkBad:"Ten plik nie jest kopią zapasową tej integracji.", markOrdered:"Oznacz jako zamówione", ordered:"Zamówiono {d}", kofi:"Wesprzyj na Ko-fi", overview:"Przegląd", stock:"Na stanie", lastPrint:"Ostatni wydruk", showMore:"Pokaż więcej", showLess:"Pokaż mniej", lowSpools:"Prawie puste szpule", templates:"Szablony", fromTpl:"Z szablonu", saveTpl:"Zapisz jako szablon", tplSaved:"Zapisano szablon: {name}", tplName:"Nazwa szablonu", tplHint:"Szablon zapamiętuje wszystko ze szpuli oprócz koloru: producenta, materiał, wykończenie, wagę netto, cenę i wagę pustej szpuli. Zapisz go w szczegółach szpuli, a potem wybierz w Dodaj szpulę → Z szablonu.", noTpl:"Nie ma jeszcze szablonów. Otwórz szpulę i kliknij Zapisz jako szablon.", byColor:"Kolor", leftPct:"Zostało {p} %", cg:{white:"Biały", grey:"Szary", black:"Czarny", beige:"Beżowy", brown:"Brązowy", red:"Czerwony", orange:"Pomarańczowy", yellow:"Żółty", green:"Zielony", turquoise:"Turkusowy", blue:"Niebieski", purple:"Fioletowy", pink:"Różowy"}, printHint:"Wybierz szpulę, która naprawdę drukowała każdą część, i w razie potrzeby popraw gramy. Szpule odzyskują gramy albo je tracą.", edited:"edytowano", stats:"Statystyki", allTime:"Cały okres", dried:"Suszona", driedToday:"Dziś", dryDue:"Wysusz", daysAgo:"{n} dni temu", humidity:"Wilgotność", noData:"Brak wydruków w tym okresie", labels:"Etykiety", labelsT:"Drukuj etykiety", labelsHint:"Etykiety z kodem QR dla zaznaczonych szpul. Wydrukuj je na arkuszu i wytnij albo pojedynczo na drukarce etykiet.", sheet:"Arkusz A4 (3 × 8)", roll:"Drukarka etykiet (pojedynczo)", selAll:"Wszystkie", selNone:"Żadne", third:"Trzeci kolor", collapse:"Zwiń", fmSimilar:"podobna szpula jest w magazynie", fmLinkTo:"Połącz z istniejącą szpulą", fmAsNew:"dodaj jako nową szpulę", camBtn:"Z aparatu", camHint:"Trzymaj szpulę w świetle dziennym bez lampy błyskowej, wypełnij kółko filamentem i stuknij Zrób zdjęcie. Błyszczący, silk i przezroczysty filament będzie tylko przybliżony.", camNoLive:"Kamera na żywo wymaga HTTPS (np. Nabu Casa). Zrób zamiast tego zdjęcie.", camCapture:"Zrób zdjęcie", camPhoto:"Zdjęcie z aparatu", camWhite:"Kalibruj na białym papierze", camReset:"Usuń kalibrację", camWhiteHint:"Skieruj kółko na biały papier w tym samym świetle i stuknij Zrób zdjęcie.", camWhiteDone:"Balans bieli zapisany. Teraz sfotografuj filament.", camUse:"Użyj tego koloru", printersL:"Drukarki", groupBy:"Grupuj wg", byMat:"Materiał", byBrand:"Producent", byType:"Producent + typ", allBrands:"Wszyscy producenci", noBrand:"Bez producenta", fm:"Bambu Filament Manager", fmHint:"Szpule z Filament Managera w Bambu Handy lub Bambu Studio. Nic w magazynie nie zostanie nadpisane: istniejące szpule zachowują swoje gramy. Zaznacz, co dodać.", fmNew:"Nowe szpule", fmSame:"Prawdopodobnie już w magazynie", fmSameHint:"Zaznacz, aby mimo to dodać ją jako kolejną szpulę. Niezaznaczona zostanie tylko połączona z twoją szpulą.", fmLinked:"{n} szpul zaimportowano wcześniej, zostaną pominięte.", fmDiff:"Gramy się różnią, zostają twoje", fmDone:"Dodano {a}, połączono {l}.", fmUndo:"Cofnij ostatni import", fmUndone:"Usunięto {r} szpul, {k} zostało, bo w międzyczasie ich użyto.", fmNothing:"Nic nowego do importu.", label:"QR / NFC", labelHint:"Naklej etykietę na szpulę. Zeskanuj kod QR aplikacją Home Assistant albo zapisz tag {id} na naklejce NFC. Po skanowaniu telefon zapyta, do którego slotu włożono szpulę.", print:"Drukuj", copyTag:"Kopiuj tag", copied:"Skopiowano", printer:"Drukarka", ams:"AMS i szpula zewnętrzna", low:"Kończy się", shelf:"Półka ze szpulami", history:"Wydruki", code:"Kod szpuli",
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
    all:"Wszystkie", slot:"Slot", nothing:"Jeszcze nic nie wydrukowano.", ext:"Zewnętrzna",
    st:{running:"Drukuje", pause:"Wstrzymano", prepare:"Przygotowuje", slicing:"Slicing", init:"Uruchamia", finish:"Zakończono", failed:"Błąd", idle:"Bezczynna", offline:"Offline", unknown:"Nieznany"},
    left:"zostało", doneAt:"gotowe o", perJob:"gramów na zadanie", needs:"jeszcze zużyje", nozzle:"dysza", bed:"stół", target:"cel", layer:"warstwa",
    notEnough:"Nie wystarczy: brakuje ok. {g} g", feeds:"podaje {s}", materials:"Materiały", newMaterial:"+ Nowy materiał", matName:"Nazwa materiału", codeStart:"Początek kodu", codeStartHint:"Kody tego materiału zaczynają się od {p}, np. {p}-CZA-BL", matsHint:"Materiały wbudowane i własne. Kliknij własny materiał, aby zmienić początek jego kodu.", removeMat:"Usuń", grp:{basic:"Codzienne", tech:"Techniczne (drukarka zamknięta)", hot:"Wysokotemperaturowe", support:"Podporowe", own:"Własne", other:"Inne"}, need:{enclosure:"najlepiej w zamkniętej drukarce", hardened:"hartowana dysza", dry:"wysuszyć przed drukiem", hot:"wymaga drukarki wysokotemperaturowej"}, scheme:"Schemat kolorów", schemes:{default:"Home Assistant", bambu:"Bambu ciemny", bambu_light:"Bambu jasny"}, sectionsL:"Sekcje", cardTitle:"Tytuł", bySlot:"Według slotów · na szpuli / jeszcze potrzeba",
    codePh:"Kod szpuli, np. A-CZA-BL-2", codeHint:"Wpisz kod z etykiety szpuli, aby ją znaleźć i włożyć do slotu.", notFound:"Szpuli {c} nie ma w magazynie.",
    newWithCode:"Dodaj nową szpulę {c}", toSlot:"Do slotu", inSlot:"w {s}", allAbove:"Wszystkie kolory są powyżej {g}.", spool1:"szpula", spoolsN:"szpul", fromAms:"Wczytaj z AMS"},
  ru: {title:"Filament Organiser", pausedHint:"Печать приостановлена. Оставшееся время не идёт до возобновления.", failedHint:"Печать завершилась ошибкой. Проверьте принтер.", printSuggest:"Для граммов без катушки предложена катушка, которая сейчас в слоте. Проверьте её перед сохранением.", fmEmpty:"Ведёте катушки в Bambu Handy или Bambu Studio? Импортируйте их из Filament Manager.", noSpoolG:"{g} г без катушки · назначить", pcL:"Цвет прогресса", pcMode:{accent:"Акцентный цвет (по умолчанию)", fixed:"Один цвет", thresholds:"По прогрессу"}, colorL:"Цвет", stepFrom:"Шаг {n}: от %", stepColor:"Шаг {n}: цвет", smooth:"Плавный переход между цветами", acL:"Рамка печатающей катушки", acMode:{accent:"Акцентный цвет (по умолчанию)", filament:"Цвет филамента", custom:"Свой цвет"}, backup:"Резервная копия", bkTitle:"Резервная копия и восстановление", bkHint:"Резервная копия содержит весь склад: катушки, производителей, материалы, шаблоны, а для каждого принтера слоты, печати и месячную статистику. Файл резервной копии также сохраняется каждую ночь в {dir} (хранятся последние 7), и резервные копии Home Assistant тоже содержат склад.", bkDownload:"Скачать резервную копию", bkRestore:"Восстановить из резервной копии", bkFound:"Резервная копия от {date}: {n} катушек, {p} печатей.", bkWarn:"Восстановление заменяет текущий склад. Текущее состояние сначала сохраняется, поэтому можно вернуться.", bkGo:"Восстановить", bkDone:"Восстановлено катушек: {n}. Прежнее состояние сохранено как {file}.", bkBad:"Этот файл не является резервной копией этой интеграции.", markOrdered:"Отметить как заказанное", ordered:"Заказано {d}", kofi:"Поддержать на Ko-fi", overview:"Обзор", stock:"На складе", lastPrint:"Последняя печать", showMore:"Показать больше", showLess:"Показать меньше", lowSpools:"Почти пустые катушки", templates:"Шаблоны", fromTpl:"Из шаблона", saveTpl:"Сохранить как шаблон", tplSaved:"Шаблон сохранён: {name}", tplName:"Название шаблона", tplHint:"Шаблон хранит всё о катушке, кроме цвета: производителя, материал, поверхность, вес нетто, цену и вес пустой катушки. Сохраните его в карточке катушки, а затем выберите в «Добавить катушку → Из шаблона».", noTpl:"Шаблонов пока нет. Откройте катушку и нажмите «Сохранить как шаблон».", byColor:"Цвет", leftPct:"Осталось {p} %", cg:{white:"Белый", grey:"Серый", black:"Чёрный", beige:"Бежевый", brown:"Коричневый", red:"Красный", orange:"Оранжевый", yellow:"Жёлтый", green:"Зелёный", turquoise:"Бирюзовый", blue:"Синий", purple:"Фиолетовый", pink:"Розовый"}, printHint:"Выберите катушку, которая на самом деле напечатала каждую часть, и при необходимости исправьте граммы. Катушки получают граммы обратно или теряют их.", edited:"изменено", stats:"Статистика", allTime:"За всё время", dried:"Просушена", driedToday:"Сегодня", dryDue:"Просушить", daysAgo:"{n} дн. назад", humidity:"Влажность", noData:"Нет печатей за этот период", labels:"Этикетки", labelsT:"Печать этикеток", labelsHint:"Этикетки с QR-кодом для отмеченных катушек. Напечатайте их на листе и разрежьте или по одной на принтере этикеток.", sheet:"Лист A4 (3 × 8)", roll:"Принтер этикеток (по одной)", selAll:"Все", selNone:"Ни одной", third:"Третий цвет", collapse:"Свернуть", fmSimilar:"похожая катушка есть на складе", fmLinkTo:"Связать с имеющейся катушкой", fmAsNew:"добавить как новую катушку", camBtn:"С камеры", camHint:"Держите катушку при дневном свете без вспышки, заполните круг филаментом и нажмите «Снять». Блестящий, silk и прозрачный филамент определяется лишь приблизительно.", camNoLive:"Для камеры в реальном времени нужен HTTPS (например, Nabu Casa). Сделайте фото.", camCapture:"Снять", camPhoto:"Сделать фото", camWhite:"Калибровать по белой бумаге", camReset:"Сбросить калибровку", camWhiteHint:"Наведите круг на белую бумагу при том же освещении и нажмите «Снять» или сделайте фото.", camWhiteDone:"Баланс белого сохранён. Теперь снимите филамент.", camUse:"Использовать этот цвет", printersL:"Принтеры", groupBy:"Группировать по", byMat:"Материал", byBrand:"Производитель", byType:"Производитель + тип", allBrands:"Все производители", noBrand:"Без производителя", fm:"Bambu Filament Manager", fmHint:"Катушки из Filament Manager в Bambu Handy или Bambu Studio. На складе ничего не перезаписывается: существующие катушки сохраняют свой вес. Отметьте, что добавить.", fmNew:"Новые катушки", fmSame:"Вероятно, уже на складе", fmSameHint:"Отметьте, чтобы всё равно добавить как ещё одну катушку. Без отметки она только связывается с вашей катушкой.", fmLinked:"{n} катушек уже импортированы и пропускаются.", fmDiff:"Вес отличается, остаётся ваш", fmDone:"Добавлено {a}, связано {l}.", fmUndo:"Отменить последний импорт", fmUndone:"Удалено {r} катушек, {k} оставлено, так как их уже использовали.", fmNothing:"Нечего импортировать.", label:"QR / NFC", labelHint:"Наклейте этикетку на катушку. Отсканируйте QR-код приложением Home Assistant или запишите метку {id} на NFC-наклейку. После сканирования телефон спросит, в какой слот вставлена катушка.", print:"Печать", copyTag:"Копировать метку", copied:"Скопировано", printer:"Принтер", ams:"AMS и внешняя катушка", low:"Заканчивается", shelf:"Полка катушек", history:"Печати", code:"Код катушки",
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
    all:"Все", slot:"Слот", nothing:"Печатей пока нет.", ext:"Внешняя",
    st:{running:"Печать", pause:"Пауза", prepare:"Подготовка", slicing:"Нарезка", init:"Запуск", finish:"Готово", failed:"Ошибка", idle:"Простой", offline:"Не в сети", unknown:"Неизвестно"},
    left:"осталось", doneAt:"готово в", perJob:"грамм на задание", needs:"ещё потребуется", nozzle:"сопло", bed:"стол", target:"цель", layer:"слой",
    notEnough:"Не хватит: нужно ещё около {g} г", feeds:"подаёт {s}", materials:"Материалы", newMaterial:"+ Новый материал", matName:"Название материала", codeStart:"Начало кода", codeStartHint:"Коды этого материала начинаются с {p}, например {p}-CHE-BL", matsHint:"Встроенные и свои материалы. Нажмите на свой материал, чтобы изменить начало его кода.", removeMat:"Удалить", grp:{basic:"Повседневные", tech:"Инженерные (закрытый принтер)", hot:"Высокотемпературные", support:"Поддержки", own:"Свои", other:"Другое"}, need:{enclosure:"лучше в закрытом принтере", hardened:"закалённое сопло", dry:"высушить перед печатью", hot:"нужен высокотемпературный принтер"}, scheme:"Цветовая схема", schemes:{default:"Home Assistant", bambu:"Bambu тёмная", bambu_light:"Bambu светлая"}, sectionsL:"Разделы", cardTitle:"Заголовок", bySlot:"По слотам · на катушке / ещё нужно",
    codePh:"Код катушки, например A-CHE-BL-2", codeHint:"Введите код с этикетки катушки, чтобы найти её и поставить в слот.", notFound:"Катушки {c} нет на складе.",
    newWithCode:"Добавить новую катушку {c}", toSlot:"В слот", inSlot:"в {s}", allAbove:"Все цвета выше {g}.", spool1:"катушка", spoolsN:"катушек", fromAms:"Загрузить из AMS"},
  es: {title:"Filament Organiser", pausedHint:"Impresión en pausa. El tiempo restante se detiene hasta que se reanude.", failedHint:"La impresión ha fallado. Revisa la impresora.", printSuggest:"Para los gramos sin bobina se propone la bobina que está ahora en la ranura. Revísala antes de guardar.", fmEmpty:"¿Llevas tus bobinas en Bambu Handy o Bambu Studio? Impórtalas desde el Filament Manager.", noSpoolG:"{g} g sin bobina · asignar", pcL:"Color del progreso", pcMode:{accent:"Color de acento (predeterminado)", fixed:"Un color", thresholds:"Según el progreso"}, colorL:"Color", stepFrom:"Tramo {n}: desde %", stepColor:"Tramo {n}: color", smooth:"Transición suave entre colores", acL:"Marco de la bobina que imprime", acMode:{accent:"Color de acento (predeterminado)", filament:"Color del filamento", custom:"Color propio"}, backup:"Copia de seguridad", bkTitle:"Copia de seguridad y restauración", bkHint:"Una copia de seguridad contiene todo el inventario: bobinas, marcas, materiales, plantillas y, para cada impresora, las ranuras, las impresiones y las estadísticas mensuales. Además se guarda cada noche un archivo de copia en {dir} (se conservan los 7 últimos), y las copias de seguridad de Home Assistant también incluyen el inventario.", bkDownload:"Descargar copia de seguridad", bkRestore:"Restaurar desde una copia", bkFound:"Copia del {date}: {n} bobinas, {p} impresiones.", bkWarn:"Restaurar sustituye el inventario actual. Antes se guarda el estado actual, así que puedes volver atrás.", bkGo:"Restaurar", bkDone:"{n} bobinas restauradas. El estado anterior se guardó como {file}.", bkBad:"Este archivo no es una copia de seguridad de esta integración.", markOrdered:"Marcar como pedido", ordered:"Pedido el {d}", kofi:"Apoyar en Ko-fi", overview:"Resumen", stock:"En stock", lastPrint:"Última impresión", showMore:"Mostrar más", showLess:"Mostrar menos", lowSpools:"Bobinas casi vacías", templates:"Plantillas", fromTpl:"Desde plantilla", saveTpl:"Guardar como plantilla", tplSaved:"Plantilla guardada: {name}", tplName:"Nombre de la plantilla", tplHint:"Una plantilla guarda todo de una bobina excepto el color: marca, material, acabado, peso neto, precio y peso de la bobina vacía. Guárdala en los detalles de la bobina y elígela luego en Añadir bobina → Desde plantilla.", noTpl:"Aún no hay plantillas. Abre una bobina y toca Guardar como plantilla.", byColor:"Color", leftPct:"Quedan {p} %", cg:{white:"Blanco", grey:"Gris", black:"Negro", beige:"Beige", brown:"Marrón", red:"Rojo", orange:"Naranja", yellow:"Amarillo", green:"Verde", turquoise:"Turquesa", blue:"Azul", purple:"Morado", pink:"Rosa"}, printHint:"Elija la bobina que realmente imprimió cada parte y corrija los gramos si hace falta. Las bobinas recuperan sus gramos o los pierden.", edited:"editada", stats:"Estadísticas", allTime:"Todo el periodo", dried:"Secada", driedToday:"Hoy", dryDue:"Secar", daysAgo:"hace {n} días", humidity:"Humedad", noData:"No hay impresiones en este periodo", labels:"Etiquetas", labelsT:"Imprimir etiquetas", labelsHint:"Etiquetas con código QR para las bobinas marcadas. Imprímelas en una hoja y recórtalas, o de una en una en una impresora de etiquetas.", sheet:"Hoja A4 (3 × 8)", roll:"Impresora de etiquetas (una por etiqueta)", selAll:"Todas", selNone:"Ninguna", third:"Tercer color", collapse:"Contraer", fmSimilar:"hay una bobina parecida en stock", fmLinkTo:"Vincular con una bobina existente", fmAsNew:"añadir como bobina nueva", camBtn:"Con la cámara", camHint:"Sostén la bobina con luz natural y sin flash, llena el círculo con filamento y toca Capturar. El filamento brillante, silk o transparente solo es aproximado.", camNoLive:"La cámara en directo necesita HTTPS (por ejemplo Nabu Casa). Haz una foto en su lugar.", camCapture:"Capturar", camPhoto:"Hacer una foto", camWhite:"Calibrar con papel blanco", camReset:"Borrar calibración", camWhiteHint:"Apunta el círculo a un papel blanco con la misma luz y toca Capturar o haz una foto.", camWhiteDone:"Balance de blancos guardado. Ahora captura el filamento.", camUse:"Usar este color", printersL:"Impresoras", groupBy:"Agrupar por", byMat:"Material", byBrand:"Marca", byType:"Marca + tipo", allBrands:"Todas las marcas", noBrand:"Sin marca", fm:"Bambu Filament Manager", fmHint:"Bobinas del Filament Manager de Bambu Handy o Bambu Studio. No se sobrescribe nada en su stock: las bobinas existentes conservan sus gramos. Marque lo que se debe añadir.", fmNew:"Bobinas nuevas", fmSame:"Probablemente ya en stock", fmSameHint:"Márquela para añadirla igualmente como otra bobina. Sin marcar, solo se vincula a su bobina.", fmLinked:"{n} bobinas ya se importaron y se omiten.", fmDiff:"Los gramos difieren, se conservan los suyos", fmDone:"Añadidas {a}, vinculadas {l}.", fmUndo:"Deshacer la última importación", fmUndone:"Quitadas {r} bobinas, {k} se mantienen porque se usaron mientras tanto.", fmNothing:"Nada nuevo que importar.", label:"QR / NFC", labelHint:"Pegue la etiqueta en la bobina. Escanee el código QR con la app de Home Assistant o grabe la etiqueta {id} en una pegatina NFC. Tras escanear, el teléfono le pregunta en qué ranura puso la bobina.", print:"Imprimir", copyTag:"Copiar etiqueta", copied:"Copiado", printer:"Impresora", ams:"AMS y bobina externa", low:"Se acaba", shelf:"Estante de bobinas", history:"Impresiones", code:"Código de bobina",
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
    all:"Todas", slot:"Ranura", nothing:"Todavía no hay impresiones.", ext:"Externa",
    st:{running:"Imprimiendo", pause:"En pausa", prepare:"Preparando", slicing:"Laminando", init:"Iniciando", finish:"Terminada", failed:"Fallida", idle:"Inactiva", offline:"Sin conexión", unknown:"Desconocido"},
    left:"restante", doneAt:"lista a las", perJob:"gramos para el trabajo", needs:"aún necesita", nozzle:"boquilla", bed:"cama", target:"objetivo", layer:"capa",
    notEnough:"No alcanza: faltan unos {g} g", feeds:"alimenta {s}", materials:"Materiales", newMaterial:"+ Material nuevo", matName:"Nombre del material", codeStart:"Inicio del código", codeStartHint:"Los códigos de este material empiezan por {p}, p. ej. {p}-NEG-BL", matsHint:"Materiales integrados y materiales propios. Pulsa un material propio para cambiar el inicio de su código.", removeMat:"Eliminar", grp:{basic:"Habituales", tech:"Técnicos (impresora cerrada)", hot:"Alta temperatura", support:"Soporte", own:"Propios", other:"Otro"}, need:{enclosure:"mejor en impresora cerrada", hardened:"boquilla endurecida", dry:"secar antes de imprimir", hot:"necesita una impresora de alta temperatura"}, scheme:"Esquema de colores", schemes:{default:"Home Assistant", bambu:"Bambu oscuro", bambu_light:"Bambu claro"}, sectionsL:"Secciones", cardTitle:"Título", bySlot:"Por ranura · en la bobina / aún necesario",
    codePh:"Código de bobina, p. ej. A-NEG-BL-2", codeHint:"Escribe el código de la etiqueta para encontrar la bobina y ponerla en una ranura.", notFound:"La bobina {c} no está en el inventario.",
    newWithCode:"Añadir bobina nueva {c}", toSlot:"A la ranura", inSlot:"en {s}", allAbove:"Todos los colores están por encima de {g}.", spool1:"bobina", spoolsN:"bobinas", fromAms:"Cargar desde el AMS"},
  zh: {title:"Filament Organiser", pausedHint:"打印已暂停。恢复前剩余时间不会减少。", failedHint:"打印失败。请检查打印机。", printSuggest:"没有料盘的克数会建议使用当前槽位中的料盘。保存前请检查。", fmEmpty:"你在 Bambu Handy 或 Bambu Studio 中管理料盘吗？可从 Filament Manager 导入。", noSpoolG:"{g} g 无料盘 · 分配", pcL:"进度颜色", pcMode:{accent:"强调色（默认）", fixed:"单一颜色", thresholds:"按进度"}, colorL:"颜色", stepFrom:"第 {n} 段：从 %", stepColor:"第 {n} 段：颜色", smooth:"颜色之间平滑过渡", acL:"正在打印的料盘边框", acMode:{accent:"强调色（默认）", filament:"耗材颜色", custom:"自定义颜色"}, backup:"备份", bkTitle:"备份与恢复", bkHint:"备份包含整个库存：料盘、品牌、材料、模板，以及每台打印机的槽位、打印记录和月度统计。每天夜里还会在 {dir} 保存一个备份文件（保留最近 7 个），Home Assistant 的备份也包含库存。", bkDownload:"下载备份", bkRestore:"从备份恢复", bkFound:"{date} 的备份：{n} 个料盘，{p} 次打印。", bkWarn:"恢复会替换当前库存。当前状态会先保存，因此可以回退。", bkGo:"恢复", bkDone:"已恢复 {n} 个料盘。之前的状态已保存为 {file}。", bkBad:"此文件不是本集成的备份。", markOrdered:"标记为已订购", ordered:"已订购 {d}", kofi:"在 Ko-fi 上支持", overview:"概览", stock:"库存", lastPrint:"上次打印", showMore:"显示更多", showLess:"收起", lowSpools:"即将用完的料盘", templates:"模板", fromTpl:"从模板", saveTpl:"保存为模板", tplSaved:"模板已保存：{name}", tplName:"模板名称", tplHint:"模板保存料盘除颜色外的所有信息：品牌、材料、表面、净重、价格和空盘重量。在料盘详情中保存模板，然后在“添加料盘 → 从模板”中选择。", noTpl:"还没有模板。打开一个料盘并点击“保存为模板”。", byColor:"颜色", leftPct:"剩余 {p} %", cg:{white:"白色", grey:"灰色", black:"黑色", beige:"米色", brown:"棕色", red:"红色", orange:"橙色", yellow:"黄色", green:"绿色", turquoise:"青色", blue:"蓝色", purple:"紫色", pink:"粉色"}, printHint:"为每个部分选择实际打印它的料盘，如有需要可更正克数。料盘会退回或扣除相应的克数。", edited:"已编辑", stats:"统计", allTime:"全部时间", dried:"烘干日期", driedToday:"今天", dryDue:"需烘干", daysAgo:"{n} 天前", humidity:"湿度", noData:"此期间没有打印", labels:"标签", labelsT:"打印标签", labelsHint:"为勾选的料盘生成带二维码的标签。可打印在一张纸上再剪开，或用标签打印机逐张打印。", sheet:"A4 纸（3 × 8）", roll:"标签打印机（逐张）", selAll:"全部", selNone:"全不选", third:"第三种颜色", collapse:"收起", fmSimilar:"库存中有类似料盘", fmLinkTo:"关联到现有料盘", fmAsNew:"作为新料盘添加", camBtn:"用相机识别", camHint:"在自然光下（不开闪光灯）拿着料盘，让耗材填满圆圈，然后点“拍摄”。亮面、丝绸和透明耗材只能得到近似颜色。", camNoLive:"实时相机需要 HTTPS（例如 Nabu Casa）。可以改为拍照。", camCapture:"拍摄", camPhoto:"拍照", camWhite:"用白纸校准", camReset:"清除校准", camWhiteHint:"在相同光线下把圆圈对准白纸，点“拍摄”或拍照。", camWhiteDone:"白平衡已保存。现在拍摄耗材。", camUse:"使用此颜色", printersL:"打印机", groupBy:"分组方式", byMat:"材料", byBrand:"品牌", byType:"品牌 + 类型", allBrands:"所有品牌", noBrand:"无品牌", fm:"Bambu 耗材管理器", fmHint:"来自 Bambu Handy 或 Bambu Studio 耗材管理器的料盘。不会覆盖您库存中的任何内容：已有料盘保留原有重量。勾选要添加的料盘。", fmNew:"新料盘", fmSame:"可能已在库存中", fmSameHint:"勾选则仍作为另一个料盘添加。不勾选则只与您的料盘关联。", fmLinked:"{n} 个料盘之前已导入，将跳过。", fmDiff:"重量不同，保留您的重量", fmDone:"已添加 {a}，已关联 {l}。", fmUndo:"撤销上次导入", fmUndone:"已删除 {r} 个料盘，{k} 个因期间已使用而保留。", fmNothing:"没有新的可导入内容。", label:"二维码 / NFC", labelHint:"把标签贴在料盘上。用 Home Assistant 应用扫描二维码，或把标签 {id} 写入 NFC 贴纸。扫描后手机会询问料盘放进了哪个槽位。", print:"打印", copyTag:"复制标签", copied:"已复制", printer:"打印机", ams:"AMS 和外挂料盘", low:"即将用完", shelf:"料盘架", history:"打印记录", code:"料盘代码",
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
    all:"全部", slot:"槽位", nothing:"还没有打印记录。", ext:"外挂",
    st:{running:"打印中", pause:"已暂停", prepare:"准备中", slicing:"切片中", init:"启动中", finish:"已完成", failed:"失败", idle:"空闲", offline:"离线", unknown:"未知"},
    left:"剩余", doneAt:"完成于", perJob:"本任务克数", needs:"还需要", nozzle:"喷嘴", bed:"热床", target:"目标", layer:"层",
    notEnough:"不够：约缺 {g} g", feeds:"供料 {s}", materials:"材料", newMaterial:"+ 新材料", matName:"材料名称", codeStart:"代码开头", codeStartHint:"此材料的代码以 {p} 开头，例如 {p}-BLA-BL", matsHint:"内置材料和自定义材料。点击自定义材料可修改其代码开头。", removeMat:"移除", grp:{basic:"常用", tech:"工程材料（封闭式打印机）", hot:"高温", support:"支撑", own:"自定义", other:"其他"}, need:{enclosure:"最好使用封闭式打印机", hardened:"需要硬化钢喷嘴", dry:"打印前需烘干", hot:"需要高温打印机"}, scheme:"配色方案", schemes:{default:"Home Assistant", bambu:"Bambu 深色", bambu_light:"Bambu 浅色"}, sectionsL:"板块", cardTitle:"标题", bySlot:"按槽位 · 料盘剩余 / 还需要",
    codePh:"料盘代码，例如 A-BLA-BL-2", codeHint:"输入料盘标签上的代码，即可找到料盘并放入槽位。", notFound:"库存中没有料盘 {c}。",
    newWithCode:"添加新料盘 {c}", toSlot:"放入槽位", inSlot:"在 {s}", allAbove:"所有颜色都高于 {g}。", spool1:"个料盘", spoolsN:"个料盘", fromAms:"从 AMS 读取"},
  ja: {title:"Filament Organiser", pausedHint:"印刷は一時停止中です。再開するまで残り時間は進みません。", failedHint:"印刷に失敗しました。プリンターを確認してください。", printSuggest:"スプールのないグラム数には、いまスロットにあるスプールを提案しています。保存前に確認してください。", fmEmpty:"Bambu Handy や Bambu Studio でスプールを管理していますか？Filament Manager からインポートできます。", noSpoolG:"{g} g スプールなし · 割り当て", pcL:"進捗の色", pcMode:{accent:"アクセントカラー（既定）", fixed:"1 色", thresholds:"進捗に応じて"}, colorL:"色", stepFrom:"段階 {n}：開始 %", stepColor:"段階 {n}：色", smooth:"色の間をなめらかに変化", acL:"印刷中スプールの枠", acMode:{accent:"アクセントカラー（既定）", filament:"フィラメントの色", custom:"任意の色"}, backup:"バックアップ", bkTitle:"バックアップと復元", bkHint:"バックアップには在庫全体が含まれます：スプール、メーカー、材料、テンプレート、各プリンターのスロット、印刷履歴、月別統計。毎晩 {dir} にもバックアップファイルが保存され（最新 7 件を保持）、Home Assistant のバックアップにも在庫が含まれます。", bkDownload:"バックアップをダウンロード", bkRestore:"バックアップから復元", bkFound:"{date} のバックアップ：スプール {n} 個、印刷 {p} 回。", bkWarn:"復元すると現在の在庫が置き換えられます。現在の状態は先に保存されるので、元に戻せます。", bkGo:"復元", bkDone:"スプール {n} 個を復元しました。以前の状態は {file} として保存されています。", bkBad:"このファイルはこの統合のバックアップではありません。", markOrdered:"注文済みにする", ordered:"注文済み {d}", kofi:"Ko-fi で応援する", overview:"概要", stock:"在庫", lastPrint:"前回の印刷", showMore:"もっと見る", showLess:"閉じる", lowSpools:"残りわずかのスプール", templates:"テンプレート", fromTpl:"テンプレートから", saveTpl:"テンプレートとして保存", tplSaved:"テンプレートを保存しました: {name}", tplName:"テンプレート名", tplHint:"テンプレートは色以外のスプールの情報（ブランド、素材、仕上げ、正味重量、価格、空スプールの重さ）を記憶します。スプールの詳細で保存し、「スプールを追加 → テンプレートから」で選びます。", noTpl:"テンプレートはまだありません。スプールを開いて「テンプレートとして保存」をタップしてください。", byColor:"色", leftPct:"残り {p} %", cg:{white:"白", grey:"グレー", black:"黒", beige:"ベージュ", brown:"茶色", red:"赤", orange:"オレンジ", yellow:"黄", green:"緑", turquoise:"ターコイズ", blue:"青", purple:"紫", pink:"ピンク"}, printHint:"各パーツを実際に印刷したスプールを選び、必要ならグラム数を修正してください。スプールのグラム数は戻されるか差し引かれます。", edited:"編集済み", stats:"統計", allTime:"全期間", dried:"乾燥日", driedToday:"今日", dryDue:"乾燥が必要", daysAgo:"{n} 日前", humidity:"湿度", noData:"この期間の印刷はありません", labels:"ラベル", labelsT:"ラベルを印刷", labelsHint:"チェックしたスプールの QR コード付きラベルです。用紙に印刷して切り分けるか、ラベルプリンターで 1 枚ずつ印刷します。", sheet:"A4 用紙（3 × 8）", roll:"ラベルプリンター（1 枚ずつ）", selAll:"すべて", selNone:"なし", third:"3番目の色", collapse:"折りたたむ", fmSimilar:"似たスプールが在庫にあります", fmLinkTo:"既存のスプールと関連付け", fmAsNew:"新しいスプールとして追加", camBtn:"カメラで取得", camHint:"フラッシュなしの自然光でスプールを持ち、円をフィラメントで埋めて「撮影」をタップします。光沢・シルク・透明のフィラメントは近い色になります。", camNoLive:"ライブカメラには HTTPS（Nabu Casa など）が必要です。代わりに写真を撮ってください。", camCapture:"撮影", camPhoto:"写真を撮る", camWhite:"白い紙で補正", camReset:"補正をリセット", camWhiteHint:"同じ光の下で円を白い紙に向け、「撮影」をタップするか写真を撮ってください。", camWhiteDone:"ホワイトバランスを保存しました。次にフィラメントを撮影してください。", camUse:"この色を使う", printersL:"プリンター", groupBy:"グループ化", byMat:"素材", byBrand:"ブランド", byType:"ブランド + 種類", allBrands:"すべてのブランド", noBrand:"ブランドなし", fm:"Bambu フィラメントマネージャー", fmHint:"Bambu Handy または Bambu Studio のフィラメントマネージャーのスプールです。在庫は上書きされず、既存のスプールは重さをそのまま保ちます。追加するものにチェックを入れてください。", fmNew:"新しいスプール", fmSame:"すでに在庫にある可能性", fmSameHint:"チェックすると別のスプールとして追加します。チェックなしの場合は、お使いのスプールとリンクするだけです。", fmLinked:"{n} 個のスプールは以前にインポート済みのためスキップします。", fmDiff:"重さが違います。お使いの重さを保持します", fmDone:"追加 {a}、リンク {l}。", fmUndo:"前回のインポートを元に戻す", fmUndone:"{r} 個のスプールを削除し、{k} 個はその間に使われたため残しました。", fmNothing:"新しくインポートするものはありません。", label:"QR / NFC", labelHint:"ラベルをスプールに貼ってください。Home Assistant アプリで QR コードを読み取るか、タグ {id} を NFC シールに書き込みます。読み取り後、スプールを入れたスロットをスマホが尋ねます。", print:"印刷", copyTag:"タグをコピー", copied:"コピーしました", printer:"プリンター", ams:"AMS と外部スプール", low:"残りわずか", shelf:"スプール棚", history:"印刷履歴", code:"スプールコード",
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
    all:"すべて", slot:"スロット", nothing:"まだ印刷がありません。", ext:"外部",
    st:{running:"印刷中", pause:"一時停止", prepare:"準備中", slicing:"スライス中", init:"開始中", finish:"完了", failed:"失敗", idle:"待機中", offline:"オフライン", unknown:"不明"},
    left:"残り", doneAt:"完了予定", perJob:"このジョブのグラム数", needs:"あと必要", nozzle:"ノズル", bed:"ベッド", target:"目標", layer:"レイヤー",
    notEnough:"足りません：約 {g} g 不足", feeds:"{s} に供給", materials:"素材", newMaterial:"+ 新しい素材", matName:"素材名", codeStart:"コードの頭文字", codeStartHint:"この素材のコードは {p} で始まります。例：{p}-BLA-BL", matsHint:"内蔵の素材と独自の素材。独自の素材をクリックするとコードの頭文字を変更できます。", removeMat:"削除", grp:{basic:"一般", tech:"エンジニアリング（密閉型プリンター）", hot:"高温", support:"サポート", own:"独自", other:"その他"}, need:{enclosure:"密閉型プリンター推奨", hardened:"硬化ノズルが必要", dry:"印刷前に乾燥", hot:"高温対応プリンターが必要"}, scheme:"配色", schemes:{default:"Home Assistant", bambu:"Bambu ダーク", bambu_light:"Bambu ライト"}, sectionsL:"セクション", cardTitle:"タイトル", bySlot:"スロット別 · スプール残量 / あと必要",
    codePh:"スプールコード、例：A-BLA-BL-2", codeHint:"スプールのラベルのコードを入力すると、スプールを見つけてスロットに入れられます。", notFound:"スプール {c} は在庫にありません。",
    newWithCode:"新しいスプール {c} を追加", toSlot:"スロットへ", inSlot:"{s} 内", allAbove:"すべての色が {g} を上回っています。", spool1:"スプール", spoolsN:"スプール", fromAms:"AMS から読み込む"},
  it: {title:"Filament Organiser", pausedHint:"Stampa in pausa. Il tempo rimanente si ferma finché non riprende.", failedHint:"Stampa fallita. Controlla la stampante.", printSuggest:"Per i grammi senza bobina è proposta la bobina che ora è nello slot. Controllala prima di salvare.", fmEmpty:"Gestisci le bobine in Bambu Handy o Bambu Studio? Importale dal Filament Manager.", noSpoolG:"{g} g senza bobina · assegna", pcL:"Colore dell'avanzamento", pcMode:{accent:"Colore di accento (predefinito)", fixed:"Un colore", thresholds:"In base all'avanzamento"}, colorL:"Colore", stepFrom:"Soglia {n}: da %", stepColor:"Soglia {n}: colore", smooth:"Passaggio graduale tra i colori", acL:"Cornice della bobina in stampa", acMode:{accent:"Colore di accento (predefinito)", filament:"Colore del filamento", custom:"Colore personalizzato"}, backup:"Backup", bkTitle:"Backup e ripristino", bkHint:"Un backup contiene tutto il magazzino: bobine, marche, materiali, modelli e, per ogni stampante, slot, stampe e statistiche mensili. Ogni notte viene salvato anche un file di backup in {dir} (si tengono gli ultimi 7), e anche i backup di Home Assistant includono il magazzino.", bkDownload:"Scarica backup", bkRestore:"Ripristina da un backup", bkFound:"Backup del {date}: {n} bobine, {p} stampe.", bkWarn:"Il ripristino sostituisce il magazzino attuale. Lo stato attuale viene salvato prima, quindi puoi tornare indietro.", bkGo:"Ripristina", bkDone:"{n} bobine ripristinate. Lo stato precedente è stato salvato come {file}.", bkBad:"Questo file non è un backup di questa integrazione.", markOrdered:"Segna come ordinato", ordered:"Ordinato il {d}", kofi:"Sostieni su Ko-fi", overview:"Panoramica", stock:"In magazzino", lastPrint:"Ultima stampa", showMore:"Mostra di più", showLess:"Mostra meno", lowSpools:"Bobine quasi vuote", templates:"Modelli", fromTpl:"Da modello", saveTpl:"Salva come modello", tplSaved:"Modello salvato: {name}", tplName:"Nome del modello", tplHint:"Un modello ricorda tutto di una bobina tranne il colore: marca, materiale, finitura, peso netto, prezzo e peso della bobina vuota. Salvalo nei dettagli della bobina, poi sceglilo in Aggiungi bobina → Da modello.", noTpl:"Ancora nessun modello. Apri una bobina e tocca Salva come modello.", byColor:"Colore", leftPct:"Restano {p} %", cg:{white:"Bianco", grey:"Grigio", black:"Nero", beige:"Beige", brown:"Marrone", red:"Rosso", orange:"Arancione", yellow:"Giallo", green:"Verde", turquoise:"Turchese", blue:"Blu", purple:"Viola", pink:"Rosa"}, printHint:"Scegli la bobina che ha davvero stampato ogni parte e correggi i grammi se serve. Le bobine riavranno i grammi o li perderanno.", edited:"modificata", stats:"Statistiche", allTime:"Tutto il periodo", dried:"Essiccata", driedToday:"Oggi", dryDue:"Da essiccare", daysAgo:"{n} giorni fa", humidity:"Umidità", noData:"Nessuna stampa in questo periodo", labels:"Etichette", labelsT:"Stampa etichette", labelsHint:"Etichette con codice QR per le bobine selezionate. Stampale su un foglio e ritagliale, oppure una alla volta su una stampante di etichette.", sheet:"Foglio A4 (3 × 8)", roll:"Stampante di etichette (una per etichetta)", selAll:"Tutte", selNone:"Nessuna", third:"Terzo colore", collapse:"Comprimi", fmSimilar:"in magazzino c'è una bobina simile", fmLinkTo:"Collega a una bobina esistente", fmAsNew:"aggiungi come nuova bobina", camBtn:"Dalla fotocamera", camHint:"Tieni la bobina alla luce del giorno senza flash, riempi il cerchio di filamento e tocca Scatta. Il filamento lucido, silk o trasparente è solo approssimativo.", camNoLive:"La fotocamera dal vivo richiede HTTPS (ad esempio Nabu Casa). Scatta invece una foto.", camCapture:"Scatta", camPhoto:"Fai una foto", camWhite:"Calibra su carta bianca", camReset:"Azzera la calibrazione", camWhiteHint:"Punta il cerchio su un foglio bianco con la stessa luce e tocca Scatta o fai una foto.", camWhiteDone:"Bilanciamento del bianco salvato. Ora inquadra il filamento.", camUse:"Usa questo colore", printersL:"Stampanti",
    groupBy:"Raggruppa per", byMat:"Materiale", byBrand:"Marca", byType:"Marca + tipo", allBrands:"Tutte le marche", noBrand:"Senza marca", fm:"Bambu Filament Manager", fmHint:"Bobine dal Filament Manager in Bambu Handy o Bambu Studio. Nulla nel tuo magazzino viene sovrascritto: le bobine che hai già mantengono il loro peso. Seleziona cosa aggiungere.", fmNew:"Bobine nuove", fmSame:"Probabilmente già in magazzino", fmSameHint:"Selezionala per aggiungerla comunque come un'altra bobina. Se non è selezionata, viene solo collegata alla tua bobina.", fmLinked:"{n} bobine sono state importate in precedenza e vengono saltate.", fmDiff:"I pesi differiscono, resta il tuo peso",
    fmDone:"Aggiunte {a}, collegate {l}.", fmUndo:"Annulla l'ultima importazione", fmUndone:"Rimosse {r} bobine, {k} mantenute perché usate nel frattempo.", fmNothing:"Niente di nuovo da importare.", label:"QR / NFC", labelHint:"Attacca l'etichetta sulla bobina. Scansiona il codice QR con l'app Home Assistant, oppure scrivi il tag {id} su un adesivo NFC. Dopo la scansione, il telefono chiede in quale slot è andata la bobina.", print:"Stampa", copyTag:"Copia tag", copied:"Copiato", printer:"Stampante", ams:"AMS e bobina esterna", low:"In esaurimento", shelf:"Scaffale bobine", history:"Stampe", code:"Codice bobina", add:"Aggiungi bobina",
    edit:"Modifica", weigh:"Pesa", save:"Salva", cancel:"Annulla", del:"Elimina", archive:"Archivia", close:"Chiudi", search:"Cerca colore, marca, codice…", none:"— nessuna bobina —", reports:"Nell'AMS", unknown:"L'AMS segnala {t}, ma lo slot non ha una bobina del magazzino.", changed:"L'AMS segnala un colore diverso da {n}. La bobina è stata cambiata?", isIt:"È {n}?", addAms:"Nuova bobina dall'AMS", empty:"Vuota", showEmpty:"vuote", gross:"Peso sulla bilancia (g)", tare:"Bobina vuota (g)", remember:"Ricorda per la marca", result:"Rimanente", revert:"Annulla", reverted:"annullata", unassigned:"senza slot", printing:"in stampa", spools:"bobine", value:"valore",
    noSpools:"Ancora nessuna bobina. Aggiungi la prima.", confirmDel:"Eliminare definitivamente questa bobina?", estimate:"stima", scaleHint:"Metti la bobina sulla bilancia e scrivi il peso. Il filamento rimasto viene calcolato dal peso della bobina vuota.", byScale:"Dal peso restano {r} ({g} − {t} bobina vuota)", cost:"costo di stampa", lastCost:"costo dell'ultima stampa", costMat:"filamento", costEnergy:"energia", measured:"misurata", guessed:"bobina senza prezzo, usata la media", brands:"Marche", newBrand:"+ Nuova marca…", brandName:"Nome della marca", abbr:"Abbreviazione nel codice", abbrHint:"Aggiunta al codice della bobina, ad es. A-BLA-{a}.",
    brandsHint:"Tocca una marca per cambiarne l'abbreviazione o il peso della bobina vuota, oppure scrivi una nuova marca.", exportCsv:"Esporta CSV", importCsv:"Importa CSV", importTitle:"Importa bobine da CSV", importHint:"Un file CSV con una riga di intestazione: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Un file da Esporta CSV va bene così com'è. Le celle vuote lasciano il valore invariato.", importFound:"{n} bobine nel file: {a} nuove, {u} già in magazzino.", updateExisting:"Aggiorna le bobine già in magazzino", doImport:"Importa", importDone:"Aggiunte {a}, aggiornate {u}, saltate {s}.",
    importRow:"Riga {r}: {e}", importNone:"Nessuna bobina trovata nel file.", month:"Questo mese", printsN:"stampe", tareSrc:{spool:"pesata per questa bobina", brand:"pesata per la marca", web:"valore noto per la marca (±10 g)", generic:"stima generica"}, all:"Tutte", slot:"Slot", nothing:"Ancora nessuna stampa.", ext:"Esterna", st:{running:"In stampa", pause:"In pausa", prepare:"In preparazione", slicing:"Slicing", init:"Avvio", finish:"Completata", failed:"Fallita", idle:"Inattiva", offline:"Offline", unknown:"Sconosciuto"}, left:"rimanenti", doneAt:"fine alle", perJob:"grammi per il lavoro", needs:"ancora necessari", nozzle:"ugello",
    bed:"piatto", target:"obiettivo", layer:"strato", notEnough:"Non basta: mancano circa {g} g", feeds:"alimenta {s}", materials:"Materiali", newMaterial:"+ Nuovo materiale", matName:"Nome del materiale", codeStart:"Inizio del codice", codeStartHint:"I codici di questo materiale iniziano con {p}, ad es. {p}-BLA-BL", matsHint:"Materiali integrati e materiali tuoi. Fai clic su un tuo materiale per cambiare l'inizio del suo codice.", removeMat:"Rimuovi", grp:{basic:"Uso quotidiano", tech:"Tecnici (stampante chiusa)", hot:"Alta temperatura", support:"Supporto", own:"Tuoi", other:"Altro"}, need:{enclosure:"meglio in una stampante chiusa", hardened:"ugello temprato", dry:"essiccare prima di stampare", hot:"serve una stampante ad alta temperatura"},
    scheme:"Schema colori", schemes:{default:"Home Assistant", bambu:"Bambu scuro", bambu_light:"Bambu chiaro"}, sectionsL:"Sezioni", cardTitle:"Titolo", bySlot:"Per slot · sulla bobina / ancora necessari", codePh:"Codice bobina, ad es. A-BLA-BL-2", codeHint:"Scrivi il codice dall'etichetta della bobina per trovarla e metterla in uno slot.", notFound:"La bobina {c} non è in magazzino.", newWithCode:"Aggiungi nuova bobina {c}", toSlot:"Nello slot", inSlot:"in {s}", allAbove:"Tutti i colori sono sopra {g}.", spool1:"bobina", spoolsN:"bobine", fromAms:"Carica dall'AMS"},
  ro: {title:"Filament Organiser", pausedHint:"Imprimare în pauză. Timpul rămas stă până la reluare.", failedHint:"Imprimarea a eșuat. Verificați imprimanta.", printSuggest:"Pentru gramele fără bobină este propusă bobina aflată acum în slot. Verificați-o înainte de salvare.", fmEmpty:"Țineți bobinele în Bambu Handy sau Bambu Studio? Importați-le din Filament Manager.", noSpoolG:"{g} g fără bobină · atribuie", pcL:"Culoarea progresului", pcMode:{accent:"Culoare de accent (implicită)", fixed:"O singură culoare", thresholds:"După progres"}, colorL:"Culoare", stepFrom:"Pragul {n}: de la %", stepColor:"Pragul {n}: culoare", smooth:"Trecere lină între culori", acL:"Chenarul bobinei care printează", acMode:{accent:"Culoare de accent (implicită)", filament:"Culoarea filamentului", custom:"Culoare proprie"}, backup:"Copie de rezervă", bkTitle:"Copie de rezervă și restaurare", bkHint:"O copie de rezervă conține tot stocul: bobine, mărci, materiale, șabloane și, pentru fiecare imprimantă, sloturile, printările și statisticile lunare. În fiecare noapte se salvează și un fișier de rezervă în {dir} (se păstrează ultimele 7), iar copiile de rezervă Home Assistant includ și ele stocul.", bkDownload:"Descarcă copia de rezervă", bkRestore:"Restaurează dintr-o copie", bkFound:"Copie din {date}: {n} bobine, {p} printări.", bkWarn:"Restaurarea înlocuiește stocul actual. Starea actuală este salvată mai întâi, deci poți reveni.", bkGo:"Restaurează", bkDone:"Au fost restaurate {n} bobine. Starea anterioară a fost salvată ca {file}.", bkBad:"Acest fișier nu este o copie de rezervă a acestei integrări.", markOrdered:"Marchează ca comandat", ordered:"Comandat {d}", kofi:"Susține pe Ko-fi", overview:"Prezentare", stock:"În stoc", lastPrint:"Ultima imprimare", showMore:"Arată mai mult", showLess:"Arată mai puțin", lowSpools:"Bobine aproape goale", templates:"Șabloane", fromTpl:"Din șablon", saveTpl:"Salvează ca șablon", tplSaved:"Șablon salvat: {name}", tplName:"Numele șablonului", tplHint:"Un șablon păstrează tot ce ține de o bobină în afară de culoare: marcă, material, finisaj, greutate netă, preț și greutatea bobinei goale. Salvați-l în detaliile bobinei, apoi alegeți-l în Adaugă bobină → Din șablon.", noTpl:"Încă nu există șabloane. Deschideți o bobină și atingeți Salvează ca șablon.", byColor:"Culoare", leftPct:"Rămân {p} %", cg:{white:"Alb", grey:"Gri", black:"Negru", beige:"Bej", brown:"Maro", red:"Roșu", orange:"Portocaliu", yellow:"Galben", green:"Verde", turquoise:"Turcoaz", blue:"Albastru", purple:"Mov", pink:"Roz"}, printHint:"Alegeți bobina care a imprimat cu adevărat fiecare parte și corectați gramele dacă e nevoie. Bobinele primesc gramele înapoi sau le pierd.", edited:"editată", stats:"Statistici", allTime:"Toată perioada", dried:"Uscată", driedToday:"Azi", dryDue:"De uscat", daysAgo:"acum {n} zile", humidity:"Umiditate", noData:"Nicio imprimare în această perioadă", labels:"Etichete", labelsT:"Tipărește etichete", labelsHint:"Etichete cu cod QR pentru bobinele bifate. Tipăriți-le pe o foaie și decupați-le sau pe rând la o imprimantă de etichete.", sheet:"Foaie A4 (3 × 8)", roll:"Imprimantă de etichete (câte una)", selAll:"Toate", selNone:"Niciuna", third:"A treia culoare", collapse:"Restrânge", fmSimilar:"o bobină asemănătoare este în stoc", fmLinkTo:"Leagă de o bobină existentă", fmAsNew:"adaugă ca bobină nouă", camBtn:"Din cameră", camHint:"Țineți bobina la lumina zilei fără bliț, umpleți cercul cu filament și atingeți Captură. Filamentul lucios, silk sau transparent este doar aproximativ.", camNoLive:"Camera live are nevoie de HTTPS (de exemplu Nabu Casa). Faceți în schimb o fotografie.", camCapture:"Captură", camPhoto:"Faceți o fotografie", camWhite:"Calibrare pe hârtie albă", camReset:"Resetați calibrarea", camWhiteHint:"Îndreptați cercul spre o hârtie albă în aceeași lumină și atingeți Captură sau faceți o fotografie.", camWhiteDone:"Balansul de alb a fost salvat. Acum capturați filamentul.", camUse:"Folosește această culoare", printersL:"Imprimante", groupBy:"Grupează după",
    byMat:"Material", byBrand:"Marcă", byType:"Marcă + tip", allBrands:"Toate mărcile", noBrand:"Fără marcă", fm:"Bambu Filament Manager", fmHint:"Bobine din Filament Manager din Bambu Handy sau Bambu Studio. Nimic din stocul dvs. nu este suprascris: bobinele pe care le aveți deja își păstrează greutatea. Bifați ce trebuie adăugat.", fmNew:"Bobine noi", fmSame:"Probabil deja în stoc", fmSameHint:"Bifați pentru a o adăuga oricum ca altă bobină. Nebifată, este doar legată de bobina dvs.", fmLinked:"{n} bobine au fost importate anterior și sunt sărite.", fmDiff:"Greutățile diferă, se păstrează greutatea dvs.", fmDone:"Adăugate {a}, legate {l}.",
    fmUndo:"Anulează ultimul import", fmUndone:"Eliminate {r} bobine, {k} păstrate pentru că au fost folosite între timp.", fmNothing:"Nimic nou de importat.", label:"QR / NFC", labelHint:"Lipiți eticheta pe bobină. Scanați codul QR cu aplicația Home Assistant sau scrieți tagul {id} pe un autocolant NFC. După scanare, telefonul întreabă în ce slot a ajuns bobina.", print:"Tipărește", copyTag:"Copiază tagul", copied:"Copiat", printer:"Imprimantă", ams:"AMS și bobina externă", low:"Pe terminate", shelf:"Raft cu bobine", history:"Imprimări", code:"Cod bobină", add:"Adaugă bobină", edit:"Editează", weigh:"Cântărește", save:"Salvează", cancel:"Renunță",
    del:"Șterge", archive:"Arhivează", close:"Închide", search:"Caută culoare, marcă, cod…", none:"— nicio bobină —", reports:"În AMS", unknown:"AMS raportează {t}, dar slotul nu are nicio bobină din stoc.", changed:"AMS raportează altă culoare decât {n}. A fost schimbată bobina?", isIt:"Este {n}?", addAms:"Bobină nouă din AMS", empty:"Goală", showEmpty:"goale", gross:"Greutate pe cântar (g)", tare:"Bobină goală (g)", remember:"Reține pentru marcă", result:"Rămas", revert:"Anulează", reverted:"anulată", unassigned:"fără slot", printing:"imprimă", spools:"bobine", value:"valoare", noSpools:"Încă nu există bobine. Adăugați prima.", confirmDel:"Ștergeți definitiv această bobină?",
    estimate:"estimare", scaleHint:"Puneți bobina pe cântar și scrieți greutatea. Filamentul rămas se calculează din greutatea bobinei goale.", byScale:"După greutate rămân {r} ({g} − {t} bobină goală)", cost:"costul imprimării", lastCost:"costul ultimei imprimări", costMat:"filament", costEnergy:"energie", measured:"măsurată", guessed:"bobină fără preț, s-a folosit media", brands:"Mărci", newBrand:"+ Marcă nouă…", brandName:"Numele mărcii", abbr:"Abreviere în cod", abbrHint:"Adăugată la codul bobinei, de ex. A-BLA-{a}.", brandsHint:"Atingeți o marcă pentru a-i schimba abrevierea sau greutatea bobinei goale, sau scrieți o marcă nouă.",
    exportCsv:"Exportă CSV", importCsv:"Importă CSV", importTitle:"Importă bobine din CSV", importHint:"Un fișier CSV cu un rând de antet: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Un fișier din Exportă CSV se potrivește așa cum este. Celulele goale lasă valoarea neschimbată.", importFound:"{n} bobine în fișier: {a} noi, {u} deja în stoc.", updateExisting:"Actualizează bobinele care sunt deja în stoc", doImport:"Importă", importDone:"Adăugate {a}, actualizate {u}, sărite {s}.", importRow:"Rândul {r}: {e}", importNone:"Nu s-au găsit bobine în fișier.", month:"Luna aceasta",
    printsN:"imprimări", tareSrc:{spool:"cântărită pentru această bobină", brand:"cântărită pentru marcă", web:"valoare cunoscută pentru marcă (±10 g)", generic:"estimare generică"}, all:"Toate", slot:"Slot", nothing:"Încă nu s-a imprimat nimic.", ext:"Externă", st:{running:"Imprimă", pause:"Pauză", prepare:"Pregătire", slicing:"Slicing", init:"Pornire", finish:"Terminată", failed:"Eșuată", idle:"Inactivă", offline:"Offline", unknown:"Necunoscut"}, left:"rămas", doneAt:"gata la", perJob:"grame pentru lucrare", needs:"încă necesar", nozzle:"duză", bed:"pat", target:"țintă", layer:"strat", notEnough:"Nu ajunge: lipsesc aproximativ {g} g",
    feeds:"alimentează {s}", materials:"Materiale", newMaterial:"+ Material nou", matName:"Numele materialului", codeStart:"Începutul codului", codeStartHint:"Codurile acestui material încep cu {p}, de ex. {p}-BLA-BL", matsHint:"Materiale integrate și materiale proprii. Faceți clic pe un material propriu pentru a schimba începutul codului său.", removeMat:"Elimină", grp:{basic:"Uz zilnic", tech:"Tehnice (imprimantă închisă)", hot:"Temperatură înaltă", support:"Suport", own:"Proprii", other:"Altele"}, need:{enclosure:"cel mai bine într-o imprimantă închisă", hardened:"duză călită", dry:"uscați înainte de imprimare", hot:"necesită o imprimantă pentru temperaturi înalte"},
    scheme:"Schemă de culori", schemes:{default:"Home Assistant", bambu:"Bambu întunecat", bambu_light:"Bambu luminos"}, sectionsL:"Secțiuni", cardTitle:"Titlu", bySlot:"Pe slot · pe bobină / încă necesar", codePh:"Codul bobinei, de ex. A-BLA-BL-2", codeHint:"Scrieți codul de pe eticheta bobinei pentru a o găsi și a o pune într-un slot.", notFound:"Bobina {c} nu este în stoc.", newWithCode:"Adaugă bobina nouă {c}", toSlot:"În slot", inSlot:"în {s}", allAbove:"Toate culorile sunt peste {g}.", spool1:"bobină", spoolsN:"bobine", fromAms:"Încarcă din AMS"},
  pt: {title:"Filament Organiser", pausedHint:"Impressão em pausa. O tempo restante para até ser retomada.", failedHint:"A impressão falhou. Verifique a impressora.", printSuggest:"Para os gramas sem bobina é sugerida a bobina que está agora na ranhura. Verifique-a antes de guardar.", fmEmpty:"Guarda as suas bobinas no Bambu Handy ou no Bambu Studio? Importe-as do Filament Manager.", noSpoolG:"{g} g sem bobina · atribuir", pcL:"Cor do progresso", pcMode:{accent:"Cor de destaque (predefinida)", fixed:"Uma cor", thresholds:"Conforme o progresso"}, colorL:"Cor", stepFrom:"Patamar {n}: a partir de %", stepColor:"Patamar {n}: cor", smooth:"Transição suave entre cores", acL:"Moldura da bobina a imprimir", acMode:{accent:"Cor de destaque (predefinida)", filament:"Cor do filamento", custom:"Cor própria"}, backup:"Cópia de segurança", bkTitle:"Cópia de segurança e restauro", bkHint:"Uma cópia de segurança contém todo o inventário: bobinas, marcas, materiais, modelos e, para cada impressora, as ranhuras, as impressões e as estatísticas mensais. Todas as noites é também guardado um ficheiro de cópia em {dir} (ficam os últimos 7), e as cópias de segurança do Home Assistant também incluem o inventário.", bkDownload:"Transferir cópia de segurança", bkRestore:"Restaurar a partir de uma cópia", bkFound:"Cópia de {date}: {n} bobinas, {p} impressões.", bkWarn:"O restauro substitui o inventário atual. O estado atual é guardado antes, por isso pode voltar atrás.", bkGo:"Restaurar", bkDone:"{n} bobinas restauradas. O estado anterior foi guardado como {file}.", bkBad:"Este ficheiro não é uma cópia de segurança desta integração.", markOrdered:"Marcar como encomendado", ordered:"Encomendado {d}", kofi:"Apoiar no Ko-fi", overview:"Resumo", stock:"Em stock", lastPrint:"Última impressão", showMore:"Mostrar mais", showLess:"Mostrar menos", lowSpools:"Bobinas quase vazias", templates:"Modelos", fromTpl:"A partir de modelo", saveTpl:"Guardar como modelo", tplSaved:"Modelo guardado: {name}", tplName:"Nome do modelo", tplHint:"Um modelo guarda tudo de uma bobina exceto a cor: marca, material, acabamento, peso líquido, preço e peso da bobina vazia. Guarde-o nos detalhes da bobina e depois escolha-o em Adicionar bobina → A partir de modelo.", noTpl:"Ainda não há modelos. Abra uma bobina e toque em Guardar como modelo.", byColor:"Cor", leftPct:"Restam {p} %", cg:{white:"Branco", grey:"Cinzento", black:"Preto", beige:"Bege", brown:"Castanho", red:"Vermelho", orange:"Laranja", yellow:"Amarelo", green:"Verde", turquoise:"Turquesa", blue:"Azul", purple:"Roxo", pink:"Rosa"}, printHint:"Escolha a bobina que imprimiu realmente cada parte e corrija os gramas se for preciso. As bobinas recuperam os gramas ou perdem-nos.", edited:"editada", stats:"Estatísticas", allTime:"Todo o período", dried:"Seca", driedToday:"Hoje", dryDue:"Secar", daysAgo:"há {n} dias", humidity:"Humidade", noData:"Nenhuma impressão neste período", labels:"Etiquetas", labelsT:"Imprimir etiquetas", labelsHint:"Etiquetas com código QR para as bobinas assinaladas. Imprima-as numa folha e recorte-as, ou uma a uma numa impressora de etiquetas.", sheet:"Folha A4 (3 × 8)", roll:"Impressora de etiquetas (uma por etiqueta)", selAll:"Todas", selNone:"Nenhuma", third:"Terceira cor", collapse:"Recolher", fmSimilar:"há uma bobina parecida em stock", fmLinkTo:"Ligar a uma bobina existente", fmAsNew:"adicionar como bobina nova", camBtn:"Pela câmara", camHint:"Segure a bobina à luz do dia sem flash, preencha o círculo com filamento e toque em Capturar. Filamento brilhante, silk ou transparente é apenas aproximado.", camNoLive:"A câmara em direto precisa de HTTPS (por exemplo Nabu Casa). Tire antes uma fotografia.", camCapture:"Capturar", camPhoto:"Tirar fotografia", camWhite:"Calibrar em papel branco", camReset:"Repor calibração", camWhiteHint:"Aponte o círculo para papel branco com a mesma luz e toque em Capturar ou tire uma fotografia.", camWhiteDone:"Equilíbrio de brancos guardado. Agora capture o filamento.", camUse:"Usar esta cor", printersL:"Impressoras", groupBy:"Agrupar por",
    byMat:"Material", byBrand:"Marca", byType:"Marca + tipo", allBrands:"Todas as marcas", noBrand:"Sem marca", fm:"Bambu Filament Manager", fmHint:"Bobinas do Filament Manager no Bambu Handy ou no Bambu Studio. Nada no seu stock é substituído: as bobinas que já tem mantêm o peso. Assinale o que deve ser adicionado.", fmNew:"Bobinas novas", fmSame:"Provavelmente já em stock", fmSameHint:"Assinale para a adicionar mesmo assim como outra bobina. Sem estar assinalada, fica apenas associada à sua bobina.", fmLinked:"{n} bobinas já foram importadas antes e são ignoradas.", fmDiff:"Os pesos diferem, mantém-se o seu peso", fmDone:"Adicionadas {a}, associadas {l}.",
    fmUndo:"Anular a última importação", fmUndone:"Removidas {r} bobinas, {k} mantidas porque foram usadas entretanto.", fmNothing:"Nada de novo para importar.", label:"QR / NFC", labelHint:"Cole a etiqueta na bobina. Leia o código QR com a aplicação Home Assistant ou grave a tag {id} num autocolante NFC. Depois da leitura, o telemóvel pergunta em que ranhura a bobina foi colocada.", print:"Imprimir", copyTag:"Copiar tag", copied:"Copiado", printer:"Impressora", ams:"AMS e bobina externa", low:"A acabar", shelf:"Prateleira de bobinas", history:"Impressões", code:"Código da bobina", add:"Adicionar bobina", edit:"Editar", weigh:"Pesar",
    save:"Guardar", cancel:"Cancelar", del:"Eliminar", archive:"Arquivar", close:"Fechar", search:"Procurar cor, marca, código…", none:"— nenhuma bobina —", reports:"No AMS", unknown:"O AMS indica {t}, mas a ranhura não tem nenhuma bobina do stock.", changed:"O AMS indica uma cor diferente de {n}. A bobina foi trocada?", isIt:"É {n}?", addAms:"Nova bobina do AMS", empty:"Vazia", showEmpty:"vazias", gross:"Peso na balança (g)", tare:"Bobina vazia (g)", remember:"Memorizar para a marca", result:"Restante", revert:"Anular", reverted:"anulada", unassigned:"sem ranhura", printing:"a imprimir", spools:"bobinas", value:"valor", noSpools:"Ainda não há bobinas. Adicione a primeira.",
    confirmDel:"Eliminar esta bobina definitivamente?", estimate:"estimativa", scaleHint:"Coloque a bobina na balança e escreva o peso. O filamento restante é calculado a partir do peso da bobina vazia.", byScale:"Pelo peso restam {r} ({g} − {t} bobina vazia)", cost:"custo da impressão", lastCost:"custo da última impressão", costMat:"filamento", costEnergy:"energia", measured:"medida", guessed:"bobina sem preço, foi usada a média", brands:"Marcas", newBrand:"+ Nova marca…", brandName:"Nome da marca", abbr:"Abreviatura no código", abbrHint:"Acrescentada ao código da bobina, p. ex. A-BLA-{a}.", brandsHint:"Toque numa marca para alterar a abreviatura ou o peso da bobina vazia, ou escreva uma nova marca.",
    exportCsv:"Exportar CSV", importCsv:"Importar CSV", importTitle:"Importar bobinas de CSV", importHint:"Um ficheiro CSV com uma linha de cabeçalho: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Um ficheiro de Exportar CSV serve tal como está. As células vazias deixam o valor como está.", importFound:"{n} bobinas no ficheiro: {a} novas, {u} já em stock.", updateExisting:"Atualizar as bobinas que já estão em stock", doImport:"Importar", importDone:"Adicionadas {a}, atualizadas {u}, ignoradas {s}.", importRow:"Linha {r}: {e}", importNone:"Não foram encontradas bobinas no ficheiro.",
    month:"Este mês", printsN:"impressões", tareSrc:{spool:"pesada para esta bobina", brand:"pesada para a marca", web:"valor conhecido da marca (±10 g)", generic:"estimativa genérica"}, all:"Todas", slot:"Ranhura", nothing:"Ainda nada impresso.", ext:"Externa", st:{running:"A imprimir", pause:"Em pausa", prepare:"A preparar", slicing:"A fatiar", init:"A iniciar", finish:"Concluída", failed:"Falhada", idle:"Inativa", offline:"Offline", unknown:"Desconhecido"}, left:"restante", doneAt:"pronta às", perJob:"gramas para o trabalho", needs:"ainda necessário", nozzle:"bico", bed:"base", target:"alvo", layer:"camada", notEnough:"Não chega: faltam cerca de {g} g",
    feeds:"alimenta {s}", materials:"Materiais", newMaterial:"+ Novo material", matName:"Nome do material", codeStart:"Início do código", codeStartHint:"Os códigos deste material começam por {p}, p. ex. {p}-BLA-BL", matsHint:"Materiais incluídos e materiais próprios. Clique num material próprio para alterar o início do código.", removeMat:"Remover", grp:{basic:"Dia a dia", tech:"Engenharia (impressora fechada)", hot:"Alta temperatura", support:"Suporte", own:"Próprios", other:"Outros"}, need:{enclosure:"melhor numa impressora fechada", hardened:"bico endurecido", dry:"secar antes de imprimir", hot:"precisa de uma impressora de alta temperatura"},
    scheme:"Esquema de cores", schemes:{default:"Home Assistant", bambu:"Bambu escuro", bambu_light:"Bambu claro"}, sectionsL:"Secções", cardTitle:"Título", bySlot:"Por ranhura · na bobina / ainda necessário", codePh:"Código da bobina, p. ex. A-BLA-BL-2", codeHint:"Escreva o código da etiqueta da bobina para a encontrar e colocar numa ranhura.", notFound:"A bobina {c} não está em stock.", newWithCode:"Adicionar nova bobina {c}", toSlot:"Na ranhura", inSlot:"em {s}", allAbove:"Todas as cores estão acima de {g}.", spool1:"bobina", spoolsN:"bobinas", fromAms:"Carregar do AMS"},
  "pt-BR": {title:"Filament Organiser", pausedHint:"Impressão pausada. O tempo restante fica parado até ela ser retomada.", failedHint:"A impressão falhou. Verifique a impressora.", printSuggest:"Para os gramas sem carretel é sugerido o carretel que está agora no slot. Confira antes de salvar.", fmEmpty:"Você controla seus carretéis no Bambu Handy ou no Bambu Studio? Importe-os do Filament Manager.", noSpoolG:"{g} g sem carretel · atribuir", pcL:"Cor do progresso", pcMode:{accent:"Cor de destaque (padrão)", fixed:"Uma cor", thresholds:"Conforme o progresso"}, colorL:"Cor", stepFrom:"Faixa {n}: a partir de %", stepColor:"Faixa {n}: cor", smooth:"Transição suave entre as cores", acL:"Moldura do carretel imprimindo", acMode:{accent:"Cor de destaque (padrão)", filament:"Cor do filamento", custom:"Cor própria"}, backup:"Backup", bkTitle:"Backup e restauração", bkHint:"Um backup contém todo o estoque: carretéis, marcas, materiais, modelos e, para cada impressora, os slots, as impressões e as estatísticas mensais. Toda noite um arquivo de backup também é salvo em {dir} (os 7 últimos são mantidos), e os backups do Home Assistant também incluem o estoque.", bkDownload:"Baixar backup", bkRestore:"Restaurar de um backup", bkFound:"Backup de {date}: {n} carretéis, {p} impressões.", bkWarn:"A restauração substitui o estoque atual. O estado atual é salvo antes, então você pode voltar.", bkGo:"Restaurar", bkDone:"{n} carretéis restaurados. O estado anterior foi salvo como {file}.", bkBad:"Este arquivo não é um backup desta integração.", markOrdered:"Marcar como pedido", ordered:"Pedido em {d}", kofi:"Apoie no Ko-fi", overview:"Resumo", stock:"Em estoque", lastPrint:"Última impressão", showMore:"Mostrar mais", showLess:"Mostrar menos", lowSpools:"Carretéis quase vazios", templates:"Modelos", fromTpl:"A partir de modelo", saveTpl:"Salvar como modelo", tplSaved:"Modelo salvo: {name}", tplName:"Nome do modelo", tplHint:"Um modelo guarda tudo de um carretel exceto a cor: marca, material, acabamento, peso líquido, preço e peso do carretel vazio. Salve-o nos detalhes do carretel e depois escolha-o em Adicionar carretel → A partir de modelo.", noTpl:"Ainda não há modelos. Abra um carretel e toque em Salvar como modelo.", byColor:"Cor", leftPct:"Restam {p} %", cg:{white:"Branco", grey:"Cinza", black:"Preto", beige:"Bege", brown:"Marrom", red:"Vermelho", orange:"Laranja", yellow:"Amarelo", green:"Verde", turquoise:"Turquesa", blue:"Azul", purple:"Roxo", pink:"Rosa"}, printHint:"Escolha o carretel que realmente imprimiu cada parte e corrija os gramas se precisar. Os carretéis recebem os gramas de volta ou os perdem.", edited:"editada", stats:"Estatísticas", allTime:"Todo o período", dried:"Secado", driedToday:"Hoje", dryDue:"Secar", daysAgo:"há {n} dias", humidity:"Umidade", noData:"Nenhuma impressão neste período", labels:"Etiquetas", labelsT:"Imprimir etiquetas", labelsHint:"Etiquetas com código QR para os carretéis marcados. Imprima em uma folha e recorte, ou uma a uma em uma impressora de etiquetas.", sheet:"Folha A4 (3 × 8)", roll:"Impressora de etiquetas (uma por etiqueta)", selAll:"Todos", selNone:"Nenhum", third:"Terceira cor", collapse:"Recolher", fmSimilar:"há um carretel parecido no estoque", fmLinkTo:"Vincular a um carretel existente", fmAsNew:"adicionar como carretel novo", camBtn:"Pela câmera", camHint:"Segure o carretel na luz do dia sem flash, preencha o círculo com filamento e toque em Capturar. Filamento brilhante, silk ou transparente é apenas aproximado.", camNoLive:"A câmera ao vivo precisa de HTTPS (por exemplo Nabu Casa). Tire uma foto em vez disso.", camCapture:"Capturar", camPhoto:"Tirar foto", camWhite:"Calibrar em papel branco", camReset:"Limpar calibração", camWhiteHint:"Aponte o círculo para um papel branco na mesma luz e toque em Capturar ou tire uma foto.", camWhiteDone:"Balanço de branco salvo. Agora capture o filamento.", camUse:"Usar esta cor", printersL:"Impressoras", groupBy:"Agrupar por",
    byMat:"Material", byBrand:"Marca", byType:"Marca + tipo", allBrands:"Todas as marcas", noBrand:"Sem marca", fm:"Bambu Filament Manager", fmHint:"Carretéis do Filament Manager no Bambu Handy ou no Bambu Studio. Nada no seu estoque é sobrescrito: os carretéis que você já tem mantêm o peso. Marque o que deve ser adicionado.", fmNew:"Carretéis novos", fmSame:"Provavelmente já no estoque", fmSameHint:"Marque para adicioná-lo mesmo assim como outro carretel. Desmarcado, ele só é vinculado ao seu carretel.", fmLinked:"{n} carretéis já foram importados antes e são ignorados.", fmDiff:"Os pesos diferem, o seu peso é mantido", fmDone:"Adicionados {a}, vinculados {l}.",
    fmUndo:"Desfazer a última importação", fmUndone:"Removidos {r} carretéis, {k} mantidos porque foram usados nesse meio-tempo.", fmNothing:"Nada novo para importar.", label:"QR / NFC", labelHint:"Cole a etiqueta no carretel. Leia o código QR com o app Home Assistant ou grave a tag {id} em um adesivo NFC. Depois da leitura, o celular pergunta em qual slot o carretel foi colocado.", print:"Imprimir", copyTag:"Copiar tag", copied:"Copiado", printer:"Impressora", ams:"AMS e carretel externo", low:"Acabando", shelf:"Prateleira de carretéis", history:"Impressões", code:"Código do carretel", add:"Adicionar carretel", edit:"Editar", weigh:"Pesar",
    save:"Salvar", cancel:"Cancelar", del:"Excluir", archive:"Arquivar", close:"Fechar", search:"Buscar cor, marca, código…", none:"— nenhum carretel —", reports:"No AMS", unknown:"O AMS informa {t}, mas o slot não tem nenhum carretel do estoque.", changed:"O AMS informa uma cor diferente de {n}. O carretel foi trocado?", isIt:"É {n}?", addAms:"Carretel novo do AMS", empty:"Vazio", showEmpty:"vazios", gross:"Peso na balança (g)", tare:"Carretel vazio (g)", remember:"Lembrar para a marca", result:"Restante", revert:"Desfazer", reverted:"desfeita", unassigned:"sem slot", printing:"imprimindo", spools:"carretéis", value:"valor", noSpools:"Ainda não há carretéis. Adicione o primeiro.",
    confirmDel:"Excluir este carretel de vez?", estimate:"estimativa", scaleHint:"Coloque o carretel na balança e digite o peso. O filamento restante é calculado a partir do peso do carretel vazio.", byScale:"Pelo peso restam {r} ({g} − {t} carretel vazio)", cost:"custo da impressão", lastCost:"custo da última impressão", costMat:"filamento", costEnergy:"energia", measured:"medida", guessed:"carretel sem preço, foi usada a média", brands:"Marcas", newBrand:"+ Nova marca…", brandName:"Nome da marca", abbr:"Abreviação no código", abbrHint:"Adicionada ao código do carretel, por ex. A-BLA-{a}.", brandsHint:"Toque em uma marca para alterar a abreviação ou o peso do carretel vazio, ou digite uma nova marca.",
    exportCsv:"Exportar CSV", importCsv:"Importar CSV", importTitle:"Importar carretéis de CSV", importHint:"Um arquivo CSV com uma linha de cabeçalho: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Um arquivo de Exportar CSV serve como está. Células vazias deixam o valor como está.", importFound:"{n} carretéis no arquivo: {a} novos, {u} já no estoque.", updateExisting:"Atualizar carretéis que já estão no estoque", doImport:"Importar", importDone:"Adicionados {a}, atualizados {u}, ignorados {s}.", importRow:"Linha {r}: {e}", importNone:"Nenhum carretel encontrado no arquivo.",
    month:"Este mês", printsN:"impressões", tareSrc:{spool:"pesado para este carretel", brand:"pesado para a marca", web:"valor conhecido da marca (±10 g)", generic:"estimativa genérica"}, all:"Todos", slot:"Slot", nothing:"Nada impresso ainda.", ext:"Externo", st:{running:"Imprimindo", pause:"Pausada", prepare:"Preparando", slicing:"Fatiando", init:"Iniciando", finish:"Concluída", failed:"Falhou", idle:"Ociosa", offline:"Offline", unknown:"Desconhecido"}, left:"restante", doneAt:"pronta às", perJob:"gramas para a tarefa", needs:"ainda necessário", nozzle:"bico", bed:"mesa", target:"alvo", layer:"camada", notEnough:"Não é suficiente: faltam cerca de {g} g",
    feeds:"alimenta {s}", materials:"Materiais", newMaterial:"+ Novo material", matName:"Nome do material", codeStart:"Início do código", codeStartHint:"Os códigos deste material começam com {p}, por ex. {p}-BLA-BL", matsHint:"Materiais incluídos e materiais próprios. Clique em um material próprio para alterar o início do código.", removeMat:"Remover", grp:{basic:"Dia a dia", tech:"Engenharia (impressora fechada)", hot:"Alta temperatura", support:"Suporte", own:"Próprios", other:"Outros"}, need:{enclosure:"melhor em impressora fechada", hardened:"bico endurecido", dry:"secar antes de imprimir", hot:"precisa de impressora de alta temperatura"},
    scheme:"Esquema de cores", schemes:{default:"Home Assistant", bambu:"Bambu escuro", bambu_light:"Bambu claro"}, sectionsL:"Seções", cardTitle:"Título", bySlot:"Por slot · no carretel / ainda necessário", codePh:"Código do carretel, por ex. A-BLA-BL-2", codeHint:"Digite o código da etiqueta do carretel para encontrá-lo e colocá-lo em um slot.", notFound:"O carretel {c} não está no estoque.", newWithCode:"Adicionar novo carretel {c}", toSlot:"No slot", inSlot:"em {s}", allAbove:"Todas as cores estão acima de {g}.", spool1:"carretel", spoolsN:"carretéis", fromAms:"Carregar do AMS"},
  nl: {title:"Filament Organiser", pausedHint:"Print gepauzeerd. De resterende tijd staat stil tot hij verdergaat.", failedHint:"Print mislukt. Controleer de printer.", printSuggest:"Voor grammen zonder spoel wordt de spoel voorgesteld die nu in het slot zit. Controleer die voor het opslaan.", fmEmpty:"Houdt u uw spoelen bij in Bambu Handy of Bambu Studio? Importeer ze uit de Filament Manager.", noSpoolG:"{g} g zonder spoel · toewijzen", pcL:"Kleur van de voortgang", pcMode:{accent:"Accentkleur (standaard)", fixed:"Eén kleur", thresholds:"Volgens voortgang"}, colorL:"Kleur", stepFrom:"Stap {n}: vanaf %", stepColor:"Stap {n}: kleur", smooth:"Vloeiende overgang tussen kleuren", acL:"Kader van de printende spoel", acMode:{accent:"Accentkleur (standaard)", filament:"Filamentkleur", custom:"Eigen kleur"}, backup:"Back-up", bkTitle:"Back-up en herstel", bkHint:"Een back-up bevat de hele voorraad: spoelen, merken, materialen, sjablonen en per printer de slots, prints en maandstatistieken. Elke nacht wordt ook een back-upbestand opgeslagen in {dir} (de laatste 7 blijven bewaard), en Home Assistant-back-ups bevatten de voorraad ook.", bkDownload:"Back-up downloaden", bkRestore:"Herstellen uit een back-up", bkFound:"Back-up van {date}: {n} spoelen, {p} prints.", bkWarn:"Herstellen vervangt de huidige voorraad. De huidige stand wordt eerst opgeslagen, dus je kunt terug.", bkGo:"Herstellen", bkDone:"{n} spoelen hersteld. De vorige stand is opgeslagen als {file}.", bkBad:"Dit bestand is geen back-up van deze integratie.", markOrdered:"Markeren als besteld", ordered:"Besteld {d}", kofi:"Steun op Ko-fi", overview:"Overzicht", stock:"Op voorraad", lastPrint:"Laatste print", showMore:"Meer tonen", showLess:"Minder tonen", lowSpools:"Bijna lege spoelen", templates:"Sjablonen", fromTpl:"Uit sjabloon", saveTpl:"Opslaan als sjabloon", tplSaved:"Sjabloon opgeslagen: {name}", tplName:"Naam van het sjabloon", tplHint:"Een sjabloon onthoudt alles van een spoel behalve de kleur: merk, materiaal, afwerking, nettogewicht, prijs en gewicht van de lege spoel. Sla het op in de spoeldetails en kies het daarna bij Spoel toevoegen → Uit sjabloon.", noTpl:"Nog geen sjablonen. Open een spoel en tik op Opslaan als sjabloon.", byColor:"Kleur", leftPct:"Nog {p} %", cg:{white:"Wit", grey:"Grijs", black:"Zwart", beige:"Beige", brown:"Bruin", red:"Rood", orange:"Oranje", yellow:"Geel", green:"Groen", turquoise:"Turquoise", blue:"Blauw", purple:"Paars", pink:"Roze"}, printHint:"Kies de spoel die elk deel echt heeft geprint en corrigeer zo nodig de grammen. De spoelen krijgen hun grammen terug of verliezen ze.", edited:"bewerkt", stats:"Statistieken", allTime:"Hele periode", dried:"Gedroogd", driedToday:"Vandaag", dryDue:"Drogen", daysAgo:"{n} dagen geleden", humidity:"Luchtvochtigheid", noData:"Geen prints in deze periode", labels:"Labels", labelsT:"Labels printen", labelsHint:"Labels met een QR-code voor de aangevinkte spoelen. Print ze op een vel en knip ze los, of één voor één op een labelprinter.", sheet:"A4-vel (3 × 8)", roll:"Labelprinter (één per label)", selAll:"Alle", selNone:"Geen", third:"Derde kleur", collapse:"Inklappen", fmSimilar:"er is een vergelijkbare spoel op voorraad", fmLinkTo:"Koppelen aan een bestaande spoel", fmAsNew:"toevoegen als nieuwe spoel", camBtn:"Met camera", camHint:"Houd de spoel in daglicht zonder flitser, vul de cirkel met filament en tik op Vastleggen. Glanzend, silk en transparant filament is maar bij benadering.", camNoLive:"De livecamera heeft HTTPS nodig (bijvoorbeeld Nabu Casa). Maak in plaats daarvan een foto.", camCapture:"Vastleggen", camPhoto:"Foto maken", camWhite:"Kalibreren op wit papier", camReset:"Kalibratie wissen", camWhiteHint:"Richt de cirkel in hetzelfde licht op wit papier en tik op Vastleggen of maak een foto.", camWhiteDone:"Witbalans opgeslagen. Leg nu het filament vast.", camUse:"Deze kleur gebruiken", printersL:"Printers", groupBy:"Groeperen op",
    byMat:"Materiaal", byBrand:"Merk", byType:"Merk + type", allBrands:"Alle merken", noBrand:"Geen merk", fm:"Bambu Filament Manager", fmHint:"Spoelen uit de Filament Manager in Bambu Handy of Bambu Studio. Niets in je voorraad wordt overschreven: spoelen die je al hebt, houden hun gewicht. Vink aan wat toegevoegd moet worden.", fmNew:"Nieuwe spoelen", fmSame:"Waarschijnlijk al op voorraad", fmSameHint:"Vink aan om hem toch als extra spoel toe te voegen. Niet aangevinkt wordt hij alleen aan je spoel gekoppeld.", fmLinked:"{n} spoelen zijn eerder geïmporteerd en worden overgeslagen.", fmDiff:"Gewichten verschillen, jouw gewicht blijft", fmDone:"{a} toegevoegd, {l} gekoppeld.",
    fmUndo:"Laatste import ongedaan maken", fmUndone:"{r} spoelen verwijderd, {k} behouden omdat ze intussen gebruikt zijn.", fmNothing:"Niets nieuws om te importeren.", label:"QR / NFC", labelHint:"Plak het label op de spoel. Scan de QR-code met de Home Assistant-app, of schrijf tag {id} op een NFC-sticker. Na het scannen vraagt je telefoon in welk slot de spoel is gegaan.", print:"Printen", copyTag:"Tag kopiëren", copied:"Gekopieerd", printer:"Printer", ams:"AMS en externe spoel", low:"Raakt op", shelf:"Spoelenplank", history:"Prints", code:"Spoelcode", add:"Spoel toevoegen", edit:"Bewerken", weigh:"Wegen", save:"Opslaan", cancel:"Annuleren",
    del:"Verwijderen", archive:"Archiveren", close:"Sluiten", search:"Zoek kleur, merk, code…", none:"— geen spoel —", reports:"In AMS", unknown:"De AMS meldt {t}, maar het slot heeft geen spoel uit de voorraad.", changed:"De AMS meldt een andere kleur dan {n}. Is de spoel gewisseld?", isIt:"Is het {n}?", addAms:"Nieuwe spoel uit AMS", empty:"Leeg", showEmpty:"lege", gross:"Gewicht op weegschaal (g)", tare:"Lege spoel (g)", remember:"Onthouden voor het merk", result:"Resterend", revert:"Terugdraaien", reverted:"teruggedraaid", unassigned:"zonder slot", printing:"print", spools:"spoelen", value:"waarde", noSpools:"Nog geen spoelen. Voeg de eerste toe.",
    confirmDel:"Deze spoel definitief verwijderen?", estimate:"schatting", scaleHint:"Zet de spoel op de weegschaal en typ het gewicht. Het resterende filament wordt berekend uit het gewicht van de lege spoel.", byScale:"Op gewicht {r} over ({g} − {t} lege spoel)", cost:"printkosten", lastCost:"kosten laatste print", costMat:"filament", costEnergy:"energie", measured:"gemeten", guessed:"spoel zonder prijs, gemiddelde gebruikt", brands:"Merken", newBrand:"+ Nieuw merk…", brandName:"Merknaam", abbr:"Afkorting in de code", abbrHint:"Toegevoegd aan de spoelcode, bijv. A-BLA-{a}.", brandsHint:"Tik op een merk om de afkorting of het gewicht van de lege spoel te wijzigen, of typ een nieuw merk.",
    exportCsv:"CSV exporteren", importCsv:"CSV importeren", importTitle:"Spoelen importeren uit CSV", importHint:"Een CSV-bestand met een kopregel: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Een bestand uit CSV exporteren past zoals het is. Lege cellen laten de waarde ongewijzigd.", importFound:"{n} spoelen in het bestand: {a} nieuw, {u} al op voorraad.", updateExisting:"Spoelen bijwerken die al op voorraad zijn", doImport:"Importeren", importDone:"{a} toegevoegd, {u} bijgewerkt, {s} overgeslagen.", importRow:"Regel {r}: {e}", importNone:"Geen spoelen gevonden in het bestand.",
    month:"Deze maand", printsN:"prints", tareSrc:{spool:"gewogen voor deze spoel", brand:"gewogen voor het merk", web:"bekende waarde voor het merk (±10 g)", generic:"algemene schatting"}, all:"Alle", slot:"Slot", nothing:"Nog niets geprint.", ext:"Extern", st:{running:"Bezig met printen", pause:"Gepauzeerd", prepare:"Voorbereiden", slicing:"Slicen", init:"Starten", finish:"Klaar", failed:"Mislukt", idle:"Inactief", offline:"Offline", unknown:"Onbekend"}, left:"resterend", doneAt:"klaar om", perJob:"grammen voor de taak", needs:"nog nodig", nozzle:"nozzle", bed:"bed", target:"doel", layer:"laag", notEnough:"Niet genoeg: ongeveer {g} g tekort",
    feeds:"voedt {s}", materials:"Materialen", newMaterial:"+ Nieuw materiaal", matName:"Naam van het materiaal", codeStart:"Codebegin", codeStartHint:"Codes van dit materiaal beginnen met {p}, bijv. {p}-BLA-BL", matsHint:"Ingebouwde materialen en eigen materialen. Klik op een eigen materiaal om het begin van de code te wijzigen.", removeMat:"Verwijderen", grp:{basic:"Dagelijks", tech:"Technisch (gesloten printer)", hot:"Hoge temperatuur", support:"Support", own:"Eigen", other:"Overig"}, need:{enclosure:"best in een gesloten printer", hardened:"geharde nozzle", dry:"drogen voor het printen", hot:"vereist een hogetemperatuurprinter"},
    scheme:"Kleurenschema", schemes:{default:"Home Assistant", bambu:"Bambu donker", bambu_light:"Bambu licht"}, sectionsL:"Secties", cardTitle:"Titel", bySlot:"Per slot · op spoel / nog nodig", codePh:"Spoelcode, bijv. A-BLA-BL-2", codeHint:"Typ de code van het spoellabel om de spoel te vinden en in een slot te zetten.", notFound:"Spoel {c} is niet op voorraad.", newWithCode:"Nieuwe spoel {c} toevoegen", toSlot:"In slot", inSlot:"in {s}", allAbove:"Alle kleuren liggen boven {g}.", spool1:"spoel", spoolsN:"spoelen", fromAms:"Laden uit AMS"},
  sv: {title:"Filament Organiser", pausedHint:"Utskriften är pausad. Återstående tid står still tills den fortsätter.", failedHint:"Utskriften misslyckades. Kontrollera skrivaren.", printSuggest:"För gram utan spole föreslås spolen som nu sitter i facket. Kontrollera den innan du sparar.", fmEmpty:"Har du dina spolar i Bambu Handy eller Bambu Studio? Importera dem från Filament Manager.", noSpoolG:"{g} g utan spole · tilldela", pcL:"Färg på förloppet", pcMode:{accent:"Accentfärg (standard)", fixed:"En färg", thresholds:"Efter förlopp"}, colorL:"Färg", stepFrom:"Steg {n}: från %", stepColor:"Steg {n}: färg", smooth:"Mjuk övergång mellan färgerna", acL:"Ram runt spolen som skriver ut", acMode:{accent:"Accentfärg (standard)", filament:"Filamentets färg", custom:"Egen färg"}, backup:"Säkerhetskopia", bkTitle:"Säkerhetskopiera och återställ", bkHint:"En säkerhetskopia innehåller hela lagret: spolar, märken, material, mallar och för varje skrivare platserna, utskrifterna och månadsstatistiken. Varje natt sparas också en säkerhetskopia i {dir} (de senaste 7 behålls), och Home Assistants säkerhetskopior innehåller också lagret.", bkDownload:"Ladda ner säkerhetskopia", bkRestore:"Återställ från en säkerhetskopia", bkFound:"Säkerhetskopia från {date}: {n} spolar, {p} utskrifter.", bkWarn:"Återställningen ersätter det nuvarande lagret. Det nuvarande läget sparas först, så du kan gå tillbaka.", bkGo:"Återställ", bkDone:"{n} spolar återställda. Det tidigare läget sparades som {file}.", bkBad:"Den här filen är ingen säkerhetskopia av den här integrationen.", markOrdered:"Markera som beställd", ordered:"Beställd {d}", kofi:"Stöd på Ko-fi", overview:"Översikt", stock:"I lager", lastPrint:"Senaste utskrift", showMore:"Visa fler", showLess:"Visa färre", lowSpools:"Nästan tomma spolar", templates:"Mallar", fromTpl:"Från mall", saveTpl:"Spara som mall", tplSaved:"Mallen sparad: {name}", tplName:"Mallens namn", tplHint:"En mall minns allt om en spole utom färgen: märke, material, yta, nettovikt, pris och vikt för tom spole. Spara den i spolens detaljer och välj den sedan under Lägg till spole → Från mall.", noTpl:"Inga mallar ännu. Öppna en spole och tryck på Spara som mall.", byColor:"Färg", leftPct:"{p} % kvar", cg:{white:"Vit", grey:"Grå", black:"Svart", beige:"Beige", brown:"Brun", red:"Röd", orange:"Orange", yellow:"Gul", green:"Grön", turquoise:"Turkos", blue:"Blå", purple:"Lila", pink:"Rosa"}, printHint:"Välj spolen som verkligen skrev ut varje del och rätta grammen vid behov. Spolarna får tillbaka sina gram eller förlorar dem.", edited:"redigerad", stats:"Statistik", allTime:"Hela perioden", dried:"Torkad", driedToday:"I dag", dryDue:"Torka", daysAgo:"för {n} dagar sedan", humidity:"Luftfuktighet", noData:"Inga utskrifter under den här perioden", labels:"Etiketter", labelsT:"Skriv ut etiketter", labelsHint:"Etiketter med QR-kod för de markerade spolarna. Skriv ut dem på ett ark och klipp isär, eller en i taget på en etikettskrivare.", sheet:"A4-ark (3 × 8)", roll:"Etikettskrivare (en per etikett)", selAll:"Alla", selNone:"Inga", third:"Tredje färg", collapse:"Fäll ihop", fmSimilar:"en liknande spole finns i lager", fmLinkTo:"Koppla till en befintlig spole", fmAsNew:"lägg till som ny spole", camBtn:"Från kameran", camHint:"Håll spolen i dagsljus utan blixt, fyll cirkeln med filament och tryck på Fånga. Blankt, silk och genomskinligt filament blir bara ungefärligt.", camNoLive:"Livekameran kräver HTTPS (till exempel Nabu Casa). Ta ett foto i stället.", camCapture:"Fånga", camPhoto:"Ta ett foto", camWhite:"Kalibrera mot vitt papper", camReset:"Återställ kalibrering", camWhiteHint:"Rikta cirkeln mot vitt papper i samma ljus och tryck på Fånga eller ta ett foto.", camWhiteDone:"Vitbalansen är sparad. Fånga nu filamentet.", camUse:"Använd den här färgen", printersL:"Skrivare", groupBy:"Gruppera efter",
    byMat:"Material", byBrand:"Märke", byType:"Märke + typ", allBrands:"Alla märken", noBrand:"Inget märke", fm:"Bambu Filament Manager", fmHint:"Spolar från Filament Manager i Bambu Handy eller Bambu Studio. Ingenting i ditt lager skrivs över: spolar du redan har behåller sin vikt. Markera det som ska läggas till.", fmNew:"Nya spolar", fmSame:"Finns troligen redan i lager", fmSameHint:"Markera för att ändå lägga till den som en till spole. Omarkerad kopplas den bara till din spole.", fmLinked:"{n} spolar har importerats tidigare och hoppas över.", fmDiff:"Vikterna skiljer sig, din vikt behålls", fmDone:"{a} tillagda, {l} kopplade.", fmUndo:"Ångra senaste import",
    fmUndone:"{r} spolar borttagna, {k} behölls eftersom de har använts under tiden.", fmNothing:"Inget nytt att importera.", label:"QR / NFC", labelHint:"Sätt etiketten på spolen. Skanna QR-koden med Home Assistant-appen, eller skriv taggen {id} till en NFC-dekal. Efter skanningen frågar telefonen vilket fack spolen hamnade i.", print:"Skriv ut", copyTag:"Kopiera tagg", copied:"Kopierad", printer:"Skrivare", ams:"AMS och extern spole", low:"Tar snart slut", shelf:"Spolhylla", history:"Utskrifter", code:"Spolkod", add:"Lägg till spole", edit:"Redigera", weigh:"Väg", save:"Spara", cancel:"Avbryt", del:"Radera", archive:"Arkivera", close:"Stäng",
    search:"Sök färg, märke, kod…", none:"— ingen spole —", reports:"I AMS", unknown:"AMS rapporterar {t}, men facket har ingen spole från lagret.", changed:"AMS rapporterar en annan färg än {n}. Har spolen bytts?", isIt:"Är det {n}?", addAms:"Ny spole från AMS", empty:"Tom", showEmpty:"tomma", gross:"Vikt på våg (g)", tare:"Tom spole (g)", remember:"Kom ihåg för märket", result:"Kvar", revert:"Ångra", reverted:"ångrad", unassigned:"utan fack", printing:"skriver ut", spools:"spolar", value:"värde", noSpools:"Inga spolar än. Lägg till den första.", confirmDel:"Radera den här spolen för gott?", estimate:"uppskattning", scaleHint:"Lägg spolen på vågen och skriv in vikten. Kvarvarande filament räknas ut från den tomma spolens vikt.",
    byScale:"Enligt vikt {r} kvar ({g} − {t} tom spole)", cost:"utskriftskostnad", lastCost:"kostnad senaste utskrift", costMat:"filament", costEnergy:"energi", measured:"uppmätt", guessed:"spole utan pris, snittpris användes", brands:"Märken", newBrand:"+ Nytt märke…", brandName:"Märkesnamn", abbr:"Förkortning i koden", abbrHint:"Läggs till i spolkoden, t.ex. A-BLA-{a}.", brandsHint:"Tryck på ett märke för att ändra dess förkortning eller vikt för tom spole, eller skriv ett nytt märke.", exportCsv:"Exportera CSV", importCsv:"Importera CSV", importTitle:"Importera spolar från CSV", importHint:"En CSV-fil med en rubrikrad: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. En fil från Exportera CSV passar som den är. Tomma celler lämnar värdet som det är.",
    importFound:"{n} spolar i filen: {a} nya, {u} finns redan i lager.", updateExisting:"Uppdatera spolar som redan finns i lager", doImport:"Importera", importDone:"{a} tillagda, {u} uppdaterade, {s} överhoppade.", importRow:"Rad {r}: {e}", importNone:"Inga spolar hittades i filen.", month:"Den här månaden", printsN:"utskrifter", tareSrc:{spool:"vägd för den här spolen", brand:"vägd för märket", web:"känt värde för märket (±10 g)", generic:"allmän uppskattning"}, all:"Alla", slot:"Fack", nothing:"Inget utskrivet än.", ext:"Extern", st:{running:"Skriver ut", pause:"Pausad", prepare:"Förbereder", slicing:"Slicar", init:"Startar", finish:"Klar", failed:"Misslyckades", idle:"Inaktiv", offline:"Offline", unknown:"Okänd"},
    left:"kvar", doneAt:"klar kl.", perJob:"gram för jobbet", needs:"behövs ännu", nozzle:"munstycke", bed:"bädd", target:"mål", layer:"lager", notEnough:"Räcker inte: cirka {g} g saknas", feeds:"matar {s}", materials:"Material", newMaterial:"+ Nytt material", matName:"Materialnamn", codeStart:"Kodbörjan", codeStartHint:"Koder för det här materialet börjar med {p}, t.ex. {p}-BLA-BL", matsHint:"Inbyggda material och egna material. Klicka på ett eget material för att ändra början på dess kod.", removeMat:"Ta bort", grp:{basic:"Vardag", tech:"Teknik (sluten skrivare)", hot:"Hög temperatur", support:"Support", own:"Egna", other:"Övrigt"},
    need:{enclosure:"bäst i en sluten skrivare", hardened:"härdat munstycke", dry:"torka före utskrift", hot:"kräver en högtemperaturskrivare"}, scheme:"Färgschema", schemes:{default:"Home Assistant", bambu:"Bambu mörkt", bambu_light:"Bambu ljust"}, sectionsL:"Sektioner", cardTitle:"Rubrik", bySlot:"Per fack · på spolen / behövs ännu", codePh:"Spolkod, t.ex. A-BLA-BL-2", codeHint:"Skriv koden från spolens etikett för att hitta den och sätta den i ett fack.", notFound:"Spolen {c} finns inte i lager.", newWithCode:"Lägg till ny spole {c}", toSlot:"Till fack", inSlot:"i {s}", allAbove:"Alla färger ligger över {g}.", spool1:"spole",
    spoolsN:"spolar", fromAms:"Hämta från AMS"},
  da: {title:"Filament Organiser", pausedHint:"Printet er sat på pause. Den resterende tid står stille, til det fortsætter.", failedHint:"Printet mislykkedes. Tjek printeren.", printSuggest:"Til gram uden spole foreslås den spole, der nu er på pladsen. Tjek den, før du gemmer.", fmEmpty:"Har du dine spoler i Bambu Handy eller Bambu Studio? Importér dem fra Filament Manager.", noSpoolG:"{g} g uden spole · tildel", pcL:"Farve på fremskridt", pcMode:{accent:"Accentfarve (standard)", fixed:"Én farve", thresholds:"Efter fremskridt"}, colorL:"Farve", stepFrom:"Trin {n}: fra %", stepColor:"Trin {n}: farve", smooth:"Blød overgang mellem farverne", acL:"Ramme om spolen, der printer", acMode:{accent:"Accentfarve (standard)", filament:"Filamentets farve", custom:"Egen farve"}, backup:"Sikkerhedskopi", bkTitle:"Sikkerhedskopi og gendannelse", bkHint:"En sikkerhedskopi indeholder hele lageret: spoler, mærker, materialer, skabeloner og for hver printer pladserne, printene og månedsstatistikken. Hver nat gemmes der også en sikkerhedskopi i {dir} (de seneste 7 beholdes), og Home Assistants sikkerhedskopier indeholder også lageret.", bkDownload:"Download sikkerhedskopi", bkRestore:"Gendan fra en sikkerhedskopi", bkFound:"Sikkerhedskopi fra {date}: {n} spoler, {p} print.", bkWarn:"Gendannelsen erstatter det nuværende lager. Den nuværende tilstand gemmes først, så du kan gå tilbage.", bkGo:"Gendan", bkDone:"{n} spoler gendannet. Den tidligere tilstand blev gemt som {file}.", bkBad:"Denne fil er ikke en sikkerhedskopi af denne integration.", markOrdered:"Markér som bestilt", ordered:"Bestilt {d}", kofi:"Støt på Ko-fi", overview:"Oversigt", stock:"På lager", lastPrint:"Seneste print", showMore:"Vis flere", showLess:"Vis færre", lowSpools:"Næsten tomme spoler", templates:"Skabeloner", fromTpl:"Fra skabelon", saveTpl:"Gem som skabelon", tplSaved:"Skabelon gemt: {name}", tplName:"Skabelonens navn", tplHint:"En skabelon husker alt ved en spole undtagen farven: mærke, materiale, overflade, nettovægt, pris og vægt af tom spole. Gem den i spolens detaljer, og vælg den derefter under Tilføj spole → Fra skabelon.", noTpl:"Ingen skabeloner endnu. Åbn en spole, og tryk på Gem som skabelon.", byColor:"Farve", leftPct:"{p} % tilbage", cg:{white:"Hvid", grey:"Grå", black:"Sort", beige:"Beige", brown:"Brun", red:"Rød", orange:"Orange", yellow:"Gul", green:"Grøn", turquoise:"Turkis", blue:"Blå", purple:"Lilla", pink:"Rosa"}, printHint:"Vælg den spole, der faktisk printede hver del, og ret grammene om nødvendigt. Spolerne får deres gram tilbage eller mister dem.", edited:"redigeret", stats:"Statistik", allTime:"Hele perioden", dried:"Tørret", driedToday:"I dag", dryDue:"Skal tørres", daysAgo:"for {n} dage siden", humidity:"Luftfugtighed", noData:"Ingen print i denne periode", labels:"Etiketter", labelsT:"Udskriv etiketter", labelsHint:"Etiketter med QR-kode til de markerede spoler. Udskriv dem på et ark og klip dem fra hinanden, eller én ad gangen på en etiketprinter.", sheet:"A4-ark (3 × 8)", roll:"Etiketprinter (én pr. etiket)", selAll:"Alle", selNone:"Ingen", third:"Tredje farve", collapse:"Fold sammen", fmSimilar:"en lignende spole er på lager", fmLinkTo:"Knyt til en eksisterende spole", fmAsNew:"tilføj som ny spole", camBtn:"Fra kameraet", camHint:"Hold spolen i dagslys uden blitz, fyld cirklen med filament og tryk på Optag. Blankt, silk og gennemsigtigt filament er kun omtrentligt.", camNoLive:"Live-kameraet kræver HTTPS (for eksempel Nabu Casa). Tag et billede i stedet.", camCapture:"Optag", camPhoto:"Tag et billede", camWhite:"Kalibrer på hvidt papir", camReset:"Nulstil kalibrering", camWhiteHint:"Ret cirklen mod hvidt papir i samme lys og tryk på Optag eller tag et billede.", camWhiteDone:"Hvidbalance gemt. Optag nu filamentet.", camUse:"Brug denne farve", printersL:"Printere", groupBy:"Gruppér efter",
    byMat:"Materiale", byBrand:"Mærke", byType:"Mærke + type", allBrands:"Alle mærker", noBrand:"Intet mærke", fm:"Bambu Filament Manager", fmHint:"Spoler fra Filament Manager i Bambu Handy eller Bambu Studio. Intet på dit lager overskrives: spoler, du allerede har, beholder deres vægt. Markér det, der skal tilføjes.", fmNew:"Nye spoler", fmSame:"Sandsynligvis allerede på lager", fmSameHint:"Markér for alligevel at tilføje den som en ekstra spole. Umarkeret forbindes den kun med din spole.", fmLinked:"{n} spoler er importeret før og springes over.", fmDiff:"Vægtene er forskellige, din vægt beholdes", fmDone:"{a} tilføjet, {l} forbundet.", fmUndo:"Fortryd seneste import",
    fmUndone:"{r} spoler fjernet, {k} beholdt, fordi de er brugt i mellemtiden.", fmNothing:"Intet nyt at importere.", label:"QR / NFC", labelHint:"Sæt etiketten på spolen. Scan QR-koden med Home Assistant-appen, eller skriv tagget {id} til et NFC-mærke. Efter scanningen spørger telefonen, hvilken plads spolen kom på.", print:"Udskriv", copyTag:"Kopiér tag", copied:"Kopieret", printer:"Printer", ams:"AMS og ekstern spole", low:"Ved at slippe op", shelf:"Spolehylde", history:"Print", code:"Spolekode", add:"Tilføj spole", edit:"Redigér", weigh:"Vej", save:"Gem", cancel:"Annuller", del:"Slet", archive:"Arkivér", close:"Luk", search:"Søg farve, mærke, kode…",
    none:"— ingen spole —", reports:"I AMS", unknown:"AMS melder {t}, men pladsen har ingen spole fra lageret.", changed:"AMS melder en anden farve end {n}. Er spolen skiftet?", isIt:"Er det {n}?", addAms:"Ny spole fra AMS", empty:"Tom", showEmpty:"tomme", gross:"Vægt på vægten (g)", tare:"Tom spole (g)", remember:"Husk for mærket", result:"Tilbage", revert:"Fortryd", reverted:"fortrudt", unassigned:"uden plads", printing:"printer", spools:"spoler", value:"værdi", noSpools:"Ingen spoler endnu. Tilføj den første.", confirmDel:"Slet denne spole for altid?", estimate:"skøn", scaleHint:"Læg spolen på vægten og skriv vægten. Det resterende filament beregnes ud fra den tomme spoles vægt.",
    byScale:"Efter vægt {r} tilbage ({g} − {t} tom spole)", cost:"printpris", lastCost:"pris for seneste print", costMat:"filament", costEnergy:"energi", measured:"målt", guessed:"spole uden pris, gennemsnit brugt", brands:"Mærker", newBrand:"+ Nyt mærke…", brandName:"Mærkenavn", abbr:"Forkortelse i koden", abbrHint:"Tilføjes til spolekoden, f.eks. A-BLA-{a}.", brandsHint:"Tryk på et mærke for at ændre dets forkortelse eller vægt for tom spole, eller skriv et nyt mærke.", exportCsv:"Eksportér CSV", importCsv:"Importér CSV", importTitle:"Importér spoler fra CSV", importHint:"En CSV-fil med en overskriftslinje: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. En fil fra Eksportér CSV passer, som den er. Tomme celler lader værdien være, som den er.",
    importFound:"{n} spoler i filen: {a} nye, {u} allerede på lager.", updateExisting:"Opdater spoler, der allerede er på lager", doImport:"Importér", importDone:"{a} tilføjet, {u} opdateret, {s} sprunget over.", importRow:"Række {r}: {e}", importNone:"Ingen spoler fundet i filen.", month:"Denne måned", printsN:"print", tareSrc:{spool:"vejet for denne spole", brand:"vejet for mærket", web:"kendt værdi for mærket (±10 g)", generic:"generelt skøn"}, all:"Alle", slot:"Plads", nothing:"Intet printet endnu.", ext:"Ekstern", st:{running:"Printer", pause:"På pause", prepare:"Forbereder", slicing:"Slicer", init:"Starter", finish:"Færdig", failed:"Mislykkedes", idle:"Inaktiv", offline:"Offline", unknown:"Ukendt"},
    left:"tilbage", doneAt:"færdig kl.", perJob:"gram til opgaven", needs:"mangler stadig", nozzle:"dyse", bed:"plade", target:"mål", layer:"lag", notEnough:"Ikke nok: ca. {g} g mangler", feeds:"fører {s}", materials:"Materialer", newMaterial:"+ Nyt materiale", matName:"Materialets navn", codeStart:"Kodestart", codeStartHint:"Koder for dette materiale starter med {p}, f.eks. {p}-BLA-BL", matsHint:"Indbyggede materialer og egne materialer. Klik på et eget materiale for at ændre starten på dets kode.", removeMat:"Fjern", grp:{basic:"Hverdag", tech:"Teknisk (lukket printer)", hot:"Høj temperatur", support:"Support", own:"Egne", other:"Andet"},
    need:{enclosure:"bedst i en lukket printer", hardened:"hærdet dyse", dry:"tørres før print", hot:"kræver en højtemperaturprinter"}, scheme:"Farveskema", schemes:{default:"Home Assistant", bambu:"Bambu mørk", bambu_light:"Bambu lys"}, sectionsL:"Sektioner", cardTitle:"Titel", bySlot:"Pr. plads · på spolen / mangler stadig", codePh:"Spolekode, f.eks. A-BLA-BL-2", codeHint:"Skriv koden fra spolens etiket for at finde den og sætte den på en plads.", notFound:"Spolen {c} er ikke på lager.", newWithCode:"Tilføj ny spole {c}", toSlot:"På plads", inSlot:"på {s}", allAbove:"Alle farver ligger over {g}.", spool1:"spole", spoolsN:"spoler",
    fromAms:"Hent fra AMS"},
  nb: {title:"Filament Organiser", pausedHint:"Utskriften er satt på pause. Gjenstående tid står stille til den fortsetter.", failedHint:"Utskriften mislyktes. Sjekk skriveren.", printSuggest:"For gram uten spole foreslås spolen som nå står på plassen. Sjekk den før du lagrer.", fmEmpty:"Har du spolene dine i Bambu Handy eller Bambu Studio? Importer dem fra Filament Manager.", noSpoolG:"{g} g uten spole · tildel", pcL:"Farge på fremdriften", pcMode:{accent:"Aksentfarge (standard)", fixed:"Én farge", thresholds:"Etter fremdrift"}, colorL:"Farge", stepFrom:"Trinn {n}: fra %", stepColor:"Trinn {n}: farge", smooth:"Myk overgang mellom fargene", acL:"Ramme rundt spolen som skriver ut", acMode:{accent:"Aksentfarge (standard)", filament:"Filamentets farge", custom:"Egen farge"}, backup:"Sikkerhetskopi", bkTitle:"Sikkerhetskopi og gjenoppretting", bkHint:"En sikkerhetskopi inneholder hele lageret: spoler, merker, materialer, maler og for hver skriver plassene, utskriftene og månedsstatistikken. Hver natt lagres det også en sikkerhetskopi i {dir} (de siste 7 beholdes), og sikkerhetskopiene til Home Assistant inneholder også lageret.", bkDownload:"Last ned sikkerhetskopi", bkRestore:"Gjenopprett fra en sikkerhetskopi", bkFound:"Sikkerhetskopi fra {date}: {n} spoler, {p} utskrifter.", bkWarn:"Gjenopprettingen erstatter det nåværende lageret. Den nåværende tilstanden lagres først, så du kan gå tilbake.", bkGo:"Gjenopprett", bkDone:"{n} spoler gjenopprettet. Den forrige tilstanden ble lagret som {file}.", bkBad:"Denne filen er ikke en sikkerhetskopi av denne integrasjonen.", markOrdered:"Merk som bestilt", ordered:"Bestilt {d}", kofi:"Støtt på Ko-fi", overview:"Oversikt", stock:"På lager", lastPrint:"Siste utskrift", showMore:"Vis flere", showLess:"Vis færre", lowSpools:"Nesten tomme spoler", templates:"Maler", fromTpl:"Fra mal", saveTpl:"Lagre som mal", tplSaved:"Malen er lagret: {name}", tplName:"Navn på malen", tplHint:"En mal husker alt ved en spole unntatt fargen: merke, materiale, overflate, nettovekt, pris og vekt av tom spole. Lagre den i spoledetaljene, og velg den så under Legg til spole → Fra mal.", noTpl:"Ingen maler ennå. Åpne en spole og trykk på Lagre som mal.", byColor:"Farge", leftPct:"{p} % igjen", cg:{white:"Hvit", grey:"Grå", black:"Svart", beige:"Beige", brown:"Brun", red:"Rød", orange:"Oransje", yellow:"Gul", green:"Grønn", turquoise:"Turkis", blue:"Blå", purple:"Lilla", pink:"Rosa"}, printHint:"Velg spolen som faktisk skrev ut hver del, og rett grammene om nødvendig. Spolene får grammene tilbake eller mister dem.", edited:"redigert", stats:"Statistikk", allTime:"Hele perioden", dried:"Tørket", driedToday:"I dag", dryDue:"Må tørkes", daysAgo:"for {n} dager siden", humidity:"Luftfuktighet", noData:"Ingen utskrifter i denne perioden", labels:"Etiketter", labelsT:"Skriv ut etiketter", labelsHint:"Etiketter med QR-kode for de avkryssede spolene. Skriv dem ut på et ark og klipp dem fra hverandre, eller én om gangen på en etikettskriver.", sheet:"A4-ark (3 × 8)", roll:"Etikettskriver (én per etikett)", selAll:"Alle", selNone:"Ingen", third:"Tredje farge", collapse:"Skjul", fmSimilar:"en lignende spole er på lager", fmLinkTo:"Knytt til en eksisterende spole", fmAsNew:"legg til som ny spole", camBtn:"Fra kamera", camHint:"Hold spolen i dagslys uten blits, fyll sirkelen med filament og trykk på Ta bilde. Blankt, silk og gjennomsiktig filament blir bare omtrentlig.", camNoLive:"Livekameraet krever HTTPS (for eksempel Nabu Casa). Ta et bilde i stedet.", camCapture:"Ta bilde", camPhoto:"Ta et foto", camWhite:"Kalibrer på hvitt papir", camReset:"Nullstill kalibrering", camWhiteHint:"Rett sirkelen mot hvitt papir i samme lys og trykk på Ta bilde eller ta et foto.", camWhiteDone:"Hvitbalanse lagret. Ta nå bilde av filamentet.", camUse:"Bruk denne fargen", printersL:"Printere", groupBy:"Grupper etter",
    byMat:"Materiale", byBrand:"Merke", byType:"Merke + type", allBrands:"Alle merker", noBrand:"Uten merke", fm:"Bambu Filament Manager", fmHint:"Spoler fra Filament Manager i Bambu Handy eller Bambu Studio. Ingenting på lageret ditt overskrives: spoler du allerede har, beholder vekten sin. Kryss av det som skal legges til.", fmNew:"Nye spoler", fmSame:"Sannsynligvis allerede på lager", fmSameHint:"Kryss av for likevel å legge den til som en ekstra spole. Uten avkrysning kobles den bare til spolen din.", fmLinked:"{n} spoler er importert tidligere og hoppes over.", fmDiff:"Vektene er forskjellige, din vekt beholdes", fmDone:"{a} lagt til, {l} koblet.",
    fmUndo:"Angre siste import", fmUndone:"{r} spoler fjernet, {k} beholdt fordi de er brukt i mellomtiden.", fmNothing:"Ingenting nytt å importere.", label:"QR / NFC", labelHint:"Fest etiketten på spolen. Skann QR-koden med Home Assistant-appen, eller skriv taggen {id} til et NFC-klistremerke. Etter skanningen spør telefonen hvilken plass spolen havnet på.", print:"Skriv ut", copyTag:"Kopier tagg", copied:"Kopiert", printer:"Printer", ams:"AMS og ekstern spole", low:"Snart tom", shelf:"Spolehylle", history:"Utskrifter", code:"Spolekode", add:"Legg til spole", edit:"Rediger", weigh:"Vei", save:"Lagre", cancel:"Avbryt", del:"Slett", archive:"Arkiver",
    close:"Lukk", search:"Søk farge, merke, kode…", none:"— ingen spole —", reports:"I AMS", unknown:"AMS melder {t}, men plassen har ingen spole fra lageret.", changed:"AMS melder en annen farge enn {n}. Er spolen byttet?", isIt:"Er det {n}?", addAms:"Ny spole fra AMS", empty:"Tom", showEmpty:"tomme", gross:"Vekt på vekten (g)", tare:"Tom spole (g)", remember:"Husk for merket", result:"Igjen", revert:"Angre", reverted:"angret", unassigned:"uten plass", printing:"skriver ut", spools:"spoler", value:"verdi", noSpools:"Ingen spoler ennå. Legg til den første.", confirmDel:"Slette denne spolen for godt?", estimate:"anslag", scaleHint:"Legg spolen på vekten og skriv inn vekten. Gjenværende filament regnes ut fra vekten av den tomme spolen.",
    byScale:"Etter vekt {r} igjen ({g} − {t} tom spole)", cost:"utskriftskostnad", lastCost:"kostnad for siste utskrift", costMat:"filament", costEnergy:"energi", measured:"målt", guessed:"spole uten pris, snitt brukt", brands:"Merker", newBrand:"+ Nytt merke…", brandName:"Merkenavn", abbr:"Forkortelse i koden", abbrHint:"Legges til i spolekoden, f.eks. A-BLA-{a}.", brandsHint:"Trykk på et merke for å endre forkortelsen eller vekten for tom spole, eller skriv et nytt merke.", exportCsv:"Eksporter CSV", importCsv:"Importer CSV", importTitle:"Importer spoler fra CSV", importHint:"En CSV-fil med en overskriftsrad: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. En fil fra Eksporter CSV passer som den er. Tomme celler lar verdien være som den er.",
    importFound:"{n} spoler i filen: {a} nye, {u} allerede på lager.", updateExisting:"Oppdater spoler som allerede er på lager", doImport:"Importer", importDone:"{a} lagt til, {u} oppdatert, {s} hoppet over.", importRow:"Rad {r}: {e}", importNone:"Fant ingen spoler i filen.", month:"Denne måneden", printsN:"utskrifter", tareSrc:{spool:"veid for denne spolen", brand:"veid for merket", web:"kjent verdi for merket (±10 g)", generic:"generelt anslag"}, all:"Alle", slot:"Plass", nothing:"Ingenting skrevet ut ennå.", ext:"Ekstern", st:{running:"Skriver ut", pause:"På pause", prepare:"Forbereder", slicing:"Slicer", init:"Starter", finish:"Ferdig", failed:"Mislyktes", idle:"Inaktiv", offline:"Frakoblet", unknown:"Ukjent"},
    left:"igjen", doneAt:"ferdig kl.", perJob:"gram for jobben", needs:"trengs fortsatt", nozzle:"dyse", bed:"plate", target:"mål", layer:"lag", notEnough:"Ikke nok: omtrent {g} g mangler", feeds:"mater {s}", materials:"Materialer", newMaterial:"+ Nytt materiale", matName:"Navn på materialet", codeStart:"Kodestart", codeStartHint:"Koder for dette materialet starter med {p}, f.eks. {p}-BLA-BL", matsHint:"Innebygde materialer og egne materialer. Klikk på et eget materiale for å endre starten på koden.", removeMat:"Fjern", grp:{basic:"Hverdag", tech:"Teknisk (lukket printer)", hot:"Høy temperatur", support:"Støtte", own:"Egne", other:"Annet"},
    need:{enclosure:"best i en lukket printer", hardened:"herdet dyse", dry:"tørkes før utskrift", hot:"krever en høytemperaturprinter"}, scheme:"Fargeskjema", schemes:{default:"Home Assistant", bambu:"Bambu mørk", bambu_light:"Bambu lys"}, sectionsL:"Seksjoner", cardTitle:"Tittel", bySlot:"Per plass · på spolen / trengs fortsatt", codePh:"Spolekode, f.eks. A-BLA-BL-2", codeHint:"Skriv koden fra spolens etikett for å finne den og sette den på en plass.", notFound:"Spolen {c} er ikke på lager.", newWithCode:"Legg til ny spole {c}", toSlot:"Til plass", inSlot:"på {s}", allAbove:"Alle farger er over {g}.", spool1:"spole", spoolsN:"spoler",
    fromAms:"Hent fra AMS"},
  fi: {title:"Filament Organiser", pausedHint:"Tulostus on tauolla. Jäljellä oleva aika ei kulu ennen kuin se jatkuu.", failedHint:"Tulostus epäonnistui. Tarkista tulostin.", printSuggest:"Grammoille ilman kelaa ehdotetaan kelaa, joka on nyt paikassa. Tarkista se ennen tallennusta.", fmEmpty:"Pidätkö kelat Bambu Handyssa tai Bambu Studiossa? Tuo ne Filament Managerista.", noSpoolG:"{g} g ilman kelaa · määritä", pcL:"Edistymisen väri", pcMode:{accent:"Korostusväri (oletus)", fixed:"Yksi väri", thresholds:"Edistymisen mukaan"}, colorL:"Väri", stepFrom:"Vaihe {n}: alkaen %", stepColor:"Vaihe {n}: väri", smooth:"Pehmeä siirtymä värien välillä", acL:"Tulostavan kelan kehys", acMode:{accent:"Korostusväri (oletus)", filament:"Filamentin väri", custom:"Oma väri"}, backup:"Varmuuskopio", bkTitle:"Varmuuskopiointi ja palautus", bkHint:"Varmuuskopio sisältää koko varaston: kelat, merkit, materiaalit, mallipohjat sekä jokaisen tulostimen paikat, tulostukset ja kuukausitilastot. Joka yö varmuuskopiotiedosto tallennetaan myös kansioon {dir} (7 viimeisintä säilytetään), ja Home Assistantin varmuuskopiot sisältävät myös varaston.", bkDownload:"Lataa varmuuskopio", bkRestore:"Palauta varmuuskopiosta", bkFound:"Varmuuskopio {date}: {n} kelaa, {p} tulostusta.", bkWarn:"Palautus korvaa nykyisen varaston. Nykyinen tila tallennetaan ensin, joten voit palata takaisin.", bkGo:"Palauta", bkDone:"{n} kelaa palautettu. Edellinen tila tallennettiin nimellä {file}.", bkBad:"Tämä tiedosto ei ole tämän integraation varmuuskopio.", markOrdered:"Merkitse tilatuksi", ordered:"Tilattu {d}", kofi:"Tue Ko-fissa", overview:"Yleiskatsaus", stock:"Varastossa", lastPrint:"Edellinen tulostus", showMore:"Näytä lisää", showLess:"Näytä vähemmän", lowSpools:"Lähes tyhjät kelat", templates:"Mallit", fromTpl:"Mallista", saveTpl:"Tallenna malliksi", tplSaved:"Malli tallennettu: {name}", tplName:"Mallin nimi", tplHint:"Malli muistaa kelasta kaiken paitsi värin: merkin, materiaalin, pinnan, nettopainon, hinnan ja tyhjän kelan painon. Tallenna se kelan tiedoissa ja valitse se sitten kohdassa Lisää kela → Mallista.", noTpl:"Ei vielä malleja. Avaa kela ja napauta Tallenna malliksi.", byColor:"Väri", leftPct:"{p} % jäljellä", cg:{white:"Valkoinen", grey:"Harmaa", black:"Musta", beige:"Beige", brown:"Ruskea", red:"Punainen", orange:"Oranssi", yellow:"Keltainen", green:"Vihreä", turquoise:"Turkoosi", blue:"Sininen", purple:"Violetti", pink:"Pinkki"}, printHint:"Valitse kela, joka todella tulosti kunkin osan, ja korjaa grammat tarvittaessa. Kelat saavat grammat takaisin tai menettävät ne.", edited:"muokattu", stats:"Tilastot", allTime:"Koko aika", dried:"Kuivattu", driedToday:"Tänään", dryDue:"Kuivattava", daysAgo:"{n} päivää sitten", humidity:"Kosteus", noData:"Ei tulostuksia tällä jaksolla", labels:"Tarrat", labelsT:"Tulosta tarrat", labelsHint:"QR-koodilla varustetut tarrat valituille keloille. Tulosta ne arkille ja leikkaa irti, tai yksi kerrallaan tarratulostimella.", sheet:"A4-arkki (3 × 8)", roll:"Tarratulostin (yksi tarra kerrallaan)", selAll:"Kaikki", selNone:"Ei mitään", third:"Kolmas väri", collapse:"Pienennä", fmSimilar:"varastossa on samanlainen kela", fmLinkTo:"Yhdistä olemassa olevaan kelaan", fmAsNew:"lisää uutena kelana", camBtn:"Kamerasta", camHint:"Pidä kelaa päivänvalossa ilman salamaa, täytä ympyrä filamentilla ja napauta Kuvaa. Kiiltävä, silk- ja läpinäkyvä filamentti on vain likimääräinen.", camNoLive:"Livekamera vaatii HTTPS:n (esimerkiksi Nabu Casa). Ota sen sijaan valokuva.", camCapture:"Kuvaa", camPhoto:"Ota valokuva", camWhite:"Kalibroi valkoisella paperilla", camReset:"Nollaa kalibrointi", camWhiteHint:"Suuntaa ympyrä valkoiseen paperiin samassa valossa ja napauta Kuvaa tai ota valokuva.", camWhiteDone:"Valkotasapaino tallennettu. Kuvaa nyt filamentti.", camUse:"Käytä tätä väriä", printersL:"Tulostimet", groupBy:"Ryhmittely", byMat:"Materiaali",
    byBrand:"Merkki", byType:"Merkki + tyyppi", allBrands:"Kaikki merkit", noBrand:"Ei merkkiä", fm:"Bambu Filament Manager", fmHint:"Kelat Bambu Handyn tai Bambu Studion Filament Managerista. Mitään varastossasi ei korvata: olemassa olevat kelat säilyttävät painonsa. Valitse, mitä lisätään.", fmNew:"Uudet kelat", fmSame:"Luultavasti jo varastossa", fmSameHint:"Valitse, jos haluat silti lisätä sen uutena kelana. Valitsematta se vain linkitetään kelaasi.", fmLinked:"{n} kelaa on tuotu aiemmin, ja ne ohitetaan.", fmDiff:"Painot eroavat, sinun painosi säilyy", fmDone:"Lisätty {a}, linkitetty {l}.", fmUndo:"Peru viimeisin tuonti", fmUndone:"Poistettu {r} kelaa, {k} säilytetty, koska niitä on käytetty sillä välin.",
    fmNothing:"Ei mitään uutta tuotavaksi.", label:"QR / NFC", labelHint:"Kiinnitä tarra kelaan. Skannaa QR-koodi Home Assistant -sovelluksella tai kirjoita tagi {id} NFC-tarraan. Skannauksen jälkeen puhelin kysyy, mihin paikkaan kela meni.", print:"Tulosta", copyTag:"Kopioi tagi", copied:"Kopioitu", printer:"Tulostin", ams:"AMS ja ulkoinen kela", low:"Loppumassa", shelf:"Kelahylly", history:"Tulostukset", code:"Kelakoodi", add:"Lisää kela", edit:"Muokkaa", weigh:"Punnitse", save:"Tallenna", cancel:"Peruuta", del:"Poista", archive:"Arkistoi", close:"Sulje", search:"Hae väriä, merkkiä, koodia…", none:"— ei kelaa —", reports:"AMS:ssä", unknown:"AMS ilmoittaa {t}, mutta paikassa ei ole kelaa varastosta.",
    changed:"AMS ilmoittaa eri värin kuin {n}. Vaihdettiinko kela?", isIt:"Onko se {n}?", addAms:"Uusi kela AMS:stä", empty:"Tyhjä", showEmpty:"tyhjät", gross:"Paino vaa'alla (g)", tare:"Tyhjä kela (g)", remember:"Muista merkille", result:"Jäljellä", revert:"Peru", reverted:"peruttu", unassigned:"ilman paikkaa", printing:"tulostaa", spools:"kelaa", value:"arvo", noSpools:"Ei vielä keloja. Lisää ensimmäinen.", confirmDel:"Poistetaanko tämä kela pysyvästi?", estimate:"arvio", scaleHint:"Aseta kela vaa'alle ja kirjoita paino. Jäljellä oleva filamentti lasketaan tyhjän kelan painon avulla.", byScale:"Painon mukaan jäljellä {r} ({g} − {t} tyhjä kela)",
    cost:"tulostuksen hinta", lastCost:"viimeisimmän tulostuksen hinta", costMat:"filamentti", costEnergy:"energia", measured:"mitattu", guessed:"kela ilman hintaa, käytetty keskiarvoa", brands:"Merkit", newBrand:"+ Uusi merkki…", brandName:"Merkin nimi", abbr:"Lyhenne koodissa", abbrHint:"Lisätään kelakoodiin, esim. A-BLA-{a}.", brandsHint:"Napauta merkkiä muuttaaksesi sen lyhennettä tai tyhjän kelan painoa, tai kirjoita uusi merkki.", exportCsv:"Vie CSV", importCsv:"Tuo CSV", importTitle:"Tuo keloja CSV-tiedostosta", importHint:"CSV-tiedosto, jossa on otsikkorivi: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Vie CSV -toiminnolla tehty tiedosto sopii sellaisenaan. Tyhjät solut jättävät arvon ennalleen.",
    importFound:"Tiedostossa {n} kelaa: {a} uutta, {u} jo varastossa.", updateExisting:"Päivitä kelat, jotka ovat jo varastossa", doImport:"Tuo", importDone:"Lisätty {a}, päivitetty {u}, ohitettu {s}.", importRow:"Rivi {r}: {e}", importNone:"Tiedostosta ei löytynyt keloja.", month:"Tämä kuukausi", printsN:"tulostusta", tareSrc:{spool:"punnittu tälle kelalle", brand:"punnittu merkille", web:"merkin tunnettu arvo (±10 g)", generic:"yleinen arvio"}, all:"Kaikki", slot:"Paikka", nothing:"Ei vielä tulostuksia.", ext:"Ulkoinen", st:{running:"Tulostaa", pause:"Tauolla", prepare:"Valmistelee", slicing:"Viipaloi", init:"Käynnistyy", finish:"Valmis", failed:"Epäonnistui", idle:"Joutilas", offline:"Ei yhteyttä", unknown:"Tuntematon"},
    left:"jäljellä", doneAt:"valmis klo", perJob:"grammaa työhön", needs:"tarvitaan vielä", nozzle:"suutin", bed:"alusta", target:"tavoite", layer:"kerros", notEnough:"Ei riitä: noin {g} g puuttuu", feeds:"syöttää {s}", materials:"Materiaalit", newMaterial:"+ Uusi materiaali", matName:"Materiaalin nimi", codeStart:"Koodin alku", codeStartHint:"Tämän materiaalin koodit alkavat {p}, esim. {p}-BLA-BL", matsHint:"Sisäänrakennetut ja omat materiaalit. Napsauta omaa materiaalia muuttaaksesi sen koodin alkua.", removeMat:"Poista", grp:{basic:"Arkikäyttö", tech:"Tekniset (suljettu tulostin)", hot:"Korkea lämpötila", support:"Tuki", own:"Omat", other:"Muut"},
    need:{enclosure:"parhaiten suljetussa tulostimessa", hardened:"karkaistu suutin", dry:"kuivaa ennen tulostusta", hot:"vaatii korkean lämpötilan tulostimen"}, scheme:"Värimaailma", schemes:{default:"Home Assistant", bambu:"Bambu tumma", bambu_light:"Bambu vaalea"}, sectionsL:"Osiot", cardTitle:"Otsikko", bySlot:"Paikoittain · kelalla / tarvitaan vielä", codePh:"Kelakoodi, esim. A-BLA-BL-2", codeHint:"Kirjoita kelan tarran koodi löytääksesi kelan ja asettaaksesi sen paikkaan.", notFound:"Kelaa {c} ei ole varastossa.", newWithCode:"Lisää uusi kela {c}", toSlot:"Paikkaan", inSlot:"paikassa {s}", allAbove:"Kaikki värit ovat yli {g}.",
    spool1:"kela", spoolsN:"kelaa", fromAms:"Lataa AMS:stä"},
  is: {title:"Filament Organiser", pausedHint:"Prentun er í biðstöðu. Tíminn sem eftir er stendur í stað þar til hún heldur áfram.", failedHint:"Prentun mistókst. Athugaðu prentarann.", printSuggest:"Fyrir grömm án spólu er stungið upp á spólunni sem er nú í hólfinu. Athugaðu hana áður en þú vistar.", fmEmpty:"Heldurðu utan um spólurnar í Bambu Handy eða Bambu Studio? Fluttu þær inn úr Filament Manager.", noSpoolG:"{g} g án spólu · úthluta", pcL:"Litur framvindu", pcMode:{accent:"Áherslulitur (sjálfgefið)", fixed:"Einn litur", thresholds:"Eftir framvindu"}, colorL:"Litur", stepFrom:"Þrep {n}: frá %", stepColor:"Þrep {n}: litur", smooth:"Mjúk skipti milli lita", acL:"Rammi keflisins sem prentar", acMode:{accent:"Áherslulitur (sjálfgefið)", filament:"Litur filamentsins", custom:"Eigin litur"}, backup:"Öryggisafrit", bkTitle:"Öryggisafrit og endurheimt", bkHint:"Öryggisafrit geymir allan lagerinn: kefli, vörumerki, efni, sniðmát og fyrir hvern prentara raufar, prentanir og mánaðartölfræði. Á hverri nóttu er líka vistuð afritsskrá í {dir} (síðustu 7 eru geymdar), og öryggisafrit Home Assistant innihalda líka lagerinn.", bkDownload:"Sækja öryggisafrit", bkRestore:"Endurheimta úr öryggisafriti", bkFound:"Öryggisafrit frá {date}: {n} kefli, {p} prentanir.", bkWarn:"Endurheimt kemur í stað núverandi lagers. Núverandi staða er vistuð fyrst svo þú getur farið til baka.", bkGo:"Endurheimta", bkDone:"{n} kefli endurheimt. Fyrri staða var vistuð sem {file}.", bkBad:"Þessi skrá er ekki öryggisafrit af þessari samþættingu.", markOrdered:"Merkja sem pantað", ordered:"Pantað {d}", kofi:"Styðja á Ko-fi", overview:"Yfirlit", stock:"Á lager", lastPrint:"Síðasta prentun", showMore:"Sýna meira", showLess:"Sýna minna", lowSpools:"Næstum tóm kefli", templates:"Sniðmát", fromTpl:"Úr sniðmáti", saveTpl:"Vista sem sniðmát", tplSaved:"Sniðmát vistað: {name}", tplName:"Heiti sniðmáts", tplHint:"Sniðmát geymir allt um kefli nema litinn: vörumerki, efni, áferð, nettóþyngd, verð og þyngd tóms keflis. Vistaðu það í upplýsingum keflisins og veldu það svo í Bæta við kefli → Úr sniðmáti.", noTpl:"Engin sniðmát enn. Opnaðu kefli og ýttu á Vista sem sniðmát.", byColor:"Litur", leftPct:"{p} % eftir", cg:{white:"Hvítt", grey:"Grátt", black:"Svart", beige:"Drapplitað", brown:"Brúnt", red:"Rautt", orange:"Appelsínugult", yellow:"Gult", green:"Grænt", turquoise:"Grænblátt", blue:"Blátt", purple:"Fjólublátt", pink:"Bleikt"}, printHint:"Veldu keflið sem prentaði í raun hvern hluta og leiðréttu grömmin ef þarf. Keflin fá grömmin til baka eða missa þau.", edited:"breytt", stats:"Tölfræði", allTime:"Allur tíminn", dried:"Þurrkað", driedToday:"Í dag", dryDue:"Þarf að þurrka", daysAgo:"fyrir {n} dögum", humidity:"Rakastig", noData:"Engar prentanir á þessu tímabili", labels:"Merkimiðar", labelsT:"Prenta merkimiða", labelsHint:"Merkimiðar með QR-kóða fyrir keflin sem hakað er við. Prentaðu þá á blað og klipptu í sundur, eða einn í einu á miðaprentara.", sheet:"A4-blað (3 × 8)", roll:"Miðaprentari (einn í einu)", selAll:"Öll", selNone:"Ekkert", third:"Þriðji litur", collapse:"Fella saman", fmSimilar:"svipað kefli er á lager", fmLinkTo:"Tengja við kefli sem er til", fmAsNew:"bæta við sem nýju kefli", camBtn:"Úr myndavél", camHint:"Haltu keflinu í dagsbirtu án flass, fylltu hringinn með filamenti og ýttu á Taka. Glansandi, silk og gegnsætt filament verður aðeins nálægt.", camNoLive:"Lifandi myndavél þarf HTTPS (til dæmis Nabu Casa). Taktu frekar mynd.", camCapture:"Taka", camPhoto:"Taka mynd", camWhite:"Kvarða á hvítum pappír", camReset:"Hreinsa kvörðun", camWhiteHint:"Beindu hringnum að hvítum pappír í sömu birtu og ýttu á Taka eða taktu mynd.", camWhiteDone:"Hvítjöfnun vistuð. Taktu nú mynd af filamentinu.", camUse:"Nota þennan lit", printersL:"Prentarar", groupBy:"Flokka eftir", byMat:"Efni",
    byBrand:"Vörumerki", byType:"Vörumerki + gerð", allBrands:"Öll vörumerki", noBrand:"Ekkert vörumerki", fm:"Bambu Filament Manager", fmHint:"Kefli úr Filament Manager í Bambu Handy eða Bambu Studio. Engu á lagernum þínum er skrifað yfir: kefli sem þú átt nú þegar halda þyngd sinni. Hakaðu við það sem á að bæta við.", fmNew:"Ný kefli", fmSame:"Líklega þegar á lager", fmSameHint:"Hakaðu við til að bæta því samt við sem öðru kefli. Án haks er það aðeins tengt við keflið þitt.", fmLinked:"{n} kefli voru flutt inn áður og er sleppt.", fmDiff:"Þyngdir eru ólíkar, þín þyngd helst", fmDone:"Bætt við {a}, tengd {l}.", fmUndo:"Afturkalla síðasta innflutning",
    fmUndone:"Fjarlægði {r} kefli, {k} haldið því þau voru notuð í millitíðinni.", fmNothing:"Ekkert nýtt til að flytja inn.", label:"QR / NFC", labelHint:"Límdu merkimiðann á keflið. Skannaðu QR-kóðann með Home Assistant-forritinu, eða skrifaðu merkið {id} á NFC-límmiða. Eftir skönnun spyr síminn í hvaða hólf keflið fór.", print:"Prenta", copyTag:"Afrita merki", copied:"Afritað", printer:"Prentari", ams:"AMS og ytra kefli", low:"Að klárast", shelf:"Keflahilla", history:"Prentanir", code:"Keflakóði", add:"Bæta við kefli", edit:"Breyta", weigh:"Vigta", save:"Vista", cancel:"Hætta við", del:"Eyða", archive:"Setja í safn", close:"Loka", search:"Leita að lit, vörumerki, kóða…",
    none:"— ekkert kefli —", reports:"Í AMS", unknown:"AMS tilkynnir {t}, en hólfið er ekki með kefli af lager.", changed:"AMS tilkynnir annan lit en {n}. Var skipt um kefli?", isIt:"Er það {n}?", addAms:"Nýtt kefli úr AMS", empty:"Tómt", showEmpty:"tóm", gross:"Þyngd á vog (g)", tare:"Tómt kefli (g)", remember:"Muna fyrir vörumerki", result:"Eftir", revert:"Afturkalla", reverted:"afturkallað", unassigned:"án hólfs", printing:"prentar", spools:"kefli", value:"virði", noSpools:"Engin kefli enn. Bættu við því fyrsta.", confirmDel:"Eyða þessu kefli endanlega?", estimate:"áætlun", scaleHint:"Settu keflið á vogina og sláðu inn þyngdina. Eftirstandandi filament er reiknað út frá þyngd tóma keflisins.",
    byScale:"Samkvæmt þyngd eru {r} eftir ({g} − {t} tómt kefli)", cost:"prentkostnaður", lastCost:"kostnaður síðustu prentunar", costMat:"filament", costEnergy:"orka", measured:"mælt", guessed:"kefli án verðs, meðaltal notað", brands:"Vörumerki", newBrand:"+ Nýtt vörumerki…", brandName:"Heiti vörumerkis", abbr:"Skammstöfun í kóða", abbrHint:"Bætt við keflakóðann, t.d. A-BLA-{a}.", brandsHint:"Ýttu á vörumerki til að breyta skammstöfun þess eða þyngd tóms keflis, eða sláðu inn nýtt vörumerki.", exportCsv:"Flytja út CSV", importCsv:"Flytja inn CSV", importTitle:"Flytja inn kefli úr CSV", importHint:"CSV-skrá með fyrirsagnarlínu: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Skrá úr Flytja út CSV passar eins og hún er. Auðir reitir láta gildið haldast óbreytt.",
    importFound:"{n} kefli í skránni: {a} ný, {u} þegar á lager.", updateExisting:"Uppfæra kefli sem eru þegar á lager", doImport:"Flytja inn", importDone:"Bætt við {a}, uppfærð {u}, sleppt {s}.", importRow:"Lína {r}: {e}", importNone:"Engin kefli fundust í skránni.", month:"Þessi mánuður", printsN:"prentanir", tareSrc:{spool:"vigtað fyrir þetta kefli", brand:"vigtað fyrir vörumerkið", web:"þekkt gildi vörumerkisins (±10 g)", generic:"almenn áætlun"}, all:"Allt", slot:"Hólf", nothing:"Ekkert prentað enn.", ext:"Ytra", st:{running:"Prentar", pause:"Í biðstöðu", prepare:"Undirbýr", slicing:"Sneiðir", init:"Ræsir", finish:"Lokið", failed:"Mistókst", idle:"Aðgerðalaus", offline:"Ótengdur", unknown:"Óþekkt"},
    left:"eftir", doneAt:"tilbúið kl.", perJob:"grömm fyrir verkið", needs:"þarf enn", nozzle:"stútur", bed:"plata", target:"markmið", layer:"lag", notEnough:"Dugar ekki: um {g} g vantar", feeds:"matar {s}", materials:"Efni", newMaterial:"+ Nýtt efni", matName:"Heiti efnis", codeStart:"Upphaf kóða", codeStartHint:"Kóðar þessa efnis byrja á {p}, t.d. {p}-BLA-BL", matsHint:"Innbyggð efni og eigin efni. Smelltu á eigið efni til að breyta upphafi kóða þess.", removeMat:"Fjarlægja", grp:{basic:"Daglegt", tech:"Tæknileg (lokaður prentari)", hot:"Hár hiti", support:"Stoðefni", own:"Eigin", other:"Annað"}, need:{enclosure:"best í lokuðum prentara", hardened:"hertur stútur", dry:"þurrka fyrir prentun", hot:"þarf prentara fyrir háan hita"},
    scheme:"Litaþema", schemes:{default:"Home Assistant", bambu:"Bambu dökkt", bambu_light:"Bambu ljóst"}, sectionsL:"Hlutar", cardTitle:"Titill", bySlot:"Eftir hólfum · á kefli / þarf enn", codePh:"Keflakóði, t.d. A-BLA-BL-2", codeHint:"Sláðu inn kóðann af merkimiða keflisins til að finna það og setja í hólf.", notFound:"Keflið {c} er ekki á lager.", newWithCode:"Bæta við nýju kefli {c}", toSlot:"Í hólf", inSlot:"í {s}", allAbove:"Allir litir eru yfir {g}.", spool1:"kefli", spoolsN:"kefli", fromAms:"Sækja úr AMS"},
  uk: {title:"Filament Organiser", pausedHint:"Друк призупинено. Залишок часу стоїть, доки друк не продовжиться.", failedHint:"Друк не вдався. Перевірте принтер.", printSuggest:"Для грамів без котушки запропоновано котушку, що зараз у слоті. Перевірте її перед збереженням.", fmEmpty:"Ведете котушки в Bambu Handy або Bambu Studio? Імпортуйте їх із Filament Manager.", noSpoolG:"{g} г без котушки · призначити", pcL:"Колір прогресу", pcMode:{accent:"Акцентний колір (типово)", fixed:"Один колір", thresholds:"За прогресом"}, colorL:"Колір", stepFrom:"Крок {n}: від %", stepColor:"Крок {n}: колір", smooth:"Плавний перехід між кольорами", acL:"Рамка котушки, що друкує", acMode:{accent:"Акцентний колір (типово)", filament:"Колір філаменту", custom:"Власний колір"}, backup:"Резервна копія", bkTitle:"Резервне копіювання та відновлення", bkHint:"Резервна копія містить увесь склад: котушки, бренди, матеріали, шаблони, а для кожного принтера слоти, друки та місячну статистику. Щоночі файл резервної копії також зберігається в {dir} (останні 7 зберігаються), і резервні копії Home Assistant теж містять склад.", bkDownload:"Завантажити резервну копію", bkRestore:"Відновити з резервної копії", bkFound:"Резервна копія від {date}: {n} котушок, {p} друків.", bkWarn:"Відновлення замінює поточний склад. Поточний стан спершу зберігається, тож можна повернутися.", bkGo:"Відновити", bkDone:"Відновлено {n} котушок. Попередній стан збережено як {file}.", bkBad:"Цей файл не є резервною копією цієї інтеграції.", markOrdered:"Позначити як замовлене", ordered:"Замовлено {d}", kofi:"Підтримати на Ko-fi", overview:"Огляд", stock:"На складі", lastPrint:"Останній друк", showMore:"Показати більше", showLess:"Показати менше", lowSpools:"Майже порожні котушки", templates:"Шаблони", fromTpl:"Із шаблону", saveTpl:"Зберегти як шаблон", tplSaved:"Шаблон збережено: {name}", tplName:"Назва шаблону", tplHint:"Шаблон зберігає все про котушку, крім кольору: бренд, матеріал, поверхню, вагу нетто, ціну та вагу порожньої котушки. Збережіть його в деталях котушки, потім виберіть у Додати котушку → Із шаблону.", noTpl:"Шаблонів ще немає. Відкрийте котушку й натисніть Зберегти як шаблон.", byColor:"Колір", leftPct:"Залишилось {p} %", cg:{white:"Білий", grey:"Сірий", black:"Чорний", beige:"Бежевий", brown:"Коричневий", red:"Червоний", orange:"Помаранчевий", yellow:"Жовтий", green:"Зелений", turquoise:"Бірюзовий", blue:"Синій", purple:"Фіолетовий", pink:"Рожевий"}, printHint:"Виберіть котушку, яка справді друкувала кожну частину, і за потреби виправте грами. Котушки отримають грами назад або втратять їх.", edited:"змінено", stats:"Статистика", allTime:"За весь час", dried:"Висушено", driedToday:"Сьогодні", dryDue:"Висушити", daysAgo:"{n} днів тому", humidity:"Вологість", noData:"Немає друків за цей період", labels:"Етикетки", labelsT:"Друк етикеток", labelsHint:"Етикетки з QR-кодом для позначених котушок. Надрукуйте їх на аркуші й розріжте або по одній на принтері етикеток.", sheet:"Аркуш A4 (3 × 8)", roll:"Принтер етикеток (по одній)", selAll:"Усі", selNone:"Жодної", third:"Третій колір", collapse:"Згорнути", fmSimilar:"схожа котушка є на складі", fmLinkTo:"Зв’язати з наявною котушкою", fmAsNew:"додати як нову котушку", camBtn:"З камери", camHint:"Тримайте котушку при денному світлі без спалаху, заповніть коло філаментом і натисніть Зняти. Блискучий, шовковий і прозорий філамент визначається лише приблизно.", camNoLive:"Жива камера потребує HTTPS (наприклад, Nabu Casa). Натомість зробіть фото.", camCapture:"Зняти", camPhoto:"Зробити фото", camWhite:"Калібрувати на білому папері", camReset:"Скинути калібрування", camWhiteHint:"Наведіть коло на білий папір при тому самому світлі й натисніть Зняти або зробіть фото.", camWhiteDone:"Баланс білого збережено. Тепер зніміть філамент.", camUse:"Використати цей колір", printersL:"Принтери", groupBy:"Групувати за", byMat:"Матеріал", byBrand:"Бренд", byType:"Бренд + тип", allBrands:"Усі бренди", noBrand:"Без бренду", fm:"Bambu Filament Manager", fmHint:"Котушки з Filament Manager у Bambu Handy або Bambu Studio. На вашому складі нічого не перезаписується: наявні котушки зберігають свою вагу. Позначте, що слід додати.", fmNew:"Нові котушки", fmSame:"Імовірно, вже на складі", fmSameHint:"Позначте, щоб усе одно додати як ще одну котушку. Без позначки її лише буде зв’язано з вашою котушкою.", fmLinked:"{n} котушок уже імпортовано раніше, їх пропущено.", fmDiff:"Вага відрізняється, ваша вага зберігається", fmDone:"Додано {a}, зв’язано {l}.", fmUndo:"Скасувати останній імпорт", fmUndone:"Видалено {r} котушок, {k} залишено, бо їх тим часом використали.", fmNothing:"Нічого нового для імпорту.", label:"QR / NFC", labelHint:"Наклейте етикетку на котушку. Скануйте QR-код застосунком Home Assistant або запишіть тег {id} на NFC-наклейку. Після сканування телефон запитає, в який слот пішла котушка.", print:"Друкувати", copyTag:"Копіювати тег", copied:"Скопійовано", printer:"Принтер", ams:"AMS і зовнішня котушка", low:"Закінчується", shelf:"Полиця котушок", history:"Друки", code:"Код котушки", add:"Додати котушку", edit:"Змінити", weigh:"Зважити", save:"Зберегти", cancel:"Скасувати", del:"Видалити", archive:"В архів", close:"Закрити", search:"Пошук кольору, бренду, коду…", none:"— без котушки —", reports:"В AMS", unknown:"AMS повідомляє {t}, але в слоті немає котушки зі складу.", changed:"AMS повідомляє інший колір, ніж {n}. Котушку замінили?", isIt:"Це {n}?", addAms:"Нова котушка з AMS", empty:"Порожня", showEmpty:"порожні", gross:"Вага на вагах (г)", tare:"Порожня котушка (г)", remember:"Запам’ятати для бренду", result:"Залишок", revert:"Скасувати", reverted:"скасовано", unassigned:"без слота", printing:"друкує", spools:"котушок", value:"вартість", noSpools:"Котушок ще немає. Додайте першу.", confirmDel:"Видалити цю котушку назавжди?", estimate:"оцінка", scaleHint:"Покладіть котушку на ваги й введіть вагу. Залишок філаменту обчислюється з ваги порожньої котушки.", byScale:"За вагою залишилось {r} ({g} − {t} порожня котушка)", cost:"вартість друку", lastCost:"вартість останнього друку", costMat:"філамент", costEnergy:"енергія", measured:"виміряно", guessed:"котушка без ціни, використано середню", brands:"Бренди", newBrand:"+ Новий бренд…", brandName:"Назва бренду", abbr:"Скорочення в коді", abbrHint:"Додається до коду котушки, напр. A-BLA-{a}.", brandsHint:"Натисніть бренд, щоб змінити його скорочення або вагу порожньої котушки, або введіть новий бренд.", exportCsv:"Експорт CSV", importCsv:"Імпорт CSV", importTitle:"Імпорт котушок із CSV", importHint:"CSV-файл із рядком заголовків: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Файл з Експорт CSV підходить як є. Порожні клітинки залишають значення без змін.", importFound:"{n} котушок у файлі: {a} нових, {u} уже на складі.", updateExisting:"Оновити котушки, які вже є на складі", doImport:"Імпортувати", importDone:"Додано {a}, оновлено {u}, пропущено {s}.", importRow:"Рядок {r}: {e}", importNone:"У файлі не знайдено котушок.", month:"Цей місяць", printsN:"друків", tareSrc:{spool:"зважено для цієї котушки", brand:"зважено для бренду", web:"відоме значення для бренду (±10 г)", generic:"загальна оцінка"}, all:"Усі", slot:"Слот", nothing:"Ще нічого не надруковано.", ext:"Зовнішня", st:{running:"Друкує", pause:"Призупинено", prepare:"Підготовка", slicing:"Нарізка", init:"Запуск", finish:"Завершено", failed:"Помилка", idle:"Простій", offline:"Офлайн", unknown:"Невідомо"}, left:"залишилось", doneAt:"готово о", perJob:"грамів на завдання", needs:"ще потрібно", nozzle:"сопло", bed:"стіл", target:"ціль", layer:"шар", notEnough:"Недостатньо: бракує близько {g} г", feeds:"подає {s}", materials:"Матеріали", newMaterial:"+ Новий матеріал", matName:"Назва матеріалу", codeStart:"Початок коду", codeStartHint:"Коди цього матеріалу починаються з {p}, напр. {p}-BLA-BL", matsHint:"Вбудовані та власні матеріали. Натисніть власний матеріал, щоб змінити початок його коду.", removeMat:"Видалити", grp:{basic:"Повсякденні", tech:"Інженерні (закритий принтер)", hot:"Високотемпературні", support:"Підтримки", own:"Власні", other:"Інше"}, need:{enclosure:"найкраще в закритому принтері", hardened:"загартоване сопло", dry:"висушити перед друком", hot:"потрібен високотемпературний принтер"}, scheme:"Колірна схема", schemes:{default:"Home Assistant", bambu:"Bambu темна", bambu_light:"Bambu світла"}, sectionsL:"Розділи", cardTitle:"Заголовок", bySlot:"За слотом · на котушці / ще потрібно", codePh:"Код котушки, напр. A-BLA-BL-2", codeHint:"Введіть код з етикетки котушки, щоб знайти її та поставити в слот.", notFound:"Котушки {c} немає на складі.", newWithCode:"Додати нову котушку {c}", toSlot:"У слот", inSlot:"у {s}", allAbove:"Усі кольори вище {g}.", spool1:"котушка", spoolsN:"котушок", fromAms:"Завантажити з AMS"},
  hu: {title:"Filament Organiser", pausedHint:"Nyomtatás szüneteltetve. A hátralévő idő áll, amíg folytatódik.", failedHint:"A nyomtatás sikertelen. Ellenőrizze a nyomtatót.", printSuggest:"Az orsó nélküli grammokhoz a most a helyen lévő orsó a javaslat. Mentés előtt ellenőrizze.", fmEmpty:"A Bambu Handyben vagy a Bambu Studióban tartja nyilván az orsóit? Importálja őket a Filament Managerből.", noSpoolG:"{g} g orsó nélkül · hozzárendelés", pcL:"Haladás színe", pcMode:{accent:"Kiemelőszín (alapértelmezett)", fixed:"Egy szín", thresholds:"Haladás szerint"}, colorL:"Szín", stepFrom:"{n}. lépés: ettől %", stepColor:"{n}. lépés: szín", smooth:"Lágy átmenet a színek között", acL:"A nyomtató orsó kerete", acMode:{accent:"Kiemelőszín (alapértelmezett)", filament:"Filament színe", custom:"Saját szín"}, backup:"Mentés", bkTitle:"Mentés és visszaállítás", bkHint:"A mentés a teljes raktárat tartalmazza: orsók, márkák, anyagok, sablonok, valamint nyomtatónként a helyek, nyomtatások és havi statisztikák. Minden éjjel egy mentésfájl is készül ide: {dir} (az utolsó 7 megmarad), és a Home Assistant mentései is tartalmazzák a raktárat.", bkDownload:"Mentés letöltése", bkRestore:"Visszaállítás mentésből", bkFound:"Mentés ekkor: {date}: {n} orsó, {p} nyomtatás.", bkWarn:"A visszaállítás lecseréli a jelenlegi raktárat. A jelenlegi állapot előbb mentésre kerül, így visszaléphet.", bkGo:"Visszaállítás", bkDone:"{n} orsó visszaállítva. Az előző állapot mentve: {file}.", bkBad:"Ez a fájl nem ennek az integrációnak a mentése.", markOrdered:"Megjelölés rendeltként", ordered:"Megrendelve {d}", kofi:"Támogatás a Ko-fin", overview:"Áttekintés", stock:"Raktáron", lastPrint:"Utolsó nyomtatás", showMore:"Több", showLess:"Kevesebb", lowSpools:"Majdnem üres orsók", templates:"Sablonok", fromTpl:"Sablonból", saveTpl:"Mentés sablonként", tplSaved:"Sablon mentve: {name}", tplName:"Sablon neve", tplHint:"A sablon egy orsó mindenét megőrzi a szín kivételével: márka, anyag, felület, nettó tömeg, ár és üres orsó tömege. Mentse az orsó részleteinél, majd válassza az Orsó hozzáadása → Sablonból menüben.", noTpl:"Még nincsenek sablonok. Nyisson meg egy orsót, és koppintson a Mentés sablonként gombra.", byColor:"Szín", leftPct:"{p} % maradt", cg:{white:"Fehér", grey:"Szürke", black:"Fekete", beige:"Bézs", brown:"Barna", red:"Piros", orange:"Narancs", yellow:"Sárga", green:"Zöld", turquoise:"Türkiz", blue:"Kék", purple:"Lila", pink:"Rózsaszín"}, printHint:"Válassza ki az orsót, amely ténylegesen nyomtatta az egyes részeket, és szükség esetén javítsa a grammokat. Az orsók visszakapják vagy elveszítik a grammokat.", edited:"szerkesztve", stats:"Statisztika", allTime:"Mindenkori", dried:"Szárítva", driedToday:"Ma", dryDue:"Szárítandó", daysAgo:"{n} napja", humidity:"Páratartalom", noData:"Nincs nyomtatás ebben az időszakban", labels:"Címkék", labelsT:"Címkék nyomtatása", labelsHint:"QR-kódos címkék a kijelölt orsókhoz. Nyomtassa ki egy lapra és vágja szét, vagy egyenként címkenyomtatón.", sheet:"A4-es lap (3 × 8)", roll:"Címkenyomtató (egyenként)", selAll:"Mind", selNone:"Egyik sem", third:"Harmadik szín", collapse:"Összecsukás", fmSimilar:"hasonló orsó van raktáron", fmLinkTo:"Összekapcsolás meglévő orsóval", fmAsNew:"hozzáadás új orsóként", camBtn:"Kamerával", camHint:"Tartsa az orsót nappali fényben vaku nélkül, töltse ki a kört filamenttel, és koppintson a Rögzítés gombra. Fényes, selyem és átlátszó filamentnél csak közelítő.", camNoLive:"Az élő kamerához HTTPS kell (például Nabu Casa). Készítsen inkább fotót.", camCapture:"Rögzítés", camPhoto:"Fotó készítése", camWhite:"Kalibrálás fehér papíron", camReset:"Kalibrálás törlése", camWhiteHint:"Irányítsa a kört fehér papírra ugyanabban a fényben, és koppintson a Rögzítés gombra, vagy készítsen fotót.", camWhiteDone:"Fehéregyensúly mentve. Most rögzítse a filamentet.", camUse:"Ennek a színnek a használata", printersL:"Nyomtatók", groupBy:"Csoportosítás", byMat:"Anyag", byBrand:"Márka", byType:"Márka + típus", allBrands:"Minden márka", noBrand:"Márka nélkül", fm:"Bambu Filament Manager", fmHint:"Orsók a Bambu Handy vagy Bambu Studio Filament Managerjéből. A raktárában semmi nem íródik felül: a meglévő orsók megtartják tömegüket. Jelölje be, mit kell hozzáadni.", fmNew:"Új orsók", fmSame:"Valószínűleg már raktáron", fmSameHint:"Jelölje be, ha mégis újabb orsóként adná hozzá. Bejelölés nélkül csak összekapcsolódik az Ön orsójával.", fmLinked:"{n} orsót már korábban importált, ezek kimaradnak.", fmDiff:"A tömegek eltérnek, az Ön tömege marad", fmDone:"Hozzáadva {a}, összekapcsolva {l}.", fmUndo:"Utolsó importálás visszavonása", fmUndone:"{r} orsó eltávolítva, {k} megmaradt, mert közben használták.", fmNothing:"Nincs új importálnivaló.", label:"QR / NFC", labelHint:"Ragassza a címkét az orsóra. Olvassa be a QR-kódot a Home Assistant alkalmazással, vagy írja a(z) {id} címkét egy NFC-matricára. Beolvasás után a telefon megkérdezi, melyik helyre került az orsó.", print:"Nyomtatás", copyTag:"Címke másolása", copied:"Másolva", printer:"Nyomtató", ams:"AMS és külső orsó", low:"Fogyóban", shelf:"Orsópolc", history:"Nyomtatások", code:"Orsókód", add:"Orsó hozzáadása", edit:"Szerkesztés", weigh:"Mérés", save:"Mentés", cancel:"Mégse", del:"Törlés", archive:"Archiválás", close:"Bezárás", search:"Szín, márka, kód keresése…", none:"— nincs orsó —", reports:"Az AMS-ben", unknown:"Az AMS ezt jelzi: {t}, de a helyen nincs raktári orsó.", changed:"Az AMS más színt jelez, mint {n}. Kicserélték az orsót?", isIt:"Ez {n}?", addAms:"Új orsó az AMS-ből", empty:"Üres", showEmpty:"üresek", gross:"Tömeg a mérlegen (g)", tare:"Üres orsó (g)", remember:"Megjegyzés a márkához", result:"Maradék", revert:"Visszavonás", reverted:"visszavonva", unassigned:"hely nélkül", printing:"nyomtat", spools:"orsó", value:"érték", noSpools:"Még nincsenek orsók. Adja hozzá az elsőt.", confirmDel:"Véglegesen törli ezt az orsót?", estimate:"becslés", scaleHint:"Tegye az orsót a mérlegre, és írja be a tömeget. A maradék filament az üres orsó tömegéből számolódik.", byScale:"Tömeg szerint {r} maradt ({g} − {t} üres orsó)", cost:"nyomtatási költség", lastCost:"utolsó nyomtatás költsége", costMat:"filament", costEnergy:"energia", measured:"mért", guessed:"ár nélküli orsó, átlag alapján", brands:"Márkák", newBrand:"+ Új márka…", brandName:"Márka neve", abbr:"Kódrövidítés", abbrHint:"Az orsókódhoz adódik, pl. A-BLA-{a}.", brandsHint:"Koppintson egy márkára a rövidítés vagy az üres orsó tömegének módosításához, vagy írjon be új márkát.", exportCsv:"CSV exportálása", importCsv:"CSV importálása", importTitle:"Orsók importálása CSV-ből", importHint:"CSV-fájl fejléccel: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. A CSV exportálása fájlja változtatás nélkül megfelel. Az üres cellák nem módosítják az értéket.", importFound:"{n} orsó a fájlban: {a} új, {u} már raktáron.", updateExisting:"A már raktáron lévő orsók frissítése", doImport:"Importálás", importDone:"Hozzáadva {a}, frissítve {u}, kihagyva {s}.", importRow:"{r}. sor: {e}", importNone:"Nem található orsó a fájlban.", month:"Ebben a hónapban", printsN:"nyomtatás", tareSrc:{spool:"ehhez az orsóhoz mérve", brand:"a márkához mérve", web:"a márka ismert értéke (±10 g)", generic:"általános becslés"}, all:"Mind", slot:"Hely", nothing:"Még nem volt nyomtatás.", ext:"Külső", st:{running:"Nyomtat", pause:"Szüneteltetve", prepare:"Előkészítés", slicing:"Szeletelés", init:"Indítás", finish:"Kész", failed:"Sikertelen", idle:"Tétlen", offline:"Offline", unknown:"Ismeretlen"}, left:"hátra", doneAt:"kész ekkor", perJob:"gramm a feladathoz", needs:"még szükséges", nozzle:"fúvóka", bed:"tálca", target:"cél", layer:"réteg", notEnough:"Nem elég: kb. {g} g hiányzik", feeds:"adagol: {s}", materials:"Anyagok", newMaterial:"+ Új anyag", matName:"Anyag neve", codeStart:"Kód eleje", codeStartHint:"Ennek az anyagnak a kódjai így kezdődnek: {p}, pl. {p}-BLA-BL", matsHint:"Beépített és saját anyagok. Kattintson egy saját anyagra a kódja elejének módosításához.", removeMat:"Eltávolítás", grp:{basic:"Mindennapi", tech:"Műszaki (zárt nyomtató)", hot:"Magas hőmérsékletű", support:"Támasz", own:"Saját", other:"Egyéb"}, need:{enclosure:"legjobb zárt nyomtatóban", hardened:"edzett fúvóka", dry:"nyomtatás előtt szárítani", hot:"magas hőmérsékletű nyomtató kell"}, scheme:"Színséma", schemes:{default:"Home Assistant", bambu:"Bambu sötét", bambu_light:"Bambu világos"}, sectionsL:"Szakaszok", cardTitle:"Cím", bySlot:"Helyenként · orsón / még szükséges", codePh:"Orsókód, pl. A-BLA-BL-2", codeHint:"Írja be az orsó címkéjén lévő kódot, hogy megtalálja és helyre tegye.", notFound:"A(z) {c} orsó nincs raktáron.", newWithCode:"Új orsó hozzáadása: {c}", toSlot:"Helyre", inSlot:"itt: {s}", allAbove:"Minden szín {g} felett van.", spool1:"orsó", spoolsN:"orsó", fromAms:"Betöltés az AMS-ből"},
  ko: {title:"Filament Organiser", pausedHint:"출력이 일시 중지되었습니다. 재개될 때까지 남은 시간이 멈춥니다.", failedHint:"출력에 실패했습니다. 프린터를 확인하세요.", printSuggest:"스풀 없는 그램에는 현재 슬롯에 있는 스풀이 제안됩니다. 저장하기 전에 확인하세요.", fmEmpty:"Bambu Handy나 Bambu Studio에서 스풀을 관리하시나요? Filament Manager에서 가져오세요.", noSpoolG:"스풀 없는 {g} g · 할당", pcL:"진행률 색상", pcMode:{accent:"강조 색상 (기본)", fixed:"단일 색상", thresholds:"진행률에 따라"}, colorL:"색상", stepFrom:"{n}단계: 시작 %", stepColor:"{n}단계: 색상", smooth:"색상 간 부드러운 전환", acL:"출력 중인 스풀의 테두리", acMode:{accent:"강조 색상 (기본)", filament:"필라멘트 색상", custom:"사용자 색상"}, backup:"백업", bkTitle:"백업 및 복원", bkHint:"백업에는 전체 재고가 포함됩니다: 스풀, 브랜드, 재료, 템플릿, 그리고 프린터별 슬롯, 출력, 월별 통계. 매일 밤 {dir}에 백업 파일도 저장되며(최근 7개 보관), Home Assistant 백업에도 재고가 포함됩니다.", bkDownload:"백업 다운로드", bkRestore:"백업에서 복원", bkFound:"{date} 백업: 스풀 {n}개, 출력 {p}건.", bkWarn:"복원하면 현재 재고가 대체됩니다. 현재 상태가 먼저 저장되므로 되돌릴 수 있습니다.", bkGo:"복원", bkDone:"스풀 {n}개를 복원했습니다. 이전 상태는 {file}(으)로 저장되었습니다.", bkBad:"이 파일은 이 통합의 백업이 아닙니다.", markOrdered:"주문함으로 표시", ordered:"주문함 {d}", kofi:"Ko-fi에서 후원", overview:"개요", stock:"재고", lastPrint:"마지막 출력", showMore:"더 보기", showLess:"접기", lowSpools:"거의 빈 스풀", templates:"템플릿", fromTpl:"템플릿에서", saveTpl:"템플릿으로 저장", tplSaved:"템플릿 저장됨: {name}", tplName:"템플릿 이름", tplHint:"템플릿은 색상을 제외한 스풀의 모든 것을 저장합니다: 브랜드, 재료, 표면, 순중량, 가격, 빈 스풀 무게. 스풀 상세에서 저장한 다음 스풀 추가 → 템플릿에서를 선택하세요.", noTpl:"아직 템플릿이 없습니다. 스풀을 열고 템플릿으로 저장을 누르세요.", byColor:"색상", leftPct:"{p} % 남음", cg:{white:"흰색", grey:"회색", black:"검정", beige:"베이지", brown:"갈색", red:"빨강", orange:"주황", yellow:"노랑", green:"초록", turquoise:"청록", blue:"파랑", purple:"보라", pink:"분홍"}, printHint:"각 부분을 실제로 출력한 스풀을 선택하고 필요하면 그램을 수정하세요. 스풀은 그램을 돌려받거나 잃습니다.", edited:"수정됨", stats:"통계", allTime:"전체 기간", dried:"건조일", driedToday:"오늘", dryDue:"건조 필요", daysAgo:"{n}일 전", humidity:"습도", noData:"이 기간에 출력이 없습니다", labels:"라벨", labelsT:"라벨 인쇄", labelsHint:"선택한 스풀용 QR 코드 라벨. 한 장에 인쇄해 잘라 쓰거나 라벨 프린터로 하나씩 인쇄하세요.", sheet:"A4 용지 (3 × 8)", roll:"라벨 프린터 (하나씩)", selAll:"전체", selNone:"없음", third:"세 번째 색상", collapse:"접기", fmSimilar:"비슷한 스풀이 재고에 있음", fmLinkTo:"기존 스풀과 연결", fmAsNew:"새 스풀로 추가", camBtn:"카메라로", camHint:"플래시 없이 자연광에서 스풀을 들고 원을 필라멘트로 채운 뒤 촬영을 누르세요. 광택, 실크, 투명 필라멘트는 근사치일 뿐입니다.", camNoLive:"실시간 카메라는 HTTPS가 필요합니다(예: Nabu Casa). 대신 사진을 찍으세요.", camCapture:"촬영", camPhoto:"사진 찍기", camWhite:"흰 종이로 보정", camReset:"보정 초기화", camWhiteHint:"같은 조명에서 원을 흰 종이에 맞추고 촬영을 누르거나 사진을 찍으세요.", camWhiteDone:"화이트 밸런스가 저장되었습니다. 이제 필라멘트를 촬영하세요.", camUse:"이 색상 사용", printersL:"프린터", groupBy:"그룹 기준", byMat:"재료", byBrand:"브랜드", byType:"브랜드 + 종류", allBrands:"모든 브랜드", noBrand:"브랜드 없음", fm:"Bambu Filament Manager", fmHint:"Bambu Handy 또는 Bambu Studio의 Filament Manager에 있는 스풀. 재고의 어떤 것도 덮어쓰지 않으며, 이미 있는 스풀은 무게를 유지합니다. 추가할 항목을 선택하세요.", fmNew:"새 스풀", fmSame:"이미 재고에 있을 수 있음", fmSameHint:"선택하면 그래도 다른 스풀로 추가합니다. 선택하지 않으면 내 스풀과 연결만 됩니다.", fmLinked:"스풀 {n}개는 이전에 가져왔으므로 건너뜁니다.", fmDiff:"무게가 다르며, 내 무게가 유지됩니다", fmDone:"{a}개 추가, {l}개 연결.", fmUndo:"마지막 가져오기 취소", fmUndone:"스풀 {r}개 제거, 그 사이 사용된 {k}개는 유지.", fmNothing:"가져올 새 항목이 없습니다.", label:"QR / NFC", labelHint:"라벨을 스풀에 붙이세요. Home Assistant 앱으로 QR 코드를 스캔하거나 태그 {id}를 NFC 스티커에 기록하세요. 스캔 후 휴대폰이 스풀을 어느 슬롯에 넣었는지 묻습니다.", print:"인쇄", copyTag:"태그 복사", copied:"복사됨", printer:"프린터", ams:"AMS 및 외부 스풀", low:"부족", shelf:"스풀 선반", history:"출력", code:"스풀 코드", add:"스풀 추가", edit:"수정", weigh:"무게 측정", save:"저장", cancel:"취소", del:"삭제", archive:"보관", close:"닫기", search:"색상, 브랜드, 코드 검색…", none:"— 스풀 없음 —", reports:"AMS 보고", unknown:"AMS가 {t}을(를) 보고하지만 슬롯에 재고 스풀이 없습니다.", changed:"AMS가 {n}과(와) 다른 색상을 보고합니다. 스풀을 바꿨나요?", isIt:"{n}인가요?", addAms:"AMS에서 새 스풀", empty:"비었음", showEmpty:"빈 스풀", gross:"저울 무게 (g)", tare:"빈 스풀 (g)", remember:"브랜드에 저장", result:"남은 양", revert:"되돌리기", reverted:"되돌림", unassigned:"슬롯 없음", printing:"출력 중", spools:"스풀", value:"가치", noSpools:"아직 스풀이 없습니다. 첫 스풀을 추가하세요.", confirmDel:"이 스풀을 영구 삭제할까요?", estimate:"추정", scaleHint:"스풀을 저울에 올리고 무게를 입력하세요. 남은 필라멘트는 빈 스풀 무게로 계산됩니다.", byScale:"무게 기준 {r} 남음 ({g} − 빈 스풀 {t})", cost:"출력 비용", lastCost:"마지막 출력 비용", costMat:"필라멘트", costEnergy:"에너지", measured:"측정됨", guessed:"가격 없는 스풀, 평균 사용", brands:"브랜드", newBrand:"+ 새 브랜드…", brandName:"브랜드 이름", abbr:"코드 약어", abbrHint:"스풀 코드에 추가됩니다, 예: A-BLA-{a}.", brandsHint:"브랜드를 눌러 약어나 빈 스풀 무게를 변경하거나 새 브랜드를 입력하세요.", exportCsv:"CSV 내보내기", importCsv:"CSV 가져오기", importTitle:"CSV에서 스풀 가져오기", importHint:"머리글 행이 있는 CSV 파일: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. CSV 내보내기로 만든 파일은 그대로 사용할 수 있습니다. 빈 셀은 값을 그대로 둡니다.", importFound:"파일에 스풀 {n}개: 새 스풀 {a}개, 이미 재고에 {u}개.", updateExisting:"이미 재고에 있는 스풀 업데이트", doImport:"가져오기", importDone:"{a}개 추가, {u}개 업데이트, {s}개 건너뜀.", importRow:"{r}행: {e}", importNone:"파일에서 스풀을 찾을 수 없습니다.", month:"이번 달", printsN:"출력", tareSrc:{spool:"이 스풀로 측정", brand:"브랜드로 측정", web:"브랜드의 알려진 값 (±10 g)", generic:"일반 추정치"}, all:"전체", slot:"슬롯", nothing:"아직 출력한 것이 없습니다.", ext:"외부", st:{running:"출력 중", pause:"일시 중지", prepare:"준비 중", slicing:"슬라이싱", init:"시작 중", finish:"완료", failed:"실패", idle:"대기", offline:"오프라인", unknown:"알 수 없음"}, left:"남음", doneAt:"완료 예정", perJob:"작업 그램", needs:"추가 필요", nozzle:"노즐", bed:"베드", target:"목표", layer:"레이어", notEnough:"부족: 약 {g} g 모자람", feeds:"{s} 공급", materials:"재료", newMaterial:"+ 새 재료", matName:"재료 이름", codeStart:"코드 시작", codeStartHint:"이 재료의 코드는 {p}(으)로 시작합니다, 예: {p}-BLA-BL", matsHint:"기본 재료와 자체 재료. 자체 재료를 클릭하면 코드 시작 부분을 변경할 수 있습니다.", removeMat:"제거", grp:{basic:"일상용", tech:"엔지니어링 (밀폐형 프린터)", hot:"고온", support:"서포트", own:"자체", other:"기타"}, need:{enclosure:"밀폐형 프린터 권장", hardened:"경화 노즐", dry:"출력 전 건조", hot:"고온 프린터 필요"}, scheme:"색 구성", schemes:{default:"Home Assistant", bambu:"Bambu 다크", bambu_light:"Bambu 라이트"}, sectionsL:"섹션", cardTitle:"제목", bySlot:"슬롯별 · 스풀에 있음 / 추가 필요", codePh:"스풀 코드, 예: A-BLA-BL-2", codeHint:"스풀 라벨의 코드를 입력하면 스풀을 찾아 슬롯에 넣을 수 있습니다.", notFound:"스풀 {c}이(가) 재고에 없습니다.", newWithCode:"새 스풀 {c} 추가", toSlot:"슬롯에 넣기", inSlot:"{s}에 있음", allAbove:"모든 색상이 {g} 이상입니다.", spool1:"스풀", spoolsN:"스풀", fromAms:"AMS에서 불러오기"},
  "zh-Hant": {title:"Filament Organiser", pausedHint:"列印已暫停。恢復前剩餘時間不會減少。", failedHint:"列印失敗。請檢查印表機。", printSuggest:"沒有料盤的克數會建議使用目前槽位中的料盤。儲存前請檢查。", fmEmpty:"你在 Bambu Handy 或 Bambu Studio 中管理料盤嗎？可從 Filament Manager 匯入。", noSpoolG:"{g} g 無料盤 · 分配", pcL:"進度顏色", pcMode:{accent:"強調色（預設）", fixed:"單一顏色", thresholds:"依進度"}, colorL:"顏色", stepFrom:"第 {n} 段：從 %", stepColor:"第 {n} 段：顏色", smooth:"顏色之間平滑過渡", acL:"列印中料盤的邊框", acMode:{accent:"強調色（預設）", filament:"線材顏色", custom:"自訂顏色"}, backup:"備份", bkTitle:"備份與還原", bkHint:"備份包含整個庫存：料盤、品牌、材料、範本，以及每台印表機的槽位、列印紀錄和每月統計。每天夜裡還會在 {dir} 儲存一個備份檔案（保留最近 7 個），Home Assistant 的備份也包含庫存。", bkDownload:"下載備份", bkRestore:"從備份還原", bkFound:"{date} 的備份：{n} 個料盤，{p} 次列印。", bkWarn:"還原會取代目前的庫存。目前狀態會先儲存，因此可以復原。", bkGo:"還原", bkDone:"已還原 {n} 個料盤。先前的狀態已儲存為 {file}。", bkBad:"此檔案不是本整合的備份。", markOrdered:"標記為已訂購", ordered:"已訂購 {d}", kofi:"在 Ko-fi 上支持", overview:"概覽", stock:"庫存", lastPrint:"上次列印", showMore:"顯示更多", showLess:"收合", lowSpools:"快用完的料盤", templates:"範本", fromTpl:"從範本", saveTpl:"儲存為範本", tplSaved:"範本已儲存：{name}", tplName:"範本名稱", tplHint:"範本會保存料盤除顏色外的所有資訊：品牌、材料、表面、淨重、價格和空盤重量。在料盤詳情中儲存範本，然後在「新增料盤 → 從範本」中選擇。", noTpl:"尚無範本。開啟一個料盤並點選「儲存為範本」。", byColor:"顏色", leftPct:"剩餘 {p} %", cg:{white:"白色", grey:"灰色", black:"黑色", beige:"米色", brown:"棕色", red:"紅色", orange:"橙色", yellow:"黃色", green:"綠色", turquoise:"青色", blue:"藍色", purple:"紫色", pink:"粉紅色"}, printHint:"為每個部分選擇實際列印它的料盤，如有需要可修正克數。料盤會退回或扣除相應的克數。", edited:"已編輯", stats:"統計", allTime:"全部期間", dried:"烘乾日期", driedToday:"今天", dryDue:"需烘乾", daysAgo:"{n} 天前", humidity:"濕度", noData:"此期間沒有列印", labels:"標籤", labelsT:"列印標籤", labelsHint:"為勾選的料盤產生帶 QR 碼的標籤。可列印在一張紙上再剪開，或用標籤機逐張列印。", sheet:"A4 紙（3 × 8）", roll:"標籤機（逐張）", selAll:"全部", selNone:"全不選", third:"第三種顏色", collapse:"收合", fmSimilar:"庫存中有類似料盤", fmLinkTo:"連結到現有料盤", fmAsNew:"新增為新料盤", camBtn:"用相機辨識", camHint:"在自然光下（不開閃光燈）拿著料盤，讓線材填滿圓圈，然後點「拍攝」。亮面、絲綢和透明線材只能得到近似顏色。", camNoLive:"即時相機需要 HTTPS（例如 Nabu Casa）。可以改為拍照。", camCapture:"拍攝", camPhoto:"拍照", camWhite:"用白紙校正", camReset:"清除校正", camWhiteHint:"在相同光線下把圓圈對準白紙，點「拍攝」或拍照。", camWhiteDone:"白平衡已儲存。現在拍攝線材。", camUse:"使用此顏色", printersL:"印表機", groupBy:"分組方式", byMat:"材料", byBrand:"品牌", byType:"品牌 + 類型", allBrands:"所有品牌", noBrand:"無品牌", fm:"Bambu 線材管理器", fmHint:"來自 Bambu Handy 或 Bambu Studio 線材管理器的料盤。不會覆寫你庫存中的任何內容：已有料盤保留原有重量。勾選要新增的料盤。", fmNew:"新料盤", fmSame:"可能已在庫存中", fmSameHint:"勾選則仍作為另一個料盤新增。不勾選則只與你的料盤連結。", fmLinked:"{n} 個料盤之前已匯入，將略過。", fmDiff:"重量不同，保留你的重量", fmDone:"已新增 {a}，已連結 {l}。", fmUndo:"撤銷上次匯入", fmUndone:"已移除 {r} 個料盤，{k} 個因期間已使用而保留。", fmNothing:"沒有新的可匯入內容。", label:"QR 碼 / NFC", labelHint:"把標籤貼在料盤上。用 Home Assistant App 掃描 QR 碼，或把標籤 {id} 寫入 NFC 貼紙。掃描後手機會詢問料盤放進了哪個槽位。", print:"列印", copyTag:"複製標籤", copied:"已複製", printer:"印表機", ams:"AMS 和外掛料盤", low:"即將用完", shelf:"料盤架", history:"列印紀錄", code:"料盤代碼", add:"新增料盤", edit:"編輯", weigh:"秤重", save:"儲存", cancel:"取消", del:"刪除", archive:"封存", close:"關閉", search:"搜尋顏色、品牌、代碼…", none:"— 無料盤 —", reports:"AMS 回報", unknown:"AMS 回報 {t}，但槽位中沒有庫存料盤。", changed:"AMS 回報的顏色與 {n} 不同。料盤換過了嗎？", isIt:"是 {n} 嗎？", addAms:"從 AMS 新增料盤", empty:"已空", showEmpty:"已空", gross:"秤上重量（g）", tare:"空盤（g）", remember:"記住此品牌", result:"剩餘", revert:"撤銷", reverted:"已撤銷", unassigned:"無槽位", printing:"列印中", spools:"個料盤", value:"價值", noSpools:"尚無料盤。新增第一個吧。", confirmDel:"永久刪除此料盤？", estimate:"估計", scaleHint:"將料盤放在秤上並輸入重量。剩餘線材會根據空盤重量計算。", byScale:"依重量剩餘 {r}（{g} − 空盤 {t}）", cost:"列印成本", lastCost:"上次列印成本", costMat:"線材", costEnergy:"電費", measured:"實測", guessed:"料盤無價格，使用平均值", brands:"品牌", newBrand:"+ 新品牌…", brandName:"品牌名稱", abbr:"代碼縮寫", abbrHint:"加入料盤代碼，例如 A-BLA-{a}。", brandsHint:"點選品牌以變更縮寫或空盤重量，或輸入新品牌。", exportCsv:"匯出 CSV", importCsv:"匯入 CSV", importTitle:"從 CSV 匯入料盤", importHint:"帶標題列的 CSV 檔案：code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note。「匯出 CSV」產生的檔案可直接使用。空白儲存格保持原值。", importFound:"檔案中有 {n} 個料盤：{a} 個新的，{u} 個已在庫存中。", updateExisting:"更新已在庫存中的料盤", doImport:"匯入", importDone:"已新增 {a}，已更新 {u}，已略過 {s}。", importRow:"第 {r} 列：{e}", importNone:"檔案中找不到料盤。", month:"本月", printsN:"次列印", tareSrc:{spool:"此料盤實測", brand:"此品牌實測", web:"品牌已知值（±10 g）", generic:"一般估計"}, all:"全部", slot:"槽位", nothing:"尚未列印任何內容。", ext:"外掛", st:{running:"列印中", pause:"已暫停", prepare:"準備中", slicing:"切片中", init:"啟動中", finish:"已完成", failed:"失敗", idle:"閒置", offline:"離線", unknown:"未知"}, left:"剩餘", doneAt:"完成於", perJob:"本任務克數", needs:"仍需", nozzle:"噴嘴", bed:"熱床", target:"目標", layer:"層", notEnough:"不足：約缺 {g} g", feeds:"供料 {s}", materials:"材料", newMaterial:"+ 新材料", matName:"材料名稱", codeStart:"代碼開頭", codeStartHint:"此材料的代碼以 {p} 開頭，例如 {p}-BLA-BL", matsHint:"內建材料和自訂材料。點選自訂材料可變更其代碼開頭。", removeMat:"移除", grp:{basic:"日常", tech:"工程（封閉式印表機）", hot:"高溫", support:"支撐", own:"自訂", other:"其他"}, need:{enclosure:"最好使用封閉式印表機", hardened:"硬化噴嘴", dry:"列印前需烘乾", hot:"需要高溫印表機"}, scheme:"配色方案", schemes:{default:"Home Assistant", bambu:"Bambu 深色", bambu_light:"Bambu 淺色"}, sectionsL:"區塊", cardTitle:"標題", bySlot:"依槽位 · 料盤上 / 仍需", codePh:"料盤代碼，例如 A-BLA-BL-2", codeHint:"輸入料盤標籤上的代碼來找到它並放入槽位。", notFound:"庫存中沒有料盤 {c}。", newWithCode:"新增料盤 {c}", toSlot:"放入槽位", inSlot:"在 {s}", allAbove:"所有顏色都高於 {g}。", spool1:"個料盤", spoolsN:"個料盤", fromAms:"從 AMS 載入"},
  tr: {title:"Filament Organiser", pausedHint:"Baskı duraklatıldı. Kalan süre devam edene kadar durur.", failedHint:"Baskı başarısız oldu. Yazıcıyı kontrol edin.", printSuggest:"Makarasız gramlar için şu an yuvada olan makara önerilir. Kaydetmeden önce kontrol edin.", fmEmpty:"Makaralarınızı Bambu Handy veya Bambu Studio'da mı tutuyorsunuz? Onları Filament Manager'dan içe aktarın.", noSpoolG:"{g} g makarasız · ata", pcL:"İlerleme rengi", pcMode:{accent:"Vurgu rengi (varsayılan)", fixed:"Tek renk", thresholds:"İlerlemeye göre"}, colorL:"Renk", stepFrom:"Adım {n}: % itibaren", stepColor:"Adım {n}: renk", smooth:"Renkler arasında yumuşak geçiş", acL:"Basan makaranın çerçevesi", acMode:{accent:"Vurgu rengi (varsayılan)", filament:"Filament rengi", custom:"Özel renk"}, backup:"Yedek", bkTitle:"Yedekle ve geri yükle", bkHint:"Bir yedek tüm stoku içerir: makaralar, markalar, malzemeler, şablonlar ve her yazıcı için yuvalar, baskılar ve aylık istatistikler. Her gece {dir} içine de bir yedek dosyası kaydedilir (son 7'si tutulur) ve Home Assistant yedekleri de stoku içerir.", bkDownload:"Yedeği indir", bkRestore:"Yedekten geri yükle", bkFound:"{date} tarihli yedek: {n} makara, {p} baskı.", bkWarn:"Geri yükleme mevcut stoku değiştirir. Mevcut durum önce kaydedilir, böylece geri dönebilirsiniz.", bkGo:"Geri yükle", bkDone:"{n} makara geri yüklendi. Önceki durum {file} olarak kaydedildi.", bkBad:"Bu dosya bu entegrasyonun yedeği değil.", markOrdered:"Sipariş edildi olarak işaretle", ordered:"Sipariş edildi {d}", kofi:"Ko-fi'de destekle", overview:"Genel bakış", stock:"Stokta", lastPrint:"Son baskı", showMore:"Daha fazla göster", showLess:"Daha az göster", lowSpools:"Neredeyse boş makaralar", templates:"Şablonlar", fromTpl:"Şablondan", saveTpl:"Şablon olarak kaydet", tplSaved:"Şablon kaydedildi: {name}", tplName:"Şablon adı", tplHint:"Şablon, bir makaranın renk dışındaki her şeyini tutar: marka, malzeme, yüzey, net ağırlık, fiyat ve boş makara ağırlığı. Makara ayrıntılarında kaydedin, sonra Makara ekle → Şablondan içinde seçin.", noTpl:"Henüz şablon yok. Bir makara açın ve Şablon olarak kaydet'e dokunun.", byColor:"Renk", leftPct:"%{p} kaldı", cg:{white:"Beyaz", grey:"Gri", black:"Siyah", beige:"Bej", brown:"Kahverengi", red:"Kırmızı", orange:"Turuncu", yellow:"Sarı", green:"Yeşil", turquoise:"Turkuaz", blue:"Mavi", purple:"Mor", pink:"Pembe"}, printHint:"Her parçayı gerçekten basan makarayı seçin ve gerekirse gramları düzeltin. Makaralar gramlarını geri alır veya kaybeder.", edited:"düzenlendi", stats:"İstatistikler", allTime:"Tüm zamanlar", dried:"Kurutuldu", driedToday:"Bugün", dryDue:"Kurut", daysAgo:"{n} gün önce", humidity:"Nem", noData:"Bu dönemde baskı yok", labels:"Etiketler", labelsT:"Etiket yazdır", labelsHint:"İşaretli makaralar için QR kodlu etiketler. Bir sayfaya yazdırıp kesin veya etiket yazıcısında tek tek yazdırın.", sheet:"A4 sayfa (3 × 8)", roll:"Etiket yazıcısı (tek tek)", selAll:"Tümü", selNone:"Hiçbiri", third:"Üçüncü renk", collapse:"Daralt", fmSimilar:"stokta benzer bir makara var", fmLinkTo:"Mevcut bir makarayla bağla", fmAsNew:"yeni makara olarak ekle", camBtn:"Kameradan", camHint:"Makarayı flaş olmadan gün ışığında tutun, daireyi filamentle doldurun ve Çek'e dokunun. Parlak, ipek ve şeffaf filament yalnızca yaklaşık olur.", camNoLive:"Canlı kamera HTTPS gerektirir (örneğin Nabu Casa). Bunun yerine fotoğraf çekin.", camCapture:"Çek", camPhoto:"Fotoğraf çek", camWhite:"Beyaz kağıtla kalibre et", camReset:"Kalibrasyonu sıfırla", camWhiteHint:"Daireyi aynı ışıkta beyaz kağıda tutun ve Çek'e dokunun veya fotoğraf çekin.", camWhiteDone:"Beyaz dengesi kaydedildi. Şimdi filamenti çekin.", camUse:"Bu rengi kullan", printersL:"Yazıcılar", groupBy:"Gruplama", byMat:"Malzeme", byBrand:"Marka", byType:"Marka + tür", allBrands:"Tüm markalar", noBrand:"Markasız", fm:"Bambu Filament Manager", fmHint:"Bambu Handy veya Bambu Studio'daki Filament Manager'dan makaralar. Stokunuzda hiçbir şeyin üzerine yazılmaz: mevcut makaralar ağırlıklarını korur. Eklenecekleri işaretleyin.", fmNew:"Yeni makaralar", fmSame:"Muhtemelen zaten stokta", fmSameHint:"Yine de başka bir makara olarak eklemek için işaretleyin. İşaretsizse yalnızca makaranızla bağlanır.", fmLinked:"{n} makara daha önce içe aktarıldı ve atlandı.", fmDiff:"Ağırlıklar farklı, sizin ağırlığınız korunur", fmDone:"{a} eklendi, {l} bağlandı.", fmUndo:"Son içe aktarmayı geri al", fmUndone:"{r} makara kaldırıldı, {k} bu arada kullanıldığı için tutuldu.", fmNothing:"İçe aktarılacak yeni bir şey yok.", label:"QR / NFC", labelHint:"Etiketi makaraya yapıştırın. QR kodunu Home Assistant uygulamasıyla tarayın veya {id} etiketini bir NFC çıkartmasına yazın. Taramadan sonra telefonunuz makaranın hangi yuvaya gittiğini sorar.", print:"Yazdır", copyTag:"Etiketi kopyala", copied:"Kopyalandı", printer:"Yazıcı", ams:"AMS ve harici makara", low:"Azalıyor", shelf:"Makara rafı", history:"Baskılar", code:"Makara kodu", add:"Makara ekle", edit:"Düzenle", weigh:"Tart", save:"Kaydet", cancel:"İptal", del:"Sil", archive:"Arşivle", close:"Kapat", search:"Renk, marka, kod ara…", none:"— makara yok —", reports:"AMS'de", unknown:"AMS {t} bildiriyor, ancak yuvada stoktan makara yok.", changed:"AMS {n} ile farklı bir renk bildiriyor. Makara değiştirildi mi?", isIt:"Bu {n} mi?", addAms:"AMS'den yeni makara", empty:"Boş", showEmpty:"boş", gross:"Terazideki ağırlık (g)", tare:"Boş makara (g)", remember:"Marka için hatırla", result:"Kalan", revert:"Geri al", reverted:"geri alındı", unassigned:"yuvasız", printing:"basıyor", spools:"makara", value:"değer", noSpools:"Henüz makara yok. İlkini ekleyin.", confirmDel:"Bu makara kalıcı olarak silinsin mi?", estimate:"tahmin", scaleHint:"Makarayı teraziye koyun ve ağırlığı yazın. Kalan filament boş makara ağırlığından hesaplanır.", byScale:"Ağırlığa göre {r} kaldı ({g} − {t} boş makara)", cost:"baskı maliyeti", lastCost:"son baskı maliyeti", costMat:"filament", costEnergy:"enerji", measured:"ölçüldü", guessed:"fiyatsız makara, ortalama kullanıldı", brands:"Markalar", newBrand:"+ Yeni marka…", brandName:"Marka adı", abbr:"Kod kısaltması", abbrHint:"Makara koduna eklenir, ör. A-BLA-{a}.", brandsHint:"Kısaltmasını veya boş makara ağırlığını değiştirmek için bir markaya dokunun ya da yeni bir marka yazın.", exportCsv:"CSV dışa aktar", importCsv:"CSV içe aktar", importTitle:"CSV'den makara içe aktar", importHint:"Başlık satırı olan bir CSV dosyası: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. CSV dışa aktar dosyası olduğu gibi uyar. Boş hücreler değeri olduğu gibi bırakır.", importFound:"Dosyada {n} makara: {a} yeni, {u} zaten stokta.", updateExisting:"Zaten stokta olan makaraları güncelle", doImport:"İçe aktar", importDone:"{a} eklendi, {u} güncellendi, {s} atlandı.", importRow:"Satır {r}: {e}", importNone:"Dosyada makara bulunamadı.", month:"Bu ay", printsN:"baskı", tareSrc:{spool:"bu makara için tartıldı", brand:"marka için tartıldı", web:"markanın bilinen değeri (±10 g)", generic:"genel tahmin"}, all:"Tümü", slot:"Yuva", nothing:"Henüz baskı yok.", ext:"Harici", st:{running:"Basıyor", pause:"Duraklatıldı", prepare:"Hazırlanıyor", slicing:"Dilimleniyor", init:"Başlatılıyor", finish:"Bitti", failed:"Başarısız", idle:"Boşta", offline:"Çevrimdışı", unknown:"Bilinmiyor"}, left:"kaldı", doneAt:"bitiş", perJob:"iş için gram", needs:"hâlâ gerekli", nozzle:"nozül", bed:"tabla", target:"hedef", layer:"katman", notEnough:"Yetersiz: yaklaşık {g} g eksik", feeds:"besliyor {s}", materials:"Malzemeler", newMaterial:"+ Yeni malzeme", matName:"Malzeme adı", codeStart:"Kod başlangıcı", codeStartHint:"Bu malzemenin kodları {p} ile başlar, ör. {p}-BLA-BL", matsHint:"Yerleşik malzemeler ve kendi malzemeleriniz. Kod başlangıcını değiştirmek için kendi malzemenize tıklayın.", removeMat:"Kaldır", grp:{basic:"Günlük", tech:"Mühendislik (kapalı yazıcı)", hot:"Yüksek sıcaklık", support:"Destek", own:"Kendi", other:"Diğer"}, need:{enclosure:"en iyisi kapalı yazıcıda", hardened:"sertleştirilmiş nozül", dry:"baskıdan önce kurutun", hot:"yüksek sıcaklık yazıcısı gerekir"}, scheme:"Renk şeması", schemes:{default:"Home Assistant", bambu:"Bambu koyu", bambu_light:"Bambu açık"}, sectionsL:"Bölümler", cardTitle:"Başlık", bySlot:"Yuvaya göre · makarada / hâlâ gerekli", codePh:"Makara kodu, ör. A-BLA-BL-2", codeHint:"Makarayı bulup bir yuvaya koymak için etiketindeki kodu yazın.", notFound:"{c} makarası stokta yok.", newWithCode:"Yeni makara ekle: {c}", toSlot:"Yuvaya", inSlot:"{s} içinde", allAbove:"Tüm renkler {g} üzerinde.", spool1:"makara", spoolsN:"makara", fromAms:"AMS'den yükle"},
  hr: {title:"Filament Organiser", pausedHint:"Ispis je pauziran. Preostalo vrijeme stoji dok se ne nastavi.", failedHint:"Ispis nije uspio. Provjerite pisač.", printSuggest:"Za grame bez koluta predlaže se kolut koji je sada u utoru. Provjerite ga prije spremanja.", fmEmpty:"Vodite kolute u Bambu Handyju ili Bambu Studiju? Uvezite ih iz Filament Managera.", noSpoolG:"{g} g bez koluta · dodijeli", pcL:"Boja napretka", pcMode:{accent:"Naglasna boja (zadano)", fixed:"Jedna boja", thresholds:"Prema napretku"}, colorL:"Boja", stepFrom:"Korak {n}: od %", stepColor:"Korak {n}: boja", smooth:"Glatki prijelaz između boja", acL:"Okvir koluta koji ispisuje", acMode:{accent:"Naglasna boja (zadano)", filament:"Boja filamenta", custom:"Vlastita boja"}, backup:"Sigurnosna kopija", bkTitle:"Sigurnosna kopija i vraćanje", bkHint:"Sigurnosna kopija sadrži cijelu zalihu: kolute, marke, materijale, predloške, a za svaki pisač utore, ispise i mjesečnu statistiku. Svake noći datoteka sigurnosne kopije sprema se i u {dir} (čuva se zadnjih 7), a sigurnosne kopije Home Assistanta također sadrže zalihu.", bkDownload:"Preuzmi sigurnosnu kopiju", bkRestore:"Vrati iz sigurnosne kopije", bkFound:"Sigurnosna kopija od {date}: {n} koluta, {p} ispisa.", bkWarn:"Vraćanje zamjenjuje trenutačnu zalihu. Trenutačno stanje najprije se sprema, pa se možete vratiti.", bkGo:"Vrati", bkDone:"Vraćeno {n} koluta. Prethodno stanje spremljeno je kao {file}.", bkBad:"Ova datoteka nije sigurnosna kopija ove integracije.", markOrdered:"Označi kao naručeno", ordered:"Naručeno {d}", kofi:"Podrži na Ko-fi", overview:"Pregled", stock:"Na zalihi", lastPrint:"Zadnji ispis", showMore:"Prikaži više", showLess:"Prikaži manje", lowSpools:"Gotovo prazni koluti", templates:"Predlošci", fromTpl:"Iz predloška", saveTpl:"Spremi kao predložak", tplSaved:"Predložak spremljen: {name}", tplName:"Naziv predloška", tplHint:"Predložak čuva sve o kolutu osim boje: marku, materijal, površinu, neto težinu, cijenu i težinu praznog koluta. Spremite ga u detaljima koluta, zatim ga odaberite u Dodaj kolut → Iz predloška.", noTpl:"Još nema predložaka. Otvorite kolut i dodirnite Spremi kao predložak.", byColor:"Boja", leftPct:"Ostalo {p} %", cg:{white:"Bijela", grey:"Siva", black:"Crna", beige:"Bež", brown:"Smeđa", red:"Crvena", orange:"Narančasta", yellow:"Žuta", green:"Zelena", turquoise:"Tirkizna", blue:"Plava", purple:"Ljubičasta", pink:"Ružičasta"}, printHint:"Odaberite kolut koji je stvarno ispisao svaki dio i po potrebi ispravite grame. Koluti dobivaju grame natrag ili ih gube.", edited:"uređeno", stats:"Statistika", allTime:"Cijelo vrijeme", dried:"Osušeno", driedToday:"Danas", dryDue:"Osušiti", daysAgo:"prije {n} dana", humidity:"Vlaga", noData:"Nema ispisa u ovom razdoblju", labels:"Naljepnice", labelsT:"Ispis naljepnica", labelsHint:"Naljepnice s QR kodom za označene kolute. Ispišite ih na arak i izrežite ili jednu po jednu na pisaču naljepnica.", sheet:"Arak A4 (3 × 8)", roll:"Pisač naljepnica (jedna po jedna)", selAll:"Sve", selNone:"Ništa", third:"Treća boja", collapse:"Sažmi", fmSimilar:"sličan kolut je na zalihi", fmLinkTo:"Poveži s postojećim kolutom", fmAsNew:"dodaj kao novi kolut", camBtn:"Kamerom", camHint:"Držite kolut na dnevnom svjetlu bez bljeskalice, ispunite krug filamentom i dodirnite Snimi. Sjajni, svileni i prozirni filament samo je približan.", camNoLive:"Kamera uživo treba HTTPS (na primjer Nabu Casa). Umjesto toga snimite fotografiju.", camCapture:"Snimi", camPhoto:"Snimi fotografiju", camWhite:"Kalibriraj na bijelom papiru", camReset:"Poništi kalibraciju", camWhiteHint:"Usmjerite krug na bijeli papir pri istom svjetlu i dodirnite Snimi ili snimite fotografiju.", camWhiteDone:"Balans bijele spremljen. Sada snimite filament.", camUse:"Koristi ovu boju", printersL:"Pisači", groupBy:"Grupiraj po", byMat:"Materijal", byBrand:"Marka", byType:"Marka + vrsta", allBrands:"Sve marke", noBrand:"Bez marke", fm:"Bambu Filament Manager", fmHint:"Koluti iz Filament Managera u Bambu Handyju ili Bambu Studiju. Ništa u vašoj zalihi se ne prepisuje: koluti koje već imate zadržavaju težinu. Označite što treba dodati.", fmNew:"Novi koluti", fmSame:"Vjerojatno već na zalihi", fmSameHint:"Označite da se ipak doda kao još jedan kolut. Neoznačen se samo povezuje s vašim kolutom.", fmLinked:"{n} koluta već je uvezeno ranije i preskače se.", fmDiff:"Težine se razlikuju, zadržava se vaša težina", fmDone:"Dodano {a}, povezano {l}.", fmUndo:"Poništi zadnji uvoz", fmUndone:"Uklonjeno {r} koluta, {k} zadržano jer su u međuvremenu korišteni.", fmNothing:"Nema ništa novo za uvoz.", label:"QR / NFC", labelHint:"Zalijepite naljepnicu na kolut. Skenirajte QR kod aplikacijom Home Assistant ili zapišite oznaku {id} na NFC naljepnicu. Nakon skeniranja telefon pita u koji je utor kolut otišao.", print:"Ispiši", copyTag:"Kopiraj oznaku", copied:"Kopirano", printer:"Pisač", ams:"AMS i vanjski kolut", low:"Ponestaje", shelf:"Polica koluta", history:"Ispisi", code:"Kod koluta", add:"Dodaj kolut", edit:"Uredi", weigh:"Izvaži", save:"Spremi", cancel:"Odustani", del:"Izbriši", archive:"Arhiviraj", close:"Zatvori", search:"Traži boju, marku, kod…", none:"— bez koluta —", reports:"U AMS-u", unknown:"AMS prijavljuje {t}, ali utor nema kolut iz zalihe.", changed:"AMS prijavljuje drugu boju od {n}. Je li kolut zamijenjen?", isIt:"Je li to {n}?", addAms:"Novi kolut iz AMS-a", empty:"Prazan", showEmpty:"prazni", gross:"Težina na vagi (g)", tare:"Prazan kolut (g)", remember:"Zapamti za marku", result:"Preostalo", revert:"Poništi", reverted:"poništeno", unassigned:"bez utora", printing:"ispisuje", spools:"koluta", value:"vrijednost", noSpools:"Još nema koluta. Dodajte prvi.", confirmDel:"Trajno izbrisati ovaj kolut?", estimate:"procjena", scaleHint:"Stavite kolut na vagu i upišite težinu. Preostali filament izračunava se iz težine praznog koluta.", byScale:"Prema težini ostalo {r} ({g} − {t} prazan kolut)", cost:"trošak ispisa", lastCost:"trošak zadnjeg ispisa", costMat:"filament", costEnergy:"energija", measured:"izmjereno", guessed:"kolut bez cijene, korišten prosjek", brands:"Marke", newBrand:"+ Nova marka…", brandName:"Naziv marke", abbr:"Kratica u kodu", abbrHint:"Dodaje se kodu koluta, npr. A-BLA-{a}.", brandsHint:"Dodirnite marku da promijenite kraticu ili težinu praznog koluta ili upišite novu marku.", exportCsv:"Izvoz CSV", importCsv:"Uvoz CSV", importTitle:"Uvoz koluta iz CSV-a", importHint:"CSV datoteka s retkom zaglavlja: code, brand, material, finish, color_name, color, net_g, remaining_g, tare_g, price, location, low_g, note. Datoteka iz Izvoz CSV odgovara takva kakva jest. Prazne ćelije ostavljaju vrijednost nepromijenjenom.", importFound:"{n} koluta u datoteci: {a} novih, {u} već na zalihi.", updateExisting:"Ažuriraj kolute koji su već na zalihi", doImport:"Uvezi", importDone:"Dodano {a}, ažurirano {u}, preskočeno {s}.", importRow:"Redak {r}: {e}", importNone:"U datoteci nisu pronađeni koluti.", month:"Ovaj mjesec", printsN:"ispisa", tareSrc:{spool:"izvagano za ovaj kolut", brand:"izvagano za marku", web:"poznata vrijednost za marku (±10 g)", generic:"opća procjena"}, all:"Sve", slot:"Utor", nothing:"Još ništa nije ispisano.", ext:"Vanjski", st:{running:"Ispisuje", pause:"Pauzirano", prepare:"Priprema", slicing:"Rezanje", init:"Pokretanje", finish:"Završeno", failed:"Neuspjelo", idle:"Neaktivan", offline:"Izvan mreže", unknown:"Nepoznato"}, left:"preostalo", doneAt:"gotovo u", perJob:"grama za zadatak", needs:"još potrebno", nozzle:"mlaznica", bed:"podloga", target:"cilj", layer:"sloj", notEnough:"Nedovoljno: nedostaje oko {g} g", feeds:"uvlači {s}", materials:"Materijali", newMaterial:"+ Novi materijal", matName:"Naziv materijala", codeStart:"Početak koda", codeStartHint:"Kodovi ovog materijala počinju s {p}, npr. {p}-BLA-BL", matsHint:"Ugrađeni i vlastiti materijali. Kliknite vlastiti materijal da promijenite početak njegova koda.", removeMat:"Ukloni", grp:{basic:"Svakodnevni", tech:"Tehnički (zatvoreni pisač)", hot:"Visoka temperatura", support:"Potpora", own:"Vlastiti", other:"Ostalo"}, need:{enclosure:"najbolje u zatvorenom pisaču", hardened:"kaljena mlaznica", dry:"osušiti prije ispisa", hot:"potreban pisač za visoke temperature"}, scheme:"Shema boja", schemes:{default:"Home Assistant", bambu:"Bambu tamna", bambu_light:"Bambu svijetla"}, sectionsL:"Odjeljci", cardTitle:"Naslov", bySlot:"Po utoru · na kolutu / još potrebno", codePh:"Kod koluta, npr. A-BLA-BL-2", codeHint:"Upišite kod s naljepnice koluta da ga pronađete i stavite u utor.", notFound:"Kolut {c} nije na zalihi.", newWithCode:"Dodaj novi kolut {c}", toSlot:"U utor", inSlot:"u {s}", allAbove:"Sve boje su iznad {g}.", spool1:"kolut", spoolsN:"koluta", fromAms:"Učitaj iz AMS-a"},
};

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : null; };
const g0 = v => `${Math.round(num(v) || 0).toLocaleString().replace(/,/g, " ")} g`;
const hex = v => /^#[0-9a-f]{6}/i.test(v || "") ? v.slice(0, 7) : "#888888";
const GENERIC_TARE = 200;
const HIST_SHORT = 5, HIST_MIN = 260, LOW_SHORT = 4;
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
const PRINTER_SVCS = ["add_spool", "update_spool", "assign_slot", "add_spool_from_slot", "revert_print", "edit_print"];
const extName = (t, slot) => t.ext + (slot === "ext2" ? " 2" : "");
const fmt = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? "");
const matBase = m => String(m || "").toUpperCase().split(/[\s+-]/)[0];
const codeKey = v => String(v || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const isActive = s => !s.archived && !s.empty;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const daysSince = day => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(day || ""); if (!m) return null; const a = new Date(+m[1], m[2] - 1, +m[3]), b = new Date(); b.setHours(0, 0, 0, 0); return Math.round((b - a) / 864e5); };
const light = h => { const x = hex(h); const r = parseInt(x.slice(1,3),16), g = parseInt(x.slice(3,5),16), b = parseInt(x.slice(5,7),16); return (r*299 + g*587 + b*114) / 1000 > 200; };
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

// Realistic spool: the wound filament is layered CSS backgrounds (finish texture, winding, depth, gloss) masked to a ring
// that shrinks with the remaining grams; a dark reusable flange with four windows lies on top.
function seeded(str) { let h = 2166136261; for (const c of String(str)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const MAT_FINISH = {"PLA WOOD": "wood", "PLA MARBLE": "marble", "PLA SILK": "silk", "PLA MATTE": "matte", "PLA STONE": "stone", "PLA GALAXY": "galaxy", "PLA GRADIENT": "gradient", "PLA SILK DUAL": "dual", "PLA SILK TRI": "tri"};
const MULTI = {dual: 2, tri: 3, gradient: 3};
const svgURI = s => `url('data:image/svg+xml,${encodeURIComponent(s).replace(/'/g, "%27")}')`;
// speckles and veins from SVG noise, tiled
const noise = (freq, oct, rgb, a, b, seed = 3) => svgURI(`<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><filter id='f' x='0' y='0'><feTurbulence type='fractalNoise' baseFrequency='${freq}' numOctaves='${oct}' seed='${seed}'/><feColorMatrix values='0 0 0 0 ${rgb[0]} 0 0 0 0 ${rgb[1]} 0 0 0 0 ${rgb[2]} ${a} 0 0 0 ${b}'/></filter><rect width='300' height='300' filter='url(#f)'/></svg>`);
const NZ = {
  matte: noise(0.9, 2, [0, 0, 0], 0.35, -0.12),
  wood1: noise(0.75, 2, [0.22, 0.12, 0.05], 2.4, -1.25, 7), wood2: noise("0.012 0.09", 3, [0.45, 0.28, 0.12], 1.1, -0.35, 4),
  marble1: noise(0.55, 3, [0.08, 0.08, 0.09], 3.2, -1.75, 11), marble2: noise(0.9, 1, [1, 1, 1], 1.6, -0.9, 5),
  stone1: noise(1.1, 2, [0.12, 0.11, 0.1], 3.4, -1.7, 2), stone2: noise(1.3, 1, [0.62, 0.52, 0.42], 2.6, -1.45, 9), stone3: noise(1.2, 1, [0.95, 0.95, 0.92], 2.6, -1.55, 13),
};
function glitter(n, seed) {
  const rnd = seeded(seed), out = [];
  for (let i = 0; i < n; i++) { const x = (rnd() * 100).toFixed(1), y = (rnd() * 100).toFixed(1), s = (0.4 + rnd() * 0.9).toFixed(2), c = ["#fff", "#ffe9b0", "#bfe3ff"][i % 3];
    out.push(`radial-gradient(circle at ${x}% ${y}%, ${c} 0 ${s}px, transparent ${(+s + 0.8).toFixed(2)}px)`); }
  return out.join(",");
}
const WIND = "repeating-radial-gradient(circle closest-side at 50% 50%, rgba(0,0,0,.16) 0 .8px, rgba(255,255,255,.05) .8px 1.6px, transparent 1.6px 2.6px)";
const DEPTH = "radial-gradient(circle closest-side, rgba(0,0,0,.55) 30%, rgba(0,0,0,.08) 42%, transparent 60%, rgba(0,0,0,.08) 80%, rgba(0,0,0,.45) 93%)";
const GLOSS = a => `linear-gradient(140deg, rgba(255,255,255,${a}), rgba(255,255,255,0) 38%, rgba(0,0,0,0) 62%, rgba(0,0,0,.25))`;
const SILK = "conic-gradient(from 20deg, rgba(255,255,255,.65), rgba(0,0,0,.30) 12%, rgba(255,255,255,.55) 25%, rgba(0,0,0,.30) 37%, rgba(255,255,255,.65) 50%, rgba(0,0,0,.30) 62%, rgba(255,255,255,.55) 75%, rgba(0,0,0,.30) 87%, rgba(255,255,255,.65))";
// coextruded dual and tri colour: the colours lie side by side along the strand, seen as fine alternating bands
function bands(cs) {
  const n = cs.length * 6, seg = 360 / n;
  const conic = `conic-gradient(from 10deg, ${Array.from({length: n}, (_, i) => `${cs[i % cs.length]} ${(i * seg).toFixed(2)}deg ${((i + 1) * seg).toFixed(2)}deg`).join(",")})`;
  const rings = `repeating-radial-gradient(circle closest-side, ${cs.map((x, i) => `${x}aa ${(i * 1.3).toFixed(1)}px ${((i + 1) * 1.3).toFixed(1)}px`).join(",")})`;
  return `${rings}, ${conic}`;
}
const FX = {
  "": c => [WIND, GLOSS(.32), DEPTH, c[0]],
  matte: c => [WIND, DEPTH, NZ.matte, c[0]],
  silk: c => [WIND, SILK, DEPTH, c[0]],
  wood: c => [WIND, NZ.wood1, NZ.wood2, GLOSS(.12), DEPTH, c[0]],
  marble: c => [WIND, NZ.marble1, NZ.marble2, GLOSS(.18), DEPTH, c[0]],
  stone: c => [WIND, NZ.stone1, NZ.stone2, NZ.stone3, DEPTH, c[0]],
  galaxy: (c, id) => [WIND, glitter(60, id), GLOSS(.32), DEPTH, c[0]],
  rainbow: () => [WIND, SILK, DEPTH, "conic-gradient(#ff3b30,#ff9500,#ffcc00,#34c759,#0a84ff,#5e5ce6,#bf5af2,#ff3b30)"],
  clear: c => [WIND, GLOSS(.32), "radial-gradient(circle closest-side, rgba(255,255,255,0) 40%, rgba(255,255,255,.25) 92%)", c[0]],
  neon: c => [WIND, GLOSS(.32), DEPTH, c[0]],
  dual: c => [WIND, SILK, DEPTH, bands(c)],
  tri: c => [WIND, SILK, DEPTH, bands(c)],
  // the colour changes along the length: inner layers one colour, outer layers the next
  gradient: c => [WIND, GLOSS(.32), DEPTH, `radial-gradient(circle closest-side, ${c.map((x, i, a) => `${x} ${(30 + i * 58 / (a.length - 1)).toFixed(1)}%`).join(",")})`],
};
// all colours of a spool: the main colour, then the extra ones of dual, tri-colour and gradient filament
function spoolColors(s, fin) {
  const extra = String(s?.colors || "").split(",").map(x => x.trim()).filter(x => /^#?[0-9a-f]{6}$/i.test(x)).map(hex);
  return [hex(s?.color), ...extra].slice(0, MULTI[fin] || 1);
}
function flangeSvg() {
  const R = 75, ri = 25, ro = 68, w = 72, p = (r, a) => `${(R + r * Math.cos(a)).toFixed(2)} ${(R + r * Math.sin(a)).toFixed(2)}`;
  let win = "";
  for (let k = 0; k < 4; k++) {
    const a0 = (k * 90 - w / 2 - 45) * Math.PI / 180, a1 = (k * 90 + w / 2 - 45) * Math.PI / 180;
    win += `M${p(ri, a0)} L${p(ro, a0)} A${ro} ${ro} 0 0 1 ${p(ro, a1)} L${p(ri, a1)} A${ri} ${ri} 0 0 0 ${p(ri, a0)} Z `;
  }
  return svgURI(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 150 150'><defs><radialGradient id='m' cx='.45' cy='.4'><stop offset='0' stop-color='#3d3d43'/><stop offset='1' stop-color='#17171a'/></radialGradient></defs>
    <path fill='url(#m)' fill-opacity='.92' fill-rule='evenodd' d='M${R} 0 a${R} ${R} 0 1 0 .01 0 Z ${win}'/>
    <circle cx='75' cy='75' r='73.5' fill='none' stroke='#5a5a62' stroke-width='1.5'/><circle cx='75' cy='75' r='67' fill='none' stroke='#000' stroke-opacity='.5'/>
    <circle cx='75' cy='75' r='27' fill='#232327' stroke='#4a4a52'/><circle cx='75' cy='75' r='15' fill='#0b0b0c' stroke='#666' stroke-width='1.2'/>
    <circle cx='75' cy='57' r='2.2' fill='#0b0b0c'/><circle cx='75' cy='93' r='2.2' fill='#0b0b0c'/><circle cx='57' cy='75' r='2.2' fill='#0b0b0c'/><circle cx='93' cy='75' r='2.2' fill='#0b0b0c'/>
    <path d='M30 40 A55 55 0 0 1 75 18' fill='none' stroke='#fff' stroke-opacity='.18' stroke-width='3' stroke-linecap='round'/></svg>`);
}
const FLANGE = flangeSvg();
const finishOf = (s, opts = {}) => s ? (opts.finish || s.finish || MAT_FINISH[String(s.material || "").toUpperCase()] || "") : "";

// one spool: the filament shrinks with the remaining grams; an unknown spool in the AMS shows its colour faintly
function reel(s, size = 96, opts = {}) {
  const pct = s ? Math.max(0, Math.min(1, (num(s.remaining_g) || 0) / (num(s.net_g) || 1000))) : (opts.ams ? 1 : 0);
  let fin = finishOf(s, opts);
  let cs = s ? spoolColors(s, fin) : (opts.ams ? [hex(opts.ams)] : []);
  if (MULTI[fin] && cs.length < 2) fin = fin === "gradient" ? "" : "silk";
  let fil = "";
  if (cs.length && pct > 0) {
    const hub = 30, wound = hub + 58 * Math.max(0.06, pct);
    const mask = `radial-gradient(circle closest-side, transparent ${hub}%, #000 ${hub + .6}%, #000 ${wound.toFixed(1)}%, transparent ${(wound + .8).toFixed(1)}%)`;
    const st = [!s ? "opacity:.38" : fin === "clear" ? "opacity:.72" : "", fin === "neon" ? `filter:drop-shadow(0 0 ${Math.max(2, size / 25).toFixed(0)}px ${cs[0]})` : ""].filter(Boolean).join(";");
    // a thin rim on the outermost layer shows how much is left, also for black filament on the black spool
    const rim = `radial-gradient(circle closest-side, transparent ${(wound - 2.2).toFixed(1)}%, ${light(cs[0]) ? "rgba(0,0,0,.28)" : "rgba(255,255,255,.3)"} ${(wound - .6).toFixed(1)}%, transparent ${(wound + .2).toFixed(1)}%)`;
    fil = `<div class="fil" style="${st};background:${[rim, ...(FX[fin] || FX[""])(cs, s?.id || "x")].join(",")};-webkit-mask:${mask};mask:${mask}"></div>`;
  }
  return `<div class="reel ${opts.spin ? "spin" : ""} ${opts.cls || ""}" style="width:${size}px;height:${size}px;${opts.style || ""}" aria-hidden="true"><div class="rot">${fil}<div class="fl"></div></div></div>`;
}

// identical spools on one pile: the current one in front, up to two behind it, slightly darker
function pile(items, size, cur) {
  const back = Math.min(items.length - 1, 2), dx = Math.round(size * .08), dy = Math.round(size * .04);
  let out = "";
  for (let k = back; k >= 1; k--) out += reel({...cur, remaining_g: cur.net_g || 1000}, size, {cls: "back", style: `left:${k * dx}px;top:${(back - k) * dy}px`});
  out += reel(cur, size, {style: `left:0;top:${back * dy}px`});
  return `<div class="pile" style="width:${size + back * dx}px;height:${size + back * dy}px">${out}</div>`;
}

const STYLE = `
  :host{--bfo-flange:var(--secondary-background-color,#f3f3f3);--bfo-hub:#e8e8e8;--bfo-hole:#9a9a9a;--bfo-accent:#d9541e;display:block}
  ha-card{display:block;padding:16px;overflow:hidden;container-type:inline-size}
  @media (prefers-reduced-motion:no-preference){.reel.spin .rot{animation:bfo-spin 7s linear infinite}@keyframes bfo-spin{to{transform:rotate(360deg)}}}
  /* colour schemes in the style of Bambu Studio: green accent, dark or light */
  :host([scheme=bambu]){--bfo-accent:#00ae42;--primary-color:#00ae42;--card-background-color:#242428;--ha-card-background:#242428;--secondary-background-color:#2f2f35;
    --primary-text-color:#efeff0;--secondary-text-color:#a3a3ab;--divider-color:#3e3e45;--bfo-flange:#2f2f35;--bfo-hub:#45454c;--bfo-hole:#77777f;color-scheme:dark}
  :host([scheme=bambu_light]){--bfo-accent:#00ae42;--primary-color:#00ae42;--card-background-color:#ffffff;--ha-card-background:#ffffff;--secondary-background-color:#f2f3f5;
    --primary-text-color:#262e30;--secondary-text-color:#6b7075;--divider-color:#dcdee2;--bfo-flange:#eef0f2;--bfo-hub:#e2e4e8;--bfo-hole:#9a9ea4;color-scheme:light}
  :host([scheme]) ha-card{background:var(--card-background-color);color:var(--primary-text-color)}
  :host([scheme=bambu]) .badge{filter:brightness(1.7) saturate(.9)}
  .reel{position:relative;display:inline-block;flex:none;vertical-align:middle}.reel .rot,.reel .fil,.reel .fl{position:absolute;inset:0}
  .reel .fil{border-radius:50%}.reel .fl{background:${FLANGE} center/100% 100% no-repeat}
  .pile{position:relative;flex:none}.pile .reel{position:absolute}.reel.back{filter:brightness(.55) saturate(.8)}
  .sp-item .cnt{display:inline-block;background:var(--bfo-accent);color:#fff;border-radius:9px;padding:0 6px;font-size:10.5px;font-weight:700;margin-left:4px;vertical-align:1px}
  .sp-item .bar{width:70%;height:4px;border-radius:2px;background:var(--divider-color);overflow:hidden;margin-top:2px}.sp-item .bar i{display:block;height:100%;border-radius:2px}
  .sp-item.stk.on{background:var(--secondary-background-color)}
  .xc{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.xc input[type=color]{width:56px;height:34px;padding:2px}.xc .ck{display:flex;gap:6px;align-items:center}.xc[hidden],.xc [hidden]{display:none!important}
  .camrow{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.cam{display:grid;gap:8px;justify-items:center;padding:8px;border:1px solid var(--divider-color);border-radius:10px}.cam .vw{position:relative;width:100%;max-width:360px;aspect-ratio:4/3;background:#000;border-radius:8px;overflow:hidden}.cam video,.cam img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}.cam [hidden]{display:none!important}.cam .ring{display:block;position:absolute;left:50%;top:50%;width:27%;height:0;padding-top:27%;transform:translate(-50%,-50%);border:3px solid #fff;border-radius:50%;box-shadow:0 0 0 2px rgba(0,0,0,.6)}.cam .sw{display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:center}.cam .chip-c{width:44px;height:44px;border-radius:50%;border:2px solid var(--divider-color)}.cam .acts{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}
  .sec{margin-bottom:22px}.sec:last-child{margin-bottom:0}
  .lay{display:flex;flex-direction:column;gap:22px}.lay .sec{margin:0}.lay .col{display:contents}
  @container (min-width:1200px){
    .lay:not(.one){display:grid;grid-template-columns:minmax(0,2fr) minmax(300px,1fr);gap:26px 28px;align-items:start}
    .lay:not(.one) .ams .slots{grid-template-columns:repeat(auto-fit,minmax(130px,1fr))}
    .lay:not(.one) .col{display:flex;flex-direction:column;gap:22px;min-width:0}
    .lay:not(.one) .side{border-left:1px solid var(--divider-color);padding-left:28px}
    .lay:not(.one) .full{grid-column:1/-1}
    .lay:not(.one) .hist tr:nth-child(n+6){display:table-row}
    .lay:not(.one) .more{display:none}
  }
  h2{font-size:16px;font-weight:600;margin:0 0 12px;display:flex;align-items:center;gap:8px}
  h2 .n{font-weight:400;color:var(--secondary-text-color);font-size:13px}
  h2 .sp{flex:1}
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
  .stats .al b{font-weight:700} .stats .al.pause b{color:#c27c00} .stats .al.failed b{color:var(--error-color,#db4437);text-decoration:line-through}
  .badge{font-size:11px;padding:1px 6px;border-radius:6px;background:rgba(76,175,80,.16);color:#2e7d32;font-weight:600}
  .badge.PA,.badge.PA6,.badge.PA12,.badge.PAHT,.badge.PPA,.badge.PC,.badge.PET,.badge.PPS,.badge.PP,.badge.POM,.badge.PCTG{background:rgba(96,125,139,.2);color:#37474f}
  .badge.PEEK,.badge.PEKK,.badge.PEI{background:rgba(121,85,72,.2);color:#5d4037}.badge.PVA,.badge.BVOH,.badge.HIPS{background:rgba(158,158,158,.22);color:#424242}
  .needs{font-size:12px;margin-top:-4px}.needs:empty{display:none}
  .mgrp{font-size:12px;font-weight:600;color:var(--secondary-text-color);margin:10px 0 4px;text-transform:uppercase;letter-spacing:.04em}
  .brow.ro{cursor:default}
  .brow.mrow{grid-template-columns:minmax(90px,130px) 52px 1fr 40px}
  .badge.PETG{background:rgba(33,150,243,.16);color:#1565c0}.badge.ASA,.badge.ABS{background:rgba(156,39,176,.14);color:#7b1fa2}.badge.TPU{background:rgba(255,152,0,.18);color:#e65100}
  button.b{border:0;border-radius:8px;padding:8px 12px;cursor:pointer;font:inherit;font-size:13px;background:var(--bfo-accent);color:#fff}
  button.s{background:var(--card-background-color);color:var(--primary-text-color);border:1px solid var(--divider-color)}
  button.d{background:var(--error-color,#db4437)}
  button.chip{border:1px solid var(--divider-color);background:var(--card-background-color);color:var(--primary-text-color);border-radius:16px;padding:5px 12px;cursor:pointer;font:inherit;font-size:13px}
  button.chip.on{background:var(--primary-text-color);color:var(--card-background-color)}
  select,input,textarea{font:inherit;font-size:14px;color:var(--primary-text-color);background:var(--card-background-color);border:1px solid var(--divider-color);border-radius:8px;padding:7px 8px;box-sizing:border-box;width:100%}
  .err{margin-bottom:12px;padding:10px;border-radius:8px;background:rgba(219,68,55,.14);color:var(--error-color)}
  /* printer */
  .live{display:flex;gap:20px;align-items:center;flex-wrap:wrap}
  .ring{position:relative;width:128px;height:128px;flex:none}
  .ring svg{transform:rotate(-90deg)}
  .ring .t{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
  .ring .t b{font-size:28px;font-weight:500}
  .ring .t .muted{font-size:11px;text-align:center;line-height:1.2;max-width:88%}
  .stats{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:12px 18px;flex:1;min-width:240px}
  .stats b{display:block;font-size:19px;font-weight:500;white-space:nowrap}
  .costline{font-size:12px;margin-top:10px}
  .monthline{display:flex;gap:14px;flex-wrap:wrap;align-items:baseline;font-size:13px;padding:8px 10px;border-radius:8px;background:var(--secondary-background-color);margin-bottom:8px}
  .job{font-size:17px;font-weight:600;margin:6px 0 10px;word-break:break-word}
  .feed{margin-top:14px;padding:10px 12px;border-radius:10px;background:var(--secondary-background-color);border-left:3px solid var(--divider-color)}
  .feed.bad{border-left-color:var(--error-color,#db4437)}
  .feed.now{border-left-color:var(--bfo-accent)}
  .feed .on{color:var(--bfo-accent);font-weight:600;font-size:12px;margin-left:4px}
  .feedh{margin-top:14px;font-size:12px}
  .feedh + .feed{margin-top:6px}
  .feed + .feed{margin-top:8px}
  .feed .row{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap}
  .bar{height:6px;border-radius:3px;background:var(--divider-color);overflow:hidden;margin-top:8px}
  .bar i{display:block;height:100%;background:var(--c,#333)}
  .bad-t{color:var(--error-color,#db4437);font-size:12px}
  /* ams */
  .amswrap{display:flex;gap:12px;flex-wrap:wrap}
  .ams{flex:4 1 480px;background:var(--secondary-background-color);border-radius:14px;padding:10px}
  .ams.ht{flex:1 1 170px}
  .ams .slots{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
  .amswrap.many .ams:not(.ht){flex:1 1 100%}
  .amswrap.many .extbox,.amswrap.many .ams.ht{flex:0 1 200px}
  .fmrow{display:flex;gap:8px;align-items:center;margin:4px 0;flex-wrap:wrap}
.fmline{display:flex;gap:4px 10px;align-items:center;flex-wrap:wrap;margin:2px 0 6px}.fmline .fmrow{margin:0}.fmlk{width:auto;max-width:100%;font-size:13px}
  .psw{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 10px}
  .drychip{display:inline-block;margin-top:4px;font-size:11px;font-weight:600;color:#b45309;background:rgba(245,158,11,.15);border-radius:8px;padding:1px 7px}
  .hum{font-size:12px;font-weight:500;color:var(--secondary-text-color)}.hum.hi{color:#e5484d;font-weight:700}
  .drow{display:flex;gap:6px}.drow input{flex:1;min-width:0}
  .prow{display:flex;gap:6px;align-items:center}.prow select{flex:1;min-width:0}.prow input{width:84px;flex:none}
  .pacts{display:flex;flex-direction:column;gap:4px;align-items:flex-end}
  .statl{display:flex;flex-direction:column;gap:6px;margin:10px 0}.statl .st{display:grid;grid-template-columns:minmax(80px,1.2fr) 2fr 64px 64px;gap:10px;align-items:center;font-size:13px}
  .statl .st .mono{text-align:right}.statl .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.statl .bar{height:8px;border-radius:4px;background:var(--divider-color);overflow:hidden}.statl .bar i{display:block;height:100%;background:var(--bfo-accent);border-radius:4px}
  .lbl-list{max-height:46vh;overflow:auto;display:flex;flex-direction:column;gap:2px;margin:8px 0;border:1px solid var(--divider-color);border-radius:8px;padding:6px 8px}
  .lbl-list .ck{display:flex;gap:8px;align-items:center;font-size:13px;padding:3px 0}.lbl-list .dot{width:12px;height:12px;border-radius:50%;flex:none;border:1px solid var(--divider-color)}
  .qrlabel .sw{display:inline-block;width:10px;height:10px;border-radius:50%;border:1px solid #999;margin-right:4px;vertical-align:-1px}
  .qrlabel{display:flex;gap:14px;align-items:center;background:#fff;color:#111;border-radius:10px;padding:10px;margin:8px 0}
  .qrlabel .qr{width:120px;height:120px;flex:none}.qrlabel .qr svg{width:100%;height:100%}.qrlabel .muted{color:#555}
  .extbox{flex:1 1 170px;background:var(--secondary-background-color);border-radius:14px;padding:10px;display:flex}
  .extbox .slot{flex:1}
  .slot{background:var(--card-background-color);border-radius:12px;padding:10px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;border:2px solid transparent;min-width:0}
  .slot.on{border-color:var(--bfo-on,var(--bfo-accent));outline:1px solid var(--bfo-on-ring,transparent);outline-offset:-3px}
  .slot .hd{align-self:stretch;display:flex;justify-content:space-between;align-items:center;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--secondary-text-color)}
  .slot .hd .on{color:var(--bfo-accent);font-weight:600}
  .dot{width:12px;height:12px;border-radius:50%;border:1px solid rgba(0,0,0,.25);display:inline-block;flex:none}
  .slot .g{font-size:15px;font-weight:600}
  .slot select{margin-top:auto}
  .warn{align-self:stretch;text-align:left;font-size:12px;padding:8px;border-radius:8px;background:rgba(255,152,0,.14);border-left:3px solid #f0a020;display:flex;flex-direction:column;gap:6px}
  .warn.info{background:rgba(3,169,244,.10);border-left-color:#03a9f4}
  .amsfoot{display:flex;justify-content:space-between;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--secondary-text-color);padding:8px 4px 0}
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
  .tools{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}
  .tools input[type=search]{flex:1 1 180px;width:auto}
  .group{margin-bottom:14px}
  .group .gh{display:flex;gap:8px;align-items:center;margin-bottom:6px}
.gwrap{container:gf/inline-size}.gflow{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));grid-auto-flow:row dense;gap:4px 14px;align-items:stretch}.gflow>.s2{grid-column:span 2}.gflow>.s3{grid-column:span 3}
  @container gf (max-width:477px){.gflow>.s3{grid-column:span 2}}@container gf (max-width:313px){.gflow>.s2,.gflow>.s3{grid-column:auto}}.gflow>.group{min-width:0;display:flex;flex-direction:column;margin-bottom:10px}.gflow .shelf{flex:1;align-content:start;align-items:start}
  .gflow .gth{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:8px;row-gap:2px;align-items:center;align-content:start;min-height:3.4em}.gth .gtn{overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;line-height:1.2}.gth .gtc{grid-column:1/-1}
  .shelf{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px 6px;padding:8px 4px 10px;border-bottom:6px solid var(--divider-color);border-radius:0 0 4px 4px}
  .sp-item{display:flex;flex-direction:column;align-items:center;text-align:center;gap:2px;cursor:pointer;border:0;background:none;color:inherit;font:inherit;padding:4px;border-radius:10px}
  .sp-item:hover{background:var(--secondary-background-color)}
  .sp-item .nm{font-size:12px;line-height:1.2}
  .sp-item .cd{font-size:10px;color:var(--secondary-text-color)}
  .sp-item .gg{font-size:12px;font-weight:600}
  .sp-item .lo{color:#e08a00}
  .sp-item .sl{font-size:11px;color:var(--bfo-accent);font-weight:600}
  .sp-item.off{opacity:.45}
  /* history */
  table{width:100%;border-collapse:collapse;font-size:13px}
  td{padding:7px 4px;border-bottom:1px solid var(--divider-color);vertical-align:top}
  tr.off{opacity:.5}
  td.nw{white-space:nowrap}
  td.pn{overflow-wrap:anywhere;width:100%}td.pn .parts{display:flex;flex-wrap:wrap;gap:0 10px;font-size:12px;margin-top:2px}td.pn .parts span{white-space:nowrap}td.pn .parts .nosp{font:inherit;font-size:12px;border:0;border-radius:6px;padding:0 6px;cursor:pointer;background:rgba(255,152,0,.18);color:inherit;white-space:normal;text-align:left;max-width:100%}
  @container (max-width:520px){td.nw{white-space:normal}table{font-size:12px}td{padding:6px 2px}}
  /* dialog */
  dialog{border:0;border-radius:14px;padding:0;max-width:540px;width:calc(100% - 24px);background:var(--card-background-color);color:var(--primary-text-color)}
  dialog::backdrop{background:rgba(0,0,0,.45)}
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
  .rw{position:relative;display:inline-block;padding:10px;line-height:0}
  .rw .gauge{position:absolute;inset:0;width:100%;height:100%;fill:none;stroke-width:5;stroke-linecap:round;pointer-events:none}
  .rw .gauge .trk{stroke:var(--divider-color)}
  .slot .pct{font-size:11px;margin-top:-4px}
  @supports (background:color-mix(in srgb,red 50%,blue)){
    .slot.glow{background:radial-gradient(circle at 50% 34%,color-mix(in srgb,var(--g) 24%,transparent) 0%,transparent 55%),var(--card-background-color)}
    .slot.glow.on{box-shadow:0 0 22px color-mix(in srgb,var(--g) 55%,transparent)}
  }
  .cgs{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:-4px 0 12px;font-size:13px}
  .cgb{width:24px;height:24px;border-radius:50%;border:1px solid rgba(127,127,127,.5);background:var(--c);cursor:pointer;padding:0;flex:none}
  .cgb.on{box-shadow:0 0 0 2px var(--card-background-color),0 0 0 4px var(--bfo-accent)}
  .cgdot{width:14px;height:14px;border-radius:50%;border:1px solid rgba(127,127,127,.5);display:inline-block;flex:none}
  .hist{scrollbar-width:thin}
  .hist:not(.all) tr:nth-child(n+6){display:none}
  button.b.more{display:block;width:100%;margin-top:8px}
  @container (max-width:520px){td.pn .parts span{white-space:normal}.pacts .b{padding:6px 9px}}
  @media (max-width:600px){.form{grid-template-columns:1fr}.ring{width:104px;height:104px}.ring svg{width:104px;height:104px}.ams{flex-basis:100%}.ams .slots{grid-template-columns:repeat(2,1fr)}.form3{grid-template-columns:1fr 1fr}.form3 label:first-child{grid-column:1/-1}}
`;

class FilamentOrganiserCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode: "open"});
    this._data = null; this._q = ""; this._mat = ""; this._brand = ""; this._by = (() => { try { return localStorage.getItem("bfo-group-by") || "mat"; } catch (e) { return "mat"; } })(); this._showEmpty = false; this._cg = ""; this._histAll = false; this._open = new Set(); this._dlg = null; this._err = ""; this._code = ""; this._codeRes = null;
  }
  static getStubConfig() { return {sections: [...ALL_SECTIONS]}; }
  static getConfigElement() { return document.createElement(TAG + "-editor"); }
  static schemeNames(lang) { return langOf(lang).schemes; }
  // for the side panel, which has no card editor: texts and the colour options as flat fields
  static texts(lang) { return langOf(lang); }
  static colorFields(config) { return FilamentOrganiserCardEditor.flat(config || {}); }
  static colorConfig(value, prev) { return FilamentOrganiserCardEditor.unflat({}, value, prev || {}); }
  setConfig(config) {
    this._config = {sections: ALL_SECTIONS, ...(config || {})};
    const want = this._config.printer || (() => { try { return localStorage.getItem("bfo-printer") || ""; } catch (e) { return ""; } })();
    if (want !== this._printer) { this._printer = want; this._resubscribe(); }
    this._sections = (this._config.sections || ALL_SECTIONS).filter(s => ALL_SECTIONS.includes(s));
    this._scheme = SCHEMES.includes(this._config.scheme) && this._config.scheme !== "default" ? this._config.scheme : "";
    if (this._scheme) this.setAttribute("scheme", this._scheme); else this.removeAttribute("scheme");
    this.render();
  }
  getCardSize() { return 4 + 3 * (this._sections || ALL_SECTIONS).length; }
  getGridOptions() { return {columns: "full", min_columns: 6}; }
  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first) {
      this._subscribe();
      Promise.all([hass.loadBackendTranslation?.("services", DOMAIN), hass.loadBackendTranslation?.("selector", DOMAIN)])
        .then(() => this.render()).catch(() => {});
    } else if (this._sections?.includes("printer")) {
      this._renderLive();
    }
  }
  get t() { return langOf(this._hass?.language); }
  field(name) { const k = `component.${DOMAIN}.services.add_spool.fields.${name}.name`; const v = this._hass?.localize?.(k); return v && v !== k ? v : name.replace(/_g$/, "").replace(/_/g, " "); }
  finishName(f) { if (!f) return "—"; const k = `component.${DOMAIN}.selector.finish.options.${f}`; const v = this._hass?.localize?.(k); return v && v !== k ? v : f; }
  // the promise is kept at once: set hass and connectedCallback come right after each other and must not open two subscriptions
  _subscribe() {
    if (this._unsub || !this._hass) return;
    const msg = {type: `${DOMAIN}/subscribe`}; if (this._printer) msg.printer = this._printer;
    const sub = Promise.resolve(this._hass.connection.subscribeMessage(d => { this._data = d; if (this.isConnected) this.render(); else this._stale = true; }, msg));
    this._unsub = sub;
    sub.catch(e => { if (this._unsub === sub) this._unsub = null; this._err = e.message || String(e); this.render(); });
  }
  connectedCallback() { if (this._hass) this._subscribe(); if (this._stale) { this._stale = false; this.render(); } if (this.shadowRoot.querySelector("ha-card")) this._observeLayout(); }
  _resubscribe() {
    if (!this._unsub) return;
    const u = this._unsub; this._unsub = null; Promise.resolve(u).then(f => f && f()).catch(() => {});
    this._data = null; this._subscribe();
  }
  pickPrinter(id) {
    this._printer = id;
    try { localStorage.setItem("bfo-printer", id); } catch (e) { /* private mode */ }
    this._resubscribe(); this.render();
  }
  disconnectedCallback() { this._ro?.disconnect(); if (this._unsub) { const u = this._unsub; this._unsub = null; Promise.resolve(u).then(f => f && f()).catch(() => {}); } }
  async call(service, data, ret = false) {
    if (PRINTER_SVCS.includes(service) && (this._data?.printers || []).length > 1 && this._data.entry_id) data = {...data, printer: this._data.entry_id};
    try {
      this._err = "";
      if (ret) { const r = await this._hass.callService(DOMAIN, service, data, undefined, false, true); return r?.response || true; }
      await this._hass.callService(DOMAIN, service, data); return true;
    } catch (e) { this._err = e.message || String(e); this.render(); return false; }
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
  // "PLA Basic", else the material with its finish: "PLA Silk", "PETG matte"
  typeName(s) {
    const p = String(s.product || "").trim(); if (p) return p;
    // the material without a finish word ("PLA Matte", "PLA Silk"), then the finish in the user's language,
    // so a "PLA Matte" spool and a PLA spool with the matte finish land in the same group
    const words = String(s.material || "").trim().split(/\s+/).filter(Boolean);
    let f = s.finish || "";
    const rest = words.filter((w, i) => { const lw = w.toLowerCase(); if (i > 0 && FINISHES.includes(lw) && lw) { f ||= lw; return false; } return true; });
    return [rest.join(" "), f ? this.finishName(f) : ""].filter(Boolean).join(" ");
  }
  label(s) { return [s.code, this.name(s), s.brand].filter(Boolean).join(" · "); }
  slotName(slot) { return (this._data?.slots?.[slot] || {}).label || slot; }
  st(e) { const id = this._data?.printer?.entities?.[e]; return id ? this._hass?.states?.[id] : undefined; }
  money(v) {
    const cur = this._data?.currency || "EUR", n = num(v) || 0;
    try { return new Intl.NumberFormat(this._hass?.language || "en", {style: "currency", currency: cur, minimumFractionDigits: 2, maximumFractionDigits: 2}).format(n); }
    catch (e) { return `${n.toFixed(2)} ${cur}`; }
  }
  costText(c) {
    const t = this.t;
    return `${t.costMat} ${this.money(c.material)} · ${t.costEnergy} ${this.money(c.energy)} (${(num(c.kwh) || 0).toFixed(2)} kWh${c.energy_price_avg != null ? ` × ${num(c.energy_price_avg).toFixed(3)} ${esc(c.currency || this._data?.currency || "")}/kWh` : ""}, ${c.energy_source === "meter" ? t.measured : t.estimate})${c.price_guessed ? ` · ${t.guessed}` : ""}`;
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
    if (!this._config || this._dlg) return;
    const t = this.t, d = this._data, r = this.shadowRoot;
    const title = this._config.title;
    let head = "", cells = [], one = false;
    if (this._err) head += `<div class="err">${esc(this._err)}</div>`;
    if (!d) head += `<div class="muted">…</div>`;
    if (d && (d.printers || []).length > 1 && !this._config.printer)
      head += `<div class="psw" role="tablist" aria-label="${esc(t.printersL)}">${d.printers.map(p => `<button class="chip ${p.entry_id === d.entry_id ? "on" : ""}" data-printer="${esc(p.entry_id)}" role="tab" aria-selected="${p.entry_id === d.entry_id}">${esc(p.name)}</button>`).join("")}</div>`;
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
    this._fitHistory();
    const lv = r.getElementById("live"); if (lv && !lv._html && d) lv._html = this.liveHtml();
    this.bind();
  }
  _renderLive() {
    // Home Assistant sends new states many times a second: redraw only when the text changed
    const box = this.shadowRoot.getElementById("live");
    if (!box || this._dlg) return;
    const html = this.liveHtml();
    if (box._html === html) return;
    this._keepScroll(() => {
      const tmp = document.createElement("div"); tmp.innerHTML = html;
      const fresh = tmp.firstElementChild; fresh._html = html; box.replaceWith(fresh);
    });
    const pc = this.shadowRoot.querySelector('.cell[data-s="printer"]'); if (pc) pc._html = undefined;
  }
  // Wide layout: the prints list scrolls inside the height of the printer and AMS column,
  // so the shelf below starts right under the AMS and no empty space is left on the left.
  _fitHistory() {
    const r = this.shadowRoot, box = r.querySelector(".hist"), main = r.querySelector(".lay:not(.one) > .col:not(.side)");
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
    this._ro ||= new ResizeObserver(() => requestAnimationFrame(() => this._fitHistory()));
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

  sec_overview() {
    const t = this.t, d = this._data, s = d.summary || {}, m = (d.months || [])[0] || {grams: 0, prints: 0, cost: 0}, low = d.low || [], few = this.lowSpools();
    const mass = g => { const v = num(g) || 0; return v >= 1000 ? `${(v / 1000).toLocaleString(this._hass?.language, {minimumFractionDigits: 1, maximumFractionDigits: 1})} kg` : g0(v); };
    const status = (this.st("print_status")?.state || "").toLowerCase(), running = RUNNING.includes(status) && d.job, alert = alertOf(this.st("print_status"));
    const last = (d.prints || []).find(p => !p.reverted);
    const tile = (label, value, sub, color, width = 100, cls = "") => `<div class="kpi${cls ? ` ${cls}` : ""}"><div class="l">${cls ? ALERT_ICON[cls] : ""}${esc(label)}</div><div class="v mono">${esc(value)}</div><div class="s" title="${esc(sub)}">${esc(sub) || "&nbsp;"}</div><i style="width:${width}%;background:${color}"></i></div>`;
    const p = running ? Math.max(0, Math.min(100, num(d.job.progress) || 0)) : alert ? Math.max(0, Math.min(100, num(this.st("print_progress")?.state) || 0)) : 0;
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

  sec_printer() { return `<div class="sec"><h2>${esc(this._data.printer?.name || this.t.printer)}</h2>${this.liveHtml()}</div>`; }
  liveHtml() {
    const t = this.t, d = this._data, S = k => this.st(k);
    const status = (S("print_status")?.state || "unknown").toLowerCase();
    const running = RUNNING.includes(status), alert = alertOf(S("print_status")), badge = ALERT[status];
    const p = num(S("print_progress")?.state) ?? (d.job?.progress || 0);
    const weight = num(S("print_weight")?.state) || d.job?.total || 0;
    const task = S("subtask_name")?.state;
    const remain = num(S("remaining_time")?.state);
    const unit = S("remaining_time")?.attributes?.unit_of_measurement;
    const remMin = remain == null ? null : unit === "h" ? remain * 60 : unit === "s" ? remain / 60 : remain;
    const end = S("end_time")?.state;
    const endTxt = end && !["unknown","unavailable"].includes(end) ? new Date(end).toLocaleTimeString(this._hass?.language, {hour: "2-digit", minute: "2-digit"}) : "–";
    const temp = a => { const x = num(S(a)?.state); return x == null ? "–" : `${Math.round(x)} °C`; };
    const tgt = (label, b) => { const y = num(S(b)?.state); return y ? `${label} · ${t.target} ${Math.round(y)}` : label; };
    const layer = num(S("current_layer")?.state), layers = num(S("total_layers")?.state);
    const C = 2 * Math.PI * 54, off = C * (1 - Math.max(0, Math.min(100, p)) / 100);
    const pc = alert ? ALERT_COLOR[alert] : progressColor(this._config.progress_color, Math.max(0, Math.min(100, p)));
    const hm = m => m == null ? "–" : (m >= 60 ? `${Math.floor(m / 60)} h ${Math.round(m % 60)} min` : `${Math.round(m)} min`);
    const needs = running ? weight * (1 - p / 100) : 0;
    // cost: expected for the running print, otherwise the last recorded one
    const jc = running ? d.job_cost : null, cc = jc || (d.prints || []).find(x => !x.reverted && x.cost)?.cost;
    // filament feeding now
    let feed = "";
    const per = {};
    const wa = S("print_weight")?.attributes || {};
    for (const [k, v] of Object.entries(wa)) { const m = k.match(/^AMS (\d+) Tray (\d+)$/i); const g = num(v); if (!g) continue; const sl = m ? (m[1] === "1" ? m[2] : `${m[1]}-${m[2]}`) : /^external/i.test(k) ? "ext" : null; if (sl) per[sl] = (per[sl] || 0) + g; }
    if (running) {
      // every slot the print uses (slicer split per slot), plus the one feeding now
      const active = Object.entries(d.slots || {}).filter(([, v]) => v.tray?.active).map(([k]) => k);
      if (!Object.keys(per).length) for (const [k, v] of Object.entries(d.job?.weights || {})) { const g = num(v); if (g) per[k] = g; }
      const order = Object.keys(d.slots || {});
      const used = [...new Set([...Object.keys(per), ...active])].sort((a, b) => order.indexOf(a) - order.indexOf(b));
      for (const sl of used) {
        const slot = d.slots?.[sl] || {};
        const sp = this.spool(slot.spool_id), on = active.includes(sl);
        const need = (per[sl] ?? (used.length === 1 ? weight : 0)) * (1 - p / 100);
        const rem = sp ? num(sp.remaining_g) || 0 : null;
        const bad = rem != null && rem < need;
        feed += `<div class="feed ${bad ? "bad" : ""} ${on ? "now" : ""}"><div class="row"><span><span class="dot" style="background:${hex(sp?.color || slot.tray?.color)}"></span> <b>${esc(this.slotName(sl))}</b>${sp ? ` · ${esc(this.name(sp))}` : ""}${on && used.length > 1 ? ` <span class="on">${t.printing}</span>` : ""}</span>
          <span class="mono">${sp ? `${g0(rem)} / ${g0(need)}` : g0(need)}</span></div>
          ${sp ? `<div class="bar" style="--c:${hex(sp.color)}"><i style="width:${Math.min(100, rem / Math.max(1, num(sp.net_g) || 1000) * 100)}%"></i></div>` : ""}
          ${bad ? `<div class="bad-t">${esc(fmt(t.notEnough, {g: Math.ceil(need - rem)}))}</div>` : ""}</div>`;
      }
      if (used.length > 1) feed = `<div class="feedh muted">${esc(t.bySlot)}</div>` + feed;
    }
    return `<div id="live"><div class="live">
      <div class="ring"><svg width="128" height="128" viewBox="0 0 128 128"><circle cx="64" cy="64" r="54" fill="none" stroke="var(--divider-color)" stroke-width="10"/>
        <circle cx="64" cy="64" r="54" fill="none" stroke="${pc || "var(--bfo-accent)"}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/></svg>
        <div class="t"><b${pc ? ` style="color:${pc}"` : ""}>${Math.round(p)} %</b>${layers ? `<span class="muted">${t.layer} ${layer ?? "–"} / ${layers}</span>` : ""}</div></div>
      <div style="flex:1;min-width:240px">
        <span class="pill ${badge ? `al ${badge}` : running ? "run" : ""}">${badge ? ALERT_ICON[badge] : ""}${esc(t.st[status] || status)}</span>
        <div class="job">${esc(task && !["unknown","unavailable"].includes(task) ? task : "–")}</div>
        ${alert ? `<div class="alertbar ${alert}" role="status">${ALERT_ICON[alert]}<span>${esc(alert === "pause" ? t.pausedHint : t.failedHint)}</span></div>` : ""}
        <div class="stats">
          <div${alert ? ` class="al ${alert}"` : ""}><b class="mono">${running || alert ? hm(remMin) : "–"}</b><span class="muted">${t.left}</span></div>
          <div><b class="mono">${running ? endTxt : "–"}</b><span class="muted">${t.doneAt}</span></div>
          <div><b class="mono">${g0(weight)}</b><span class="muted">${t.perJob}</span></div>
          <div><b class="mono">${running ? g0(needs) : "–"}</b><span class="muted">${t.needs}</span></div>
          <div><b class="mono">${temp("nozzle_temp")}</b><span class="muted">${esc(tgt(t.nozzle, "target_nozzle_temp"))}</span></div>
          <div><b class="mono">${temp("bed_temp")}</b><span class="muted">${esc(tgt(t.bed, "target_bed_temp"))}</span></div>
          <div><b class="mono">${cc ? `${jc ? "≈ " : ""}${this.money(cc.total)}` : "–"}</b><span class="muted">${running ? t.cost : t.lastCost}</span></div>
        </div>
        ${cc ? `<div class="costline muted">${esc(this.costText(cc))}</div>` : ""}
      </div></div>${feed}</div>`;
  }

  dryDue(s) { const n = num(this._data?.dry_days) || 0, a = daysSince(s?.dried); return n > 0 && a !== null && a >= n; }

  slotHtml(slot, info) {
    const t = this.t, d = this._data, sp = this.spool(info.spool_id), tray = info.tray || {}, mm = info.mismatch;
    const active = (d.spools || []).filter(isActive);
    const opts = `<option value="">${t.none}</option>` + active.concat(sp && !active.includes(sp) ? [sp] : [])
      .map(x => `<option value="${esc(x.id)}" ${sp && x.id === sp.id ? "selected" : ""}>${esc(this.label(x))} · ${g0(x.remaining_g)}</option>`).join("");
    const cands = (mm?.candidates || []).map(code => (d.spools || []).find(x => x.code === code)).filter(Boolean).slice(0, 2);
    const ext = slot.startsWith("ext");
    const col = sp ? hex(sp.color) : !tray.empty && tray.color ? hex(tray.color) : "";
    // ring around the spool: what is left of it, red under the low limit, orange under 35 %
    let gauge = null;
    if (sp) {
      const rem = num(sp.remaining_g) || 0, f = Math.max(0, Math.min(1, rem / (num(sp.net_g) || 1000))), pc = Math.round(f * 100);
      const rc = rem <= (num(sp.low_g) ?? num(d.threshold) ?? 0) ? "#e5484d" : f < 0.35 ? "#f5a524" : "#30a46c", C = 2 * Math.PI * 52;
      gauge = {
        svg: `<svg class="gauge" viewBox="0 0 112 112" aria-hidden="true"><circle class="trk" cx="56" cy="56" r="52"/>${f > 0.005 ? `<circle cx="56" cy="56" r="52" stroke="${rc}" stroke-dasharray="${(C * f).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 56 56)"/>` : ""}</svg>`,
        pct: `<div class="pct mono" style="color:${rc}">${pc} %</div>`,
        label: fmt(t.leftPct, {p: pc}),
      };
    }
    const frame = tray.active ? activeFrame(this._config.active_spool_color, col) : "", sty = [col ? `--g:${col}` : "", frame].filter(Boolean).join(";");
    return `<div class="slot ${tray.active ? "on" : ""} ${col ? "glow" : ""}"${sty ? ` style="${sty}"` : ""}>
      <div class="hd"><span>${esc(ext ? extName(t, slot) : info.label)}</span>${tray.active ? `<span class="on">${t.printing}</span>` : `<span class="dot" style="background:${tray.empty ? "transparent" : hex(tray.color)}"></span>`}</div>
      <div data-open="${esc(sp?.id || "")}" style="cursor:${sp ? "pointer" : "default"}"><span class="rw"${gauge ? ` role="img" aria-label="${esc(gauge.label)}" title="${esc(gauge.label)}"` : ""}>${reel(sp, 92, {ams: tray.empty ? null : tray.color, finish: sp?.finish, spin: tray.active})}${gauge ? gauge.svg : ""}</span></div>
      ${sp ? `<div class="g mono">${g0(sp.remaining_g)}</div>${gauge.pct}<div style="font-size:13px">${esc(sp.color_name || "")} <span class="badge ${esc(matBase(sp.material))}">${esc(sp.material)}</span></div><div class="muted mono" style="font-size:11px">${esc(sp.code || "")}</div>${this.dryDue(sp) ? `<div class="drychip" title="${esc(t.dried)}: ${esc(sp.dried)}, ${esc(fmt(t.daysAgo, {n: daysSince(sp.dried)}))}">${t.dryDue}</div>` : ""}`
           : `<div class="muted" style="font-size:12px">${t.reports}: ${tray.empty ? t.empty : esc(tray.type || "–")}</div>`}
      ${mm ? `<div class="warn ${mm.problem ? "" : "info"}"><b>${esc(sp ? fmt(t.changed, {n: sp.color_name || sp.code}) : fmt(t.unknown, {t: mm.type || ""}))}</b>
          ${cands.map(c => `<button class="b s" data-pick="${esc(slot)}" data-id="${esc(c.id)}">${esc(fmt(t.isIt, {n: `${c.code} ${this.name(c)}`}))}</button>`).join("")}
          <button class="b" data-fromams="${esc(slot)}">${t.addAms}</button></div>` : ""}
      <select data-assign="${esc(slot)}">${opts}</select>
    </div>`;
  }
  sec_ams() {
    const t = this.t, slots = Object.entries(this._data.slots || {});
    const ams = slots.filter(([k]) => !k.startsWith("ext")), ext = slots.filter(([k]) => k.startsWith("ext"));
    // one box per AMS unit: '1'..'9' = AMS 1, '2-1' = AMS 2, 'ht1' = AMS HT 1
    const units = [];
    for (const e of ams) {
      const k = e[0], u = k.startsWith("ht") ? "HT " + k.slice(2) : k.includes("-") ? k.split("-")[0] : "1";
      let box = units.find(b => b.u === u);
      if (!box) units.push(box = {u, slots: []});
      box.slots.push(e);
    }
    const many = units.length > 1;
    const unitBox = box => {
      const feeding = box.slots.find(([, v]) => v.tray?.active);
      return `<div class="ams${box.u.startsWith("HT") ? " ht" : ""}"><div class="slots">${box.slots.map(([k, v]) => this.slotHtml(k, v)).join("")}</div>
        <div class="amsfoot"><span>${many ? "AMS " + esc(box.u) : "AMS"}</span><span>${feeding ? esc(fmt(t.feeds, {s: feeding[1].label})) : ""}</span></div></div>`;
    };
    const hum = this._data.humidity;
    return `<div class="sec"><h2>${t.ams}${hum ? `<span class="sp"></span><span class="hum ${hum.high ? "hi" : ""}" title="max ${esc(hum.max)} %">${t.humidity} ${esc(Math.round(hum.value))} %</span>` : ""}</h2><div class="amswrap ${many || ext.length > 1 ? "many" : ""}">
      ${units.map(unitBox).join("")}
      ${ext.map(([k, v]) => `<div class="extbox">${this.slotHtml(k, v)}</div>`).join("")}
    </div>${this._data.unassigned_g > 0 ? `<p class="muted">${g0(this._data.unassigned_g)} ${t.unassigned}</p>` : ""}</div>`;
  }

  sec_code() {
    const t = this.t, r = this._codeRes;
    let res = "";
    if (r && r.spool) {
      const s = r.spool;
      res = `<div class="found">${reel(s, 64, {finish: s.finish})}<div style="flex:1;min-width:160px"><b class="mono">${esc(s.code)}</b> · ${esc(this.name(s))}<div class="muted">${esc([s.brand, g0(s.remaining_g), s.slot ? fmt(t.inSlot, {s: this.slotName(s.slot)}) : ""].filter(Boolean).join(" · "))}</div></div>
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
      ${low.length ? low.map(g => `<div class="lowrow"><span class="dot" style="background:${hex(g.color)}"></span><span class="sp"><b>${esc([g.color_name, g.material].filter(Boolean).join(" "))}</b> <span class="muted">· ${g.spools} ${g.spools === 1 ? t.spool1 : t.spoolsN} · ${esc((g.codes || [g.code]).filter(Boolean).join(", "))}</span></span><span class="mono">${g0(g.total_g)}</span>${this.ordChip(g.key)}</div>`).join("")
        : `<div class="muted">${esc(fmt(t.allAbove, {g: g0(this._data.threshold)}))}</div>`}${this.lowSpoolsHtml()}</div>`;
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
    const isLow = (num(cur.remaining_g) || 0) <= (num(cur.low_g) ?? num(this._data.threshold) ?? 0);
    return `<button class="sp-item stk ${open ? "on" : ""}" data-stack="${esc(stackKey(x))}" title="${esc(open ? t.collapse : b.map(y => `${y.code} · ${g0(y.remaining_g)}`).join("\n"))}">${pile(b, 72, cur)}
      <span class="nm">${esc(x.color_name || x.material)}<span class="cnt">${open ? "▴ " : ""}×${b.length}</span></span><span class="cd mono">${esc(byType ? b.map(y => y.code).filter(Boolean).slice(0, 3).join(" ") : byBrand ? this.typeName(x) : x.brand || this.typeName(x))}</span>
      <span class="gg mono ${low.has(x.line) ? "lo" : ""}">${g0(total)}</span><span class="bar"><i style="width:${pct.toFixed(0)}%;background:${isLow ? "#e5484d" : "#30a46c"}"></i></span>${cur.slot ? `<span class="sl">${esc(this.slotName(cur.slot))}</span>` : ""}</button>`;
  }

  sec_shelf() {
    const t = this.t, d = this._data, q = this._q.trim().toLowerCase(), s = d.summary || {};
    const all = (d.spools || []).filter(x => !x.archived);
    const mats = [...new Set(all.filter(isActive).map(x => matBase(x.material)))].sort();
    let list = all.filter(x => this._showEmpty || isActive(x));
    if (this._mat) list = list.filter(x => matBase(x.material) === this._mat);
    const brandOf = x => String(x.brand || "").trim();
    const brands = [...new Set(all.map(brandOf).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    if (this._brand) list = list.filter(x => brandOf(x) === this._brand);
    const byBrand = this._by === "brand", byColor = this._by === "color", byType = this._by === "type", showMat = byBrand || byColor;
    const typeKey = x => [brandOf(x), this.typeName(x)].filter(Boolean).join(" ");
    const cgs = CG.filter(g => all.some(x => isActive(x) && colorGroup(x.color) === g));
    if (this._cg) list = list.filter(x => colorGroup(x.color) === this._cg);
    if (q) list = list.filter(x => [x.code, x.color_name, x.material, x.product, x.brand, x.location, x.note].join(" ").toLowerCase().includes(q));
    const groups = {};
    for (const x of list) (groups[(byColor ? colorGroup(x.color) : byBrand ? brandOf(x) || "\uffff" : byType ? typeKey(x) : matBase(x.material)) || "?"] ||= []).push(x);
    const low = new Set((d.low || []).map(g => g.key));
    const tile = x => `<button class="sp-item ${isActive(x) ? "" : "off"}" data-open="${esc(x.id)}">${reel(x, 72)}
          <span class="nm">${esc(x.color_name || x.material)}</span><span class="cd mono">${esc(x.code || "")}${byType ? "" : showMat ? ` · ${esc(this.typeName(x))}` : x.brand ? ` · ${esc(x.brand)}` : ""}</span>
          <span class="gg mono ${low.has(x.line) ? "lo" : ""}">${g0(x.remaining_g)}</span>${x.slot ? `<span class="sl">${esc(this.slotName(x.slot))}</span>` : x.elsewhere ? `<span class="sl muted">${esc(x.elsewhere)}</span>` : ""}</button>`;
    const keys = Object.keys(groups).sort(byColor ? (a, b) => CG.indexOf(a) - CG.indexOf(b) : byType ? (a, b) => a.localeCompare(b) : undefined);
    const html = keys.map(m => {
      const items = groups[m].sort((a, b) => (showMat ? String(a.material).localeCompare(String(b.material)) : 0) || String(a.color_name).localeCompare(String(b.color_name)) || String(a.code).localeCompare(String(b.code)));
      const total = items.filter(isActive).reduce((a, x) => a + (num(x.remaining_g) || 0), 0);
      const head = byType ? `<div class="gh gth"><span class="badge ${esc(matBase(items[0].material))}">${esc(matBase(items[0].material))}</span><b class="gtn" title="${esc(m)}">${esc(m)}</b><span class="muted mono gtc">${items.length} · ${g0(total)}</span></div>` : "";
      const n = this.piles(items).reduce((a, b) => a + (b.length === 1 || this._open.has(stackKey(b[0])) ? b.length + (b.length > 1) : 1), 0);
      return `<div class="group${byType ? (n > 2 ? " s3" : n > 1 ? " s2" : "") : ""}">${head || `<div class="gh">${byColor ? `<span class="cgdot" style="background:${CG_SWATCH[m]}"></span><b>${esc(t.cg[m] || m)}</b>` : byBrand ? `<b>${esc(m === "\uffff" ? t.noBrand : m)}</b>` : `<span class="badge ${esc(m)}">${esc(m)}</span>`}<span class="muted mono">${items.length} · ${g0(total)}</span></div>`}
        <div class="shelf">${this.piles(items).map(b => b.length === 1 || this._open.has(stackKey(b[0])) ? (b.length > 1 ? this.pileTile(b, low, showMat, true, byType) : "") + b.map(tile).join("") : this.pileTile(b, low, showMat, false, byType)).join("")}</div></div>`;
    }).join("");
    return `<div class="sec"><h2>${t.shelf} <span class="n mono">· ${s.spools ?? 0} ${t.spools} · ${g0(s.total_g)}${s.value ? ` · ${this.money(s.value)}` : ""}</span><span class="sp"></span><a class="kofi" href="${KOFI}" target="_blank" rel="noopener" title="${esc(t.kofi)}" aria-label="${esc(t.kofi)}">${KOFI_ICON}</a></h2>
      <div class="tools"><input type="search" id="q" placeholder="${esc(t.search)}" value="${esc(this._q)}">
        <button class="chip ${this._mat ? "" : "on"}" data-mat="">${t.all}</button>${mats.map(m => `<button class="chip ${this._mat === m ? "on" : ""}" data-mat="${esc(m)}">${esc(m)}</button>`).join("")}
        ${brands.length ? `<select id="brand" class="chip" style="width:auto">${[["", t.allBrands], ...brands.map(b => [b, b])].map(([v, l]) => `<option value="${esc(v)}" ${this._brand === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>` : ""}
        <label class="muted" style="display:flex;gap:6px;align-items:center">${t.groupBy} <select id="by" class="chip" style="width:auto"><option value="mat" ${byBrand || byType || byColor ? "" : "selected"}>${t.byMat}</option><option value="brand" ${byBrand ? "selected" : ""}>${t.byBrand}</option><option value="type" ${byType ? "selected" : ""}>${esc(t.byType)}</option><option value="color" ${byColor ? "selected" : ""}>${t.byColor}</option></select></label>
        <label class="muted" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="emp" style="width:auto" ${this._showEmpty ? "checked" : ""}>${t.showEmpty}</label>
        <button class="b s" data-brands="1">${t.brands}</button><button class="b s" data-mats="1">${t.materials}</button><button class="b s" data-tpls="1">${t.templates}</button><button class="b s" data-export="1">${t.exportCsv}</button><button class="b s" data-import="1">${t.importCsv}</button><button class="b s" data-backup="1">${t.backup}</button><button class="b s" data-fm="1">${t.fm}</button><button class="b s" data-labels="1">${t.labels}</button><button class="b" data-add="1">${t.add}</button></div>
      ${cgs.length > 1 ? `<div class="cgs" role="group" aria-label="${esc(t.byColor)}"><span class="muted">${t.byColor}</span>${cgs.map(g => `<button class="cgb ${this._cg === g ? "on" : ""}" data-cg="${g}" style="--c:${CG_SWATCH[g]}" title="${esc(t.cg[g])}" aria-label="${esc(t.cg[g])}" aria-pressed="${this._cg === g}"></button>`).join("")}</div>` : ""}
      ${html ? (byType ? `<div class="gwrap"><div class="gflow">${html}</div></div>` : html) : !(this._data.spools || []).length && this._data.fm ? `<div class="warn info"><span>${esc(t.fmEmpty)}</span><span><button class="b" data-fm="1">${t.fm}</button></span></div>` : `<p class="muted">${t.noSpools}</p>`}</div>`;
  }

  sec_history() {
    const t = this.t, d = this._data, lang = this._hass?.language;
    const when = ts => { if (!ts) return ""; const x = new Date(ts * 1000); return `${x.toLocaleDateString(lang, {day: "numeric", month: "numeric"})}<br>${x.toLocaleTimeString(lang, {hour: "2-digit", minute: "2-digit"})}`; };
    const list = (d.prints || []).slice(0, this._config.history_rows || 50);
    const rows = list.map(p => `<tr class="${p.reverted ? "off" : ""}">
      <td class="mono nw">${when(p.ended)}</td><td class="pn">${esc(p.name || "—")}<div class="muted">${esc(t.st[p.state] || p.state)}${p.factor < 1 ? ` · ${Math.round(p.factor * 100)} %` : ""}${p.edited ? ` · ${t.edited}` : ""}</div>
        <div class="parts mono">${(p.parts || []).filter(x => x.spool_id).map(x => `<span>${esc(x.code || "?")} ${x.grams.toFixed(1)} g</span>`).join("")}${p.unassigned_g > 0 ? (p.reverted ? `<span class="muted">${p.unassigned_g.toFixed(1)} g ${t.unassigned}</span>` : `<button class="nosp" data-pedit="${esc(p.id)}">${esc(fmt(t.noSpoolG, {g: p.unassigned_g.toFixed(1)}))}</button>`) : ""}</div></td>
      <td class="mono nw" style="text-align:right"><b>${p.total_g.toFixed(1)}&nbsp;g</b>${p.cost ? `<div title="${esc(this.costText(p.cost))}">${this.money(p.cost.total)}</div>` : ""}</td>
      <td style="text-align:right">${p.reverted ? `<span class="muted">${t.reverted}</span>` : `<div class="pacts"><button class="b s" data-pedit="${esc(p.id)}">${t.edit}</button><button class="b s" data-revert="${esc(p.id)}">${t.revert}</button></div>`}</td></tr>`).join("");
    const m = (d.months || [])[0];
    const month = m ? `<div class="monthline"><b>${t.month}</b><span class="mono">${g0(m.grams)}</span><span class="mono">${this.money(m.cost)}</span><span class="muted">${m.prints} ${t.printsN}</span></div>` : "";
    return `<div class="sec"><h2>${t.history} <span class="n">· ${d.print_count || 0}</span><span class="sp"></span>${(d.stats || []).length ? `<button class="b s" data-stats="1">${t.stats}</button>` : ""}</h2>${month}${rows ? `<div class="hist${this._histAll ? " all" : ""}"><table>${rows}</table></div>${list.length > HIST_SHORT ? `<button class="b s more" data-more="1">${this._histAll ? t.showLess : `${t.showMore} (${list.length - HIST_SHORT})`}</button>` : ""}` : `<p class="muted">${t.nothing}</p>`}</div>`;
  }

  // ---------------------------------------------------------------- events
  bind() {
    const r = this.shadowRoot, $ = s => r.querySelector(s), $$ = s => r.querySelectorAll(s);
    $$("[data-assign]").forEach(el => el.onchange = () => this.call("assign_slot", {slot: el.dataset.assign, spool: el.value || null}));
    $$("[data-pick]").forEach(el => el.onclick = () => this.call("assign_slot", {slot: el.dataset.pick, spool: el.dataset.id}));
    $$("[data-fromams]").forEach(el => el.onclick = () => this.call("add_spool_from_slot", {slot: el.dataset.fromams}));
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
    $$("[data-revert]").forEach(el => el.onclick = () => this.call("revert_print", {print_id: el.dataset.revert}));
    $$("[data-pedit]").forEach(el => el.onclick = () => this.openPrint(el.dataset.pedit));
    $$("[data-mat]").forEach(el => el.onclick = () => { this._mat = el.dataset.mat; this.render(); });
    $$("[data-cg]").forEach(el => el.onclick = () => { this._cg = this._cg === el.dataset.cg ? "" : el.dataset.cg; this.render(); });
    $$("[data-more]").forEach(el => el.onclick = () => { this._histAll = !this._histAll; this.render(); });
    $$("[data-lowmore]").forEach(el => el.onclick = () => { this._lowAll = !this._lowAll; this.render(); });
    $$("[data-stack]").forEach(el => el.onclick = () => { const k = el.dataset.stack; this._open.has(k) ? this._open.delete(k) : this._open.add(k); this.render(); });
    $$("[data-printer]").forEach(el => el.onclick = () => this.pickPrinter(el.dataset.printer));
    const br = $("#brand"); if (br) br.onchange = () => { this._brand = br.value; this.render(); };
    const by = $("#by"); if (by) by.onchange = () => { this._by = by.value; try { localStorage.setItem("bfo-group-by", by.value); } catch (e) { /* private mode */ } this.render(); };
    const q = $("#q"); if (q) q.oninput = () => { this._q = q.value; const pos = q.selectionStart; this.render(); const n = r.getElementById("q"); n.focus(); n.setSelectionRange(pos, pos); };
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

  dialog(html, onReady) {
    const dlg = this.shadowRoot.getElementById("dlg");
    dlg.innerHTML = `<div class="dlg">${html}</div>`;
    this._dlg = dlg;
    const seq = this._seq = (this._seq || 0) + 1;
    dlg.onclose = () => { if (this._seq !== seq) return; this._dlg = null; this.refreshCode(); this.render(); };
    dlg.showModal();
    onReady(dlg);
  }

  openSpool(id) {
    const t = this.t, s = this.spool(id); if (!s) return;
    const row = (k, v) => v || v === 0 ? `<span class="muted">${esc(k)}</span><span>${esc(v)}</span>` : "";
    this.dialog(`<h3>${esc(s.code)} · ${esc(this.name(s))}</h3>
      <div class="detail">${reel(s, 110, {finish: s.finish})}<div class="kv">
        ${row(this.field("remaining_g"), `${g0(s.remaining_g)} / ${g0(s.net_g)}${s.estimate ? ` (${t.estimate})` : ""}`)}${row(this.field("brand"), s.brand)}${row(this.field("product"), s.product)}${row(this.field("finish"), s.finish ? this.finishName(s.finish) : "")}${row(t.dried, s.dried ? `${s.dried} (${fmt(t.daysAgo, {n: daysSince(s.dried)})})` : "")}
        ${row(this.field("slot"), s.slot ? this.slotName(s.slot) : "")}${row(this.field("tare_g"), `${g0(s.tare_eff)} · ${t.tareSrc[s.tare_src] || ""}`)}${row(this.field("price"), s.price != null ? `${s.price} €` : "")}
        ${row(this.field("location"), s.location)}${row(this.field("note"), s.note)}</div></div>
      <div class="form"><label class="full">${t.toSlot}<select id="slot"><option value="">${t.none}</option>${Object.entries(this._data.slots || {}).map(([k, v]) => `<option value="${esc(k)}" ${s.slot === k ? "selected" : ""}>${esc(v.label)}</option>`).join("")}</select></label></div>
      <div class="dacts"><span class="left"><button class="b s" id="w">${t.weigh}</button><button class="b s" id="e">${t.edit}</button><button class="b s" id="q">${t.label}</button><button class="b s" id="tpl">${t.saveTpl}</button></span><button class="b s" id="c">${t.close}</button></div>`, dlg => {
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

  statRows(period, dim) {
    const rows = {}, tot = {g: 0, c: 0, n: 0};
    for (const p of this._data.stats || []) {
      for (const [k, m] of Object.entries(p.months || {})) {
        if (period !== "all" && !(k === period || (period.length === 4 && k.startsWith(period + "-")))) continue;
        tot.g += num(m.grams) || 0; tot.c += num(m.cost) || 0; tot.n += num(m.prints) || 0;
        const add = (name, g, c) => { const r = rows[name] ||= [0, 0]; r[0] += g; r[1] += c; };
        if (dim === "printer") add(p.printer, num(m.grams) || 0, num(m.cost) || 0);
        else for (const [name, [g, c]] of Object.entries(m[dim] || {})) add(name, num(g) || 0, num(c) || 0);
      }
    }
    return {tot, rows: Object.entries(rows).filter(([, [g]]) => g > 0).sort((a, b) => b[1][0] - a[1][0])};
  }

  openStats() {
    const t = this.t, lang = this._hass?.language;
    const keys = [...new Set((this._data.stats || []).flatMap(p => Object.keys(p.months || {})))].sort().reverse();
    const years = [...new Set(keys.map(k => k.slice(0, 4)))];
    const mname = k => { const [y, m] = k.split("-"); return new Date(+y, m - 1, 1).toLocaleDateString(lang, {month: "long", year: "numeric"}); };
    let period = keys[0] || "all", dim = "mat";
    const many = (this._data.stats || []).length > 1;
    const body = () => {
      const {tot, rows} = this.statRows(period, dim), top = rows.length ? rows[0][1][0] : 1;
      return `<div class="monthline"><b>${esc(period === "all" ? t.allTime : period.length === 4 ? period : mname(period))}</b><span class="mono">${g0(tot.g)}</span><span class="mono">${this.money(tot.c)}</span><span class="muted">${tot.n} ${t.printsN}</span></div>
        ${rows.length ? `<div class="statl">${rows.map(([name, [g, c]]) => `<div class="st"><span class="nm">${esc(name === "?" ? "—" : name)}</span><span class="bar"><i style="width:${(g / top * 100).toFixed(1)}%"></i></span><span class="mono">${g0(g)}</span><span class="mono">${this.money(c)}</span></div>`).join("")}</div>` : `<p class="muted">${t.noData}</p>`}`;
    };
    this.dialog(`<h3>${t.stats}</h3>
      <div class="tools"><select id="per" class="chip" style="width:auto">${keys.map(k => `<option value="${k}">${esc(mname(k))}</option>`).join("")}${years.map(y => `<option value="${y}">${y}</option>`).join("")}<option value="all">${esc(t.allTime)}</option></select>
        <label class="muted" style="display:flex;gap:6px;align-items:center">${t.groupBy} <select id="dim" class="chip" style="width:auto"><option value="mat">${t.byMat}</option><option value="brand">${t.byBrand}</option>${many ? `<option value="printer">${t.printer}</option>` : ""}</select></label></div>
      <div id="sb">${body()}</div>
      <div class="dacts"><button class="b s" id="c">${t.close}</button></div>`, dlg => {
      const sb = dlg.querySelector("#sb");
      dlg.querySelector("#per").onchange = e => { period = e.target.value; sb.innerHTML = body(); };
      dlg.querySelector("#dim").onchange = e => { dim = e.target.value; sb.innerHTML = body(); };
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
          <label class="ck" id="c3w"><input type="checkbox" name="use3" style="width:auto" ${xs[1] ? "checked" : ""}>${esc(t.third)}</label><input name="c3" type="color" value="${hex(xs[1] || "#ffffff")}">${reel({...s, remaining_g: 1000, net_g: 1000}, 44, {cls: "xprev"})}</div>
        ${f("net_g", "number", `min="0" step="1"`)}${f("remaining_g", "number", `min="0" step="0.1"`)}
        <label>${esc(t.gross)}<input name="gross_g" type="number" min="0" step="1" inputmode="decimal"></label>
        ${f("tare_g", "number", `min="0" step="1" placeholder="${esc(s.tare_eff ?? "")}"`)}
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
        if (MULTI[f]) xc.querySelector(".reel").outerHTML = reel({...s, color: E.color.value, colors: extra(), finish: f, remaining_g: 1000, net_g: 1000}, 44, {cls: "xprev"});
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
        E.tare_g.placeholder = String(tv);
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
        bt.value = b.tare_src === "brand" ? b.tare : ""; bt.placeholder = String(b.tare); hint(); ba.focus();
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
    const t = this.t, d = this._data, p = (d.prints || []).find(x => x.id === id); if (!p) return;
    const slots = d.slots || {}, active = (d.spools || []).filter(isActive);
    // a part without a spool gets the spool now in its slot as a suggestion
    const rows = (p.parts || []).map(x => ({slot: x.slot || "", spool: x.spool_id || "", code: x.code || "", grams: x.grams}));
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
      <div class="form">${rows.map((r, i) => `<label class="full">${esc(slots[r.slot]?.label || r.slot || t.unassigned)}
        <span class="prow"><select data-ps="${i}">${opts(r)}</select><input data-pg="${i}" type="number" min="0" step="0.1" value="${r.grams}"><span>g</span></span></label>`).join("")}</div>
      <div class="dacts"><button class="b s" id="cancel">${t.cancel}</button><button class="b" id="save">${t.save}</button></div>`, dlg => {
      dlg.querySelector("#cancel").onclick = () => dlg.close();
      dlg.querySelector("#save").onclick = async () => {
        const parts = rows.map((r, i) => ({slot: r.slot, spool: dlg.querySelector(`[data-ps="${i}"]`).value || null, grams: Math.max(0, Number(dlg.querySelector(`[data-pg="${i}"]`).value) || 0)}));
        if (await this.call("edit_print", {print_id: id, parts})) dlg.close();
      };
    });
  }

  openWeigh(id) {
    const t = this.t, s = this.spool(id); if (!s) return;
    this.dialog(`<h3>${t.weigh}: ${esc(s.code)} · ${esc(this.name(s))}</h3>
      <div class="detail">${reel(s, 72, {finish: s.finish})}<div class="muted">${esc(s.brand || "")}<br>${g0(s.remaining_g)}${s.estimate ? ` (${t.estimate})` : ""}</div></div>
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
    this._form.schema = [
      {name: "title", selector: {text: {}}},
      {name: "scheme", selector: {select: {mode: "dropdown", options: SCHEMES.map(v => ({value: v, label: t.schemes[v]}))}}},
      {name: "sections", selector: {select: {multiple: true, mode: "list", options: ALL_SECTIONS.map(v => ({value: v, label: t[v] || v}))}}},
      {name: "pc_mode", selector: {select: {mode: "dropdown", options: ["accent", "fixed", "thresholds"].map(v => ({value: v, label: t.pcMode[v]}))}}},
      ...(flat.pc_mode === "fixed" ? [{name: "pc_color", selector: {color_rgb: {}}}] : []),
      ...(steps ? [0, 1, 2].map(i => ({type: "grid", name: "", schema: [{name: `pc_v${i}`, selector: {number: {min: 0, max: 100, step: 1, mode: "box", unit_of_measurement: "%"}}}, {name: `pc_c${i}`, selector: {color_rgb: {}}}]})).concat([{name: "pc_smooth", selector: {boolean: {}}}]) : []),
      {name: "ac_mode", selector: {select: {mode: "dropdown", options: ["accent", "filament", "custom"].map(v => ({value: v, label: t.acMode[v]}))}}},
      ...(flat.ac_mode === "custom" ? [{name: "ac_color", selector: {color_rgb: {}}}] : []),
    ];
    this._form.data = {scheme: "default", sections: [...ALL_SECTIONS], ...this._config, ...flat};
    this._form.computeLabel = s => {
      const m = /^pc_([vc])(\d)$/.exec(s.name);
      if (m) return fmt(m[1] === "v" ? t.stepFrom : t.stepColor, {n: +m[2] + 1});
      return ({title: t.cardTitle, scheme: t.scheme, sections: t.sectionsL, pc_mode: t.pcL, pc_color: t.colorL, pc_smooth: t.smooth, ac_mode: t.acL, ac_color: t.colorL})[s.name] || s.name;
    };
  }
  _changed(value) {
    const config = {...this._config, ...value};
    for (const k of Object.keys(config)) if (/^(pc|ac)_/.test(k)) delete config[k];
    if (!config.title) delete config.title;
    if (!config.scheme || config.scheme === "default") delete config.scheme;
    if (Array.isArray(config.sections)) config.sections = ALL_SECTIONS.filter(x => config.sections.includes(x));
    FilamentOrganiserCardEditor.unflat(config, value, this._config);
    this._config = config;
    this.render();
    this.dispatchEvent(new CustomEvent("config-changed", {detail: {config}, bubbles: true, composed: true}));
  }
}
// red, orange, green: what the editor offers when thresholds are switched on
const PROG_PRESET = [{value: 0, color: "#e53935"}, {value: 50, color: "#fb8c00"}, {value: 90, color: "#43a047"}];

if (!customElements.get(TAG)) {
  customElements.define(TAG, FilamentOrganiserCard);
  customElements.define(TAG + "-editor", FilamentOrganiserCardEditor);
  window.customCards = window.customCards || [];
  window.customCards.push({type: TAG, name: "Bambu Auto Filament Organiser", description: "Live print, AMS slots, spool codes, low colours and the spool shelf.", preview: false, documentationURL: "https://github.com/spikerHC/bambu-auto-filament-organiser"});
}
