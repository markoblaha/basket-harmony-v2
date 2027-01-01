/**
 * Panel akcií naplánovaného receptu (Domov, Recepty → Naplánované, Týždeň).
 *
 * Hlavička: fotka, názov, deň a nákup. Hlavná akcia Variť, potom Otvoriť recept, Otvoriť nákup, Zmeniť deň,
 * Označiť ako uvarené a Odstrániť z plánu. Odstránenie ukáže suroviny receptu v nákupe (nekúpené predvolene
 * označené, spoločné s iným receptom nie, kúpené len na ukážku) – recept aj vybrané suroviny zmizne jednou akciou
 * v databáze (`remove_recipe_plan`), hláška má „Vrátiť“.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useToast } from "@/components/toast";
import { haptic } from "@/components/kit";
import { useHousehold } from "@/features/household/HouseholdProvider";
import { useListTitle } from "@/features/lists/useListTitle";
import { useItems, useLists } from "@/features/lists/api";
import { fmtQty } from "@/features/lists/ListParts";
import { addDays, dayLabel, isoDay } from "@/features/lists/dates";
import { errorMessage } from "@/lib/errors";
import { formatDateTime, t, tn } from "@/i18n";
import { Sheet } from "@/mockup/Sheet";
import { E, I, Toggle } from "@/mockup/ui";
import { Btn } from "@/mockup/kit";
import { useCookRecipe, usePlanRecipes, useRecipePlans, useRecipes, useRemoveListRecipe, useRemovePlan, useSetPlanStatus, type RecipePlan } from "./api";
import { isForRecipe, recipeRemoval, restoreEntry } from "./logic";
import { useEstimator } from "@/features/lists/estimate";
import { useListEntries, useListPlans } from "./useListEntries";
import { art, homeOf, recipeRows, useHave } from "./mk";
import { PlanSheet } from "./sheets";

/** Deň plánu: deň v pláne týždňa, inak deň nákupu, inak „Bez dňa“; minulé dni ako „bolo na pi 21. 11.“. */
export function planDayText(p: RecipePlan, listDay?: string | null) {
  const d = p.planned_on || listDay || null;
  if (!d) return t("rk.noDay");
  if (d < isoDay(new Date())) return t("rk.wasOn", { day: formatDateTime(`${d}T12:00:00`, { weekday: "short", day: "numeric", month: "numeric" }) });
  return dayLabel(d);
}

/** Poradie naplánovaných: najprv s dňom (od najskoršieho), potom bez dňa. */
export function planSortKey(p: RecipePlan, listDay?: string | null) {
  return p.planned_on || listDay || "9999-12-31";
}

