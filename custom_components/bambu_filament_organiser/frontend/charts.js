// The Charts tab of the sidebar panel: the statistics of card.js (openStats) as a page of its own.
// The version query keeps one instance of card.js.
const {FilamentOrganiserCard, STYLE, langKey, esc, num, g0, fmt, pad2, dKey, dParse, mondayOf, icon} =
  await import(new URL("./card.js" + new URL(import.meta.url).search, import.meta.url).href);

const TAG = "bambu-filament-organiser-charts";
const L = {
  en: {chartsT: "Charts", chCosts: "Costs", chColour: "Filament by colour", chOther: "Other", chFinished: "Finished", chPeriod: "Period", chBreakdown: "Breakdown"},
  sk: {chartsT: "Grafy", chCosts: "Náklady", chColour: "Filament podľa farby", chOther: "Ostatné", chFinished: "Dokončené", chPeriod: "Obdobie", chBreakdown: "Rozpis"},
  cs: {chartsT: "Grafy", chCosts: "Náklady", chColour: "Filament podle barvy", chOther: "Ostatní", chFinished: "Dokončeno", chPeriod: "Období", chBreakdown: "Rozpis"},
  de: {chartsT: "Diagramme", chCosts: "Kosten", chColour: "Filament nach Farbe", chOther: "Sonstige", chFinished: "Fertig", chPeriod: "Zeitraum", chBreakdown: "Aufschlüsselung"},
  fr: {chartsT: "Graphiques", chCosts: "Coûts", chColour: "Filament par couleur", chOther: "Autres", chFinished: "Terminées", chPeriod: "Période", chBreakdown: "Répartition"},
  pl: {chartsT: "Wykresy", chCosts: "Koszty", chColour: "Filament według koloru", chOther: "Inne", chFinished: "Ukończone", chPeriod: "Okres", chBreakdown: "Podział"},
  ru: {chartsT: "Графики", chCosts: "Затраты", chColour: "Филамент по цветам", chOther: "Прочие", chFinished: "Завершено", chPeriod: "Период", chBreakdown: "Разбивка"},
  es: {chartsT: "Gráficos", chCosts: "Costes", chColour: "Filamento por color", chOther: "Otros", chFinished: "Terminadas", chPeriod: "Periodo", chBreakdown: "Desglose"},
  zh: {chartsT: "图表", chCosts: "成本", chColour: "按颜色统计耗材", chOther: "其他", chFinished: "已完成", chPeriod: "时间范围", chBreakdown: "明细"},
  ja: {chartsT: "グラフ", chCosts: "コスト", chColour: "色別フィラメント", chOther: "その他", chFinished: "完了", chPeriod: "期間", chBreakdown: "内訳"},
  it: {chartsT: "Grafici", chCosts: "Costi", chColour: "Filamento per colore", chOther: "Altri", chFinished: "Completate", chPeriod: "Periodo", chBreakdown: "Ripartizione"},
  ro: {chartsT: "Grafice", chCosts: "Costuri", chColour: "Filament după culoare", chOther: "Altele", chFinished: "Finalizate", chPeriod: "Perioadă", chBreakdown: "Defalcare"},
  pt: {chartsT: "Gráficos", chCosts: "Custos", chColour: "Filamento por cor", chOther: "Outras", chFinished: "Concluídas", chPeriod: "Período", chBreakdown: "Detalhe"},
  "pt-BR": {chartsT: "Gráficos", chCosts: "Custos", chColour: "Filamento por cor", chOther: "Outras", chFinished: "Concluídas", chPeriod: "Período", chBreakdown: "Detalhamento"},
  nl: {chartsT: "Grafieken", chCosts: "Kosten", chColour: "Filament per kleur", chOther: "Overig", chFinished: "Voltooid", chPeriod: "Periode", chBreakdown: "Uitsplitsing"},
  sv: {chartsT: "Diagram", chCosts: "Kostnader", chColour: "Filament per färg", chOther: "Övrigt", chFinished: "Slutförda", chPeriod: "Period", chBreakdown: "Uppdelning"},
  da: {chartsT: "Diagrammer", chCosts: "Omkostninger", chColour: "Filament efter farve", chOther: "Øvrige", chFinished: "Færdige", chPeriod: "Periode", chBreakdown: "Opdeling"},
  nb: {chartsT: "Diagrammer", chCosts: "Kostnader", chColour: "Filament etter farge", chOther: "Andre", chFinished: "Fullførte", chPeriod: "Periode", chBreakdown: "Fordeling"},
  fi: {chartsT: "Kaaviot", chCosts: "Kustannukset", chColour: "Filamentti väreittäin", chOther: "Muut", chFinished: "Valmistuneet", chPeriod: "Ajanjakso", chBreakdown: "Erittely"},
  is: {chartsT: "Gröf", chCosts: "Kostnaður", chColour: "Filament eftir lit", chOther: "Annað", chFinished: "Lokið", chPeriod: "Tímabil", chBreakdown: "Sundurliðun"},
  uk: {chartsT: "Графіки", chCosts: "Витрати", chColour: "Філамент за кольором", chOther: "Інше", chFinished: "Завершено", chPeriod: "Період", chBreakdown: "Розподіл"},
  hu: {chartsT: "Grafikonok", chCosts: "Költségek", chColour: "Filament színek szerint", chOther: "Egyéb", chFinished: "Elkészült", chPeriod: "Időszak", chBreakdown: "Bontás"},
  ko: {chartsT: "차트", chCosts: "비용", chColour: "색상별 필라멘트", chOther: "기타", chFinished: "완료", chPeriod: "기간", chBreakdown: "내역"},
  "zh-Hant": {chartsT: "圖表", chCosts: "成本", chColour: "依顏色統計線材", chOther: "其他", chFinished: "已完成", chPeriod: "期間", chBreakdown: "明細"},
  tr: {chartsT: "Grafikler", chCosts: "Maliyetler", chColour: "Renge göre filament", chOther: "Diğer", chFinished: "Biten", chPeriod: "Dönem", chBreakdown: "Döküm"},
  hr: {chartsT: "Grafikoni", chCosts: "Troškovi", chColour: "Filament po boji", chOther: "Ostalo", chFinished: "Završeni", chPeriod: "Razdoblje", chBreakdown: "Raspodjela"},
  sl: {chartsT: "Grafi", chCosts: "Stroški", chColour: "Filament po barvah", chOther: "Drugo", chFinished: "Končano", chPeriod: "Obdobje", chBreakdown: "Razčlenitev"},
  sr: {chartsT: "Графикони", chCosts: "Трошкови", chColour: "Филамент по боји", chOther: "Остало", chFinished: "Завршене", chPeriod: "Период", chBreakdown: "Расподела"},
  "sr-Latn": {chartsT: "Grafikoni", chCosts: "Troškovi", chColour: "Filament po boji", chOther: "Ostalo", chFinished: "Završene", chPeriod: "Period", chBreakdown: "Raspodela"},
  bg: {chartsT: "Графики", chCosts: "Разходи", chColour: "Филамент по цвят", chOther: "Други", chFinished: "Завършени", chPeriod: "Период", chBreakdown: "Разбивка"},
  el: {chartsT: "Γραφήματα", chCosts: "Κόστη", chColour: "Νήμα ανά χρώμα", chOther: "Άλλα", chFinished: "Ολοκληρωμένες", chPeriod: "Περίοδος", chBreakdown: "Ανάλυση"},
  lt: {chartsT: "Diagramos", chCosts: "Išlaidos", chColour: "Filamentas pagal spalvą", chOther: "Kitos", chFinished: "Baigta", chPeriod: "Laikotarpis", chBreakdown: "Skirstinys"},
  lv: {chartsT: "Diagrammas", chCosts: "Izmaksas", chColour: "Filaments pēc krāsas", chOther: "Citas", chFinished: "Pabeigtas", chPeriod: "Periods", chBreakdown: "Sadalījums"},
  et: {chartsT: "Graafikud", chCosts: "Kulud", chColour: "Filament värvide kaupa", chOther: "Muu", chFinished: "Lõpetatud", chPeriod: "Periood", chBreakdown: "Jaotus"},
  ca: {chartsT: "Gràfics", chCosts: "Costos", chColour: "Filament per color", chOther: "Altres", chFinished: "Acabades", chPeriod: "Període", chBreakdown: "Desglossament"},
  vi: {chartsT: "Biểu đồ", chCosts: "Chi phí", chColour: "Sợi nhựa theo màu", chOther: "Khác", chFinished: "Hoàn thành", chPeriod: "Khoảng thời gian", chBreakdown: "Phân tích"},
  id: {chartsT: "Grafik", chCosts: "Biaya", chColour: "Filamen menurut warna", chOther: "Lainnya", chFinished: "Selesai", chPeriod: "Periode", chBreakdown: "Rincian"},
  th: {chartsT: "กราฟ", chCosts: "ค่าใช้จ่าย", chColour: "ฟิลาเมนต์ตามสี", chOther: "อื่นๆ", chFinished: "เสร็จแล้ว", chPeriod: "ช่วงเวลา", chBreakdown: "รายละเอียด"},
};
const MAX_COLOURS = 8;
const HEX = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
// round top of an axis whose middle is round too; whole numbers for counts
const niceMax = (v, whole) => {
  if (!(v > 0)) return whole ? 2 : 1;
  for (let p = 10 ** Math.floor(Math.log10(v)); ; p *= 10)
    for (const k of [1, 2, 4, 5, 6, 8, 10]) if (k * p >= v * .999 && (!whole || Number.isInteger(k * p / 2))) return k * p;
};

