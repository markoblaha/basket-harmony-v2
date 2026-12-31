/**
 * Rozdeliť plán do nákupov: appka navrhne, v ktoré dni nakúpiť suroviny naplánovaných jedál, aby boli čerstvé a nákupov
 * bolo čo najmenej (výpočet split.ts). Človek zvolí len dni, kedy chodí nakupovať (uložené v zariadení), a potvrdí.
 * Zápis cez plan_recipes, jeden nákup po druhom: keď sa niektorý nepodarí, hotové ostanú a zvyšok sa dá vytvoriť znova
 * (recept s nákupom sa už neponúka).
 */
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useToast } from "@/components/toast";
import { useHousehold } from "@/features/household/HouseholdProvider";
import { useLists } from "@/features/lists/api";
import { addDays, dayLabel, isoDay } from "@/features/lists/dates";
import { useEstimator } from "@/features/lists/estimate";
import { useListTitle } from "@/features/lists/useListTitle";
import { errorMessage } from "@/lib/errors";
import { useSetting } from "@/lib/settings";
import { formatDateTime, t, tn } from "@/i18n";
import { E, I } from "@/mockup/ui";
import { Sheet } from "@/mockup/Sheet";
import { Btn, listStoreKey, norm } from "@/mockup/kit";
import { usePlanRecipes, useRecipes, type RecipePlan } from "./api";
import { mergeIngredients } from "./logic";
import { art, clearOnce, homeOf, recipeRows, useHave } from "./mk";
import { splitPlan, type SplitMeal } from "./split";
import type { Recipe } from "./types";
import { useListEntries } from "./useListEntries";

export type PlannedMeal = { p: RecipePlan; r: Recipe };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Pondelok prvý (0 = nedeľa ako v Date.getDay). */
const WEEK = [1, 2, 3, 4, 5, 6, 0];
// 5. 1. 2026 bol pondelok – len na skratky dní
const weekdayName = (d: number, style: "short" | "long") => formatDateTime(new Date(2026, 0, 4 + (d || 7)), { weekday: style });

/** Chýbajúce suroviny jedál spolu (rovnaká surovina = jeden riadok), bez toho, čo je doma. */
function useMissing() {
  const { household } = useHousehold();
  const recipes = useRecipes(household.id);
  const { isHome } = useHave();
  return (meals: PlannedMeal[]) =>
    mergeIngredients(meals.map((x) => ({ recipeId: x.r.id, portions: x.p.portions })), recipes.find).filter((row) => !row.sources.every((s) => isHome(s.recipeId, row)));
}

/** Do drogérie, lekárne či elektra sa suroviny nenavrhnú, aj keď je taký nákup v ten deň naplánovaný. */
const NOT_FOOD = new Set(["dm", "teta", "drmax", "alza"]);
const foodList = (l: { name: string; store_key: string | null }) => !NOT_FOOD.has(listStoreKey(l) ?? "") && !/drog|lekar/.test(norm(l.name));

export function useSplit(meals: PlannedMeal[], count = 0) {
  const { household } = useHousehold();
  const lists = useLists(household.id).data;
  const missing = useMissing();
  const [weekdays] = useSetting("shopDays");
  const items: SplitMeal[] = meals.map((x) => ({ id: x.p.id, day: x.p.planned_on!, meal: x.p.meal, items: missing([x]).map((row) => ({ name: row.name, cat: row.cat })) }));
  const key = JSON.stringify(items);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- položky sú zložené v key
  return useMemo(() => splitPlan(items, (lists ?? []).filter((l) => !l.completed_at && !l.is_private && foodList(l)).map((l) => ({ id: l.id, day: l.planned_for })), isoDay(new Date()), weekdays, count), [key, lists, weekdays, count]);
}

