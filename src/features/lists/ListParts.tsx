/**
 * Časti obrazovky zoznamu prenesené z mockupu 1:1 (prototyp/src/lists.jsx): riadok ceny, riadok položky
 * s potiahnutím, pridávanie (rad bublín a pole, pri písaní okno so zoznamom nad klávesnicou), detail položky.
 * Rozpoznanie položky a ceny sú v itemCatalog.ts (pravidlo: appka nič nedomýšľa).
 */
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useToast } from "@/components/toast";
import { category, normalizeName } from "@/lib/categories";
import { errorMessage } from "@/lib/errors";
import { parseItemInput } from "@/lib/parseItem";
import { formatDateTime, formatNumber, t, tn } from "@/i18n";
import { E, I, Seg, Stepper, SwipeRow } from "@/mockup/ui";
import { Sheet } from "@/mockup/Sheet";
import { Btn, STORES, StoreTile, eur, listStoreKey, memberColor, storeKeyOf, storeName } from "@/mockup/kit";
import { haptic } from "@/components/kit";
import { splitDish } from "@/lib/dishName";
import { useAddItem, useBoughtNames, useDeleteItem, useFrequentItems, useMoveItem, useStapleItems, useUpdateItem, type Item, type ShoppingList } from "./api";
import { useListTitle } from "./useListTitle";
import type { Estimator } from "./estimate";
import { productTag, refinements, resolveName, searchNames, spellFix, type Estimate, type Resolved } from "./itemCatalog";
import { fmtQty, isCountable, itemKey, sameProduct } from "./qty";
import type { AddOutcome } from "./useSmartAdd";
import { recipeAmount } from "./amounts";
import { RecipeMark, type TripRecipe } from "./recipeMarks";
import { PackRefine, packUnknown } from "./PackQuestion";
import { estPack, packLabel, type PackUnit } from "./packAsk";
import { GeneralPick } from "./GeneralPick";
import { optionsFor } from "./generalKinds";

/** Pri viac všeobecných názvoch napísaných naraz sa okno s druhmi neotvára. */
const MAX_ASKS = 3;
/**
 * Bublina ukazuje cenu ako v obchode: tovar na váhu za kilo („2,68 €/kg“), balený balenie a jeho cena („1 l · 0,99 €“),
 * bez známeho balenia len odhad. Pri napísanom množstve („3 mlieka“) odhad za toľko, koľko sa pridá.
 */
const bubblePrice = (e: Estimate, qty: boolean) => {
  if (e.perKg && !qty) return `${eur(e.price.up)}/kg`;
  const p = estPack(e);
  return p ? `${p} · ${qty ? "~" : ""}${eur(e.v)}` : `~${eur(e.v)}`;
};

/* ------------------------------------------------------------------ množstvo (mockup logic.js) */
export const unitOf = (u: string | null | undefined) => (u === "bal" ? "bal" : u || "ks");
export const minQty = (u: string) => (u === "kg" ? 0.05 : u === "l" ? 0.25 : u === "g" ? 50 : u === "ml" ? 100 : 1);
function stepFor(q: number, u: string, dir: number) {
  if (u === "kg") return q < 0.5 || (q === 0.5 && dir < 0) ? 0.05 : q < 2 || (q === 2 && dir < 0) ? 0.1 : 0.25;
  if (u === "l") return 0.25;
  if (u === "g") return q < 500 || (q === 500 && dir < 0) ? 50 : 100;
  if (u === "ml") return q < 1000 || (q === 1000 && dir < 0) ? 100 : 250;
  return 1;
}
export function bump(q: number, u: string, dir: number) {
  return Math.max(minQty(u), Math.round((q + dir * stepFor(q, u, dir)) * 1000) / 1000);
}
export { fmtQty };
const qtyOf = (it: Pick<Item, "quantity">) => (it.quantity && it.quantity > 0 ? Number(it.quantity) : 1);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/* ------------------------------------------------------------------ riadok ceny */
function StoreMark({ store }: { store: string }) {
  const k = storeKeyOf(store);
  return (
    <span className="mk" style={k ? ({ "--sc": STORES[k]!.c1 } as CSSProperties) : undefined}>
      {storeName(k) ?? cap(store.toLowerCase().split(" ")[0] ?? store)}
    </span>
  );
}

/**
 * Orientačná cena za jednotku k cene položky (pokyn majiteľa 29. 11.): vážené €/kg, balené podľa veľkosti balenia
 * výrobku €/kg alebo €/l, kusové balenia (vajcia 10 ks) €/ks; pri viac kusoch bez veľkosti cena za kus.
 */
export function unitPriceLabel(e: Estimate, qty = 1): string | null {
  if (e.perKg) return `${eur(e.price.up)}/kg`;
  const v = e.price.product.size_value, u = e.price.product.size_unit;
  if (v && v > 0) {
    if (u === "g") return `${eur((e.price.up / v) * 1000)}/kg`;
    if (u === "ml") return `${eur((e.price.up / v) * 1000)}/l`;
  }
  // pravidlo cien 16. 12. (bod 12/14): cena za jednotku len pri tovare na váhu alebo objem, nikdy €/ks
  void qty;
  return null;
}

/**
 * Cena výrobku ako na regáli: „4,90 €/kg“, „0,99 €/l · balenie 1 l“, „2,39 € · balenie 10 ks“. Len z bločkov domácnosti
 * a len pri známom balení – inak nič (suma vpravo stačí, nič sa nedopĺňa).
 */
export function shelfPrice(e: Estimate): { price: string; pack: string | null } | null {
  const unit = unitPriceLabel(e);
  if (e.perKg) return { price: unit!, pack: null };
  const v = e.price.product.size_value, u = e.price.product.size_unit;
  const pack = v && v > 0 && u ? t("li.packOf", { size: packLabel(v, u as PackUnit) }) : null;
  if (unit) return { price: unit, pack };
  return pack && u === "ks" && v! > 1 ? { price: eur(e.price.up), pack } : null;
}

/** Riadok s cenou z regálu pod názvom; store = obchod, keď je cena z iného obchodu, než do ktorého sa ide. */
export function ShelfLine({ e, listStore }: { e: Estimate | null; listStore: string | null }) {
  const s = e ? shelfPrice(e) : null;
  if (!s) return null;
  const k = e!.price.store ? storeKeyOf(e!.price.store) : null;
  // Pri balení stačí veľkosť, obchod by riadok zalomil; je v detaile položky.
  const store = !s.pack && e!.price.store && !(e!.price.same && k === listStore) ? (storeName(k) ?? cap(e!.price.store.toLowerCase().split(" ")[0]!)) : null;
  return (
    <span className="gl-shelf">
      <b>{s.price}</b>
      {[s.pack, store].filter(Boolean).map((x) => ` · ${x}`)}
    </span>
  );
}

/** ~cena, „priemer N druhov“ alebo obchod, poznámka, kto pridal (mockup PriceLine). */
export function PriceLine({ e, kinds, listStore, note, marks, by, bare, qty, tail, hidePrice }: { e: Estimate | null; kinds: number; listStore: string | null; note?: string | null; /** Značky receptov pred potrebou (režim nákupu). */ marks?: ReactNode; by?: { id: string; name: string }; /** Bez obalu – časť iného riadku („1 ks · ~1,09 €“). */ bare?: boolean; /** Počet kusov položky – cena za kus pri výrobku bez veľkosti. */ qty?: number; /** Na konci riadku (potreba receptu a „aj na“ v sekcii receptu). */ tail?: ReactNode; /** Bez ceny (cena je len v súčte a v detaile – Nastavenia → Ceny pri položkách). */ hidePrice?: boolean }) {
  const unit = e ? unitPriceLabel(e, qty) : null;
  if (hidePrice && !note && !marks && !by && !tail) return null;
  return (
    <span className={bare ? "sub-in" : "sub"}>
      {hidePrice ? null : !e ? (
        <span className="noprice">{t("li.noPrice")}</span>
      ) : (
        <>
          <span>
            ~{eur(e.v)}
            {unit ? <small className="pk"> · {unit}</small> : null}
          </span>
          {/* s akým výrobkom odhad počíta; obchod len keď cena nie je z obchodu zoznamu */}
          {kinds > 0 || e.price.product.brand ? <span className="mk ap">{productTag(e.price.product)}</span> : null}
          {e.price.store && !e.price.same && storeKeyOf(e.price.store) !== listStore ? <StoreMark store={e.price.store} /> : null}
        </>
      )}
      {note || marks ? (
        <span className={`note${note ? "" : " only"}`}>
          {hidePrice ? null : <i className="nd">· </i>}
          {marks}
          {note}
        </span>
      ) : null}
      {by ? (
        <span className="avs sm" role="img" aria-label={t("li.addedBy", { name: by.name })}>
          <i style={{ background: memberColor(by.id) }}>{by.name.trim().charAt(0).toUpperCase() || "?"}</i>
        </span>
      ) : null}
      {tail}
    </span>
  );
}