const CH_STYLE = `
  .ch-root{position:relative;--ch-line:color-mix(in srgb,var(--primary-text-color) 30%,transparent);--ch-other:color-mix(in srgb,var(--secondary-text-color) 45%,var(--card-background-color,#fff))}
  .ch-root h2.ph{flex-wrap:wrap;font-size:24px}
  .ch-root h2.ph .b{min-height:44px;border-radius:22px;padding:0 18px;font-size:14px}
  .ch-ctl{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:16px}
  .ch-ctl:empty,[data-p]:empty{display:none}
  .ch-root button.chip{min-height:44px;border-radius:22px;padding:0 16px;font-size:14px}
  .ch-ctl select{width:auto;max-width:100%;min-height:44px;border-radius:22px;padding:0 12px}
  .ch-root button:focus-visible,.ch-root select:focus-visible{outline:2px solid var(--bfo-accent);outline-offset:2px}
  .ch-keys{display:grid;gap:12px;margin-bottom:22px}
  .ch-big,.ch-num{background:var(--secondary-background-color);border-radius:14px;min-width:0}
  .ch-big{padding:14px 16px}
  .ch-big b{display:block;font-size:44px;font-weight:300;line-height:1.15;overflow-wrap:anywhere}
  .ch-nums{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  .ch-num{padding:10px 12px}
  .ch-num b{display:block;font-size:22px;font-weight:300;line-height:1.25;overflow-wrap:anywhere}
  .ch-num.ch-red b{color:var(--error-color,#db4437)}.ch-num.ch-amb b{color:#c77700}
  @container (min-width:640px){.ch-keys{grid-template-columns:minmax(220px,1fr) minmax(0,2fr)}.ch-big{display:flex;flex-direction:column;justify-content:center}.ch-nums{grid-template-columns:repeat(3,minmax(0,1fr))}}
  .ch-charts{display:grid;gap:26px 24px;grid-template-columns:minmax(0,1fr);margin-bottom:28px}
  @container (min-width:640px){.ch-charts{grid-template-columns:repeat(2,minmax(0,1fr))}}
  @container (min-width:1000px){.ch-charts{grid-template-columns:repeat(3,minmax(0,1fr))}}
  .ch-fig{margin:0;min-width:0;container:chfig/inline-size}
  .ch-fig h2{margin-bottom:14px}
  .ch-plot{position:relative;padding-left:var(--ax)}
  .ch-grid{position:absolute;left:0;right:0;top:0;height:140px;pointer-events:none}
  .ch-grid i{position:absolute;left:var(--ax);right:0;height:1px;background:var(--divider-color)}
  .ch-grid span{position:absolute;left:0;width:calc(var(--ax) - 6px);text-align:right;font-size:11px;line-height:1;margin-top:-5px;color:var(--secondary-text-color);font-variant-numeric:tabular-nums}
  .ch-cols{position:relative;display:flex}
  .ch-col{flex:1 1 0;min-width:0;border:0;background:none;padding:0;margin:0;font:inherit;color:var(--secondary-text-color);cursor:pointer;display:flex;flex-direction:column;align-items:center;-webkit-tap-highlight-color:transparent}
  .ch-band{width:100%;height:140px;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;border-radius:6px 6px 0 0}
  .ch-col:hover .ch-band{background:color-mix(in srgb,var(--primary-text-color) 5%,transparent)}
  .ch-col.on .ch-band{background:color-mix(in srgb,var(--primary-text-color) 10%,transparent)}
  .ch-stack{width:min(24px,72%);display:flex;flex-direction:column-reverse;gap:2px;border-radius:4px 4px 0 0;overflow:hidden;min-height:2px}
  .ch-stack i{display:block;flex:1 1 0;min-height:0}
  .ch-lb{height:24px;display:flex;align-items:center;justify-content:center;width:100%;overflow:visible;white-space:nowrap;font-size:11px}
  .ch-col.on .ch-lb{color:var(--primary-text-color);font-weight:700}
  @container chfig (max-width:359px){.n12 .ch-col.alt .ch-lb,.n8 .ch-col.alt .ch-lb{visibility:hidden}}
  .ch-mat{background:var(--bfo-accent)}.ch-en{background:#2a78d6}.ch-ok{background:#1baf7a}.ch-bad{background:var(--error-color,#db4437)}.ch-can{background:#f5a524}
  .ch-oth{background:var(--ch-other)}
  .ch-ink{box-shadow:inset 0 0 0 1px var(--ch-line)}
  .ch-leg{display:flex;gap:4px 14px;flex-wrap:wrap;font-size:13px;color:var(--secondary-text-color);margin-top:6px}
  .ch-leg span,.ch-tip .r{display:flex;align-items:center;gap:6px}
  .ch-sw{width:10px;height:10px;border-radius:3px;flex:none;display:inline-block}
  .ch-tip{position:absolute;z-index:5;pointer-events:none;box-sizing:border-box;width:max-content;max-width:min(260px,100%);padding:8px 10px;border-radius:10px;font-size:13px;line-height:1.5;background:var(--card-background-color,#fff);color:var(--primary-text-color);border:1px solid var(--divider-color);box-shadow:0 4px 14px rgba(0,0,0,.28)}
  .ch-tip .h{font-weight:600}.ch-tip .r span{min-width:0;overflow-wrap:anywhere}.ch-tip .r b{margin-left:auto;padding-left:10px;font-weight:500;white-space:nowrap;font-variant-numeric:tabular-nums}
  .ch-lists{display:grid;gap:28px 32px;grid-template-columns:minmax(0,1fr)}
  @container (min-width:900px){.ch-lists{grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}}
  .ch-block{min-width:0;container:chlist/inline-size}
  .ch-by{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px}.ch-by .muted{margin-right:2px}
  .ch-row{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(64px,auto);gap:6px 12px;align-items:center;padding:9px 0;border-top:1px solid var(--divider-color);font-size:14px}
  .ch-row .nm{min-width:0;overflow-wrap:anywhere;display:flex;gap:8px;align-items:center}
  .ch-row .v{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
  .ch-row .bar{grid-column:1/-1;grid-row:2;height:8px}.ch-row .bar i{display:block;height:100%;min-width:2px;border-radius:0 4px 4px 0;background:var(--bfo-accent)}
  .ch-row .w{grid-column:1/-1;font-size:12px;color:var(--error-color,#db4437)}
  @container chlist (min-width:460px){.ch-row{grid-template-columns:minmax(100px,1fr) minmax(0,1.4fr) 70px 70px}.ch-row .bar{grid-column:2;grid-row:1}.ch-row .nm{grid-column:1;grid-row:1}.ch-row .v{grid-row:1}}
  .ch-row .dot{border:0;box-shadow:inset 0 0 0 1px var(--ch-line)}
  .ch-root .ch-row.top{grid-template-columns:minmax(0,1fr) auto minmax(64px,auto)}
  .ch-row.top .nm{display:block}.ch-row.top .muted{display:block;font-size:12px}
  .ch-none{padding:12px 0}`;

