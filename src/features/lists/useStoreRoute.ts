import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { learnRoute, type TripTick } from "./route";

/**
 * Naučená trasa: odškrtnuté položky domácnosti za posledných 120 dní. Nákup = zoznam + deň odškrtnutia. Pri zozname
 * s obchodom len nákupy v tom obchode (trasa Lidla nie je trasa Kauflandu); bez obchodu všetky nákupy domácnosti.
 */
export function useStoreRoute(householdId: string, storeKey: string | null, enabled = true) {
  return useQuery({
    queryKey: ["store-route", householdId, storeKey ?? ""],
    enabled,
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const since = new Date(Date.now() - 120 * 86_400_000).toISOString();
      let q = supabase
        .from("shopping_list_items")
        .select("list_id, category_id, purchased_at, shopping_lists!inner(household_id, store_key)")
        .eq("status", "PURCHASED")
        .eq("shopping_lists.household_id", householdId)
        .gte("purchased_at", since)
        .order("purchased_at", { ascending: false })
        .limit(3000);
      if (storeKey) q = q.eq("shopping_lists.store_key", storeKey);
      const { data, error } = await q;
      if (error) throw error;
      const trips = new Map<string, TripTick[]>();
      for (const r of data ?? []) {
        if (!r.purchased_at) continue;
        const k = `${r.list_id}|${r.purchased_at.slice(0, 10)}`;
        trips.set(k, [...(trips.get(k) ?? []), { cat: r.category_id, at: r.purchased_at }]);
      }
      return learnRoute([...trips.values()]);
    },
  });
}
