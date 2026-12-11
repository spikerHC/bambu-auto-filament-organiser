const { chromium } = require("playwright");
(async()=>{const b=await chromium.launch();for(const [t,d,items,out] of JSON.parse(process.argv[2])){const p=await b.newPage({viewport:{width:1600,height:800},deviceScaleFactor:1});
await p.goto(`file:///tmp/shots/board.html?t=${encodeURIComponent(t)}&d=${encodeURIComponent(d)}&i=${encodeURIComponent(JSON.stringify(items))}`);await p.waitForTimeout(500);
const w=await p.evaluate(()=>document.querySelector('.b').scrollWidth+0);await p.setViewportSize({width:w,height:800});await p.screenshot({path:out,fullPage:true});console.log(out);await p.close();}await b.close();})();
