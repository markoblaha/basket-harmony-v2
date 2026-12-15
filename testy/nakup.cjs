/**
 * Tok nákupu cez obrazovky, ako ho robí človek: nový zoznam → 3 položky (písaním) → Nakupovať →
 * Dokončiť skôr („Ukončiť nákup?“, Späť) → Domov počas nákupu (zoznam len v „Aktívne nákupy“) → „Ukončiť nákup?“ →
 * Upraviť zoznam (doplniť banány, vrátiť položku z košíka, Pokračovať) → zvyšok do košíka → koncová obrazovka s taškou sama → Späť k nákupu →
 * Dokončiť nákup → Bloček neskôr (Domov rozsvieti pásik chýbajúcich bločkov) → zoznam je v Histórii nákupov.
 * Zapisuje do testovacej databázy (vznikne zoznam „Tok nákupu …“ v testovacej domácnosti).
 *
 * Spustenie: E2E_EMAIL=… E2E_PASSWORD=… node testy/nakup.cjs [adresa] [priečinok na fotky]
 * Testovací účet je v trezore testovacej DB (e2e_test_email, e2e_test_password).
 */
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const BASE = (process.argv[2] || "https://design-v2-mobile-redesign-basket-harmony-v2.markoblaha.workers.dev").replace(/\/$/, "");
const OUT = process.argv[3] || path.join(__dirname, "vysledky", "nakup");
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
  page.on("response", (r) => { if (r.status() >= 400 && /supabase\.co/.test(r.url())) errs.push(`http ${r.status()}: ${r.url().replace(/\?.*/, "").slice(-70)}`); });

  const name = `Tok nákupu ${new Date().toISOString().slice(5, 19).replace("T", " ")}`;
  const items = ["mlieko", "chlieb", "2 jablká"];
  let n = 0;
  const step = async (title, fn) => {
    n++;
    try {
      await fn();
      await page.screenshot({ path: path.join(OUT, `${String(n).padStart(2, "0")}.png`) });
      console.log(`✓ ${n}. ${title}`);
    } catch (e) {
      await page.screenshot({ path: path.join(OUT, `${String(n).padStart(2, "0")}-CHYBA.png`) });
      console.log(`✗ ${n}. ${title}\n  ${String(e.message).split("\n")[0]}`);
      if (errs.length) console.log("  chyby:", errs.join(" | "));
      await browser.close();
      process.exit(1);
    }
  };

  await step("prihlásenie", async () => {
    await page.goto(`${BASE}/auth`, { waitUntil: "networkidle" });
    await page.locator('input[type="email"]').fill(EMAIL);
    await page.locator('input[type="password"]').first().fill(PASSWORD);
    await page.locator('form button[type="submit"]').click();
    await page.waitForURL((u) => !u.pathname.startsWith("/auth"), { timeout: 20000 });
  });
  await step("ukončenie rozbehnutého nákupu z minulého behu (ak je)", async () => {
    // Človek môže naraz nakupovať len jeden zoznam – zvyšok po prerušenom teste by zablokoval „Nakupovať“.
    const env = Object.fromEntries(fs.readFileSync(path.join(__dirname, "..", ".env.staging"), "utf8").split("\n").filter((l) => /^VITE_/.test(l)).map((l) => l.split(/=(.*)/s).slice(0, 2)));
    const url = env.VITE_SUPABASE_URL, key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
    const tok = await fetch(`${url}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: key, "Content-Type": "application/json" }, body: JSON.stringify({ email: EMAIL, password: PASSWORD }) }).then((r) => r.json());
    const h = { apikey: key, Authorization: `Bearer ${tok.access_token}`, "Content-Type": "application/json" };
    const me = tok.user.id;
    const live = await fetch(`${url}/rest/v1/shopping_sessions?select=id&status=eq.ACTIVE&shopper_id=eq.${me}`, { headers: h }).then((r) => r.json());
    for (const s of live) await fetch(`${url}/rest/v1/rpc/end_shopping`, { method: "POST", headers: h, body: JSON.stringify({ p_session_id: s.id }) });
    if (live.length) console.log(`  ukončené: ${live.length}`);
  });
  await step(`nový zoznam „${name}“`, async () => {
    await page.goto(`${BASE}/lists`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Nový zoznam" }).first().click();
    await page.getByPlaceholder("Napr. Víkendový nákup alebo Metro").fill(name);
    await page.getByRole("button", { name: `Vytvoriť „${name}“` }).click();
    await page.waitForURL(/\/lists\/[0-9a-f-]{36}/, { timeout: 15000 });
    await page.waitForLoadState("networkidle");
  });
  await step(`pridanie položiek: ${items.join(", ")}`, async () => {
    const box = page.locator('input[enterkeyhint="done"]').last();
    for (const it of items) {
      await box.click();
      await box.fill(it);
      await box.press("Enter");
      await page.waitForTimeout(700);
    }
    await box.blur();
    for (const w of ["Mlieko", "Chlieb", "Jablká"]) await page.locator(".lst .row", { hasText: w }).first().waitFor({ timeout: 10000 });
  });
  await step("Nakupovať", async () => {
    await page.getByRole("button", { name: /Nakupovať/ }).first().click();
    await page.getByRole("button", { name: /Odškrtni|Dokončiť nákup/ }).first().waitFor({ timeout: 10000 });
  });
  await step("Dokončiť pred poslednou položkou → „Ukončiť nákup?“ → Späť k nákupu", async () => {
    // dve položky do košíka, tretia ostane – ručné ukončenie ukáže pokojnú obrazovku s voľbou „nechať na budúce“
    for (let i = 0; i < 2; i++) {
      await page.locator('.lst [role="checkbox"][aria-checked="false"]').first().click();
      await page.waitForTimeout(1500);
    }
    await page.getByRole("button", { name: /Dokončiť nákup · ešte 1/ }).click();
    await page.getByRole("region", { name: "Ukončiť nákup?" }).getByText("Nechať v zozname na budúce").waitFor({ timeout: 5000 });
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(OUT, "koniec-rucne.png") });
    await page.getByRole("button", { name: "Späť k nákupu" }).click();
    await page.getByRole("region", { name: "Ukončiť nákup?" }).waitFor({ state: "detached", timeout: 5000 });
  });
  await step("Domov počas nákupu: zoznam je len v „Aktívne nákupy“, nie aj v skupine Nákupy", async () => {
    const url = page.url();
    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    await page.getByText("Aktívne nákupy").waitFor({ timeout: 10000 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT, "domov-pocas-nakupu.png") });
    const inLive = await page.locator(".hgroup, section").filter({ hasText: "Aktívne nákupy" }).count();
    if (!inLive) throw new Error("chýba skupina Aktívne nákupy");
    // skupina Nákupy (ak je) nesmie ukazovať tento zoznam
    const shopGroup = page.locator("section, .hgroup").filter({ has: page.getByText("Nákupy", { exact: true }) });
    for (let i = 0; i < (await shopGroup.count()); i++) {
      const txt = await shopGroup.nth(i).innerText();
      if (!txt.includes("Aktívne nákupy") && txt.includes(name)) throw new Error("zoznam je aj v skupine Nákupy");
    }
    await page.goto(url, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Dokončiť nákup · ešte 1/ }).waitFor({ timeout: 10000 });
  });
  await step("„Ukončiť nákup?“ → Upraviť zoznam → doplniť banány, vrátiť chlieb z košíka → Pokračovať", async () => {
    await page.getByRole("button", { name: /Dokončiť nákup · ešte 1/ }).click();
    const fin = page.getByRole("region", { name: "Ukončiť nákup?" });
    await fin.waitFor({ timeout: 5000 });
    await page.waitForTimeout(1200);
    await fin.getByRole("button", { name: "Upraviť zoznam" }).click();
    await page.getByText("Nákup beží. Doplň alebo uprav položky").waitFor({ timeout: 5000 });
    const box = page.locator('input[enterkeyhint="done"]').last();
    await box.click();
    await box.fill("banány");
    await box.press("Enter");
    await page.waitForTimeout(900);
    await box.blur();
    await page.locator(".lst .row", { hasText: "Banány" }).first().waitFor({ timeout: 10000 });
    await page.locator(".done-lst .row", { hasText: "Chlieb" }).getByRole("button", { name: "Vrátiť do zoznamu" }).click();
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(OUT, "uprava-pocas-nakupu.png") });
    await page.getByRole("button", { name: /^Pokračovať/ }).first().click();
    for (const w of ["Banány", "Chlieb"]) await page.locator('.lst [role="checkbox"]', { hasText: w }).first().waitFor({ timeout: 8000 });
    await page.getByRole("button", { name: /Dokončiť nákup · ešte 3/ }).waitFor({ timeout: 5000 });
  });
  await step("lišta nákupu: Upraviť zoznam → Pokračovať", async () => {
    await page.getByRole("button", { name: "Upraviť zoznam" }).click();
    await page.getByText("Nákup beží. Doplň alebo uprav položky").waitFor({ timeout: 5000 });
    await page.getByRole("button", { name: /^Pokračovať/ }).first().click();
    await page.getByRole("button", { name: /Dokončiť nákup · ešte 3/ }).waitFor({ timeout: 5000 });
  });
  await step("posledné položky → sama sa ukáže koncová obrazovka s taškou", async () => {
    for (let i = 0; i < 2; i++) {
      await page.locator('.lst [role="checkbox"][aria-checked="false"]').first().click();
      await page.waitForTimeout(1500);
    }
    await page.locator('.lst [role="checkbox"][aria-checked="false"]').first().click();
    const fin = page.getByRole("region", { name: "Všetko je v taške" });
    await fin.waitFor({ timeout: 8000 });
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(OUT, "koniec-taska-pocas.png") });
    await page.getByRole("button", { name: "Bloček neskôr" }).waitFor({ timeout: 6000 });
    await page.waitForTimeout(800);
    await fin.getByText("4/4").waitFor({ timeout: 3000 });
  });
  await step("Späť k nákupu → košík rozbalený (dá sa vrátiť položka), Dokončiť nákup → taška (ťuk preskočí animáciu)", async () => {
    await page.getByRole("button", { name: "Späť k nákupu" }).click();
    await page.getByRole("button", { name: "Banány – vrátiť z košíka" }).waitFor({ timeout: 5000 });
    await page.getByRole("button", { name: "Dokončiť nákup", exact: true }).click();
    const fin = page.getByRole("region", { name: "Všetko je v taške" });
    await fin.waitFor({ timeout: 5000 });
    await page.mouse.click(196, 300);
    await page.getByRole("button", { name: "Bloček neskôr" }).waitFor({ timeout: 1500 });
  });
  await step("Bloček neskôr → Domov, rozsvieti sa pásik chýbajúcich bločkov s týmto nákupom", async () => {
    await page.getByRole("button", { name: "Bloček neskôr" }).click();
    await page.waitForURL((u) => u.pathname === "/", { timeout: 10000 });
    const card = page.locator(".hrow.warn.hhl");
    await card.waitFor({ timeout: 8000 });
    await card.getByText("Nové").waitFor({ timeout: 3000 });
    await card.getByText(name).waitFor({ timeout: 3000 });
    await page.waitForTimeout(1400);
    await page.screenshot({ path: path.join(OUT, "domov-chyba-blocek.png") });
  });
  await step("zoznam je v Histórii nákupov", async () => {
    await page.goto(`${BASE}/history`, { waitUntil: "networkidle" });
    await page.getByText(name).first().waitFor({ timeout: 10000 });
  });

  await browser.close();
  if (errs.length) {
    console.log("Chyby počas toku:", errs.join(" | "));
    process.exit(1);
  }
  console.log(`Tok nákupu prešiel (${n} krokov). Fotky: ${OUT}`);
})();
