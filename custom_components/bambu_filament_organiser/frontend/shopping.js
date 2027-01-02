// Shopping list: the side panel's tab with what to buy and what is on its way
// same version query as this file, so an update never mixes old and new code
const {rateText, rateChip, FilamentOrganiserCard, STYLE, langKey, esc, num, g0, fmt, today, isActive, reel, icon} =
  await import(new URL("./card.js" + new URL(import.meta.url).search, import.meta.url).href);

const TAG = "bambu-filament-organiser-shopping";
const MAX_QTY = 99;

const L = {
  en: {title: "Shopping list", placeholder: "Black PLA, 0.4 nozzle…", add: "Add", item: "New item", toBuy: "To buy", ordered: "Ordered", order: "Mark ordered", arrived: "Arrived",
    back: "Back to buy", hide: "Hide", remove: "Remove", left: "{g} left", about: "≈ {v}", atLeast: "at least {v}", orderedOn: "ordered {d}",
    qty: "Quantity", fewer: "Fewer", more: "More", hidden: "Hidden: {n}", show: "Show", hideAgain: "Hide again", restore: "Put back",
    empty: "Nothing to buy. When a colour drops below {g}, it appears here by itself.", noBuy: "Nothing to buy.", noOrdered: "Nothing is on order."},
  sk: {title: "Nákupný zoznam", placeholder: "Čierne PLA, tryska 0,4…", add: "Pridať", item: "Nová položka", toBuy: "Kúpiť", ordered: "Objednané", order: "Už objednané", arrived: "Prišlo",
    back: "Vrátiť medzi nákup", hide: "Skryť", remove: "Odstrániť", left: "zostáva {g}", about: "≈ {v}", atLeast: "aspoň {v}", orderedOn: "objednané {d}",
    qty: "Počet", fewer: "Menej", more: "Viac", hidden: "Skryté: {n}", show: "Zobraziť", hideAgain: "Znova schovať", restore: "Vrátiť do zoznamu",
    empty: "Nič netreba kúpiť. Keď niektorá farba klesne pod {g}, pridá sa sem sama.", noBuy: "Nič netreba kúpiť.", noOrdered: "Nič nie je objednané."},
  cs: {title: "Nákupní seznam", placeholder: "Černé PLA, tryska 0,4…", add: "Přidat", item: "Nová položka", toBuy: "Koupit", ordered: "Objednáno", order: "Už objednáno", arrived: "Dorazilo", back: "Vrátit k nákupu", hide: "Skrýt", remove: "Odebrat", left: "zbývá {g}", about: "≈ {v}", atLeast: "alespoň {v}", orderedOn: "objednáno {d}", qty: "Počet", fewer: "Méně", more: "Více", hidden: "Skryté: {n}", show: "Zobrazit", hideAgain: "Znovu skrýt", restore: "Vrátit do seznamu", empty: "Není co koupit. Když některá barva klesne pod {g}, objeví se tu sama.", noBuy: "Není co koupit.", noOrdered: "Nic není objednáno."},
  de: {title: "Einkaufsliste", placeholder: "Schwarzes PLA, 0,4er-Düse…", add: "Hinzufügen", item: "Neuer Eintrag", toBuy: "Zu kaufen", ordered: "Bestellt", order: "Ist bestellt", arrived: "Angekommen", back: "Zurück zum Einkauf", hide: "Ausblenden", remove: "Entfernen", left: "Noch {g}", about: "≈ {v}", atLeast: "mindestens {v}", orderedOn: "bestellt {d}", qty: "Menge", fewer: "Weniger", more: "Mehr", hidden: "Ausgeblendet: {n}", show: "Anzeigen", hideAgain: "Wieder ausblenden", restore: "Zurück auf die Liste", empty: "Nichts zu kaufen. Fällt eine Farbe unter {g}, erscheint sie hier von selbst.", noBuy: "Nichts zu kaufen.", noOrdered: "Nichts ist bestellt."},
  fr: {title: "Liste de courses", placeholder: "PLA noir, buse 0,4…", add: "Ajouter", item: "Nouvel article", toBuy: "À acheter", ordered: "Commandé", order: "J'ai commandé", arrived: "Reçu", back: "Remettre à acheter", hide: "Masquer", remove: "Supprimer", left: "Reste {g}", about: "≈ {v}", atLeast: "au moins {v}", orderedOn: "commandé le {d}", qty: "Quantité", fewer: "Moins", more: "Plus", hidden: "Masqués : {n}", show: "Afficher", hideAgain: "Masquer de nouveau", restore: "Remettre", empty: "Rien à acheter. Quand une couleur passe sous {g}, elle apparaît ici d'elle-même.", noBuy: "Rien à acheter.", noOrdered: "Rien n'est en commande."},
  pl: {title: "Lista zakupów", placeholder: "Czarne PLA, dysza 0,4…", add: "Dodaj", item: "Nowa pozycja", toBuy: "Do kupienia", ordered: "Zamówione", order: "Już zamówione", arrived: "Dotarło", back: "Wróć do zakupów", hide: "Ukryj", remove: "Usuń", left: "zostało {g}", about: "≈ {v}", atLeast: "co najmniej {v}", orderedOn: "zamówiono {d}", qty: "Ilość", fewer: "Mniej", more: "Więcej", hidden: "Ukryte: {n}", show: "Pokaż", hideAgain: "Ukryj ponownie", restore: "Przywróć na listę", empty: "Nie ma nic do kupienia. Gdy któryś kolor spadnie poniżej {g}, sam się tu pojawi.", noBuy: "Nie ma nic do kupienia.", noOrdered: "Nic nie jest zamówione."},
  ru: {title: "Список покупок", placeholder: "Чёрный PLA, сопло 0,4…", add: "Добавить", item: "Новая позиция", toBuy: "Купить", ordered: "Заказано", order: "Уже заказано", arrived: "Пришло", back: "Вернуть в покупки", hide: "Скрыть", remove: "Удалить", left: "осталось {g}", about: "≈ {v}", atLeast: "не менее {v}", orderedOn: "заказано {d}", qty: "Количество", fewer: "Меньше", more: "Больше", hidden: "Скрыто: {n}", show: "Показать", hideAgain: "Снова скрыть", restore: "Вернуть в список", empty: "Покупать нечего. Когда остаток какого-либо цвета опустится ниже {g}, он появится здесь сам.", noBuy: "Покупать нечего.", noOrdered: "Ничего не заказано."},
  es: {title: "Lista de compra", placeholder: "PLA negro, boquilla 0,4…", add: "Añadir", item: "Nuevo artículo", toBuy: "Por comprar", ordered: "Pedido", order: "Ya pedido", arrived: "Ha llegado", back: "Pasar a «Por comprar»", hide: "Ocultar", remove: "Eliminar", left: "Quedan {g}", about: "≈ {v}", atLeast: "al menos {v}", orderedOn: "pedido el {d}", qty: "Cantidad", fewer: "Menos", more: "Más", hidden: "Ocultos: {n}", show: "Mostrar", hideAgain: "Ocultar de nuevo", restore: "Restaurar", empty: "Nada que comprar. Cuando un color baje de {g}, aparecerá aquí solo.", noBuy: "Nada que comprar.", noOrdered: "No hay nada pedido."},
  zh: {title: "购物清单", placeholder: "黑色 PLA、0.4 喷嘴…", add: "添加", item: "新项目", toBuy: "待购买", ordered: "已订购", order: "标记已订购", arrived: "已到货", back: "移回待购买", hide: "隐藏", remove: "删除", left: "剩余 {g}", about: "≈ {v}", atLeast: "至少 {v}", orderedOn: "{d} 订购", qty: "数量", fewer: "减少", more: "增加", hidden: "已隐藏：{n}", show: "显示", hideAgain: "重新隐藏", restore: "放回清单", empty: "没有要买的东西。当某种颜色少于 {g} 时，会自动出现在这里。", noBuy: "没有要买的东西。", noOrdered: "没有已订购的项目。"},
  ja: {title: "買い物リスト", placeholder: "黒の PLA、0.4 ノズル…", add: "追加", item: "新しい項目", toBuy: "買うもの", ordered: "注文済み", order: "注文済みにする", arrived: "届いた", back: "買うものに戻す", hide: "非表示", remove: "削除", left: "残り {g}", about: "≈ {v}", atLeast: "{v} 以上", orderedOn: "{d} に注文", qty: "個数", fewer: "減らす", more: "増やす", hidden: "非表示：{n}", show: "表示", hideAgain: "再び非表示", restore: "リストに戻す", empty: "買うものはありません。色の残りが {g} を下回ると、ここに自動で表示されます。", noBuy: "買うものはありません。", noOrdered: "注文中のものはありません。"},
  it: {title: "Lista della spesa", placeholder: "PLA nero, ugello 0,4…", add: "Aggiungi", item: "Nuovo articolo", toBuy: "Da comprare", ordered: "Ordinato", order: "Già ordinato", arrived: "Arrivato", back: "Rimetti da comprare", hide: "Nascondi", remove: "Rimuovi", left: "Restano {g}", about: "≈ {v}", atLeast: "almeno {v}", orderedOn: "ordinato il {d}", qty: "Quantità", fewer: "Meno", more: "Più", hidden: "Nascosti: {n}", show: "Mostra", hideAgain: "Nascondi di nuovo", restore: "Ripristina", empty: "Niente da comprare. Quando un colore scende sotto {g}, compare qui da solo.", noBuy: "Niente da comprare.", noOrdered: "Non c'è niente in ordine."},
  ro: {title: "Listă de cumpărături", placeholder: "PLA negru, duză 0,4…", add: "Adaugă", item: "Articol nou", toBuy: "De cumpărat", ordered: "Comandat", order: "Am comandat", arrived: "A sosit", back: "Înapoi la cumpărat", hide: "Ascunde", remove: "Elimină", left: "Rămân {g}", about: "≈ {v}", atLeast: "cel puțin {v}", orderedOn: "comandat {d}", qty: "Cantitate", fewer: "Mai puțin", more: "Mai mult", hidden: "Ascunse: {n}", show: "Arată", hideAgain: "Ascunde din nou", restore: "Pune la loc", empty: "Nimic de cumpărat. Când o culoare scade sub {g}, apare aici singură.", noBuy: "Nimic de cumpărat.", noOrdered: "Nu este nimic comandat."},
  pt: {title: "Lista de compras", placeholder: "PLA preto, bico 0,4…", add: "Adicionar", item: "Novo artigo", toBuy: "A comprar", ordered: "Encomendado", order: "Já encomendei", arrived: "Chegou", back: "Repor em «A comprar»", hide: "Ocultar", remove: "Remover", left: "Restam {g}", about: "≈ {v}", atLeast: "pelo menos {v}", orderedOn: "encomendado {d}", qty: "Quantidade", fewer: "Menos", more: "Mais", hidden: "Ocultos: {n}", show: "Mostrar", hideAgain: "Voltar a ocultar", restore: "Repor", empty: "Nada para comprar. Quando uma cor descer abaixo de {g}, aparece aqui sozinha.", noBuy: "Nada para comprar.", noOrdered: "Não há nada encomendado."},
  "pt-BR": {title: "Lista de compras", placeholder: "PLA preto, bico 0,4…", add: "Adicionar", item: "Novo item", toBuy: "A comprar", ordered: "Pedido", order: "Já pedi", arrived: "Chegou", back: "Voltar para «A comprar»", hide: "Ocultar", remove: "Remover", left: "Restam {g}", about: "≈ {v}", atLeast: "pelo menos {v}", orderedOn: "pedido em {d}", qty: "Quantidade", fewer: "Menos", more: "Mais", hidden: "Ocultos: {n}", show: "Mostrar", hideAgain: "Ocultar de novo", restore: "Devolver", empty: "Nada para comprar. Quando uma cor ficar abaixo de {g}, ela aparece aqui sozinha.", noBuy: "Nada para comprar.", noOrdered: "Não há nada pedido."},
  nl: {title: "Inkooplijst", placeholder: "Zwart PLA, 0,4-nozzle…", add: "Toevoegen", item: "Nieuw item", toBuy: "Te kopen", ordered: "Besteld", order: "Is besteld", arrived: "Binnen", back: "Terug naar kopen", hide: "Verbergen", remove: "Verwijderen", left: "Nog {g}", about: "≈ {v}", atLeast: "minstens {v}", orderedOn: "besteld {d}", qty: "Aantal", fewer: "Minder", more: "Meer", hidden: "Verborgen: {n}", show: "Tonen", hideAgain: "Weer verbergen", restore: "Terugzetten", empty: "Niets te kopen. Zakt een kleur onder {g}, dan verschijnt die hier vanzelf.", noBuy: "Niets te kopen.", noOrdered: "Er is niets besteld."},
  sv: {title: "Inköpslista", placeholder: "Svart PLA, 0,4-munstycke…", add: "Lägg till", item: "Ny post", toBuy: "Att köpa", ordered: "Beställt", order: "Har beställt", arrived: "Har kommit", back: "Tillbaka till köp", hide: "Dölj", remove: "Ta bort", left: "{g} kvar", about: "≈ {v}", atLeast: "minst {v}", orderedOn: "beställd {d}", qty: "Antal", fewer: "Färre", more: "Fler", hidden: "Dolda: {n}", show: "Visa", hideAgain: "Dölj igen", restore: "Lägg tillbaka", empty: "Inget att köpa. När en färg sjunker under {g} dyker den upp här av sig själv.", noBuy: "Inget att köpa.", noOrdered: "Inget är beställt."},
  da: {title: "Indkøbsliste", placeholder: "Sort PLA, 0,4-dyse…", add: "Tilføj", item: "Ny vare", toBuy: "Skal købes", ordered: "Bestilt", order: "Er bestilt", arrived: "Modtaget", back: "Tilbage til køb", hide: "Skjul", remove: "Fjern", left: "{g} tilbage", about: "≈ {v}", atLeast: "mindst {v}", orderedOn: "bestilt {d}", qty: "Antal", fewer: "Færre", more: "Flere", hidden: "Skjulte: {n}", show: "Vis", hideAgain: "Skjul igen", restore: "Sæt tilbage", empty: "Intet at købe. Når en farve kommer under {g}, dukker den selv op her.", noBuy: "Intet at købe.", noOrdered: "Intet er bestilt."},
  nb: {title: "Handleliste", placeholder: "Svart PLA, 0,4-dyse …", add: "Legg til", item: "Ny vare", toBuy: "Skal kjøpes", ordered: "Bestilt", order: "Er bestilt", arrived: "Mottatt", back: "Tilbake til kjøp", hide: "Skjul", remove: "Fjern", left: "{g} igjen", about: "≈ {v}", atLeast: "minst {v}", orderedOn: "bestilt {d}", qty: "Antall", fewer: "Færre", more: "Flere", hidden: "Skjulte: {n}", show: "Vis", hideAgain: "Skjul igjen", restore: "Legg tilbake", empty: "Ingenting å kjøpe. Når en farge kommer under {g}, dukker den opp her av seg selv.", noBuy: "Ingenting å kjøpe.", noOrdered: "Ingenting er bestilt."},
  fi: {title: "Ostoslista", placeholder: "Musta PLA, 0,4 mm suutin…", add: "Lisää", item: "Uusi rivi", toBuy: "Ostettavat", ordered: "Tilatut", order: "Tilattu jo", arrived: "Saapui", back: "Takaisin ostoihin", hide: "Piilota", remove: "Poista", left: "{g} jäljellä", about: "≈ {v}", atLeast: "vähintään {v}", orderedOn: "tilattu {d}", qty: "Määrä", fewer: "Vähemmän", more: "Enemmän", hidden: "Piilotettu: {n}", show: "Näytä", hideAgain: "Piilota uudelleen", restore: "Palauta listalle", empty: "Ei ostettavaa. Kun jokin väri laskee alle {g}, se ilmestyy tähän itsestään.", noBuy: "Ei ostettavaa.", noOrdered: "Mitään ei ole tilauksessa."},
  is: {title: "Innkaupalisti", placeholder: "Svart PLA, 0,4 stútur…", add: "Bæta við", item: "Ný færsla", toBuy: "Á að kaupa", ordered: "Pantað", order: "Búið að panta", arrived: "Komið", back: "Aftur í innkaup", hide: "Fela", remove: "Fjarlægja", left: "{g} eftir", about: "≈ {v}", atLeast: "að minnsta kosti {v}", orderedOn: "pantað {d}", qty: "Fjöldi", fewer: "Færri", more: "Fleiri", hidden: "Falið: {n}", show: "Sýna", hideAgain: "Fela aftur", restore: "Setja aftur á listann", empty: "Ekkert þarf að kaupa. Þegar litur fer niður fyrir {g} birtist hann hér sjálfkrafa.", noBuy: "Ekkert þarf að kaupa.", noOrdered: "Ekkert er í pöntun."},
  uk: {title: "Список покупок", placeholder: "Чорний PLA, сопло 0,4…", add: "Додати", item: "Нова позиція", toBuy: "Купити", ordered: "Замовлено", order: "Вже замовлено", arrived: "Прибуло", back: "Повернути в покупки", hide: "Приховати", remove: "Видалити", left: "залишилось {g}", about: "≈ {v}", atLeast: "щонайменше {v}", orderedOn: "замовлено {d}", qty: "Кількість", fewer: "Менше", more: "Більше", hidden: "Приховано: {n}", show: "Показати", hideAgain: "Знову приховати", restore: "Повернути в список", empty: "Купувати нічого. Коли якогось кольору стане менше ніж {g}, він з’явиться тут сам.", noBuy: "Купувати нічого.", noOrdered: "Нічого не замовлено."},
  hu: {title: "Bevásárlólista", placeholder: "Fekete PLA, 0,4-es fúvóka…", add: "Hozzáadás", item: "Új tétel", toBuy: "Megveendő", ordered: "Megrendelve", order: "Megrendeltem", arrived: "Megérkezett", back: "Vissza a vásárláshoz", hide: "Elrejtés", remove: "Eltávolítás", left: "{g} maradt", about: "≈ {v}", atLeast: "legalább {v}", orderedOn: "megrendelve: {d}", qty: "Mennyiség", fewer: "Kevesebb", more: "Több", hidden: "Rejtett: {n}", show: "Megjelenítés", hideAgain: "Újra elrejtés", restore: "Visszatétel", empty: "Nincs mit venni. Ha egy szín {g} alá csökken, magától megjelenik itt.", noBuy: "Nincs mit venni.", noOrdered: "Nincs folyamatban rendelés."},
  ko: {title: "구매 목록", placeholder: "검은색 PLA, 0.4 노즐…", add: "추가", item: "새 항목", toBuy: "살 것", ordered: "주문함", order: "주문함으로 표시", arrived: "도착함", back: "살 것으로 되돌리기", hide: "숨기기", remove: "삭제", left: "{g} 남음", about: "≈ {v}", atLeast: "최소 {v}", orderedOn: "{d} 주문", qty: "수량", fewer: "줄이기", more: "늘리기", hidden: "숨김: {n}", show: "보기", hideAgain: "다시 숨기기", restore: "다시 넣기", empty: "살 것이 없습니다. 색상이 {g} 아래로 떨어지면 여기에 자동으로 나타납니다.", noBuy: "살 것이 없습니다.", noOrdered: "주문한 것이 없습니다."},
  "zh-Hant": {title: "購物清單", placeholder: "黑色 PLA、0.4 噴嘴…", add: "新增", item: "新項目", toBuy: "待購買", ordered: "已訂購", order: "標記已訂購", arrived: "已到貨", back: "移回待購買", hide: "隱藏", remove: "移除", left: "剩餘 {g}", about: "≈ {v}", atLeast: "至少 {v}", orderedOn: "{d} 訂購", qty: "數量", fewer: "減少", more: "增加", hidden: "已隱藏：{n}", show: "顯示", hideAgain: "再次隱藏", restore: "放回清單", empty: "沒有要買的東西。當某個顏色少於 {g} 時，會自動出現在這裡。", noBuy: "沒有要買的東西。", noOrdered: "沒有已訂購的項目。"},
  tr: {title: "Alışveriş listesi", placeholder: "Siyah PLA, 0,4 nozül…", add: "Ekle", item: "Yeni öğe", toBuy: "Alınacaklar", ordered: "Sipariş edildi", order: "Sipariş verdim", arrived: "Geldi", back: "Alınacaklara al", hide: "Gizle", remove: "Kaldır", left: "{g} kaldı", about: "≈ {v}", atLeast: "en az {v}", orderedOn: "sipariş edildi {d}", qty: "Miktar", fewer: "Daha az", more: "Daha fazla", hidden: "Gizli: {n}", show: "Göster", hideAgain: "Yeniden gizle", restore: "Geri koy", empty: "Alınacak bir şey yok. Bir renk {g} altına düştüğünde burada kendiliğinden görünür.", noBuy: "Alınacak bir şey yok.", noOrdered: "Siparişte bir şey yok."},
  hr: {title: "Popis za kupnju", placeholder: "Crni PLA, mlaznica 0,4…", add: "Dodaj", item: "Nova stavka", toBuy: "Za kupiti", ordered: "Naručeno", order: "Već naručeno", arrived: "Stiglo", back: "Vrati u kupnju", hide: "Sakrij", remove: "Ukloni", left: "ostalo {g}", about: "≈ {v}", atLeast: "najmanje {v}", orderedOn: "naručeno {d}", qty: "Količina", fewer: "Manje", more: "Više", hidden: "Skriveno: {n}", show: "Prikaži", hideAgain: "Ponovno sakrij", restore: "Vrati na popis", empty: "Nema ništa za kupiti. Kad neka boja padne ispod {g}, sama će se pojaviti ovdje.", noBuy: "Nema ništa za kupiti.", noOrdered: "Ništa nije naručeno."},
  sl: {title: "Nakupovalni seznam", placeholder: "Črn PLA, šoba 0,4…", add: "Dodaj", item: "Nova postavka", toBuy: "Za nakup", ordered: "Naročeno", order: "Že naročeno", arrived: "Prispelo", back: "Vrni med nakupe", hide: "Skrij", remove: "Odstrani", left: "ostalo {g}", about: "≈ {v}", atLeast: "vsaj {v}", orderedOn: "naročeno {d}", qty: "Količina", fewer: "Manj", more: "Več", hidden: "Skrito: {n}", show: "Pokaži", hideAgain: "Znova skrij", restore: "Vrni na seznam", empty: "Ni česa kupiti. Ko katera barva pade pod {g}, se tu pojavi sama.", noBuy: "Ni česa kupiti.", noOrdered: "Nič ni naročeno."},
  sr: {title: "Листа за куповину", placeholder: "Црни PLA, млазница 0,4…", add: "Додај", item: "Нова ставка", toBuy: "За куповину", ordered: "Наручено", order: "Већ наручено", arrived: "Стигло", back: "Врати у куповину", hide: "Сакриј", remove: "Уклони", left: "остало {g}", about: "≈ {v}", atLeast: "најмање {v}", orderedOn: "наручено {d}", qty: "Количина", fewer: "Мање", more: "Више", hidden: "Сакривено: {n}", show: "Прикажи", hideAgain: "Поново сакриј", restore: "Врати на листу", empty: "Нема шта да се купи. Када нека боја падне испод {g}, сама ће се појавити овде.", noBuy: "Нема шта да се купи.", noOrdered: "Ништа није наручено."},
  "sr-Latn": {title: "Lista za kupovinu", placeholder: "Crni PLA, mlaznica 0,4…", add: "Dodaj", item: "Nova stavka", toBuy: "Za kupovinu", ordered: "Naručeno", order: "Već naručeno", arrived: "Stiglo", back: "Vrati u kupovinu", hide: "Sakrij", remove: "Ukloni", left: "ostalo {g}", about: "≈ {v}", atLeast: "najmanje {v}", orderedOn: "naručeno {d}", qty: "Količina", fewer: "Manje", more: "Više", hidden: "Sakriveno: {n}", show: "Prikaži", hideAgain: "Ponovo sakrij", restore: "Vrati na listu", empty: "Nema šta da se kupi. Kada neka boja padne ispod {g}, sama će se pojaviti ovde.", noBuy: "Nema šta da se kupi.", noOrdered: "Ništa nije naručeno."},
  bg: {title: "Списък за пазаруване", placeholder: "Черен PLA, дюза 0,4…", add: "Добави", item: "Нов артикул", toBuy: "За купуване", ordered: "Поръчано", order: "Вече поръчано", arrived: "Пристигна", back: "Върни за купуване", hide: "Скрий", remove: "Премахни", left: "остават {g}", about: "≈ {v}", atLeast: "поне {v}", orderedOn: "поръчано {d}", qty: "Количество", fewer: "По-малко", more: "Повече", hidden: "Скрити: {n}", show: "Покажи", hideAgain: "Скрий отново", restore: "Върни в списъка", empty: "Няма нищо за купуване. Когато някой цвят падне под {g}, се появява тук сам.", noBuy: "Няма нищо за купуване.", noOrdered: "Няма нищо поръчано."},
  el: {title: "Λίστα αγορών", placeholder: "Μαύρο PLA, ακροφύσιο 0,4…", add: "Προσθήκη", item: "Νέο είδος", toBuy: "Προς αγορά", ordered: "Παραγγελμένα", order: "Παραγγέλθηκε", arrived: "Παραλήφθηκε", back: "Πίσω στις αγορές", hide: "Απόκρυψη", remove: "Αφαίρεση", left: "Απομένουν {g}", about: "≈ {v}", atLeast: "τουλάχιστον {v}", orderedOn: "παραγγέλθηκε {d}", qty: "Ποσότητα", fewer: "Λιγότερα", more: "Περισσότερα", hidden: "Κρυφά: {n}", show: "Εμφάνιση", hideAgain: "Νέα απόκρυψη", restore: "Επαναφορά", empty: "Τίποτα για αγορά. Όταν ένα χρώμα πέσει κάτω από {g}, εμφανίζεται εδώ μόνο του.", noBuy: "Τίποτα για αγορά.", noOrdered: "Δεν υπάρχει τίποτα σε παραγγελία."},
  lt: {title: "Pirkinių sąrašas", placeholder: "Juodas PLA, 0,4 purkštukas…", add: "Pridėti", item: "Naujas įrašas", toBuy: "Reikia pirkti", ordered: "Užsakyta", order: "Jau užsakyta", arrived: "Pristatyta", back: "Grąžinti į pirkinius", hide: "Slėpti", remove: "Pašalinti", left: "liko {g}", about: "≈ {v}", atLeast: "bent {v}", orderedOn: "užsakyta {d}", qty: "Kiekis", fewer: "Mažiau", more: "Daugiau", hidden: "Paslėpta: {n}", show: "Rodyti", hideAgain: "Vėl slėpti", restore: "Grąžinti į sąrašą", empty: "Nėra ką pirkti. Kai kurios nors spalvos lieka mažiau nei {g}, ji čia atsiranda savaime.", noBuy: "Nėra ką pirkti.", noOrdered: "Nieko neužsakyta."},
  lv: {title: "Iepirkumu saraksts", placeholder: "Melns PLA, 0,4 sprausla…", add: "Pievienot", item: "Jauns vienums", toBuy: "Jānopērk", ordered: "Pasūtīts", order: "Jau pasūtīts", arrived: "Piegādāts", back: "Atgriezt pirkumos", hide: "Paslēpt", remove: "Noņemt", left: "atlicis {g}", about: "≈ {v}", atLeast: "vismaz {v}", orderedOn: "pasūtīts {d}", qty: "Daudzums", fewer: "Mazāk", more: "Vairāk", hidden: "Paslēpti: {n}", show: "Rādīt", hideAgain: "Atkal paslēpt", restore: "Atgriezt sarakstā", empty: "Nav nekā jāpērk. Kad kādas krāsas atlikums nokrītas zem {g}, tā šeit parādās pati.", noBuy: "Nav nekā jāpērk.", noOrdered: "Nekas nav pasūtīts."},
  et: {title: "Ostunimekiri", placeholder: "Must PLA, 0,4 otsik…", add: "Lisa", item: "Uus kirje", toBuy: "Osta", ordered: "Tellitud", order: "Märgi tellituks", arrived: "Saabunud", back: "Tagasi ostudesse", hide: "Peida", remove: "Eemalda", left: "{g} järel", about: "≈ {v}", atLeast: "vähemalt {v}", orderedOn: "tellitud {d}", qty: "Kogus", fewer: "Vähem", more: "Rohkem", hidden: "Peidetud: {n}", show: "Näita", hideAgain: "Peida uuesti", restore: "Pane tagasi", empty: "Pole midagi osta. Kui mõni värv langeb alla {g}, ilmub see siia ise.", noBuy: "Pole midagi osta.", noOrdered: "Midagi pole tellimisel."},
  ca: {title: "Llista de la compra", placeholder: "PLA negre, broquet 0,4…", add: "Afegeix", item: "Article nou", toBuy: "Per comprar", ordered: "Demanat", order: "Ja demanat", arrived: "Ha arribat", back: "Torna a «Per comprar»", hide: "Amaga", remove: "Elimina", left: "Queden {g}", about: "≈ {v}", atLeast: "almenys {v}", orderedOn: "demanat {d}", qty: "Quantitat", fewer: "Menys", more: "Més", hidden: "Amagats: {n}", show: "Mostra", hideAgain: "Torna a amagar", restore: "Restaura", empty: "No cal comprar res. Quan un color baixi de {g}, apareixerà aquí tot sol.", noBuy: "No cal comprar res.", noOrdered: "No hi ha res demanat."},
  vi: {title: "Danh sách mua sắm", placeholder: "PLA đen, đầu phun 0,4…", add: "Thêm", item: "Mục mới", toBuy: "Cần mua", ordered: "Đã đặt hàng", order: "Đã đặt rồi", arrived: "Đã nhận", back: "Chuyển về cần mua", hide: "Ẩn", remove: "Xóa", left: "Còn {g}", about: "≈ {v}", atLeast: "ít nhất {v}", orderedOn: "đặt ngày {d}", qty: "Số lượng", fewer: "Bớt", more: "Thêm", hidden: "Đã ẩn: {n}", show: "Hiện", hideAgain: "Ẩn lại", restore: "Đưa lại vào", empty: "Không có gì cần mua. Khi một màu xuống dưới {g}, màu đó sẽ tự xuất hiện ở đây.", noBuy: "Không có gì cần mua.", noOrdered: "Không có gì đang đặt hàng."},
  id: {title: "Daftar belanja", placeholder: "PLA hitam, nozzle 0,4…", add: "Tambah", item: "Item baru", toBuy: "Perlu dibeli", ordered: "Dipesan", order: "Sudah dipesan", arrived: "Sudah tiba", back: "Kembalikan ke beli", hide: "Sembunyikan", remove: "Hapus", left: "Sisa {g}", about: "≈ {v}", atLeast: "minimal {v}", orderedOn: "dipesan {d}", qty: "Jumlah", fewer: "Kurangi", more: "Tambahi", hidden: "Disembunyikan: {n}", show: "Tampilkan", hideAgain: "Sembunyikan lagi", restore: "Kembalikan", empty: "Tidak ada yang perlu dibeli. Saat suatu warna turun di bawah {g}, warna itu muncul di sini dengan sendirinya.", noBuy: "Tidak ada yang perlu dibeli.", noOrdered: "Tidak ada yang sedang dipesan."},
  th: {title: "รายการซื้อของ", placeholder: "PLA สีดำ, หัวฉีด 0.4…", add: "เพิ่ม", item: "รายการใหม่", toBuy: "ต้องซื้อ", ordered: "สั่งแล้ว", order: "สั่งแล้ว", arrived: "ของมาแล้ว", back: "ย้ายกลับไปต้องซื้อ", hide: "ซ่อน", remove: "ลบ", left: "เหลือ {g}", about: "≈ {v}", atLeast: "อย่างน้อย {v}", orderedOn: "สั่งเมื่อ {d}", qty: "จำนวน", fewer: "ลดลง", more: "เพิ่มขึ้น", hidden: "ซ่อนอยู่: {n}", show: "แสดง", hideAgain: "ซ่อนอีกครั้ง", restore: "นำกลับมา", empty: "ไม่มีอะไรต้องซื้อ เมื่อสีใดเหลือต่ำกว่า {g} จะปรากฏที่นี่เอง", noBuy: "ไม่มีอะไรต้องซื้อ", noOrdered: "ไม่มีรายการที่สั่งไว้"},
};
const textsOf = lang => ({...L.en, ...L[langKey(L, lang)]});

