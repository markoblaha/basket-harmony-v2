/**
 * Prístup k dátam receptov. Katalóg je v aplikácii (catalog.ts), vlastné recepty, obľúbené
 * a čakajúce/uvarené recepty sú v databáze. Pravidlá (suroviny do zoznamu, žiadosti počas
 * nákupu, uvarenie) robia SQL funkcie plan_recipes / cook_recipe / set_recipe_plan_status.
 * Čítanie receptu z fotky/odkazu/textu, návrh receptu a otázky pri varení robí edge funkcia recipe-ai (Gemini).
 */
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getLocale } from "@/i18n";
import { supabase } from "@/lib/supabase";
import { errorCode } from "@/lib/errors";
import { currentHouseholdId } from "@/features/household/current";
import type { Json } from "@/lib/database.types";
import { injectBookPics } from "./kniha";
import { FOODS } from "./foods";
import { pageTimeText, type Need } from "./logic";
import { pageBounds } from "./filter";
import { CATEGORY_IDS, TAXONOMY } from "./catalog";
import type { BookCheck, Ingredient, Meat, QA, Recipe, RecipeCategory, Step } from "./types";
import { bigGet, bigSet } from "@/lib/bigCache";

export const recipeKeys = {
  mine: (h: string) => ["recipes", h] as const,
  favs: (h: string) => ["recipe-favs", h] as const,
  plans: (h: string) => ["recipe-plans", h] as const,
};

type RecipeRow = {
  id: string;
  name: string;
  category: string;
  meat: string;
  minutes: number;
  difficulty: number;
  portions: number;
  icon: string | null;
  tags: string[];
  source: string | null;
  source_url: string | null;
  ingredients: Json;
  steps: Json;
  qa: Json;
  ai: boolean;
};

/** Kategória z rozpísaného receptu; stará („hlavne“ z uloženého konceptu) sa preloží podľa druhu mäsa. */
const knownCategory = (cat: string, meat: string) =>
  (CATEGORY_IDS as string[]).includes(cat) ? cat : meat === "kuracie" ? "hydina" : meat === "ryby" ? "ryby" : meat === "bez" ? "bezmasa" : "maso";

const HUES: Record<string, number> = Object.fromEntries(TAXONOMY.map((c) => [c.id, c.hue]));
const ICONS: Record<string, string> = Object.fromEntries(TAXONOMY.map((c) => [c.id, c.icon]));

function fromRow(r: RecipeRow): Recipe {
  return {
    id: r.id,
    name: r.name,
    category: r.category as RecipeCategory,
    meat: r.meat as Meat,
    minutes: r.minutes,
    difficulty: Math.min(3, Math.max(1, r.difficulty)) as 1 | 2 | 3,
    portions: r.portions,
    hue: HUES[r.category] ?? 30,
    icon: r.icon || ICONS[r.category] || "CookingPot",
    tags: r.tags ?? [],
    source: r.source ?? "",
    sourceUrl: r.source_url,
    ingredients: (Array.isArray(r.ingredients) ? r.ingredients : []) as unknown as Ingredient[],
    steps: (Array.isArray(r.steps) ? r.steps : []) as unknown as Step[],
    qa: (Array.isArray(r.qa) ? r.qa : []) as unknown as QA[],
    mine: true,
    ai: r.ai,
  };
}

/** Vlastné recepty domácnosti (najnovšie prvé). */
export function useMyRecipes(householdId: string) {
  return useQuery({
    queryKey: recipeKeys.mine(householdId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("recipes")
        .select("id, name, category, meat, minutes, difficulty, portions, icon, tags, source, source_url, ingredients, steps, qa, ai")
        .eq("household_id", householdId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data as RecipeRow[]).map(fromRow);
    },
  });
}

/**
 * Kniha receptov z databázy (tabuľky book_*; číta len schválené a zverejnené recepty). Recepty sa do nej dostanú výrobnou
 * linkou (tools/kniha), nie z kódu aplikácie. Obrázky: image_path (neskôr Gemini), kým nie sú, obrázok šarže.
 */
/** Údaje zo stránky zdroja uložené pri preberaní receptu: čas („< 90 min“, „60 min“) a náročnosť 1–3. */
function pageOf(v: unknown): { time?: string; difficulty?: 1 | 2 | 3 } {
  const p = (v as { page?: { time?: string | null; difficulty?: number | null } } | null)?.page;
  const d = p?.difficulty;
  return { time: p?.time ?? undefined, difficulty: d === 1 || d === 2 || d === 3 ? d : undefined };
}

