/**
 * Prístup k Prehľadom. Všetky čísla počíta databáza (funkcie analytics_*), aby boli
 * na každej obrazovke rovnaké. Tu ich len načítame a typovo opíšeme.
 */
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { Row } from "@/lib/database.types";
import type { Period } from "./period";

export type Basis = "kg" | "l" | "ks";
export type Product = Row<"products">;

export type Overview = {
  total: number;
  receipts: number;
  days: number;
  items: number;
  discounts: number;
  deposits: number;
  prev_total: number;
  prev_receipts: number;
  offset_days: number | null;
  /** Posledný deň minulého obdobia, s ktorým sa porovnáva (pri prebiehajúcom období "k rovnakému dňu"). */
  prev_cut: string;
  prev_to_date: number | null;
  daily: { d: string; a: number }[];
  prev_daily: { d: string; a: number }[];
  categories: { id: string; amount: number; items: number; prev_amount: number }[];
  stores: { key: string; name: string; amount: number; receipts: number; prev_amount: number; last_date: string | null }[];
  months: { month: string; amount: number }[];
  price_changes: {
    product_id: string;
    name: string;
    basis: Basis;
    /** Obvyklá cena v tomto obchode (stredná hodnota predchádzajúcich nákupov). */
    old_price: number;
    new_price: number;
    change: number;
    /** CHANGE = trvalá zmena ceny, PROMO = jednorazová akcia. */
    kind: "CHANGE" | "PROMO";
    store_name: string;
    purchased_on: string;
  }[];
  restock: {
    product_id: string;
    name: string;
    category_id: string;
    last_date: string;
    interval_days: number;
    days_since: number;
    last_price: number;
    last_store: string;
  }[];
  budgets: { category_id: string | null; amount: number; spent: number }[];
  pending_review: number;
  suspect_dates: number;
  uncategorized: number;
  unnormalized: number;
};

export type CategoryDetail = {
  amount: number;
  prev_amount: number;
  months: { month: string; amount: number }[];
  products: { product_id: string | null; name: string | null; amount: number; count: number }[];
  /** Druhy (Pivo, Kuracie prsia…) – rôzne značky a balenia spolu. */
  kinds: KindRow[];
  stores: { key: string; name: string; amount: number; count: number }[];
  items: {
    item_id: string;
    receipt_id: string;
    product_id: string | null;
    date: string;
    store: string;
    name: string;
    line_total: number;
    discount: number;
  }[];
  receipts: { receipt_id: string; date: string; store: string; amount: number; total: number; origin?: string }[];
  prev_cut: string;
  /** Natankované litre a priemerná cena za liter (palivo). */
  liters: number | null;
  per_liter: number | null;
};

export type KindRow = {
  key: string;
  name: string;
  amount: number;
  count: number;
  /** Počet rôznych výrobkov (značka + balenie). */
  products: number;
  brands: string[];
  /** Najčastejšia jednotka druhu; množstvo a priemer sú v nej. */
  basis: Basis | null;
  units: number | null;
  avg_unit: number | null;
};

export type KindDetail = {
  name: string;
  category_id: string;
  basis: Basis;
  amount: number;
  count: number;
  prev_amount: number;
  prev_cut: string;
  units: number | null;
  avg_unit: number | null;
  min_unit: { price: number; store: string; date: string } | null;
  max_unit: { price: number; store: string; date: string } | null;
  months: { month: string; amount: number }[];
  products: {
    product_id: string;
    name: string;
    brand: string | null;
    size_value: number | null;
    size_unit: "g" | "ml" | "ks" | null;
    count: number;
    amount: number;
    basis: Basis;
    units: number | null;
    avg_unit: number | null;
    pieces: number | null;
    last_store: string;
    last_date: string;
  }[];
  stores: { key: string; name: string; count: number; amount: number; avg_unit: number | null }[];
  purchases: {
    item_id: string;
    receipt_id: string;
    product_id: string;
    date: string;
    store: string;
    name: string;
    brand: string | null;
    size_value: number | null;
    size_unit: "g" | "ml" | "ks" | null;
    quantity: number;
    line_total: number;
    discount: number;
    paid_unit: number | null;
    basis: Basis;
  }[];
};

