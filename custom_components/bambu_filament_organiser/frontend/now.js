// Printer tab of the side panel, under the printer card: the model or the camera, and the filaments of the print
// same version query as this file, so an update never mixes old and new code
const {FilamentOrganiserCard, STYLE, langKey, esc, num, g0, hex, fmt, reel} =
  await import(new URL("./card.js" + new URL(import.meta.url).search, import.meta.url).href);

const TAG = "bambu-filament-organiser-now";
// the camera of the card's option, else the one of the printer
const CAMERAS = ["camera", "printer_camera", "printer_camera_image"];
const CAM_EVERY = 10000;

const L = {
  en: {model: "Model", camera: "Camera", view: "View", allPrints: "All prints", filaments: "Filaments of this print", of: "{a} of {b}", after: "{g} left on the spool after the print", onSpool: "{g} on the spool now", start: "Start", totalTime: "Total time", time: "Time", filament: "Filament", electricity: "Electricity", total: "Total", live: "Live view", last: "Last print: {n}", noPic: "The camera sends no picture right now.", first: "Your first print will show up here."},
  de: {model: "Modell", camera: "Kamera", view: "Ansicht", allPrints: "Alle Drucke", filaments: "Filamente dieses Drucks", of: "{a} von {b}", after: "nach dem Druck bleiben {g} auf der Spule", onSpool: "noch {g} auf der Spule", start: "Beginn", totalTime: "Gesamtdauer", time: "Dauer", filament: "Filament", electricity: "Strom", total: "Gesamt", live: "Livebild", last: "Letzter Druck: {n}", noPic: "Die Kamera liefert gerade kein Bild.", first: "Hier erscheint dein erster Druck."},
  fr: {model: "Modèle", camera: "Caméra", view: "Affichage", allPrints: "Toutes les impressions", filaments: "Filaments de cette impression", of: "{a} sur {b}", after: "{g} resteront sur la bobine après l’impression", onSpool: "{g} restants sur la bobine", start: "Début", totalTime: "Durée totale", time: "Durée", filament: "Filament", electricity: "Électricité", total: "Total", live: "En direct", last: "Dernière impression : {n}", noPic: "La caméra n’envoie pas d’image pour le moment.", first: "Votre première impression apparaîtra ici."},
  es: {model: "Modelo", camera: "Cámara", view: "Vista", allPrints: "Todas las impresiones", filaments: "Filamentos de esta impresión", of: "{a} de {b}", after: "quedarán {g} en la bobina tras la impresión", onSpool: "quedan {g} en la bobina", start: "Inicio", totalTime: "Duración total", time: "Duración", filament: "Filamento", electricity: "Electricidad", total: "Total", live: "En directo", last: "Última impresión: {n}", noPic: "La cámara no envía ninguna imagen ahora mismo.", first: "Tu primera impresión aparecerá aquí."},
  it: {model: "Modello", camera: "Fotocamera", view: "Vista", allPrints: "Tutte le stampe", filaments: "Filamenti di questa stampa", of: "{a} di {b}", after: "dopo la stampa restano {g} sulla bobina", onSpool: "{g} ancora sulla bobina", start: "Inizio", totalTime: "Durata totale", time: "Durata", filament: "Filamento", electricity: "Elettricità", total: "Totale", live: "Dal vivo", last: "Ultima stampa: {n}", noPic: "Al momento la fotocamera non invia immagini.", first: "La tua prima stampa comparirà qui."},
  pt: {model: "Modelo", camera: "Câmara", view: "Vista", allPrints: "Todas as impressões", filaments: "Filamentos desta impressão", of: "{a} de {b}", after: "ficam {g} na bobina depois da impressão", onSpool: "restam {g} na bobina", start: "Início", totalTime: "Duração total", time: "Duração", filament: "Filamento", electricity: "Eletricidade", total: "Total", live: "Ao vivo", last: "Última impressão: {n}", noPic: "A câmara não está a enviar imagem neste momento.", first: "A sua primeira impressão vai aparecer aqui."},
  "pt-BR": {model: "Modelo", camera: "Câmera", view: "Visualização", allPrints: "Todas as impressões", filaments: "Filamentos desta impressão", of: "{a} de {b}", after: "sobrarão {g} no carretel após a impressão", onSpool: "restam {g} no carretel", start: "Início", totalTime: "Duração total", time: "Duração", filament: "Filamento", electricity: "Energia", total: "Total", live: "Ao vivo", last: "Última impressão: {n}", noPic: "A câmera não está enviando imagem no momento.", first: "Sua primeira impressão vai aparecer aqui."},
  ro: {model: "Model", camera: "Cameră", view: "Vizualizare", allPrints: "Toate printările", filaments: "Filamentele acestei printări", of: "{a} din {b}", after: "după printare rămân {g} pe rolă", onSpool: "mai sunt {g} pe rolă", start: "Început", totalTime: "Durată totală", time: "Durată", filament: "Filament", electricity: "Electricitate", total: "Total", live: "Imagine live", last: "Ultima printare: {n}", noPic: "Camera nu trimite nicio imagine momentan.", first: "Prima ta printare va apărea aici."},
  nl: {model: "Model", camera: "Camera", view: "Weergave", allPrints: "Alle prints", filaments: "Filamenten van deze print", of: "{a} van {b}", after: "na de print blijft {g} op de spoel over", onSpool: "nog {g} op de spoel", start: "Start", totalTime: "Totale duur", time: "Duur", filament: "Filament", electricity: "Stroom", total: "Totaal", live: "Livebeeld", last: "Laatste print: {n}", noPic: "De camera stuurt nu geen beeld.", first: "Je eerste print verschijnt hier."},
  sv: {model: "Modell", camera: "Kamera", view: "Vy", allPrints: "Alla utskrifter", filaments: "Filament för den här utskriften", of: "{a} av {b}", after: "{g} blir kvar på spolen efter utskriften", onSpool: "{g} kvar på spolen", start: "Start", totalTime: "Total tid", time: "Tid", filament: "Filament", electricity: "El", total: "Totalt", live: "Livebild", last: "Senaste utskriften: {n}", noPic: "Kameran skickar ingen bild just nu.", first: "Din första utskrift visas här."},
  da: {model: "Model", camera: "Kamera", view: "Visning", allPrints: "Alle print", filaments: "Filamenter til dette print", of: "{a} af {b}", after: "{g} tilbage på spolen efter printet", onSpool: "{g} tilbage på spolen", start: "Start", totalTime: "Samlet tid", time: "Tid", filament: "Filament", electricity: "Strøm", total: "I alt", live: "Livebillede", last: "Seneste print: {n}", noPic: "Kameraet sender ikke noget billede lige nu.", first: "Dit første print vises her."},
  nb: {model: "Modell", camera: "Kamera", view: "Visning", allPrints: "Alle utskrifter", filaments: "Filamenter i denne utskriften", of: "{a} av {b}", after: "{g} igjen på spolen etter utskriften", onSpool: "{g} igjen på spolen", start: "Start", totalTime: "Total tid", time: "Tid", filament: "Filament", electricity: "Strøm", total: "Totalt", live: "Direktebilde", last: "Siste utskrift: {n}", noPic: "Kameraet sender ikke noe bilde akkurat nå.", first: "Den første utskriften din vises her."},
  fi: {model: "Malli", camera: "Kamera", view: "Näkymä", allPrints: "Kaikki tulosteet", filaments: "Tämän tulosteen filamentit", of: "{a} / {b}", after: "tulostuksen jälkeen kelalle jää {g}", onSpool: "kelalla on vielä {g}", start: "Alku", totalTime: "Kokonaiskesto", time: "Kesto", filament: "Filamentti", electricity: "Sähkö", total: "Yhteensä", live: "Suora kuva", last: "Viimeisin tuloste: {n}", noPic: "Kamera ei juuri nyt lähetä kuvaa.", first: "Ensimmäinen tulosteesi näkyy tässä."},
  is: {model: "Líkan", camera: "Myndavél", view: "Yfirlit", allPrints: "Allar prentanir", filaments: "Þræðir þessarar prentunar", of: "{a} af {b}", after: "{g} verða eftir á spólunni eftir prentun", onSpool: "{g} eftir á spólunni", start: "Upphaf", totalTime: "Heildartími", time: "Tími", filament: "Þráður", electricity: "Rafmagn", total: "Samtals", live: "Bein útsending", last: "Síðasta prentun: {n}", noPic: "Myndavélin sendir enga mynd eins og er.", first: "Fyrsta prentunin þín birtist hér."},
  pl: {model: "Model", camera: "Kamera", view: "Widok", allPrints: "Wszystkie wydruki", filaments: "Filamenty tego wydruku", of: "{a} z {b}", after: "po wydruku na szpuli zostanie {g}", onSpool: "na szpuli jest jeszcze {g}", start: "Początek", totalTime: "Łączny czas", time: "Czas", filament: "Filament", electricity: "Prąd", total: "Razem", live: "Obraz na żywo", last: "Ostatni wydruk: {n}", noPic: "Kamera nie przesyła teraz obrazu.", first: "Tutaj pojawi się Twój pierwszy wydruk."},
  cs: {model: "Model", camera: "Kamera", view: "Zobrazení", allPrints: "Všechny tisky", filaments: "Filamenty tohoto tisku", of: "{a} z {b}", after: "po tisku na cívce zbude {g}", onSpool: "na cívce je ještě {g}", start: "Začátek", totalTime: "Celková doba", time: "Doba", filament: "Filament", electricity: "Elektřina", total: "Celkem", live: "Živý obraz", last: "Poslední tisk: {n}", noPic: "Kamera teď neposílá žádný obraz.", first: "Tady se objeví tvůj první tisk."},
  sk: {model: "Model", camera: "Kamera", view: "Zobrazenie", allPrints: "Všetky tlače", filaments: "Filamenty tejto tlače", of: "{a} z {b}", after: "po tlači v cievke ostane {g}", onSpool: "v cievke je ešte {g}", start: "Začiatok", totalTime: "Trvanie spolu", time: "Trvanie", filament: "Filament", electricity: "Elektrina", total: "Spolu", live: "Živý obraz", last: "Posledná tlač: {n}", noPic: "Kamera teraz neposiela žiadny obraz.", first: "Tu sa objaví tvoja prvá tlač."},
  ru: {model: "Модель", camera: "Камера", view: "Вид", allPrints: "Все печати", filaments: "Филаменты этой печати", of: "{a} из {b}", after: "после печати на катушке останется {g}", onSpool: "на катушке ещё {g}", start: "Начало", totalTime: "Общее время", time: "Время", filament: "Филамент", electricity: "Электричество", total: "Итого", live: "Прямой эфир", last: "Последняя печать: {n}", noPic: "Камера сейчас не передаёт изображение.", first: "Здесь появится ваша первая печать."},
  zh: {model: "模型", camera: "摄像头", view: "视图", allPrints: "全部打印", filaments: "本次打印的耗材", of: "{a} / {b}", after: "打印后料盘剩余 {g}", onSpool: "料盘现有 {g}", start: "开始时间", totalTime: "总时长", time: "时长", filament: "耗材", electricity: "电费", total: "合计", live: "实时画面", last: "上次打印：{n}", noPic: "摄像头暂时没有传回画面。", first: "你的第一次打印会显示在这里。"},
  ja: {model: "モデル", camera: "カメラ", view: "表示", allPrints: "すべての印刷", filaments: "この印刷のフィラメント", of: "{b} 中 {a}", after: "印刷後のスプール残量 {g}", onSpool: "スプール残量 {g}", start: "開始", totalTime: "合計時間", time: "時間", filament: "フィラメント", electricity: "電気代", total: "合計", live: "ライブ映像", last: "前回の印刷：{n}", noPic: "現在カメラから映像が届いていません。", first: "最初の印刷がここに表示されます。"},
  uk: {model: "Модель", camera: "Камера", view: "Вигляд", allPrints: "Усі друки", filaments: "Філаменти цього друку", of: "{a} з {b}", after: "після друку на котушці залишиться {g}", onSpool: "на котушці ще {g}", start: "Початок", totalTime: "Загальний час", time: "Час", filament: "Філамент", electricity: "Електрика", total: "Разом", live: "Пряма трансляція", last: "Останній друк: {n}", noPic: "Камера зараз не передає зображення.", first: "Тут з’явиться ваш перший друк."},
  hu: {model: "Modell", camera: "Kamera", view: "Nézet", allPrints: "Összes nyomtatás", filaments: "A nyomtatás filamentjei", of: "{a} / {b}", after: "nyomtatás után {g} marad az orsón", onSpool: "még {g} van az orsón", start: "Kezdés", totalTime: "Teljes időtartam", time: "Időtartam", filament: "Filament", electricity: "Áram", total: "Összesen", live: "Élőkép", last: "Utolsó nyomtatás: {n}", noPic: "A kamera most nem küld képet.", first: "Itt jelenik meg az első nyomtatásod."},
  ko: {model: "모델", camera: "카메라", view: "보기", allPrints: "모든 출력", filaments: "이번 출력의 필라멘트", of: "{b} 중 {a}", after: "출력 후 스풀에 {g} 남음", onSpool: "현재 스풀에 {g} 있음", start: "시작", totalTime: "총 시간", time: "소요 시간", filament: "필라멘트", electricity: "전기", total: "합계", live: "실시간 보기", last: "마지막 출력: {n}", noPic: "지금은 카메라에서 화면을 보내지 않습니다.", first: "첫 출력이 여기에 표시됩니다."},
  "zh-Hant": {model: "模型", camera: "攝影機", view: "檢視", allPrints: "所有列印", filaments: "本次列印的線材", of: "{a} / {b}", after: "列印後料盤剩餘 {g}", onSpool: "料盤目前有 {g}", start: "開始時間", totalTime: "總時間", time: "時間", filament: "線材", electricity: "電費", total: "合計", live: "即時畫面", last: "上次列印：{n}", noPic: "攝影機目前沒有傳回畫面。", first: "你的第一次列印會顯示在這裡。"},
  tr: {model: "Model", camera: "Kamera", view: "Görünüm", allPrints: "Tüm baskılar", filaments: "Bu baskının filamentleri", of: "{a} / {b}", after: "baskıdan sonra makarada {g} kalacak", onSpool: "makarada {g} var", start: "Başlangıç", totalTime: "Toplam süre", time: "Süre", filament: "Filament", electricity: "Elektrik", total: "Toplam", live: "Canlı görüntü", last: "Son baskı: {n}", noPic: "Kamera şu anda görüntü göndermiyor.", first: "İlk baskınız burada görünecek."},
  hr: {model: "Model", camera: "Kamera", view: "Prikaz", allPrints: "Svi ispisi", filaments: "Filamenti ovog ispisa", of: "{a} od {b}", after: "nakon ispisa na kolutu ostaje {g}", onSpool: "na kolutu je još {g}", start: "Početak", totalTime: "Ukupno trajanje", time: "Trajanje", filament: "Filament", electricity: "Struja", total: "Ukupno", live: "Slika uživo", last: "Zadnji ispis: {n}", noPic: "Kamera trenutačno ne šalje sliku.", first: "Ovdje će se pojaviti vaš prvi ispis."},
  sl: {model: "Model", camera: "Kamera", view: "Pogled", allPrints: "Vsi tiski", filaments: "Filamenti tega tiska", of: "{a} od {b}", after: "po tisku na kolutu ostane {g}", onSpool: "na kolutu je še {g}", start: "Začetek", totalTime: "Skupni čas", time: "Trajanje", filament: "Filament", electricity: "Elektrika", total: "Skupaj", live: "Slika v živo", last: "Zadnji tisk: {n}", noPic: "Kamera trenutno ne pošilja slike.", first: "Tukaj se bo prikazal vaš prvi tisk."},
  sr: {model: "Модел", camera: "Камера", view: "Приказ", allPrints: "Све штампе", filaments: "Филаменти ове штампе", of: "{a} од {b}", after: "после штампе на калему остаје {g}", onSpool: "на калему је још {g}", start: "Почетак", totalTime: "Укупно трајање", time: "Трајање", filament: "Филамент", electricity: "Струја", total: "Укупно", live: "Слика уживо", last: "Последња штампа: {n}", noPic: "Камера тренутно не шаље слику.", first: "Овде ће се појавити ваша прва штампа."},
  "sr-Latn": {model: "Model", camera: "Kamera", view: "Prikaz", allPrints: "Sve štampe", filaments: "Filamenti ove štampe", of: "{a} od {b}", after: "posle štampe na kalemu ostaje {g}", onSpool: "na kalemu je još {g}", start: "Početak", totalTime: "Ukupno trajanje", time: "Trajanje", filament: "Filament", electricity: "Struja", total: "Ukupno", live: "Slika uživo", last: "Poslednja štampa: {n}", noPic: "Kamera trenutno ne šalje sliku.", first: "Ovde će se pojaviti vaša prva štampa."},
  bg: {model: "Модел", camera: "Камера", view: "Изглед", allPrints: "Всички разпечатки", filaments: "Филаменти за този печат", of: "{a} от {b}", after: "след печата на макарата остават {g}", onSpool: "на макарата има още {g}", start: "Начало", totalTime: "Общо време", time: "Време", filament: "Филамент", electricity: "Ток", total: "Общо", live: "На живо", last: "Последен печат: {n}", noPic: "Камерата не изпраща изображение в момента.", first: "Тук ще се появи първата ви разпечатка."},
  el: {model: "Μοντέλο", camera: "Κάμερα", view: "Προβολή", allPrints: "Όλες οι εκτυπώσεις", filaments: "Νήματα αυτής της εκτύπωσης", of: "{a} από {b}", after: "μετά την εκτύπωση μένουν {g} στο καρούλι", onSpool: "{g} ακόμη στο καρούλι", start: "Έναρξη", totalTime: "Συνολική διάρκεια", time: "Διάρκεια", filament: "Νήμα", electricity: "Ρεύμα", total: "Σύνολο", live: "Ζωντανή εικόνα", last: "Τελευταία εκτύπωση: {n}", noPic: "Η κάμερα δεν στέλνει εικόνα αυτή τη στιγμή.", first: "Η πρώτη σας εκτύπωση θα εμφανιστεί εδώ."},
  lt: {model: "Modelis", camera: "Kamera", view: "Rodinys", allPrints: "Visi spaudiniai", filaments: "Šio spausdinimo gijos", of: "{a} iš {b}", after: "po spausdinimo ritėje liks {g}", onSpool: "ritėje dar yra {g}", start: "Pradžia", totalTime: "Bendra trukmė", time: "Trukmė", filament: "Gija", electricity: "Elektra", total: "Iš viso", live: "Tiesioginis vaizdas", last: "Paskutinis spaudinys: {n}", noPic: "Kamera šiuo metu nesiunčia vaizdo.", first: "Čia atsiras jūsų pirmasis spaudinys."},
  lv: {model: "Modelis", camera: "Kamera", view: "Skats", allPrints: "Visas izdrukas", filaments: "Šīs drukas pavedieni", of: "{a} no {b}", after: "pēc drukas spolē paliks {g}", onSpool: "spolē vēl ir {g}", start: "Sākums", totalTime: "Kopējais ilgums", time: "Ilgums", filament: "Pavediens", electricity: "Elektrība", total: "Kopā", live: "Tiešraide", last: "Pēdējā izdruka: {n}", noPic: "Kamera pašlaik nesūta attēlu.", first: "Šeit parādīsies jūsu pirmā izdruka."},
  et: {model: "Mudel", camera: "Kaamera", view: "Vaade", allPrints: "Kõik prindid", filaments: "Selle prindi filamendid", of: "{a} / {b}", after: "pärast printimist jääb poolile {g}", onSpool: "poolil on veel {g}", start: "Algus", totalTime: "Kogukestus", time: "Kestus", filament: "Filament", electricity: "Elekter", total: "Kokku", live: "Otsepilt", last: "Viimane print: {n}", noPic: "Kaamera ei saada praegu pilti.", first: "Siia ilmub sinu esimene print."},
  ca: {model: "Model", camera: "Càmera", view: "Vista", allPrints: "Totes les impressions", filaments: "Filaments d’aquesta impressió", of: "{a} de {b}", after: "quedaran {g} a la bobina després d’imprimir", onSpool: "queden {g} a la bobina", start: "Inici", totalTime: "Durada total", time: "Durada", filament: "Filament", electricity: "Electricitat", total: "Total", live: "En directe", last: "Darrera impressió: {n}", noPic: "La càmera ara mateix no envia cap imatge.", first: "La teva primera impressió apareixerà aquí."},
  vi: {model: "Mô hình", camera: "Camera", view: "Chế độ xem", allPrints: "Tất cả bản in", filaments: "Sợi nhựa của bản in này", of: "{a} / {b}", after: "sau khi in, cuộn còn {g}", onSpool: "trên cuộn còn {g}", start: "Bắt đầu", totalTime: "Tổng thời gian", time: "Thời gian", filament: "Sợi nhựa", electricity: "Điện", total: "Tổng cộng", live: "Xem trực tiếp", last: "Bản in gần nhất: {n}", noPic: "Camera hiện không gửi hình ảnh.", first: "Bản in đầu tiên của bạn sẽ hiện ở đây."},
  id: {model: "Model", camera: "Kamera", view: "Tampilan", allPrints: "Semua cetakan", filaments: "Filamen cetakan ini", of: "{a} dari {b}", after: "sisa {g} di gulungan setelah mencetak", onSpool: "masih ada {g} di gulungan", start: "Mulai", totalTime: "Total waktu", time: "Durasi", filament: "Filamen", electricity: "Listrik", total: "Total", live: "Tayangan langsung", last: "Cetakan terakhir: {n}", noPic: "Kamera sedang tidak mengirim gambar.", first: "Cetakan pertama Anda akan muncul di sini."},
  th: {model: "โมเดล", camera: "กล้อง", view: "มุมมอง", allPrints: "งานพิมพ์ทั้งหมด", filaments: "เส้นพลาสติกของงานพิมพ์นี้", of: "{a} จาก {b}", after: "หลังพิมพ์จะเหลือ {g} บนม้วน", onSpool: "บนม้วนยังมี {g}", start: "เริ่ม", totalTime: "เวลารวม", time: "ระยะเวลา", filament: "เส้นพลาสติก", electricity: "ค่าไฟ", total: "รวม", live: "ภาพสด", last: "งานพิมพ์ล่าสุด: {n}", noPic: "ขณะนี้กล้องไม่ส่งภาพ", first: "งานพิมพ์แรกของคุณจะแสดงที่นี่"}
};
const textsOf = lang => ({...L.en, ...L[langKey(L, lang)]});
const nb = s => String(s).replace(/ /g, "\u00a0");   // a number stays with its unit

