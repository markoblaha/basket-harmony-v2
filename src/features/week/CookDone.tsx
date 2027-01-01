/**
 * Koniec varenia: fotka jedla, týždeň s práve pridanou fajkou, čo je v pláne ďalej a jedna otázka, ktorá sa dá preskočiť –
 * zostalo aj na ďalší deň (potom sa naň netreba variť). Ako chutilo sa appka pýta až na druhý deň (TasteAsk).
 */
import { useHousehold } from "@/features/household/HouseholdProvider";
import { dayLabel } from "@/features/lists/dates";
import { useLeftover } from "@/features/recipes/api";
import { art } from "@/features/recipes/mk";
import type { Recipe } from "@/features/recipes/types";
import { useToast } from "@/components/toast";
import { errorMessage } from "@/lib/errors";
import { shortDish } from "@/lib/dishName";
import { t, tn } from "@/i18n";
import { E, I, Toggle } from "@/mockup/ui";
import { Btn } from "@/mockup/kit";
import { useWeek } from "./api";
import { mealDay, shift } from "./week";
import { WeekRail } from "./WeekRail";

export function CookDone({ r, onDone }: { r: Recipe; onDone: () => void }) {
  const { household } = useHousehold();
  const toast = useToast();
  const week = useWeek(household.id);
  const a = art(r);
  const pic = a.big ?? a.pic;
  const times = week.plans.filter((p) => p.status === "COOKED" && p.recipe_key === r.id).length;
  const leftover = useLeftover(household.id);
  const fail = (e: unknown) => toast.show(errorMessage(e), "error");
  // práve uvarený plán a prvý voľný deň po dnešku (najviac o dva) – tam sa dá odložiť, čo zostalo
  const mine = week.plans.filter((p) => p.status === "COOKED" && p.recipe_key === r.id).sort((a, b) => (b.cooked_at ?? "").localeCompare(a.cooked_at ?? ""))[0];
  const rest = mine && week.plans.find((p) => p.leftover_of === mine.id && p.status === "PENDING");
  const restDay = rest?.planned_on ?? [1, 2].map((n) => shift(week.today, n)).find((k) => !week.plans.some((p) => p.status !== "DISMISSED" && mealDay(p, week.lists) === k));
  const next = week.upcoming[0] ? week.meal(week.upcoming[0]) : undefined;
  const na = next ? art(next.r ?? { id: next.p.recipe_key, name: next.p.recipe_name, mine: false }) : null;
  return (
    <div className="bhm bhm-full">
      <div className="scr wkd" role="region" aria-label={t("wk.dn.title")}>
        <div className="wkd-b">
          <div className={`wkd-ph${pic ? ` pic-${pic}` : ` bg-${a.bg}`}`}>
            {!pic && <E k={a.e} s={96} />}
            <span className="wkd-ok">
              <I n="check" w="bold" />
            </span>
          </div>
          <h1>{t("wk.dn.title")}</h1>
          <p>{shortDish(r.name)}</p>
          <section className="wkd-w">
            <b>{week.cooked > 1 ? tn("wk.dn.n", week.cooked) : t("wk.dn.first")}</b>
            {times > 1 && <small>{t("wk.dn.times", { n: times })}</small>}
            <WeekRail week={week} glow={week.today} />
          </section>
          {mine && restDay && (
            <section className="wkd-q row2">
              <span className="tx">
                <b>{t("wk.dn.rest")}</b>
                <small>{t("wk.dbl.sub", { day: dayLabel(restDay) })}</small>
              </span>
              <Toggle on={!!rest} label={t("wk.dn.rest")} onChange={(v) => leftover.mutate({ planId: mine.id, day: v ? restDay : null }, { onError: fail })} />
            </section>
          )}
          {next && na && (
            <section className="wkd-n">
              <small>{t("wk.dn.next")}</small>
              <div>
                <span className={`th${na.pic ? ` pic-${na.pic}` : ` bg-${na.bg}`}`}>{!na.pic && <E k={na.e} />}</span>
                <span className="tx">
                  <b>{shortDish(next.p.recipe_name)}</b>
                  <span className="sub">{[dayLabel(mealDay(next.p, week.lists)!), t(`wk.st.${next.state}`)].join(" · ")}</span>
                </span>
              </div>
            </section>
          )}
        </div>
        <div className="wkd-a">
          <Btn cls="pri full" onClick={onDone}>
            {t("sp.done")}
          </Btn>
        </div>
      </div>
    </div>
  );
}
