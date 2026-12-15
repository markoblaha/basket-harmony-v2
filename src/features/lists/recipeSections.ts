/**
 * Zoznam po receptoch (pokyn majiteľa 14. 12.): pod nadpisom receptu presne to, čo chce ten recept („Maslo –
 * potrebné 1 lyžica“ pod Pizzou, „potrebné 150 g“ pod Palacinkami), vlastné položky zvlášť. Výrobok pre viac
 * receptov je v zozname jedna položka (kupuje sa raz), preto je pod každým svojím receptom s jeho potrebou a
 * s „aj na: …“. Aktívny nákup ukazuje ten istý výrobok raz – súčet na kúpu a rozpis po receptoch (shopGroups).
 */
import { t } from "@/i18n";
import type { RecipePlan } from "@/features/recipes/api";
import { formatAmount, isForRecipe, isFreeAmount, itemNeeds, needRecipes, recipeNeedText } from "@/features/recipes/logic";
import { recipeAmountOf, ownAmount, type RecipeAmount } from "./amounts";
import { countOf, isCountable, itemKey, unitFactor, unitFamily } from "./qty";
import { recipesOfNote } from "./recipeMarks";
import { noteExtras, recipeNeed } from "./recipeNote";

type ItemLike = { id: string; name: string; note: string | null; category_id: string; quantity: number | null; unit: string | null; recipe_keys?: string[] | null; needs?: unknown };

export type SectionRow<T> = {
  it: T;
  /** koľko chce tento recept („potrebné 1 lyžica“) + vlastná poznámka + „aj na: …“ v jednom texte */
  note: string | null;
  /** len potreba tohto receptu („potrebné 1 lyžica“) – štítok v riadku */
  need: string | null;
  /** vlastná poznámka položky (bez potreby a receptov) */
  extra: string | null;
  /** ďalšie recepty, pre ktoré je tá istá položka */
  also: string[];
  /** podiel položky na recepte (cena sekcie): 1 / počet receptov */
  share: number;
};
export type RecipeSection<T> = { key: string; name: string; plan: RecipePlan | null; rows: SectionRow<T>[]; home: string[] };

/** Riadok v sekcii receptu: potreba receptu, vlastná poznámka, „aj na: …“. */
const rowNote = (need: string, extra: string, also: string[]) =>
  [need, extra, also.length ? t("li.alsoFor", { names: also.join(", ") }) : ""].filter(Boolean).join(" · ") || null;

/**
 * Vlastné položky a sekcie receptov zoznamu. `plans` = čakajúce recepty tohto zoznamu: ich sekcia je aj bez
 * nekúpených surovín (všetko doma/v košíku) a ukáže suroviny „mám doma“. Staršie položky bez needs podľa
 * recipe_keys/poznámky ako doteraz.
 */
export function listSections<T extends ItemLike>(open: T[], plans: RecipePlan[]): { own: T[]; sections: RecipeSection<T>[] } {
  const sections = new Map<string, RecipeSection<T>>();
  const byAge = [...plans].sort((a, b) => a.created_at.localeCompare(b.created_at));
  for (const p of byAge)
    if (!sections.has(p.recipe_key)) sections.set(p.recipe_key, { key: p.recipe_key, name: p.recipe_name, plan: p, rows: [], home: (p.home ?? []).map((h) => h.n) });
  const sec = (key: string, name: string) => {
    let s = sections.get(key);
    if (!s) sections.set(key, (s = { key, name, plan: null, rows: [], home: [] }));
    return s;
  };
  const own: T[] = [];
  for (const it of open) {
    const nd = itemNeeds(it);
    if (nd) {
      const recs = needRecipes(nd);
      const extra = noteExtras(it.note);
      for (const r of recs) {
        const also = recs.filter((x) => x.key !== r.key).map((x) => sections.get(x.key)?.name ?? x.name);
        const need = recipeNeedText(it.name, it.category_id, nd, r.key);
        sec(r.key, r.name).rows.push({ it, note: rowNote(need, extra, also), need: need || null, extra: extra || null, also, share: 1 / recs.length });
      }
      continue;
    }
    // staršia položka: recepty podľa recipe_keys/poznámky, potreba z poznámky (spolu za všetky jej recepty)
    const hit = byAge.filter((p) => isForRecipe(it, p.recipe_key, p.recipe_name));
    if (!hit.length) {
      own.push(it);
      continue;
    }
    for (const p of hit) {
      const also = hit.filter((x) => x !== p).map((x) => x.recipe_name);
      const need = recipeNeed(it.note);
      sec(p.recipe_key, p.recipe_name).rows.push({ it, note: rowNote(need, "", also), need: need || null, extra: null, also, share: 1 / hit.length });
    }
  }
  return { own, sections: [...sections.values()] };
}

/* ------------------------------------------------------------------ aktívny nákup: jeden riadok na výrobok */
/**
 * Riadok nákupu (návrh 2, spresnené 15. 12.): rovnaký výrobok raz. Vpravo jedno množstvo na kúpu – rovnaké jednotky
 * sčítané („1 ks“ z receptu + „2 ks“ pre teba = „3 ks“), rôzne vedľa seba („500 g + 1 ks“); „podľa potreby“ bez čísla
 * len v rozpise. Pod názvom rozpis raz: koľko chce ktorý recept a koľko „pre teba“ (vlastné položky spolu, nie každá
 * zvlášť). V databáze ostávajú položky oddelené; spájajú sa len na obrazovke a odškrtnutie odškrtne všetky naraz.
 */
