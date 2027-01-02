/**
 * Spoločné časti receptov z mockupu (prototyp/src/cookbook.jsx, logic.js): karta receptu, kategórie
 * s fotkami, rýchly výber, „mám doma“ pri surovinách a cena za porciu z bločkov domácnosti.
 */
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { t, tn } from "@/i18n";
import { errorMessage } from "@/lib/errors";
import { useToast } from "@/components/toast";
import { useHousehold } from "@/features/household/HouseholdProvider";
import { useSavePantry } from "@/features/household/api";
import { useBack } from "@/components/navStack";
import { Back, E, I } from "@/mockup/ui";
import { Btn, eur, recipeArt } from "@/mockup/kit";
import { useEstimator, type Estimator } from "@/features/lists/estimate";
import { buyPlan, fullCost, mergeIngredients, needsOf, recipeTime, type Row } from "./logic";
import { STAPLE_KEYS } from "./foods";
import { TAXONOMY } from "./catalog";
import type { Recipe } from "./types";

/** Dlaždice kategórií (zo zoznamu TAXONOMY v catalog.ts) + „Všetky recepty“. Obrázok dlaždice = fotka prvého receptu kategórie, inak 3D emoji. */
export const RCATS: { id: string; e: string; bg: string; test: (r: Recipe) => boolean }[] = [
  ...TAXONOMY.map((c) => ({ id: c.id, e: c.e, bg: c.bg, test: (r: Recipe) => r.category === c.id })),
  { id: "all", e: "books", bg: "peach", test: () => true },
];
/** Podkategórie kategórií (recept má podkategóriu v book_recipes.subcategory); na stránke kategórie sú to filtre. Text: rk.sub.<id>. */
export const SUBCATS: Record<string, string[]> = Object.fromEntries(TAXONOMY.map((c) => [c.id, c.subs]));

/** Do koľko € na porciu je jedlo „lacné“. */
export const CHEAP = 1.2;
/** Cena za porciu, ak ju appka pozná (0 = neznáme ceny surovín, nie „zadarmo“). */
export const knownCost = (fact?: { cost: number }) => (fact && fact.cost > 0 ? fact.cost : null);
export const isCheap = (fact?: { cost: number }) => (knownCost(fact) ?? 99) <= CHEAP;
export const RCOLS: { id: string; e: string; test: ((r: Recipe) => boolean) | null }[] = [
  { id: "rychle", e: "timer", test: (r) => r.minutes <= 30 },
  { id: "deti", e: "teddy", test: (r) => r.tags.includes("deti") },
  { id: "lacne", e: "coin", test: null },
  // Prierezové výbery podľa štítkov receptov (book_recipes.tags): naprieč kategóriami.
  { id: "vege", e: "broccoli", test: (r) => r.meat === "bez" && r.category !== "sladke" },
  { id: "priloha", e: "rice", test: (r) => r.tags.includes("priloha") },
  { id: "gril", e: "meat", test: (r) => r.tags.includes("gril") },
  { id: "sviatocne", e: "cake", test: (r) => r.tags.includes("sviatocne") },
];

/** Obrázok receptu z mockupu (fotka alebo 3D emoji na farebnom pozadí). */
/**
 * Recept bez fotky: emoji a farba podľa toho, čo to je (názov, potom kategória a mäso) – predtým mal každý
 * rovnaký hrniec na broskyňovej ploche a kniha pôsobila ako ukážka.
 */
