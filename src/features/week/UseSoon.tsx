/** Minúť čím skôr: čo je doma, čoskoro sa pokazí a nemá jedlo v pláne – spolu s jedným receptom, ktorý to využije. */
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useToast } from "@/components/toast";
import { dayLabel } from "@/features/lists/dates";
import { recipeTime } from "@/features/recipes/logic";
import { art } from "@/features/recipes/mk";
import { PlanSheet } from "@/features/recipes/sheets";
import { shortDish } from "@/lib/dishName";
import { errorMessage } from "@/lib/errors";
import { t } from "@/i18n";
import { E, Tray } from "@/mockup/ui";
import { Btn } from "@/mockup/kit";
import { useBought, useLiked, useSetUsedUp, useTastes, useUsedUp, type Week } from "./api";
import { soonFoods, soonRecipe, type SoonFood } from "./soon";

const NONE = new Set<string>();

export function UseSoon({ week, householdId }: { week: Week; householdId: string }) {
  const navigate = useNavigate();
  const toast = useToast();
  const trips = useBought(householdId);
  const used = useUsedUp(householdId).data ?? NONE;
  const liked = useLiked(householdId);
  const tastes = useTastes(householdId);
  const setUsed = useSetUsedUp(householdId);
  const [plan, setPlan] = useState<string | null>(null);
  const { all, find } = week.recipes;
  const foods = useMemo(() => soonFoods({ trips, plans: week.plans, find, recipes: all, used, today: week.today }), [trips, week.plans, find, all, used, week.today]);
  const pick = useMemo(() => {
    const avoid = new Set([...week.plans.filter((p) => p.status === "PENDING").map((p) => p.recipe_key), ...[...tastes.values()].filter((x) => x.again === false).map((x) => x.recipe_key)]);
    return foods.length ? soonRecipe(foods, all, liked, avoid) : null;
  }, [foods, all, liked, tastes, week.plans]);
  if (!foods.length) return null;
  // najbližší voľný deň, kým je prvá potravina ešte v poriadku
  const free = week.days.find((d) => d.k > week.today && !d.meals.length && d.k <= foods[0]!.until)?.k;
  const gone = (f: SoonFood) => {
    const v = { key: f.food, bought: f.bought };
    const fail = (e: unknown) => toast.show(errorMessage(e), "error");
    setUsed.mutate({ ...v, used: true }, { onSuccess: () => toast.show(t("wk.soon.gone", { name: f.name }), "info", { undo: () => setUsed.mutate({ ...v, used: false }, { onError: fail }) }), onError: fail });
  };
  const a = pick ? art(pick.r) : null;
  return (
    <Tray solo cls="wkso" label={t("wk.soon.title")}>
      <div className="h2 wkm-t">
        {t("wk.soon.title")}
        <small>{t("wk.soon.sub")}</small>
      </div>
      <div className="lst">
        {foods.map((f) => (
          <div className="wkso-r" key={f.food}>
            <span className="tx">
              <b>{f.name}</b>
              <small>{t("wk.soon.until", { day: dayLabel(f.until) })}</small>
            </span>
            <button type="button" onClick={() => gone(f)} disabled={setUsed.isPending} aria-label={t("wk.soon.goneAria", { name: f.name })}>
              {t("wk.soon.goneBtn")}
            </button>
          </div>
        ))}
        {pick && a && (
          <div className="wkm-s">
            <div className="row">
              <button type="button" className="rmain" onClick={() => navigate(`/recipes/r/${encodeURIComponent(pick.r.id)}`)}>
                <span className={`th${a.pic ? ` pic-${a.pic}` : ` bg-${a.bg}`}`}>{!a.pic && <E k={a.e} />}</span>
                <span className="tx">
                  <b>{shortDish(pick.r.name)}</b>
                  <span className="sub">{[recipeTime(pick.r), foods.length > 1 ? t("wk.soon.uses", { n: pick.n, of: foods.length }) : t("wk.soon.usesIt")].filter(Boolean).join(" · ")}</span>
                </span>
              </button>
              <Btn cls="soft sm" onClick={() => setPlan(pick.r.id)}>
                {t("rk.planBtn")}
              </Btn>
            </div>
          </div>
        )}
      </div>
      <PlanSheet open={!!plan} rid={plan ?? undefined} day={free} onClose={() => setPlan(null)} />
    </Tray>
  );
}
