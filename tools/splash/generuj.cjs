/**
 * Úvodné obrázky pre iPhone (apple-touch-startup-image): iOS ich ukáže okamžite po ťuknutí na ikonu appky na ploche,
 * ešte kým sa spustí prehliadač – bez nich je čierna obrazovka. Obrázok je prvý obrázok úvodnej animácie z index.html
 * (#splash): pozadie a dlaždica loga témy Jantár na rovnakom mieste, bez košíka a textu – tie hneď potom dokreslí animácia.
 *
 * Spustenie (po zmene úvodnej obrazovky alebo nových iPhonoch): node tools/splash/generuj.cjs
 * Potom obrázky zmenšiť (paleta 128 farieb, ~22 kB namiesto ~110 kB): python3 -c "from PIL import Image; import glob; [Image.open(f).convert('RGB').quantize(128).save(f, optimize=True) for f in glob.glob('public/splash/*.png')]"
 * Vytvorí public/splash/*.png a prepíše blok <!-- splash:start --> … <!-- splash:end --> v index.html.
 * iPhone si obrázky načíta pri pridaní appky na plochu – po zmene treba appku z plochy odstrániť a pridať znova.
 */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const OUT = path.join(ROOT, "public", "splash");
// CSS šírka × výška (na výšku) a hustota bodov iPhonov od SE 2 po iPhone 17 / Air.
const DEVICES = [
  [375, 667, 2], [414, 896, 2], [360, 780, 3], [375, 812, 3], [390, 844, 3], [393, 852, 3], [402, 874, 3],
  [414, 896, 3], [420, 912, 3], [428, 926, 3], [430, 932, 3], [440, 956, 3],
];
// Rovnaké hodnoty ako skript v index.html pre tému Jantár (pozadie lišty = pozadie úvodu, farby tlačidla).
const MODES = {
  light: { bg: "#f0dccd", a1: "#dd6b33", a2: "#b54a19", on: "#fff" },
  dark: { bg: "#31150a", a1: "#e8763d", a2: "#c2501c", on: "#fff" },
};

(async () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
  const splash = html.match(/<div id="splash"[\s\S]*?<\/svg>\s*<\/span>\s*<b>[\s\S]*?<\/div>\s*<\/div>/)[0];
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const links = [];
  for (const [w, h, dpr] of DEVICES) {
    for (const [mode, c] of Object.entries(MODES)) {
      const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
      await page.setContent(`<!doctype html><html><head><style>${css}
        html, body { margin: 0; }
        :root { --sbar: ${c.bg}; --sp-bg: none; --sp-a1: ${c.a1}; --sp-a2: ${c.a2}; --sp-on: ${c.on}; --sp-fg: #000; }
        #splash *, #splash *::before, #splash *::after { animation: none !important; transition: none !important; }
        #splash .sp-logo::before, #splash .sp-logo::after, #splash .base, #splash .trace { display: none; }
        #splash b, #splash .sp-bar { visibility: hidden; }
      </style></head><body>${splash}</body></html>`);
      const name = `${w}x${h}-${dpr}x-${mode}.png`; // bez „@“ – Cloudflare ho presmeruje na %40
      await page.screenshot({ path: path.join(OUT, name) });
      await page.close();
      links.push(`    <link rel="apple-touch-startup-image" href="/splash/${name}" media="(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: portrait) and (prefers-color-scheme: ${mode})" />`);
    }
  }
  await browser.close();
  const block = `<!-- splash:start (tools/splash/generuj.cjs) -->\n${links.join("\n")}\n    <!-- splash:end -->`;
  const next = html.replace(/<!-- splash:start[\s\S]*?<!-- splash:end -->/, block);
  if (next === html && !html.includes("splash:start")) throw new Error("V index.html chýba blok <!-- splash:start --> … <!-- splash:end -->");
  fs.writeFileSync(path.join(ROOT, "index.html"), next);
  const size = fs.readdirSync(OUT).reduce((a, f) => a + fs.statSync(path.join(OUT, f)).size, 0);
  console.log(`${links.length} obrázkov, spolu ${(size / 1024).toFixed(0)} kB`);
})();
