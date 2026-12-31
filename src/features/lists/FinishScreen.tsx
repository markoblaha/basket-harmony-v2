/**
 * Koniec nákupu (návrh D „Taška“, prototyp/koniec-nakupu-navrh.html, výber majiteľa 2. 12. 2026).
 * Jedna obrazovka namiesto karty „Všetko v košíku“ + panelu „Nákup dokončený?“: zoznam sa rozostrí, kúpené položky
 * sa zoradia a padnú do kreslenej tašky, ktorá sa plní farbou témy; potom súhrn a voľba bločku.
 * Ručné ukončenie s nekúpenými položkami = tá istá obrazovka bez oslavy (krúžok s postupom, „Ukončiť nákup?“).
 * Nič sa neuloží, kým člen neťukne Odfotiť / Bloček neskôr – „Späť k nákupu“ vráti zoznam bez zmeny.
 * Pravidlá ukončenia sú v databáze (useFinishShopping). Štýly: src/styles/shopdone.css.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { useToast } from "@/components/toast";
import { reduceMotion } from "@/components/motion";
import { errorMessage } from "@/lib/errors";
import { formatDateTime, t, tn } from "@/i18n";
import { E, I, Toggle } from "@/mockup/ui";
import { Btn, eur } from "@/mockup/kit";
import { useDeleteItem, useFinishShopping, useSetReceiptLater, type AdditionRequest, type Item, type Session, type ShoppingList } from "./api";
import type { Estimator } from "./estimate";
import { TripHealth } from "@/features/health/parts";
import { RecipeMark, recipesOfItem, type TripRecipe } from "./recipeMarks";

/** Najviac toľko položiek padne do tašky; zvyšok ukáže krúžok „+N“. */
const MAX_TOKENS = 7;
/** Časová os oslavy (ms) – pozri „Ako to prebieha“ v návrhu. Skrátená (UX-012): položky padnú do tašky takmer naraz,
 *  konečný stav s tlačidlami ~1,1 s po otvorení (predtým ~2,2 s + dofarbenie tlačidiel). */
const T_TOKENS = 40;
const T_BAG = 120;
const T_DROP = 300;
const STAGGER = 35;
const DROP = 420;

const vibrate = (p: number | number[]) => {
  try {
    navigator.vibrate?.(p);
  } catch {
    /* bez vibrácie (iPhone ju webovým appkám nedovolí) */
  }
};

/** Číslo, ktoré pri zobrazení dobehne od nuly (bez prekresľovania Reactu v každom snímku). */
function Count({ to, run, instant, fmt }: { to: number; run: boolean; instant: boolean; fmt: (v: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  // Zobrazená hodnota: pri zmene údajov (napr. dobehne zápis poslednej položky) sa pokračuje od nej, nie od nuly.
  const cur = useRef(0);
  const fmtRef = useRef(fmt);
  fmtRef.current = fmt;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const show = (v: number) => {
      cur.current = v;
      el.textContent = fmtRef.current(v);
    };
    if (instant || !run) {
      show(instant ? to : 0);
      return;
    }
    const from = cur.current;
    if (from === to) return;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / 700);
      show(from + (to - from) * (1 - Math.pow(1 - p, 4)));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      // prerušené počítanie skončí na cieli, aby nikdy neostalo stáť v polovici
      show(to);
    };
  }, [to, run, instant]);
  return <span ref={ref}>{fmt(0)}</span>;
}

const fmtCount = (v: number) => String(Math.round(v));