const PAGE = 1000;
/**
 * Stĺpce knihy, ktoré appka naozaj používa. Z kontrolných údajov linky (verification, ~0,9 MB) len čas a náročnosť
 * zo stránky – celé by sa sťahovali pri každom štarte zbytočne (pomalé načítanie na telefóne).
 */
const BOOK_COLS =
  "id, name, category, subcategory, meat, minutes, active_minutes, difficulty, portions, portions_guess, scale, yield_text, cuisine, tags, tools, store, wait, batch, ingredients, steps, image_path, image_count, image_status, check_data, page:verification->page";
/** Prečíta všetky riadky dotazu po stránkach (Supabase vráti najviac 1000 riadkov naraz). */
async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<{ data: T[] }> {
  const data: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const r = await page(from, from + PAGE - 1);
    if (r.error) throw r.error;
    data.push(...(r.data ?? []));
    if (!r.data || r.data.length < PAGE) return { data };
  }
}

/** Odtlačok knihy: počet receptov, posledná zmena a počet zdrojov – dve malé otázky namiesto ~4 MB. */
async function bookFingerprint(): Promise<string | null> {
  const [r, s] = await Promise.all([
    supabase.from("book_recipes").select("updated_at", { count: "exact" }).order("updated_at", { ascending: false }).limit(1),
    supabase.from("book_sources").select("recipe_id", { count: "exact", head: true }),
  ]);
  if (r.error || s.error) return null;
  return `${r.count}|${r.data?.[0]?.updated_at ?? ""}|${s.count}`;
}

/** Kľúč uloženej knihy – pri zmene stĺpcov (BOOK_COLS) zvýšiť verziu, aby sa nepoužila stará podoba. */
const BOOK_CACHE = "book-v1";

/**
 * Kniha z databázy, uložená aj v zariadení. Pri štarte sa porovná odtlačok; keď sa kniha nezmenila, použije sa
 * uložená kópia (rýchly štart, bez sťahovania). Supabase vráti najviac 1000 riadkov naraz – číta sa po stránkach.
 */
/** Odtlačok knihy, ktorú appka práve drží v pamäti – pri obnovení (návrat do appky) bez zmeny sa nič nespracúva. */
let heldFp: string | null = null;
async function loadBook() {
  type Saved = { fp: string; rec: Awaited<ReturnType<typeof fetchRec>>["data"]; src: Awaited<ReturnType<typeof fetchSrc>>["data"] };
  const fpP = bookFingerprint().catch(() => null);
  if (heldFp) {
    const fp = await fpP;
    if (fp && fp === heldFp) return { same: true as const, fp };
  }
  const [fp, saved] = await Promise.all([fpP, bigGet<Saved>(BOOK_CACHE)]);
  if (fp && saved?.fp === fp && Array.isArray(saved.rec) && Array.isArray(saved.src)) return { same: false as const, fp, rec: { data: saved.rec }, src: { data: saved.src } };
  const [rec, src] = await Promise.all([fetchRec(), fetchSrc()]);
  if (fp) void bigSet(BOOK_CACHE, { fp, rec: rec.data, src: src.data } satisfies Saved);
  return { same: false as const, fp, rec, src };
}
const fetchRec = () =>
  allRows((a, b) => supabase.from("book_recipes").select(BOOK_COLS).order("batch", { ascending: true }).order("name", { ascending: true }).order("id", { ascending: true }).range(a, b));
const fetchSrc = () => allRows((a, b) => supabase.from("book_sources").select("*").order("recipe_id", { ascending: true }).order("k", { ascending: true }).range(a, b));

