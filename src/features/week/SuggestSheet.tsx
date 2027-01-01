/**
 * Navrhnúť jedlá: appka vyplní voľné dni týždňa receptami z knihy (výpočet suggest.ts) a pri každom povie prečo. Človek
 * jedlo vymení, vynechá, alebo celý návrh potvrdí. Zapíše sa naraz (plan_recipes), potom sa ponúkne rozdelenie do nákupov.
 */
import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/toast";
import { haptic } from "@/components/kit";
import { useHousehold } from "@/features/household/HouseholdProvider";
import { recipeKeys, usePlanRecipes, useRecipes, useSetPlanStatus, type RecipePlan } from "@/features/recipes/api";
import { useEstimator } from "@/features/lists/estimate";
import { fullCost, recipeTime } from "@/features/recipes/logic";
import { art, recipeRows, useHave } from "@/features/recipes/mk";
import type { Recipe } from "@/features/recipes/types";
import { isoDay } from "@/features/lists/dates";
import { errorMessage } from "@/lib/errors";
import { shortDish } from "@/lib/dishName";
import { formatDateTime, t, tn } from "@/i18n";
import { Sheet } from "@/mockup/Sheet";
import { E, I, Seg } from "@/mockup/ui";
import { Btn, eur } from "@/mockup/kit";
import { useLiked, useTastes, useWeek } from "./api";
import { suggestMeals, type Pick } from "./suggest";
import { mealDay, shift, weekStart } from "./week";

/** Dnešok sa navrhuje len doobeda a poobede – večer už nie je kedy nakúpiť. */
const TODAY_UNTIL = 16;

/** Voľné dni týždňa, ktoré sa ešte dajú naplánovať. */
export function freeDays(days: { k: string; meals: unknown[] }[], today: string) {
  const from = new Date().getHours() < TODAY_UNTIL ? today : shift(today, 1);
  return days.filter((d) => d.k >= from && !d.meals.length).map((d) => d.k);
}