class FilamentOrganiserCharts extends FilamentOrganiserCard {
  static getStubConfig() { return {}; }
  static tabName(lang) { return (L[langKey(L, lang)] || L.en).chartsT; }
  constructor() {
    super();
    this._mode = "month"; this._key = null; this._dim = "mat"; this._tips = {}; this._tip = "";
  }
  setConfig(config) {
    const {sections, ...rest} = config || {};
    // "printer" only makes the base class call _renderLive on new states (dialogs, a changed language)
    super.setConfig({...rest, sections: ["printer"]});
  }
  getCardSize() { return 12; }
  _wantClassic() { return false; }
  get _lookFixed() { return true; }
  _pswHtml() { return ""; }   // the figures are of all printers
  _observeLayout() {}         // container queries do the layout
  // instead of the spool effect: the tooltip of the columns
  _fxListen() {
    const r = this.shadowRoot, col = e => e.target?.closest?.("[data-chb]");
    this._outside = e => { if (!e.composedPath().some(x => x.dataset?.chb)) this._tipOff(); };
    r.addEventListener("pointerover", e => { const b = col(e); if (b && e.pointerType === "mouse") this._tipOn(b); });
    r.addEventListener("pointerout", e => { const b = col(e); if (b && e.pointerType === "mouse" && !b.contains(e.relatedTarget) && !b.matches(":focus-visible")) this._tipOff(); });
    r.addEventListener("focusin", e => { const b = col(e); if (b?.matches(":focus-visible")) this._tipOn(b); });
    r.addEventListener("focusout", e => {
      if (col(e) && !this._drawing) this._tipOff();
      // what was not redrawn under the hand is done now
      setTimeout(() => { if (this._later) { this._later = false; this.render(); } }, 0);
    });
    r.addEventListener("keydown", e => { if (e.key === "Escape") this._tipOff(); });
    r.addEventListener("click", e => {
      const b = e.target.closest?.(".ch-root [data-chm],.ch-root [data-chd],.ch-root [data-chb]"); if (!b) return;
      const {chm, chd, chb, k} = b.dataset;
      if (chm) { this._mode = chm; this._key = null; }
      else if (chd) this._dim = chd;
      else [this._mode, this._key] = chb.split("|");
      if (!chb) this._tip = "";
      this.render(true);
      if (!chb) return;
      // a year chosen in "All time" has other columns: the focus goes to the list of periods
      const n = r.querySelector(`[data-k="${k}"]`); if (n) this._tipOn(n); else { this._tipOff(); r.querySelector("#ch-per")?.focus({preventScroll: true}); }
    });
    r.addEventListener("change", e => { if (e.target.id === "ch-per") { this._key = e.target.value; this._tip = ""; this.render(true); } });
  }
  _renderLive() {
    if (this._dlg) { this._dlgRender?.(); return; }
    if (this._hass.language !== this._lang) this.render();
  }
  get x() { const lang = this._hass?.language; return {...L.en, ...L[langKey(L, lang)]}; }

