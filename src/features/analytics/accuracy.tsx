/**
 * Presnosť odhadu (Výdavky): odhad uložený pri začatí nákupu vs. bloček k tomu nákupu (estimate_accuracy).
 * Porovnávajú sa len položky zo zoznamu, ktoré sa na bločku našli; veci kúpené navyše sú zvlášť („mimo zoznamu“),
 * aby sa ~31 € neporovnávalo so 48 € pokladne, v ktorej je aj to, čo na zozname nebolo.
 */
import { formatCalendarDate, t, tn } from "@/i18n";
import { E } from "@/mockup/ui";
import { StoreTile, eur, storeKeyOf } from "@/mockup/kit";
import type { AccuracyTrip } from "./api";

/** Odchýlka do ±15 % sa počíta ako „sedí“ (rovnaká hranica ako pri kontrole na ostrých dátach). */
export const ACC_OK = 0.15;

export type AccuracySummary = {
  /** Nákupy, kde sa našla aspoň jedna položka zo zoznamu. */
  n: number;
  /** Typická (stredná) odchýlka v absolútnej hodnote, 0–1. */
  median: number;
  /** Koľko nákupov bolo v rámci ±15 %. */
  within: number;
};

export function accuracySummary(trips: AccuracyTrip[]): AccuracySummary | null {
  const errs = trips
    .filter((x) => x.err != null && x.act > 0)
    .map((x) => Math.abs(x.err!))
    .sort((a, b) => a - b);
  if (!errs.length) return null;
  const m = errs.length >> 1;
  const median = errs.length % 2 ? errs[m]! : (errs[m - 1]! + errs[m]!) / 2;
  return { n: errs.length, median, within: errs.filter((e) => e <= ACC_OK).length };
}

const pct = (x: number) => `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.round(Math.abs(x) * 100)}`;

export function AccuracyCard({ trips, g }: { trips: AccuracyTrip[]; g: boolean }) {
  const sum = accuracySummary(trips);
  if (!sum) return null;
  return (
    <>
      <div className="h2">{t("mn.accT")}</div>
      <div className={`card insight${g ? " glass2" : ""}`}>
        <span className="tile">
          <E k="receipt" />
        </span>
        <div className="grow">
          <div className="ib-t">{tn("mn.accSum", sum.n, { pct: Math.round(sum.median * 100) })}</div>
          <div className="meta">{t("mn.accWithin", { k: sum.within, n: sum.n })}</div>
        </div>
      </div>
      <div className={`lst${g ? " glass2" : ""}`}>
        {trips.slice(0, 5).map((x) => (
          <div className="row" key={x.list_id}>
            <StoreTile k={storeKeyOf(x.store ?? x.name)} n={x.store ?? x.name} s={40} />
            <div className="tx">
              <b>{x.name}</b>
              <span className="sub">
                {x.date ? `${formatCalendarDate(x.date, { day: "numeric", month: "numeric" })} · ` : ""}
                {x.act > 0 ? t("mn.accLine", { est: eur(x.est), act: eur(x.act) }) : t("mn.accNoMatch")}
                {x.off_list >= 0.5 ? ` · ${t("mn.accOff", { v: eur(x.off_list) })}` : ""}
              </span>
            </div>
            {x.err != null && x.act > 0 ? (
              <span className={`an-tag ${Math.abs(x.err) <= ACC_OK ? "good" : "up"}`}>{t("mn.accPct", { pct: pct(x.err) })}</span>
            ) : (
              <span className="an-tag mu">–</span>
            )}
          </div>
        ))}
      </div>
      <p className="src-note">{t("mn.accNote")}</p>
    </>
  );
}
