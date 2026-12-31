/** Spoločné kúsky Zdravého košíka: obrázky skupín a odznakov, vety výzvy, stupnica, riadok na Domove, karta po nákupe. */
import type { CSSProperties } from "react";
import { useMemo } from "react";
import { t, tn } from "@/i18n";
import { E, I } from "@/mockup/ui";
import { ofWord } from "@/features/lists/totals";
import { useSetting } from "@/lib/settings";
import { isoDay } from "@/features/lists/dates";
import type { Item } from "@/features/lists/api";
import { useHealth } from "./api";
import { LEVELS, levelOf, tripResult, type BadgeId, type Challenge, type PartId } from "./score";

export const PART_EM: Record<PartId, string> = { veg: "broccoli", whole: "beans", fish: "fish", processed: "bacon", sweet: "cookie" };
export const BADGE_EM: Record<BadgeId, string> = { first: "bags", rainbow: "salad", legume: "beans", fish: "fish", nomeat: "leafy", score60: "basket", score80: "sparkle", cook10: "cooking", explore: "books" };

export const levelName = (total: number) => t(`hl.level.${levelOf(total) as 0 | 1 | 2 | 3}`);

/** „2 z 5“ pri výzvach „aspoň“; pri „najviac“ koľko je zatiaľ v košíku. */
export const challengeState = (c: Challenge) => (c.less ? (c.ok ? t("hl.chLessOk", { n: c.done }) : t("hl.chLessOver", { n: c.done })) : c.ok ? t("hl.chDone") : t("hl.chOf", { n: c.done, goal: c.goal, of: ofWord(c.goal) }));

/** Stupnica 0–100 so štyrmi úrovňami; before = kde bol košík pred 4 týždňami (tenká značka). */
export function Scale({ total, before }: { total: number; before?: number | null }) {
  return (
    <div className="hl-scale" role="img" aria-label={t("hl.scaleAria", { n: total, level: levelName(total) })} style={{ "--hl-p": `${total}%`, "--hl-b": `${before ?? 0}%` } as CSSProperties}>
      <span className="hl-track">
        {LEVELS.map((from, i) => {
          const to = LEVELS[i + 1] ?? 100;
          const fill = Math.max(0, Math.min(1, (total - from) / (to - from)));
          return (
            <i key={from} style={{ flexGrow: to - from }}>
              <b style={{ transform: `scaleX(${fill})` }} />
            </i>
          );
        })}
      </span>
      {before != null && Math.abs(before - total) >= 2 && <span className="hl-ghost" />}
      <span className="hl-pin" />
    </div>
  );
}

/** Domov: jeden pokojný riadok. Ukáže sa, až keď je skóre z čoho počítať. */
export function useHomeHealth(householdId: string) {
  const [on] = useSetting("health");
  const { state } = useHealth(householdId, on);
  return on && state?.now ? { total: state.now.total, challenge: state.challenge } : null;
}

/** Malý krúžok so skóre (Domov). */
export function ScoreRing({ total }: { total: number }) {
  return (
    <span className="hl-ring" aria-hidden="true">
      <svg viewBox="0 0 44 44">
        <circle cx="22" cy="22" r="19" />
        <circle cx="22" cy="22" r="19" pathLength={100} strokeDasharray={`${total} 100`} />
      </svg>
      <b>{total}</b>
    </span>
  );
}

/**
 * Karta na konci nákupu. Jeden nákup nedostáva známku (tri veci by dali náhodné číslo) – ukáže sa, z čoho je, čo pribudlo
 * k výzve týždňa a nový odznak. Súkromný zoznam sa do Zdravého košíka nepočíta, preto kartu nemá.
 */
export function TripHealth({ householdId, bought, delay }: { householdId: string; bought: Item[]; delay: number }) {
  const [on] = useSetting("health");
  const { state } = useHealth(householdId, on);
  const res = useMemo(() => (state ? tripResult(state.trips, state.cooked, bought.map((i) => [i.name, i.category_id]), isoDay(new Date())) : null), [state, bought]);
  if (!on || !res) return null;
  const n = res.foods.length;
  const less = res.foods.filter((f) => f.g === "processed" || f.g === "sweet").length;
  const mid = n - res.good - less;
  const c = res.challenge;
  return (
    <section className="sd-sum hl-trip rv-t" style={{ "--d": delay } as CSSProperties} aria-label={t("hl.title")}>
      <div className="hl-trip-h">
        <b>{t("hl.title")}</b>
        <small>{t("hl.tripOf", { n: res.good, all: n, of: ofWord(n) })}</small>
      </div>
      <span className="hl-mix" aria-hidden="true">
        {res.good > 0 && <i className="good" style={{ flexGrow: res.good }} />}
        {mid > 0 && <i className="mid" style={{ flexGrow: mid }} />}
        {less > 0 && <i className="less" style={{ flexGrow: less }} />}
      </span>
      <div className="hl-leg">
        {res.good > 0 && <span className="good">{t("hl.good", { n: res.good })}</span>}
        {mid > 0 && <span className="mid">{t("hl.mid", { n: mid })}</span>}
        {less > 0 && <span className="less">{t("hl.less", { n: less })}</span>}
      </div>
      {res.newBadges.map((b, i) => (
        <div className="sd-row hl-new" key={b.id} style={{ "--i": i } as CSSProperties}>
          <span className="sd-rm">
            <E k={BADGE_EM[b.id]} />
          </span>
          <span className="sd-rt">
            <b>{t("hl.newBadge", { name: t(`hl.b.${b.id}`) })}</b>
            <small>{t(`hl.b.${b.id}.sub`)}</small>
          </span>
          <span className="sd-st ok" aria-hidden="true">
            <I n="check" w="bold" />
          </span>
        </div>
      ))}
      {c && !c.less && (
        <div className="sd-row">
          <span className="sd-rm">
            <E k={PART_EM[c.id]} />
          </span>
          <span className="sd-rt">
            <b>{t(`hl.ch.${c.id}`)}</b>
            <small>{res.challengeDone ? t("hl.chJust") : challengeState(c)}</small>
          </span>
          {c.ok ? (
            <span className="sd-st ok" aria-hidden="true">
              <I n="check" w="bold" />
            </span>
          ) : (
            <span />
          )}
        </div>
      )}
    </section>
  );
}

export const countFoods = (n: number) => tn("hl.foods", n);
