"""Notification texts in the supported languages (en, de, fr, sk, cs, pl, ru, es)."""

from __future__ import annotations

MESSAGES: dict[str, dict[str, str]] = {
    "en": {
        "short_title": "Not enough filament for the print",
        "short_body": "Print \"{job}\" will not have enough filament:",
        "short_line": "{slot}: {spool} has {left} g, the print needs {need} g (about {miss} g missing).",
        "slot": "Slot {n}",
        "ext": "External spool",
        "low_title": "Filament running low",
        "low_body": "{name} ({code}): {grams} g left in stock, limit {limit} g.",
        "unknown_title": "Spool in the AMS is not in stock",
        "unknown_body": "{slot} reports {type} {color}, but no spool from the inventory is assigned to it. Pick the spool in the Filament Organiser panel or add it as a new spool.",
        "maybe": "Possible spools: {list}.",
        "changed_body": "{slot} now reports {type} {color}, but {spool} is assigned in the inventory. Was the spool swapped? Pick the right spool in the Filament Organiser panel.",
        "auto_title": "Spool assigned automatically",
        "auto_body": "{slot}: the AMS reports {type} {color}, so {spool} ({grams} g left) was assigned. If that is wrong, change it in the Filament Organiser panel.",
        "unassigned_title": "Filament use not assigned",
        "unassigned_body": "Print \"{job}\" used {grams} g that could not be matched to a slot. Correct the spool weight in the Filament Organiser panel.",
        "empty_title": "Spool is empty",
        "empty_body": "{spool} in {slot} has reached 0 g by the count. Weigh it or mark it as empty.",
    },
    "sk": {
        "short_title": "Na tlač nebude dosť filamentu",
        "short_body": "Tlači „{job}“ nebude stačiť filament:",
        "short_line": "{slot}: {spool} má {left} g, tlač potrebuje {need} g (chýba asi {miss} g).",
        "slot": "Slot {n}",
        "ext": "Vonkajšia cievka",
        "low_title": "Filament dochádza",
        "low_body": "{name} ({code}): na sklade zostáva {grams} g, limit {limit} g.",
        "unknown_title": "Cievka v AMS nie je v sklade",
        "unknown_body": "{slot} hlási {type} {color}, ale nemá priradenú žiadnu cievku zo skladu. Vyber cievku v paneli Filament Organiser alebo ju pridaj ako novú.",
        "maybe": "Možno je to: {list}.",
        "changed_body": "{slot} teraz hlási {type} {color}, ale v sklade je tu priradená {spool}. Bola cievka vymenená? Vyber správnu cievku v paneli Filament Organiser.",
        "auto_title": "Cievka priradená automaticky",
        "auto_body": "{slot}: AMS hlási {type} {color}, preto som priradil {spool} (zostáva {grams} g). Ak to nesedí, zmeň to v paneli Filament Organiser.",
        "unassigned_title": "Spotreba bez slotu",
        "unassigned_body": "Tlač „{job}“ spotrebovala {grams} g, ktoré sa nepodarilo priradiť k slotu. Oprav váhu cievky v paneli Filament Organiser.",
        "empty_title": "Cievka je prázdna",
        "empty_body": "{spool} v {slot} má podľa výpočtu 0 g. Odváž ju alebo ju označ ako prázdnu.",
    },
    "cs": {
        "short_title": "Na tisk nebude dost filamentu",
        "short_body": "Tisku „{job}“ nebude stačit filament:",
        "short_line": "{slot}: {spool} má {left} g, tisk potřebuje {need} g (chybí asi {miss} g).",
        "slot": "Slot {n}",
        "ext": "Externí cívka",
        "low_title": "Filament dochází",
        "low_body": "{name} ({code}): na skladě zbývá {grams} g, limit {limit} g.",
        "unknown_title": "Cívka v AMS není na skladě",
        "unknown_body": "{slot} hlásí {type} {color}, ale nemá přiřazenou žádnou cívku ze skladu. Vyberte cívku v panelu Filament Organiser nebo ji přidejte jako novou.",
        "maybe": "Možná je to: {list}.",
        "changed_body": "{slot} nyní hlásí {type} {color}, ale ve skladu je zde přiřazena {spool}. Byla cívka vyměněna? Vyberte správnou cívku v panelu Filament Organiser.",
        "auto_title": "Cívka přiřazena automaticky",
        "auto_body": "{slot}: AMS hlásí {type} {color}, proto byla přiřazena {spool} (zbývá {grams} g). Pokud to nesedí, změňte to v panelu Filament Organiser.",
        "unassigned_title": "Spotřeba bez slotu",
        "unassigned_body": "Tisk „{job}“ spotřeboval {grams} g, které se nepodařilo přiřadit ke slotu. Opravte hmotnost cívky v panelu Filament Organiser.",
        "empty_title": "Cívka je prázdná",
        "empty_body": "{spool} v {slot} má podle výpočtu 0 g. Zvažte ji nebo ji označte jako prázdnou.",
    },
    "de": {
        "short_title": "Nicht genug Filament für den Druck",
        "short_body": "Für den Druck „{job}“ reicht das Filament nicht:",
        "short_line": "{slot}: {spool} hat {left} g, der Druck braucht {need} g (es fehlen etwa {miss} g).",
        "slot": "Slot {n}",
        "ext": "Externe Spule",
        "low_title": "Filament wird knapp",
        "low_body": "{name} ({code}): noch {grams} g auf Lager, Grenze {limit} g.",
        "unknown_title": "Spule im AMS ist nicht im Lager",
        "unknown_body": "{slot} meldet {type} {color}, aber keine Spule aus dem Lager ist zugeordnet. Wähle die Spule im Panel Filament Organiser oder lege sie neu an.",
        "maybe": "Mögliche Spulen: {list}.",
        "changed_body": "{slot} meldet jetzt {type} {color}, im Lager ist aber {spool} zugeordnet. Wurde die Spule gewechselt? Wähle die richtige Spule im Panel Filament Organiser.",
        "auto_title": "Spule automatisch zugeordnet",
        "auto_body": "{slot}: Das AMS meldet {type} {color}, daher wurde {spool} zugeordnet (noch {grams} g). Falls das nicht stimmt, ändere es im Panel Filament Organiser.",
        "unassigned_title": "Verbrauch ohne Slot",
        "unassigned_body": "Der Druck „{job}“ hat {grams} g verbraucht, die keinem Slot zugeordnet werden konnten. Korrigiere das Spulengewicht im Panel Filament Organiser.",
        "empty_title": "Spule ist leer",
        "empty_body": "{spool} in {slot} hat rechnerisch 0 g erreicht. Wiege sie oder markiere sie als leer.",
    },
    "fr": {
        "short_title": "Pas assez de filament pour l'impression",
        "short_body": "L'impression « {job} » manquera de filament :",
        "short_line": "{slot} : {spool} a {left} g, l'impression demande {need} g (il manque environ {miss} g).",
        "slot": "Emplacement {n}",
        "ext": "Bobine externe",
        "low_title": "Filament bientôt épuisé",
        "low_body": "{name} ({code}) : il reste {grams} g en stock, seuil {limit} g.",
        "unknown_title": "Bobine de l'AMS absente du stock",
        "unknown_body": "{slot} signale {type} {color}, mais aucune bobine du stock n'y est associée. Choisissez la bobine dans le panneau Filament Organiser ou ajoutez-la.",
        "maybe": "Bobines possibles : {list}.",
        "changed_body": "{slot} signale maintenant {type} {color}, mais le stock y associe {spool}. La bobine a-t-elle été changée ? Choisissez la bonne bobine dans le panneau Filament Organiser.",
        "auto_title": "Bobine associée automatiquement",
        "auto_body": "{slot} : l'AMS signale {type} {color}, la bobine {spool} a donc été associée (reste {grams} g). Si c'est faux, modifiez-la dans le panneau Filament Organiser.",
        "unassigned_title": "Consommation sans emplacement",
        "unassigned_body": "L'impression « {job} » a utilisé {grams} g qui n'ont pu être associés à aucun emplacement. Corrigez le poids de la bobine dans le panneau Filament Organiser.",
        "empty_title": "Bobine vide",
        "empty_body": "{spool} dans {slot} est à 0 g selon le calcul. Pesez-la ou marquez-la comme vide.",
    },
    "pl": {
        "short_title": "Za mało filamentu na wydruk",
        "short_body": "Na wydruk „{job}” nie wystarczy filamentu:",
        "short_line": "{slot}: {spool} ma {left} g, wydruk potrzebuje {need} g (brakuje ok. {miss} g).",
        "slot": "Slot {n}",
        "ext": "Szpula zewnętrzna",
        "low_title": "Filament się kończy",
        "low_body": "{name} ({code}): w magazynie zostało {grams} g, limit {limit} g.",
        "unknown_title": "Szpuli z AMS nie ma w magazynie",
        "unknown_body": "{slot} zgłasza {type} {color}, ale nie ma przypisanej szpuli z magazynu. Wybierz szpulę w panelu Filament Organiser lub dodaj ją jako nową.",
        "maybe": "Możliwe szpule: {list}.",
        "changed_body": "{slot} zgłasza teraz {type} {color}, ale w magazynie przypisana jest {spool}. Czy szpula została wymieniona? Wybierz właściwą szpulę w panelu Filament Organiser.",
        "auto_title": "Szpula przypisana automatycznie",
        "auto_body": "{slot}: AMS zgłasza {type} {color}, więc przypisano {spool} (zostało {grams} g). Jeśli to błąd, zmień to w panelu Filament Organiser.",
        "unassigned_title": "Zużycie bez slotu",
        "unassigned_body": "Wydruk „{job}” zużył {grams} g, których nie udało się przypisać do slotu. Popraw wagę szpuli w panelu Filament Organiser.",
        "empty_title": "Szpula jest pusta",
        "empty_body": "{spool} w {slot} ma według obliczeń 0 g. Zważ ją lub oznacz jako pustą.",
    },
    "ru": {
        "short_title": "Не хватит филамента для печати",
        "short_body": "Для печати «{job}» не хватит филамента:",
        "short_line": "{slot}: у {spool} {left} г, печати нужно {need} г (не хватает около {miss} г).",
        "slot": "Слот {n}",
        "ext": "Внешняя катушка",
        "low_title": "Филамент заканчивается",
        "low_body": "{name} ({code}): на складе осталось {grams} г, порог {limit} г.",
        "unknown_title": "Катушки из AMS нет на складе",
        "unknown_body": "{slot} сообщает {type} {color}, но к нему не привязана катушка со склада. Выберите катушку в панели Filament Organiser или добавьте её как новую.",
        "maybe": "Возможные катушки: {list}.",
        "changed_body": "{slot} теперь сообщает {type} {color}, но на складе к нему привязана {spool}. Катушку заменили? Выберите правильную катушку в панели Filament Organiser.",
        "auto_title": "Катушка привязана автоматически",
        "auto_body": "{slot}: AMS сообщает {type} {color}, поэтому привязана {spool} (осталось {grams} г). Если это не так, измените в панели Filament Organiser.",
        "unassigned_title": "Расход без слота",
        "unassigned_body": "Печать «{job}» израсходовала {grams} г, которые не удалось привязать к слоту. Исправьте вес катушки в панели Filament Organiser.",
        "empty_title": "Катушка пуста",
        "empty_body": "У {spool} в {slot} по расчёту 0 г. Взвесьте её или отметьте как пустую.",
    },
    "es": {
        "short_title": "No hay filamento suficiente para la impresión",
        "short_body": "A la impresión «{job}» le faltará filamento:",
        "short_line": "{slot}: {spool} tiene {left} g, la impresión necesita {need} g (faltan unos {miss} g).",
        "slot": "Ranura {n}",
        "ext": "Bobina externa",
        "low_title": "Se está acabando el filamento",
        "low_body": "{name} ({code}): quedan {grams} g en stock, límite {limit} g.",
        "unknown_title": "La bobina del AMS no está en el inventario",
        "unknown_body": "{slot} indica {type} {color}, pero no tiene ninguna bobina del inventario asignada. Elige la bobina en el panel Filament Organiser o añádela como nueva.",
        "maybe": "Bobinas posibles: {list}.",
        "changed_body": "{slot} ahora indica {type} {color}, pero en el inventario tiene asignada {spool}. ¿Se cambió la bobina? Elige la bobina correcta en el panel Filament Organiser.",
        "auto_title": "Bobina asignada automáticamente",
        "auto_body": "{slot}: el AMS indica {type} {color}, así que se asignó {spool} (quedan {grams} g). Si no es correcto, cámbialo en el panel Filament Organiser.",
        "unassigned_title": "Consumo sin ranura",
        "unassigned_body": "La impresión «{job}» usó {grams} g que no se pudieron asignar a una ranura. Corrige el peso de la bobina en el panel Filament Organiser.",
        "empty_title": "La bobina está vacía",
        "empty_body": "{spool} en {slot} llega a 0 g según el cálculo. Pésala o márcala como vacía.",
    },
}


def text(language: str | None, key: str, **kwargs) -> str:
    lang = (language or "en").split("-")[0].lower()
    table = MESSAGES.get(lang, MESSAGES["en"])
    template = table.get(key) or MESSAGES["en"][key]
    try:
        return template.format(**kwargs)
    except (KeyError, IndexError):
        return template


def slot_label(language: str | None, slot: str) -> str:
    if slot.startswith("ext"):
        return text(language, "ext") + (" 2" if slot == "ext2" else "")
    if slot.startswith("ht"):
        return f"AMS HT {slot[2:]}"
    if "-" in slot:
        ams, tray = slot.split("-", 1)
        return f"AMS {ams} · " + text(language, "slot", n=tray)
    return text(language, "slot", n=slot)