const svg = d => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const HIDE = svg("M3 3l18 18M10.6 5.1A11 11 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-2.6 3.4M6.5 6.6C3.9 8.3 2.5 12 2.5 12s3.5 7 9.5 7a9 9 0 0 0 4.3-1.1M9.9 9.9a3 3 0 0 0 4.2 4.2");
const TRASH = svg("M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5");
const UNDO = svg("M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11");
const MINUS = svg("M5 12h14"), PLUS = svg("M12 5v14M5 12h14");

// the − n + control of the add field and of the rows; attrs(by) gives each button its own attributes
const stepper = (tx, qty, name, attrs) => {
  const about = text => esc(name ? `${text}: ${name}` : text);
  const step = (by, label, svgIcon, stop) => `<button type="button" ${attrs(by)} aria-disabled="${stop}" aria-label="${about(label)}">${svgIcon}</button>`;
  return `<div class="sh-step" role="group" aria-label="${about(tx.qty)}">${step(-1, tx.fewer, MINUS, qty <= 1)}<output aria-live="polite">${qty}</output>${step(1, tx.more, PLUS, qty >= MAX_QTY)}</div>`;
};

// ---------------------------------------------------------------- the list, from the snapshot alone
const norm = s => String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[·\s]+/g, " ").trim();
const age = s => num(s.added_at) || 0;
const newest = list => list.reduce((a, s) => !a || age(s) >= age(a) ? s : a, null);
const lineSpools = (d, key) => (d.spools || []).filter(s => s.line === key);
// the spool a line or an item is shown and bought as: the newest still in stock, else the newest there was
const repOf = list => newest(list.filter(isActive)) || newest(list);
const priceOf = list => num(newest(list.filter(s => num(s.price) > 0))?.price);

