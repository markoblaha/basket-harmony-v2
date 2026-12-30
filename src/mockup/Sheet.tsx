/**
 * Spodný panel z mockupu (prototyp/src/ui.jsx Sheet): stmavené pozadie, úchyt na potiahnutie nadol,
 * zatvorenie ťukom vedľa alebo klávesou Escape. Vykreslí sa nad celou appkou (portál do <body>).
 * --kb = výška klávesnice iPhonu, aby tlačidlo dole nezakryla.
 * Jediný spodný panel appky (BottomSheet a Sheet v components/ sú len obaly okolo neho).
 *
 * Prístupnosť (VoiceOver): po otvorení prejde fokus do panela (ak si ho nevzalo pole s autoFocus),
 * appka pod ním a nižšie panely dostanú `inert` (čítačka ani klávesnica sa k nim nedostanú),
 * prvé tlačidlo je neviditeľné „Zavrieť“ a po zatvorení sa fokus vráti tam, odkiaľ sa panel otvoril.
 * Escape zatvára len najvrchnejší panel.
 *
 * `app`: obsah v staršom dizajne appky (BottomSheet, Sheet v components/). Rám, ťah a hlavička sú rovnaké,
 * len obal nemá triedu .bhm – inak by sa obsah bil s rovnako pomenovanými triedami mockupu (btn, card, row, seg…).
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cover } from "@/components/cover";
import { reduceMotion } from "@/components/motion";
import { t } from "@/i18n";

export function useKeyboardHeight(active: boolean) {
  const [kb, setKb] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!active || !vv) return;
    const f = () => setKb(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)));
    f();
    vv.addEventListener("resize", f);
    vv.addEventListener("scroll", f);
    return () => {
      vv.removeEventListener("resize", f);
      vv.removeEventListener("scroll", f);
    };
  }, [active]);
  return kb;
}

/** Odchod panela v ms – rovnako ako --sheet-out v glass.css. */
export const SHEET_OUT = 280;

/** Otvorené panely od spodného po vrchný – Escape a `inert` sa týkajú len vrchného. */
const stack: HTMLElement[] = [];

/** Neviditeľné pre oko, dostupné pre čítačku (inline, aby ho neprebili štýly tlačidiel). */
const SR_ONLY: CSSProperties = {
  position: "absolute", width: 1, height: 1, padding: 0, margin: -1, overflow: "hidden",
  clip: "rect(0 0 0 0)", clipPath: "inset(50%)", whiteSpace: "nowrap", border: 0, minHeight: 0,
};