  // ------------------------------------------------ tooltip
  _tipOn(btn) {
    const root = this.shadowRoot.querySelector(".ch-root"), tip = root?.querySelector(".ch-tip"), html = this._tips[btn.dataset.k];
    if (!tip || !html) return;
    this._tip = btn.dataset.k;
    if (tip._html !== html) { tip.innerHTML = html; tip._html = html; }
    tip.hidden = false; tip.style.left = tip.style.top = "0px";
    const c = root.getBoundingClientRect(), b = btn.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    const top = (btn.querySelector(".ch-stack") || btn).getBoundingClientRect().top;
    const x = Math.max(0, Math.min(b.left + b.width / 2 - w / 2 - c.left, c.width - w));
    // above the column; below its band when there is no room in the card
    let y = top - c.top - h - 8;
    if (y < 0) y = b.bottom - c.top + 4;
    tip.style.left = `${x}px`; tip.style.top = `${y}px`;
  }
  _tipOff() { this._tip = ""; const tip = this.shadowRoot.querySelector(".ch-tip"); if (tip) tip.hidden = true; }

  // called before a dialog opens and when the card goes away
  _fxClear() { this._tipOff(); super._fxClear(); }

  // ------------------------------------------------ periods (as in openStats)
  _periods() {
    const lang = this._hass?.language, src = this.statsSrc(), now = new Date(), curWeek = dKey(mondayOf(now));
    const D = (d, o) => d.toLocaleDateString(lang, o);
    const mkeys = [...new Set(src.flatMap(p => Object.keys(p.months || {})))].sort().reverse();
    const wkeys = [...new Set([curWeek, ...src.flatMap(p => Object.keys(p.days || {}).map(k => dKey(mondayOf(dParse(k)))))])].sort().reverse();
    const years = [...new Set(mkeys.map(k => k.slice(0, 4)))];
    const keysOf = {week: wkeys, month: mkeys.length ? mkeys : [dKey(now).slice(0, 7)], year: years.length ? years : [String(now.getFullYear())], all: ["all"]};
    const mode = this._mode, key = this._key || (mode === "week" ? curWeek : keysOf[mode][0]);
    const label = (m, k) => {
      if (m === "week") { const a = dParse(k), b = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 6);
        return `${D(a, {day: "numeric", month: "numeric"})} – ${D(b, {day: "numeric", month: "numeric", year: "numeric"})}`; }
      if (m === "month") { const [y, mm] = k.split("-"); return D(new Date(+y, mm - 1, 1), {month: "long", year: "numeric"}); }
      return m === "year" ? k : this.t.allTime;
    };
    return {mode, key, keysOf, label, buckets: this._buckets(mode, key, keysOf, curWeek, D), D};
  }
  // [mode, key, short label] of the columns: 8 weeks, 12 months, the months of a year, or every year
  _buckets(mode, key, keysOf, curWeek, D) {
    // a long short name (Vietnamese "Tháng 12") does not fit under a column: the number alone
    const name = d => { const n = D(d, {month: "short"}); return n.length > 6 ? D(d, {month: "narrow"}) : n; };
    const now = new Date(), mk = d => ["month", `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`, name(d)];
    if (mode === "week") {
      const sel = dParse(keysOf.week.includes(key) ? key : curWeek); let end = dParse(curWeek);
      if (sel < new Date(end.getFullYear(), end.getMonth(), end.getDate() - 49)) end = new Date(sel.getFullYear(), sel.getMonth(), sel.getDate() + 49);
      return Array.from({length: 8}, (_, i) => { const d = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 7 * (7 - i)); return ["week", dKey(d), D(d, {day: "numeric", month: "numeric"})]; });
    }
    if (mode === "month") {
      let y = now.getFullYear(), m = now.getMonth(); const [ky, km] = key.split("-").map(Number);
      if (ky * 12 + km - 1 < y * 12 + m - 11) { y = ky; m = km - 1 + 11; y += Math.floor(m / 12); m %= 12; }
      return Array.from({length: 12}, (_, i) => mk(new Date(y, m - 11 + i, 1)));
    }
    if (mode === "year") return Array.from({length: 12}, (_, i) => mk(new Date(+key, i, 1)));
    return keysOf.year.slice().reverse().map(y => ["year", y, y]);
  }

  // ------------------------------------------------ render
  // one skeleton; a part is replaced only when its html changed, so focus and scroll stay
  render(force = false) {
    if (!this._config) return;
    if (this._dlg) { this._dlgRender?.(); return; }
    const r = this.shadowRoot;
    this._lang = this._hass?.language;
    if (!r.querySelector(".ch-root")) {
      r.innerHTML = `<style>${STYLE}${CH_STYLE}</style><ha-card><div class="ch-root"><div data-p="head"></div><div class="ch-ctl" data-p="ctl"></div><div data-p="keys"></div><div data-p="charts"></div>
        <div class="ch-lists"><div class="ch-block" data-p="rows"></div><div class="ch-block" data-p="top"></div></div><div class="ch-tip" aria-hidden="true" hidden></div></div></ha-card><dialog id="dlg"></dialog>`;
    }
    this._drawing = true;
    this._keepScroll(() => this._draw(force));
    this._drawing = false;
    if (this._tip) { const n = r.querySelector(`[data-k="${this._tip}"]`); if (n) this._tipOn(n); else this._tipOff(); }
  }
  _part(name, html, force) {
    const el = this.shadowRoot.querySelector(`[data-p="${name}"]`);
    if (el._html === html) return el;
    const a = this.shadowRoot.activeElement, held = a && el.contains(a);
    if (held && !force && a.tagName === "SELECT") { this._later = true; return el; }
    const k = held && a.dataset.k;
    el.innerHTML = html; el._html = html;
    this.bind(el);
    if (k) el.querySelector(`[data-k="${k}"]`)?.focus({preventScroll: true});
    return el;
  }
  _draw(force) {
    const d = this._data, err = this._err ? `<div class="err">${esc(this._err)}</div>` : "", x = this.x, t = this.t;
    const menu = d ? `<button class="b s" data-report="1" data-k="report">${esc(t.report)}</button><button class="ib" data-menu="1" data-k="menu" title="${esc(t.fnAll)}" aria-label="${esc(t.fnAll)}">${icon("menu")}</button>` : "";
    this._part("head", `${err}<h2 class="ph"><span class="nm">${esc(this._config.title || x.chartsT)}</span><span class="sp"></span>${menu}</h2>`, force);
    const src = d ? this.statsSrc() : [];
    const any = src.some(p => Object.keys(p.months || {}).length || Object.keys(p.days || {}).length);
    if (!any) {
      this._tipOff();
      this._part("charts", `<p class="muted ch-none">${d ? esc(t.noData) : "…"}</p>`, force);
      for (const n of ["ctl", "keys", "rows", "top"]) this._part(n, "", force);
      return;
    }
    const P = this._periods(), {mode, key, keysOf, label} = P;
    // a month or week without prints (chosen by its column) is in the list too
    const opts = keysOf[mode].includes(key) ? keysOf[mode] : [...keysOf[mode], key].sort().reverse();
    const ctl = this._part("ctl", `${[["week", t.statWeek], ["month", t.statMonth], ["year", t.statYear], ["all", t.allTime]].map(([m, n]) => `<button class="chip${m === mode ? " on" : ""}" data-chm="${m}" data-k="m-${m}" aria-pressed="${m === mode}">${esc(n)}</button>`).join("")}
      ${mode === "all" ? "" : `<select id="ch-per" data-k="per" aria-label="${esc(x.chPeriod)}">${opts.map(k => `<option value="${esc(k)}">${esc(label(mode, k))}</option>`).join("")}</select>`}`, force);
    const sel = ctl.querySelector("select"); if (sel && sel.value !== key && (force || this.shadowRoot.activeElement !== sel)) sel.value = key;
    this._part("keys", this._keysHtml(mode, key), force);
    this._part("charts", this._chartsHtml(P), force);
    this._mark(P);
    this._part("rows", this._rowsHtml(mode, key), force);
    this._part("top", this._topHtml(P), force);
  }

  _keysHtml(mode, key) {
    const t = this.t, s = this.statTotal(mode, key);
    const cell = (v, l, cls = "") => `<div class="ch-num${cls}"><b>${v}</b><span class="muted">${esc(l)}</span></div>`;
    return `<div class="ch-keys"><div class="ch-big"><span class="muted">${esc(t.costTotal)}</span><b>${esc(this.money(s.cost))}</b><span class="muted">${esc(cap(t.costMat))} ${esc(this.money(s.mat))} · ${esc(cap(t.costEnergy))} ${esc(this.money(s.en))}</span></div>
      <div class="ch-nums">${cell(g0(s.g), t.grams)}${cell(this._n(s.pr), t.history)}${cell(s.pr > 0 ? `${Math.round(s.ok / s.pr * 100)} %` : "—", t.successRate)}${cell(this._n(s.f), t.failedN, s.f > 0 ? " ch-red" : "")}${cell(this._n(s.c), t.cancelledN, s.c > 0 ? " ch-amb" : "")}${cell(g0(s.wg), `${t.wasted}${s.wc > 0 ? ` · ${this.money(s.wc)}` : ""}`, s.wg > 0 ? " ch-red" : "")}</div></div>`;
  }

  // ------------------------------------------------ charts
  // the name and the colour of a "#rrggbb|Name" key of the colour breakdown
  _colour(k) {
    const [h, ...n] = String(k).split("|");
    return {hex: HEX.test(h) ? h : "", name: n.join("|") || h};
  }
  // grams per colour of every column; the biggest colours over all shown columns first, the rest is "Other"
  _colourCols(buckets) {
    const sum = new Map(), meta = new Map();
    const cols = buckets.map(([m, k]) => {
      const col = new Map();
      for (const [name, [g]] of this.statRows(m, k, "col")) {
        const c = this._colour(name); if (!c.hex) continue;
        const id = name.toLowerCase();
        meta.set(id, c); col.set(id, (col.get(id) || 0) + g); sum.set(id, (sum.get(id) || 0) + g);
      }
      return col;
    });
    const top = [...sum].sort((a, b) => b[1] - a[1]).slice(0, MAX_COLOURS).map(e => e[0]), x = this.x;
    return buckets.map(([m, k], i) => {
      const parts = top.filter(id => cols[i].get(id) > 0).map(id => ({v: cols[i].get(id), name: meta.get(id).name, style: meta.get(id).hex, cls: "ch-ink"}));
      const total = this.statTotal(m, k).g, known = parts.reduce((a, p) => a + p.v, 0);
      // what has no breakdown (older months, other printers' weeks) goes to "Other" too
      if (total - known >= .5) parts.push({v: total - known, name: x.chOther, cls: "ch-oth ch-ink", other: true});
      return {parts, total: Math.max(total, known)};
    });
  }
  _chartsHtml(P) {
    const t = this.t, x = this.x, lang = this._hass?.language, buckets = P.buckets;
    const tots = buckets.map(([m, k]) => this.statTotal(m, k));
    let cur = "";
    try { cur = new Intl.NumberFormat(lang, {style: "currency", currency: this._data.currency || "EUR"}).formatToParts(0).find(p => p.type === "currency")?.value; }
    catch (e) { cur = this._data.currency; }
    const colours = this._colourCols(buckets);
    const charts = [
      {title: `${x.chCosts}, ${cur}`, fmt: v => this.money(v),
        cols: tots.map(s => ({total: s.cost, parts: [{v: s.mat, name: cap(t.costMat), cls: "ch-mat"}, {v: s.en, name: cap(t.costEnergy), cls: "ch-en"}].filter(p => p.v > 0)})),
        legend: [["ch-mat", cap(t.costMat)], ["ch-en", cap(t.costEnergy)]]},
      {title: `${x.chColour}, g`, fmt: g0, cols: colours, legend: colours.some(c => c.parts.some(p => p.other)) ? [["ch-oth ch-ink", x.chOther]] : []},
      {title: t.history, fmt: v => this._n(v), whole: true,
        cols: tots.map(s => ({total: s.pr, parts: [{v: s.ok, name: x.chFinished, cls: "ch-ok"}, {v: s.f, name: t.failedN, cls: "ch-bad"}, {v: s.c, name: t.cancelledN, cls: "ch-can"}].filter(p => p.v > 0)})),
        legend: [["ch-ok", x.chFinished], ["ch-bad", t.failedN], ["ch-can", t.cancelledN]]},
    ];
    this._tips = {};
    const sw = p => `<i class="ch-sw ${p.cls}"${p.style ? ` style="background:${esc(p.style)}"` : ""}></i>`;
    const html = charts.map((c, ci) => {
      const sums = c.cols.map(col => col.parts.reduce((a, p) => a + p.v, 0));
      const max = niceMax(Math.max(...sums), c.whole);
      const tick = v => v.toLocaleString(lang, {maximumFractionDigits: 2});
      const ax = Math.max(...[max, max / 2].map(v => tick(v).length)) * 7 + 8;
      const cols = buckets.map(([m, k, lb], i) => {
        const {parts, total} = c.cols[i], id = `b${ci}-${k}`, when = P.label(m, k);
        const rows = parts.slice().reverse();   // the list reads from the top of the column down
        this._tips[id] = `<div class="h">${esc(when)}</div>${rows.map(p => `<div class="r">${sw(p)}<span>${esc(p.name)}</span><b>${esc(c.fmt(p.v))}</b></div>`).join("")}<div class="r h"><span>${esc(t.reportTotal)}</span><b>${esc(c.fmt(total))}</b></div>`;
        const aria = `${when}: ${[...parts.map(p => `${p.name} ${c.fmt(p.v)}`), `${t.reportTotal} ${c.fmt(total)}`].join(", ")}`;
        const h = sums[i] / max * 100;
        return `<button type="button" class="ch-col" data-chb="${m}|${k}" data-k="${id}" aria-label="${esc(aria)}"><span class="ch-band">${sums[i] > 0 ? `<span class="ch-stack" style="height:${h.toFixed(2)}%">${parts.map(p => `<i class="${p.cls}" style="flex-grow:${(p.v / sums[i]).toFixed(5)}${p.style ? `;background:${esc(p.style)}` : ""}"></i>`).join("")}</span>` : ""}</span><span class="ch-lb">${esc(lb)}</span></button>`;
      }).join("");
      return `<figure class="ch-fig" role="group" aria-label="${esc(c.title)}"><h2>${esc(c.title)}</h2><div class="ch-plot n${buckets.length}" style="--ax:${ax}px">
        <div class="ch-grid" aria-hidden="true">${[1, .5, 0].map(f => `<i style="top:${(1 - f) * 100}%"></i><span style="top:${(1 - f) * 100}%">${esc(tick(max * f))}</span>`).join("")}</div><div class="ch-cols">${cols}</div></div>
        ${c.legend.length ? `<div class="ch-leg">${c.legend.map(([cls, n]) => `<span><i class="ch-sw ${cls}"></i>${esc(n)}</span>`).join("")}</div>` : ""}</figure>`;
    }).join("");
    return `<div class="ch-charts">${html}</div>`;
  }
  // the chosen column is marked on the drawn charts, so choosing does not rebuild them;
  // every second label can be hidden on a narrow chart, never the chosen one
  _mark({mode, key, buckets}) {
    const sel = mode === "week" || mode === "month" ? buckets.findIndex(b => b[1] === key) : -1;
    const anchor = sel >= 0 ? sel : buckets.length - 1;
    for (const plot of this.shadowRoot.querySelectorAll(".ch-cols"))
      [...plot.children].forEach((el, i) => {
        el.classList.toggle("on", i === sel); el.classList.toggle("alt", (i - anchor) % 2 !== 0);
        el.setAttribute("aria-pressed", String(i === sel));
      });
  }

  // ------------------------------------------------ lists
  _rowsHtml(mode, key) {
    const t = this.t, many = this.statsSrc().length > 1;
    const dims = [["mat", t.byMat], ["brand", t.byBrand], ["col", t.byColor], ...(many ? [["printer", t.printer]] : [])];
    const dim = dims.some(d => d[0] === this._dim) ? this._dim : "mat";
    const rows = this.statRows(mode, key, dim), top = rows.length ? rows[0][1][0] : 1;
    const row = ([name, [g, c, w]]) => {
      const col = dim === "col" ? this._colour(name) : null, n = name === "?" ? "—" : col ? col.name : name;
      return `<div class="ch-row"><span class="nm">${col?.hex ? `<span class="dot" style="background:${esc(col.hex)}"></span>` : ""}<span>${esc(n)}</span></span><span class="v">${g0(g)}</span><span class="v">${esc(this.money(c))}</span><span class="bar"><i class="${col?.hex ? "ch-ink" : ""}" style="width:${(g / top * 100).toFixed(1)}%${col?.hex ? `;background:${esc(col.hex)}` : ""}"></i></span>${w > 0 ? `<span class="w">${esc(fmt(t.wasteRow, {g: g0(w)}))}</span>` : ""}</div>`;
    };
    return `<h2>${esc(this.x.chBreakdown)}</h2><div class="ch-by" role="group" aria-label="${esc(t.groupBy)}"><span class="muted">${esc(t.groupBy)}</span>${dims.map(([k, n]) => `<button class="chip${k === dim ? " on" : ""}" data-chd="${k}" data-k="d-${k}" aria-pressed="${k === dim}">${esc(n)}</button>`).join("")}</div>
      ${rows.length ? `${rows.map(row).join("")}${mode === "week" && dim !== "printer" ? `<p class="muted">${esc(t.weekNote)}</p>` : ""}` : `<p class="muted">${esc(t.noData)}</p>`}`;
  }
  _topHtml({mode, key, D}) {
    const t = this.t, tops = this.statTop(mode, key);
    const date = ts => { const n = num(ts) || 0; return n ? D(new Date(n * (n > 1e11 ? 1 : 1000)), {day: "numeric", month: "numeric", year: "numeric"}) : ""; };
    return `<h2>${esc(t.topPrints)}</h2>${tops.length ? tops.map(p => `<div class="ch-row top"><span class="nm">${esc(p.name || "—")}${p.state === "failed" || p.state === "cancelled" ? ` <span class="xm${p.state === "cancelled" ? " c" : ""}">${esc(this.stateName(p.state))}</span>` : ""}<span class="muted">${esc(date(p.ended))}</span></span><span class="v">${g0(p.grams)}</span><span class="v">${esc(this.money(p.cost))}</span></div>`).join("") : `<p class="muted">${esc(t.noData)}</p>`}`;
  }
}
if (!customElements.get(TAG)) customElements.define(TAG, FilamentOrganiserCharts);
