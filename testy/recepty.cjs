/**
 * Recepty → nákup → Domov a Nákupy, ako to robí človek (frontend aj databáza naraz):
 *  recept Palacinky → Pridať → nový zoznam na dnes (DB: zoznam, suroviny, plán čaká) → Domov: hlavná karta a recept
 *  „Dnes“ → Nákupy: karta v skupine Dnes s rovnakým počtom položiek ako v DB → Smash burger → Pridať do toho istého
 *  zoznamu (DB: 2 plány, viac položiek) → karta „Nákup na 2 recepty“ s oboma receptami (Domov aj Nákupy) → Domov:
 *  Smash burger → Odstrániť z plánu so surovinami (DB: plán zrušený, suroviny preč) → Palacinky → Označiť ako uvarené
 *  (DB: COOKED, recept zmizne z Domova) → Smash burger → Naplánovať na zajtra bez surovín (DB: deň, bez nákupu,
 *  Domov „Zajtra“) → odstrániť z plánu.
 * Po vytvorení zoznamu z receptu sa appka vracia na Domov so zvýrazneným nákupom.
 * Zapisuje do testovacej DB (zoznam „Palacinky (základný recept)“ v testovacej domácnosti, na konci sa archivuje).
 *
 * Spustenie: E2E_EMAIL=… E2E_PASSWORD=… node testy/recepty.cjs [adresa] [priečinok na fotky]
 * Testovací účet je v trezore testovacej DB (e2e_test_email, e2e_test_password).
 */
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const BASE = (process.argv[2] || "https://design-v2-mobile-redesign-basket-harmony-v2.markoblaha.workers.dev").replace(/\/$/, "");
const OUT = process.argv[3] || path.join(__dirname, "vysledky", "recepty");
const { E2E_EMAIL: EMAIL, E2E_PASSWORD: PASSWORD } = process.env;
if (!EMAIL || !PASSWORD) {
  console.error("Chýba E2E_EMAIL alebo E2E_PASSWORD (testovací účet z trezoru testovacej DB).");
  process.exit(2);
}
const env = Object.fromEntries(fs.readFileSync(path.join(__dirname, "..", ".env.staging"), "utf8").split("\n").filter((l) => /^VITE_/.test(l)).map((l) => l.split(/=(.*)/s).slice(0, 2)));
const API = env.VITE_SUPABASE_URL, KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY;
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const TODAY = iso(new Date());
const TOMORROW = iso(new Date(Date.now() + 86_400_000));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const tok = await fetch(`${API}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify({ email: EMAIL, password: PASSWORD }) }).then((r) => r.json());
  const H = { apikey: KEY, Authorization: `Bearer ${tok.access_token}`, "Content-Type": "application/json" };
  const get = (q) => fetch(`${API}/rest/v1/${q}`, { headers: H }).then((r) => r.json());
  const patch = (q, body) => fetch(`${API}/rest/v1/${q}`, { method: "PATCH", headers: H, body: JSON.stringify(body) });
  const openItems = async (listId) => (await get(`shopping_list_items?select=id,name&status=eq.OPEN&list_id=eq.${listId}`)).length;
  const rowsOf = (listId) => get(`shopping_list_items?select=name,quantity,unit,note&status=eq.OPEN&list_id=eq.${listId}&order=name`);
  const sig = (rows) => rows.map((r) => `${r.name}|${Number(r.quantity)}|${r.unit}|${r.note}`).join("\n");
  const plansOf = (key) => get(`recipe_plans?select=id,status,list_id,planned_on,created_at&recipe_key=eq.${key}&order=created_at.desc&limit=1`).then((r) => r[0]);
  const since = new Date().toISOString();

  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: "sk-SK", reducedMotion: "reduce" });
  await ctx.addInitScript(() => {
    localStorage.setItem("bh.locale", "sk");
    localStorage.setItem("bh.help", JSON.stringify({ started: true, off: true, firstHidden: true }));
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(`js: ${e.message}`));
  page.on("response", (r) => { if (r.status() >= 400 && /supabase\.co/.test(r.url())) errs.push(`http ${r.status()}: ${r.url().replace(/\?.*/, "").slice(-70)}`); });

  let listId = null;
  let n = 0;
  const cleanup = async () => {
    if (listId) await patch(`shopping_lists?id=eq.${listId}`, { is_archived: true });
    // plány vytvorené testom, ktoré ešte čakajú (pri chybe uprostred)
    for (const p of await get(`recipe_plans?select=id&status=eq.PENDING&created_at=gte.${since}&recipe_key=in.(palacinky,smash_burger)`)) await fetch(`${API}/rest/v1/rpc/set_recipe_plan_status`, { method: "POST", headers: H, body: JSON.stringify({ p_plan_id: p.id, p_status: "DISMISSED" }) });
  };
  const fail = async (msg) => {
    await page.screenshot({ path: path.join(OUT, `${String(n).padStart(2, "0")}-CHYBA.png`) });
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
  const until = async (fn, msg, ms = 10_000) => {
    const end = Date.now() + ms;
    let last;
    while (Date.now() < end) {
      last = await fn();
      if (last) return last;
      await page.waitForTimeout(400);
    }
    throw new Error(msg);
  };
  const tab = async (name) => {
    await page.locator(".tabbar button", { hasText: name }).click();
    await page.waitForTimeout(900);
  };
  const hubCard = (title) => page.locator(".lca", { hasText: title }).first();
  const planCard = (name) => page.locator(".hrc-card", { hasText: name }).first();

  let n1 = 0;
  let before = [];
  let n2 = 0;

  await step("prihlásenie", async () => {
    await page.goto(`${BASE}/auth`, { waitUntil: "networkidle" });
    await page.locator('input[type="email"]').fill(EMAIL);
    await page.locator('input[type="password"]').first().fill(PASSWORD);
    await page.locator('form button[type="submit"]').click();
    await page.waitForURL((u) => !u.pathname.startsWith("/auth"), { timeout: 20000 });
  });

  await step("Palacinky → Pridať → nový zoznam na dnes (DB: zoznam, suroviny, plán čaká)", async () => {
    await page.goto(`${BASE}/recipes/r/palacinky`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Pridať", exact: true }).click();
    await page.getByRole("button", { name: "Dnes", exact: true }).click();
    await page.getByRole("button", { name: /Vytvoriť zoznam/ }).click();
    // appka sa vráti na Domov so zvýrazneným novým nákupom
    const l = await until(async () => (await get(`shopping_lists?select=id,name,planned_for&name=eq.Palacinky%20(z%C3%A1kladn%C3%BD%20recept)&created_at=gte.${since}&order=created_at.desc&limit=1`))[0], "nový zoznam nevznikol v DB", 15000);
    listId = l.id;
    await page.waitForURL((u) => u.pathname === "/", { timeout: 10000 });
    expect(l && l.planned_for === TODAY, `zoznam nemá dnešný deň: ${JSON.stringify(l)}`);
    n1 = await openItems(listId);
    expect(n1 > 0, "v zozname nie sú suroviny");
    before = await rowsOf(listId);
    const p = await plansOf("palacinky");
    expect(p && p.status === "PENDING" && p.list_id === listId, `plán receptu: ${JSON.stringify(p)}`);
    return `„${l.name}“, ${n1} surovín`;
  });

  await step("Domov: hlavná karta je dnešný nákup Palacinky s rovnakým počtom, recept „Dnes“", async () => {
    await tab("Domov");
    const hero = page.locator(".hhero");
    await until(async () => /Palacinky/.test(await hero.innerText().catch(() => "")), "hlavná karta nie je Palacinky");
    const t = await hero.innerText();
    // hlavná karta má jedno číslo: cenu, a keď cena celého nákupu chýba, počet položiek (počet stráži krok v Nákupoch)
    expect(new RegExp(`${n1} polož|~\\d+\\s€`).test(t), `na Domove nie je cena ani počet (${n1}): ${t.replace(/\n/g, " | ")}`);
    const rc = await planCard("Palacinky").innerText();
    expect(/Dnes/.test(rc), `recept na Domove nemá „Dnes“: ${rc.replace(/\n/g, " | ")}`);
  });

  await step("Nákupy: karta v skupine Dnes, rovnaký počet ako v DB, kto pridal", async () => {
    await tab("Nákupy");
    const card = hubCard("Palacinky");
    await card.waitFor({ timeout: 8000 });
    const t = await card.innerText();
    expect(new RegExp(`${n1} polož`).test(t), `počet v Nákupoch (${n1}): ${t.replace(/\n/g, " | ")}`);
    const head = await page.locator(".hub-h").first().innerText();
    expect(/DNES|Dnes/.test(head), `prvá skupina nie je Dnes: ${head}`);
    expect(await card.locator('[aria-label^="Pridali:"]').count(), "chýba ikona človeka");
  });

  await step("Smash burger → Pridať do toho istého zoznamu (DB: 2 plány, viac položiek)", async () => {
    await page.goto(`${BASE}/recipes/r/smash_burger`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Pridať", exact: true }).click();
    // výber zoznamu: riadok s receptami, ktoré v ňom už sú (názov jediného receptu, od dvoch „Nákup na 2 recepty“)
    await page.locator("[role=dialog] .lp-o", { hasText: "Palacinky" }).first().click();
    await page.getByRole("button", { name: /^Pridať do „/ }).last().click();
    await until(async () => (await plansOf("smash_burger"))?.list_id === listId, "Smash burger sa nepridal do zoznamu", 15000);
    n2 = await until(async () => { const c = await openItems(listId); return c > n1 ? c : 0; }, "počet položiek sa nezvýšil");
    // spoločné suroviny (mlieko, vajcia) sú jeden riadok pre oba recepty, nie dva
    const rows = await rowsOf(listId);
    const dup = rows.map((r) => r.name).filter((x, i, a) => a.indexOf(x) !== i);
    expect(!dup.length, `v zozname je dvakrát: ${dup.join(", ")}`);
    const shared = rows.filter((r) => /Palacinky/.test(r.note ?? "") && /Smash burger/.test(r.note ?? ""));
    expect(shared.length > 0, "žiadna surovina nie je zlúčená pre oba recepty");
    return `${n1} → ${n2} položiek, zlúčené: ${shared.map((r) => `${r.name} ${Number(r.quantity)} ${r.unit} (${r.note.split(" · ")[0]})`).join(", ")}`;
  });

  await step("Nákupy a Domov: „Nákup na 2 recepty“ s oboma receptami a rovnakým počtom", async () => {
    await page.goto(`${BASE}/lists`, { waitUntil: "networkidle" });
    const card = hubCard("Smash burger");
    await card.waitFor({ timeout: 8000 });
    const t = await card.innerText();
    expect(/Nákup na 2 recepty/.test(t) && /Palacinky/.test(t), `karta v Nákupoch: ${t.replace(/\n/g, " | ")}`);
    await until(async () => new RegExp(`${n2} polož`).test(await card.innerText()), `počet v Nákupoch nie je ${n2}`);
    await tab("Domov");
    const hero = page.locator(".hhero");
    await until(async () => { const h = await hero.innerText(); return /Smash burger/.test(h) && /Palacinky/.test(h) && new RegExp(`${n2} polož|~\\d+\\s€`).test(h); }, "hlavná karta na Domove nemá oba recepty alebo počet");
  });

  await step("Smash burger znova do toho istého zoznamu: suroviny sa nezdvoja; detail zoznamu „Nákup na 2 recepty“", async () => {
    await page.goto(`${BASE}/recipes/r/smash_burger`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Pridať", exact: true }).click();
    // zoznam s dvoma receptami sa aj pri výbere volá „Nákup na 2 recepty“ a pod názvom sú jeho recepty
    const opt = page.locator("[role=dialog] .lp-o", { hasText: "Nákup na 2 recepty" }).first();
    const optT = (await opt.innerText()).replace(/\s+/g, " ");
    expect(/Palacinky/.test(optT) && /Smash burger/.test(optT), `riadok zoznamu pri výbere: ${optT}`);
    await opt.click();
    await page.getByRole("button", { name: /^Pridať do „Nákup na 2 recepty/ }).last().click();
    await page.getByText(/Všetky suroviny už v zozname/).first().waitFor({ timeout: 10000 });
    await page.waitForTimeout(1500);
    const c = await openItems(listId);
    expect(c === n2, `po druhom pridaní ${c} položiek, čakal som ${n2}`);
    await page.goto(`${BASE}/lists/${listId}`, { waitUntil: "networkidle" });
    const head = await page.locator(".lhead").first().innerText();
    expect(/Nákup na 2 recepty/.test(head), `nadpis zoznamu: ${head.replace(/\n/g, " | ")}`);
    return `stále ${c} položiek`;
  });

  await step("Domov: Smash burger → Odstrániť z plánu aj so surovinami (DB: zrušený, suroviny preč)", async () => {
    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    await planCard("Smash burger").locator("button.hit").click();
    await page.getByRole("button", { name: "Odstrániť z plánu" }).click();
    // suroviny receptu sa načítajú a predvolene označia; ak nie sú označené všetky, označiť
    await page.getByText(/^Vybrané \d+ z \d+/).waitFor({ timeout: 8000 });
    await page.waitForTimeout(500);
    // predvolene označené len suroviny Smash burgra; spoločné (mlieko, vajcia) ostanú a prepočítajú sa
    await page.getByRole("button", { name: /^Odstrániť recept a/ }).click();
    await until(async () => (await plansOf("smash_burger"))?.status !== "PENDING", "plán Smash burgra ostal čakať");
    const c = await until(async () => { const x = await openItems(listId); return x < n2 ? x : 0; }, "suroviny Smash burgra ostali v zozname");
    await until(async () => (await planCard("Smash burger").count()) === 0, "Smash burger ostal na Domove");
    // zostane presne to, čo bolo pred Smash burgrom (spoločné riadky prepočítané späť len na Palacinky)
    await until(async () => sig(await rowsOf(listId)) === sig(before), `zoznam nie je ako pred Smash burgrom:\n${sig(await rowsOf(listId))}\n≠\n${sig(before)}`);
    return `${n2} → ${c} položiek, spoločné prepočítané späť`;
  });

  await step("Nákupy: karta je znova len Palacinky", async () => {
    await tab("Nákupy");
    const card = hubCard("Palacinky");
    await until(async () => { const x = await card.innerText(); return !/Smash burger|Nákup na 2 recepty/.test(x) && /Palacinky/.test(x); }, "karta stále ukazuje Smash burger (alebo nadpis nie je názov jediného receptu)");
  });

  await step("Domov: Palacinky → Označiť ako uvarené (DB: COOKED, zmizne z Domova)", async () => {
    await tab("Domov");
    await planCard("Palacinky").locator("button.hit").click();
    await page.getByRole("button", { name: "Označiť ako uvarené" }).click();
    await until(async () => (await plansOf("palacinky"))?.status === "COOKED", "plán Palaciniek nie je COOKED");
    await until(async () => (await planCard("Palacinky").count()) === 0, "Palacinky ostali v receptoch na Domove");
  });

  await step("Smash burger → Naplánovať na zajtra bez surovín (DB: deň, bez nákupu; Domov „Zajtra“)", async () => {
    await page.goto(`${BASE}/recipes/r/smash_burger`, { waitUntil: "networkidle" });
    await page.getByText("Suroviny (", { exact: false }).first().waitFor({ timeout: 10000 });
    await page.getByRole("button", { name: "Naplánovať", exact: true }).first().click();
    await page.getByText(/^Kedy:/).waitFor({ timeout: 8000 });
    await page.getByRole("button", { name: "Zajtra", exact: true }).click();
    // bez surovín: ak panel ponúka „Chýbajúce suroviny pridať do zoznamu …“, vypnúť
    const sw = page.getByRole("switch");
    if ((await sw.count()) && (await sw.first().getAttribute("aria-checked")) === "true") await sw.first().click();
    await page.getByRole("button", { name: /^Naplánovať na/ }).click();
    const p = await until(async () => { const x = await plansOf("smash_burger"); return x?.status === "PENDING" && x.created_at >= since ? x : null; }, "plán na zajtra nevznikol");
    expect(p.planned_on === TOMORROW && !p.list_id, `plán: ${JSON.stringify(p)}`);
    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    await until(async () => /Zajtra/.test(await planCard("Smash burger").innerText().catch(() => "")), "Domov neukazuje Smash burger „Zajtra“");
  });

  await step("Domov: Smash burger → Odstrániť z plánu (DB: nečaká)", async () => {
    await planCard("Smash burger").locator("button.hit").click();
    await page.getByRole("button", { name: "Odstrániť z plánu" }).click();
    await page.getByRole("button", { name: /^Odstrániť recept/ }).click();
    await until(async () => (await plansOf("smash_burger"))?.status !== "PENDING", "plán ostal čakať");
  });

  await cleanup();
  await browser.close();
  const bad = errs.filter((e) => !/favicon/.test(e));
  console.log(bad.length ? `NÁLEZY: chyby počas testu: ${bad.join(" | ")}` : `OK ${n}/${n}`);
  process.exit(bad.length ? 1 : 0);
})();
