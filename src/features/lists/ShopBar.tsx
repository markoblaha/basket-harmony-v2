/**
 * Lišta aktívneho nákupu (návrh 1B, schválený 1. 12.): kruh s počtom v košíku, obchod so živým časom nákupu,
 * koľko ešte zostáva a suma; pod tým súvislá lišta postupu vo farbe témy (bez oddelení – postup = vložené / všetky,
 * v akomkoľvek poradí, s míľnikmi 25/50/75 %). Pri vložení položky sa riadok so stavom na chvíľu vymení za
 * potvrdenie „✓ Chlieb +1,09 €“, kruh pruží a svetelná hlava lišty vyšle vlnu. Ťuknutím na lištu (alebo na štítok
 * s počtom receptov) sa tesne pod lištou postupu vysunú recepty nákupu s ich značkami (recipeMarks.tsx); dlhé sa posúvajú.
 * Rozloženie (15. 12., pokyn majiteľa „natlačené na seba“): hore celý názov nákupu a akcie, v strede kruh, zostáva + čas
 * a suma v košíku, dole lišta postupu so štítkom receptov.
 * Štýly: src/styles/shopbar.css.
 */
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { t } from "@/i18n";
import { I } from "@/mockup/ui";
import { StoreTile, eur } from "@/mockup/kit";
import { RecipeMark, type TripRecipe } from "./recipeMarks";

const R = 27;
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
 * Recepty nákupu v jednom riadku (značka + názov). Keď sa nezmestia, riadok po chvíli pokojne prejde doľava a plynule
 * nadviaže od začiatku (ako dlhý názov skladby), s prestávkou na začiatku; ťuknutím sa zastaví. Beží len keď je
 * riadok vysunutý; pri „Obmedziť pohyb“ sa neposúva. Čítačka dostane zoznam receptov raz.
 */
