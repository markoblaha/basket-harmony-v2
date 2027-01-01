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
/** unit „ks“ = balenie na počet kusov (plienky 30 alebo 60 ks) – bez neho by porovnanie cien balení klamalo. */
export type PackAsk = { key: string; name: string; unit: PackUnit; options: number[]; recipe: boolean; product?: string };
export type PackGroup<T> = { key: string; name: string; cat: string; items: T[] };

export const PACK_MAX = 4;
const G = [50, 100, 125, 150, 200, 250, 300, 400, 500, 1000];
const ML = [100, 200, 250, 330, 500, 750, 1000, 1500];
const KS = [10, 20, 30];

/*
 * Hodnoty kolieska v okne „Koľko je v balení?“ (bod 5, 16. 12.): bežné veľkosti balení v obchodoch. Koliesko ukáže
 * len rozpätie okolo pravdepodobných veľkostí výrobku (návrhy × 1/4 až × 4), aby sa netočilo cez nezmysly.
 */
const WG = [10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90, 100, 110, 120, 125, 130, 140, 150, 160, 170, 175, 180, 200, 220, 225, 240, 250,
  270, 280, 300, 320, 330, 350, 360, 375, 380, 400, 420, 450, 480, 500, 550, 600, 650, 700, 750, 800, 850, 900, 1000, 1100, 1200, 1250,
  1500, 1750, 2000, 2500, 3000, 4000, 5000, 10000];
const WML = [50, 100, 125, 150, 200, 250, 300, 330, 350, 400, 450, 500, 600, 700, 750, 800, 900, 1000, 1250, 1500, 1750, 2000, 2500, 3000, 5000];
const WKS = [1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 14, 15, 16, 18, 20, 22, 24, 25, 26, 28, 30, 32, 34, 36, 38, 40, 42, 44, 46, 48, 50, 52, 54, 56,
  58, 60, 62, 64, 66, 68, 70, 72, 74, 76, 78, 80, 84, 88, 90, 96, 100, 108, 112, 120, 128, 144, 150, 160, 180, 200];

/** Hodnoty kolieska pre jednotku: bežné veľkosti v rozpätí okolo návrhov (návrhy sú v ňom vždy). */
export function packWheel(unit: PackUnit, options: number[]): number[] {
  const base = unit === "ks" ? WKS : unit === "ml" ? WML : WG;
  const opts = options.filter((v) => v > 0);
  const lo = opts.length ? Math.min(...opts) / 4 : 0;
  const hi = opts.length ? Math.max(...opts) * 4 : Infinity;
  const set = new Set([...base.filter((v) => v >= lo && v <= hi), ...opts]);
  const out = [...set].sort((a, b) => a - b);
  return out.length >= 5 ? out : base;
}

/** Predvolená hodnota kolieska: najčastejšia známa veľkosť (prvý návrh pred zoradením), inak stredný návrh. */
export function packStart(options: number[], first?: number): number {
  if (first && options.includes(first)) return first;
  return options[Math.floor(options.length / 2)] ?? 0;
}

/** Tovar balený na počet kusov (plienky, obrúsky, tablety do umývačky, toaletný papier…). */
const COUNTED = /plienk|pampers|obrus|tablet|kapsul|vreck|vrecus|papier|servitk|tampon|vlozk|ziletk|bateri|kotuc|rolk|nahradn|filtr|sacky|vankusik/;
export function countPacked(name: string, cat: string): boolean {
  const n = name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return COUNTED.test(n) || cat === "baby" && !/dojcen|prikrm|kasa|sunar|hami|vyziv/.test(n);
}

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
export function packOptions(unit: PackUnit, known: number[], hint: number | null): number[] {
  const freq = new Map<number, number>();
  for (const v of known) if (v > 0 && v < 100000) freq.set(v, (freq.get(v) ?? 0) + 1);
  const out = [...freq.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([v]) => v).slice(0, 3);
  const base = unit === "g" ? G : unit === "ml" ? ML : KS;
  const near = hint
    ? [...base].sort((a, b) => Math.abs(Math.log(a / hint)) - Math.abs(Math.log(b / hint)) || a - b)
    : unit === "g" ? [100, 150, 200] : unit === "ml" ? [250, 500, 1000] : KS;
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
    if (!hit || !e || e.price.shop || e.price.weighed || e.perKg) continue;
    const p = e.price.product;
    if (p.size_value != null && p.size_value > 0) continue;
    // bežne na kusy alebo na váhu (šalát, paradajky, rožky): balenie v g/ml nemá zmysel
    const h = hintOf(hit.it);
    const packed = !!(h?.pack?.g || h?.pack?.ml);
    if (!packed && (h?.pieceG || grp.cat === "produce" || grp.cat === "bakery")) continue;
    const q = priceQty({ ...hit.it, category_id: hit.it.category_id ?? null });
    const unit: PackUnit = countPacked(grp.name, grp.cat) && !packed
      ? "ks"
      : e.size?.ml || (q.unit && ML_UNIT.test(q.unit)) || grp.cat === "beverages" || grp.cat === "alcohol" ? "ml" : "g";
    const known = (resolve(hit.it.name)?.members ?? []).filter((m) => m.size_unit === unit && m.size_value).map((m) => Number(m.size_value));
    const hint = (unit === "g" ? e.size?.g : unit === "ml" ? e.size?.ml : null) ?? null;
    const recipe = e.how === "need";
    out.push({ key: grp.key, name: grp.name, unit, options: packOptions(unit, known, hint), recipe, product: p.name, rank: recipe ? 0 : p.buys.length >= 2 ? 1 : 2, buys: p.buys.length });
  }
  return out
    .sort((a, b) => a.rank - b.rank || b.buys - a.buys || a.name.localeCompare(b.name, "sk"))
    .slice(0, max)
    .map(({ rank: _r, buys: _b, ...x }) => x);
}

/**
 * Balenie, ktoré odhad počíta, ako text do bubliny („1 l“, „10 ks“, „1 kg“) – bod 12/14, pravidlo cien 16. 12.:
 * bublina ukazuje balenie a jeho cenu, nie cenu za kus. Len keď veľkosť pozná z bločkov (nie bežnú z foods.ts),
 * pri váženom tovare bežný nákup v kg. Inak null (bublina ukáže len cenu).
 */
export function estPack(e: Pick<Estimate, "perKg" | "kg" | "size" | "approx">): string | null {
  if (e.perKg) return e.kg && e.kg > 0 ? packLabel(Math.round(e.kg * 1000), "g") : null;
  if (e.approx || !e.size) return null;
  if (e.size.ks) return packLabel(e.size.ks, "ks");
  if (e.size.g) return packLabel(e.size.g, "g");
  if (e.size.ml) return packLabel(e.size.ml, "ml");
  return null;
}
