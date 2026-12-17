/**
 * Dlhé názvy receptov (a nákupov pomenovaných podľa receptu) v rozhraní: „Vyprážané kuracie krídelká so zemiakovou
 * kašou a ajvarom“ = jedlo „Vyprážané kuracie krídelká“ + príloha „so zemiakovou kašou a ajvarom“.
 * Hlavička ukáže jedlo veľkým písmom a prílohu menším pod ním; karty a riadky len jedlo (celý názov je v detaile).
 * Nič sa neprepisuje ani neskracuje v dátach – je to len rozdelenie pri zobrazení.
 */
const LONG = 28;

export function splitDish(name: string, min = LONG): { main: string; side: string | null } {
  const s = name.trim();
  if (s.length <= min) return { main: s, side: null };
  // nákup z viacerých receptov („Vyprážaný rezeň so zemiakmi, Segedínsky guláš“) → „Vyprážaný rezeň, Segedínsky guláš“
  const parts = s.split(/,\s+(?=\p{Lu})/u);
  if (parts.length > 1) return { main: parts.map((x) => splitDish(x, 0).main).join(", "), side: null };
  // vlastné meno jedla a vysvetlenie: „Banoffee (banánovo-karamelový koláč)“, „Churros - španielske šišky…“
  const paren = s.match(/^([^()]{3,}?)\s+\(([^()]+)\)$/);
  if (paren) return { main: paren[1]!, side: paren[2]! };
  const dash = s.match(/^(.{3,}?)\s+[–-]\s+(.+)$/);
  // nie „Tekvicovo – šošovicová polievka“ (pomlčka v zloženom prívlastku)
  if (dash && !/^\S+o$/u.test(dash[1]!)) return { main: dash[1]!, side: dash[2]! };
  // prvé „ s “ / „ so “ oddeľuje jedlo od prílohy (Sviečková na smotane | s brusnicami a domácou knedľou)
  const m = s.match(/^(.+?)\s+((?:so|s)\s.+)$/i);
  if (!m) return { main: s, side: null };
  const main = m[1]!;
  const side = m[2]!;
  // „Rizoto so špargľou“, „Šalát s krevetami…“: jedno slovo by bez prílohy nepovedalo, čo to je → celý názov
  if (main.split(/\s+/).length < 2) return { main: s, side: null };
  if (main.includes(",")) return { main: s, side: null };
  return { main, side };
}

/** Krátky názov na kartu alebo riadok (len jedlo bez prílohy). */
export const shortDish = (name: string) => splitDish(name).main;

/** Veľkosť nadpisu podľa dĺžky: dlhý názov sa zmenší, aby nezabral pol obrazovky. */
export const titleSize = (text: string) => (text.length > 36 ? " lt-s" : text.length > 22 ? " lt-m" : "");
