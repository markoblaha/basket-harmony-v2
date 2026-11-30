/**
 * Poznámka suroviny z receptu v zozname: ukáže sa len koľko chce recept („potrebné 65 g“). Staršie položky majú
 * pred tým aj veľkosť balenia („250 g · potrebné 65 g“) – tá sa vynechá; ak bolo balenie presne podľa receptu
 * („250 g“ bez „potrebné“), je to práve množstvo z receptu (pokyn majiteľa 29. 11.).
 */
import { t } from "@/i18n";

const AMOUNT = /^(\d+(?:[.,]\d+)?\s?×\s?)?\d+(?:[.,]\d+)?\s?(?:g|kg|dkg|ml|dl|l|ks)$/i;

export function needOnly(note: string | null | undefined): string {
  if (!note) return "";
  const needed = t("rc.needed", { qty: "" }).trim();
  const all = note.split("·").map((x) => x.trim()).filter(Boolean);
  const hasNeed = all.some((x) => x.startsWith(needed));
  // „potrebné 0 undefined“ – staršie položky zo suroviny bez množstva; nemá čo povedať (ani balenie pred ním)
  const parts = all.filter((x) => !/undefined|NaN/.test(x));
  return parts
    .map((x) => (AMOUNT.test(x) ? (hasNeed ? null : t("rc.needed", { qty: x })) : x))
    .filter((x): x is string => !!x)
    .join(" · ");
}

/**
 * Poznámka v režime nákupu (obchod): len krátka potreba receptu („2 ks“) a vlastná poznámka človeka.
 * Názov receptu („na Znojemský guláš…“) a veľkosť balenia sa vynechajú – v obchode len predlžujú riadok.
 */
export function shopNote(note: string | null | undefined): { need: string; extra: string } {
  const needPrefix = t("rc.needed", { qty: "" }).trim();
  const forPrefix = t("rc.forRecipe", { names: "" }).trim();
  const parts = needOnly(note)
    .split("·")
    .map((x) => x.trim())
    .filter(Boolean);
  const needPart = parts.find((x) => x.startsWith(needPrefix));
  const extra = parts.filter((x) => x !== needPart && !(forPrefix && x.startsWith(`${forPrefix} `))).join(", ");
  return { need: needPart ? needPart.slice(needPrefix.length).trim() : "", extra };
}
