/**
 * Pozadie pod fotkou v Ochutnávači: rozmazaná, farebne zjemnená kópia tej istej fotky a jej prevládajúca farba.
 *
 * Vzhľad zodpovedá pôvodnému CSS `filter: blur(30px) brightness(.8) saturate(1.15)`, ale výpočet prebehne raz,
 * keď je fotka načítaná (prednačítanie susedných receptov), na malom plátne v tvare obrazovky: fotka sa nakreslí
 * „na celú plochu“, trikrát rozmaže (trojitý box blur ≈ Gaussovo rozmazanie), zosvetlí/zýti farby a uloží ako obrázok.
 * Prehliadač ho potom len zobrazuje – pri posúvaní sa nič nepočíta (CSS filter na celej obrazovke iPhone pri každom
 * prechode na ďalší recept zastavil). Plátno je malé (96 px), po zväčšení je hladké, lebo je už rozmazané.
 */
export type Backdrop = { bg: string; tint: string; wide: boolean };
const cache = new Map<string, Backdrop>();

/** Hotové pozadie pre adresu fotky (ak už bolo vypočítané). */
export const backdropOf = (url: string) => cache.get(url);

/** Trojitý box blur v jednom smere (kanály RGBA), okraje sa predlžujú – žiadne tmavé lemy. */
function boxBlur(src: Uint8ClampedArray, dst: Uint8ClampedArray, w: number, h: number, r: number, horizontal: boolean) {
  const len = horizontal ? w : h;
  const lines = horizontal ? h : w;
  const step = horizontal ? 4 : w * 4;
  const norm = 1 / (2 * r + 1);
  for (let l = 0; l < lines; l++) {
    const base = horizontal ? l * w * 4 : l * 4;
    for (let c = 0; c < 3; c++) {
      let acc = 0;
      for (let i = -r; i <= r; i++) acc += src[base + Math.min(len - 1, Math.max(0, i)) * step + c]!;
      for (let i = 0; i < len; i++) {
        dst[base + i * step + c] = acc * norm;
        acc += src[base + Math.min(len - 1, i + r + 1) * step + c]! - src[base + Math.max(0, i - r) * step + c]!;
      }
    }
    for (let i = 0; i < len; i++) dst[base + i * step + 3] = 255;
  }
}

/**
 * Rýchla cesta z už zobrazenej fotky. Safari na iPhone však niekedy nedovolí čítať farby z obrázka, ktorý podal
 * servisný program z pamäte (plátno je „zablokované“) – vtedy vráti undefined a použije sa requestBackdrop.
 */
export function makeBackdrop(img: HTMLImageElement, url: string): Backdrop | undefined {
  const hit = cache.get(url);
  if (hit) return hit;
  if (!img.naturalWidth) return undefined;
  return compute(img, img.naturalWidth, img.naturalHeight, url);
}

const pending = new Map<string, Promise<Backdrop | undefined>>();
/**
 * Spoľahlivá cesta: stiahne priamo dáta malého náhľadu fotky (-1s.webp, ~23 kB, väčšinou už v pamäti) a rozbalí ich
 * mimo hlavného vlákna (createImageBitmap). Z vlastných dát sa farby čítať dajú vždy – nezáleží, odkiaľ obrázok prišiel.
 */
export function requestBackdrop(url: string): Promise<Backdrop | undefined> {
  const hit = cache.get(url);
  if (hit) return Promise.resolve(hit);
  const wait = pending.get(url);
  if (wait) return wait;
  const src = url.replace(/-1\.webp$/, "-1s.webp");
  const p = fetch(src)
    .then((r) => (r.ok ? r.blob() : Promise.reject(new Error("photo"))))
    .then(async (blob) => {
      if (typeof createImageBitmap === "function") {
        const bm = await createImageBitmap(blob).catch(() => null); // ak to prehliadač nevie, klasický obrázok nižšie
        if (bm) {
          try {
            return compute(bm, bm.width, bm.height, url);
          } finally {
            bm.close();
          }
        }
      }
      const obj = URL.createObjectURL(blob);
      try {
        const im = new Image();
        im.src = obj;
        await im.decode();
        return compute(im, im.naturalWidth, im.naturalHeight, url);
      } finally {
        URL.revokeObjectURL(obj);
      }
    })
    .catch(() => undefined)
    .finally(() => pending.delete(url));
  pending.set(url, p);
  return p;
}

