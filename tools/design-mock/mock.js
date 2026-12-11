// Design study: three directions rendered from the same demo data. Spool drawing is reused from card.js.
const q = new URLSearchParams(location.search);
const DIR = q.get("dir") || "a", THEME = q.get("theme") || "light", TAB = q.get("tab") || "home";
document.body.className = `dir-${DIR} ${THEME}`;
const src = await (await fetch("../../custom_components/bambu_filament_organiser/frontend/card.js")).text();
const H = new Function(src.slice(0, src.indexOf("const STYLE")).replace("import.meta.url", "location.href") + ";return {reel, pile, hex, light, FLANGE};")();
document.documentElement.style.setProperty("--flange", H.FLANGE);

const D = window.DATA, S = Object.fromEntries(D.spools.map(s => [s.id, s]));
const g = n => Math.round(n).toLocaleString("sk-SK").replace(/\s/g, " ") + " g";
const kg = n => (n / 1000).toLocaleString("sk-SK", {maximumFractionDigits: 1}) + " kg";
const eur = n => n.toLocaleString("sk-SK", {minimumFractionDigits: 2, maximumFractionDigits: 2}) + " €";
const pct = s => Math.round(100 * s.remaining_g / (s.net_g || 1000));
const LOW = D.threshold;
const job = {name: D.job.name, p: D.job.progress, left: "1 h 24 min", end: "10:23", grams: 64.5, need: 25, layer: "112 / 181", nozzle: "249 / 250 °C", bed: "70 / 70 °C", cost: D.job_cost.total};
const SLOTS = ["1", "2", "3", "4"].map(k => ({k, ...D.slots[k], s: S[D.slots[k].spool_id]}));
const EXT = D.slots.ext;
const live = D.spools.filter(s => !s.archived && !s.empty);
// identical spools (same line and brand) are one entry with a count
const lines = Object.values(live.reduce((m, s) => { const k = s.line + "|" + s.brand; (m[k] ||= {k, list: []}).list.push(s); return m; }, {}))
  .map(x => { x.list.sort((a, b) => a.remaining_g - b.remaining_g); x.s = x.list[0]; x.total = x.list.reduce((a, s) => a + s.remaining_g, 0); return x; });
const byMat = Object.entries(lines.reduce((m, x) => { (m[x.s.material.split(" ")[0]] ||= []).push(x); return m; }, {})).sort((a, b) => b[1].length - a[1].length);
const hsl = h => { const x = H.hex(h); let r = parseInt(x.slice(1, 3), 16) / 255, gg = parseInt(x.slice(3, 5), 16) / 255, b = parseInt(x.slice(5, 7), 16) / 255;
  const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), l = (mx + mn) / 2, d = mx - mn; let hh = 0, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  if (d) hh = mx === r ? ((gg - b) / d) % 6 : mx === gg ? (b - r) / d + 2 : (r - gg) / d + 4; return [(hh * 60 + 360) % 360, s, l]; };
const byHue = [...lines].sort((a, b) => { const [h1, s1, l1] = hsl(a.s.color), [h2, s2, l2] = hsl(b.s.color);
  const n1 = s1 < .18, n2 = s2 < .18; if (n1 !== n2) return n1 ? 1 : -1; return n1 ? l2 - l1 : h1 - h2; });
const prints = D.prints.slice(0, 4);
const pname = p => p.parts.map(x => x.code || "bez slotu").join(", ");
const date = t => new Date(t * 1000).toLocaleDateString("sk-SK", {day: "numeric", month: "numeric"});
const stateSk = {finish: "Hotová", failed: "Zlyhala", cancelled: "Zrušená"};
const fin = s => ({silk: "Silk", matte: "Matte", galaxy: "Galaxy", marble: "Marble", wood: "Wood", stone: "Stone"}[s.finish] || "");
const ink = c => H.light(c) || hsl(c)[2] > .62 ? "#17191c" : "#fff";

