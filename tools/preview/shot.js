// Screenshot of the card preview and a layout check.
// Needs the preview served (see index.html) and Playwright:  node tools/preview/shot.js [lang] [scheme] [width] [out.png] [print status] [dialog[:mode[:dim]]] [more query, e.g. card=mini&w=358]  (dialog: stats, print, gallery or spool, e.g. stats:week:col)
// Prints page errors and buttons that stick out of the card; exits 1 when there are any.
const { chromium } = require("playwright");
(async () => {
  const [lang = "en", scheme = "default", width = "1470", out = "/tmp/card.png", status = "", dlg = "", more = ""] = process.argv.slice(2);
  const b = await chromium.launch(), errs = [];
  const p = await b.newPage({viewport: {width: +width, height: 1000}, deviceScaleFactor: 1});
  p.on("pageerror", e => errs.push(e.message));
  const res = await p.goto(`http://localhost:8766/tools/preview/index.html?lang=${lang}&scheme=${scheme}${status && status !== "-" ? `&status=${status}` : ""}${dlg ? `&dialog=${dlg.split(":")[0]}${dlg.split(":")[1] ? `&mode=${dlg.split(":")[1]}` : ""}${dlg.split(":")[2] ? `&dim=${dlg.split(":")[2]}` : ""}` : ""}${more ? `&${more}` : ""}`);
  if (!res.ok()) { console.error("tools/preview/index.html not found on port 8766: serve the repository root there (python3 -m http.server 8766)"); await b.close(); process.exit(2); }
  await p.waitForTimeout(dlg ? 1300 : 900);
  const bad = await p.evaluate(() => { const r = card(), c = r.querySelector("ha-card").getBoundingClientRect();
    return [...r.querySelectorAll("button")].filter(x => x.getBoundingClientRect().right > c.right + 1).map(x => x.textContent.trim()); });
  const wide = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  // content of an open dialog that is wider than the dialog
  const dlgOver = await p.evaluate(() => { const d = card().getElementById("dlg"); if (!d || !d.open) return []; const w = d.getBoundingClientRect(), bad = [];
    for (const x of d.querySelectorAll("*")) { const r = x.getBoundingClientRect(); if (r.width && (r.right > w.right + 1 || r.left < w.left - 1)) bad.push(x.className || x.tagName); } return bad.slice(0, 8); });
  if (dlg) { await p.evaluate(() => { const d = card().getElementById("dlg"); d.style.maxHeight = "none"; d.style.overflow = "visible"; });
    // a long dialog: a window high enough to show all of it
    await p.setViewportSize({width: +width, height: Math.max(1000, await p.evaluate(() => card().getElementById("dlg").scrollHeight + 40))}); }
  await p.screenshot({path: out, fullPage: !dlg});
  console.log(JSON.stringify({lang, scheme, width: +width, errors: errs, buttonsOutside: bad, horizontalScroll: wide, dialogOverflow: dlgOver, screenshot: out}));
  await b.close();
  process.exit(errs.length || bad.length || wide || dlgOver.length ? 1 : 0);
})();
