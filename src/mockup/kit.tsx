/**
 * Pomocníci mockupu pre skutočné dáta: ikona položky (3D emoji podľa názvu a kategórie), dlaždica obchodu,
 * avatary členov, dni a sumy ako v mockupe (prototyp/src/ui.jsx, logic.js, data.js).
 */
import type { ReactNode } from "react";
import { formatDateTime, formatEuro, formatNumber, t } from "@/i18n";
import { CATS, PRODUCTS, RECIPES, STORES as MOCK_STORES } from "./catalog";

/** Obchody z mockupu + ďalšie, ktoré domácnosti bežne používajú (rovnaký tvar dlaždice). */
export const STORES: Record<string, { n: string; s: string; c1: string; c2: string }> = {
  ...MOCK_STORES,
  teta: { n: "Teta", s: "T", c1: "#3fa36b", c2: "#1f7046" },
  coop: { n: "Coop Jednota", s: "C", c1: "#e5583f", c2: "#a8301d" },
};

/** Text bez diakritiky, malými písmenami. */
export const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

type Entry = { words: string[]; e: string };
/** Ovocie, ktoré katalóg mockupu nemá (ikony doplnené 13. 11.) – inak by Mango dostalo ikonu kategórie (napr. fľašu pre bábätká). */
const EXTRA: Entry[] = [
  { words: ["mango", "manga", "mangove"], e: "mango" },
  { words: ["kiwi"], e: "kiwi" },
  { words: ["hrozno", "hrozna", "hroznove"], e: "grapes" },
  { words: ["ananas", "ananasy", "ananasu"], e: "pineapple" },
  { words: ["hruska", "hrusky", "hrusiek"], e: "pear" },
  { words: ["melon", "melony", "melona", "vodovy"], e: "watermelon" },
  { words: ["cukrovy", "galia"], e: "melon" },
  { words: ["ceresne", "ceresna", "visne", "visna"], e: "cherries" },
  { words: ["mandarinky", "mandarinka", "pomarance", "pomaranc", "klementinky"], e: "tangerine" },
  { words: ["cucoriedky", "cucoriedka", "brusnice"], e: "blueberries" },
  { words: ["jahody", "jahoda", "jahod", "jahodove"], e: "strawberry" },
];
const INDEX: Entry[] = [
  ...PRODUCTS.map((p) => ({ words: [...new Set(norm(`${p.n} ${p.syn}`).split(" ").filter((w) => w.length >= 3))], e: p.e })),
  ...EXTRA,
];
/**
 * Potraviny, ktorým by porovnávanie slov dalo cudzí obrázok („chilli mleté“ = mäso, „červená cibuľa“ = paprika,
 * „vanilkový cukor“ = soľnička). Prvé pravidlo, ktoré sedí, platí; názov je bez diakritiky, malými písmenami.
 */
