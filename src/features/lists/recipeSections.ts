/**
 * Zoznam po receptoch (pokyn majiteľa 14. 12.): pod nadpisom receptu presne to, čo chce ten recept („Maslo –
 * potrebné 1 lyžica“ pod Pizzou, „potrebné 150 g“ pod Palacinkami), vlastné položky zvlášť. Výrobok pre viac
 * receptov je v zozname jedna položka (kupuje sa raz), preto je pod každým svojím receptom s jeho potrebou a
 * s „aj na: …“. Aktívny nákup ukazuje ten istý výrobok raz – súčet na kúpu a rozpis po receptoch (shopGroups).
 */
import { normalizeName } from "@/lib/categories";
import { t } from "@/i18n";
import type { RecipePlan } from "@/features/recipes/api";
import { isForRecipe, itemNeeds, needRecipes, recipeNeedText } from "@/features/recipes/logic";
import { recipeAmountOf, ownAmount, type RecipeAmount } from "./amounts";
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
 * Riadok nákupu (návrh 2): rovnaký výrobok raz – suroviny z receptov presne („200 g“), vlastné položky tak, ako sú
 * napísané („1 ks“), spolu „200 g + 1 ks“. Pod tým značky receptov s množstvami a „1 ks pre teba“. V databáze ostávajú
 * položky oddelené; spájajú sa len na obrazovke a odškrtnutie odškrtne všetky naraz.
 */
export type ShopGroup<T> = {
  key: string;
  name: string;
  cat: string;
  items: T[];
  /** Spolu: „200 g + 1 ks“. */
  amount: string;
  /** Suroviny z receptov: spolu a po receptoch (null = žiadna). */
  recipe: RecipeAmount | null;
  /** Vlastné položky, ako sú napísané („1 ks“). */
  own: string[];
  /** Staršie položky z receptov (bez needs): množstvo na kúpu, potreba a recepty z poznámky. */
  older: { text: string; need: string | null; recipes: string[] }[];
};

/** Rovnaký výrobok v nákupe: oddelenie + názov (vlastné „Maslo“ aj „Maslo“ z receptov = jeden riadok). */
export const shopKeyOf = (it: { name: string; category_id: string }) => `${it.category_id}|${normalizeName(it.name)}`;

/** Položky nákupu po výrobkoch v poradí, v akom prišli. */
export function shopGroups<T extends ItemLike>(items: T[]): ShopGroup<T>[] {
  const m = new Map<string, T[]>();
  for (const it of items) {
    const k = shopKeyOf(it);
    m.set(k, [...(m.get(k) ?? []), it]);
  }
  return [...m].map(([key, its]) => {
    const recipe = recipeAmountOf(its);
    const own: string[] = [];
    const older: ShopGroup<T>["older"] = [];
    for (const it of its) {
      if (itemNeeds(it)) continue;
      const recipes = recipesOfNote(it.note);
      if (recipes.length || it.recipe_keys?.length) older.push({ text: ownAmount(it), need: bare(recipeNeed(it.note)) || null, recipes });
      else own.push(ownAmount(it));
    }
    const amount = [recipe?.total, ...older.map((x) => x.text), ...own].filter(Boolean).join(" + ");
    return { key, name: its[0]!.name, cat: its[0]!.category_id, items: its, amount, recipe, own, older };
  });
}

/** „potrebné 200 ml“ → „200 ml“ (pri značke receptu je „potrebné“ zbytočné). */
const bare = (s: string) => {
  const pre = t("rc.needed", { qty: "" }).trim();
  return s.startsWith(pre) ? s.slice(pre.length).trim() : s;
};