export function SuggestSheet({ open, onClose, monday, onDone }: { open: boolean; onClose: () => void; /** Týždeň, ktorý sa má ponúknuť ako prvý. */ monday: string; onDone: (monday: string) => void }) {
  const { household } = useHousehold();
  const toast = useToast();
  const qc = useQueryClient();
  const recipes = useRecipes(household.id);
  const liked = useLiked(household.id);
  const tastes = useTastes(household.id);
  const est = useEstimator(household.id);
  const { isHome } = useHave();
  const plan = usePlanRecipes(household.id);
  const setStatus = useSetPlanStatus(household.id);
  const thisMon = weekStart(isoDay(new Date()));
  const [mon, setMon] = useState(monday);
  const week = useWeek(household.id, mon);
  const other = useWeek(household.id, mon === thisMon ? shift(thisMon, 7) : thisMon);
  const free = freeDays(week.days, week.today);
  const otherFree = freeDays(other.days, other.today);
  const [picks, setPicks] = useState<Pick[]>([]);
  const [seed, setSeed] = useState(1);
  const [seen, setSeen] = useState<Set<string>>(new Set());

  const input = useMemo(
    () => ({
      recipes: recipes.all,
      history: week.plans.map((p) => ({ key: p.recipe_key, day: mealDay(p, week.lists) ?? week.today })),
      liked,
      never: new Set([...tastes.values()].filter((x) => x.again === false).map((x) => x.recipe_key)),
      today: week.today,
    }),
    [recipes.all, week.plans, week.lists, liked, tastes, week.today],
  );
  const inWeek = week.days.flatMap((d) => d.meals.map((m) => m.r)).filter((r): r is Recipe => !!r);
  const key = `${open}|${mon}|${seed}|${recipes.isPending}|${free.join()}`;
  useEffect(() => {
    if (open) setMon(monday);
  }, [open, monday]);
  useEffect(() => {
    if (!open || recipes.isPending || plan.isPending) return;
    const next = suggestMeals({ ...input, days: free, inWeek, seed, skip: seed > 1 ? seen : undefined });
    setPicks(next);
    setSeen((s) => new Set([...s, ...next.map((x) => x.r.id)]));
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps -- návrh sa nesmie meniť pod rukami, len pri otvorení, inom týždni a „Iný návrh“

  const swap = (day: string) => {
    const rest = picks.filter((x) => x.day !== day);
    const [one] = suggestMeals({ ...input, days: [day], inWeek: [...inWeek, ...rest.map((x) => x.r)], seed: seed + seen.size, skip: seen });
    if (!one) return toast.show(t("wk.noMore"), "info");
    haptic(8);
    setSeen((s) => new Set([...s, one.r.id]));
    setPicks((all) => all.map((x) => (x.day === day ? one : x)));
  };

  const save = () => {
    const keys = new Map(picks.map((x) => [x.r.id, x.day]));
    // najčastejšie jedlo dňa domácnosti (obed či večera), inak večera
    const n = (m: string) => week.plans.filter((p) => p.meal === m).length;
    const meal = n("lunch") > n("dinner") ? "lunch" : "dinner";
    plan.mutate(
      { listId: null, newList: null, items: [], recipes: picks.map((x) => ({ key: x.r.id, name: x.r.name, portions: x.r.portions, day: x.day, meal })) },
      {
        onSuccess: () => {
          haptic([8, 40, 14]);
          const undo = async () => {
            try {
              for (const p of (qc.getQueryData<RecipePlan[]>(recipeKeys.plans(household.id)) ?? []).filter((p) => p.status === "PENDING" && keys.get(p.recipe_key) === p.planned_on))
                await setStatus.mutateAsync({ id: p.id, status: "DISMISSED" });
            } catch (e) {
              toast.show(errorMessage(e), "error");
            }
          };
          toast.show(tn("wk.planned", picks.length), "success", { undo: () => void undo() });
          onClose();
          onDone(mon);
        },
        onError: (e) => toast.show(errorMessage(e), "error"),
      },
    );
  };
  const why = (x: Pick) => (x.why === "shared" ? t("wk.why.shared", { food: (x.food ?? "").toLocaleLowerCase() }) : t(`wk.why.${x.why}`));
  // čo suroviny približne stoja (bez toho, čo je doma); keď appka cenu väčšiny surovín nepozná, sumu neukáže
  const costs = useMemo(() => new Map(picks.map((x) => [x.r.id, fullCost(recipeRows(x.r, x.r.portions, recipes.find, est, isHome).filter((row) => !row.home))])), [picks, recipes.find, est, isHome]);
  const known = picks.filter((x) => costs.get(x.r.id));
  const sum = Math.round(known.reduce((n, x) => n + costs.get(x.r.id)!, 0));
  const both = free.length > 0 && otherFree.length > 0;

  return (
    <Sheet open={open} onClose={onClose} label={t("wk.suggest")}>
      <div className="sh-head">
        <h2>{t("wk.suggest")}</h2>
      </div>
      <div className="sh-body">
        {both && (
          <Seg
            items={[
              [thisMon, t("wk.this")],
              [shift(thisMon, 7), t("wk.next")],
            ]}
            value={mon}
            onChange={(v) => {
              setSeed(1);
              setMon(v);
            }}
          />
        )}
        {recipes.isPending ? (
          <p className="meta">{t("wk.loading")}</p>
        ) : picks.length === 0 ? (
          <p className="meta">{t("wk.full")}</p>
        ) : (
          <div className="wks">
            {picks.map((x) => {
              const a = art(x.r);
              const d = new Date(`${x.day}T12:00:00`);
              return (
                <div className="wks-r" key={x.day}>
                  <span className="dayc">
                    <b>{x.day === week.today ? t("rk.today") : formatDateTime(d, { weekday: "short" })}</b>
                    <small>{d.getDate()}.</small>
                  </span>
                  <span key={x.r.id} className={`th wks-p${a.pic ? ` pic-${a.pic}` : ` bg-${a.bg}`}`}>{!a.pic && <E k={a.e} />}</span>
                  <div className="tx" key={`t${x.r.id}`}>
                    <b>{shortDish(x.r.name)}</b>
                    <span className="sub">{[recipeTime(x.r), costs.get(x.r.id) ? `~${Math.round(costs.get(x.r.id)!)} €` : "", why(x)].filter(Boolean).join(" · ")}</span>
                  </div>
                  <button type="button" className="wks-b" aria-label={t("wk.swapAria", { name: x.r.name })} onClick={() => swap(x.day)}>
                    <I n="arrows-clockwise" w="bold" />
                  </button>
                  <button type="button" className="wks-b" aria-label={t("wk.dropAria", { name: x.r.name })} onClick={() => setPicks((all) => all.filter((y) => y !== x))}>
                    <I n="x" w="bold" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
        {picks.length > 0 && (
          <>
            {known.length > 0 && (
              <div className="wks-sum">
                <span>
                  {t("wk.cost")}
                  {known.length < picks.length && <small>{t("wk.costPart", { n: known.length, of: picks.length })}</small>}
                </span>
                <b>~{eur(sum).replace(/[,.]00/, "")}</b>
              </div>
            )}
            <Btn cls="pri full" disabled={plan.isPending} onClick={save}>
              {tn("wk.confirm", picks.length)}
            </Btn>
            <button type="button" className="lnk c" disabled={plan.isPending} onClick={() => setSeed((s) => s + 1)}>
              {t("wk.another")}
            </button>
          </>
        )}
      </div>
    </Sheet>
  );
}
