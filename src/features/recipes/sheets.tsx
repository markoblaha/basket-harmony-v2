/**
 * Panely receptov z mockupu (prototyp/src/recipes.jsx): Naplánovať (deň v týždni, voliteľne suroviny
 * do zoznamu) a Pridať suroviny (nový zoznam alebo existujúci, na ktorý deň). Kúpi sa len to,
 * čo pri recepte nie je označené „mám doma“. Zápis cez plan_recipes (pravidlá v databáze).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useIncremental } from "@/components/useIncremental";
import { useNavigate } from "react-router";
import { useToast } from "@/components/toast";
import { useHousehold } from "@/features/household/HouseholdProvider";
import { listRecipeNames, useListTitle } from "@/features/lists/useListTitle";
import { recipeTrip } from "@/features/lists/recipeTrip";
import { useListEntries } from "./useListEntries";
import { useListStats, useLists } from "@/features/lists/api";
import { RecipeMark, tripRecipes } from "@/features/lists/recipeMarks";
import { addDays, dayLabel, isoDay } from "@/features/lists/dates";
import { errorMessage } from "@/lib/errors";
import { formatDateTime, t, tn } from "@/i18n";
import { E, I, Toggle } from "@/mockup/ui";
import { Sheet } from "@/mockup/Sheet";
import { Btn, eur, relDay } from "@/mockup/kit";
import { useFavorites, usePlanRecipes, useRecipePlans, useRecipes, useSetPlanStatus } from "./api";
import { formatAmount, recipeTime } from "./logic";
import { HomeTag, OnceBar, art, clearOnce, fullCost, homeOf, recipeRows, useHave } from "./mk";
import { useEstimator } from "@/features/lists/estimate";
import type { Recipe } from "./types";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const dayName = (k: string) => cap(formatDateTime(new Date(`${k}T00:00`), { weekday: "long" }));

/** Najbližší otvorený zoznam (kam pridávať suroviny pri plánovaní). */
function useTarget(householdId: string) {
  const lists = useLists(householdId).data ?? [];
  return lists.filter((l) => !l.completed_at).sort((a, b) => (a.planned_for ?? "9999").localeCompare(b.planned_for ?? "9999"))[0];
}

/**
 * Naplánovanie receptu na deň. S `planId` určí deň už naplánovanému receptu (napr. „Bez dňa“): suroviny sa
 * nepridávajú znova a ostane rovnaký nákupný zoznam; dá sa ho aj odstrániť z plánu.
 */