// ---------- A: hang tags ----------
function tag(s, opts = {}) {
  const low = s.remaining_g < LOW, n = opts.n || 1;
  return `<article class="tag ${low ? "low" : ""} ${opts.active ? "active" : ""}" style="--c:${H.hex(s.color)}">
    <span class="hole"></span>
    <div class="code">${s.code.replace(/-\d+$/, "")}</div>
    <div class="tag-top">${H.reel(s, opts.size || 52, {spin: opts.active})}<div class="tag-name">${s.color_name} <span>${s.product || s.material} · ${s.brand}</span></div></div>
    <div class="tag-g"><b>${g(opts.total || s.remaining_g)}</b>${n > 1 ? `<em>${n} cievky</em>` : `<em>${pct(s)} %</em>`}</div>
    <div class="meter"><i style="width:${pct(s)}%"></i></div>
    ${opts.slot ? `<div class="tag-slot">${opts.slot}</div>` : ""}
  </article>`;
}
function dirA() {
  const ams = SLOTS.map(x => tag(x.s, {active: x.tray.active, slot: `Slot ${x.k}${x.tray.active ? " · tlačí" : ""}`, size: 64})).join("");
  return `<header class="a-head">
      <div class="a-title"><h1>Filament</h1><p>Bambu Lab A1 · ${D.summary.spools} cievok · ${kg(D.summary.total_g)} na sklade · tento mesiac ${kg(D.months[0].grams)}</p></div>
    </header>
    <section class="a-job" style="--c:${H.hex(SLOTS[2].s.color)}">
      <div class="a-job-p"><b>${job.p}</b><span>%</span></div>
      <div class="a-job-main"><h2>${job.name}</h2>
        <div class="strand"><i style="width:${job.p}%"></i></div>
        <dl><div><dt>zostáva</dt><dd>${job.left}</dd></div><div><dt>hotovo o</dt><dd>${job.end}</dd></div><div><dt>gramov</dt><dd>${g(job.grams)}</dd></div><div><dt>cena</dt><dd>${eur(job.cost)}</dd></div><div><dt>vrstva</dt><dd>${job.layer}</dd></div><div><dt>tryska</dt><dd>${job.nozzle}</dd></div></dl>
      </div>
    </section>
    <section class="a-ams"><h3>AMS lite <span class="warn">vlhkosť ${D.humidity.value} %</span></h3><div class="tags">${ams}
      <article class="tag ext"><span class="hole"></span><div class="code">Externá</div><div class="tag-top">${H.reel(null, 64)}<div class="tag-name">Bez cievky <span>prázdne</span></div></div><button>Vložiť cievku</button></article></div></section>
    <div class="a-cols">
      <section><h3>Dochádza</h3><ul class="a-low">${D.low.map(l => `<li style="--c:${H.hex(l.color)}"><span class="sw"></span><b>${l.code}</b><span>${l.color_name} ${l.material}</span><strong>${g(l.total_g)}</strong><button>Objednané</button></li>`).join("")}</ul></section>
      <section><h3>Posledné tlače <button class="lnk">Štatistiky</button></h3><table class="a-prints">${prints.map(p => `<tr><td>${date(p.ended)}</td><td>${p.name}<small>${pname(p)}</small></td><td>${g(p.total_g)}</td><td>${p.cost ? eur(p.cost.total) : ""}</td></tr>`).join("")}</table></section>
    </div>
    <section class="a-shelf"><h3>Polica <span class="tools"><input placeholder="Hľadať farbu, značku, kód"><button class="pri">Pridať cievku</button></span></h3>
      ${byMat.map(([m, xs]) => `<div class="a-grp"><h4>${m}<span>${xs.reduce((a, x) => a + x.list.length, 0)} cievok · ${kg(xs.reduce((a, x) => a + x.total, 0))}</span></h4><div class="tags">${xs.map(x => tag(x.s, {n: x.list.length, total: x.total})).join("")}</div></div>`).join("")}
    </section>`;
}

