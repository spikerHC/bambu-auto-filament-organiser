// Bambu Auto Filament Organiser – side panel: tabs for the printer, the stock, charts and the shopping list
// (classic look: the classic card with everything instead of the first two)
// same version query as this file, so an update never mixes old and new code
const url = f => new URL(f + new URL(import.meta.url).search, import.meta.url).href;
const card = import(url("./card.js"));

const hexOf = c => Array.isArray(c) && c.length === 3 ? "#" + c.map(v => Math.max(0, Math.min(255, Math.round(+v || 0))).toString(16).padStart(2, "0")).join("") : "";
const rgbOf = h => /^#[0-9a-f]{6}$/i.test(h || "") ? [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) : undefined;
const CARD = "bambu-filament-organiser-card", PRINTER = "bambu-filament-organiser-printer", PRINTS = "bambu-filament-organiser-prints";
// tab id → its elements, the icon, the key of its label in the card's texts (or the fallback) and the module that must be there
const TABS = {
  all: {els: [CARD], icon: "box", text: "overview"},
  printer: {els: [PRINTER, PRINTS], icon: "printer", text: "printer"},
  stock: {els: ["bambu-filament-organiser-stock"], icon: "spool", text: "stockT"},
  charts: {els: ["bambu-filament-organiser-charts"], icon: "chart", text: "stats", mod: "charts"},
  shopping: {els: ["bambu-filament-organiser-shopping"], icon: "cart", other: "Shopping list", mod: "shopping"},
};
const LOOKS = {new: ["printer", "stock", "charts", "shopping"], classic: ["all", "charts", "shopping"]};
// a palette, drawn like the icons of the card
const PALETTE = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 0 0 0 18c1.3 0 2-.8 2-1.8s-.8-1.3-.8-2.3c0-.9.7-1.5 1.6-1.5H17a4 4 0 0 0 4-4C21 6.8 17 3 12 3zM7.5 12h.01M9.5 8h.01M14 7.5h.01"/></svg>`;

// the list of prints under the printer card: the history section of the big card on its own
card.then(({FilamentOrganiserCard}) => {
  if (customElements.get(PRINTS)) return;
  customElements.define(PRINTS, class extends FilamentOrganiserCard {
    setConfig(config) {
      const {title, sections, ...rest} = config || {};
      super.setConfig({...rest, sections: ["history"]});
    }
    _wantClassic() { return false; }
    get _lookFixed() { return true; }
    _pswHtml() { return ""; }   // the printer is picked in the card above
    _fxListen() {}
  });
});

class FilamentOrganiserPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode: "open"});
    this.tab = null; this._ids = []; this._list = []; this._cards = {}; this._mods = {};
    this._want = this._savedTab;   // shown as soon as it is there
    this.shadowRoot.innerHTML = `<style>
      :host{display:block;min-height:100vh;background:var(--primary-background-color);color:var(--primary-text-color)}
      .top{container-type:inline-size;position:relative;z-index:6}
      header{box-sizing:border-box;position:relative;display:flex;align-items:center;gap:8px;padding:0 12px 0 16px;height:56px;background:var(--app-header-background-color,var(--primary-color));color:var(--app-header-text-color,#fff)}
      header h1{font-size:20px;font-weight:400;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
      header button{background:none;border:0;color:inherit;font-size:22px;cursor:pointer;padding:4px 6px;line-height:1}
      #menu{display:none;min-width:40px;min-height:40px}
      header .sp{flex:1}
      .tabs{display:flex;align-self:stretch;min-width:0;margin-left:8px}
      .tabs[hidden]{display:none}
      .tabs button{display:flex;align-items:center;justify-content:center;gap:8px;min-width:0;padding:0 clamp(8px,1.2cqw,16px);font:inherit;font-size:15px;line-height:1.15;opacity:.75}
      :host([scheme^=bambu]) .tabs button{opacity:.85}
      .tabs button[aria-selected=true]{opacity:1;box-shadow:inset 0 -3px 0 currentColor}
      .tabs button:focus-visible{outline:2px solid currentColor;outline-offset:-5px;opacity:1}
      .tabs button.wait{visibility:hidden}   /* holds the place of a tab that is still loading */
      .ic{display:flex;flex:none}
      .tl{min-width:0;overflow-wrap:break-word;hyphens:auto}
      .bdg{flex:none;box-sizing:border-box;min-width:18px;height:18px;padding:0 4px;border:1px solid currentColor;border-radius:9px;background:var(--app-header-background-color,var(--primary-color));font-size:11px;font-weight:600;line-height:16px;text-align:center}
      :host([scheme^=bambu]) .bdg{background:#00ae42}
      .bdg[hidden]{display:none}
      /* the narrowest one row: longer languages need the room */
      @container (min-width:900px) and (max-width:1099px){
        header{gap:6px}
        header select{max-width:120px}
        .tabs{margin-left:0}
        .tabs button{gap:6px;padding:0 8px}
      }
      @container (max-width:899px){
        header.tabbed{height:108px;padding-bottom:52px}
        .tabs{position:absolute;left:0;right:0;bottom:0;height:52px;margin:0;padding:0 4px}
        .tabs button{padding:0 14px}
      }
      @container (max-width:599px){
        header.tabbed{height:116px;padding-bottom:60px}
        .tabs{height:60px;padding:0;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr)}
        .tabs[hidden]{display:none}
        header{gap:4px;padding:0 8px}
        header h1{font-size:17px;flex:none}
        header .sp{display:none}
        header select{margin-left:auto;min-width:56px;padding:4px 2px}
        #look{margin-left:0}
        .tabs button{position:relative;flex-direction:column;justify-content:flex-start;gap:2px;padding:7px 2px 2px;font-size:12px;text-align:center}
        .tl{max-width:100%}
        .bdg{position:absolute;left:calc(50% + 4px);top:2px;min-width:16px;height:16px;line-height:14px}
      }
      :host([scheme=bambu]){background:#1b1b1e;color:#efeff0}
      :host([scheme^=bambu]) header{background:#00ae42;color:#fff}
      header select{font:inherit;font-size:14px;color:inherit;background:transparent;border:1px solid currentColor;border-radius:8px;padding:4px 8px;opacity:.9;min-width:0;max-width:40vw}
      header select option{color:#000}
      #look{display:none;flex:none;place-items:center;width:40px;height:40px;padding:0;border:1px solid currentColor;border-radius:8px;opacity:.9}
      #look[aria-expanded=true]{background:rgba(255,255,255,.2)}
      .pop{position:absolute;right:8px;top:56px;max-height:calc(100vh - 72px);overflow:auto;z-index:5;width:min(340px,calc(100vw - 16px));box-sizing:border-box;padding:14px;border-radius:12px;background:var(--card-background-color,#fff);color:var(--primary-text-color,#212121);box-shadow:0 6px 24px rgba(0,0,0,.3);font-size:14px;display:grid;gap:10px}
      :host([scheme=bambu]) .pop{background:#26262a;color:#efeff0}
      .pop[hidden]{display:none}
      .pop label{display:grid;gap:4px}
      .pop .row{display:grid;grid-template-columns:1fr auto;gap:8px;align-items:end}
      .pop .ck{display:flex;gap:8px;align-items:center}
      .pop select,.pop input[type=number]{font:inherit;padding:6px 8px;border-radius:8px;border:1px solid var(--divider-color,#bbb);background:transparent;color:inherit;min-width:0}
      .pop select option{color:#000}
      .pop input[type=color]{width:52px;height:34px;padding:0 2px;border:1px solid var(--divider-color,#bbb);border-radius:8px;background:transparent}
      .pop .end{display:flex;justify-content:flex-end}
      .pop .end button{font:inherit;font-size:14px;border:0;border-radius:8px;padding:6px 14px;background:var(--primary-color,#03a9f4);color:#fff;cursor:pointer}
      :host([scheme^=bambu]) .pop .end button{background:#00ae42}
      .wrap{max-width:1800px;margin:0 auto;padding:16px}
      .wrap>*{display:block}
      .wrap>*+*{margin-top:16px}
      @media (max-width:600px){.wrap{padding:8px}}
    </style><div class="top"><header><button id="menu" aria-label="menu">☰</button><h1>Filament Organiser</h1><div class="tabs" role="tablist" hidden></div><span class="sp"></span><select id="scheme" aria-label="scheme"></select><button id="look" aria-expanded="false">${PALETTE}</button><div class="pop" hidden></div></header></div><div class="wrap" id="view"></div>`;
    card.then(m => {
      this._card = m;
      this._paint();
      this._sync();
      for (const [name, {els: [tag]}] of [["charts", TABS.charts], ["shopping", TABS.shopping]]) {
        import(url(`./${name}.js`)).then(mod => {
          if (!customElements.get(tag)) throw new Error(`${tag} is not defined`);
          this._mods[name] = mod;
        }).catch(e => { this._mods[name] = false; console.warn(`Filament Organiser: the ${name} tab is left out`, e); }).then(() => this._sync());
      }
    });
    const tabs = this.shadowRoot.querySelector(".tabs"), view = this.shadowRoot.querySelector(".wrap");
    tabs.onclick = e => { const b = e.target.closest("[role=tab]"); if (b) this._select(b.dataset.tab); };
    tabs.onkeydown = e => {
      const n = this._ids.length, i = this._ids.indexOf(this.tab);
      const to = {ArrowLeft: (i + n - 1) % n, ArrowRight: (i + 1) % n, Home: 0, End: n - 1}[e.key];
      if (to == null || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      this._select(this._ids[to]);
      this.shadowRoot.getElementById(`tab-${this.tab}`)?.focus();
    };
    // whoever is using the shown tab is not moved away when a late one arrives
    for (const ev of ["pointerdown", "keydown"]) view.addEventListener(ev, () => { this._want = null; });
    this.shadowRoot.querySelector(".pop").onkeydown = e => { if (e.key === "Escape") { this._toggleLook(false); this.shadowRoot.getElementById("look").focus(); } };
    this.shadowRoot.getElementById("menu").onclick = () => this.dispatchEvent(new Event("hass-toggle-menu", {bubbles: true, composed: true}));
    this.shadowRoot.getElementById("look").onclick = () => this._toggleLook();
  }
  // the look chosen in a card (or here): the tabs and the popover follow
  connectedCallback() {
    window.addEventListener("bfo-look", this._onLook ||= () => { this._sync(); if (!this.shadowRoot.querySelector(".pop").hidden) this._renderLook(); });
    this._sync();
  }
  disconnectedCallback() { window.removeEventListener("bfo-look", this._onLook); }
  // colour scheme of the panel, remembered in this browser
  _paint() { const sc = this.scheme; if (sc && sc !== "default") this.setAttribute("scheme", sc); else this.removeAttribute("scheme"); }
  get scheme() { try { return localStorage.getItem("bfo-scheme") || "default"; } catch (e) { return "default"; } }
  // progress colour and printing spool frame of the panel (the card options), remembered with the scheme
  get colors() {
    try { const c = JSON.parse(localStorage.getItem("bfo-panel-colors") || "{}"); return c && typeof c === "object" && !Array.isArray(c) ? c : {}; } catch (e) { return {}; }
  }
  set colors(c) { try { localStorage.setItem("bfo-panel-colors", JSON.stringify(c)); } catch (e) {} }
  get _savedTab() { try { return localStorage.getItem("bfo-tab"); } catch (e) { return null; } }
  // the colour options are for the printer and the classic card only
  _config() {
    const c = this.colors, cfg = {scheme: this.scheme};
    if (this.tab !== "printer" && this.tab !== "all") return cfg;
    if (c.progress_color != null) cfg.progress_color = c.progress_color;
    if (c.active_spool_color != null) cfg.active_spool_color = c.active_spool_color;
    return cfg;
  }
  get _shown() { return [...this.shadowRoot.querySelector(".wrap").children]; }
  // the classic card subscribes for itself and passes no snapshot on: for the badge it is read on the way
  _hassFor(el) {
    const hass = this._hass, conn = hass.connection;
    if (el.localName !== CARD) return hass;
    return {...hass, connection: {subscribeMessage: (cb, msg) => conn.subscribeMessage(d => { cb(d); this._onSnap(el, d); }, msg)}};
  }
  _give(els) { if (this._hass) for (const el of els) el.hass = this._hassFor(el); }
  _make(tag) {
    const el = document.createElement(tag), own = el.onSnapshot;
    el.onSnapshot = d => { own?.call(el, d); this._onSnap(el, d); };
    // Statistics (menu, prints) is the charts tab here
    const stats = el.openStats;
    if (stats) el.openStats = () => { if (!this._ids.includes("charts")) return stats.call(el); el._dlg?.close(); this._select("charts"); };
    return el;
  }
  _onSnap(el, data) {
    this._snap = data;
    this._badge();
    // another printer picked in the printer card: its prints follow
    if (el.localName === PRINTER && data.entry_id !== this._entry) {
      this._entry = data.entry_id;
      const prints = this._cards[PRINTS];
      if (prints) { prints.setConfig(this._config()); this._give([prints]); }
    }
  }
  _apply() {
    const els = this._shown, cfg = this._config();
    for (const el of els) el.setConfig(cfg);
    this._give(els);
  }
  // only the elements of the shown tab are in the page (memory on iPhones): taken out, they end their subscription
  _show() {
    const view = this.shadowRoot.querySelector(".wrap");
    const els = TABS[this.tab].els.map(tag => this._cards[tag] ||= this._make(tag));
    if (els.length === view.children.length && els.every((el, i) => view.children[i] === el)) return;
    const cfg = this._config();
    for (const el of els) el.setConfig(cfg);
    view.replaceChildren(...els);
    this._give(els);
  }
  _select(id) {
    this._want = null;
    if (id === this.tab || !this._ids.includes(id)) return;
    this.tab = id;
    try { localStorage.setItem("bfo-tab", id); } catch (e) {}
    this._toggleLook(false);
    this._markTabs();
    this._lookButton();
    this._show();
  }
  // the tabs of the chosen look, after it changed or a module arrived
  _sync() {
    if (!this._card) return;
    const loaded = id => !TABS[id].mod || this._mods[TABS[id].mod];
    this._list = LOOKS[this._card.FilamentOrganiserCard.userLook()].filter(id => loaded(id) !== false);
    this._ids = this._list.filter(loaded);
    if (this._ids.includes(this._want)) { this.tab = this._want; this._want = null; }
    else if (!this._ids.includes(this.tab)) this.tab = this._ids[0];
    const focused = this.shadowRoot.activeElement;
    this._fillTabs();
    this._show();
    this._fillSchemes();
    if (focused && !focused.isConnected) this.shadowRoot.getElementById(`tab-${this.tab}`)?.focus({preventScroll: true});
  }
  // texts in the user's language
  _fill() {
    if (!this._hass || !this._card) return;
    this._fillTabs();
    this._fillSchemes();
  }
  _fillTabs() {
    const lang = this._hass?.language, t = this._card.FilamentOrganiserCard.texts(lang);
    const {icon, esc} = this._card;
    const tabs = this.shadowRoot.querySelector(".tabs"), list = this._list;
    // buttons that stay are not touched, so none loses the focus
    for (const b of [...tabs.children]) if (!list.includes(b.dataset.tab)) b.remove();
    let next = tabs.firstElementChild;
    for (const id of list) {
      let b = next?.dataset.tab === id ? next : null;
      if (b) next = b.nextElementSibling;
      else {
        b = document.createElement("button");
        b.type = "button"; b.id = `tab-${id}`; b.dataset.tab = id;
        b.setAttribute("role", "tab"); b.setAttribute("aria-controls", "view");
        tabs.insertBefore(b, next);
      }
      const tab = TABS[id], label = customElements.get(tab.els[0])?.tabName?.(lang) || t[tab.text] || tab.other;
      const html = `<span class="ic">${icon(tab.icon)}</span><span class="tl" lang="${esc(lang || "en")}">${esc(label)}</span><span class="bdg" hidden></span>`;
      if (b._html !== html) { b._html = html; b.innerHTML = html; }
      b._label = label;
      b.classList.toggle("wait", !this._ids.includes(id));
    }
    this._lang = lang;
    tabs.hidden = list.length < 2;
    this.shadowRoot.querySelector("header").classList.toggle("tabbed", list.length > 1);
    this.shadowRoot.querySelector(".wrap").setAttribute("role", "tabpanel");
    this._markTabs();
    this._badge();
  }
  _markTabs() {
    for (const b of this.shadowRoot.querySelectorAll("[role=tab]")) {
      const on = b.dataset.tab === this.tab;
      b.setAttribute("aria-selected", String(on));
      b.tabIndex = on ? 0 : -1;
    }
    this.shadowRoot.querySelector(".wrap").setAttribute("aria-labelledby", `tab-${this.tab}`);
  }
  // how much there is to buy, on the shopping tab
  _badge() {
    const b = this.shadowRoot.getElementById("tab-shopping"), mod = this._mods.shopping;
    if (!b || !mod || !this._snap) return;
    let n = 0;
    try { n = Math.max(0, Math.round(+mod.shopCount(this._snap)) || 0); } catch (e) { console.warn("Filament Organiser: shopCount", e); }
    const pill = b.querySelector(".bdg");
    pill.hidden = !n;
    pill.textContent = n > 9 ? "9+" : n || "";
    if (n) b.setAttribute("aria-label", `${b._label}, ${n}`); else b.removeAttribute("aria-label");
  }
  _fillSchemes() {
    const sel = this.shadowRoot.getElementById("scheme"), Card = customElements.get(CARD);
    if (!Card?.schemeNames || !this._hass) return;
    const names = Card.schemeNames(this._hass.language);
    const html = Object.entries(names).map(([k, v]) => `<option value="${k}" ${k === this.scheme ? "selected" : ""}>${v}</option>`).join("");
    if (sel._html !== html) { sel._html = html; sel.innerHTML = html; }
    sel.onchange = () => {
      try { localStorage.setItem("bfo-scheme", sel.value); } catch (e) {}
      this._paint();
      this._apply();
    };
    this._lookButton();
  }
  // the palette button: the look on every tab, the colours where they show
  get _colored() { return this.tab === "printer" || this.tab === "all"; }
  _lookButton() {
    const Card = customElements.get(CARD), look = this.shadowRoot.getElementById("look");
    if (!Card?.colorFields || !this._hass) return;
    const t = Card.texts(this._hass.language);
    look.title = [t.lookL, ...(this._colored ? [t.pcL, t.acL] : [])].join(" · ");
    look.setAttribute("aria-label", look.title);
    look.style.display = "grid";
  }
  _toggleLook(open) {
    const pop = this.shadowRoot.querySelector(".pop"), look = this.shadowRoot.getElementById("look");
    const show = open ?? pop.hidden;
    pop.hidden = !show;
    look.setAttribute("aria-expanded", String(show));
    if (show) this._renderLook();
  }
  // the colour options of the card editor, as plain fields
  _renderLook() {
    const Card = customElements.get(CARD), pop = this.shadowRoot.querySelector(".pop");
    if (!Card?.colorFields || !this._hass) return;
    const t = Card.texts(this._hass.language), f = Card.colorFields(this.colors);
    const opt = (list, cur, names) => list.map(v => `<option value="${v}" ${v === cur ? "selected" : ""}>${esc(names[v])}</option>`).join("");
    const color = (id, rgb, fallback) => `<input type="color" id="${id}" value="${hexOf(rgb) || fallback}" aria-label="${esc(t.colorL)}">`;
    const fmt = (s, n) => String(s).replace("{n}", n);
    const focused = this.shadowRoot.activeElement, keep = pop.contains(focused) && focused.id;
    const {esc} = this._card;
    pop.innerHTML = `
      <label>${esc(t.lookL)}<select id="cardlook">${opt(["new", "classic"], Card.userLook(), {new: t.lookNew, classic: t.lookClassic})}</select></label>
      ${this._colored ? `
      <label>${esc(t.pcL)}<select id="pc_mode">${opt(["accent", "fixed", "thresholds"], f.pc_mode, t.pcMode)}</select></label>
      ${f.pc_mode === "fixed" ? `<label class="row"><span>${esc(t.colorL)}</span>${color("pc_color", f.pc_color, "#00ae42")}</label>` : ""}
      ${f.pc_mode === "thresholds" ? [0, 1, 2].map(i => `<div class="row"><label>${esc(fmt(t.stepFrom, i + 1))}<input type="number" id="pc_v${i}" min="0" max="100" step="1" value="${esc(f[`pc_v${i}`])}"></label>${color(`pc_c${i}`, f[`pc_c${i}`], "#888888")}</div>`).join("")
        + `<label class="ck"><input type="checkbox" id="pc_smooth" ${f.pc_smooth ? "checked" : ""}>${esc(t.smooth)}</label>` : ""}
      <label>${esc(t.acL)}<select id="ac_mode">${opt(["accent", "filament", "custom"], f.ac_mode, t.acMode)}</select></label>
      ${f.ac_mode === "custom" ? `<label class="row"><span>${esc(t.colorL)}</span>${color("ac_color", f.ac_color, "#2196f3")}</label>` : ""}
` : ""}
      <div class="end"><button id="done">${esc(t.close)}</button></div>`;
    if (keep) (pop.querySelector(`#${keep}`) || pop.querySelector("#cardlook")).focus({preventScroll: true});
    pop.querySelector("#done").onclick = () => this._toggleLook(false);
    const cardlook = pop.querySelector("#cardlook");
    if (cardlook) cardlook.onchange = e => Card.setLook(e.target.value, this._hass);
    pop.querySelectorAll("select:not(#cardlook),input").forEach(el => {
      el.addEventListener("change", () => {
        const v = el.type === "color" ? rgbOf(el.value) : el.type === "checkbox" ? el.checked : el.type === "number" ? Number(el.value) : el.value;
        this.colors = Card.colorConfig({[el.id]: v}, this.colors);
        this._apply();
        if (el.tagName === "SELECT") this._renderLook();
      });
    });
  }
  set hass(hass) {
    this._hass = hass;
    this._give(this._shown);
    if (hass.language !== this._lang) this._fill();
  }
  set narrow(v) { this.shadowRoot.getElementById("menu").style.display = v ? "block" : "none"; }
  set panel(v) {}
}
if (!customElements.get("bambu-filament-organiser-panel")) customElements.define("bambu-filament-organiser-panel", FilamentOrganiserPanel);
