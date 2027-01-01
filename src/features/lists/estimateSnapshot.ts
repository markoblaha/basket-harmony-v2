/**
 * Uloženie odhadu pri začatí nákupu (meranie presnosti, migrácia 20261213130000_list_estimates).
 *
 * Odhad sa počíta rovnako ako súčet v zozname (listTotals + ten istý odhadovač), aby sa neskôr s bločkom porovnávalo
 * presne to, čo človek v appke videl. Ku každej položke sa uložia aj výrobky, z ktorých appka počítala – databáza
 * podľa nich (a podľa slov názvu) nájde na bločku zodpovedajúci riadok (estimate_accuracy).
 *
 * Zlyhanie nič nezastaví: nákup beží ďalej, chyba sa len zapíše do hlásenia chýb (reportError).
 */
import type { QueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { reportError } from "@/lib/errorReport";
import { listStoreKey } from "@/mockup/kit";
import { catalogQuery, itemsQuery, type Item, type Session, type ShoppingList } from "./api";
import { estimatorFor, type Estimator } from "./estimate";
import { listTotals } from "./totals";

const r2 = (x: number) => Math.round(x * 100) / 100;

/** Najviac toľko výrobkov na položku (vybraný výrobok + ďalšie výrobky toho istého druhu). */
const MAX_PIDS = 10;

export type Snapshot = {
  total: number;
  lo: number;
  hi: number;
  priced: number;
  items: number;
  lines: { n: string; q: number | null; u: string | null; v: number | null; p: string[] }[];
};

/**
 * Položky nákupu: otvorené a tie, ktoré sa v tomto nákupe už vybavili (pri pokračovaní v nákupe tak odhad
 * pokrýva rovnaké položky ako na začiatku, nie len zvyšok).
 */
export function snapshotItems(items: Item[], startedAt: string | null): Item[] {
  return items.filter((i) => i.status === "OPEN" || (!!startedAt && !!i.purchased_at && i.purchased_at >= startedAt));
}

export function buildSnapshot(items: Item[], e: Pick<Estimator, "est" | "resolve">, storeKey: string | null): Snapshot {
  const tot = listTotals(items, e.est, storeKey);
  const lines = items.slice(0, 300).map((it) => {
    const x = e.est(it, storeKey);
    // výrobok z e-shopu domácnosť nemá – bloček sa nájde podľa slov názvu
    const ids = x && !x.price.shop ? [x.price.product.id, ...(e.resolve(it.name)?.members.map((m) => m.id) ?? [])] : [];
    return { n: it.name, q: it.quantity, u: it.unit, v: x ? r2(x.v) : null, p: [...new Set(ids)].slice(0, MAX_PIDS) };
  });
  return { total: r2(tot.v), lo: r2(tot.lo), hi: r2(tot.hi), priced: Math.min(tot.priced, 500), items: Math.min(tot.n, 500), lines };
}

async function listRow(qc: QueryClient, listId: string): Promise<Pick<ShoppingList, "id" | "name" | "household_id" | "store_key"> | null> {
  for (const [, lists] of qc.getQueriesData<ShoppingList[]>({ queryKey: ["lists"] })) {
    const l = lists?.find((x) => x.id === listId);
    if (l) return l;
  }
  const { data, error } = await supabase.from("shopping_lists").select("id, name, household_id, store_key").eq("id", listId).maybeSingle();
  if (error) throw error;
  return data;
}

/** Vypočíta a uloží odhad zoznamu; volá sa po úspešnom začatí nákupu. */
export async function saveEstimate(qc: QueryClient, listId: string, session: Session | null): Promise<void> {
  try {
    const list = await listRow(qc, listId);
    if (!list) return;
    const [catalog, items] = await Promise.all([qc.ensureQueryData(catalogQuery(list.household_id)), qc.ensureQueryData(itemsQuery(listId))]);
    const snap = buildSnapshot(snapshotItems(items, session?.started_at ?? null), estimatorFor(catalog), listStoreKey(list));
    // Bez položiek alebo bez jedinej ceny nie je čo merať.
    if (!snap.items || !snap.priced) return;
    const { error } = await supabase.rpc("save_list_estimate", {
      p_list_id: listId,
      p_total: snap.total,
      p_lo: snap.lo,
      p_hi: snap.hi,
      p_priced: snap.priced,
      p_items: snap.items,
      p_lines: snap.lines,
    });
    if (error) throw error;
    void qc.invalidateQueries({ queryKey: ["estimate-accuracy", list.household_id] });
  } catch (err) {
    reportError("promise", err);
  }
}
