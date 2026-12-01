/**
 * Lišta aktívneho nákupu (návrh 1B, schválený 1. 12.): kruh s počtom v košíku, obchod so živým časom nákupu,
 * koľko ešte zostáva a suma; pod tým súvislá lišta postupu vo farbe témy (bez oddelení – postup = vložené / všetky,
 * v akomkoľvek poradí, s míľnikmi 25/50/75 %). Pri vložení položky sa riadok so stavom na chvíľu vymení za
 * potvrdenie „✓ Chlieb +1,09 €“, kruh pruží a svetelná hlava lišty vyšle vlnu. Štýly: src/styles/shopbar.css.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { t } from "@/i18n";
import { I } from "@/mockup/ui";
import { StoreTile, eur } from "@/mockup/kit";

const R = 24;
const C = 2 * Math.PI * R;

/** Číslo, ktorého číslice sa pri zmene pretočia ako počítadlo (len vzhľad; čítačka dostane celý text). */
export function Roll({ text }: { text: string }) {
  return (
    <span className="roll">
      <span className="sr-only">{text}</span>
      {[...text].map((ch, i) =>
        /\d/.test(ch) ? (
          <span key={`${text.length}-${i}`} className="rd" aria-hidden="true">
            <span style={{ transform: `translateY(${-Number(ch) * 10}%)` }}>
              {"0123456789".split("").map((d) => (
                <i key={d}>{d}</i>
              ))}
            </span>
          </span>
        ) : (
          <span key={`${text.length}-${i}`} className="rc" aria-hidden="true">
            {ch === " " ? " " : ch}
          </span>
        ),
      )}
    </span>
  );
}