export function useBookRecipes(enabled = true) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: ["book-recipes"],
    enabled,
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      let loaded = await loadBook();
      if (loaded.same) {
        // Kniha sa od posledného načítania nezmenila – ostáva tá istá (žiadne spracovanie ani prepočet cien).
        const held = qc.getQueryData<Recipe[]>(["book-recipes"]);
        if (held) return held;
        heldFp = null;
        loaded = await loadBook();
      }
      if (loaded.same) throw new Error("book_reload");
      const { rec, src } = loaded;
      const by = new Map<string, typeof src.data>();
      for (const s of src.data) by.set(s.recipe_id, [...(by.get(s.recipe_id) ?? []), s]);
      const list = rec.data.map((r): Recipe => {
        const sources = (by.get(r.id) ?? []).sort((a, b) => a.k.length - b.k.length || a.k.localeCompare(b.k));
        const check = r.check_data ? ({ ...(r.check_data as unknown as BookCheck), changes: [] } as BookCheck) : undefined;
        return {
          id: r.id,
          name: r.name,
          category: r.category as RecipeCategory,
          meat: r.meat as Meat,
          minutes: r.minutes,
          difficulty: r.difficulty as 1 | 2 | 3,
          portions: r.portions,
          hue: 30,
          icon: "",
          tags: r.tags,
          source: "",
          ingredients: r.ingredients as unknown as Ingredient[],
          steps: r.steps as unknown as Step[],
          sub: r.subcategory ?? undefined,
          book: {
            photos: r.image_path ? Math.max(1, r.image_count ?? 1) : 0,
            photoBase: r.image_path ? r.image_path.replace(/-1\.webp$/, "") : undefined,
            srcPhoto: r.image_status === "source" || undefined,
            batch: r.image_status === "batch_label" ? (r.batch ?? undefined) : undefined,
            // Čas práce len ak ho uvádza zdroj (inak by bol odhad – recept musí byť presne podľa stránky).
            active: r.active_minutes ?? undefined,
            // Čas a náročnosť presne tak, ako ich ukazuje stránka zdroja (verification.page); bez nich sa neukážu.
            pageTime: pageTimeText(pageOf({ page: r.page }).time),
            pageMax: pageBounds(pageOf({ page: r.page }).time).max,
            pageMin: pageBounds(pageOf({ page: r.page }).time).min,
            pageDiff: pageOf({ page: r.page }).difficulty,
            wait: r.wait ?? undefined,
            scale: (r.scale ?? undefined) as "free" | "piece" | "whole" | undefined,
            portionsGuess: r.portions_guess || undefined,
            yield: r.yield_text ?? undefined,
            cuisine: r.cuisine ?? "",
            tools: r.tools,
            store: r.store ?? "",
            sources: sources.map((s) => ({ k: s.k, site: s.site, name: s.name, url: s.url, ...(s.rating ? { rating: Number(s.rating) } : {}), ...(s.votes ? { votes: s.votes } : {}) })),
            check,
          },
        };
      });
      injectBookPics(rec.data.map((r) => ({ id: r.id, path: r.image_path, n: r.image_path ? Math.max(1, r.image_count ?? 1) : 0 })));
      heldFp = loaded.fp ?? null;
      return list;
    },
  });
}

/** Všetky recepty (vlastné + kniha) a vyhľadanie podľa id. */
export function useRecipes(householdId: string, opts?: { defer?: boolean }) {
  const mine = useMyRecipes(householdId);
  // defer: kniha sa načíta až vo voľnom čase po vykreslení (úvodná obrazovka ju potrebuje len na čas receptu).
  const [later, setLater] = useState(!opts?.defer);
  useEffect(() => {
    if (later) return;
    const ric = typeof requestIdleCallback === "function";
    const id = ric ? requestIdleCallback(() => setLater(true), { timeout: 2500 }) : window.setTimeout(() => setLater(true), 1200);
    return () => (ric ? cancelIdleCallback(id) : clearTimeout(id));
  }, [later]);
  const book = useBookRecipes(later);
  return useMemo(() => {
    const base = recipeIndex(mine.data, book.data);
    return { ...base, isPending: mine.isPending || book.isPending, error: mine.error ?? book.error };
  }, [mine.data, mine.isPending, mine.error, book.data, book.isPending, book.error]);
}

/*
 * Zoznam receptov a vyhľadanie podľa id – jeden spoločný pre všetky obrazovky, kým sa údaje nezmenia. Na totožnosti
 * `find` stojí pamäť vypočítaných cien (mk.tsx useRecipeFacts): vlastná `find` na každej obrazovke by ju pri každom
 * prechode zahodila a kniha by sa prepočítavala odznova.
 */
