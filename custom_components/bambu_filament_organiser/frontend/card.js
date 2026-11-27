// Bambu Auto Filament Organiser – dashboard card (also used by the side panel)
// type: custom:bambu-filament-organiser-card
// sections: [printer, ams, code, low, shelf, history]   (default: all)
const DOMAIN = "bambu_filament_organiser";
const TAG = "bambu-filament-organiser-card";
const MATERIALS = ["PLA","PLA+","PLA Matte","PLA Silk","PLA Wood","PLA Marble","PLA-CF","PETG","PETG HF","PETG-CF","ABS","ASA","ASA-CF","TPU","PA","PC","PVA","Other"];
const FINISHES = ["","matte","silk","wood","marble","galaxy","rainbow","neon","clear"];
const ALL_SECTIONS = ["printer","ams","code","low","shelf","history"];
const RUNNING = ["running","pause","prepare","slicing","init"];

const L = {
  en: {title:"Filament Organiser", printer:"Printer", ams:"AMS and external spool", low:"Running low", shelf:"Spool shelf", history:"Prints", code:"Spool code",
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
    notEnough:"Not enough: about {g} g missing", feeds:"feeds {s}",
    codePh:"Spool code, e.g. A-BLA-BL-2", codeHint:"Type the code from the spool label to find it and put it into a slot.", notFound:"Spool {c} is not in stock.",
    newWithCode:"Add new spool {c}", toSlot:"Into slot", inSlot:"in {s}", allAbove:"All colours are above {g}.", spool1:"spool", spoolsN:"spools", fromAms:"Load from AMS"},
  sk: {title:"Filament Organiser", printer:"Tlačiareň", ams:"AMS a vonkajšia cievka", low:"Dochádza", shelf:"Polica cievok", history:"Tlače", code:"Kód cievky",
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
    notEnough:"Nevystačí: chýba asi {g} g", feeds:"podáva {s}",
    codePh:"Kód cievky, napr. A-CIE-BL-2", codeHint:"Zadaj kód zo štítku cievky, nájdeš ju a vložíš do slotu.", notFound:"Cievka {c} nie je v sklade.",
    newWithCode:"Pridať novú cievku {c}", toSlot:"Do slotu", inSlot:"v {s}", allAbove:"Všetky farby sú nad limitom {g}.", spool1:"cievka", spoolsN:"cievok", fromAms:"Načítať z AMS"},
  cs: {title:"Filament Organiser", printer:"Tiskárna", ams:"AMS a externí cívka", low:"Dochází", shelf:"Police cívek", history:"Tisky", code:"Kód cívky",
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
    notEnough:"Nevystačí: chybí asi {g} g", feeds:"podává {s}",
    codePh:"Kód cívky, např. A-CER-BL-2", codeHint:"Zadejte kód ze štítku cívky, najdete ji a vložíte do slotu.", notFound:"Cívka {c} není na skladě.",
    newWithCode:"Přidat novou cívku {c}", toSlot:"Do slotu", inSlot:"v {s}", allAbove:"Všechny barvy jsou nad limitem {g}.", spool1:"cívka", spoolsN:"cívek", fromAms:"Načíst z AMS"},
  de: {title:"Filament Organiser", printer:"Drucker", ams:"AMS und externe Spule", low:"Wird knapp", shelf:"Spulenregal", history:"Drucke", code:"Spulencode",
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
    notEnough:"Reicht nicht: es fehlen etwa {g} g", feeds:"fördert {s}",
    codePh:"Spulencode, z. B. A-SCH-BL-2", codeHint:"Gib den Code vom Spulenetikett ein, um sie zu finden und in einen Slot zu setzen.", notFound:"Spule {c} ist nicht im Lager.",
    newWithCode:"Neue Spule {c} anlegen", toSlot:"In Slot", inSlot:"in {s}", allAbove:"Alle Farben liegen über {g}.", spool1:"Spule", spoolsN:"Spulen", fromAms:"Aus AMS laden"},
  fr: {title:"Filament Organiser", printer:"Imprimante", ams:"AMS et bobine externe", low:"Bientôt épuisé", shelf:"Étagère de bobines", history:"Impressions", code:"Code de bobine",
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
    notEnough:"Insuffisant : il manque environ {g} g", feeds:"alimente {s}",
    codePh:"Code de bobine, p. ex. A-NOI-BL-2", codeHint:"Saisissez le code de l'étiquette pour trouver la bobine et la placer dans un emplacement.", notFound:"La bobine {c} n'est pas en stock.",
    newWithCode:"Ajouter la nouvelle bobine {c}", toSlot:"Dans l'emplacement", inSlot:"dans {s}", allAbove:"Toutes les couleurs sont au-dessus de {g}.", spool1:"bobine", spoolsN:"bobines", fromAms:"Charger depuis l'AMS"},
  pl: {title:"Filament Organiser", printer:"Drukarka", ams:"AMS i szpula zewnętrzna", low:"Kończy się", shelf:"Półka ze szpulami", history:"Wydruki", code:"Kod szpuli",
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
    notEnough:"Nie wystarczy: brakuje ok. {g} g", feeds:"podaje {s}",
    codePh:"Kod szpuli, np. A-CZA-BL-2", codeHint:"Wpisz kod z etykiety szpuli, aby ją znaleźć i włożyć do slotu.", notFound:"Szpuli {c} nie ma w magazynie.",
    newWithCode:"Dodaj nową szpulę {c}", toSlot:"Do slotu", inSlot:"w {s}", allAbove:"Wszystkie kolory są powyżej {g}.", spool1:"szpula", spoolsN:"szpul", fromAms:"Wczytaj z AMS"},
  ru: {title:"Filament Organiser", printer:"Принтер", ams:"AMS и внешняя катушка", low:"Заканчивается", shelf:"Полка катушек", history:"Печати", code:"Код катушки",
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
    notEnough:"Не хватит: нужно ещё около {g} г", feeds:"подаёт {s}",
    codePh:"Код катушки, например A-CHE-BL-2", codeHint:"Введите код с этикетки катушки, чтобы найти её и поставить в слот.", notFound:"Катушки {c} нет на складе.",
    newWithCode:"Добавить новую катушку {c}", toSlot:"В слот", inSlot:"в {s}", allAbove:"Все цвета выше {g}.", spool1:"катушка", spoolsN:"катушек", fromAms:"Загрузить из AMS"},
  es: {title:"Filament Organiser", printer:"Impresora", ams:"AMS y bobina externa", low:"Se acaba", shelf:"Estante de bobinas", history:"Impresiones", code:"Código de bobina",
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
    notEnough:"No alcanza: faltan unos {g} g", feeds:"alimenta {s}",
    codePh:"Código de bobina, p. ej. A-NEG-BL-2", codeHint:"Escribe el código de la etiqueta para encontrar la bobina y ponerla en una ranura.", notFound:"La bobina {c} no está en el inventario.",
    newWithCode:"Añadir bobina nueva {c}", toSlot:"A la ranura", inSlot:"en {s}", allAbove:"Todos los colores están por encima de {g}.", spool1:"bobina", spoolsN:"bobinas", fromAms:"Cargar desde el AMS"},
};

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : null; };
const g0 = v => `${Math.round(num(v) || 0).toLocaleString().replace(/,/g, " ")} g`;
const hex = v => /^#[0-9a-f]{6}/i.test(v || "") ? v.slice(0, 7) : "#888888";
const GENERIC_TARE = 200;
const CSV_COLS = ["code","brand","material","finish","color_name","color","net_g","remaining_g","tare_g","price","location","low_g","note","empty","archived","slot"];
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
const fmt = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? "");
const matBase = m => String(m || "").toUpperCase().split(/[\s+-]/)[0];
const codeKey = v => String(v || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const isActive = s => !s.archived && !s.empty;
const light = h => { const x = hex(h); const r = parseInt(x.slice(1,3),16), g = parseInt(x.slice(3,5),16), b = parseInt(x.slice(5,7),16); return (r*299 + g*587 + b*114) / 1000 > 200; };

// material and finish from the first letters of a code (A = PLA, G = PETG, AP = PLA+, AM = PLA matte, …)
function fromCode(code) {
  const c = codeKey(code), base = {A:"PLA", G:"PETG", B:"ABS", S:"ASA", T:"TPU", N:"PA", C:"PC", V:"PVA"}[c[0]] || "PLA";
  const head = String(code || "").toUpperCase().split("-")[0], v = head.length > 1 ? head[1] : "";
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

// SVG spool: coloured filament ring that shrinks with the remaining grams
function reel(s, size = 96, opts = {}) {
  const pct = s ? Math.max(0, Math.min(1, (num(s.remaining_g) || 0) / (num(s.net_g) || 1000))) : 0;
  const c = s ? hex(s.color) : (opts.ams ? hex(opts.ams) : null);
  const R = 48, hub = 15, fil = s ? hub + 4 + (R - 6 - hub - 4) * Math.max(0.06, pct) : (c ? R - 6 : 0);
  const stroke = c && light(c) ? "rgba(0,0,0,.25)" : "rgba(0,0,0,.15)";
  const holes = [0, 60, 120, 180, 240, 300].map(a => { const r = 9, x = 50 + r * Math.cos(a * Math.PI / 180), y = 50 + r * Math.sin(a * Math.PI / 180); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2" fill="var(--bfo-hole)"/>`; }).join("");
  return `<svg class="reel" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="${R}" fill="var(--bfo-flange)" stroke="var(--divider-color)" stroke-width="1.5"/>
    ${c ? `<circle cx="50" cy="50" r="${fil.toFixed(1)}" fill="${c}" stroke="${stroke}" stroke-width="1" ${s ? "" : `opacity=".35"`}/>` : ""}
    ${c && opts.finish === "silk" ? `<circle cx="50" cy="50" r="${(fil - 4).toFixed(1)}" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="2"/>` : ""}
    <circle cx="50" cy="50" r="${hub}" fill="var(--bfo-hub)" stroke="rgba(0,0,0,.2)" stroke-width="1"/>
    <circle cx="50" cy="50" r="4" fill="var(--bfo-hole)"/>${holes}
  </svg>`;
}

const STYLE = `
  :host{--bfo-flange:var(--secondary-background-color,#f3f3f3);--bfo-hub:#e8e8e8;--bfo-hole:#9a9a9a;--bfo-accent:#d9541e;display:block}
  ha-card{display:block;padding:16px;overflow:hidden;container-type:inline-size}
  .sec{margin-bottom:22px}.sec:last-child{margin-bottom:0}
  .lay{display:flex;flex-direction:column;gap:22px}.lay .sec{margin:0}.lay .col{display:contents}
  @container (min-width:1200px){
    .lay:not(.one){display:grid;grid-template-columns:minmax(0,2fr) minmax(300px,1fr);gap:26px 28px;align-items:start}
    .lay:not(.one) .ams .slots{grid-template-columns:repeat(auto-fit,minmax(130px,1fr))}
    .lay:not(.one) .col{display:flex;flex-direction:column;gap:22px;min-width:0}
    .lay:not(.one) .side{border-left:1px solid var(--divider-color);padding-left:28px}
    .lay:not(.one) .full{grid-column:1/-1}
  }
  h2{font-size:16px;font-weight:600;margin:0 0 12px;display:flex;align-items:center;gap:8px}
  h2 .n{font-weight:400;color:var(--secondary-text-color);font-size:13px}
  h2 .sp{flex:1}
  .muted{color:var(--secondary-text-color);font-size:13px}
  .mono{font-family:var(--code-font-family,ui-monospace,Menlo,monospace);font-variant-numeric:tabular-nums}
  .pill{display:inline-flex;align-items:center;gap:6px;font-size:12px;padding:3px 10px;border-radius:12px;background:var(--secondary-background-color)}
  .pill.run{background:rgba(217,84,30,.14);color:var(--bfo-accent)} .pill.run:before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor}
  .badge{font-size:11px;padding:1px 6px;border-radius:6px;background:rgba(76,175,80,.16);color:#2e7d32;font-weight:600}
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
  .feed .row{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap}
  .bar{height:6px;border-radius:3px;background:var(--divider-color);overflow:hidden;margin-top:8px}
  .bar i{display:block;height:100%;background:var(--c,#333)}
  .bad-t{color:var(--error-color,#db4437);font-size:12px}
  /* ams */
  .amswrap{display:flex;gap:12px;flex-wrap:wrap}
  .ams{flex:4 1 480px;background:var(--secondary-background-color);border-radius:14px;padding:10px}
  .ams .slots{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
  .extbox{flex:1 1 170px;background:var(--secondary-background-color);border-radius:14px;padding:10px;display:flex}
  .extbox .slot{flex:1}
  .slot{background:var(--card-background-color);border-radius:12px;padding:10px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;border:2px solid transparent;min-width:0}
  .slot.on{border-color:var(--bfo-accent)}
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
  .lowrow{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:10px;background:var(--secondary-background-color);border-left:3px solid #f0a020;margin-bottom:6px}
  .lowrow .sp{flex:1}
  /* shelf */
  .tools{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}
  .tools input[type=search]{flex:1 1 180px;width:auto}
  .group{margin-bottom:14px}
  .group .gh{display:flex;gap:8px;align-items:center;margin-bottom:6px}
  .shelf{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px 6px;padding:8px 4px 10px;border-bottom:6px solid var(--divider-color);border-radius:0 0 4px 4px}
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
  .scale{font-size:12px;padding:8px 10px;border-radius:8px;background:var(--secondary-background-color)}
  .scale.on{color:var(--primary-text-color);border-left:3px solid var(--bfo-accent);font-weight:500}
  .form label.ck{flex-direction:row;align-items:center;gap:8px;font-size:14px;color:var(--primary-text-color)}
  .form label.ck input{width:auto}
  .dacts{display:flex;gap:8px;justify-content:flex-end;margin-top:16px;flex-wrap:wrap}
  .dacts .left{margin-right:auto;display:flex;gap:8px;flex-wrap:wrap}
  .detail{display:flex;gap:16px;align-items:center;margin-bottom:12px;flex-wrap:wrap}
  .kv{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;font-size:13px}
  @media (max-width:600px){.form{grid-template-columns:1fr}.ring{width:104px;height:104px}.ring svg{width:104px;height:104px}.ams{flex-basis:100%}.ams .slots{grid-template-columns:repeat(2,1fr)}.form3{grid-template-columns:1fr 1fr}.form3 label:first-child{grid-column:1/-1}}
`;

class FilamentOrganiserCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode: "open"});
    this._data = null; this._q = ""; this._mat = ""; this._showEmpty = false; this._dlg = null; this._err = ""; this._code = ""; this._codeRes = null;
  }
  static getStubConfig() { return {sections: [...ALL_SECTIONS]}; }
  setConfig(config) {
    this._config = {sections: ALL_SECTIONS, ...(config || {})};
    this._sections = (this._config.sections || ALL_SECTIONS).filter(s => ALL_SECTIONS.includes(s));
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
  get t() { const l = (this._hass?.language || "en").split("-")[0]; return L[l] || L.en; }
  field(name) { const k = `component.${DOMAIN}.services.add_spool.fields.${name}.name`; const v = this._hass?.localize?.(k); return v && v !== k ? v : name.replace(/_g$/, "").replace(/_/g, " "); }
  finishName(f) { if (!f) return "—"; const k = `component.${DOMAIN}.selector.finish.options.${f}`; const v = this._hass?.localize?.(k); return v && v !== k ? v : f; }
  async _subscribe() {
    if (this._unsub || !this._hass) return;
    try { this._unsub = await this._hass.connection.subscribeMessage(d => { this._data = d; this.render(); }, {type: `${DOMAIN}/subscribe`}); }
    catch (e) { this._err = e.message || String(e); this.render(); }
  }
  connectedCallback() { if (this._hass) this._subscribe(); }
  disconnectedCallback() { if (this._unsub) { const u = this._unsub; this._unsub = null; Promise.resolve(u).then(f => f && f()); } }
  async call(service, data, ret = false) {
    try {
      this._err = "";
      if (ret) { const r = await this._hass.callService(DOMAIN, service, data, undefined, false, true); return r?.response || true; }
      await this._hass.callService(DOMAIN, service, data); return true;
    } catch (e) { this._err = e.message || String(e); this.render(); return false; }
  }
  spool(id) { return (this._data?.spools || []).find(s => s.id === id); }
  name(s) { return [s.color_name, s.material].filter(Boolean).join(" "); }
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
    return `${t.costMat} ${this.money(c.material)} · ${t.costEnergy} ${this.money(c.energy)} (${(num(c.kwh) || 0).toFixed(2)} kWh, ${c.energy_source === "meter" ? t.measured : t.estimate})${c.price_guessed ? ` · ${t.guessed}` : ""}`;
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
    const t = this.t, d = this._data;
    let body = "";
    if (this._err) body += `<div class="err">${esc(this._err)}</div>`;
    if (!d) body += `<div class="muted">…</div>`;
    else {
      // Narrow: one column in the configured order. Wide: printer and AMS on the left,
      // code, low colours and prints on the right, the shelf across the whole width below.
      const cell = (s, cls = "") => `<div class="cell ${cls}" style="order:${this._sections.indexOf(s)}">${this["sec_" + s]()}</div>`;
      const pick = (group, cls) => this._sections.filter(s => group.includes(s)).map(s => cell(s, cls)).join("");
      const main = pick(["printer", "ams"]), side = pick(["code", "low", "history"]), full = pick(["shelf"], "full");
      body += `<div class="lay${main && side ? "" : " one"}"><div class="col">${main}</div><div class="col side">${side}</div>${full}</div>`;
    }
    const title = this._config.title;
    this.shadowRoot.innerHTML = `<style>${STYLE}</style><ha-card>${title ? `<h2 style="font-size:20px">${esc(title)}</h2>` : ""}${body}</ha-card><dialog id="dlg"></dialog>`;
    this.bind();
  }
  _renderLive() {
    const box = this.shadowRoot.getElementById("live");
    if (box && !this._dlg) { box.outerHTML = this.liveHtml(); }
  }

  sec_printer() { return `<div class="sec"><h2>${esc(this._data.printer?.name || this.t.printer)}</h2>${this.liveHtml()}</div>`; }
  liveHtml() {
    const t = this.t, d = this._data, S = k => this.st(k);
    const status = (S("print_status")?.state || "unknown").toLowerCase();
    const running = RUNNING.includes(status);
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
      const active = Object.entries(d.slots || {}).filter(([, v]) => v.tray?.active).map(([k]) => k);
      for (const sl of active) {
        const sp = this.spool(d.slots[sl].spool_id);
        const need = (per[sl] ?? (active.length === 1 ? weight : 0)) * (1 - p / 100);
        const rem = sp ? num(sp.remaining_g) || 0 : null;
        const bad = rem != null && rem < need;
        feed += `<div class="feed ${bad ? "bad" : ""}"><div class="row"><span><span class="dot" style="background:${hex(sp?.color || d.slots[sl].tray?.color)}"></span> <b>${esc(this.slotName(sl))}</b>${sp ? ` · ${esc(this.name(sp))}` : ""}</span>
          <span class="mono">${sp ? `${g0(rem)} / ${g0(need)}` : g0(need)}</span></div>
          ${sp ? `<div class="bar" style="--c:${hex(sp.color)}"><i style="width:${Math.min(100, rem / Math.max(1, num(sp.net_g) || 1000) * 100)}%"></i></div>` : ""}
          ${bad ? `<div class="bad-t">${esc(fmt(t.notEnough, {g: Math.ceil(need - rem)}))}</div>` : ""}</div>`;
      }
    }
    return `<div id="live"><div class="live">
      <div class="ring"><svg width="128" height="128" viewBox="0 0 128 128"><circle cx="64" cy="64" r="54" fill="none" stroke="var(--divider-color)" stroke-width="10"/>
        <circle cx="64" cy="64" r="54" fill="none" stroke="var(--bfo-accent)" stroke-width="10" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/></svg>
        <div class="t"><b>${Math.round(p)} %</b>${layers ? `<span class="muted">${t.layer} ${layer ?? "–"} / ${layers}</span>` : ""}</div></div>
      <div style="flex:1;min-width:240px">
        <span class="pill ${running ? "run" : ""}">${esc(t.st[status] || status)}</span>
        <div class="job">${esc(task && !["unknown","unavailable"].includes(task) ? task : "–")}</div>
        <div class="stats">
          <div><b class="mono">${running ? hm(remMin) : "–"}</b><span class="muted">${t.left}</span></div>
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

  slotHtml(slot, info) {
    const t = this.t, d = this._data, sp = this.spool(info.spool_id), tray = info.tray || {}, mm = info.mismatch;
    const active = (d.spools || []).filter(isActive);
    const opts = `<option value="">${t.none}</option>` + active.concat(sp && !active.includes(sp) ? [sp] : [])
      .map(x => `<option value="${esc(x.id)}" ${sp && x.id === sp.id ? "selected" : ""}>${esc(this.label(x))} · ${g0(x.remaining_g)}</option>`).join("");
    const cands = (mm?.candidates || []).map(code => (d.spools || []).find(x => x.code === code)).filter(Boolean).slice(0, 2);
    const ext = slot.startsWith("ext");
    return `<div class="slot ${tray.active ? "on" : ""}">
      <div class="hd"><span>${esc(ext ? t.ext : info.label)}</span>${tray.active ? `<span class="on">${t.printing}</span>` : `<span class="dot" style="background:${tray.empty ? "transparent" : hex(tray.color)}"></span>`}</div>
      <div data-open="${esc(sp?.id || "")}" style="cursor:${sp ? "pointer" : "default"}">${reel(sp, 92, {ams: tray.empty ? null : tray.color, finish: sp?.finish})}</div>
      ${sp ? `<div class="g mono">${g0(sp.remaining_g)}</div><div style="font-size:13px">${esc(sp.color_name || "")} <span class="badge ${esc(matBase(sp.material))}">${esc(sp.material)}</span></div><div class="muted mono" style="font-size:11px">${esc(sp.code || "")}</div>`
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
    const feeding = ams.find(([, v]) => v.tray?.active);
    return `<div class="sec"><h2>${t.ams}</h2><div class="amswrap">
      ${ams.length ? `<div class="ams"><div class="slots">${ams.map(([k, v]) => this.slotHtml(k, v)).join("")}</div>
        <div class="amsfoot"><span>AMS</span><span>${feeding ? esc(fmt(t.feeds, {s: feeding[1].label})) : ""}</span></div></div>` : ""}
      ${ext.map(([k, v]) => `<div class="extbox">${this.slotHtml(k, v)}</div>`).join("")}
    </div>${this._data.unassigned_g > 0 ? `<p class="muted">${g0(this._data.unassigned_g)} ${t.unassigned}</p>` : ""}</div>`;
  }

  sec_code() {
    const t = this.t, r = this._codeRes;
    let res = "";
    if (r && r.spool) {
      const s = r.spool;
      res = `<div class="found">${reel(s, 64, {finish: s.finish})}<div style="flex:1;min-width:160px"><b class="mono">${esc(s.code)}</b> · ${esc(this.name(s))}<div class="muted">${esc([s.brand, g0(s.remaining_g), s.slot ? fmt(t.inSlot, {s: this.slotName(s.slot)}) : ""].filter(Boolean).join(" · "))}</div></div>
        <div class="acts"><span class="muted" style="align-self:center">${t.toSlot}:</span>${Object.entries(this._data.slots || {}).map(([k, v]) => `<button class="b ${s.slot === k ? "" : "s"}" data-codeslot="${esc(k)}">${esc(k.startsWith("ext") ? t.ext : k)}</button>`).join("")}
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
      ${low.length ? low.map(g => `<div class="lowrow"><span class="dot" style="background:${hex(g.color)}"></span><span class="sp"><b>${esc([g.color_name, g.material].filter(Boolean).join(" "))}</b> <span class="muted">· ${g.spools} ${g.spools === 1 ? t.spool1 : t.spoolsN} · ${esc((g.codes || [g.code]).filter(Boolean).join(", "))}</span></span><span class="mono">${g0(g.total_g)}</span></div>`).join("")
        : `<div class="muted">${esc(fmt(t.allAbove, {g: g0(this._data.threshold)}))}</div>`}</div>`;
  }

  sec_shelf() {
    const t = this.t, d = this._data, q = this._q.trim().toLowerCase(), s = d.summary || {};
    const all = (d.spools || []).filter(x => !x.archived);
    const mats = [...new Set(all.filter(isActive).map(x => matBase(x.material)))].sort();
    let list = all.filter(x => this._showEmpty || isActive(x));
    if (this._mat) list = list.filter(x => matBase(x.material) === this._mat);
    if (q) list = list.filter(x => [x.code, x.color_name, x.material, x.brand, x.location, x.note].join(" ").toLowerCase().includes(q));
    const groups = {};
    for (const x of list) (groups[matBase(x.material) || "?"] ||= []).push(x);
    const low = new Set((d.low || []).map(g => g.key));
    const html = Object.keys(groups).sort().map(m => {
      const items = groups[m].sort((a, b) => String(a.color_name).localeCompare(String(b.color_name)) || String(a.code).localeCompare(String(b.code)));
      const total = items.filter(isActive).reduce((a, x) => a + (num(x.remaining_g) || 0), 0);
      return `<div class="group"><div class="gh"><span class="badge ${esc(m)}">${esc(m)}</span><span class="muted mono">${items.length} · ${g0(total)}</span></div>
        <div class="shelf">${items.map(x => `<button class="sp-item ${isActive(x) ? "" : "off"}" data-open="${esc(x.id)}">${reel(x, 60, {finish: x.finish})}
          <span class="nm">${esc(x.color_name || x.material)}</span><span class="cd mono">${esc(x.code || "")}${x.brand ? ` · ${esc(x.brand)}` : ""}</span>
          <span class="gg mono ${low.has(x.line) ? "lo" : ""}">${g0(x.remaining_g)}</span>${x.slot ? `<span class="sl">${esc(this.slotName(x.slot))}</span>` : ""}</button>`).join("")}</div></div>`;
    }).join("");
    return `<div class="sec"><h2>${t.shelf} <span class="n mono">· ${s.spools ?? 0} ${t.spools} · ${g0(s.total_g)}${s.value ? ` · ${this.money(s.value)}` : ""}</span></h2>
      <div class="tools"><input type="search" id="q" placeholder="${esc(t.search)}" value="${esc(this._q)}">
        <button class="chip ${this._mat ? "" : "on"}" data-mat="">${t.all}</button>${mats.map(m => `<button class="chip ${this._mat === m ? "on" : ""}" data-mat="${esc(m)}">${esc(m)}</button>`).join("")}
        <label class="muted" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="emp" style="width:auto" ${this._showEmpty ? "checked" : ""}>${t.showEmpty}</label>
        <button class="b s" data-brands="1">${t.brands}</button><button class="b s" data-export="1">${t.exportCsv}</button><button class="b s" data-import="1">${t.importCsv}</button><button class="b" data-add="1">${t.add}</button></div>
      ${html || `<p class="muted">${t.noSpools}</p>`}</div>`;
  }

  sec_history() {
    const t = this.t, d = this._data, lang = this._hass?.language;
    const when = ts => { if (!ts) return ""; const x = new Date(ts * 1000); return `${x.toLocaleDateString(lang, {day: "numeric", month: "numeric"})}<br>${x.toLocaleTimeString(lang, {hour: "2-digit", minute: "2-digit"})}`; };
    const rows = (d.prints || []).slice(0, this._config.history_rows || 10).map(p => `<tr class="${p.reverted ? "off" : ""}">
      <td class="mono nw">${when(p.ended)}</td><td>${esc(p.name || "—")}<div class="muted">${esc(t.st[p.state] || p.state)}${p.factor < 1 ? ` · ${Math.round(p.factor * 100)} %` : ""}</div></td>
      <td class="mono nw">${(p.parts || []).map(x => `${esc(x.code || "?")} ${x.grams.toFixed(1)} g`).join("<br>")}${p.unassigned_g > 0 ? `<br><span class="muted">${p.unassigned_g.toFixed(1)} g ${t.unassigned}</span>` : ""}</td>
      <td class="mono nw" style="text-align:right"><b>${p.total_g.toFixed(1)} g</b>${p.cost ? `<div title="${esc(this.costText(p.cost))}">${this.money(p.cost.total)}</div>` : ""}</td>
      <td style="text-align:right">${p.reverted ? `<span class="muted">${t.reverted}</span>` : `<button class="b s" data-revert="${esc(p.id)}">${t.revert}</button>`}</td></tr>`).join("");
    const m = (d.months || [])[0];
    const month = m ? `<div class="monthline"><b>${t.month}</b><span class="mono">${g0(m.grams)}</span><span class="mono">${this.money(m.cost)}</span><span class="muted">${m.prints} ${t.printsN}</span></div>` : "";
    return `<div class="sec"><h2>${t.history} <span class="n">· ${d.print_count || 0}</span></h2>${month}${rows ? `<table>${rows}</table>` : `<p class="muted">${t.nothing}</p>`}</div>`;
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
    $$("[data-export]").forEach(el => el.onclick = () => this.exportCsv());
    $$("[data-import]").forEach(el => el.onclick = () => this.openImport());
    $$("[data-revert]").forEach(el => el.onclick = () => this.call("revert_print", {print_id: el.dataset.revert}));
    $$("[data-mat]").forEach(el => el.onclick = () => { this._mat = el.dataset.mat; this.render(); });
    const q = $("#q"); if (q) q.oninput = () => { this._q = q.value; const pos = q.selectionStart; this.render(); const n = r.getElementById("q"); n.focus(); n.setSelectionRange(pos, pos); };
    const emp = $("#emp"); if (emp) emp.onchange = () => { this._showEmpty = emp.checked; this.render(); };
    const cf = $("#codef");
    if (cf) {
      const ci = $("#code"); ci.oninput = () => { this._code = ci.value; };
      cf.onsubmit = ev => { ev.preventDefault(); const c = ci.value.trim(); if (!c) { this._codeRes = null; this.render(); return; } const s = this.findCode(c); this._codeRes = s ? {spool: s} : {code: c.toUpperCase()}; this.render(); };
    }
    $$("[data-codeslot]").forEach(el => el.onclick = async () => { const s = this._codeRes?.spool; if (s && await this.call("assign_slot", {slot: el.dataset.codeslot, spool: s.id})) { this._codeRes = null; this._code = ""; } });
    $$("[data-newcode]").forEach(el => el.onclick = () => this.openEdit(null, {code: el.dataset.newcode, ...fromCode(el.dataset.newcode), ...this.brandFromCode(el.dataset.newcode)}));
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
        ${row(this.field("remaining_g"), `${g0(s.remaining_g)} / ${g0(s.net_g)}${s.estimate ? ` (${t.estimate})` : ""}`)}${row(this.field("brand"), s.brand)}${row(this.field("finish"), s.finish ? this.finishName(s.finish) : "")}
        ${row(this.field("slot"), s.slot ? this.slotName(s.slot) : "")}${row(this.field("tare_g"), `${g0(s.tare_eff)} · ${t.tareSrc[s.tare_src] || ""}`)}${row(this.field("price"), s.price != null ? `${s.price} €` : "")}
        ${row(this.field("location"), s.location)}${row(this.field("note"), s.note)}</div></div>
      <div class="form"><label class="full">${t.toSlot}<select id="slot"><option value="">${t.none}</option>${Object.entries(this._data.slots || {}).map(([k, v]) => `<option value="${esc(k)}" ${s.slot === k ? "selected" : ""}>${esc(v.label)}</option>`).join("")}</select></label></div>
      <div class="dacts"><span class="left"><button class="b s" id="w">${t.weigh}</button><button class="b s" id="e">${t.edit}</button></span><button class="b s" id="c">${t.close}</button></div>`, dlg => {
      dlg.querySelector("#c").onclick = () => dlg.close();
      dlg.querySelector("#slot").onchange = async ev => { const v = ev.target.value; if (v) await this.call("assign_slot", {slot: v, spool: id}); else if (s.slot) await this.call("assign_slot", {slot: s.slot, spool: null}); dlg.close(); };
      dlg.querySelector("#w").onclick = () => { this._seq++; this.openWeigh(id); };
      dlg.querySelector("#e").onclick = () => { this._seq++; this.openEdit(id); };
    });
  }

  openEdit(id, preset = {}) {
    const t = this.t, s = id ? this.spool(id) : {material: "PLA", net_g: 1000, remaining_g: 1000, color: "#000000", ...preset};
    const f = (k, type = "text", extra = "", cls = "") => `<label class="${cls}">${esc(this.field(k))}<input name="${k}" type="${type}" value="${esc(s[k] ?? "")}" ${extra}></label>`;
    const brands = (this._data.brands || []).slice();
    if (s.brand && !this.brand(s.brand)) brands.push({name: s.brand, abbr: autoAbbr(s.brand)});
    const cur = this.brand(s.brand)?.name || s.brand || "";
    const slots = Object.entries(this._data.slots || {});
    this.dialog(`<h3>${id ? `${t.edit}: ${esc(s.code)}` : t.add}</h3>
      <form class="form" id="f">
        ${f("code", "text", `placeholder="auto" style="text-transform:uppercase"`)}
        <label>${esc(this.field("brand"))}<select name="brand"><option value="">—</option>${brands.map(b => `<option value="${esc(b.name)}" ${b.name === cur ? "selected" : ""}>${esc(b.name)}${b.abbr ? ` (${esc(b.abbr)})` : ""}</option>`).join("")}<option value="__new">${esc(t.newBrand)}</option></select></label>
        <label>${esc(this.field("material"))}<select name="material">${MATERIALS.concat(MATERIALS.includes(s.material) || !s.material ? [] : [s.material]).map(m => `<option ${m === s.material ? "selected" : ""}>${esc(m)}</option>`).join("")}</select></label>
        <label>${esc(this.field("finish"))}<select name="finish">${FINISHES.map(x => `<option value="${x}" ${x === (s.finish || "") ? "selected" : ""}>${esc(this.finishName(x))}</option>`).join("")}</select></label>
        <div class="full nb" id="nb" hidden><div class="form3">
          <label>${esc(t.brandName)}<input name="nb_name" autocomplete="off"></label>
          <label>${esc(t.abbr)}<input name="nb_abbr" maxlength="4" style="text-transform:uppercase"></label>
          <label>${esc(t.tare)}<input name="nb_tare" type="number" min="0" step="1" placeholder="${GENERIC_TARE}"></label></div>
          <div class="muted" id="nbh"></div></div>
        ${f("color_name")}
        <label>${esc(this.field("color"))}<input name="color" type="color" value="${hex(s.color)}" style="height:38px;padding:2px"></label>
        ${f("net_g", "number", `min="0" step="1"`)}${f("remaining_g", "number", `min="0" step="0.1"`)}
        <label>${esc(t.gross)}<input name="gross_g" type="number" min="0" step="1" inputmode="decimal"></label>
        ${f("tare_g", "number", `min="0" step="1" placeholder="${esc(s.tare_eff ?? "")}"`)}
        <div class="scale full" id="wres"></div>
        ${f("price", "number", `min="0" step="0.01"`)}${f("low_g", "number", `min="0" step="10" placeholder="${esc(this._data.threshold)}"`)}
        ${f("location", "text", "", "full")}
        <label class="full">${esc(this.field("slot"))}<select name="slot"><option value="">${t.none}</option>${slots.map(([k, v]) => `<option value="${esc(k)}" ${s.slot === k ? "selected" : ""}>${esc(v.label)}</option>`).join("")}</select></label>
        <label class="full">${esc(this.field("note"))}<textarea name="note" rows="2">${esc(s.note || "")}</textarea></label>
        ${id ? `<label class="ck"><input type="checkbox" name="empty" ${s.empty ? "checked" : ""}>${t.empty}</label>` : ""}
      </form>
      <div class="dacts">${id ? `<span class="left"><button class="b s" id="arch">${t.archive}</button><button class="b d" id="del">${t.del}</button></span>` : ""}
        <button class="b s" id="cancel">${t.cancel}</button><button class="b" id="save">${t.save}</button></div>`, dlg => {
      const form = dlg.querySelector("#f");
      const E = form.elements, wres = dlg.querySelector("#wres"), nb = dlg.querySelector("#nb"), nbh = dlg.querySelector("#nbh");
      const isNew = () => E.brand.value === "__new";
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
      dlg.querySelector("#cancel").onclick = () => dlg.close();
      dlg.querySelector("#save").onclick = async () => {
        const fd = new FormData(form), data = {};
        for (const k of ["code","brand","material","finish","color_name","location","note"]) data[k] = (fd.get(k) || "").toString().trim();
        if (isNew()) {
          data.brand = (fd.get("nb_name") || "").toString().trim();
          const nbt = fd.get("nb_tare");
          const made = data.brand && await this.call("set_brand", {brand: data.brand, ...(E.nb_abbr.value ? {abbreviation: E.nb_abbr.value} : {}), ...(nbt !== "" && nbt != null ? {tare_g: Number(nbt)} : {})}, true);
          if (!made) { dlg.querySelector(".dacts").insertAdjacentHTML("beforebegin", `<div class="err">${esc(this._err || t.brandName)}</div>`); return; }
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

if (!customElements.get(TAG)) {
  customElements.define(TAG, FilamentOrganiserCard);
  window.customCards = window.customCards || [];
  window.customCards.push({type: TAG, name: "Bambu Auto Filament Organiser", description: "Live print, AMS slots, spool codes, low colours and the spool shelf.", preview: false, documentationURL: "https://github.com/spikerHC/bambu-auto-filament-organiser"});
}
