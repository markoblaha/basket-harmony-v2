/**
 * Zdravý košík (31. 12. 2026): kde na stupnici sú nákupy domácnosti za posledné 4 týždne, čo tomu pomôže tento týždeň,
 * z čoho sa skóre skladá, čo sa varilo a odznaky. Výpočet: score.ts, skupiny potravín: groups.ts. Štýly: health.css.
 */
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { ErrorState, Skeleton } from "@/components/ui";
import { readErrorMessage } from "@/features/receipts/format";
import { useHousehold } from "@/features/household/HouseholdProvider";
import { addDays, isoDay } from "@/features/lists/dates";
import { ofWord } from "@/features/lists/totals";
import { useRecipes } from "@/features/recipes/api";
import { RCard } from "@/features/recipes/mk";
import { formatDateTime, formatNumber, t } from "@/i18n";
import { BackBtn, E, I, useScrolled } from "@/mockup/ui";
import { useHealth } from "./api";
import { BADGE_EM, PART_EM, Scale, challengeState, countFoods, levelName } from "./parts";
import { cookedMix, recipesFor } from "./recipes";
import { MIN_FOODS, PARTS, WINDOW_DAYS, weekStart, type Food, type PartId } from "./score";

const pct = (v: number) => formatNumber(Math.round(v * 100));

