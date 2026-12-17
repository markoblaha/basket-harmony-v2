/**
 * Moje položky a recepty v zozname a v aktívnom nákupe (pokyn majiteľa 15. 12.: „Pomaranč 2×“, „+1 ks +1 ks“,
 * neprehľadná lišta nákupu). Simuluje, čo robí človek, a kontroluje obrazovku aj databázu naraz:
 *  Palacinky do nového zoznamu → pri vajciach „Aj pre mňa“ dvojitým ťuknutím a potom ešte raz (DB: jedna vlastná
 *  položka 3 ks, nie tri riadky) → napísané „vajcia“ (4 ks, stále jeden riadok) → „Pomaranč“ dvakrát rýchlo za sebou
 *  (jeden riadok 2 ks) → „Pomaranč 1 kg“ (iná jednotka = samostatný riadok) → aktívny nákup: vajcia jeden riadok,
 *  vpravo súčet „recept + 4 ks“ v jednom čísle, „4 ks pre teba“ raz, žiadne „+ 1 ks + 1 ks“; pomaranč „1 kg + 2 ks“;
 *  názvy sa nelámu v strede slova; lišta: celý názov zoznamu, nič sa neprekrýva, recepty sa vysunú tesne pod lištou
 *  postupu a posúvajú sa v nej; svetlý aj tmavý vzhľad, úzky aj široký telefón.
 *  Doplnené 15. 12. (pokyn „pre mňa je JEDNO množstvo: 500 g na recept + 1 kus, ALEBO namiesto kusu 200 g → 700 g“):
 *  „Aj pre mňa“ nastaví množstvo (ks | ml, krokovač, náhľad „Spolu na nákup“, Uložiť) – kus a potom 200 ml dá jeden
 *  riadok 200 ml, nie oboje; napísané „Pomaranč 1 kg“ nahradí 2 ks (hláška „namiesto 2 ks“). Počty: „Zostáva N“
 *  v lište = „ešte N“ na tlačidle; košík po výrobkoch; bodka na čiare postupu je malá.
 *  Doplnené 16. 12. (bod 16): „V košíku“ na konci, otvorené, jemne preškrtnuté, stlmené, ťuknutím späť do zoznamu;
 *  pri ťuknutí jemné preškrtnutie (1,5 px); krúžky receptov tlmené (návrh 4A).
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

  // „Aj pre mňa“ = nastaviť jedno množstvo pre teba (ks | g/ml), nie pridať navrch
  const recipeRow = (name) => page.locator(".rp-row", { has: page.locator(".tx > b", { hasText: name }) }).first();
  const openForMe = async (name) => {
    const row = recipeRow(name);
    if ((await row.locator(".rp-row").getAttribute("aria-expanded").catch(() => null)) !== "true" && (await row.getAttribute("aria-expanded")) !== "true") await row.click();
    await page.locator(".rp-x .rp-xb .chip", { hasText: /Aj pre mňa|Pre mňa:/ }).first().click();
    const g = page.getByRole("group", { name: "Pre mňa navyše:" });
    await g.waitFor({ timeout: 5000 });
    return g;
  };
  await step("„Aj pre mňa“ pri vajciach: + na 3 ks, dvojité ťuknutie na Uložiť → jedna vlastná položka 3 ks", async () => {
    await page.goto(`${BASE}/lists/${listId}`, { waitUntil: "networkidle" });
    const g = await openForMe(/^Vajcia/);
    expect(!(await g.getByRole("radiogroup").count()), "pri kusovej surovine je prepínač jednotiek");
    await g.getByRole("button", { name: "Viac" }).click();
    await g.getByRole("button", { name: "Viac" }).click();
    const prev = nb(await g.locator(".rp-fmt b").innerText());
    expect(prev === `${eggNeed + 3} ks`, `náhľad „Spolu na nákup“: „${prev}“`);
    await g.getByRole("button", { name: "Uložiť" }).dblclick();
    const own = await until(async () => { const o = await ownOf(listId, /^vajc/i); return o.length && Number(o[0].quantity) === 3 ? o : null; }, "vlastné vajcia nemajú 3 ks", 15000);
    await page.waitForTimeout(1200);
    const again = await ownOf(listId, /^vajc/i);
    expect(again.length === 1 && Number(again[0].quantity) === 3, `vlastné vajcia: ${again.map((x) => Number(x.quantity)).join(", ")}`);
    return `1 riadok, ${Number(own[0].quantity)} ks; náhľad „${prev}“`;
  });

  await step("Napísané „vajcia“ → pripočíta sa (4 ks), stále jeden riadok", async () => {
    await typeAdd("vajcia");
    await until(async () => { const o = await ownOf(listId, /^vajc/i); return o.length === 1 && Number(o[0].quantity) === 4; }, "napísané vajcia sa nepripočítali");
  });

  await step("„Pomaranč“ dvakrát rýchlo → jeden riadok 2 ks; potom „Pomaranč 1 kg“ → nahradí (1 kg, stále jeden riadok)", async () => {
    await typeAdd("Pomaranč");
    await typeAdd("Pomaranč");
    await until(async () => { const o = await ownOf(listId, /^pomaran/i); return o.length === 1 && Number(o[0].quantity) === 2; }, "pomaranče nie sú jeden riadok 2 ks", 15000);
    await typeAdd("Pomaranč 1 kg");
    await until(async () => /namiesto 2 ks/.test(nb(await page.locator("body").innerText())), "hláška nehovorí „namiesto 2 ks“", 8000);
    await page.screenshot({ path: path.join(OUT, "nahradenie-hlaska.png") });
    const o = await until(async () => { const x = await ownOf(listId, /^pomaran/i); return x.length === 1 && x[0].unit === "kg" && Number(x[0].quantity) === 1 ? x : null; }, "„Pomaranč 1 kg“ nenahradil 2 ks");
    await until(async () => /Pomaranč(\s*bez ceny)?\s*1 kg/.test(nb(await page.locator("body").innerText())), "zoznam na obrazovke neukazuje „Pomaranč 1 kg“", 8000);
    await page.keyboard.press("Escape").catch(() => {});
    return `DB: ${Number(o[0].quantity)} ${o[0].unit}, 1 riadok; hláška „… namiesto 2 ks“`;
  });

  let milkNeed = 0, milkName = "";
  await step("Mlieko: pre mňa 1 ks → náhľad „250 ml + 1 ks“; zmena na 200 ml → nahradí, náhľad a súčet 450 ml", async () => {
    const milk = (await rowsOf(listId)).find((r) => /^Mlieko/.test(r.name) && r.needs);
    expect(milk, "v zozname nie je mlieko z receptu");
    milkName = milk.name;
    milkNeed = milk.needs.reduce((s, x) => s + (x.u === "ml" ? Number(x.q) : x.u === "l" ? Number(x.q) * 1000 : 0), 0);
    expect(milkNeed > 0, `mlieko z receptu bez ml: ${JSON.stringify(milk.needs)}`);
    await page.goto(`${BASE}/lists/${listId}`, { waitUntil: "networkidle" });
    const mine = () => ownOf(listId, new RegExp(`^${milkName}$`, "i"));
    // 1) kus pre mňa
    let g = await openForMe(milkName);
    expect(await g.getByRole("radio", { name: "ml" }).count(), "chýba voľba „ml“");
    const p1 = nb(await g.locator(".rp-fmt b").innerText());
    expect(p1 === `${milkNeed} ml + 1 ks`, `náhľad pri 1 ks: „${p1}“`);
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT, "pre-mna-ks.png") });
    await g.getByRole("button", { name: "Uložiť" }).click();
    await until(async () => { const o = await mine(); return o.length === 1 && !o[0].unit && Number(o[0].quantity) === 1; }, "vlastné mlieko nie je 1 ks");
    const h1 = await until(async () => { const t = nb(await recipeRow(milkName).locator(".rp-me").innerText().catch(() => "")); return t === "1 ks pre teba" ? t : null; }, "pri mlieku chýba „1 ks pre teba“");
    // 2) namiesto kusu 200 ml
    g = await openForMe(milkName);
    await g.getByRole("radio", { name: "ml" }).click();
    const inp = g.locator(".rp-val input");
    await inp.fill("200");
    const p2 = nb(await g.locator(".rp-fmt b").innerText());
    expect(p2 === `${milkNeed + 200} ml`, `náhľad pri 200 ml: „${p2}“`);
    await page.screenshot({ path: path.join(OUT, "pre-mna-ml.png") });
    await g.getByRole("button", { name: "Uložiť" }).click();
    const o = await until(async () => { const x = await mine(); return x.length === 1 && x[0].unit === "ml" && Number(x[0].quantity) === 200 ? x : null; }, "200 ml nenahradilo kus (alebo vznikol druhý riadok)");
    const h2 = await until(async () => { const t = nb(await recipeRow(milkName).locator(".rp-me").innerText().catch(() => "")); return t === "200 ml pre teba" ? t : null; }, "pri mlieku nie je „200 ml pre teba“");
    return `náhľady „${p1}“ → „${p2}“; DB 1 riadok ${Number(o[0].quantity)} ${o[0].unit}; v zozname „${h1}“ → „${h2}“`;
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

  await step("Pomaranč: len „1 kg“ (moje je jedno množstvo)", async () => {
    const amt = await amtOf(shopRow(/^Pomaran/).first());
    expect(amt.join(" | ") === "1 kg", `pomaranč vpravo „${amt.join(" | ")}“`);
    return amt.join(" | ");
  });

  await step("Mlieko v nákupe: recept + 200 ml pre teba = jedno číslo, rozpis „✎ 200 ml pre teba“", async () => {
    const r = shopRow(new RegExp(`^${milkName}`)).first();
    const amt = await amtOf(r);
    expect(amt.join(" | ") === `${milkNeed + 200} ml`, `mlieko vpravo „${amt.join(" | ")}“, čakané „${milkNeed + 200} ml“`);
    const sub = nb(await r.locator(".rp-src").innerText());
    expect(sub.includes("200 ml pre teba") && !/ks pre teba/.test(sub), `rozpis mlieka „${sub}“`);
    return `${amt.join(" / ")}; „${sub}“`;
  });

  await step("Počty sedia: „Zostáva N“ v lište = „ešte N“ na tlačidle = riadky v nákupe", async () => {
    const left = Number((nb(await page.locator(".sbar .sb-l2").innerText()).match(/Zostáva (\d+)/) ?? [])[1]);
    const rows = await page.locator(".scr.shop .lst .row.tap").count();
    const ring = nb(await page.locator(".sbar .sb-big .sb-ring").innerText());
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
  // veľká karta nákupu (bod 3): po posune/odškrtnutí sa zmenší, ťuk ju zväčší
  const ensureBig = async () => {
    if (await page.locator(".sbar.mini").count()) {
      await page.locator(".sbar.mini").click();
      await page.waitForTimeout(600);
    }
  };
  const overlap = (a, b) => a && b && a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1;

  await step("Lišta nákupu: celý názov zoznamu, nič sa neprekrýva", async () => {
    await ensureBig();
    const b = await bar();
    expect(!b.cut, `názov v lište je orezaný: „${b.title}“`);
    const hits = [];
    for (let i = 0; i < b.parts.length; i++) for (let j = i + 1; j < b.parts.length; j++) if (overlap(b.parts[i][1], b.parts[j][1])) hits.push(`${b.parts[i][0]}×${b.parts[j][0]}`);
    expect(!hits.length, `prekrývajú sa: ${hits.join(", ")}`);
    await page.locator(".sbar").screenshot({ path: path.join(OUT, "lista-tmava.png") });
    return `„${b.title}“, výška lišty ${Math.round(b.bar.h)} px`;
  });

  await step("Bod 3: recepty pod lištou postupu bez ťukania; posun → malá karta (suma v kruhu, lišta, čas, recepty); ťuk → veľká; po 5 s malá", async () => {
    await ensureBig();
    const b = await bar();
    expect(b.rc && b.rc.h > 10, "pod lištou postupu nie sú recepty");
    const gap = b.rc.t - b.pg.b;
    expect(gap >= 0 && gap <= 16, `medzera medzi lištou postupu a receptami ${Math.round(gap)} px`);
    expect(b.rc.b <= b.bar.b + 1, "recepty presahujú kartu");
    expect(!(await page.locator(".sbar .sb-rcn").count()), "ostal štítok na vysúvanie receptov");
    const segs = await page.locator(".sbar .sb-big .sb-pg.seg .sg").count();
    const total = Number((nb(await page.locator(".sbar .sb-ring").first().innerText()).match(/z (\d+)/) ?? [])[1]);
    expect(segs === total, `úsekov na lište ${segs}, výrobkov ${total}`);
    const segH = await page.locator(".sbar .sb-big .sb-pg.seg .sg").first().evaluate((e) => e.getBoundingClientRect().height);
    expect(segH >= 4, `úseky lišty nevidno (výška ${segH} px)`);
    await page.locator(".sbar").screenshot({ path: path.join(OUT, "karta-velka.png") });
    const hBig = b.bar.h;
    // krátky nákup sa zmestí na obrazovku – v teste sa obsah dočasne predĺži, aby sa dalo posunúť
    await page.locator(".scr.shop .sc").evaluate((el) => { const b = el.querySelector(".body"); if (b) b.style.paddingBottom = "900px"; el.scrollBy(0, 200); });
    await until(async () => (await page.locator(".sbar.mini").count()) > 0, "karta sa po posune nezmenšila");
    await page.waitForTimeout(600);
    const m = await page.evaluate(() => {
      const box = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, h: r.height }; };
      return { bar: box(".sbar"), ring: box(".sbar .sb-small .sb-ring"), pg: box(".sbar .sb-small .sb-pg"), tm: box(".sbar .sb-small .tm"), rc: box(".sbar .sb-small .sb-rcb"),
        sum: document.querySelector(".sbar .sb-small .sb-ring .in")?.textContent ?? "" };
    });
    expect(m.bar.h < hBig - 40, `malá karta ${Math.round(m.bar.h)} px, veľká ${Math.round(hBig)} px`);
    expect(/€/.test(m.sum), `v malom kruhu nie je suma: „${m.sum}“`);
    expect(m.pg.l > m.ring.r && m.tm.l > m.pg.r - 1 && Math.abs((m.tm.t + m.tm.b) / 2 - (m.pg.t + m.pg.b) / 2) < 8, "lišta a čas nie sú vedľa kruhu v jednom riadku");
    expect(m.rc && m.rc.t >= m.pg.b - 1, "recepty nie sú pod lištou v malej karte");
    await page.locator(".sbar").screenshot({ path: path.join(OUT, "karta-mala.png") });
    await page.locator(".sbar.mini").click();
    await until(async () => !(await page.locator(".sbar.mini").count()), "ťuk nezväčšil kartu");
    await until(async () => (await page.locator(".sbar.mini").count()) > 0, "karta sa po 5 s sama nezmenšila", 8000);
    await page.locator(".scr.shop .sc").evaluate((el) => { el.scrollTo(0, 0); const b = el.querySelector(".body"); if (b) b.style.paddingBottom = ""; });
    await ensureBig();
    return `veľká ${Math.round(hBig)} px → malá ${Math.round(m.bar.h)} px, kruh „${nb(m.sum)}“, ${segs} úsekov`;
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
    // plynulé zmiznutie (17. 12.): sleduje sa prvok pod vajciami – posúva sa po malých krokoch, nie naraz o výšku riadku
    await shopRow(/^Vajcia/).first().evaluate((row) => { const nx = row.nextElementSibling ?? row.parentElement.nextElementSibling; if (nx) nx.setAttribute("data-watch", "1"); });
    const glide = await shopRow(/^Vajcia/).first().evaluate((row) => new Promise((res) => {
      const w = document.querySelector("[data-watch]");
      if (!w) return res(null);
      const ys = []; const t0 = performance.now();
      row.click();
      const f = () => { ys.push(w.getBoundingClientRect().top); if (performance.now() - t0 < 1900 && w.isConnected) requestAnimationFrame(f); else { const d = ys.slice(1).map((y, i) => Math.abs(y - ys[i])).filter((x) => x > 0.5); res({ steps: d.length, max: Math.round(Math.max(0, ...d)), total: Math.round(Math.abs(ys.at(-1) - ys[0])) }); } };
      requestAnimationFrame(f);
    }));
    expect(!glide || glide.total < 20 || (glide.steps >= 4 && glide.max <= 30), `po odškrtnutí zoznam poskočil: ${JSON.stringify(glide)}`);
    await until(async () => !(await rowsOf(listId)).some((r) => /^vajc/i.test(r.name)), "nie všetky vajcia sú kúpené", 15000);
    const cart = await until(async () => { const t = nb(await page.locator(".tgl-g .gl").innerText().catch(() => "")); return /V košíku/.test(t) ? t : null; }, "chýba „V košíku“");
    expect(cart === "V košíku (1)", `košík: „${cart}“ (vajcia sú jeden výrobok)`);
    await ensureBig();
    const left = Number((nb(await page.locator(".sbar .sb-l2").innerText()).match(/Zostáva (\d+)/) ?? [])[1]);
    const btn = nb(await page.locator(".dock .btn").last().innerText());
    expect(btn === `Dokončiť nákup · ešte ${left}`, `tlačidlo „${btn}“, lišta zostáva ${left}`);
    const on = await page.locator(".sbar .sb-small .sb-pg .sg.on").count();
    expect(on === 1, `vyplnených úsekov ${on}, vložený 1 výrobok`);
    await page.locator(".sbar").screenshot({ path: path.join(OUT, "lista-usek.png") });
    return `${cart}, „${btn}“, úsekov vyplnených ${on}; posun pod riadkom ${glide ? `${glide.total} px v ${glide.steps} krokoch, najväčší ${glide.max} px` : "–"}`;
  });

  await step("Bod 16: „V košíku“ na konci, otvorené, jemne preškrtnuté, stlmené; ťuknutie vráti vajcia; pri ťuknutí jemné preškrtnutie; tlmené krúžky receptov", async () => {
    const hint = page.locator(".cart-hint");
    expect(nb(await hint.innerText()) === "Ťuknutím položku vrátiš do zoznamu", "chýba veta pod „V košíku“");
    const row = page.locator(".cart-lst .row.done").first();
    const st = await row.evaluate((el) => ({ deco: getComputedStyle(el.querySelector(".tx > b")).textDecorationLine, thick: getComputedStyle(el.querySelector(".tx > b")).textDecorationThickness, op: Number(getComputedStyle(el).opacity), name: el.querySelector(".tx > b").textContent }));
    expect(/^Vajcia/.test(st.name), `v košíku „${st.name}“`);
    expect(st.deco === "line-through" && st.thick === "1.5px", `názov v košíku nie je jemne preškrtnutý (${st.deco} ${st.thick})`);
    expect(st.op < 1, `položka v košíku nie je stlmená (opacity ${st.op})`);
    const lastOpen = await page.locator(".scr.shop .row.tap:not(.done)").last().boundingBox();
    const head = await page.locator(".tgl-g").boundingBox();
    expect(lastOpen && head && head.y > lastOpen.y, "„V košíku“ nie je pod aktívnym zoznamom");
    await row.scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(OUT, "kosik-bod16.png") });
    await row.click();
    await until(async () => (await rowsOf(listId)).some((r) => /^vajc/i.test(r.name)), "vajcia sa nevrátili do zoznamu", 15000);
    await until(async () => (await shopRow(/^Vajcia/).count()) === 1 && !(await page.locator(".tgl-g").count()), "vajcia nie sú späť v aktívnom zozname");
    // tlmený krúžok receptu (návrh 4A): písmeno nie je biele na plnej farbe, obrys v tlmenej farbe
    const mk = await page.locator(".scr.shop .rp-src .rmk").first().evaluate((el) => { const c = getComputedStyle(el); return { color: c.color, bg: c.backgroundColor, sh: c.boxShadow }; });
    expect(mk.color !== "rgb(255, 255, 255)" && /inset/.test(mk.sh), `krúžok receptu je stále plný: ${JSON.stringify(mk)}`);
    // ťuknutie: fajka + jemné preškrtnutie cez stred názvu
    await shopRow(/^Vajcia/).first().click();
    const stk = page.locator(".scr.shop .row.ck .stk").first();
    await stk.waitFor({ timeout: 3000 });
    const strike = await stk.evaluate((el) => new Promise((res) => {
      const t0 = performance.now(), seen = [];
      const tick = () => { const c = getComputedStyle(el); seen.push(`${Math.round(performance.now() - t0)}:${c.backgroundSize}:${c.animationName}`); if (/^\d*[1-9]\d*(\.\d+)?(px|%) 1\.5px/.test(c.backgroundSize) && !/^0px/.test(c.backgroundSize) || performance.now() - t0 > 600) res(seen.slice(-1)[0] + (seen.length > 1 ? "" : "")); else requestAnimationFrame(tick); };
      tick();
    }));
    expect(/:\S+ 1\.5px:/.test(strike) && !/:0px /.test(strike), `preškrtnutie pri ťuknutí: ${strike}`);
    await page.locator(".scr.shop .row.ck").first().screenshot({ path: path.join(OUT, "tuk-preskrtnutie.png") });
    await until(async () => !(await rowsOf(listId)).some((r) => /^vajc/i.test(r.name)), "vajcia sa znova nekúpili", 15000);
    await page.locator(".tgl-g").scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(OUT, "kosik-bod16-b.png") });
    return `opacity ${st.op}, preškrtnutie ${st.thick}, vrátené; ťuk: ${strike}; krúžok ${mk.color}`;
  });

  await step("Bod 11: ťuk na bublinu „Často kupuješ“ → „Položky navyše“ plynulo hore pod lištou, pridaná položka zasvieti; s klávesnicou je hlavička navrchu okna", async () => {
    await ensureBig();
    await page.getByRole("button", { name: "Zavrieť nákup" }).click();
    await page.getByRole("button", { name: "Upraviť zoznam" }).last().click();
    await page.locator(".rgrp.own").waitFor({ timeout: 10000 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(600);
    const chip = page.locator(".bb-dock .bb-row .bb").first();
    const name = nb((await chip.innerText()).split("\n")[0]);
    await chip.click();
    // „Mlieko – to z receptov?“ (otázka je teraz nad bublinami, nie hore cez hlavičku)
    if (await page.locator(".gq").isVisible().catch(() => false)) await page.getByRole("button", { name: "Nie, iný výrobok" }).click();
    let lastSt = null;
    const st = await until(async () => {
      const x = lastSt = await page.evaluate(() => {
        const bar = document.querySelector(".bhm-top").getBoundingClientRect().bottom;
        const sec = document.querySelector(".rgrp.own");
        return { d: Math.round(sec.getBoundingClientRect().top - bar), y: Math.round(scrollY), flash: sec.querySelector(".flash .tx > b")?.textContent ?? null };
      });
      return x.d >= 0 && x.d <= 16 && x.flash ? x : null;
    }, "hlavička „Položky navyše“ nie je hore pod lištou alebo pridaná položka nezasvietila", 6000).catch((e) => fail(`${e.message ?? e} – naposledy ${JSON.stringify(lastSt)}`));
    expect(nb(st.flash).toLowerCase().startsWith(name.toLowerCase().slice(0, 4)), `zasvietila „${st.flash}“, ťuknuté „${name}“`);
    await page.screenshot({ path: path.join(OUT, "bod11-bublina.png") });
    await page.locator(".bb-dock form.field input").click();
    await page.waitForTimeout(700);
    const win = await page.evaluate(() => { const b = document.querySelector(".aw-body"); const h = b?.querySelector(".aw-own"); return { top: b?.scrollTop, head: h ? Math.round(h.getBoundingClientRect().top - b.getBoundingClientRect().top) : null }; });
    expect(win.head !== null && win.head <= 24, `v okne písania nie je „Položky navyše“ navrchu: ${JSON.stringify(win)}`);
    await page.screenshot({ path: path.join(OUT, "bod11-klavesnica.png") });
    return `„${name}“: hlavička ${st.d} px pod lištou (posun na ${st.y}), zasvietila „${nb(st.flash)}“; okno písania: hlavička ${win.head} px od vrchu`;
  });

  if (errs.length) await fail(`chyby počas behu: ${errs.join(" | ")}`);
  await cleanup();
  await browser.close();
  console.log(`\nHotovo: ${n} krokov, všetko v poriadku.`);
})();