// ---------- B: colour wall ----------
function tube(x) {
  const s = x.s, c = H.hex(s.color), p = pct(s);
  return `<div class="tube ${x.tray.active ? "active" : ""} ${s.remaining_g < LOW ? "low" : ""}" style="--c:${c};--ink:${ink(c)};--p:${p}%">
    <div class="glass"><div class="fill"></div>${x.tray.active ? `<div class="feed"></div>` : ""}</div>
    <div class="tube-txt"><b>${g(s.remaining_g)}</b><span>${s.color_name}</span><small>${s.material} · ${s.code}</small></div>
    <div class="tube-k">${x.k}${x.tray.active ? " · tlačí" : ""}</div></div>`;
}
function swatch(x) {
  const s = x.s, c = H.hex(s.color), p = Math.min(100, Math.round(100 * x.total / ((s.net_g || 1000) * x.list.length)));
  return `<div class="sw ${s.remaining_g < LOW ? "low" : ""}" style="--c:${c};--p:${p}%"><div class="chip">${H.reel(s, 40)}${x.list.length > 1 ? `<em>×${x.list.length}</em>` : ""}<span class="lvl"><i></i></span></div>
    <div class="sw-t"><b>${s.color_name}</b><strong>${g(x.total)}</strong><span>${s.product || s.material} · ${s.brand}</span></div></div>`;
}
function dirB() {
  const c = H.hex(SLOTS[2].s.color);
  return `<section class="b-job" style="--c:${c}">
      <div class="b-job-top"><div><span class="dot"></span>Tlačí · Bambu Lab A1</div><div>${job.left} · hotovo ${job.end}</div></div>
      <h1>${job.name}</h1>
      <div class="b-strand"><div class="b-fil" style="width:${job.p}%"></div><b>${job.p} %</b></div>
      <div class="b-facts"><span><b>${g(job.grams)}</b> spotreba</span><span><b>${g(job.need)}</b> ešte treba</span><span><b>${eur(job.cost)}</b> cena</span><span><b>${job.layer}</b> vrstva</span></div>
    </section>
    <section class="b-ams"><div class="b-h"><h2>AMS lite</h2><span class="warn">Vlhkosť ${D.humidity.value} %</span></div>
      <div class="tubes">${SLOTS.map(tube).join("")}<div class="tube empty"><div class="glass"></div><div class="tube-txt"><b>Prázdna</b><span>Externá cievka</span></div><div class="tube-k">Ext</div></div></div></section>
    <section class="b-low"><div class="b-h"><h2>Dochádza</h2><span>pod ${LOW} g</span></div>
      ${D.low.map(l => `<div class="b-lowr" style="--c:${H.hex(l.color)};--w:${Math.max(4, 100 * l.total_g / LOW)}%"><span class="bar"><i></i></span><b>${l.color_name} ${l.material}</b><span>${g(l.total_g)}</span><button>Objednané</button></div>`).join("")}</section>
    <section class="b-wall"><div class="b-h"><h2>Sklad podľa farby</h2><span>${D.summary.spools} cievok · ${kg(D.summary.total_g)}</span><button class="pri">Pridať cievku</button></div>
      <div class="wall">${byHue.map(swatch).join("")}</div></section>
    <section class="b-prints"><div class="b-h"><h2>Tlače</h2><span>november ${kg(D.months[0].grams)} · ${eur(D.months[0].cost)}</span></div>
      ${prints.map(p => `<div class="b-pr"><span>${date(p.ended)}</span><b>${p.name}</b><span class="parts">${p.parts.map(x => { const s = S[x.spool_id]; return `<i style="--c:${s ? H.hex(s.color) : "transparent"};flex:${x.grams}"></i>`; }).join("")}</span><span>${g(p.total_g)}</span></div>`).join("")}</section>`;
}

