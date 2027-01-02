/**
 * Stavebné prvky prenesené z mockupu 1:1 (prototyp/src/ui.jsx). Štýly sú v src/mockup/mockup.css
 * (vygenerované z prototyp/css) a platia len vo vnútri obalu <div className="bhm">.
 * Texty idú cez t(), dáta z features/*\/api.ts.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { shortDish, splitDish, titleSize } from "@/lib/dishName";
import { useNavigate } from "react-router";
import { useBack } from "@/components/navStack";
import { useAuth, useUserId } from "@/features/auth/AuthProvider";
import { useProfiles } from "@/features/household/api";
import { t } from "@/i18n";
import { ICONS } from "./icons";
import { EXTRA_ICONS } from "./icons-extra";
import { haptic } from "@/components/kit";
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
 * Nastavenia a profil – rovnaké miesto na každej hlavnej záložke (vpravo hore): kruh so začiatočným písmenom (vidno,
 * kto je prihlásený) a na jeho okraji ozubené koliesko (je jasné, že tu sú nastavenia). Nové upozornenia = bodka.
 */
/** Vstup do Viac z hlavnej záložky; Späť vo Viac ukáže, kam vedie („‹ Nákupy“) – pozri navStack.ts. */
export function MeBtn() {
  const navigate = useNavigate();
  const me = useUserId();
  const { user } = useAuth();
  const profiles = useProfiles();
  const name = profiles.data?.get(me) || user?.email?.split("@")[0] || "?";
  const unread = useUnread();
  return (
    <button type="button" className="mebtn" onClick={() => navigate("/more")} aria-label={unread ? t("nt.meUnread") : t("nav.me")}>
      <I n="gear-six" />
      <span className="me-av" aria-hidden="true">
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

/**
 * Späť na predchádzajúcu obrazovku v rade záložky, s jej názvom (pozri navStack.ts). `fallback` = názov, ktorý sa ukáže,
 * keď predchádzajúca obrazovka svoj názov neohlásila; `to` = kam viesť, keď appka bola otvorená priamo tu.
 */
export function BackBtn({ fallback, to, cls }: { fallback?: string; to?: string; cls?: string }) {
  const b = useBack(fallback, to);
  return <Back label={b.label} onClick={b.go} cls={cls} />;
}

/** Pri posúvaní stránky: hlavička dostane sklo a v strede sa ukáže malý nadpis (ako .sc.scrolled v mockupe). */
export function useScrolled(at = 8) {
  const [on, setOn] = useState(() => window.scrollY > at);
  useEffect(() => {
    // Len pri zmene stavu (nie pri každom pohybe posúvania – to by zbytočne budilo React).
    // Prvá kontrola vždy zapíše stav: pri návrate na záložku appka obnoví polohu posúvania skôr, než sa sem
    // dostane (stav z vykreslenia hovorí „hore“, okno je dole) – hlavička potom ostala bez pozadia a obsah
    // prechádzal pod tlačidlami (snímka majiteľa 10. 12.).
    let last: boolean | null = null;
    let raf = 0;
    const f = () => {
      if (raf) return; // najviac raz za snímok
      raf = requestAnimationFrame(() => {
        raf = 0;
        const v = window.scrollY > at;
        if (v !== last) setOn((last = v));
      });
    };
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => {
      window.removeEventListener("scroll", f);
      cancelAnimationFrame(raf);
    };
  }, [at]);
  return on;
}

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

/**
 * Skupina: nadpis a jeho karty na spoločnom jemnom podklade. solo = pod nadpisom je jediný zoznam – nadpis je potom
 * priamo v jeho karte (žiadny rám v ráme).
 */
export function Tray({ solo, cls = "", label, children }: { solo?: boolean; cls?: string; label?: string; children: ReactNode }) {
  return (
    <section className={`gl-tray${solo ? " solo" : ""}${cls ? ` ${cls}` : ""}`} aria-label={label}>
      {children}
    </section>
  );
}

/**
 * Hlavička obrazovky. Hlavná záložka má vľavo veľký názov a vpravo akcie s účtom; obrazovka hlbšie má Späť, v strede
 * malý nadpis (ukáže sa pri posúvaní) a pod hlavičkou veľký nadpis. Lepí sa hore pri posúvaní.
 */
export function MkHeader({ title, sub, back: own, right, children, style, bodyClass = "" }: { title: string; /** Malý riadok pod názvom záložky (dátum, počet). */ sub?: string; back?: ReactNode; right?: ReactNode; children?: ReactNode; style?: CSSProperties; bodyClass?: string }) {
  const scrolled = useScrolled();
  // Hlavná záložka otvorená z inej (Domov → „Všetky“ → Nákupy) je v rade Domova: dostane Späť „‹ Domov“.
  const nav = useBack();
  const back = own ?? (nav.depth > 0 ? <Back label={nav.label} onClick={nav.go} /> : undefined);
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
            // Hlavná záložka (30. 12.): vľavo veľký názov s malým riadkom pod ním, vpravo akcie a účet (vstup do Viac).
            <header className="nb nb-main">
              <div className="nbm">
                <h1 className="gl-h1">{title}</h1>
                {sub && <span className="gl-h1s">{sub}</span>}
              </div>
              <div className="nbr">
                {right}
                <MeBtn />
              </div>
            </header>
          )}
        </div>
      </div>
      {(back || children) && (
        <div className="bhm bhm-title" style={style}>
          <div className={`body ${bodyClass}`}>
            {back && <DishTitle name={title} />}
            {children}
          </div>
        </div>
      )}
    </>
  );
}