class FilamentOrganiserNow extends FilamentOrganiserCard {
  constructor() {
    super();
    this._choice = (() => { try { return localStorage.getItem("bfo-now") === "camera" ? "camera" : "model"; } catch (e) { return "model"; } })();
    this._camT = 0;
    this._onSeen = () => this.render();
  }
  static getStubConfig() { return {}; }
  setConfig(config) {
    this._config = {...(config || {})};
    this._sections = ["printer", "ams"];   // the states of both are followed
    this._scheme = this._wantScheme();
    this._paintScheme();
    const want = this._wantPrinter();
    if (want !== this._printer) { this._printer = want; this._resubscribe(); }
    this.render();
  }
  getCardSize() { return 6; }
  _wantClassic() { return false; }
  get _lookFixed() { return true; }
  _pswHtml() { return ""; }   // the printer is picked in the card above
  _fxListen() {}   // no spool effect
  _observeLayout() {}   // the layout follows the width by itself
  set hass(hass) {
    const lang = this._hass?.language;
    super.hass = hass;
    if (lang && lang !== hass.language) this.render();
  }
  _renderLive() { this.render(); }
  get tx() { return textsOf(this._hass?.language); }
  connectedCallback() {
    super.connectedCallback();
    document.addEventListener("visibilitychange", this._onSeen);
    this.render();
  }
  // out of the page (another tab): no timer, no picture; all of it is loaded again when it comes back
  disconnectedCallback() {
    document.removeEventListener("visibilitychange", this._onSeen);
    this._armCam(false);
    super.disconnectedCallback();
    this._forget();
  }
  _resubscribe() {
    this._dropPics(); this._dropCam(); this._older = null;
    this._forget();
    super._resubscribe();
  }
  _forget() {
    this._dropCover();
    for (const el of this.shadowRoot.querySelectorAll("[data-p]")) { el.innerHTML = ""; el._html = undefined; }
  }
  _dropCover() { if (this._cov?.img) URL.revokeObjectURL(this._cov.img.url); this._cov = null; }

