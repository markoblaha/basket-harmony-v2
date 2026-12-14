/**
 * Poznámka suroviny z receptu v zozname: ukáže sa len koľko chce recept („potrebné 65 g“). Staršie položky majú
 * pred tým aj veľkosť balenia („250 g · potrebné 65 g“) – tá sa vynechá; ak bolo balenie presne podľa receptu
 * („250 g“ bez „potrebné“), je to práve množstvo z receptu (pokyn majiteľa 29. 11.).
 */
import { formatNumber, t } from "@/i18n";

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
 * Oranžová poznámka v zozname (pokyn majiteľa 30. 11.): len koľko treba na recept – pri viacerých receptoch súčet
 * („potrebné 65 g“ + „potrebné 100 g“ = „potrebné 165 g“). Veľkosť balenia („250 g“) a názov receptu („na Guláš“)
 * sa vynechajú (celá poznámka je v detaile položky): balenie vypočíta odhad z histórie cien. Vlastná poznámka ostane.
 */
export function recipeNeed(note: string | null | undefined): string {
  if (!note) return "";
  const needPrefix = t("rc.needed", { qty: "" }).trim();
  const forPrefix = t("rc.forRecipe", { names: "" }).trim();
  const all = note.split("·").map((x) => x.trim()).filter((x) => x && !/undefined|NaN/.test(x));
  const needs = all.filter((x) => x.startsWith(needPrefix)).map((x) => x.slice(needPrefix.length).trim());
  // Bez „potrebné“: samotné množstvo z receptu (balenie presne podľa receptu) je práve potreba.
  if (!needs.length) needs.push(...all.filter((x) => AMOUNT.test(x) && !/×/.test(x)).slice(0, 1));
  const others = all.filter((x) => !x.startsWith(needPrefix) && !AMOUNT.test(x) && !(forPrefix && x.startsWith(`${forPrefix} `)));
  const out: string[] = [];
  if (needs.length) out.push(t("rc.needed", { qty: sumAmounts(needs) }));
  return [...out, ...others].join(" · ");
}

/** „65 g“ + „100 g“ → „165 g“; rôzne jednotky ostanú vedľa seba („2 ks + 100 g“). */
function sumAmounts(list: string[]): string {
  const sums = new Map<string, number>();
  const keep: string[] = [];
  for (const a of list) {
    const m = a.match(/^(\d+(?:[.,]\d+)?)\s?(.+)$/);
    const u = m?.[2]?.trim();
    if (!m || !u || !/^(g|kg|ml|l|ks)$/.test(u)) {
      if (!keep.includes(a)) keep.push(a);
      continue;
    }
    sums.set(u, (sums.get(u) ?? 0) + Number(m[1]!.replace(",", ".")));
  }
  const parts = [...sums].map(([u, v]) => `${formatNumber(Math.round(v * 100) / 100)} ${u}`);
  return [...parts, ...keep].join(" + ");
}

/** Vlastná časť poznámky (nie „potrebné …“, množstvo ani „na <recept>“) – napr. „bez laktózy“. */
export function noteExtras(note: string | null | undefined): string {
  if (!note) return "";
  const needPrefix = t("rc.needed", { qty: "" }).trim();
  const forPrefix = t("rc.forRecipe", { names: "" }).trim();
  return note
    .split("·")
    .map((x) => x.trim())
    .filter((x) => x && !/undefined|NaN/.test(x) && !x.startsWith(needPrefix) && !AMOUNT.test(x) && !(forPrefix && x.startsWith(`${forPrefix} `)))
    .join(" · ");
}
