/**
 * Stavebné prvky prenesené z mockupu 1:1 (prototyp/src/ui.jsx). Štýly sú v src/mockup/mockup.css
 * (vygenerované z prototyp/css) a platia len vo vnútri obalu <div className="bhm">.
 * Texty idú cez t(), dáta z features/*\/api.ts.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { shortDish, splitDish, titleSize } from "@/lib/dishName";
import { useNavigate } from "react-router";
import { useAuth, useUserId } from "@/features/auth/AuthProvider";
import { useProfiles } from "@/features/household/api";
import { t } from "@/i18n";
import { ICONS } from "./icons";
import { EXTRA_ICONS } from "./icons-extra";
import { memberColor } from "./kit";
import { useUnread } from "@/features/more/notif";

/** Ikona Phosphor. w = fill | bold | regular (ako v mockupe). */
export function I({ n, w = "fill", s, cls = "" }: { n: string; w?: "fill" | "bold" | "regular"; s?: number; cls?: string }) {
  const key = w === "fill" ? n : `${n}:${w}`;
  const svg = ICONS[key] ?? EXTRA_ICONS[key] ?? ICONS[n] ?? EXTRA_ICONS[n] ?? "";
  return (
    <span className={`ico ${cls}`} style={s ? { width: s, height: s } : undefined} aria-hidden="true">
      <svg viewBox="0 0 256 256" dangerouslySetInnerHTML={{ __html: svg }} />
    </span>
  );
}

/** 3D emoji (Fluent) – obrázok z public/mk/em. */
export function E({ k, s, cls = "" }: { k: string; s?: number; cls?: string }) {
  return <span className={`em em-${k} ${cls}`} style={s ? { width: s, height: s } : undefined} aria-hidden="true" />;
}

/** Okrúhle tlačidlo s ikonou v hlavičke. */
export function IB({ n, w = "bold", onClick, label, cls = "" }: { n: string; w?: "fill" | "bold" | "regular"; onClick?: () => void; label: string; cls?: string }) {
  return (
    <button type="button" className={`ib ${cls}`} onClick={onClick} aria-label={label}>
      <I n={n} w={w} />
    </button>
  );
}

/** Prepínač ako v mockupe (Svetlý / Tmavý / Podľa systému). */
export function Seg<V extends string>({ items, value, onChange }: { items: [V, string][]; value: V; onChange: (v: V) => void }) {
  return (
    <div className="seg" role="tablist">
      {items.map(([k, l]) => (
        <button type="button" role="tab" aria-selected={value === k} key={k} className={value === k ? "on" : ""} onClick={() => onChange(k)}>
          {l}
        </button>
      ))}
    </div>
  );
}

/**
 * Nastavenia a profil – rovnaké miesto na každej hlavnej záložke: okrúhle tlačidlo s ozubeným kolieskom (je jasné,
 * že tu sú nastavenia) a šikmo hore malý kruh so začiatočným písmenom (vidno, kto je prihlásený). Nové upozornenia
 * = červená bodka na písmene.
 */
/** Vstup do Viac z hlavnej záložky; meno záložky ide ďalej, aby Späť vo Viac ukázalo, kam vedie („‹ Nákupy“). */
export function MeBtn({ from }: { from?: string }) {
  const navigate = useNavigate();
  const me = useUserId();
  const { user } = useAuth();
  const profiles = useProfiles();
  const name = profiles.data?.get(me) || user?.email?.split("@")[0] || "?";
  const unread = useUnread();
  return (
    <button type="button" className="mebtn" onClick={() => navigate("/more", { state: from ? { backLabel: from } : undefined })} aria-label={unread ? t("nt.meUnread") : t("nav.me")}>
      <I n="gear-six" />
      <span className="me-av" style={me ? { background: memberColor(me) } : undefined} aria-hidden="true">
        {name.trim().charAt(0).toUpperCase()}
        {unread && <i className="mdot" />}
      </span>
    </button>
  );
}

/** Späť s názvom predchádzajúcej obrazovky (štandard iOS). */
export function Back({ label, onClick, cls = "" }: { label: string; onClick: () => void; cls?: string }) {
  return (
    <button type="button" className={`back ${cls}`} onClick={onClick} aria-label={`${t("common.back")}: ${label}`}>
      <I n="caret-left" w="bold" />
      <span>{label}</span>
    </button>
  );
}

/** Pri posúvaní stránky: hlavička dostane sklo a v strede sa ukáže malý nadpis (ako .sc.scrolled v mockupe). */
export function useScrolled(at = 8) {
  const [on, setOn] = useState(() => window.scrollY > at);
  useEffect(() => {
    // Len pri zmene stavu (nie pri každom pohybe posúvania – to by zbytočne budilo React).
    let last = window.scrollY > at;
    let raf = 0;
    const f = () => {
      if (raf) return; // najviac raz za snímok
      raf = requestAnimationFrame(() => {
        raf = 0;
        const v = window.scrollY > at;
        if (v !== last) setOn((last = v));
      });
    };
    window.addEventListener("scroll", f, { passive: true });
    return () => {
      window.removeEventListener("scroll", f);
      cancelAnimationFrame(raf);
    };
  }, [at]);
  return on;
}

/**
 * Hlavička obrazovky z mockupu: vľavo avatar (koreňová obrazovka) alebo Späť, v strede malý nadpis
 * (ukáže sa pri posúvaní), vpravo tlačidlá; pod tým veľký nadpis. Lepí sa hore pri posúvaní.
 */
/**
 * Veľký nadpis obrazovky. Dlhý názov receptu (alebo nákupu podľa receptu) sa rozdelí na jedlo a prílohu:
 * jedlo veľkým písmom, príloha menším tenším pod ním; dlhé jedlo sa zmenší (src/lib/dishName.ts).
 */
