/**
 * Karta prebiehajúceho nákupu (Domov a Nákupy, sekcia „Aktívne nákupy“) – malý riadok ako predtým:
 * ikona obchodu s vlnkami, kto nakupuje, zoznam a počet v košíku, pruh postupu a Pokračovať / Sledovať.
 * Animácie (obiehajúci okraj, na Domove pulzovanie) sú v src/styles/live.css.
 */
import { useNavigate } from "react-router";
import { Btn, storeKeyOf, StoreTile } from "@/mockup/kit";
import { t } from "@/i18n";
import { shortDish } from "@/lib/dishName";
import { useItems, type Session, type ShoppingList } from "./api";

export function LiveShopCard({ session, list, mine, shopper, pulse, g }: { session: Session; list: ShoppingList; mine: boolean; shopper: string; pulse?: boolean; g?: boolean }) {
  const navigate = useNavigate();
  const items = useItems(list.id).data ?? [];
  const since = new Date(session.started_at).getTime();
  const done = items.filter((i) => i.status !== "OPEN" && new Date(i.purchased_at ?? 0).getTime() >= since).length;
  const n = done + items.filter((i) => i.status === "OPEN").length;
  const pct = n ? Math.round((done / n) * 100) : 0;
  const go = () => navigate(`/lists/${list.id}`);
  return (
    <div className={`card hrow tapc has-hit ${pulse ? "hlive" : "lv-card"}${g ? " glass2" : ""}`}>
      <button type="button" className="hit" onClick={go} aria-label={t("live.aria", { name: list.name })} />
      <span className="lv-lead">
        <StoreTile k={storeKeyOf(list.name)} n={list.name} s={40} />
      </span>
      <div className="grow">
        <b>{mine ? t("home.youShop") : t("home.shopperLive", { name: shopper })}</b>
        <small>
          {shortDish(list.name)} · {t("home.inCart", { done, n })}
        </small>
        <span className="lv-bar lv-mini" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={t("home.inCart", { done, n })}>
          <i style={{ width: `${pct}%` }} />
        </span>
      </div>
      <Btn cls="soft sm" onClick={go}>
        {mine ? t("home.continue") : t("home.watch")}
      </Btn>
    </div>
  );
}
