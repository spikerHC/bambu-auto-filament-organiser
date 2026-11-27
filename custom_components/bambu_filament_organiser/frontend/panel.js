// Bambu Auto Filament Organiser – side panel (plain web component, no build step)
const DOMAIN = "bambu_filament_organiser";
const MATERIALS = ["PLA","PLA+","PLA Matte","PLA Silk","PLA Wood","PLA Marble","PLA-CF","PETG","PETG HF","PETG-CF","ABS","ASA","ASA-CF","TPU","PA","PC","PVA","Other"];
const FINISHES = ["","matte","silk","wood","marble","galaxy","rainbow","neon","clear"];

const L = {
  en: {title:"Filament Organiser", ams:"AMS", stock:"Stock", history:"Prints", add:"Add spool", edit:"Edit", weigh:"Weigh", save:"Save", cancel:"Cancel", del:"Delete", archive:"Archive", search:"Search code, colour, brand…", none:"— no spool —", left:"left", reports:"AMS reports", unknown:"Not in stock", changed:"Different spool than in stock", addAms:"Add as new spool", use:"Use", empty:"Empty", showArchived:"Show empty and archived", gross:"Weight on scale (g)", tare:"Empty spool (g)", remember:"Remember for brand", result:"Remaining", revert:"Revert", reverted:"reverted", unassigned:"without slot", printing:"printing", low:"Running low", spools:"spools", value:"value", noSpools:"No spools yet. Add the first one.", confirmDel:"Delete this spool for good?", tracking:"Tracking print", estimate:"estimate", tareSrc:{spool:"weighed for this spool", brand:"weighed for the brand", web:"known value for the brand (±10 g)", generic:"generic estimate"}, all:"All", slot:"Slot", nothing:"Nothing printed yet."},
  sk: {title:"Filament Organiser", ams:"AMS", stock:"Sklad", history:"Tlače", add:"Pridať cievku", edit:"Upraviť", weigh:"Odvážiť", save:"Uložiť", cancel:"Zrušiť", del:"Zmazať", archive:"Archivovať", search:"Hľadaj kód, farbu, výrobcu…", none:"— bez cievky —", left:"zostáva", reports:"AMS hlási", unknown:"Nie je v sklade", changed:"Iná cievka ako v sklade", addAms:"Pridať ako novú cievku", use:"Použiť", empty:"Prázdny", showArchived:"Zobraziť prázdne a archivované", gross:"Váha na váhe (g)", tare:"Prázdna cievka (g)", remember:"Zapamätať pre výrobcu", result:"Zostatok", revert:"Vrátiť", reverted:"vrátené", unassigned:"bez slotu", printing:"tlačí", low:"Dochádza", spools:"cievok", value:"hodnota", noSpools:"Zatiaľ žiadne cievky. Pridaj prvú.", confirmDel:"Natrvalo zmazať túto cievku?", tracking:"Sledujem tlač", estimate:"odhad", tareSrc:{spool:"odvážená pri tejto cievke", brand:"odvážená pre výrobcu", web:"známa hodnota výrobcu (±10 g)", generic:"bežný odhad"}, all:"Všetky", slot:"Slot", nothing:"Zatiaľ žiadna tlač."},
  cs: {title:"Filament Organiser", ams:"AMS", stock:"Sklad", history:"Tisky", add:"Přidat cívku", edit:"Upravit", weigh:"Zvážit", save:"Uložit", cancel:"Zrušit", del:"Smazat", archive:"Archivovat", search:"Hledat kód, barvu, výrobce…", none:"— bez cívky —", left:"zbývá", reports:"AMS hlásí", unknown:"Není na skladě", changed:"Jiná cívka než ve skladu", addAms:"Přidat jako novou cívku", use:"Použít", empty:"Prázdný", showArchived:"Zobrazit prázdné a archivované", gross:"Hmotnost na váze (g)", tare:"Prázdná cívka (g)", remember:"Zapamatovat pro výrobce", result:"Zbývá", revert:"Vrátit", reverted:"vráceno", unassigned:"bez slotu", printing:"tiskne", low:"Dochází", spools:"cívek", value:"hodnota", noSpools:"Zatím žádné cívky. Přidejte první.", confirmDel:"Trvale smazat tuto cívku?", tracking:"Sleduji tisk", estimate:"odhad", tareSrc:{spool:"zvážená u této cívky", brand:"zvážená pro výrobce", web:"známá hodnota výrobce (±10 g)", generic:"běžný odhad"}, all:"Všechny", slot:"Slot", nothing:"Zatím žádný tisk."},
  de: {title:"Filament Organiser", ams:"AMS", stock:"Lager", history:"Drucke", add:"Spule hinzufügen", edit:"Bearbeiten", weigh:"Wiegen", save:"Speichern", cancel:"Abbrechen", del:"Löschen", archive:"Archivieren", search:"Code, Farbe, Hersteller suchen…", none:"— keine Spule —", left:"übrig", reports:"AMS meldet", unknown:"Nicht im Lager", changed:"Andere Spule als im Lager", addAms:"Als neue Spule anlegen", use:"Verwenden", empty:"Leer", showArchived:"Leere und archivierte zeigen", gross:"Gewicht auf der Waage (g)", tare:"Leere Spule (g)", remember:"Für Hersteller merken", result:"Rest", revert:"Zurücknehmen", reverted:"zurückgenommen", unassigned:"ohne Slot", printing:"druckt", low:"Wird knapp", spools:"Spulen", value:"Wert", noSpools:"Noch keine Spulen. Lege die erste an.", confirmDel:"Diese Spule endgültig löschen?", tracking:"Verfolge Druck", estimate:"Schätzung", tareSrc:{spool:"für diese Spule gewogen", brand:"für den Hersteller gewogen", web:"bekannter Herstellerwert (±10 g)", generic:"allgemeine Schätzung"}, all:"Alle", slot:"Slot", nothing:"Noch nichts gedruckt."},
  fr: {title:"Filament Organiser", ams:"AMS", stock:"Stock", history:"Impressions", add:"Ajouter une bobine", edit:"Modifier", weigh:"Peser", save:"Enregistrer", cancel:"Annuler", del:"Supprimer", archive:"Archiver", search:"Chercher code, couleur, marque…", none:"— aucune bobine —", left:"restant", reports:"L'AMS signale", unknown:"Absente du stock", changed:"Autre bobine que dans le stock", addAms:"Ajouter comme nouvelle bobine", use:"Utiliser", empty:"Vide", showArchived:"Afficher vides et archivées", gross:"Poids sur la balance (g)", tare:"Bobine vide (g)", remember:"Mémoriser pour la marque", result:"Reste", revert:"Annuler", reverted:"annulée", unassigned:"sans emplacement", printing:"impression", low:"Bientôt épuisé", spools:"bobines", value:"valeur", noSpools:"Aucune bobine. Ajoutez la première.", confirmDel:"Supprimer définitivement cette bobine ?", tracking:"Suivi de l'impression", estimate:"estimation", tareSrc:{spool:"pesée pour cette bobine", brand:"pesée pour la marque", web:"valeur connue de la marque (±10 g)", generic:"estimation générale"}, all:"Toutes", slot:"Emplacement", nothing:"Aucune impression pour l'instant."},
  pl: {title:"Filament Organiser", ams:"AMS", stock:"Magazyn", history:"Wydruki", add:"Dodaj szpulę", edit:"Edytuj", weigh:"Zważ", save:"Zapisz", cancel:"Anuluj", del:"Usuń", archive:"Archiwizuj", search:"Szukaj kodu, koloru, producenta…", none:"— brak szpuli —", left:"zostało", reports:"AMS zgłasza", unknown:"Brak w magazynie", changed:"Inna szpula niż w magazynie", addAms:"Dodaj jako nową szpulę", use:"Użyj", empty:"Pusty", showArchived:"Pokaż puste i zarchiwizowane", gross:"Waga na wadze (g)", tare:"Pusta szpula (g)", remember:"Zapamiętaj dla producenta", result:"Pozostało", revert:"Cofnij", reverted:"cofnięto", unassigned:"bez slotu", printing:"drukuje", low:"Kończy się", spools:"szpul", value:"wartość", noSpools:"Brak szpul. Dodaj pierwszą.", confirmDel:"Usunąć tę szpulę na stałe?", tracking:"Śledzę wydruk", estimate:"szacunek", tareSrc:{spool:"zważona dla tej szpuli", brand:"zważona dla producenta", web:"znana wartość producenta (±10 g)", generic:"ogólny szacunek"}, all:"Wszystkie", slot:"Slot", nothing:"Jeszcze nic nie wydrukowano."},
  ru: {title:"Filament Organiser", ams:"AMS", stock:"Склад", history:"Печати", add:"Добавить катушку", edit:"Изменить", weigh:"Взвесить", save:"Сохранить", cancel:"Отмена", del:"Удалить", archive:"В архив", search:"Поиск по коду, цвету, производителю…", none:"— нет катушки —", left:"осталось", reports:"AMS сообщает", unknown:"Нет на складе", changed:"Другая катушка, чем на складе", addAms:"Добавить как новую", use:"Выбрать", empty:"Пусто", showArchived:"Показать пустые и архивные", gross:"Вес на весах (г)", tare:"Пустая катушка (г)", remember:"Запомнить для производителя", result:"Остаток", revert:"Отменить", reverted:"отменено", unassigned:"без слота", printing:"печатает", low:"Заканчивается", spools:"катушек", value:"стоимость", noSpools:"Катушек пока нет. Добавьте первую.", confirmDel:"Удалить эту катушку навсегда?", tracking:"Отслеживаю печать", estimate:"оценка", tareSrc:{spool:"взвешена для этой катушки", brand:"взвешена для производителя", web:"известное значение производителя (±10 г)", generic:"общая оценка"}, all:"Все", slot:"Слот", nothing:"Печатей пока нет."},
  es: {title:"Filament Organiser", ams:"AMS", stock:"Inventario", history:"Impresiones", add:"Añadir bobina", edit:"Editar", weigh:"Pesar", save:"Guardar", cancel:"Cancelar", del:"Borrar", archive:"Archivar", search:"Buscar código, color, marca…", none:"— sin bobina —", left:"quedan", reports:"El AMS indica", unknown:"No está en el inventario", changed:"Bobina distinta a la del inventario", addAms:"Añadir como bobina nueva", use:"Usar", empty:"Vacía", showArchived:"Mostrar vacías y archivadas", gross:"Peso en báscula (g)", tare:"Bobina vacía (g)", remember:"Recordar para la marca", result:"Restante", revert:"Deshacer", reverted:"deshecha", unassigned:"sin ranura", printing:"imprimiendo", low:"Se acaba", spools:"bobinas", value:"valor", noSpools:"Aún no hay bobinas. Añade la primera.", confirmDel:"¿Borrar esta bobina definitivamente?", tracking:"Siguiendo impresión", estimate:"estimación", tareSrc:{spool:"pesada para esta bobina", brand:"pesada para la marca", web:"valor conocido de la marca (±10 g)", generic:"estimación general"}, all:"Todas", slot:"Ranura", nothing:"Todavía no hay impresiones."},
};

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const g0 = v => `${Math.round(Number(v) || 0)} g`;
const hex = v => /^#[0-9a-f]{6}/i.test(v || "") ? v.slice(0, 7) : "#888888";

class FilamentOrganiserPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode: "open"});
    this._data = null; this._tab = "ams"; this._q = ""; this._showArch = false; this._dlg = null; this._err = "";
  }
  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first) {
      this._subscribe();
      Promise.all([hass.loadBackendTranslation?.("services", DOMAIN), hass.loadBackendTranslation?.("selector", DOMAIN)])
        .then(() => { if (!this._dlg) this.render(); }).catch(() => {});
    }
  }
  set narrow(v) { this._narrow = v; }
  set panel(v) { this._panel = v; }
  get t() { const l = (this._hass?.language || "en").split("-")[0]; return L[l] || L.en; }
  field(name) {
    const k = `component.${DOMAIN}.services.add_spool.fields.${name}.name`;
    const v = this._hass?.localize?.(k); return v && v !== k ? v : name;
  }
  finishName(f) {
    if (!f) return "—";
    const k = `component.${DOMAIN}.selector.finish.options.${f}`;
    const v = this._hass?.localize?.(k); return v && v !== k ? v : f;
  }
  async _subscribe() {
    try {
      this._unsub = await this._hass.connection.subscribeMessage(d => { this._data = d; if (!this._dlg) this.render(); }, {type: `${DOMAIN}/subscribe`});
    } catch (e) { this._err = e.message || String(e); this.render(); }
  }
  disconnectedCallback() { if (this._unsub) { this._unsub(); this._unsub = null; } }
  connectedCallback() { if (this._hass && !this._unsub) this._subscribe(); this.render(); }

  async call(service, data) {
    try { this._err = ""; await this._hass.callService(DOMAIN, service, data); return true; }
    catch (e) { this._err = e.message || String(e); this.render(); return false; }
  }
  spool(id) { return (this._data?.spools || []).find(s => s.id === id); }
  label(s) { return [s.code, [s.color_name, s.material].filter(Boolean).join(" "), s.brand].filter(Boolean).join(" · "); }
  reel(s, size = 44) {
    const pct = s ? Math.max(0, Math.min(100, (s.remaining_g || 0) / (s.net_g || 1000) * 100)) : 0;
    const c = s ? hex(s.color) : "transparent";
    return `<div class="reel" style="--sz:${size}px;--c:${c};--p:${pct.toFixed(1)}"><span></span></div>`;
  }

  render() {
    const t = this.t, d = this._data;
    const css = `<style>
      :host{display:block;color:var(--primary-text-color);background:var(--primary-background-color);min-height:100vh;font-family:var(--paper-font-body1_-_font-family, Roboto, sans-serif)}
      header{display:flex;align-items:center;gap:12px;padding:0 16px;height:56px;background:var(--app-header-background-color, var(--primary-color));color:var(--app-header-text-color, #fff)}
      header h1{font-size:20px;font-weight:400;margin:0;flex:1}
      .menu{background:none;border:0;color:inherit;font-size:22px;cursor:pointer}
      .wrap{max-width:1100px;margin:0 auto;padding:16px}
      .tabs{display:flex;gap:6px;margin-bottom:16px;flex-wrap:wrap}
      .tabs button{border:1px solid var(--divider-color);background:var(--card-background-color);color:var(--primary-text-color);padding:8px 14px;border-radius:18px;cursor:pointer;font-size:14px}
      .tabs button.on{background:var(--primary-color);color:var(--text-primary-color,#fff);border-color:var(--primary-color)}
      .sum{display:flex;gap:16px;flex-wrap:wrap;margin-bottom:12px;color:var(--secondary-text-color);font-size:14px}
      .sum b{color:var(--primary-text-color);font-size:18px}
      .card{background:var(--card-background-color);border-radius:var(--ha-card-border-radius,12px);box-shadow:var(--ha-card-box-shadow,none);border:1px solid var(--divider-color);padding:14px}
      .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}
      .slot h3{margin:0 0 10px;font-size:15px;font-weight:500;display:flex;gap:8px;align-items:center}
      .pill{font-size:11px;padding:2px 8px;border-radius:10px;background:var(--primary-color);color:var(--text-primary-color,#fff)}
      .row{display:flex;gap:12px;align-items:center}
      .muted{color:var(--secondary-text-color);font-size:13px}
      .big{font-size:22px;font-weight:500}
      .warn{margin-top:10px;padding:8px 10px;border-radius:8px;background:rgba(255,152,0,.14);font-size:13px}
      .info{margin-top:10px;padding:8px 10px;border-radius:8px;background:rgba(3,169,244,.10);font-size:13px}
      .err{margin-bottom:12px;padding:10px;border-radius:8px;background:rgba(219,68,55,.14);color:var(--error-color)}
      .low{margin-bottom:16px;display:flex;gap:8px;flex-wrap:wrap}
      .chip{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:14px;background:rgba(219,68,55,.12);font-size:13px}
      .dot{width:12px;height:12px;border-radius:50%;border:1px solid rgba(0,0,0,.25);display:inline-block;flex:none}
      select,input,textarea{font:inherit;color:var(--primary-text-color);background:var(--secondary-background-color, transparent);border:1px solid var(--divider-color);border-radius:6px;padding:7px 8px;box-sizing:border-box;width:100%}
      button.b{border:0;border-radius:6px;padding:7px 12px;cursor:pointer;font:inherit;font-size:14px;background:var(--primary-color);color:var(--text-primary-color,#fff)}
      button.s{background:transparent;color:var(--primary-color);border:1px solid var(--divider-color)}
      button.d{background:var(--error-color);}
      .reel{width:var(--sz);height:var(--sz);border-radius:50%;flex:none;background:conic-gradient(var(--c) calc(var(--p)*1%), var(--divider-color) 0);display:grid;place-items:center}
      .reel span{width:42%;height:42%;border-radius:50%;background:var(--card-background-color)}
      table{width:100%;border-collapse:collapse;font-size:14px}
      td,th{padding:8px 6px;border-bottom:1px solid var(--divider-color);text-align:left;vertical-align:middle}
      th{font-weight:500;color:var(--secondary-text-color);font-size:12px}
      tr.off{opacity:.5}
      .bar{height:6px;border-radius:3px;background:var(--divider-color);overflow:hidden;min-width:60px}
      .bar i{display:block;height:100%;background:var(--c)}
      .tools{display:flex;gap:8px;margin-bottom:12px;align-items:center;flex-wrap:wrap}
      .tools input[type=search]{flex:1;min-width:180px}
      dialog{border:0;border-radius:12px;padding:0;max-width:520px;width:calc(100% - 32px);background:var(--card-background-color);color:var(--primary-text-color)}
      dialog::backdrop{background:rgba(0,0,0,.4)}
      .dlg{padding:18px}
      .dlg h2{margin:0 0 14px;font-size:18px;font-weight:500}
      .form{display:grid;grid-template-columns:1fr 1fr;gap:10px}
      .form label{font-size:12px;color:var(--secondary-text-color);display:flex;flex-direction:column;gap:4px}
      .form .full{grid-column:1/-1}
      .form label.ck{flex-direction:row;align-items:center;gap:8px;font-size:14px;color:var(--primary-text-color)}
      .form label.ck input{width:auto}
      .acts{display:flex;gap:8px;justify-content:flex-end;margin-top:16px;flex-wrap:wrap}
      .acts .left{margin-right:auto;display:flex;gap:8px}
      td.qty{min-width:100px}
      .rowacts{display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap}
      @media (max-width:600px){.form{grid-template-columns:1fr} .hide-s{display:none} td,th{padding:6px 3px} td.qty{min-width:64px} .rowacts button.b{padding:5px 8px;font-size:13px} .wrap{padding:12px}}
    </style>`;
    if (!d) { this.shadowRoot.innerHTML = css + this.header() + `<div class="wrap">${this._err ? `<div class="err">${esc(this._err)}</div>` : "…"}</div>`; this.bindHeader(); return; }
    const s = d.summary || {};
    const low = (d.low || []).map(g => `<span class="chip"><span class="dot" style="background:${hex(g.color)}"></span>${esc(g.code || "")} ${esc(g.color_name || "")} ${esc(g.material || "")} · ${g0(g.total_g)}</span>`).join("");
    const body = this._tab === "ams" ? this.renderAms() : this._tab === "stock" ? this.renderStock() : this.renderHistory();
    this.shadowRoot.innerHTML = css + this.header() + `<div class="wrap">
      ${this._err ? `<div class="err">${esc(this._err)}</div>` : ""}
      <div class="sum"><span><b>${s.spools ?? 0}</b> ${t.spools}</span><span><b>${((s.total_g || 0) / 1000).toFixed(2)} kg</b></span>${s.value ? `<span><b>${Number(s.value).toFixed(2)}</b> ${t.value}</span>` : ""}${d.job ? `<span>⏺ ${t.tracking}: <b>${esc(d.job.name || "…")}</b> ${Math.round(d.job.progress || 0)} %</span>` : ""}</div>
      ${low ? `<div class="low"><span class="muted" style="align-self:center">${t.low}:</span>${low}</div>` : ""}
      <div class="tabs">${["ams","stock","history"].map(k => `<button data-tab="${k}" class="${this._tab === k ? "on" : ""}">${t[k]}</button>`).join("")}</div>
      ${body}
    </div><dialog id="dlg"></dialog>`;
    this.bindHeader();
    this.shadowRoot.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => { this._tab = b.dataset.tab; this.render(); });
    this.bind();
  }
  header() {
    return `<header>${this._narrow ? `<button class="menu" id="menu">☰</button>` : ""}<h1>${esc(this.t.title)}</h1></header>`;
  }
  bindHeader() {
    const m = this.shadowRoot.getElementById("menu");
    if (m) m.onclick = () => this.dispatchEvent(new Event("hass-toggle-menu", {bubbles: true, composed: true}));
  }

  renderAms() {
    const t = this.t, d = this._data;
    const active = (d.spools || []).filter(s => !s.archived && !s.empty);
    return `<div class="grid">${Object.entries(d.slots || {}).map(([slot, info]) => {
      const sp = this.spool(info.spool_id), tray = info.tray || {}, mm = info.mismatch;
      const opts = `<option value="">${t.none}</option>` + active.concat(sp && !active.includes(sp) ? [sp] : [])
        .map(x => `<option value="${esc(x.id)}" ${sp && x.id === sp.id ? "selected" : ""}>${esc(this.label(x))} · ${g0(x.remaining_g)}</option>`).join("");
      const cands = (mm?.candidates || []).map(code => (d.spools || []).find(x => x.code === code)).filter(Boolean);
      return `<div class="card slot">
        <h3><span class="dot" style="background:${tray.empty ? "transparent" : hex(tray.color)}"></span>${esc(info.label)}${tray.active ? `<span class="pill">${t.printing}</span>` : ""}</h3>
        <div class="row">${this.reel(sp)}<div>${sp ? `<div class="big">${g0(sp.remaining_g)}</div><div class="muted">${esc(this.label(sp))}${sp.estimate ? ` · ${t.estimate}` : ""}</div>` : `<div class="muted">${t.none}</div>`}</div></div>
        <div class="muted" style="margin:10px 0 6px">${t.reports}: ${tray.empty ? t.empty : esc([tray.type, tray.name].filter(Boolean).join(" · ") || "—")}</div>
        <select data-assign="${esc(slot)}">${opts}</select>
        ${mm ? `<div class="${mm.problem ? "warn" : "info"}">${mm.problem ? "⚠ " : ""}${sp ? t.changed : t.unknown}: ${esc(mm.type || "")} <span class="dot" style="background:${hex(mm.color)}"></span>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${cands.map(c => `<button class="b s" data-pick="${esc(slot)}" data-id="${esc(c.id)}">${t.use} ${esc(c.code)}</button>`).join("")}
          <button class="b" data-fromams="${esc(slot)}">${t.addAms}</button></div></div>` : ""}
      </div>`;
    }).join("")}</div>
    ${d.unassigned_g > 0 ? `<p class="muted">${g0(d.unassigned_g)} ${t.unassigned}</p>` : ""}`;
  }

  renderStock() {
    const t = this.t, d = this._data, q = this._q.trim().toLowerCase();
    let list = (d.spools || []).filter(s => this._showArch || (!s.archived && !s.empty));
    if (q) list = list.filter(s => [s.code, s.color_name, s.material, s.brand, s.location, s.note].join(" ").toLowerCase().includes(q));
    const rows = list.map(s => {
      const pct = Math.max(0, Math.min(100, (s.remaining_g || 0) / (s.net_g || 1000) * 100));
      return `<tr class="${s.archived || s.empty ? "off" : ""}">
        <td><span class="dot" style="background:${hex(s.color)};width:18px;height:18px"></span></td>
        <td><b>${esc(s.code)}</b></td>
        <td>${esc([s.color_name, s.material].filter(Boolean).join(" "))}<div class="muted">${esc([s.brand, this.finishName(s.finish) !== "—" ? this.finishName(s.finish) : "", s.location].filter(Boolean).join(" · "))}</div></td>
        <td class="qty"><b>${g0(s.remaining_g)}</b>${s.estimate ? ` <span class="muted">${t.estimate}</span>` : ""}<div class="bar" style="--c:${hex(s.color)}"><i style="width:${pct}%"></i></div></td>
        <td class="hide-s">${s.slot ? esc((d.slots[s.slot] || {}).label || s.slot) : ""}</td>
        <td><div class="rowacts"><button class="b s" data-weigh="${esc(s.id)}">${t.weigh}</button> <button class="b s" data-edit="${esc(s.id)}">${t.edit}</button></div></td>
      </tr>`;
    }).join("");
    return `<div class="tools"><input type="search" id="q" placeholder="${esc(t.search)}" value="${esc(this._q)}">
      <label class="muted" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="arch" style="width:auto" ${this._showArch ? "checked" : ""}>${t.showArchived}</label>
      <button class="b" id="add">${t.add}</button></div>
      <div class="card" style="padding:4px 10px">${rows ? `<table><tr><th></th><th>${esc(this.field("code"))}</th><th></th><th>${esc(this.field("remaining_g"))}</th><th class="hide-s">${t.slot}</th><th></th></tr>${rows}</table>` : `<p class="muted">${t.noSpools}</p>`}</div>`;
  }

  renderHistory() {
    const t = this.t, d = this._data, fmt = ts => ts ? new Date(ts * 1000).toLocaleString(this._hass?.language) : "";
    const rows = (d.prints || []).map(p => `<tr class="${p.reverted ? "off" : ""}">
      <td>${esc(fmt(p.ended))}</td><td>${esc(p.name || "—")}<div class="muted">${esc(p.state)}${p.factor < 1 ? ` · ${Math.round(p.factor * 100)} %` : ""}</div></td>
      <td>${(p.parts || []).map(x => `${esc(x.code || "?")}: ${x.grams.toFixed(1)} g`).join("<br>")}${p.unassigned_g > 0 ? `<br><span class="muted">${p.unassigned_g.toFixed(1)} g ${t.unassigned}</span>` : ""}</td>
      <td style="text-align:right"><b>${p.total_g.toFixed(1)} g</b></td>
      <td style="text-align:right">${p.reverted ? `<span class="muted">${t.reverted}</span>` : `<button class="b s" data-revert="${esc(p.id)}">${t.revert}</button>`}</td></tr>`).join("");
    return `<div class="card" style="padding:4px 10px">${rows ? `<table>${rows}</table>` : `<p class="muted">${t.nothing}</p>`}</div>`;
  }

  bind() {
    const $ = s => this.shadowRoot.querySelector(s), $$ = s => this.shadowRoot.querySelectorAll(s);
    $$("[data-assign]").forEach(el => el.onchange = () => this.call("assign_slot", {slot: el.dataset.assign, spool: el.value || null}));
    $$("[data-pick]").forEach(el => el.onclick = () => this.call("assign_slot", {slot: el.dataset.pick, spool: el.dataset.id}));
    $$("[data-fromams]").forEach(el => el.onclick = () => this.call("add_spool_from_slot", {slot: el.dataset.fromams}));
    $$("[data-edit]").forEach(el => el.onclick = () => this.openEdit(el.dataset.edit));
    $$("[data-weigh]").forEach(el => el.onclick = () => this.openWeigh(el.dataset.weigh));
    $$("[data-revert]").forEach(el => el.onclick = () => this.call("revert_print", {print_id: el.dataset.revert}));
    const q = $("#q"); if (q) q.oninput = () => { this._q = q.value; const pos = q.selectionStart; this.render(); const n = this.shadowRoot.getElementById("q"); n.focus(); n.setSelectionRange(pos, pos); };
    const a = $("#arch"); if (a) a.onchange = () => { this._showArch = a.checked; this.render(); };
    const add = $("#add"); if (add) add.onclick = () => this.openEdit(null);
  }

  dialog(html, onReady) {
    const dlg = this.shadowRoot.getElementById("dlg");
    dlg.innerHTML = `<div class="dlg">${html}</div>`;
    this._dlg = dlg;
    const seq = this._seq = (this._seq || 0) + 1;
    dlg.onclose = () => { if (this._seq !== seq) return; this._dlg = null; this.render(); };
    dlg.showModal();
    onReady(dlg);
  }

  openEdit(id) {
    const t = this.t, s = id ? this.spool(id) : {material: "PLA", net_g: 1000, remaining_g: 1000, color: "#000000"};
    const f = (k, type = "text", extra = "") => `<label>${esc(this.field(k))}<input name="${k}" type="${type}" value="${esc(s[k] ?? "")}" ${extra}></label>`;
    const brands = [...new Set((this._data.spools || []).map(x => x.brand).filter(Boolean))];
    const slots = Object.entries(this._data.slots || {});
    this.dialog(`<h2>${id ? t.edit : t.add}</h2>
      <form class="form" id="f">
        ${f("code", "text", `placeholder="auto"`)}
        <label>${esc(this.field("brand"))}<input name="brand" list="brands" value="${esc(s.brand || "")}"><datalist id="brands">${brands.map(b => `<option value="${esc(b)}">`).join("")}</datalist></label>
        <label>${esc(this.field("material"))}<select name="material">${MATERIALS.concat(MATERIALS.includes(s.material) || !s.material ? [] : [s.material]).map(m => `<option ${m === s.material ? "selected" : ""}>${esc(m)}</option>`).join("")}</select></label>
        <label>${esc(this.field("finish"))}<select name="finish">${FINISHES.map(x => `<option value="${x}" ${x === (s.finish || "") ? "selected" : ""}>${esc(this.finishName(x))}</option>`).join("")}</select></label>
        ${f("color_name")}
        <label>${esc(this.field("color"))}<input name="color" type="color" value="${hex(s.color)}" style="height:38px;padding:2px"></label>
        ${f("net_g", "number", `min="0" step="1"`)}${f("remaining_g", "number", `min="0" step="0.1"`)}
        ${f("tare_g", "number", `min="0" step="1" placeholder="${esc(s.tare_eff ?? "")}"`)}${f("price", "number", `min="0" step="0.01"`)}
        ${f("location")}${f("low_g", "number", `min="0" step="10" placeholder="${esc(this._data.threshold)}"`)}
        <label class="full">${esc(this.field("slot"))}<select name="slot"><option value="">${t.none}</option>${slots.map(([k, v]) => `<option value="${esc(k)}" ${s.slot === k ? "selected" : ""}>${esc(v.label)}</option>`).join("")}</select></label>
        <label class="full">${esc(this.field("note"))}<textarea name="note" rows="2">${esc(s.note || "")}</textarea></label>
        ${id ? `<label class="ck"><input type="checkbox" name="empty" ${s.empty ? "checked" : ""}>${t.empty}</label>` : ""}
      </form>
      <div class="acts">${id ? `<span class="left"><button class="b s" id="arch">${t.archive}</button><button class="b d" id="del">${t.del}</button></span>` : ""}
        <button class="b s" id="cancel">${t.cancel}</button><button class="b" id="save">${t.save}</button></div>`, dlg => {
      const form = dlg.querySelector("#f");
      dlg.querySelector("#cancel").onclick = () => dlg.close();
      dlg.querySelector("#save").onclick = async () => {
        const fd = new FormData(form), data = {};
        for (const k of ["code","brand","material","finish","color_name","location","note"]) data[k] = (fd.get(k) || "").toString();
        for (const k of ["net_g","remaining_g","tare_g","price","low_g"]) { const v = fd.get(k); data[k] = v === "" || v == null ? null : Number(v); }
        const c = fd.get("color"); data.color = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
        data.slot = fd.get("slot") || null;
        if (id) data.empty = !!fd.get("empty");
        if (!id) { for (const k of Object.keys(data)) if (data[k] === null || data[k] === "") delete data[k]; }
        if (data.net_g == null) delete data.net_g; if (data.remaining_g == null) delete data.remaining_g;
        const ok = id ? await this.call("update_spool", {spool: id, ...data}) : await this.call("add_spool", data);
        if (ok) dlg.close(); else dlg.querySelector(".acts").insertAdjacentHTML("beforebegin", `<div class="err">${esc(this._err)}</div>`);
      };
      if (id) {
        dlg.querySelector("#arch").onclick = async () => { if (await this.call("remove_spool", {spool: id})) dlg.close(); };
        dlg.querySelector("#del").onclick = async () => { if (confirm(t.confirmDel) && await this.call("remove_spool", {spool: id, delete: true})) dlg.close(); };
      }
    });
  }

  openWeigh(id) {
    const t = this.t, s = this.spool(id);
    this.dialog(`<h2>${t.weigh}: ${esc(this.label(s))}</h2>
      <div class="row" style="margin-bottom:14px">${this.reel(s)}<div class="muted">${g0(s.remaining_g)}${s.estimate ? ` (${t.estimate})` : ""}</div></div>
      <div class="form">
        <label>${t.gross}<input id="gross" type="number" min="0" step="1" autofocus></label>
        <label>${t.tare}<input id="tare" type="number" min="0" step="1" value="${esc(s.tare_eff)}"></label>
        <div class="muted full">${esc(t.tareSrc[s.tare_src] || "")}</div>
        <label class="ck full"><input type="checkbox" id="rem">${t.remember}${s.brand ? ` (${esc(s.brand)})` : ""}</label>
        <div class="full">${t.result}: <b id="res">—</b></div>
      </div>
      <div class="acts"><button class="b s" id="cancel">${t.cancel}</button><button class="b" id="save">${t.save}</button></div>`, dlg => {
      const gross = dlg.querySelector("#gross"), tare = dlg.querySelector("#tare"), res = dlg.querySelector("#res");
      const upd = () => { const g = Number(gross.value), w = Number(tare.value) || 0; res.textContent = gross.value === "" ? "—" : g0(Math.max(0, g - w)); };
      gross.oninput = upd; tare.oninput = upd;
      dlg.querySelector("#cancel").onclick = () => dlg.close();
      dlg.querySelector("#save").onclick = async () => {
        if (gross.value === "") return;
        const ok = await this.call("weigh_spool", {spool: id, gross_g: Number(gross.value), tare_g: tare.value === "" ? null : Number(tare.value), remember_tare: dlg.querySelector("#rem").checked});
        if (ok) dlg.close();
      };
    });
  }
}

customElements.define("bambu-filament-organiser-panel", FilamentOrganiserPanel);
