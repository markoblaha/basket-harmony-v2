/**
 * Mapa stredného tlačidla „Pridať“ (vejár) a výpočet, ktorú bublinu človek prstom mieni.
 * Prvý ťuk hovorí ČO pridať, druhý AKO (bloček, recept) alebo KAM (diktovanie). Nová možnosť = nový riadok v LEVELS.
 * Súradnice sú od stredu tlačidla (x doprava, y hore záporné), v bodoch pre displej široký aspoň 376 px;
 * na užšom sa vejár vodorovne stiahne (fanScale).
 */
import type { Key } from "@/i18n";

export type Level = "main" | "voice" | "receipt" | "recipe";
/** Čo sa pri pustení prsta alebo ťuknutí vykoná. `to:<id>` = diktovať do zoznamu, to:new = nový, to:more = ďalšie zoznamy. */
export type Act = "voice" | "list" | "receipt" | "recipe" | "sum" | "scan" | "upload" | "rphoto" | "rshot" | "rlink" | "rtext" | `to:${string}`;
export type Bubble = { id: Act; icon: string; label: Key; x: number; y: number; /** hlavná možnosť úrovne (plná farba) */ top?: boolean };

export const LEVELS: Record<Exclude<Level, "voice">, { title: Key; items: Bubble[] }> = {
  main: {
    title: "plus.main",
    items: [
      { id: "voice", icon: "microphone", label: "plus.voice", x: -138, y: -92, top: true },
      { id: "list", icon: "list-bullets", label: "plus.list", x: -54, y: -216 },
      { id: "receipt", icon: "receipt", label: "plus.receipt", x: 54, y: -216 },
      { id: "recipe", icon: "cooking-pot", label: "plus.recipe", x: 138, y: -92 },
    ],
  },
  receipt: {
    title: "plus.receiptHow",
    items: [
      { id: "sum", icon: "currency-eur", label: "plus.sum", x: -122, y: -118 },
      { id: "scan", icon: "camera", label: "plus.scan", x: 0, y: -206, top: true },
      { id: "upload", icon: "upload-simple", label: "plus.upload", x: 122, y: -118 },
    ],
  },
  recipe: {
    title: "plus.recipeHow",
    items: [
      { id: "rtext", icon: "file-text", label: "plus.rtext", x: -138, y: -92 },
      { id: "rlink", icon: "link", label: "plus.rlink", x: -54, y: -216 },
      { id: "rshot", icon: "images", label: "plus.rshot", x: 54, y: -216 },
      { id: "rphoto", icon: "camera", label: "plus.rphoto", x: 138, y: -92, top: true },
    ],
  },
};

/** Možnosť, ktorá otvára druhú úroveň. Diktovanie sa pýta „kam“ len vtedy, keď je z čoho vyberať. */
export function subLevel(id: Act, lists: number): Level | null {
  if (id === "receipt" || id === "recipe") return id;
  return id === "voice" && lists > 0 ? "voice" : null;
}

export const fanScale = (width: number) => Math.min(1, (width / 2 - 50) / 138);

/** Miesto bubliny pre trafenie: stred a polovičné rozmery. */
export type Spot = { id: Act; x: number; y: number; w: number; h: number };
export type FanLevel = { spots: Spot[]; top: number };

export function levelGeo(level: Exclude<Level, "voice">, width: number): FanLevel {
  const k = fanScale(width);
  const items = LEVELS[level].items;
  return { spots: items.map((b) => ({ id: b.id, x: Math.round(b.x * k), y: b.y, w: 33, h: 33 })), top: Math.min(...items.map((b) => b.y)) - 84 };
}

/** Karty „Kam to nadiktuješ?“: najbližší zoznam je najnižšie (pri prste), nad ním ďalšie, navrchu Nový zoznam. */
export const CARD_STEP = 72;
export const MAX_CARDS = 3;
export const cardWidth = (width: number) => Math.min(304, width - 28);
export function voiceGeo(ids: string[], width: number): FanLevel {
  const cw = cardWidth(width);
  const rows = ids.slice(0, MAX_CARDS);
  const y = (i: number) => -98 - i * CARD_STEP;
  const spots: Spot[] = rows.map((id, i) => ({ id: `to:${id}` as Act, x: 0, y: y(i), w: cw / 2, h: 32 }));
  const last = y(rows.length);
  if (ids.length > MAX_CARDS) {
    const w = (cw - 8) / 4;
    const x = (cw + 8) / 4;
    spots.push({ id: "to:new", x: -x, y: last, w, h: 32 }, { id: "to:more", x, y: last, w, h: 32 });
  } else spots.push({ id: "to:new", x: 0, y: last, w: cw / 2, h: 32 });
  return { spots, top: last - 76 };
}

/** Vzdialenosť prsta od okraja bubliny (0 = na nej). */
export const distTo = (s: Spot, x: number, y: number) => Math.hypot(Math.max(0, Math.abs(x - s.x) - s.w), Math.max(0, Math.abs(y - s.y) - s.h));

/** Najbližšia bublina do `max` bodov – netreba mieriť presne. */
export function nearest(spots: Spot[], x: number, y: number, max: number): Act | null {
  let best: Act | null = null;
  let bd = max;
  for (const s of spots) {
    const d = distTo(s, x, y);
    if (d < bd) {
      bd = d;
      best = s.id;
    }
  }
  return best;
}

/** Prvá úroveň pri ťahu: rozhoduje smer od tlačidla, stačí krátke potiahnutie. */
export function aimByAngle(spots: Spot[], x: number, y: number): Act | null {
  if (Math.hypot(x, y) <= 52 || y >= 24) return null;
  let best: Act | null = null;
  let bd = 0.62;
  for (const s of spots) {
    const a = Math.abs(Math.atan2(y, x) - Math.atan2(s.y, s.x));
    if (a < bd) {
      bd = a;
      best = s.id;
    }
  }
  return best;
}
