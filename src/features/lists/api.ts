/**
 * Prístup k zoznamom, položkám, nákupom a žiadostiam.
 * Všetky zápisy, pri ktorých záleží na pravidlách (pridanie položky, nákup,
 * žiadosti), idú cez databázové funkcie – tie rozhodujú, nie prehliadač.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { reportError } from "@/lib/errorReport";
import type { Json, Row } from "@/lib/database.types";
import { guessCategory } from "@/lib/categories";
import { uploadReceipt } from "@/features/receipts/api";
import { buildCatalog, type CatProduct, type ItemCatalog } from "./itemCatalog";
import type { ShopKind } from "./shopPrices";

export type ShoppingList = Row<"shopping_lists">;
export type Item = Row<"shopping_list_items">;
export type Session = Row<"shopping_sessions">;
export type AdditionRequest = Row<"addition_requests">;
export type FavoriteTile = Row<"favorite_tiles">;
export type FrequentItem = { name: string; times: number; category_id: string };

export const listKeys = {
  lists: (hid: string) => ["lists", hid] as const,
  items: (listId: string) => ["items", listId] as const,
  session: (listId: string) => ["session", listId] as const,
  requests: (listId: string) => ["requests", listId] as const,
  frequent: (hid: string) => ["frequent", hid] as const,
  stats: (hid: string) => ["list-stats", hid] as const,
  hubSessions: (hid: string) => ["hub-sessions", hid] as const,
  favorites: (hid: string) => ["favorites", hid] as const,
  catalog: (hid: string) => ["item-catalog", hid] as const,
};

/** Kúpené položky zobrazujeme ešte 7 dní (dajú sa vrátiť do zoznamu). */
const RECENT_PURCHASE_DAYS = 7;