/**
 * Riadok položky podľa jedného pravidla cien (body 12/14, pokyn majiteľa 16. 12.):
 *  1. suma za riadok je len jedna – v rámčeku pod množstvom (RowSum), tu nie je;
 *  2. výrobok z bločku má malú značku bločku a pod ním obchod – vieš, odkiaľ je cena;
 *  3. cena za jednotku len pri tovare na váhu alebo objem (€/kg, €/l), sivo; nikdy €/ks;
 *  4. balené veci sa počítajú v baleniach (vajcia „1 bal.“ – výrobok „Vajcia M 10 ks“).
 */
export function RowInfo({ e, note, by, tail }: { e: Estimate | null; note?: string | null; by?: { id: string; name: string }; tail?: ReactNode }) {
  const unit = e ? unitPriceLabel(e) : null;
  const p = e?.price.product;
  return (
    <>
      {p ? (
        <span className="rcpt">
          <I n={e!.price.shop ? "storefront" : "receipt"} />
          <span>{productTag(p)}</span>
        </span>
      ) : null}
      <span className="sub">
        {!e ? <span className="noprice">{t("li.noPrice")}</span> : null}
        {unit ? <span className="upr">{unit}</span> : null}
        {e?.price.store ? <StoreMark store={e.price.store} /> : null}
        {note ? <span className="note">{note}</span> : null}
        {by ? (
          <span className="avs sm" role="img" aria-label={t("li.addedBy", { name: by.name })}>
            <i style={{ background: memberColor(by.id) }}>{by.name.trim().charAt(0).toUpperCase() || "?"}</i>
          </span>
        ) : null}
        {tail}
      </span>
    </>
  );
}

/**
 * Suma za riadok v jemnom rámčeku pod množstvom (14C): množstvo × cena výrobku z bločku. Pri tovare balenom po kusoch
 * (vajcia 10 ks) aj koľko balení sa platí – „4 ks“ vajec = „1 bal. · ~2,39 €“ (pravidlo 4), nie cena za kus.
 */
/** Text v rámčeku: suma za riadok; balený tovar s počtom balení („1 bal. · ~2,39 €“) – rovnako pri receptoch aj navyše. */
export function sumLabel(e: Estimate): string {
  const packs = !e.perKg && (e.size?.ks ?? 0) > 1 && e.packs ? `${fmtQty(e.packs, "bal")} · ` : "";
  return `${packs}~${eur(e.v)}`;
}

export function RowSum({ e }: { e: Estimate | null }) {
  if (!e) return null;
  return <span className="psum">{sumLabel(e)}</span>;
}

/** Riadok v sekcii receptu: štítok potreby receptu („potrebné 250 ml“) a pod ním tichý riadok „aj na: …“. */
export function RecipeNeed({ need, also }: { need: string | null; also: string[] }) {
  return (
    <>
      {need ? (
        <span className="rneed">
          <I n="cooking-pot" w="bold" />
          {need}
        </span>
      ) : null}
      {also.length ? (
        <span className="ralso">
          <I n="link" w="bold" />
          <span>{t("li.alsoFor", { names: also.map((n) => splitDish(n, 0).main).join(", ") })}</span>
        </span>
      ) : null}
    </>
  );
}

/**
 * Z čoho je odhad (pravidlá docs/ODHAD-CIEN.md): koľko celých balení a akej veľkosti, či je veľkosť len bežná,
 * záloha a stará cena. Zákazník tak vždy vidí, prečo je číslo také, aké je.
 */
export function EstHow({ e }: { e: Estimate }) {
  const sz = e.size ? (e.size.g ? fmtQty(e.size.g / 1000, "kg") : e.size.ml ? fmtQty(e.size.ml / 1000, "l") : e.size.ks ? fmtQty(e.size.ks, "ks") : null) : null;
  const parts: string[] = [];
  if (!e.perKg && e.packs && (e.how === "need" || e.how === "pieces")) parts.push(sz ? t("li.howPacks", { n: e.packs, size: sz }) : tn("li.howPacksN", e.packs));
  if (e.approx && !e.price.shop) parts.push(e.perKg ? t("li.approxWeigh") : sz ? t("li.approxPack", { size: sz }) : t("li.approxNoSize"));
  if (e.deposit > 0) parts.push(t("li.depositIncl", { v: eur(e.deposit) }));
  if (e.price.stale) parts.push(t("li.stalePrice"));
  return parts.length ? <p className="meta">{parts.join(" ")}</p> : null;
}

/** Prečo je odhad taký: pri váženom tovare z akej váhy, pri balenom koľko balení a akých (EstHow). */
export function EstWhy({ e }: { e: Estimate }) {
  return (
    <>
      {e.perKg && (
        <p className="meta">
          {e.kg == null ? t("li.perKgNote") : e.how === "typical" || e.how === "count" ? t("li.weighNote", { kg: fmtQty(e.kg, "kg") }) : e.how === "pieces" ? t("li.weighPieces", { kg: fmtQty(e.kg, "kg") }) : t("li.perKgNote")}
        </p>
      )}
      <EstHow e={e} />
    </>
  );
}

