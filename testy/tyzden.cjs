/**
 * Týždeň – celý kruh tak, ako ho prejde človek, frontend aj databáza naraz:
 *  budúci týždeň → Navrhnúť jedlá → vymeniť a vynechať → Naplánovať (DB: presne zobrazené jedlá a dni) → Vrátiť (DB: zrušené) →
 *  znova naplánovať 2 jedlá → samo sa ponúkne rozdelenie → Vytvoriť (DB: každý recept v zozname s dňom pred varením) →
 *  nákup → „Máš nakúpené na N jedál“ → v Týždni „všetko máš“ → varenie → koncová obrazovka s pásom týždňa (DB: uvarené) →
 *  fajka na Domove aj v Týždni → stará adresa /health vedie do Týždňa.
 * Zapisuje do testovacej DB; na konci zruší plány a archivuje zoznamy. Dokončený nákup a uvarené jedlo ostanú v histórii.
 * Nespúšťať naraz s testom nakup.cjs ani recepty*.cjs (rovnaký účet, naraz beží len jeden nákup).
 *
 * Spustenie: E2E_EMAIL=… E2E_PASSWORD=… node testy/tyzden.cjs [adresa] [priečinok na fotky]
 */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = (process.argv[2] || "http://127.0.0.1:5173").replace(/\/$/, "");
const OUT = process.argv[3] || path.join(require("os").tmpdir(), "bh-tyzden");
const { E2E_EMAIL: EMAIL, E2E_PASSWORD: PASSWORD } = process.env;
if (!EMAIL || !PASSWORD) { console.error("Chýba E2E_EMAIL a E2E_PASSWORD"); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });

const env = Object.fromEntries(fs.readFileSync(path.join(__dirname, "..", ".env.staging"), "utf8").split("\n").filter((l) => /^VITE_/.test(l)).map((l) => l.split(/=(.*)/s).slice(0, 2)));
const API = env.VITE_SUPABASE_URL, KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY;
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