export function FinishScreen({
  celebrate,
  onBack,
  onEdit,
  list,
  session,
  householdId,
  storeLabel,
  bought,
  left,
  na,
  n,
  doneV,
  pending,
  who,
  estimator,
  trip,
}: {
  /** Všetko kúpené (oslava s taškou); inak ručné ukončenie s nekúpenými. */
  celebrate: boolean;
  onBack: () => void;
  /** Nič neuloží a ukáže zoznam na úpravu (nákup beží ďalej). */
  onEdit: () => void;
  list: ShoppingList;
  session: Session;
  householdId: string;
  storeLabel: string;
  /** Kúpené v tomto nákupe (najnovšie prvé). */
  bought: Item[];
  /** Nekúpené (ešte otvorené). */
  left: Item[];
  /** „Nemali“ – pokračujú v zozname spolu s nekúpenými. */
  na: Item[];
  n: number;
  /** Odhad sumy kúpených (0 = ceny appka nepozná). */
  doneV: number;
  pending: AdditionRequest[];
  who: (id: string | null) => string;
  estimator: Estimator;
  trip: TripRecipe[];
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const finish = useFinishShopping(householdId, list.id);
  const later = useSetReceiptLater(householdId);
  const remove = useDeleteItem(list.id);
  const [keep, setKeep] = useState(true);
  const [busy, setBusy] = useState(false);
  const uid = useId().replace(/:/g, "");

  // ---- fázy: 1 položky v rade, 2 taška, 3 padanie, 4 plná, 5 texty, 6 tlačidlá ----
  const [st, setSt] = useState(0);
  const [fill, setFill] = useState(0);
  const [got, setGot] = useState(0);
  const [instant, setInstant] = useState(false);
  const [fast, setFast] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const anims = useRef<Animation[]>([]);
  const heroRef = useRef<HTMLDivElement>(null);
  const bagRef = useRef<HTMLDivElement>(null);
  const tokRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const boughtN = useRef(bought.length);
  boughtN.current = bought.length;

  const shown = bought.length > MAX_TOKENS ? bought.slice(0, MAX_TOKENS - 1) : bought;
  const more = bought.length - shown.length;
  const slots = shown.length + (more ? 1 : 0);
  const tEnd = T_DROP + Math.max(0, slots - 1) * STAGGER + DROP + 20;

  const skip = () => {
    if (st >= 6 && instant) return;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    anims.current.forEach((a) => a.cancel());
    anims.current = [];
    setFast(true);
    setInstant(true);
    setFill(1);
    setGot(boughtN.current);
    setSt(6);
    requestAnimationFrame(() => requestAnimationFrame(() => setFast(false)));
  };

  // časová os
  useEffect(() => {
    if (!celebrate) {
      setSt(5);
      timers.current.push(setTimeout(() => setSt(6), 180));
      return;
    }
    if (reduceMotion()) {
      skip();
      return;
    }
    const at = (ms: number, f: () => void) => timers.current.push(setTimeout(f, ms));
    at(T_TOKENS, () => setSt(1));
    at(T_BAG, () => setSt(2));
    at(T_DROP, () => setSt(3));
    at(tEnd, () => {
      setFill(1);
      setGot(boughtN.current);
      setSt(4);
      vibrate([8, 50, 16]);
    });
    at(tEnd + 100, () => setSt(5));
    at(tEnd + 220, () => setSt(6));
    return () => {
      timers.current.forEach(clearTimeout);
      anims.current.forEach((a) => a.cancel());
    };
    // časová os sa spustí raz pri otvorení
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // položky padajú do tašky
  useLayoutEffect(() => {
    if (st !== 3 || instant) return;
    const hero = heroRef.current?.getBoundingClientRect();
    const bag = bagRef.current?.getBoundingClientRect();
    if (!hero || !bag) return;
    const tx = bag.left + bag.width / 2;
    const ty = bag.top + bag.height * 0.32;
    const els = tokRefs.current.filter((x): x is HTMLSpanElement => !!x);
    let landed = 0;
    els.forEach((el, i) => {
      const r = el.getBoundingClientRect();
      const dx = tx - (r.left + r.width / 2);
      const dy = ty - (r.top + r.height / 2);
      const a = el.animate(
        [
          { transform: "translate(0,0) scale(1)", opacity: 1 },
          { transform: `translate(${dx * 0.12}px,-6px) scale(1.04)`, opacity: 1, offset: 0.22 },
          { transform: `translate(${dx}px,${dy}px) scale(.62)`, opacity: 1, offset: 0.86 },
          { transform: `translate(${dx}px,${dy + 14}px) scale(.5)`, opacity: 0 },
        ],
        { duration: DROP, delay: i * STAGGER, easing: "cubic-bezier(.5,0,.75,.35)", fill: "both" },
      );
      anims.current.push(a);
      a.onfinish = () => {
        landed += 1;
        const share = Math.min(1, landed / els.length);
        setFill(share);
        setGot(Math.round(share * boughtN.current));
        const b = bagRef.current;
        if (b) {
          b.classList.remove("settle");
          void b.offsetWidth;
          b.classList.add("settle");
        }
      };
    });
  }, [st, instant]);

  async function end(receipt: "photo" | "later") {
    if (busy) return;
    setBusy(true);
    try {
      // Kúpené ide do histórie. Nekúpené (aj „nemali“) pokračujú v zozname s rovnakým názvom (MOVE),
      // alebo – keď ich netreba – sa odstránia (ako ručné zmazanie položky).
      if (!keep) for (const i of left) await remove.mutateAsync(i.id);
      await finish.mutateAsync({ sessionId: session.id, unbought: keep ? "MOVE" : "KEEP" });
      if (receipt === "later") {
        await later.mutateAsync({ listId: list.id, later: true });
        // Domov rozsvieti kartu „Treba vybaviť – Chýba bloček“ (stav fresh.missing, HomePage) – tá to povie sama, bez hlášky.
        navigate("/", { state: { fresh: { missing: list.id } } });
      } else navigate(`/scan?nakup=${list.id}&po=1`);
    } catch (err) {
      toast.show(errorMessage(err), "error");
      setBusy(false);
    }
  }

  const back = (then: () => void) => {
    if (leaving) return;
    setLeaving(true);
    timers.current.push(setTimeout(then, reduceMotion() ? 0 : 200));
  };

  // ---- obsah ----
  const now = new Date();
  const meta = [storeLabel, formatDateTime(now, { weekday: "long", day: "numeric", month: "numeric" }), formatDateTime(now, { hour: "2-digit", minute: "2-digit" })].join(" · ");
  const mins = Math.max(1, Math.round((now.getTime() - new Date(session.started_at).getTime()) / 60000));
  const missing = [...left, ...na];
  const recipes = trip.slice(0, 3).map((r) => ({ r, miss: missing.filter((i) => recipesOfItem(i).includes(r.name)).map((i) => i.name.toLowerCase()) }));
  const cls = ["sd", celebrate ? "sd-cel" : "sd-man", st >= 1 && "s-toks", st >= 2 && "s-bag", st >= 4 && "s-done", st >= 5 && "txt", st >= 6 && "act", instant && "s-inst", fast && "fast", leaving && "out"]
    .filter(Boolean)
    .join(" ");

  const hint = !missing.length && !pending.length;

  const keepHead: ReactNode = na.length && !left.length ? t("sp.naHead", { items: na.map((i) => i.name.toLowerCase()).join(", ") }) : tn("sp.leftHead", missing.length);

  return (
    <div
      className={cls}
      role="region"
      aria-label={celebrate ? t("sp.doneTitle") : t("sp.endTitle")}
      onClick={(e) => {
        if (st < 6 && !(e.target as HTMLElement).closest("button")) skip();
      }}
    >
      <div className="sd-sc">
        {celebrate ? (
          <div className="sd-hero" ref={heroRef}>
            <div className="sd-toks" aria-hidden="true">
              {shown.map((it, i) => (
                <span
                  key={it.id}
                  className="sd-tok"
                  style={{ ["--i" as string]: i }}
                  ref={(el) => {
                    tokRefs.current[i] = el;
                  }}
                >
                  <E k={estimator.emoji(it.name, it.category_id)} />
                </span>
              ))}
              {more > 0 && (
                <span
                  className="sd-tok more"
                  style={{ ["--i" as string]: shown.length }}
                  ref={(el) => {
                    tokRefs.current[shown.length] = el;
                  }}
                >
                  +{more}
                </span>
              )}
            </div>
            <div className="sd-bag" ref={bagRef}>
              <svg viewBox="0 0 132 142" aria-hidden="true">
                <defs>
                  <clipPath id={`sdc${uid}`}>
                    <path d="M20 46H112L106 128Q105 134 98 134H34Q27 134 26 128Z" />
                  </clipPath>
                  <linearGradient id={`sdg${uid}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" className="s1" />
                    <stop offset="1" className="s2" />
                  </linearGradient>
                  <linearGradient id={`sds${uid}`} x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0" stopColor="#fff" stopOpacity="0" />
                    <stop offset=".5" stopColor="#fff" stopOpacity=".38" />
                    <stop offset="1" stopColor="#fff" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <g clipPath={`url(#sdc${uid})`}>
                  <rect className="base" x="0" y="0" width="132" height="142" />
                  <rect className="lvl" x="0" y="46" width="132" height="90" fill={`url(#sdg${uid})`} style={{ transform: `scaleY(${fill})` }} />
                  <g className="shn">
                    <rect x="10" y="30" width="34" height="120" transform="skewX(-18)" fill={`url(#sds${uid})`} />
                  </g>
                </g>
                <path className="ol" pathLength={1} d="M20 46H112L106 128Q105 134 98 134H34Q27 134 26 128Z" />
                <path className="ol" pathLength={1} d="M46 46V36a20 20 0 0 1 40 0V46" />
              </svg>
              <span className="sd-badge" aria-hidden="true">
                <svg viewBox="0 0 52 52">
                  <path pathLength={1} d="M15.5 27l7 7L37 19.5" />
                </svg>
              </span>
            </div>
            <div className="sd-cnt" aria-hidden="true">
              <b>{st >= 4 ? bought.length : got}</b> {t("sp.bagOf", { n: bought.length })}
            </div>
          </div>
        ) : (
          <div className="sd-ringw" role="img" aria-label={t("sp.progress", { done: bought.length, n })}>
            <svg viewBox="0 0 112 112" aria-hidden="true">
              <circle className="rt" cx="56" cy="56" r="50" />
              <circle className="rf" cx="56" cy="56" r="50" style={{ strokeDashoffset: 314.16 * (1 - (st >= 5 && n ? bought.length / n : 0)) }} />
            </svg>
            <span className="in" aria-hidden="true">
              {bought.length}
              <small>/{n}</small>
            </span>
          </div>
        )}

        <h2 className="sd-ttl rv-t" style={{ ["--d" as string]: 0 }}>
          {celebrate ? t("sp.doneTitle") : t("sp.endTitle")}
        </h2>
        <p className="sd-meta rv-t" style={{ ["--d" as string]: 1 }}>
          {meta}
        </p>

        <div className="sd-sum rv-t" style={{ ["--d" as string]: 2 }}>
          <div className="sd-kpis">
            <div className="sd-kpi">
              <b>
                <Count to={bought.length} run={st >= 5} instant={instant || !celebrate} fmt={fmtCount} />
                <span className="u">/{n}</span>
              </b>
              <small>{t("sp.kBought")}</small>
            </div>
            <div className="sd-kpi">
              <b>
                {mins < 60 ? (
                  <>
                    <Count to={mins} run={st >= 5} instant={instant || !celebrate} fmt={fmtCount} />
                    <span className="u"> {t("sp.min")}</span>
                  </>
                ) : (
                  <>
                    {Math.floor(mins / 60)}:{String(mins % 60).padStart(2, "0")}
                    <span className="u"> {t("sp.hour")}</span>
                  </>
                )}
              </b>
              <small>{t("sp.kTime")}</small>
            </div>
            <div className="sd-kpi">
              {doneV > 0 ? (
                <>
                  <b>
                    <span className="tl">~</span>
                    <Count to={doneV} run={st >= 5} instant={instant || !celebrate} fmt={eur} />
                  </b>
                  <small>{t("sp.kEst")}</small>
                </>
              ) : (
                <>
                  <b className="na">{t("sp.fromReceipt")}</b>
                  <small>{t("sp.kPrices")}</small>
                </>
              )}
            </div>
          </div>
          {recipes.map(({ r, miss }) => (
            <div className="sd-row" key={r.name}>
              <span className="sd-rm">
                <RecipeMark r={r} />
              </span>
              <span className="sd-rt">
                <b>{r.name}</b>
                <small>{miss.length ? t("sp.recipeMiss", { items: miss.join(", ") }) : t("sp.recipeAll")}</small>
              </span>
              <span className={`sd-st ${miss.length ? "wn" : "ok"}`} aria-hidden="true">
                <I n={miss.length ? "warning" : "check"} w={miss.length ? "fill" : "bold"} />
              </span>
            </div>
          ))}
          {pending.length > 0 && (
            <div className="sd-row">
              <span className="sd-rm wn">
                <I n="warning-circle" />
              </span>
              <span className="sd-rt">
                <b>{tn("ls.pendingWarn", pending.length, { name: who(pending[0]!.requested_by) })}</b>
              </span>
              <span />
            </div>
          )}
        </div>

        {/* Zdravý košík: z čoho je tento nákup, výzva a nový odznak (súkromný zoznam sa nepočíta) */}
        {!list.is_private && <TripHealth householdId={householdId} bought={bought} delay={3} />}

        {missing.length > 0 && (
          <div className="sd-opt rv-t" style={{ ["--d" as string]: 3 }}>
            <span className="sd-rt">
              <b>{keepHead}</b>
              <small>{t("sp.keepSub")}</small>
            </span>
            <Toggle on={keep} onChange={setKeep} label={t("sp.keepAria")} />
          </div>
        )}
      </div>

      <div className="sd-acts">
        {hint && (
          <p className="sd-hint rv-a" style={{ ["--d" as string]: 0 }}>
            <I n="sparkle" />
            {t("sp.receiptHint")}
          </p>
        )}
        <Btn cls="pri full big a rv-a" disabled={busy || st < 6} onClick={() => void end("photo")}>
          <I n="camera" />
          {t("sp.photo")}
        </Btn>
        <Btn cls="soft full rv-a" disabled={busy || st < 6} onClick={() => void end("later")}>
          {t("sp.receiptLater")}
        </Btn>
        {/* Ešte nič nie je uložené: späť k nákupu (košík rozbalený – vrátiť omylom odškrtnuté) alebo do zoznamu
            (doplniť zabudnuté, zmeniť množstvo). Pokyn majiteľa 14. 12. */}
        <div className="sd-backs rv-a">
          <button type="button" className="lnk c sd-back" onClick={() => back(onBack)} disabled={busy}>
            <I n="arrow-counter-clockwise" w="bold" />
            {t("sp.backToShop")}
          </button>
          <button type="button" className="lnk c sd-back" onClick={() => back(onEdit)} disabled={busy}>
            <I n="pencil-simple" w="bold" />
            {t("sp.editList")}
          </button>
        </div>
      </div>
    </div>
  );
}
