// Audit rozhrania: všetky obrazovky z preklikania v rôznych šírkach obrazovky + prístupnosť (axe-core) + rýchlosť.
//
// Prihlási testovací účet (len testovacia DB) a pre každú veľkosť obrazovky otvorí každú obrazovku:
//  - rozloženie: rovnaká kontrola ako testy/preklikanie.cjs (pretekanie, text mimo obrazovky, prekrytia, chyby)
//  - malé ťukacie plochy (< 24 × 24 px, WCAG 2.2 – 2.5.8) pri tlačidlách a odkazoch
//  - prístupnosť cez axe-core (pravidlá WCAG 2.0–2.2 A/AA) – len vo veľkostiach v AXE_AT
//  - rýchlosť: čas načítania, LCP, CLS, počet a objem stiahnutých súborov, počet volaní Supabase
// Výsledok: <priečinok>/report.json + fotky (len prvý pohľad každej obrazovky).
// Skript nič nemení: len otvára obrazovky (žiadne ťuknutia, ktoré zapisujú).
//
// Spustenie (axe-core nie je v package.json – stačí ho stiahnuť bez uloženia):
//   npm i --no-save axe-core
//   E2E_EMAIL=… E2E_PASSWORD=… node testy/audit-ui.cjs [adresa] [priečinok]
// Voliteľne: VIEWPORTS=390x844,320x568  LOOK=tepla-svetla|sklo-tmava  AXE_AT=390x844  ONLY=domov,nakupy
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const { screens, CHECK, ids, LOOKS } = require("./preklikanie.cjs");

const BASE = (process.argv[2] || "https://design-v2-mobile-redesign-basket-harmony-v2.markoblaha.workers.dev").replace(/\/$/, "");
const OUT = process.argv[3] || path.join(__dirname, "vysledky", "audit");
const EMAIL = process.env.E2E_EMAIL;
const PASSWORD = process.env.E2E_PASSWORD;
if (!EMAIL || !PASSWORD) {
  console.error("Chýba E2E_EMAIL alebo E2E_PASSWORD (testovací účet z trezoru testovacej DB).");
  process.exit(2);
}

// Šírky podľa zadania auditu: malé telefóny (iPhone SE 1. gen., 13 mini), Android, väčšie iPhony, tablet, notebook, desktop.
const VIEWPORTS = (process.env.VIEWPORTS || "320x568,360x780,375x667,375x812,390x844,414x896,430x932,768x1024,1024x768,1440x900,1920x1080")
  .split(",").map((v) => { const [w, h] = v.split("x").map(Number); return { w, h, key: `${w}x${h}` }; });
const AXE_AT = (process.env.AXE_AT || "390x844").split(",");
const look = LOOKS.find((l) => l.name === (process.env.LOOK || "tepla-svetla")) || LOOKS[0];

