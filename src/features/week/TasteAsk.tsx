/**
 * Ako chutilo: dve tlačidlá a krátka poznámka domácnosti. „Určite znova“ = obľúbené, „Raz stačilo“ = appka ho už nenavrhne.
 * Pýta sa až na druhý deň (TasteAsk v Týždni), jedno jedlo naraz; zmeniť sa dá v recepte ťukom na poznámku.
 */
import { useState } from "react";
import { useToast } from "@/components/toast";
import { useHousehold } from "@/features/household/HouseholdProvider";
import { isoDay } from "@/features/lists/dates";
import { useFavorites, useToggleFavorite } from "@/features/recipes/api";
import { art } from "@/features/recipes/mk";
import { shortDish } from "@/lib/dishName";
import { errorMessage } from "@/lib/errors";
import { t } from "@/i18n";
import { E, I } from "@/mockup/ui";
import { useSetTaste, useTastes, type Week } from "./api";
import { shift } from "./week";

export function TasteForm({ id }: { id: string }) {
  const { household } = useHousehold();
  const toast = useToast();
  const fav = !!useFavorites(household.id).data?.has(id);
  const toggle = useToggleFavorite(household.id);
  const saved = useTastes(household.id).get(id);
  const setTaste = useSetTaste(household.id);
  const [note, setNote] = useState<string | null>(null);
  const fail = (e: unknown) => toast.show(errorMessage(e), "error");
  const again = saved?.again ?? (fav ? true : null);
  const text = (note ?? saved?.note ?? "").trim() || null;
  const rate = (v: boolean) => {
    const on = again === v ? null : v;
    setTaste.mutate({ recipe_key: id, again: on, note: text }, { onError: fail });
    if (fav !== (on === true)) toggle.mutate({ id, on: on === true }, { onError: fail });
  };
  return (
    <>
      <div className="wkd-v" role="group" aria-label={t("wk.dn.how")}>
        {([true, false] as const).map((v) => (
          <button type="button" key={String(v)} className={again === v ? "on" : ""} aria-pressed={again === v} onClick={() => rate(v)}>
            {again === v && <I n="check" w="bold" />}
            {t(v ? "wk.dn.again" : "wk.dn.once")}
          </button>
        ))}
      </div>
      <input
        className="wkd-i"
        value={note ?? saved?.note ?? ""}
        maxLength={120}
        placeholder={t("wk.dn.note")}
        aria-label={t("wk.dn.note")}
        enterKeyHint="done"
        onChange={(e) => setNote(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        onBlur={() => note != null && text !== (saved?.note ?? null) && setTaste.mutate({ recipe_key: id, again: saved?.again ?? null, note: text }, { onError: fail })}
      />
    </>
  );
}

/** Posledné jedlo uvarené včera alebo predvčerom, o ktorom domácnosť ešte nič nepovedala. Po zatvorení sa už nepýta. */
export function TasteAsk({ week }: { week: Week }) {
  const { household } = useHousehold();
  const tastes = useTastes(household.id);
  const favs = useFavorites(household.id).data;
  const [shut, setShut] = useState(false);
  // počas odpovede sa otázka nesmie stratiť pod prstom – drží sa jedlo, na ktoré sa appka spýtala
  const [held, setHeld] = useState<string | null>(null);
  const day = (x: (typeof week.plans)[number]) => (x.cooked_at ? isoDay(new Date(x.cooked_at)) : "");
  const ask = week.plans
    .filter((p) => p.status === "COOKED" && day(p) < week.today && day(p) >= shift(week.today, -2) && !tastes.has(p.recipe_key) && !favs?.has(p.recipe_key))
    .sort((a, b) => day(b).localeCompare(day(a)))[0];
  const p = held ? week.plans.find((x) => x.recipe_key === held && x.status === "COOKED") : ask;
  if (shut || !p || !favs) return null;
  const a = art(week.recipes.find(p.recipe_key) ?? { id: p.recipe_key, name: p.recipe_name, mine: false });
  return (
    <section className="wkd-q wkta" aria-label={t("wk.dn.how")} onPointerDownCapture={() => setHeld(p.recipe_key)} onFocusCapture={() => setHeld(p.recipe_key)}>
      <div className="wkta-h">
        <span className={`th${a.pic ? ` pic-${a.pic}` : ` bg-${a.bg}`}`}>{!a.pic && <E k={a.e} />}</span>
        <span className="tx">
          <b>{t("wk.dn.how")}</b>
          <small>{shortDish(p.recipe_name)}</small>
        </span>
        <button type="button" aria-label={t("common.close")} onClick={() => setShut(true)}>
          <I n="x" w="bold" />
        </button>
      </div>
      <TasteForm id={p.recipe_key} />
    </section>
  );
}