const GUESS: [RegExp, string, string][] = [
  [/polievk|kulajd|vyvar|kapustnic|krem\b/, "soup", "peach"],
  [/gulas|privarok|sosovic|leco|perkelt|ragu|chili/, "stew", "peach"],
  [/knedl|halusk|pirohy|noky|gnocchi/, "dumpling", "butter"],
  [/lasagn|spaget|cestovin|penne|granadir|rezanc|makaron|tagliat/, "spaghetti", "butter"],
  [/pizza/, "pizza", "butter"],
  [/palacink|lievan|livanc|plack|pancake|wafl/, "pancakes", "butter"],
  [/kolac|buchty|babovk|torta|medovn|zakusok|muffin|kremes|strudl|zavin/, "cake", "rose"],
  [/rizot|ryz|risotto/, "rice", "butter"],
  [/kari\b|curry|masala/, "curry", "peach"],
  [/kurac|kurca|hydin|morc|kacic/, "poultry", "rose"],
  [/ryb|losos|tresk|pstruh|tuniak|kreve/, "fish", "sky"],
  [/salat/, "salad", "sage"],
  [/fazul|cicer|strukovin/, "beans", "sage"],
  [/zemiak|hranolk|placky/, "potato", "butter"],
  [/vajc|omelet|prazenic/, "egg", "butter"],
  [/bravc|hovadz|rezen|steak|pecen|masov|kotlet|sekan|fasirk|maso/, "meat", "rose"],
];
const CAT_ART: Record<string, [string, string]> = { ...Object.fromEntries(TAXONOMY.map((c) => [c.id, [c.e, c.bg] as [string, string]])), polievky: ["soup", "peach"] };
const MEAT_ART: Record<string, [string, string]> = { kuracie: ["poultry", "rose"], bravcove: ["meat", "rose"], hovadzie: ["meat", "rose"], zverina: ["meat", "rose"], ryby: ["fish", "sky"], bez: ["salad", "sage"] };
function guessArt(r: Pick<Recipe, "name"> & Partial<Pick<Recipe, "category" | "meat">>): { e: string; bg: string } {
  const n = r.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const hit = GUESS.find(([re]) => re.test(n));
  if (hit) return { e: hit[1], bg: hit[2] };
  const c = (r.category && CAT_ART[r.category]) || (r.meat && MEAT_ART[r.meat]);
  return c ? { e: c[0], bg: c[1] } : { e: "pot", bg: "peach" };
}

export function art(r: Pick<Recipe, "id" | "name" | "mine"> & Partial<Pick<Recipe, "category" | "meat" | "book">>): { e: string; pic: string | null; bg: string; big?: string } {
  // Recept z knihy: malá fotka na karty, veľká (big) na celú obrazovku.
  if (!r.mine && r.book?.photos) return { e: "pot", pic: `kb_${r.id}_1s`, big: `kb_${r.id}_1`, bg: "peach" };
  const a = r.mine ? null : recipeArt(r.id, r.name);
  if (a && (a.pic || a.e !== "pot")) return a;
  return { ...guessArt(r), pic: null };
}

/* ------------------------------------------------------------------ mám doma */
/*
 * Dve vrstvy (pokyn majiteľa 14. 12.):
 * 1. „Čo mám doma“ (Viac → Nastavenia) – spoločné pre celú domácnosť (households.pantry), recepty to predvolene nekúpia.
 *    Kým ho nikto nezmenil (null), platí predvolený zoznam (soľ, olej, korenie…).
 * 2. Prepnutie v recepte („mám doma“ / „nemám, kúpi sa“) – len v tomto zariadení a len do najbližšieho pridania
 *    receptu do nákupu (potom sa vymaže, clearOnce). Takto neostane mesiac staré „mám doma“ pri masle.
 */
const ONCE = "bh.recipeOnce";
type OnceMap = Record<string, Record<string, boolean>>;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
function store(key: string, v: unknown) {
  try {
    if (v == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* súkromné okno – platí do zatvorenia */
  }
}
function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}
// Staršia appka si „mám doma“ v recepte pamätala natrvalo (bh.recipeHave) – po zmene na jednorazové sa zahodí,
// inak by sa pri receptoch zrazu ukázali dávne prepnutia ako „len teraz“.
store("bh.recipeHave", null);
let once: OnceMap = read<OnceMap>(ONCE) ?? {};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
/** Po pridaní receptov do nákupu: ich prepnutia „mám doma“ sa zrušia (platili len na tento nákup). */
export function clearOnce(rids: string[]) {
  if (!rids.some((r) => once[r])) return;
  once = Object.fromEntries(Object.entries(once).filter(([r]) => !rids.includes(r)));
  store(ONCE, once);
  notify();
}

