/**
 * Recept v zozname (hlavička receptu → ⋯): otvoriť recept alebo ho odstrániť zo zoznamu aj s jeho surovinami.
 * Pred odstránením okno presne ukáže, čo zmizne, čo ostane pre iné recepty (s menším množstvom) a čo je už
 * v košíku. Všetko sa udeje jedným krokom v databáze (remove_list_recipe); hláška má „Vrátiť“.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useToast } from "@/components/toast";
import { haptic } from "@/components/kit";
import { errorMessage } from "@/lib/errors";
import { formatDateTime, t, tn } from "@/i18n";
import { Sheet } from "@/mockup/Sheet";
import { E, I } from "@/mockup/ui";
import { Btn } from "@/mockup/kit";
import { art } from "@/features/recipes/mk";
import { usePlanRecipes, useRecipes, useRemoveListRecipe } from "@/features/recipes/api";
import { isForRecipe, recipeRemoval, restoreEntry } from "@/features/recipes/logic";
import { useListPlans } from "@/features/recipes/useListEntries";
import { fmtQty } from "./ListParts";
import { recipeAmount } from "./amounts";
import { splitDish } from "@/lib/dishName";
import type { Item } from "./api";
import type { RecipeSection } from "./recipeSections";

export function RecipeInListSheet({
  section,
  items,
  listId,
  householdId,
  onClose,
}: {
  section: RecipeSection<Item> | null;
  items: Item[];
  listId: string;
  householdId: string;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const recipes = useRecipes(householdId);
  const listPlans = useListPlans(householdId, listId);
  const removeFromList = useRemoveListRecipe(householdId);
  const replan = usePlanRecipes(householdId);
  // Počas zatvárania ostane posledný recept (okno pri animácii nezmení obsah).
  const last = useRef<RecipeSection<Item> | null>(null);
  if (section) last.current = section;
  const s = section ?? last.current;
  const [mode, setMode] = useState<"menu" | "remove">("menu");
  useEffect(() => {
    if (section) setMode("menu");
  }, [section?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  const r = s ? recipes.find(s.key) : undefined;
  const a = art(r ?? { id: s?.key ?? "", name: s?.name ?? "", mine: false });
  const plan = s?.plan ?? null;

  const rem = useMemo(
    () => (s ? recipeRemoval(items, { key: s.key, name: s.name }, listPlans, recipes.find) : null),
    [s, items, listPlans, recipes.find],
  );
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const gone = (rem?.del ?? []).map((id) => byId.get(id)).filter((x): x is Item => !!x);
  const bought = s ? items.filter((i) => i.status === "PURCHASED" && isForRecipe(i, s.key, s.name)) : [];
  const fail = (e: unknown) => toast.show(errorMessage(e), "error");
  // Rovnaké množstvo ako v zozname (presný súčet z receptov), nie počet balení uložený v položke.
  const amountOf = (i: Item) => recipeAmount(i)?.total ?? fmtQty(i.quantity, i.unit);
  // Koľko z riadku odíde s týmto receptom („−350 ml“) – zvyšok ostane ostatným receptom.
  const partOf = (i: Item | undefined) => (i && s ? recipeAmount(i)?.per.find((p) => p.key === s.key)?.text : undefined);
  const day = plan?.planned_on ? formatDateTime(`${plan.planned_on}T12:00:00`, { weekday: "short", day: "numeric", month: "numeric" }) : null;

  const remove = () => {
    if (!s || !rem) return;
    removeFromList.mutate(
      { listId, key: s.key, itemIds: rem.del, updates: rem.updates },
      {
        onSuccess: (res) => {
          haptic([8, 40, 14]);
          onClose();
          const n = res.removed.length;
          toast.show(n ? t("li.rRemovedWith", { name: s.name, items: tn("rk.ingredientsAcc", n) }) : t("li.rRemoved", { name: s.name }), "info", {
            // Vrátiť: suroviny späť, spoločné riadky na pôvodné množstvo a recept znova k tomuto nákupu
            undo: () =>
              replan.mutate(
                {
                  listId,
                  newList: null,
                  items: [...res.removed.map(restoreEntry), ...rem.undo],
                  recipes: plan ? [{ key: s.key, name: s.name, portions: plan.portions, day: plan.planned_on, home: plan.home ?? undefined }] : [],
                },
                { onError: fail },
              ),
          });
        },
        onError: fail,
      },
    );
  };

  const nOpen = s?.rows.length ?? 0;
  const meta = [plan ? tn("rc.portions", plan.portions) : null, nOpen ? tn("rk.ingredients", nOpen) : t("li.recipeAllSet")].filter(Boolean).join(" · ");

  return (
    <Sheet open={!!section} onClose={onClose} label={s ? t("li.recipeOptions", { name: s.name }) : ""} cls="pa-sheet">
      {s && (
        <>
          <div className="sh-head pa-head">
            <span className={`th lg${a.pic ? ` pic-${a.pic}` : ` bg-${a.bg}`}`}>{!a.pic && <E k={a.e} s={40} />}</span>
            <div className="grow">
              <h2>{s.name}</h2>
              <div className="meta">{meta}</div>
            </div>
          </div>
          <div className="sh-body">
            {mode === "menu" ? (
              <div className="menu pa-menu">
                {r && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate(`/recipes/r/${encodeURIComponent(s.key)}`);
                    }}
                  >
                    <I n="book-open-text" />
                    {t("li.rOpen")}
                    <I n="caret-right" w="bold" cls="chev" />
                  </button>
                )}
                <button type="button" className="dng" onClick={() => setMode("remove")}>
                  <I n="trash" />
                  {t("li.rRemove")}
                </button>
              </div>
            ) : (
              <div className="confirm pa-confirm">
                <p className="pa-q">{t("li.rRemoveQ", { name: s.name })}</p>
                {!gone.length && !rem?.kept.length && <p className="meta">{t("li.rNothing")}</p>}
                {gone.length > 0 && <RmList title={t("li.rGone")} tone="gone" rows={gone.map((i) => ({ id: i.id, name: i.name, sub: amountOf(i) }))} />}
                {rem && rem.kept.length > 0 && (
                  <RmList title={t("li.rStays")} rows={rem.kept.map((k) => {
                      const part = partOf(byId.get(k.id));
                      const stays = t("li.rStaysFor", { names: k.others.map((n) => splitDish(n, 0).main).join(", ") });
                      return { id: k.id, name: k.name, sub: part ? `${t("li.rLess", { amount: part })} · ${stays}` : stays };
                    })} />
                )}
                {bought.length > 0 && <RmList title={t("li.rBought")} tone="bought" rows={bought.map((i) => ({ id: i.id, name: i.name, sub: amountOf(i) }))} />}
                {day && <p className="meta">{t("li.rKeepDay", { day })}</p>}
                <div className="pa-act">
                  <Btn cls="danger full" onClick={remove} disabled={removeFromList.isPending}>
                    <I n="trash" />
                    {gone.length ? t("li.rRemoveWith", { items: tn("rk.ingredientsAcc", gone.length) }) : t("li.rRemoveBtn")}
                  </Btn>
                  <Btn cls="soft full" onClick={() => setMode("menu")}>
                    {t("li.rBack")}
                  </Btn>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </Sheet>
  );
}

function RmList({ title, rows, tone }: { title: string; rows: { id: string; name: string; sub: string }[]; tone?: "gone" | "bought" }) {
  return (
    <div className={`rl-grp${tone ? ` ${tone}` : ""}`}>
      <div className="rl-t">{title}</div>
      <ul className="pa-ing">
        {rows.map((x) => (
          <li key={x.id} className="pa-it">
            <span className="pa-it-t">
              <b>{x.name}</b>
              <small>{x.sub}</small>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
