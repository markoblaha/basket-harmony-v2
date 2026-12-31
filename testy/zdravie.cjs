/**
 * Zdravý košík a plán s viacerými jedlami na deň – ako to robí človek, frontend aj databáza naraz:
 *  Plán týždňa: o 2 dni raňajky a o 5 dní večera (DB: deň a jedlo dňa, bez nákupu) → Rozdeliť →
 *  Vytvoriť 2 nákupy (DB: dva zoznamy s dňom, každý recept práve v jednom, položky vložené) →
 *  zoznam so zdravými položkami → nákup → karta „Zdravý košík“ na koncovej obrazovke → /health otvorené bez chýb.
 * Zapisuje do testovacej DB; na konci zruší plány a archivuje zoznamy. Dokončený nákup ostane v histórii.
 * Nespúšťať naraz s testom nakup.cjs ani recepty*.cjs (rovnaký účet, naraz beží len jeden nákup).
 *
 * Spustenie: E2E_EMAIL=… E2E_PASSWORD=… node testy/zdravie.cjs [adresa] [priečinok na fotky]
 */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = (process.argv[2] || "http://127.0.0.1:5173").replace(/\/$/, "");
const OUT = process.argv[3] || path.join(require("os").tmpdir(), "bh-zdravie");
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
  const plans = () => get(`recipe_plans?select=id,recipe_name,planned_on,meal,list_id&status=eq.PENDING&created_at=gte.${since}&order=planned_on`);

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

  const add = async (plus, q, meal) => {
    const num = `${Number(day(plus).slice(8))}.`;
    const rows = page.locator(".weekl:not(.undated) .row");
    let cur = null, last = -1;
    for (let i = 0; i < (await rows.count()); i++) {
      const s = rows.nth(i).locator(".dayc small");
      if (await s.count()) cur = await s.innerText();
      if (cur === num) last = i;
    }
    const btn = rows.nth(last).locator(".wk-add");
    await ((await btn.count()) ? btn : rows.nth(last)).click();
    const box = page.locator(".sheet input[type=search]");
    await box.waitFor();
    await page.getByRole("button", { name: meal, exact: true }).click();
    await box.fill(q);
    await page.waitForTimeout(400);
    await page.locator(".sheet .plist .row").first().click();
    await box.waitFor({ state: "detached" });
  };

  await step("Plán: raňajky o 2 dni a večera o 5 dní (DB: deň, jedlo dňa, bez nákupu)", async () => {
    await page.goto(`${BASE}/recipes?t=plan`, { waitUntil: "networkidle" });
    await add(2, "placky", "Raňajky");
    await until(async () => (await plans()).length === 1, "prvý plán nevznikol");
    await page.waitForTimeout(600);
    await add(5, "gulas", "Večera");
    const p = await until(async () => { const x = await plans(); return x.length === 2 ? x : null; }, "druhý plán nevznikol (alebo ten istý recept už čakal)");
    expect(p[0].meal === "breakfast" && p[0].planned_on === day(2) && p[1].meal === "dinner" && p[1].planned_on === day(5) && !p[0].list_id && !p[1].list_id, JSON.stringify(p));
    return p.map((x) => x.recipe_name).join(", ");
  });
  await step("Rozdeliť na dva nákupy → Vytvoriť (DB: každý recept v jednom z dvoch zoznamov s dňom)", async () => {
    await page.locator(".dockc button").click();
    await page.locator(".sl-trip").first().waitFor();
    // čerstvé mäso či ryba si dva nákupy vynúti samo; inak ich pridá človek
    if ((await page.locator(".sl-trip").count()) < 2) await page.getByRole("button", { name: "Viac nákupov" }).click();
    await page.getByRole("button", { name: /^Vytvoriť/ }).click();
    await page.waitForURL((u) => u.pathname === "/", { timeout: 20000 });
    const p = await until(async () => { const x = await plans(); return x.every((y) => y.list_id) ? x : null; }, "recepty nie sú v zoznamoch");
    const ids = [...new Set(p.map((x) => x.list_id))];
    const lists = await get(`shopping_lists?select=id,planned_for,created_at&id=in.(${ids})`);
    mine.push(...lists.filter((l) => l.created_at >= since).map((l) => l.id));
    expect(ids.length === 2, `zoznamov: ${ids.length}`);
    for (const x of p) { const l = lists.find((y) => y.id === x.list_id); expect(l.planned_for && l.planned_for <= x.planned_on, `${x.recipe_name}: nákup ${l.planned_for}, varenie ${x.planned_on}`); }
    const items = await get(`shopping_list_items?select=id&list_id=in.(${ids})`);
    expect(items.length > 5, `položiek: ${items.length}`);
    return lists.map((l) => l.planned_for).sort().join(", ");
  });
  await step("Nákup so zdravými položkami → karta Zdravý košík na konci (bez čísla za jeden nákup)", async () => {
    const [{ household_id }] = await get(`shopping_lists?select=household_id&id=eq.${mine[0]}`);
    const [l] = await call("POST", "shopping_lists?select=id", { household_id, name: `Zdravý test ${Date.now() % 1e5}`, is_private: false });
    mine.push(l.id);
    for (const x of ["Šošovica", "Brokolica", "Jablká", "Čokoláda"]) await call("POST", "rpc/add_item", { p_list_id: l.id, p_name: x });
    await page.goto(`${BASE}/lists/${l.id}`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Nakupovať/ }).first().click();
    for (let i = 0; i < 4; i++) { await page.locator('.lst [role="checkbox"][aria-checked="false"]').first().click(); await page.waitForTimeout(1300); }
    const card = page.locator(".hl-trip");
    await card.waitFor({ timeout: 10000 });
    await page.waitForTimeout(900);
    const tx = (await card.innerText()).replace(/\n+/g, " | ");
    expect(/3 zo 4 potravín/.test(tx), tx);
    await page.getByRole("button", { name: "Bloček neskôr" }).click();
    await page.waitForURL((u) => u.pathname === "/", { timeout: 10000 });
    mine.pop(); // dokončený nákup ostáva v histórii
    return tx;
  });
  await step("Zdravý košík: skóre, časti, odznaky; rovnaké číslo ako na Domove", async () => {
    const home = await page.locator(".hhealth .hl-ring").innerText();
    await page.locator(".hhealth").click();
    await page.locator(".hl .hl-num b").waitFor({ timeout: 10000 });
    const total = await page.locator(".hl .hl-num b").innerText();
    expect(home.trim() === total.trim(), `Domov ${home}, obrazovka ${total}`);
    expect((await page.locator(".hl-badges li").count()) === 4, "odznaky");
    return `skóre ${total}`;
  });

  await cleanup();
  await browser.close();
  console.log(errs.length ? `NÁLEZY: ${errs.join(" | ")}` : `OK ${n}/${n}`);
  process.exit(errs.length ? 1 : 0);
})();
