/**
 * Rozpoznanie napísanej položky a odhad ceny – prenesené z mockupu (prototyp/src/logic.js resolveName,
 * refinements, unitPrice, groupPrice, estimate) na skutočné produkty domácnosti (item_catalog v DB).
 *
 * Pravidlo majiteľa: appka nič nedomýšľa, rozhoduje len to, čo je napísané:
 *  1. značka („radegast“, „plzeň“) → cena len z nákupov tejto značky (jej hlavného druhu),
 *  2. všeobecná položka („pivo“, „smotana“, „chleba“) → priemer nákupov všetkých druhov tejto veci
 *     v rovnakej kategórii (telové mlieko nie je mlieko),
 *  3. druh („svetlé pivo 12°“, „kyslá smotana 16 %“) → len nákupy tohto druhu,
 *  inak sa položka pridá presne tak, ako je napísaná, bez ceny.
 */
import { formatNumber } from "@/i18n";
import type { ShopKind } from "./shopPrices";

/**
 * Nákup z bločku (item_catalog): d deň, s obchod, k kľúč obchodu, t zaplatené za riadok, q množstvo
 * (počet balení, pri váženom kg/l), u jednotka (ks | kg | l), p cena za balenie (pri váženom za kg/l), a akcia,
 * z záloha za 1 balenie (riadok zálohy hneď za výrobkom na bločku). Samotné zálohy medzi nákupmi nie sú (DB _price_facts).
 */
export type Buy = { d: string; s: string; k?: string | null; t: number; q: number | null; u: string; p?: number | null; a?: boolean; z?: number | null };
export type CatProduct = {
  id: string;
  name: string;
  kind: string | null;
  brand: string | null;
  category_id: string;
  size_value: number | null;
  size_unit: string | null;
  buys: Buy[];
};

export type Level = "general" | "kind" | "brand";
export type Resolved = {
  level: Level;
  /** Názov položky v zozname. */
  label: string;
  category: string;
  /** Produkty, z ktorých nákupov sa ráta cena. */
  members: CatProduct[];
  /** Pri všeobecnej položke počet druhov, pri značke jej meno. */
  kinds: number;
  brand?: string;
};

/** Text bez diakritiky, malými písmenami; ponechá číslice, ° a %. */
export const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9°% ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const FILL = new Set(["pre", "bez", "alebo", "nejake", "nejaky", "nejaku", "ten", "tie", "ako"]);
/** Široké slová – samé o sebe nie sú položka s cenou (ostanú ako text). */
const BROAD = new Set(["maso", "masa", "ovocie", "zelenina", "zeleninu", "pecivo", "napoj", "napoje", "sladkosti", "drogeria", "kozmetika", "potraviny"]);
/** Hovorové tvary → slovo z názvu produktu („chleba“ = chlieb). */
const SYN: Record<string, string> = { chleba: "chlieb", chlebik: "chlieb", krumple: "zemiaky", zemiacky: "zemiaky", mliecko: "mlieko", zemle: "zemla", zemlicky: "zemla" };
/** Značky, ktoré ľudia volajú inak ako na bločku. */
const BRAND_ALIAS: Record<string, string[]> = {
  "pilsner urquell": ["plzen", "plzne", "plzni", "plzenske", "plzensky", "plzenskeho", "pilsner", "prazdroj"],
  "velkopopovicky kozel": ["kozel", "kozla", "kozlik"],
  staropramen: ["smichov"],
  "capri sun": ["caprisun"],
};

const isNum = (w: string) => /^\d+([.,]\d+)?$/.test(w);
const words = (s: string) => norm(s).split(" ").filter(Boolean);
/** Slová, podľa ktorých sa rozhoduje (bez čísel a výplňových slov). */
export const typedWords = (text: string) =>
  words(text)
    .filter((w) => w.length > 2 && !FILL.has(w) && !isNum(w))
    .map((w) => SYN[w] ?? w);
// rovnaké pravidlo ako typedWords (slová do 2 písmen sa nepíšu ani nerozlišujú – „Smotana na varenie“ = smotana varenie)
const qual = (toks: string[]) => toks.filter((t) => t.length > 2 && !FILL.has(t) && !isNum(t) && t !== "%");

/**
 * Zhoda slov: rovnaké slovo = 2, iný pád toho istého slova („mlieka“/„mlieko“, „banán“/„banány“) = 1.
 * Prídavné meno nie je to isté („smotanová nátierka“ nie je smotana).
 */
export function wordScore(w: string, t: string): number {
  if (w === t) return 2;
  if (w.length < 4 || t.length < 4 || Math.abs(w.length - t.length) > 1) return 0;
  const n = Math.max(4, Math.min(w.length, t.length) - 2);
  return w.slice(0, n) === t.slice(0, n) ? 1 : 0;
}
const hits = (w: string, toks: string[]) => toks.some((t) => wordScore(w, t) > 0);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

type Group = { key: string; label: string; toks: string[]; members: CatProduct[]; category: string; count: number };
type BrandGroup = Group & { aliases: string[] };

