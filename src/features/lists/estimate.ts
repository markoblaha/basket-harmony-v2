/**
 * Odhad ceny položiek a zoznamov z katalógu domácnosti (item_catalog) – rovnaký výpočet v zozname,
 * v Nákupoch aj na Domove. Názov položky sa rozpozná raz (resolveName) a výsledok sa pamätá.
 */
import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import { emojiFor, listStoreKey, storeKeyOf } from "@/mockup/kit";
import { itemsQuery, useItemCatalog, useItems, type Item } from "./api";
import { priceQty } from "./amounts";
import { FOODS } from "@/features/recipes/foods";
import { itemNeeds } from "@/features/recipes/logic";
import { foodHint, foodHintOf, foodKeyOf, portionG } from "./foodHint";
import { buildShopBook, type ShopBook, type ShopFood } from "./shopPrices";
import { estimate, resolveName, type Estimate, type FoodHint, type ItemCatalog, type Resolved } from "./itemCatalog";
import { listTotals, type Totals } from "./totals";

export { estLabel, listTotals, type Totals } from "./totals";

/** Položka na odhad: názov a množstvo; pri surovine z receptov aj potreby (needs) a ručná zmena množstva. */
export type EstItem = Pick<Item, "name" | "quantity" | "unit"> & { category_id?: string | null; needs?: unknown; qty_manual?: boolean | null };

export type Estimator = {
  catalog: ItemCatalog | undefined;
  resolve: (name: string) => Resolved | null;
  /** Surovina z receptov sa odhaduje z presnej potreby (needs), nie z počtu balení v quantity – pozri priceQty. */
  est: (item: EstItem, storeKey: string | null) => Estimate | null;
  /** 3D ikona položky; pri značke podľa jej druhu („Pilsner Urquell“ → pivo). */
  emoji: (name: string, categoryId?: string | null) => string;
};

/** Údaje potraviny pre ceny z e-shopu: predáva sa na váhu, kategória, bežné balenie. */
function shopFood(key: string): ShopFood | null {
  const f = FOODS[key];
  return f ? { loose: f.loose, cat: f.cat, pack: f.pack?.g ?? f.pack?.ml ?? f.pack?.ks ?? null } : null;
}

/**
 * Časť inej potraviny: žĺtok sa nekupuje, kupujú sa vajcia. Ráta sa len použitá časť (2 žĺtky = 2 vajcia z balenia),
 * lebo celé vajcia či citrón bývajú v tom istom recepte aj samostatne a zaplatili by sa dvakrát.
 */
const PART_OF: Record<string, { food: string; per: number }> = {
  zltok: { food: "vajce", per: 1 }, bielok: { food: "vajce", per: 1 },
  citron_kora: { food: "citron", per: 1 }, pomarancova_kora: { food: "pomaranc", per: 1 },
  ryza_varena: { food: "ryza", per: 0.4 },
  // vývar z kocky: 10 g bujónu na 500 ml
  vyvar: { food: "bujon", per: 0.02 },
};

/** Husacie prsia a stehná obchod samostatne nemá – rátajú sa váhou z celej husi. */
const BY_WEIGHT: Record<string, string> = { husacie_prsia: "hus", husacie_stehno: "hus" };

/**
 * Zberné potraviny databázy receptov: ananás aj hrozno sú tam „Ovocie“. Keď názov suroviny povie presný druh,
 * ktorý mapa cien pozná, cena sa berie z neho.
 */
const UMBRELLA = new Set(["ovocie", "zelenina_sezonna", "klobasa", "brandy", "jelenie", "cestoviny", "ryza", "eidam", "sunka", "ocot", "huby", "cukor", "liker", "orechy", "dzem", "mozzarella", "kremovy_syr", "brie", "sampinony"]);

/** Potravina položky pre odhad: zo suroviny receptu (needs.f), inak podľa názvu položky alebo rozpoznaného názvu. */
export function itemHint(item: EstItem, label?: string | null): FoodHint | null {
  const q = priceQty({ ...item, category_id: item.category_id ?? null });
  return (q.food ? foodHintOf(q.food) : null) ?? foodHint(item.name) ?? (label ? foodHint(label) : null);
}

export function useEstimator(householdId: string): Estimator {
  const catalog = useItemCatalog(householdId).data;
  return estimatorFor(catalog);
}

/*
 * Jeden odhadovač pre všetky obrazovky, kým sa nezmení katalóg cien: rovnaký objekt aj spoločná pamäť
 * vyhľadaných názvov (resolveName je drahé a recepty knihy majú tisíce surovín). Inak by každá obrazovka
 * hľadala ceny odznova a výpočty závislé od odhadu (ceny kariet receptov) by sa opakovali pri každom vykreslení.
 */
