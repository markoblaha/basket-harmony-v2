/*
 * Logika receptov (z prototypu): prepočet porcií, gramy, výživové hodnoty, spájanie surovín
 * z viacerých receptov a návrh balenia na nákup. Všetko deterministické – rovnaký vstup = rovnaký výsledok.
 */
import { formatNumber, t, tn, type Key, type PluralBase } from "@/i18n";
import { categoryOrder, normalizeName } from "@/lib/categories";
import { formatQuantity } from "@/lib/parseItem";
import { FOODS, STAPLE_KEYS } from "./foods";
import type { Ingredient, Recipe, RecipeCategory } from "./types";

/** Čas a náročnosť; pri receptoch z knihy len to, čo ukazuje stránka zdroja (recept nesmie obsahovať odhady). */
/** Čas receptu na kartách: pri receptoch z knihy len čas zo stránky zdroja (inak prázdne), pri vlastných minúty. */
/** Čas zo stránky jednotne: „160 min“ → „2 h 40 min“, „2 h 0 min“ → „2 h“; pásma („< 90 min“) ostanú, ako sú. */
export function pageTimeText(s?: string | null): string | undefined {
  if (!s) return undefined;
  const m = s.trim().match(/^(?:(\d+)\s*h)?\s*(?:(\d+)\s*min)?$/);
  if (!m || (!m[1] && !m[2])) return s;
  const min = Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0);
  if (min < 60) return t("rk.minutes", { min });
  const h = Math.floor(min / 60), r = min % 60;
  return r ? t("kb.hm", { h, m: r }) : t("kb.h", { h });
}
export const recipeTime = (r: Recipe): string => (r.book ? (r.book.pageTime ?? "") : t("rk.minutes", { min: r.minutes }));
export const recipeMeta = (r: Recipe) => (r.book ? [r.book.pageTime, r.book.pageDiff && t(`rc.diff.${r.book.pageDiff}` as Key)].filter(Boolean).join(" · ") : t("rc.meta", { min: r.minutes, diff: t(`rc.diff.${r.difficulty}` as Key) }));
export const isSweet = (r: Recipe) => r.category === "sladke" || r.tags.includes("sladke");
export const ingName = (ing: Ingredient) => FOODS[ing.food]?.name || ing.label || ing.food;
export const isStaple = (food: string | null) => !!food && STAPLE_KEYS.includes(food);
export const categoryName = (id: string) => t((id === "rychle" || id === "deti" ? `rc.cat.${id}` : `rk.cat.${id}`) as Key);

/** Zhoda receptu s kategóriou z mriežky (rýchle a pre deti sú filtre). */
export function inCategory(r: Recipe, cat: string | null) {
  if (!cat) return true;
  if (cat === "rychle") return r.minutes <= 30;
  if (cat === "deti") return r.tags.includes("deti");
  return r.category === (cat as RecipeCategory);
}

/* ------------------------------------------------------------------ jednotky */
const SPOON_UNITS = ["lyzica", "lyzicka", "strucik", "stipka", "hrst", "hrncek", "bal", "platok", "vetvicka", "stonka", "list", "gulocka"];
/** Množstvo bez čísla („soľ podľa chuti“, „olej na vyprážanie“) – nekupuje sa podľa množstva a vo výžive sa nepočíta. */
export const isFreeAmount = (unit: string) => unit === "podla_chuti" || unit === "podla_potreby";

/** „600 g“, „2 lyžice“, „1,5 lyžice“, „1 štipka“. */
export function formatAmount(qty: number, rawUnit: string): string {
  // „pack“ (balenie v obchode) je to isté ako „bal“.
  const unit = rawUnit === "pack" ? "bal" : rawUnit;
  if (unit === "podla_chuti") return t("rc.unit.toTaste");
  if (unit === "podla_potreby") return t("rc.unit.asNeeded");
  // Riadok bez množstva („čerstvo mleté korenie“) nemá čo ukázať – nie „0 undefined“.
  if (!qty || qty <= 0) return "";
  if (!unit) return formatNumber(qty, { maximumFractionDigits: 1 });
  // nad 1000 g/ml kilá a litre („1 kg“, nie „1 000 g“) – ako v texte receptu (metric)
  if ((unit === "g" || unit === "ml") && qty >= 1000) return formatQuantity(Math.round(qty) / 1000, unit === "g" ? "kg" : "l") ?? "";
  if (unit === "g" || unit === "ml" || unit === "kg" || unit === "l") return formatQuantity(qty, unit) ?? "";
  if (unit === "ks" || unit === "cherry") return t("rc.unit.ks", { n: formatNumber(qty, { maximumFractionDigits: 1 }) });
  // Pol a štvrť lyžičky sa píše ako „½ lyžičky“ a „¼ lyžičky“, nie „0,5“ či „0,3 lyžičky“.
  const frac = qty === 0.5 ? "½" : qty === 0.25 ? "¼" : null;
  if (SPOON_UNITS.includes(unit)) return tn(`rc.unit.${unit}` as PluralBase, qty, { n: frac ?? formatNumber(qty, { maximumFractionDigits: 1 }) });
  return `${formatNumber(qty, { maximumFractionDigits: 1 })} ${unit}`;
}

/** Hmotnosť v gramoch alebo null, ak sa nedá prepočítať (napr. „hrsť“). */
export function toGrams(foodKey: string | null, qty: number, unit: string): number | null {
  if (unit === "g") return qty;
  const food = foodKey ? FOODS[foodKey] : undefined;
  if (!food) return null;
  switch (unit) {
    case "ml": return qty * food.dens;
    case "ks": return food.g ? qty * food.g : null;
    case "lyzica": return qty * food.lyz;
    case "lyzicka": return qty * food.lyzk;
    case "strucik": return qty * 5;
    case "stipka": return qty * 0.5;
    // Hrsť: bylinky a koreniny (lyžica do 7 g) 10 g, ostatné 30 g; hrnček 250 ml; balenie = hmotnosť balenia.
    case "hrst": return qty * (food.lyz <= 7 ? 10 : 30);
    case "hrncek": return qty * 250 * food.dens;
    case "bal":
    case "pack": return food.pack?.g ? qty * food.pack.g : food.pack?.ml ? qty * food.pack.ml * food.dens : food.g ? qty * food.g : null;
    // Plátok: hmotnosť kusu potraviny (eidam 40 g), inak 15 g (saláma, slanina).
    case "platok": return qty * (food.g ?? 15);
    // Guľôčka korenia má hmotnosť zrnka (food.g); zmrzlina g nemá → nedá sa prepočítať, kúpi sa 1 balenie.
    case "gulocka": return food.g ? qty * food.g : null;
    // Cherry paradajka (kniha ich ukladá ako kusy paradajok) ~15 g.
    case "cherry": return qty * 15;
    // Vetvička, stonka, list a centimeter sa na nákup neprepočítavajú – kúpi sa 1 kus/balenie (zväzok, hlávka, koreň).
    default: return null;
  }
}

/** Zaokrúhli množstvo tak, ako by ho napísal človek. */
export function roundQty(q: number, unit: string) {
  if (unit === "g" || unit === "ml") {
    if (q < 20) return Math.max(1, Math.round(q));
    if (q < 200) return Math.round(q / 5) * 5;
    return Math.round(q / 10) * 10;
  }
  if (["strucik", "stipka", "bal", "platok", "vetvicka", "stonka", "list", "gulocka", "cherry"].includes(unit)) return Math.max(1, Math.round(q));
  // Balenie (prášok do pečiva, puding) aj po polovičkách – „½ balíčka“ je bežné.
  if (unit === "ks" || unit === "lyzica" || unit === "lyzicka" || unit === "pack") return Math.max(0.5, Math.round(q * 2) / 2);
  return Math.round(q * 10) / 10;
}