export type StoreDetail = {
  name: string;
  amount: number;
  receipts: number;
  prev_amount: number;
  prev_receipts: number;
  months: { month: string; amount: number }[];
  weekdays: number[];
  categories: { id: string; amount: number }[];
  products: { product_id: string | null; name: string | null; count: number; amount: number }[];
  receipt_list: { receipt_id: string; date: string; time: string | null; amount: number; status: string }[];
};

export type ProductSummary = {
  id: string;
  name: string;
  brand: string | null;
  size_value: number | null;
  size_unit: "g" | "ml" | "ks" | null;
  category_id: string;
  purchases: number;
  spent: number;
  last_date: string;
  last_price: number;
  last_store: string;
  unit_price: number | null;
  basis: Basis;
  change: number | null;
  price_kind: "CHANGE" | "PROMO" | null;
  usual_price: number | null;
};

export type ProductDetail = {
  product: Product;
  aliases: string[];
  purchases: {
    item_id: string;
    receipt_id: string;
    date: string;
    store: string;
    store_key: string;
    quantity: number;
    line_total: number;
    discount: number;
    shelf_unit: number | null;
    paid_unit: number | null;
    basis: Basis;
  }[];
  stores: {
    key: string;
    name: string;
    count: number;
    avg_unit: number;
    min_paid: number;
    last_unit: number;
    last_date: string;
  }[];
  interval_days: number | null;
  spent_year: number;
  count_year: number;
};

export type PriceHint = {
  item_id: string;
  product_id: string;
  name: string;
  last_price: number;
  last_store: string;
  last_date: string;
  cheapest_store: string;
  cheapest_unit: number;
  last_unit: number;
  basis: Basis;
};

/** Čísla z databázy môžu prísť ako text (numeric) – prevedieme ich na čísla. */
function numbers<T>(value: unknown): T {
  return JSON.parse(JSON.stringify(value), (_k, v) => (typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v)) as T;
}

export const analyticsKeys = {
  all: ["analytics"] as const,
  overview: (hid: string, p: Period) => ["analytics", "overview", hid, p.from, p.to, p.scope] as const,
  category: (hid: string, id: string, p: Period) => ["analytics", "category", hid, id, p.from, p.to] as const,
  store: (hid: string, key: string, p: Period) => ["analytics", "store", hid, key, p.from, p.to] as const,
  kind: (hid: string, key: string, p: Period) => ["analytics", "kind", hid, key, p.from, p.to] as const,
  products: (hid: string) => ["analytics", "products", hid] as const,
  product: (id: string) => ["analytics", "product", id] as const,
  hints: (listId: string) => ["analytics", "hints", listId] as const,
};

export function useOverview(householdId: string, p: Period) {
  return useQuery({
    queryKey: analyticsKeys.overview(householdId, p),
    placeholderData: (prev) => prev,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("analytics_overview", {
        p_household_id: householdId,
        p_from: p.from,
        p_to: p.to,
        p_prev_from: p.prevFrom,
        p_prev_to: p.prevTo,
        p_scope: p.scope,
      });
      if (error) throw error;
      return numbers<Overview>(data);
    },
  });
}

export function useCategoryDetail(householdId: string, categoryId: string, p: Period) {
  return useQuery({
    queryKey: analyticsKeys.category(householdId, categoryId, p),
    placeholderData: (prev) => prev,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("analytics_category", {
        p_household_id: householdId,
        p_category_id: categoryId,
        p_from: p.from,
        p_to: p.to,
        p_prev_from: p.prevFrom,
        p_prev_to: p.prevTo,
      });
      if (error) throw error;
      return numbers<CategoryDetail>(data);
    },
  });
}

/** Detail druhu; kľúč môže byť aj názov druhu (databáza ho porovná bez diakritiky). */
export function useKindDetail(householdId: string, kindKey: string, p: Period) {
  return useQuery({
    queryKey: analyticsKeys.kind(householdId, kindKey, p),
    placeholderData: (prev) => prev,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("analytics_kind", {
        p_household_id: householdId,
        p_kind_key: kindKey,
        p_from: p.from,
        p_to: p.to,
        p_prev_from: p.prevFrom,
        p_prev_to: p.prevTo,
      });
      if (error) throw error;
      return numbers<KindDetail>(data);
    },
  });
}