export function PlanSheet({ open, onClose, day, rid, planId }: { open: boolean; onClose: () => void; day?: string | null; rid?: string; planId?: string }) {
  const { household } = useHousehold();
  const toast = useToast();
  const recipes = useRecipes(household.id);
  const favs = useFavorites(household.id).data ?? new Set<string>();
  const plans = useRecipePlans(household.id).data ?? [];
  const plan = usePlanRecipes(household.id);
  const setStatus = useSetPlanStatus(household.id);
  const est = useEstimator(household.id);
  const { isHome } = useHave();
  const target = useTarget(household.id);
  const planEntries = useListEntries(household.id, target?.id);
  const listName = useListTitle(household.id);
  const allLists = useLists(household.id).data ?? [];
  const existing = planId ? plans.find((p) => p.id === planId) : undefined;
  const [d, setD] = useState<string | null>(day ?? null);
  const [addIng, setAddIng] = useState(true);
  useEffect(() => {
    if (open) setD(day ?? null);
  }, [open, day]);
  const today = new Date();
  const days = Array.from({ length: 7 }, (_, i) => ({ k: isoDay(addDays(today, i)), i }));
  const onDay = (k: string) => plans.find((p) => p.status === "PENDING" && p.planned_on === k);
  const cur = d ? onDay(d) : undefined;
  const r0 = rid ? recipes.find(rid) : undefined;
  const fail = (e: unknown) => toast.show(errorMessage(e), "error");

  const reschedule = () => {
    if (!d || !existing) return;
    // ten istý recept na nový deň: plan_recipes nahradí čakajúci plán; bez surovín, s pôvodným zoznamom (ak ešte existuje)
    const keep = existing.list_id && allLists.some((l) => l.id === existing.list_id) ? existing.list_id : null;
    plan.mutate(
      { listId: keep, newList: null, items: [], recipes: [{ key: existing.recipe_key, name: existing.recipe_name, portions: existing.portions, day: d }] },
      {
        onSuccess: () => {
          toast.show(t("rk.planned", { name: existing.recipe_name, day: dayLabel(d) }), "success");
          onClose();
        },
        onError: fail,
      },
    );
  };
  const dismiss = () => {
    if (!existing) return;
    setStatus.mutate(
      { id: existing.id, status: "DISMISSED" },
      {
        onSuccess: () => {
          toast.show(t("rk.unplanned"), "info", { undo: () => setStatus.mutate({ id: existing.id, status: "PENDING" }, { onError: fail }) });
          onClose();
        },
        onError: fail,
      },
    );
  };

  const go = async (r: Recipe) => {
    if (!d) return;
    const all = addIng && target ? recipeRows(r, r.portions, recipes.find, est, isHome) : [];
    const rows = all.filter((x) => !x.home);
    const home = homeOf(all);
    let items: Awaited<ReturnType<typeof planEntries>> = [];
    try {
      items = rows.length ? await planEntries(rows, [{ recipeId: r.id, portions: r.portions }]) : [];
    } catch (e) {
      return fail(e);
    }
    plan.mutate(
      { listId: rows.length && target ? target.id : null, newList: null, items, recipes: [{ key: r.id, name: r.name, portions: r.portions, day: d, ...(rows.length ? { home } : {}) }] },
      {
        onSuccess: () => {
          if (rows.length) clearOnce([r.id]);
          toast.show(t("rk.planned", { name: r.name, day: dayLabel(d) }) + (rows.length ? ` · ${t("rk.plannedIng")}` : ""), "success");
          onClose();
        },
        onError: fail,
      },
    );
  };
  // Zoznam na výber len pre otvorené okno (inak by sa celá kniha triedila pri každom vykreslení stránky)
  // a počas zatvárania ostane posledný, aby okno pri animácii nezmenilo výšku. Vykresľuje sa postupne.
  const lastList = useRef<Recipe[]>([]);
  const list = useMemo(() => {
    if (open && !r0 && !existing) lastList.current = [...recipes.all].sort((a, b) => Number(favs.has(b.id)) - Number(favs.has(a.id)));
    return lastList.current;
  }, [open, r0, existing, recipes.all, favs]);
  const more = useIncremental(list, `plan/${day ?? ""}`, 40);

  return (
    <Sheet open={open} onClose={onClose} label={t("rk.planTitle")}>
      <div className="sh-head">
        <h2>{existing ? t("rk.whenQ", { name: existing.recipe_name }) : r0 ? t("rk.whenQ", { name: r0.name }) : d ? t("rk.dayQ", { day: dayName(d) }) : t("rk.planTitle")}</h2>
      </div>
      <div className="sh-body">
        {(rid || existing || !day) && (
          <div className="chips wrap">
            {days.map((x) => (
              <button type="button" key={x.k} className={`chip plain${d === x.k ? " on" : ""}`} onClick={() => setD(x.k)}>
                {x.i === 0 ? t("rk.today") : x.i === 1 ? cap(t("date.tomorrow")) : dayName(x.k)}
                {onDay(x.k) ? " •" : ""}
              </button>
            ))}
          </div>
        )}
        {target && !existing && (
          <div className="tgrow">
            <span>{t("rk.addIngTo", { name: listName(target) })}</span>
            <Toggle on={addIng} onChange={setAddIng} label={t("rk.addIngAria")} />
          </div>
        )}
        {cur && !rid && (
          <div className="curp">
            <span>
              {t("rk.plannedNow")} <b>{cur.recipe_name}</b>
            </span>
            <button
              type="button"
              className="lnk dng"
              onClick={() =>
                setStatus.mutate(
                  { id: cur.id, status: "DISMISSED" },
                  {
                    onSuccess: () => {
                      toast.show(t("rk.unplanned"), "info", { undo: () => setStatus.mutate({ id: cur.id, status: "PENDING" }, { onError: fail }) });
                      onClose();
                    },
                    onError: fail,
                  },
                )
              }
            >
              {t("rk.remove")}
            </button>
          </div>
        )}
        {existing ? (
          <>
            {d && onDay(d) && onDay(d)!.id !== existing.id && <p className="meta sm">{t("rk.dayTaken", { name: onDay(d)!.recipe_name })}</p>}
            <Btn cls="pri full" disabled={!d || plan.isPending} onClick={reschedule}>
              {d ? t("rk.planOn", { day: dayLabel(d) }) : t("rk.pickDay")}
            </Btn>
            <button type="button" className="lnk dng" onClick={dismiss} disabled={setStatus.isPending}>
              {t("rk.removeFromPlan")}
            </button>
          </>
        ) : r0 ? (
          <Btn cls="pri full" disabled={!d || plan.isPending} onClick={() => go(r0)}>
            {d ? t("rk.planOn", { day: dayLabel(d) }) : t("rk.planBtn")}
          </Btn>
        ) : (
          <div className="plist">
            {more.shown.map((r) => {
              const a = art(r);
              return (
                <button type="button" key={r.id} className="row tap" onClick={() => go(r)} disabled={!d || plan.isPending}>
                  <span className={`th${a.pic ? ` pic-${a.pic}` : ` bg-${a.bg}`}`}>{!a.pic && <E k={a.e} />}</span>
                  <div className="tx">
                    <b>{r.name}</b>
                    <span className="sub">
                      {[recipeTime(r), favs.has(r.id) ? t("rk.favShort") : ""].filter(Boolean).join(" · ")}
                    </span>
                  </div>
                  <I n="plus" w="bold" cls="chev" />
                </button>
              );
            })}
            {more.sentinel}
          </div>
        )}
      </div>
    </Sheet>
  );
}