export type ItemCatalog = {
  products: CatProduct[];
  kinds: Group[];
  names: Group[];
  brands: BrandGroup[];
  /** Ceny e-shopu pre položky bez bločku (shop_catalog); bez nich odhad funguje len z bločkov. */
  shop?: ShopKind[];
};

function groupBy(products: CatProduct[], keyOf: (p: CatProduct) => string | null, labelOf: (p: CatProduct) => string): Group[] {
  const m = new Map<string, CatProduct[]>();
  for (const p of products) {
    const k = keyOf(p);
    if (!k) continue;
    const arr = m.get(k) ?? [];
    arr.push(p);
    m.set(k, arr);
  }
  return [...m.entries()].map(([key, members]) => {
    const cats = new Map<string, number>();
    for (const p of members) cats.set(p.category_id, (cats.get(p.category_id) ?? 0) + 1 + p.buys.length);
    const category = [...cats.entries()].sort((a, b) => b[1] - a[1])[0]![0];
    const top = [...members].sort((a, b) => b.buys.length - a.buys.length)[0]!;
    return { key, label: labelOf(top), toks: words(labelOf(top)), members, category, count: members.reduce((a, p) => a + p.buys.length, 0) };
  });
}

export function buildCatalog(products: CatProduct[]): ItemCatalog {
  const kinds = groupBy(products, (p) => norm(p.kind || p.name) || null, (p) => p.kind || p.name);
  const names = groupBy(products, (p) => norm(p.name) || null, (p) => p.name);
  const productToks = new Set(products.flatMap((p) => words(`${p.name} ${p.kind ?? ""}`)));
  const brands = groupBy(products, (p) => (p.brand ? norm(p.brand) : null), (p) => p.brand!).map((b) => ({
    ...b,
    // slovo, ktoré je aj v názve produktu („Kofola“), patrí produktu, nie značke
    aliases: [...new Set([...b.toks.filter((t) => t.length > 2 && !productToks.has(t)), ...(BRAND_ALIAS[b.key] ?? [])])],
  }));
  return { products, kinds, names, brands };
}

/** Slovo s diakritikou: rovnaké slovo z názvov produktov („svetle“ → „svetlé“), inak tak, ako bolo napísané. */
function origWord(labels: string[], text: string, w: string): string {
  for (const l of labels) for (const x of l.split(/[\s,()/]+/)) if (norm(x) === w) return x.toLowerCase();
  for (const x of text.split(/\s+/)) if (norm(x) === w || SYN[norm(x)] === w) return x.toLowerCase();
  return w;
}

/** Značka v inom páde („Milku“ = Milka). Prísnejšie než pri druhoch: „šalotka“ nie je značka Saloos. */
const sameStem = (w: string, a: string) => {
  const n = Math.min(w.length, a.length) - 1;
  return wordScore(w, a) > 0 && w.slice(0, n) === a.slice(0, n);
};

function brandMatch(c: ItemCatalog, ws: string[]): Resolved | null {
  let best: { b: BrandGroup; members: CatProduct[]; sc: number; rest: string[] } | null = null;
  for (const b of c.brands) {
    const bw = ws.filter((w) => b.aliases.some((a) => w === a || (w.length >= 5 && sameStem(w, a))));
    if (!bw.length) continue;
    const rest = ws.filter((w) => !bw.includes(w));
    let members = b.members.filter((p) => rest.every((w) => hits(w, words(`${p.name} ${p.kind ?? ""}`))));
    if (!members.length) continue;
    if (!rest.length) {
      // bez upresnenia: hlavný druh značky (Staropramen = pivo, nie nealko)
      const kc = new Map<string, number>();
      for (const p of members) kc.set(norm(p.kind || p.name), (kc.get(norm(p.kind || p.name)) ?? 0) + 1 + p.buys.length);
      const main = [...kc.entries()].sort((a, x) => x[1] - a[1])[0]![0];
      members = members.filter((p) => norm(p.kind || p.name) === main);
    }
    const sc = bw.length * 2 + rest.length;
    if (!best || sc > best.sc) best = { b, members, sc, rest };
  }
  if (!best) return null;
  const extra = best.rest.map((w) => origWord(best!.members.map((p) => p.name), "", w));
  return { level: "brand", label: [best.b.label, ...extra].join(" "), category: best.b.category, members: best.members, kinds: 1, brand: best.b.label };
}

/**
 * Všeobecná položka: druhy, ktoré obsahujú všetky napísané slová, v kategórii hlavného druhu.
 * Keď také slovo nie je v žiadnom druhu, hľadá sa v názvoch produktov („kofola“ → Kofola Cirkulka).
 */
/**
 * Hlava názvu výrobku: slová pred prvou predložkou. „Bageta s maslom a cesnakom“ je bageta, nie maslo;
 * „Jogurt s jahodami“ nie sú jahody (audit 29. 11.: „Maslo“ sa odhadovalo z bagety).
 */
const PREP = new Set(["s", "so", "z", "zo", "na", "v", "vo", "bez", "do", "pre", "k", "ku", "od", "po"]);
const headToks = (toks: string[]) => {
  const i = toks.findIndex((t, k) => k > 0 && PREP.has(t));
  return i < 0 ? toks : toks.slice(0, i);
};