/** − množstvo + (mockup Stepper). Hodnotu a krok počíta volajúci. */
export function Stepper({
  label,
  onMinus,
  onPlus,
  minDisabled,
  onDelete,
  cls,
}: {
  label: string;
  onMinus: () => void;
  onPlus: () => void;
  minDisabled?: boolean;
  /** Pri minime je namiesto nefunkčného mínusu kôš (napr. položka v zozname). */
  onDelete?: () => void;
  /** qs = kompaktný v riadku zoznamu. */
  cls?: string;
}) {
  const del = minDisabled && !!onDelete;
  return (
    <span className={`step${cls ? ` ${cls}` : ""}`} onClick={(e) => e.stopPropagation()}>
      {del ? (
        <button type="button" className="sdel" aria-label={t("li.delete")} onClick={onDelete}>
          <I n="trash" />
        </button>
      ) : (
        <button type="button" aria-label={t("li.less")} onClick={onMinus} disabled={minDisabled}>
          <I n="minus" w="bold" />
        </button>
      )}
      <b>{label}</b>
      <button type="button" aria-label={t("li.more")} onClick={onPlus}>
        <I n="plus" w="bold" />
      </button>
    </span>
  );
}

/** Za hranicou sa riadok ťahá s odporom (ako guma), nie natvrdo zastaví. */
const rubber = (v: number, lim: number) => (Math.abs(v) <= lim ? v : Math.sign(v) * (lim + (Math.abs(v) - lim) * 0.35));
const SW_TH = 64; // +1 / −1
const SW_DEL = 132; // zmazanie
const EASE_OUT = "cubic-bezier(.25,1,.5,1)";
const reducedMotion = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Plynulé zbalenie riadku na nulovú výšku – riadky pod ním sa prirodzene posunú hore a karta zoznamu sa zmenší. */
function collapseRow(el: HTMLElement) {
  const h = el.offsetHeight;
  if (!h) return;
  el.style.pointerEvents = "none";
  el.animate([{ height: `${h}px`, opacity: 1 }, { height: "0px", opacity: 0 }], { duration: reducedMotion() ? 120 : 300, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" });
}

/**
 * Riadok s potiahnutím (mockup SwipeRow): doprava +1, doľava −1, pri minime dlhší ťah = zmazať.
 * Pohyb (pokyn majiteľa 8. 12. – „čo najkvalitnejšie“): akcia je pod riadkom presne na šírku potiahnutia (žiadne pásiky
 * na okrajoch), ikona ide s okrajom riadku a rastie; po prekročení hranice farba zosýtnie, ikona poskočí a telefón ťukne.
 * Riadok sa vracia jednou plynulou krivkou (--dx sa animuje v CSS, riadok aj farebná plocha sú stále zarovnané).
 * Zmazanie: riadok odíde doľava, farebná plocha zaplní šírku a riadok sa zbalí – ostatné sa plynulo posunú.
 * enter = nová položka sa rozbalí z nulovej výšky, leaving = položka zmizla (zmazaná inde) a riadok sa zbalí.
 */
export function SwipeRow({
  children,
  onPlus,
  onMinus,
  onDelete,
  atMin,
  cls = "",
  onTap,
  disabled,
  enter,
  leaving,
}: {
  children: ReactNode;
  onPlus?: () => void;
  onMinus?: () => void;
  onDelete?: () => void;
  atMin?: boolean;
  cls?: string;
  onTap?: () => void;
  disabled?: boolean;
  enter?: boolean;
  leaving?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [dx, setDx] = useState(0);
  const [drag, setDrag] = useState(false);
  const [out, setOut] = useState(false);
  // vzhľad akcie zamrznutý pri pustení prsta, kým sa riadok nevráti (po −1 na minimum sa nesmie prepnúť na kôš)
  const [held, setHeld] = useState<string | null>(null);
  const st = useRef<{ x: number; y: number; lock: "x" | "y" | null } | null>(null);
  const dxRef = useRef(0);
  const armedRef = useRef(false);
  const heldTm = useRef<ReturnType<typeof setTimeout>>(undefined);
  // po potiahnutí prehliadač pošle aj „click“ – ten nesmie otvoriť detail
  const swiped = useRef(false);
  const delMode = !!atMin && !!onDelete;
  const thOf = (v: number) => (v > 0 ? SW_TH : delMode ? SW_DEL : SW_TH);
  const canGo = (v: number) => (v > 0 ? !!onPlus : delMode || (!atMin && !!onMinus));
  const isArmed = (v: number) => v !== 0 && Math.abs(v) >= thOf(v) && canGo(v);
  useEffect(() => () => clearTimeout(heldTm.current), []);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!enter || !el || reducedMotion()) return;
    for (const a of el.getAnimations({ subtree: true })) a.cancel(); // vývojový režim spúšťa efekt dvakrát – meria sa skutočná výška
    const h = el.offsetHeight;
    el.animate([{ height: "0px" }, { height: `${h}px` }], { duration: 360, easing: EASE_OUT });
    const fg = el.querySelector<HTMLElement>(".swfg");
    if (!fg) return;
    fg.animate([{ opacity: 0, transform: "translateY(-10px) scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 420, delay: 60, easing: EASE_OUT, fill: "backwards" });
    // potom jemné podsvietenie vo farbe témy, aby bolo vidieť, čo pribudlo (aj keď to pridal niekto iný)
    const tint = getComputedStyle(el).getPropertyValue("--accs").trim();
    const base = getComputedStyle(fg).backgroundColor;
    if (tint) fg.animate([{ backgroundColor: tint }, { backgroundColor: tint, offset: 0.35 }, { backgroundColor: base }], { duration: 1500, delay: 200, easing: "ease-out", fill: "backwards" });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (leaving && !out && ref.current) collapseRow(ref.current);
  }, [leaving]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (v: number) => {
    dxRef.current = v;
    setDx(v);
  };
  const down = (e: React.PointerEvent) => {
    if (disabled || out || leaving) return;
    swiped.current = false;
    armedRef.current = false;
    st.current = { x: e.clientX, y: e.clientY, lock: null };
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = st.current;
    if (!s) return;
    const ddx = e.clientX - s.x;
    const ddy = e.clientY - s.y;
    if (s.lock == null && (Math.abs(ddx) > 8 || Math.abs(ddy) > 8)) {
      s.lock = Math.abs(ddx) > Math.abs(ddy) ? "x" : "y";
      if (s.lock === "x") {
        e.currentTarget.setPointerCapture(e.pointerId);
        clearTimeout(heldTm.current);
        setHeld(null);
        setDrag(true);
      }
    }
    if (s.lock !== "x") return;
    // smer bez akcie sa len jemne pohne (guma), aby bolo cítiť, že tam nič nie je
    const v = canGo(ddx) ? rubber(ddx, thOf(ddx) + 20) : rubber(ddx, 0) * 0.4;
    const a = isArmed(v);
    if (a !== armedRef.current) {
      armedRef.current = a;
      if (a) haptic(10);
    }
    set(v);
  };
  const settle = (look: string) => {
    setHeld(look);
    clearTimeout(heldTm.current);
    heldTm.current = setTimeout(() => setHeld(null), 420);
    set(0);
  };
  const up = () => {
    const s = st.current;
    st.current = null;
    if (!s) return;
    setDrag(false);
    if (s.lock !== "x") return set(0);
    swiped.current = true;
    const d = dxRef.current;
    const look = hintOf(d);
    if (!isArmed(d)) return settle(look);
    if (d > 0) {
      onPlus?.();
      return settle(look);
    }
    if (!delMode) {
      onMinus?.();
      return settle(look);
    }
    // zmazanie: riadok dôjde doľava, potom sa zbalí; položka sa zmaže hneď na začiatku zbaľovania (hláška Vrátiť príde včas)
    const el = ref.current;
    setHeld(look);
    setOut(true);
    set(-(el?.offsetWidth ?? 420) - 24);
    setTimeout(() => {
      if (el) collapseRow(el);
      onDelete?.();
    }, reducedMotion() ? 60 : 210);
  };
  function hintOf(v: number) {
    if (v > 0) return `plus${isArmed(v) ? " armed" : ""}`;
    if (v < 0) return `${delMode ? "del" : "minus"}${isArmed(v) ? " armed" : ""}`;
    return "";
  }
  const look = drag ? hintOf(dx) : (held ?? hintOf(dx));
  const th = thOf(dx);
  const p = out ? 1 : Math.min(1, Math.abs(dx) / th);
  const del = look.startsWith("del");
  return (
    <div
      ref={ref}
      className={`swr ${cls}${drag ? " drag" : ""}${out ? " out" : ""}${leaving ? " leaving" : ""}`}
      style={{ "--dx": `${dx}px`, "--p": p } as CSSProperties}
    >
      <div className={`swbg ${look}`} aria-hidden="true">
        <span className="l">
          <span className="swa">
            <I n="plus" w="bold" />1
          </span>
        </span>
        <span className="r">
          <span className="swa">
            {del ? (
              <>
                <I n="trash" w="bold" />
                <span className="swl">{t("li.swDelete")}</span>
              </>
            ) : (
              <>
                <I n="minus" w="bold" />1
              </>
            )}
          </span>
        </span>
      </div>
      <div
        className="swfg"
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
