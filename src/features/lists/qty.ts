/**
 * Množstvo v nákupnom zozname. Zoznam počíta v kusoch: položka bez jednotky
 * je „1 ks“, tlačidlami +/− sa mení počet kusov. Váhové a objemové jednotky
 * (kg, l…) z rýchleho zadávania („jablká 1,5 kg“) sa len zobrazia – na ne
 * sa tlačidlá nehodia, menia sa v úprave položky.
 */
import { formatNumber } from "@/i18n";
import { formatQuantity, unitLabel } from "@/lib/parseItem";
import { normalizeName } from "@/lib/categories";

const f2 = (x: number) => formatNumber(x, { maximumFractionDigits: 2 });
/** „3 ks“, „500 g“ (pri kg pod 1), „1,5 kg“, „2 bal.“ – množstvo položky v riadku zoznamu a nákupu. */
export function fmtQty(q: number | null, u: string | null): string {
  const n = q ?? 1;
  const uu = u === "bal" ? "bal" : u || "ks";
  // nezlomiteľná medzera: „800 g“ sa nerozdelí na dva riadky
  if (uu === "kg") return n < 1 ? `${f2(Math.round(n * 1000))}\u00a0g` : `${f2(Math.round(n * 100) / 100)}\u00a0kg`;
  if (uu === "l") return n < 1 ? `${f2(Math.round(n * 1000))}\u00a0ml` : `${f2(Math.round(n * 100) / 100)}\u00a0l`;
  if (uu === "g" && n >= 1000) return `${f2(Math.round(n / 10) / 100)}\u00a0kg`;
  if (uu === "ml" && n >= 1000) return `${f2(Math.round(n / 10) / 100)}\u00a0l`;
  if (uu === "ks" || uu === "bal") return `${f2(n)}\u00a0${unitLabel(uu)}`;
  return `${f2(n)}\u00a0${uu}`;
}

export function isCountable(unit: string | null | undefined): boolean {
  return !unit || unit === "ks" || unit === "bal";
}

/**
 * Druh jednotky: čo sa dá sčítať (rovnako v databáze – public.unit_family/unit_factor). Kusy (aj bez jednotky),
 * balenia, hmotnosť (g, dkg, kg → g), objem (ml, dl, l → ml); iná jednotka len sama so sebou.
 */
export function unitFamily(unit: string | null | undefined): string {
  const u = (unit ?? "").trim().toLowerCase();
  if (!u || u === "ks") return "ks";
  if (u === "g" || u === "dkg" || u === "kg") return "g";
  if (u === "ml" || u === "dl" || u === "l") return "ml";
  return u;
}
/** Veľkosť jednotky v základnej jednotke druhu (kg = 1000 g, dl = 100 ml). */
export function unitFactor(unit: string | null | undefined): number {
  const u = (unit ?? "").toLowerCase();
  return u === "kg" || u === "l" ? 1000 : u === "dl" ? 100 : u === "dkg" ? 10 : 1;
}
/**
 * Koľko pridať k riadku v jeho jednotke (500 g k riadku v kg = 0,5), alebo null, ak sa jednotky nedajú sčítať
 * (kusy a gramy). Bez čísla = 1 – ako databáza (add_item).
 */
export function addedIn(rowUnit: string | null | undefined, quantity: number | null | undefined, unit: string | null | undefined): number | null {
  if (unitFamily(rowUnit) !== unitFamily(unit)) return null;
  return Math.round(((countOf(quantity) * unitFactor(unit)) / unitFactor(rowUnit)) * 1000) / 1000;
}

export function countOf(quantity: number | null | undefined): number {
  return quantity && quantity > 0 ? Number(quantity) : 1;
}

/** „3 ks“, „1 bal“, „1,5 kg“ (v angličtine „3 pcs“, „1 pack“, „1.5 kg“) */
export function qtyLabel(quantity: number | null | undefined, unit: string | null | undefined): string {
  if (isCountable(unit)) {
    const n = formatNumber(countOf(quantity), { maximumFractionDigits: 2 });
    return `${n} ${unitLabel(unit === "bal" ? "bal" : "ks")}`;
  }
  return quantity == null ? (formatQuantity(null, unit ?? null) ?? "") : fmtQty(quantity, unit ?? null);
}

/**
 * Slovo bez koncovky a bez vkladnej samohlásky – rôzne tvary toho istého slova dajú rovnaký kľúč:
 * „banány“ = „banán“, „rožky“ = „rožok“, „cukru“ = „cukor“, „mlieka“ = „mlieko“.
 */
function stemWord(w: string): string {
  const s = w.length > 3 ? w.replace(/(ami|ach|ov|om|ia|ie|y|a|e|i|o|u)$/, "") : w;
  return s.replace(/([^aeiouy])[oe]([^aeiouy])$/, "$1$2");
}

/** Kľúč položky v zozname: bez diakritiky, veľkých písmen a koncoviek. */
export function itemKey(name: string): string {
  return normalizeName(name)
    .split(" ")
    .map(stemWord)
    .join(" ");
}

/** Tá istá vec v zozname aj v inom tvare („Banán“ a „Banány“) – pripočíta sa k jednému riadku. „Mlieko“ a „Mlieko polotučné“ sú dve veci. */
export function sameProduct(a: string, b: string): boolean {
  return itemKey(a) === itemKey(b);
}