const UNI: Record<string, number> = { "½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3 };
const NUM_RE = String.raw`\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?|[½¼¾⅓⅔]`;
const numOf = (s: string) => {
  if (UNI[s] != null) return UNI[s]!;
  const fr = s.match(/^(\d+)\s*\/\s*(\d+)$/);
  return fr ? Number(fr[1]) / Number(fr[2]) : Number(s.replace(",", "."));
};

const fmt2 = (n: number) => formatNumber(Math.round(n * 100) / 100, { maximumFractionDigits: 2 });

/** Jednotky, ktoré appka neukazuje, a ich prepočet: dekagramy → g, decilitre a centilitre → ml, hrnček/šálka (250 ml) → ml. */
const CUP = String.raw`hrnek|hrnk\p{L}*|hrnč\p{L}*|šál\p{L}*`;
const ODD = String.raw`dkg|dag|dl|cl|${CUP}`;
const oddFactor = (u: string): [number, "g" | "ml"] => {
  const x = u.toLowerCase();
  return x === "dkg" || x === "dag" ? [10, "g"] : x === "dl" ? [100, "ml"] : x === "cl" ? [10, "ml"] : [250, "ml"];
};
const CUP_PAREN = new RegExp(String.raw`\s*\(\s*(?:cca\.?\s*)?(?:${NUM_RE})(?:\s*[-–]\s*(?:${NUM_RE}))?\s*(?:${CUP})\s*\)`, "giu");
const ODD_AMOUNT = new RegExp(String.raw`(?<![\d.,/])(${NUM_RE})(?:(\s*[-–]\s*)(${NUM_RE}))?\s*(${ODD})(?!\p{L})(?!\s+(?:espress|tureck))`, "giu");

/**
 * Text receptu len s gramami, kilami, mililitrami a litrami (pokyn majiteľa): „20 dkg“ → „200 g“, „3,5 dl“ → „350 ml“,
 * „1 hrnek“ → „250 ml“, nad 1000 g/ml kilá/litre. Hrnčeky v zátvorke („60 ml protlaku (0,25 hrnku)“) sú len iné vyjadrenie
 * toho istého množstva – vynechajú sa. Originál v databáze ostáva nezmenený, prepočíta sa len pri zobrazení.
 */
export function metric(s: string): string {
  return s.replace(CUP_PAREN, "").replace(ODD_AMOUNT, (_m, a: string, dash: string | undefined, b: string | undefined, u: string) => {
    const [k, unit] = oddFactor(u);
    let x = numOf(a) * k;
    let y = b ? numOf(b) * k : null;
    let out: string = unit;
    if (x >= 1000 && (y == null || y >= 1000)) {
      x /= 1000;
      y = y == null ? null : y / 1000;
      out = unit === "g" ? "kg" : "l";
    }
    return `${fmt2(x)}${dash && y != null ? dash + fmt2(y) : ""} ${out}`;
  });
}

/**
 * Pôvodný riadok suroviny („0,5 kg celer“, „1-2 lžičky papriky“) s množstvom na začiatku prepočítaným na porcie (f = nové / pôvodné).
 * Desatinná bodka zdroja („0.5 kg“) sa ukáže po slovensky („0,5 kg“), jednotky cez metric().
 */
export function scaleOrig(orig: string, f: number): string {
  const re = new RegExp(String.raw`^(\s*)(${NUM_RE})(?:(\s*[-–]\s*)(${NUM_RE}))?(?:(\s+)((?:polievkov|čajov)\S* )?(lyžic|lyžíc|lyžič)\S*)?`);
  let wholeN: number | null = null;
  const lead0 = orig.replace(re, (m: string, sp: string, a: string, dash?: string, b?: string, gap?: string, adj?: string, spoon?: string) => {
    // Pri pôvodnom počte porcií ostane riadok presne ako v origináli („3 lyžičky“, nie „1 lyžica“).
    // Zlomok sa len prepíše znakom („1/2“ → „½“), jednotka ostane.
    if (spoon && f === 1 && /^\s*[\d/½¼¾⅓⅔]+(?:[,.]\d+)?(\s*[-–]\s*[\d/½¼¾⅓⅔]+(?:[,.]\d+)?)?\s/.test(m))
      return m
        .replace(/(?<![\d/])([1-3])\/([234])(?![\d/])/g, (x: string, a: string, b: string) => (FRAC_GLYPH[`${a}/${b}`] ?? x))
        // Desatinná polovica či štvrtina ako znak, jednotka ostane („0,5 polievkovej lyžice“ → „½ polievkovej lyžice“).
        .replace(/(?<![\d,.])(\d+)[,.](5|25|75)(?!\d)/g, (_x: string, a: string, b: string) => (a === "0" ? "" : a) + ({ "5": "½", "25": "¼", "75": "¾" } as Record<string, string>)[b]!);
    if (spoon) return sp + scaleSpoon(numOf(a) * f, dash && b ? numOf(b) * f : null, spoon !== "lyžič", !!adj, dash ?? "–", gap ?? " ");
    if (f === 1 && !m.includes(".")) return m;
    // Štipka a vajcia sa nedelia: najmenej 1, inak celé čísla („0,5 štipka soli“ ani „1,5 vajca“ sa nepíše).
    if (WHOLE_AFTER.test(orig.slice(m.length))) {
      const x = Math.max(1, Math.round(numOf(a) * f)), y = dash && b ? Math.max(1, Math.round(numOf(b) * f)) : null;
      wholeN = y ?? x;
      return `${sp}${x}${y != null ? (dash ?? "–") + y : ""}`;
    }
    return `${sp}${fmt2(numOf(a) * f)}${dash && b ? dash + fmt2(numOf(b) * f) : ""}`;
  });
  // Podstatné meno za zaokrúhleným číslom v správnom tvare („1 vajce“, „2 žĺtky“, „5 bielkov“).
  const lead = wholeN == null ? lead0 : lead0.replace(WHOLE_NOUN, (w: string) => wholeForm(w, wholeN!));
  return metric(lead);
}

const FRAC_GLYPH: Record<string, string> = { "1/2": "½", "1/3": "⅓", "2/3": "⅔", "1/4": "¼", "3/4": "¾" };

/** Čo nasleduje za číslom, ktoré sa po prepočte zaokrúhli na celé (štipka, vajce, žĺtok, bielok). */
const WHOLE_AFTER = /^\s*(?:\S+\s+)?(?:štip|vaj|žĺt|žlt|biel)/i;

const WHOLE_NOUN = /(?<=^\s*[\d–-]+\s+(?:\S+\s+)?)(vajcia|vajce|vajec|žĺtky|žĺtok|žĺtkov|bielky|bielok|bielkov|štipky|štipka|štipiek)(?=\s|$|,|\))/;
function wholeForm(w: string, n: number): string {
  const k = n === 1 ? 0 : n <= 4 ? 1 : 2;
  const f = /^vaj/.test(w) ? ["vajce", "vajcia", "vajec"] : /^žĺt/.test(w) ? ["žĺtok", "žĺtky", "žĺtkov"] : /^biel/.test(w) ? ["bielok", "bielky", "bielkov"] : ["štipka", "štipky", "štipiek"];
  return f[k] ?? w;
}

/** 1 polievková lyžica = 3 čajové lyžičky (15 ml a 5 ml). */
const TSP_PER_TBSP = 3;

/**
 * Lyžice po prepočte tak, ako by ich napísal kuchár: zlomky namiesto desatinných čísel („½ lyžičky“, nie „0,5“),
 * menej než lyžica sa prepočíta na lyžičky („½ lyžice“ → „1½ lyžičky“), lyžičky v celých lyžiciach na lyžice
 * („6 lyžičiek“ → „2 lyžice“), lyžica na pol lyžice a lyžička na štvrť či tretinu, menej než pätina lyžičky = štipka.
 * Prívlastok („polievková“, „čajová“) ostane, len ak ho mal pôvodný riadok (skratka PL/ČL v origináli).
 */
export function scaleSpoon(lo: number, hi: number | null, tbsp: boolean, adj: boolean, dash = "–", gap = " "): string {
  let top = hi ?? lo;
  if (tbsp && top < 1) { tbsp = false; lo *= TSP_PER_TBSP; hi = hi == null ? null : hi * TSP_PER_TBSP; top *= TSP_PER_TBSP; }
  else if (!tbsp && top >= TSP_PER_TBSP && [lo, hi ?? lo].every((x) => Math.abs((x / TSP_PER_TBSP) * 2 - Math.round((x / TSP_PER_TBSP) * 2)) < 0.01)) {
    tbsp = true; lo /= TSP_PER_TBSP; hi = hi == null ? null : hi / TSP_PER_TBSP; top /= TSP_PER_TBSP;
  }
  if (!tbsp && top < 0.2) return t("kb.pinch");
  const r = (x: number) => roundSpoon(x, tbsp);
  const n1 = r(lo), n2 = hi == null ? null : r(hi);
  const word = spoonForm(n2 ?? n1, tbsp);
  return `${fracText(n1)}${n2 != null && n2 !== n1 ? dash + fracText(n2) : ""}${gap}${adj ? word : word.split(" ")[1]}`;
}

