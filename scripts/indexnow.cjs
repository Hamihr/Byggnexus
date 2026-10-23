/* eslint-disable @typescript-eslint/no-require-imports -- frittstående Node-skript (CommonJS) */
/**
 * Varsler søkemotorer via IndexNow (Bing, DuckDuckGo, Yandex, Seznam, Naver m.fl.) om at sidene er oppdatert.
 * Kjøres automatisk etter `npm run build` (postbuild), men gjør bare noe i Vercel-produksjon.
 * Google støtter ikke IndexNow; der gjelder sitemap.xml og Search Console.
 * Nøkkelfilen public/<KEY>.txt må ligge på nettstedet for at varselet godtas.
 * Feiler aldri bygget.
 */
const fs = require("fs");
const path = require("path");

const KEY = "1f17cd6d752aa4957a49093ed9326a91";
const HOST = "www.byggnexus.com";

(async () => {
  if (process.env.VERCEL_ENV !== "production") return;
  try {
    const sitemap = fs.readFileSync(path.join(__dirname, "..", "src", "app", "sitemap.ts"), "utf8");
    const urlList = [...sitemap.matchAll(/\$\{BASE\}(\/[a-z0-9-]*)/g)].map((m) => `https://${HOST}${m[1]}`);
    const svar = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList }),
      signal: AbortSignal.timeout(10000),
    });
    console.log(`[IndexNow] ${urlList.length} URL-er sendt — svar ${svar.status}`);
  } catch (err) {
    console.warn("[IndexNow] Varsling feilet (bygget fortsetter):", err instanceof Error ? err.message : err);
  }
})();