const FIRST: [RegExp, string][] = [
  [/umyvack|kupel|prackovy|do pracky/, ""],
  [/\b(vlozky|vlhcene|kozmeticke utierky|odlicovacie)\b/, "package"],
  [/\b(omack|sirup|topping|majonez|horcic|kecup|ajvar|melas|dzem|lekvar|pretlak|pesto|tatarsk|arasidove maslo|kari past)/, "jar"],
  [/^(bravcova |kacacia |husacia )?mast\b/, "jar"],
  [/\b(chilli|cili|paliva|stiplava|stipl\w* paprick)/, "chili"],
  [/^(\w+ )?sol\b/, "salt"],
  [/\b(sladka|mleta|udena|stiplava) paprika\b|\bpaprika (mleta|sladka|udena)/, "salt"],
  [/\b(mlete korenie|cierne korenie|nove korenie|korenie na)/, "salt"],
  [/\b(cokolad)/, "chocolate"],
  [/\b(susienk|piskot|oblatk)/, "cookie"],
  [/\b(toastov\w* chlieb|chlieb)/, "bread"],
  [/\b(majoran|oregan|tymian|bazalk|rozmarin|salvi|rasc|koriander|bylink|pazitk|petrzlenov|kopor|mata|bobkov|libecek|aniz|badian|kardamon|safran|citronova trava)/, "herb"],
  [/\bmuk(a|y|u|ou)\b/, "flour"],
  [/\b(cukor|cukru|cukrom|puding|kypriac|prasok do pec|soda bikarb|zelatin|drozdi|krupic|skrob)/, "package"],
  [/\b(cedar|cheddar|emental|brie|halloumi|pecorino|gouda|eidam)\b/, "cheese"],
  [/\b(encian|camembert|hermelin|parenic|korbacik|ostiep|feta|mozzarel|burrat)/, "cheese"],
  [/\b(krem fres|creme fraiche)/, "milk"],
  [/\bcervena cibul/, "onion"],
  [/\bcervena kapust/, "cabbage"],
  [/\bcervene vin/, "wine"],
  [/\b(limetk)/, "lemon"],
  [/\b(batat)/, "sweetpotato"],
  [/\b(marhul)/, "peach"],
  [/\b(tresk|zubac|prazm|stuk[ay]|sumcek|makrel|kapor|pstruh|morsky vlk|sardink|ancovick)/, "fish"],
  // doplnené 2. 1. 2027 pre okno s druhmi: bez nich mal šampón ikonu huby, značka piva víno a čierny čaj soľničku
  [/\b(pilsner|bazant|radegast|saris|corgon|kozel|staropramen|krusovic\w*|heineken|budvar|gambrinus|urpiner|smadny mnich|steiger|birell|radler|cider|pivo)\b/, "beer"],
  [/\b(rum|brandy|whisky|vodka|gin|tequila|slivovica|borovicka|vino)\b/, "wine"],
  [/\b(sampon|kondicioner|sprchovy gel|telove mlieko)\b/, "lotion"],
  [/\bcaj\b/, "tea"],
  [/^(\w+ )?(kava|kavove|cappuccino)\b/, "coffee"],
  [/\b(kakao|kakaa)\b/, "chocolate"],
  [/\b(muskatov|skoric|klinceky|kurkum|mlety zazvor|kajensk|\w+ korenie$)/, "salt"],
  [/\b(orech|oriesk|mandle|mandli|kesu|arasid|pistaci|datle)/, "chestnut"],
  [/\b(sosovic|cicer|fazul|hrach\b|hrasok|hrasku)/, "beans"],
  [/^(?!olivovy).*\bolej\b|\b(ocot|passata)\b/, "jar"],
  [/\b(udon|ramen)\b/, "ramen"],
  [/\b(spiraly|kolienka|farfalle|tagliatelle|fliacky|nitovky|slize|lasagne|tarhona|gnocchi|rezance|ravioli)\b/, "spaghetti"],
  [/\b(slanina|pancetta|spek)\b/, "bacon"],
  [/\b(salama|salam|nitran|uherak|mortadella|klobasa|kabanos|chorizo|parky)\b/, "sausage"],
  [/\b(parizsky|vlassky|zemiakovy|tuniakovy|ovocny) salat\b/, "salad"],
  [/\bsunka\b/, "meat"],
  [/\bkysle uhorky\b/, "jar"],
  [/\buhork/, "cucumber"],
  [/\b(pangasius|sled|tuniak|tilapia|platesa)\b/, "fish"],
  [/\b(cvikla|cervena repa)\b/, "leafy"],
  [/\b(hrozno|hrozienka)\b/, "grapes"],
  [/\bkivi\b/, "kiwi"],
  [/\b(broskyn|nektarink)/, "peach"],
  [/\b(grapefruit|grep)\b/, "tangerine"],
  [/\b(salotka|cibulka)\b/, "onion"],
  [/\bzemiaky\b/, "potato"],
  [/\bparadajky\b/, "tomato"],
  [/\bpolievka\b/, "soup"],
  [/\b(ovsene mlieko|(mandlovy|sojovy|ryzovy|kokosovy|ovseny) napoj)\b/, "milk"],
  [/\b(torta|kolac|muffin|zavin|makovnik)\b/, "cake"],
  [/\btortill/, "taco"],
  [/\b(knedla|knedle|pirohy|halusky)\b/, "dumpling"],
  [/\bcesto\b/, "flour"],
  [/\bdetska kasa\b/, "babybottle"],
  [/\b(musli|cerealie|granola|kasa)$/, "bowl"],
  [/\b(krekry|keksy|oplatky|horalky)\b/, "cookie"],
  [/\b(cukriky|lizanka)\b/, "chocolate"],
  [/\bpopcorn\b/, "popcorn"],
  [/\bvrecia\b|\bvrecka\b/, "bags"],
];
const cache = new Map<string, string>();

/**
 * 3D emoji k položke: podľa slov názvu porovnaných s produktmi mockupu (rovnaké slovo alebo iná koncovka,
 * napr. „mlieka“ = „mlieko“), inak podľa kategórie, inak košík.
 */
