/**
 * Názov nákupu s počtom receptov a „+ položky navyše“ (Domov, Nákupy, zoznam – pokyn majiteľa 15. 12.).
 * Či sú v zozname vlastné položky, sa zisťuje z položiek zoznamu, ktoré karta aj tak načítava kvôli odhadu ceny
 * (rovnaký dotaz, nič navyše) – rovnakým pravidlom ako sekcia „Moje položky“ v zozname (listSections).
 */
import { t } from "@/i18n";
import type { RecipePlan } from "@/features/recipes/api";
import { useItems, type Item } from "./api";
import { listSections } from "./recipeSections";
import { recipeTrip, type Trip } from "./recipeTrip";

/** Otvorené vlastné položky mimo receptov (to, čo zoznam ukazuje v „Moje položky“). */
export function hasOwnItems(items: Item[], plans: RecipePlan[]): boolean {
  return listSections(items.filter((i) => i.status === "OPEN"), plans).own.length > 0;
}

/** plans = čakajúce recepty tohto zoznamu; name = názov na zobrazenie (napr. bez obchodu). */
export function useTrip(list: { id: string; name: string }, plans: RecipePlan[], opts: { enabled?: boolean; name?: string } = {}): Trip {
  const items = useItems(opts.enabled === false ? undefined : list.id);
  const extra = !!items.data && hasOwnItems(items.data, plans);
  return recipeTrip(opts.name ?? list.name, plans.map((p) => p.recipe_name), extra);
}

/** Celý názov jednou vetou (čítačka, popisy tlačidiel). */
export const tripText = (trip: Trip) => (trip.extra ? `${trip.title} ${t("shop.extraItems")}` : trip.title);

/** Nadpis karty: „Nákup na 2 recepty“ a menším „+ položky navyše“ (zalomí sa ako celok). */
export function TripName({ trip }: { trip: Trip }) {
  return (
    <>
      {trip.title}
      {trip.extra && (
        <>
          {" "}
          <span className="tt-x">{t("shop.extraItems")}</span>
        </>
      )}
    </>
  );
}
