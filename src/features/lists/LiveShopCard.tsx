/**
 * Karta prebiehajúceho nákupu (Domov a Nákupy, sekcia „Aktívne nákupy“).
 * Kto nakupuje a ako dlho, NAŽIVO, názov zoznamu, veľký postup (v košíku z koľkých), koľko ešte zostáva
 * zaplatiť, čo je ďalej v zozname (obrázky prvých položiek) a jedno hlavné tlačidlo.
 * Animácie (obiehajúci okraj, pulzovanie, vlnky) sú v src/styles/live.css.
 */
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useHousehold } from "@/features/household/HouseholdProvider";
import { E } from "@/mockup/ui";
import { emojiFor, eur0, memberColor, storeKeyOf, StoreTile } from "@/mockup/kit";
import { formatDateTime, t } from "@/i18n";
import { useItems, type Session, type ShoppingList } from "./api";
import { useListEstimate } from "./estimate";

/** Čas, ktorý sa obnovuje každých 30 s (trvanie nákupu). */
function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

export function LiveShopCard({ session, list, mine, shopper, pulse, g }: { session: Session; list: ShoppingList; mine: boolean; shopper: string; pulse?: boolean; g?: boolean }) {
  const navigate = useNavigate();
  const { household } = useHousehold();
  const items = useItems(list.id).data ?? [];
  const est = useListEstimate(household.id, list, true);
  const now = useNow();
  const since = new Date(session.started_at).getTime();
  const open = items.filter((i) => i.status === "OPEN");
  const done = items.filter((i) => i.status !== "OPEN" && new Date(i.purchased_at ?? 0).getTime() >= since).length;
  const n = done + open.length;
  const pct = n ? Math.round((done / n) * 100) : 0;
  const mins = Math.max(0, Math.floor((now - since) / 60_000));
  const elapsed = mins >= 60 ? t("live.hour", { h: Math.floor(mins / 60), m: mins % 60 }) : t("live.min", { n: mins });
  const who = mine ? t("home.youShop") : t("home.shopperLive", { name: shopper });
  const next = open.slice(0, 4);
  const rest = open.length - next.length;
  const k = storeKeyOf(list.name);
  const go = () => navigate(`/lists/${list.id}`);
  return (
    <section className={`card lvx lv-card has-hit${pulse ? " lv-pulse" : ""}${g ? " glass2" : ""}`} aria-label={t("live.aria", { name: list.name })}>
      <button type="button" className="hit" onClick={go} aria-label={t("live.aria", { name: list.name })} />
      <div className="lvx-top">
        <span className="lv-lead">
          {k ? <StoreTile k={k} n={list.name} s={46} /> : (
            <span className="lvx-av" style={{ background: memberColor(session.shopper_id) }}>{shopper.trim().charAt(0).toUpperCase() || "?"}</span>
          )}
        </span>
        <div className="lvx-who">
          <b>{who}</b>
          <span>{t("live.since", { time: formatDateTime(since, { hour: "numeric", minute: "2-digit" }) })} · {elapsed}</span>
        </div>
        <span className="lv-badge">
          <i aria-hidden="true" />
          {t("home.liveBadge")}
        </span>
      </div>

      <h3 className="lvx-name">{list.name}</h3>

      <div className="lvx-prog">
        <div className="lvx-nums">
          <span className="lvx-big">
            <b>{done}</b>
            <span>{t("live.of", { n })} {t("live.inCart")}</span>
          </span>
          <span className="lvx-eur">{open.length === 0 ? t("live.allIn") : est?.priced ? t("live.leftEur", { eur: eur0(est.v) }) : ""}</span>
        </div>
        <span className="lv-bar lvx-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={t("home.inCart", { done, n })}>
          <i style={{ width: `${pct}%` }} />
        </span>
      </div>

      {next.length > 0 && (
        <div className="lvx-next">
          <span className="lvx-k">{t("live.next")}</span>
          <span className="lvx-ems" aria-hidden="true">
            {next.map((it) => (
              <span key={it.id} className="lvx-em">
                <E k={emojiFor(it.name, it.category_id)} s={22} />
              </span>
            ))}
            {rest > 0 && <span className="lvx-em lvx-more">{t("live.more", { n: rest })}</span>}
          </span>
          <span className="lvx-names">{next.slice(0, 2).map((it) => it.name).join(", ")}</span>
        </div>
      )}

      <button type="button" className="btn pri lvx-go" onClick={go}>
        {mine ? t("live.go") : t("live.watch")}
      </button>
    </section>
  );
}
