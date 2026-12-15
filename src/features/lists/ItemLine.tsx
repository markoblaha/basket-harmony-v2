/**
 * Spoločný riadok položky (návrh „jeden systém“, 15. 12.): ten istý vzhľad v zozname (navyše aj suroviny receptov),
 * v nákupe aj v košíku. Riadok rieši len vzhľad – ťuk, potiahnutie a menu sú v obale (SwipeRow, role=checkbox).
 *
 *   [ikona]  Názov                                   hlavné množstvo
 *            druhý riadok: odkiaľ · výrobok · €/kg     + navyše
 *                                                     ~cena
 *
 * Pravidlá druhého riadku: pôvod (recepty s množstvami) len keď je zdrojov viac, „+1 ks navyše“ vždy oranžovo,
 * výrobok z bločku a cena za jednotku ako tichý text, obchod len keď je iný ako obchod zoznamu.
 * Pravý stĺpec má vždy to isté poradie: koľko kúpiť → navyše → odhad ceny. Štýly: item-line.css.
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

/** Časť druhého riadku; medzi časťami je bodka (CSS). */
export type SubPart = { key: string; node: ReactNode; tone?: "acc" | "ter" | "note" } | null | false | undefined | "";

export function ItemSub({ parts, cls = "" }: { parts: SubPart[]; cls?: string }) {
  const ps = parts.filter(Boolean) as Exclude<SubPart, null | false | undefined | "">[];
  if (!ps.length) return null;
  return (
    <span className={`il-sub ${cls}`}>
      {ps.map((p) => (
        <span key={p.key} className={`il-s${p.tone ? ` ${p.tone}` : ""}`}>
          {p.node}
        </span>
      ))}
    </span>
  );
}

/** Pravý stĺpec: hlavné množstvo (text alebo tlačidlo), „+ 1 ks“ navyše, odhad ceny. */
export function ItemAmt({ main, extra, price, cls = "" }: { main: ReactNode; extra?: string | null; price?: number | null; cls?: string }) {
  return (
    <span className={`il-amt ${cls}`}>
      {typeof main === "string" ? <b className="il-q">{main}</b> : main}
      {extra ? <small className="il-x">+&nbsp;{extra}</small> : null}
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
  const other = e.price.store && !e.price.same && sk !== listStore ? (storeName(sk) ?? e.price.store) : null;
  return [
    prod && { key: "prod", node: prod },
    unit && { key: "unit", node: unit },
    other && { key: "store", node: other, tone: "ter" },
  ];
}

/** „+1 ks navyše“ (od iného člena: „+1 ks navyše · Lucia“). */
export function extraPart(qty: string | null | undefined, by?: string | null): SubPart {
  if (!qty) return null;
  return { key: "extra", node: by ? t("li.forYouBy", { qty: `+${qty}`, name: by }) : t("li.forYou", { qty: `+${qty}` }), tone: "acc" };
}