/** Lyžica na pol lyžice (najmenej ½), lyžička na štvrtiny alebo tretiny (najmenej ¼). */
function roundSpoon(x: number, tbsp: boolean): number {
  if (tbsp) return Math.max(0.5, Math.round(x * 2) / 2);
  const q = Math.round(x * 4) / 4, th = Math.round(x * 3) / 3;
  return Math.max(0.25, Math.abs(th - x) < Math.abs(q - x) - 0.001 ? th : q);
}

/** 1.5 → „1½“, 0.25 → „¼“, 2/3 → „⅔“, 2 → „2“. */
function fracText(n: number): string {
  const w = Math.floor(n + 1e-9), rest = n - w;
  const g = [[0.25, "¼"], [1 / 3, "⅓"], [0.5, "½"], [2 / 3, "⅔"], [0.75, "¾"]].find(([v]) => Math.abs((v as number) - rest) < 0.01)?.[1] as string | undefined;
  if (rest < 0.01) return String(w);
  return g ? `${w || ""}${g}` : fmt2(n);
}

/** Tvar lyžice podľa čísla (údaje receptu sú po slovensky; bez prívlastku sa použije len druhé slovo): 1 → „polievková lyžica“, 2–4 → „polievkové lyžice“, ½ či 1½ → „polievkovej lyžice“, 5 → „polievkových lyžíc“. */
function spoonForm(n: number, tbsp: boolean): string {
  const k = !Number.isInteger(n) ? 2 : n === 1 ? 0 : n >= 2 && n <= 4 ? 1 : 3;
  return (tbsp
    ? ["polievková lyžica", "polievkové lyžice", "polievkovej lyžice", "polievkových lyžíc"]
    : ["čajová lyžička", "čajové lyžičky", "čajovej lyžičky", "čajových lyžičiek"])[k] ?? "";
}

/**
 * Množstvo zo začiatku riadku suroviny („500 g“, „2 polievkové lyžice“, „1½ lyžičky“, „1 štipka“); bez jednotky
 * („3 vajcia“) len číslo s „ks“. Riadok bez čísla („soľ podľa chuti“) → null.
 */
export function leadAmount(line: string): string | null {
  const m = line.match(LEAD_AMOUNT);
  if (!m) return null;
  return m[2] ? m[0].trim() : `${m[1]!.trim()} ks`;
}
const LEAD_AMOUNT = new RegExp(
  String.raw`^\s*((?:\d{1,3}(?:[  ]\d{3})+(?!\d)|\d+ a (?:[½¼¾⅓⅔]|\d\/\d)|[\d½¼¾⅓⅔][\d,./½¼¾⅓⅔]*)(?:\s*[–-]\s*[\d½¼¾⅓⅔][\d,./½¼¾⅓⅔]*)?)\s*((?:(?:zarovnan|vrchovat|plochr)\S*\s+)?(?:(?:polievkov|čajov)\S*\s+)?(?:g|kg|ml|l|dl|ks|kus\S*|lyžic\S*|lyžíc|lyžič\S*|štipk\S*|štipiek|balíč\S*|balen\S*|bal\.?|kock\S*|kociek|plátk\S*|plátok|strúč\S*|hrs[tť]\S*|hrnč\S*|konzerv\S*|zväz\S*|vrecúšk\S*|pohár\S*|šálk\S*|šálok|kvapk\S*|tabuľk\S*|tyčink\S*|hlávk\S*|hlavičk\S*|hláv|hlav[auy]))?(?=[\s,)]|$)`,
);

/** Suroviny prepočítané na počet porcií. */
export function scaleIngredients(r: Recipe, portions: number): Ingredient[] {
  const f = portions / r.portions;
  // Vajcia a žĺtky sa pri prepočte zaokrúhlia na celé kusy.
  const whole = (ing: Ingredient) => ing.unit === "ks" && (ing.food === "vajce" || ing.food === "zltok");
  return r.ingredients.map((ing) => ({
    ...ing,
    qty: f === 1 ? ing.qty : whole(ing) ? Math.max(1, Math.round(ing.qty * f)) : roundQty(ing.qty * f, ing.unit),
  }));
}

/** Text kroku s doplnenými množstvami: {cibula} → „2 ks“. */
export function renderStep(text: string, scaled: Ingredient[]) {
  return metric(
    text.replace(/\{([^}]+)\}/g, (_, k: string) => {
      const ing = findRef(scaled, k);
      return ing ? formatAmount(ing.qty, ing.unit) : "";
    }),
  );
}
/** Surovina podľa kľúča v kroku: {ref} (napr. muka_h) alebo {potravina} bez vlastného ref. */
export const findRef = (scaled: Ingredient[], k: string) => scaled.find((x) => x.ref === k) ?? scaled.find((x) => x.food === k && !x.ref);
/** Suroviny spomenuté v kroku (pre režim varenia). */
export function stepIngredients(text: string, scaled: Ingredient[]) {
  const keys = [...new Set([...text.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]!))];
  return keys.map((k) => findRef(scaled, k)).filter((x): x is Ingredient => !!x);
}

/* ------------------------------------------------------------------ výživa
 * Referenčné príjmy (RI) podľa nariadenia EÚ 1169/2011, príloha XIII. Vláknina RI nemá.
 */
export type NutrientId = "kcal" | "fat" | "sat" | "carbs" | "sugar" | "fiber" | "protein" | "salt";
export const NUTRIENTS: { id: NutrientId; ri: number | null; idx: number; sub?: boolean }[] = [
  { id: "kcal", ri: 2000, idx: 0 },
  { id: "fat", ri: 70, idx: 4 },
  { id: "sat", ri: 20, idx: 5, sub: true },
  { id: "carbs", ri: 260, idx: 2 },
  { id: "sugar", ri: 90, idx: 3, sub: true },
  { id: "fiber", ri: null, idx: 6 },
  { id: "protein", ri: 50, idx: 1 },
  { id: "salt", ri: 6, idx: 7 },
];
export type Nutrition = {
  perPortion: Record<NutrientId, number>;
  per100: Record<NutrientId, number>;
  portionGrams: number;
  known: number;
  unknown: string[];
  skipped: string[];
};

/** Soľ do vody na cestoviny sa takmer celá vyleje – do výživy ju nepočítame. */
const skipForNutrition = (ing: Ingredient) => /do vody/.test(ing.note || "") || isFreeAmount(ing.unit);

export function recipeNutrition(r: Recipe): Nutrition {
  const total = Object.fromEntries(NUTRIENTS.map((n) => [n.id, 0])) as Record<NutrientId, number>;
  let grams = 0;
  let known = 0;
  const unknown: string[] = [];
  const skipped: string[] = [];
  for (const ing of r.ingredients) {
    if (skipForNutrition(ing)) {
      skipped.push(ingName(ing));
      continue;
    }
    const food = FOODS[ing.food];
    const g = toGrams(ing.food, ing.qty, ing.unit);
    if (!food?.n || g == null) {
      unknown.push(ingName(ing));
      if (g != null) grams += g;
      continue;
    }
    known += 1;
    const eg = g * (food.edible ?? 1); // kurča s kosťami: počíta sa len jedlá časť
    grams += eg;
    for (const n of NUTRIENTS) total[n.id] += ((food.n[n.idx] ?? 0) * eg) / 100;
  }
  const per = (d: number) => Object.fromEntries(NUTRIENTS.map((n) => [n.id, d ? total[n.id] / d : 0])) as Record<NutrientId, number>;
  return { perPortion: per(r.portions), per100: per(grams / 100), portionGrams: grams / r.portions, known, unknown, skipped };
}

export function fmtNutrient(v: number, id: NutrientId) {
  if (id === "kcal") return t("rc.n.kcalValue", { n: formatNumber(Math.round(v)) });
  const n = id === "salt" ? v : v < 10 ? Math.round(v * 10) / 10 : Math.round(v);
  return t("rc.n.gValue", { n: formatNumber(n, { maximumFractionDigits: 1 }) });
}
export const riPct = (v: number, ri: number | null) => (ri ? (v / ri) * 100 : null);