/** Všetky nákupy domácnosti (rozpracované aj história). Súkromné cudzie databáza vôbec nevráti. */
export function useLists(householdId: string) {
  return useQuery({
    queryKey: listKeys.lists(householdId),
    queryFn: async (): Promise<ShoppingList[]> => {
      const { data, error } = await supabase
        .from("shopping_lists")
        .select("*")
        .eq("household_id", householdId)
        .eq("is_archived", false)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useItems(listId: string | undefined) {
  return useQuery(itemsQuery(listId));
}

/** Dotaz na položky zoznamu – aj pre viac zoznamov naraz (useQueries, súčty skupín v Nákupoch). */
export function itemsQuery(listId: string | undefined) {
  return {
    queryKey: listKeys.items(listId ?? "none"),
    enabled: !!listId,
    queryFn: async (): Promise<Item[]> => {
      const since = new Date(Date.now() - RECENT_PURCHASE_DAYS * 86_400_000).toISOString();
      const { data, error } = await supabase
        .from("shopping_list_items")
        .select("*")
        .eq("list_id", listId!)
        .or(`status.eq.OPEN,purchased_at.gte.${since}`)
        .order("created_at");
      if (error) throw error;
      return data;
    },
  };
}

/** Aktívny nákup zoznamu (ak nejaký je). Vypršaný sa berie ako neaktívny. */
export function useActiveSession(listId: string | undefined) {
  return useQuery({
    queryKey: listKeys.session(listId ?? "none"),
    enabled: !!listId,
    queryFn: async (): Promise<Session | null> => {
      const { data, error } = await supabase
        .from("shopping_sessions")
        .select("*")
        .eq("list_id", listId!)
        .eq("status", "ACTIVE")
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    // Aby sa vypršanie prejavilo aj bez zásahu servera.
    refetchInterval: 60_000,
    select: (s) => (s && new Date(s.expires_at).getTime() > Date.now() ? s : null),
  });
}

export function useRequests(listId: string | undefined, sessionId: string | undefined) {
  return useQuery({
    queryKey: [...listKeys.requests(listId ?? "none"), sessionId ?? "none"],
    enabled: !!listId && !!sessionId,
    queryFn: async (): Promise<AdditionRequest[]> => {
      const { data, error } = await supabase
        .from("addition_requests")
        .select("*")
        .eq("session_id", sessionId!)
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });
}

// ------------------------------------------------------------------ zápisy

export type AddItemInput = {
  listId: string;
  name: string;
  quantity?: number | null;
  unit?: string | null;
  note?: string | null;
  categoryId?: string | null;
  /** Vyplní sa samo pri prvom pokuse; pri opakovaní ostane rovnaké. */
  opId?: string;
  /** Položka sa v zozname ukáže hneď (dočasne), ešte pred odpoveďou servera – pridávanie ťukaním na bublinu. */
  optimistic?: boolean;
};
/** merged = databáza pripočítala k rovnakej vlastnej položke (quantity = nový súčet), nevznikol nový riadok. */
export type AddItemResult = {
  kind: "ITEM" | "REQUEST";
  id: string;
  shopper_id?: string;
  /** Databáza pripočítala k existujúcej vlastnej položke: nové množstvo, jednotka riadku a koľko pribudlo v nej. */
  merged?: boolean;
  quantity?: number;
  unit?: string | null;
  added?: number;
  /** Iný druh jednotky („pre mňa“ bolo 1 ks, teraz 200 g): množstvo sa nahradilo; pôvodné na Vrátiť. */
  replaced?: boolean;
  prev_quantity?: number;
  prev_unit?: string | null;
};

export function useAddItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: AddItemInput): Promise<AddItemResult> => {
      const { data, error } = await supabase.rpc("add_item", {
        p_list_id: input.listId,
        p_name: input.name,
        p_quantity: input.quantity ?? undefined,
        p_unit: input.unit ?? undefined,
        p_note: input.note ?? undefined,
        p_category_id: input.categoryId ?? undefined,
        p_category_guess: guessCategory(input.name),
        // Jedinečné ID požiadavky: rovnaké aj pri opakovaní (slabý signál) – server vytvorí len jednu položku.
        p_client_op_id: (input.opId ??= crypto.randomUUID()),
      });
      if (error) throw error;
      return data as AddItemResult;
    },
    // Bez signálu (alebo na požiadanie) sa položka ukáže hneď (dočasne) a odošle sa po pripojení; potom ju nahradí tá zo servera.
    onMutate: (input) => {
      const offline = typeof navigator !== "undefined" && !navigator.onLine;
      if (!offline && !input.optimistic) return;
      input.opId ??= crypto.randomUUID();
      const key = listKeys.items(input.listId);
      const items = qc.getQueryData<Item[]>(key);
      if (!items) return;
      const now = new Date().toISOString();
      const temp: Item = {
        id: `tmp-${input.opId}`, list_id: input.listId, household_id: items[0]?.household_id ?? "", name: input.name.trim(),
        quantity: input.quantity ?? null, unit: input.unit ?? null, note: input.note ?? null, category_id: input.categoryId ?? guessCategory(input.name) ?? "other",
        status: "OPEN", added_by: null, purchased_at: null, purchased_by: null, client_op_id: input.opId, created_at: now, updated_at: now,
        recipe_keys: null, qty_manual: false, needs: null,
      };
      qc.setQueryData<Item[]>(key, [temp, ...items]);
    },
    onSettled: (_r, _e, input) => {
      qc.invalidateQueries({ queryKey: listKeys.items(input.listId) });
      qc.invalidateQueries({ queryKey: listKeys.requests(input.listId) });
      qc.invalidateQueries({ queryKey: ["frequent"] });
    },
  });
}

/** Spoločný kľúč úprav položiek jedného zoznamu (rýchle +1, +1, +1 sa navzájom nevidia ako zmena zvonka). */
const itemMutationKey = (listId: string) => ["item-mutation", listId];
/**
 * Úpravy položiek jedného zoznamu idú na server po jednej, v poradí ťukov (v appke sa prejavia hneď). Súbežne odoslané
 * „množstvo 2“ a „množstvo 3“ mohli doraziť v opačnom poradí a v databáze ostalo 2, hoci appka ukazovala 3
 * (testy/pridavanie.cjs, 3 rýchle ťuky na bublinu); rovnako rýchle odškrtnutie a vrátenie položky.
 */
const itemScope = (listId: string) => ({ id: `items-${listId}` });

/**
 * Po úprave položky načítame zoznam zo servera, ale až po POSLEDNEJ z rýchlo za sebou idúcich úprav.
 * Inak by odpoveď na prvú úpravu na chvíľu vrátila staré množstvo a číslo by „skákalo“.
 */
function settleItems(qc: ReturnType<typeof useQueryClient>, listId: string) {
  if (qc.isMutating({ mutationKey: itemMutationKey(listId) }) <= 1) return qc.invalidateQueries({ queryKey: listKeys.items(listId) });
}

type ItemPatch = Partial<Pick<Item, "name" | "quantity" | "unit" | "note" | "category_id" | "status">>;

/** Úprava položky – v aplikácii sa prejaví okamžite, server ju potvrdí v pozadí. */
export function useUpdateItem(listId: string) {
  const qc = useQueryClient();
  const key = listKeys.items(listId);
  return useMutation({
    mutationKey: itemMutationKey(listId),
    scope: itemScope(listId),
    mutationFn: async ({ id, patch }: { id: string; patch: ItemPatch }) => {
      const { error } = await supabase.from("shopping_list_items").update(patch).eq("id", id);
      if (error) throw error;
    },
    onMutate: async ({ id, patch }) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<Item[]>(key);
      qc.setQueryData<Item[]>(key, (items) =>
        items?.map((it) =>
          it.id === id
            ? {
                ...it,
                ...patch,
                ...(patch.status === "PURCHASED" || patch.status === "UNAVAILABLE" ? { purchased_at: new Date().toISOString() } : {}),
                ...(patch.status === "OPEN" ? { purchased_at: null, purchased_by: null } : {}),
              }
            : it,
        ),
      );
      return { previous };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.previous) qc.setQueryData(key, ctx.previous);
    },
    onSettled: () => settleItems(qc, listId),
  });
}