let indexMemo: { mine: unknown; book: unknown; val: { mine: Recipe[]; catalog: Recipe[]; all: Recipe[]; find: (id: string) => Recipe | undefined } } | null = null;
function recipeIndex(mineData: Recipe[] | undefined, bookData: Recipe[] | undefined) {
  if (indexMemo && indexMemo.mine === mineData && indexMemo.book === bookData) return indexMemo.val;
  const own = mineData ?? [];
  const catalog = bookData ?? [];
  const all = [...own, ...catalog];
  const byId = new Map(all.map((r) => [r.id, r]));
  const val = { mine: own, catalog, all, find: (id: string) => byId.get(id) };
  indexMemo = { mine: mineData, book: bookData, val };
  return val;
}

export type RecipeDraft = Omit<Recipe, "id" | "hue" | "mine">;

/** Uloží recept (po kontrole importu alebo návrhu AI). Neisté miesta sa neukladajú. */
export function useSaveRecipe(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (d: RecipeDraft) => {
      const clean = <T extends { uncertain?: unknown }>(x: T) => {
        const { uncertain: _u, ...rest } = x;
        return rest;
      };
      const { data, error } = await supabase
        .from("recipes")
        .insert({
          household_id: householdId,
          name: d.name.trim().slice(0, 120),
          category: knownCategory(d.category, d.meat),
          meat: d.meat,
          minutes: d.minutes,
          difficulty: d.difficulty,
          portions: d.portions,
          icon: d.icon,
          tags: d.tags,
          source: d.source?.slice(0, 200) || null,
          source_url: d.sourceUrl?.slice(0, 2000) || null,
          ingredients: d.ingredients.map(clean) as unknown as Json,
          steps: d.steps.map(clean) as unknown as Json,
          qa: (d.qa ?? []) as unknown as Json,
          ai: !!d.ai,
        })
        .select("id")
        .single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: recipeKeys.mine(householdId) }),
  });
}

export function useDeleteRecipe(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("recipes").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: recipeKeys.mine(householdId) }),
  });
}

/* ------------------------------------------------------------------ obľúbené */
export function useFavorites(householdId: string) {
  return useQuery({
    queryKey: recipeKeys.favs(householdId),
    queryFn: async () => {
      const { data, error } = await supabase.from("recipe_favorites").select("recipe_key").eq("household_id", householdId);
      if (error) throw error;
      return new Set(data.map((x) => x.recipe_key));
    },
  });
}

