/**
 * Rozmazané pozadie pod fotkou v Ochutnávači bez CSS filtra. `filter: blur(30px)` na celej obrazovke je pre grafiku
 * iPhonu veľmi drahý – vznikal práve vo chvíli prechodu na ďalší recept a posúvanie sa na okamih zastavilo. Namiesto
 * toho sa z už načítanej fotky nakreslí maličká kópia (20 px na šírku) a prehliadač ju roztiahne na celú plochu –
 * pri takom zväčšení je hladká a rozmazaná sama od seba, bez akéhokoľvek výpočtu pri posúvaní.
 */
const cache = new Map<string, string>();

/** Hotové pozadie pre adresu fotky (ak už bolo vytvorené). */
export const tinyBgOf = (url: string) => cache.get(url);

/** Vytvorí (raz) maličkú kópiu z načítanej fotky; fotky sú z tej istej domény, plátno sa dá čítať. */
export function makeTinyBg(img: HTMLImageElement, url: string): string | undefined {
  const hit = cache.get(url);
  if (hit) return hit;
  try {
    if (!img.naturalWidth) return undefined;
    const w = 20;
    const h = Math.max(1, Math.round((w * img.naturalHeight) / img.naturalWidth));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    if (!ctx) return undefined;
    ctx.drawImage(img, 0, 0, w, h);
    const d = `url(${c.toDataURL("image/jpeg", 0.8)})`;
    cache.set(url, d);
    return d;
  } catch {
    return undefined;
  }
}

/** Prednačítanie: stiahne a rozbalí fotku vopred (decode mimo posúvania) a pripraví jej pozadie. */
export function preloadPhoto(url: string) {
  if (cache.has(url)) return;
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  void img
    .decode()
    .then(() => makeTinyBg(img, url))
    .catch(() => undefined);
}
