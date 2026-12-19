/**
 * Snímky všetkých obrazoviek (2 vzhľady, bez pohybu) do priečinka – na pixelové porovnanie pred a po zmene,
 * ktorá nemá meniť vzhľad (upratanie štýlov, zjednotenie animácií). Nič nezapisuje.
 *   E2E_EMAIL=… E2E_PASSWORD=… node testy/snimky.cjs <adresa> <priečinok>
 *   porovnanie: python3 testy/porovnaj.py <priečinok pred> <priečinok po>
 */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const { screens, ids, LOOKS } = require("./preklikanie.cjs");
const BASE = (process.argv[2] || "http://localhost:4173").replace(/\/$/, "");
const OUT = process.argv[3] || path.join(__dirname, "vysledky", "snimky");
const looks = (process.env.LOOKS || "jantar-svetla,ocean-tmava").split(",");
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const id = await ids();
  const b = await chromium.launch();
  for (const look of LOOKS.filter((l) => looks.includes(l.name))) {
    const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, colorScheme: look.scheme, reducedMotion: "reduce", locale: "sk-SK" });
    await ctx.addInitScript(([theme, style]) => {
      localStorage.setItem("bh.theme", theme); localStorage.setItem("bh.style", style); localStorage.setItem("bh.locale", "sk");
      if (location.search.includes("uvitanie")) localStorage.removeItem("bh.help"); else localStorage.setItem("bh.help", JSON.stringify({ started: true, off: true, firstHidden: true }));
    }, [look.theme, look.style]);
    const p = await ctx.newPage();
    await p.goto(`${BASE}/auth`, { waitUntil: "networkidle" });
    await p.locator('input[type="email"]').fill(process.env.E2E_EMAIL);
    await p.locator('input[type="password"]').first().fill(process.env.E2E_PASSWORD);
    await p.locator('form button[type="submit"]').click();
    await p.waitForURL((u) => !u.pathname.startsWith("/auth"), { timeout: 20000 });
    await p.waitForLoadState("networkidle");
    for (const [n, route] of screens(id)) {
      await p.goto(`${BASE}${route}`, { waitUntil: "networkidle" });
      await p.waitForTimeout(1200);
      // kurzor v poli bliká – zamerania preč
      await p.evaluate(() => document.activeElement?.blur?.());
      await p.screenshot({ path: path.join(OUT, `${look.name}-${n}.png`) });
    }
    await ctx.close();
  }
  await b.close();
  console.log("hotovo:", OUT);
})().catch((e) => { console.error(e); process.exit(1); });