  // ------------------------------------------------ camera: a still every 10 s while it is looked at
  _camRole() {
    return CAMERAS.find(role => { const s = this.st(role); return s?.attributes?.entity_picture && !["unknown", "unavailable"].includes(s.state); }) || "";
  }
  get _camEvery() { return CAM_EVERY; }
  get _camSize() { return [1280, 720]; }
  _camFailed(c) { c.failed = true; this.render(); }
  // the base asks only when redrawn, and a quiet printer redraws nothing: one timer for the next picture
  _armCam(on) {
    clearTimeout(this._camT); this._camT = 0;
    if (!on || !this.isConnected || document.visibilityState !== "visible") return;
    const c = this._cam;
    const wait = !c || c.busy ? CAM_EVERY : !this._camSeen() ? 3000 : Math.max(500, c.at + CAM_EVERY + 50 - Date.now());
    this._camT = setTimeout(() => this.render(), wait);
  }

  // ------------------------------------------------ render
  render() {
    if (!this._config || !this.isConnected) return;
    if (this._dlg) { this._armCam(false); this._dlgRender?.(); return; }
    const r = this.shadowRoot;
    if (!r.querySelector(".nw-wrap")) r.innerHTML = `<style>${STYLE}${OWN_STYLE}</style><ha-card><div class="nw-wrap"><div data-p="head"></div>
      <div class="nw-cols"><div data-p="view"></div><div data-p="info"></div></div></div></ha-card><dialog id="dlg"></dialog>`;
    this._keepScroll(() => this._draw());
  }
  // a part is replaced only when its html changed, so pictures do not flicker and the focus stays
  _part(name, html) {
    const el = this.shadowRoot.querySelector(`[data-p="${name}"]`);
    if (el._html === html) return el;
    const a = this.shadowRoot.activeElement, key = a && el.contains(a) ? a.dataset.k : "";
    el.innerHTML = html; el._html = html;
    this.bind(el);
    if (key) el.querySelector(`[data-k="${CSS.escape(key)}"]`)?.focus({preventScroll: true});
    return el;
  }
  _draw() {
    const d = this._data, tx = this.tx, err = this._err ? `<div class="err" role="alert">${esc(this._err)}</div>` : "";
    if (!d) {
      this._armCam(false);
      this._part("head", `${err}<div class="muted">…</div>`); this._part("view", ""); this._part("info", "");
      return;
    }
    const job = this._job(), usable = !!this._camRole(), view = usable ? this._choice : "model";
    const seg = usable ? `<div class="nw-seg" role="radiogroup" aria-label="${esc(tx.view)}">${["model", "camera"].map(v =>
      `<button type="button" role="radio" aria-checked="${v === view}" tabindex="${v === view ? 0 : -1}" data-view="${v}" data-k="view-${v}">${esc(tx[v])}</button>`).join("")}</div>` : "";
    this._part("head", `${err}<div class="nw-head">${seg}<span class="nw-sp"></span><button type="button" class="nw-all" data-all="1" data-k="all">${esc(tx.allPrints)}</button></div>`);
    const last = job.running ? null : (d.prints || []).find(p => !p.reverted);
    // only the picture this view can show is kept
    const pic = last?.pic ? `${d.entry_id}/${last.id}` : "";
    for (const [k, c] of this._pics) if (k !== pic) { if (c.url) URL.revokeObjectURL(c.url); this._pics.delete(k); }
    if (!usable) this._dropCam();
    if (view === "camera") this._drawCam(); else this._drawModel(job, last, pic);
    this._part("info", job.running ? this._printing(job) : this._last(last));
    this._armCam(view === "camera");
  }
  _drawCam() {
    this._camera();
    const c = this._cam, tx = this.tx, got = c?.img;
    this._part("view", `<button type="button" class="nw-view nw-cam" data-camera="1" data-k="cam" aria-label="${esc(got ? `${tx.live}, ${c.t}` : tx.live)}">
      ${!got && c?.failed ? `<span class="nw-nopic">${esc(tx.noPic)}</span>` : ""}${got ? `<span class="nw-time">${esc(c.t)}</span>` : ""}<span class="nw-live">${esc(tx.live)}</span></button>`);
  }
  _drawModel(job, last, pic) {
    const d = this._data;
    let p = 100, color = "#8c8c8c", cover = false, html;
    if (job.running) {
      const at = job.active[0] ?? job.used[0], slot = d.slots?.[at] || {}, sp = this.spool(slot.spool_id);
      color = sp ? hex(sp.color) : !slot.tray?.empty && slot.tray?.color ? hex(slot.tray.color) : "var(--bfo-accent)";
      p = job.p; cover = true;
    } else if (last) {
      const main = [...(last.parts || [])].sort((a, b) => b.grams - a.grams)[0], sp = main && this.spool(main.spool_id);
      if (sp || main?.color) color = hex(sp ? sp.color : main.color);
      if (last.state && last.state !== "finish" && last.factor < 1) p = Math.max(0, 100 * last.factor);
      // without a stored picture: the one the printer still shows, when it is of this print
      cover = !pic && !!last.name && this.st("subtask_name")?.state === last.name;
    }
    if (!cover) this._dropCover();
    if (pic) {
      const cube = this._model(100, true);
      html = cube.replace('class="obj"', `class="obj nw-pic" data-pic="${esc(pic)}" data-alt="${esc(last.name || "")}"`);
    } else html = this._model(100, !cover);
    const box = this._part("view", `<div class="nw-view">${html}</div>`).firstElementChild;
    box.style.setProperty("--f", color);
    box.classList.toggle("nw-full", p >= 100);
    box.querySelector(".obj").style.setProperty("--y", `${(100 - p).toFixed(1)}%`);
    const m = box.querySelector(".mdl");
    if (job.running || last) m.setAttribute("aria-label", fmt(this.t.modelPic, {p: Math.round(p)}));
    else { m.removeAttribute("role"); m.removeAttribute("aria-label"); m.setAttribute("aria-hidden", "true"); }
  }
  // the stored picture of a print takes the cube's place, as ghost and filled part
  _showPic(el, url) {
    if (!el.classList.contains("nw-pic")) return super._showPic(el, url);
    if (el.querySelector("img")) return;
    const ghost = new Image(), done = new Image();
    ghost.className = "ghost"; done.className = "done"; ghost.alt = done.alt = "";
    ghost.onload = () => {
      if (!ghost.naturalHeight) return;
      el.style.setProperty("--ar", (ghost.naturalWidth / ghost.naturalHeight).toFixed(4));
      el.querySelectorAll("svg").forEach(x => x.remove());
      el.prepend(ghost, done);
    };
    ghost.src = done.src = url;
  }