export function useStoreDetail(householdId: string, storeKey: string, p: Period) {
  return useQuery({
    queryKey: analyticsKeys.store(householdId, storeKey, p),
    placeholderData: (prev) => prev,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("analytics_store", {
        p_household_id: householdId,
        p_store_key: storeKey,
        p_from: p.from,
        p_to: p.to,
        p_prev_from: p.prevFrom,
        p_prev_to: p.prevTo,
      });
      if (error) throw error;
      return numbers<StoreDetail>(data);
    },
  });
}

export function useProducts(householdId: string) {
  return useQuery({
    queryKey: analyticsKeys.products(householdId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("analytics_products", { p_household_id: householdId });
      if (error) throw error;
      return numbers<ProductSummary[]>(data);
    },
  });
}

export function useProduct(productId: string | undefined) {
  return useQuery({
    queryKey: analyticsKeys.product(productId ?? "none"),
    enabled: !!productId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("analytics_product", { p_product_id: productId! });
      if (error) throw error;
      return numbers<ProductDetail>(data);
    },
  });
}

export function useListPriceHints(listId: string | undefined) {
  return useQuery({
    queryKey: analyticsKeys.hints(listId ?? "none"),
    enabled: !!listId,
    staleTime: 5 * 60_000,
    // Bez nasadenej analytiky (alebo pri chybe) zoznam funguje ďalej, len bez cien.
    retry: false,
    queryFn: async (): Promise<Map<string, PriceHint>> => {
      const { data, error } = await supabase.rpc("list_price_hints", { p_list_id: listId! });
      if (error) throw error;
      return new Map(numbers<PriceHint[]>(data).map((h) => [h.item_id, h]));
    },
  });
}

const invalidateAll = (qc: ReturnType<typeof useQueryClient>) => {
  qc.invalidateQueries({ queryKey: analyticsKeys.all });
  qc.invalidateQueries({ queryKey: ["price"] });
  qc.invalidateQueries({ queryKey: ["receipt"] });
};

export type ProductPatch = {
  name: string;
  brand: string | null;
  sizeValue: number | null;
  sizeUnit: "g" | "ml" | "ks" | null;
  categoryId: string;
};

export function useUpdateProduct(productId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: ProductPatch) => {
      const { error } = await supabase.rpc("update_product", {
        p_product_id: productId,
        p_name: patch.name,
        p_brand: patch.brand,
        p_size_value: patch.sizeValue,
        p_size_unit: patch.sizeUnit,
        p_category_id: patch.categoryId,
      });
      if (error) throw error;
    },
    onSettled: () => invalidateAll(qc),
  });
}

/** Človek zmení druh produktu (prázdny = podľa názvu). */
export function useSetProductKind(productId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (kind: string | null) => {
      const { error } = await supabase.rpc("set_product_kind", { p_product_id: productId, p_kind: kind ?? "" });
      if (error) throw error;
    },
    onSettled: () => invalidateAll(qc),
  });
}

export function useMergeProducts() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ target, sources }: { target: string; sources: string[] }) => {
      const { data, error } = await supabase.rpc("merge_products", { p_target: target, p_sources: sources });
      if (error) throw error;
      return data;
    },
    onSettled: () => invalidateAll(qc),
  });
}

export function useSetBudget(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (budgets: { categoryId: string | null; amount: number | null }[]) => {
      for (const b of budgets) {
        const { error } = await supabase.rpc("set_budget", {
          p_household_id: householdId,
          p_category_id: b.categoryId,
          p_amount: b.amount,
        });
        if (error) throw error;
      }
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: analyticsKeys.all });
      qc.invalidateQueries({ queryKey: ["budget", householdId] }); // suma vo Viac
    },
  });
}

// ------------------------------------------------------------------ zjednotenie produktov
export type NormalizeState = { running: boolean; remaining: number | null; error: unknown };

