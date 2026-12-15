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
  if (uu === "ks" || uu === "bal") return `${f2(n)}\u00a0${unitLabel(uu)}`;
  return `${f2(n)}\u00a0${uu}`;
}

export function isCountable(unit: string | null | undefined): boolean {
  return !unit || unit === "ks" || unit === "bal";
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
  return formatQuantity(quantity ?? null, unit ?? null) ?? "";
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