  // one filament of the print
  _row({sp, ams, color, name, qty = "", bar = null, note, bad = false, key, extra = ""}) {
    const pic = sp || ams ? reel(sp, 58, {face: true, finish: sp?.finish, ams, g: sp?.g}) : `<i class="nw-dot" style="background:${color ? hex(color) : "transparent"}"></i>`;
    return `<li class="nw-row"><span class="nw-reel">${pic}</span>
      <span class="nw-nm">${sp ? `<button type="button" data-open="${esc(sp.id)}" data-k="${esc(key)}">${esc(name)}</button>` : esc(name)}</span><span class="nw-q">${qty}</span>
      ${bar == null ? "" : `<span class="nw-bar" aria-hidden="true"><i style="width:${Math.round(bar)}%;background:${hex(color)}"></i></span>`}
      ${note || extra ? `<span class="nw-note${bad ? " bad" : ""}">${esc(note || "")}${extra}</span>` : ""}</li>`;
  }
  _facts(list) {
    const rows = list.filter(x => x[1]).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(nb(v))}</dd></div>`).join("");
    return rows ? `<dl class="nw-facts">${rows}</dl>` : "";
  }
  _when(ts, date) {
    const x = new Date(ts * 1000), lang = this._hass?.language, time = {hour: "2-digit", minute: "2-digit"};
    return !date && x.toDateString() === new Date().toDateString() ? x.toLocaleTimeString(lang, time) : x.toLocaleString(lang, {day: "numeric", month: "numeric", ...time});
  }
  _money(v) { return v == null ? "" : this.money(v); }
  _printing(job) {
    const d = this._data, t = this.t, tx = this.tx;
    const rows = job.used.map(sl => {
      const slot = d.slots?.[sl] || {}, sp = this.spool(slot.spool_id), tray = slot.tray || {};
      const need = job.need(sl), done = need * job.p / 100;
      // live grams: the inventory is reduced only when the print ends
      const rem = sp ? job.grams(sl, sp) : null, still = job.still(sl), bad = !!sp && rem < still;
      const state = !sp || !need ? "" : bad ? fmt(t.notEnough, {g: Math.ceil(still - rem)}) : fmt(tx.after, {g: nb(g0(Math.max(0, rem - still)))});
      const qty = need ? esc(tx.of).replace("{a}", `<b>${esc(nb(g0(done)))}</b>`).replace("{b}", esc(nb(g0(need)))) : "–";
      return this._row({sp: sp && {...sp, g: rem}, ams: tray.empty ? null : tray.color, color: sp ? sp.color : tray.color, key: `open:${sl}`,
        name: sp ? this.name(sp) : tray.empty ? t.empty : tray.type || "–", qty, bar: need ? Math.min(100, job.p) : null,
        note: [this.slotName(sl), state].filter(Boolean).join(" · "), bad, extra: bad ? this.subSpoolHtml(d.subs?.[sl]) : ""});
    }).join("");
    const started = num(d.job?.started), end = Date.parse(this.st("end_time")?.state) / 1000, took = end - started;
    return `<h3>${esc(tx.filaments)}</h3>${rows ? `<ul class="nw-rows">${rows}</ul>` : ""}${this._facts([
      [tx.start, started ? this._when(started) : ""],
      [tx.totalTime, started && took > 0 && took < 30 * 86400 ? this._hm(took / 60) : ""],
      [tx.filament, this._money(d.job_cost?.material)],
      [tx.electricity, this._money(d.job_cost?.energy)]])}`;
  }
  _last(p) {
    const t = this.t, tx = this.tx;
    if (!p) return `<p class="nw-first">${esc(tx.first)}</p>`;
    const parts = [...(p.parts || [])];
    const loose = (p.unassigned_g || 0) - parts.filter(x => !x.spool_id).reduce((a, x) => a + x.grams, 0);
    if (loose >= 0.05) parts.push({spool_id: null, slot: "", grams: loose});
    const rows = parts.map((x, i) => {
      const sp = x.spool_id ? this.spool(x.spool_id) : null, slot = x.slot ? this.slotName(x.slot) : "";
      const gone = x.spool_id && !sp;
      return this._row({sp, color: sp ? sp.color : x.color, key: `open:${i}`, qty: `<b>${esc(nb(g0(x.grams)))}</b>`,
        name: sp ? this.name(sp) : gone ? [x.color_name, x.material, x.brand].filter(Boolean).join(" ") || x.code || "—" : slot || t.unassigned,
        note: [sp || gone ? slot : "", sp ? fmt(tx.onSpool, {g: nb(g0(sp.remaining_g))}) : ""].filter(Boolean).join(" · "),
        extra: x.spool_id ? "" : `<button type="button" class="nw-chip" data-pedit="${esc(p.id)}" data-k="nosp:${i}">${esc(fmt(t.noSpoolG, {g: this._n(x.grams, 1)}))}</button>`});
    }).join("");
    const sub = [this.stateName(p.state || "finish"), p.factor < 1 ? nb(`${Math.round(p.factor * 100)} %`) : "", p.ended ? this._when(p.ended, true) : ""].filter(Boolean).join(" · ");
    const title = fmt(tx.last, {n: p.name || "—"});
    const took = p.started && p.ended > p.started ? this._hm((p.ended - p.started) / 60) : "";
    return `<h3 class="nw-last" title="${esc(title)}">${esc(title)}</h3><div class="nw-sub">${esc(sub)}
      ${p.missing ? `<button type="button" class="nw-chip" data-pedit="${esc(p.id)}" data-k="missing">${esc(t.grams_missing)}</button>` : ""}</div>
      ${rows ? `<ul class="nw-rows">${rows}</ul>` : ""}${this._facts([
        [tx.time, took],
        [tx.filament, p.missing ? "" : this._money(p.cost?.material)],   // no grams, no cost of them
        [tx.electricity, this._money(p.cost?.energy)],
        [tx.total, p.missing ? "" : this._money(p.cost?.total)]])}
      <div class="nw-acts"><button type="button" data-pedit="${esc(p.id)}" data-k="edit">${esc(t.edit)}</button><button type="button" data-gallery="1" data-k="gallery">${esc(t.gallery)}</button></div>`;
  }

  // ------------------------------------------------ actions
  bind(r = this.shadowRoot) {
    super.bind(r);
    r.querySelectorAll("[data-all]").forEach(el => el.onclick = () => this.openSection("history"));
    r.querySelectorAll("[data-view]").forEach(el => {
      el.onclick = () => this._choose(el.dataset.view);
      el.onkeydown = e => {
        if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key) || e.altKey || e.ctrlKey || e.metaKey) return;
        e.preventDefault();
        this._choose(el.dataset.view === "model" ? "camera" : "model");
      };
    });
  }
  _choose(view) {
    this._choice = view;
    try { localStorage.setItem("bfo-now", view); } catch (e) { /* private mode */ }
    this.render();
    this.shadowRoot.querySelector(`[data-view="${view}"]`)?.focus({preventScroll: true});
  }
}

const OWN_STYLE = `
  .nw-wrap{font-size:14px;--sf:color-mix(in srgb,var(--primary-text-color) 5%,transparent);--soft:color-mix(in srgb,var(--primary-text-color) 72%,transparent)}
  .nw-wrap button{font:inherit;color:inherit;cursor:pointer}
  .nw-wrap button:focus-visible{outline:2px solid var(--bfo-accent);outline-offset:2px}
  .nw-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin-bottom:14px}.nw-sp{flex:1}
  .nw-seg{display:inline-flex;max-width:100%;padding:3px;border-radius:99px;background:var(--sf)}
  .nw-wrap .nw-seg button{min-height:40px;min-width:0;padding:4px 18px;border:0;border-radius:99px;background:none;font-size:15px;font-weight:500;color:var(--soft);overflow-wrap:anywhere}
  .nw-wrap .nw-seg button[aria-checked=true]{background:var(--card-background-color,#fff);color:var(--primary-text-color);box-shadow:0 1px 3px rgba(0,0,0,.18),inset 0 0 0 1px color-mix(in srgb,var(--primary-text-color) 14%,transparent)}
  :host([scheme=bambu]) .nw-wrap .nw-seg button[aria-checked=true]{background:color-mix(in srgb,var(--primary-text-color) 16%,var(--card-background-color))}
  .nw-wrap .nw-all{min-height:40px;margin-left:auto;padding:4px 0;border:0;background:none;font-weight:500;color:var(--soft);text-align:right;text-decoration:underline;text-underline-offset:3px;text-decoration-color:color-mix(in srgb,currentColor 40%,transparent)}
  .nw-cols{display:grid;grid-template-columns:minmax(0,1fr);gap:20px;align-items:center}
  .nw-cols>div{min-width:0}
  .nw-view{position:relative;display:flex;align-items:center;justify-content:center;width:100%;height:300px;border-radius:20px;overflow:hidden;background:var(--sf)}
  .nw-view::before{content:"";position:absolute;inset:-10%;background:radial-gradient(closest-side,color-mix(in srgb,var(--f) 24%,transparent) 15%,transparent)}
  .nw-view .mdl{width:100%;height:100%;align-items:center;--mh:250px}
  .nw-view .glow,.nw-view.nw-full .edge{display:none}
  .nw-view .obj{width:min(80%,calc(var(--mh) * var(--ar)))}
  /* a black filament's edge line must not look like a bar across the model */
  .nw-view .obj .edge{background:color-mix(in srgb,var(--f) 65%,#999);box-shadow:0 0 8px 2px color-mix(in srgb,var(--f) 65%,#999)}
  .nw-wrap .nw-cam{height:auto;aspect-ratio:16/9;padding:0;border:0;background:#111;color:#fff}
  .nw-cam::before{display:none}
  .nw-cam img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
  .nw-nopic{padding:0 20px 36px;font-size:14px;line-height:1.4;color:#d8d8d8;text-align:center}
  .nw-time{position:absolute;left:14px;bottom:18px;padding:5px 11px;border-radius:99px;background:rgba(0,0,0,.65);color:#fff;font-size:13px;font-variant-numeric:tabular-nums}
  .nw-live{position:absolute;right:14px;bottom:14px;display:flex;align-items:center;min-height:40px;max-width:calc(100% - 110px);padding:2px 16px;border-radius:99px;background:#fff;color:#1a1a1a;font-weight:500;font-size:14px;line-height:1.15}
  .nw-wrap h3{margin:0 0 8px;font-size:16px;font-weight:600;overflow-wrap:anywhere}
  .nw-wrap h3.nw-last{margin-bottom:2px;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
  .nw-sub{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;margin-bottom:10px;color:var(--soft)}
  .nw-rows{list-style:none;margin:0;padding:0}
  .nw-row{position:relative;display:grid;grid-template-columns:58px minmax(0,1fr) minmax(0,auto);column-gap:14px;align-content:center;align-items:center;min-height:56px;padding:12px 0;border-top:1px solid var(--divider-color)}
  .nw-reel{grid-row:1/span 3;display:grid;place-items:center}
  .nw-dot{width:26px;height:26px;border-radius:50%;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--primary-text-color) 35%,transparent)}
  .nw-nm{font-size:16px;font-weight:500;overflow-wrap:anywhere}
  .nw-wrap .nw-nm button{padding:0;border:0;background:none;font-weight:inherit;text-align:left;overflow-wrap:anywhere}
  .nw-nm button::after{content:"";position:absolute;inset:0}
  .nw-q{justify-self:end;text-align:right;font-size:14px;color:var(--soft);font-variant-numeric:tabular-nums}
  .nw-q b{font-size:16px;font-weight:400;color:var(--primary-text-color);white-space:nowrap}
  .nw-bar{grid-column:2/4;height:6px;margin:6px 0 4px;border-radius:6px;background:color-mix(in srgb,var(--primary-text-color) 11%,transparent);overflow:hidden}
  .nw-bar i{display:block;height:100%;border-radius:6px;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--primary-text-color) 35%,transparent)}
  .nw-note{grid-column:2/4;color:var(--soft);overflow-wrap:anywhere}
  .nw-note.bad{color:color-mix(in srgb,var(--error-color,#db4437) 70%,var(--primary-text-color));font-weight:500}
  .nw-note .subsp,.nw-note .nw-chip{position:relative;z-index:1;margin-top:6px;font-weight:400}
  .nw-wrap .nw-chip{display:flex;align-items:center;min-height:40px;padding:4px 14px;border:0;border-radius:99px;background:color-mix(in srgb,#f5a524 22%,transparent);text-align:left}
  .nw-facts{display:flex;flex-wrap:wrap;gap:10px 34px;margin:4px 0 0;padding-top:16px;border-top:1px solid var(--divider-color)}
  .nw-facts div{display:grid;gap:2px;min-width:0}
  .nw-facts dt{font-size:13px;color:var(--soft);overflow-wrap:anywhere}
  .nw-facts dd{margin:0;font-size:16px;font-weight:500;font-variant-numeric:tabular-nums}
  .nw-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:18px}
  .nw-wrap .nw-acts button{min-height:42px;padding:4px 18px;border:0;border-radius:99px;background:var(--sf);font-weight:500}
  .nw-first{margin:12px 0;font-size:16px;line-height:1.5;text-align:center;color:var(--soft);text-wrap:balance}
  @container (min-width:760px){
    .nw-cols{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 44px}
    .nw-view{height:400px}
    .nw-view .mdl{--mh:340px}
  }`;

if (!customElements.get(TAG)) customElements.define(TAG, FilamentOrganiserNow);