function generalFor(c: ItemCatalog, ws: string[]): { prim: Group; members: Group[] } | null {
  let cands = c.kinds.filter((k) => ws.every((w) => hits(w, k.toks)));
  if (!cands.length) cands = c.names.filter((k) => ws.every((w) => hits(w, headToks(k.toks))));
  if (!cands.length) return null;
  const exact = (k: Group) => (qual(k.toks).length === ws.length && ws.every((w) => k.toks.includes(w)) ? 1 : 0);
  const head = (k: Group) => (ws.some((w) => wordScore(w, qual(k.toks)[0] ?? "") > 0) ? 1 : 0);
  const prim = [...cands].sort((a, b) => exact(b) - exact(a) || head(b) - head(a) || b.count - a.count || a.toks.length - b.toks.length)[0]!;
  return { prim, members: cands.filter((k) => k.category === prim.category) };
}

/** Hlavné rozhodnutie: čo znamená napísaný názov (bez množstva). null = pridá sa presne takto, bez ceny. */
export function resolveName(c: ItemCatalog, text: string): Resolved | null {
  const ws = typedWords(text);
  if (!ws.length) return null;
  if (ws.length === 1 && BROAD.has(ws[0]!)) return null;
  const br = brandMatch(c, ws);
  if (br) return br;
  const g = generalFor(c, ws);
  const exactKind = g && qual(g.prim.toks).length === ws.length && ws.every((w) => g.prim.toks.some((t) => wordScore(w, t) > 0));
  // druh: napísané všetky rozlišujúce slová jeho názvu
  if (!exactKind) {
    const exact = c.names.filter((n) => {
      const q = qual(n.toks);
      return q.length > 0 && ws.every((w) => hits(w, n.toks)) && q.every((t) => ws.some((w) => wordScore(w, t) > 0));
    });
    if (exact.length) {
      const sc = (n: Group) => ws.reduce((a, w) => a + Math.max(...n.toks.map((t) => wordScore(w, t)), 0), 0) * 10 - qual(n.toks).length + Math.min(n.count, 9) / 10;
      const n = exact.sort((a, b) => sc(b) - sc(a))[0]!;
      return { level: "kind", label: n.label, category: n.category, members: n.members, kinds: 1 };
    }
  }
  // Všeobecná položka len pri druhu, ktorý sa presne tak volá („mlieko“ = druh Mlieko). Druh s ďalšími slovami
  // („Jahody sušené mrazom“, „Kokosové mlieko“, „Kyslá smotana“) je iný výrobok – appka ho sama nepriradí (ani cenu),
  // ponúkne ho len ako návrh na výber (pokyn majiteľa 2. 12. 2026: jahody ≠ jahody sušené mrazom).
  if (!g || !exactKind) return null;
  const same = (k: Group) => qual(k.toks).length === ws.length && ws.every((w) => k.toks.some((t) => wordScore(w, t) > 0));
  const members = g.members.filter(same).flatMap((k) => k.members);
  if (exactKind && new Set(members.map((p) => norm(p.name))).size === 1) {
    // jediný druh (napr. „kyslá smotana“ = Kyslá smotana 16 %) – cena ako pri druhu
    return { level: "kind", label: g.prim.label, category: g.prim.category, members, kinds: 1 };
  }
  const labels = [g.prim.label, ...members.map((p) => p.name)];
  const label = exactKind ? g.prim.label : cap(ws.map((w) => origWord(labels, text, w)).join(" "));
  return { level: "general", label, category: g.prim.category, members, kinds: new Set(members.map((p) => norm(p.name))).size };
}

/** Spresnenie všeobecnej položky: konkrétne druhy (názvy produktov) a značky, od najkupovanejších. */
export function refinements(c: ItemCatalog, r: Resolved | null, n = 6): Resolved[] {
  if (!r || r.level !== "general") return [];
  const ids = new Set(r.members.map((p) => p.id));
  const kinds = c.names
    .filter((g) => g.members.some((p) => ids.has(p.id)))
    .sort((a, b) => b.count - a.count)
    .map((g) => ({ level: "kind" as const, label: g.label, category: g.category, members: g.members, kinds: 1 }));
  const brands = c.brands
    .filter((b) => b.members.some((p) => ids.has(p.id)))
    .sort((a, b) => b.count - a.count)
    .map((b) => ({ level: "brand" as const, label: b.label, category: b.category, members: b.members.filter((p) => ids.has(p.id)), kinds: 1, brand: b.label }));
  const out: Resolved[] = [];
  for (const x of [...kinds, ...brands]) if (norm(x.label) !== norm(r.label) && !out.some((o) => norm(o.label) === norm(x.label))) out.push(x);
  return out.slice(0, n);
}

/** Kategórie jedla a pitia – pri rovnakej zhode idú pred drogériou („mlie“ → mlieko pred telovým mliekom). */
const FOOD = new Set(["alcohol", "bakery", "beverages", "breakfast", "dairy_eggs", "deli_chilled", "frozen", "groceries", "meat_fish", "pantry", "produce", "snacks_sweets"]);

