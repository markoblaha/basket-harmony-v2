/**
 * Recepty → Týždeň. Poradie podľa toho, čo je práve treba: dnešné jedlo (veľká fotka, Variť) · ďalšie dni s nákupmi · čo
 * treba minúť · čo už bolo (fotky a nákupy so sumou). Minulé týždne sú len denník. Ťuk na názov týždňa otvorí mesiac.
 * Návrh jedál: SuggestSheet, rozdelenie do nákupov: SplitSheet, minúť čím skôr: UseSoon, zloženie: WeekMix.
 */
import { Fragment, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { useToast } from "@/components/toast";
import { useHousehold } from "@/features/household/HouseholdProvider";
import { useListStats } from "@/features/lists/api";
import { dayLabel, isoDay } from "@/features/lists/dates";
import { useEstimator } from "@/features/lists/estimate";
import { useListTitle } from "@/features/lists/useListTitle";
import { useReceipts } from "@/features/receipts/api";
import { usePlanRecipes, type RecipePlan } from "@/features/recipes/api";
import { dayNutrition, mergeIngredients, recipeTime } from "@/features/recipes/logic";
import { art, clearOnce, homeOf, recipeRows, useHave } from "@/features/recipes/mk";
import { PlanActions } from "@/features/recipes/PlanActions";
import { PlanSheet } from "@/features/recipes/sheets";
import { SplitSheet, useSplit, type PlannedMeal } from "@/features/recipes/SplitSheet";
import type { Meal as MealOfDay } from "@/features/recipes/split";
import { useListEntries } from "@/features/recipes/useListEntries";
import { shortDish } from "@/lib/dishName";
import { errorMessage } from "@/lib/errors";
import { useSettings } from "@/lib/settings";
import { formatDateTime, formatNumber, t, tn } from "@/i18n";
import { E, I, Tray } from "@/mockup/ui";
import { Btn, eur } from "@/mockup/kit";
import { useWeek, type Meal } from "./api";
import { freeDays, SuggestSheet } from "./SuggestSheet";
import { MonthSheet } from "./MonthSheet";
import { TasteAsk } from "./TasteAsk";
import { UseSoon } from "./UseSoon";
import { WeekMix } from "./WeekMix";
import { mealDay, shift, weekStart } from "./week";

const range = (mon: string) => {
  const a = new Date(`${mon}T12:00:00`);
  const b = new Date(`${shift(mon, 6)}T12:00:00`);
  const d = (x: Date) => formatDateTime(x, { day: "numeric", month: "numeric" });
  return `${d(a)} – ${d(b)}`;
};
/** Ako ďaleko dozadu sa dá listovať (plány starších týždňov sa do telefónu nenačítavajú). */
const BACK = 26;

export function WeekPlan() {
  const { household } = useHousehold();
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const w = Math.max(-BACK, Math.min(1, Number(params.get("w")) || 0));
  const setW = (n: number) => setParams(n ? { t: "plan", w: String(n) } : { t: "plan" }, { replace: true });
  const week = useWeek(household.id, shift(weekStart(isoDay(new Date())), w * 7));
  const { days, today, plans, lists, recipes } = week;
  const listName = useListTitle(household.id);
  const stats = useListStats(household.id).data;
  const receipts = useReceipts(household.id).data;
  const settings = useSettings();
  const est = useEstimator(household.id);
  const { isHome } = useHave();
  const planRecipes = usePlanRecipes(household.id);
  const [planDay, setPlanDay] = useState<string | null>(null);
  const [planOpen, setPlanOpen] = useState<string | null>(null);
  const [moving, setMoving] = useState<{ id: string; key: string } | null>(null);
  const [suggest, setSuggest] = useState(false);
  const [splitOpen, setSplitOpen] = useState(false);
  const [month, setMonth] = useState(false);

  // Domov potvrdil návrh jedál → rovno rozdelenie do nákupov (stav z navigácie sa hneď zmaže).
  const location = useLocation();
  useEffect(() => {
    if (!(location.state as { split?: boolean } | null)?.split) return;
    setSplitOpen(true);
    navigate(location.pathname + location.search, { replace: true, state: null });
  }, [location.key]); // eslint-disable-line react-hooks/exhaustive-deps

  // Jedlá od dneška bez nákupu (aj z ďalšieho týždňa) – tie sa dajú rozdeliť do nákupov.
  const loose = plans
    .filter((p) => p.status === "PENDING" && !p.leftover_of && !!p.planned_on && p.planned_on >= today && (!p.list_id || !lists.some((l) => l.id === p.list_id)))
    .map((p) => ({ p, r: recipes.find(p.recipe_key) }))
    .filter((x): x is PlannedMeal => !!x.r);
  const cart = loose.map((x) => ({ recipeId: x.r.id, portions: x.p.portions }));
  const missing = mergeIngredients(cart, recipes.find).filter((row) => !row.sources.every((s) => isHome(s.recipeId, row)));
  const split = useSplit(loose);
  // Vrátený návrh zavrie aj rozdelenie, inak by sa samo otvorilo pri ďalšom naplánovanom jedle.
  const had = useRef(0);
  useEffect(() => {
    if (had.current && !loose.length) setSplitOpen(false);
    had.current = loose.length;
  }, [loose.length]);
  const target = lists.filter((l) => !l.completed_at).sort((a, b) => (a.planned_for ?? "9999").localeCompare(b.planned_for ?? "9999"))[0];
  const planEntries = useListEntries(household.id, target?.id);
  const addAll = async () => {
    if (!target) return;
    try {
      const items = await planEntries(missing, cart);
      await planRecipes.mutateAsync({
        listId: target.id,
        newList: null,
        items,
        recipes: loose.map((x) => ({ key: x.r.id, name: x.r.name, portions: x.p.portions, day: x.p.planned_on, meal: x.p.meal, home: homeOf(recipeRows(x.r, x.p.portions, recipes.find, est, isHome)) })),
      });
      setSplitOpen(false);
      clearOnce(loose.map((x) => x.r.id));
      toast.show(t("rk.planAdded", { items: tn("rk.ingredients", missing.length), name: listName(target) }), "success");
      navigate("/", { state: { fresh: { list: target.id, recipe: loose[0]?.r.id ?? null } } });
    } catch (e) {
      toast.show(errorMessage(e), "error");
    }
  };

  // bez dňa a neuvarené z minulých týždňov – aby nič nečakalo nevidno (len pri tomto týždni)
  const thisMon = weekStart(today);
  const undated = w ? [] : plans.filter((p) => p.status === "PENDING" && !p.leftover_of && !p.planned_on && !p.list_id);
  const overdue = w ? [] : plans.filter((p) => p.status === "PENDING" && !p.leftover_of && !!p.planned_on && p.planned_on < thisMon);

  const free = freeDays(days, today);
  const done = days.flatMap((d) => d.trips).filter((l) => l.completed_at);
  const spent = done.reduce((a, l) => a + Number(receipts?.find((r) => r.id === l.receipt_id)?.total ?? 0), 0);
  const line = [
    week.cooked ? t("wk.cookedN", { n: week.cooked }) : "",
    w < 0 && week.left ? t("wk.uncookedN", { n: week.left }) : "",
    done.length ? tn("hub.trips", done.length) : "",
    spent > 0 ? eur(spent) : "",
  ].filter(Boolean).join(" · ");

  const stateText = (m: Meal) => {
    if (m.state === "cooked") return t("wk.st.cooked");
    if (m.state === "left") {
      const from = m.from && mealDay(m.from, lists);
      return from ? t(m.from!.status === "COOKED" ? "wk.left.done" : "wk.left.plan", { day: dayLabel(from) }) : t("wk.st.left");
    }
    const day = m.p.planned_on;
    if (day && day < today) return t("wk.st.late");
    if (m.state === "listed") {
      const l = lists.find((x) => x.id === m.p.list_id);
      return l?.planned_for && l.planned_for >= today ? t("wk.st.buy", { day: dayLabel(l.planned_for) }) : t("wk.st.listed");
    }
    return m.state !== "todo" ? t("wk.st.ready") : m.missing ? t("rk.missN", { n: m.missing }) : "";
  };
  const dayc = (k: string, shown: boolean) =>
    shown ? (
      <span className={`dayc${k === today ? " now" : ""}`}>
        <b>{k === today ? t("rk.today") : formatDateTime(new Date(`${k}T12:00:00`), { weekday: "short" })}</b>
        <small>{new Date(`${k}T12:00:00`).getDate()}.</small>
      </span>
    ) : (
      <span className="dayc" aria-hidden="true" />
    );

  const openMeal = (m: Meal) => (m.state === "cooked" ? m.r && navigate(`/recipes/r/${encodeURIComponent(m.p.recipe_key)}`) : setPlanOpen(m.p.leftover_of ?? m.p.id));
  const now = days.find((d) => d.k === today);
  const todo = now?.meals.filter((m) => m.state !== "cooked") ?? [];
  const nextDays = days.filter((d) => d.k > today);
  // čo už bolo: minulé dni a z dneška to, čo je hotové
  const past = days.filter((d) => d.k <= today).map((d) => (d.k === today ? { ...d, meals: d.meals.filter((m) => m.state === "cooked"), trips: d.trips.filter((l) => l.completed_at) } : d));
  const tiles = past.flatMap((d) => d.meals.map((m) => ({ k: d.k, m })));
  const pastTrips = past.flatMap((d) => d.trips.map((l) => ({ k: d.k, l })));
  const short = (k: string) => (k === today ? t("rk.today") : formatDateTime(new Date(`${k}T12:00:00`), { weekday: "short", day: "numeric", month: "numeric" }));
  const dayKcal = (d: (typeof days)[number]) => {
    const n = settings.nutrition && d.meals.length ? dayNutrition(d.meals.map((m) => m.r)) : null;
    return n ? <p className="wk-n">{t("rk.dayNutri", { kcal: formatNumber(n.kcal), prot: formatNumber(n.protein) })}</p> : null;
  };
  const tripRow = (k: string, l: (typeof lists)[number], lead: boolean) => {
    const st = stats?.get(l.id);
    const total = receipts?.find((r) => r.id === l.receipt_id)?.total;
    const n = plans.filter((p) => p.list_id === l.id && p.status !== "DISMISSED").length;
    const sub = l.completed_at ? [tn("shop.itemCount", st?.bought ?? 0), total != null ? eur(Number(total)) : ""] : [n ? tn("wk.forMeals", n) : "", tn("shop.itemCount", st?.open ?? 0)];
    return (
      <div key={l.id} className={`wk-trip${l.completed_at ? " done" : ""}`}>
        <button type="button" className="rmain" onClick={() => navigate(l.completed_at ? `/history/${l.id}` : `/lists/${l.id}`)}>
          {dayc(k, lead)}
          <span className="wk-ti">
            <I n={l.completed_at ? "check" : "basket"} w={l.completed_at ? "bold" : "fill"} />
          </span>
          <span className="tx">
            <b>{l.completed_at ? t("wk.tripDone") : t(k < today ? "wk.tripLate" : "wk.trip")}</b>
            <span className="sub">{sub.filter(Boolean).join(" · ")}</span>
          </span>
          <I n="caret-right" w="bold" cls="chev" />
        </button>
      </div>
    );
  };
  return (
    <>
      <div className="wk-nav">
        <button type="button" className="wk-ar" aria-label={t("wk.prev")} disabled={w <= -BACK} onClick={() => setW(w - 1)}>
          <I n="caret-left" w="bold" />
        </button>
        <button type="button" className="wk-tt" aria-haspopup="dialog" aria-label={t("wk.mo.open")} onClick={() => setMonth(true)}>
          <b>
            {w === 0 ? t("wk.this") : w === 1 ? t("wk.next") : w === -1 ? t("wk.last") : range(week.monday)}
            <I n="caret-down" w="bold" />
          </b>
          <small>{w < -1 ? formatDateTime(new Date(`${week.monday}T12:00:00`), { year: "numeric" }) : range(week.monday)}</small>
        </button>
        <button type="button" className="wk-ar" aria-label={t("wk.fwd")} disabled={w >= 1} onClick={() => setW(w + 1)}>
          <I n="caret-right" w="bold" />
        </button>
      </div>

      {w === 0 && (
        <>
          {now?.trips.filter((l) => !l.completed_at).map((l) => tripRow(today, l, true))}
          {todo.map((m) => {
            const a = art(m.r ?? { id: m.p.recipe_key, name: m.p.recipe_name, mine: false });
            const pic = a.big ?? a.pic;
            const wait = !m.r && recipes.isPending;
            return (
              <div key={m.p.id} className={`wkt has-hit${wait || pic ? "" : ` bg-${a.bg}`}`}>
                <button type="button" className="hit" aria-haspopup="dialog" aria-label={t("rk.paAria", { name: m.p.recipe_name })} onClick={() => openMeal(m)} />
                {!wait && (pic ? <i key={pic} className={`hrc-ph pic-${pic}`} aria-hidden="true" /> : <E k={a.e} cls="hrc-em" />)}
                <span className="hrc-day">{[t("rk.today"), m.p.meal ? t(`meal.${m.p.meal as MealOfDay}`).toLocaleLowerCase() : ""].filter(Boolean).join(" · ")}</span>
                <div className="wkt-b">
                  <b>{shortDish(m.p.recipe_name)}</b>
                  <small>{[m.r && m.state !== "left" ? recipeTime(m.r) : "", stateText(m)].filter(Boolean).join(" · ")}</small>
                  {m.state !== "left" && m.r && (
                    <Btn cls="pri full" onClick={() => navigate(`/recipes/r/${encodeURIComponent(m.p.recipe_key)}/cook`)}>
                      <I n="cooking-pot" />
                      {t("rk.paCook")}
                    </Btn>
                  )}
                </div>
              </div>
            );
          })}
          {!now?.meals.length && (
            <button type="button" className="wkt-none" onClick={() => setPlanDay(today)}>
              <span className="hrc-plus">
                <I n="plus" w="bold" />
              </span>
              <span className="tx">
                <b>{t("wk.todayNone")}</b>
                <small>{t("rk.pick")}</small>
              </span>
            </button>
          )}
          {now && dayKcal(now)}
        </>
      )}

      {w >= 0 && nextDays.length > 0 && (
        <div className="lst weekl wkl" key={week.monday}>
          {nextDays.map((x) => (
            <Fragment key={x.k}>
              {x.trips.map((l, i) => tripRow(x.k, l, i === 0))}
              {x.meals.map((m, mi) => {
                const { p, r } = m;
                const a = art(r ?? { id: p.recipe_key, name: p.recipe_name, mine: false });
                const wait = !r && recipes.isPending;
                const first = mi === 0 && !x.trips.length;
                return (
                  <div key={p.id} className={`row${first ? "" : " wk-more"}`}>
                    <button type="button" className="rmain" onClick={() => openMeal(m)} aria-haspopup="dialog">
                      {dayc(x.k, first)}
                      <span className={`th${wait ? "" : a.pic ? ` pic-${a.pic}` : ` bg-${a.bg}`}`}>{!wait && !a.pic && <E k={a.e} />}</span>
                      <span className="tx">
                        <b>{shortDish(p.recipe_name)}</b>
                        <span className={`sub wk-s ${m.state}`}>
                          {(m.state === "left" || m.state === "ready") && <I n="check" w="bold" />}
                          {[p.meal ? t(`meal.${p.meal as MealOfDay}`) : "", r && m.state !== "left" ? recipeTime(r) : "", stateText(m)].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                    </button>
                    {mi === x.meals.length - 1 && (
                      <button type="button" className="wk-add" onClick={() => setPlanDay(x.k)} aria-label={t("rk.addMealAria", { day: formatDateTime(new Date(`${x.k}T12:00:00`), { weekday: "long" }) })}>
                        <I n="plus" w="bold" />
                      </button>
                    )}
                  </div>
                );
              })}
              {!x.meals.length && (
                <button type="button" className="row tap" onClick={() => setPlanDay(x.k)}>
                  {dayc(x.k, !x.trips.length)}
                  <span className="tx">
                    <span className="sub plan-empty">
                      <I n="plus" w="bold" />
                      {t("rk.pick")}
                    </span>
                  </span>
                </button>
              )}
              {dayKcal(x)}
            </Fragment>
          ))}
        </div>
      )}

      {free.length >= 2 && (
        <Btn cls="soft full wk-sug" onClick={() => setSuggest(true)}>
          <I n="cooking-pot" />
          {tn("wk.suggestN", free.length)}
        </Btn>
      )}

      {w >= 0 && missing.length > 0 && split.trips.length > 0 && (
        <div className="card dockc">
          <div className="grow">
            <div className="t1">{t("rk.planMissing", { items: tn("rk.ingredients", missing.length) })}</div>
            <div className="meta">{tn("sl.dock", split.trips.length, { days: split.trips.map((x) => dayLabel(x.day)).join(", ") })}</div>
          </div>
          <Btn cls="pri sm" onClick={() => setSplitOpen(true)}>
            {t("sl.open")}
          </Btn>
        </div>
      )}

      {w === 0 && <UseSoon week={week} householdId={household.id} />}
      {w === 0 && <TasteAsk week={week} />}

      {w <= 0 &&
        (tiles.length + pastTrips.length > 0 ? (
          <Tray solo cls="wkp" label={t("wk.been")}>
            <div className="h2 wkm-t">
              {t(w ? "wk.beenThen" : "wk.been")}
              {line && <small>{line}</small>}
            </div>
            {tiles.length > 0 && (
              <div className="wkp-g">
                {tiles.map(({ k, m }) => {
                  const a = art(m.r ?? { id: m.p.recipe_key, name: m.p.recipe_name, mine: false });
                  const late = m.state !== "cooked" && m.state !== "left";
                  return (
                    <button type="button" key={m.p.id} className={`wkp-i${late ? " late" : ""}`} onClick={() => openMeal(m)}>
                      <span className={`wkp-p${a.pic ? ` pic-${a.pic}` : ` bg-${a.bg}`}`}>{!a.pic && <E k={a.e} />}</span>
                      <small>{late ? `${short(k)} · ${t("wk.st.late")}` : short(k)}</small>
                      <b>{shortDish(m.p.recipe_name)}</b>
                    </button>
                  );
                })}
              </div>
            )}
            {pastTrips.length > 0 && (
              <div className="wkp-t">
                {pastTrips.map(({ k, l }) => {
                  const total = receipts?.find((r) => r.id === l.receipt_id)?.total;
                  return (
                    <button type="button" key={l.id} onClick={() => navigate(l.completed_at ? `/history/${l.id}` : `/lists/${l.id}`)}>
                      <I n="basket" />
                      <span className="tx">
                        <b>{l.completed_at ? t("wk.trip") : t("wk.tripLate")}</b>
                        <small>{[short(k), tn("shop.itemCount", (l.completed_at ? stats?.get(l.id)?.bought : stats?.get(l.id)?.open) ?? 0)].join(" · ")}</small>
                      </span>
                      {total != null && <span className="num">{eur(Number(total))}</span>}
                      <I n="caret-right" w="bold" cls="chev" />
                    </button>
                  );
                })}
              </div>
            )}
          </Tray>
        ) : (
          w < 0 && <p className="meta wk-none">{t("wk.emptyPast")}</p>
        ))}

      <WeekMix week={week} householdId={household.id} />

      {[
        { title: t("rk.noDay"), rows: undated },
        { title: t("rk.overdue"), rows: overdue },
      ]
        .filter((sct) => sct.rows.length > 0)
        .map((sct) => (
          <Tray solo key={sct.title}>
            <div className="h2 sm">{sct.title}</div>
            <div className="lst weekl undated">
              {sct.rows.map((p: RecipePlan) => {
                const m = week.meal(p);
                const a = art(m.r ?? { id: p.recipe_key, name: p.recipe_name, mine: false });
                const was = p.planned_on ? t("rk.wasOn", { day: formatDateTime(`${p.planned_on}T12:00:00`, { weekday: "short", day: "numeric", month: "numeric" }) }) : null;
                const sub = [was, m.state === "todo" && m.missing ? t("rk.missN", { n: m.missing }) : m.state === "listed" ? t("wk.st.listed") : m.r ? t("wk.st.ready") : null].filter(Boolean).join(" · ");
                return (
                  <div key={p.id} className="row">
                    <button type="button" className="rmain" onClick={() => setPlanOpen(p.id)} aria-haspopup="dialog">
                      <span className={`th${a.pic ? ` pic-${a.pic}` : ` bg-${a.bg}`}`}>{!a.pic && <E k={a.e} />}</span>
                      <span className="tx">
                        <b>{p.recipe_name}</b>
                        {sub && <span className="sub">{sub}</span>}
                      </span>
                    </button>
                    <Btn cls="soft sm" label={t("rk.setDay")} onClick={() => setMoving({ id: p.id, key: p.recipe_key })}>
                      <I n="calendar-blank" />
                      <span className="bl">{t("rk.setDay")}</span>
                    </Btn>
                  </div>
                );
              })}
            </div>
          </Tray>
        ))}

      <SuggestSheet
        open={suggest}
        onClose={() => setSuggest(false)}
        monday={week.monday}
        onDone={(mon) => {
          setW(mon === thisMon ? 0 : 1);
          setSplitOpen(true);
        }}
      />
      <MonthSheet
        open={month}
        onClose={() => setMonth(false)}
        week={week}
        householdId={household.id}
        min={shift(thisMon, -7 * BACK)}
        max={shift(thisMon, 7)}
        onWeek={(mon) => setW(Math.round((new Date(`${mon}T12:00:00`).getTime() - new Date(`${thisMon}T12:00:00`).getTime()) / (7 * 86_400_000)))}
      />
      <PlanSheet open={!!planDay} day={planDay} onClose={() => setPlanDay(null)} />
      <SplitSheet open={splitOpen && loose.length > 0} onClose={() => setSplitOpen(false)} meals={loose} onAll={target && split.trips.length > 1 ? () => void addAll() : undefined} allLabel={target ? t("sl.all", { name: listName(target) }) : undefined} />
      <PlanSheet open={!!moving} rid={moving?.key} planId={moving?.id} onClose={() => setMoving(null)} />
      <PlanActions planId={planOpen} onClose={() => setPlanOpen(null)} />
    </>
  );
}