(async () => {
  const tok = await fetch(`${API}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify({ email: EMAIL, password: PASSWORD }) }).then((r) => r.json());
  if (!tok.access_token) { console.error("Prihlásenie do testovacej DB zlyhalo"); process.exit(2); }
  const H = { apikey: KEY, Authorization: `Bearer ${tok.access_token}`, "Content-Type": "application/json", Prefer: "return=representation" };
  const call = async (method, q, body) => { const r = await fetch(`${API}/rest/v1/${q}`, { method, headers: H, body: body && JSON.stringify(body) }); const x = await r.text(); if (!r.ok) throw new Error(`${q}: ${x}`); return x ? JSON.parse(x) : null; };
  const get = (q) => call("GET", q);
  const since = new Date().toISOString();
  const mine = []; // zoznamy vytvorené testom
  const plans = () => get(`recipe_plans?select=id,recipe_key,recipe_name,planned_on,meal,list_id&status=eq.PENDING&created_at=gte.${since}&order=planned_on`);

  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, locale: "sk-SK", reducedMotion: "reduce" });
  await ctx.addInitScript(([k, v]) => {
    localStorage.setItem(k, v);
    localStorage.setItem("bh.locale", "sk");
    localStorage.setItem("bh.help", JSON.stringify({ started: true, off: true, firstHidden: true }));
  }, [`sb-${new URL(API).hostname.split(".")[0]}-auth-token`, JSON.stringify(tok)]);
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(`js: ${e.message}`));
  page.on("response", (r) => { if (r.status() >= 400 && /supabase\.co/.test(r.url())) errs.push(`http ${r.status()}: ${r.url().replace(/\?.*/, "").slice(-70)}`); });

  let n = 0;
  const cleanup = async () => {
    for (const p of await plans()) await call("POST", "rpc/set_recipe_plan_status", { p_plan_id: p.id, p_status: "DISMISSED" });
    for (const id of mine) await call("PATCH", `shopping_lists?id=eq.${id}`, { is_archived: true });
    for (const s of await get(`shopping_sessions?select=id&status=eq.ACTIVE&shopper_id=eq.${tok.user.id}`)) await call("POST", "rpc/end_shopping", { p_session_id: s.id });
  };
  const step = async (title, fn) => {
    n++;
    try {
      const note = await fn();
      await page.screenshot({ path: path.join(OUT, `${String(n).padStart(2, "0")}.png`) });
      console.log(`✓ ${n}. ${title}${note ? ` – ${note}` : ""}`);
    } catch (e) {
      await page.screenshot({ path: path.join(OUT, `${String(n).padStart(2, "0")}-CHYBA.png`) });
      console.log(`✗ ${n}. ${title}: ${e.message.replace(/\n/g, " ⏎ ").slice(0, 400)}`);
      if (errs.length) console.log("  chyby:", errs.join(" | "));
      await cleanup();
      await browser.close();
      process.exit(1);
    }
  };
  const until = async (fn, msg, ms = 15000) => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error(msg); await page.waitForTimeout(300); } };
  const expect = (ok, msg) => { if (!ok) throw new Error(msg); };

  const week = async (w) => { await page.goto(`${BASE}/recipes?t=plan${w ? `&w=${w}` : ""}`, { waitUntil: "domcontentloaded" }); await page.locator(".wk-nav b").waitFor({ timeout: 30000 }); };
  const names = () => page.locator(".wks-r .tx > b").allInnerTexts();
  const drop = async (keep) => { while ((await page.locator(".wks-r").count()) > keep) await page.locator(".wks-r").last().getByRole("button", { name: /^Vynechať/ }).click(); };

  await step("Budúci týždeň → Navrhnúť jedlá: každý voľný deň iné jedlo; Vymeniť zmení len jeden riadok", async () => {
    await week(1);
    await page.locator(".wk-sug").click({ timeout: 20000 });
    await page.locator(".wks-r").first().waitFor({ timeout: 20000 });
    const before = await names();
    expect(new Set(before).size === before.length && before.length >= 2, before.join(" | "));
    await page.locator(".wks-r").first().getByRole("button", { name: /^Vymeniť/ }).click();
    const after = await until(async () => { const x = await names(); return x[0] !== before[0] ? x : null; }, "jedlo sa nevymenilo");
    expect(after.slice(1).join() === before.slice(1).join(), "vymenili sa aj iné riadky");
    return `${before.length} jedál, ${before[0]} → ${after[0]}`;
  });
  await step("Vynechať, Naplánovať (DB = čo bolo na obrazovke) a Vrátiť (DB: zrušené, rozdelenie sa zavrie)", async () => {
    await drop(3);
    await page.getByRole("button", { name: /^Naplánovať 3/ }).click();
    const p = await until(async () => { const x = await plans(); return x.length === 3 ? x : null; }, "v databáze nie sú 3 jedlá");
    expect(p.every((x) => x.planned_on > day(0) && x.meal && !x.list_id) && new Set(p.map((x) => x.planned_on)).size === 3, JSON.stringify(p));
    await page.locator(".sl-trip").first().waitFor({ timeout: 10000 });
    await page.getByRole("button", { name: "Vrátiť" }).click();
    await until(async () => (await plans()).length === 0, "Vrátiť jedlá nezrušilo");
    await page.locator(".sl-trip").first().waitFor({ state: "detached", timeout: 10000 });
    return p.map((x) => x.recipe_name).join(", ");
  });
  let shopList;
  await step("Naplánovať 2 → rozdelenie sa otvorí samo → Vytvoriť (DB: recept v zozname, nákup pred varením)", async () => {
    await page.locator(".wk-sug").click();
    await page.locator(".wks-r").first().waitFor({ timeout: 20000 });
    await drop(2);
    await page.getByRole("button", { name: /^Naplánovať 2/ }).click();
    await page.locator(".sl-trip").first().waitFor({ timeout: 15000 });
    await page.screenshot({ path: path.join(OUT, "03-rozdelenie.png") });
    await page.getByRole("button", { name: /^Vytvoriť/ }).click();
    await page.waitForURL((u) => u.pathname === "/", { timeout: 20000 });
    const p = await until(async () => { const x = await plans(); return x.length === 2 && x.every((y) => y.list_id) ? x : null; }, "recepty nie sú v zoznamoch");
    const ids = [...new Set(p.map((x) => x.list_id))];
    const lists = await get(`shopping_lists?select=id,planned_for,created_at&id=in.(${ids})`);
    mine.push(...lists.filter((l) => l.created_at >= since).map((l) => l.id));
    expect(mine.length === ids.length, "recept šiel do cudzieho zoznamu");
    for (const x of p) { const l = lists.find((y) => y.id === x.list_id); expect(l.planned_for && l.planned_for <= x.planned_on, `${x.recipe_name}: nákup ${l.planned_for}, varenie ${x.planned_on}`); }
    shopList = ids[0];
    return lists.map((l) => l.planned_for).sort().join(", ");
  });
  let cooked;
  await step("Nákup: koncová obrazovka povie, na koľko jedál je nakúpené; v Týždni je jedlo „všetko máš“", async () => {
    const mineP = (await plans()).filter((x) => x.list_id === shopList);
    cooked = mineP[0];
    await page.goto(`${BASE}/lists/${shopList}`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /Nakupovať/ }).first().click({ timeout: 20000 });
    const box = page.locator('.lst [role="checkbox"][aria-checked="false"]');
    await box.first().waitFor({ timeout: 15000 });
    const got = page.locator(".sd-got");
    for (let i = 0; i < 60 && !(await got.count()); i++) { if (await box.count()) await box.first().click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(450); }
    await got.waitFor({ timeout: 10000 });
    await page.waitForTimeout(1200);
    const tx = await got.innerText();
    expect(new RegExp(`na ${mineP.length} jed`).test(tx), `${tx} (jedál v nákupe: ${mineP.length})`);
    await page.screenshot({ path: path.join(OUT, "04-koniec-nakupu.png") });
    await page.getByRole("button", { name: "Bloček neskôr" }).click();
    await page.waitForURL((u) => u.pathname === "/", { timeout: 15000 });
    mine.splice(mine.indexOf(shopList), 1); // dokončený nákup ostáva v histórii
    await week(1);
    await page.locator(".wk-s.ready").first().waitFor({ timeout: 15000 });
    return tx;
  });
  await step("Varenie: po Hotovo koncová obrazovka s pásom týždňa (DB: uvarené)", async () => {
    await page.goto(`${BASE}/recipes/r/${encodeURIComponent(cooked.recipe_key)}/cook`, { waitUntil: "domcontentloaded" });
    const next = page.getByRole("button", { name: "Ďalší krok" });
    await page.locator(".cfoot .pri").waitFor({ timeout: 20000 });
    while (await next.count()) { await next.click(); await page.waitForTimeout(120); }
    await page.locator(".cfoot .pri").click();
    await page.locator(".wkd").waitFor({ timeout: 10000 });
    await page.locator(".wkd .wkr-d.now.cooked").waitFor({ timeout: 10000 });
    await page.waitForTimeout(1300);
    await page.screenshot({ path: path.join(OUT, "05-koniec-varenia.png") });
    const [row] = await get(`recipe_plans?select=status,cooked_at&id=eq.${cooked.id}`);
    expect(row.status === "COOKED" && row.cooked_at, JSON.stringify(row));
    const tx = await page.locator(".wkd-w > b").innerText();
    await page.locator(".wkd").getByRole("button", { name: "Hotovo" }).click();
    await page.locator(".wkd").waitFor({ state: "detached" });
    return tx;
  });
  await step("Domov a Týždeň ukazujú uvarené jedlo; stará adresa /health vedie do Týždňa", async () => {
    await page.goto(`${BASE}/health`, { waitUntil: "domcontentloaded" });
    await page.waitForURL((u) => u.pathname === "/recipes" && u.search === "?t=plan", { timeout: 15000 });
    await page.locator(".wk-done").first().waitFor({ timeout: 15000 });
    await page.goto(BASE, { waitUntil: "domcontentloaded" });
    await page.locator(".hgrp .wkr-d.now.cooked").waitFor({ timeout: 20000 });
    return page.locator(".hgrp:has(.wkr) .hgrp-t small").innerText();
  });

  await cleanup();
  await browser.close();
  console.log(errs.length ? `NÁLEZY: ${errs.join(" | ")}` : `OK ${n}/${n}`);
  process.exit(errs.length ? 1 : 0);
})();