function entries(d) {
  const shop = d?.shop || {}, marks = d?.ordered || {}, hidden = new Set(shop.hidden || []);
  const buy = [], ordered = [], off = [];
  for (const low of d?.low || []) {
    const list = lineSpools(d, low.key);
    const e = {k: `l:${low.key}`, key: low.key, low, spool: repOf(list), price: priceOf(list), qty: num(shop.qty?.[low.key]) || 1, date: marks[low.key] || null};
    (e.date ? ordered : hidden.has(low.key) ? off : buy).push(e);
  }
  for (const item of shop.items || []) {
    const spool = item.like ? (d.spools || []).find(s => s.id === item.like) || null : null;
    const e = {k: `i:${item.id}`, item, spool, price: spool ? priceOf(lineSpools(d, spool.line)) : null, qty: num(item.qty) || 1, date: item.ordered || null};
    (e.date ? ordered : buy).push(e);
  }
  ordered.sort((a, b) => b.date.localeCompare(a.date));
  return {buy, ordered, off};
}
// the number of entries in "To buy" (the panel's badge)
export function shopCount(data) { return entries(data).buy.length; }

// what the add spool dialog can be filled with from a written name ("Jade Biela PLA Bambulab"), null when it
// names no material, so is not a filament
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// the first of the names found in the text as whole words, the longest one first
const findName = (text, names, pattern) => {
  for (const name of [...names].sort((a, b) => b.length - a.length)) {
    const m = new RegExp(`(^|[^\\p{L}\\p{N}])(?:${pattern(name)})(?![\\p{L}\\p{N}+])`, "iu").exec(text);   // no lookbehind: old Safari
    if (m) return {name, rest: `${text.slice(0, m.index + m[1].length)}\n${text.slice(m.index + m[0].length)}`};
  }
  return null;
};
export function filamentFrom(name, data) {
  const names = list => (list || []).map(x => String(x?.name || "").trim()).filter(Boolean);
  // PEI on a shopping list is a build plate; space and hyphen are the same in a material, and make no difference in a brand ("Bambulab")
  const mat = findName(String(name || "").normalize("NFC"), names(data?.materials).filter(n => n.length >= 3 && n !== "Other" && n !== "PEI"),
    n => n.split(/[\s-]+/).map(reEsc).join("[ \\t-]+"));
  if (!mat) return null;
  const brand = findName(mat.rest, names(data?.brands), n => [...n.replace(/[\s-]+/g, "")].map(reEsc).join("[ \\t-]*"));
  // what is left is the colour's name, without the separators around what was taken out
  const left = (brand ? brand.rest : mat.rest).replace(/\(\s*\)/g, " ").split(/[\n·|,;]+/)
    .map(x => x.replace(/^[\s\-–—:/]+|[\s\-–—:/]+$/g, "")).filter(Boolean).join(" ").replace(/\s+/g, " ");
  const color_name = left.charAt(0).toLocaleUpperCase() + left.slice(1);
  const out = {material: mat.name, net_g: 1000, remaining_g: 1000};
  if (brand) out.brand = brand.name;
  if (color_name) {
    out.color_name = color_name;
    const want = norm(color_name), color = newest((data?.spools || []).filter(s => s.color && norm(s.color_name) === want))?.color;
    if (color) out.color = color;
  }
  return out;
}