/** Iné položky podľa začiatku písaného slova („smot“ → Smotana, Kyslá smotana…). */
export function searchNames(c: ItemCatalog, text: string, n = 5): Resolved[] {
  const t = norm(text).replace(/\b\d+([.,]\d+)?\b/g, "").trim();
  if (t.length < 2) return [];
  const ws = t.split(" ").filter(Boolean);
  const found = c.names
    .map((g) => {
      const base = norm(g.label).startsWith(t) ? 10 : ws.every((w) => g.toks.some((x) => x.startsWith(w))) ? 6 : 0;
      return { g, s: base && base + (FOOD.has(g.category) ? 1 : 0) + Math.min(g.count, 9) / 10 };
    })
    .filter((x) => x.s > 0);
  if (!found.length) return [];
  // iná kategória ako najlepšia zhoda ide nižšie – hľadá sa tá istá vec, nie len rovnaké slovo
  const best = found.reduce((a, b) => (b.s > a.s ? b : a));
  return found
    .map((x) => ({ g: x.g, s: x.g.category === best.g.category ? x.s : x.s - 3 }))
    .sort((a, b) => b.s - a.s)
    .slice(0, n)
    .map(({ g }) => ({ level: "kind" as const, label: g.label, category: g.category, members: g.members, kinds: 1 }));
}

/** Preklep v jednom slove („zemaky“ → Zemiaky?) – ponúkne sa, nič sa nemení samo. */
export function typoFix(c: ItemCatalog, text: string): Resolved | null {
  const ws = typedWords(text);
  if (ws.length !== 1 || ws[0]!.length < 4 || BROAD.has(ws[0]!) || resolveName(c, text)) return null;
  const w = ws[0]!;
  // pri rovnakej vzdialenosti vyhrá kratší (všeobecnejší) názov: „mleko“ → Mlieko, nie Telové mlieko
  let best: { g: Group; d: number; len: number } | null = null;
  for (const g of c.kinds) {
    const len = qual(g.toks).length;
    for (const t of qual(g.toks)) {
      if (Math.abs(t.length - w.length) > 2) continue;
      const d = editDist(w, t);
      if (d > 0 && d <= (w.length > 6 ? 2 : 1) && (!best || d < best.d || (d === best.d && (len < best.len || (len === best.len && g.count > best.g.count)))))
        best = { g, d, len };
    }
  }
  return best ? resolveName(c, best.g.label) : null;
}

/** Hovorové mená značiek s pravopisom (nie sú v názvoch produktov). */
const ALIAS_SPELL: Record<string, string> = {
  plzen: "Plzeň", plzne: "Plzne", plzni: "Plzni", prazdroj: "Prazdroj", pilsner: "Pilsner",
  smichov: "Smíchov", kozel: "Kozel", kozla: "Kozla", kozlik: "Kozlík",
};

/** Slovník pravopisu: slovo bez diakritiky → správny tvar (z názvov produktov, druhov a značiek) a počet nákupov. */
function vocab(c: ItemCatalog): Map<string, { w: string; n: number }> {
  const m = new Map<string, { w: string; n: number }>();
  const put = (raw: string, n: number, keepCase: boolean) => {
    raw.split(/[\s,()/]+/).forEach((x, i) => {
      const k = norm(x);
      if (!k || k.includes(" ") || isNum(k) || k.length < 2) return;
      // prvé slovo názvu má veľké písmeno len kvôli začiatku vety; ďalšie veľké = vlastné meno („Pivo Smíchov“)
      const w = keepCase || (i > 0 && /^\p{Lu}/u.test(x)) ? x : x.toLowerCase();
      const old = m.get(k);
      // slovo z názvu produktu (malé) má prednosť pred značkou; inak častejšie kupované
      if (!old) m.set(k, { w, n });
      else old.n += n;
    });
  };
  for (const p of c.products) {
    put(p.name, p.buys.length + 1, false);
    if (p.kind) put(p.kind, p.buys.length + 1, false);
  }
  for (const p of c.products) if (p.brand) put(p.brand, p.buys.length + 1, true);
  return m;
}
const vocabCache = new WeakMap<ItemCatalog, Map<string, { w: string; n: number }>>();

/**
 * Napísaný názov s opraveným pravopisom – nič iné sa nemení (pravidlo majiteľa 11. 11.: Enter pridá to, čo je
 * napísané; návrhy sú na to, aby si človek vybral iný produkt). Doplní sa len diakritika podľa názvov produktov
 * („svetle pivo“ → „Svetlé pivo“, „plzen“ → „Plzeň“) a veľké písmeno na začiatku. Slová sa NEVYMIEŇAJÚ za podobné
 * (žiadne „masl“ → „Mäso“); neznáme slovo ostane presne tak, ako je napísané.
 */
export function spellFix(c: ItemCatalog | null | undefined, text: string): { text: string; typo: boolean } {
  const raw = text.trim().replace(/\s+/g, " ");
  if (!raw) return { text: "", typo: false };
  if (!c) return { text: cap(raw), typo: false };
  let v = vocabCache.get(c);
  if (!v) vocabCache.set(c, (v = vocab(c)));
  const out = raw.split(" ").map((x) => {
    const k = norm(x);
    if (!k || k.includes(" ") || /\d/.test(x)) return x;
    // len ak sa slovo líši iba diakritikou alebo veľkosťou písmen
    const known = v!.get(k)?.w ?? ALIAS_SPELL[k];
    return known && norm(known) === k ? known : x;
  });
  return { text: cap(out.join(" ")), typo: false };
}