export function PlanActions({ planId, onClose }: { planId: string | null; onClose: () => void }) {
  const { household } = useHousehold();
  const navigate = useNavigate();
  const toast = useToast();
  const plans = useRecipePlans(household.id).data ?? [];
  const recipes = useRecipes(household.id);
  const lists = useLists(household.id).data ?? [];
  const listName = useListTitle(household.id);
  const cook = useCookRecipe(household.id);
  const removePlan = useRemovePlan(household.id);
  const removeFromList = useRemoveListRecipe(household.id);
  const setStatus = useSetPlanStatus(household.id);
  const replan = usePlanRecipes(household.id);

  // Počas zatvárania ostane posledný plán (panel pri animácii nezmení obsah).
  const found = planId ? plans.find((p) => p.id === planId) : undefined;
  const last = useRef<RecipePlan | undefined>(undefined);
  if (found) last.current = found;
  const p = found ?? last.current;
  const open = !!planId && !!found && found.status === "PENDING";

  const list = p?.list_id ? lists.find((l) => l.id === p.list_id) : undefined;
  const listPlans = useListPlans(household.id, list?.id);
  const items = useItems(list?.id).data ?? [];
  const r = p ? recipes.find(p.recipe_key) : undefined;
  const a = art(r ?? { id: p?.recipe_key ?? "", name: p?.recipe_name ?? "", mine: false });

  // Suroviny receptu v jeho nákupe: podľa prepojenia s receptami (staršie položky podľa poznámky „… · na <recept>“),
  // rovnako ich zoskupuje zoznam.
  const others = plans.filter((x) => x.status === "PENDING" && x.id !== p?.id && x.recipe_key !== p?.recipe_key);
  const ing = useMemo(
    () =>
      p
        ? items
            .filter((it) => isForRecipe(it, p.recipe_key, p.recipe_name))
            .map((it) => ({ it, bought: it.status !== "OPEN", shared: others.find((o) => isForRecipe(it, o.recipe_key, o.recipe_name))?.recipe_name ?? null }))
        : [],
    [items, p?.recipe_key, p?.recipe_name, others.map((o) => o.recipe_key).join("|")], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const openIng = ing.filter((x) => !x.bought);

  const [mode, setMode] = useState<"menu" | "remove">("menu");
  const [pick, setPick] = useState<Set<string>>(new Set());
  const [moving, setMoving] = useState<{ id: string; key: string } | null>(null);
  useEffect(() => {
    if (!open) return;
    setMode("menu");
  }, [open, planId]);
  // nekúpené suroviny len tohto receptu sú predvolene označené; spoločné s iným receptom nie
  useEffect(() => {
    if (mode === "remove") setPick(new Set(openIng.filter((x) => !x.shared).map((x) => x.it.id)));
  }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const fail = (e: unknown) => toast.show(errorMessage(e), "error");
  const go = (to: string) => {
    onClose();
    navigate(to);
  };

  const markCooked = () => {
    if (!p) return;
    cook.mutate(
      { key: p.recipe_key, name: p.recipe_name, portions: p.portions, seconds: -1 },
      {
        onSuccess: () => {
          haptic([8, 40, 14]);
          toast.show(t("rk.paCookedDone", { name: p.recipe_name }), "success");
          onClose();
        },
        onError: fail,
      },
    );
  };

  const remove = () => {
    if (!p) return;
    const listId = p.list_id;
    const done = (n: number, undo: () => void) => {
      haptic([8, 40, 14]);
      onClose();
      toast.show(n ? t("rk.paRemovedWith", { name: p.recipe_name, items: tn("rk.ingredientsAcc", n) }) : t("rk.paRemoved", { name: p.recipe_name }), "info", { undo });
    };
    // recept bez nákupu: len z plánu
    if (!listId || !list) {
      removePlan.mutate(
        { id: p.id, itemIds: [] },
        { onSuccess: () => done(0, () => setStatus.mutate({ id: p.id, status: "PENDING" }, { onError: fail })), onError: fail },
      );
      return;
    }
    const ids = openIng.filter((x) => pick.has(x.it.id)).map((x) => x.it.id);
    // Riadky spoločné s inými receptami (ostávajú): množstvo len pre zvyšné recepty, nie aj pre odobratý.
    // Neoznačené suroviny len tohto receptu ostanú v zozname tak, ako sú (človek ich chce kúpiť).
    const recount = recipeRemoval(
      openIng.filter((x) => !pick.has(x.it.id)).map((x) => x.it),
      { key: p.recipe_key, name: p.recipe_name },
      listPlans,
      recipes.find,
    );
    // recept aj suroviny jedným krokom v databáze; „Vrátiť“ vráti suroviny, prepočty aj recept do toho istého nákupu
    removeFromList.mutate(
      { listId, key: p.recipe_key, itemIds: ids, updates: recount.updates, dismiss: true },
      {
        onSuccess: (res) =>
          done(res.removed.length, () =>
            replan.mutate(
              {
                listId,
                newList: null,
                items: [...res.removed.map(restoreEntry), ...recount.undo],
                recipes: [{ key: p.recipe_key, name: p.recipe_name, portions: p.portions, day: p.planned_on, meal: p.meal, home: p.home ?? undefined, ...(rest ? { leftover: rest.planned_on } : {}) }],
              },
              { onError: fail },
            ),
          ),
        onError: fail,
      },
    );
  };

  // Navariť dopredu: dvojité množstvo v jeden deň, na ďalší voľný deň (najviac o dva) netreba kupovať ani variť.
  // Ponúka sa, len kým suroviny ešte nie sú kúpené – potom by sa dvojité množstvo nemalo z čoho navariť.
  const est = useEstimator(household.id);
  const { isHome } = useHave();
  const entriesFor = useListEntries(household.id, list && !list.completed_at ? list.id : null);
  const rest = p ? plans.find((x) => x.leftover_of === p.id && x.status === "PENDING") : undefined;
  const cookDay = p?.planned_on ?? list?.planned_for ?? null;
  const after = (n: number) => isoDay(addDays(new Date(`${cookDay}T12:00:00`), n));
  const nextFree = cookDay ? [1, 2].map(after).find((k) => !plans.some((x) => x.status !== "DISMISSED" && x.planned_on === k)) : undefined;
  const canDouble = !!p && !!r && !!cookDay && cookDay >= isoDay(new Date()) && !list?.completed_at && !!(rest ?? nextFree);
  const [busy, setBusy] = useState(false);
  const double = async (on: boolean) => {
    if (!p || !r || busy) return;
    const portions = on ? p.portions * 2 : p.portions / 2;
    setBusy(true);
    try {
      const rows = recipeRows(r, portions, recipes.find, est, isHome);
      const had = new Set((p.home ?? []).map((h) => h.k));
      const items = list ? await entriesFor(rows.filter((x) => !x.home && !had.has(x.key)), [{ recipeId: r.id, portions }]) : [];
      await replan.mutateAsync({
        listId: list?.id ?? null,
        newList: null,
        items,
        recipes: [{ key: p.recipe_key, name: p.recipe_name, portions, day: cookDay, meal: p.meal, home: p.home ?? (list ? homeOf(rows) : undefined), leftover: on ? nextFree! : null }],
      });
      haptic(8);
      onClose();
      toast.show(on ? t("wk.dbl.on", { day: dayLabel(nextFree!) }) : t("wk.dbl.off"), "success");
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const nPick = openIng.filter((x) => pick.has(x.it.id)).length;
  const day = p ? planDayText(p, list?.planned_for) : "";
  const dd = p ? p.planned_on || list?.planned_for : null;
  const overdue = !!dd && dd < isoDay(new Date());

  return (
    <>
      <Sheet open={open} onClose={onClose} label={p ? t("rk.paAria", { name: p.recipe_name }) : ""} cls="pa-sheet">
        {p && (
          <>
            <div className="sh-head pa-head">
              <span className={`th lg${a.pic ? ` pic-${a.pic}` : ` bg-${a.bg}`}`}>{!a.pic && <E k={a.e} s={40} />}</span>
              <div className="grow">
                <h2>{p.recipe_name}</h2>
                <div className="pa-tags">
                  <span className={`pa-tag${overdue ? " warn" : ""}`}>
                    <I n="calendar-blank" />
                    {day}
                  </span>
                  <span className="pa-tag">
                    <I n="basket" />
                    {list ? `${listName(list)}${openIng.length ? ` · ${tn("rk.ingredients", openIng.length)}` : ""}` : t("rk.paNoList")}
                  </span>
                </div>
              </div>
            </div>
            <div className="sh-body">
              {mode === "menu" ? (
                <>
                  {r ? (
                    <Btn cls="pri full" onClick={() => go(`/recipes/r/${encodeURIComponent(p.recipe_key)}/cook`)}>
                      <I n="play" />
                      {t("rk.paCook")}
                    </Btn>
                  ) : (
                    <p className="meta">{t("rk.paGone")}</p>
                  )}
                  {canDouble && (
                    <div className="pa-dbl">
                      <span className="tx">
                        <b>{t("wk.dbl.title")}</b>
                        <small>{rest?.planned_on ? t("wk.dbl.sub", { day: dayLabel(rest.planned_on) }) : t("wk.dbl.sub", { day: dayLabel(nextFree!) })}</small>
                      </span>
                      <Toggle on={!!rest} onChange={(v) => void double(v)} label={t("wk.dbl.title")} />
                    </div>
                  )}
                  <div className="menu pa-menu">
                    {r && (
                      <button type="button" onClick={() => go(`/recipes/r/${encodeURIComponent(p.recipe_key)}`)}>
                        <I n="book-open-text" />
                        {t("rk.paOpen")}
                        <I n="caret-right" w="bold" cls="chev" />
                      </button>
                    )}
                    {list && (
                      <button type="button" onClick={() => go(`/lists/${list.id}`)}>
                        <I n="basket" />
                        {t("rk.paList")}
                        <span className="mv">{listName(list)}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setMoving({ id: p.id, key: p.recipe_key });
                        onClose();
                      }}
                    >
                      <I n="calendar-blank" />
                      {t("rk.paDay")}
                      <span className="mv">{day}</span>
                    </button>
                    <button type="button" onClick={markCooked} disabled={cook.isPending}>
                      <I n="check-circle" />
                      {t("rk.paCooked")}
                    </button>
                    <button type="button" className="dng" onClick={() => setMode("remove")}>
                      <I n="trash" />
                      {t("rk.paRemove")}
                    </button>
                  </div>
                </>
              ) : (
                <div className="confirm pa-confirm">
                  <p className="pa-q">{t("rk.paRemoveQ", { name: p.recipe_name })}</p>
                  {ing.length > 0 && list ? (
                    <>
                      <p className="meta">{t("rk.paIngHint", { name: listName(list) })}</p>
                      {openIng.length > 1 && (
                        <div className="pa-sel">
                          <span>{t("rk.paPicked", { n: nPick, of: openIng.length })}</span>
                          <button type="button" onClick={() => setPick(nPick ? new Set() : new Set(openIng.map((x) => x.it.id)))}>
                            {nPick ? t("rk.paNone") : t("rk.paAll")}
                          </button>
                        </div>
                      )}
                      <div className="pa-ing" role="group" aria-label={t("rk.paIngHint", { name: listName(list) })}>
                        {ing.map(({ it, bought, shared }) => {
                          const on = !bought && pick.has(it.id);
                          return (
                            <button
                              type="button"
                              key={it.id}
                              role="checkbox"
                              aria-checked={on}
                              disabled={bought}
                              className={`pa-it${on ? " on" : ""}${bought ? " bought" : ""}`}
                              onClick={() =>
                                setPick((s) => {
                                  const n = new Set(s);
                                  if (n.has(it.id)) n.delete(it.id);
                                  else n.add(it.id);
                                  return n;
                                })
                              }
                            >
                              <span className="pa-box">{(on || bought) && <I n="check" w="bold" />}</span>
                              <span className="pa-it-t">
                                <b>{it.name}</b>
                                <small>
                                  {[it.quantity && (it.quantity !== 1 || (it.unit && it.unit !== "ks")) ? fmtQty(it.quantity, it.unit) : null, bought ? t("rk.paInCart") : shared ? t("rk.paShared", { name: shared }) : null]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </small>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <p className="meta">{t("rk.paRemoveInfo")}</p>
                  )}
                  <div className="pa-act">
                    <Btn cls="danger full" onClick={remove} disabled={removePlan.isPending || removeFromList.isPending}>
                      <I n="trash" />
                      {nPick ? t("rk.paRemoveWith", { items: tn("rk.ingredientsAcc", nPick) }) : t("rk.paRemoveBtn")}
                    </Btn>
                    <Btn cls="soft full" onClick={() => setMode("menu")}>
                      {t("rk.paBack")}
                    </Btn>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </Sheet>
      <PlanSheet open={!!moving} rid={moving?.key} planId={moving?.id} onClose={() => setMoving(null)} />
    </>
  );
}
