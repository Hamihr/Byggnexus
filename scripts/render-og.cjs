/* eslint-disable @typescript-eslint/no-require-imports -- frittstående Node-skript (CommonJS) */
/**
 * Lager delingsbildet public/og-image.png (1200×630) som vises i Google, Facebook, LinkedIn osv.
 * Kjør:  node scripts/render-og.cjs
 * Krever Playwright (globalt eller i prosjektet). Lag bildet på nytt når antall verktøy endres.
 */
const fs = require("fs");
const path = require("path");
let chromium;
try { ({ chromium } = require("playwright")); }
catch { ({ chromium } = require(path.join(require("child_process").execSync("npm root -g").toString().trim(), "playwright"))); }

const rot = path.join(__dirname, "..");
const antall = (fs.readFileSync(path.join(rot, "src/lib/kalkulatorer.ts"), "utf8").match(/^\s*\{ href: "/gm) || []).length;
const b64 = (f) => fs.readFileSync(path.join(rot, f)).toString("base64");

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: Inter; font-weight: 400; src: url(data:font/ttf;base64,${b64("public/fonts/Inter-400.ttf")}); }
@font-face { font-family: Inter; font-weight: 700; src: url(data:font/ttf;base64,${b64("public/fonts/Inter-700.ttf")}); }
* { margin: 0; box-sizing: border-box; }
body { width: 1200px; height: 630px; font-family: Inter, sans-serif; color: #071B33; background: #F3F6F8;
  background-image: linear-gradient(#DCE3EA 1px, transparent 1px), linear-gradient(90deg, #DCE3EA 1px, transparent 1px);
  background-size: 40px 40px; position: relative; overflow: hidden; }
.kort { position: absolute; inset: 56px; background: #fff; border: 1px solid #DCE3EA; border-top: 6px solid #F28C28; padding: 56px 64px; display: flex; flex-direction: column; }
.topp { display: flex; align-items: center; gap: 20px; }
.topp img { width: 84px; height: 84px; }
.navn { font-size: 44px; font-weight: 700; letter-spacing: -0.02em; }
h1 { margin-top: 36px; font-size: 62px; line-height: 1.05; font-weight: 700; letter-spacing: -0.035em; }
p { margin-top: 24px; font-size: 23px; color: #3D5166; white-space: nowrap; }
.bunn { margin-top: auto; display: flex; justify-content: space-between; font-size: 22px; color: #3D5166; }
.bunn b { color: #071B33; }
</style></head><body><div class="kort">
  <div class="topp"><img src="data:image/png;base64,${b64("src/app/icon.png")}"><span class="navn">ByggNexus</span></div>
  <h1>${antall} fagverktøy<br>for bygg og anlegg</h1>
  <p>Bygningsfysikk og energi · HMS og risiko · Prosjektstyring · Tilstand · Vann og oppmåling</p>
  <div class="bunn"><span>Gratis · PDF-rapporter</span><b>www.byggnexus.com</b></div>
</div></body></html>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(html, { waitUntil: "load" });
  const ut = path.join(rot, "public", "og-image.png");
  await page.screenshot({ path: ut });
  console.log(`Lagret ${ut} (${antall} verktøy)`);
  await browser.close();
})();
