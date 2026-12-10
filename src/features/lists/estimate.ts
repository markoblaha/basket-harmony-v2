/**
 * Odhad ceny položiek a zoznamov z katalógu domácnosti (item_catalog) – rovnaký výpočet v zozname,
 * v Nákupoch aj na Domove. Názov položky sa rozpozná raz (resolveName) a výsledok sa pamätá.
 */
import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import { emojiFor, listStoreKey, storeKeyOf } from "@/mockup/kit";
import { itemsQuery, useItemCatalog, useItems, type Item } from "./api";
import { estimate, resolveName, type Estimate, type ItemCatalog, type Resolved } from "./itemCatalog";

export type Estimator = {
  catalog: ItemCatalog | undefined;
  resolve: (name: string) => Resolved | null;
  est: (item: Pick<Item, "name" | "quantity" | "unit">, storeKey: string | null) => Estimate | null;
  /** 3D ikona položky; pri značke podľa jej druhu („Pilsner Urquell“ → pivo). */
  emoji: (name: string, categoryId?: string | null) => string;
};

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
function estimatorFor(catalog: ItemCatalog | undefined): Estimator {
  if (estMemo && estMemo.catalog === catalog) return estMemo.val;
  const cache = new Map<string, Resolved | null>();
  const resolve = (name: string) => {
    if (!catalog) return null;
    if (!cache.has(name)) cache.set(name, resolveName(catalog, name));
    return cache.get(name)!;
  };
  const est = (item: Pick<Item, "name" | "quantity" | "unit">, storeKey: string | null) => estimate(resolve(item.name), item.quantity, item.unit, storeKey, storeKeyOf);
  const emoji = (name: string, categoryId?: string | null) => {
    const r = resolve(name);
    const kind = r?.level === "brand" ? (r.members[0]?.kind ?? r.members[0]?.name) : null;
    return emojiFor(kind ? `${kind} ${name}` : name, categoryId ?? r?.category);
  };
  const val = { catalog, resolve, est, emoji };
  estMemo = { catalog, val };
  return val;
}

export type Totals = { v: number; lo: number; hi: number; priced: number; n: number };

export function listTotals(items: Item[], est: Estimator["est"], storeKey: string | null): Totals {
  const t: Totals = { v: 0, lo: 0, hi: 0, priced: 0, n: 0 };
  for (const it of items) {
    t.n++;
    const e = est(it, storeKey);
    if (e) {
      t.v += e.v;
      t.lo += e.lo;
      t.hi += e.hi;
      t.priced++;
    }
  }
  return t;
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