function RecipeLine({ recipes, active }: { recipes: TripRecipe[]; active: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLSpanElement>(null);
  const one = useRef<HTMLSpanElement>(null);
  const anim = useRef<Animation | null>(null);
  const [moving, setMoving] = useState(false);
  const sig = recipes.map((r) => r.name).join("|");
  useLayoutEffect(() => {
    const b = box.current,
      r = row.current,
      x = one.current;
    if (!b || !r || !x || !active) return;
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
      // posun o celý obsah + medzeru (druhá kópia nadviaže), ~32 px/s, na začiatku 2,5 s prestávka
      const dx = w + GAP,
        move = (dx / 32) * 1000,
        hold = 2500,
        dur = move + hold;
      anim.current = r.animate([{ transform: "translateX(0)" }, { transform: "translateX(0)", offset: hold / dur }, { transform: `translateX(${-dx}px)` }], {
        duration: dur,
        iterations: Infinity,
        easing: "linear",
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(b);
    return () => {
      ro.disconnect();
      anim.current?.cancel();
      anim.current = null;
    };
  }, [sig, active]);
  const toggle = (e: MouseEvent) => {
    const a = anim.current;
    if (!a) return;
    e.stopPropagation();
    if (a.playState === "paused") a.play();
    else a.pause();
  };
  const items = recipes.map((r) => (
    <span key={r.name} className="ri">
      <RecipeMark r={r} />
      {r.name}
    </span>
  ));
  return (
    <div ref={box} className={`sb-rcb${moving ? " mv" : ""}`} onClick={toggle}>
      <span className="sr-only">{t("sp.recipes", { names: recipes.map((r) => r.name).join(", ") })}</span>
      <span ref={row} className="sb-rct" aria-hidden="true">
        <span ref={one} className="cp1">
          {items}
        </span>
        {moving && <span className="cp1">{items}</span>}
      </span>
    </div>
  );
}
const GAP = 28;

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
  onEdit,
  onClose,
}: {
  storeKey: string | null;
  /** Obchod, inak názov zoznamu. */
  storeLabel: string;
  /** Recepty nákupu so značkami (vysúvací riadok pod lištou postupu). */
  recipes: TripRecipe[];
  startedAt: string;
  done: number;
  total: number;
  /** Suma v košíku (odhad). */
  cart: number;
  /** Práve vložená položka – na chvíľu ju ukáže namiesto stavu. */
  added: JustAdded | null;
  wake: boolean;
  help: ReactNode;
  /** Upraviť zoznam počas nákupu (doplniť položku, zmeniť množstvo). */
  onEdit: () => void;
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

  // recepty sa vysunú ťuknutím na lištu (tlačidlá v nej si ťuknutie nechajú)
  const [open, setOpen] = useState(false);
  const canOpen = recipes.length > 0;
  const onCard = (e: MouseEvent) => {
    if (!canOpen || (e.target as HTMLElement).closest("button, a")) return;
    setOpen((o) => !o);
  };

  const marks = [0.25, 0.5, 0.75];
  return (
    <div className={`sbar card${full ? " full" : ""}${canOpen ? " can" : ""}${open ? " open" : ""}`} onClick={onCard}>
      {/* hore: celý názov nákupu (až 2 riadky) a akcie – názov už nesúperí s kruhom o miesto */}
      <div className="sb-top">
        <div className="sb-l1">
          <span className="live" aria-hidden="true" />
          {storeKey && <StoreTile k={storeKey} n={storeLabel} s={20} />}
          <b className="sb-store">{storeLabel}</b>
        </div>
        <div className="sb-act">
          {help}
          <button type="button" className="ib sb-ed" onClick={onEdit} aria-label={t("sp.editList")} title={t("sp.editList")}>
            <I n="pencil-simple" w="bold" />
          </button>
          <button type="button" className="ib sb-x" onClick={onClose} aria-label={t("sp.close")}>
            <I n="x" w="bold" />
          </button>
        </div>
      </div>
      {/* stred: kruh s počtom, koľko zostáva (pod tým čas), vpravo suma v košíku */}
      <div className="sb-row">
        <div className={`sb-ring${pulse ? (pulse % 2 ? " bump-a" : " bump-b") : ""}`} role="img" aria-label={t("sp.progress", { done, n: total })}>
          <svg viewBox="0 0 64 64" aria-hidden="true">
            <defs>
              <linearGradient id="sb-rg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" className="s1" />
                <stop offset="1" className="s2" />
              </linearGradient>
            </defs>
            <circle className="rt" cx="32" cy="32" r={R} fill="none" strokeWidth="6" />
            <circle
              className="rf"
              cx="32"
              cy="32"
              r={R}
              fill="none"
              strokeWidth="6"
              strokeLinecap="round"
              stroke="url(#sb-rg)"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - pct)}
            />
            <g className={`kb${done === 0 || full ? " off" : ""}`} style={{ transform: `rotate(${pct * 360}deg)` }}>
              <circle cx={32 + R} cy="32" r="4.6" />
            </g>
          </svg>
          <span className="disc" aria-hidden="true" />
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
        <div className="sb-mid">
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
          <span className="tm">
            <I n="timer" w="bold" />
            <span aria-hidden="true">{elapsed}</span>
            <span className="sr-only">{t("sp.elapsed", { time: elapsed })}</span>
            {wake && (
              <span className="wk" title={t("sp.wake")}>
                <I n="sun" />
                <span className="sr-only">{t("sp.wake")}</span>
              </span>
            )}
          </span>
        </div>
        <div className="sb-sum">
          <b aria-hidden="true">
            <Roll text={eur(cart)} />
          </b>
          <small aria-hidden="true">{t("sp.cartLbl")}</small>
          <span className="sr-only">{t("sp.cartAria", { cart: eur(cart) })}</span>
        </div>
      </div>
      <div className="sb-pgr">
        <div className="sb-pg" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={t("sp.progress", { done, n: total })}>
          <i className="fl" style={{ width: `${pct * 100}%` }} />
          {marks.map((m) => (
            <span key={m} className={`sb-mk${pct >= m ? " on" : ""}`} style={{ left: `${m * 100}%` }} />
          ))}
          <span className={`hd${done === 0 || full ? " off" : ""}`} style={{ left: `${pct * 100}%` }}>
            {pulse > 0 && <i key={pulse} className="rp" />}
          </span>
        </div>
        {canOpen && (
          <button
            type="button"
            className="sb-rcn"
            aria-expanded={open}
            aria-controls="sb-rcw"
            aria-label={t(open ? "sp.recipesHide" : "sp.recipesShow", {
              n: recipes.length,
            })}
            onClick={() => setOpen((o) => !o)}
          >
            <I n="cooking-pot" w="bold" />
            {recipes.length}
            <I n="caret-down" w="bold" />
          </button>
        )}
      </div>

      {canOpen && (
        <div id="sb-rcw" className="sb-rcw" aria-hidden={!open}>
          <div className="sb-rci">
            <RecipeLine recipes={recipes} active={open} />
          </div>
        </div>
      )}
    </div>
  );
}