let AXE = null;
try { AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js", { paths: [process.cwd(), __dirname] }), "utf8"); }
catch { console.warn("axe-core nenájdený (npm i --no-save axe-core) – kontrola prístupnosti sa preskočí."); }

// Beží v stránke: ťukacie plochy menšie ako 24 × 24 px (WCAG 2.5.8 má výnimky – napr. odkaz v texte; ide o podozrenia).
const TARGETS = () => {
  const out = [];
  for (const el of document.querySelectorAll('button, a[href], [role="button"], input[type="checkbox"], input[type="radio"], [onclick]')) {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    if (r.width < 1 || r.height < 1 || cs.visibility === "hidden" || cs.display === "none" || el.closest('[aria-hidden="true"]')) continue;
    if (r.bottom < 0 || r.top > innerHeight) continue;
    if (r.width < 24 || r.height < 24) {
      const label = (el.getAttribute("aria-label") || el.innerText || el.title || "").trim().replace(/\s+/g, " ").slice(0, 30);
      out.push(`${el.tagName.toLowerCase()} "${label}" ${Math.round(r.width)}×${Math.round(r.height)}`);
    }
  }
  return out;
};

// Pred načítaním stránky: meranie LCP a CLS (Performance API).
const PERF_INIT = () => {
  window.__perf = { lcp: 0, cls: 0 };
  try {
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__perf.lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__perf.cls += e.value; }).observe({ type: "layout-shift", buffered: true });
  } catch { /* */ }
};
const PERF_READ = () => {
  const nav = performance.getEntriesByType("navigation")[0];
  const res = performance.getEntriesByType("resource");
  return {
    load: nav ? Math.round(nav.loadEventEnd) : null,
    domContentLoaded: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
    lcp: Math.round(window.__perf?.lcp || 0),
    cls: Math.round((window.__perf?.cls || 0) * 1000) / 1000,
    requests: res.length,
    transferKB: Math.round(res.reduce((s, r) => s + (r.transferSize || 0), 0) / 1024),
    supabaseCalls: res.filter((r) => /supabase\.co/.test(r.name)).length,
  };
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const id = await ids();
  const only = (process.env.ONLY || "").split(",").filter(Boolean);
  const list = screens(id).filter(([n]) => !only.length || only.includes(n));
  const browser = await chromium.launch();
  const report = { base: BASE, look: look.name, started: new Date().toISOString(), viewports: {}, axe: {}, perf: {} };

  // Prihlásenie raz cez obrazovku; reláciu (localStorage) dostanú všetky ďalšie veľkosti.
  const loginCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "sk-SK" });
  const lp = await loginCtx.newPage();
  await lp.goto(`${BASE}/auth`, { waitUntil: "networkidle" });
  await lp.locator('input[type="email"]').fill(EMAIL);
  await lp.locator('input[type="password"], input[autocomplete="current-password"]').first().fill(PASSWORD);
  await lp.locator('form button[type="submit"]').click();
  await lp.waitForURL((u) => !u.pathname.startsWith("/auth"), { timeout: 20000 });
  await lp.waitForLoadState("networkidle");
  const state = await loginCtx.storageState();
  await loginCtx.close();

  let problems = 0;
  for (const vp of VIEWPORTS) {
    const mobile = vp.w < 768;
    const ctx = await browser.newContext({
      viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile,
      colorScheme: look.scheme, locale: "sk-SK", storageState: state,
    });
    await ctx.addInitScript(([theme, style, pro]) => {
      try { localStorage.setItem("bh.theme", theme); localStorage.setItem("bh.style", style); if (pro) localStorage.setItem("bh.pro", "1"); else localStorage.removeItem("bh.pro"); localStorage.setItem("bh.locale", "sk"); if (location.search.includes("uvitanie")) localStorage.removeItem("bh.help"); else localStorage.setItem("bh.help", JSON.stringify({ started: true, off: true, firstHidden: true })); } catch { /* */ }
    }, [look.theme, look.style, !!look.pro]);
    await ctx.addInitScript(PERF_INIT);
    const page = await ctx.newPage();
    const errs = [];
    page.on("pageerror", (e) => errs.push(`js: ${e.message}`));
    page.on("console", (m) => { if (m.type() === "error") errs.push(`console: ${m.text().slice(0, 200)}`); });
    page.on("response", (r) => { if (r.status() >= 400 && /supabase\.co/.test(r.url())) errs.push(`http ${r.status()}: ${r.url().replace(/\?.*/, "").slice(-80)}`); });
    const dir = path.join(OUT, vp.key);
    fs.mkdirSync(dir, { recursive: true });
    const vr = (report.viewports[vp.key] = {});

    for (const [n, route] of list) {
      errs.length = 0;
      const t0 = Date.now();
      await page.goto(`${BASE}${route}`, { waitUntil: "networkidle" });
      const settled = Date.now() - t0;
      await page.waitForTimeout(700);
      const found = [], seen = new Set();
      const add = (x) => { const k = x.join("|"); if (!seen.has(k)) { seen.add(k); found.push(x); } };
      for (const t of await page.evaluate(TARGETS)) add(["smallTarget", t]);
      if (vp.key === "390x844") report.perf[n] = { ...(await page.evaluate(PERF_READ)), networkIdleMs: settled };
      if (AXE && AXE_AT.includes(vp.key)) {
        await page.addScriptTag({ content: AXE });
        const res = await page.evaluate(async () => {
          // eslint-disable-next-line no-undef
          const r = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }, resultTypes: ["violations"] });
          return r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, count: v.nodes.length, targets: v.nodes.slice(0, 4).map((x) => x.target.join(" ")), summary: v.nodes[0]?.failureSummary?.slice(0, 300) }));
        });
        if (res.length) report.axe[n] = res;
      }
      await page.screenshot({ path: path.join(dir, `${n}.png`) });
      for (let step = 0; step < 4; step++) {
        for (const x of await page.evaluate(CHECK)) add(x);
        const moved = await page.evaluate(() => { const t = scrollY; scrollBy(0, innerHeight * 0.8); return scrollY !== t; });
        if (!moved) break;
        await page.waitForTimeout(250);
      }
      for (const e of errs) add(["error", e]);
      const real = found.filter((f) => f[0] !== "smallTarget");
      if (found.length) vr[n] = found;
      problems += real.length;
    }
    await ctx.close();
    console.log(`${vp.key}: hotovo (${Object.keys(vr).length} obrazoviek s nálezmi)`);
  }
  await browser.close();
  report.finished = new Date().toISOString();
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 1));
  console.log(`\n${VIEWPORTS.length} veľkostí × ${list.length} obrazoviek, nálezov rozloženia/chýb: ${problems}, obrazoviek s nálezmi axe: ${Object.keys(report.axe).length}. Výsledok: ${OUT}`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
