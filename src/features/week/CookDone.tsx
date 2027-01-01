/** Koniec varenia: fotka jedla, pás týždňa s práve pridanou fajkou, čo je v pláne ďalej a srdiečko (spresní návrh jedál). */
import { useHousehold } from "@/features/household/HouseholdProvider";
import { dayLabel } from "@/features/lists/dates";
import { useFavorites, useToggleFavorite } from "@/features/recipes/api";
import { art } from "@/features/recipes/mk";
import type { Recipe } from "@/features/recipes/types";
import { useToast } from "@/components/toast";
import { errorMessage } from "@/lib/errors";
import { shortDish } from "@/lib/dishName";
import { t, tn } from "@/i18n";
import { E, I } from "@/mockup/ui";
import { Btn } from "@/mockup/kit";
import { useWeek } from "./api";
import { mealDay } from "./week";
import { WeekRail } from "./WeekRail";

export function CookDone({ r, onDone }: { r: Recipe; onDone: () => void }) {
  const { household } = useHousehold();
  const toast = useToast();
  const week = useWeek(household.id);
  const fav = !!useFavorites(household.id).data?.has(r.id);
  const toggle = useToggleFavorite(household.id);
  const a = art(r);
  const pic = a.big ?? a.pic;
  const times = week.plans.filter((p) => p.status === "COOKED" && p.recipe_key === r.id).length;
  const next = week.upcoming[0] ? week.meal(week.upcoming[0]) : undefined;
  const na = next ? art(next.r ?? { id: next.p.recipe_key, name: next.p.recipe_name, mine: false }) : null;
  return (
    <div className="bhm bhm-full">
      <div className="scr wkd" role="region" aria-label={t("wk.dn.title")}>
        <div className="wkd-b">
          <div className={`wkd-ph${pic ? ` pic-${pic}` : ` bg-${a.bg}`}`}>
            {!pic && <E k={a.e} s={96} />}
            <span className="wkd-ok">
              <I n="check" w="bold" />
            </span>
          </div>
          <h1>{t("wk.dn.title")}</h1>
          <p>{shortDish(r.name)}</p>
          <section className="wkd-w">
            <b>{week.cooked > 1 ? tn("wk.dn.n", week.cooked) : t("wk.dn.first")}</b>
            {times > 1 && <small>{t("wk.dn.times", { n: times })}</small>}
            <WeekRail week={week} glow={week.today} />
          </section>
          {next && na && (
            <section className="wkd-n">
              <small>{t("wk.dn.next")}</small>
              <div>
                <span className={`th${na.pic ? ` pic-${na.pic}` : ` bg-${na.bg}`}`}>{!na.pic && <E k={na.e} />}</span>
                <span className="tx">
                  <b>{shortDish(next.p.recipe_name)}</b>
                  <span className="sub">{[dayLabel(mealDay(next.p, week.lists)!), t(`wk.st.${next.state}`)].join(" · ")}</span>
                </span>
              </div>
            </section>
          )}
        </div>
        <div className="wkd-a">
          <Btn cls="soft full" disabled={toggle.isPending} onClick={() => toggle.mutate({ id: r.id, on: !fav }, { onError: (e) => toast.show(errorMessage(e), "error") })}>
            <I n="heart" w={fav ? "fill" : "bold"} />
            {t(fav ? "wk.dn.faved" : "wk.dn.fav")}
          </Btn>
          <Btn cls="pri full" onClick={onDone}>
            {t("sp.done")}
          </Btn>
        </div>
      </div>
    </div>
  );
}
