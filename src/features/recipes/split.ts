/**
 * Rozdelenie plánu týždňa do nákupov (31. 12. 2026) – čistý výpočet, bez Reactu a databázy.
 *
 * Každý recept sa kúpi celý naraz (recept → jeden nákup, ako všade v appke). Kedy najskôr, určuje jeho najrýchlejšie
 * kaziaca sa surovina (KEEP); kedy najneskôr, deň varenia (raňajky deň vopred). Z týchto okien sa vyberie čo najmenej
 * nákupov: postupne podľa najskoršieho „najneskôr“, vždy na posledný možný deň, aby pokryl čo najviac ďalších receptov
 * (pri oknách je to vždy najmenší možný počet). Nákupy, ktoré už sú naplánované, sa využijú prednostne.
 */
import { norm } from "@/mockup/kit";
import { addDays, isoDay } from "@/features/lists/dates";

export type Meal = "breakfast" | "lunch" | "dinner" | "snack";
export const MEALS: Meal[] = ["breakfast", "lunch", "dinner", "snack"];
/** Poradie jedál v dni; neurčené (staršie plány) za obedom. */
export const mealRank = (m: string | null | undefined) => ({ breakfast: 0, lunch: 1, dinner: 3, snack: 4 })[m as Meal] ?? 2;

/**
 * Koľko dní vydrží surovina v chladničke od nákupu. Mäso a ryby podľa tabuľky foodsafety.gov (spodná hranica: ryby, mleté
 * a hydina 1–2 dni, kusy mäsa 3–5), ostatné opatrný odhad appky. Bez obmedzenia = trvanlivé a mrazené. Pri balených
 * veciach platí dátum na obale – appka ho nepozná, preto je to len pomôcka na plánovanie, nie záruka.
 */
const KEEP: [RegExp, number][] = [
  [/\b(konzerv|v oleji|vo vlastnej|sterilizovan|susen|mlet[aey] (papri|rasc|korian|skoric|zazvor|muskat)|mrazen|marinovan|nakladan)/, Infinity],
  [/\b(uden|sunk|salam|parky|klobas|chorizo|slanin|prosciutt|skvark)/, 5],
  [/\bmast\b/, Infinity],
  [/\b(toast|kruton|pernik|praclik|struhank|suchar)/, 7],
  [/\b(filet\w* z ryb|losos|tresk|pstruh|kapor|zubac|prazma|makrel|tunia|krevet|musl|kalmar|morske plody|morsky vlk|stuk|sumc|sled|ryba|ryby)/, 1],
  [/\b(mlet\w* (mas|hovad|bravc|kurac|morc|zmies)|mas\w* mlet|tatarak|pecen\b|pecien|vnutornost)/, 1],
  [/\b(kurac|kurca|kura\b|kuriat|slepac|sliepk|kralik|kralic|morc|kacac|kacic|husac|hydin)/, 2],
];
const BY_CAT: Record<string, number> = { meat_fish: 3, bakery: 2, deli_chilled: 5, dairy_eggs: 7, produce: 7 };
/** Zelenina a ovocie, ktoré vädnú skôr. */
const TENDER = /\b(salat|spenat|rukol|polnic|bazalk|petrzlenova vnat|koriander|kopor|pazitk|mata|bylink|jahod|malin|cucoried|cernic|hub[ya]\b|sampin|hliva|sparg|avokad|klick|jarna cibul|medvedi cesnak)/;
const LASTING = /\b(zemiak|batat|cibul|cesnak|zazvor|mrkv|repa|repy|zeler|kapust|tekvic|jablk|citron|limet|pomaranc|vajc|vajic|maslo|parmezan)/;

export function keepDays(name: string, cat: string): number {
  const n = norm(name);
  // sušené, mleté korenie a konzervy vydržia; čerstvosť sa rieši len pri chladených a čerstvých oddeleniach
  if (!(cat in BY_CAT)) return Infinity;
  const rule = KEEP.find(([re]) => re.test(n));
  if (rule && (cat === "meat_fish" || cat === "deli_chilled" || rule[1] >= 7)) return rule[1];
  if (cat === "produce" && TENDER.test(n)) return 3;
  if (LASTING.test(n) && cat !== "bakery") return Infinity;
  return BY_CAT[cat]!;
}

export type SplitMeal = { id: string; day: string; meal?: string | null; items: { name: string; cat: string }[] };
export type SplitTrip = {
  day: string;
  /** Existujúci otvorený nákup na tento deň; null = založí sa nový. */
  listId: string | null;
  meals: string[];
  /** Surovina, kvôli ktorej sa nakupuje práve vtedy (vydrží najkratšie), a koľko dní vydrží. */
  why: { name: string; days: number } | null;
};
export type Split = {
  trips: SplitTrip[];
  /** Najmenej toľko nákupov treba, aby bolo všetko čerstvé. */
  min: number;
  /** Dá sa rozdeliť na ešte viac nákupov. */
  canMore: boolean;
  /** Recepty, ktorým v zvolené dni nevyjde čerstvý nákup: čo sa nestihne kúpiť čerstvé. */
  tight: { id: string; name: string; days: number; best: string }[];
};

const shift = (iso: string, n: number) => isoDay(addDays(new Date(`${iso}T12:00:00`), n));
const max = (a: string, b: string) => (a > b ? a : b);
const min = (a: string, b: string) => (a < b ? a : b);
const span = (from: string, to: string) => {
  const out: string[] = [];
  for (let d = from; d <= to; d = shift(d, 1)) out.push(d);
  return out;
};