// ---------------------------------------------------------------- element
class FilamentOrganiserShopping extends FilamentOrganiserCard {
  static tabName(lang) { return textsOf(lang).title; }
  constructor() {
    super();
    this._busy = new Set();
    this._showHidden = false;
    this._arriving = null;   // the entry whose add spool dialog is open
    this._addQty = 1;        // pieces of what is being added
  }
  setConfig(config) {
    this._config = {...(config || {})};
    this._sections = [];   // no printer on this tab: states do not redraw it
    this._scheme = this._wantScheme();
    this._paintScheme();
    const want = this._wantPrinter();
    if (want !== this._printer) { this._printer = want; this._resubscribe(); }
    this.render();
  }
  getCardSize() { return 8; }
  _wantClassic() { return false; }
  get _lookFixed() { return true; }
  _fxListen() {}   // no spool effect
  _observeLayout() {}   // the layout follows the width by itself
  set hass(hass) {
    const lang = this._hass?.language;
    super.hass = hass;
    if (lang && lang !== hass.language) this.render();
  }
  _renderLive() { if (this._dlg) this._dlgRender?.(); }
  get tx() { return textsOf(this._hass?.language); }

  // ------------------------------------------------ render
  // the add field stays in the page, so what is typed and the caret survive every new snapshot
  render() {
    if (!this._config) return;
    if (this._dlg) { this._dlgRender?.(); return; }
    this._arriving = null;
    const r = this.shadowRoot;
    if (!r.querySelector(".sh-wrap")) {
      r.innerHTML = `<style>${STYLE}${OWN_STYLE}</style><ha-card><div class="sh-wrap"><div data-p="head"></div>
        <form class="sh-add"><input id="sh-in" list="sh-known" autocomplete="off" enterkeyhint="done">${stepper(this.tx, this._addQty, "", by => `data-addq="${by}"`)}<button type="submit" class="sh-b sh-acc"></button></form>
        <datalist id="sh-known"></datalist><div data-p="lists"></div></div></ha-card><dialog id="dlg"></dialog>`;
      r.querySelector("form").onsubmit = ev => { ev.preventDefault(); this._add(); };
      r.querySelectorAll("[data-addq]").forEach(el => {
        el.onmousedown = ev => ev.preventDefault();   // a tap leaves the caret (and the phone's keyboard) in the text field
        el.onclick = () => { this._addQty = Math.max(1, Math.min(MAX_QTY, this._addQty + Number(el.dataset.addq))); this._paintAddQty(); };
      });
    }
    const d = this._data, tx = this.tx, input = r.querySelector("#sh-in"), add = r.querySelector(".sh-add [type=submit]");
    if (input.placeholder !== tx.placeholder) { input.placeholder = tx.placeholder; input.setAttribute("aria-label", tx.item); }
    if (add.textContent !== tx.add) add.textContent = tx.add;
    r.querySelector(".sh-add").hidden = !d;
    this._paintAddQty();
    this._keepScroll(() => {
      const n = d ? shopCount(d) : 0;
      this._part("head", `<h2 class="sh"><span class="nm">${esc(this._config.title || tx.title)}</span>${n ? ` <span class="n">· ${n}</span>` : ""}<span class="sp"></span>${d ? `<button class="ib" data-menu="1" data-k="menu" title="${esc(this.t.fnAll)}" aria-label="${esc(this.t.fnAll)}">${icon("menu")}</button>` : ""}</h2>
        ${this._err ? `<div class="err" role="alert">${esc(this._err)}</div>` : ""}${d ? "" : `<div class="muted">…</div>`}`);
      if (!d) return;
      this._part("lists", this._lists());
      const known = [...this._known().keys()].map(x => `<option value="${esc(x)}"></option>`).join("");
      const dl = r.querySelector("#sh-known");
      if (dl._html !== known) { dl.innerHTML = known; dl._html = known; }
    });
  }
  // the add field's stepper stays in the page too: only its number and texts change
  _paintAddQty() {
    const el = this.shadowRoot.querySelector(".sh-add .sh-step"), tx = this.tx, [less, more] = el.querySelectorAll("button");
    el.setAttribute("aria-label", tx.qty);
    less.setAttribute("aria-label", tx.fewer); less.setAttribute("aria-disabled", this._addQty <= 1);
    more.setAttribute("aria-label", tx.more); more.setAttribute("aria-disabled", this._addQty >= MAX_QTY);
    const out = el.querySelector("output");
    if (out.textContent !== String(this._addQty)) out.textContent = this._addQty;
  }
  // a part is replaced only when its html changed; the focus stays on the same button, or goes to the row now in its place
  _part(name, html) {
    const el = this.shadowRoot.querySelector(`[data-p="${name}"]`);
    if (el._html === html) return;
    const a = this.shadowRoot.activeElement, held = a && el.contains(a);
    const key = held ? a.dataset.k : null, col = held ? a.closest("[data-col]")?.dataset.col : null;
    const row = col ? [...el.querySelectorAll(`[data-col="${col}"] .sh-row`)].indexOf(a.closest(".sh-row")) : -1;
    el.innerHTML = html; el._html = html;
    this.bind(el);
    if (!held) return;
    let to = key ? el.querySelector(`[data-k="${CSS.escape(key)}"]`) : null;
    if (!to && col) {
      const rows = el.querySelectorAll(`[data-col="${col}"] .sh-row`);
      to = rows[Math.max(0, Math.min(row, rows.length - 1))] || el.querySelector(`[data-col="${col}"] h3`) || el.querySelector("h3, .sh-none");
    }
    to?.focus({preventScroll: true});
  }
  _lists() {
    const d = this._data, tx = this.tx, {buy, ordered, off} = entries(d);
    if (!buy.length && !ordered.length && !off.length)
      return `<p class="sh-none" tabindex="-1">${esc(fmt(tx.empty, {g: g0(d.threshold)}))}</p>`;
    const known = buy.filter(e => e.price != null), sum = known.reduce((a, e) => a + e.qty * e.price, 0);
    const est = known.length ? fmt(known.length < buy.length ? tx.atLeast : tx.about, {v: this._whole(sum)}) : "";
    const hidden = off.length ? `<button class="sh-link" data-shhidden="1" data-k="hidden" aria-expanded="${this._showHidden}">${esc(fmt(tx.hidden, {n: off.length}))} · <u>${esc(this._showHidden ? tx.hideAgain : tx.show)}</u></button>
      ${this._showHidden ? off.map(e => this._row(e, "off")).join("") : ""}` : "";
    return `<div class="sh-cols">
      <section class="sh-col" data-col="buy"><h3 tabindex="-1"><span>${esc(tx.toBuy)}</span>${est ? `<span class="sh-est">${esc(est)}</span>` : ""}</h3>
        ${buy.length ? buy.map(e => this._row(e, "buy")).join("") : `<p class="muted">${esc(tx.noBuy)}</p>`}${hidden}</section>
      <section class="sh-col" data-col="ordered"><h3 tabindex="-1"><span>${esc(tx.ordered)}</span></h3>
        ${ordered.length ? ordered.map(e => this._row(e, "ordered")).join("") : `<p class="muted">${esc(tx.noOrdered)}</p>`}</section></div>`;
  }
  _title(e) {
    if (e.spool) return this.name(e.spool);
    return e.low ? [e.low.color_name, e.low.material].filter(Boolean).join(" ") : e.item.name;
  }
  _whole(v) {
    try { return new Intl.NumberFormat(this._hass?.language || "en", {style: "currency", currency: this._data.currency || "EUR", maximumFractionDigits: 0, minimumFractionDigits: 0}).format(v); }
    catch (e) { return this.money(v); }
  }
  _day(iso) {
    const [y, m, d] = String(iso).split("-").map(Number), x = new Date(y, m - 1, d);
    return isNaN(x) ? iso : x.toLocaleDateString(this._hass?.language || "en", {day: "numeric", month: "numeric"});
  }
  _row(e, kind) {
    const tx = this.tx, name = this._title(e), k = esc(e.k);
    const sub = kind === "ordered" ? [fmt(tx.orderedOn, {d: this._day(e.date)})]
      : [e.spool?.brand, e.low ? fmt(tx.left, {g: g0(e.low.total_g)}) : ""];
    // the own rating of the filament, so it is seen before buying it again
    const rt = rateText(this._hass?.language), again = e.spool?.rating?.again;
    const line = [...sub.filter(Boolean).map(esc), rateChip(e.spool, this._hass?.language),
      again == null ? "" : again ? esc(rt.would) : `<span class="sh-not">${esc(rt.wouldNot)}</span>`].filter(Boolean).join(" · ");
    const who = `<span class="sh-pic">${e.spool ? reel(e.spool, 48, {face: true}) : `<span class="sh-ph">${icon("box")}</span>`}</span>
      <span class="sh-name"><b>${esc(name)}</b>${line ? `<span class="muted">${line}</span>` : ""}</span>`;
    const head = e.spool ? `<button class="sh-who" data-open="${esc(e.spool.id)}" data-k="open:${k}">${who}</button>` : `<div class="sh-who">${who}</div>`;
    const btn = (act, label, cls = "sh-tint") => `<button class="sh-b ${cls}" data-sh="${act}" data-e="${k}" data-k="${act}:${k}" aria-label="${esc(`${label}: ${name}`)}">${esc(label)}</button>`;
    const ico = (act, label, svgIcon) => `<button class="sh-ico" data-sh="${act}" data-e="${k}" data-k="${act}:${k}" title="${esc(label)}" aria-label="${esc(`${label}: ${name}`)}">${svgIcon}</button>`;
    if (kind === "off") return `<div class="sh-row off" tabindex="-1">${head}<div class="sh-acts">${btn("unhide", tx.restore, "sh-line")}</div></div>`;
    const step = stepper(tx, e.qty, name, by => `data-sh="qty" data-by="${by}" data-e="${k}" data-k="q${by}:${k}"`);
    if (kind === "ordered") return `<div class="sh-row ord" tabindex="-1">${head}${step}<div class="sh-acts">${btn("arrived", tx.arrived)}${ico("back", tx.back, UNDO)}</div></div>`;
    return `<div class="sh-row buy" tabindex="-1">${head}<span class="sh-price">${e.price != null ? esc(this.money(e.qty * e.price)) : ""}</span>${step}
      <div class="sh-acts">${btn("order", tx.order)}${e.low ? ico("hide", tx.hide, HIDE) : ico("remove", tx.remove, TRASH)}</div></div>`;
  }