/** Názov jedla bez zátvorky („Palacinky (základný recept)“ → „Palacinky“) – do úzkeho riadku výberu zoznamu. */
const plainDish = (n: string) => n.replace(/\s*\([^)]*\)/g, "").trim() || n;

/** Pridanie surovín receptu do zoznamu (nový – predvolene s názvom receptu – alebo existujúci) a voliteľne deň v pláne. */
/**
 * ings: celé suroviny so zaškrtnutím „mám doma“ ako v detaile receptu (bod 1, odporúčanie 1A – len z ochutnávača,
 * kde detail receptu človek nevidel; z detailu receptu ostáva dnešné okno s bublinami, pokyn majiteľa k bodu 6).
 */
export function AddRecipeSheet({ open, onClose, r, portions, ings = false }: { open: boolean; onClose: () => void; r: Recipe; portions: number; ings?: boolean }) {
  const { household } = useHousehold();
  const toast = useToast();
  const navigate = useNavigate();
  const recipes = useRecipes(household.id);
  const lists = (useLists(household.id).data ?? []).filter((l) => !l.completed_at);
  const listName = useListTitle(household.id);
  const plans = useRecipePlans(household.id).data ?? [];
  const plan = usePlanRecipes(household.id);
  const est = useEstimator(household.id);
  const { isHome, toggle, reset } = useHave();
  const [lid, setLid] = useState<string | null>(null);
  const entriesFor = useListEntries(household.id, lid);
  // nový zoznam sa predvolene volá ako recept (dá sa prepísať)
  const [name, setName] = useState(r.name || t("rk.recipeList"));
  useEffect(() => {
    if (open) setName(r.name || t("rk.recipeList"));
  }, [open, r.name]);
  const [day, setDay] = useState<string | null>(null);
  const L = lists.find((l) => l.id === lid);
  const stats = useListStats(household.id);
  const allRows = recipeRows(r, portions, recipes.find, est, isHome);
  const cand = allRows.filter((x) => !x.home);
  // Čo sa nekúpi, lebo to máte doma – tu sa to dá ešte prepnúť (napr. múku máte v Čo mám doma, ale práve došla).
  const homeRows = allRows.filter((x) => x.home || x.pantry);
  const total = fullCost(cand);
  const title = name.trim() || r.name || t("rk.recipeList");
  const a = art(r);
  const today = new Date();

  const add = async () => {
    let items: Awaited<ReturnType<typeof entriesFor>>;
    try {
      items = await entriesFor(cand, [{ recipeId: r.id, portions }]);
    } catch (e) {
      return toast.show(errorMessage(e), "error");
    }
    plan.mutate(
      {
        listId: L?.id ?? null,
        newList: L ? null : { name: title, planned_for: day ?? isoDay(addDays(today, 1)), note: r.name },
        items,
        recipes: [{ key: r.id, name: r.name, portions, day, home: homeOf(allRows) }],
      },
      {
        onSuccess: (res) => {
          onClose();
          clearOnce([r.id]);
          // späť na Domov: nákup aj naplánovaný recept sa tam rozsvietia
          navigate("/", { state: { fresh: { list: res.list_id, recipe: r.id } } });
          // Čo už v zozname bolo (recept pridaný znova), databáza druhýkrát nepridá.
          const added = res.items + res.requests + (res.merged ?? 0);
          toast.show(
            !L
              ? t("rk.newListMade", { name: title, items: tn("rk.ingredients", added) })
              : !added
                ? t("rk.allInList", { name: listName(L) })
                : t(res.skipped || items.length < cand.length ? "rk.addedToSome" : "rk.addedTo", { items: tn("rk.ingredients", added), name: listName(L) }),
            "success",
          );
        },
        onError: (e) => toast.show(errorMessage(e), "error"),
      },
    );
  };
  const dayOpts: (number | null)[] = [null, 0, 1, 2];
  return (
    <Sheet open={open} onClose={onClose} label={t("rk.addIngTitle")} cls="nl">
      <div className="sh-head">
        <span className="th lg">
          <E k={a.e} s={40} />
        </span>
        <div className="grow">
          <h2>{r.name}</h2>
          <div className="meta">{total > 0 ? t("rk.toBuy", { items: tn("rk.ingredients", cand.length), price: eur(total) }) : t("rk.toBuyNoPrice", { items: tn("rk.ingredients", cand.length) })}</div>
        </div>
      </div>
      <div className="sh-body">
        <div>
          <span className="k">{t("rk.whereAdd")}</span>
          {/* Zoznamy po riadkoch s fotkami a názvami receptov, ktoré už v nich sú (pokyn majiteľa 15. 12.: dva
              „Nákupy na recepty“ sa inak nedali rozlíšiť). Jeden riadok na zoznam, aby sa okno zmestilo na obrazovku. */}
          <div className="lpick" role="radiogroup" aria-label={t("rk.whereAdd")}>
            {/* Predvolený je nový zoznam s názvom receptu – zvýraznený (pokyn majiteľa 16. 12.); názov sa dá zmeniť nižšie */}
            <button type="button" role="radio" aria-checked={lid === null} className={`lp-o lp-def${lid === null ? " on" : ""}`} onClick={() => setLid(null)}>
              <span className="lp-th lp-new">
                <I n="plus" w="bold" />
              </span>
              <span className="lp-t">
                <span className="lp-k">
                  <b>{t("rk.newList")}</b>
                  {lid === null && <em className="lp-badge">{t("rk.defaultBadge")}</em>}
                </span>
                <small className="lp-nm">{title}</small>
                {lid === null && <small className="lp-hint">{t("rk.renameBelow")}</small>}
              </span>
              <I n="check-circle" cls="lp-ck" />
            </button>
            {lists.map((l) => {
              const names = listRecipeNames(l.id, plans);
              const trip = recipeTrip(l.name, names);
              const marks = tripRecipes([], names);
              const pics = names.slice(0, 3).map((n) => {
                const p = plans.find((x) => x.list_id === l.id && x.recipe_name === n);
                const rr = p ? recipes.find(p.recipe_key) : undefined;
                return { n, a: rr ? art(rr) : null };
              });
              const nItems = stats.data?.get(l.id)?.open ?? null;
              const meta = [nItems != null ? tn("li.items", nItems) : null, l.planned_for ? relDay(l.planned_for) : null].filter(Boolean).join(" · ");
              return (
                <button
                  type="button"
                  role="radio"
                  aria-checked={lid === l.id}
                  key={l.id}
                  className={`lp-o lp-card${lid === l.id ? " on" : ""}`}
                  onClick={() => setLid(l.id)}
                  aria-label={[listName(l), trip.recipes.join(", "), meta].filter(Boolean).join(" · ")}
                >
                  {pics.length ? (
                    <span className={`lp-ph n${pics.length}`} aria-hidden="true">
                      {pics.map(({ n, a }) => (
                        <i key={n} className={a?.pic ? `pic-${a.pic}` : `bg-${a?.bg ?? "peach"}`}>{!a?.pic && <E k={a?.e ?? "pot"} s={16} />}</i>
                      ))}
                    </span>
                  ) : (
                    <span className="lp-th">
                      <I n="basket" />
                    </span>
                  )}
                  {/* karta zoznamu (návrh 6B): názov, pod ním jeho recepty s tlmenými krúžkami, počet položiek a deň */}
                  <span className="lp-t">
                    <b>{listName(l)}</b>
                    {marks.map((m) => (
                      <span key={m.name} className="lp-r">
                        <RecipeMark r={m} />
                        <span>{plainDish(m.name)}</span>
                      </span>
                    ))}
                    {lid === l.id && <span className="lp-r lp-plus">+ {plainDish(r.name)}</span>}
                    {meta && <small>{meta}</small>}
                  </span>
                  <I n="check-circle" cls="lp-ck" />
                </button>
              );
            })}
          </div>
        </div>
        {lid === null && (
          <label className="fl">
            <span>{t("rk.listName")}</span>
            <input
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
              onFocus={(e) => e.target.select()}
              onKeyDown={(e) => e.key === "Enter" && cand.length && add()}
              enterKeyHint="done"
            />
          </label>
        )}
        <div>
          <span className="k">{t("rk.whichDay")}</span>
          <div className="days">
            {dayOpts.map((i) => {
              const k = i == null ? null : isoDay(addDays(today, i));
              return (
                <button type="button" key={String(i)} className={`chip plain${day === k ? " on" : ""}`} onClick={() => setDay(k)}>
                  {i == null ? t("rk.noDay") : i === 0 ? t("rk.today") : i === 1 ? cap(t("date.tomorrow")) : cap(t("nl.dayAfter"))}
                </button>
              );
            })}
          </div>
        </div>
        {ings ? (
          <div className="ar-ing">
            <span className="k">{t("rk.ingPick")}</span>
            <OnceBar rows={allRows} onReset={() => reset(r.id)} />
            <div className="ings">
              {allRows.map((x) => (
                <div key={x.key} className={`ing${x.home ? " home" : ""}${x.pantry && !x.home ? " nohome" : ""}`} onClick={() => toggle(r.id, x)} role="button" tabIndex={0} aria-pressed={x.home}>
                  <span className="th">
                    <E k={est.emoji(x.name, x.cat)} />
                  </span>
                  <div className="tx">
                    <b>{x.name}</b>
                    <span className="sub">
                      {formatAmount(x.qty, x.unit)}
                      {x.home || x.pantry ? <HomeTag x={x} /> : x.cost ? ` · ~${eur(x.cost)}` : ""}
                    </span>
                  </div>
                  <span className={`cbx${x.home ? " on" : ""}`} aria-hidden="true">
                    <I n="check" w="bold" />
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : homeRows.length > 0 ? (
          <div className="homepick">
            <span className="k">{t("rk.homeQ")}</span>
            <div className="hrow">
              {homeRows.map((x) => (
                <button type="button" key={x.key} className={`hchip${x.home ? " on" : " buy"}`} aria-pressed={x.home} onClick={() => toggle(r.id, x)}>
                  <I n={x.home ? "house" : "basket"} />
                  {x.plan.name}
                  {x.home !== x.pantry && <small>{t(x.home ? "rk.onlyNow" : "rk.buyIt")}</small>}
                </button>
              ))}
            </div>
            <p className="meta sm">{t("rk.homeQHelp")}</p>
          </div>
        ) : (
          <p className="meta">{t("rk.buyNote")}</p>
        )}
      </div>
      <div className="sh-foot">
        {cand.length ? (
          <Btn cls="pri full" onClick={add} disabled={plan.isPending}>
            {L ? t("rk.addToBtn", { name: listName(L) }) : t("rk.createBtn", { name: title })}
          </Btn>
        ) : (
          <Btn cls="soft full" onClick={onClose}>
            {t("rk.allHome2")}
          </Btn>
        )}
      </div>
    </Sheet>
  );
}

/**
 * Rýchly prehľad surovín (Ochutnávač – ťuk na „Doma máš X z Y“): čo treba kúpiť (množstvo na nákup a odhad ceny)
 * a čo máš doma. Len na nahliadnutie; „Pridať do nákupu“ otvorí bežný panel, „Upraviť v recepte“ celý recept.
 */
export function HaveSheet({ open, onClose, r, onBuy, onOpen }: { open: boolean; onClose: () => void; r: Recipe; onBuy: () => void; onOpen: () => void }) {
  const { household } = useHousehold();
  const recipes = useRecipes(household.id);
  const est = useEstimator(household.id);
  const { isHome } = useHave();
  const rows = recipeRows(r, r.portions, recipes.find, est, isHome);
  const buy = rows.filter((x) => !x.home);
  const home = rows.filter((x) => x.home);
  // Súčet len keď poznáme cenu všetkého, inak by „~2 €“ za 8 vecí klamal.
  const cost = fullCost(buy);
  const pct = rows.length ? Math.round((home.length / rows.length) * 100) : 0;
  return (
    <Sheet open={open} onClose={onClose} label={t("hv.title")} cls="hvsh">
      <div className="sh-head">
        <div className="grow">
          <h2>{r.name}</h2>
          <p className="meta">{tn("rk.portions", r.portions)}</p>
        </div>
      </div>
      <div className="sh-body">
        <div className="hv-sum" role="img" aria-label={t("tst.have", { have: home.length, all: rows.length })}>
          <div className="hv-bar">
            <i style={{ width: `${pct}%` }} />
          </div>
          <div className="hv-nums">
            <span>
              <b>{home.length}</b> / {rows.length} {t("hv.atHome")}
            </span>
            {buy.length > 0 ? (
              <span>
                {t("hv.toBuy", { n: buy.length })}
                {cost > 0 ? ` · ~${eur(cost)}` : ""}
              </span>
            ) : (
              <span className="ok">{t("hv.allHome")}</span>
            )}
          </div>
        </div>
        {buy.length > 0 && (
          <section className="hv-sec">
            <div className="bgh">{t("hv.buy")}</div>
            <ul className={`hv-tab${buy.some((x) => x.cost > 0) ? "" : " np"}`}>
              {buy.map((x) => (
                <li key={x.key}>
                  <E k={est.emoji(x.name, x.cat)} />
                  <b>{x.plan.name}</b>
                  <span className="hv-q">{[x.plan.buyLabel, x.pantry ? t("rk.noHome") : ""].filter(Boolean).join(" · ")}</span>
                  <span className="hv-price">{x.cost > 0 ? `~${eur(x.cost)}` : ""}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {home.length > 0 && (
          <section className="hv-sec">
            <div className="bgh">{t("hv.home")}</div>
            <div className="hv-chips">
              {home.map((x) => (
                <span key={x.key}>
                  <E k={est.emoji(x.name, x.cat)} />
                  {x.name}
                  <I n="check" w="bold" />
                </span>
              ))}
            </div>
          </section>
        )}
        <button type="button" className="hv-edit" onClick={onOpen}>
          {t("hv.edit")}
          <I n="caret-right" w="bold" />
        </button>
      </div>
      <div className="sh-foot">
        <div className="sh-act">
          <Btn cls="soft" onClick={onClose}>
            {t("hv.back")}
          </Btn>
          {buy.length > 0 && (
            <Btn cls="pri" onClick={onBuy}>
              <I n="basket" />
              {t("hv.add")}
            </Btn>
          )}
        </div>
      </div>
    </Sheet>
  );
}
