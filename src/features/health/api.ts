/** Zdravý košík – podklad z databázy (čo sa kúpilo a uvarilo). Výpočet je v score.ts, nič sa neukladá. */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { isoDay } from "@/features/lists/dates";
import { badges, challenge, history, rateTrips, scoreAt, type HealthData } from "./score";

export function useHealthData(householdId: string, enabled = true) {
  return useQuery({
    queryKey: ["health", householdId],
    enabled,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("health_data", { p_household_id: householdId });
      if (error) throw error;
      return data as unknown as HealthData;
    },
  });
}

/** Stav Zdravého košíka k dnešku. */
export function useHealth(householdId: string, enabled = true) {
  const q = useHealthData(householdId, enabled);
  const today = isoDay(new Date());
  const state = useMemo(() => {
    if (!q.data) return null;
    const trips = rateTrips(q.data.trips);
    const hist = history(trips, today);
    return { trips, cooked: q.data.cooked, now: scoreAt(trips, today), hist, before: hist[hist.length - 5]!.total, challenge: challenge(trips, today), badges: badges(trips, q.data.cooked) };
  }, [q.data, today]);
  return { ...q, state, today };
}