// ---------- C: compact, Home Assistant native, tabs ----------
function dirC() {
  const tabs = [["home", "Prehľad"], ["shelf", "Sklad"], ["prints", "Tlače"], ["stats", "Štatistiky"]];
  const head = `<div class="c-head"><div class="c-ttl"><span class="c-ico">${H.reel(SLOTS[2].s, 28, {spin: true})}</span><div><b>Bambu Lab A1</b><small>Tlačí · ${job.name}</small></div></div>
    <nav>${tabs.map(([k, n]) => `<button class="${k === TAB ? "on" : ""}">${n}</button>`).join("")}</nav></div>`;
  if (TAB === "shelf") {
    return `${head}<div class="c-bar"><input placeholder="Hľadať farbu, značku, kód…"><div class="chips">${["Všetko", "PLA", "PETG", "ASA", "TPU"].map((x, i) => `<button class="${i ? "" : "on"}">${x}</button>`).join("")}</div><button class="pri">+ Cievka</button></div>
      ${byMat.map(([m, xs]) => `<div class="c-grp"><h3>${m}<span>${kg(xs.reduce((a, x) => a + x.total, 0))}</span></h3>${xs.map(x => { const s = x.s;
        return `<div class="c-row ${s.remaining_g < LOW ? "low" : ""}">${H.reel(s, 40)}<div class="c-n"><b>${s.color_name}${x.list.length > 1 ? ` <em>×${x.list.length}</em>` : ""}</b><small>${s.product || s.material} · ${s.brand} · ${s.code}</small></div><div class="c-g"><b>${g(x.total)}</b><span class="m"><i style="width:${pct(s)}%;background:${H.hex(s.color)}"></i></span></div></div>`; }).join("")}</div>`).join("")}`;
  }
  return `${head}
    <div class="c-job"><div class="c-ring" style="--p:${job.p}"><b>${job.p}<small>%</small></b></div>
      <div class="c-job-t"><b>${job.name}</b><div class="chips ro"><span>zostáva ${job.left}</span><span>hotovo ${job.end}</span><span>${g(job.grams)}</span><span>${eur(job.cost)}</span><span>tryska ${job.nozzle}</span></div></div></div>
    <div class="c-ams">${SLOTS.map(x => `<button class="c-slot ${x.tray.active ? "on" : ""} ${x.s.remaining_g < LOW ? "low" : ""}" style="--c:${H.hex(x.s.color)}">${H.reel(x.s, 52, {spin: x.tray.active})}<b>${g(x.s.remaining_g)}</b><small>${x.s.color_name}</small><span>${x.s.material}</span></button>`).join("")}
      <button class="c-slot ext">${H.reel(null, 52)}<b>—</b><small>Externá</small><span>prázdna</span></button></div>
    <div class="c-alert"><b>Dochádza 3 farby</b>${D.low.map(l => `<span class="pill" style="--c:${H.hex(l.color)}"><i></i>${l.color_name} ${l.material} · ${g(l.total_g)}</span>`).join("")}</div>
    <div class="c-tiles"><div><small>Na sklade</small><b>${kg(D.summary.total_g)}</b><span>${D.summary.spools} cievok</span></div><div><small>Tento mesiac</small><b>${kg(D.months[0].grams)}</b><span>${D.months[0].prints} tlačí · ${eur(D.months[0].cost)}</span></div><div><small>Vlhkosť AMS</small><b class="bad">${D.humidity.value} %</b><span>limit ${D.humidity.max} %</span></div></div>
    <div class="c-code"><input placeholder="Kód zo štítka, napr. A-BLA-BL"><button>Otvoriť</button></div>`;
}

document.getElementById("app").innerHTML = `<div class="card">${({a: dirA, b: dirB, c: dirC})[DIR]()}</div>`;
document.fonts.ready.then(() => document.body.dataset.ready = "1");
