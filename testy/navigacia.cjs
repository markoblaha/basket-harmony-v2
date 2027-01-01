/**
 * Navigácia medzi záložkami (rad obrazoviek každej záložky, ako v appkách iPhonu) – nič nezapisuje do databázy.
 * Overuje: Späť vedie tam, odkiaľ obrazovka bola otvorená (Domov / Nákupy / Recepty), svieti správna záložka,
 * ťuk na inú záložku ju otvorí tam, kde bola opustená, ťuk na aktívnu záložku vráti na jej začiatok.
 *
 * Spustenie: E2E_EMAIL=… E2E_PASSWORD=… node testy/navigacia.cjs [adresa] [priečinok na fotky]
 * Testovací účet je v trezore testovacej DB (e2e_test_email, e2e_test_password).
 */
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const BASE = (process.argv[2] || "https://design-v2-mobile-redesign-basket-harmony-v2.markoblaha.workers.dev").replace(/\/$/, "");
const OUT = process.argv[3] || path.join(__dirname, "vysledky", "navigacia");
const { E2E_EMAIL: EMAIL, E2E_PASSWORD: PASSWORD } = process.env;
if (!EMAIL || !PASSWORD) {
  console.error("Chýba E2E_EMAIL alebo E2E_PASSWORD (testovací účet z trezoru testovacej DB).");
  process.exit(2);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: "sk-SK" });
  await ctx.addInitScript(() => {
    localStorage.setItem("bh.locale", "sk");
    localStorage.setItem("bh.help", JSON.stringify({ started: true, off: true, firstHidden: true }));
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(`js: ${e.message}`));
  let n = 0;
  let failed = 0;
  const step = async (title, fn) => {
    n++;
    try {
      await fn();
      await page.screenshot({ path: path.join(OUT, `${String(n).padStart(2, "0")}.png`) });
      console.log(`✓ ${n}. ${title}`);
    } catch (e) {
      failed++;
      await page.screenshot({ path: path.join(OUT, `${String(n).padStart(2, "0")}-CHYBA.png`) });
      console.log(`✗ ${n}. ${title}\n  ${String(e.message).split("\n")[0]}`);
    }
  };
  const path_ = () => new URL(page.url()).pathname + new URL(page.url()).search;
  const expectPath = async (re) => {
    await page.waitForFunction((src) => new RegExp(src).test(location.pathname + location.search), re.source, { timeout: 8000 });
  };
  const activeTab = async () => (await page.locator("nav.tabbar button.on").textContent({ timeout: 5000 })).trim();
  const expectTab = async (name) => {
    const t = await activeTab();
    if (!t.startsWith(name)) throw new Error(`svieti „${t}“, čakal som „${name}“`);
  };
  const backLabel = async () => (await page.locator("button.back").first().textContent({ timeout: 8000 })).trim();
  // Adresa sa mení skôr než obrazovka – názov sa počká (najviac 5 s).
  const expectBack = async (label) => {
    let l = "";
    for (let i = 0; i < 25; i++) {
      l = await backLabel().catch(() => "");
      if (l === label) return;
      await page.waitForTimeout(200);
    }
    throw new Error(`Späť ukazuje „${l}“, čakal som „${label}“`);
  };
  const noBack = () => page.locator("button.back").waitFor({ state: "detached", timeout: 5000 }).catch(() => { throw new Error("začiatok záložky nemá mať Späť"); });
  const back = () => page.locator("button.back").first().click();
  const tab = (name) => page.locator("nav.tabbar button", { hasText: name }).click();
  const settle = () => page.waitForTimeout(500);
  page.setDefaultTimeout(10000);

  await step("prihlásenie", async () => {
    await page.goto(`${BASE}/auth`, { waitUntil: "networkidle" });
    await page.locator('input[type="email"]').fill(EMAIL);
    await page.locator('input[type="password"]').first().fill(PASSWORD);
    await page.locator('form button[type="submit"]').click();
    await page.waitForURL((u) => !u.pathname.startsWith("/auth"), { timeout: 20000 });
    await page.locator(".hgrp").first().waitFor({ timeout: 15000 });
  });

  await step("Domov → zoznam → Späť „Domov“ → Domov", async () => {
    await page.locator('button.hit[aria-label^="Zoznam "]').first().click();
    await expectPath(/^\/lists\/[^/]+$/);
    await expectBack("Domov");
    await back();
    await expectPath(/^\/$/);
    await settle();
    await expectTab("Domov");
  });

  await step("Domov → Všetky → Nákupy v rade Domova (Späť „Domov“, svieti Domov) → Domov", async () => {
    await page.locator(".hgrp button", { hasText: "Všetky" }).click();
    await expectPath(/^\/lists$/);
    await settle();
    await expectTab("Domov");
    await expectBack("Domov");
    // zoznam otvorený odtiaľto → Späť „Nákupy“ → Nákupy (stále v rade Domova)
    await page.locator(".lcard").first().click({ position: { x: 60, y: 30 } });
    await expectPath(/^\/lists\/[^/]+$/);
    await expectBack("Nákupy");
    await back();
    await expectPath(/^\/lists$/);
    await back();
    await expectPath(/^\/$/);
  });

  await step("Domov → Celý týždeň → Recepty (Týždeň) → Späť → Domov", async () => {
    await page.locator(".hgrp button", { hasText: "Celý týždeň" }).click();
    await expectPath(/^\/recipes\?t=plan$/);
    await settle();
    await expectTab("Domov");
    await expectBack("Domov");
    await back();
    await expectPath(/^\/$/);
  });

  await step("Nákupy → zoznam → Späť „Nákupy“ → Nákupy (svieti Nákupy)", async () => {
    await tab("Nákupy");
    await expectPath(/^\/lists$/);
    await settle();
    await noBack();
    await page.locator(".lcard").first().click({ position: { x: 60, y: 30 } });
    await expectPath(/^\/lists\/[^/]+$/);
    await expectBack("Nákupy");
    await back();
    await expectPath(/^\/lists$/);
    await settle();
    await expectTab("Nákupy");
  });

  await step("Recepty → recept → Späť „Recepty“ → Recepty", async () => {
    await tab("Recepty");
    await expectPath(/^\/recipes$/);
    await page.locator(".rcard, button.rc, [class*=rcard]").first().click();
    await expectPath(/^\/recipes\/r\//);
    await expectBack("Recepty");
    await back();
    await expectPath(/^\/recipes$/);
    await settle();
    await expectTab("Recepty");
  });

  await step("Recepty → Ochutnávač → Zavrieť → Recepty", async () => {
    await page.locator("button.tentry").first().click();
    await expectPath(/^\/recipes\/taste$/);
    const ok = page.locator("button", { hasText: "Rozumiem" });
    if (await ok.waitFor({ timeout: 5000 }).then(() => true, () => false)) await ok.click();
    await page.locator('button[aria-label="Zavrieť Ochutnávač"]').click();
    await expectPath(/^\/recipes$/);
  });

  await step("Nákupy → História → Domov → Nákupy: vráti Históriu (Späť „Nákupy“); ťuk na Nákupy → začiatok", async () => {
    await tab("Nákupy");
    await expectPath(/^\/lists$/);
    await page.locator("button.histrow").click();
    await expectPath(/^\/history$/);
    await expectBack("Nákupy");
    await tab("Domov");
    await expectPath(/^\/$/);
    await tab("Nákupy");
    await expectPath(/^\/history$/);
    await settle();
    await expectTab("Nákupy");
    await expectBack("Nákupy");
    await tab("Nákupy");
    await expectPath(/^\/lists$/);
    // a Späť prehliadača z Nákupov nevedie späť do Histórie (je to začiatok radu)
    await noBack();
  });

  await step("Viac z Nákupov: svieti Nákupy, Späť „Nákupy“", async () => {
    await page.locator("button.mebtn").click();
    await expectPath(/^\/more$/);
    await settle();
    await expectTab("Nákupy");
    await expectBack("Nákupy");
    await back();
    await expectPath(/^\/lists$/);
  });

  await step("otvorenie priamo na zozname (odkaz) → Späť „Nákupy“ → Nákupy", async () => {
    await page.locator(".lcard").first().click({ position: { x: 60, y: 30 } });
    await expectPath(/^\/lists\/[^/]+$/);
    const url = page.url();
    const p2 = await ctx.newPage();
    await p2.goto(url, { waitUntil: "networkidle" });
    const l = (await p2.locator("button.back").first().textContent({ timeout: 10000 })).trim();
    if (l !== "Nákupy") throw new Error(`Späť ukazuje „${l}“`);
    await p2.locator("button.back").first().click();
    await p2.waitForFunction(() => location.pathname === "/lists", null, { timeout: 8000 });
    await p2.close();
  });

  if (errs.length) console.log("chyby JS:", errs.join(" | "));
  console.log(failed || errs.length ? `NÁLEZY: ${failed} krokov zlyhalo, ${errs.length} chýb JS` : `OK ${n}/${n}`);
  await browser.close();
  process.exit(failed || errs.length ? 1 : 0);
})();
