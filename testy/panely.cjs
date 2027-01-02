// Preklikanie panelov (okná, ktoré sa otvárajú ťuknutím) – rovnaká kontrola ako testy/preklikanie.cjs
// (text mimo bubliny, prekrytia, pretekanie, chyby). Nič neukladá: panel sa len otvorí a zavrie.
//   E2E_EMAIL=… E2E_PASSWORD=… node testy/panely.cjs [adresa] [priečinok]   (W=320 H=568 pre inú veľkosť)
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const { CHECK, ids } = require("./preklikanie.cjs");

const BASE = (process.argv[2] || "https://design-v2-mobile-redesign-basket-harmony-v2.markoblaha.workers.dev").replace(/\/$/, "");
const OUT = process.argv[3] || path.join(__dirname, "vysledky", "panely");
const RECEPT = process.env.RECEPT || "pirohy_s_bramborovo_tvarohovou_naplni";

/** Panel = obrazovka + ťuknutie, ktoré ho otvorí. */
const PANELS = (id) => [
  ["pridat-suroviny", `/recipes/r/${RECEPT}`, (p) => p.getByRole("button", { name: /^Pridať/ }).last().click()],
  ["naplanovat", `/recipes/r/${RECEPT}`, (p) => p.getByRole("button", { name: "Naplánovať" }).first().click()],
  ["menu-zoznamu", `/lists/${id.list}`, (p) => p.getByRole("button", { name: "Možnosti zoznamu" }).click()],
  ["detail-polozky", `/lists/${id.list}`, (p) => p.locator(".bhm .lst .row, .bhm .item").first().click()],
  ["nova-domacnost", "/more", (p) => p.getByText("Nová domácnosť").first().click()],
  ["rozpocet", "/more", (p) => p.getByText("Mesačný rozpočet").first().click()],
  ["o-aplikacii", "/more", (p) => p.getByText("O aplikácii").first().click()],
  ["export", "/more", (p) => p.getByText("Export údajov").first().click()],
  id.receipt && ["uprava-blocku", `/receipts/${id.receipt}`, async (p) => { await p.getByRole("button", { name: "Ďalšie akcie" }).first().click(); await p.waitForTimeout(500); await p.getByText("Upraviť bloček").click(); }],
  id.receipt && ["menu-blocku", `/receipts/${id.receipt}`, (p) => p.getByRole("button", { name: "Ďalšie akcie" }).first().click()],
].filter(Boolean);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const id = await ids();
  const b = await chromium.launch();
  const W = Number(process.env.W) || 390, H = Number(process.env.H) || 844;
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: "sk-SK", serviceWorkers: "block", colorScheme: process.env.DARK ? "dark" : "light" });
  await ctx.addInitScript((dark) => { try { localStorage.setItem("bh.help", JSON.stringify({ started: true, off: true, firstHidden: true })); if (dark) { localStorage.setItem("bh.theme", "dark"); localStorage.setItem("bh.style", "jantar"); } } catch { /* */ } }, !!process.env.DARK);
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(`js: ${e.message}`));
  await p.goto(`${BASE}/auth`, { waitUntil: "networkidle" });
  await p.locator('input[type="email"]').fill(process.env.E2E_EMAIL);
  await p.locator('input[type="password"]').first().fill(process.env.E2E_PASSWORD);
  await p.locator('form button[type="submit"]').click();
  await p.waitForURL((u) => !u.pathname.startsWith("/auth"));
  const report = {};
  let problems = 0;
  for (const [n, route, open] of PANELS(id)) {
    errs.length = 0;
    try {
      await p.goto(BASE + route, { waitUntil: "networkidle" });
      await p.waitForTimeout(1200);
      await open(p);
      await p.waitForTimeout(1000);
      const found = (await p.evaluate(CHECK)).filter((x) => x[0] !== "overlap" || !/TESTOVACIE/.test(x.join(" ")));
      for (const e of errs) found.push(["error", e]);
      await p.screenshot({ path: path.join(OUT, `${n}.png`) });
      if (found.length) { report[n] = found; problems += found.length; }
      console.log(`${found.length ? "✗" : "✓"} ${n}${found.length ? " – " + found.map((x) => x.slice(0, 2).join(" ")).join(" | ") : ""}`);
      await p.keyboard.press("Escape");
    } catch (e) {
      report[n] = [["notOpened", e.message.split("\n")[0]]];
      console.log(`? ${n} – panel sa neotvoril: ${e.message.split("\n")[0]}`);
    }
  }
  await b.close();
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 1));
  console.log(`\n${PANELS(id).length} panelov, nálezov: ${problems}. Fotky: ${OUT}`);
})().catch((e) => { console.error(e); process.exit(2); });
