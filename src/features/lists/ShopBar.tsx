/**
 * Lišta aktívneho nákupu (návrh „jeden systém“, 15. 12.). Každý údaj raz a každý tvar s jedným významom:
 *  - kruh = položky (koľko z koľkých je v košíku),
 *  - text pri ňom = peniaze (v košíku ~X €, ešte ~Y € + koľko položiek nemá cenu – nič si nevymýšľa),
 *  - čiara = trasa obchodu: úseky sú oddelenia v poradí, v akom nimi prechádzaš, aktuálne je zvýraznené,
 *  - čipy receptov (pri 2 a viac receptoch) = legenda značiek a filter: ťuk zvýrazní suroviny receptu.
 * Nič sa nehýbe samo (bez bežiaceho textu); pri vložení položky sa text peňazí na chvíľu vymení za „✓ Chlieb +1,09 €“.
 * Štýly: src/styles/shopbar.css.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { t, tn } from "@/i18n";
import { I } from "@/mockup/ui";
import { StoreTile, eur } from "@/mockup/kit";
import { RecipeMark, type TripRecipe } from "./recipeMarks";
import { splitDish } from "@/lib/dishName";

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

/** Úsek trasy: oddelenie, koľko v ňom položiek a koľko z nich už je v košíku. */
export type RouteSeg = { cat: string; name: string; n: number; done: number };

export type JustAdded = { key: string; name: string; price: number | null };

export function ShopBar({
  storeKey,
  storeLabel,
  recipes,
  startedAt,
  done,
  total,
  cart,
  rest,
  restNoPrice,
  route,
  focus,
  onFocus,
  added,
  wake,
  help,
  onEdit,
  onClose,
}: {
  storeKey: string | null;
  /** Obchod, inak názov zoznamu. */
  storeLabel: string;
  /** Recepty nákupu so značkami – čipy (len pri 2 a viac). */
  recipes: TripRecipe[];
  startedAt: string;
  done: number;
  total: number;
  /** Suma v košíku (odhad položiek s cenou). */
  cart: number;
  /** Odhad ešte nekúpených položiek s cenou (null = žiadna nekúpená nemá cenu). */
  rest: number | null;
  /** Koľko nekúpených položiek nemá cenu. */
  restNoPrice: number;
  /** Oddelenia v poradí trasy. */
  route: RouteSeg[];
  /** Recept, ktorého suroviny sú zvýraznené (null = všetky). */
  focus: string | null;
  onFocus: (name: string | null) => void;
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

  // potvrdenie vloženej položky (1,8 s) a pruženie kruhu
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

  const anyPrice = cart > 0 || rest != null;
  const cur = route.find((r) => r.done < r.n);
  const restText = [rest != null && !full ? t("sp.restEur", { eur: eur(rest) }) : null, restNoPrice ? tn("sp.restNoPrice", restNoPrice) : null].filter(Boolean).join(" · ");
  return (
    <div className={`sbar card${full ? " full" : ""}`}>
      <div className="sb-top">
        <div className="sb-l1">
          <span className="live" aria-hidden="true" />
          {storeKey && <StoreTile k={storeKey} n={storeLabel} s={20} />}
          <b className="sb-store">{storeLabel}</b>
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
      {/* kruh = položky; vedľa peniaze */}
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
              {full ? (
                <span className="nm">{t("sp.allIn")}</span>
              ) : anyPrice ? (
                <span className="nm">
                  <b aria-hidden="true">
                    <Roll text={`~${eur(cart)}`} />
                  </b>
                  <small aria-hidden="true">{t("sp.cartLbl")}</small>
                  <span className="sr-only">{t("sp.cartAria", { cart: eur(cart) })}</span>
                </span>
              ) : (
                <span className="nm np">{t("sp.noPricesYet")}</span>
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
          {full ? (
            anyPrice ? <span className="sb-rest">{t("sp.cartAria", { cart: eur(cart) })}</span> : null
          ) : restText ? (
            <span className="sb-rest">{restText}</span>
          ) : null}
        </div>
      </div>
      {/* čiara = trasa: oddelenia v poradí, šírka podľa počtu položiek */}
      {route.length > 1 && (
        <div className="sb-route" role="img" aria-label={t("sp.routeAria", { name: cur?.name ?? "", done: route.filter((r) => r.done >= r.n).length, n: route.length })}>
          {route.map((r) => (
            <span key={r.cat} className={`sg${r.done >= r.n ? " fin" : ""}${r === cur ? " cur" : ""}`} style={{ flexGrow: r.n }}>
              <i style={{ width: `${(r.done / r.n) * 100}%` }} />
            </span>
          ))}
        </div>
      )}
      {cur && route.length > 1 && (
        <div className="sb-now">
          <span>{t("sp.routeNow", { name: cur.name })}</span>
          {route[route.indexOf(cur) + 1] ? <span className="nx">{t("sp.routeNext", { name: route[route.indexOf(cur) + 1]!.name })}</span> : null}
        </div>
      )}
      {/* recepty: legenda značiek a filter (ťuk zvýrazní suroviny receptu, druhý ťuk zruší) */}
      {recipes.length > 1 && (
        <div className="sb-chips" role="group" aria-label={t("sp.recipes", { names: recipes.map((r) => r.name).join(", ") })}>
          {recipes.map((r) => (
            <button key={r.name} type="button" className={`sb-chip${focus === r.name ? " on" : ""}`} aria-pressed={focus === r.name} onClick={() => onFocus(focus === r.name ? null : r.name)}>
              <RecipeMark r={r} />
              <span className="nm">{splitDish(r.name, 0).main}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