/* ------------------------------------------------------------------ Čo mám doma (Viac → Nastavenia, domácnosť) */
const DEFAULT_PANTRY: readonly string[] = [...STAPLE_KEYS];
const LOCAL_PANTRY = "bh.pantry"; // staršia appka: len v zariadení
let movedLocal = false;

/** Čo mám doma v domácnosti; staršie nastavenie zo zariadenia sa raz presunie do domácnosti (ak tam ešte nič nie je). */
function usePantryKeys() {
  const { household } = useHousehold();
  const save = useSavePantry(household.id);
  const keys = household.pantry ?? DEFAULT_PANTRY;
  useEffect(() => {
    if (movedLocal) return;
    movedLocal = true;
    const local = read<string[]>(LOCAL_PANTRY);
    if (!Array.isArray(local)) return;
    const same = local.length === DEFAULT_PANTRY.length && local.every((k) => DEFAULT_PANTRY.includes(k));
    if (household.pantry != null || same) return store(LOCAL_PANTRY, null);
    save.mutate(local.filter((k) => /^[a-z0-9_]{1,40}$/.test(k)), { onSuccess: () => store(LOCAL_PANTRY, null) });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return { keys, save };
}

/** Suroviny, ktoré doma bežne máte – recepty ich predvolene nekúpia (v recepte sa dajú na jeden nákup prepnúť). */
export function usePantry() {
  const { keys, save } = usePantryKeys();
  const toast = useToast();
  const toggle = useCallback(
    (food: string) => save.mutate(keys.includes(food) ? keys.filter((x) => x !== food) : [...keys, food], { onError: (e) => toast.show(errorMessage(e), "error") }),
    [keys, save, toast],
  );
  return { keys, toggle };
}

/** Funkcia „mám doma?“ pre riadok receptu; nesie aj zoznam Čo mám doma (na rozlíšenie „stále“ / „len teraz“). */
export type HomeFn = { (rid: string, row: Row): boolean; pantry: readonly string[] };
const inPantry = (pk: readonly string[], row: Pick<Row, "food">) => !!row.food && pk.includes(row.food);
let isHomeMemo: { map: OnceMap; pk: unknown; fn: HomeFn } | null = null;
function isHomeFor(map: OnceMap, pk: readonly string[]) {
  if (!isHomeMemo || isHomeMemo.map !== map || isHomeMemo.pk !== pk) {
    const fn = ((rid: string, row: Row) => map[rid]?.[row.key] ?? inPantry(pk, row)) as HomeFn;
    fn.pantry = pk;
    isHomeMemo = { map, pk, fn };
  }
  return isHomeMemo.fn;
}

/** Čo mám pri recepte doma (ťuk prepne – len do najbližšieho pridania do nákupu). Bez ťuknutia podľa „Čo mám doma“. */
export function useHave() {
  const map = useSyncExternalStore(subscribe, () => once);
  const { keys: pk } = usePantryKeys();
  // Spoločná funkcia pre všetky obrazovky, kým sa „mám doma“ nezmení (na jej totožnosti stojí pamäť cien kariet).
  const isHome = useMemo(() => isHomeFor(map, pk), [map, pk]);
  const toggle = useCallback(
    (rid: string, row: Row) => {
      const def = inPantry(pk, row);
      const next = !(once[rid]?.[row.key] ?? def);
      const cur = { ...once[rid] };
      // Späť na nastavenie domácnosti = žiadna výnimka.
      if (next === def) delete cur[row.key];
      else cur[row.key] = next;
      const { [rid]: _drop, ...rest } = once;
      once = Object.keys(cur).length ? { ...rest, [rid]: cur } : rest;
      store(ONCE, once);
      notify();
    },
    [pk],
  );
  return { isHome, toggle, reset: (rid: string) => clearOnce([rid]) };
}

/** Suroviny „mám doma“ (nekúpia sa) – zoznam ich ukáže pod receptom: kľúč výrobku a názov ako v nákupe. */
export const homeOf = (rows: IngRow[]) => rows.filter((x) => x.home).map((x) => ({ k: x.key, n: x.plan.name }));

/**
 * Text pri surovine: „mám doma“ (podľa Čo mám doma), „mám doma · len teraz“ (prepnuté v recepte) alebo
 * „nemám, kúpi sa · len teraz“ (je v Čo mám doma, ale tentoraz sa kúpi). Inak nič.
 */
/** first = pred značkou nič nie je, bodka by visela. */
export function HomeTag({ x, first }: { x: Pick<IngRow, "home" | "pantry">; first?: boolean }) {
  if (!x.home && !x.pantry) return null;
  return (
    <>
      {first ? null : " · "}
      {t(x.home ? "rk.haveHome" : "rk.noHome")}
      {x.home !== x.pantry && <em className="once">{t("rk.onlyNow")}</em>}
    </>
  );
}

/** Lišta nad surovinami: koľko prepnutí „mám doma“ platí len na najbližší nákup + ich zrušenie. */
export function OnceBar({ rows, onReset }: { rows: Pick<IngRow, "home" | "pantry">[]; onReset: () => void }) {
  const n = rows.filter((x) => x.home !== x.pantry).length;
  if (!n) return null;
  return (
    <div className="once-bar" role="status">
      <I n="info" />
      <span>{tn("rk.onceN", n)}</span>
      <button type="button" onClick={onReset}>
        {t("rk.onceReset")}
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ suroviny a cena */
/** Riadok suroviny receptu: home = nekúpi sa, pantry = je v „Čo mám doma“ (home ≠ pantry → prepnuté len na tento nákup). */
export type IngRow = Row & { home: boolean; pantry: boolean; cost: number; plan: ReturnType<typeof buyPlan> };

/**
 * Súčet cien riadkov, len keď appka pozná cenu každej suroviny s množstvom; inak 0 = cenu neukázať
 * (pokyn majiteľa: radšej nič ako zlá cena – napr. kačica bez ceny kačice by vyšla na pár centov).
 */
export { fullCost, PRICE_COVERAGE } from "./logic";

/** Suroviny receptu pre daný počet porcií: čo mám doma a koľko stojí to, čo treba kúpiť. */
export function recipeRows(r: Recipe, portions: number, find: (id: string) => Recipe | undefined, est: Estimator, isHome: HomeFn): IngRow[] {
  return mergeIngredients([{ recipeId: r.id, portions }], find).map((row) => {
    const plan = buyPlan(row);
    // cena z presnej potreby receptu – to isté číslo, aké ukáže nákupný zoznam po pridaní receptu
    const e = est.est({ name: plan.name, quantity: plan.qty, unit: plan.unit, category_id: plan.cat, needs: needsOf(row) }, null);
    return { ...row, home: isHome(r.id, row), pantry: inPantry(isHome.pantry, row), cost: e?.v ?? 0, plan };
  });
}

export type Fact = { cost: number; have: number; all: number };
/** Lenivá mapa údajov kariet: `get` spočíta recept až keď ho treba, `peek` len pozrie, `done` = spočítané všetky. */
export type Facts = { get: (id: string) => Fact | undefined; peek: (id: string) => Fact | undefined; done: boolean };

/*
 * Cena za porciu a „máte všetko“ pre karty receptov. Výpočet jedného receptu je drahý (zlúčenie surovín, nákupný plán,
 * odhad ceny) a kniha má 1 400+ receptov – naraz by to na telefóne trvalo sekundy. Preto sa počíta len recept, ktorý
 * sa práve zobrazuje, a zvyšok po malých dávkach vo voľnom čase (requestIdleCallback). Výsledky sú spoločné pre
 * všetky obrazovky (Recepty, Zbierka, Ochutnávač), kým sa nezmenia ceny, recepty alebo „mám doma“.
 */
let shared: { find: unknown; est: unknown; isHome: unknown; map: Map<string, Fact> } | null = null;
function factsMap(find: unknown, est: unknown, isHome: unknown) {
  if (!shared || shared.find !== find || shared.est !== est || shared.isHome !== isHome) shared = { find, est, isHome, map: new Map() };
  return shared.map;
}
const idle = (fn: (deadline: { timeRemaining: () => number }) => void) =>
  typeof requestIdleCallback === "function" ? requestIdleCallback(fn, { timeout: 1500 }) : (setTimeout(() => fn({ timeRemaining: () => 8 }), 30) as unknown as number);
const cancelIdle = (id: number) => (typeof cancelIdleCallback === "function" ? cancelIdleCallback(id) : clearTimeout(id));

export function useRecipeFacts(householdId: string, recipes: Recipe[], find: (id: string) => Recipe | undefined) {
  const est = useEstimator(householdId);
  const { isHome } = useHave();
  const [done, setDone] = useState(false);
  const base = useMemo(() => {
    const map = factsMap(find, est, isHome);
    const byId = new Map(recipes.map((r) => [r.id, r]));
    const calc = (r: Recipe): Fact => {
      const rows = recipeRows(r, r.portions, find, est, isHome);
      const f = { cost: fullCost(rows.filter((x) => !x.staple)) / Math.max(1, r.portions), have: rows.filter((x) => x.home).length, all: rows.length };
      map.set(r.id, f);
      return f;
    };
    const get = (id: string) => {
      const f = map.get(id);
      if (f) return f;
      const r = byId.get(id);
      return r ? calc(r) : undefined;
    };
    return { map, recipes, calc, get, peek: (id: string) => map.get(id) };
  }, [recipes, find, est, isHome]);
  // Dopočítanie zvyšku vo voľnom čase po malých dávkach (bez zásekov pri posúvaní či písaní).
  useEffect(() => {
    let k = 0;
    let id = 0;
    const { map, recipes: list, calc } = base;
    const step = (d: { timeRemaining: () => number }) => {
      while (k < list.length && d.timeRemaining() > 4) {
        const r = list[k++]!;
        if (!map.has(r.id)) calc(r);
      }
      if (k < list.length) id = idle(step);
      else setDone(true);
    };
    setDone(list.every((r) => map.has(r.id)));
    id = idle(step);
    return () => cancelIdle(id);
  }, [base]);
  const facts = useMemo<Facts>(() => ({ get: base.get, peek: base.peek, done }), [base, done]);
  return { facts, est, isHome };
}

/** Karta receptu – rovnaká všade: obrázok, názov, čas a cena za porciu. */
export function RCard({ r, onOpen, wide, fav, fact }: { r: Recipe; onOpen: () => void; wide?: boolean; fav?: boolean; fact?: Fact }) {
  const a = art(r);
  const meta = [recipeTime(r), fact && fact.cost > 0 ? t(r.portions > 1 ? "rk.perPortion" : "rk.perRecipe", { price: eur(fact.cost) }) : ""].filter(Boolean).join(" · ");
  return (
    <button type="button" className={`rcard${wide ? " wide" : ""}`} onClick={onOpen}>
      <span className={`rimg${a.pic ? ` pic-${a.pic}` : ` bg-${a.bg}`}`}>
        {!a.pic && <E k={a.e} />}
        {fav && (
          <span className="rfav">
            <I n="heart" />
          </span>
        )}
        {fact && fact.all > 0 && fact.have === fact.all && <span className="rok">{t("rk.haveAll")}</span>}
      </span>
      <span className="rtxt">
        <b>{r.name}</b>
        <small>{meta}</small>
      </span>
    </button>
  );
}

/** Neznámy recept (starý odkaz, zmazaný recept) – detail aj varenie: vysvetlenie a cesta späť, nie prázdna stránka. */
export function RecipeNotFound() {
  const nav = useBack(t("recipes.title"));
  const back = nav.go;
  return (
    <div className="bhm bhm-list">
      <div className="sc">
        <header className="nb">
          <Back label={nav.label} onClick={back} />
        </header>
      </div>
      <div className="empty">
        <E k="cooking" s={64} />
        <b>{t("rc.notFoundOne")}</b>
        <p>{t("rc.notFoundOneText")}</p>
        <Btn cls="soft" onClick={back}>
          {t("rc.toRecipes")}
        </Btn>
      </div>
    </div>
  );
}
