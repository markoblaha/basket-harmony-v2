/**
 * Jadro prekladov. Slovníky sú ploché objekty s typovanými kľúčmi
 * ("more.title"), takže preklep v kľúči alebo chýbajúci anglický text
 * zastaví `npm run typecheck`, nie až používateľa v appke.
 *
 *  t("more.title")                       -> "Viac" / "More"
 *  t("more.removeMember", { name })      -> parametre sú v texte ako {name}
 *  tn("receipts.count", 3)               -> množné číslo (slovenčina má 3 tvary)
 *
 * Slovenčina je zdroj pravdy: parametre `t()` sa odvodzujú z jej textu.
 * Zhodu anglických textov (rovnaké kľúče aj parametre) stráži test i18n.test.ts.
 */
import { sk } from "./sk";

export type Locale = "sk" | "en";
export const LOCALES: readonly Locale[] = ["sk", "en"];

export type Key = keyof typeof sk;
type Dict = typeof sk;

/** "Odobrať {name}" -> "name" */
type ParamNames<S> = S extends `${string}{${infer P}}${infer Rest}` ? P | ParamNames<Rest> : never;
/** Rozdeľuje sa po kľúčoch: pri konkrétnom kľúči sú parametre povinné, pri zväzku kľúčov (dynamický kľúč) nie. */
type Args<K extends Key> = K extends Key
  ? [ParamNames<Dict[K]>] extends [never]
    ? []
    : [params: { [P in ParamNames<Dict[K]>]: string | number }]
  : never;

/** "plural.items" ak existuje kľúč "plural.items.other" */
export type PluralBase = { [K in Key]: K extends `${infer B}.other` ? B : never }[Key];

// Angličtina sa stiahne až keď ju niekto používa (loadLocale) – slovenský štart je o ~40 kB menší.
const DICTS: Partial<Record<Locale, Record<string, string>>> & { sk: Record<string, string> } = { sk };

/** Pripraví slovník jazyka (anglický sa stiahne zvlášť). Pri chybe ostane slovenčina. */
export async function loadLocale(locale: Locale): Promise<void> {
  if (locale === "en" && !DICTS.en) DICTS.en = (await import("./en")).en;
}
const STORAGE_KEY = "bh.locale";

/** Jazyk, v ktorom sa práve vykresľuje (nastavuje ho I18nProvider). */
let current: Locale = readStoredLocale();

export function readStoredLocale(): Locale {
  try {
    return localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "sk";
  } catch {
    return "sk"; // súkromný režim alebo prostredie bez prehliadača (testy)
  }
}

export function persistLocale(locale: Locale) {
  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    /* súkromný režim prehliadača – jazyk platí do zatvorenia */
  }
}

export const getLocale = (): Locale => current;
export function setActiveLocale(locale: Locale) {
  current = locale;
}

function lookup(key: string, locale: Locale = current): string {
  return DICTS[locale]?.[key] ?? DICTS.sk[key] ?? key;
}

function interpolate(text: string, params?: Record<string, string | number>): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in params ? String(params[name]) : whole));
}

/** Zistí, či slovník pozná kľúč zložený za behu (napr. `error.${code}`). */
export function hasKey(key: string): key is Key {
  return key in DICTS.sk;
}

export function t<K extends Key>(key: K, ...args: Args<K>): string {
  return interpolate(lookup(key), args[0] as Record<string, string | number> | undefined);
}

const pluralRules = new Map<string, Intl.PluralRules>();
function pluralCategory(n: number): Intl.LDMLPluralRule {
  const tag = intlTag();
  let rules = pluralRules.get(tag);
  if (!rules) pluralRules.set(tag, (rules = new Intl.PluralRules(tag)));
  return rules.select(n);
}

/**
 * Množné číslo. Slovník má pre základ tvary `.one`, `.few` (len slovenčina) a `.other`;
 * chýbajúci tvar spadne na `.other`. V texte je počet ako {n}.
 */
