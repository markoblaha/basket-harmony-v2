/**
 * Všeobecný názov pri pridávaní („korenie“): okno s bublinami druhov, najčastejší prvý a väčší, dole „Nechať len Korenie“.
 * Nič sa nestratí – ťuk mimo okna alebo Esc pridá názov tak, ako bol napísaný. Okno je vo viditeľnej časti obrazovky
 * nad klávesnicou a neberie poľu fokus (inak iPhone zavrie klávesnicu a okno pridávania).
 */
import { Fragment, useEffect, useRef, useState, type CSSProperties, type SyntheticEvent } from "react";
import { createPortal } from "react-dom";
import { t } from "@/i18n";
import { E, I } from "@/mockup/ui";

export type GeneralOption = { name: string; categoryId: string | null; emoji: string; price: string | null; bought: boolean };

export function GeneralPick({ name, emoji, options, onPick, onKeep }: { name: string; emoji: string; options: GeneralOption[]; onPick: (o: GeneralOption) => void; onKeep: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const keepRef = useRef(onKeep);
  keepRef.current = onKeep;
  const [vv, setVv] = useState<{ top: number; h: number } | null>(null);
  useEffect(() => {
    const v = window.visualViewport;
    if (!v) return;
    const up = () => setVv({ top: Math.round(v.offsetTop), h: Math.round(v.height) });
    up();
    v.addEventListener("resize", up);
    v.addEventListener("scroll", up);
    return () => {
      v.removeEventListener("resize", up);
      v.removeEventListener("scroll", up);
    };
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const inside = box.current?.contains(document.activeElement);
      if (e.key === "Escape" || (e.key === "Enter" && !inside)) {
        // Enter v poli = nechať, čo je napísané (na tlačidle v okne platí to tlačidlo)
        e.preventDefault();
        e.stopPropagation();
        keepRef.current();
      } else if (e.key === "Tab" && !inside) {
        e.preventDefault();
        box.current?.querySelector("button")?.focus();
      }
    };
    document.addEventListener("keydown", key, true);
    return () => document.removeEventListener("keydown", key, true);
  }, []);
  const hold = (e: SyntheticEvent) => e.preventDefault();
  return createPortal(
    <div className="bhm bhm-ovl gk-ovl" style={vv ? { top: vv.top, height: vv.h } : undefined} onPointerDown={hold} onMouseDown={hold}>
      <div className="gk-scrim" aria-hidden="true" onClick={onKeep} />
      <div ref={box} className="gk" role="dialog" aria-modal="true" aria-labelledby="gk-t">
        <div className="gk-h">
          <span className="th">
            <E k={emoji} s={34} />
          </span>
          <div className="grow">
            <b id="gk-t" aria-live="polite">
              {name}
            </b>
            <small>{t("gk.which")}</small>
          </div>
        </div>
        <div className="gk-b">
          {options.map((o, i) => (
            <Fragment key={o.name}>
              {i > 0 && options[i - 1]!.bought && !o.bought && <h3 className="gk-more">{t("gk.more")}</h3>}
              <button type="button" className={`gk-o${i === 0 ? " top" : ""}`} style={{ "--i": Math.min(i, 9) } as CSSProperties} onClick={() => onPick(o)}>
                <E k={o.emoji} s={i === 0 ? 38 : 28} />
                <span className="gk-x">
                  {i === 0 && <em>{t(o.bought ? "gk.yours" : "gk.common")}</em>}
                  <b>{o.name}</b>
                  {o.price && <small>{o.price}</small>}
                </span>
                {i === 0 && <I n="plus" w="bold" />}
              </button>
            </Fragment>
          ))}
        </div>
        <button type="button" className="btn gk-keep" onClick={onKeep}>
          {t("gk.keep", { name })}
        </button>
      </div>
    </div>,
    document.body,
  );
}
