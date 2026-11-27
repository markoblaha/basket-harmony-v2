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

/** Vypočíta (raz) pozadie a farbu z načítanej fotky; fotky sú z tej istej domény, plátno sa dá čítať. */
export function makeBackdrop(img: HTMLImageElement, url: string): Backdrop | undefined {
  const hit = cache.get(url);
  if (hit) return hit;
  try {
    if (!img.naturalWidth || typeof document === "undefined") return undefined;
    // plátno v tvare obrazovky (na výšku), fotka nakreslená „na celú plochu“ s miernym priblížením ako predtým
    const ratio = Math.min(2.4, Math.max(1.2, (window.innerHeight || 852) / (window.innerWidth || 393)));
    const W = 96;
    const H = Math.round(W * ratio);
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) return undefined;
    const s = Math.max(W / img.naturalWidth, H / img.naturalHeight) * 1.12;
    const dw = img.naturalWidth * s;
    const dh = img.naturalHeight * s;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
    const data = ctx.getImageData(0, 0, W, H);
    const a = data.data;
    const b = new Uint8ClampedArray(a.length);
    const r = 7; // ~ blur(30px) pri šírke obrazovky telefónu
    for (let pass = 0; pass < 3; pass++) {
      boxBlur(a, b, W, H, r, true);
      boxBlur(b, a, W, H, r, false);
    }
    // jas 0,8 a sýtosť 1,15 (ako pôvodný filter) + prevládajúca farba spodnej časti (pod textom)
    let tr = 0;
    let tg = 0;
    let tb = 0;
    let n = 0;
    for (let i = 0; i < a.length; i += 4) {
      const R = a[i]!;
      const G = a[i + 1]!;
      const B = a[i + 2]!;
      const L = 0.2126 * R + 0.7152 * G + 0.0722 * B;
      a[i] = (L + (R - L) * 1.15) * 0.8;
      a[i + 1] = (L + (G - L) * 1.15) * 0.8;
      a[i + 2] = (L + (B - L) * 1.15) * 0.8;
      if (i / 4 / W > H * 0.6) {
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
    const out = { bg: `url(${c.toDataURL("image/jpeg", 0.9)})`, tint, wide: img.naturalWidth / img.naturalHeight > 0.8 };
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
  void img
    .decode()
    .then(() => makeBackdrop(img, url))
    .catch(() => undefined);
}