/** Čas od začiatku nákupu (m:ss, po hodine h:mm:ss), obnovuje sa každú sekundu. */
function useElapsed(startedAt: string) {
  const start = new Date(startedAt).getTime();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const s = Math.max(0, Math.floor((now - start) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/**
 * Recepty nákupu v jednom riadku malým písmom. Keď sa nezmestia, text sa po chvíli pokojne posunie doľava a plynule
 * nadviaže od začiatku (ako dlhý názov skladby), s prestávkou na začiatku; ťuknutím sa zastaví. Pri „Obmedziť
 * pohyb“ sa neposúva (skončí trojbodkou). Čítačka dostane celý text raz.
 */
function RecipeLine({ names }: { names: string[] }) {
  const box = useRef<HTMLSpanElement>(null);
  const row = useRef<HTMLSpanElement>(null);
  const txt = useRef<HTMLSpanElement>(null);
  const anim = useRef<Animation | null>(null);
  const [moving, setMoving] = useState(false);
  const text = names.join("  ·  ");
  useLayoutEffect(() => {
    const b = box.current, r = row.current, x = txt.current;
    if (!b || !r || !x) return;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let w = -1;
    const measure = () => {
      const tw = Math.ceil(x.getBoundingClientRect().width);
      const over = !still && tw - b.clientWidth > 2;
      if (over === !!anim.current && tw === w) return;
      w = tw;
      anim.current?.cancel();
      anim.current = null;
      setMoving(over);
      if (!over || !r.animate) return;
      // posun o celý text + medzeru (druhá kópia nadviaže), ~32 px/s, na začiatku 2,5 s prestávka
      const dx = w + 36, move = (dx / 32) * 1000, hold = 2500, dur = move + hold;
      anim.current = r.animate(
        [{ transform: "translateX(0)" }, { transform: "translateX(0)", offset: hold / dur }, { transform: `translateX(${-dx}px)` }],
        { duration: dur, iterations: Infinity, easing: "linear" },
      );
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(b);
    return () => {
      ro.disconnect();
      anim.current?.cancel();
      anim.current = null;
    };
  }, [text]);
  const toggle = () => {
    const a = anim.current;
    if (a) a.playState === "paused" ? a.play() : a.pause();
  };
  return (
    <div className="sb-rc">
      <I n="cooking-pot" />
      <span ref={box} className={`sb-rcb${moving ? " mv" : ""}`} onClick={toggle}>
        <span className="sr-only">{t("sp.recipes", { names: names.join(", ") })}</span>
        <span ref={row} className="sb-rct" aria-hidden="true">
          <span ref={txt}>{text}</span>
          {moving && <span className="cp">{text}</span>}
        </span>
      </span>
    </div>
  );
}

export type JustAdded = { key: string; name: string; price: number | null };

export function ShopBar({
  storeKey,
  storeLabel,
  recipes,
  startedAt,
  done,
  total,
  cart,
  added,
  wake,
  help,
  onClose,
}: {
  storeKey: string | null;
  /** Obchod, inak názov zoznamu. */
  storeLabel: string;
  /** Recepty, na ktoré sa nakupuje (malý riadok nad lištou postupu). */
  recipes: string[];
  startedAt: string;
  done: number;
  total: number;
  /** Suma v košíku (odhad). */
  cart: number;
  /** Práve vložená položka – na chvíľu ju ukáže namiesto stavu. */
  added: JustAdded | null;
  wake: boolean;
  help: ReactNode;
  onClose: () => void;
}) {
  const elapsed = useElapsed(startedAt);
  const pct = total ? Math.min(1, done / total) : 0;
  const full = total > 0 && done >= total;
  const left = Math.max(0, total - done);

  // potvrdenie vloženej položky (1,8 s) a pruženie kruhu + vlna na lište
  const [shown, setShown] = useState<JustAdded | null>(null);
  const [alt, setAlt] = useState(false);
  const [pulse, setPulse] = useState(0);
  const lastKey = useRef<string | null>(null);
  useEffect(() => {
    if (!added || added.key === lastKey.current) return;
    lastKey.current = added.key;
    setShown(added);
    setAlt(true);
    setPulse((p) => p + 1);
    const id = setTimeout(() => setAlt(false), 1800);
    return () => clearTimeout(id);
  }, [added]);

  const marks = [0.25, 0.5, 0.75];
  return (
    <div className={`sbar card${full ? " full" : ""}`}>
      <div className="sb-row">
        <div className={`sb-ring${pulse ? (pulse % 2 ? " bump-a" : " bump-b") : ""}`} role="img" aria-label={t("sp.progress", { done, n: total })}>
          <svg viewBox="0 0 56 56" aria-hidden="true">
            <defs>
              <linearGradient id="sb-rg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" className="s1" />
                <stop offset="1" className="s2" />
              </linearGradient>
            </defs>
            <circle className="rt" cx="28" cy="28" r={R} fill="none" strokeWidth="5" />
            <circle className="rf" cx="28" cy="28" r={R} fill="none" strokeWidth="5" strokeLinecap="round" stroke="url(#sb-rg)" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} />
          </svg>
          <span className="in" aria-hidden="true">
            <b>
              <Roll text={String(done)} />
            </b>
            <small>{t("sp.of", { n: total })}</small>
          </span>
          <span className="ok" aria-hidden="true">
            <I n="check" w="bold" />
          </span>
        </div>

        <div className="sb-l1">
          <span className="live" aria-hidden="true" />
          {storeKey && <StoreTile k={storeKey} n={storeLabel} s={18} />}
          <b className="sb-store">{storeLabel}</b>
          <i className="sep" aria-hidden="true" />
          <span className="tm">
            <I n="timer" w="bold" />
            <span aria-hidden="true">{elapsed}</span>
            <span className="sr-only">{t("sp.elapsed", { time: elapsed })}</span>
          </span>
          {wake && (
            <span className="wk" title={t("sp.wake")}>
              <I n="sun" />
              <span className="sr-only">{t("sp.wake")}</span>
            </span>
          )}
        </div>
        <div className="sb-act">
          {help}
          <button type="button" className="ib sb-x" onClick={onClose} aria-label={t("sp.close")}>
            <I n="x" w="bold" />
          </button>
        </div>

        <div className={`sb-l2${alt ? " alt" : ""}`} aria-live="polite">
          <div className="s1">
            <span className="ic">
              <I n={full ? "check-circle" : "basket"} />
            </span>
            {full ? (
              <span className="nm">{t("sp.allIn")}</span>
            ) : (
              <span className="nm">
                <span aria-hidden="true">
                  {t("sp.left")}&nbsp;
                  <b>
                    <Roll text={String(left)} />
                  </b>
                </span>
                <span className="sr-only">{t("sp.leftAria", { n: left })}</span>
              </span>
            )}
          </div>
          <div className="s2" aria-hidden={!alt}>
            <span className="okc">
              <I n="check" w="bold" />
            </span>
            <span className="nm">{shown?.name}</span>
            {shown?.price != null && <span className="add">+{eur(shown.price)}</span>}
          </div>
        </div>
        <div className="sb-sum">
          <span aria-hidden="true">
            <Roll text={eur(cart)} />
          </span>
          <span className="sr-only">{t("sp.cartAria", { cart: eur(cart) })}</span>
        </div>
      </div>

      {recipes.length > 0 && <RecipeLine names={recipes} />}

      <div className="sb-pg" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={t("sp.progress", { done, n: total })}>
        <i className="fl" style={{ width: `${pct * 100}%` }} />
        {marks.map((m) => (
          <span key={m} className={`sb-mk${pct >= m ? " on" : ""}`} style={{ left: `${m * 100}%` }} />
        ))}
        <span className={`hd${done === 0 || full ? " off" : ""}`} style={{ left: `${pct * 100}%` }}>
          {pulse > 0 && <i key={pulse} className="rp" />}
        </span>
      </div>
    </div>
  );
}