  // ------------------------------------------------ actions
  bind(r = this.shadowRoot) {
    super.bind(r);
    r.querySelectorAll("[data-sh]").forEach(el => el.onclick = () => this._act(el.dataset.sh, el.dataset.e, +el.dataset.by || 0));
    r.querySelectorAll("[data-shhidden]").forEach(el => el.onclick = () => { this._showHidden = !this._showHidden; this.render(); });
  }
  _find(k) { const l = entries(this._data); return [...l.buy, ...l.ordered, ...l.off].find(e => e.k === k); }
  async _act(act, k, by) {
    const e = this._find(k);
    if (!e) return;
    if (act === "qty") return this._qty(e, e.qty + by);
    if (act === "arrived") return this._arrive(e);
    if (this._busy.has(k)) return;   // a second tap before the answer
    this._busy.add(k);
    const item = e.item && {id: e.item.id, name: e.item.name};
    try {
      let ok;
      if (act === "order" || act === "back") {
        const ordered = act === "order";
        ok = await (item ? this.call("save_shopping_item", {...item, ordered}) : this.call("mark_ordered", {key: e.key, ordered}));
      } else if (act === "hide" || act === "unhide") ok = await this.call("set_shopping_line", {key: e.key, hidden: act === "hide"});
      else if (act === "remove") ok = await this.call("remove_shopping_item", {id: e.item.id});
      if (ok) this.render();   // takes an old error line away
    } finally { this._busy.delete(k); }
  }
  // shown at once, so quick taps count up; taken back when the service fails
  async _qty(e, qty) {
    qty = Math.max(1, Math.min(MAX_QTY, qty));
    if (qty === e.qty) return;
    const d = this._data, shop = d.shop ||= {};
    const set = v => {
      if (e.item) { const it = (this._data.shop?.items || []).find(x => x.id === e.item.id); if (it) it.qty = v; }
      else (shop.qty ||= {})[e.key] = v;
    };
    set(qty);
    this.render();
    const ok = await (e.item ? this.call("save_shopping_item", {id: e.item.id, name: e.item.name, qty}) : this.call("set_shopping_line", {key: e.key, qty}));
    if (!ok && this._data === d) { set(e.qty); this.render(); }
  }
  // a filament goes into stock through the add spool dialog, anything else is just done
  async _arrive(e) {
    const s = e.spool;
    if (!s && e.item) {
      const read = filamentFrom(e.item.name, this._data);
      if (read) { this.openEdit(null, read); this._arriving = e; }
      else if (await this.call("remove_shopping_item", {id: e.item.id})) this.render();
      return;
    }
    const from = s || e.low, preset = {};
    for (const k of ["brand", "material", "product", "finish", "color_name", "color", "colors", "net_g", "tare_g"]) if (from[k] != null && from[k] !== "") preset[k] = from[k];
    preset.net_g ||= 1000;
    preset.remaining_g = preset.net_g;
    const price = num(s?.price) > 0 ? num(s.price) : e.price;
    if (price != null) preset.price = price;
    this.openEdit(null, preset);
    this._arriving = e;
  }
  async call(service, data, ret = false) {
    const arrived = service === "add_spool" ? this._arriving : null;
    const res = await super.call(service, data, ret);
    if (res && arrived) { this._arriving = null; this._received(arrived); }
    return res;
  }
  // one of the ordered ones is here
  async _received(e) {
    const left = e.qty - 1;
    let ok = true;
    if (e.item) {
      ok = await (left ? this.call("save_shopping_item", {id: e.item.id, name: e.item.name, qty: left}) : this.call("remove_shopping_item", {id: e.item.id}));
    } else if (left) ok = await this.call("set_shopping_line", {key: e.key, qty: left});
    else if (this._data.ordered?.[e.key]) ok = await this.call("mark_ordered", {key: e.key, ordered: false});   // gone when the colour has enough again
    if (ok) this.render();
  }
  // the known filaments, one per line: "Brand · Product · Colour" → the newest spool of it
  _known() {
    const lines = new Map();
    for (const s of this._data?.spools || []) if (s.line) (lines.get(s.line) || lines.set(s.line, []).get(s.line)).push(s);
    const out = new Map();
    for (const list of lines.values()) {
      const s = newest(list), label = [s.brand, s.product || s.material, s.color_name].filter(Boolean).join(" · ");
      if (label && (!out.has(label) || age(s) >= age(out.get(label)))) out.set(label, s);
    }
    return new Map([...out].sort((a, b) => a[0].localeCompare(b[0])));
  }
  async _add() {
    const input = this.shadowRoot.querySelector("#sh-in"), typed = input.value, name = typed.trim();
    input.focus();
    if (!name || this._busy.has("add")) return;
    const want = norm(name), like = [...this._known()].find(([label]) => norm(label) === want);
    this._busy.add("add");
    const qty = this._addQty;
    try {
      if (await this.call("save_shopping_item", {name: like ? like[0] : name, qty, ...(like ? {like: like[1].id} : {})})) {
        if (input.value === typed) input.value = "";
        if (this._addQty === qty) this._addQty = 1;
        this.render();
      }
    } finally { this._busy.delete("add"); }
  }
}

