/**
 * Pás týždňa: sedem dní s fotkami jedál. Naplánované jedlo je tlmené, nakúpené má plnú farbu, uvarené aj fajku – týždeň sa
 * pred očami zapĺňa sám podľa toho, čo človek urobí. Košík pod dňom = nákup. Domov a koniec varenia. Štýly: week.css.
 */
import { formatDateTime, t } from "@/i18n";
import { E, I } from "@/mockup/ui";
import { art } from "@/features/recipes/mk";
import type { Week } from "./api";

export function WeekRail({ week, onDay, glow }: { week: Week; /** Bez neho je pás len na pozeranie. */ onDay?: (k: string) => void; /** Deň, ktorého fajka práve pribudla. */ glow?: string }) {
  return (
    <div className="wkr" role="group" aria-label={t("wk.railAria")}>
      {week.days.map((d) => {
        // neuvarené jedlo dňa má prednosť (to ešte čaká), inak posledné uvarené
        const m = d.meals.find((x) => x.state !== "cooked") ?? d.meals[d.meals.length - 1];
        const a = m ? art(m.r ?? { id: m.p.recipe_key, name: m.p.recipe_name, mine: false }) : null;
        const wait = !!m && !m.r && week.recipes.isPending;
        const past = d.k < week.today;
        const date = new Date(`${d.k}T12:00:00`);
        const trip = d.trips[0];
        const late = !!m && m.state !== "cooked" && past;
        const label = [
          formatDateTime(date, { weekday: "long", day: "numeric", month: "numeric" }),
          ...d.meals.map((x) => `${x.p.recipe_name}: ${t(`wk.st.${x.state === "cooked" || !past ? x.state : "late"}`)}`),
          ...(trip ? [t(d.trips.some((x) => !x.completed_at) ? "wk.tripPlan" : "wk.tripDone")] : []),
          ...(!m && !trip ? [t(past ? "wk.nothing" : "rk.pick")] : []),
        ].join(", ");
        const cls = `wkr-d${d.k === week.today ? " now" : ""}${past ? " past" : ""}${m ? ` ${late ? "late" : m.state}` : ""}${glow === d.k ? " glow" : ""}`;
        const body = (
          <>
            <small>{formatDateTime(date, { weekday: "short" }).slice(0, 2)}</small>
            <span className={`wkr-p${m && !wait ? (a!.pic ? ` pic-${a!.pic}` : ` bg-${a!.bg}`) : ""}`}>
              {m ? !wait && !a!.pic && <E k={a!.e} /> : past ? <i className="wkr-dot" /> : onDay ? <I n="plus" w="bold" /> : <i className="wkr-dot" />}
              {m?.state === "cooked" && (
                <span className="wkr-ok">
                  <I n="check" w="bold" />
                </span>
              )}
              {d.meals.length > 1 && <em>{d.meals.length}</em>}
            </span>
            <span className={`wkr-t${trip && d.trips.every((x) => x.completed_at) ? " done" : ""}`}>{trip && <I n="basket" />}</span>
          </>
        );
        return onDay && (m || trip || !past) ? (
          <button type="button" key={d.k} className={cls} aria-label={label} onClick={() => onDay(d.k)}>
            {body}
          </button>
        ) : (
          <div key={d.k} className={cls} role="img" aria-label={label}>
            {body}
          </div>
        );
      })}
    </div>
  );
}
