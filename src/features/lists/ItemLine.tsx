/**
 * Spoločný riadok položky (návrh „jeden systém“, 15. 12.): ten istý vzhľad v zozname (navyše aj suroviny receptov),
 * v nákupe aj v košíku. Riadok rieši len vzhľad – ťuk, potiahnutie a menu sú v obale (SwipeRow, role=checkbox).
 *
 *   [ikona]  Názov                                   hlavné množstvo
 *            na čo: Ⓟ 250 ml · Ⓐ 350 ml               + 1 ks navyše
 *            výrobok: Rajo 1 l · 0,99 €/l             ~1,98 €
 *
 * Pravidlá: pôvod (recepty s množstvami) len keď je zdrojov viac alebo receptov v zozname viac; výrobok z bločku a cena
 * za jednotku na vlastnom tichom riadku; obchod len pri zozname s obchodom, keď je cena odinakiaľ. Každý riadok na jeden
 * riadok (…). Pravý stĺpec má vždy to isté poradie: koľko kúpiť → navyše (oranžovo) → odhad ceny. Štýly: item-line.css.
 */
import type { ReactNode } from "react";
import { t } from "@/i18n";
import { eur, storeKeyOf, storeName } from "@/mockup/kit";
import { productTag, type Estimate } from "./itemCatalog";
import "./item-line.css";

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
    if (u === "ks" && v > 1) return `${eur(e.price.up / v)}/ks`;
  }
  return qty > 1 ? `${eur(e.price.up)}/ks` : null;
}

/** Časť riadku pod názvom; medzi časťami je bodka (CSS). */
export type SubPart = { key: string; node: ReactNode; tone?: "acc" | "ter" | "note" } | null | false | undefined | "";
type Part = Exclude<SubPart, null | false | undefined | "">;
const clean = (ps: SubPart[]) => ps.filter(Boolean) as Part[];

/**
 * Pod názvom najviac dva tiché riadky, každý s jedným významom a vždy na jeden riadok (dlhé sa skrátia „…“, detail je
 * po ťuknutí): `parts` = na čo a pre koho (recepty s množstvami, poznámka, kto pridal), `quiet` = aký výrobok a za koľko
 * (výrobok z bločku · cena za jednotku · iný obchod).
 */
export function ItemSub({ parts, quiet = [], cls = "" }: { parts: SubPart[]; quiet?: SubPart[]; cls?: string }) {
  const a = clean(parts),
    b = clean(quiet);
  const line = (ps: Part[], c: string) => (
    <span className={`il-sub${c}${cls ? ` ${cls}` : ""}`}>
      {ps.map((p) => (
        <span key={p.key} className={`il-s${p.tone ? ` ${p.tone}` : ""}`}>
          {p.node}
        </span>
      ))}
    </span>
  );
  return (
    <>
      {a.length ? line(a, "") : null}
      {b.length ? line(b, " q") : null}
    </>
  );
}

/** Pravý stĺpec: hlavné množstvo (text alebo tlačidlo), „+ 1 ks“ navyše, odhad ceny. */
export function ItemAmt({ main, extra, price, cls = "" }: { main: ReactNode; extra?: string | null; price?: number | null; cls?: string }) {
  return (
    <span className={`il-amt ${cls}`}>
      {typeof main === "string" ? <b className="il-q">{main}</b> : main}
      {extra ? <small className="il-x">{t("li.extraAmt", { qty: extra })}</small> : null}
      {price != null ? <small className="il-p">~{eur(price)}</small> : null}
    </span>
  );
}

/**
 * Výrobok, s ktorým odhad počíta (z bločku), cena za jednotku a obchod, ak je iný ako obchod zoznamu.
 * „Maslo 250 g · 9,96 €/kg · Lidl“. Bez odhadu nič.
 */
export function productParts(e: Estimate | null, listStore: string | null, qty = 1, kinds = 0): SubPart[] {
  if (!e) return [];
  const unit = unitPriceLabel(e, qty);
  const prod = kinds > 0 || e.price.product.brand ? productTag(e.price.product) : null;
  const sk = e.price.store ? storeKeyOf(e.price.store) : null;
  // obchod len pri zozname s obchodom, keď je cena odinakiaľ (bez obchodu by sa „Lidl“ opakoval pri každej položke)
  const other = listStore && e.price.store && !e.price.same && sk !== listStore ? (storeName(sk) ?? e.price.store) : null;
  return [
    prod && { key: "prod", node: prod },
    unit && { key: "unit", node: unit },
    other && { key: "store", node: other, tone: "ter" },
  ];
}

/** Navyše od iného člena domácnosti: „navyše: Lucia“ (množstvo je vpravo „+ 1 ks navyše“). */
export function extraByPart(qty: string | null | undefined, by?: string | null): SubPart {
  if (!qty || !by) return null;
  return { key: "extra", node: t("li.extraBy", { name: by }), tone: "acc" };
}