export function editDist(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)] as number[]);
  for (let j = 1; j <= b.length; j++) dp[0]![j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i]![j] = Math.min(dp[i - 1]![j]! + 1, dp[i]![j - 1]! + 1, dp[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length]![b.length]!;
}

/* ------------------------------------------------------------------ ceny */
const DAY = 86_400_000;
const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};
const isWeighed = (b: Buy) => /^(kg|g|l|ml)$/i.test(b.u);
/** Cena za balenie (pri váženom za kg/l) – z DB, pri starších dátach dopočítaná. */
const packPrice = (b: Buy) => (b.p != null && b.p > 0 ? b.p : b.t / Math.max(isWeighed(b) ? 0.001 : 1, b.q ?? 1));
const RECENT = 120 * DAY;
/** Staršie nákupy (do roka) – len keď za 120 dní žiadny nie je; cena sa označí ako stará. */
const OLD = 365 * DAY;

export type Price = {
  /** Cena za balenie (alebo za kg pri váženom tovare). */
  up: number;
  /** Najlacnejší a najdrahší výrobok položky (rovnaký obchod, ak tam boli nákupy). */
  min: number;
  max: number;
  /** Počet nákupov vybraného výrobku. */
  k: number;
  /** Zachované kvôli starším obrazovkám – priemer sa už nepoužíva. */
  avg: false;
  /** Obchod, z ktorého je cena. */
  store: string | null;
  /** Cena je z obchodu zoznamu. */
  same: boolean;
  /** Výrobok, s ktorým odhad počíta („Pilos Maslo 82 %“). */
  product: CatProduct;
  /** Deň nákupu, z ktorého je cena. */
  date: string;
  /** Cenu poznáme len z akcie. */
  promo: boolean;
  /** Cena je staršia ako 120 dní (za ten čas výrobok nikto nekúpil). */
  stale: boolean;
  /** Vážený tovar – cena je za kg (l). */
  weighed: boolean;
  /** Nákupy vybraného výrobku (zoradené od najstaršieho), z ktorých sa ráta bežný nákup a záloha. */
  buys: Buy[];
  history: { d: string; s: string; p: number }[];
  /** Cena nie je z bločku, ale z e-shopu (shopPrices.ts). */
  shop?: boolean;
  /** Cena e-shopu bola naozaj upravená (od 8 porovnateľných druhov z bločkov). */
  shopAdjusted?: boolean;
};

/** Krátky popis výrobku pri položke: „Pilos 250 g“, „Radegast 0,5 l“. */
export function productTag(p: CatProduct): string {
  const size = p.size_value && p.size_unit
    ? p.size_unit === "g" ? (p.size_value >= 1000 ? `${formatNumber(p.size_value / 1000)} kg` : `${p.size_value} g`)
      : p.size_unit === "ml" ? (p.size_value >= 1000 ? `${formatNumber(p.size_value / 1000)} l` : p.size_value % 100 === 0 && p.size_value >= 250 ? `${formatNumber(p.size_value / 1000)} l` : `${p.size_value} ml`)
      : `${p.size_value} ks`
    : null;
  return [p.brand || p.name, size].filter(Boolean).join(" ");
}

/**
 * Cena položky (pravidlo 12. 11. 2026): nie priemer „masla“, ale cena masla, ktoré naozaj kupuješ,
 * v obchode, kam ideš.
 *  1. výrobok = tvoj najčastejší výrobok položky v obchode zoznamu za 120 dní (inak najčastejší celkovo);
 *  2. cena = jeho posledný nákup bez akcie v obchode zoznamu, inak posledný bez akcie inde
 *     (a len keď iný nie je, posledná akcia);
 *  3. rozpätie = najlacnejší a najdrahší výrobok položky (ich posledné ceny), v obchode zoznamu, ak tam boli.
 */
