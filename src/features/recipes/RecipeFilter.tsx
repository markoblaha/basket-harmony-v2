/**
 * Hľadanie a filter receptov (bod 13, pokyn majiteľa 16. 12.): pole hľadania s tlačidlom filtra, pod ním zapnuté
 * voľby ako bubliny s × nad výsledkami. Pole a podkategórie sa pri posúvaní prilepia pod hornú lištu (13C); zapnuté
 * voľby nie (prilepený pás by mal tri riadky) – filter vtedy ukazuje odznak s počtom.
 * Zoradenie (Z toho, čo mám / Najrýchlejšie / Najlacnejšie) je vo filtri – prilepený pás tak má najviac dva riadky.
 * Rovnaký pás je na hlavnej stránke Receptov aj v kategóriách; filter je jeden spoločný (filter.ts).
 */
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { t, tn, type Key } from "@/i18n";
import { I } from "@/mockup/ui";
import { Btn } from "@/mockup/kit";
import { Sheet } from "@/mockup/Sheet";
import { useTheme } from "@/theme/ThemeProvider";
import {
  EMPTY,
  MAIN_ALLERGENS,
  MEAT_OPTS,
  MORE_ALLERGENS,
  TIMES,
  activeCount,
  useRecipeFilter,
  type RFilter,
  type RSort,
} from "./filter";
import type { Allergen } from "./foods";

const SORTS: [RSort, Key][] = [
  ["have", "rk.sortHave"],
  ["fast", "rk.sortFast"],
  ["cheap", "rk.sortCheap"],
];
const timeLabel = (n: number) =>
  n >= 60 && n % 60 === 0 ? t("rf.upToH", { n: n / 60 }) : t("rc.upTo", { n });
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const toggle = <T,>(list: T[], v: T) =>
  list.includes(v) ? list.filter((x) => x !== v) : [...list, v];

/** Zapnuté voľby filtra ako bubliny; ťuk na × danú voľbu vypne. */
function activeChips(
  f: RFilter,
  set: (f: RFilter) => void,
): { k: string; label: string; off: () => void }[] {
  const out: { k: string; label: string; off: () => void }[] = [];
  if (f.sort !== "have")
    out.push({
      k: "sort",
      label: t(SORTS.find((s) => s[0] === f.sort)![1]),
      off: () => set({ ...f, sort: "have" }),
    });
  if (f.time)
    out.push({
      k: "time",
      label: timeLabel(f.time),
      off: () => set({ ...f, time: null }),
    });
  for (const d of f.diff)
    out.push({
      k: `d${d}`,
      label: t(`rc.diff.${d}` as Key),
      off: () => set({ ...f, diff: f.diff.filter((x) => x !== d) }),
    });
  if (f.meat)
    out.push({
      k: "meat",
      label: t(`rc.meat.${f.meat}` as Key),
      off: () => set({ ...f, meat: null }),
    });
  for (const a of f.free)
    out.push({
      k: `a${a}`,
      label: t(`rf.free.${a}` as Key),
      off: () => set({ ...f, free: f.free.filter((x) => x !== a) }),
    });
  return out;
}