let estMemo: { catalog: ItemCatalog | undefined; val: Estimator } | null = null;
export function estimatorFor(catalog: ItemCatalog | undefined): Estimator {
  if (estMemo && estMemo.catalog === catalog) return estMemo.val;
  const cache = new Map<string, Resolved | null>();
  const resolve = (name: string) => {
    if (!catalog) return null;
    if (!cache.has(name)) cache.set(name, resolveName(catalog, name));
    return cache.get(name)!;
  };
  let shop: ShopBook | null = null;
  const shopBook = () => (catalog?.shop?.length ? (shop ??= buildShopBook(catalog.shop, shopFood, resolve)) : null);
  const est = (item: EstItem, storeKey: string | null) => {
    const r = resolve(item.name);
    const q = priceQty({ ...item, category_id: item.category_id ?? null });
    const needs = itemNeeds(item);
    // iný výrobok než potravina (čerstvý tymian, cherry paradajky – kľúč „x:“) sa hľadá podľa názvu
    let key = needs?.some((n) => n.k.startsWith("x:")) ? null : (q.food ?? foodKeyOf(item.name));
    let base = itemHint(item, r?.label);
    const exact = key && key === q.food && UMBRELLA.has(key) ? shopBook()?.kindOf(item.name) : null;
    let name = item.name;
    if (exact && exact.kind.food !== key) {
      key = exact.kind.food;
      name = exact.name;
      base = key ? foodHintOf(key) : base && { ...base, pieceG: null, pack: null };
    }
    const hint = base && q.food ? { ...base, recipe: true, pieceG: key ? portionG(key) : base.pieceG } : base;
    const book = shopBook();
    // bežné balenie z obchodu je presnejšie než to z databázy potravín (veľkosť z bločku má vždy prednosť)
    const size = key ? book?.size(key) : null;
    const own = r ? estimate(r, q.quantity, q.unit, storeKey, storeKeyOf, Date.now(), hint && size ? { ...hint, pack: size } : hint) : null;
    // cena z bločku má prednosť, e-shop dopĺňa len to, čo domácnosť ešte nekúpila
    const whole = key && !own ? BY_WEIGHT[key] : undefined;
    const g = whole && base && q.quantity ? base.grams(q.quantity, q.unit ?? "ks") : null;
    if (whole && g) return book?.estimate(FOODS[whole]!.name, whole, g, "g", foodHintOf(whole)) ?? null;
    return own ?? (key && PART_OF[key] ? partOf(key, q.quantity, q.unit, storeKey) : (book?.estimate(name, key, q.quantity, q.unit, hint) ?? null));
  };
  const partOf = (key: string, quantity: number | null, unit: string | null, storeKey: string | null): Estimate | null => {
    const { food, per } = PART_OF[key]!;
    const name = FOODS[food]!.name;
    const g = quantity && unit && unit !== "ks" ? (foodHintOf(key)?.grams(quantity, unit) ?? null) : null;
    const pieceG = FOODS[key]!.g;
    if (!pieceG) return est({ name, quantity: g ? g * per : null, unit: g ? "g" : null }, storeKey);
    const n = Math.max(1, Math.ceil((g != null ? g / pieceG : (quantity ?? 1)) * per - 1e-9));
    const e = est({ name, quantity: n, unit: "ks" }, storeKey);
    if (!e || e.perKg || !e.size?.ks) return e;
    const share = n / ((e.packs ?? 1) * e.size.ks);
    return share < 1 ? { ...e, v: e.v * share, lo: e.lo * share, hi: e.hi * share, approx: true } : e;
  };
  const emoji = (name: string, categoryId?: string | null) => {
    const r = resolve(name);
    const kind = r?.level === "brand" ? (r.members[0]?.kind ?? r.members[0]?.name) : null;
    return emojiFor(kind ? `${kind} ${name}` : name, categoryId ?? r?.category);
  };
  const val = { catalog, resolve, est, emoji };
  estMemo = { catalog, val };
  return val;
}

/** Odhad otvorených položiek zoznamu (karta v Nákupoch, na Domove). */
export function useListEstimate(householdId: string, list: { id: string; name: string; store_key?: string | null }, enabled = true): Totals | null {
  const items = useItems(enabled ? list.id : undefined);
  const e = useEstimator(householdId);
  const sk = listStoreKey(list);
  return useMemo(() => {
    if (!items.data || !e.catalog) return null;
    return listTotals(
      items.data.filter((i) => i.status === "OPEN"),
      e.est,
      sk,
    );
  }, [items.data, e, sk]);
}

/**
 * Odhady viacerých zoznamov naraz (karty v Nákupoch a súčet skupiny „DNES · 2 nákupy · ~11 €“).
 * Položky sa berú z tej istej pamäte ako detail zoznamu (rovnaký kľúč dotazu), nič sa nesťahuje dvakrát.
 */
export function useListEstimates(householdId: string, lists: { id: string; name: string; store_key?: string | null }[], enabled = true): Map<string, Totals> {
  const e = useEstimator(householdId);
  const qs = useQueries({ queries: lists.map((l) => ({ ...itemsQuery(l.id), enabled })) });
  const stamp = qs.map((q) => q.dataUpdatedAt).join(",");
  const key = lists.map((l) => `${l.id}:${l.name}:${l.store_key ?? ""}`).join("|");
  return useMemo(() => {
    const out = new Map<string, Totals>();
    if (!e.catalog) return out;
    lists.forEach((l, i) => {
      const data = qs[i]?.data;
      if (data) out.set(l.id, listTotals(data.filter((it) => it.status === "OPEN"), e.est, listStoreKey(l)));
    });
    return out;
  }, [stamp, key, e]); // eslint-disable-line react-hooks/exhaustive-deps
}
