const { chromium } = require("playwright");
(async () => {
  const jobs = JSON.parse(process.argv[2]); const b = await chromium.launch();
  for (const [q, w, out] of jobs) {
    const p = await b.newPage({viewport: {width: w, height: 900}, deviceScaleFactor: w < 700 ? 2 : 1}); const errs = [];
    p.on("pageerror", e => errs.push(e.message)); p.on("console", m => m.type() === "error" && errs.push(m.text()));
    await p.goto(`http://localhost:8766/tools/design-mock/index.html?${q}`); await p.waitForSelector("body[data-ready]", {state: "attached", timeout: 8000}).catch(() => console.log("ERR", errs)); await p.waitForTimeout(300);
    const wide = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    await p.screenshot({path: out, fullPage: true}); console.log(out, errs.join(" | "), wide ? "HSCROLL" : ""); await p.close();
  }
  await b.close();
})();