/**
 * Keď sú v domácnosti nezjednotené produkty (nové bločky), spustí ich zjednotenie na serveri
 * po dávkach. Beží raz za otvorenie aplikácie; pri chybe sa dá zopakovať.
 */
export function useProductNormalization(householdId: string, pending: number | undefined) {
  const qc = useQueryClient();
  const [state, setState] = useState<NormalizeState>({ running: false, remaining: null, error: null });
  const started = useRef(false);

  async function run() {
    started.current = true;
    setState({ running: true, remaining: pending ?? null, error: null });
    try {
      let failures = 0;
      for (let round = 0; round < 80; round++) {
        const { data, error } = await supabase.functions.invoke("normalize-products", { body: { household_id: householdId } });
        if (error && failures < 2) {
          // Dočasný výpadok alebo preťaženie: chvíľu počkáme a skúsime tú istú dávku znova.
          failures++;
          await new Promise((r) => setTimeout(r, 3000));
          continue;
        }
        failures = 0;
        if (error) {
          let detail = "";
          try {
            detail = JSON.stringify(await (error as { context?: Response }).context?.json());
          } catch {
            /* bez detailu */
          }
          throw new Error(detail.includes("GEMINI_402") ? "GEMINI_402" : "NORMALIZE_FAILED");
        }
        const res = data as { processed: number; remaining: number };
        setState({ running: true, remaining: res.remaining, error: null });
        qc.invalidateQueries({ queryKey: analyticsKeys.all });
        if (res.remaining === 0 || res.processed === 0) break;
      }
      setState({ running: false, remaining: 0, error: null });
    } catch (error) {
      setState({ running: false, remaining: null, error });
    } finally {
      qc.invalidateQueries({ queryKey: analyticsKeys.all });
    }
  }

  useEffect(() => {
    if (!started.current && pending && pending > 0) void run();
  }, [pending]); // eslint-disable-line react-hooks/exhaustive-deps

  return { ...state, retry: run };
}

// ------------------------------------------------------------------ model cien (Výdavky 2.0)
export type PriceStore = {
  key: string;
  name: string;
  /** Cena za jednotku druhu (kg / l / ks) najlacnejšieho výrobku v obchode. */
  unit: number;
  /** Cena balenia (pri váženom za kg / l). */
  price: number;
  product_id: string;
  product: string;
  brand: string | null;
  size_value: number | null;
  size_unit: "g" | "ml" | "ks" | null;
  date: string;
  promo: boolean;
  /** Cena nie je staršia ako 45 dní. */
  fresh: boolean;
  buys: number;
};
export type PriceKind = {
  key: string;
  name: string;
  category_id: string;
  basis: Basis;
  count: number;
  spent: number;
  sized_count: number | null;
  qty: number | null;
  paid: number | null;
  /** Priemerne platíš: peniaze ÷ množstvo za 90 dní. */
  avg_unit: number | null;
  /** Rovnaký výrobok v rovnakom obchode: posledných 45 dní oproti 45 predtým. */
  trend: number | null;
  /** Nákupy bez veľkosti balenia (nie sú v cene za jednotku). */
  unknown: number;
  stores: PriceStore[];
  products: {
    product_id: string;
    name: string;
    brand: string | null;
    size_value: number | null;
    size_unit: "g" | "ml" | "ks" | null;
    price: number;
    unit: number | null;
    store_key: string;
    store_name: string;
    date: string;
    promo: boolean;
    buys: number;
    stores: string[];
    size_missing: boolean;
  }[];
  save: { store_key: string; store: string; amount: number; monthly_qty: number } | null;
  series: { store_key: string; store: string; d: string; v: number; promo: boolean }[];
  purchases: {
    item_id: string;
    receipt_id: string;
    product_id: string;
    date: string;
    store_key: string;
    store: string;
    name: string;
    brand: string | null;
    size_value: number | null;
    size_unit: "g" | "ml" | "ks" | null;
    packs: number | null;
    basis: Basis;
    units: number;
    line_total: number;
    promo: boolean;
    unit: number | null;
  }[];
};
export type PriceProduct = {
  basis: Basis | null;
  weighed: boolean | null;
  count: number;
  now: { price: number; store_key: string; store: string; date: string; promo: boolean; unit: number | null } | null;
  avg: number | null;
  avg_count: number;
  min: { price: number; store: string; date: string; promo: boolean } | null;
  change: { pct: number; since: string | null } | null;
  stores: { key: string; name: string; price: number; date: string; promo: boolean; min: number; buys: number; fresh: boolean }[];
  series: { store_key: string; store: string; d: string; v: number; promo: boolean }[];
  purchases: { item_id: string; receipt_id: string; date: string; store_key: string; store: string; packs: number | null; basis: Basis; units: number; price: number; line_total: number; promo: boolean }[];
};
export type PriceStoreRow = {
  kind_key: string;
  name: string;
  category_id: string;
  basis: Basis;
  unit: number;
  promo: boolean;
  date: string;
  best_key: string | null;
  best_store: string | null;
  best_unit: number | null;
  /** V koľkých obchodoch sa druh kupoval (3 mesiace). */
  stores: number;
};
export type MissingSize = {
  product_id: string;
  name: string;
  brand: string | null;
  kind: string;
  category_id: string;
  basis: "kg" | "l";
  buys: number;
  price: number;
  stores: string[];
  sizes: number[] | null;
  /** Surovina z receptov (v „Chýba veľkosť“ ide prvá). */
  recipe?: boolean;
};