export function useDeleteItem(listId: string) {
  const qc = useQueryClient();
  const key = listKeys.items(listId);
  return useMutation({
    mutationKey: itemMutationKey(listId),
    scope: itemScope(listId),
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("shopping_list_items").delete().eq("id", id);
      if (error) throw error;
    },
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<Item[]>(key);
      qc.setQueryData<Item[]>(key, (items) => items?.filter((it) => it.id !== id));
      return { previous };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.previous) qc.setQueryData(key, ctx.previous);
    },
    onSettled: () => settleItems(qc, listId),
  });
}

export type ListInput = { name: string; isPrivate: boolean; plannedFor: string | null; plannedTime?: string | null; note: string | null; storeKey?: string | null };

export function useCreateList(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: ListInput) => {
      const { data, error } = await supabase
        .from("shopping_lists")
        .insert({ household_id: householdId, name: input.name, is_private: input.isPrivate, planned_for: input.plannedFor, planned_time: input.plannedTime ?? null, note: input.note, store_key: input.storeKey ?? null })
        .select("id")
        .single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: listKeys.lists(householdId) }),
  });
}

export function useUpdateList(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: { name?: string; is_archived?: boolean; is_private?: boolean; planned_for?: string | null; planned_time?: string | null; note?: string | null; store_key?: string | null };
    }) => {
      const { error } = await supabase.from("shopping_lists").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: listKeys.lists(householdId) }),
  });
}

/**
 * Spojenie zoznamov (merge_lists): otvorené položky a recepty zdrojov prejdú do cieľa, zdroje sa archivujú.
 * Vráti záznam presunov pre Vrátiť (useUnmergeLists). Pravidlá sú v databáze.
 */
export function useMergeLists(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ target, sources }: { target: string; sources: string[] }) => {
      const { data, error } = await supabase.rpc("merge_lists", { p_target: target, p_sources: sources });
      if (error) throw error;
      return data;
    },
    onSettled: () => invalidateMerge(qc, householdId),
  });
}

