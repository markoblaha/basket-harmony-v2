/** Mesiac: kalendár zaplnený fotkami uvarených jedál. Ťuk na týždeň ho otvorí v Týždni; čísla sú len to, čo sa naozaj stalo. */
import { useEffect, useMemo, useState } from "react";
import { useReceipts } from "@/features/receipts/api";
import { art } from "@/features/recipes/mk";
import { shortDish } from "@/lib/dishName";
import { formatDateTime, t } from "@/i18n";
import { Sheet } from "@/mockup/Sheet";
import { E, I } from "@/mockup/ui";
import { eur } from "@/mockup/kit";
import type { Week } from "./api";
import { monthModel, monthOf, shiftMonth } from "./month";
import { shift } from "./week";

export function MonthSheet({ open, onClose, week, householdId, min, max, onWeek }: { open: boolean; onClose: () => void; week: Week; householdId: string; /** Prvý a posledný týždeň, ktorý sa dá otvoriť. */ min: string; max: string; onWeek: (monday: string) => void }) {
  const [ym, setYm] = useState(monthOf(week.monday));
  const receipts = useReceipts(householdId).data;
  useEffect(() => {
    if (open) setYm(monthOf(week.monday));
  }, [open, week.monday]);
  const m = useMemo(() => monthModel(week.plans, week.lists, ym), [week.plans, week.lists, ym]);
  const spent = (receipts ?? []).filter((r) => r.purchased_on?.startsWith(ym)).reduce((a, r) => a + Number(r.total ?? 0), 0);
  const name = formatDateTime(new Date(`${ym}-15T12:00:00`), { month: "long", year: "numeric" });
  const first = m.weeks[0]!.monday;
  const facts = [
    { n: String(m.cooked), l: t("wk.mo.cooked") },
    { n: String(m.fresh), l: t("wk.mo.fresh") },
    { n: spent > 0 ? eur(spent) : "–", l: t("wk.mo.spent") },
  ];
  return (
    <Sheet open={open} onClose={onClose} label={t("wk.mo.title")}>
      <div className="sh-head wkmo-h">
        <button type="button" aria-label={t("wk.mo.prev")} disabled={first <= min} onClick={() => setYm(shiftMonth(ym, -1))}>
          <I n="caret-left" w="bold" />
        </button>
        <h2 aria-live="polite">{name}</h2>
        <button type="button" aria-label={t("wk.mo.next")} disabled={shiftMonth(ym, 1) > monthOf(max)} onClick={() => setYm(shiftMonth(ym, 1))}>
          <I n="caret-right" w="bold" />
        </button>
      </div>
      <div className="sh-body">
        <div className="wkmo" key={ym}>
          <div className="wkmo-w head" aria-hidden="true">
            {m.weeks[0]!.days.map((d) => (
              <small key={d.k}>{formatDateTime(new Date(`${d.k}T12:00:00`), { weekday: "short" }).slice(0, 2)}</small>
            ))}
          </div>
          {m.weeks.map((w) => (
            <button
              type="button"
              key={w.monday}
              className={`wkmo-w${w.monday === week.monday ? " on" : ""}`}
              disabled={w.monday < min || w.monday > max}
              aria-label={t("wk.mo.week", { from: formatDateTime(new Date(`${w.monday}T12:00:00`), { day: "numeric", month: "numeric" }), to: formatDateTime(new Date(`${shift(w.monday, 6)}T12:00:00`), { day: "numeric", month: "numeric" }) })}
              onClick={() => {
                onWeek(w.monday);
                onClose();
              }}
            >
              {w.days.map((d) => {
                const p = d.meals[0];
                const r = p && week.recipes.find(p.recipe_key);
                const a = p ? art(r ?? { id: p.recipe_key, name: p.recipe_name, mine: false }) : null;
                return (
                  <span key={d.k} className={`wkmo-d${d.k.startsWith(ym) ? "" : " out"}${d.k === week.today ? " now" : ""}${p ? (p.status === "COOKED" ? " cooked" : " plan") : ""}`}>
                    <i className={a ? (a.pic ? `pic-${a.pic}` : `bg-${a.bg}`) : ""}>{a && !a.pic && <E k={a.e} />}</i>
                    <em>{Number(d.k.slice(8))}</em>
                  </span>
                );
              })}
            </button>
          ))}
        </div>
        <div className="wkmo-f">
          {facts.map((f) => (
            <span key={f.l}>
              <b>{f.n}</b>
              <small>{f.l}</small>
            </span>
          ))}
        </div>
        {m.top && <p className="meta wkmo-t">{t("wk.mo.top", { name: shortDish(m.top.p.recipe_name), n: m.top.n })}</p>}
      </div>
    </Sheet>
  );
}
