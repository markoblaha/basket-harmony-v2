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
const keyCache = new Map<string, FoodHint | null>();
/** Potravina podľa kľúča (surovina z receptu ho pozná presne – needs.f), bez hádania podľa názvu. */
export function foodHintOf(key: string): FoodHint | null {
  if (keyCache.has(key)) return keyCache.get(key)!;
  const f = FOODS[key];
  const hint: FoodHint | null = f ? { pieceG: f.g, pack: f.pack, dens: f.dens || 1, grams: (q, u) => toGrams(key, q, u) } : null;
  keyCache.set(key, hint);
  return hint;
}

