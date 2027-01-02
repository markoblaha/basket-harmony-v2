/**
 * Všeobecný názov k surovine z receptu (body 12/14, pokyn majiteľa 16. 12. – „čo ak šunku beriem ako všeobecnú šunku
 * a v recepte je bravčová šunka“): keď napíšeš „šunka“ a v zozname je z receptov „Bravčová šunka“, appka sa raz
 * opýta, či je to to isté. Rovnaký výrobok („rožky“ = „Rožok“) sa spája sám (sameProduct), na ten sa nepýta.
 */
import { normalizeName } from "@/lib/categories";
import { sameProduct } from "./qty";

const words = (s: string) => normalizeName(s).split(/\s+/).filter((w) => w.length >= 3 && !/^\d/.test(w));
// rovnaký koreň slova (mlieko/mlieka, šunka/šunky): prvých 5 písmen, pri kratšom slove celé
const root = (w: string) => w.slice(0, Math.min(5, Math.max(3, w.length - 1)));

/** Surovina z receptu, ktorej je napísaný názov všeobecnou časťou („šunka“ → „Bravčová šunka“), inak null. */
export function generalMatch<T extends { name: string }>(typed: string, recipeItems: T[]): T | null {
  const tw = words(typed);
  if (!tw.length) return null;
  const hits = recipeItems.filter((it) => {
    if (sameProduct(it.name, typed)) return false;
    const iw = words(it.name);
    return iw.length > tw.length && tw.every((w) => iw.some((x) => root(x) === root(w)));
  });
  // len jednoznačná zhoda – pri dvoch rôznych šunkách z receptov sa nepýta (nevedela by, ku ktorej)
  return hits.length === 1 ? hits[0]! : null;
}