export type ShopGroup<T> = {
  key: string;
  name: string;
  cat: string;
  items: T[];
  /** Na kúpu spolu: „3 ks“, „500 g + 1 ks“; bez čísla text receptu („bez množstva“). */
  amount: string;
  /** To isté po jednotkách („500 g“, „1 ks“) – v nákupe každá na svojom riadku. */
  amountParts: string[];
  /** Suroviny z receptov: spolu a po receptoch (null = žiadna). */
  recipe: RecipeAmount | null;
  /** Vlastné položky spolu po jednotkách („2 ks“, „1 kg“) – každá jednotka raz. */
  own: string[];
  /** Staršie položky z receptov (bez needs): množstvo na kúpu, potreba a recepty z poznámky. */
  older: { text: string; need: string | null; recipes: string[] }[];
};

/**
 * Rovnaký výrobok v nákupe: oddelenie + kľúč názvu (vlastné „Maslo“ aj „Maslo“ z receptov = jeden riadok; „Pomaranče“
 * a „Pomaranč“ tiež) – ten istý kľúč, podľa ktorého databáza spája vlastné položky (public.item_key).
 */
export const shopKeyOf = (it: { name: string; category_id: string }) => `${it.category_id}|${itemKey(it.name)}`;

type Part = { qty: number; unit: string };
/** Jednotka vlastnej položky v reči receptov: bez jednotky/kusy → ks, kg/dkg → g, l/dl → ml (aby sa dali sčítať). */
function ownPart(it: { quantity: number | null; unit: string | null }): Part {
  if (isCountable(it.unit)) return { qty: countOf(it.quantity), unit: it.unit === "bal" ? "bal" : "ks" };
  const fam = unitFamily(it.unit);
  return { qty: countOf(it.quantity) * unitFactor(it.unit), unit: fam };
}
/** Kusy a balenia vždy na konci („500 ml + 1 ks“), nech je položka pridaná v akomkoľvek poradí; ostatné ako prišli. */
const unitRank = (u: string) => (u === "ks" ? 1 : u === "bal" ? 2 : 0);
/** Sčíta rovnaké jednotky; poradie ako v recepte („1 lyžica + 150 g“), kusy a balenia za nimi. */
function sumParts(parts: Part[]): Part[] {
  const m = new Map<string, number>();
  for (const p of parts) if (p.qty > 0) m.set(p.unit, (m.get(p.unit) ?? 0) + p.qty);
  return [...m].map(([unit, qty]) => ({ qty, unit })).sort((a, b) => unitRank(a.unit) - unitRank(b.unit));
}
const fmtParts = (ps: Part[]) => ps.map((p) => formatAmount(p.qty, p.unit)).filter(Boolean).join(" + ");

/**
 * Na kúpu spolu po jednotkách: časti z receptov + vlastné („500 g“ + 200 g = [„700 g“]; + 1 ks = [„500 g“, „1 ks“]).
 * Ten istý výpočet pre riadok nákupu aj náhľad „Spolu na nákup“ pri „Aj pre mňa“ v zozname.
 */
export function buyParts(recipe: RecipeAmount | null, own: { quantity: number | null; unit: string | null }[]): string[] {
  const rParts = (recipe?.parts ?? []).filter((p) => p.qty > 0 && !isFreeAmount(p.unit));
  return sumParts([...rParts, ...own.map(ownPart)]).map((p) => formatAmount(p.qty, p.unit)).filter(Boolean);
}

/** Položky nákupu po výrobkoch v poradí, v akom prišli. */
export function shopGroups<T extends ItemLike>(items: T[]): ShopGroup<T>[] {
  const m = new Map<string, T[]>();
  for (const it of items) {
    const k = shopKeyOf(it);
    m.set(k, [...(m.get(k) ?? []), it]);
  }
  return [...m].map(([key, its]) => {
    const recipe = recipeAmountOf(its);
    const mine: Part[] = [];
    const olderParts: Part[] = [];
    const older: ShopGroup<T>["older"] = [];
    for (const it of its) {
      if (itemNeeds(it)) continue;
      const recipes = recipesOfNote(it.note);
      if (recipes.length || it.recipe_keys?.length) {
        older.push({ text: ownAmount(it), need: bare(recipeNeed(it.note)) || null, recipes });
        olderParts.push(ownPart(it));
      } else mine.push(ownPart(it));
    }
    const rParts = (recipe?.parts ?? []).filter((p) => p.qty > 0 && !isFreeAmount(p.unit));
    const sum = sumParts([...rParts, ...olderParts, ...mine]).map((p) => formatAmount(p.qty, p.unit)).filter(Boolean);
    const amountParts = sum.length ? sum : [recipe?.total || ownAmount(its[0]!)];
    return { key, name: its[0]!.name, cat: its[0]!.category_id, items: its, amount: amountParts.join(" + "), amountParts, recipe, own: mine.length ? [fmtParts(sumParts(mine))] : [], older };
  });
}

/** „potrebné 200 ml“ → „200 ml“ (pri značke receptu je „potrebné“ zbytočné). */
const bare = (s: string) => {
  const pre = t("rc.needed", { qty: "" }).trim();
  return s.startsWith(pre) ? s.slice(pre.length).trim() : s;
};