export function tn(base: PluralBase, n: number, params?: Record<string, string | number>): string {
  const dict = DICTS[current] ?? DICTS.sk;
  const specific = `${base}.${pluralCategory(n)}`;
  const key = specific in dict ? specific : `${base}.other`;
  return interpolate(lookup(key), { n: formatNumber(n), ...params });
}

// ------------------------------------------------------------------ formátovanie
/** Štandard čísel a dátumov: slovenčina "1 234,50 €", angličtina v európskej podobe "€1,234.50". */
export const intlTag = () => (current === "sk" ? "sk-SK" : "en-GB");

// Formátovače si pamätáme: toLocaleString(…) vytvára nový pri každom volaní a v zozname so stovkami
// čísel a dátumov to na telefóne citeľne brzdí každé prekreslenie.
const numberFormats = new Map<string, Intl.NumberFormat>();
const dateFormats = new Map<string, Intl.DateTimeFormat>();
function numberFormat(options?: Intl.NumberFormatOptions) {
  const key = intlTag() + JSON.stringify(options ?? {});
  let f = numberFormats.get(key);
  if (!f) numberFormats.set(key, (f = new Intl.NumberFormat(intlTag(), options)));
  return f;
}
function dateFormat(options: Intl.DateTimeFormatOptions) {
  const key = intlTag() + JSON.stringify(options);
  let f = dateFormats.get(key);
  if (!f) dateFormats.set(key, (f = new Intl.DateTimeFormat(intlTag(), options)));
  return f;
}

/** Desatinná čiarka/bodka aktuálneho jazyka (pre rýchlu cestu nižšie). */
const decimalSep = new Map<string, string>();
function decSep() {
  const tag = intlTag();
  let d = decimalSep.get(tag);
  if (d === undefined) decimalSep.set(tag, (d = new Intl.NumberFormat(tag).format(1.5).replace(/\d/g, "")));
  return d;
}

export function formatNumber(n: number, options?: Intl.NumberFormatOptions): string {
  // Rýchla cesta pre bežné čísla v receptoch (množstvá surovín, menej ako 1000 – bez oddeľovača tisícov):
  // volá sa desaťtisíckrát pri výpočte cien knihy a Intl je na telefóne pomalý. Výsledok je zhodný s Intl.
  if (n >= 0 && n < 1000) {
    const keys = options ? Object.keys(options) : [];
    if (keys.length === 0 || (keys.length === 1 && keys[0] === "maximumFractionDigits")) {
      const max = options?.maximumFractionDigits ?? 3; // predvolené Intl: najviac 3 desatinné miesta
      if (max >= 0 && max <= 3) {
        const p = 10 ** max;
        const r = Math.round(n * p) / p;
        if (r < 1000) return String(r).replace(".", decSep());
      }
    }
  }
  return numberFormat(options).format(n);
}

const moneyFormats = new Map<string, Intl.NumberFormat>();
export function formatEuro(n: number): string {
  const tag = intlTag();
  let f = moneyFormats.get(tag);
  if (!f) moneyFormats.set(tag, (f = new Intl.NumberFormat(tag, { style: "currency", currency: "EUR" })));
  return f.format(n);
}

/** Dátum „19. 9.“ sa nikdy nerozdelí na dva riadky (pevná medzera medzi dňom a mesiacom). */
const glue = (s: string) => s.replace(/(\d\.) (?=\d)/g, "$1\u00a0");

/** Dátum alebo čas z `Date`/ISO reťazca s plným časom (v časovom pásme zariadenia). */
export function formatDateTime(value: Date | string | number, options: Intl.DateTimeFormatOptions): string {
  return glue(dateFormat(options).format(new Date(value)));
}

/** Čistý dátum "2026-09-13" bez posunu časového pásma. */
export function formatCalendarDate(iso: string, options: Intl.DateTimeFormatOptions): string {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return glue(dateFormat({ ...options, timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d))));
}
