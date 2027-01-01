/** Koniec nákupu: na ktoré jedlá je nakúpené (fotka, deň varenia, čo chýba) a jedna pravdivá veta o košíku. Štýly week.css. */
import { useMemo } from "react";
import { dayLabel, isoDay } from "@/features/lists/dates";
import type { Item } from "@/features/lists/api";
import { RecipeMark, type TripRecipe } from "@/features/lists/recipeMarks";
import { useRecipePlans, useRecipes } from "@/features/recipes/api";
import { art } from "@/features/recipes/mk";
import { shortDish } from "@/lib/dishName";
import { useSetting } from "@/lib/settings";
import { t, tn } from "@/i18n";
import { I } from "@/mockup/ui";
import { useWeekData } from "./api";
import { tripNote } from "./week";

export function TripMeals({ householdId, listId, meals }: { householdId: string; listId: string; meals: { r: TripRecipe; miss: string[] }[] }) {
  const plans = (useRecipePlans(householdId).data ?? []).filter((p) => p.list_id === listId && p.status === "PENDING");
  const recipes = useRecipes(householdId, { defer: true });
  // v poradí, v akom sa bude variť
  const rows = meals
    .map((x) => ({ ...x, p: plans.find((y) => y.recipe_name.trim() === x.r.name.trim()) }))
    .sort((a, b) => (a.p?.planned_on ?? "9").localeCompare(b.p?.planned_on ?? "9"));
  const ready = meals.filter((x) => !x.miss.length).length;
  return (
    <>
      {ready > 0 && <p className="sd-got">{tn("wk.got", ready)}</p>}
      {rows.map(({ r, miss, p }, i) => {
        const found = p ? recipes.find(p.recipe_key) : undefined;
        const pic = found ? art(found).pic : undefined;
        return (
          <div className={`sd-row sd-meal${miss.length ? " miss" : ""}`} key={r.name} style={{ ["--i" as string]: i }}>
            <span className={`sd-rm${pic ? ` pic-${pic}` : ""}`}>{!pic && <RecipeMark r={r} />}</span>
            <span className="sd-rt">
              <b>{shortDish(r.name)}</b>
              <small>{miss.length ? t("sp.recipeMiss", { items: miss.join(", ") }) : p?.planned_on ? t("wk.cookOn", { day: dayLabel(p.planned_on) }) : t("sp.recipeAll")}</small>
            </span>
            <span className={`sd-st ${miss.length ? "wn" : "yes"}`} aria-hidden="true">
              <I n={miss.length ? "warning" : "check"} w={miss.length ? "fill" : "bold"} />
            </span>
          </div>
        );
      })}
    </>
  );
}

export function TripNote({ householdId, bought }: { householdId: string; bought: Item[] }) {
  const [on] = useSetting("health");
  const trips = useWeekData(householdId, on);
  const note = useMemo(() => (on && trips ? tripNote(trips, bought.map((i) => [i.name, i.category_id]), isoDay(new Date())) : null), [on, trips, bought]);
  if (!note) return null;
  return (
    <div className="sd-row">
      <span className="sd-rm lf">
        <I n="leaf" />
      </span>
      <span className="sd-rt">
        <b>{t(`wk.note.${note.id}`, { n: note.n })}</b>
      </span>
      <span />
    </div>
  );
}
