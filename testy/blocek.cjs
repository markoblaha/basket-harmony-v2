/**
 * Bloček od fotky po výsledok, ako ho robí človek: Odfotiť bloček → Z galérie → „Čítam bloček“ →
 * (nové fotenie: kontrola fotiek pred odoslaním; LIVE=1 = živý fotoaparát v appke s falošnou kamerou) →
 * obrazovka sa hneď zavrie („Bloček sa číta na pozadí“) → server ho prečíta → detail bločku so sumou. MULTI=1 = 2 časti fotoaparátom. Overí aj databázu (stav, obchod, dátum, suma, položky, cena AI).
 * Fotka bločku sa vyrobí v prehliadači (Lidl, 15. 1. 2020, 4 položky, spolu 5,85 €; BIG=1 → 26 nových produktov)
 * a má jedinečné číslo dokladu, aby to nebola duplicita. Bloček ostane v testovacej domácnosti (dátum 2020 – nekazí aktuálne Výdavky).
 * Stojí jedno čítanie AI (~0,4 centa) + zjednotenie produktov.
 *
 * Spustenie: E2E_EMAIL=… E2E_PASSWORD=… node testy/blocek.cjs [adresa] [priečinok na fotky]
 * Testovací účet je v trezore testovacej DB (e2e_test_email, e2e_test_password).
 */
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const BASE = (process.argv[2] || "https://design-v2-mobile-redesign-basket-harmony-v2.markoblaha.workers.dev").replace(/\/$/, "");
const OUT = process.argv[3] || path.join(__dirname, "vysledky", "blocek");
const { E2E_EMAIL: EMAIL, E2E_PASSWORD: PASSWORD } = process.env;
if (!EMAIL || !PASSWORD) {
  console.error("Chýba E2E_EMAIL alebo E2E_PASSWORD (testovací účet z trezoru testovacej DB).");
  process.exit(2);
}

const RUN = new Date().toISOString().replace(/\D/g, "").slice(2, 14);
// MULTI=1: bloček odfotený fotoaparátom po dvoch častiach (horná a dolná polovica s prekrytím) = jeden doklad z 2 strán.
const MULTI = process.env.MULTI === "1";
// BIG=1: dlhý bloček s 26 zvláštnymi položkami (nové produkty) – overí, že sa zjednotia všetky, nie len prvá dávka (20).
const BIG = process.env.BIG === "1";
// LIVE=1: živý fotoaparát v appke – prehliadač dostane falošnú kameru, ktorá ukazuje fotku bločku (ffmpeg → .y4m).
const LIVE = process.env.LIVE === "1";
const LINES = BIG
  ? [
      ["Tahini sezamová pasta 250g", "3,49"], ["Kokosové mlieko 400ml", "1,79"], ["Chia semienka 200g", "2,29"],
      ["Quinoa biela 500g", "3,99"], ["Bulgur 500g", "1,89"], ["Ryžové rezance 250g", "1,59"], ["Sójová omáčka 150ml", "1,99"],
      ["Wasabi pasta 43g", "2,49"], ["Nori riasy 10ks", "2,99"], ["Mirin 150ml", "3,29"], ["Kari pasta zelená 50g", "1,69"],
      ["Arašidové maslo 350g", "2,79"], ["Javorový sirup 250ml", "5,99"], ["Datle sušené 200g", "2,19"],
      ["Mandle lúpané 100g", "2,49"], ["Kešu orechy 100g", "2,59"], ["Pistácie solené 150g", "3,89"], ["Goji 100g", "2,99"],
      ["Matcha čaj 30g", "6,99"], ["Kardamón celý 20g", "2,39"], ["Škorica celá 15g", "1,49"], ["Badián 10g", "1,79"],
      ["Vanilkový struk 1ks", "3,49"], ["Šafrán 0,1g", "4,99"], ["Pesto rosso 190g", "2,69"], ["Harissa pasta 90g", "2,29"],
    ].map(([n, s]) => [n, "", s])
  : [
      ["Rožok tukový 40g", "10 x 0,10", "1,00"],
      ["Mlieko polotučné 1,5% 1l", "", "0,89"],
      ["Maslo 82% 250g", "", "2,49"],
      ["Banány", "1,234 kg x 1,19", "1,47"],
    ];