export function useToggleFavorite(householdId: string) {
  const qc = useQueryClient();
  const key = recipeKeys.favs(householdId);
  return useMutation({
    mutationFn: async ({ id, on }: { id: string; on: boolean }) => {
      const res = on
        ? await supabase.from("recipe_favorites").insert({ household_id: householdId, recipe_key: id })
        : await supabase.from("recipe_favorites").delete().eq("household_id", householdId).eq("recipe_key", id);
      if (res.error && res.error.code !== "23505") throw res.error;
    },
    onMutate: async ({ id, on }) => {
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<Set<string>>(key);
      const next = new Set(before ?? []);
      if (on) next.add(id);
      else next.delete(id);
      qc.setQueryData(key, next);
      return { before };
    },
    onError: (_e, _v, ctx) => qc.setQueryData(key, ctx?.before),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
}

/* ------------------------------------------------------------------ čakajúce a uvarené */
export type RecipePlan = {
  id: string;
  recipe_key: string;
  recipe_name: string;
  portions: number;
  list_id: string | null;
  status: "PENDING" | "COOKED" | "DISMISSED";
  created_at: string;
  cooked_at: string | null;
  cook_seconds: number | null;
  /** Deň v pláne týždňa (RRRR-MM-DD). */
  planned_on: string | null;
  /** Jedlo dňa v pláne (raňajky, obed, večera, niečo malé); null = neurčené. */
  meal?: string | null;
  /** Suroviny označené pri pridaní do zoznamu „mám doma“ (nekupujú sa). */
  home?: { k: string; n: string }[] | null;
  /** Navarené dopredu: plán, z ktorého toto jedlo zostane (nič sa naň nekupuje ani nevarí). */
  leftover_of?: string | null;
};

export function useRecipePlans(householdId: string) {
  return useQuery({
    queryKey: recipeKeys.plans(householdId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("recipe_plans")
        .select("id, recipe_key, recipe_name, portions, list_id, status, created_at, cooked_at, cook_seconds, planned_on, home, meal, leftover_of")
        .eq("household_id", householdId)
        .neq("status", "DISMISSED")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data as RecipePlan[];
    },
  });
}

/** Položka do zoznamu; s merge_* prepíše riadok, ktorý už v zozname je (zlúčenie surovín viacerých receptov). */
export type PlanItem = {
  name: string; quantity: number; unit: string; category_id: string; note: string;
  /** kľúče receptov, pre ktoré nová položka je (shopping_list_items.recipe_keys) */
  recipes?: string[];
  merge_id?: string; merge_quantity?: number; merge_unit?: string; merge_note?: string;
  /** recepty prepočítaného riadku; merge_expect = kľúče, ktoré appka videla (inak STALE_LIST) */
  merge_keys?: string[] | null; merge_expect?: string[] | null;
  /** čo chce ktorý recept (shopping_list_items.needs): nová položka / prepočítaný riadok */
  needs?: Need[]; merge_needs?: Need[];
};
export type PlanInput = {
  listId: string | null;
  newList: { name: string; planned_for: string | null; note: string } | null;
  items: PlanItem[];
  recipes: {
    key: string; name: string; portions: number; /** deň v pláne týždňa */ day?: string | null;
    /** jedlo dňa (Meal) */ meal?: string | null;
    /** suroviny „mám doma“ (nekúpia sa) – zoznam ich ukáže pod receptom */ home?: { k: string; n: string }[];
    /** deň, na ktorý sa navarí dopredu; null = zrušiť, bez poľa ostáva, ako bolo */ leftover?: string | null;
  }[];
};

/** Suroviny receptov do zoznamu (nového alebo existujúceho) + recepty čakajú na uvarenie. */
export function usePlanRecipes(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: PlanInput) => {
      const { data, error } = await supabase.rpc("plan_recipes", {
        p_household_id: householdId,
        p_list_id: input.listId,
        p_new_list: input.newList as unknown as Json,
        p_items: input.items as unknown as Json,
        p_recipes: input.recipes as unknown as Json,
      });
      if (error) throw error;
      return data as { list_id: string; items: number; requests: number; skipped: number; merged: number };
    },
    // Počká na nové zoznamy – aplikácia hneď otvorí (aj novo vytvorený) zoznam.
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: recipeKeys.plans(householdId) }),
        qc.invalidateQueries({ queryKey: ["lists"] }),
        qc.invalidateQueries({ queryKey: ["items"] }),
        qc.invalidateQueries({ queryKey: ["requests"] }),
        // aj keď Domov ešte nie je otvorený – po návrate z receptu ukáže nový nákup hneď so správnym počtom
        qc.invalidateQueries({ queryKey: ["list-stats"], refetchType: "all" }),
      ]),
    // Zoznam medzitým zmenil niekto iný (STALE_LIST): načítať ho znova, aby ďalší pokus počítal z aktuálneho stavu.
    onError: (e) => (errorCode(e) === "STALE_LIST" ? qc.invalidateQueries({ queryKey: ["items"] }) : undefined),
  });
}

export function useCookRecipe(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { key: string; name: string; portions: number; seconds: number }) => {
      const { error } = await supabase.rpc("cook_recipe", {
        p_household_id: householdId,
        p_recipe_key: v.key,
        p_recipe_name: v.name,
        p_portions: v.portions,
        p_seconds: v.seconds,
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: recipeKeys.plans(householdId) }),
  });
}

/** Po uvarení: zostalo aj na ďalší deň (null = nezostalo). */
export function useLeftover(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { planId: string; day: string | null }) => {
      const { error } = await supabase.rpc("plan_leftover", { p_plan_id: v.planId, p_day: v.day });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: recipeKeys.plans(householdId) }),
  });
}

export function useSetPlanStatus(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id: string; status: "PENDING" | "DISMISSED" }) => {
      const { error } = await supabase.rpc("set_recipe_plan_status", { p_plan_id: v.id, p_status: v.status });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: recipeKeys.plans(householdId) }),
  });
}

/** Položka zmazaná spolu s receptom z plánu – na „Vrátiť“. */
export type RemovedItem = { name: string; quantity: number | null; unit: string | null; note: string | null; category_id: string; recipe_keys?: string[] | null; needs?: unknown };

