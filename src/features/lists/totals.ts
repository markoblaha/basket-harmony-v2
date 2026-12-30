/** Súčet zoznamu a jeho text – bez závislosti na databáze (testovateľné samostatne). */
import { t } from "@/i18n";
import { eur0 } from "@/mockup/kit";
import type { Estimate } from "./itemCatalog";

type Est = (item: { name: string; quantity: number | null; unit: string | null }, storeKey: string | null) => Estimate | null;

/**
 * Súčet zoznamu. Neznáma cena nie je nula – súčet nesie, koľko položiek má cenu (priced z n), aby sa čiastočný
 * súčet nikde netváril ako cena celého nákupu (estLabel).
 */
export type Totals = { v: number; lo: number; hi: number; priced: number; n: number; approx: number };

export function listTotals(items: { name: string; quantity: number | null; unit: string | null }[], est: Est, storeKey: string | null): Totals {
  const tot: Totals = { v: 0, lo: 0, hi: 0, priced: 0, n: 0, approx: 0 };
  for (const it of items) {
    tot.n++;
    const e = est(it, storeKey);
    if (e) {
      tot.v += e.v;
      tot.lo += e.lo;
      tot.hi += e.hi;
      tot.priced++;
      if (e.approx || e.price.stale) tot.approx++;
    }
  }
  return tot;
}

/** Predložka pred číslom vo vete „9 z 23“, „4 zo 14“ (dvadsaťtri, ale štrnásť – pred „š“, „s“ sa číta „zo“). */
export const ofWord = (n: number) => t(/^(4|6|7|1[467]|[467]\d|1\d\d|[467]\d\d)$/.test(String(n)) ? "common.ofZo" : "common.of");

/** Celé eurá s „~“: „~31 €“; pri čiastočnom súčte „~31 € za 9 z 23 položiek“. Bez ceny prázdny text. */
export function estLabel(tot: Pick<Totals, "v" | "priced" | "n"> | null | undefined): string {
  if (!tot || !tot.priced) return "";
  const v = `~${eur0(tot.v)}`;
  return tot.priced >= tot.n ? v : t("li.estPartial", { v, priced: tot.priced, n: tot.n, of: ofWord(tot.n) });
}