const TOTAL = Math.round(LINES.reduce((a, l) => a + Number(l[2].replace(",", ".")), 0) * 100) / 100;
const TOTAL_TXT = TOTAL.toFixed(2).replace(".", ",");
const receiptHtml = `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#ddd">
<div id="r" style="width:380px;margin:20px;padding:24px 22px;background:#fff;font:15px/1.45 'DejaVu Sans Mono',monospace;color:#111">
<div style="text-align:center;font-weight:bold;font-size:20px">LIDL</div>
<div style="text-align:center">Lidl Slovenská republika, v.o.s.<br>Ružinovská 1, Bratislava<br>IČO: 35793783 DIČ: 2020257065<br>ID: ${RUN}</div>
<div style="margin:10px 0;border-top:1px dashed #000"></div>
${LINES.map(([n, q, s]) => `<div style="display:flex;justify-content:space-between"><span>${n}</span><span>${s} A</span></div>${q ? `<div style="padding-left:16px">${q}</div>` : ""}`).join("")}
<div style="margin:10px 0;border-top:1px dashed #000"></div>
<div style="display:flex;justify-content:space-between;font-weight:bold;font-size:18px"><span>SPOLU EUR</span><span>${TOTAL_TXT}</span></div>
<div style="display:flex;justify-content:space-between"><span>Platba kartou</span><span>${TOTAL_TXT}</span></div>
<div style="margin:10px 0;border-top:1px dashed #000"></div>
<div style="margin-top:8px">15.01.2020  17:42   Pokl. 3</div>
<div>Č. dokladu: 0003-${RUN}</div>
<div style="text-align:center;margin-top:10px">Ďakujeme za nákup</div>
</div></body>`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();

  // 1) Fotka bločku
  const img = path.join(OUT, `blocek-${RUN}.jpg`);
  const p0 = await browser.newPage({ deviceScaleFactor: 2 });
  await p0.setContent(receiptHtml);
  await p0.locator("#r").screenshot({ path: img, type: "jpeg", quality: 88 });
  // MULTI: dve fotky – horných 60 % a dolných 60 % bločku (časti sa prekrývajú ako pri fotení po častiach)
  const parts = [];
  if (MULTI) {
    const box = await p0.locator("#r").boundingBox();
    for (const [i, from] of [[1, 0], [2, 0.4]]) {
      const file = path.join(OUT, `blocek-${RUN}-cast${i}.jpg`);
      await p0.screenshot({ path: file, type: "jpeg", quality: 88, clip: { x: box.x, y: box.y + box.height * from, width: box.width, height: box.height * 0.6 } });
      parts.push(file);
    }
  }
  await p0.close();
  let cam = browser;
  if (LIVE) {
    const y4m = path.join(OUT, `blocek-${RUN}.y4m`);
    // bloček na tmavom pozadí v pomere telefónu (1080 × 1920), ako ho vidí zadný fotoaparát
    require("child_process").execSync(`ffmpeg -y -loglevel error -loop 1 -i ${img} -vf "scale=900:-2,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:0x3a3027" -r 5 -t 2 -pix_fmt yuv420p ${y4m}`);
    cam = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-video-capture=${y4m}`] });
  }

  const ctx = await cam.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: "sk-SK" });
  await ctx.addInitScript(() => {
    localStorage.setItem("bh.locale", "sk");
    localStorage.setItem("bh.help", JSON.stringify({ started: true, off: true, firstHidden: true }));
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(`js: ${e.message}`));
  page.on("response", (r) => { if (r.status() >= 400 && /supabase\.co/.test(r.url())) errs.push(`http ${r.status()}: ${r.url().replace(/\?.*/, "").slice(-70)}`); });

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
      if (cam !== browser) await cam.close();
      process.exit(1);
    }
  };

  const env = Object.fromEntries(fs.readFileSync(path.join(__dirname, "..", ".env.staging"), "utf8").split("\n").filter((l) => /^VITE_/.test(l)).map((l) => l.split(/=(.*)/s).slice(0, 2)));
  const api = async () => {
    const url = env.VITE_SUPABASE_URL, key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
    const tok = await fetch(`${url}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: key, "Content-Type": "application/json" }, body: JSON.stringify({ email: EMAIL, password: PASSWORD }) }).then((r) => r.json());
    const h = { apikey: key, Authorization: `Bearer ${tok.access_token}` };
    return (q) => fetch(`${url}/rest/v1/${q}`, { headers: h }).then((r) => r.json());
  };

  const started = Date.now();
  await step("prihlásenie", async () => {
    await page.goto(`${BASE}/auth`, { waitUntil: "networkidle" });
    await page.locator('input[type="email"]').fill(EMAIL);
    await page.locator('input[type="password"]').first().fill(PASSWORD);
    await page.locator('form button[type="submit"]').click();
    await page.waitForURL((u) => !u.pathname.startsWith("/auth"), { timeout: 20000 });
  });
  if (LIVE)
    await step("Odfotiť bloček → živý fotoaparát v appke → spúšť → Hotovo → „Prečítať bloček (1 fotka)“", async () => {
      await page.goto(`${BASE}/scan`, { waitUntil: "networkidle" });
      await page.locator("video.rc-video.on").waitFor({ timeout: 15000 });
      await page.waitForTimeout(600);
      await page.getByRole("button", { name: "Odfotiť", exact: true }).click();
      await page.getByRole("button", { name: "Skontrolovať 1 fotku" }).click();
      await page.getByRole("button", { name: "Prečítať bloček (1 fotka)" }).click();
    });
  else if (MULTI)
    await step("Odfotiť bloček → fotoaparát telefónu po 2 častiach → kontrola → „Prečítať bloček (2 fotky)“", async () => {
      await page.goto(`${BASE}/scan`, { waitUntil: "networkidle" });
      // headless prehliadač nemá kameru → appka ponúkne fotoaparát telefónu (input capture)
      await page.getByRole("button", { name: "Odfotiť fotoaparátom telefónu" }).waitFor({ timeout: 15000 });
      await page.locator('input[type="file"][capture]').setInputFiles(parts[0]);
      await page.getByRole("button", { name: "Ďalšia časť" }).click();
      await page.locator('input[type="file"][capture]').setInputFiles(parts[1]);
      await page.getByRole("button", { name: "Prečítať bloček (2 fotky)" }).click();
    });
  else
    await step("Odfotiť bloček → Galéria → kontrola → „Prečítať bloček (1 fotka)“", async () => {
      await page.goto(`${BASE}/scan`, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "Galéria" }).waitFor({ timeout: 15000 });
      await page.locator('input[type="file"][multiple]').setInputFiles(img);
      await page.getByRole("button", { name: "Prečítať bloček (1 fotka)" }).click();
    });
  const t0 = Date.now();
  await step("po nahratí sa obrazovka hneď zavrie – „Bloček sa číta na pozadí“ (na AI sa nečaká)", async () => {
    await page.getByText("Bloček sa číta na pozadí", { exact: false }).first().waitFor({ timeout: 30000 });
    await page.waitForURL((u) => !u.pathname.startsWith("/scan"), { timeout: 5000 });
    console.log(`  obrazovka zavretá ${((Date.now() - t0) / 1000).toFixed(1)} s po výbere fotiek`);
  });
  let receiptId = "";
  await step("server prečíta bloček na pozadí do 120 s", async () => {
    const get = await api();
    for (let i = 0; i < 60; i++) {
      const [r] = await get(`receipts?select=id,status&order=created_at.desc&limit=1`);
      if (r && r.status !== "PROCESSING") {
        receiptId = r.id;
        console.log(`  prečítané za ${((Date.now() - t0) / 1000).toFixed(0)} s od výberu fotiek (${r.status})`);
        if (MULTI) {
          const pages = await get(`receipt_pages?select=position&receipt_id=eq.${r.id}`);
          if (pages.length !== 2) throw new Error(`strán dokladu ${pages.length}, čakali sa 2`);
        }
        return;
      }
      await new Promise((res) => setTimeout(res, 2000));
    }
    throw new Error("bloček sa do 120 s neprečítal");
  });
  await step("detail bločku v appke ukazuje sumu", async () => {
    await page.goto(`${BASE}/receipts/${receiptId}`, { waitUntil: "networkidle" });
    await page.getByText(TOTAL_TXT).first().waitFor({ timeout: 15000 });
  });
  await step(`databáza: Lidl, 15. 1. 2020, ${TOTAL_TXT} €, ${LINES.length} položiek, zapísaná cena AI`, async () => {
    const get = await api();
    const rows = await get(`receipts?select=id,status,store_name,purchased_on,total,review_reason,receipt_items(raw_name,line_total)&order=created_at.desc&limit=1`);
    const r = rows[0];
    if (!r) throw new Error("bloček v DB nie je");
    console.log(`  ${r.status} · ${r.store_name} · ${r.purchased_on} · ${r.total} € · ${r.receipt_items.length} položiek${r.review_reason ? ` · ${r.review_reason}` : ""}`);
    for (const it of r.receipt_items) console.log(`    ${it.raw_name} – ${it.line_total}`);
    const bad = [];
    // Dátum z roku 2020 databáza zámerne označí na kontrolu (DATE_SUSPECT) – iný dôvod kontroly je chyba.
    if (r.status !== "OK" && !(r.status === "NEEDS_REVIEW" && r.review_reason === "DATE_SUSPECT")) bad.push(`stav ${r.status} ${r.review_reason ?? ""}`);
    if (!/lidl/i.test(r.store_name ?? "")) bad.push(`obchod ${r.store_name}`);
    if (r.purchased_on !== "2020-01-15") bad.push(`dátum ${r.purchased_on}`);
    if (Number(r.total) !== TOTAL) bad.push(`suma ${r.total}`);
    if (r.receipt_items.length !== LINES.length) bad.push(`${r.receipt_items.length} položiek`);
    const sum = r.receipt_items.reduce((a, it) => a + Number(it.line_total), 0);
    if (Math.abs(sum - TOTAL) > 0.001) bad.push(`súčet položiek ${sum.toFixed(2)}`);
    const usage = await get(`ai_usage?select=fn,model,cost_usd,ok&receipt_id=eq.${r.id}`);
    if (!usage.length) bad.push("žiadny záznam v ai_usage");
    for (const u of usage) console.log(`  AI: ${u.fn} ${u.model} ${(Number(u.cost_usd) * 100).toFixed(3)} c ${u.ok ? "" : "(neúspešné)"}`);
    if (bad.length) throw new Error(bad.join(", "));
  });
  await step("zjednotenie všetkých produktov bločku (normalize-products) do 150 s", async () => {
    const get = await api();
    for (let i = 0; i < 30; i++) {
      const [r] = await get(`receipts?select=receipt_items(raw_name,products(name,normalized,kind))&order=created_at.desc&limit=1`);
      const items = r?.receipt_items ?? [];
      const left = items.filter((it) => !it.products?.normalized || !it.products?.kind);
      if (items.length && !left.length) {
        for (const it of items.slice(0, 8)) console.log(`    ${it.raw_name} → ${it.products.name} (${it.products.kind})`);
        if (items.length > 8) console.log(`    … a ďalších ${items.length - 8}, všetky zjednotené s druhom`);
        return;
      }
      if (i === 29) throw new Error(`nezjednotené ostali: ${left.length} z ${items.length} (${left.slice(0, 3).map((it) => it.raw_name).join(", ")}…)`);
      await new Promise((res) => setTimeout(res, 5000));
    }
  });
  if (errs.length) console.log("Chyby počas behu:", errs.join(" | "));
  await browser.close();
  if (cam !== browser) await cam.close();
  console.log(`Výsledok: ${n}/${n} krokov · fotky v ${OUT}`);
})();