export function useUnmergeLists(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ target, undo }: { target: string; undo: Json }) => {
      const { error } = await supabase.rpc("unmerge_lists", { p_target: target, p_undo: undo });
      if (error) throw error;
    },
    onSettled: () => invalidateMerge(qc, householdId),
  });
}

function invalidateMerge(qc: ReturnType<typeof useQueryClient>, householdId: string) {
  void qc.invalidateQueries({ queryKey: listKeys.lists(householdId) });
  void qc.invalidateQueries({ queryKey: listKeys.stats(householdId) });
  void qc.invalidateQueries({ queryKey: ["items"] });
  void qc.invalidateQueries({ queryKey: ["recipe-plans"] });
}

// ------------------------------------------------------------------ nákup

export function useStartShopping(listId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("start_shopping", { p_list_id: listId });
      if (error) throw error;
      return data;
    },
    // Odhad v čase začatia nákupu sa uloží na meranie presnosti (porovnanie s bločkom). Načíta sa až tu, nič nezdrží.
    onSuccess: (session) => {
      void import("./estimateSnapshot").then((m) => m.saveEstimate(qc, listId, session as Session | null)).catch(() => undefined);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: listKeys.session(listId) }),
  });
}

export function useEndShopping(listId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (sessionId: string) => {
      const { data, error } = await supabase.rpc("end_shopping", { p_session_id: sessionId });
      if (error) throw error;
      return data;
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: listKeys.session(listId) });
      qc.invalidateQueries({ queryKey: listKeys.requests(listId) });
    },
  });
}

/**
 * Koniec nákupu (databázová funkcia finish_shopping): nekúpené položky buď presunie
 * do nového zoznamu na zajtra (MOVE), alebo nechá v zozname (KEEP).
 */
export function useFinishShopping(householdId: string, listId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ sessionId, unbought }: { sessionId: string; unbought: "MOVE" | "KEEP" }) => {
      const { data, error } = await supabase.rpc("finish_shopping", { p_session_id: sessionId, p_unbought: unbought });
      if (error) throw error;
      return data;
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: listKeys.session(listId) });
      qc.invalidateQueries({ queryKey: listKeys.requests(listId) });
      qc.invalidateQueries({ queryKey: listKeys.items(listId) });
      qc.invalidateQueries({ queryKey: listKeys.lists(householdId) });
      qc.invalidateQueries({ queryKey: listKeys.stats(householdId) });
      qc.invalidateQueries({ queryKey: listKeys.hubSessions(householdId) });
    },
  });
}

/** „Kúpim inde“ – presun položky do iného zoznamu, alebo do nového zoznamu na zajtra (newName). */
export function useMoveItem(householdId: string, listId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ itemId, targetListId, newName }: { itemId: string; targetListId?: string; newName?: string }) => {
      const { data, error } = await supabase.rpc("move_item", { p_item_id: itemId, p_target_list: targetListId, p_new_name: newName });
      if (error) throw error;
      return data;
    },
    onSettled: (target) => {
      qc.invalidateQueries({ queryKey: listKeys.items(listId) });
      if (target) qc.invalidateQueries({ queryKey: listKeys.items(target) });
      qc.invalidateQueries({ queryKey: listKeys.lists(householdId) });
      qc.invalidateQueries({ queryKey: listKeys.stats(householdId) });
    },
  });
}

export type DecisionOutcome = "ACCEPTED" | "REJECTED" | "EXPIRED";

export function useDecideRequest(listId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, accept }: { id: string; accept: boolean }) => {
      const { data, error } = accept
        ? await supabase.rpc("accept_request", { p_request_id: id })
        : await supabase.rpc("reject_request", { p_request_id: id });
      if (error) throw error;
      return (data as { outcome: DecisionOutcome }).outcome;
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: listKeys.requests(listId) });
      qc.invalidateQueries({ queryKey: listKeys.items(listId) });
    },
  });
}