/** Výpočet pozadia a farby z obrázka (fotka, náhľad alebo rozbalené dáta). */
function compute(img: CanvasImageSource, nw: number, nh: number, url: string): Backdrop | undefined {
  const hit = cache.get(url);
  if (hit) return hit;
  try {
    if (!nw || !nh || typeof document === "undefined") return undefined;
    // plátno v tvare obrazovky (na výšku) – pozadie sa zobrazí 1:1 na celú kartu (background-size 100% 100%)
    const ratio = Math.min(2.4, Math.max(1.2, (window.innerHeight || 852) / (window.innerWidth || 393)));
    const W = 96;
    const H = Math.round(W * ratio);
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) return undefined;
    ctx.imageSmoothingQuality = "high";
    const wide = nw / nh > 0.8;
    // fotka na šírku: nakreslí sa presne tam, kde je na obrazovke (celá šírka, stred v 39 % výšky – kniha.css),
    // a nad ňou aj pod ňou sa zrkadlovo predĺži. Po rozmazaní tak pozadie pri okraji fotky pokračuje jej farbami
    // a krátky prechod na okraji je prirodzený. Fotka na výšku: na celú plochu (pozadie je za ňou skryté).
    let top = 0;
    let bot = H;
    if (wide) {
      const ph = (W * nh) / nw;
      const y0 = H * 0.39 - ph / 2;
      top = y0;
      bot = y0 + ph;
      ctx.drawImage(img, 0, y0, W, ph);
      for (let k = 1; y0 - (k - 1) * ph > 0 || y0 + k * ph < H; k++) {
        const flip = k % 2 === 1;
        for (const y of [y0 - k * ph, y0 + k * ph]) {
          if (flip) {
            ctx.save();
            ctx.translate(0, y + ph);
            ctx.scale(1, -1);
            ctx.drawImage(img, 0, 0, W, ph);
            ctx.restore();
          } else ctx.drawImage(img, 0, y, W, ph);
        }
      }
    } else {
      const s = Math.max(W / nw, H / nh) * 1.12;
      ctx.drawImage(img, (W - nw * s) / 2, (H - nh * s) / 2, nw * s, nh * s);
    }
    const data = ctx.getImageData(0, 0, W, H);
    const a = data.data;
    const b = new Uint8ClampedArray(a.length);
    const r = 7; // ~ blur(30px) pri šírke obrazovky telefónu
    for (let pass = 0; pass < 3; pass++) {
      boxBlur(a, b, W, H, r, true);
      boxBlur(b, a, W, H, r, false);
    }
    // jas a sýtosť: pri okraji fotky takmer ako fotka (plynulé nadviazanie), ďalej od nej stmavené a sýtejšie
    // (ako pôvodný filter brightness .8 saturate 1.15); + prevládajúca farba spodnej časti (pod textom)
    let tr = 0;
    let tg = 0;
    let tb = 0;
    let n = 0;
    const far = H * 0.22;
    for (let i = 0; i < a.length; i += 4) {
      const row = Math.floor(i / 4 / W);
      const d = row < top ? top - row : row > bot ? row - bot : 0;
      const t = Math.min(1, d / far);
      const e = t * t * (3 - 2 * t); // plynulá krivka
      const bright = 0.96 - 0.18 * e;
      const sat = 1.03 + 0.12 * e;
      const R = a[i]!;
      const G = a[i + 1]!;
      const B = a[i + 2]!;
      const L = 0.2126 * R + 0.7152 * G + 0.0722 * B;
      a[i] = (L + (R - L) * sat) * bright;
      a[i + 1] = (L + (G - L) * sat) * bright;
      a[i + 2] = (L + (B - L) * sat) * bright;
      if (row > H * 0.6) {
        tr += a[i]!;
        tg += a[i + 1]!;
        tb += a[i + 2]!;
        n++;
      }
    }
    ctx.putImageData(data, 0, 0);
    // farba pod text: tmavý odtieň prevládajúcej farby (text musí byť čitateľný, ale nie čierny)
    const k = 0.42;
    const tint = `${Math.round((tr / n) * k)} ${Math.round((tg / n) * k)} ${Math.round((tb / n) * k)}`;
    const out = { bg: `url(${c.toDataURL("image/jpeg", 0.9)})`, tint, wide };
    cache.set(url, out);
    return out;
  } catch {
    return undefined;
  }
}

/** Prednačítanie: stiahne a rozbalí fotku vopred (decode mimo posúvania) a vypočíta jej pozadie. */
export function preloadPhoto(url: string) {
  if (cache.has(url)) return;
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  void img.decode().catch(() => undefined);
  void requestBackdrop(url);
}