export function HealthPage() {
  const { household } = useHousehold();
  const navigate = useNavigate();
  const scrolled = useScrolled();
  const q = useHealth(household.id);
  const recipes = useRecipes(household.id);
  const [openPart, setOpenPart] = useState<PartId | null>(null);
  const [how, setHow] = useState(false);
  const [allBadges, setAllBadges] = useState(false);
  const [week, setWeek] = useState<number | null>(null);
  const s = q.state;
  const from = isoDay(addDays(new Date(), 1 - WINDOW_DAYS));

  // Čo presne sa započítalo – aby sa dalo overiť, že appka zaradila potraviny správne.
  const foods = useMemo(() => (s ? s.trips.filter((x) => x.d >= from).flatMap((x) => x.foods) : []), [s, from]);
  const names = (g: Food["g"]) => {
    const n = new Map<string, number>();
    for (const f of foods) if (f.g === g) n.set(f.name, (n.get(f.name) ?? 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1]).map(([name, k]) => (k > 1 ? `${name} ${k}×` : name)).join(", ");
  };
  const c = s?.challenge ?? null;
  const picks = useMemo(() => (c && !recipes.isPending ? recipesFor(c.id, recipes.catalog, weekStart(q.today)) : []), [c, recipes.catalog, recipes.isPending, q.today]);
  const mix = useMemo(() => (s ? cookedMix(s.cooked.filter((x) => x.d >= from).map((x) => x.key), recipes.find) : null), [s, from, recipes.find]);
  const diff = s?.now && s.before != null ? s.now.total - s.before : null;
  // Hore dva odznaky, ku ktorým chýba najmenej (motivujú), potom získané; ostatné po ťuknutí.
  const badges = useMemo(() => {
    if (!s) return [];
    const next = s.badges.filter((b) => !b.got).sort((a, b) => b.n / b.goal - a.n / a.goal);
    return [...next.slice(0, 2), ...s.badges.filter((b) => b.got), ...next.slice(2)];
  }, [s]);
  const got = s?.badges.filter((b) => b.got).length ?? 0;

  return (
    <>
      <div className="bhm bhm-top">
        <div className={`sc${scrolled ? " scrolled" : ""}`}>
          <header className="nb">
            <BackBtn fallback={t("nav.home")} />
            <span className="nbt">{t("hl.title")}</span>
            <span className="ibs" />
          </header>
        </div>
      </div>
      <div className="bhm bhm-list">
        <div className="body hl">
          <div className="lhead">
            <div className="grow">
              <h1 className="lt">{t("hl.title")}</h1>
              <div className="meta">{t("hl.sub")}</div>
            </div>
          </div>
          {q.isPending ? (
            <Skeleton kind="detail" rows={4} />
          ) : q.isError || !s ? (
            <ErrorState error={readErrorMessage(q.error)} onRetry={() => q.refetch()} />
          ) : (
            <>
              {/* ------------------------------------------------ kde na stupnici som */}
              {s.now ? (
                <section className="card gl-hero hl-card hl-top" aria-label={t("hl.scoreAria")}>
                  <div className="hl-num">
                    <b>{s.now.total}</b>
                    <span>
                      <strong>{levelName(s.now.total)}</strong>
                      <small>{diff == null ? t("hl.noTrend") : diff >= 2 ? t("hl.up", { n: diff }) : diff <= -2 ? t("hl.down", { n: -diff }) : t("hl.same")}</small>
                    </span>
                  </div>
                  <Scale total={s.now.total} before={s.before} />
                  <div className="hl-ends" aria-hidden="true">
                    <span>0</span>
                    {s.before != null && Math.abs(s.before - s.now.total) >= 2 && <span className="hl-was">{t("hl.was")}</span>}
                    <span>100</span>
                  </div>
                  <div className="hl-hist" role="group" aria-label={t("hl.histAria")}>
                    {s.hist.map((h, i) => (
                      <button
                        type="button"
                        key={h.d}
                        className={`${(week ?? s.hist.length - 1) === i ? "on" : ""}${h.total == null ? " none" : ""}`}
                        aria-label={h.total == null ? t("hl.histNone", { day: formatDateTime(`${h.d}T12:00:00`, { day: "numeric", month: "numeric" }) }) : t("hl.histOne", { day: formatDateTime(`${h.d}T12:00:00`, { day: "numeric", month: "numeric" }), n: h.total })}
                        onClick={() => setWeek(i)}
                      >
                        <i style={{ height: `${Math.max(4, ((h.total ?? 0) / 100) * 48)}px` }} />
                      </button>
                    ))}
                  </div>
                  <p className="meta sm hl-cap" aria-live="polite">
                    {week == null
                      ? t("hl.histCap")
                      : s.hist[week]!.total == null
                        ? t("hl.histNone", { day: formatDateTime(`${s.hist[week]!.d}T12:00:00`, { day: "numeric", month: "numeric" }) })
                        : t("hl.histOne", { day: formatDateTime(`${s.hist[week]!.d}T12:00:00`, { day: "numeric", month: "numeric" }), n: s.hist[week]!.total! })}
                  </p>
                </section>
              ) : (
                <section className="card gl-hero hl-card hl-top" aria-label={t("hl.scoreAria")}>
                  <div className="t1">{t("hl.collecting")}</div>
                  <p className="meta">{t("hl.collectingSub", { n: foods.length, min: MIN_FOODS })}</p>
                  <span className="hl-bar big" aria-hidden="true">
                    <i style={{ transform: `scaleX(${Math.min(1, foods.length / MIN_FOODS)})` }} />
                  </span>
                </section>
              )}

              {/* ------------------------------------------------ výzva týždňa a recepty k nej */}
              {c && (
                <section className="card hl-card" aria-label={t("hl.chTitle")}>
                  <div className="hl-row">
                    <E k={PART_EM[c.id]} s={42} />
                    <div className="grow">
                      <div className="k">{t("hl.chTitle")}</div>
                      <div className="t1">{t(`hl.ch.${c.id}`)}</div>
                      <div className={`meta${c.ok && !c.less ? " ok" : ""}`}>{challengeState(c)}</div>
                    </div>
                  </div>
                  {!c.less && (
                    <span className="hl-dots" aria-hidden="true">
                      {Array.from({ length: c.goal }, (_, i) => (
                        <i key={i} className={i < c.done ? "on" : ""} />
                      ))}
                    </span>
                  )}
                  <p className="meta">{t(`hl.chWhy.${c.id}`)}</p>
                </section>
              )}
              {picks.length > 0 && (
                <>
                  <div className="h2">{t("hl.recipes")}</div>
                  <div className="rrow">
                    {picks.map((r) => (
                      <RCard key={r.id} r={r} wide onOpen={() => navigate(`/recipes/r/${encodeURIComponent(r.id)}`, { state: { ids: picks.map((x) => x.id) } })} />
                    ))}
                  </div>
                </>
              )}

              {/* ------------------------------------------------ z čoho sa skóre skladá */}
              {s.now && (
                <>
                  <div className="h2">{t("hl.partsTitle")}</div>
                  <div className="lst hl-parts">
                    {s.now.parts.map((p) => {
                      const def = PARTS.find((x) => x.id === p.id)!;
                      const on = openPart === p.id;
                      const list = on ? names(p.id) : "";
                      return (
                        <div key={p.id} className="hl-part">
                          <button type="button" className="row tap" aria-expanded={on} onClick={() => setOpenPart(on ? null : p.id)}>
                            <E k={PART_EM[p.id]} s={34} />
                            <div className="tx">
                              <b>{t(`hl.p.${p.id}`)}</b>
                              <span className="hl-bar" aria-hidden="true">
                                <i style={{ transform: `scaleX(${p.pts / p.max})` }} />
                              </span>
                              <span className="sub">{t(def.zero === undefined ? "hl.shareMore" : "hl.shareLess", { n: pct(p.share), goal: pct(def.full) })}</span>
                            </div>
                            <span className="hl-pts">
                              <b>{Math.round(p.pts)}</b>
                              <small>/{p.max}</small>
                            </span>
                          </button>
                          {on && <p className="hl-list">{list ? t("hl.counted", { items: list }) : t("hl.countedNone")}</p>}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {/* ------------------------------------------------ varenie */}
              {mix && mix.all > 0 && (
                <>
                  <div className="h2">{t("hl.cookTitle")}</div>
                  <div className="card hl-card hl-cook">
                    {([["cooking", mix.all, t("hl.cookAll")], ["broccoli", mix.veg, t("hl.cookVeg")], ["beans", mix.whole, t("hl.cookWhole")], ["fish", mix.fish, t("hl.cookFish")]] as const).map(([e, n, l]) => (
                      <div key={e}>
                        <E k={e} s={30} />
                        <b>{n}</b>
                        <small>{l}</small>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* ------------------------------------------------ odznaky */}
              <div className="h2">
                {t("hl.badges")}
                <span className="hl-cnt">{t("hl.chOf", { n: got, goal: s.badges.length, of: ofWord(s.badges.length) })}</span>
              </div>
              <ul className="hl-badges">
                {(allBadges ? badges : badges.slice(0, 4)).map((b) => (
                  <li key={b.id} className={b.got ? "got" : ""}>
                    <E k={BADGE_EM[b.id]} s={40} />
                    <b>{t(`hl.b.${b.id}`)}</b>
                    <small>{t(`hl.b.${b.id}.sub`)}</small>
                    {b.got ? (
                      <span className="hl-ok">
                        <I n="check-circle" />
                        {t("hl.gotIt")}
                      </span>
                    ) : (
                      <>
                        <span className="hl-bar" aria-hidden="true">
                          <i style={{ transform: `scaleX(${b.n / b.goal})` }} />
                        </span>
                        <span className="hl-left">{t("hl.chOf", { n: b.n, goal: b.goal, of: ofWord(b.goal) })}</span>
                      </>
                    )}
                  </li>
                ))}
              </ul>
              <button type="button" className="lnk c hl-all" aria-expanded={allBadges} onClick={() => setAllBadges(!allBadges)}>
                {allBadges ? t("hl.badgesLess") : t("hl.badgesAll")}
              </button>

              {/* ------------------------------------------------ ako sa to počíta */}
              <div className="lst">
                <button type="button" className="row tap" aria-expanded={how} onClick={() => setHow(!how)}>
                  <div className="tx">
                    <b>{t("hl.how")}</b>
                    {!how && <span className="sub">{t("hl.howSub")}</span>}
                  </div>
                  <I n={how ? "caret-up" : "caret-down"} w="bold" cls="chev" />
                </button>
                {how && (
                  <div className="hl-how">
                    <p>{t("hl.how1", { foods: countFoods(foods.length) })}</p>
                    <p>{t("hl.how2")}</p>
                    <p>{t("hl.how3")}</p>
                    <p>{t("hl.how4")}</p>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
