/**
 * Ceny a balenia z e-shopu (shop_catalog, Košík.sk) – náhrada, keď domácnosť výrobok ešte nemá na bločku.
 * Pravidlá (1. 1. 2027, overené na ostrých bločkoch, docs/ODHAD-CIEN.md kapitola 11):
 *  1. cena z bločku má vždy prednosť, e-shop len dopĺňa;
 *  2. berie sa lacnejšia značka v bežnom balení (nie veľkobalenie, nie prostredná cena – tá nadhodnocovala 1,8×);
 *  3. cena sa upraví na cenovú hladinu domácnosti: o koľko bývajú jej nákupy lacnejšie než ten istý druh v e-shope;
 *  4. názov s ďalším slovom je iný výrobok, kým to slovo nie je v názvoch výrobkov („Jahody sušené mrazom“ ≠ „Jahody“).
 */
import { estimate, norm, typedWords, unitPrice, wordScore, type CatProduct, type Estimate, type FoodHint, type Resolved } from "./itemCatalog";

export type ShopProduct = { id: number; name: string; brand: string | null; price: number; size: number | null; unit: "g" | "ml" | "ks" | null; deposit: number; day: string };
export type ShopKind = { names: string[]; food: string | null; category: string | null; products: ShopProduct[] };
/** Čo o potravine treba vedieť z databázy potravín (foods.ts) – dodá estimate.ts. */
export type ShopFood = { loose: boolean; cat: string; pack: number | null };
export const SHOP_NAME = "Košík.sk";

const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length % 2 ? s[s.length >> 1]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2;
};

/** Bežná veľkosť balenia: z databázy potravín, keď ju obchod má, inak najčastejšia medzi výrobkami. */
export function usualSize(products: ShopProduct[], pack: number | null): number | null {
  const sizes = products.map((p) => p.size).filter((x): x is number => !!x);
  if (!sizes.length) return null;
  if (pack && sizes.some((s) => s / pack >= 0.6 && s / pack <= 1.7)) return pack;
  const n = new Map<number, number>();
  for (const s of sizes) n.set(s, (n.get(s) ?? 0) + 1);
  const top = Math.max(...n.values());
  if (top > 1) return Math.min(...[...n].filter(([, c]) => c === top).map(([s]) => s));
  return [...sizes].sort((a, b) => a - b)[(sizes.length - 1) >> 1]!;
}

export type ShopPick = { product: ShopProduct; loose: boolean; up: number; min: number; max: number };
/** Výrobok, s ktorým odhad počíta; up = cena balenia, pri tovare na váhu cena za kg. */
export function pickProduct(products: ShopProduct[], food: ShopFood | null): ShopPick | null {
  const loose = !!food?.loose && products.some((p) => p.size && p.unit === "g");
  let pool: ShopProduct[];
  let price: (p: ShopProduct) => number;
  if (loose) {
    const kg = products.filter((p) => p.size && p.unit === "g");
    const big = kg.filter((p) => p.size! >= 250);
    pool = big.length ? big : kg;
    price = (p) => (p.price / p.size!) * 1000;
  } else {
    const m = usualSize(products, food?.pack ?? null);
    const same = m ? products.filter((p) => p.size && p.size / m >= 0.6 && p.size / m <= 1.7) : [];
    pool = same.length ? same : products;
    price = (p) => p.price;
  }
  if (!pool.length) return null;
  const s = [...pool].sort((a, b) => price(a) - price(b));
  const product = s[Math.round((s.length - 1) * 0.1)]!;
  return { product, loose, up: price(product), min: price(s[0]!), max: price(s[s.length - 1]!) };
}

export type ShopBook = {
  /** Násobok cien e-shopu, aby sedeli s tým, koľko domácnosť platí (1 = zatiaľ málo bločkov na porovnanie). */
  level: number;
  estimate: (name: string, foodKey: string | null, quantity: number | null, unit: string | null, hint: FoodHint | null) => Estimate | null;
  /** Druh z mapy, ktorého názov je presne v názve položky („čerstvý ananás“ → Ananás). */
  kindOf: (name: string) => { kind: ShopKind; name: string } | null;
  /** Bežná veľkosť balenia potraviny v obchodoch. */
  size: (foodKey: string) => { g?: number; ml?: number; ks?: number } | null;
};

const MIN_PAIRS = 8;
/** Slová z receptu, ktoré výrobok nemenia („čerstvý ananás“, „kúsky ananásu“). */
const PLAIN = /(^|\s)(čerstv\S*|zrel\S*|kúsk\S*|ružov\S*|konzerva)(?=\s|$)/giu;