/** Odstránenie receptu z plánu aj s vybranými (nekúpenými) surovinami v jeho nákupe – jednou akciou v DB. */
export function useRemovePlan(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id: string; itemIds: string[] }) => {
      const { data, error } = await supabase.rpc("remove_recipe_plan", { p_plan_id: v.id, p_item_ids: v.itemIds });
      if (error) throw error;
      return ((data as { removed?: RemovedItem[] } | null)?.removed ?? []) as RemovedItem[];
    },
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: recipeKeys.plans(householdId) }),
        qc.invalidateQueries({ queryKey: ["items"] }),
        qc.invalidateQueries({ queryKey: ["lists"] }),
        qc.invalidateQueries({ queryKey: ["list-stats"] }),
      ]),
  });
}

/**
 * Recept preč zo zoznamu jedným krokom v DB (remove_list_recipe): zmaže jeho nekúpené suroviny (`itemIds`), prepočíta
 * spoločné s inými receptami (`updates` = merge_* ako pri plan_recipes) a recept bez dňa zruší (s dňom ostane v pláne,
 * len bez nákupu; `dismiss` = zrušiť aj s dňom – Odstrániť z plánu).
 */
export function useRemoveListRecipe(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { listId: string; key: string; itemIds: string[]; updates: PlanItem[]; dismiss?: boolean }) => {
      const { data, error } = await supabase.rpc("remove_list_recipe", {
        p_list_id: v.listId,
        p_recipe_key: v.key,
        p_item_ids: v.itemIds,
        p_updates: v.updates as unknown as Json,
        p_dismiss: !!v.dismiss,
      });
      if (error) throw error;
      const d = (data ?? {}) as { removed?: RemovedItem[]; dismissed?: PlanRef[]; detached?: PlanRef[] };
      return { removed: d.removed ?? [], dismissed: d.dismissed ?? [], detached: d.detached ?? [] };
    },
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: recipeKeys.plans(householdId) }),
        qc.invalidateQueries({ queryKey: ["items"] }),
        qc.invalidateQueries({ queryKey: ["lists"] }),
        qc.invalidateQueries({ queryKey: ["list-stats"] }),
      ]),
    onError: (e) => (errorCode(e) === "STALE_LIST" ? qc.invalidateQueries({ queryKey: ["items"] }) : undefined),
  });
}
/** Surovina z receptov odobratá cez „Mám doma“ (set_item_home) – na „Vrátiť“ (unset_item_home). */
export type HomeItem = RemovedItem & { k: string };

/**
 * „Mám doma“ pri surovine z receptov v zozname: jedným krokom v databáze sa odoberie zo zoznamu a pridá do „Doma máte“
 * pri svojich receptoch. undo = Vrátiť (položka späť aj s potrebami receptov, z „Doma máte“ preč).
 */
export function useItemHome(householdId: string, listId: string) {
  const qc = useQueryClient();
  const done = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: recipeKeys.plans(householdId) }),
      qc.invalidateQueries({ queryKey: ["items"] }),
      qc.invalidateQueries({ queryKey: ["list-stats"] }),
    ]);
  return useMutation({
    mutationFn: async (v: { set: string } | { unset: HomeItem }) => {
      if ("set" in v) {
        const { data, error } = await supabase.rpc("set_item_home", { p_item_id: v.set });
        if (error) throw error;
        return data as unknown as HomeItem;
      }
      const { error } = await supabase.rpc("unset_item_home", { p_list_id: listId, p_item: v.unset as unknown as Json });
      if (error) throw error;
      return null;
    },
    onSuccess: done,
  });
}

/** Recept zrušený / odpojený od zoznamu pri odobratí (na „Vrátiť“). */
export type PlanRef = { id: string; recipe_name: string; portions: number; planned_on: string | null; home: { k: string; n: string }[] | null };

/* ------------------------------------------------------------------ Gemini (edge funkcia recipe-ai) */
/** Zoznam potravín pre Gemini, aby suroviny priradil ku kľúčom (kvôli výžive a baleniam). */
const FOOD_LIST = Object.entries(FOODS).map(([k, f]) => `${k}=${f.name}`).join("; ");