export function Sheet({
  open, onClose, children, cls = "", label, dismissible = true, app = false,
}: { open: boolean; onClose: () => void; children: ReactNode; cls?: string; label: string; dismissible?: boolean; app?: boolean }) {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);
  // Ťah úchytom: posúva sa priamo panel (bez prekreslenia obsahu Reactom pri každom pohybe prsta).
  const drag = useRef<{ y: number; dy: number; t: number; v: number } | null>(null);
  const ovlEl = useRef<HTMLDivElement>(null);
  const sheetEl = useRef<HTMLDivElement>(null);
  const scrimEl = useRef<HTMLDivElement>(null);
  // Počas odchodu ostane posledný obsah (rodič ho často pri zatvorení už zmaže).
  const shown = useRef(children);
  if (open) shown.current = children;
  const kb = useKeyboardHeight(mounted);
  // Klávesnica iPhonu zmení výšku panela naraz. Panel sa preto na nové miesto dokĺže (vlastnosť translate – otvorenie
  // a ťah používajú transform, takže sa navzájom nerušia).
  const kbWas = useRef({ kb, h: 0 });
  if (kbWas.current.kb !== kb) kbWas.current = { kb, h: sheetEl.current?.offsetHeight ?? 0 };
  useLayoutEffect(() => {
    const el = sheetEl.current;
    const was = kbWas.current.h;
    if (!el || !was || drag.current || reduceMotion()) return;
    const d = el.offsetHeight - was;
    if (Math.abs(d) > 2) el.animate([{ translate: `0 ${d}px` }, { translate: "0 0" }], { duration: 300, easing: "cubic-bezier(.32,.72,0,1)" });
  }, [kb]);
  const close = useCallback(() => dismissible && onClose(), [dismissible, onClose]);

  useEffect(() => {
    if (open) {
      setMounted(true);
      setClosing(false);
      if (sheetEl.current) sheetEl.current.style.transform = "";
      if (scrimEl.current) scrimEl.current.style.opacity = "";
      return;
    }
    if (!mounted) return;
    setClosing(true);
    const tm = setTimeout(() => {
      setMounted(false);
      setClosing(false);
    }, SHEET_OUT);
    return () => clearTimeout(tm);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    const f = (e: KeyboardEvent) => e.key === "Escape" && stack[stack.length - 1] === ovlEl.current && close();
    window.addEventListener("keydown", f);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", f);
      document.body.style.overflow = overflow;
    };
  }, [open, close]);

  // Fokus a `inert`: od otvorenia až po koniec odchodovej animácie.
  useEffect(() => {
    const ovl = ovlEl.current;
    if (!mounted || !ovl) return;
    const back = document.activeElement as HTMLElement | null;
    stack.push(ovl);
    const below = [document.getElementById("root"), ...document.querySelectorAll<HTMLElement>("body > .bhm-ovl")].filter(
      (el): el is HTMLElement => !!el && el !== ovl,
    );
    const uncover = cover(below);
    const raf = requestAnimationFrame(() => {
      const el = sheetEl.current;
      if (el && !el.contains(document.activeElement)) el.focus({ preventScroll: true });
    });
    return () => {
      cancelAnimationFrame(raf);
      stack.splice(stack.indexOf(ovl), 1);
      uncover();
      if (back?.isConnected && !back.closest("[inert]")) back.focus({ preventScroll: true });
    };
  }, [mounted]);

  if (!mounted) return null;
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (!dismissible) return;
    drag.current = { y: e.clientY, dy: 0, t: e.timeStamp, v: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const el = sheetEl.current;
    if (!d || !el) return;
    const dy = Math.max(0, e.clientY - d.y);
    const dt = e.timeStamp - d.t;
    if (dt > 0) d.v = (dy - d.dy) / dt;
    d.dy = dy;
    d.t = e.timeStamp;
    el.style.transition = "none";
    el.style.transform = `translateY(${dy}px)`;
    if (scrimEl.current) scrimEl.current.style.opacity = String(Math.max(0.2, 1 - dy / Math.max(1, el.offsetHeight)));
  };
  const up = () => {
    const d = drag.current;
    const el = sheetEl.current;
    drag.current = null;
    if (!d || !el) return;
    // ďaleko alebo rýchly švih nadol = zavrieť (animácia pokračuje z miesta, kde je prst)
    if (d.dy > 90 || (d.v > 0.5 && d.dy > 20)) onClose();
    else {
      el.style.transition = "transform var(--sheet-in) var(--sheet-ease)";
      el.style.transform = "";
      if (scrimEl.current) scrimEl.current.style.opacity = "";
    }
  };
  return createPortal(
    <div ref={ovlEl} className={app ? "bhm-ovl app-ovl" : "bhm bhm-ovl"} style={{ "--kb": `${kb}px` } as CSSProperties}>
      <div className={`sheetw${closing ? " out" : ""}`}>
        <div ref={scrimEl} className="scrim" onClick={close} aria-hidden="true" />
        <div ref={sheetEl} className={`sheet ${cls}`} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
          <div className="grabz" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-hidden="true">
            <div className="grab" />
          </div>
          {dismissible && (
            <button type="button" style={SR_ONLY} onClick={onClose}>
              {t("common.close")}
            </button>
          )}
          {shown.current}
        </div>
      </div>
    </div>,
    document.body,
  );
}