export function unitPrice(r: Resolved, storeKey: string | null, keyOf: (s: string) => string | null, perKg = false, now = Date.now()): Price | null {
  const key = (b: Buy) => b.k ?? keyOf(b.s);
  const within = (win: number) => (p: CatProduct) => p.buys.filter((b) => now - new Date(b.d).getTime() <= win && (!perKg || isWeighed(b))).sort((x, y) => x.d.localeCompare(y.d));
  let stale = false;
  let cands = r.members.map((p) => ({ p, buys: within(RECENT)(p) })).filter((x) => x.buys.length);
  if (!cands.length) {
    // za 120 dní nič – posledný nákup do roka, s označením „stará cena“
    cands = r.members.map((p) => ({ p, buys: within(OLD)(p) })).filter((x) => x.buys.length);
    stale = true;
  }
  if (!cands.length) return null;
  const here = storeKey ? cands.map((x) => ({ ...x, buys: x.buys.filter((b) => key(b) === storeKey) })).filter((x) => x.buys.length) : [];
  const pool = here.length ? here : cands;
  const byUse = (a: (typeof pool)[number], b: (typeof pool)[number]) => b.buys.length - a.buys.length || b.buys[b.buys.length - 1]!.d.localeCompare(a.buys[a.buys.length - 1]!.d);
  const lastOf = (buys: Buy[]) => {
    const reg = clean(buys.filter((b) => !b.a));
    return (reg.length ? reg : buys)[(reg.length ? reg : buys).length - 1]!;
  };
  // Výrobok: ten, ktorý domácnosť kupuje najčastejšie. Keď taký nie je (3 a viac výrobkov rovnako často, typicky
  // po 1 nákupe), ten s prostrednou cenou – naposledy kúpený môže byť výnimka (teľacie párky za 12 € namiesto
  // bežných za 2 €). Test na ostrých bločkoch 13. 12.: 84 % chyby odhadu „Párky/Pivo/Klobása“ bol iný výrobok druhu.
  const sorted = [...pool].sort(byUse);
  const tied = sorted.filter((x) => x.buys.length === sorted[0]!.buys.length);
  const chosen = tied.length < 3 ? sorted[0]! : [...tied].sort((a, b) => packPrice(lastOf(a.buys)) - packPrice(lastOf(b.buys)))[Math.floor((tied.length - 1) / 2)]!;
  // nákupy výrobku v jednej jednotke (väčšina rozhodne, či je vážený) – „banány“ raz na kusy, raz na váhu sa nemiešajú
  const raw = cands.find((x) => x.p.id === chosen.p.id)!.buys;
  const weighed = raw.filter(isWeighed).length * 2 >= raw.length;
  const typed = raw.filter((b) => isWeighed(b) === weighed);
  const all = typed.length ? typed : raw;
  // cena: obchod zoznamu → iný obchod (bez akcie) → akcia
  const inStore = storeKey ? all.filter((b) => key(b) === storeKey) : [];
  const src = inStore.length ? lastOf(inStore) : lastOf(all);
  const prices = pool.map((x) => packPrice(lastOf(x.buys)));
  const history = [...all].reverse().slice(0, 5).map((b) => ({ d: b.d, s: b.s, p: packPrice(b) }));
  return {
    up: packPrice(src),
    min: Math.min(...prices),
    max: Math.max(...prices),
    k: all.length,
    avg: false,
    store: src.s,
    same: inStore.length > 0,
    product: chosen.p,
    date: src.d,
    promo: !!src.a,
    stale,
    weighed,
    buys: all,
    history,
  };
}

/**
 * Strážca nezmyselných cien (audit 13. 12.: 41 z 206 riadkov s históriou sa líšilo viac ako 2×, väčšinou zle zapísaná
 * jednotka – vajcia raz 1 balenie, inokedy 10 ks, utierky 400 ks). Pri 3+ nákupoch sa cena mimo 0,5–2× mediánu nepoužije.
 */
export function clean(buys: Buy[]): Buy[] {
  if (buys.length < 3) return buys;
  const m = median(buys.map(packPrice));
  const ok = buys.filter((b) => {
    const x = packPrice(b) / m;
    return x >= 0.5 && x <= 2;
  });
  return ok.length ? ok : buys;
}

/**
 * Potravina z databázy receptov (foods.ts) – len to, čo odhad potrebuje (dodá ju estimate.ts, aby tento súbor ostal
 * bez závislosti na receptoch). Jeden zdroj pravdy pre hmotnosť kusu, bežné balenie a prepočet lyžíc na gramy.
 */
export type FoodHint = {
  /** Hmotnosť jedného kusu v g (cibuľa 120 g, vajce 50 g). */
  pieceG: number | null;
  /** Bežné balenie potraviny – použije sa, len keď veľkosť balenia výrobku z bločkov nepoznáme (odhad „~“). */
  pack: { g?: number; ml?: number; ks?: number } | null;
  /** Hustota g/ml (prepočet g ↔ ml). */
  dens: number;
  /** Množstvo receptu v gramoch („3 lyžice“ → 45 g); null, keď sa jednotka nedá prepočítať (vetvička, list). */
  grams: (qty: number, unit: string) => number | null;
  /** Množstvo je potreba receptu: „4 šalotky“ sú štyri kusy zo 400 g siete, nie štyri balenia. */
  recipe?: boolean;
};

/**
 * Ako vzniklo množstvo, ktoré odhad počíta (zobrazí sa pri cene, aby bolo jasné, z čoho číslo je):
 *  typical – položka bez množstva: 1 balenie, pri váženom tovare tvoj bežný nákup (medián posledných 3),
 *  count   – počet balení („maslo 2“), pri váženom tovare bez hmotnosti kusu počet bežných nákupov,
 *  pieces  – kusy → váha (cibuľa 2 × 120 g) alebo kusy → celé balenia (10 vajec = 1 balenie po 10),
 *  need    – potreba v g/ml (aj z lyžíc) → celé balenia, ktoré ju pokryjú (50 g masla = 1 balenie),
 *  weight  – presná váha pri váženom tovare (0,5 kg × cena za kg).
 */
export type How = "typical" | "count" | "pieces" | "need" | "weight";

