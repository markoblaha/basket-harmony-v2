/**
 * Značky receptov v nákupe (pokyn majiteľa 1. 12.): každý recept v zozname dostane farebný krúžok s písmenom
 * (napr. „V“ fialová, „P“ tyrkysová). Ten istý krúžok je v lište nákupu pri názve receptu aj pri potrebe suroviny
 * („potrebné 200 ml“), takže je jasné, do ktorého receptu surovina ide.
 * Recepty sa berú z poznámky suroviny („… · na Guláš“, viac receptov „na Guláš, Palacinky“) – tá ostáva pri položke
 * aj keď sa zoznam premenuje alebo plán receptu patrí inému zoznamu. Štýly: src/styles/shopbar.css (.rmk).
 */
import { t } from "@/i18n";
import { itemNeeds } from "@/features/recipes/logic";

export type TripRecipe = { name: string; mark: string; hue: number };

const HUES = 6;

/** Recepty, na ktoré je surovina („na Guláš, Palacinky“ → [Guláš, Palacinky]). Čiarka pred veľkým písmenom = ďalší recept. */
export function recipesOfNote(note: string | null | undefined): string[] {
  if (!note) return [];
  const prefix = `${t("rc.forRecipe", { names: "" }).trim()} `;
  const seg = note
    .split("·")
    .map((x) => x.trim())
    .find((x) => x.startsWith(prefix));
  if (!seg) return [];
  return seg
    .slice(prefix.length)
    .split(/,\s+(?=\p{Lu})/u)
    .map((x) => x.trim())
    .filter(Boolean);
}

/** Recepty nákupu v stálom poradí (podľa abecedy – farba receptu sa počas nákupu nemení) so značkou a farbou. */
export function tripRecipes(notes: (string | null)[], extra: string[] = []): TripRecipe[] {
  const names = [...new Set([...notes.flatMap(recipesOfNote), ...extra.map((x) => x.trim()).filter(Boolean)])].sort((a, b) => a.localeCompare(b, "sk"));
  const words = (n: string) => n.split(/\s+/).filter((w) => /\p{L}/u.test(w));
  const one = (n: string) => (words(n)[0] ?? n).charAt(0).toUpperCase();
  const two = (n: string) => {
    const w = words(n);
    return (w[0]?.charAt(0) ?? "").toUpperCase() + (w[1]?.charAt(0) ?? w[0]?.charAt(1) ?? "").toLowerCase();
  };
  const count = (f: (n: string) => string, m: string) => names.filter((n) => f(n) === m).length;
  const used = new Set<string>();
  return names.map((name, i) => {
    let mark = one(name);
    if (count(one, mark) > 1) mark = two(name);
    if (used.has(mark)) mark = `${mark.charAt(0)}${i + 1}`;
    used.add(mark);
    return { name, mark, hue: i % HUES };
  });
}

/** Recepty položky: z potrieb (needs), staršia položka z poznámky („na Guláš“). */
export function recipesOfItem(i: { note: string | null; needs?: unknown }): string[] {
  const nd = itemNeeds(i);
  return nd ? [...new Set(nd.map((x) => x.n))] : recipesOfNote(i.note);
}

/**
 * Značky receptov zoznamu – rovnaké v zozname aj v nákupe: recepty z potrieb položiek (needs), zo staršej poznámky
 * („na Guláš“) a z plánov receptov zoznamu. Počíta sa zo všetkých položiek (aj z košíka), aby sa značka počas nákupu
 * nezmenila.
 */
export function listRecipeMarks(items: { note: string | null; needs?: unknown }[], planNames: string[]): TripRecipe[] {
  return tripRecipes(
    items.map((i) => i.note),
    [...planNames, ...items.flatMap((i) => (itemNeeds(i) ?? []).map((x) => x.n))],
  );
}

/** Krúžok receptu (len vzhľad – názov receptu je vždy aj v texte okolo alebo v lište). */
export function RecipeMark({ r }: { r: TripRecipe }) {
  return (
    <span className="rmk" data-h={r.hue} title={r.name} aria-hidden="true">
      {r.mark}
    </span>
  );
}