export function buildShopBook(kinds: ShopKind[], foodOf: (key: string) => ShopFood | null, resolve: (name: string) => Resolved | null, now = Date.now()): ShopBook {
  const byFood = new Map(kinds.filter((k) => k.food).map((k) => [k.food!, k]));
  const aliases = kinds.flatMap((k) => k.names.map((n) => ({ k, ws: typedWords(n) }))).filter((a) => a.ws.length);
  const foodFor = (k: ShopKind) => (k.food ? foodOf(k.food) : null);

  // cenová hladina: druhy, ktoré domácnosť kupuje a e-shop má tiež
  const ratios: number[] = [];
  const seen = new Set<string>();
  for (const k of kinds) {
    const r = resolve(k.names[0]!);
    const mine = r && unitPrice(r, null, () => null, false, now);
    const p = mine && !seen.has(mine.product.id) ? pickProduct(k.products, foodFor(k)) : null;
    if (!mine || !p || mine.weighed !== p.loose) continue;
    seen.add(mine.product.id);
    const a = mine.product;
    const bySize = !p.loose && a.size_value && p.product.size && a.size_unit === p.product.unit;
    const x = bySize ? mine.up / Number(a.size_value) / (p.up / p.product.size!) : mine.up / p.up;
    if (x > 0.2 && x < 5) ratios.push(x);
  }
  const level = ratios.length >= MIN_PAIRS ? Math.min(1.1, Math.max(0.6, median(ratios))) : 1;

  const find = (name: string): { k: ShopKind; products: ShopProduct[] } | null => {
    const ws = typedWords(name);
    if (!ws.length) return null;
    const exact = norm(name);
    const cands = aliases
      .filter((a) => a.ws.every((w) => ws.some((x) => wordScore(x, w) > 0)))
      .map((a) => ({ ...a, s: a.ws.length * 100 + (norm(a.ws.join(" ")) === exact ? 50 : 0) + a.ws.reduce((n, w) => n + Math.max(...ws.map((x) => wordScore(x, w))), 0) + (wordScore(ws[0]!, a.ws[0]!) > 0 ? 10 : 0) }))
      .sort((a, b) => b.s - a.s);
    for (const c of cands) {
      const rest = ws.filter((x) => !c.ws.some((w) => wordScore(x, w) > 0));
      const having = (ws: string[]) => (ws.length ? c.k.products.filter((p) => { const t = norm(`${p.name} ${p.brand ?? ""}`).split(" "); return ws.every((w) => t.some((x) => wordScore(w, x) > 0)); }) : c.k.products);
      const all = having(rest);
      // číslo („14 %“) výrobok len spresňuje: keď ho obchod nemá, platí druh bez neho
      const products = all.length ? all : having(rest.filter((w) => !/^\d+%?$/.test(w)));
      if (products.length) return { k: c.k, products };
    }
    return null;
  };

  return {
    level,
    kindOf: (raw) => {
      // „červeného hrozna“, „ananásovej šťavy“ → základný tvar prídavného mena
      const name = raw.replace(PLAIN, " ").replace(/(\p{L}{3,})[ée]ho(?=\s)/gu, "$1é").replace(/(\p{L}{3,})ej(?=\s)/gu, "$1á").trim();
      const hit = find(name);
      return hit ? { kind: hit.k, name } : null;
    },
    size: (key) => {
      const k = byFood.get(key);
      const p = k ? pickProduct(k.products, foodOf(key)) : null;
      if (!p || p.loose || !p.product.size || !p.product.unit) return null;
      return { [p.product.unit]: p.product.size };
    },
    estimate: (name, foodKey, quantity, unit, hint) => {
      const known = foodKey ? byFood.get(foodKey) : undefined;
      const hit = known ? { k: known, products: known.products } : find(name);
      if (!hit) return null;
      const food = foodFor(hit.k);
      const pick = pickProduct(hit.products, food);
      if (!pick) return null;
      const p = pick.product;
      const up = Math.round(pick.up * level * 100) / 100;
      const category_id = food?.cat ?? hit.k.category ?? "groceries";
      const sized = !pick.loose && p.size && p.unit;
      const product: CatProduct = {
        id: `shop:${p.id}`, name: p.name, kind: hit.k.names[0]!, brand: p.brand, category_id,
        size_value: sized ? p.size : null, size_unit: sized ? p.unit : null,
        // pri tovare na váhu bez množstva sa ráta bežné balenie obchodu, najviac 1 kg
        buys: [{ d: p.day, s: SHOP_NAME, k: null, t: up, p: up, u: pick.loose ? "kg" : "ks", q: pick.loose ? Math.min(1, p.size! / 1000) : 1, z: p.deposit || null }],
      };
      const e = estimate({ level: "kind", label: hit.k.names[0]!, category: category_id, members: [product], kinds: 1 }, quantity, unit, null, () => null, now, hint);
      if (!e) return null;
      const body = e.v - e.deposit;
      const min = Math.min(up, pick.min * level), max = Math.max(up, pick.max * level);
      return { ...e, lo: body * (min / up) + e.deposit, hi: body * (max / up) + e.deposit, approx: true, price: { ...e.price, min, max, shop: true, shopAdjusted: level !== 1, history: [] } };
    },
  };
}
