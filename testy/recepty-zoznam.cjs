/**
 * Recepty v zozname a v aktívnom nákupe (pokyn majiteľa 14. 12.), ako to robí človek – frontend aj databáza naraz:
 *  Viac → Čo mám doma (spoločné pre domácnosť, DB households.pantry): múka ostane „mám doma“, soľ sa vypne →
 *  Palacinky do nového zoznamu (DB: múka nie, soľ áno, recept si pamätá „mám doma“) → Americké pancakes: v recepte
 *  ťuk „mám doma“ na vajcia („len teraz“), pri pridaní ťuk na múku („kúpiť“) → do toho istého zoznamu (DB: vajcia len
 *  pre Palacinky, múka len pre pancakes; prepnutia sa po pridaní zrušia) → Smash burger do toho istého zoznamu (DB: maslo jeden riadok – pancakes 2 lyžice +
 *  burger 50 g; mlieko pre 3 recepty) → zoznam: nadpisy 3 receptov, maslo pod oboma so svojou potrebou, „Doma máte“
 *  → vlastné „maslo“ (samostatná položka, receptové maslo sa nezmení) → aktívny nákup: maslo jeden riadok so súčtom
 *  a rozpisom po receptoch, odškrtnutie kúpi obe položky → Smash burger preč zo zoznamu (DB: jeho suroviny zmiznú,
 *  spoločné sa prepočítajú, plán zrušený) → Vrátiť (DB: všetko späť).
 * Zapisuje do testovacej DB (zoznam v testovacej domácnosti, na konci sa archivuje; plány sa zrušia; Čo mám doma sa
 * vráti na pôvodný zoznam – ak nebol nastavený, ostane predvolený zoznam).
 *
 * Spustenie: E2E_EMAIL=… E2E_PASSWORD=… node testy/recepty-zoznam.cjs [adresa] [priečinok na fotky]
 */
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const BASE = (process.argv[2] || "https://design-v2-mobile-redesign-basket-harmony-v2.markoblaha.workers.dev").replace(/\/$/, "");
const OUT = process.argv[3] || path.join(__dirname, "vysledky", "recepty-zoznam");
const { E2E_EMAIL: EMAIL, E2E_PASSWORD: PASSWORD } = process.env;
if (!EMAIL || !PASSWORD) {
  console.error("Chýba E2E_EMAIL alebo E2E_PASSWORD (testovací účet z trezoru testovacej DB).");
  process.exit(2);
}
const env = Object.fromEntries(fs.readFileSync(path.join(__dirname, "..", ".env.staging"), "utf8").split("\n").filter((l) => /^VITE_/.test(l)).map((l) => l.split(/=(.*)/s).slice(0, 2)));
const API = env.VITE_SUPABASE_URL, KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY;
const KEYS = ["palacinky", "americke_pancakes", "smash_burger"];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const tok = await fetch(`${API}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify({ email: EMAIL, password: PASSWORD }) }).then((r) => r.json());
  const H = { apikey: KEY, Authorization: `Bearer ${tok.access_token}`, "Content-Type": "application/json" };
  const get = (q) => fetch(`${API}/rest/v1/${q}`, { headers: H }).then((r) => r.json());
  const patch = (q, body) => fetch(`${API}/rest/v1/${q}`, { method: "PATCH", headers: H, body: JSON.stringify(body) });
  const rpc = (fn, body) => fetch(`${API}/rest/v1/rpc/${fn}`, { method: "POST", headers: H, body: JSON.stringify(body) }).then(async (r) => { const t = await r.text(); return t ? JSON.parse(t) : null; });
  const rowsOf = (listId, status = "OPEN") => get(`shopping_list_items?select=id,name,quantity,unit,note,needs,recipe_keys,status&status=eq.${status}&list_id=eq.${listId}&order=name`);
  const planOf = (key) => get(`recipe_plans?select=id,status,list_id,home,created_at&recipe_key=eq.${key}&order=created_at.desc&limit=1`).then((r) => r[0]);
  const MILK = /^Mlieko/; // v knihe „Mlieko polotučné“
  const recipesOf = (row) => [...new Set((row?.needs ?? []).map((x) => x.r))].sort().join(",");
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
  const hh = (await get("households?select=id,pantry&order=created_at&limit=1"))[0];
  const pantry0 = hh.pantry ?? ["sol", "olej", "korenie", "cukor", "rasca", "paprika_mleta", "muka"];
  const cleanup = async () => {
    await rpc("set_pantry", { p_household_id: hh.id, p_keys: pantry0 });
    if (listId) {
      for (const s of await get(`shopping_sessions?select=id&status=eq.ACTIVE&list_id=eq.${listId}`)) await rpc("end_shopping", { p_session_id: s.id });
      await patch(`shopping_lists?id=eq.${listId}`, { is_archived: true });
    }
    for (const p of await get(`recipe_plans?select=id&status=eq.PENDING&created_at=gte.${since}&recipe_key=in.(${KEYS.join(",")})`)) await rpc("set_recipe_plan_status", { p_plan_id: p.id, p_status: "DISMISSED" });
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
      await page.screenshot({ path: path.join(OUT, `${String(n).padStart(2, "0")}.png`), fullPage: true });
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
      await page.waitForTimeout(400);
    }
    throw new Error(msg);
  };
  const addTo = async (key, listName) => {
    await page.goto(`${BASE}/recipes/r/${key}`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Pridať", exact: true }).click();
    await page.locator(".app-ovl button, [role=dialog] button", { hasText: listName }).first().click();
    await page.getByRole("button", { name: /^Pridať do „/ }).last().click();
    await until(async () => (await planOf(key))?.list_id === listId, `${key} sa nepridal do zoznamu`, 15000);
  };

  await step("prihlásenie", async () => {
    await page.goto(`${BASE}/auth`, { waitUntil: "networkidle" });
    await page.locator('input[type="email"]').fill(EMAIL);
    await page.locator('input[type="password"]').first().fill(PASSWORD);
    await page.locator('form button[type="submit"]').click();
    await page.waitForURL((u) => !u.pathname.startsWith("/auth"), { timeout: 20000 });
  });

  await step("Viac → Čo mám doma (domácnosť): múka „mám doma“, soľ vypnúť (budem ju kupovať) – uloží sa v DB", async () => {
    await rpc("set_pantry", { p_household_id: hh.id, p_keys: ["sol", "olej", "korenie", "cukor", "rasca", "paprika_mleta", "muka"] });
    await page.goto(`${BASE}/more`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Čo mám doma/ }).first().click();
    const sub = await page.getByRole("button", { name: /Čo mám doma/ }).first().innerText();
    expect(/spoločné pre domácnosť/.test(sub), `pri Čo mám doma chýba „spoločné pre domácnosť“: ${sub}`);
    const chip = (name) => page.locator(".chips.pantry .chip", { hasText: name }).first();
    expect(/\bon\b/.test(await chip("Hladká múka").getAttribute("class")), "múka nie je „mám doma“");
    await chip("Soľ").click();
    await until(async () => !/\bon\b/.test(await chip("Soľ").getAttribute("class")), "soľ sa nevypla");
    const db = await until(async () => { const p = (await get(`households?select=pantry&id=eq.${hh.id}`))[0].pantry; return p && !p.includes("sol") ? p : null; }, "Čo mám doma sa neuložilo v domácnosti (DB)");
    expect(db.includes("muka"), `DB pantry: ${db.join(", ")}`);
    const local = await page.evaluate(() => localStorage.getItem("bh.pantry"));
    expect(!local, `Čo mám doma je stále len v zariadení: ${local}`);
    return `DB doma: ${db.join(", ")}`;
  });

  await step("Palacinky → nový zoznam (DB: múka sa nekúpi, soľ áno, recept si pamätá „mám doma“)", async () => {
    await page.goto(`${BASE}/recipes/r/palacinky`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Pridať", exact: true }).click();
    const chips = await until(async () => { const c = await page.locator(".homepick .hchip").allInnerTexts(); return c.length ? c : null; }, "v okne pridania chýba „Máte doma – nekúpi sa“");
    expect(chips.some((c) => /Hladká múka/.test(c)), `v okne pridania nie je múka ako „mám doma“: ${chips.join(" | ")}`);
    await page.getByRole("button", { name: "Dnes", exact: true }).click();
    await page.getByRole("button", { name: /Vytvoriť zoznam/ }).click();
    const l = await until(async () => (await get(`shopping_lists?select=id,name&name=eq.Palacinky%20(z%C3%A1kladn%C3%BD%20recept)&created_at=gte.${since}&order=created_at.desc&limit=1`))[0], "nový zoznam nevznikol v DB", 15000);
    listId = l.id;
    const rows = await until(async () => { const r = await rowsOf(listId); return r.length ? r : null; }, "zoznam je prázdny");
    const names = rows.map((r) => r.name);
    expect(!names.some((x) => /múka/i.test(x)), `múka je v zozname, hoci je „mám doma“: ${names.join(", ")}`);
    expect(names.includes("Soľ"), `soľ nie je v zozname, hoci nie je „mám doma“: ${names.join(", ")}`);
    expect(rows.every((r) => recipesOf(r) === "palacinky"), "položka bez potrieb receptu");
    const p = await planOf("palacinky");
    const home = (p.home ?? []).map((h) => h.n);
    expect(home.includes("Hladká múka"), `recept si nepamätá „mám doma“: ${JSON.stringify(p.home)}`);
    return `${names.join(", ")} · doma: ${home.join(", ")}`;
  });

  await step("Americké pancakes: v recepte ťuk „mám doma“ na vajcia (len teraz), v okne pridania múka „kúpiť“ → do toho istého zoznamu", async () => {
    await page.goto(`${BASE}/recipes/r/americke_pancakes`, { waitUntil: "networkidle" });
    const egg = page.locator('.ing[role="button"]', { hasText: /vajc/i }).first();
    expect((await egg.getAttribute("aria-pressed")) !== "true", "vajcia sú „mám doma“ ešte pred ťuknutím");
    await egg.click();
    await until(async () => (await egg.getAttribute("aria-pressed")) === "true", "vajcia sa neoznačili ako „mám doma“", 4000);
    expect(/len teraz/.test(await egg.innerText()), `pri vajciach chýba „len teraz“: ${(await egg.innerText()).replace(/\n/g, " | ")}`);
    await page.locator(".once-bar").waitFor({ timeout: 4000 });
    await page.screenshot({ path: path.join(OUT, `${String(n).padStart(2, "0")}-recept.png`) });
    await page.getByRole("button", { name: "Pridať", exact: true }).click();
    await page.locator(".app-ovl button, [role=dialog] button", { hasText: "Palacinky (základný recept)" }).first().click();
    const flour = page.locator(".homepick .hchip", { hasText: "Hladká múka" }).first();
    expect((await flour.getAttribute("aria-pressed")) === "true", "múka nie je v okne pridania „mám doma“");
    await flour.click();
    await until(async () => (await flour.getAttribute("aria-pressed")) === "false" && /kúpiť/.test(await flour.innerText()), "múka sa neprepla na „kúpiť“", 4000);
    await page.screenshot({ path: path.join(OUT, `${String(n).padStart(2, "0")}-pridanie.png`) });
    await page.getByRole("button", { name: /^Pridať do „/ }).last().click();
    await until(async () => (await planOf("americke_pancakes"))?.list_id === listId, "pancakes sa nepridali do zoznamu", 15000);
    await page.waitForTimeout(800);
    const rows = await rowsOf(listId);
    const by = (name) => rows.find((r) => (name instanceof RegExp ? name.test(r.name) : r.name === name));
    expect(recipesOf(by("Vajcia")) === "palacinky", `vajcia: ${JSON.stringify(by("Vajcia")?.needs)}`);
    expect(recipesOf(by(MILK)) === "americke_pancakes,palacinky", `mlieko: ${JSON.stringify(by(MILK)?.needs)} · ${rows.map((r) => r.name).join(", ")}`);
    expect(recipesOf(by("Hladká múka")) === "americke_pancakes", `múka (kúpiť len pre pancakes): ${JSON.stringify(by("Hladká múka")?.needs)}`);
    const home = ((await planOf("americke_pancakes")).home ?? []).map((h) => h.n);
    expect(home.includes("Vajcia") && !home.includes("Hladká múka"), `pancakes „mám doma“: ${home.join(", ")}`);
    // prepnutia platili len na toto pridanie: v recepte je znova všetko podľa Čo mám doma
    // (appka ich zruší, keď dostane odpoveď – databáza môže byť zapísaná o chvíľu skôr)
    let once = {};
    await until(async () => { once = await page.evaluate(() => JSON.parse(localStorage.getItem("bh.recipeOnce") || "{}")); return !once.americke_pancakes; }, `prepnutia ostali po pridaní: ${JSON.stringify(once)}`, 15000).catch(() => { throw new Error(`prepnutia ostali po pridaní: ${JSON.stringify(once)}`); });
    await page.goto(`${BASE}/recipes/r/americke_pancakes`, { waitUntil: "networkidle" });
    const egg2 = page.locator('.ing[role="button"]', { hasText: /vajc/i }).first();
    const flour2 = page.locator('.ing[role="button"]', { hasText: /múk/i }).first();
    expect((await egg2.getAttribute("aria-pressed")) === "false", "vajcia ostali „mám doma“ aj po pridaní");
    expect((await flour2.getAttribute("aria-pressed")) === "true", "múka sa nevrátila na „mám doma“ podľa nastavení");
    expect((await page.locator(".once-bar").count()) === 0, "lišta „len teraz“ ostala po pridaní");
    return `mlieko ${Number(by(MILK).quantity)} ${by(MILK).unit} · múka pre pancakes · doma: ${home.join(", ")}`;
  });

  await step("Smash burger do toho istého zoznamu (DB: maslo jeden riadok – 2 lyžice + 50 g, mlieko pre 3 recepty)", async () => {
    await addTo("smash_burger", "Nákup na recepty");
    await page.waitForTimeout(800);
    const rows = await rowsOf(listId);
    const dup = rows.map((r) => r.name).filter((x, i, a) => a.indexOf(x) !== i);
    expect(!dup.length, `v zozname je dvakrát: ${dup.join(", ")}`);
    const maslo = rows.find((r) => r.name === "Maslo");
    expect(maslo && recipesOf(maslo) === "americke_pancakes,smash_burger", `maslo: ${JSON.stringify(maslo)}`);
    const parts = maslo.needs.map((x) => `${x.q} ${x.u}`).sort().join(" + ");
    expect(parts === "2 lyzica + 50 g", `maslo potreby: ${parts}`);
    const mlieko = rows.find((r) => MILK.test(r.name));
    expect(recipesOf(mlieko) === "americke_pancakes,palacinky,smash_burger", `mlieko: ${recipesOf(mlieko)}`);
    return `maslo ${Number(maslo.quantity)} ${maslo.unit} (${maslo.note}) · ${rows.length} položiek`;
  });

  await step("Zoznam: nadpisy 3 receptov, maslo pod oboma so svojou potrebou, „Doma máte“ pod receptom", async () => {
    await page.goto(`${BASE}/lists/${listId}`, { waitUntil: "networkidle" });
    const heads = await until(async () => { const h = await page.locator(".rsec-t b").allInnerTexts(); return h.length === 3 ? h : null; }, "nie sú 3 nadpisy receptov");
    expect(heads.join("|") === "Palacinky (základný recept)|Americké pancakes (lievance)|Smash burger", `poradie receptov: ${heads.join(" | ")}`);
    const txt = await page.locator(".bhm-list .body").innerText();
    // každý recept je panel (.rgrp): v riadku štítok potreby tohto receptu (.rneed) a pod ním „aj na: …“ (.ralso)
    const butter = async (recipe) => {
      const row = page.locator(".rgrp", { has: page.locator(".rsec-t b", { hasText: recipe }) }).locator(".row", { has: page.locator(".tx b", { hasText: /^Maslo$/ }) });
      return [await row.locator(".rneed").innerText(), await row.locator(".ralso").innerText()];
    };
    const [n1, a1] = await butter("Americké pancakes");
    expect(n1 === "potrebné 2 lyžice" && a1 === "aj na: Smash burger", `maslo pod pancakes: „${n1}“ / „${a1}“`);
    const [n2, a2] = await butter("Smash burger");
    expect(n2 === "potrebné 50 g" && a2 === "aj na: Americké pancakes", `maslo pod burgrom: „${n2}“ / „${a2}“`);
    const home = await page.locator(".rgrp", { has: page.locator(".rsec-t b", { hasText: "Palacinky" }) }).locator(".rsec-home").innerText();
    expect(/^Doma máte\s[^\n]*Hladká múka/.test(home), `pod Palacinkami nie je „Doma máte … Hladká múka“: ${home}`);
    expect(!/Vlastné položky/.test(txt), "nadpis Vlastné položky bez vlastných položiek");
    return heads.join(" · ");
  });

  await step("Vlastné „maslo“ v zozname: samostatná položka, receptové maslo sa nezmení", async () => {
    const before = (await rowsOf(listId)).find((r) => r.name === "Maslo" && r.needs);
    const input = page.locator(".bb-dock form.field input").first();
    await input.click();
    await input.fill("maslo");
    await input.press("Enter");
    const own = await until(async () => (await rowsOf(listId)).find((r) => /^maslo$/i.test(r.name) && !r.needs), "vlastné maslo nevzniklo ako samostatná položka");
    const after = (await rowsOf(listId)).find((r) => r.id === before.id);
    expect(Number(after.quantity) === Number(before.quantity), `receptové maslo sa zmenilo: ${before.quantity} → ${after.quantity}`);
    await page.keyboard.press("Escape").catch(() => {});
    await page.goto(`${BASE}/lists/${listId}`, { waitUntil: "networkidle" });
    await until(async () => /Vlastné položky/.test(await page.locator(".bhm-list .body").innerText()), "chýba nadpis Vlastné položky");
    return `vlastné ${own.name} ${Number(own.quantity)} ${own.unit}`;
  });

  await step("Aktívny nákup: maslo jeden riadok so súčtom a rozpisom po receptoch; ťuk kúpi obe položky", async () => {
    await page.getByRole("button", { name: /Nakupovať/ }).first().click();
    await page.locator(".scr.shop").waitFor({ timeout: 10000 });
    const rows = page.locator(".scr.shop .row.tap", { has: page.locator(".stk", { hasText: /^maslo$/i }) });
    await until(async () => (await rows.count()) === 1, `maslo nie je jeden riadok (${await rows.count()})`);
    const t = await rows.first().innerText();
    // (medzi číslom a jednotkou je nezlomiteľná medzera – \s ju zahŕňa)
    expect(/^2\s+ks$/m.test(t), `súčet masla nie je 2 ks: ${t.replace(/\n/g, " | ")}`);
    expect(/Americké pancakes \(lievance\):\s+2\s+lyžice/.test(t) && /Smash burger:\s+50\s+g/.test(t) && /vlastná:\s+1\s+ks/.test(t), `rozpis: ${t.replace(/\n/g, " | ")}`);
    await page.screenshot({ path: path.join(OUT, `${String(n).padStart(2, "0")}-nakup.png`) });
    await rows.first().click();
    await until(async () => (await rowsOf(listId, "PURCHASED")).filter((r) => /^maslo$/i.test(r.name)).length === 2, "odškrtnutie nekúpilo obe položky masla");
    return t.replace(/\n/g, " | ");
  });

  await step("Smash burger preč zo zoznamu (DB: jeho suroviny zmiznú, spoločné sa prepočítajú, plán zrušený)", async () => {
    for (const s of await get(`shopping_sessions?select=id&status=eq.ACTIVE&list_id=eq.${listId}`)) await rpc("end_shopping", { p_session_id: s.id });
    await page.goto(`${BASE}/lists/${listId}`, { waitUntil: "networkidle" });
    const before = await rowsOf(listId);
    await page.locator(".rsec-main", { hasText: "Smash burger" }).click();
    await page.getByRole("button", { name: "Odstrániť recept zo zoznamu" }).click();
    const sheet = await page.locator(".pa-confirm").innerText();
    expect(/Zmizne zo zoznamu/.test(sheet) && /Ostane/.test(sheet), `okno odstránenia: ${sheet.replace(/\n/g, " | ")}`);
    await page.locator(".pa-confirm .btn.danger").click();
    await until(async () => (await planOf("smash_burger"))?.status === "DISMISSED", "plán Smash burgra nie je zrušený");
    const rows = await until(async () => { const r = await rowsOf(listId); return r.some((x) => x.needs && x.needs.some((y) => y.r === "smash_burger")) ? null : r; }, "v zozname ostali potreby Smash burgra");
    const mlieko = rows.find((r) => MILK.test(r.name));
    expect(recipesOf(mlieko) === "americke_pancakes,palacinky", `mlieko po odobratí: ${recipesOf(mlieko)}`);
    expect(rows.length < before.length, `počet položiek ${before.length} → ${rows.length}`);
    expect(rows.some((r) => r.name === "Vajcia"), "vajcia (aj pre Palacinky) zmizli");
    return `${before.length} → ${rows.length} položiek, mlieko ${Number(mlieko.quantity)} ${mlieko.unit} (${mlieko.note})`;
  });

  await step("Vrátiť: recept aj suroviny späť (DB)", async () => {
    const n0 = (await rowsOf(listId)).length;
    // „Vrátiť“ v hlásení po odstránení (nie ↺ pri kúpenej položke)
    await page.locator(".toast button", { hasText: "Vrátiť" }).first().click({ timeout: 4000 });
    await until(async () => (await planOf("smash_burger"))?.status === "PENDING", "plán sa nevrátil");
    const rows = await until(async () => { const r = await rowsOf(listId); return r.length > n0 ? r : null; }, "suroviny sa nevrátili");
    expect(recipesOf(rows.find((r) => MILK.test(r.name))) === "americke_pancakes,palacinky,smash_burger", "mlieko nemá späť Smash burger");
    await page.goto(`${BASE}/lists/${listId}`, { waitUntil: "networkidle" });
    await until(async () => (await page.locator(".rsec-t b").allInnerTexts()).includes("Smash burger"), "nadpis Smash burgra sa nevrátil");
    return `${n0} → ${rows.length} položiek`;
  });

  if (errs.length) await fail(`chyby počas testu: ${errs.join(" | ")}`);
  await cleanup();
  await browser.close();
  console.log(`\nHotovo: ${n} krokov v poriadku. Fotky: ${OUT}`);
})();
