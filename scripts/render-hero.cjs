/* eslint-disable @typescript-eslint/no-require-imports -- frittstående Node-skript (CommonJS) */
/**
 * Lager stillbildet public/hero-bygg.png fra 3D-scenen på forsiden.
 * Kjør mot en lokal server:  npm run dev  →  node scripts/render-hero.cjs [http://localhost:3000]
 * Krever Playwright (globalt eller i prosjektet). Bildet brukes som reserve på mobil,
 * ved redusert bevegelse og uten WebGL, og må lages på nytt når bygningsmodell.ts endres.
 */
const path = require("path");
let chromium;
try { ({ chromium } = require("playwright")); }
catch { ({ chromium } = require(path.join(require("child_process").execSync("npm root -g").toString().trim(), "playwright"))); }

(async () => {
  const url = process.argv[2] || "http://localhost:3000";
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await page.addInitScript(() => { document.documentElement.dataset.heroStill = "1"; });
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-hero-visual] canvas", { timeout: 20000 });
  await page.waitForTimeout(2500);
  const el = await page.$("[data-hero-visual]");
  const ut = path.join(__dirname, "..", "public", "hero-bygg.png");
  await el.screenshot({ path: ut, omitBackground: true });
  console.log("Lagret", ut);
  await browser.close();
})();