export function SplitSheet({ open, onClose, meals, onAll, allLabel }: { open: boolean; onClose: () => void; meals: PlannedMeal[]; /** Všetko do najbližšieho nákupu (bez delenia). */ onAll?: () => void; allLabel?: string }) {
  const { household } = useHousehold();
  const navigate = useNavigate();
  const toast = useToast();
  const recipes = useRecipes(household.id);
  const lists = useLists(household.id).data ?? [];
  const listName = useListTitle(household.id);
  const plan = usePlanRecipes(household.id);
  const est = useEstimator(household.id);
  const { isHome } = useHave();
  const entriesFor = useListEntries(household.id, null);
  const missing = useMissing();
  const [weekdays, setWeekdays] = useSetting("shopDays");
  const [count, setCount] = useState(0);
  const { trips, tight, min, canMore } = useSplit(meals, count);
  const [busy, setBusy] = useState(false);
  const byId = new Map(meals.map((x) => [x.p.id, x]));
  const inTrip = (ids: string[]) => ids.map((id) => byId.get(id)).filter((x): x is PlannedMeal => !!x);
  const today = isoDay(new Date());

  const create = async () => {
    setBusy(true);
    let first: string | null = null;
    try {
      for (const trip of trips) {
        const ms = inTrip(trip.meals);
        const cart = ms.map((x) => ({ recipeId: x.r.id, portions: x.p.portions }));
        const items = await entriesFor(missing(ms), cart, trip.listId);
        const res = await plan.mutateAsync({
          listId: trip.listId,
          // názov prvého receptu – appka z neho urobí „Nákup na 2 recepty“ (recipeTrip.ts)
          newList: trip.listId ? null : { name: ms[0]!.r.name, planned_for: trip.day, note: "" },
          items,
          recipes: ms.map((x) => ({ key: x.r.id, name: x.r.name, portions: x.p.portions, day: x.p.planned_on, meal: x.p.meal, home: homeOf(recipeRows(x.r, x.p.portions, recipes.find, est, isHome)) })),
        });
        clearOnce(ms.map((x) => x.r.id));
        first ??= res.list_id;
      }
      toast.show(tn("sl.done", trips.length), "success");
      onClose();
      navigate("/", { state: { fresh: { list: first, recipe: null } } });
    } catch (e) {
      toast.show(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };
  const toggleDay = (d: number) => setWeekdays(weekdays.includes(d) ? weekdays.filter((x) => x !== d) : [...weekdays, d]);

  return (
    <Sheet open={open} onClose={onClose} label={t("sl.title")}>
      <div className="sh-head">
        <h2>{t("sl.title")}</h2>
      </div>
      <div className="sh-body">
        <div className="sl-days">
          <span className="meta" id="sl-days">
            {weekdays.length ? t("sl.daysOn") : t("sl.daysAny")}
          </span>
          <div className="sl-wk" role="group" aria-labelledby="sl-days">
            {WEEK.map((d) => (
              <button type="button" key={d} className={`chip plain${weekdays.includes(d) ? " on" : ""}`} aria-pressed={weekdays.includes(d)} aria-label={weekdayName(d, "long")} onClick={() => toggleDay(d)}>
                {weekdayName(d, "short").slice(0, 2)}
              </button>
            ))}
          </div>
        </div>
        {(canMore || trips.length > min) && (
          <div className="tgrow">
            <span>
              {tn("sl.count", trips.length)}
              <small>{trips.length > min ? t("sl.countMore") : t("sl.countMin")}</small>
            </span>
            <span className="step sl-step">
              <button type="button" aria-label={t("sl.fewer")} disabled={trips.length <= min} onClick={() => setCount(trips.length - 1)}>
                <I n="minus" w="bold" />
              </button>
              <button type="button" aria-label={t("sl.more")} disabled={!canMore} onClick={() => setCount(trips.length + 1)}>
                <I n="plus" w="bold" />
              </button>
            </span>
          </div>
        )}
        {trips.map((trip) => {
          const ms = inTrip(trip.meals);
          const list = trip.listId ? lists.find((l) => l.id === trip.listId) : undefined;
          const late = tight.filter((x) => trip.meals.includes(x.id));
          return (
            <section className="sl-trip" key={trip.day} aria-label={cap(dayLabel(trip.day))}>
              <div className="sl-h">
                <span className="dayc">
                  <b>{trip.day === today ? t("rk.today") : formatDateTime(`${trip.day}T12:00:00`, { weekday: "short" })}</b>
                  <small>{formatDateTime(`${trip.day}T12:00:00`, { day: "numeric", month: "numeric" })}</small>
                </span>
                <div className="tx">
                  <b>{tn("rk.ingredients", missing(ms).length)}</b>
                  <span className="sub">{list ? t("sl.into", { name: listName(list) }) : t("sl.newTrip")}</span>
                </div>
              </div>
              {ms.map(({ p, r }) => {
                const a = art(r);
                return (
                  <div className="sl-m" key={p.id}>
                    <span className={`th${a.pic ? ` pic-${a.pic}` : ` bg-${a.bg}`}`}>{!a.pic && <E k={a.e} />}</span>
                    <div className="tx">
                      <b>{r.name}</b>
                      <span className="sub">{t("sl.cookOn", { day: dayLabel(p.planned_on!) })}</span>
                    </div>
                  </div>
                );
              })}
              {late.length > 0 ? (
                <p className="sl-n warn">
                  <I n="warning-circle" />
                  {t("sl.tight", { name: late[0]!.name, day: dayLabel(late[0]!.best) })}
                </p>
              ) : (
                trip.why && (
                  <p className="sl-n">
                    <I n="info" />
                    {tn("sl.why", trip.why.days, { name: trip.why.name })}
                  </p>
                )
              )}
            </section>
          );
        })}
        <Btn cls="pri full" disabled={busy || !trips.length} onClick={() => void create()}>
          <I n="basket" />
          {tn("sl.create", trips.length)}
        </Btn>
        {onAll && (
          <button type="button" className="lnk c" disabled={busy} onClick={onAll}>
            {allLabel}
          </button>
        )}
        <p className="meta sm">{t("sl.note")}</p>
      </div>
    </Sheet>
  );
}

/** Koľko dní dopredu ukazuje plán týždňa. */
export const planDays = (from = new Date()) => Array.from({ length: 7 }, (_, i) => ({ d: addDays(from, i), k: isoDay(addDays(from, i)), i }));