const OWN_STYLE = `
  .sh-wrap{font-size:14px}
  .sh-wrap h2.sh{margin-bottom:10px;min-height:44px;flex-wrap:nowrap}
  .sh-wrap h2.sh>.nm{min-width:0;overflow-wrap:anywhere}
  .sh-wrap h2.sh>.n{order:0;flex:none;white-space:nowrap}
  @container (max-width:360px){.sh-wrap h2.sh{font-size:20px;gap:4px 6px}}
  .sh-add{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 18px}
  .sh-add input{flex:1;min-width:0;height:44px;border-radius:22px;padding:0 16px;font-size:16px}
  .sh-add .sh-step{background:var(--secondary-background-color)}
  .sh-add .sh-acc{margin-left:auto}
  @container (max-width:479px){.sh-add input{flex:1 0 100%}}
  .sh-cols{display:grid;grid-template-columns:minmax(0,1fr);gap:22px;align-items:start}
  @container (min-width:900px){.sh-cols{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:28px}}
  .sh-col{container-type:inline-size;display:flex;flex-direction:column;gap:8px;min-width:0}
  .sh-col h3{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px;margin:0 0 2px;font-size:16px;font-weight:600}
  .sh-col h3 .sh-est{margin-left:auto;font-size:22px;font-weight:300;font-variant-numeric:tabular-nums}
  .sh-col p{margin:0}
  .sh-none{margin:28px auto;max-width:34em;text-align:center;font-size:16px;line-height:1.5;color:var(--secondary-text-color);text-wrap:balance}
  .sh-row{display:grid;grid-template-columns:auto minmax(0,1fr) auto;grid-template-areas:"who who price" "step acts acts";gap:8px 10px;align-items:center;padding:10px;border-radius:14px;background:var(--secondary-background-color)}
  .sh-row.off{grid-template-columns:minmax(0,1fr);grid-template-areas:"who" "acts"}
  .sh-row.off{opacity:.8}
  .sh-who{grid-area:who;display:flex;align-items:center;gap:10px;min-width:0;min-height:48px;padding:0;border:0;border-radius:8px;background:none;color:inherit;font:inherit;text-align:left}
  button.sh-who{cursor:pointer}
  .sh-pic{flex:none;width:48px;display:grid;place-items:center}
  .sh-ph{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:var(--card-background-color);color:var(--secondary-text-color)}
  .sh-name{display:flex;flex-direction:column;gap:2px;min-width:0;overflow-wrap:anywhere;line-height:1.3}
  .sh-name b{font-size:15px;font-weight:500}
  .sh-not{color:var(--error-color,#db4437)}
  .sh-price{grid-area:price;align-self:center;text-align:right;font-size:16px;font-variant-numeric:tabular-nums;white-space:nowrap}
  .sh-step{grid-area:step;justify-self:start;display:flex;align-items:center;border-radius:22px;background:var(--card-background-color)}
  .sh-step button{width:44px;height:44px;display:grid;place-items:center;padding:0;border:0;border-radius:50%;background:none;color:inherit;cursor:pointer}
  .sh-step button[aria-disabled=true]{opacity:.3;cursor:default}
  .sh-step output{min-width:24px;text-align:center;font-size:17px;font-variant-numeric:tabular-nums}
  .sh-acts{grid-area:acts;display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:8px;min-width:0}
  .sh-b{min-height:44px;padding:4px 16px;border:1px solid transparent;border-radius:22px;font:inherit;font-size:14px;font-weight:500;line-height:1.2;color:var(--primary-text-color);cursor:pointer}
  .sh-acc{background:var(--bfo-accent);color:#fff;flex:none}
  .sh-tint{background:color-mix(in srgb,var(--bfo-accent) 18%,var(--card-background-color));border-color:color-mix(in srgb,var(--bfo-accent) 45%,transparent)}
  .sh-line{background:none;border-color:var(--divider-color);font-weight:400}
  .sh-ico{width:40px;height:44px;flex:none;display:grid;place-items:center;padding:0;border:0;border-radius:50%;background:none;color:var(--secondary-text-color);cursor:pointer}
  .sh-ico:hover{background:var(--card-background-color);color:var(--primary-text-color)}
  .sh-link{align-self:flex-start;min-height:44px;padding:0 4px;border:0;border-radius:8px;background:none;color:var(--secondary-text-color);font:inherit;font-size:13px;cursor:pointer}
  .sh-link u{color:var(--primary-text-color);text-underline-offset:3px}
  .sh-wrap button:focus-visible,.sh-wrap input:focus-visible,.sh-row:focus-visible,.sh-col h3:focus-visible{outline:2px solid var(--bfo-accent);outline-offset:2px}
  @container (max-width:299px){
    .sh-row.buy,.sh-row.ord{grid-template-columns:auto minmax(0,1fr);grid-template-areas:"who who" "step price" "acts acts"}
    .sh-row.buy .sh-acts .sh-b,.sh-row.ord .sh-acts .sh-b{flex:1 1 auto}
  }
  @container (min-width:540px){
    .sh-row.buy,.sh-row.ord{grid-template-columns:minmax(0,1fr) auto minmax(72px,auto) auto;grid-template-areas:"who step price acts"}
    .sh-row.off{grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"who acts"}
  }`;

if (!customElements.get(TAG)) customElements.define(TAG, FilamentOrganiserShopping);
