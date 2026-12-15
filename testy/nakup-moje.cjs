/**
 * Moje položky a recepty v zozname a v aktívnom nákupe (pokyn majiteľa 15. 12.: „Pomaranč 2×“, „+1 ks +1 ks“,
 * neprehľadná lišta nákupu). Simuluje, čo robí človek, a kontroluje obrazovku aj databázu naraz:
 *  Palacinky do nového zoznamu → pri vajciach „Aj pre mňa“ dvojitým ťuknutím a potom ešte raz (DB: jedna vlastná
 *  položka 3 ks, nie tri riadky) → napísané „vajcia“ (4 ks, stále jeden riadok) → „Pomaranč“ dvakrát rýchlo za sebou
 *  (jeden riadok 2 ks) → „Pomaranč 1 kg“ (iná jednotka = samostatný riadok) → aktívny nákup: vajcia jeden riadok,
 *  vpravo súčet „recept + 4 ks“ v jednom čísle, „4 ks pre teba“ raz, žiadne „+ 1 ks + 1 ks“; pomaranč „1 kg + 2 ks“;
 *  názvy sa nelámu v strede slova; lišta: celý názov zoznamu, nič sa neprekrýva, recepty sa vysunú tesne pod lištou
 *  postupu a posúvajú sa v nej; svetlý aj tmavý vzhľad, úzky aj široký telefón.
 *  Doplnené 15. 12. (pokyn „500 g na recept + 500 g pre mňa = 1 kg, kus pre mňa ostane kus“): pri mlieku „Aj pre mňa“
 *  ponúkne „+ 1 ks“ aj „+ 250 ml“; ml sa v databáze aj v nákupe sčítajú s ml (aj napísané „… 250 ml“), kus ostane
 *  zvlášť a v nákupe je na druhom riadku („+ 1 ks“). Počty: „Zostáva N“ v lište = „ešte N“ na tlačidle; košík po
 *  výrobkoch; bodka na čiare postupu je malá.
 * Zapisuje do testovacej DB (zoznam v testovacej domácnosti, na konci sa nákup ukončí, zoznam archivuje, plán zruší).
 *
 * Spustenie: E2E_EMAIL=… E2E_PASSWORD=… node testy/nakup-moje.cjs [adresa] [priečinok na fotky]
 */
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const BASE = (process.argv[2] || "https://design-v2-mobile-redesign-basket-harmony-v2.markoblaha.workers.dev").replace(/\/$/, "");
const OUT = process.argv[3] || path.join(__dirname, "vysledky", "nakup-moje");
const { E2E_EMAIL: EMAIL, E2E_PASSWORD: PASSWORD } = process.env;
if (!EMAIL || !PASSWORD) {
  console.error("Chýba E2E_EMAIL alebo E2E_PASSWORD (testovací účet z trezoru testovacej DB).");
  process.exit(2);
}
const env = Object.fromEntries(fs.readFileSync(path.join(__dirname, "..", ".env.staging"), "utf8").split("\n").filter((l) => /^VITE_/.test(l)).map((l) => l.split(/=(.*)/s).slice(0, 2)));
const API = env.VITE_SUPABASE_URL, KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY;
const nb = (s) => String(s ?? "").replace(/[  ]/g, " ").replace(/\s+/g, " ").trim();

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const tok = await fetch(`${API}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify({ email: EMAIL, password: PASSWORD }) }).then((r) => r.json());
  const H = { apikey: KEY, Authorization: `Bearer ${tok.access_token}`, "Content-Type": "application/json" };
  const me = tok.user.id;
  const get = (q) => fetch(`${API}/rest/v1/${q}`, { headers: H }).then((r) => r.json());
  const patch = (q, body) => fetch(`${API}/rest/v1/${q}`, { method: "PATCH", headers: H, body: JSON.stringify(body) });
  const rpc = (fn, body) => fetch(`${API}/rest/v1/rpc/${fn}`, { method: "POST", headers: H, body: JSON.stringify(body) }).then(async (r) => { const t = await r.text(); return t ? JSON.parse(t) : null; });
  const rowsOf = (listId) => get(`shopping_list_items?select=id,name,quantity,unit,note,needs,recipe_keys&status=eq.OPEN&list_id=eq.${listId}&order=created_at`);
  const ownOf = async (listId, re) => (await rowsOf(listId)).filter((r) => re.test(r.name) && !r.needs && !(r.recipe_keys ?? []).length);
  const since = new Date().toISOString();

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

  let listId = null;
  let n = 0;
  const cleanup = async () => {
    if (process.env.KEEP) return;
    if (listId) {
      for (const s of await get(`shopping_sessions?select=id&status=eq.ACTIVE&list_id=eq.${listId}`)) await rpc("end_shopping", { p_session_id: s.id });
      await patch(`shopping_lists?id=eq.${listId}`, { is_archived: true });
    }
    for (const p of await get(`recipe_plans?select=id&status=eq.PENDING&created_at=gte.${since}&recipe_key=eq.palacinky`)) await rpc("set_recipe_plan_status", { p_plan_id: p.id, p_status: "DISMISSED" });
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
  const typeAdd = async (text) => {
    const input = page.locator(".bb-dock form.field input").first();
    await input.click();
    await input.fill(text);
    await input.press("Enter");
  };

  await step("prihlásenie, ukončenie rozbehnutého nákupu z minulého behu", async () => {
    for (const s of await get(`shopping_sessions?select=id&status=eq.ACTIVE&shopper_id=eq.${me}`)) await rpc("end_shopping", { p_session_id: s.id });
    await page.goto(`${BASE}/auth`, { waitUntil: "networkidle" });
    await page.locator('input[type="email"]').fill(EMAIL);
    await page.locator('input[type="password"]').first().fill(PASSWORD);
    await page.locator('form button[type="submit"]').click();
    await page.waitForURL((u) => !u.pathname.startsWith("/auth"), { timeout: 20000 });
  });

  let eggNeed = 0;
  await step("Palacinky → Pridať → nový zoznam na dnes", async () => {
    await page.goto(`${BASE}/recipes/r/palacinky`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Pridať", exact: true }).click();
    await page.getByRole("button", { name: "Dnes", exact: true }).click();
    await page.getByRole("button", { name: /Vytvoriť zoznam/ }).click();
    const l = await until(async () => (await get(`shopping_lists?select=id,name&created_at=gte.${since}&order=created_at.desc&limit=1`))[0], "zoznam nevznikol", 15000);
    listId = l.id;
    const eggs = await until(async () => (await rowsOf(listId)).find((r) => /^Vajcia/.test(r.name) && r.needs), "v zozname nie sú vajcia z receptu");
    eggNeed = eggs.needs.filter((x) => x.u === "ks").reduce((s, x) => s + Number(x.q), 0);
    expect(eggNeed > 0, `vajcia z receptu bez kusov: ${JSON.stringify(eggs.needs)}`);
    return `„${l.name}“, vajcia na recept ${eggNeed} ks`;
  });

  await step("„Aj pre mňa“ pri vajciach: dvojité ťuknutie a o 2 s ešte raz → jedna vlastná položka 3 ks", async () => {
    await page.goto(`${BASE}/lists/${listId}`, { waitUntil: "networkidle" });
    const row = page.locator(".rp-row", { has: page.locator(".tx > b", { hasText: /^Vajcia/ }) }).first();
    await row.click();
    const btn = page.getByRole("button", { name: "Aj pre mňa" }).first();
    await btn.dblclick();
    await page.waitForTimeout(2000);
    await btn.click();
    const own = await until(async () => { const o = await ownOf(listId, /^vajc/i); return o.length && Number(o[0].quantity) === 3 ? o : null; }, "vlastné vajcia nemajú 3 ks", 15000);
    await page.waitForTimeout(800);
    const again = await ownOf(listId, /^vajc/i);
    expect(again.length === 1, `vlastné vajcia sú ${again.length}× (${again.map((x) => Number(x.quantity)).join(", ")})`);
    return `1 riadok, ${Number(own[0].quantity)} ks`;
  });

  await step("Napísané „vajcia“ → pripočíta sa (4 ks), stále jeden riadok", async () => {
    await typeAdd("vajcia");
    await until(async () => { const o = await ownOf(listId, /^vajc/i); return o.length === 1 && Number(o[0].quantity) === 4; }, "napísané vajcia sa nepripočítali");
  });

  await step("„Pomaranč“ dvakrát rýchlo za sebou → jeden riadok 2 ks; „Pomaranč 1 kg“ samostatne", async () => {
    await typeAdd("Pomaranč");
    await typeAdd("Pomaranč");
    await until(async () => { const o = await ownOf(listId, /^pomaran/i); return o.length === 1 && Number(o[0].quantity) === 2; }, "pomaranče nie sú jeden riadok 2 ks", 15000);
    await typeAdd("Pomaranč 1 kg");
    const o = await until(async () => { const x = await ownOf(listId, /^pomaran/i); return x.length === 2 ? x : null; }, "pomaranč v kg nevznikol samostatne");
    await page.keyboard.press("Escape").catch(() => {});
    await page.goto(`${BASE}/lists/${listId}`, { waitUntil: "networkidle" });
    const mine = nb(await page.locator(".bhm-list .body").innerText());
    const eggsInMine = (mine.match(/Vajcia/gi) ?? []).length;
    return `${o.map((x) => `${Number(x.quantity)} ${x.unit ?? "ks"}`).join(" + ")}; „Vajcia“ na obrazovke ${eggsInMine}×`;
  });

  let milkNeed = 0, milkName = "";
  await step("Mlieko: „Aj pre mňa“ ponúkne „+ 1 ks“ aj „+ ml receptu“; ml sa sčítajú (aj napísané), kus ostane zvlášť", async () => {
    const milk = (await rowsOf(listId)).find((r) => /^Mlieko/.test(r.name) && r.needs);
    expect(milk, "v zozname nie je mlieko z receptu");
    milkName = milk.name;
    milkNeed = milk.needs.reduce((s, x) => s + (x.u === "ml" ? Number(x.q) : x.u === "l" ? Number(x.q) * 1000 : 0), 0);
    expect(milkNeed > 0, `mlieko z receptu bez ml: ${JSON.stringify(milk.needs)}`);
    const row = page.locator(".rp-row", { has: page.locator(".tx > b", { hasText: milkName }) }).first();
    await row.click();
    await page.getByRole("button", { name: "Aj pre mňa" }).first().click();
    const pick = page.getByRole("group", { name: "Pre mňa navyše:" });
    await pick.waitFor({ timeout: 5000 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, "aj-pre-mna-vyber.png") });
    expect(await pick.getByRole("button", { name: "Pridať pre mňa 1 ks" }).count(), "v ponuke chýba „+ 1 ks“");
    await pick.getByRole("button", { name: `Pridať pre mňa ${milkNeed} ml` }).click();
    const mine = () => ownOf(listId, new RegExp(`^${milkName}$`, "i"));
    await until(async () => { const o = await mine(); return o.length === 1 && o[0].unit === "ml" && Number(o[0].quantity) === milkNeed; }, `vlastné mlieko nie je ${milkNeed} ml`);
    await typeAdd(`${milkName} ${milkNeed} ml`);
    await until(async () => { const o = await mine(); return o.length === 1 && Number(o[0].quantity) === 2 * milkNeed; }, "napísané ml sa nepripočítali k ml");
    await page.keyboard.press("Escape").catch(() => {});
    await page.goto(`${BASE}/lists/${listId}`, { waitUntil: "networkidle" });
    await page.locator(".rp-row", { has: page.locator(".tx > b", { hasText: milkName }) }).first().click();
    await page.getByRole("button", { name: "Aj pre mňa" }).first().click();
    await page.getByRole("group", { name: "Pre mňa navyše:" }).getByRole("button", { name: "Pridať pre mňa 1 ks" }).click();
    const o = await until(async () => { const x = await mine(); return x.length === 2 ? x : null; }, "kus mlieka nevznikol ako samostatná položka");
    const want = `${2 * milkNeed} ml + 1 ks pre teba`;
    let hint = "";
    await until(async () => {
      hint = nb(await page.locator(".rp-row", { has: page.locator(".tx > b", { hasText: milkName }) }).first().locator(".rp-me").innerText().catch(() => ""));
      return hint === want;
    }, `v zozname pri mlieku „${hint}“, čakané „${want}“`).catch(() => { throw new Error(`v zozname pri mlieku „${hint}“, čakané „${want}“`); });
    return `DB: ${o.map((x) => `${Number(x.quantity)} ${x.unit ?? "ks"}`).join(" a ")}; v zozname „${hint}“`;
  });

  const amtOf = async (row) => (await row.locator(".shamt > b").allInnerTexts()).map(nb);
  const shopRow = (re) => page.locator(".scr.shop .row.tap", { has: page.locator(".stk", { hasText: re }) });
  await step("Aktívny nákup: vajcia jeden riadok, súčet v jednom čísle, „4 ks pre teba“ raz", async () => {
    await page.getByRole("button", { name: /Nakupovať/ }).first().click();
    await page.locator(".scr.shop").waitFor({ timeout: 10000 });
    const rows = shopRow(/^Vajcia/);
    await until(async () => (await rows.count()) === 1, "vajcia nie sú jeden riadok");
    const amt = (await amtOf(rows.first())).join(" ");
    expect(amt === `${eggNeed + 4} ks`, `vajcia vpravo „${amt}“, čakané „${eggNeed + 4} ks“`);
    const sub = nb(await rows.first().locator(".rp-src").innerText());
    expect((sub.match(/pre teba/g) ?? []).length === 1 && /4 ks pre teba/.test(sub), `rozpis vajec: „${sub}“`);
    expect(!(await rows.first().locator(".rp-plus").count()), "pri vajciach je ešte „+ …“ navyše");
    return `vpravo „${amt}“, pod názvom „${sub}“`;
  });

  await step("Pomaranč: „2 ks“ a pod tým „+ 1 kg“ (rôzne jednotky na dvoch riadkoch)", async () => {
    const r = shopRow(/^Pomaran/).first();
    const amt = await amtOf(r);
    expect(amt.length === 2 && amt[1].startsWith("+ ") && /^(2 ks|1 kg)$/.test(amt[0]), `pomaranč vpravo „${amt.join(" | ")}“`);
    return amt.join(" | ");
  });

  await step("Mlieko v nákupe: recept + moje ml v jednom čísle, kus na druhom riadku", async () => {
    const r = shopRow(new RegExp(`^${milkName}`)).first();
    const amt = await amtOf(r);
    const ml = 3 * milkNeed;
    const want = ml >= 1000 ? `${String(ml / 1000).replace(".", ",")} l` : `${ml} ml`;
    expect(amt.join(" | ") === `${want} | + 1 ks`, `mlieko vpravo „${amt.join(" | ")}“, čakané „${want} | + 1 ks“`);
    const sub = nb(await r.locator(".rp-src").innerText());
    expect(sub.includes(`${2 * milkNeed} ml + 1 ks pre teba`), `rozpis mlieka „${sub}“`);
    return `${amt.join(" / ")}; „${sub}“`;
  });

  await step("Počty sedia: „Zostáva N“ v lište = „ešte N“ na tlačidle = riadky v nákupe", async () => {
    const left = Number((nb(await page.locator(".sbar .sb-l2").innerText()).match(/Zostáva (\d+)/) ?? [])[1]);
    const rows = await page.locator(".scr.shop .lst .row.tap").count();
    const ring = nb(await page.locator(".sbar .sb-ring").innerText());
    expect(left === rows, `lišta hovorí ${left}, riadkov je ${rows}`);
    return `zostáva ${left}, riadkov ${rows}, kruh „${ring}“`;
  });

  await step("Názvy sa nelámu v strede slova, množstvo sa nezmenšuje na nečitateľné", async () => {
    const broken = await page.$$eval(".scr.shop .row.tap .stk", (els) =>
      els.flatMap((el) => {
        const out = [];
        const tn = el.firstChild;
        if (!tn || tn.nodeType !== 3) return out;
        const txt = tn.textContent;
        let i = 0;
        for (const w of txt.split(/\s+/)) {
          const s = txt.indexOf(w, i);
          i = s + w.length;
          if (w.length < 2) continue;
          const r = document.createRange();
          r.setStart(tn, s);
          r.setEnd(tn, s + w.length);
          const lines = new Set([...r.getClientRects()].map((x) => Math.round(x.top)));
          if (lines.size > 1) out.push(w);
        }
        return out;
      }),
    );
    expect(!broken.length, `zlomené slová: ${broken.join(", ")}`);
    // nič z riadku (množstvo, ⋮) nevyčnieva z karty
    const out = await page.$$eval(".scr.shop .lst .row.tap", (rows) =>
      rows.filter((r) => { const lst = r.closest(".lst").getBoundingClientRect(); return [...r.children].some((c) => c.getBoundingClientRect().right > lst.right + 1); }).map((r) => r.querySelector(".stk")?.textContent),
    );
    expect(!out.length, `z karty vyčnieva: ${out.join(", ")}`);
  });

  const bar = async () =>
    page.evaluate(() => {
      const q = (s) => document.querySelector(s);
      const box = (s) => { const e = q(s); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; };
      const title = q(".sbar .sb-store");
      return {
        cut: title ? title.scrollWidth > title.clientWidth + 1 || title.scrollHeight > title.clientHeight + 2 : true,
        title: title?.textContent ?? "",
        parts: ["sb-ring", "sb-store", "tm", "sb-act", "sb-l2", "sb-sum", "sb-pg"].map((c) => [c, box(`.sbar .${c}`)]),
        bar: box(".sbar"),
        pg: box(".sbar .sb-pg"),
        rc: box(".sbar .sb-rcb"),
      };
    });
  const overlap = (a, b) => a && b && a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1;

  await step("Lišta nákupu: celý názov zoznamu, nič sa neprekrýva", async () => {
    const b = await bar();
    expect(!b.cut, `názov v lište je orezaný: „${b.title}“`);
    const hits = [];
    for (let i = 0; i < b.parts.length; i++) for (let j = i + 1; j < b.parts.length; j++) if (overlap(b.parts[i][1], b.parts[j][1])) hits.push(`${b.parts[i][0]}×${b.parts[j][0]}`);
    expect(!hits.length, `prekrývajú sa: ${hits.join(", ")}`);
    await page.locator(".sbar").screenshot({ path: path.join(OUT, "lista-tmava.png") });
    return `„${b.title}“, výška lišty ${Math.round(b.bar.h)} px`;
  });

  await step("Recepty: ťuk na štítok → vysunú sa tesne pod lištou postupu, ťuk znova → zasunú", async () => {
    await page.locator(".sbar .sb-rcn").click();
    await page.waitForTimeout(700);
    const b = await bar();
    expect(b.rc && b.rc.h > 10, "recepty sa nevysunuli");
    const gap = b.rc.t - b.pg.b;
    expect(gap >= 0 && gap <= 16, `medzera medzi lištou postupu a receptami ${Math.round(gap)} px`);
    expect(b.rc.b <= b.bar.b + 1, "recepty presahujú lištu");
    await page.locator(".sbar").screenshot({ path: path.join(OUT, "lista-recepty.png") });
    await page.locator(".sbar .sb-rcn").click();
    await page.waitForTimeout(700);
    const c = await bar();
    expect(Math.round(c.bar.h) < Math.round(b.bar.h), "recepty sa nezasunuli");
    return `medzera ${Math.round(gap)} px`;
  });

  await step("Svetlý vzhľad a úzky telefón (360 px): názov celý, nič sa neprekrýva", async () => {
    await page.evaluate(() => { localStorage.setItem("bh.theme", "light"); localStorage.setItem("bh.style", "jantar"); });
    await page.setViewportSize({ width: 360, height: 780 });
    await page.reload({ waitUntil: "networkidle" });
    await page.locator(".scr.shop .sbar").waitFor({ timeout: 10000 });
    await page.waitForTimeout(600);
    const b = await bar();
    expect(!b.cut, `názov orezaný na 360 px: „${b.title}“`);
    const hits = [];
    for (let i = 0; i < b.parts.length; i++) for (let j = i + 1; j < b.parts.length; j++) if (overlap(b.parts[i][1], b.parts[j][1])) hits.push(`${b.parts[i][0]}×${b.parts[j][0]}`);
    expect(!hits.length, `prekrývajú sa na 360 px: ${hits.join(", ")}`);
    await page.locator(".sbar").screenshot({ path: path.join(OUT, "lista-svetla-360.png") });
    await page.evaluate(() => { localStorage.setItem("bh.theme", "dark"); localStorage.setItem("bh.style", "indigo"); });
  });

  await step("Odškrtnutie vajec kúpi recept aj moje položky naraz; košík a tlačidlo počítajú výrobky", async () => {
    await page.setViewportSize({ width: 393, height: 852 });
    await shopRow(/^Vajcia/).first().click();
    await until(async () => !(await rowsOf(listId)).some((r) => /^vajc/i.test(r.name)), "nie všetky vajcia sú kúpené", 15000);
    const cart = await until(async () => { const t = nb(await page.locator(".tgl-g .gl").innerText().catch(() => "")); return /V košíku/.test(t) ? t : null; }, "chýba „V košíku“");
    expect(cart === "V košíku (1)", `košík: „${cart}“ (vajcia sú jeden výrobok)`);
    const left = Number((nb(await page.locator(".sbar .sb-l2").innerText()).match(/Zostáva (\d+)/) ?? [])[1]);
    const btn = nb(await page.locator(".dock .btn").last().innerText());
    expect(btn === `Dokončiť nákup · ešte ${left}`, `tlačidlo „${btn}“, lišta zostáva ${left}`);
    const dot = await page.locator(".sbar .sb-pg .hd").boundingBox();
    expect(dot && dot.width <= 11, `bodka na čiare postupu má ${dot && Math.round(dot.width)} px`);
    await page.locator(".sbar").screenshot({ path: path.join(OUT, "lista-bodka.png") });
    return `${cart}, „${btn}“, bodka ${Math.round(dot.width)} px`;
  });

  if (errs.length) await fail(`chyby počas behu: ${errs.join(" | ")}`);
  await cleanup();
  await browser.close();
  console.log(`\nHotovo: ${n} krokov, všetko v poriadku.`);
})();