/** Odpoveď z obchodu „koľko je v balení“ v Spresniť výrobky (pack_review). */
export type PackReviewAnswer = {
  id: string;
  name: string;
  value: number;
  unit: "g" | "ml" | "ks";
  state: "pending" | "applied" | "conflict" | "unmatched";
  prev_value: number | null;
  prev_unit: "g" | "ml" | "ks" | null;
  at: string;
  list_id: string;
  list_name: string;
  product: { id: string; name: string; brand: string | null; kind: string | null; category_id: string; size_value: number | null; size_unit: "g" | "ml" | "ks" | null } | null;
  /** Riadok bločka, ku ktorému sa odpoveď priradila. */
  raw: string | null;
  /** Pri nenájdenom riadku riadky bločka na výber. */
  lines: { id: string; raw: string; price: number }[] | null;
};
export type PackReview = { answers: PackReviewAnswer[]; coverage: { known: number; total: number } };
export type Daily = { first: string | null; days: { d: string; a: number }[] };

export const priceKeys = {
  all: ["price"] as const,
  kind: (hid: string, key: string) => ["price", "kind", hid, key] as const,
  product: (id: string) => ["price", "product", id] as const,
  store: (hid: string, key: string) => ["price", "store", hid, key] as const,
  sizes: (hid: string) => ["price", "sizes", hid] as const,
  daily: (hid: string, from: string, to: string, cat: string | null, store: string | null) => ["analytics", "daily", hid, from, to, cat, store] as const,
};

export function usePriceKind(householdId: string, kindKey: string) {
  return useQuery({
    queryKey: priceKeys.kind(householdId, kindKey),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("analytics_price_kind", { p_household_id: householdId, p_kind_key: kindKey });
      if (error) throw error;
      return numbers<PriceKind>(data);
    },
  });
}

export function usePriceProduct(productId: string | undefined) {
  return useQuery({
    queryKey: priceKeys.product(productId ?? "none"),
    enabled: !!productId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("analytics_price_product", { p_product_id: productId! });
      if (error) throw error;
      return numbers<PriceProduct>(data);
    },
  });
}

export function usePriceStore(householdId: string, storeKey: string, enabled = true) {
  return useQuery({
    queryKey: priceKeys.store(householdId, storeKey),
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("analytics_price_store", { p_household_id: householdId, p_store_key: storeKey });
      if (error) throw error;
      return numbers<PriceStoreRow[]>(data);
    },
  });
}

export function useMissingSizes(householdId: string) {
  return useQuery({
    queryKey: priceKeys.sizes(householdId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("analytics_missing_sizes", { p_household_id: householdId });
      if (error) throw error;
      return numbers<MissingSize[]>(data);
    },
  });
}

