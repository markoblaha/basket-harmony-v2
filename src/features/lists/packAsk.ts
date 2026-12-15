/**
 * Spresňovanie balení v obchode (fáza 2, pokyn majiteľa 14. 12.): pri ktorých veciach sa appka v nákupe opýta
 * „koľko je v balení“ a čo ponúkne.
 *
 * - Najviac 4 za nákup (PACK_MAX), len balený tovar, ktorý už bol na bločku (appka pozná výrobok), a jeho veľkosť
 *   nepozná. Vážený tovar nie – na bločku je presná váha. Výrobok s veľkosťou (aj „na kusy“) nie. Ani to, čo sa
 *   bežne predáva na kusy či na váhu (zelenina, ovocie, pečivo bez bežného balenia v g/ml – foods.ts).
 * - Poradie: surovina z receptu s potrebou v g/ml (bez veľkosti je počet balení len odhad) → kupované opakovane →
 *   ostatné. Výber sa pri začatí nákupu uloží v zariadení, aby sa počas nákupu nemenil (usePackPlan v ShopScreen).
 * - Odpoveď sa uloží pri položke a k výrobku sa zapíše až po spárovaní s bločkom (answer_pack,
 *   supabase/migrations/20261215100000_pack_sizes.sql).
 */
import { formatNumber } from "@/i18n";
import { priceQty } from "./amounts";
import type { EstItem } from "./estimate";
import type { Estimate, FoodHint, Resolved } from "./itemCatalog";

export type PackUnit = "g" | "ml" | "ks";
export type PackAsk = { key: string; name: string; unit: "g" | "ml"; options: number[]; recipe: boolean };
export type PackGroup<T> = { key: string; name: string; cat: string; items: T[] };

export const PACK_MAX = 4;
const G = [50, 100, 125, 150, 200, 250, 300, 400, 500, 1000];
const ML = [100, 200, 250, 330, 500, 750, 1000, 1500];

/** „150 g“, „1 kg“, „330 ml“, „1,5 l“, „6 ks“. */
export function packLabel(v: number, unit: PackUnit): string {
  if (unit === "ks") return `${formatNumber(v, { maximumFractionDigits: 0 })} ks`;
  if (v >= 1000) return `${formatNumber(v / 1000, { maximumFractionDigits: 2 })} ${unit === "g" ? "kg" : "l"}`;
  return `${formatNumber(v, { maximumFractionDigits: 1 })} ${unit}`;
}

/** Nezvyčajná veľkosť balenia – appka sa radšej opýta „Naozaj 1 kg?“ (preklep 1000 namiesto 100). */
export function packOdd(v: number, unit: PackUnit): boolean {
  return unit === "ks" ? v > 30 : v < 20 || v >= 1000;
}

/**
 * Tri návrhy veľkosti: najprv veľkosti iných výrobkov toho istého druhu (najčastejšie), potom bežné balenia
 * najbližšie k bežnému baleniu potraviny (hint), inak 100 / 150 / 200 g alebo 250 / 500 / 1000 ml.
 */
export function packOptions(unit: "g" | "ml", known: number[], hint: number | null): number[] {
  const freq = new Map<number, number>();
  for (const v of known) if (v > 0 && v < 100000) freq.set(v, (freq.get(v) ?? 0) + 1);
  const out = [...freq.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([v]) => v).slice(0, 3);
  const base = unit === "g" ? G : ML;
  const near = hint
    ? [...base].sort((a, b) => Math.abs(Math.log(a / hint)) - Math.abs(Math.log(b / hint)) || a - b)
    : unit === "g" ? [100, 150, 200] : [250, 500, 1000];
  for (const v of near) {
    if (out.length >= 3) break;
    if (!out.includes(v)) out.push(v);
  }
  return out.sort((a, b) => a - b);
}

const ML_UNIT = /^(ml|cl|dl|l)$/i;

/**
 * Riadky nákupu, pri ktorých sa appka opýta na balenie (najviac max, v poradí dôležitosti).
 * est = odhad položky (rovnaký ako v zozname), resolve = rozpoznanie názvu v katalógu (veľkosti iných výrobkov druhu).
 */
export function packCandidates<T extends EstItem & { id: string }>(
  groups: PackGroup<T>[],
  est: (item: T) => Estimate | null,
  resolve: (name: string) => Resolved | null,
  hintOf: (item: T) => FoodHint | null = () => null,
  max = PACK_MAX,
): PackAsk[] {
  const out: (PackAsk & { rank: number; buys: number })[] = [];
  for (const grp of groups) {
    const es = grp.items.map((it) => ({ it, e: est(it) }));
    const hit = es.find((x) => x.e?.how === "need") ?? es.find((x) => x.e);
    const e = hit?.e;
    if (!hit || !e || e.price.weighed || e.perKg) continue;
    const p = e.price.product;
    if (p.size_value != null && p.size_value > 0) continue;
    // bežne na kusy alebo na váhu (šalát, paradajky, rožky): balenie v g/ml nemá zmysel
    const h = hintOf(hit.it);
    const packed = !!(h?.pack?.g || h?.pack?.ml);
    if (!packed && (h?.pieceG || grp.cat === "produce" || grp.cat === "bakery")) continue;
    const q = priceQty({ ...hit.it, category_id: hit.it.category_id ?? null });
    const unit: "g" | "ml" =
      e.size?.ml || (q.unit && ML_UNIT.test(q.unit)) || grp.cat === "beverages" || grp.cat === "alcohol" ? "ml" : "g";
    const known = (resolve(hit.it.name)?.members ?? []).filter((m) => m.size_unit === unit && m.size_value).map((m) => Number(m.size_value));
    const hint = (unit === "g" ? e.size?.g : e.size?.ml) ?? null;
    const recipe = e.how === "need";
    out.push({ key: grp.key, name: grp.name, unit, options: packOptions(unit, known, hint), recipe, rank: recipe ? 0 : p.buys.length >= 2 ? 1 : 2, buys: p.buys.length });
  }
  return out
    .sort((a, b) => a.rank - b.rank || b.buys - a.buys || a.name.localeCompare(b.name, "sk"))
    .slice(0, max)
    .map(({ rank: _r, buys: _b, ...x }) => x);
}
