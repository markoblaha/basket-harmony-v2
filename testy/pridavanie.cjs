/**
 * Pridávanie do zoznamu ťukaním na bubliny (návrh prototyp/pridavanie-navrh.html): nový zoznam → okno pridávania →
 * „ban“ → 3 rýchle ťuky na prvú známu bublinu = jeden riadok s 3 ks, pole sa vyprázdni, bublina sa nezväčší
 * (počet je odznak na ikone, pásik beží vnútri) → po dokončení ťukania sa návrhy vymenia za časté veci (v databáze 3 ks)
 * → ťuk na častú vec: ostane rovnako veľká, susedné sa nepohnú, potom odíde a nahradí ju ďalšia →
 * „rozky 2“ + Enter → posúvanie zoznamu nechá klávesnicu (pole ostane aktívne) → ťuk do zoznamu okno zavrie →
 * ťuk na častú vec (odíde) a jej zmazanie v zozname = bublina sa vráti na koniec radu (v tomto zozname).
 * Zapisuje do testovacej databázy (zoznam „Pridávanie …“ v testovacej domácnosti, na konci sa archivuje).
 *
 * Spustenie: E2E_EMAIL=… E2E_PASSWORD=… node testy/pridavanie.cjs [adresa] [priečinok na fotky]
 * Testovací účet je v trezore testovacej DB (e2e_test_email, e2e_test_password).
 */
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const BASE = (process.argv[2] || "https://design-v2-mobile-redesign-basket-harmony-v2.markoblaha.workers.dev").replace(/\/$/, "");
const OUT = process.argv[3] || path.join(__dirname, "vysledky", "pridavanie");
const { E2E_EMAIL: EMAIL, E2E_PASSWORD: PASSWORD } = process.env;
if (!EMAIL || !PASSWORD) {
  console.error("Chýba E2E_EMAIL alebo E2E_PASSWORD (testovací účet z trezoru testovacej DB).");
  process.exit(2);
}
const env = Object.fromEntries(fs.readFileSync(path.join(__dirname, "..", ".env.staging"), "utf8").split("\n").filter((l) => /^VITE_/.test(l)).map((l) => l.split(/=(.*)/s).slice(0, 2)));
const API = env.VITE_SUPABASE_URL, KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const tok = await fetch(`${API}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify({ email: EMAIL, password: PASSWORD }) }).then((r) => r.json());
  const H = { apikey: KEY, Authorization: `Bearer ${tok.access_token}`, "Content-Type": "application/json" };
  const dbItems = (listId) => fetch(`${API}/rest/v1/shopping_list_items?select=name,quantity,status&list_id=eq.${listId}`, { headers: H }).then((r) => r.json());

  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: "sk-SK" });
  await ctx.addInitScript(() => {
    localStorage.setItem("bh.locale", "sk");
    localStorage.setItem("bh.help", JSON.stringify({ started: true, off: true, firstHidden: true }));
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(`js: ${e.message}`));
  page.on("response", (r) => { if (r.status() >= 400 && /supabase\.co/.test(r.url())) errs.push(`http ${r.status()}: ${r.url().replace(/\?.*/, "").slice(-70)}`); });

  const name = `Pridávanie ${new Date().toISOString().slice(5, 16).replace("T", " ")}`;
  let listId = null;
  let n = 0;
  const fail = async (msg) => {
    await page.screenshot({ path: path.join(OUT, `${String(n).padStart(2, "0")}-CHYBA.png`) });
    console.log(`✗ ${n}. ${msg}`);
    if (errs.length) console.log("  chyby:", errs.join(" | "));
    if (listId) await fetch(`${API}/rest/v1/shopping_lists?id=eq.${listId}`, { method: "PATCH", headers: H, body: JSON.stringify({ is_archived: true }) });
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
      await fail(`${title}\n  ${String(e.message).split("\n")[0]}`);
    }
  };
  const expect = (ok, msg) => {
    if (!ok) throw new Error(msg);
  };
  const box = () => page.locator(".dock .field input");
  /** Názvy v bublinách, ktoré sa nezmestili celé (skrátené „…“). */
  const cut = () => page.locator(".bb-row .bb .bb-t b").evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 0.5).map((e) => e.textContent));
  const focused = () => page.evaluate(() => document.activeElement?.tagName === "INPUT");

  await step("prihlásenie", async () => {
    await page.goto(`${BASE}/auth`, { waitUntil: "networkidle" });
    await page.locator('input[type="email"]').fill(EMAIL);
    await page.locator('input[type="password"]').first().fill(PASSWORD);
    await page.locator('form button[type="submit"]').click();
    await page.waitForURL((u) => !u.pathname.startsWith("/auth"), { timeout: 20000 });
  });
  await step(`nový zoznam „${name}“`, async () => {
    await page.goto(`${BASE}/lists`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Nový zoznam" }).first().click();
    await page.getByPlaceholder("Napr. Víkendový nákup alebo Metro").fill(name);
    await page.getByRole("button", { name: `Vytvoriť „${name}“` }).click();
    await page.waitForURL(/\/lists\/[0-9a-f-]{36}/, { timeout: 15000 });
    listId = page.url().match(/\/lists\/([0-9a-f-]{36})/)[1];
    await page.waitForLoadState("networkidle");
  });
  await step("ťuk do poľa = okno pridávania so zoznamom", async () => {
    await box().tap();
    await page.locator(".dock.addwin .aw-body").waitFor({ timeout: 5000 });
    expect(await focused(), "pole nie je aktívne");
  });
  let chipName = "";
  await step("„ban“ + 3 rýchle ťuky na bublinu = 1 riadok s 3 ks, pole prázdne", async () => {
    await box().type("ban", { delay: 60 });
    await page.waitForTimeout(500);
    const chips = await page.locator(".bb-row .bb").evaluateAll((els) => els.map((e) => e.innerText.replace(/\n/g, " | ")));
    const first = page.locator(".bb-row .bb:not(.typed) .bb-m").first();
    expect(await first.count(), `žiadna známa bublina pre „ban“: ${JSON.stringify(chips)}`);
    chipName = (await first.locator(".bb-t b").innerText()).trim();
    const w0 = (await first.locator("xpath=..").boundingBox()).width;
    await first.tap();
    await page.waitForTimeout(110);
    await page.locator(".bb-row .bb.act .bb-m").tap();
    await page.waitForTimeout(110);
    await page.locator(".bb-row .bb.act .bb-m").tap();
    await page.waitForTimeout(200);
    const ui = await page.locator(".aw-body .row").first().innerText();
    expect(/3\s*ks/.test(ui), `riadok hneď po ťuknutiach: ${ui.replace(/\n/g, " | ")}`);
    expect((await page.locator(".bb-row .bb.act .bb-n > [aria-hidden]").innerText()).trim() === "3", "bublina neukazuje 3");
    // bublina ostala rovnako veľká (bez mínusu, počet na ikone) a pásik beží vnútri nej
    const act = await page.locator(".bb-row .bb.act").boundingBox();
    const bar = await page.locator(".bb-row .bb.act .bb-bar").boundingBox();
    expect(Math.abs(act.width - w0) < 1.5, `bublina sa zväčšila: ${Math.round(w0)} → ${Math.round(act.width)} px`);
    expect(bar && bar.x >= act.x && bar.x + bar.width <= act.x + act.width + 0.5, "pásik nie je vnútri bubliny");
    expect(!(await page.locator(".bb-row .bb-min").count()), "v bubline je mínus");
    expect((await box().inputValue()) === "", "pole sa po ťuknutí nevyprázdnilo");
    expect(await focused(), "ťuk na bublinu zobral poľu kurzor");
    return `${chipName} ${Math.round(w0)} px, bubliny: ${chips.join(" / ")}`;
  });
  await step("po dokončení ťukania sa návrhy vymenia za časté veci (v databáze 3 ks)", async () => {
    await page.waitForTimeout(2600);
    expect(await page.locator(".bb-row .bb-lab", { hasText: "Často kupuješ" }).count(), "po dokončení sa nevrátili časté veci");
    const rows = (await dbItems(listId)).filter((r) => r.status === "OPEN");
    expect(rows.length === 1 && Number(rows[0].quantity) === 3, `v databáze: ${JSON.stringify(rows)}`);
  });
  await step("ťuk na častú vec: rovnako veľká, potom ju na tom istom mieste nahradí ďalšia, rad sa nepohne", async () => {
    const f = page.locator(".bb-row .bb .bb-m").first();
    const before = (await f.locator(".bb-t b").innerText()).trim();
    const chip = () => page.locator(".bb-row .bb").nth(0).boundingBox();
    const next = () => page.locator(".bb-row .bb").nth(1).boundingBox();
    const [c0, n0] = [await chip(), await next()];
    await f.tap();
    await page.waitForTimeout(500);
    const [c1, n1] = [await chip(), await next()];
    expect(Math.abs(c1.width - c0.width) < 1.5, `bublina sa zväčšila: ${Math.round(c0.width)} → ${Math.round(c1.width)} px`);
    expect(!n0 || Math.abs(n1.x - n0.x) < 1.5, `susedná bublina sa posunula o ${Math.round(n1.x - n0.x)} px`);
    await page.waitForTimeout(2300);
    const after = (await page.locator(".bb-row .bb .bb-m").first().locator(".bb-t b").innerText()).trim();
    expect(after !== before, `bublina ${before} neodišla`);
    // náhrada je na tom istom mieste s tou istou šírkou, rad sa neposunul
    const [c2, n2] = [await chip(), await next()];
    expect(Math.abs(c2.x - c0.x) < 1.5 && Math.abs(c2.width - c0.width) < 1.5, `náhrada má iné miesto: ${Math.round(c0.x)}+${Math.round(c0.width)} → ${Math.round(c2.x)}+${Math.round(c2.width)}`);
    expect(!n0 || Math.abs(n2.x - n0.x) < 1.5, `po výmene sa susedná posunula o ${Math.round(n2.x - n0.x)} px`);
    const c = await cut();
    expect(!c.length, `skrátené názvy: ${c.join(", ")}`);
    const rows = (await dbItems(listId)).filter((r) => r.status === "OPEN");
    expect(rows.length === 2, `v databáze: ${JSON.stringify(rows)}`);
    return `${before} → ${after}`;
  });
  await step("„rozky 2“ + Enter", async () => {
    await box().type("rozky 2", { delay: 40 });
    await box().press("Enter");
    await page.waitForTimeout(2500);
    expect((await box().inputValue()) === "", "pole sa nevyprázdnilo");
    const rows = (await dbItems(listId)).filter((r) => r.status === "OPEN");
    const r = rows.find((x) => /^ro[zž]k/i.test(x.name));
    expect(r && Number(r.quantity) >= 2, `v databáze: ${JSON.stringify(rows)}`);
    expect(await page.locator(".bb-row .bb-lab", { hasText: "Často kupuješ" }).count(), "po Enter sa nevrátili časté veci");
    return rows.map((x) => `${x.name} ${x.quantity}`).join(", ");
  });
  await step("posúvanie zoznamu prstom v okne (klávesnica ostane)", async () => {
    // menšia výška = viditeľná plocha nad klávesnicou; zoznam sa nezmestí a musí sa dať posunúť prstom
    await page.setViewportSize({ width: 375, height: 380 });
    await page.waitForTimeout(400);
    const body = page.locator(".aw-body");
    const m = await body.evaluate((e) => ({ sh: e.scrollHeight, ch: e.clientHeight }));
    expect(m.sh > m.ch + 20, `zoznam sa zmestí (${m.sh}/${m.ch}) – nie je čo posúvať`);
    const bx = await page.locator(".aw-body .row").first().boundingBox();
    const cdp = await ctx.newCDPSession(page);
    // skutočný dotyk prstom: položiť, ťahať nahor, pustiť
    const x0 = Math.round(bx.x + bx.width / 2), y0 = Math.round(bx.y + bx.height / 2) + 60;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x0, y: y0 }] });
    for (let i = 1; i <= 10; i++) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x0, y: y0 - i * 10 }] });
      await page.waitForTimeout(16);
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(400);
    const top = await body.evaluate((e) => e.scrollTop);
    expect(top > 20, `zoznam sa prstom neposunul (scrollTop ${top})`);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(300);
    expect(await page.locator(".dock.addwin").count(), "okno sa zavrelo");
    expect(await focused(), "pole stratilo kurzor");
  });
  await step("ťah prstom mimo zoznamu nič neposúva, ťah v zozname posunie zoznam", async () => {
    await page.evaluate(() => {
      window.__tm = [];
      window.addEventListener("touchmove", (e) => window.__tm.push(e.defaultPrevented), { passive: true });
    });
    const cdp = await ctx.newCDPSession(page);
    const drag = async (sel) => {
      const b = await page.locator(sel).first().boundingBox();
      const x = Math.round(b.x + b.width / 2), y = Math.round(b.y + b.height / 2);
      await page.evaluate(() => (window.__tm = []));
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      for (let i = 1; i <= 4; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - i * 12 }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      return page.evaluate(() => window.__tm);
    };
    await page.setViewportSize({ width: 375, height: 380 }); // ako s klávesnicou – zoznam sa nezmestí
    await page.waitForTimeout(400);
    const head = await drag(".aw-head .aw-ti");
    expect(head.length && head.every(Boolean), `ťah po hlavičke nebol zastavený: ${JSON.stringify(head)}`);
    // zoznam posúva appka sama (iPhone dotyk do zoznamu nepustí) – prehliadač nesmie posúvať nič iné
    await page.locator(".aw-body").evaluate((e) => (e.scrollTop = 0));
    await drag(".aw-body .row");
    const top = await page.locator(".aw-body").evaluate((e) => e.scrollTop);
    expect(top > 20, `ťah v zozname zoznam neposunul (scrollTop ${top})`);
    expect(await page.locator(".dock.addwin").count(), "okno sa zavrelo");
    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(300);
  });
  await step("potiahnutie riadku doprava v okne pridá 1 ks", async () => {
    const sum = async () => (await dbItems(listId)).filter((r) => r.status === "OPEN").reduce((s, r) => s + Number(r.quantity), 0);
    const before = await sum();
    await page.locator(".aw-body").evaluate((e) => (e.scrollTop = 0));
    const b = await page.locator(".aw-body .swfg").first().boundingBox();
    const x = Math.round(b.x + 60), y = Math.round(b.y + b.height / 2);
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let i = 1; i <= 10; i++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + i * 10, y }] }); await page.waitForTimeout(16); }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(2000);
    const after = await sum();
    expect(after === before + 1, `počet ${before} → ${after}`);
    expect(await page.locator(".dock.addwin").count(), "okno sa zavrelo");
    return `${before} → ${after}`;
  });
  await step("potiahnutie doku nadol okno zavrie", async () => {
    const b = await page.locator(".bb-dock .field").boundingBox();
    const x = Math.round(b.x + 40), y = Math.round(b.y + b.height / 2);
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let i = 1; i <= 8; i++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + i * 10 }] }); await page.waitForTimeout(16); }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(500);
    expect(!(await page.locator(".dock.addwin").count()), "okno ostalo otvorené");
    // späť do okna pre ďalší krok
    await box().click();
    await page.locator(".dock.addwin .aw-body").waitFor({ timeout: 5000 });
  });
  await step("ťuk do zoznamu okno zavrie (detail sa neotvorí)", async () => {
    await page.locator(".aw-body .row").first().tap();
    await page.waitForTimeout(600);
    expect(!(await page.locator(".dock.addwin").count()), "okno ostalo otvorené");
    expect(!(await page.locator(".sheet .sh-head").count()), "otvoril sa detail");
  });
  await step("ťuk na dve bubliny za sebou: obe sa nahradia na mieste celými názvami, rad sa vôbec nepohne", async () => {
    await page.waitForTimeout(600);
    const boxes = () => page.locator(".bb-row .bb").evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.x * 10) / 10, Math.round(r.width * 10) / 10, e.querySelector(".bb-t b")?.textContent || "·"]; }));
    const b0 = await boxes();
    await page.locator(".bb-row .bb .bb-m").nth(0).tap();
    await page.waitForTimeout(250);
    await page.locator(".bb-row .bb .bb-m").nth(1).tap();
    await page.waitForTimeout(400);
    const mid = await boxes();
    await page.waitForTimeout(2600);
    const b1 = await boxes();
    for (const [i, x] of b0.entries()) {
      for (const [when, arr] of [["počas", mid], ["po", b1]]) {
        const y = arr[i];
        expect(y && Math.abs(y[0] - x[0]) < 1.5 && Math.abs(y[1] - x[1]) < 1.5, `${when} výmeny sa bublina ${i + 1} pohla: ${x} → ${y}`);
      }
    }
    expect(b1[0][2] !== b0[0][2] && b1[1][2] !== b0[1][2], `bubliny sa nenahradili: ${b1.map((x) => x[2]).join(", ")}`);
    const c = await cut();
    expect(!c.length, `skrátené názvy: ${c.join(", ")}`);
    return `${b0.slice(0, 3).map((x) => x[2]).join(", ")} → ${b1.slice(0, 3).map((x) => x[2]).join(", ")}`;
  });
  await step("omylom ťuknutá častá vec: po zmazaní zo zoznamu sa bublina vráti na koniec radu", async () => {
    await page.waitForTimeout(600);
    const f = page.locator(".bb-row .bb .bb-m").first();
    const nm = (await f.locator(".bb-t b").innerText()).trim();
    await f.tap();
    await page.waitForTimeout(2500);
    const names = () => page.locator(".bb-row .bb .bb-t b").allInnerTexts().then((a) => a.map((x) => x.trim()));
    expect(!(await names()).includes(nm), `bublina ${nm} neodišla`);
    // zmazať v zozname: ťuk na riadok → detail → Zmazať
    await page.locator(".bhm-list .row", { hasText: nm }).first().locator(".tx").click();
    await page.getByRole("button", { name: "Zmazať" }).last().click();
    // v appke zmizne hneď; server potvrdí v pozadí – čakáme naň (najviac 10 s) a meriame, ako dlho to trvalo
    const t0 = Date.now();
    let gone = false;
    while (!gone && Date.now() - t0 < 10_000) {
      await page.waitForTimeout(300);
      gone = !(await dbItems(listId)).some((r) => r.status === "OPEN" && r.name === nm);
    }
    expect(gone, `${nm} je stále v databáze (10 s po zmazaní)`);
    const delMs = Date.now() - t0;
    const back = await names();
    expect(back.includes(nm), `${nm} sa do bublín nevrátil: ${back.join(", ")}`);
    expect(back[back.length - 1] === nm, `${nm} nie je na konci radu: ${back.join(", ")}`);
    // ďalší ťuk na prvú bublinu: odchádzajúcu nahradí iná vec, vrátená ostane na konci
    await page.locator(".bb-row .bb .bb-m").first().tap();
    await page.waitForTimeout(2500);
    const after = await names();
    expect(after[0] !== nm && after[after.length - 1] === nm, `po ďalšom ťuku: ${after.join(", ")}`);
    return `${nm} → zmazané (v DB do ${delMs} ms) → späť na konci: ${back.join(", ")} → ${after.join(", ")}`;
  });
  await step("bez chýb servera a JS", async () => {
    expect(!errs.length, errs.join(" | "));
  });
  await fetch(`${API}/rest/v1/shopping_lists?id=eq.${listId}`, { method: "PATCH", headers: H, body: JSON.stringify({ is_archived: true }) });
  console.log(`  testovací zoznam „${name}“ archivovaný`);
  await browser.close();
})();