/** Jeden nákup v prehľade presnosti odhadu (estimate_accuracy, sumy v €, err = (odhad − skutočnosť) / skutočnosť). */
export type AccuracyTrip = {
  list_id: string;
  name: string;
  date: string | null;
  store: string | null;
  total: number;
  lo: number | null;
  hi: number | null;
  priced: number;
  items: number;
  matched: number;
  est: number;
  act: number;
  missing: number;
  receipt: number | null;
  off_list: number;
  err: number | null;
};

/** Presnosť odhadu: posledných 20 nákupov s uloženým odhadom a bločkom. Kľúč invaliduje aj uloženie odhadu. */
export function useEstimateAccuracy(householdId: string) {
  return useQuery({
    queryKey: ["estimate-accuracy", householdId] as const,
    staleTime: 10 * 60_000,
    queryFn: async (): Promise<AccuracyTrip[]> => {
      const { data, error } = await supabase.rpc("estimate_accuracy", { p_household_id: householdId });
      if (error) throw error;
      return (data ?? []) as unknown as AccuracyTrip[];
    },
  });
}

/** Denné súčty pre časovú os a priebeh mesiaca (bez filtra = ako veľká suma prehľadu). */
export function useDaily(householdId: string, from: string, to: string, categoryId: string | null = null, storeKey: string | null = null) {
  return useQuery({
    queryKey: priceKeys.daily(householdId, from, to, categoryId, storeKey),
    placeholderData: (prev) => prev,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("analytics_daily", {
        p_household_id: householdId,
        p_from: from,
        p_to: to,
        p_category_id: categoryId,
        p_store_key: storeKey,
      });
      if (error) throw error;
      return numbers<Daily>(data);
    },
  });
}

export function useSetProductSize() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ productId, value, unit }: { productId: string; value: number; unit: "g" | "ml" | "ks" }) => {
      const { error } = await supabase.rpc("set_product_size", { p_product_id: productId, p_size_value: value, p_size_unit: unit });
      if (error) throw error;
    },
    onSettled: () => {
      invalidateAll(qc);
      qc.invalidateQueries({ queryKey: ["pack-review"] });
      qc.invalidateQueries({ queryKey: priceKeys.all });
      qc.invalidateQueries({ queryKey: ["item-catalog"] });
    },
  });
}

/**
 * Spresniť výrobky: odpovede z obchodu (na kontrolu, nenájdené, čakajúce, zapísané) a koľko nákupov má známe balenie.
 * Databáza pri načítaní zapíše odpovede, ku ktorým medzitým prišiel bloček.
 */
export function usePackReview(householdId: string) {
  return useQuery({
    queryKey: ["pack-review", householdId] as const,
    queryFn: async (): Promise<PackReview> => {
      const { data, error } = await supabase.rpc("pack_review", { p_household_id: householdId });
      if (error) throw error;
      const r = (data ?? { answers: [], coverage: { known: 0, total: 0 } }) as unknown as PackReview;
      return {
        coverage: { known: Number(r.coverage?.known ?? 0), total: Number(r.coverage?.total ?? 0) },
        answers: (r.answers ?? []).map((a) => ({
          ...a,
          value: Number(a.value),
          prev_value: a.prev_value == null ? null : Number(a.prev_value),
          product: a.product ? { ...a.product, size_value: a.product.size_value == null ? null : Number(a.product.size_value) } : null,
          lines: a.lines ? a.lines.map((l) => ({ ...l, price: Number(l.price) })) : null,
        })),
      };
    },
  });
}

/** Rozhodnutie o odpovedi z obchodu: apply (platí veľkosť z obchodu / vybraný riadok bločka) alebo dismiss. */
export function useResolvePack() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, action, lineId }: { id: string; action: "apply" | "dismiss"; lineId?: string }) => {
      const { error } = await supabase.rpc("resolve_pack_answer", { p_answer_id: id, p_action: action, ...(lineId ? { p_line_id: lineId } : {}) });
      if (error) throw error;
    },
    onSettled: () => {
      invalidateAll(qc);
      qc.invalidateQueries({ queryKey: ["pack-review"] });
      qc.invalidateQueries({ queryKey: priceKeys.all });
      qc.invalidateQueries({ queryKey: ["item-catalog"] });
    },
  });
}