async function invoke<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("recipe-ai", { body: { ...body, household_id: currentHouseholdId(), locale: getLocale(), foods: FOOD_LIST } });
  if (error) {
    // Kód chyby je v tele odpovede ({ error: "LINK_UNREADABLE" } …) – preložíme ho cez error.*.
    const ctx = (error as { context?: Response }).context;
    const parsed = ctx && typeof ctx.json === "function" ? await ctx.json().catch(() => null) : null;
    if (parsed?.error) throw new Error(String(parsed.error));
    throw error;
  }
  return data as T;
}

export type ReadInput =
  | { kind: "photo"; images: { mime: string; data: string }[] }
  | { kind: "link"; url: string }
  | { kind: "text"; text: string };

/** Prečíta recept z fotky (aj viac strán), snímky obrazovky, odkazu alebo textu. Neisté miesta označí. */
export function readRecipe(input: ReadInput) {
  return invoke<{ recipe: RecipeDraft }>({ action: "read", ...input }).then((r) => r.recipe);
}

/** Navrhne nový recept podľa zadania („palacinky so špenátom“). */
export function createRecipe(query: string) {
  return invoke<{ recipe: RecipeDraft }>({ action: "create", query }).then((r) => r.recipe);
}

export type RecipeVariant = { name: string; variant: string; minutes: number; difficulty: 1 | 2 | 3; icon: string | null };

/** Hlasový nákup: za 1–2 s názvy rôznych variantov jedla („Hovädzí guláš“ → klasický, pivný…). */
export function recipeVariants(query: string, count: number, exclude: string[]) {
  return invoke<{ variants: RecipeVariant[] }>({ action: "variants", query, count, exclude }).then((r) => r.variants);
}

/** Hlasový nákup: suroviny a postup k vybranému variantu (appka ich pýta pre všetky varianty naraz). */
export function suggestRecipe(name: string, variant: string) {
  return invoke<{ recipe: RecipeDraft & { variant: string } }>({ action: "suggest", name, variant }).then((r) => r.recipe);
}

export type Chat = { q: string; a: string; off?: boolean };

/** Otázka pri varení – odpovedá len k tomuto receptu a kroku. */
export function askRecipe(v: { recipe: Recipe; portions: number; step: number; question: string; history: Chat[] }) {
  const r = v.recipe;
  return invoke<{ answer: string; off_topic: boolean }>({
    action: "ask",
    question: v.question,
    portions: v.portions,
    step: v.step,
    history: v.history.slice(-6),
    recipe: { name: r.name, portions: r.portions, ingredients: r.ingredients.map((i) => ({ name: FOODS[i.food]?.name || i.label || i.food, qty: i.qty, unit: i.unit })), steps: r.steps.map((s) => s.text) },
  });
}

/** Zmenší fotku pred odoslaním (dlhšia strana najviac 1600 px, JPEG) a vráti base64 bez hlavičky. */
export async function imageToBase64(file: File): Promise<{ mime: string; data: string }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const url = canvas.toDataURL("image/jpeg", 0.85);
  return { mime: "image/jpeg", data: url.slice(url.indexOf(",") + 1) };
}

/* ------------------------------------------------------------------ Ochutnávač: „Chcem“ za každého člena */
export function useRecipeLikes(householdId: string) {
  return useQuery({
    queryKey: ["recipe-likes", householdId],
    queryFn: async () => {
      const { data, error } = await supabase.from("recipe_likes").select("user_id, recipe_key").eq("household_id", householdId);
      if (error) throw error;
      return data;
    },
  });
}

type Like = { user_id: string; recipe_key: string };

/** „Chcem“: srdiečko sa zmení hneď (bez čakania na server), pri chybe sa vráti späť. */
export function useToggleLike(householdId: string) {
  const qc = useQueryClient();
  const key = ["recipe-likes", householdId];
  return useMutation({
    mutationFn: async ({ key: rk, on, me }: { key: string; on: boolean; me: string }) => {
      const { error } = on
        ? await supabase.from("recipe_likes").upsert({ household_id: householdId, recipe_key: rk }, { ignoreDuplicates: true })
        : await supabase.from("recipe_likes").delete().eq("household_id", householdId).eq("recipe_key", rk).eq("user_id", me);
      if (error) throw error;
    },
    onMutate: async ({ key: rk, on, me }) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<Like[]>(key);
      const rest = (prev ?? []).filter((l) => !(l.recipe_key === rk && l.user_id === me));
      qc.setQueryData<Like[]>(key, on ? [...rest, { user_id: me, recipe_key: rk }] : rest);
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(key, ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
}
