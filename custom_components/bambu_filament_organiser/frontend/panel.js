// Bambu Auto Filament Organiser – side panel: the dashboard card with every section
// same version query as this file, so an update never mixes old and new code
import(new URL("./card.js" + new URL(import.meta.url).search, import.meta.url).href);

class FilamentOrganiserPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode: "open"});
    this.shadowRoot.innerHTML = `<style>
      :host{display:block;min-height:100vh;background:var(--primary-background-color);color:var(--primary-text-color)}
      header{display:flex;align-items:center;gap:12px;padding:0 16px;height:56px;background:var(--app-header-background-color,var(--primary-color));color:var(--app-header-text-color,#fff)}
      header h1{font-size:20px;font-weight:400;margin:0}
      button{background:none;border:0;color:inherit;font-size:22px;cursor:pointer;display:none}
      .wrap{max-width:1200px;margin:0 auto;padding:16px}
      @media (max-width:600px){.wrap{padding:8px}}
    </style><header><button id="menu" aria-label="menu">☰</button><h1>Filament Organiser</h1></header><div class="wrap"></div>`;
    customElements.whenDefined("bambu-filament-organiser-card").then(() => {
      this.card = document.createElement("bambu-filament-organiser-card");
      this.card.setConfig({sections: ["printer", "ams", "code", "low", "shelf", "history"]});
      this.shadowRoot.querySelector(".wrap").appendChild(this.card);
      if (this._hass) this.card.hass = this._hass;
    });
    this.shadowRoot.getElementById("menu").onclick = () => this.dispatchEvent(new Event("hass-toggle-menu", {bubbles: true, composed: true}));
  }
  set hass(hass) { this._hass = hass; if (this.card) this.card.hass = hass; }
  set narrow(v) { this.shadowRoot.getElementById("menu").style.display = v ? "block" : "none"; }
  set panel(v) {}
}
if (!customElements.get("bambu-filament-organiser-panel")) customElements.define("bambu-filament-organiser-panel", FilamentOrganiserPanel);
