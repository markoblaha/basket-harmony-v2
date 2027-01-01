/**
 * Týždeň na Domove: riadok dní a pod ním fotky jedál, oboje jedno – ťuk na deň posunie fotky, posúvanie fotiek označí deň.
 * Každé jedlo je tu práve raz. Voľný deň má vlastnú kartu „Vybrať jedlo“; jedlá mimo týždňa (bez dňa, neskôr) sú na konci.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { reduceMotion } from "@/components/motion";
import { recipeTime } from "@/features/recipes/logic";
import { art } from "@/features/recipes/mk";
import { planDayText, planSortKey } from "@/features/recipes/PlanActions";
import { shortDish } from "@/lib/dishName";
import { formatDateTime, t } from "@/i18n";
import { E, I } from "@/mockup/ui";
import { Btn } from "@/mockup/kit";
import type { Meal, Week } from "./api";

const cap = (s: string) => (s ? s.charAt(0).toLocaleUpperCase() + s.slice(1) : s);
const PAD = 10;
type Card = { day: string | null; m: Meal | null };

export function WeekStrip({ week, fresh, onPlan, onPick }: { week: Week; /** Práve naplánovaný recept: rozsvieti sa. */ fresh?: { recipe: string; at: number; order: number } | null; onPlan: (id: string) => void; onPick: (day: string) => void }) {
  const navigate = useNavigate();
  const { today, days } = week;
  const strip = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState(today);
  const moving = useRef(0);

  const inWeek = new Set(days.flatMap((d) => d.meals.map((m) => m.p.id)));
  const listDay = (m: Meal) => (m.p.list_id ? week.lists.find((l) => l.id === m.p.list_id)?.planned_for : null);
  const rest = week.plans
    .filter((p) => p.status === "PENDING" && !p.leftover_of && !inWeek.has(p.id))
    .map((p) => week.meal(p))
    .sort((a, b) => planSortKey(a.p, listDay(a)).localeCompare(planSortKey(b.p, listDay(b))))
    .slice(0, 10);
  const cards: Card[] = [
    ...days.flatMap((d): Card[] => (d.meals.length ? d.meals.map((m) => ({ day: d.k, m })) : d.k >= today ? [{ day: d.k, m: null }] : [])),
    ...rest.map((m) => ({ day: null, m })),
  ];
  const freshAt = fresh ? cards.findIndex((c) => c.m?.p.recipe_key === fresh.recipe && c.m.state !== "cooked") : -1;

  const to = (i: number, smooth: boolean) => {
    const el = strip.current;
    const card = el?.children[i] as HTMLElement | undefined;
    if (!el || !card) return;
    moving.current = Date.now() + (smooth ? 700 : 80);
    el.scrollTo({ left: card.offsetLeft - PAD, behavior: smooth && !reduceMotion() ? "smooth" : "instant" });
  };
  // Pás sa otvorí na dnešku (uvarené dni sú vľavo), práve naplánovaný recept má prednosť.
  const start = cards.findIndex((c) => c.day === today);
  useLayoutEffect(() => to(Math.max(0, start), false), []); // eslint-disable-line react-hooks/exhaustive-deps -- len pri otvorení
  useEffect(() => {
    if (freshAt < 0) return;
    setSel(cards[freshAt]!.day ?? "");
    const tm = setTimeout(() => to(freshAt, true), 400);
    return () => clearTimeout(tm);
  }, [freshAt, fresh?.at]); // eslint-disable-line react-hooks/exhaustive-deps

  const raf = useRef(0);
  const onScroll = () => {
    if (Date.now() < moving.current) return;
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      const el = strip.current;
      if (!el) return;
      const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
      const at = [...el.children].map((c, i) => ({ i, d: Math.abs((c as HTMLElement).offsetLeft - PAD - el.scrollLeft) })).sort((a, b) => a.d - b.d)[0];
      const card = cards[end ? cards.length - 1 : (at?.i ?? 0)];
      setSel(card?.day ?? "");
    });
  };

  return (
    <>
      <div className="wkx" role="group" aria-label={t("wk.railAria")}>
        {days.map((d) => {
          const i = cards.findIndex((c) => c.day === d.k);
          const date = new Date(`${d.k}T12:00:00`);
          const cooked = d.meals.length > 0 && d.meals.every((m) => m.state === "cooked");
          const shop = d.trips.some((x) => !x.completed_at);
          const label = [
            formatDateTime(date, { weekday: "long", day: "numeric", month: "numeric" }),
            ...d.meals.map((m) => `${m.p.recipe_name}: ${t(`wk.st.${m.state}`)}`),
            ...(d.trips.length ? [t(shop ? "wk.tripPlan" : "wk.tripDone")] : []),
            ...(!d.meals.length && !d.trips.length ? [t(d.k < today ? "wk.nothing" : "rk.pick")] : []),
          ].join(", ");
          return (
            <button
              type="button"
              key={d.k}
              disabled={i < 0}
              aria-current={d.k === today ? "date" : undefined}
              aria-pressed={sel === d.k}
              aria-label={label}
              className={`wkx-d${d.k === today ? " now" : ""}${sel === d.k ? " on" : ""}${d.k < today ? " past" : ""}`}
              onClick={() => {
                setSel(d.k);
                to(i, true);
              }}
            >
              <small>{formatDateTime(date, { weekday: "short" }).slice(0, 2)}</small>
              <b>{date.getDate()}</b>
              <i className={cooked ? "ok" : shop ? "shop" : d.meals.length ? "meal" : ""}>{cooked ? <I n="check" w="bold" /> : shop ? <I n="basket" /> : null}</i>
            </button>
          );
        })}
      </div>
      <div className="hrc-strip" role="list" aria-label={t("home.plannedAria")} ref={strip} onScroll={onScroll}>
        {cards.map((c, i) => {
          const dayText = c.day ? (c.day === today ? t("date.today") : planDay(c.day, today)) : planDayText(c.m!.p, listDay(c.m!));
          if (!c.m)
            return (
              <button type="button" role="listitem" key={c.day} className="hrc-card hrc-add wkx-add" onClick={() => onPick(c.day!)}>
                <span className="hrc-day">{cap(dayText)}</span>
                <span className="hrc-plus">
                  <I n="plus" w="bold" />
                </span>
                {t("rk.pick")}
              </button>
            );
          const { p, r, state } = c.m;
          const a = art(r ?? { id: p.recipe_key, name: p.recipe_name, mine: false });
          const pic = a.big ?? a.pic;
          // kniha receptov sa načítava neskôr – dovtedy pokojné pozadie, nie náhradná ikona, ktorú by hneď vymenila fotka
          const wait = !r && week.recipes.isPending;
          const cooked = state === "cooked";
          const day = p.planned_on || listDay(c.m) || null;
          const due = !cooked && state !== "left" && !!day && day <= today;
          const sub = state === "todo" ? (r ? recipeTime(r) : "") : t(`wk.st.${state}`);
          const hl = i === freshAt;
          return (
            <div key={hl ? `${p.id}-${fresh!.at}` : p.id} role="listitem" className={`hrc-card has-hit${wait ? " hrc-wait" : pic ? "" : ` bg-${a.bg}`}${hl ? " hhl" : ""}`} style={hl ? ({ "--hd": `${(fresh!.order - 1) * 420}ms` } as React.CSSProperties) : undefined}>
              <button type="button" className="hit" aria-label={cooked ? p.recipe_name : t("rk.paAria", { name: p.recipe_name })} onClick={() => (cooked ? navigate(`/recipes/r/${encodeURIComponent(p.recipe_key)}`) : onPlan(p.leftover_of ?? p.id))} />
              {!wait && (pic ? <i key={pic} className={`hrc-ph pic-${pic}`} aria-hidden="true" /> : <E k={a.e} cls="hrc-em" />)}
              <span className={`hrc-day${due ? " due" : ""}`}>{cap(dayText)}</span>
              {cooked && (
                <span className="wkx-ok">
                  <I n="check" w="bold" />
                </span>
              )}
              <div className="hrc-tx">
                <b>
                  {hl ? <span className="hnew">{t("home.freshTag")}</span> : null}
                  {shortDish(p.recipe_name)}
                </b>
                {sub && <small>{sub}</small>}
                {due && (
                  <Btn
                    cls="hrc-cook"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/recipes/r/${encodeURIComponent(p.recipe_key)}/cook`);
                    }}
                    label={t("home.cook", { name: p.recipe_name })}
                  >
                    <I n="cooking-pot" />
                    {t("rk.paCook")}
                  </Btn>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

const planDay = (k: string, today: string) => {
  const diff = Math.round((new Date(`${k}T12:00:00`).getTime() - new Date(`${today}T12:00:00`).getTime()) / 86_400_000);
  return diff === 1 ? t("date.tomorrow") : diff === -1 ? t("date.yesterday") : formatDateTime(new Date(`${k}T12:00:00`), { weekday: "long" });
};
