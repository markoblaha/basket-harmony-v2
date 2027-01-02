/**
 * Karta prebiehajúceho nákupu (Domov a Nákupy, sekcia „Aktívne nákupy“) – malý riadok ako predtým:
 * ikona obchodu s vlnkami, kto nakupuje, zoznam a počet v košíku, pruh postupu a Pokračovať / Sledovať.
 * Animácie (obiehajúci okraj, na Domove pulzovanie) sú v src/styles/live.css.
 */
import { useNavigate } from "react-router";
import { Btn, listStoreKey, StoreTile } from "@/mockup/kit";
import { t } from "@/i18n";
import { shortDish } from "@/lib/dishName";
import { useItems, type Session, type ShoppingList } from "./api";
import { useHousehold } from "@/features/household/HouseholdProvider";
import { useListTitle } from "./useListTitle";
import { ofWord } from "./totals";

export function LiveShopCard({ session, list, mine, shopper, pulse, g }: { session: Session; list: ShoppingList; mine: boolean; shopper: string; pulse?: boolean; g?: boolean }) {
  const navigate = useNavigate();
  const items = useItems(list.id).data ?? [];
  const since = new Date(session.started_at).getTime();
  const done = items.filter((i) => i.status !== "OPEN" && new Date(i.purchased_at ?? 0).getTime() >= since).length;
  const n = done + items.filter((i) => i.status === "OPEN").length;
  const pct = n ? Math.round((done / n) * 100) : 0;
  const inCart = t("home.inCart", { done, n, of: ofWord(n) });
  const go = () => navigate(`/lists/${list.id}`);
  const title = useListTitle(useHousehold().household.id)(list);
  return (
    <div className={`card hrow tapc has-hit ${pulse ? "hlive gl-hero" : "lv-card"}${g ? " glass2" : ""}`}>
      <button type="button" className="hit" onClick={go} aria-label={t("live.aria", { name: title })} />
      <span className="lv-lead">
        <StoreTile k={listStoreKey(list)} n={list.name} s={40} />
      </span>
      <div className="grow">
        <b>{mine ? t("home.youShop") : t("home.shopperLive", { name: shopper })}</b>
        <small>
          {/* kým sa položky nenačítajú, „0 z 0 položiek“ sa neukáže */}
          {n ? `${shortDish(title)} · ${inCart}` : shortDish(title)}
        </small>
        <span className="lv-bar lv-mini" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={inCart}>
          <i style={{ width: `${pct}%` }} />
        </span>
      </div>
      <Btn cls="soft sm" onClick={go}>
        {mine ? t("home.continue") : t("home.watch")}
      </Btn>
    </div>
  );
}
