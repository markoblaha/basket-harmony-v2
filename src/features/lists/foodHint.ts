/**
 * Potravina z databázy receptov (foods.ts) pre odhad ceny: hmotnosť kusu, bežné balenie, hustota a prepočet
 * jednotiek receptu (lyžica, strúčik…) na gramy. foods.ts je jediný zdroj týchto čísel – odhad predtým mal vlastnú
 * tabuľku kusov s inými hodnotami (cibuľa 150 g vs. 120 g).
 */
import { FOODS } from "@/features/recipes/foods";
import { toGrams } from "@/features/recipes/logic";
import { norm, type FoodHint } from "./itemCatalog";

const foodIndex = (() => {
  let exact: Map<string, string> | null = null;
  let single: [string, string][] = [];
  return () => {
    if (!exact) {
      exact = new Map();
      for (const [k, f] of Object.entries(FOODS)) {
        const n = norm(f.name);
        if (!exact.has(n)) exact.set(n, k);
        if (!n.includes(" ")) single.push([n, k]);
      }
      single = single.sort((a, b) => b[0].length - a[0].length);
    }
    return { exact, single };
  };
})();
const hintCache = new Map<string, FoodHint | null>();
export function foodKeyOf(name: string): string | null {
  const n = norm(name);
  if (!n) return null;
  const { exact, single } = foodIndex();
  const hit = exact.get(n);
  if (hit) return hit;
  if (n.includes(" ")) return null;
  for (const [w, k] of single) {
    if (Math.abs(w.length - n.length) > 2 || Math.min(w.length, n.length) < 4) continue;
    const stem = Math.max(4, Math.min(w.length, n.length) - 2);
    if (w.slice(0, stem) === n.slice(0, stem)) return k;
  }
  return null;
}
export function foodHint(name: string): FoodHint | null {
  if (hintCache.has(name)) return hintCache.get(name)!;
  const key = foodKeyOf(name);
  const hint = key ? foodHintOf(key) : null;
  hintCache.set(name, hint);
  return hint;
}
/**
 * Bežná hmotnosť kusa, keď recept píše kusy („4 kuracie prsia“, „28 krídeliek“, „32 olív“) a databáza potravín ju
 * nemá. Len na odhad ceny položiek z receptov – bez toho by sa 28 krídeliek rátalo ako 28 kg a 32 olív ako 32 balení. Nie je to údaj
 * z receptu a výživa sa z neho nepočíta.
 */
const PORTION: Record<string, number> = {
  kuracie_kridla: 90, morcacie_kridla: 300, morcacie_stehno: 400, kralik: 1800, bravcova_panenka: 500, pstruh: 300,
  prazma: 400, morsky_vlk: 400, makrela: 300, stuka: 1000, treska: 150, tuniak: 150, bravcove_stehno: 150, salvia: 1, kari_listy: 1,
  sunka: 20, sunka_serrano: 15, slanina: 15, salama: 8, losos: 150, losos_udeny: 25, susene_paradajky: 8, sampinony: 20, olivy: 4,
  lad: 20, sparga: 25, lasagne: 18, susene_slivky: 8, brie: 120, halloumi: 30, ancovicky: 5, hus: 4000,
};
/** Hmotnosť kusa pre potrebu receptu: z databázy potravín, inak bežná porcia (mäso a ryby 200 g). */
export const portionG = (key: string): number | null => {
  const f = FOODS[key];
  return f ? (f.g ?? PORTION[key] ?? (f.loose && f.cat === "meat_fish" ? 200 : null)) : null;
};
const keyCache = new Map<string, FoodHint | null>();
/** Potravina podľa kľúča (surovina z receptu ho pozná presne – needs.f), bez hádania podľa názvu. */
export function foodHintOf(key: string): FoodHint | null {
  if (keyCache.has(key)) return keyCache.get(key)!;
  const f = FOODS[key];
  const hint: FoodHint | null = f ? { pieceG: f.g, pack: f.pack, dens: f.dens || 1, grams: (q, u) => toGrams(key, q, u) } : null;
  keyCache.set(key, hint);
  return hint;
}