export function emojiFor(name: string, categoryId?: string | null): string {
  const key = `${name}|${categoryId ?? ""}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const first = FIRST.find(([re]) => re.test(norm(name)))?.[1];
  if (first) {
    cache.set(key, first);
    return first;
  }
  const words = norm(name).split(" ").filter((w) => w.length >= 3);
  let best: { score: number; e: string } | null = null;
  for (const entry of INDEX) {
    let score = 0;
    words.forEach((w, i) => {
      const stem = w.slice(0, Math.max(4, w.length - 2));
      if (entry.words.includes(w)) score += i === 0 ? 3 : 2;
      else if (entry.words.some((x) => x.length >= 4 && x.startsWith(stem))) score += i === 0 ? 2 : 1;
    });
    if (score > (best?.score ?? 0)) best = { score, e: entry.e };
  }
  const e = best?.e ?? (categoryId && CATS[categoryId] ? CATS[categoryId].e : "basket");
  cache.set(key, e);
  return e;
}

/** Kľúč obchodu z mockupu podľa názvu zoznamu alebo obchodu („Lidl · sobota“ → lidl). */
export function storeKeyOf(name: string | null | undefined): string | null {
  const n = norm(name ?? "");
  if (!n) return null;
  return Object.keys(STORES).find((k) => n.split(" ").includes(norm(STORES[k]!.n)) || n.startsWith(norm(STORES[k]!.n))) ?? null;
}
/**
 * Obchod zoznamu: uložený údaj (store_key, od 10. 12. 2026), pri starších zoznamoch rozpoznaný z názvu („Lidl · sobota“).
 * Všade, kde appka potrebuje obchod nákupu (odhad cien, dlaždica, karta), ide cez túto funkciu.
 */
export function listStoreKey(l: { name: string; store_key?: string | null } | null | undefined): string | null {
  if (!l) return null;
  return l.store_key || storeKeyOf(l.name);
}
export const storeName = (k: string | null) => (k && STORES[k] ? STORES[k].n : null);

/** Dlaždica obchodu (farebný štvorec so skratkou) – pri neznámom obchode prvé písmeno názvu. */
export function StoreTile({ k, n, s = 46 }: { k: string | null; n?: string; s?: number }) {
  const st = (k && STORES[k]) || { s: (n || "?").trim().charAt(0).toUpperCase() || "?", c1: "#9a9488", c2: "#6b665c" };
  return (
    <span
      className="stile"
      style={{ width: s, height: s, borderRadius: Math.round(s * 0.32), fontSize: st.s.length > 1 ? s * 0.34 : s * 0.4, background: `linear-gradient(160deg, ${st.c1}, ${st.c2})` }}
    >
      {st.s}
    </span>
  );
}

/** Farba člena domácnosti (stabilná podľa id). */
const COLS = ["#d98a6e", "#7f8fd8", "#6fb36a", "#c39ad6", "#e0b54f", "#5fb3b3"];
export function memberColor(id: string) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 997;
  return COLS[h % COLS.length]!;
}

/** Avatary členov (začiatočné písmená). */
/** Značky ľudí: najviac 4 celé, od piatich 3 a „+n“ – nikto sa nestratí bez stopy. */
export function Avatars({ people, sm }: { people: { id: string; name: string }[]; sm?: boolean }) {
  const shown = people.length > 4 ? people.slice(0, 3) : people;
  return (
    <span className={`avs gl-avs${sm ? " sm" : ""}`}>
      {shown.map((p) => (
        <i key={p.id} style={{ background: memberColor(p.id) }}>
          {p.name.trim().charAt(0).toUpperCase() || "?"}
        </i>
      ))}
      {people.length > shown.length && <i className="n">+{people.length - shown.length}</i>}
    </span>
  );
}

/** Tlačidlo mockupu (.btn pri / soft / ok, sm). */
export function Btn({ cls = "", onClick, children, label, disabled }: { cls?: string; onClick?: (e: React.MouseEvent) => void; children: ReactNode; label?: string; disabled?: boolean }) {
  return (
    <button type="button" className={`btn ${cls}`} onClick={onClick} aria-label={label} disabled={disabled}>
      {children}
    </button>
  );
}

/** „dnes“, „zajtra“, „včera“, „piatok“ (do týždňa), inak „so 18. 10.“ – ako relDay v mockupe. */
export function relDay(value: string | Date): string {
  const d = typeof value === "string" ? (value.length > 10 ? new Date(value) : new Date(`${value}T00:00:00`)) : value;
  const a = new Date(d);
  a.setHours(0, 0, 0, 0);
  const b = new Date();
  b.setHours(0, 0, 0, 0);
  const diff = Math.round((a.getTime() - b.getTime()) / 86_400_000);
  if (diff === 0) return t("date.today");
  if (diff === 1) return t("date.tomorrow");
  if (diff === -1) return t("date.yesterday");
  if (diff > 1 && diff < 7) return formatDateTime(d, { weekday: "long" });
  return formatDateTime(d, { weekday: "short", day: "numeric", month: "numeric" });
}

/** Suma zaokrúhlená na celé eurá („29 €“) a presná („0,81 €“). */
export const eur0 = (v: number) => formatNumber(Math.round(v), { style: "currency", currency: "EUR", maximumFractionDigits: 0, minimumFractionDigits: 0 });
export const eur = (v: number) => formatEuro(v);

/**
 * 3D emoji a farba podľa kľúča alebo názvu receptu (z mockupu). Bez fotky: ukážkové fotky mockupu (napr. „Hovädzí guláš“)
 * nepatria skutočným receptom – recept má len vlastné fotky z knihy (book.photos), inak emoji (pokyn majiteľa 20. 11.).
 */
export function recipeArt(key: string, name: string): { e: string; pic: string | null; bg: string } {
  const n = norm(name);
  const r = RECIPES.find((x) => x.id === key) ?? RECIPES.find((x) => norm(x.n) === n) ?? RECIPES.find((x) => n.includes(norm(x.n).split(" ").pop()!));
  return r ? { e: r.e, pic: null, bg: r.bg } : { e: "pot", pic: null, bg: "peach" };
}

/** Avatar jedného člena (mockup Av). */
export function Av({ id, name, s = 28 }: { id: string; name: string; s?: number }) {
  return (
    <span className="av1" style={{ width: s, height: s, fontSize: s * 0.42, background: memberColor(id) }}>
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}
