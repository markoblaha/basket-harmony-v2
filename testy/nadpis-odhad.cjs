/**
 * Nadpis nákupu s počtom receptov, karta odhadu a výber zoznamu pri recepte (pokyn majiteľa 15. 12.):
 *  Smash burger → nový zoznam na dnes; Palacinky → nový zoznam na zajtra („Nákup na jeden recept“, recept pod ním)
 *  → Americké pancakes: v okne „Kam pridať“ je pri každom zozname jeho názov a recepty, okno sa zmestí na obrazovku
 *  → zoznam „Nákup na 2 recepty“ → napísaný „Chlieb“ = „+ položky navyše“ v zozname, v Nákupoch aj na Domove
 *  → karta odhadu: suma, Nakupovať cez celú šírku, koľko položiek je bez ceny, žiadne „Iný nákup“
 *  → nakupujem v inom zozname: tu stále Nakupovať a riadok „Nakupuješ aj: …“, ktorý vedie do toho nákupu
 *  → svetlý vzhľad na úzkom telefóne bez pretekania.
 * Zapisuje do testovacej DB (dva zoznamy v testovacej domácnosti; na konci sa nákup ukončí, zoznamy archivujú, plány zrušia).
 *
 * Spustenie: E2E_EMAIL=… E2E_PASSWORD=… node testy/nadpis-odhad.cjs [adresa] [priečinok na fotky]
 */
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const BASE = (process.argv[2] || "https://design-v2-mobile-redesign-basket-harmony-v2.markoblaha.workers.dev").replace(/\/$/, "");
const OUT = process.argv[3] || path.join(__dirname, "vysledky", "nadpis-odhad");
const { E2E_EMAIL: EMAIL, E2E_PASSWORD: PASSWORD } = process.env;
if (!EMAIL || !PASSWORD) {
  console.error("Chýba E2E_EMAIL alebo E2E_PASSWORD (testovací účet z trezoru testovacej DB).");
  process.exit(2);
}
const env = Object.fromEntries(fs.readFileSync(path.join(__dirname, "..", ".env.staging"), "utf8").split("\n").filter((l) => /^VITE_/.test(l)).map((l) => l.split(/=(.*)/s).slice(0, 2)));
const API = env.VITE_SUPABASE_URL, KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY;
const nb = (s) => String(s ?? "").replace(/[  ]/g, " ").replace(/\s+/g, " ").trim();

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const tok = await fetch(`${API}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify({ email: EMAIL, password: PASSWORD }) }).then((r) => r.json());
  const H = { apikey: KEY, Authorization: `Bearer ${tok.access_token}`, "Content-Type": "application/json" };
  const me = tok.user.id;
  const get = (q) => fetch(`${API}/rest/v1/${q}`, { headers: H }).then((r) => r.json());
  const patch = (q, body) => fetch(`${API}/rest/v1/${q}`, { method: "PATCH", headers: H, body: JSON.stringify(body) });
  const rpc = (fn, body) => fetch(`${API}/rest/v1/rpc/${fn}`, { method: "POST", headers: H, body: JSON.stringify(body) }).then(async (r) => { const t = await r.text(); return t ? JSON.parse(t) : null; });
  const since = new Date().toISOString();
  const KEYS = ["smash_burger", "palacinky", "americke_pancakes"];

  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "sk-SK" });
  await ctx.addInitScript(() => {
    localStorage.setItem("bh.locale", "sk");
    localStorage.setItem("bh.help", JSON.stringify({ started: true, off: true, firstHidden: true }));
    if (!localStorage.getItem("bh.theme")) { localStorage.setItem("bh.theme", "dark"); localStorage.setItem("bh.style", "indigo"); }
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(`js: ${e.message}`));
  page.on("response", (r) => { if (r.status() >= 400 && /supabase\.co/.test(r.url())) errs.push(`http ${r.status()}: ${r.url().replace(/\?.*/, "").slice(-70)}`); });

  let A = null, B = null; // A = recepty na zajtra, B = Smash burger na dnes
  let n = 0;
  const cleanup = async () => {
    if (process.env.KEEP) return;
    for (const s of await get(`shopping_sessions?select=id&status=eq.ACTIVE&shopper_id=eq.${me}`)) await rpc("end_shopping", { p_session_id: s.id });
    for (const id of [A, B].filter(Boolean)) await patch(`shopping_lists?id=eq.${id}`, { is_archived: true });
    for (const p of await get(`recipe_plans?select=id,recipe_key&status=eq.PENDING&created_at=gte.${since}`)) if (KEYS.includes(p.recipe_key)) await rpc("set_recipe_plan_status", { p_plan_id: p.id, p_status: "DISMISSED" });
  };
  const fail = async (msg) => {
    await page.screenshot({ path: path.join(OUT, `${String(n).padStart(2, "0")}-CHYBA.png`) }).catch(() => {});
    console.log(`✗ ${n}. ${msg}`);
    if (errs.length) console.log("  chyby:", errs.join(" | "));
    await cleanup();
    await browser.close();
    process.exit(1);
  };
  const step = async (title, fn) => {
    n++;
    try {
      const note = await fn();
      await page.screenshot({ path: path.join(OUT, `${String(n).padStart(2, "0")}.png`) });
      console.log(`✓ ${n}. ${title}${note ? ` – ${note}` : ""}`);
    } catch (e) {
      await fail(`${title}: ${String(e.message || e).split("\n").slice(0, 8).join(" ⏎ ")}`);
    }
  };
  const expect = (cond, msg) => { if (!cond) throw new Error(msg); };
  const until = async (fn, msg, ms = 12_000) => {
    const end = Date.now() + ms;
    let last;
    while (Date.now() < end) {
      last = await fn();
      if (last) return last;
      await page.waitForTimeout(300);
    }
    throw new Error(msg);
  };
  const newList = async (key, day) => {
    await page.goto(`${BASE}/recipes/r/${key}`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Pridať", exact: true }).click();
    await page.getByRole("button", { name: day, exact: true }).click();
    await page.getByRole("button", { name: /Vytvoriť zoznam/ }).click();
    const plan = await until(async () => (await get(`recipe_plans?select=list_id&status=eq.PENDING&recipe_key=eq.${key}&created_at=gte.${since}&order=created_at.desc&limit=1`))[0]?.list_id, `${key}: zoznam nevznikol`, 15000);
    return plan;
  };
  const head = async () => nb(await page.locator(".lhead").first().innerText());

  await step("prihlásenie", async () => {
    for (const s of await get(`shopping_sessions?select=id&status=eq.ACTIVE&shopper_id=eq.${me}`)) await rpc("end_shopping", { p_session_id: s.id });
    for (const p of await get(`recipe_plans?select=id,recipe_key&status=eq.PENDING`)) if (KEYS.includes(p.recipe_key)) await rpc("set_recipe_plan_status", { p_plan_id: p.id, p_status: "DISMISSED" });
    await page.goto(`${BASE}/auth`, { waitUntil: "networkidle" });
    await page.locator('input[type="email"]').fill(EMAIL);
    await page.locator('input[type="password"]').first().fill(PASSWORD);
    await page.locator('form button[type="submit"]').click();
    await page.waitForURL((u) => !u.pathname.startsWith("/auth"), { timeout: 20000 });
  });

  await step("Smash burger → nový zoznam na dnes; Palacinky → nový zoznam na zajtra = „Nákup na jeden recept“", async () => {
    B = await newList("smash_burger", "Dnes");
    A = await newList("palacinky", "Zajtra");
    await page.goto(`${BASE}/lists/${A}`, { waitUntil: "networkidle" });
    const h = await until(async () => { const x = await head(); return /^Nákup na jeden recept/.test(x) ? x : null; }, `nadpis zoznamu nie je „Nákup na jeden recept“: ${await head()}`);
    expect(!/položky navyše/.test(h), `bez vlastných položiek je v nadpise „položky navyše“: ${h}`);
    return h;
  });

  await step("Americké pancakes: „Kam pridať“ ukazuje pri zoznamoch ich recepty a zmestí sa na obrazovku", async () => {
    await page.goto(`${BASE}/recipes/r/americke_pancakes`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Pridať", exact: true }).click();
    const opts = page.locator("[role=dialog] .lp-o");
    await opts.first().waitFor({ timeout: 8000 });
    const texts = (await opts.allInnerTexts()).map(nb);
    const a = texts.find((x) => /Palacinky/.test(x));
    const b = texts.find((x) => /Smash burger/.test(x));
    expect(a && /Nákup na jeden recept/.test(a) && /zajtra/.test(a), `riadok zoznamu s Palacinkami: ${texts.join(" | ")}`);
    expect(b && /dnes/.test(b), `riadok zoznamu so Smash burgrom: ${texts.join(" | ")}`);
    expect(await page.locator("[role=dialog] .lp-o .lp-ph i").count() >= 2, "pri zoznamoch nie sú fotky receptov");
    await opts.filter({ hasText: "Palacinky" }).first().click();
    expect((await opts.filter({ hasText: "Palacinky" }).first().getAttribute("aria-checked")) === "true", "zoznam sa nevybral");
    const foot = await page.getByRole("button", { name: /^Pridať do „Nákup na jeden recept/ }).last().boundingBox();
    expect(foot && foot.y + foot.height <= 852, `tlačidlo Pridať je mimo obrazovky (y ${foot && Math.round(foot.y)})`);
    await page.screenshot({ path: path.join(OUT, "vyber-zoznamu.png") });
    await page.getByRole("button", { name: /^Pridať do „Nákup na jeden recept/ }).last().click();
    await until(async () => (await get(`recipe_plans?select=list_id&status=eq.PENDING&recipe_key=eq.americke_pancakes&created_at=gte.${since}`))[0]?.list_id === A, "pancakes sa nepridali do zoznamu", 15000);
    return texts.join(" | ");
  });

  await step("Zoznam: „Nákup na 2 recepty“; po napísaní „Chlieb“ „+ položky navyše“", async () => {
    await page.goto(`${BASE}/lists/${A}`, { waitUntil: "networkidle" });
    await until(async () => (await head()).startsWith("Nákup na 2 recepty"), `nadpis: ${await head()}`);
    expect(!/položky navyše/.test(await head()), `bez vlastných položiek: ${await head()}`);
    const input = page.locator(".bb-dock form.field input").first();
    await input.click();
    await input.fill("Chlieb");
    await input.press("Enter");
    await page.keyboard.press("Escape").catch(() => {});
    const h = await until(async () => { const x = await head(); return /^Nákup na 2 recepty \+ položky navyše/.test(x) ? x : null; }, `nadpis po pridaní chleba: ${await head()}`);
    await page.locator(".lhead").screenshot({ path: path.join(OUT, "nadpis.png") });
    return h;
  });

  await step("Karta odhadu: suma, Nakupovať cez celú šírku, položky bez ceny, žiadne „Iný nákup“", async () => {
    await page.mouse.click(5, 300);
    const card = page.locator(".card.est");
    const t = nb(await card.innerText());
    expect(/^Odhad nákupu \d+ polož/.test(t), `hlavička karty: ${t}`);
    expect(!/Iný nákup/.test(t), `v karte je „Iný nákup“: ${t}`);
    const btn = card.getByRole("button", { name: "Nakupovať" });
    const [cb, bb] = [await card.boundingBox(), await btn.boundingBox()];
    expect(bb && cb && bb.width >= cb.width - 48, `Nakupovať nie je cez celú šírku (${Math.round(bb?.width)} z ${Math.round(cb?.width)} px)`);
    const priced = /~\d+ €/.test(t);
    if (priced) expect(/bez ceny|všetky ceny/.test(t), `karta nehovorí, koľko položiek je bez ceny: ${t}`);
    await card.screenshot({ path: path.join(OUT, "odhad.png") });
    return t;
  });

  await step("Nakupujem v inom zozname: tu stále Nakupovať a „Nakupuješ aj: …“ vedie do toho nákupu", async () => {
    await rpc("start_shopping", { p_list_id: B });
    await page.reload({ waitUntil: "networkidle" });
    const also = page.locator(".card.est .est-also");
    await also.waitFor({ timeout: 10000 });
    const t = nb(await also.innerText());
    expect(/^Nakupuješ aj: Nákup na jeden recept/.test(t), `riadok „Nakupuješ aj“: ${t}`);
    expect(await page.locator(".card.est").getByRole("button", { name: "Nakupovať" }).count(), "pri nákupe inde chýba Nakupovať");
    await page.locator(".card.est").screenshot({ path: path.join(OUT, "odhad-nakupujes-aj.png") });
    await also.click();
    await page.waitForURL((u) => u.pathname.endsWith(`/lists/${B}`), { timeout: 10000 });
    for (const s of await get(`shopping_sessions?select=id&status=eq.ACTIVE&shopper_id=eq.${me}`)) await rpc("end_shopping", { p_session_id: s.id });
    return t;
  });

  await step("Nákupy a Domov: „Nákup na 2 recepty + položky navyše“ s receptmi pod ním", async () => {
    await page.goto(`${BASE}/lists`, { waitUntil: "networkidle" });
    const card = page.locator(".lca", { hasText: "Americké pancakes" }).first();
    await until(async () => /Nákup na 2 recepty \+ položky navyše/.test(nb(await card.innerText())), `karta v Nákupoch: ${nb(await card.innerText().catch(() => ""))}`);
    const one = nb(await page.locator(".lca", { hasText: "Smash burger" }).first().innerText());
    expect(/^\S+ \d+ Nákup na jeden recept/.test(one) || /Nákup na jeden recept/.test(one), `karta Smash burgra: ${one}`);
    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    const home = await until(async () => { const x = nb(await page.locator(".hhero, .hrow", { hasText: "Americké pancakes" }).first().innerText().catch(() => "")); return /Nákup na 2 recepty \+ položky navyše/.test(x) ? x : null; }, "na Domove chýba „Nákup na 2 recepty + položky navyše“");
    await page.screenshot({ path: path.join(OUT, "domov.png") });
    return home;
  });

  await step("Svetlý vzhľad, 360 px: nadpis a karta odhadu bez pretekania", async () => {
    await page.evaluate(() => { localStorage.setItem("bh.theme", "light"); localStorage.setItem("bh.style", "indigo"); });
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto(`${BASE}/lists/${A}`, { waitUntil: "networkidle" });
    await page.locator(".card.est").waitFor();
    await page.waitForTimeout(600);
    const over = await page.evaluate(() => [...document.querySelectorAll(".lhead, .lhead *, .card.est, .card.est *")].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== "hidden" && !e.classList.contains("grow")).map((e) => e.className || e.tagName));
    expect(!over.length, `pretekajú: ${over.join(", ")}`);
    const card = await page.locator(".card.est").boundingBox();
    expect(card && card.x >= 0 && card.x + card.width <= 360, "karta odhadu je širšia ako obrazovka");
    await page.screenshot({ path: path.join(OUT, "svetly-360.png") });
    await page.evaluate(() => { localStorage.setItem("bh.theme", "dark"); localStorage.setItem("bh.style", "indigo"); });
  });

  if (errs.length) await fail(`chyby počas behu: ${errs.join(" | ")}`);
  await cleanup();
  await browser.close();
  console.log(`\nHotovo: ${n} krokov, všetko v poriadku.`);
})();