/** Veľkonočná nedeľa (Meeusov–Butcherov výpočet pre gregoriánsky kalendár). */
function easter(y: number): string {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return `${y}-${String(Math.floor(n / 31)).padStart(2, "0")}-${String((n % 31) + 1).padStart(2, "0")}`;
}
/**
 * Dni, keď sú na Slovensku obchody zatvorené celý deň (zákaz maloobchodného predaja; od 1. 11. 2025 ich ostalo len päť:
 * podnikajte.sk, pravnenoviny.sk). Ostatné sviatky majú obchody otvorené, 24. 12. do obeda.
 */
export function shopsClosed(day: string): boolean {
  const md = day.slice(5);
  if (md === "01-01" || md === "12-25" || md === "12-26") return true;
  const e = easter(Number(day.slice(0, 4)));
  return day === e || day === shift(e, -2);
}

/**
 * weekdays = dni, kedy sa dá nakupovať (0 = nedeľa … 6 = sobota); prázdne = ktorýkoľvek.
 * count = koľko nákupov človek chce (menšie tašky); menej, ako dovolí čerstvosť, sa nedá – vtedy platí najmenší počet.
 */
export function splitPlan(meals: SplitMeal[], lists: { id: string; day: string | null }[], today: string, weekdays: number[] = [], count = 0): Split {
  const free = (d: string) => !shopsClosed(d) && (!weekdays.length || weekdays.includes(new Date(`${d}T12:00:00`).getDay()));
  const trips: SplitTrip[] = [];
  const tight: Split["tight"] = [];
  const seeds = lists.filter((l): l is { id: string; day: string } => !!l.day && l.day >= today);

  const wins = meals
    .filter((m) => m.items.length > 0)
    .map((m) => {
      const freshest = m.items.map((x) => ({ name: x.name, days: keepDays(x.name, x.cat) })).sort((a, b) => a.days - b.days)[0]!;
      const last = max(today, m.meal === "breakfast" ? shift(m.day, -1) : m.day);
      const first = freshest.days === Infinity ? today : max(today, min(last, shift(m.day, -freshest.days)));
      return { m, freshest, first, last };
    })
    .sort((a, b) => a.last.localeCompare(b.last) || b.first.localeCompare(a.first));

  const put = (day: string, w: (typeof wins)[number]) => {
    let trip = trips.find((x) => x.day === day);
    if (!trip) {
      trip = { day, listId: seeds.find((s) => s.day === day)?.id ?? null, meals: [], why: null };
      trips.push(trip);
    }
    trip.meals.push(w.m.id);
    if (w.freshest.days !== Infinity && (!trip.why || w.freshest.days < trip.why.days)) trip.why = w.freshest;
  };

  for (const w of wins) {
    const days = span(w.first, w.last).reverse(); // najneskorší deň prvý
    const have = days.find((d) => trips.some((x) => x.day === d)) ?? days.find((d) => seeds.some((s) => s.day === d));
    const day = have ?? days.find(free);
    if (day) {
      put(day, w);
      continue;
    }
    // V zvolené dni sa čerstvý nákup nestihne: posledný možný deň predtým a upozornenie.
    const before = span(today, w.first).reverse().find((d) => trips.some((x) => x.day === d) || free(d));
    if (before) {
      put(before, w);
      tight.push({ id: w.m.id, name: w.freshest.name, days: w.freshest.days, best: w.first });
    } else put(days.find((d) => !shopsClosed(d)) ?? w.last, w);
  }

  // Viac menších nákupov: najväčší nákup sa rozdelí na dva čo najrovnakejšie, neskoršie jedlá na neskorší deň.
  const win = new Map(wins.map((w) => [w.m.id, w]));
  const size = (ids: string[]) => ids.reduce((a, id) => a + win.get(id)!.m.items.length, 0);
  const cutOnce = (): SplitTrip[] | null => {
    for (const trip of [...trips].sort((a, b) => size(b.meals) - size(a.meals))) {
      const ids = [...trip.meals].sort((a, b) => win.get(a)!.last.localeCompare(win.get(b)!.last));
      const cuts = ids.slice(1).flatMap((_, i) => {
        const tail = ids.slice(i + 1).map((id) => win.get(id)!);
        const lo = tail.reduce((a, w) => max(a, w.first), shift(trip.day, 1));
        const day = span(lo, tail.reduce((a, w) => min(a, w.last), "9999-12-31")).reverse().find((d) => free(d) && !trips.some((x) => x.day === d));
        return day ? [{ day, head: ids.slice(0, i + 1), tail: ids.slice(i + 1) }] : [];
      });
      const best = cuts.sort((a, b) => Math.abs(size(a.head) - size(a.tail)) - Math.abs(size(b.head) - size(b.tail)))[0];
      if (!best) continue;
      const make = (day: string, ids2: string[]): SplitTrip => {
        const f = ids2.map((id) => win.get(id)!.freshest).sort((a, b) => a.days - b.days)[0]!;
        return { day, listId: seeds.find((s) => s.day === day)?.id ?? null, meals: ids2, why: f.days === Infinity ? null : f };
      };
      return [...trips.filter((x) => x !== trip), make(trip.day, best.head), make(best.day, best.tail)];
    }
    return null;
  };
  const least = trips.length;
  let next = cutOnce();
  while (next && trips.length < count) {
    trips.splice(0, trips.length, ...next);
    next = cutOnce();
  }
  return { trips: trips.sort((a, b) => a.day.localeCompare(b.day)), min: least, canMore: !!next, tight };
}
