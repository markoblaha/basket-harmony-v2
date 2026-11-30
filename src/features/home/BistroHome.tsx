/**
 * Domov v téme Bistro – rozloženie z náhľadu /dizajn so skutočnými akciami:
 * fotka najbližšieho naplánovaného receptu (Variť / Recept), najbližší nákup s kruhom postupu
 * (Začať nákup spustí nákup), kto práve nakupuje, chýbajúce bločky, ďalšie nákupy, recepty týždňa a výdavky.
 */
import { useMemo, type CSSProperties } from "react";
import { useNavigate } from "react-router";
import { useHousehold } from "@/features/household/HouseholdProvider";
import { useProfiles } from "@/features/household/api";
import { useUserId } from "@/features/auth/AuthProvider";
import { useHubSessions, useListStats, useLists, useStartShopping, type ShoppingList } from "@/features/lists/api";
import { useListEstimate } from "@/features/lists/estimate";
import { listDay } from "@/features/lists/dates";
import { useRecipePlans, useRecipes } from "@/features/recipes/api";
import { art } from "@/features/recipes/mk";
import { planDayText } from "@/features/recipes/PlanActions";
import type { Recipe } from "@/features/recipes/types";
import { useOverview } from "@/features/analytics/api";
import { computePeriod, monthName, thisMonth } from "@/features/analytics/period";
import { category } from "@/lib/categories";
import { errorMessage } from "@/lib/errors";
import { shortName } from "@/lib/shortName";
import { useToast } from "@/components/toast";
import { HelpBtn } from "@/features/help/Help";
import { I, MkHeader } from "@/mockup/ui";
import { eur0, memberColor, relDay, storeKeyOf, StoreTile } from "@/mockup/kit";
import { formatDateTime, formatEuro, t, tn } from "@/i18n";
import "@/features/dizajn/dizajn.css";

const MONTH_MS = 30 * 86_400_000;

/** Kruh postupu (Bistro: Domov a hlavička zoznamu). */
export function Ring({ pct, size = 76 }: { pct: number; size?: number }) {
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className="dz-ring" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} className="trk" />
        <circle cx={size / 2} cy={size / 2} r={r} className="val" style={{ strokeDasharray: c, strokeDashoffset: c * (1 - pct / 100) } as CSSProperties} />
      </svg>
      <b className="dz-serif">
        {pct}
        <small>%</small>
      </b>
    </span>
  );
}

function Avatars({ ids, names }: { ids: string[]; names?: Map<string, string> }) {
  return (
    <span className="dz-avs">
      {ids.slice(0, 3).map((id) => (
        <i key={id} style={{ background: memberColor(id) }}>
          {(names?.get(id) ?? "?").trim().charAt(0).toUpperCase()}
        </i>
      ))}
    </span>
  );
}

const time = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : t("dz.minutes", { n: m }));

