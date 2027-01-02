/**
 * Tlačidlo Pridať (vejár): ťuk → ponuka → druhá úroveň a okná; podržanie a pustenie = ponuka zmizne a nič nespustí;
 * jeden súvislý ťah = Zadať sumu; suma → Výdavky → Vrátiť ju zmaže (kontrola v DB); Nahrať bloček → kontrola fotiek
 * s výberom nákupu (nič sa neodošle); recept z odkazu a z textu otvorí správne okno.
 * Dotyk sa posiela cez Chrome DevTools – podržanie a mikrofón na skutočnom iPhone to nenahrádza.
 *
 * Spustenie: E2E_EMAIL=… E2E_PASSWORD=… node testy/pridat.cjs [adresa] [priečinok na fotky]
 */
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const BASE = (process.argv[2] || "https://design-v2-mobile-redesign-basket-harmony-v2.markoblaha.workers.dev").replace(/\/$/, "");
const OUT = process.argv[3] || path.join(__dirname, "vysledky", "pridat");
const { E2E_EMAIL: EMAIL, E2E_PASSWORD: PASSWORD } = process.env;
const env = Object.fromEntries(fs.readFileSync(path.join(__dirname, "..", ".env.staging"), "utf8").split("\n").filter((l) => /^VITE_/.test(l)).map((l) => l.split(/=(.*)/s).slice(0, 2)));
const API = env.VITE_SUPABASE_URL, KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!EMAIL || !PASSWORD) {
  console.error("Chýba E2E_EMAIL alebo E2E_PASSWORD (testovací účet z trezoru testovacej DB).");
  process.exit(2);
}
/** Najmenší platný obrázok (1×1 PNG) – fotka sa len ukáže na kontrole, neodosiela sa. */
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const tok = await fetch(`${API}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify({ email: EMAIL, password: PASSWORD }) }).then((r) => r.json());
  const H = { apikey: KEY, Authorization: `Bearer ${tok.access_token}`, "Content-Type": "application/json" };
  const sums = (amount) => fetch(`${API}/rest/v1/receipts?select=id,store_name&origin=eq.MANUAL&total=eq.${amount}`, { headers: H }).then((r) => r.json());

  const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: "sk-SK", permissions: ["microphone", "camera"] });
  await ctx.addInitScript(() => {
    localStorage.setItem("bh.locale", "sk");
    localStorage.setItem("bh.help", JSON.stringify({ started: true, off: true, firstHidden: true }));
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(`js: ${e.message}`));
  // Diktovanie sa len otvorí: žiadne skutočné volanie AI.
  await page.route("**/functions/v1/voice-live-token", (r) => r.fulfill({ status: 429, json: { error: "AI_GLOBAL_LIMIT" } }));

  let n = 0;
  const step = async (title, fn) => {
    n++;
    try {
      const note = await fn();
      await page.waitForTimeout(450);
      await page.screenshot({ path: path.join(OUT, `${String(n).padStart(2, "0")}.png`) });
      console.log(`✓ ${n}. ${title}${note ? ` – ${note}` : ""}`);
    } catch (e) {
      await page.screenshot({ path: path.join(OUT, `${String(n).padStart(2, "0")}-CHYBA.png`) });
      console.log(`✗ ${n}. ${title}\n  ${String(e.message).split("\n")[0]}${errs.length ? `\n  chyby: ${errs.join(" | ")}` : ""}`);
      await browser.close();
      process.exit(1);
    }
  };
  const expect = (ok, msg) => {
    if (!ok) throw new Error(msg);
  };
  const add = page.locator(".plus-btn");
  const act = (id) => page.locator(`.plus-lay.on [data-act="${id}"]`);
  const pick = async (...ids) => {
    await add.tap();
    for (const id of ids) {
      await act(id).waitFor();
      await page.waitForTimeout(500);
      await act(id).tap();
    }
  };
  const closeSheet = async () => {
    await page.keyboard.press("Escape");
    await page.locator(".bhm-ovl .sheet").waitFor({ state: "detached", timeout: 5000 });
  };
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  const centre = async (l) => {
    const b = await l.boundingBox();
    return [b.x + b.width / 2, b.y + b.height / 2];
  };
  const home = async () => {
    await page.goto(BASE);
    await add.waitFor({ timeout: 20000 });
    await page.waitForTimeout(1500);
  };

  await step("prihlásenie, tlačidlo celé v lište", async () => {
    await page.goto(`${BASE}/auth`, { waitUntil: "networkidle" });
    await page.locator('input[type="email"]').fill(EMAIL);
    await page.locator('input[type="password"]').first().fill(PASSWORD);
    await page.locator('form button[type="submit"]').click();
    await add.waitFor({ timeout: 20000 });
    await page.waitForTimeout(1500);
    const [b, bar] = [await add.boundingBox(), await page.locator("nav.tabbar").boundingBox()];
    expect(b.y >= bar.y && b.y + b.height <= bar.y + bar.height, "tlačidlo trčí z lišty");
    expect((await add.innerText()).includes("Pridať"), "v tlačidle nie je slovo Pridať");
    return `${Math.round(b.width)} × ${Math.round(b.height)}`;
  });
  await step("ťuk → 4 možnosti, × zavrie", async () => {
    await add.tap();
    await page.waitForTimeout(700);
    expect((await page.locator(".plus-lay.on [data-act]").count()) === 4, "nie sú 4 bubliny");
    await add.tap();
    await page.waitForTimeout(400);
    expect(!(await page.locator(".bhm-plus.open").count()), "ponuka ostala otvorená");
  });
  await step("Nový zoznam otvorí okno, obrazovka pod ním sa nezmení", async () => {
    const url = page.url();
    await pick("list");
    await page.locator("#nl-name").waitFor();
    expect(page.url() === url, "zmenila sa obrazovka");
  });
  await closeSheet();
  await step("Zadať sumu: samostatný výdavok → hláška → Vrátiť ho zmaže", async () => {
    await pick("receipt", "sum");
    const sheet = page.locator(".sheet.sumsh");
    await sheet.waitFor();
    expect(await sheet.locator("button[type=submit]").isDisabled(), "bez sumy sa dá uložiť");
    await sheet.locator(".gl-sumin input").fill("3,17");
    await sheet.locator(".fl input").fill("Skúška sumy");
    await sheet.locator(".days").getByRole("button", { name: "Včera" }).tap(); // nie nákup s popisom „včera“
    await page.screenshot({ path: path.join(OUT, "suma.png") });
    await sheet.locator("button[type=submit]").tap();
    await page.getByText("Uložené vo Výdavkoch", { exact: false }).waitFor({ timeout: 8000 });
    expect((await sums(3.17)).length === 1, "suma nie je v DB");
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT, "suma-hlaska.png") });
    await page.getByRole("button", { name: "Vrátiť" }).tap();
    await page.getByText("Suma je zmazaná").waitFor({ timeout: 8000 });
    expect((await sums(3.17)).length === 0, "suma ostala v DB");
  });
  await step("jeden súvislý ťah: podržať → Pridať bloček → Zadať sumu → pustiť", async () => {
    const [x, y] = await centre(add);
    await touch("touchStart", x, y);
    await page.waitForTimeout(420);
    await touch("touchMove", x + 30, y - 120);
    const [rx, ry] = [x + 54, y - 216];
    await touch("touchMove", rx, ry);
    await page.waitForTimeout(450);
    expect(await page.locator('.plus-lay.on[data-l="receipt"]').count(), "druhá úroveň sa neotvorila");
    await touch("touchMove", x - 122, y - 118);
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(OUT, "tah.png") });
    await touch("touchEnd");
    await page.locator(".sheet.sumsh").waitFor({ timeout: 5000 });
  });
  await closeSheet();
  await step("podržanie a návrat na tlačidlo = zrušiť", async () => {
    const [x, y] = await centre(add);
    await touch("touchStart", x, y);
    await page.waitForTimeout(420);
    await page.screenshot({ path: path.join(OUT, "podrzanie.png") });
    await touch("touchMove", x, y - 90);
    await touch("touchMove", x, y - 4);
    await touch("touchEnd");
    await page.waitForTimeout(400);
    expect(!(await page.locator(".bhm-plus.open, .vx").count()), "niečo ostalo otvorené");
  });
  await step("Nahrať bloček → kontrola fotiek a výber nákupu", async () => {
    const chooser = page.waitForEvent("filechooser");
    await pick("receipt", "upload");
    await (await chooser).setFiles([{ name: "blocek.png", mimeType: "image/png", buffer: PNG }]);
    await page.locator(".rc-rev .rc-go").waitFor({ timeout: 8000 });
    const pill = page.locator(".rc-trip");
    if (await pill.count()) {
      await pill.tap();
      await page.locator(".sheet.picks .menu button").first().waitFor();
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(OUT, "nakup-k-blocku.png") });
      const name = await page.locator(".sheet.picks .menu button .tx b").first().innerText();
      await page.locator(".sheet.picks .menu button").first().tap();
      await pill.filter({ hasText: name }).waitFor({ timeout: 4000 });
      return (await pill.innerText()).replace(/\s+/g, " ");
    }
    return "bez nákupu bez bločku";
  });
  await home();
  await step("recept: odkaz a text otvoria každý svoje okno", async () => {
    await pick("recipe", "rlink");
    await page.locator('input[inputmode="url"]').waitFor();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT, "recept-odkaz.png") });
    await closeSheet();
    await pick("recipe", "rtext");
    await page.locator("textarea.input").waitFor();
    await closeSheet();
  });
  await step("„+“ vo Výdavkoch otvorí Ako pridáš bloček?", async () => {
    await page.locator("nav.tabbar button").last().tap();
    await page.getByRole("button", { name: "Pridať výdavok alebo bloček" }).tap();
    await act("sum").waitFor();
  });
  await home();
  await step("podržanie a pustenie = ponuka zmizne, nič sa nespustí", async () => {
    const [x, y] = await centre(add);
    await touch("touchStart", x, y);
    await page.waitForTimeout(900);
    expect(await page.locator(".bhm-plus.open").count(), "podržanie ponuku neotvorilo");
    await touch("touchEnd");
    await page.waitForTimeout(900);
    expect(!(await page.locator(".bhm-plus.open, .vx, .bhm-ovl .sheet").count()), "niečo ostalo otvorené");
  });
  await step("podržať, počkať na „Pridať recept“ a pustiť = druhý výber ostane, foťák sa nespustí", async () => {
    const [x, y] = await centre(add);
    await touch("touchStart", x, y);
    await page.waitForTimeout(420);
    await touch("touchMove", x + 60, y - 60);
    await touch("touchMove", x + 138, y - 90);
    await page.waitForTimeout(500);
    await touch("touchEnd");
    await page.waitForTimeout(500);
    expect(await page.locator('.plus-lay.on[data-l="recipe"]').count(), "druhý výber neostal otvorený");
    await add.tap();
    await add.tap();
    await page.waitForTimeout(400);
    expect(!(await page.locator(".bhm-plus.open").count()), "ponuka sa nedá zavrieť");
  });
  await step("ťuk → Nadiktovať nákup → najbližší nákup otvorí diktovanie", async () => {
    await pick("voice");
    const near = page.locator('.plus-lay.on[data-l="voice"] [data-act]').first();
    await near.waitFor();
    await page.waitForTimeout(500);
    await near.tap();
    await page.locator(".vx .vx-target").waitFor({ timeout: 8000 });
    return (await page.locator(".vx-target").innerText()).replace(/\s+/g, " ");
  });
  if (errs.length) console.log("chyby:", errs.join(" | "));
  await browser.close();
  process.exit(errs.length ? 1 : 0);
})();