/** Nakupujúci pošle krátku odpoveď tomu, kto žiada („Nemajú to“). */
export function useReplyRequest(listId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, message }: { id: string; message: string }) => {
      const { error } = await supabase.rpc("reply_request", { p_request_id: id, p_message: message });
      if (error) throw error;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: listKeys.requests(listId) }),
  });
}

// ------------------------------------------------------------------ rýchle pridanie

/** Produkty domácnosti podľa toho, ako často sa dávajú do zoznamu (pre rotujúce dlaždice). */
export function useFrequentItems(householdId: string) {
  return useQuery({
    queryKey: listKeys.frequent(householdId),
    queryFn: async (): Promise<FrequentItem[]> => {
      const { data, error } = await supabase.rpc("frequent_items", { p_household_id: householdId, p_limit: 60 });
      if (error) throw error;
      return (data ?? []).map((r) => ({ name: r.name, times: Number(r.times), category_id: r.category_id }));
    },
    staleTime: 60_000,
  });
}

/** Čo domácnosť opakovane kupuje podľa zoznamov (odškrtnuté vlastné položky, nie suroviny z receptov) – učí okno so zámenami. */
export function useBoughtNames(householdId: string) {
  return useQuery({
    queryKey: [...listKeys.frequent(householdId), "bought"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("bought_names", { p_household_id: householdId });
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 5 * 60_000,
  });
}

/**
 * „Istý nákup“ – produkty, ktoré domácnosť kupuje pravidelne a sú práve na rade
 * (výpočet je v databáze, staple_items). Pri krátkej histórii je prázdne – vtedy sa použijú najčastejšie.
 */
export function useStapleItems(householdId: string) {
  return useQuery({
    queryKey: [...listKeys.frequent(householdId), "staples"],
    queryFn: async (): Promise<FrequentItem[]> => {
      const { data, error } = await supabase.rpc("staple_items", { p_household_id: householdId, p_limit: 12 });
      if (error) throw error;
      return (data ?? []).map((r) => ({ name: r.name, times: 0, category_id: r.category_id }));
    },
    staleTime: 5 * 60_000,
  });
}

/** Moje obľúbené dlaždice (každý člen má vlastné). */
export function useFavoriteTiles(householdId: string) {
  return useQuery({
    queryKey: listKeys.favorites(householdId),
    queryFn: async (): Promise<FavoriteTile[]> => {
      const { data, error } = await supabase
        .from("favorite_tiles")
        .select("*")
        .eq("household_id", householdId)
        .order("position")
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });
}

export function useSaveFavorite(householdId: string) {
  const qc = useQueryClient();
  const key = listKeys.favorites(householdId);
  return useMutation({
    mutationFn: async (input: { id?: string; label: string; itemName: string; position?: number }) => {
      if (input.id) {
        const { error } = await supabase
          .from("favorite_tiles")
          .update({ label: input.label, item_name: input.itemName })
          .eq("id", input.id);
        if (error) throw error;
        return;
      }
      const { error } = await supabase
        .from("favorite_tiles")
        .insert({ household_id: householdId, label: input.label, item_name: input.itemName, position: input.position ?? 0 });
      if (error) throw error;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
}

export function useRemoveFavorite(householdId: string) {
  const qc = useQueryClient();
  const key = listKeys.favorites(householdId);
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("favorite_tiles").delete().eq("id", id);
      if (error) throw error;
    },
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<FavoriteTile[]>(key);
      qc.setQueryData<FavoriteTile[]>(key, (tiles) => tiles?.filter((t) => t.id !== id));
      return { previous };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.previous) qc.setQueryData(key, ctx.previous);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
}

// ------------------------------------------------------------------ prehľad nákupov

/** adders = kto pridal otvorené položky (ľudia na karte); boughtNames/unavailable/shopper slúžia histórii nákupov (čo sa kúpilo, čo nemali, kto nakupoval). */
export type ListStats = { open: number; bought: number; preview: string[]; unavailable: number; boughtNames: string[]; shopper: string | null; adders: string[] };

/** Počty položiek a náhľad mien pre karty v prehľade Nákupy (jeden dotaz pre všetky zoznamy). */
export function useListStats(householdId: string) {
  return useQuery({
    queryKey: listKeys.stats(householdId),
    queryFn: async (): Promise<Map<string, ListStats>> => {
      const since = new Date(Date.now() - 120 * 86_400_000).toISOString();
      const { data, error } = await supabase
        .from("shopping_list_items")
        .select("list_id, status, name, created_at, purchased_by, added_by")
        .eq("household_id", householdId)
        .or(`status.eq.OPEN,purchased_at.gte.${since}`)
        .order("created_at", { ascending: false })
        .limit(3000);
      if (error) throw error;
      const map = new Map<string, ListStats>();
      const buyers = new Map<string, Map<string, number>>();
      for (const row of data) {
        const st = map.get(row.list_id) ?? { open: 0, bought: 0, preview: [], unavailable: 0, boughtNames: [], shopper: null, adders: [] };
        if (row.status === "OPEN") {
          st.open++;
          if (st.preview.length < 4) st.preview.push(row.name);
          if (row.added_by && !st.adders.includes(row.added_by)) st.adders.push(row.added_by);
        } else if (row.status === "PURCHASED") {
          st.bought++;
          if (st.boughtNames.length < 4) st.boughtNames.push(row.name);
          if (row.purchased_by) {
            const b = buyers.get(row.list_id) ?? new Map<string, number>();
            b.set(row.purchased_by, (b.get(row.purchased_by) ?? 0) + 1);
            buyers.set(row.list_id, b);
          }
        } else if (row.status === "UNAVAILABLE") st.unavailable++;
        map.set(row.list_id, st);
      }
      // Kto nakupoval = kto odškrtol najviac položiek.
      for (const [listId, b] of buyers) map.get(listId)!.shopper = [...b.entries()].sort((x, y) => y[1] - x[1])[0]![0];
      return map;
    },
  });
}

/** Kto práve nakupuje (podľa zoznamu). */
export function useHubSessions(householdId: string) {
  return useQuery({
    queryKey: listKeys.hubSessions(householdId),
    queryFn: async (): Promise<Session[]> => {
      const { data, error } = await supabase
        .from("shopping_sessions")
        .select("*")
        .eq("household_id", householdId)
        .eq("status", "ACTIVE");
      if (error) throw error;
      return data.filter((s) => new Date(s.expires_at).getTime() > Date.now());
    },
    refetchInterval: 60_000,
  });
}

/** „Doklad odfotím neskôr“ – nákup v histórii bude ukazovať, že doklad chýba. */
export function useSetReceiptLater(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ listId, later }: { listId: string; later: boolean }) => {
      const { error } = await supabase.rpc("set_receipt_later", { p_list_id: listId, p_later: later });
      if (error) throw error;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: listKeys.lists(householdId) }),
  });
}

