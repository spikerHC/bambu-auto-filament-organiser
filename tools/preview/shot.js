// Screenshot of the card preview and a layout check.
// Needs the preview served (see index.html) and Playwright:  node tools/preview/shot.js [lang] [scheme] [width] [out.png] [print status]
// Prints page errors and buttons that stick out of the card; exits 1 when there are any.
const { chromium } = require("playwright");
(async () => {
  const [lang = "en", scheme = "default", width = "1470", out = "/tmp/card.png", status = ""] = process.argv.slice(2);
  const b = await chromium.launch(), errs = [];
  const p = await b.newPage({viewport: {width: +width, height: 1000}, deviceScaleFactor: 1});
  p.on("pageerror", e => errs.push(e.message));
  const res = await p.goto(`http://localhost:8766/tools/preview/index.html?lang=${lang}&scheme=${scheme}${status ? `&status=${status}` : ""}`);
  if (!res.ok()) { console.error("tools/preview/index.html not found on port 8766: serve the repository root there (python3 -m http.server 8766)"); await b.close(); process.exit(2); }
  await p.waitForTimeout(900);
  const bad = await p.evaluate(() => { const r = card(), c = r.querySelector("ha-card").getBoundingClientRect();
    return [...r.querySelectorAll("button")].filter(x => x.getBoundingClientRect().right > c.right + 1).map(x => x.textContent.trim()); });
  const wide = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  await p.screenshot({path: out, fullPage: true});
  console.log(JSON.stringify({lang, scheme, width: +width, errors: errs, buttonsOutside: bad, horizontalScroll: wide, screenshot: out}));
  await b.close();
  process.exit(errs.length || bad.length || wide ? 1 : 0);
})();