/** Pás hľadania: pole + filter, zapnuté voľby a (v kategórii) podkategórie. Lepí sa pod hornú lištu. */
export function RecipeSearchBar({
  q,
  onQ,
  placeholder,
  onSubmit,
  onVoice,
  count,
  children,
}: {
  q: string;
  onQ: (v: string) => void;
  placeholder: string;
  onSubmit?: () => void;
  onVoice?: () => void;
  /** Koľko receptov by ukázal daný filter (číslo na tlačidle v okne filtra). */
  count: (f: RFilter) => number | null;
  children?: ReactNode;
}) {
  const g = useTheme().style === "glass";
  const [f, setF] = useRecipeFilter();
  const [open, setOpen] = useState(false);
  const n = activeCount(f);
  const chips = activeChips(f, setF);

  // Prilepenie: výška hornej lišty (mení sa s výrezom displeja) a stav „prilepené“ pre pozadie pásu.
  const bar = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(56);
  const [stuck, setStuck] = useState(false);
  useLayoutEffect(() => {
    const m = () =>
      setTop(
        Math.round(
          document.querySelector(".bhm-top")?.getBoundingClientRect().height ??
            56,
        ),
      );
    m();
    window.addEventListener("resize", m);
    return () => window.removeEventListener("resize", m);
  }, []);
  useEffect(() => {
    const el = mark.current;
    if (!el || typeof IntersectionObserver !== "function") return;
    const io = new IntersectionObserver(
      ([e]) =>
        setStuck(
          !!e && !e.isIntersecting && e.boundingClientRect.top < top + 1,
        ),
      { rootMargin: `-${top + 1}px 0px 0px 0px` },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [top]);

  // Pri písaní sa spodná lišta skryje (inak by sa pri posúvaní výsledkov ukázala nad klávesnicou – bod 13).
  useEffect(() => () => document.body.classList.remove("kb-typing"), []);
  const typing = (on: boolean) =>
    document.body.classList.toggle("kb-typing", on);

  return (
    <>
      <div ref={mark} className="rfb-mark" aria-hidden="true" />
      <div
        ref={bar}
        className={`bhm rfb${stuck ? " stuck" : ""}`}
        style={{ top }}
      >
        <div className="rfb-in">
          <div className="rfb-row">
            <form
              className={`search${g ? " glass2" : ""}`}
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                onSubmit?.();
                e.currentTarget.querySelector("input")?.blur();
              }}
            >
              <I n="magnifying-glass" w="bold" />
              <input
                value={q}
                onChange={(e) => onQ(e.target.value)}
                onFocus={() => typing(true)}
                onBlur={() => typing(false)}
                placeholder={placeholder}
                enterKeyHint="search"
                autoComplete="off"
                aria-label={placeholder}
              />
              {q ? (
                <button
                  type="button"
                  className="m soft"
                  onClick={() => onQ("")}
                  aria-label={t("rk.clear")}
                >
                  <I n="x" w="bold" />
                </button>
              ) : (
                onVoice && (
                  <button
                    type="button"
                    className="m"
                    onClick={onVoice}
                    aria-label={t("rc.voiceSearch")}
                  >
                    <I n="microphone" />
                  </button>
                )
              )}
            </form>
            <button
              type="button"
              className={`rfb-btn${g ? " glass2" : ""}${n ? " on" : ""}`}
              onClick={() => setOpen(true)}
              aria-haspopup="dialog"
              aria-label={n ? t("rf.openOn", { n }) : t("rf.open")}
            >
              <I n="sliders-horizontal" />
              {n > 0 && <i aria-hidden="true">{n}</i>}
            </button>
          </div>
          {children}
        </div>
      </div>
      {chips.length > 0 && (
        <div className="bhm rfb-act">
          <div className="rfb-in">
            <div className="chips rfb-on" aria-label={t("rf.activeAria")}>
              {chips.map((c) => (
                <button
                  type="button"
                  key={c.k}
                  className="chip on"
                  onClick={c.off}
                  aria-label={t("rf.offAria", { name: c.label })}
                >
                  {c.label}
                  <I n="x" w="bold" />
                </button>
              ))}
              {chips.length > 1 && (
                <button
                  type="button"
                  className="chip rfb-clear"
                  onClick={() => setF(EMPTY)}
                >
                  {t("rf.clearAll")}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      <FilterSheet
        open={open}
        value={f}
        count={count}
        onClose={() => setOpen(false)}
        onApply={(v) => (setF(v), setOpen(false))}
      />
    </>
  );
}

/** Okno filtra: voľby sa menia nanečisto, „Ukázať N receptov“ ich použije. */
function FilterSheet({
  open,
  value,
  count,
  onClose,
  onApply,
}: {
  open: boolean;
  value: RFilter;
  count: (f: RFilter) => number | null;
  onClose: () => void;
  onApply: (f: RFilter) => void;
}) {
  const [d, setD] = useState(value);
  const [more, setMore] = useState(false);
  useEffect(() => {
    if (open) {
      setD(value);
      setMore(value.free.some((a) => MORE_ALLERGENS.includes(a)));
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = open ? count(d) : null;
  const opt = (
    on: boolean,
    label: string,
    onClick: () => void,
    key: string,
  ) => (
    <button
      type="button"
      key={key}
      className={`chip plain${on ? " on" : ""}`}
      aria-pressed={on}
      onClick={onClick}
    >
      {label}
    </button>
  );
  const alg = (a: Allergen) =>
    opt(
      d.free.includes(a),
      cap(t(`kb.al.${a}` as Key)),
      () => setD({ ...d, free: toggle(d.free, a) }),
      a,
    );

  return (
    <Sheet open={open} onClose={onClose} label={t("rf.title")} cls="rfs">
      <div className="sh-head">
        <div className="grow">
          <h2>{t("rf.title")}</h2>
          <p className="meta">{t("rf.sub")}</p>
        </div>
      </div>
      <div className="sh-body rfs-b">
        <span className="k">{t("rf.sort")}</span>
        <div className="seg" role="radiogroup" aria-label={t("rf.sort")}>
          {SORTS.map(([k, l]) => (
            <button
              type="button"
              role="radio"
              aria-checked={d.sort === k}
              key={k}
              className={d.sort === k ? "on" : ""}
              onClick={() => setD({ ...d, sort: k })}
            >
              {t(l)}
            </button>
          ))}
        </div>
        <span className="k">{t("rf.time")}</span>
        <div className="rfs-o">
          {TIMES.map((m) =>
            opt(
              d.time === m,
              timeLabel(m),
              () => setD({ ...d, time: d.time === m ? null : m }),
              `t${m}`,
            ),
          )}
        </div>
        <span className="k">{t("rf.diff")}</span>
        <div className="rfs-o">
          {([1, 2, 3] as const).map((x) =>
            opt(
              d.diff.includes(x),
              t(`rc.diff.${x}` as Key),
              () => setD({ ...d, diff: toggle(d.diff, x) }),
              `d${x}`,
            ),
          )}
        </div>
        <span className="k">{t("rf.meat")}</span>
        <div className="rfs-o">
          {MEAT_OPTS.map((m) =>
            opt(
              d.meat === m,
              t(`rc.meat.${m}` as Key),
              () => setD({ ...d, meat: d.meat === m ? null : m }),
              m,
            ),
          )}
        </div>
        <span className="k">{t("rf.free")}</span>
        <div className="rfs-o">
          {MAIN_ALLERGENS.map(alg)}
          {more ? (
            MORE_ALLERGENS.map(alg)
          ) : (
            <button
              type="button"
              className="chip plain rfs-more"
              onClick={() => setMore(true)}
            >
              {t("rf.moreAlg", { n: MORE_ALLERGENS.length })}
            </button>
          )}
        </div>
        <p className="rfs-note">{t("rf.note")}</p>
      </div>
      <div className="sh-foot rfs-f">
        <Btn
          cls="soft"
          onClick={() => setD(EMPTY)}
          disabled={activeCount(d) === 0}
        >
          {t("rf.reset")}
        </Btn>
        <Btn cls="pri" onClick={() => onApply(d)} disabled={n === 0}>
          {n === null
            ? t("rf.show")
            : n === 0
              ? t("rf.none")
              : tn("rf.showN", n)}
        </Btn>
      </div>
    </Sheet>
  );
}