export type Estimate = {
  /** Odhad za položku (s cenou zálohy) a rozpätie podľa najlacnejšieho/najdrahšieho výrobku položky. */
  v: number;
  lo: number;
  hi: number;
  price: Price;
  /** Cena je za kg/l (vážený tovar). */
  perKg: boolean;
  /** Pri váženom tovare počítaná váha v kg (l). */
  kg?: number;
  /** Pri balenom tovare počet celých balení. */
  packs?: number;
  /** Veľkosť balenia, s ktorou odhad počítal (z bločkov, alebo bežná z databázy potravín pri approx). */
  size?: { g?: number; ml?: number; ks?: number };
  how: How;
  /** Veľkosť balenia je len bežná (foods.ts) alebo neznáma, prípadne sa jednotka nedala prepočítať – odhad je hrubší. */
  approx: boolean;
  /** Záloha za obaly zahrnutá vo v (€), 0 ak nie je. */
  deposit: number;
};

const MASS: Record<string, number> = { g: 1, dkg: 10, kg: 1000 };
const VOL: Record<string, number> = { ml: 1, cl: 10, dl: 100, l: 1000 };
const kgOf = (b: Buy) => (/^(g|ml)$/i.test(b.u) ? (b.q ?? 0) / 1000 : (b.q ?? 0));
const ceilPacks = (need: number, size: number) => Math.max(1, Math.ceil(need / size - 1e-9));
const round3 = (x: number) => Math.round(x * 1000) / 1000;

/** Záloha za 1 balenie: ak ju má väčšina posledných nákupov výrobku (riadok zálohy hneď za ním na bločku). */
export function depositPer(buys: Buy[]): number {
  const last = buys.slice(-5);
  const z = last.map((b) => b.z ?? 0).filter((x) => x > 0);
  return last.length && z.length * 2 > last.length ? Math.round(median(z) * 100) / 100 : 0;
}

/**
 * Odhad za položku zoznamu – čo zaplatíš pri pokladni (pravidlá 13. 12. 2026, docs/ODHAD-CIEN.md):
 *  - platí sa za celé balenia: potreba v g/ml (aj lyžice z receptu) → toľko balení, koľko ju pokryje
 *    (veľkosť z bločkov, inak bežné balenie potraviny s označením approx);
 *  - bez množstva (alebo 1 ťuknutím na bublinu) = 1 balenie, pri váženom tovare tvoj bežný nákup;
 *  - počet = počet balení; kusy potraviny, ktorá sa predáva po viac kusoch (vajcia po 10) → celé balenia;
 *    vážená zelenina/ovocie s hmotnosťou kusu → kusy × hmotnosť × cena za kg;
 *  - presná váha váženého tovaru × cena za kg; záloha za obal sa pripočíta.
 */
