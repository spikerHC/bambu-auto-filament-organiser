// Bambu Auto Filament Organiser – side panel: the dashboard card with its default sections
// same version query as this file, so an update never mixes old and new code
import(new URL("./card.js" + new URL(import.meta.url).search, import.meta.url).href);

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"})[c]);
const hexOf = c => Array.isArray(c) && c.length === 3 ? "#" + c.map(v => Math.max(0, Math.min(255, Math.round(+v || 0))).toString(16).padStart(2, "0")).join("") : "";
const rgbOf = h => /^#[0-9a-f]{6}$/i.test(h || "") ? [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) : undefined;

class FilamentOrganiserPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode: "open"});
    this.shadowRoot.innerHTML = `<style>
      :host{display:block;min-height:100vh;background:var(--primary-background-color);color:var(--primary-text-color)}
      header{position:relative;display:flex;align-items:center;gap:8px;padding:0 12px 0 16px;height:56px;background:var(--app-header-background-color,var(--primary-color));color:var(--app-header-text-color,#fff)}
      header h1{font-size:20px;font-weight:400;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
      header button{background:none;border:0;color:inherit;font-size:22px;cursor:pointer;padding:4px 6px;line-height:1}
      #menu{display:none}
      header .sp{flex:1}
      :host([scheme=bambu]){background:#1b1b1e;color:#efeff0}
      :host([scheme^=bambu]) header{background:#00ae42;color:#fff}
      header select{font:inherit;font-size:14px;color:inherit;background:transparent;border:1px solid currentColor;border-radius:8px;padding:4px 8px;opacity:.9;min-width:0;max-width:40vw}
      header select option{color:#000}
      #look{display:none;font-size:20px;border:1px solid currentColor;border-radius:8px;padding:3px 7px;opacity:.9}
      #look[aria-expanded=true]{background:rgba(255,255,255,.2)}
      .pop{position:absolute;right:8px;top:52px;z-index:5;width:min(340px,calc(100vw - 16px));box-sizing:border-box;padding:14px;border-radius:12px;background:var(--card-background-color,#fff);color:var(--primary-text-color,#212121);box-shadow:0 6px 24px rgba(0,0,0,.3);font-size:14px;display:grid;gap:10px}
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
      @media (max-width:600px){.wrap{padding:8px}}
    </style><header><button id="menu" aria-label="menu">☰</button><h1>Filament Organiser</h1><span class="sp"></span><select id="scheme" aria-label="scheme"></select><button id="look" aria-expanded="false">🎨</button><div class="pop" hidden></div></header><div class="wrap"></div>`;
    customElements.whenDefined("bambu-filament-organiser-card").then(() => {
      this.card = document.createElement("bambu-filament-organiser-card");
      this._apply();
      this._fillSchemes();
      this._paint();
      this.shadowRoot.querySelector(".wrap").appendChild(this.card);
      if (this._hass) this.card.hass = this._hass;
    });
    this.shadowRoot.getElementById("menu").onclick = () => this.dispatchEvent(new Event("hass-toggle-menu", {bubbles: true, composed: true}));
    this.shadowRoot.getElementById("look").onclick = () => this._toggleLook();
  }
  // the look chosen in a card (or here): the select follows
  connectedCallback() { window.addEventListener("bfo-look", this._onLook ||= () => { if (!this.shadowRoot.querySelector(".pop").hidden) this._renderLook(); }); }
  disconnectedCallback() { window.removeEventListener("bfo-look", this._onLook); }
  // colour scheme of the panel, remembered in this browser
  _paint() { const sc = this.scheme; if (sc && sc !== "default") this.setAttribute("scheme", sc); else this.removeAttribute("scheme"); }
  get scheme() { try { return localStorage.getItem("bfo-scheme") || "default"; } catch (e) { return "default"; } }
  // progress colour and printing spool frame of the panel (the card options), remembered with the scheme
  get colors() {
    try { const c = JSON.parse(localStorage.getItem("bfo-panel-colors") || "{}"); return c && typeof c === "object" && !Array.isArray(c) ? c : {}; } catch (e) { return {}; }
  }
  set colors(c) { try { localStorage.setItem("bfo-panel-colors", JSON.stringify(c)); } catch (e) {} }
  _apply() {
    const c = this.colors, cfg = {scheme: this.scheme};
    if (c.progress_color != null) cfg.progress_color = c.progress_color;
    if (c.active_spool_color != null) cfg.active_spool_color = c.active_spool_color;
    this.card.setConfig(cfg);
    if (this._hass) this.card.hass = this._hass;
  }
  _fillSchemes() {
    const sel = this.shadowRoot.getElementById("scheme"), Card = customElements.get("bambu-filament-organiser-card");
    if (!Card?.schemeNames || !this._hass) return;
    const names = Card.schemeNames(this._hass.language);
    sel.innerHTML = Object.entries(names).map(([k, v]) => `<option value="${k}" ${k === this.scheme ? "selected" : ""}>${v}</option>`).join("");
    sel.onchange = () => {
      try { localStorage.setItem("bfo-scheme", sel.value); } catch (e) {}
      this._paint();
      this._apply();
    };
    if (Card.colorFields) {
      const t = Card.texts(this._hass.language), look = this.shadowRoot.getElementById("look");
      look.title = `${t.lookL} · ${t.pcL} · ${t.acL}`;
      look.setAttribute("aria-label", look.title);
      look.style.display = "block";
    }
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
    const Card = customElements.get("bambu-filament-organiser-card"), pop = this.shadowRoot.querySelector(".pop");
    if (!Card?.colorFields || !this._hass) return;
    const t = Card.texts(this._hass.language), f = Card.colorFields(this.colors);
    const opt = (list, cur, names) => list.map(v => `<option value="${v}" ${v === cur ? "selected" : ""}>${esc(names[v])}</option>`).join("");
    const color = (id, rgb, fallback) => `<input type="color" id="${id}" value="${hexOf(rgb) || fallback}" aria-label="${esc(t.colorL)}">`;
    const fmt = (s, n) => String(s).replace("{n}", n);
    pop.innerHTML = `
      <label>${esc(t.lookL)}<select id="cardlook">${opt(["new", "classic"], Card.userLook(), {new: t.lookNew, classic: t.lookClassic})}</select></label>
      <label>${esc(t.pcL)}<select id="pc_mode">${opt(["accent", "fixed", "thresholds"], f.pc_mode, t.pcMode)}</select></label>
      ${f.pc_mode === "fixed" ? `<label class="row"><span>${esc(t.colorL)}</span>${color("pc_color", f.pc_color, "#00ae42")}</label>` : ""}
      ${f.pc_mode === "thresholds" ? [0, 1, 2].map(i => `<div class="row"><label>${esc(fmt(t.stepFrom, i + 1))}<input type="number" id="pc_v${i}" min="0" max="100" step="1" value="${esc(f[`pc_v${i}`])}"></label>${color(`pc_c${i}`, f[`pc_c${i}`], "#888888")}</div>`).join("")
        + `<label class="ck"><input type="checkbox" id="pc_smooth" ${f.pc_smooth ? "checked" : ""}>${esc(t.smooth)}</label>` : ""}
      <label>${esc(t.acL)}<select id="ac_mode">${opt(["accent", "filament", "custom"], f.ac_mode, t.acMode)}</select></label>
      ${f.ac_mode === "custom" ? `<label class="row"><span>${esc(t.colorL)}</span>${color("ac_color", f.ac_color, "#2196f3")}</label>` : ""}
      <div class="end"><button id="done">${esc(t.close)}</button></div>`;
    pop.querySelector("#done").onclick = () => this._toggleLook(false);
    pop.querySelector("#cardlook").onchange = e => Card.setLook(e.target.value, this._hass);
    pop.querySelectorAll("select:not(#cardlook),input").forEach(el => {
      el.addEventListener("change", () => {
        const v = el.type === "color" ? rgbOf(el.value) : el.type === "checkbox" ? el.checked : el.type === "number" ? Number(el.value) : el.value;
        this.colors = Card.colorConfig({[el.id]: v}, this.colors);
        this._apply();
        if (el.tagName === "SELECT") this._renderLook();
      });
    });
  }
  set hass(hass) { const first = !this._hass; this._hass = hass; if (this.card) { this.card.hass = hass; if (first) this._fillSchemes(); } }
  set narrow(v) { this.shadowRoot.getElementById("menu").style.display = v ? "block" : "none"; }
  set panel(v) {}
}
if (!customElements.get("bambu-filament-organiser-panel")) customElements.define("bambu-filament-organiser-panel", FilamentOrganiserPanel);