/** „Zadať sumu“ – nákup bez bločku sa započíta do Výdavkov sumou zadanou rukou; bloček ju neskôr nahradí (pravidlá v DB). */
export function useAddTripExpense(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    /** Vráti id výdavku (dá sa ním vziať späť, pozri useUndoExpense). */
    mutationFn: async ({ listId, amount, store }: { listId: string; amount: number; store: string | null }) => {
      const { data, error } = await supabase.rpc("add_trip_expense", { p_list_id: listId, p_amount: amount, p_store: store ?? undefined });
      if (error) throw error;
      return data;
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: listKeys.lists(householdId) });
      qc.invalidateQueries({ queryKey: ["receipts"] });
      qc.invalidateQueries({ queryKey: ["analytics"] });
    },
  });
}

/** Všetky položky jedného (aj ukončeného) nákupu – pre „Pridať nekúpené“ a „Skopírovať minulý nákup“. */
export function useTripItems(listId: string | undefined) {
  return useQuery({
    queryKey: ["trip-items", listId ?? "none"],
    enabled: !!listId,
    staleTime: 60_000,
    queryFn: async (): Promise<Item[]> => {
      const { data, error } = await supabase.from("shopping_list_items").select("*").eq("list_id", listId!).order("created_at");
      if (error) throw error;
      return data;
    },
  });
}