export function BistroHome() {
  const { household } = useHousehold();
  const me = useUserId();
  const navigate = useNavigate();
  const toast = useToast();
  const lists = useLists(household.id);
  const stats = useListStats(household.id);
  const sessions = useHubSessions(household.id);
  const plans = useRecipePlans(household.id);
  const recipes = useRecipes(household.id, { defer: true });
  const names = useProfiles().data;
  const period = useMemo(() => computePeriod("month", thisMonth(), "all"), []);
  const ov = useOverview(household.id, period);

  const { open, missing } = useMemo(() => {
    const all = lists.data ?? [];
    const now = Date.now();
    const key = (l: ShoppingList) => (l.planned_for ?? "9999") + (l.planned_time ?? "99");
    return {
      open: all.filter((l) => !l.completed_at).sort((a, b) => key(a).localeCompare(key(b)) || b.created_at.localeCompare(a.created_at)),
      missing: all
        .filter((l) => l.completed_at && l.receipt_state === "LATER" && now - new Date(l.completed_at).getTime() <= MONTH_MS)
        .sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? "")),
    };
  }, [lists.data]);
  const st = (id: string) => stats.data?.get(id);
  const live = (sessions.data ?? []).find((s) => open.some((l) => l.id === s.list_id));
  const liveList = live ? open.find((l) => l.id === live.list_id) : undefined;
  const candidates = open.filter((l) => l.id !== liveList?.id);
  const next = candidates.find((l) => (st(l.id)?.open ?? 0) > 0) ?? candidates[0];
  const others = candidates.filter((l) => l.id !== next?.id).slice(0, 8);

  const pending = (plans.data ?? []).filter((p) => p.status === "PENDING");
  const listDayOf = (id: string | null) => (id ? (lists.data ?? []).find((l) => l.id === id)?.planned_for : null);
  const withPic = (r?: Recipe) => !!r && !!art(r).pic;
  const heroPlan = pending.find((p) => withPic(recipes.find(p.recipe_key)));
  const hero = heroPlan ? recipes.find(heroPlan.recipe_key) : undefined;
  const week = pending
    .filter((p) => p !== heroPlan)
    .map((p) => ({ p, r: recipes.find(p.recipe_key) }))
    .filter((x): x is { p: typeof x.p; r: Recipe } => withPic(x.r))
    .slice(0, 8);

  const first = (names?.get(me) ?? "").trim().split(/\s+/)[0] || "";
  const h = new Date().getHours();
  const greet = t(h < 11 ? "dz.greetMorning" : h < 18 ? "dz.greetDay" : "dz.greetEvening", { name: first });
  const heroArt = hero ? art(hero) : null;

  const spendCats = ov.data ? [...ov.data.categories].filter((c) => c.amount > 0).sort((a, b) => b.amount - a.amount).slice(0, 4) : [];
  const catSum = spendCats.reduce((a, c) => a + c.amount, 0);
  const diff = ov.data && ov.data.prev_total > 0 ? Math.round(((ov.data.total - ov.data.prev_total) / ov.data.prev_total) * 100) : null;

  return (
    <div className="stack">
      <MkHeader title={greet} bodyClass="bistro-home" right={<HelpBtn screen="home" />}>
        <div className="dz dz-app">
          {heroArt?.big && <div className={`dz-amb dz-amb-app pic-${heroArt.big}`} aria-hidden="true" />}
          <p className="dz-lead dz-rise">
            {formatDateTime(new Date(), { weekday: "long", day: "numeric", month: "long" })}
            {next ? ` · ${t("dz.leadShop", { name: next.name })}` : ""}
          </p>

          {live && liveList && (
            <section className="dz-card dz-live dz-rise lv-card lv-pulse">
              <button type="button" className="dz-hit" onClick={() => navigate(`/lists/${liveList.id}`)} aria-label={liveList.name} />
              <span className="dz-pulse" aria-hidden="true" />
              <div className="dz-live-tx">
                <b>{live.shopper_id === me ? t("home.youShop") : t("home.shopperLive", { name: shortName(names?.get(live.shopper_id) ?? "") })}</b>
                <span className="dz-meta">{liveList.name}</span>
              </div>
              <button type="button" className="dz-btn dz-btn-acc dz-btn-sm dz-above" onClick={() => navigate(`/lists/${liveList.id}`)}>
                {live.shopper_id === me ? t("home.continue") : t("home.watch")}
              </button>
            </section>
          )}

          {hero && heroArt?.pic && heroPlan && (
            <section className="dz-hero dz-rise" style={{ animationDelay: "60ms" }}>
              <div className={`dz-hero-ph pic-${heroArt.big ?? heroArt.pic}`} role="img" aria-label={hero.name} />
              <div className="dz-hero-scrim" />
              <button type="button" className="dz-hit" onClick={() => navigate(`/recipes/r/${encodeURIComponent(hero.id)}`)} aria-label={hero.name} />
              <div className="dz-hero-tx">
                <span className="dz-chip-g">{planDayText(heroPlan, listDayOf(heroPlan.list_id))}</span>
                <h2 className="dz-serif">{hero.name}</h2>
                <div className="dz-hero-meta">
                  {hero.minutes ? (
                    <span>
                      <I n="clock" w="regular" />
                      {time(hero.minutes)}
                    </span>
                  ) : null}
                  <span>
                    <I n="users" w="regular" />
                    {tn("rc.portions", heroPlan.portions || hero.portions)}
                  </span>
                </div>
                <div className="dz-hero-act dz-above">
                  <button type="button" className="dz-btn dz-btn-acc" onClick={() => navigate(`/recipes/r/${encodeURIComponent(hero.id)}/cook`)}>
                    <I n="play" w="fill" />
                    {t("dz.cook")}
                  </button>
                  <button type="button" className="dz-btn dz-btn-glass" onClick={() => navigate(`/recipes/r/${encodeURIComponent(hero.id)}`)}>
                    {t("dz.recipe")}
                    <I n="arrow-right" w="bold" />
                  </button>
                </div>
              </div>
            </section>
          )}

          {next && <NextCard list={next} household={household.id} open={st(next.id)?.open ?? 0} bought={st(next.id)?.bought ?? 0} adders={st(next.id)?.adders ?? []} names={names} going={(sessions.data ?? []).some((s) => s.shopper_id === me && s.list_id === next.id)} onError={(e) => toast.show(errorMessage(e), "error")} />}

          {missing.length > 0 && (
            <section className="dz-card dz-todo dz-rise" style={{ animationDelay: "140ms" }}>
              <span className="dz-todo-ic">
                <I n="receipt" w="regular" />
              </span>
              <div className="dz-todo-tx">
                <b>{missing.length === 1 ? t("home.missingTitle") : tn("home.missingMany", missing.length)}</b>
                <span className="dz-meta">{`${missing[0]!.name} · ${relDay(missing[0]!.completed_at!)}`}</span>
              </div>
              <button type="button" className="dz-round" onClick={() => navigate(`/scan?nakup=${missing[0]!.id}`)} aria-label={t("home.qaScan")}>
                <I n="camera" w="fill" />
              </button>
            </section>
          )}

          {others.length > 0 && (
            <section className="dz-sec dz-rise" style={{ animationDelay: "180ms" }}>
              <div className="dz-sec-h">
                <h2 className="dz-serif">{t("dz.lists")}</h2>
                <button type="button" className="dz-link" onClick={() => navigate("/lists")}>
                  {t("dz.all")}
                </button>
              </div>
              <div className="dz-hs">
                {others.map((l) => {
                  const k = storeKeyOf(l.name);
                  const n = st(l.id)?.open ?? 0;
                  const b = st(l.id)?.bought ?? 0;
                  return (
                    <button type="button" key={l.id} className="dz-card dz-lcard" onClick={() => navigate(`/lists/${l.id}`)}>
                      <span className="dz-lcard-top">
                        {k ? <StoreTile k={k} n={l.name} s={36} /> : <span className="dz-glyph"><I n="basket" w="regular" /></span>}
                        <Avatars ids={st(l.id)?.adders ?? []} names={names} />
                      </span>
                      <h4>{l.name}</h4>
                      <span className="dz-meta">{[listDay(l), tn("shop.itemCount", n)].join(" · ")}</span>
                      <span className="dz-thin">
                        <i style={{ width: `${n + b ? Math.round((b / (n + b)) * 100) : 0}%` }} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {week.length > 0 && (
            <section className="dz-sec dz-rise" style={{ animationDelay: "220ms" }}>
              <div className="dz-sec-h">
                <h2 className="dz-serif">{t("dz.week")}</h2>
                <button type="button" className="dz-link" onClick={() => navigate("/recipes?t=plan")}>
                  {t("home.weekPlan")}
                </button>
              </div>
              <div className="dz-hs">
                {week.map(({ p, r }) => (
                  <button type="button" key={p.id} className="dz-rcard" onClick={() => navigate(`/recipes/r/${encodeURIComponent(r.id)}`)}>
                    <span className={`dz-rph pic-${art(r).pic}`} role="img" aria-label={r.name} />
                    <span className="dz-rday">{planDayText(p, listDayOf(p.list_id))}</span>
                    <h4 className="dz-serif">{r.name}</h4>
                    <span className="dz-meta">{r.minutes ? time(r.minutes) : ""}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {ov.data && (
            <section className="dz-card dz-spend dz-rise" style={{ animationDelay: "260ms" }}>
              <button type="button" className="dz-hit" onClick={() => navigate("/analytics")} aria-label={t("nav.analytics")} />
              <div className="dz-over">{t("dz.spend", { month: monthName(new Date().getMonth() + 1) })}</div>
              <div className="dz-serif dz-money">{formatEuro(ov.data.total)}</div>
              {diff !== null ? (
                <span className={`dz-delta ${diff <= 0 ? "ok" : "up"}`}>
                  <I n={diff <= 0 ? "trend-down" : "trend-up"} w="bold" />
                  {t(diff <= 0 ? "dz.spendLess" : "dz.spendMore", { pct: Math.abs(diff) })}
                </span>
              ) : (
                <span className="dz-meta">{t("dz.spendNone")}</span>
              )}
              {catSum > 0 && (
                <>
                  <div className="dz-stack">
                    {spendCats.map((c) => (
                      <i key={c.id} style={{ width: `${(c.amount / catSum) * 100}%`, background: `oklch(0.72 0.11 ${category(c.id).hue})` }} />
                    ))}
                  </div>
                  <ul className="dz-legend">
                    {spendCats.map((c) => (
                      <li key={c.id}>
                        <i style={{ background: `oklch(0.72 0.11 ${category(c.id).hue})` }} />
                        <span>{category(c.id).name}</span>
                        <b>{formatEuro(c.amount)}</b>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          )}
        </div>
      </MkHeader>
      <div className="tab-space" />
    </div>
  );
}

/** Najbližší nákup: kruh postupu, kto pridával, Začať nákup (spustí nákup) / Pokračovať. */
function NextCard({ list, household, open, bought, adders, names, going, onError }: { list: ShoppingList; household: string; open: number; bought: number; adders: string[]; names?: Map<string, string>; going: boolean; onError: (e: unknown) => void }) {
  const navigate = useNavigate();
  const start = useStartShopping(list.id);
  const est = useListEstimate(household, list, open > 0);
  const all = open + bought;
  const pct = all ? Math.round((bought / all) * 100) : 0;
  async function go() {
    if (going || open === 0) return navigate(`/lists/${list.id}`);
    try {
      await start.mutateAsync();
      navigate(`/lists/${list.id}`);
    } catch (e) {
      onError(e);
    }
  }
  return (
    <section className="dz-card dz-next dz-rise" style={{ animationDelay: "100ms" }}>
      <button type="button" className="dz-hit" onClick={() => navigate(`/lists/${list.id}`)} aria-label={t("home.listAria", { name: list.name })} />
      <div className="dz-next-row">
        <Ring pct={pct} />
        <div className="dz-next-tx">
          <div className="dz-over">{t("dz.next")}</div>
          <h3 className="dz-serif">{list.name}</h3>
          <div className="dz-meta">{[listDay(list), tn("shop.itemCount", open), est?.priced ? `~${eur0(est.v)}` : ""].filter(Boolean).join(" · ")}</div>
        </div>
      </div>
      <div className="dz-next-foot">
        <Avatars ids={adders} names={names} />
        <span className="dz-meta">{t("dz.inCart", { done: bought, all })}</span>
      </div>
      {open > 0 && (
        <button type="button" className="dz-btn dz-btn-acc dz-btn-block dz-above" onClick={go} disabled={start.isPending}>
          <I n={going ? "play" : "basket"} w="fill" />
          {going ? t("home.continue") : t("dz.start")}
        </button>
      )}
    </section>
  );
}