/* ------------------------------------------------------------------ riadok položky */
export function ItemRow({
  it,
  label,
  em,
  e,
  kinds,
  listStore,
  note,
  recipe,
  by,
  sel,
  setSel,
  flash,
  onQty,
  onDelete,
  onOpen,
  enter,
  leaving,
  hidePrice,
  noScroll,
}: {
  it: Item;
  label: string;
  /** 3D ikona (Estimator.emoji). */
  em: string;
  e: Estimate | null;
  kinds: number;
  listStore: string | null;
  note: string | null;
  /** V sekcii receptu: potreba tohto receptu a ďalšie recepty položky (namiesto textu v poznámke). */
  recipe?: { need: string | null; also: string[] } | null;
  by?: { id: string; name: string };
  sel: boolean;
  setSel: (id: string | null) => void;
  flash: boolean;
  onQty: (q: number) => void;
  onDelete: () => void;
  onOpen: () => void;
  /** Nová položka (pridaná teraz, aj niekým iným) – riadok sa rozbalí. */
  enter?: boolean;
  /** Položka zmizla (zmazaná inde) – riadok sa zbalí a potom ho zoznam odstráni. */
  leaving?: boolean;
  /** Bez ceny v riadku (cena je v súčte a v detaile). */
  hidePrice?: boolean;
  /** Pri zasvietení sa k riadku neposúva sám – posun riadi zoznam (bod 11: „Položky navyše“ hore). */
  noScroll?: boolean;
}) {
  const u = unitOf(it.unit);
  const q = qtyOf(it);
  const atMin = q <= minQty(u);
  const qLabel = fmtQty(q, u);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (flash && !noScroll) ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [flash, noScroll]);
  // Po zavretí − / + sa štítok množstva jemne vráti na miesto (len vtedy, nie pri každom vykreslení zoznamu).
  const [wasSel, setWasSel] = useState(false);
  const [lastSel, setLastSel] = useState(sel);
  if (sel !== lastSel) {
    setLastSel(sel);
    setWasSel(!sel);
  }
  // Zmena množstva: číslo sa prevalí (nahor pri pridaní, nadol pri ubratí) a štítok jemne pulzne.
  const prevQ = useRef(q);
  useEffect(() => {
    const was = prevQ.current;
    prevQ.current = q;
    if (was === q || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const up = q > was;
    const box = ref.current?.querySelector<HTMLElement>(".qty, .step b");
    const txt = box?.matches(".qty") ? box.querySelector<HTMLElement>(".qv") : box;
    const ease = "cubic-bezier(.25,1,.5,1)";
    txt?.animate([{ transform: `translateY(${up ? 70 : -70}%)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 340, easing: ease });
    if (box?.matches(".qty")) box.animate([{ transform: "scale(1)" }, { transform: "scale(1.12)", offset: 0.35 }, { transform: "scale(1)" }], { duration: 420, easing: ease });
  }, [q]);
  return (
    <SwipeRow
      atMin={atMin}
      onPlus={() => onQty(bump(q, u, 1))}
      onMinus={() => onQty(bump(q, u, -1))}
      onDelete={onDelete}
      cls={`${sel ? "sel " : ""}${flash ? "flash" : ""}`}
      onTap={onOpen}
      enter={enter}
      leaving={leaving}
    >
      <div className="row" ref={ref}>
        <span className="th">
          <E k={em} />
        </span>
        <div className="tx">
          <b>{label}</b>
          {hidePrice ? (
            <PriceLine
              e={e}
              kinds={kinds}
              listStore={listStore}
              note={note}
              by={by}
              tail={recipe ? <RecipeNeed need={recipe.need} also={recipe.also} /> : null}
              hidePrice
            />
          ) : (
            <RowInfo e={e} note={note} by={by} tail={recipe ? <RecipeNeed need={recipe.need} also={recipe.also} /> : null} />
          )}
        </div>
        <span className="qcol">
        {sel ? (
          <Stepper cls="qs" label={fmtQty(q, u)} minDisabled={atMin} onDelete={onDelete} onMinus={() => onQty(bump(q, u, -1))} onPlus={() => onQty(bump(q, u, 1))} />
        ) : (
          <button
            type="button"
            className={`qty${wasSel ? " qback" : ""}`}
            onClick={(ev) => {
              ev.stopPropagation();
              setSel(it.id);
            }}
            aria-label={t("li.qtyAria", { qty: qLabel })}
          >
            <span className="qv">{qLabel}</span>
          </button>
        )}
        {!hidePrice && !sel ? <RowSum e={e} /> : null}
        </span>
      </div>
    </SwipeRow>
  );
}

/* ------------------------------------------------------------------ pole na pridávanie */
export type ComposerAdd = (input: {
  name: string;
  quantity: number | null;
  unit: string | null;
  categoryId?: string | null;
  /** Bez hlášky – potvrdením je riadok v zozname. */
  quiet?: boolean;
  /** Nová položka sa v zozname ukáže hneď. */
  instant?: boolean;
}) => Promise<AddOutcome>;

/** Text na položky: „mlieko, 2 rožky a maslo“ → tri položky. */
function chunks(text: string) {
  return text
    .split(/\s*[,;]\s*|\s+a\s+|\s+and\s+/i)
    .map((c) => c.trim())
    .filter((c) => c.length >= 2)
    .map((c) => parseItemInput(c))
    .filter((p) => p.name.length >= 2);
}

/** Bublina nad klávesnicou: známa vec, napísaný text alebo viac vecí naraz. */
type Chip = {
  k: string;
  /** gap = prázdne miesto po odídenej bublinke, keď už nie je čím ju nahradiť (rad sa nesmie posunúť). */
  kind: "prod" | "typed" | "multi" | "gap";
  name: string;
  cat: string | null;
  /** Počet z textu („banány 3“) – pridá sa prvým ťuknutím. */
  q0: number | null;
  u: string | null;
  /** Napísaný text, ktorý poznáme (má cenu a ikonu). */
  rec: boolean;
  tag?: string;
  /** Pevná šírka miesta v rade – náhrada odídenej bubliny preberá jej šírku, aby sa nič neposunulo. */
  w?: number;
};

/** Ako dlho po poslednom ťuknutí sa bublina ešte dá ťukať (potom ✓ a odíde). */
const BURST_MS = 1500;
/** Odchod bubliny (✓ a zmiznutie) pred nahradením ďalšou. */
const OUT_MS = 420;

const prefersCalm = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Pridávanie do zoznamu (návrh prototyp/pridavanie-navrh.html, 13. 11.).
 *
 * Dole je rad bublín a pole – rovnaký prvok aj bez klávesnice. Ťuk do poľa zmení dok na okno cez viditeľnú
 * plochu nad klávesnicou (výška z visualViewport, to isté pole = klávesnica sa nezavrie): hlavička (názov,
 * počet a suma, Hotovo), v strede samotný zoznam (posúva sa, klávesnica ostáva), dole bubliny a pole.
 * Ťuk na bublinu pridá hneď (bez odpočítavania); číslo na ikone = počet pridaných kusov. Bublina sa pri tom
 * nezväčší (šírka sa zamkne pri prvom ťuknutí); uberá sa v zozname (ťuk na množstvo, potiahnutie doľava).
 * Po ťuknutí sa pole vyprázdni, ale bubliny ostanú na mieste, kým sa nezačne písať ďalšia vec.
 * Klávesnicu zavrie Hotovo, šípka, ťuk do zoznamu, potiahnutie doku nadol alebo jej skrytie telefónom.
 */
/** Časté veci zmazané zo zoznamu (id zoznamu → kľúče vecí); len v pamäti, do reštartu appky. */
const demotedByList = new Map<string, Set<string>>();
const demotedFor = (listId: string) => {
  let set = demotedByList.get(listId);
  if (!set) demotedByList.set(listId, (set = new Set()));
  return set;
};

export function Composer({
  listId,
  householdId,
  items,
  estimator,
  listStore,
  glass,
  requestMode,
  typing,
  onTyping,
  onAdd,
  onVoice,
  title,
  summary,
  list,
  ask,
}: {
  listId: string;
  householdId: string;
  items: Item[];
  estimator: Estimator;
  listStore: string | null;
  glass?: boolean;
  requestMode?: boolean;
  typing: boolean;
  onTyping: (on: boolean) => void;
  onAdd: ComposerAdd;
  onVoice: () => void;
  /** Názov zoznamu v hlavičke okna pridávania. */
  title: string;
  /** „8 položiek · ~24 €“ pod názvom v okne. */
  summary: string;
  /** Zoznam v okne pridávania (rovnaké riadky ako na obrazovke). */
  list: ReactNode;
  /** Otázka nad radom bubliniek (napr. „Mlieko – to z receptov?“). */
  ask?: ReactNode;
}) {
  const [txt, setTxt] = useState("");
  // Nápoveda k bublinám pre VoiceOver: názov bubliny = viditeľný text („Chlieb ~1,09 €“), nápoveda zvlášť (WCAG 2.5.3).
  const pickHint = useId();
  const txtRef = useRef(txt);
  txtRef.current = txt;
  const inp = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const cat = estimator.catalog;

  // Ťuk mimo okna zavrie klávesnicu – iPhone to sám neurobí.
  useEffect(() => {
    if (!typing) return;
    const away = (e: PointerEvent) => {
      const el = e.target as Element;
      if (root.current && !root.current.contains(el) && !el.closest?.(".gk-ovl")) inp.current?.blur();
    };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  }, [typing]);

  const open = useMemo(() => items.filter((i) => i.status === "OPEN"), [items]);
  const itemOf = (name: string) => open.find((i) => sameProduct(i.name, name)) ?? null;
  const openRef = useRef(open);
  openRef.current = open;

  // časté veci (istý nákup + často kupované)
  const staplesQ = useStapleItems(householdId);
  const frequentQ = useFrequentItems(householdId);
  const boughtQ = useBoughtNames(householdId);
  const poolReady = !staplesQ.isPending && !frequentQ.isPending;
  const pool = useMemo(() => {
    const seen = new Set<string>();
    const out: { name: string; cat: string }[] = [];
    for (const x of [...(staplesQ.data ?? []), ...(frequentQ.data ?? [])]) {
      const k = itemKey(x.name);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({ name: x.name, cat: x.category_id });
    }
    return out;
  }, [staplesQ.data, frequentQ.data]);
  const poolRef = useRef(pool);
  poolRef.current = pool;
  // Časté veci zmazané z tohto zoznamu – v rade bublín sú na konci, kým je appka spustená (nový zoznam = pôvodné poradie).
  const demoted = useRef(demotedFor(listId));

  const label = (name: string) => {
    const fixed = spellFix(cat, name).text;
    const r = cat ? resolveName(cat, fixed) : null;
    return { name: fixed, categoryId: r?.category ?? null };
  };

  // Bubliny: prázdne pole = časté veci (čo ešte nie je v zozname), pri písaní návrhy k textu.
  const inList = (n: string) => openRef.current.some((i) => sameProduct(i.name, n));
  const freqChip = (p: { name: string; cat: string }): Chip => ({ k: `s:${itemKey(p.name)}`, kind: "prod", name: p.name, cat: p.cat, q0: null, u: null, rec: true });
  /** Šírka, ktorú by bublina častej veci potrebovala na celý názov a cenu (písmo z radu, meranie cez canvas). */
  const measure = useRef<CanvasRenderingContext2D | null>(null);
  const chipWidth = (p: { name: string; cat: string }): number => {
    const row = stripRef.current;
    const nameEl = row?.querySelector<HTMLElement>(".bb .bb-t b");
    const subEl = row?.querySelector<HTMLElement>(".bb .bb-t small");
    if (!nameEl || !subEl) return 0;
    measure.current ??= document.createElement("canvas").getContext("2d");
    const ctx = measure.current;
    if (!ctx) return 0;
    const textW = (el: HTMLElement, text: string) => {
      const cs = getComputedStyle(el);
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      return ctx.measureText(text).width + (parseFloat(cs.letterSpacing) || 0) * text.length;
    };
    const e = estimator.est({ name: p.name, quantity: null, unit: null }, listStore);
    const sub = e ? bubblePrice(e, false) : t("li.noPrice");
    // ikona 30 + medzera 9 + okraje 9 a 14 (.bb-m) + 2 px rezerva na zaokrúhlenie
    return 64 + Math.max(textW(nameEl, p.name), textW(subEl, sub));
  };
  /** Vrátené veci, ktoré v rade nie sú a nie sú v zozname: najprv do prázdneho miesta, inak na koniec radu. */
  const withBack = (cs: Chip[]): Chip[] => {
    const shown = new Set(cs.filter((x) => x.kind !== "gap").map((x) => itemKey(x.name)));
    const add = poolRef.current.filter((p) => demoted.current.has(itemKey(p.name)) && !shown.has(itemKey(p.name)) && !inList(p.name));
    if (!add.length) return cs;
    // do prázdneho miesta len vec, ktorej celý názov sa doň zmestí; ostatné na koniec radu
    const out = cs.map((x) => {
      if (x.kind !== "gap") return x;
      const i = add.findIndex((p) => !x.w || chipWidth(p) <= x.w);
      return i < 0 ? x : { ...freqChip(add.splice(i, 1)[0]!), w: x.w };
    });
    return [...out, ...add.map(freqChip)];
  };
  const computeChips = (text: string): Chip[] => {
    const t0 = text.trim();
    if (t0.length < 2) {
      // vrátené (zmazané) veci sú v tomto zozname až na konci radu, ostatné podľa toho, ako často sa kupujú
      const free = poolRef.current.filter((p) => !inList(p.name));
      const late = (p: { name: string }) => demoted.current.has(itemKey(p.name));
      // bod 15A (pokyn majiteľa 16. 12.): desať bublín v jednom posuvnom rade
      return [...free.filter((p) => !late(p)).slice(0, 10), ...free.filter(late)].map(freqChip);
    }
    const parts = chunks(t0);
    if (parts.length > 1) {
      return [{ k: "multi", kind: "multi", name: parts.map((x) => spellFix(cat, x.name).text).join(", "), cat: null, q0: parts.length, u: null, rec: true }];
    }
    const one = parts[0];
    if (!one) return [];
    const fix = spellFix(cat, one.name).text;
    const head = cat ? resolveName(cat, fix) : null;
    const out: Chip[] = [];
    const seen = new Set<string>();
    const push = (c: Chip) => {
      const key = itemKey(c.name);
      if (seen.has(key)) return;
      seen.add(key);
      out.push(c);
    };
    const prod = (r: Resolved): Chip => ({
      k: `${r.level}:${itemKey(r.label)}`,
      kind: "prod",
      name: r.label,
      cat: r.category,
      q0: one.quantity,
      u: one.unit,
      rec: true,
      tag: r.level === "brand" ? t("li.brand") : undefined,
    });
    const typed: Chip = { k: `t:${itemKey(fix)}`, kind: "typed", name: fix, cat: head?.category ?? null, q0: one.quantity, u: one.unit, rec: !!head };
    // iný tvar toho istého slova („banan“ → Banány) = jedna bublina s bežným názvom
    if (head && sameProduct(head.label, fix)) push(prod(head));
    else if (head) {
      push(typed);
      push(prod(head));
    }
    // celé slovo, ktoré je len časťou dlhších názvov („jahody“ → Jahody sušené mrazom): najprv tak, ako je napísané –
    // dlhší názov je iný výrobok a ponúkne sa až za ním
    if (!head && cat && normalizeName(fix).length >= 3 && searchNames(cat, one.name, 6).some((f) => normalizeName(f.label).split(" ").includes(normalizeName(fix)))) push(typed);
    if (cat) {
      refinements(cat, head, 6).forEach((r) => push(prod(r)));
      const found = searchNames(cat, one.name, 6).sort((a, b) => Number(inList(a.label)) - Number(inList(b.label)));
      if (!head && found.length) {
        // rozpísané slovo („smot“): najprv všeobecná položka „Smotana“ (prídavné mená „smotanová“ sa preskočia)
        const lw = normalizeName(one.name).split(" ").pop() ?? "";
        const w = found
          .flatMap((f) => f.label.split(/\s+/))
          .find((x) => normalizeName(x).startsWith(lw) && !/(ova|ovy|ove|sky|ska|ske|cna|cne|cny)$/.test(normalizeName(x)));
        if (w) {
          const g = resolveName(cat, w);
          if (g?.level === "general") push(prod(g));
        }
      }
      found.forEach((r) => push(prod(r)));
    }
    // nepoznaný text ide na koniec („+ ban“) – Enter ho pridá presne tak
    if (!head) push(typed);
    return out.slice(0, 7);
  };

  // Bubliny sa prepočítajú len pri zmene textu, otvorení/zavretí okna a načítaní častých vecí či zoznamu –
  // nie pri pridaní (bublina sa nesmie pohnúť spod prsta). Počas ťukania sa nemenia vôbec.
  const [chips, setChips] = useState<Chip[]>([]);
  const [mode, setMode] = useState<"freq" | "type">("freq");
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const refill = (text: string) => {
    const m = text.trim().length >= 2 ? "type" : "freq";
    setMode(m);
    modeRef.current = m;
    setChips(computeChips(text));
    requestAnimationFrame(() => {
      if (stripRef.current) stripRef.current.scrollLeft = 0;
    });
  };

  // Ťukanie na bublinu: každý ťuk pridá kus hneď (počet na ikone). Keď sa chvíľu neťuká (pásik v bubline), bublina
  // sa označí ✓ a zmizne – časté veci nahradí ďalšia najčastejšie kupovaná vec, návrhy pri písaní sa vymenia za časté
  // veci (text je už preč, dá sa písať ďalší produkt). Počas cudzieho nákupu sa ťuky spoja do jednej žiadosti.
  // Bublina ostáva rovnako veľká ako pred ťuknutím (w = jej šírka pri prvom ťuknutí) – nič vedľa nej neposkočí.
  type Burst = { n: number; u: string | null; t: number; st: "on" | "done" | "out"; w: number | null };
  const [bursts, setBursts] = useState<Record<string, Burst>>({});
  const bRef = useRef<Record<string, Burst>>({});
  const bTm = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const putBurst = (k: string, b: Burst | null) => {
    if (b) bRef.current[k] = b;
    else delete bRef.current[k];
    setBursts({ ...bRef.current });
  };
  const anyOn = () => Object.values(bRef.current).some((b) => b.st === "on");
  const sendReq = (k: string, c: Chip) => {
    const b = bRef.current[k];
    if (requestMode && b && b.n > 0) void onAdd({ name: c.name, quantity: b.n, unit: b.u, categoryId: c.cat });
  };
  /** Ukončí všetky ťukania hneď (nový text, Enter, zavretie okna) – žiadosti sa odošlú, bubliny sa neanimujú. */
  const stopBursts = () => {
    for (const k of Object.keys(bRef.current)) {
      clearTimeout(bTm.current[k]);
      const c = chipsRef.current.find((x) => x.k === k);
      if (c && bRef.current[k]?.st === "on") sendReq(k, c);
    }
    bRef.current = {};
    setBursts({});
  };
  const chipsRef = useRef(chips);
  chipsRef.current = chips;
  const finish = (k: string) => {
    const c = chipsRef.current.find((x) => x.k === k);
    const b = bRef.current[k];
    if (!c || !b) return;
    sendReq(k, c);
    if (modeRef.current === "freq") {
      // časté veci: bublina odíde a na jej miesto príde ďalšia (ostatné sa nepohnú)
      putBurst(k, { ...b, st: "out" });
      bTm.current[k] = setTimeout(() => {
        putBurst(k, null);
        setChips((cs) => {
          const shown = new Set(cs.map((x) => itemKey(x.name)));
          // vrátené veci nenahrádzajú odchádzajúcu bublinu – patria na koniec radu
          const free = poolRef.current.filter((p) => !shown.has(itemKey(p.name)) && !inList(p.name) && !demoted.current.has(itemKey(p.name)));
          // Náhrada preberá miesto aj šírku (bubliny vedľa sa nepohnú) a názov musí byť celý: na miesto ide
          // najčastejšia vec, ktorá sa doň zmestí (keď sa nezmestí žiadna, ostane prázdne miesto). Najčastejšia vec,
          // ktorá sa nezmestila, sa nestratí – príde na koniec radu (tam nič neposúva).
          const w = b.w ?? undefined;
          const next = w ? free.find((p) => chipWidth(p) <= w) : free[0];
          const gap: Chip = { k: `gap:${k}`, kind: "gap", name: "", cat: null, q0: null, u: null, rec: false, w };
          const out = cs.map((x) => (x.k === k ? (next ? { ...freqChip(next), w } : gap) : x));
          if (free[0] && free[0] !== next) {
            // pred vrátené (zmazané) veci – tie ostávajú úplne na konci
            const at = out.findIndex((x) => demoted.current.has(itemKey(x.name)));
            out.splice(at < 0 ? out.length : at, 0, freqChip(free[0]));
          }
          return withBack(out);
        });
      }, OUT_MS);
      return;
    }
    // návrhy pri písaní: kým sa ťuká aj na inú bublinu, táto ostane s ✓; potom sa všetky vymenia za časté veci
    putBurst(k, { ...b, st: "done" });
    if (anyOn()) return;
    for (const x of Object.keys(bRef.current)) putBurst(x, { ...bRef.current[x]!, st: "out" });
    bTm.current[k] = setTimeout(() => {
      bRef.current = {};
      setBursts({});
      if (!txtRef.current.trim()) refill("");
    }, OUT_MS);
  };
  const arm = (k: string) => {
    clearTimeout(bTm.current[k]);
    bTm.current[k] = setTimeout(() => finish(k), BURST_MS);
  };
  useEffect(() => () => {
    Object.values(bTm.current).forEach(clearTimeout);
  }, []);

  /** Ikona preletí z bubliny do riadku v zozname. */
  const fly = (from: HTMLElement, c: Chip) => {
    if (prefersCalm()) return;
    const src = (from.querySelector(".em") as HTMLElement | null) ?? from;
    const a = src.getBoundingClientRect();
    setTimeout(() => {
      const scope = typing ? root.current?.querySelector(".aw-body") : document.querySelector(".bhm-list");
      if (!scope) return;
      const rows = [...scope.querySelectorAll<HTMLElement>(".row")];
      const row = rows.find((r) => sameProduct(r.querySelector(".tx > b")?.textContent ?? "", c.name)) ?? rows[0];
      const th = row?.querySelector<HTMLElement>(".th");
      if (!th) return;
      const b = th.getBoundingClientRect();
      if (b.bottom < 0 || b.top > window.innerHeight) return;
      const n = document.createElement("span");
      n.className = "bb-fly";
      n.innerHTML = `<span class="em em-${estimator.emoji(c.name, c.cat)}"></span>`;
      n.style.left = `${a.left + a.width / 2 - 15}px`;
      n.style.top = `${a.top + a.height / 2 - 15}px`;
      (root.current?.parentElement ?? document.body).appendChild(n);
      const dx = b.left + b.width / 2 - (a.left + a.width / 2);
      const dy = b.top + b.height / 2 - (a.top + a.height / 2);
      const anim = n.animate(
        [
          { transform: "translate(0,0) scale(1)", opacity: 1 },
          { transform: `translate(${dx * 0.45}px, ${dy * 0.5 - 34}px) scale(1.3)`, opacity: 1, offset: 0.45 },
          { transform: `translate(${dx}px, ${dy}px) scale(.85)`, opacity: 0.15 },
        ],
        { duration: 540, easing: "cubic-bezier(.3,.6,.3,1)" },
      );
      anim.onfinish = () => n.remove();
      anim.oncancel = () => n.remove();
    }, 70);
  };

  // Všeobecné názvy („korenie“) čakajú na výber druhu v okne; pri viacerých veciach naraz idú okná po jednom.
  type Ask = { name: string; quantity: number | null; unit: string | null; categoryId: string | null };
  const [asks, setAsks] = useState<Ask[]>([]);
  const kindsOf = (name: string) => optionsFor(name, estimator.catalog, boughtQ.data);
  const answer = (a: Ask, pick: { name: string; categoryId: string | null } | null) => {
    haptic(8);
    setAsks((q) => q.slice(1));
    void onAdd({ name: pick?.name ?? a.name, quantity: a.quantity, unit: a.unit, categoryId: pick ? pick.categoryId : a.categoryId, quiet: !requestMode, instant: !requestMode });
  };

  // Ťuk na bublinu: hneď do zoznamu. Prvý ťuk = počet z textu (alebo 1 ks), každý ďalší +1.
  const tap = (c: Chip, el: HTMLElement) => {
    if (c.kind === "multi") {
      submit();
      return;
    }
    const b = bRef.current[c.k];
    if (b && b.st !== "on") return; // už pridané, bublina odchádza
    haptic(8);
    // napísané „korenie“: najprv otázka na druh (časté veci domácnosti sa nepýtajú, tie pozná)
    if (modeRef.current === "type" && !b && kindsOf(c.name).length) {
      setAsks([{ name: c.name, quantity: c.q0, unit: c.q0 ? c.u : null, categoryId: c.cat }]);
      setTxt("");
      stopBursts();
      refill("");
      return;
    }
    const preset = !!c.q0 && (!b || !isCountable(c.u));
    const q = preset ? c.q0! : 1;
    const u = preset ? c.u : null;
    // presná šírka (aj zlomok px) bez zmenšenia pri stlačení (:active scale) – getComputedStyle, nie getBoundingClientRect
    const w = b?.w ?? c.w ?? (el.parentElement ? parseFloat(getComputedStyle(el.parentElement).width) || null : null);
    putBurst(c.k, { n: (b?.n ?? 0) + q, u: b?.u ?? u, t: Date.now(), st: "on", w });
    arm(c.k);
    // pole sa vyprázdni hneď – dá sa písať ďalší produkt; bubliny ostávajú, kým sa ťuká
    if (txtRef.current) setTxt("");
    if (requestMode) return;
    void onAdd({ name: c.name, quantity: q, unit: u, categoryId: c.cat, quiet: true, instant: true });
    fly(el, c);
  };
  const closeWin = () => {
    inp.current?.blur();
    onTyping(false);
  };
  // otvorenie/zavretie okna: rozpísaný text preč, žiadosti sa odošlú, časté veci nanovo
  useEffect(() => {
    stopBursts();
    if (!typing) setTxt("");
    refill(typing ? txtRef.current : "");
  }, [typing]); // eslint-disable-line react-hooks/exhaustive-deps
  // Položka zo zoznamu zmizla (zmazaná, napr. omylom ťuknutá bublina): ak patrí medzi časté veci a v rade nie je,
  // vráti sa doň – na koniec radu, aby nezavadzala ďalším veciam (v tomto zozname, kým je appka spustená; nový zoznam
  // začína s pôvodným poradím). Počas ťukania sa rad nehýbe – doplní sa po dobehnutí pásika.
  const prevOpen = useRef<string[]>([]);
  useEffect(() => {
    const now = open.map((i) => i.name);
    const prev = prevOpen.current;
    prevOpen.current = now;
    const gone = prev.filter((n) => !now.some((x) => sameProduct(x, n)));
    if (!gone.length) return;
    // aj bublina, na ktorej ešte beží pásik (po dobehnutí odíde, vec sa potom vráti na koniec)
    const back = poolRef.current.filter((p) => gone.some((g) => sameProduct(g, p.name)) && !chipsRef.current.some((c) => sameProduct(c.name, p.name) && !bRef.current[c.k]));
    if (!back.length) return;
    back.forEach((p) => demoted.current.add(itemKey(p.name)));
    if (modeRef.current !== "freq" || txtRef.current.trim() || Object.keys(bRef.current).length) return;
    setChips(withBack);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  // časté veci a katalóg sa načítajú neskôr; zoznam tiež – kým sa neťuká, bubliny sa doplnia
  useEffect(() => {
    if (!Object.keys(bRef.current).length) refill(txtRef.current);
  }, [poolReady, !!cat, open.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  // Okno pridávania sa drží presne vo viditeľnej časti obrazovky nad klávesnicou (nič neposkakuje).
  const [vv, setVv] = useState<{ top: number; h: number } | null>(null);
  useEffect(() => {
    const v = window.visualViewport;
    if (!typing || !v) {
      setVv(null);
      return;
    }
    const up = () => setVv((o) => (o && o.top === Math.round(v.offsetTop) && o.h === Math.round(v.height) ? o : { top: Math.round(v.offsetTop), h: Math.round(v.height) }));
    up();
    v.addEventListener("resize", up);
    v.addEventListener("scroll", up);
    return () => {
      v.removeEventListener("resize", up);
      v.removeEventListener("scroll", up);
    };
  }, [typing]);
  // iPhone pri otvorení klávesnice posunie obrazovku nahor (aby bolo vidieť pole) a po zatvorení ju niekedy nevráti –
  // pevné prvky (pole, bubliny, pozadie) potom ostanú o výšku klávesnice vyššie a horná lišta je mimo obrazovky.
  // Po zavretí okna sa stránka vráti presne tam, kde bola pred písaním.
  const pageY = useRef<number | null>(null);
  useEffect(() => {
    if (typing) return;
    const y = pageY.current;
    pageY.current = null;
    if (y == null) return;
    const vv = window.visualViewport;
    const fix = () => {
      if (vv && vv.offsetTop > 0.5) window.scrollTo(0, y);
    };
    window.scrollTo(0, y);
    const tms = [60, 250, 600, 1000].map((ms) => setTimeout(fix, ms));
    vv?.addEventListener("resize", fix);
    const off = setTimeout(() => vv?.removeEventListener("resize", fix), 1500);
    return () => {
      tms.forEach(clearTimeout);
      clearTimeout(off);
      vv?.removeEventListener("resize", fix);
    };
  }, [typing]);
  // stránka pod oknom sa neposúva
  useEffect(() => {
    if (!typing) return;
    const r = document.documentElement;
    const prev = r.style.overflow;
    r.style.overflow = "hidden";
    return () => {
      r.style.overflow = prev;
    };
  }, [typing]);
  // iPhone s otvorenou klávesnicou nepustí ťah prstom do zoznamu v okne: posúva celú viditeľnú plochu alebo stránku pod
  // oknom. Počas písania preto appka posúva zoznam sama – podľa polohy prsta na obrazovke (nie podľa prvku, ktorý telefón
  // dotyku pridelí), s dobehom po pustení. Prehliadač pri tom neposúva nič; výnimka je vodorovný rad bublín.
  useEffect(() => {
    if (!typing) return;
    type G = { x: number; y: number; top: number; ly: number; lt: number; v: number; mode: "x" | "y" | null; inBody: boolean };
    let g: G | null = null;
    let raf = 0;
    // otvorené okno druhov („korenie“) leží nad zoznamom – posúva sa jeho obsah
    const body = () => document.querySelector<HTMLElement>(".gk-b") ?? root.current?.querySelector<HTMLElement>(".aw-body") ?? null;
    const inside = (el: Element, x: number, y: number) => {
      const r = el.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    };
    const onStart = (e: TouchEvent) => {
      cancelAnimationFrame(raf);
      const p = e.touches[0];
      if (!p || e.touches.length > 1) {
        g = null;
        return;
      }
      const b = body();
      g = { x: p.clientX, y: p.clientY, top: b?.scrollTop ?? 0, ly: p.clientY, lt: performance.now(), v: 0, mode: null, inBody: !!b && inside(b, p.clientX, p.clientY) };
    };
    const onMove = (e: TouchEvent) => {
      const p = e.touches[0];
      if (!g || !p) {
        if (e.cancelable) e.preventDefault();
        return;
      }
      const dx = p.clientX - g.x;
      const dy = p.clientY - g.y;
      if (!g.mode && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) g.mode = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (g.mode === "x" && (e.target as Element).closest?.(".bb-row")) return; // bubliny sa posúvajú do strán samy
      if (e.cancelable) e.preventDefault();
      if (g.mode !== "y" || !g.inBody) return;
      const b = body();
      if (!b) return;
      b.scrollTop = g.top - dy;
      const now = performance.now();
      if (now > g.lt) g.v = (p.clientY - g.ly) / (now - g.lt);
      g.ly = p.clientY;
      g.lt = now;
    };
    const onEnd = () => {
      const s = g;
      g = null;
      if (!s || s.mode !== "y" || !s.inBody || performance.now() - s.lt > 80) return;
      const b = body();
      let v = s.v;
      if (!b || Math.abs(v) < 0.05) return;
      let last = performance.now();
      const step = (now: number) => {
        const dt = Math.min(32, now - last);
        last = now;
        const before = b.scrollTop;
        b.scrollTop -= v * dt;
        v *= Math.pow(0.95, dt / 16);
        if (Math.abs(v) > 0.02 && b.scrollTop !== before) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };
    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: false });
    document.addEventListener("touchend", onEnd);
    document.addEventListener("touchcancel", onEnd);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onEnd);
      document.removeEventListener("touchcancel", onEnd);
    };
  }, [typing]);

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    // Text priamo z poľa: klávesnica (napr. Gboard) môže mať posledné písmeno ešte len „rozpísané“
    // a stav by bol o písmeno pozadu („masl“ namiesto „maslo“).
    const now = inp.current?.value ?? txt;
    const parts = now.trim().length >= 2 ? chunks(now.trim()) : [];
    // „Hotovo“ na klávesnici pri prázdnom poli zavrie okno
    if (!parts.length) {
      if (typing && !now.trim()) closeWin();
      return;
    }
    const before = now;
    const general: Ask[] = [];
    // dlhý zápis naraz by otváral okno za oknom – vtedy sa pridá, čo je napísané (spresniť sa dá v detaile)
    const ask = parts.filter((x) => kindsOf(x.name).length).length <= MAX_ASKS;
    for (const x of parts) {
      const l = label(x.name);
      if (ask && kindsOf(x.name).length) {
        general.push({ name: cap(x.name.trim()), quantity: x.quantity, unit: x.unit, categoryId: l.categoryId });
        continue;
      }
      // neúspech: mimo žiadostí ostane v zozname riadok so „Skúsiť znova“, pri žiadosti sa text vráti do poľa
      void onAdd({ name: l.name, quantity: x.quantity, unit: x.unit, categoryId: l.categoryId, quiet: !requestMode, instant: !requestMode }).then(
        (o) => o === "FAILED" && requestMode && setTxt(before),
      );
    }
    if (general.length) setAsks(general);
    haptic([8, 40, 14]);
    // pridané – text aj návrhy preč, späť časté veci (dá sa písať ďalší produkt)
    setTxt("");
    stopBursts();
    refill("");
  };

  // Potiahnutie doku (bubliny, pole) nadol = skryť klávesnicu.
  const drag = useRef<{ x: number; y: number; id: number } | null>(null);
  const dragDown = (e: React.PointerEvent) => {
    drag.current = typing ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null;
  };
  const dragMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    const dy = e.clientY - d.y;
    if (dy > 36 && dy > Math.abs(e.clientX - d.x) * 1.4) {
      drag.current = null;
      closeWin();
    }
  };
  const dragEnd = () => {
    drag.current = null;
  };

  // Ťuk do zoznamu v okne = skryť klávesnicu (posúvanie nie). Ďalší ťuk na riadok otvorí detail ako inde.
  const tapAt = useRef<{ x: number; y: number } | null>(null);
  const listDown = (e: React.PointerEvent) => {
    tapAt.current = { x: e.clientX, y: e.clientY };
  };
  const listClick = (e: React.MouseEvent) => {
    const s = tapAt.current;
    // po potiahnutí riadku (+1 / −1) prehliadač pošle aj „click“ – ten okno nezatvára
    if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 10) return;
    // „Skúsiť znova“ pri neúspešnom pridaní funguje aj s otvorenou klávesnicou
    if ((e.target as Element).closest("[data-keep]")) return;
    e.stopPropagation();
    e.preventDefault();
    closeWin();
  };

  // Ťuk na bublinu nesmie zobrať poľu fokus (inak iPhone zavrie klávesnicu): zabrániť pointerdown aj mousedown.
  const keep = (e: React.SyntheticEvent) => e.preventDefault();

  const chipEl = (c: Chip) => {
    if (c.kind === "gap") return <span className="bb bb-gap" key={c.k} style={{ width: c.w }} aria-hidden="true" />;
    if (c.kind === "multi") {
      return (
        <span className="bb rec" key={c.k}>
          <button type="button" className="bb-m" onPointerDown={keep} onMouseDown={keep} onClick={() => submit()}>
            <span className="bb-pl">
              <I n="plus" w="bold" />
            </span>
            <span className="bb-t">
              <b>{tn("li.items", c.q0 ?? 0)}</b>
              <small>{c.name}</small>
            </span>
          </button>
        </span>
      );
    }
    const b = bursts[c.k];
    const on = b?.st === "on";
    const it = requestMode ? null : itemOf(c.name);
    const q0 = c.q0 && !b ? c.q0 : null;
    const e = c.rec ? estimator.est({ name: c.name, quantity: q0, unit: q0 ? c.u : null }, listStore) : null;
    const sub: string[] = [];
    if (c.kind === "typed" && !c.rec) sub.push(q0 ? fmtQty(q0, c.u) : "", t("li.asTyped"));
    else {
      if (it) sub.push(t("li.inList"));
      if (q0) sub.push(`${it ? "+" : ""}${fmtQty(q0, c.u)}`);
      if (c.tag) sub.push(c.tag);
      sub.push(e ? bubblePrice(e, !!q0) : t("li.noPrice"));
    }
    const showIcon = c.kind !== "typed" || c.rec;
    const bu = b?.u ? unitOf(b.u) : "ks";
    return (
      <span
        className={`bb${on ? " act" : ""}${b && !on ? ` ok ${b.st}` : ""}${c.kind === "typed" && !c.rec ? " typed" : ""}${c.k.startsWith("s:") ? " fq" : ""}`}
        style={b?.w || c.w ? { width: b?.w ?? c.w } : undefined}
        key={c.k}
      >
        <button
          type="button"
          className="bb-m"
          onPointerDown={keep}
          onMouseDown={keep}
          onClick={(ev) => tap(c, ev.currentTarget)}
          aria-describedby={pickHint}
        >
          {/* ikona s počtom v rohu – počet nezaberá miesto, bublina sa nezväčší */}
          <span className="bb-ic">
            {showIcon ? (
              <E k={estimator.emoji(c.name, c.cat)} s={30} key={b ? `e${b.t}` : "e"} />
            ) : (
              <span className="bb-pl">
                <I n="plus" w="bold" />
              </span>
            )}
            {b && (
              <span className="bb-n" key={on ? `n${b.n}` : "ok"} aria-live="polite">
                <span aria-hidden="true">{on ? (bu === "ks" ? formatNumber(b.n) : fmtQty(b.n, bu)) : <I n="check" w="bold" />}</span>
                <span className="sr-only">{t(requestMode ? "li.asked" : "li.addedQty", { q: fmtQty(b.n, b.u) })}</span>
              </span>
            )}
          </span>
          <span className="bb-t">
            <b>{c.kind === "typed" && !c.rec ? `„${c.name}“` : c.name}</b>
            {b ? <small aria-hidden="true">{t(requestMode ? "li.askedShort" : "li.added")}</small> : <small>{sub.filter(Boolean).join(" · ")}</small>}
          </span>
        </button>
        {/* pásik: o chvíľu sa ťukanie skončí a bublina odíde */}
        {on && <i className="bb-bar" key={`b${b.t}`} aria-hidden="true" />}
      </span>
    );
  };

  const strip =
    chips.length > 0 ? (
      <div className="bb-row" ref={stripRef} aria-label={mode === "type" ? t("li.suggestions") : t("li.staples")}>
        {mode === "freq" && <span className="bb-lab">{t("li.staples")}</span>}
        <span id={pickHint} className="sr-only">
          {t("li.pickHint")}
        </span>
        {chips.map(chipEl)}
      </div>
    ) : typing ? (
      <div className="bb-row" ref={stripRef}>
        <span className="bb-lab wide">{t("li.typeHint")}</span>
      </div>
    ) : !poolReady ? (
      // kým sa časté veci načítavajú, rad má vyhradené miesto – pole dole potom neposkočí
      <div className="bb-row" aria-hidden="true" style={{ visibility: "hidden" }} ref={stripRef}>
        <span className="bb">&nbsp;</span>
      </div>
    ) : null;

  const asked = asks[0];
  const askedKinds = asked ? kindsOf(asked.name) : [];

  return (
    <div
      className={`dock${typing ? " addwin" : ""}${glass ? " g-win" : ""}`}
      ref={root}
      style={typing ? ({ top: vv ? vv.top : 0, height: vv ? vv.h : "100dvh" } as CSSProperties) : undefined}
    >
      {asked && (
        <GeneralPick
          key={asks.length}
          name={asked.name}
          emoji={estimator.emoji(asked.name, asked.categoryId)}
          options={askedKinds.map((o) => {
            const e = estimator.est({ name: o.name, quantity: null, unit: null }, listStore);
            return { ...o, emoji: estimator.emoji(o.name, o.categoryId), price: e ? bubblePrice(e, false) : null };
          })}
          onPick={(o) => answer(asked, o)}
          onKeep={() => answer(asked, null)}
        />
      )}
      {typing && <div className="aw-bg" aria-hidden="true" />}
      {typing && (
        <div className="aw-head">
          {/* Späť = zavrieť okno a vrátiť sa do zoznamu (tam je Nakupovať a ‹ Nákupy) */}
          <button type="button" className="aw-back" onClick={closeWin} aria-label={t("li.backToList")}>
            <I n="caret-left" w="bold" />
          </button>
          <div className="aw-ti">
            <b>{/[\p{L}\d]/u.test(title) ? title : t("li.thisList")}</b>
            <small>{requestMode ? t("li.addAsk") : summary}</small>
          </div>
          <button type="button" className="aw-done" onClick={closeWin}>
            {t("li.done")}
          </button>
        </div>
      )}
      {typing && (
        <div className="aw-list">
          <div className="aw-body" onPointerDownCapture={listDown} onClickCapture={listClick}>
            {list}
          </div>
        </div>
      )}
      <div className="bb-dock" onPointerDown={dragDown} onPointerMove={dragMove} onPointerUp={dragEnd} onPointerCancel={dragEnd}>
        {ask}
        {strip}
        <form className={`field${glass ? " glass2" : ""}`} onSubmit={submit}>
          <input
            ref={inp}
            value={txt}
            onChange={(e) => {
              // nový text = nové bubliny; rozťukané bubliny sú už pridané, len sa ukončia
              setTxt(e.target.value);
              stopBursts();
              refill(e.target.value);
            }}
            onPointerDown={() => {
              // poloha stránky ešte pred tým, ako ju iPhone kvôli klávesnici posunie
              if (!typing) pageY.current = window.scrollY;
            }}
            onFocus={() => {
              if (pageY.current == null) pageY.current = window.scrollY;
              onTyping(true);
            }}
            onBlur={() =>
              setTimeout(() => {
                // klávesnicu skryl telefón (alebo ťuk mimo) – hneď späť do zoznamu, nič nečaká
                if (document.activeElement !== inp.current) onTyping(false);
              }, 150)
            }
            placeholder={requestMode ? t("ls.placeholderRequest") : t("li.placeholder")}
            autoComplete="off"
            autoCorrect="off"
            enterKeyHint="done"
            maxLength={160}
            aria-label={t("li.addAria")}
          />
          {txt ? (
            <button type="submit" className="m" aria-label={t("li.add")} onPointerDown={keep} onMouseDown={keep}>
              <I n="arrow-up" w="bold" />
            </button>
          ) : (
            <button type="button" className="m" onPointerDown={typing ? keep : undefined} onMouseDown={typing ? keep : undefined} onClick={onVoice} aria-label={t("li.voice")}>
              <I n="microphone" />
            </button>
          )}
        </form>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ detail položky */
const shortDate = (d: string) => formatDateTime(new Date(`${d}T00:00`), { day: "numeric", month: "numeric" });

export function ItemSheet({
  open,
  item,
  label,
  note: note0,
  householdId,
  estimator,
  listStore,
  otherLists,
  addedBy,
  recipeMarks,
  onClose,
}: {
  open: boolean;
  item: Item | null;
  label: string;
  note: string | null;
  householdId: string;
  estimator: Estimator;
  listStore: string | null;
  otherLists: ShoppingList[];
  addedBy?: string;
  /** Značky receptov zoznamu (pri surovine z receptov rozpis po receptoch). */
  recipeMarks?: Map<string, TripRecipe>;
  onClose: () => void;
}) {
  const [note, setNote] = useState(note0 ?? "");
  const [id, setId] = useState(item?.id);
  if (item && item.id !== id) {
    setId(item.id);
    setNote(note0 ?? "");
  }
  const listId = item?.list_id ?? "none";
  const update = useUpdateItem(listId);
  const remove = useDeleteItem(listId);
  const move = useMoveItem(householdId, listId);
  const listName = useListTitle(householdId);
  const restore = useRestoreItem();
  const toast = useToast();
  const bought = useBoughtNames(householdId);
  const fail = (err: unknown) => toast.show(errorMessage(err), "error");

  if (!item) return null;
  const it = item;
  const r = estimator.resolve(it.name);
  const u = unitOf(it.unit);
  const q = qtyOf(it);
  const e = estimator.est(it, listStore);
  const up = e?.price ?? null;
  const weighable = !r || u === "kg" || u === "l" || r.members.some((p) => p.buys.some((b) => /^(kg|g)$/i.test(b.u)));
  // všeobecný názov („korenie“) ponúkne rovnaké druhy ako okno pri pridávaní, ostatné to, čo domácnosť kupuje
  const kinds = optionsFor(it.name, estimator.catalog, bought.data);
  const refs: { level: string; label: string; category: string | null }[] = kinds.length
    ? kinds.slice(0, 16).map((o) => ({ level: "kind", label: o.name, category: o.categoryId }))
    : estimator.catalog ? refinements(estimator.catalog, r, 8) : [];
  const setQty = (quantity: number) => update.mutate({ id: it.id, patch: { quantity } }, { onError: fail });
  const save = () => {
    const n = note.trim();
    if (n !== (note0 ?? "").trim()) {
      // poznámka o recepte („na Guláš“) ostáva, mení sa len vlastná časť
      const full = it.note && note0 && it.note !== note0 ? it.note.replace(note0, n).replace(/^ · | · $/g, "") : n;
      update.mutate({ id: it.id, patch: { note: full || null } }, { onError: fail });
    }
    onClose();
  };
  const del = () => {
    remove.mutate(it.id, { onError: fail });
    toast.show(t("li.deleted", { name: label }), "info", { undo: () => void restore(it) });
    onClose();
  };
  const sv = up?.product.size_value ?? null, su = up?.product.size_unit ?? null;
  const perWhat = e?.perKg ? "/ kg" : sv && sv > 0 && (su === "g" || su === "ml" || su === "ks") ? t("li.perPack", { size: packLabel(sv, su) }) : null;
  const perUnit = e && !e.perKg ? unitPriceLabel(e) : null;
  // Surovina z receptov: množstvo je presne to, čo chcú recepty – mení sa porciami receptu, nie tu (návrh 2).
  const fromRecipes = it.qty_manual ? null : recipeAmount(it);
  const store = listStore ? (storeName(listStore) ?? "") : "";

  return (
    <Sheet open={open} onClose={save} label={label}>
      <div className="sh-head">
        <span className="th lg">
          <E k={estimator.emoji(label, it.category_id)} s={44} />
        </span>
        <div className="grow">
          <h2>{label}</h2>
          <div className="meta">
            {r ? category(r.category).name : it.category_id && it.category_id !== "other" ? category(it.category_id).name : t("li.custom")}
            {addedBy ? ` · ${t("li.addedBy", { name: addedBy })}` : ""}
          </div>
        </div>
      </div>
      <div className="sh-body">
        {fromRecipes ? (
          <div className="rp-sa">
            <div className="rp-sat">
              <span className="k">{t("li.forRecipesTotal")}</span>
              <b>{fromRecipes.total}</b>
            </div>
            {fromRecipes.per.length > 0 && (
              <ul className="rp-xl">
                {fromRecipes.per.map((p) => {
                  const m = recipeMarks?.get(p.name);
                  return (
                    <li key={p.key}>
                      {m ? <RecipeMark r={m} /> : null}
                      <span className="rp-xn">
                        <b>{p.name}</b>
                      </span>
                      <b className="rp-xa">{p.text}</b>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="meta">{t("li.recipeAmountNote")}</p>
          </div>
        ) : (
        <div className="qblock">
          <Stepper label={fmtQty(q, u)} minDisabled={q <= minQty(u)} onMinus={() => setQty(bump(q, u, -1))} onPlus={() => setQty(bump(q, u, 1))} />
          {weighable && (
            <Seg<"ks" | "x">
              value={u === "kg" || u === "g" || u === "l" || u === "ml" ? "x" : "ks"}
              onChange={(v) => {
                const cur = u === "kg" || u === "g" || u === "l" || u === "ml" ? "x" : "ks";
                if (v === cur) return;
                update.mutate({ id: it.id, patch: v === "ks" ? { unit: null, quantity: 1 } : { unit: u === "l" || u === "ml" ? "l" : "kg", quantity: 1 } }, { onError: fail });
              }}
              items={[
                ["ks", t("li.pieces")],
                ["x", u === "l" || u === "ml" ? t("li.liters") : t("li.weight")],
              ]}
            />
          )}
          <div className="qopts">
            {(u === "kg" ? [0.25, 0.5, 1, 2] : u === "l" ? [0.5, 1, 2, 3] : u === "g" ? [100, 250, 500, 1000] : [1, 2, 3, 6]).map((x) => (
              <button type="button" key={x} className={`chip plain${Math.abs(x - q) < 0.001 ? " on" : ""}`} onClick={() => setQty(x)}>
                {fmtQty(x, u)}
              </button>
            ))}
          </div>
        </div>
        )}
        <div className="pinfo">
          <div className="pi-top">
            <div>
              <div className="k">{t("li.estK")}</div>
              <div className="price">{e ? `~${eur(e.v)}` : "–"}</div>
            </div>
            {up && (
              <div className="ra">
                <div className="k">{t("li.usual")}</div>
                {/* pravidlá cien (body 12/14): cena za balenie výrobku z bločku („0,99 € za 1 l“), pri tovare na váhu
                    za kg; cena za kg/l len sivo pod ňou – nikdy €/ks */}
                <div className="pv">
                  {eur(up.up)} {perWhat ? <small className="pv-u">{perWhat}</small> : null}
                </div>
                {perUnit ? <div className="pv-k">{perUnit}</div> : null}
              </div>
            )}
          </div>
          {e && <EstWhy e={e} />}
          {up?.shop && <p className="meta">{t("li.shopPrice", { product: productTag(up.product), date: shortDate(up.date) }).replace(/\.\.(\s|$)/, ".$1")}{up.shopAdjusted ? ` ${t("li.shopAdjusted")}` : ""}</p>}
          {up && !up.shop && (
            <p className="meta">
              {t("li.withProduct", { product: productTag(up.product) })}{" "}
              {/* „2. 11.“ už končí bodkou – veta za dátumom by mala dve („2. 11..“) */}
              {t(up.promo ? "li.priceFromPromo" : "li.priceFrom", { store: storeName(storeKeyOf(up.store ?? "")) ?? up.store ?? "", date: shortDate(up.date) }).replace(/\.\.(\s|$)/, ".$1")}
              {r && r.members.length > 1 && eur(up.min) !== eur(up.max) ? ` ${t("li.rangeProducts", { min: eur(up.min), max: eur(up.max) })}` : ""}
              {!up.same && listStore && store ? ` ${t("li.notHereYet", { store })}` : ""}
              {r && r.members.length > 1 ? ` ${t("li.refineProduct")}` : ""}
            </p>
          )}
          {packUnknown(e) && (
            <PackRefine
              key={e.price.product.id}
              e={e}
              sizes={(r?.members ?? []).filter((m) => m.size_value).map((m) => ({ v: Number(m.size_value), u: m.size_unit }))}
              liquid={it.category_id === "beverages" || it.category_id === "alcohol"}
            />
          )}
          {!up && <p className="meta">{t("li.noPriceNote")}</p>}
          {up && up.history.length > 0 && (
            <div className="hist">
              {up.history.map((x, i) => (
                <div key={i}>
                  <span>{shortDate(x.d)}</span>
                  <StoreMark store={x.s} />
                  <b>{eur(x.p)}</b>
                </div>
              ))}
            </div>
          )}
        </div>
        {refs.length > 0 && (
          <div className="mv">
            <span className="k">
              {t("li.refine")} <small>· {t("li.optional")}</small>
            </span>
            <div className="chips wrap">
              {refs.map((x) => (
                <button
                  type="button"
                  key={`${x.level}:${x.label}`}
                  className="chip plain"
                  onClick={() => {
                    const prev = { name: it.name, category_id: it.category_id };
                    update.mutate({ id: it.id, patch: { name: x.label, category_id: x.category ?? it.category_id } }, { onError: fail });
                    toast.show(t("li.refined", { name: x.label }), "success", { undo: () => update.mutate({ id: it.id, patch: prev }, { onError: fail }) });
                  }}
                >
                  <E k={estimator.emoji(x.label, x.category)} />
                  {x.label}
                </button>
              ))}
            </div>
          </div>
        )}
        <label className="fl">
          <span>{t("li.note")}</span>
          <input id="item-note" value={note} onChange={(ev) => setNote(ev.target.value)} placeholder={t("li.notePh")} maxLength={200} />
        </label>
        {otherLists.length > 0 && (
          <div className="mv">
            <span className="k">{t("li.moveTo")}</span>
            <div className="chips wrap">
              {otherLists.map((l) => (
                <button
                  type="button"
                  key={l.id}
                  className="chip plain"
                  onClick={() => {
                    move.mutate({ itemId: it.id, targetListId: l.id }, { onSuccess: () => toast.show(t("li.moved", { name: listName(l) }), "success"), onError: fail });
                    onClose();
                  }}
                >
                  <StoreTile k={listStoreKey(l)} n={l.name} s={22} />
                  <span className="ell">{listName(l)}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="sh-act">
          <Btn cls="danger soft" onClick={del}>
            <I n="trash" />
            {t("li.delete")}
          </Btn>
          <Btn cls="pri" onClick={save}>
            {t("li.done")}
          </Btn>
        </div>
      </div>
    </Sheet>
  );
}

/* ------------------------------------------------------------------ pomocníci */
/**
 * Kde začína klávesnica (horný okraj viditeľnej časti stránky). iPhone kreslí klávesnicu cez stránku
 * a výšku okna pritom hlási rôzne, preto sa meria priamo viditeľná oblasť – nie rozdiel výšok.
 * Na Androide sa stránka zmenší sama, vtedy je to spodok obrazovky. Mimo písania null.
 */
export function useKeyboardEdge(active: boolean) {
  const [edge, setEdge] = useState<number | null>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!active || !vv) {
      setEdge(null);
      return;
    }
    const update = () => setEdge(Math.round(vv.offsetTop + vv.height));
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, [active]);
  return edge;
}

/** „Vrátiť“ po odstránení: položka sa pridá znova s rovnakým množstvom, upresnením a kategóriou. */
export function useRestoreItem() {
  const add = useAddItem();
  const toast = useToast();
  return (item: Item) =>
    add
      .mutateAsync({ listId: item.list_id, name: item.name, quantity: item.quantity, unit: item.unit, note: item.note, categoryId: item.category_id })
      .catch((err) => toast.show(errorMessage(err), "error"));
}