export function estimate(
  r: Resolved | null,
  quantity: number | null,
  unit: string | null,
  storeKey: string | null,
  keyOf: (s: string) => string | null,
  now = Date.now(),
  food: FoodHint | null = null,
): Estimate | null {
  if (!r) return null;
  const price = unitPrice(r, storeKey, keyOf, false, now);
  if (!price) return null;
  const u = (unit ?? "").trim().toLowerCase();
  const q = quantity != null && Number(quantity) > 0 ? Number(quantity) : null;
  const p = price.product;
  const buys = price.buys;
  const scale = (n: number) => ({ v: price.up * n, lo: price.min * n, hi: price.max * n });

  // potreba v gramoch / ml (aj z jednotiek receptu cez potravinu)
  let g: number | null = null;
  let ml: number | null = null;
  if (q != null && MASS[u]) g = q * MASS[u]!;
  else if (q != null && VOL[u]) ml = q * VOL[u]!;
  else if (q != null && u && u !== "ks" && food) g = food.grams(q, u);
  // „1“ bez jednotky = ťuknutie na bublinu alebo napísaný názov → bežný nákup, nie 1 fyzický kus
  const pieces = q != null && (u === "ks" || (u === "" && q !== 1)) ? q : null;
  // jednotka receptu, ktorá sa nedá prepočítať (vetvička, list) → 1 balenie, odhad hrubší
  const odd = q != null && u !== "" && u !== "ks" && g == null && ml == null;

  if (price.weighed) {
    const typ = (() => {
      const w = buys.filter(isWeighed).slice(-3).map(kgOf).filter((x) => x > 0);
      return w.length ? median(w) : null;
    })();
    let kg: number;
    let how: How;
    if (g != null || ml != null) {
      kg = (g ?? ml!) / 1000;
      how = "weight";
    } else if (pieces != null && food?.pieceG) {
      kg = (pieces * food.pieceG) / 1000;
      how = "pieces";
    } else if (pieces != null) {
      kg = pieces * (typ ?? 1);
      how = "count";
    } else {
      kg = typ ?? (food?.pieceG ? food.pieceG / 1000 : 1);
      how = "typical";
    }
    kg = round3(kg);
    return { ...scale(kg), price, perKg: true, kg, how, approx: odd || (typ == null && (how === "typical" || how === "count")), deposit: 0 };
  }

  // balený tovar: veľkosť balenia z bločkov, inak bežné balenie potraviny
  const known = p.size_value && p.size_value > 0 && (p.size_unit === "g" || p.size_unit === "ml");
  const size: { g?: number; ml?: number } | null = known
    ? p.size_unit === "g" ? { g: p.size_value! } : { ml: p.size_value! }
    : food?.pack?.g ? { g: food.pack.g } : food?.pack?.ml ? { ml: food.pack.ml } : null;
  let packs: number;
  let how: How;
  let approx = odd;
  if (g != null || ml != null) {
    how = "need";
    const dens = food?.dens ?? 1;
    if (size?.g) packs = ceilPacks(g ?? ml! * dens, size.g);
    else if (size?.ml) packs = ceilPacks(ml ?? g! / dens, size.ml);
    else packs = 1;
    // bez veľkosti, len bežné balenie, alebo prepočet g ↔ ml bez potraviny
    if (!known || ((g != null) !== !!size?.g && !food)) approx = true;
  } else if (pieces != null) {
    // kusy potraviny, ktorá sa predáva po viac kusoch (vajcia) → celé balenia; inak počet = počet balení
    const per = food ? (p.size_unit === "ks" && (p.size_value ?? 0) > 1 ? p.size_value! : (food.pack?.ks ?? 0) > 1 ? food.pack!.ks! : null) : null;
    if (per) {
      packs = ceilPacks(pieces, per);
      how = "pieces";
      const deposit0 = Math.round(depositPer(buys) * packs * 100) / 100;
      const s0 = scale(packs);
      return { v: s0.v + deposit0, lo: s0.lo + deposit0, hi: s0.hi + deposit0, price, perKg: false, packs, size: { ks: per }, how, approx, deposit: deposit0 };
    } else if (food?.recipe && size && (food.pieceG ? food.pieceG <= (size.g ?? size.ml!) * 0.6 : pieces >= 50)) {
      // „300 kokosového mlieka“ (recept bez jednotky) sú gramy, nie 300 plechoviek
      packs = ceilPacks(pieces * (food.pieceG ?? 1), size.g ?? size.ml!);
      how = "need";
      approx = true;
    } else {
      packs = Math.max(1, Math.round(pieces));
      how = "count";
    }
  } else {
    packs = 1;
    how = "typical";
  }
  const deposit = Math.round(depositPer(buys) * packs * 100) / 100;
  const s = scale(packs);
  return { v: s.v + deposit, lo: s.lo + deposit, hi: s.hi + deposit, price, perKg: false, packs, size: size ?? undefined, how, approx, deposit };
}

const FRESH = 42 * DAY;
export type CompareLine = { name: string; here: number; there: number };
/** Porovnanie zoznamu s iným obchodom; diff > 0 = tam lacnejšie o toľko eur. */
export type StoreCompare = { key: string; diff: number; here: number; there: number; n: number; lines: CompareLine[] };

/**
 * „V obchode X by to vyšlo lacnejšie“ (13. 11. 2026): pre každý obchod, kde domácnosť nakupuje, sa porovnajú len
 * položky, ktoré majú v oboch obchodoch čerstvú cenu (do 6 týždňov) bez akcie – výrobok v každom obchode je ten,
 * ktorý tam kupuješ najčastejšie. Vážený tovar sa porovná na rovnakú váhu. Obchod sa porovnáva, len keď pokryje
 * aspoň polovicu položiek (min. 2). Výsledok je zoradený od obchodu, kde by to vyšlo najlacnejšie.
 */
export function compareStores(
  items: { name: string; quantity: number | null; unit: string | null }[],
  resolve: (name: string) => Resolved | null,
  listKey: string,
  keyOf: (s: string) => string | null,
  now = Date.now(),
): StoreCompare[] {
  const fresh = (e: Estimate | null): e is Estimate => !!e && e.price.same && !e.price.promo && now - new Date(e.price.date).getTime() <= FRESH;
  const rs = items.map((it) => ({ it, r: resolve(it.name) })).filter((x): x is { it: (typeof items)[number]; r: Resolved } => !!x.r);
  const keys = new Set<string>();
  for (const { r } of rs) for (const p of r.members) for (const b of p.buys) if (now - new Date(b.d).getTime() <= FRESH) { const k = b.k ?? keyOf(b.s); if (k && k !== listKey) keys.add(k); }
  const need = Math.max(2, Math.ceil(items.length / 2));
  const out: StoreCompare[] = [];
  for (const k of keys) {
    const c: StoreCompare = { key: k, diff: 0, here: 0, there: 0, n: 0, lines: [] };
    for (const { it, r } of rs) {
      const a = estimate(r, it.quantity, it.unit, listKey, keyOf, now);
      const b = estimate(r, it.quantity, it.unit, k, keyOf, now);
      if (!fresh(a) || !fresh(b)) continue;
      const there = a.perKg && b.perKg && a.kg != null ? b.price.up * a.kg : b.v;
      c.here += a.v;
      c.there += there;
      c.n++;
      c.lines.push({ name: it.name, here: a.v, there });
    }
    if (c.n < need) continue;
    c.diff = Math.round((c.here - c.there) * 100) / 100;
    out.push(c);
  }
  return out.sort((x, y) => y.diff - x.diff);
}