/* ------------------------------------------------------------------ spájanie surovín z košíka receptov */
export type CartEntry = { recipeId: string; portions: number };
export type Source = { recipeId: string; recipeName: string; qty: number; unit: string; note: string };
export type Row = {
  key: string; food: string | null; name: string; cat: string; qty: number; unit: string; sources: Source[]; staple: boolean;
  /**
   * Surovina z viacerých miest v rôznych jednotkách: čo chcú recepty, po jednotkách tak, ako ich píšu („150 g + 1 lyžica“,
   * „2 lyžice + podľa potreby“). qty/unit je potom spolu na nákup (prepočítané na g/ml, kde sa dá).
   */
  parts?: { qty: number; unit: string }[];
};

/** Kľúč riadku nákupu: potravina z databázy podľa kľúča, iná surovina podľa názvu („x:mangove pyre“). */
export function rowKey(ing: Pick<Ingredient, "food" | "label">) {
  return FOODS[ing.food] ? ing.food : `x:${normalizeName(ing.label || ing.food)}`;
}

/**
 * Jednotka na nákup. Kniha ukladá počet tak, ako ho píše stránka, ale s jednotkou „ks“ aj vtedy, keď nejde o kus
 * na kúpu: „4 strúčiky cesnaku“ (~670 riadkov), „4 vetvičky tymianu“, „10 lístkov bazalky“, „8 guľôčok zmrzliny“,
 * „5 cm zázvoru“, „16 cherry paradajok“. Kúpiť treba hlavičku, zväzok, vaničku, koreň či pár desiatok gramov – nie
 * 4, 10 či 16 kusov. Text receptu sa nemení; podľa slova za číslom sa len zvolí jednotka, ktorú nákup prepočíta.
 */