/** Doklad k ukončenému nákupu (z Histórie): nahratie, priradenie k nákupu a čítanie na serveri. */
export function useUploadTripReceipt(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ listId, files, onRegistered }: { listId: string | null; files: File[]; onRegistered?: (receiptId: string) => void }) =>
      uploadReceipt(householdId, files, listId, onRegistered),
    onMutate: () => qc.invalidateQueries({ queryKey: ["receipts"] }),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["receipts"] });
      qc.invalidateQueries({ queryKey: listKeys.lists(householdId) });
      qc.invalidateQueries({ queryKey: ["trip-items"] });
    },
  });
}

// ------------------------------------------------------------------ katalóg položiek (rozpoznanie a ceny)

/**
 * Produkty domácnosti s nákupmi z bločkov (item_catalog) – z nich appka rozpozná napísanú položku
 * (všeobecná / druh / značka) a odhadne cenu. Bez katalógu zoznam funguje ďalej, len bez cien.
 */
export function useItemCatalog(householdId: string) {
  return useQuery(catalogQuery(householdId));
}

/** Dotaz na katalóg – aj mimo komponentu (uloženie odhadu pri začatí nákupu berie katalóg z tej istej pamäte). */
export function catalogQuery(householdId: string) {
  return {
    queryKey: listKeys.catalog(householdId),
    staleTime: 10 * 60_000,
    retry: false,
    queryFn: async (): Promise<ItemCatalog> => {
      const [{ data, error }, shop] = await Promise.all([supabase.rpc("item_catalog", { p_household_id: householdId }), supabase.rpc("shop_catalog")]);
      if (error) throw error;
      // ceny e-shopu len dopĺňajú bločky – výpadok odhad nezastaví, zapíše sa do hlásení chýb
      if (shop.error) reportError("promise", shop.error);
      const rows = (data ?? []) as unknown as CatProduct[];
      const cat = buildCatalog(rows.map((p) => ({ ...p, buys: p.buys.map((b) => ({ ...b, t: Number(b.t), q: b.q == null ? null : Number(b.q), z: b.z == null ? null : Number(b.z) })) })));
      return { ...cat, shop: (shop.data ?? []) as unknown as ShopKind[] };
    },
  };
}

// ------------------------------------------------------------------ balenia z obchodu (fáza 2, 14. 12.)

export type PackUnit = "g" | "ml" | "ks";
export type PackAnswer = Pick<Row<"pack_answers">, "id" | "item_id" | "size_value" | "size_unit" | "state">;
export const packKeys = {
  list: (listId: string) => ["pack-answers", listId] as const,
  review: (hid: string) => ["pack-review", hid] as const,
};

/** Odpovede „koľko je v balení“ v tomto nákupe (zrušené nie). */
export function usePackAnswers(listId: string, enabled: boolean) {
  return useQuery({
    queryKey: packKeys.list(listId),
    enabled,
    queryFn: async (): Promise<PackAnswer[]> => {
      const { data, error } = await supabase
        .from("pack_answers")
        .select("id, item_id, size_value, size_unit, state")
        .eq("list_id", listId)
        .neq("state", "dismissed");
      if (error) throw error;
      return (data ?? []).map((a) => ({ ...a, size_value: Number(a.size_value) }));
    },
  });
}

/** Odpoveď pri položke (databáza ju po bločku zapíše k výrobku); value null = zrušiť („Vrátiť“). */
export function useAnswerPack(listId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ itemId, value, unit }: { itemId: string; value: number | null; unit: PackUnit | null }) => {
      const { error } = await supabase.rpc("answer_pack", { p_item_id: itemId, p_size_value: value, p_size_unit: unit });
      if (error) throw error;
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: packKeys.list(listId) });
      void qc.invalidateQueries({ queryKey: ["pack-review"] });
    },
  });
}