export function DishTitle({ name, cls = "" }: { name: string; cls?: string }) {
  const d = splitDish(name);
  return (
    <h1 className={`lt${titleSize(d.main)}${cls ? ` ${cls}` : ""}`}>
      {d.main}
      {d.side && <span className="lt-side">{d.side}</span>}
    </h1>
  );
}

export function MkHeader({ title, back, right, children, style, bodyClass = "" }: { title: string; back?: ReactNode; right?: ReactNode; children?: ReactNode; style?: CSSProperties; bodyClass?: string }) {
  const scrolled = useScrolled();
  return (
    <>
      <div className="bhm bhm-top">
        <div className={`sc${scrolled ? " scrolled" : ""}`}>
          {back ? (
            <header className="nb">
              {back}
              <span className="nbt">{shortDish(title)}</span>
              {right ? <div className="nbr">{right}</div> : <span className="ibs" />}
            </header>
          ) : (
            // Hlavná záložka (Apple HIG): vľavo nastavenia, vpravo akcie, pod tým veľký nadpis; pri posúvaní malý nadpis v strede.
            <header className="nb nb-main">
              <div className="nbm">
                <MeBtn from={title} />
              </div>
              <span className="nbt" aria-hidden="true">
                {title}
              </span>
              {right ? <div className="nbr">{right}</div> : <span className="ibs" />}
            </header>
          )}
        </div>
      </div>
      {(back || children || title) && (
        <div className="bhm bhm-title" style={style}>
          <div className={`body ${bodyClass}`}>
            {back ? <DishTitle name={title} /> : <h1 className="lt lt-tab">{title}</h1>}
            {children}
          </div>
        </div>
      )}
    </>
  );
}

/** − množstvo + (mockup Stepper). Hodnotu a krok počíta volajúci. */
export function Stepper({ label, onMinus, onPlus, minDisabled }: { label: string; onMinus: () => void; onPlus: () => void; minDisabled?: boolean }) {
  return (
    <span className="step" onClick={(e) => e.stopPropagation()}>
      <button type="button" aria-label={t("li.less")} onClick={onMinus} disabled={minDisabled}>
        <I n="minus" w="bold" />
      </button>
      <b>{label}</b>
      <button type="button" aria-label={t("li.more")} onClick={onPlus}>
        <I n="plus" w="bold" />
      </button>
    </span>
  );
}

/** Riadok s potiahnutím (mockup SwipeRow): doprava +1, doľava −1, pri minime dlhý ťah = zmazať. */
export function SwipeRow({
  children,
  onPlus,
  onMinus,
  onDelete,
  atMin,
  cls = "",
  onTap,
  disabled,
}: {
  children: ReactNode;
  onPlus?: () => void;
  onMinus?: () => void;
  onDelete?: () => void;
  atMin?: boolean;
  cls?: string;
  onTap?: () => void;
  disabled?: boolean;
}) {
  const [dx, setDx] = useState(0);
  const [gone, setGone] = useState(false);
  const st = useRef<{ x: number; y: number; lock: "x" | "y" | null } | null>(null);
  const dxRef = useRef(0);
  // po potiahnutí prehliadač pošle aj „click“ – ten nesmie otvoriť detail
  const swiped = useRef(false);
  const set = (v: number) => {
    dxRef.current = v;
    setDx(v);
  };
  const down = (e: React.PointerEvent) => {
    if (disabled) return;
    swiped.current = false;
    st.current = { x: e.clientX, y: e.clientY, lock: null };
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = st.current;
    if (!s) return;
    const ddx = e.clientX - s.x;
    const ddy = e.clientY - s.y;
    if (s.lock == null && (Math.abs(ddx) > 8 || Math.abs(ddy) > 8)) {
      s.lock = Math.abs(ddx) > Math.abs(ddy) ? "x" : "y";
      if (s.lock === "x") e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (s.lock === "x") set(Math.max(-170, Math.min(110, ddx)));
  };
  const up = () => {
    const s = st.current;
    st.current = null;
    if (!s) return;
    if (s.lock !== "x") return set(0);
    swiped.current = true;
    const d = dxRef.current;
    if (d > 60) onPlus?.();
    else if (d < -130 && atMin && onDelete) {
      setGone(true);
      setTimeout(() => onDelete(), 220);
      return;
    } else if (d < -60 && !atMin) onMinus?.();
    set(0);
  };
  const hint = dx > 30 ? "plus" : dx < -30 ? (atMin ? (dx < -130 ? "del go" : "del") : "minus") : "";
  return (
    <div className={`swr ${cls}${gone ? " gone" : ""}${dx ? " mv" : ""}`} style={{ "--dx": `${dx}px` } as CSSProperties}>
      <div className={`swbg ${hint}`} aria-hidden="true">
        <span className="l">
          <I n="plus" w="bold" />1
        </span>
        <span className="r">
          {atMin ? (
            <>
              <I n="trash" />
              {dx < -130 ? t("li.swDelete") : t("li.swFurther")}
            </>
          ) : (
            <>
              <I n="minus" w="bold" />1
            </>
          )}
        </span>
      </div>
      <div
        className="swfg"
        style={{ transform: dx ? `translateX(${dx}px)` : undefined, transition: dx && st.current ? "none" : undefined }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onClick={() => {
          if (swiped.current) {
            swiped.current = false;
            return;
          }
          onTap?.();
        }}
      >
        {children}
      </div>
    </div>
  );
}

/** Prepínač áno/nie (mockup Toggle). */
export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`tgl${on ? " on" : ""}`} onClick={() => onChange(!on)}>
      <i />
    </button>
  );
}