const SUBUNIT: [RegExp, string][] = [
  [/^vetvi[cč]/, "vetvicka"],
  [/^st[oô](nk|pk)(y|a|u)\b|^sto[np]iek\b/, "stonka"],
  [/^(l[ií]st(o?k|ky|kov|ky)|list(y|ov|u)?)$/, "list"],
  [/^gu[lľ][oô][cč]/, "gulocka"],
  [/^cm$/, "cm"],
];
export function shopUnit(ing: Pick<Ingredient, "food" | "unit" | "orig">): string {
  if (ing.unit !== "ks") return ing.unit;
  const orig = (ing.orig ?? "").toLowerCase();
  if (ing.food === "cesnak") return /hl[aá]v|hlavi/.test(orig) ? "ks" : "strucik";
  // Prvé slovo za číslom („asi 20 lístkov…“, „8 – 10 guľôčok…“, „20 kusov cherry…“).
  const word = orig.replace(/^(asi|cca\.?|približne)?[\s\d½¼¾⅓⅔.,/–-]*(ks|kus(y|ov)?)?\s*/, "").split(/[\s,(]/)[0] ?? "";
  if (ing.food === "paradajky" && word === "cherry") return "cherry";
  // „6 listov kari“, „2 bobkové listy“ – list je samotná potravina, nie časť hlávky.
  for (const [re, unit] of SUBUNIT) if (re.test(word) && !(unit === "list" && /list/.test(ing.food))) return unit;
  return "ks";
}

/**
 * Iný výrobok na nákup, než je potravina v databáze: „16 cherry paradajok“ nie sú paradajky na váhu (kupuje sa
 * vanička cherry, iná cena), „4 vetvičky tymianu“ nie sú sušený tymian z koreninovej poličky. V knihe je takých
 * riadkov 110 (cherry) a 29 (čerstvý tymian). Množstvo ostáva podľa potraviny (cherry → gramy), mení sa názov,
 * oddelenie a riadok nákupu (cherry a obyčajné paradajky sa nespoja).
 */
const fresh = (o: string, u: string) => (u === "vetvicka" || /čerstv(?!o)/.test(o)) && !/suš|drven/.test(o);
/** staple: iný tvar tej istej koreniny (mletá rasca) – ráta sa medzi zásoby rovnako ako ona. */
const VARIANTS: { food: string; test: (orig: string, unit: string) => boolean; key: string; name: string; cat: string; staple?: boolean }[] = [
  { food: "paradajky", test: (o) => /cherry|koktejl/.test(o), key: "x:cherry paradajky", name: "Cherry paradajky", cat: "produce" },
  { food: "tymian", test: (o, u) => u === "vetvicka" || /čerstv|cerstv/.test(o), key: "x:tymian cerstvy", name: "Tymian čerstvý", cat: "produce" },
  // celé ≠ mleté ≠ drvené, čerstvé ≠ sušené: v obchode sú to dva rôzne výrobky
  { food: "rasca", test: (o) => /mlet/.test(o), key: "x:rasca mleta", name: "Mletá rasca", cat: "pantry", staple: true },
  { food: "rasca", test: (o) => /drven/.test(o), key: "x:rasca drvena", name: "Drvená rasca", cat: "pantry", staple: true },
  { food: "nove_korenie", test: (o) => /mlet/.test(o), key: "x:nove korenie mlete", name: "Mleté nové korenie", cat: "pantry", staple: true },
  { food: "skorica", test: (o) => /cel[áéeýú]|tyčink/.test(o), key: "x:skorica cela", name: "Celá škorica", cat: "pantry", staple: true },
  { food: "korenie", test: (o) => /biel/.test(o), key: "x:korenie biele", name: "Biele korenie", cat: "pantry", staple: true },
  { food: "korenie", test: (o) => /farebn|4 druh/.test(o) && !/čiern/.test(o), key: "x:korenie farebne", name: "Farebné korenie", cat: "pantry", staple: true },
  { food: "mak", test: (o) => /cel[áéeýú]/.test(o), key: "x:mak cely", name: "Celý mak", cat: "pantry", staple: true },
  { food: "koriander", test: (o) => /mlet|semen/.test(o), key: "x:koriander mlety", name: "Mletý koriander", cat: "pantry" },
  { food: "rozmarin", test: (o) => /suš/.test(o), key: "x:rozmarin suseny", name: "Sušený rozmarín", cat: "pantry" },
  { food: "oregano", test: fresh, key: "x:oregano cerstve", name: "Čerstvé oregano", cat: "produce" },
  { food: "majoran", test: fresh, key: "x:majoran cerstvy", name: "Čerstvý majorán", cat: "produce" },
];
export function shopVariant(ing: Pick<Ingredient, "food" | "unit" | "orig">) {
  const orig = (ing.orig ?? "").toLowerCase();
  return VARIANTS.find((v) => v.food === ing.food && v.test(orig, shopUnit(ing))) ?? null;
}
/** Kľúč riadku nákupu pre surovinu receptu – rovnaký v nákupe aj pri riadku receptu („mám doma“, cherry ≠ paradajky). */
export const shopKey = (ing: Pick<Ingredient, "food" | "label" | "unit" | "orig">) => shopVariant(ing)?.key ?? rowKey(ing);

/**
 * Jedna surovina z viacerých miest receptu (alebo receptov) v rôznych jednotkách: „1 lyžica oleja“ do omáčky, „1 lyžica“
 * do cesta a „olivový olej“ bez množstva na potretie. V nákupe je to vždy jeden riadok – kupuje sa jedna fľaša oleja.
 * Na nákup sa sčíta, čo sa dá prepočítať na gramy (150 g + 1 lyžica masla → 165 g → 1 balenie); v poznámke ostanú
 * časti po jednotkách tak, ako ich píšu recepty („potrebné 150 g + 1 lyžica“, „2 lyžice + podľa potreby“), aby sa dali
 * nájsť v recepte a aby prepočet „1 kačica + 400 g mäsa“ nevyzeral ako „2 900 g“.
 */
function combine(foodKey: string | null, sources: Source[]): { qty: number; unit: string; parts?: { qty: number; unit: string }[] } {
  const hasAmt = (x: Source) => x.qty > 0 && !!x.unit && !isFreeAmount(x.unit);
  const amts = sources.filter(hasAmt);
  // bez množstva: „podľa chuti“ ostane, inak „podľa potreby“ (riadok receptu bez čísla, napr. olej na potretie)
  const free = [...new Set(sources.filter((x) => !hasAmt(x)).map((x) => (x.unit === "podla_chuti" ? x.unit : "podla_potreby")))];
  if (!amts.length) return free.length ? { qty: 0, unit: free[0]! } : { qty: 0, unit: sources[0]?.unit ?? "" };
  const sumIn = (src: Source[], unit: string) => ({ qty: roundQty(src.reduce((a, x) => a + x.qty, 0), unit), unit });
  const units = [...new Set(amts.map((x) => x.unit))];
  const parts = [...units.map((u) => sumIn(amts.filter((x) => x.unit === u), u)), ...free.map((u) => ({ qty: 0, unit: u }))];
  const food = foodKey ? FOODS[foodKey] : undefined;
  const conv = food ? amts.filter((x) => toGrams(foodKey, x.qty, x.unit) != null) : [];
  let buy: { qty: number; unit: string };
  if (units.length === 1) buy = parts[0]!;
  else if (food && conv.length) {
    const cu = new Set(conv.map((x) => x.unit));
    if (cu.size === 1) buy = sumIn(conv, conv[0]!.unit);
    else {
      const sum = conv.reduce((a, x) => a + toGrams(foodKey, x.qty, x.unit)!, 0);
      // Tekutiny (olej, mlieko) ostanú v ml, aby sedeli s balením „1 l“.
      const liquid = cu.has("ml") || !!food.pack?.ml;
      const unit = liquid ? "ml" : "g";
      buy = { qty: roundQty(liquid ? sum / food.dens : sum, unit), unit };
    }
  } else {
    // nič sa nedá prepočítať: na nákup jednotka, v ktorej to recepty píšu najčastejšie (gramy/ml majú prednosť)
    const score = (u: string) => (u === "g" || u === "ml" ? 1000 : 0) + amts.filter((x) => x.unit === u).length;
    const mu = units.reduce((a, u) => (score(u) > score(a) ? u : a), units[0]!);
    buy = parts.find((x) => x.unit === mu)!;
  }
  return parts.length > 1 ? { ...buy, parts } : buy;
}

/** Riadok nákupu z častí (riadkov receptov) jednej suroviny: rovnaká jednotka sa sčíta, rôzne spojí combine. */
function groupRow(key: string, food: string | null, name: string, cat: string, sources: Source[], staple: boolean): Row {
  const base = { key, food, name, cat, staple, sources };
  const units = new Set(sources.map((x) => x.unit));
  if (units.size <= 1) {
    const unit = sources[0]?.unit ?? "";
    return { ...base, unit, qty: roundQty(sources.reduce((a, x) => a + x.qty, 0), unit) };
  }
  return { ...base, ...combine(food, sources) };
}

/** Suroviny polotovarov, ktoré sa robia doma (zápražka), ako skupina pomenovaná podľa polotovaru – na nákup a „mám doma“. */
export function prepItems(ings: Ingredient[]): Ingredient[] {
  return ings.flatMap((ing) => (FOODS[ing.food]?.made && ing.how?.items?.length ? ing.how.items.map((x) => ({ ...x, group: ing.how!.title })) : []));
}

export function mergeIngredients(cart: CartEntry[], find: (id: string) => Recipe | undefined): Row[] {
  const groups = new Map<string, { food: string | null; name: string; cat: string; sources: Source[]; variant?: boolean }>();
  for (const entry of cart) {
    const r = find(entry.recipeId);
    if (!r) continue;
    for (const ing of [...scaleIngredients(r, entry.portions), ...prepItems(r.ingredients)]) {
      const food = FOODS[ing.food];
      if (food?.free || food?.made) continue; // voda sa nekupuje, zápražka sa robí doma
      const v = shopVariant(ing);
      const gk = shopKey(ing);
      if (!groups.has(gk))
        groups.set(gk, v ? { food: ing.food, name: v.name, cat: v.cat, sources: [], variant: !v.staple } : { food: food ? ing.food : null, name: ingName(ing), cat: food?.cat || "other", sources: [] });
      groups.get(gk)!.sources.push({ recipeId: r.id, recipeName: r.name, qty: ing.qty, unit: shopUnit(ing), note: ing.note || "" });
    }
  }
  const rows: Row[] = [];
  // čerstvý tymian nie je sušený z poličky – nepredpokladá sa, že ho človek má doma
  for (const [gk, g] of groups) rows.push(groupRow(gk, g.food, g.name, g.cat, g.sources, !g.variant && isStaple(g.food)));
  return rows.sort((a, b) => categoryOrder(a.cat) - categoryOrder(b.cat) || a.name.localeCompare(b.name, "sk"));
}

/* ------------------------------------------------------------------ návrh nákupu
 * Z potrebného množstva urobí položku zoznamu v tom, čo sa reálne kupuje:
 * na váhu → kg (zaokrúhlené nahor na 50 g), balené → počet balení, kusové → ks.
 */
export type BuyPlan = { name: string; cat: string; qty: number; unit: string; detail: string; buyLabel: string };

const packLabel = (p: { g?: number; ml?: number; ks?: number }) =>
  p.g ? formatAmount(p.g >= 1000 ? p.g / 1000 : p.g, p.g >= 1000 ? "kg" : "g")
  : p.ml ? formatAmount(p.ml >= 1000 ? p.ml / 1000 : p.ml, p.ml >= 1000 ? "l" : "ml")
  : formatAmount(p.ks ?? 1, "ks");

/** Koľko suroviny chcú recepty: „2 lyžice“, „2 lyžice + podľa potreby“, „150 g + 1 lyžica“. */
export function rowAmount(row: Pick<Row, "qty" | "unit" | "parts">, hasAmount = true) {
  if (row.parts) return row.parts.map((m) => formatAmount(m.qty, m.unit)).filter(Boolean).join(" + ");
  return hasAmount ? formatAmount(row.qty, row.unit) : "";
}

export function buyPlan(row: Row): BuyPlan {
  const food = row.food ? FOODS[row.food] : undefined;
  // Surovina bez množstva („ocot podľa chuti“, knedle na výber) – bez „potrebné …“ (predtým „potrebné 0 undefined“).
  const hasAmount = (row.qty > 0 && !!row.unit) || isFreeAmount(row.unit);
  const need = rowAmount(row, hasAmount);
  const name = row.name || food?.name || "";
  const cat = row.cat;
  if (isFreeAmount(row.unit)) return { name, cat, qty: 1, unit: "ks", detail: need, buyLabel: need ? `${formatAmount(1, "ks")} · ${need}` : formatAmount(1, "ks") };
  if (!food) {
    const simple = ["ks", "g", "ml"].includes(row.unit);
    return {
      name, cat,
      qty: simple ? row.qty : 1,
      unit: simple ? row.unit : "ks",
      detail: !need ? "" : simple ? t("rc.needed", { qty: need }) : need,
      buyLabel: simple ? need : `${formatAmount(1, "ks")} · ${need}`,
    };
  }
  const grams = toGrams(row.food, row.qty, row.unit);
  if (food.loose) {
    // Kus, alebo časť, ktorá sa na váhu nedá prepočítať („8 listov kapusty“, „20 lístkov šalvie“) → 1 kus (hlávka, zväzok).
    if (row.unit === "ks" || grams == null) {
      if (row.unit !== "ks") return { name, cat, qty: 1, unit: "ks", detail: need ? t("rc.needed", { qty: need }) : "", buyLabel: formatAmount(1, "ks") };
      const n = Math.ceil(row.qty);
      return { name, cat, qty: n, unit: "ks", detail: need ? t("rc.needed", { qty: need }) : "", buyLabel: formatAmount(n, "ks") };
    }
    const kg = Math.round(Math.ceil((grams ?? row.qty) / 50) * 0.05 * 100) / 100;
    // V poznámke koľko chce recept (zaokrúhlené na nákup je hore v množstve), pokyn majiteľa 29. 11.
    return { name, cat, qty: kg, unit: "kg", detail: need ? t("rc.needed", { qty: need }) : "", buyLabel: formatAmount(kg, "kg") };
  }
  if (food.pack) {
    const p = food.pack;
    let packs = 1;
    if (p.ks) {
      const pieces = row.unit === "ks" ? row.qty : grams != null && food.g ? grams / food.g : 1;
      packs = Math.max(1, Math.ceil(pieces / p.ks - 1e-9));
    } else if (p.ml) {
      const ml = row.unit === "ml" ? row.qty : grams != null ? grams / food.dens : p.ml;
      packs = Math.max(1, Math.ceil(ml / p.ml - 1e-9));
    } else if (p.g) {
      packs = Math.max(1, Math.ceil((grams ?? p.g) / p.g - 1e-9));
    }
    const label = packLabel(p);
    const buyLabel = p.ks === 1 ? formatAmount(packs, "ks") : packs > 1 ? `${formatNumber(packs)} × ${label}` : label;
    // V poznámke vždy koľko chce recept, aj keď sa rovná nákupu (pokyn majiteľa 29. 11.: jednotne pri všetkých surovinách).
    // Veľkosť balenia („250 g“) mätie – cena za kg je v riadku s cenou.
    return { name, cat, qty: packs, unit: "ks", detail: need ? t("rc.needed", { qty: need }) : "", buyLabel };
  }
  const n = row.unit === "ks" ? Math.ceil(row.qty) : food.g && grams != null ? Math.max(1, Math.ceil(grams / food.g)) : 1;
  return { name, cat, qty: n, unit: "ks", detail: need ? t("rc.needed", { qty: need }) : "", buyLabel: formatAmount(n, "ks") };
}

/** Položka do zoznamu (plan_recipes). Poznámka hovorí, na ktorý recept to je. */
export function toListEntry(row: Row) {
  const p = buyPlan(row);
  const names = [...new Set(row.sources.map((x) => x.recipeName))].join(", ");
  return {
    name: p.name,
    quantity: p.qty,
    unit: p.unit,
    category_id: p.cat,
    note: [p.detail, t("rc.forRecipe", { names })].filter(Boolean).join(" · "),
    /** presné prepojenie s receptami (shopping_list_items.recipe_keys) – poznámka je len na čítanie */
    recipes: recipeKeysOf(row),
    /** čo chce ktorý recept (shopping_list_items.needs) – z toho zoznam ukáže sekcie receptov a nákup rozpis */
    needs: needsOf(row),
  };
}

const recipeKeysOf = (row: Row) => [...new Set(row.sources.map((x) => x.recipeId))].sort();

/* ------------------------------------------------------------------ potreby receptov v položke zoznamu
 * Položka z receptov si pamätá, koľko chce ktorý recept (shopping_list_items.needs): jeden záznam za riadok
 * suroviny v recepte. Z nich sa vždy znova spočíta množstvo na kúpu (pridanie aj odobratie receptu), v zozname
 * sa ukážu po receptoch („Maslo – potrebné 1 lyžica“ pod Pizzou) a v nákupe ako rozpis pri súčte.
 */
export type Need = { r: string; n: string; k: string; f: string | null; q: number; u: string };

export const needsOf = (row: Row): Need[] => row.sources.map((x) => ({ r: x.recipeId, n: x.recipeName, k: row.key, f: row.food, q: x.qty, u: x.unit }));

/** needs z databázy (jsonb) – len platné záznamy; nič = null (vlastná alebo staršia položka). */
export function itemNeeds(item: { needs?: unknown }): Need[] | null {
  const v = item.needs;
  if (!Array.isArray(v)) return null;
  const out = v.filter((x): x is Need => !!x && typeof x === "object" && typeof (x as Need).r === "string" && (x as Need).r !== "");
  return out.length ? out.map((x) => ({ r: x.r, n: x.n ?? "", k: x.k ?? "", f: x.f && FOODS[x.f] ? x.f : null, q: Number(x.q) || 0, u: x.u ?? "" })) : null;
}

/** Riadok nákupu z uložených potrieb (bez knihy receptov – recept sa medzitým mohol zmeniť alebo zmiznúť). */
export function needsRow(name: string, cat: string, needs: Need[]): Row {
  const sources = needs.map((x) => ({ recipeId: x.r, recipeName: x.n, qty: x.q, unit: x.u, note: "" }));
  return groupRow(needs[0]?.k ?? "", needs[0]?.f ?? null, name, cat, sources, false);
}

/** Položka zoznamu z potrieb receptov: množstvo na kúpu, poznámka („potrebné … · na A, B“), recepty a potreby. */
export function needsEntry(name: string, cat: string, needs: Need[]) {
  return { ...toListEntry(needsRow(name, cat, needs)), needs };
}

/** Recepty položky v poradí, ako prišli: [{kľúč, názov}]. */
export function needRecipes(needs: Need[]) {
  const seen = new Map<string, string>();
  for (const x of needs) if (!seen.has(x.r)) seen.set(x.r, x.n);
  return [...seen].map(([key, name]) => ({ key, name }));
}

/** Koľko chce jeden recept („potrebné 1 lyžica + 150 g“, „podľa chuti“); recept bez potreby → "". */
export function recipeNeedText(name: string, cat: string, needs: Need[], key: string) {
  const own = needs.filter((x) => x.r === key);
  return own.length ? buyPlan(needsRow(name, cat, own)).detail : "";
}

/* ------------------------------------------------------------------ odporúčania „Pre teba“
 * Podľa nákupov za posledné 2 týždne: čím viac surovín receptu ste nedávno kúpili, tým vyššie.
 * Pri každom otvorení sa poradie medzi podobne dobrými zamieša, nič sa samo neotáča.
 */
const words = (s: string) => normalizeName(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 3).map((w) => w.slice(0, 5));

export function recommendations(catalog: Recipe[], recentProducts: string[], count = 5) {
  const bought = recentProducts.map(words);
  // ~20 000 surovín knihy, ale len ~400 rôznych potravín – výsledok sa pamätá podľa názvu potraviny.
  const seen = new Map<string, boolean>();
  const boughtFood = (foodName: string) => {
    let hit = seen.get(foodName);
    if (hit === undefined) {
      const w = words(foodName);
      hit = w.length > 0 && bought.some((b) => w.every((x) => b.includes(x)));
      seen.set(foodName, hit);
    }
    return hit;
  };
  const scored = catalog.map((r) => {
    const hits: string[] = [];
    for (const ing of r.ingredients) {
      const food = FOODS[ing.food];
      if (!food || isStaple(ing.food) || hits.includes(food.name) || !boughtFood(food.name)) continue;
      hits.push(food.name);
    }
    return { r, hits, score: hits.length + Math.random() * 1.5 };
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .map(({ r, hits }) => ({
      recipe: r,
      reason: hits.length ? t("rc.reasonBought", { names: hits.slice(0, 3).join(", ") }) : t("rc.reasonLong"),
    }));
}

/* ------------------------------------------------------------------ hľadanie
 * Vety ako „niečo rýchle s kuracím“ rozloží na filtre (rýchle, kuracie) a zvyšné slová.
 */
const STOP = new Set(
  "s so z zo na do a nieco chcem mam mame chut dnes obed vecera veceru recept recepty nejake nejaky nejaku pre k ku mi by som si daj uvarit varit dobre dobry co something with for i want".split(" "),
);
const stem = (w: string) => (w.length > 5 ? w.slice(0, w.length - 2) : w);

export type Filters = { cat?: string | null; meat?: string | null; time?: number | null; taste?: "sladke" | "slane" | null };

export function interpretQuery(q: string) {
  const filters: Filters = {};
  const implied: Key[] = [];
  let text = ` ${normalizeName(q)} `;
  const take = (re: RegExp, apply: () => void, label: Key) => {
    if (re.test(text)) {
      text = text.replace(re, " ");
      apply();
      implied.push(label);
    }
  };
  take(/ bez mas\w* | without meat | vegetarian\w* /, () => (filters.meat = "bez"), "rc.meat.bez");
  take(/ rychl\w* | quick\w* | fast /, () => (filters.time = 30), "rc.q.quick");
  take(/ kurac\w* | kura\w* | chicken /, () => (filters.meat = "kuracie"), "rc.meat.kuracie");
  take(/ bravc\w* | pork /, () => (filters.meat = "bravcove"), "rc.meat.bravcove");
  take(/ hovadz\w* | beef /, () => (filters.meat = "hovadzie"), "rc.meat.hovadzie");
  take(/ zverin\w* | divin\w* | game | venison /, () => (filters.meat = "zverina"), "rc.meat.zverina");
  take(/ ryb\w* | fish /, () => (filters.meat = "ryby"), "rc.meat.ryby");
  take(/ sladk\w* | sweet /, () => (filters.taste = "sladke"), "rc.taste.sladke");
  take(/ slan\w* | savoury | savory /, () => (filters.taste = "slane"), "rc.taste.slane");
  take(/ polievk\w* | soup\w* /, () => (filters.cat = "polievky"), "rk.cat.polievky");
  take(/ cestovin\w* | pasta /, () => (filters.cat = "cestoviny"), "rk.cat.cestoviny");
  take(/ salat\w* | salad\w* /, () => (filters.cat = "salaty"), "rk.cat.salaty");
  take(/ ranajk\w* | breakfast /, () => (filters.cat = "ranajky"), "rk.cat.ranajky");
  take(/ pre deti | for kids /, () => (filters.cat = "deti"), "rc.cat.deti");
  const terms = text.split(" ").filter((w) => w && !STOP.has(w)).map(stem);
  return { terms, filters, implied };
}

export function matchesTerms(r: Recipe, terms: string[]) {
  if (!terms.length) return true;
  const hay = normalizeName([r.name, categoryName(r.category), ...r.tags, ...r.ingredients.map(ingName)].join(" "));
  return terms.every((w) => hay.includes(w));
}

/** Koľko hľadaných slov je priamo v názve receptu – takéto recepty idú vo výsledkoch prvé („linecké“ → Linecké koláčiky pred cheesecakom s lineckými sušienkami). */
export function titleHits(r: Recipe, terms: string[]) {
  const name = normalizeName(r.name);
  return terms.filter((w) => name.includes(w)).length;
}

export function matchesFilters(r: Recipe, f: Filters) {
  if (f.cat && !inCategory(r, f.cat)) return false;
  if (f.meat && r.meat !== f.meat) return false;
  if (f.time && r.minutes > f.time) return false;
  if (f.taste === "sladke" && !isSweet(r)) return false;
  if (f.taste === "slane" && isSweet(r)) return false;
  return true;
}

/* ------------------------------------------------------------------ varenie */
/** Časovač len pri krokoch, kde sa čaká (dusenie, pečenie v rúre, varenie, kysnutie, odpočinok). */
const WAIT = /(dus|peč.*rúr|v rúre|var(?!.*krátko)|kysn|odpoč|nechaj|chlad|marin|simmer|bake|boil|rest|rise)/i;
export const isWait = (step: { text: string; timerMin?: number | null; wait?: boolean }) => !!step.timerMin && (step.wait ?? WAIT.test(step.text));

/** Číslovky slovom v časoch („tri až štyri minúty“, „jednu hodinu“). */
const NUMW: Record<string, number> = {
  jednu: 1, jeden: 1, jedna: 1, dve: 2, dva: 2, tri: 3, štyri: 4, päť: 5, šesť: 6, sedem: 7, osem: 8, desať: 10, dvanásť: 12,
  pätnásť: 15, dvadsať: 20, tridsať: 30, štyridsať: 40, päťdesiat: 50, šesťdesiat: 60, deväťdesiat: 90,
};
const NUM = String.raw`\d+ a \d\/\d|\d+\/\d+|\d+(?:[,.]\d+)?|${Object.keys(NUMW).join("|")}`;
const UNIT = String.raw`(minút\w*|minúty|min\b\.?|hodín|hodiny|hodinu|hod\b\.?)`;
const TIME_RE = new RegExp(
  String.raw`(?<![\p{L}\d/,.])(?:(${NUM})(?:\s*(?:[–-]|až|do)\s*(?:${NUM}))?\s*${UNIT}(?:\s+a\s+(${NUM})\s*(minút\w*|minúty))?|(hodinu a pol|hodinu a štvrť|pol\s*hodin\w*|polhodin\w*|štvrť\s*hodin\w*|štvrťhodin\w*|trištvrte\s*hodin\w*|hodinu|hodinku))(?![\p{L}])`,
  "giu",
);
const WORD_MIN: Record<string, number> = { "hodinu a pol": 90, "hodinu a štvrť": 75, hodinu: 60, hodinku: 60 };
const num = (x: string) => {
  const w = NUMW[x.toLowerCase()];
  if (w) return w;
  if (x.includes(" a ")) {
    const [a, f] = x.split(" a ");
    const [p, q] = f!.split("/");
    return Number(a) + Number(p) / Number(q);
  }
  if (x.includes("/")) return Number(x.split("/")[0]) / Number(x.split("/")[1]);
  return Number(x.replace(",", "."));
};
/** Slová okolo času, ktoré nie sú úkon („asi“, „ešte“). */
const FILL = /^(asi|približne|zhruba|cca|ešte|aspoň|najmenej|minimálne|maximálne|ďalších|ďalšie|ďalšiu|na|po|za|o|do|ich|ho|ju|to|ju|celkom|celkovo|len|už|trvá|potom|a|vždy|ešte)$/i;
export type StepTimer = { min: number; label: string };
/**
 * Všetky časy úkonov v kroku v poradí textu („nechajte hodinu kysnúť … 20 minút dokysnúť“ → 60 min kysnúť, 20 min dokysnúť).
 * Rozpätie berie dolnú hranicu („15–20 minút“ = 15). Čas v podmienke („Ak šľaháte ručne, trvá to 40 minút“) sa vynechá.
 * Bez času v texte ostáva uložený časovač kroku (vlastné recepty).
 */
export function stepTimers(text: string, fallback?: number | null): StepTimer[] {
  const out: StepTimer[] = [];
  for (const sent of text.split(/(?<=[.!?;])\s+/)) {
    if (/^(Ak|Pokiaľ|Keby|Keď\s+nemáte)\b/.test(sent) || /pred začatím|pred začiatkom/i.test(sent)) continue;
    for (const m of sent.matchAll(TIME_RE)) {
      let min: number;
      if (m[5]) {
        const w = m[5].toLowerCase().replace(/\s+/g, " ");
        min = WORD_MIN[w] ?? (/^pol/.test(w) ? 30 : /^štvrť/.test(w) ? 15 : 45);
      } else {
        min = num(m[1]!) * (/^hod/i.test(m[2]!) ? 60 : 1) + (m[3] ? num(m[3]) : 0);
      }
      min = Math.round(min);
      if (min < 1 || min > 720) continue;
      const after = sent.slice(m.index! + m[0].length).match(/^\s+([\p{L}]+)/u)?.[1];
      const before = sent.slice(0, m.index!).trim().split(/\s+/).reverse().find((w) => w && !FILL.test(w.replace(/[,()]/g, "")));
      const verb = (w?: string) => !!w && /(ť|[^o]te|me)$/i.test(w);
      const b = (before ?? "").replace(/[,()]/g, "");
      const label = (verb(after) ? after! : verb(b) ? b : "").toLowerCase();
      out.push({ min, label });
    }
  }
  return out.length ? out : fallback ? [{ min: fallback, label: "" }] : [];
}

/* ------------------------------------------------------------------ cena surovín */
/** Podiel surovín, ktorých cenu musí appka poznať, aby cenu vôbec ukázala (pokyn majiteľa 25. 11.). */
export const PRICE_COVERAGE = 0.9;
/**
 * Cena surovín len pri dostatočných údajoch: aspoň 90 % riadkov má známu cenu, inak 0 – radšej nič ako zavádzajúce
 * číslo. Riadok bez množstva („olivový olej podľa potreby“) sa ráta ako jeden bežný nákup, rovnako ako v zozname.
 */
export function fullCost(rows: { cost: number }[]) {
  if (!rows.length) return 0;
  const priced = rows.filter((x) => x.cost > 0);
  return priced.length / rows.length >= PRICE_COVERAGE ? priced.reduce((s, x) => s + x.cost, 0) : 0;
}

/* ------------------------------------------------------------------ zlúčenie so zoznamom
 * Recept pridaný do zoznamu, v ktorom už sú suroviny iných receptov: rovnaký výrobok nemá byť dvakrát
 * („Maslo · na Slimáky“ + „Maslo · na Filety“ = 2 balenia, hoci 330 g sa zmestí do dvoch 250 g… alebo jedného).
 * Položka zoznamu je jeden výrobok na kúpu; v needs si pamätá, koľko chce ktorý recept. Pridaný recept do nej
 * pridá svoje potreby (pridaný znova ich nahradí) a množstvo na kúpu sa spočíta z potrieb všetkých receptov.
 * Databáza riadok len prepíše (plan_recipes, merge_*); keď to nejde (nakupuje niekto iný), pridá samostatný riadok.
 * Staršie položky bez needs sa zlučujú a prepočítavajú ako doteraz – z kníh receptov podľa recipe_keys/poznámky.
 */
export type ListItemLite = {
  id: string; name: string; status: string; note: string | null; quantity?: number | null; unit?: string | null;
  recipe_keys?: string[] | null; needs?: unknown; category_id?: string | null;
};
export type ListPlanLite = { recipeId: string; name: string; portions: number };
export type ListEntry = Omit<ReturnType<typeof toListEntry>, "recipes" | "needs"> & {
  recipes?: string[];
  needs?: Need[];
  merge_id?: string; merge_quantity?: number; merge_unit?: string; merge_note?: string;
  merge_keys?: string[] | null; merge_expect?: string[] | null; merge_needs?: Need[];
  /** riadok už je presne taký – netreba posielať */ same?: boolean;
};

const sameName = (a: string, b: string) => normalizeName(a) === normalizeName(b);
const baseKey = (k: string) => k.split("|")[0];
const sameKeys = (a: string[] | null | undefined, b: string[] | null | undefined) => [...(a ?? [])].sort().join("|") === [...(b ?? [])].sort().join("|");
const sameNeeds = (a: Need[] | null, b: Need[]) => JSON.stringify(a ?? []) === JSON.stringify(b);

/**
 * Je položka zoznamu surovinou tohto receptu? Podľa uložených potrieb/kľúčov (needs, recipe_keys). Staršia
 * položka bez kľúčov podľa poznámky „… · na A, B“ – celý názov receptu za „na “/„for “ alebo čiarkou, nie jeho časť
 * („Palacinky“ nie je „Palacinky s džemom“).
 */
export function isForRecipe(item: { note: string | null; recipe_keys?: string[] | null; needs?: unknown }, key: string, name: string): boolean {
  const nd = itemNeeds(item);
  if (nd) return nd.some((x) => x.r === key);
  if (item.recipe_keys) return item.recipe_keys.includes(key);
  const note = item.note;
  if (!note || !name) return false;
  return ["na ", "for ", ", "].some((pre) => note.endsWith(pre + name) || note.includes(`${pre}${name}, `) || note.includes(`${pre}${name} · `));
}

/** Staršia položka (bez needs) prepočítaná z jej receptov v knihe (a pridávaných), alebo null. */
function mergedEntry(item: ListItemLite, name: string, key: string, adds: CartEntry[], listPlans: ListPlanLite[], find: (id: string) => Recipe | undefined) {
  const addIds = new Set(adds.map((a) => a.recipeId));
  const cart = [...listPlans.filter((p) => !addIds.has(p.recipeId) && isForRecipe(item, p.recipeId, p.name)).map((p) => ({ recipeId: p.recipeId, portions: p.portions })), ...adds];
  const rows = mergeIngredients(cart, find).filter((m) => (key ? baseKey(m.key) === baseKey(key) : true) && sameName(buyPlan(m).name, name));
  // Surovina je v nákupe jeden riadok (aj pri rôznych jednotkách), takže zhoda je najviac jedna.
  return rows.length === 1 ? toListEntry(rows[0]!) : null;
}

/**
 * Prepis riadku na nové potreby (merge_*) a pôvodné hodnoty na „Vrátiť“. Staršia položka (bez needs) prepočítaná
 * z knihy receptov dostane potreby tiež – ďalej sa už počíta z nich.
 */
function rewrite(it: ListItemLite, to: ReturnType<typeof needsEntry> | ReturnType<typeof toListEntry>, from: Need[] | null) {
  const blank = { name: "", quantity: 0, unit: "", category_id: "", note: "", recipes: [] as string[] };
  const merge = { merge_id: it.id, merge_quantity: to.quantity, merge_unit: to.unit, merge_note: to.note, merge_keys: to.recipes, merge_expect: it.recipe_keys ?? null, ...(to.needs?.length ? { merge_needs: to.needs } : {}) };
  const undo: ListEntry = { ...blank, merge_id: it.id, merge_quantity: it.quantity ?? 0, merge_unit: it.unit ?? "", merge_note: it.note ?? "", merge_keys: it.recipe_keys ?? null, merge_expect: to.recipes, ...(from ? { merge_needs: from } : {}) };
  return { merge, update: { ...blank, ...merge } as ListEntry, undo };
}

/** Položky do plan_recipes: nové riadky, alebo prepočet riadku, ktorý už v zozname je. */
export function listEntries(rows: Row[], adds: CartEntry[], listPlans: ListPlanLite[], items: ListItemLite[] | undefined, find: (id: string) => Recipe | undefined): ListEntry[] {
  const addIds = new Set(adds.map((a) => a.recipeId));
  const known = [...listPlans.map((p) => ({ key: p.recipeId, name: p.name })), ...adds.map((a) => ({ key: a.recipeId, name: find(a.recipeId)?.name ?? "" }))];
  const open = (items ?? []).filter((i) => i.status === "OPEN");
  return rows.map((row) => {
    const own = toListEntry(row);
    // výrobok, ktorý už v zozname je (s potrebami receptov): rovnaký kľúč výrobku
    const hit = open.find((i) => itemNeeds(i)?.some((x) => x.k === row.key));
    if (hit) {
      const had = itemNeeds(hit)!;
      const all = [...had.filter((x) => !addIds.has(x.r)), ...own.needs];
      const m = needsEntry(hit.name, row.cat, all);
      const same = Number(hit.quantity ?? 0) === m.quantity && (hit.unit ?? "") === m.unit && hit.note === m.note && sameNeeds(had, all);
      return { ...own, ...rewrite(hit, m, had).merge, ...(same ? { same } : {}) };
    }
    // staršia položka bez potrieb: podľa názvu a receptu, prepočet z knihy receptov
    const old = open.find((i) => !itemNeeds(i) && sameName(i.name, own.name) && known.some((p) => isForRecipe(i, p.key, p.name)));
    const m = old ? mergedEntry(old, own.name, row.key, adds, listPlans, find) : null;
    if (!old || !m) return own;
    const same = Number(old.quantity ?? 0) === m.quantity && (old.unit ?? "") === m.unit && old.note === m.note && (!old.recipe_keys || sameKeys(old.recipe_keys, m.recipes));
    return { ...own, ...rewrite(old, m, null).merge, ...(same ? { same } : {}) };
  });
}

/**
 * Recept preč zo zoznamu: čo sa zmaže (položky len pre tento recept), čo sa prepočíta (spoločné s inými receptami –
 * množstvo len pre zvyšné) a pôvodné hodnoty prepočtov na „Vrátiť“. Kúpené položky ostávajú (sú v košíku).
 * `only` = len tieto položky (odobratie jednej suroviny z receptu v zozname).
 */
export function recipeRemoval(
  items: (ListItemLite & { quantity: number | null; unit: string | null })[],
  removed: { key: string; name: string },
  listPlans: ListPlanLite[],
  find: (id: string) => Recipe | undefined,
  only?: Set<string>,
) {
  const rest = listPlans.filter((p) => p.recipeId !== removed.key);
  const del: string[] = [];
  const updates: ListEntry[] = [];
  const undo: ListEntry[] = [];
  const kept: { id: string; name: string; others: string[] }[] = [];
  for (const it of items) {
    if (it.status !== "OPEN" || (only && !only.has(it.id)) || !isForRecipe(it, removed.key, removed.name)) continue;
    const nd = itemNeeds(it);
    if (nd) {
      const left = nd.filter((x) => x.r !== removed.key);
      if (!left.length) {
        del.push(it.id);
        continue;
      }
      const r = rewrite(it, needsEntry(it.name, it.category_id ?? "other", left), nd);
      updates.push(r.update);
      undo.push(r.undo);
      kept.push({ id: it.id, name: it.name, others: needRecipes(left).map((x) => x.name) });
      continue;
    }
    // staršia položka: spoločná s iným receptom zo zoznamu sa prepočíta z knihy, inak sa zmaže
    const others = rest.filter((p) => isForRecipe(it, p.recipeId, p.name));
    const m = others.length ? mergedEntry(it, it.name, "", [], rest, find) : null;
    if (!others.length) del.push(it.id);
    else if (m) {
      const r = rewrite(it, m, null);
      updates.push(r.update);
      undo.push(r.undo);
      kept.push({ id: it.id, name: it.name, others: others.map((p) => p.name) });
    } else kept.push({ id: it.id, name: it.name, others: others.map((p) => p.name) });
  }
  return { del, updates, undo, kept };
}

/** Zmazaná položka (remove_list_recipe → removed) späť do zoznamu pri „Vrátiť“. */
export function restoreEntry(x: { name: string; quantity: number | null; unit: string | null; note: string | null; category_id: string; recipe_keys?: string[] | null; needs?: unknown }): ListEntry {
  const nd = itemNeeds(x);
  return { name: x.name, quantity: x.quantity ?? 1, unit: x.unit ?? "", category_id: x.category_id, note: x.note ?? "", recipes: x.recipe_keys ?? undefined, ...(nd ? { needs: nd } : {}) };
}
