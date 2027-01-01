/**
 * Z čoho sú nákupy týždňa: jedna veta a štyri riadky s tým, koľko to býva v tejto domácnosti. Žiadne body ani známka.
 * Keď niečo chýba, ponúkne jeden recept, ktorý to doplní – hodnotenie tak vedie rovno k ďalšiemu kroku.
 */
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { t, tn } from "@/i18n";
import { shortDish } from "@/lib/dishName";
import { useSetting } from "@/lib/settings";
import { E, I, Tray } from "@/mockup/ui";
import { Btn } from "@/mockup/kit";
import { recipeTime } from "@/features/recipes/logic";
import { art } from "@/features/recipes/mk";
import { PlanSheet } from "@/features/recipes/sheets";
import { useLiked, useWeekData, type Week } from "./api";
import { recipeFor } from "./suggest";
import { weekMix } from "./week";

export function WeekMix({ week, householdId }: { week: Week; householdId: string }) {
  const navigate = useNavigate();
  const [on] = useSetting("health");
  const trips = useWeekData(householdId, on);
  const liked = useLiked(householdId);
  const [how, setHow] = useState(false);
  const [plan, setPlan] = useState<string | null>(null);
  const mix = useMemo(() => (trips ? weekMix(trips, week.monday) : null), [trips, week.monday]);
  // recept sa ponúka len tam, kde sa ešte dá naplánovať, a len kým to, čo chýba, v pláne nie je
  const need = mix?.need && week.days[6]!.k > week.today ? mix.need : null;
  const avoid = new Set(week.plans.filter((p) => p.status === "PENDING").map((p) => p.recipe_key));
  const r = need && !week.recipes.isPending ? recipeFor(need, week.recipes.all, liked, avoid, week.monday) : null;
  if (!on || !mix) return null;
  const a = r ? art(r) : null;
  return (
    <Tray solo cls="wkm" label={t("wk.mixTitle")}>
      <div className="h2 wkm-t">
        {t(`wk.mix.${mix.good as 0 | 1 | 2 | 3 | 4}`)}
        <small>{t("wk.mixTitle")}</small>
      </div>
      <div className="lst">
        {mix.rows.map((x) => (
          <div className="wkm-r" key={x.id}>
            <span className={`wkm-i${x.ok ? " yes" : ""}`}>{x.ok && <I n="check" w="bold" />}</span>
            <span className="tx">
              <b>{t(`wk.m.${x.id}`)}</b>
              {x.usual != null && <small>{t("wk.usual", { n: x.usual })}</small>}
            </span>
            <span className="wkm-n">{x.id === "veg" ? tn("wk.kinds", x.n) : t("wk.times", { n: x.n })}</span>
          </div>
        ))}
        {r && a && need && (
          <div className="wkm-s">
            <p>{t(`wk.need.${need}`)}</p>
            <div className="row">
              <button type="button" className="rmain" onClick={() => navigate(`/recipes/r/${encodeURIComponent(r.id)}`)}>
                <span className={`th${a.pic ? ` pic-${a.pic}` : ` bg-${a.bg}`}`}>{!a.pic && <E k={a.e} />}</span>
                <span className="tx">
                  <b>{shortDish(r.name)}</b>
                  <span className="sub">{recipeTime(r)}</span>
                </span>
              </button>
              <Btn cls="soft sm" onClick={() => setPlan(r.id)}>
                {t("rk.planBtn")}
              </Btn>
            </div>
          </div>
        )}
        <button type="button" className="wkm-h" aria-expanded={how} onClick={() => setHow(!how)}>
          {t("wk.how")}
          <I n={how ? "caret-up" : "caret-down"} w="bold" />
        </button>
        {how && <p className="wkm-x">{t("wk.howText", { n: mix.foods })}</p>}
      </div>
      <PlanSheet open={!!plan} rid={plan ?? undefined} onClose={() => setPlan(null)} />
    </Tray>
  );
}
