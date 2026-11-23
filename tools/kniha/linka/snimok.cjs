// Snímok stránky receptu: viditeľný text (innerText), JSON-LD a zoznam fotiek (najväčší zdroj zo srcset, rozmery).
// Nič na stránke neklikáme (žiadne súhlasy), len čítame.
// node snimok.cjs <pilot.json> <výstupný priečinok>
const { chromium } = require("playwright");
const fs = require("fs");
(async () => {
  const list = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  const OUT = process.argv[3];
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1366, height: 900 }, locale: "cs-CZ" });
  for (const [id, url] of Object.entries(list)) {
    const p = await ctx.newPage();
    try {
      await p.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
      await p.waitForTimeout(2500);
      for (let y = 0; y < 12; y++) { await p.mouse.wheel(0, 1200); await p.waitForTimeout(250); }
      const d = await p.evaluate(() => {
        const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent);
        const imgs = [...document.querySelectorAll("img")].map((i) => {
          let best = i.currentSrc || i.src;
          let bw = 0;
          const ss = i.getAttribute("srcset") || i.getAttribute("data-srcset") || "";
          for (const part of ss.split(",")) {
            const [u, w] = part.trim().split(/\s+/);
            const n = parseInt(w);
            if (u && n > bw) { bw = n; best = new URL(u, location.href).href; }
          }
          const r = i.getBoundingClientRect();
          return { src: best, w: i.naturalWidth, h: i.naturalHeight, sw: bw, dispW: Math.round(r.width), alt: i.alt, y: Math.round(r.top + scrollY) };
        }).filter((x) => x.src && !x.src.startsWith("data:") && (x.dispW >= 250 || x.sw >= 800));
        const og = document.querySelector('meta[property="og:image"]')?.content;
        return { title: document.title, text: document.body.innerText, ld, imgs, og };
      });
      fs.writeFileSync(`${OUT}/${id}.json`, JSON.stringify({ id, url, at: new Date().toISOString(), ...d }));
      console.log(id, d.text.length, "znakov,", d.imgs.length, "fotiek");
    } catch (e) {
      console.log(id, "CHYBA", String(e).slice(0, 120));
    }
    await p.close();
  }
  await b.close();
})();
