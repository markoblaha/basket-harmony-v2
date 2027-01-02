/**
 * Stredné tlačidlo „Pridať“ v spodnej lište a vejár bublín, ktorý z neho vyletí.
 *
 * Ťuk otvorí ponuku (čo → ako/kam) a tá ostane otvorená. Podržanie ju otvorí len na čas, kým je prst na displeji:
 * prejsť na bublinu a pustiť = vybrať, pustiť inde = ponuka zmizne (majiteľ 30. 12.: podržanie samo nič nespustí).
 * Zvýraznená bublina je vždy tá, ktorá sa pri pustení vykoná; návrat prsta na tlačidlo = o krok späť.
 *
 * iPhone pustí mikrofón a výber súboru len priamo z dotyku (nie z časovača). Pri ťahu sa preto akcia spustí v udalosti
 * touchend, ktorá príde hneď po pointerup, a pri ťuknutí v onClick.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type TouchEvent } from "react";
import { useLocation } from "react-router";
import { cover } from "@/components/cover";
import { haptic } from "@/components/kit";
import { t } from "@/i18n";
import { I } from "@/mockup/ui";
import { DayTile } from "@/features/lists/DayTile";
import { FanArc, FanRings } from "./FanArc";
import { ARC_Y, LEVELS, MAX_CARDS, aimByAngle, cardWidth, distTo, fanRadius, levelGeo, nearest, subLevel, voiceGeo, type Act, type Bubble, type FanLevel, type Level } from "./menu";

/** Otvorený zoznam v ponuke „Kam to nadiktuješ?“. */
export type FanList = { id: string; name: string; day: string | null; sub: string };
/** Odkiaľ sa akcia spustila (stred bubliny na obrazovke) – obrazovka z toho miesta vyrastie. */
export type Origin = { x: number; y: number };

const FAN_EVENT = "bh:add";
/** Otvorí vejár na danej úrovni z iného miesta appky (napr. „+“ vo Výdavkoch = Ako pridáš bloček?). */
export function openAdd(level: Exclude<Level, "voice">) {
  window.dispatchEvent(new CustomEvent(FAN_EVENT, { detail: level }));
}

type Fan = { level: Level | null; drag: boolean; hot: Act | null; /** prst už odišiel od tlačidla (pustenie na ňom = zrušiť) */ left: boolean; /** práve vybraná akcia: bubliny sa rozplynú na mieste, kým nabieha jej okno */ gone: { level: Level; id: Act } | null };
const CLOSED: Fan = { level: null, drag: false, hot: null, left: false, gone: null };
type Press = { x: number; y: number; px: number; py: number; far: number; t0: number; /** kde sa pod prstom otvoril druhý výber – kým sa prst nepohne, nič v ňom nie je vybrané */ at: Origin | null; tm: ReturnType<typeof setTimeout> };

const HOLD_MS = 320;
/** Pomalšie ťuknutie: kto pustí tlačidlo do tohto času a nepohol prstom, chcel len ťuknúť – ponuka ostane. */
const SLOW_TAP_MS = 480;
/** O koľko sa prst musí pohnúť, aby v práve otvorenom druhom výbere začal vyberať. */
const STILL_PX = 18;
const DWELL_MS = 170;
/** Vyletenie bublín aj s postupným nábehom (plus.css). */
const OPEN_MS = 680;
/** Ako dlho sa vybraná ponuka rozplýva (plus.css .bye). */
const BYE_MS = 300;
const LAYERS = ["main", "receipt", "recipe"] as const;

export function AddFan({ lists, loading, onRun }: { lists: FanList[]; /** zoznamy sa ešte len načítavajú – „Kam to nadiktuješ?“ sa aj tak ukáže a karty doň pribudnú */ loading?: boolean; onRun: (act: Act, from: Origin) => void }) {
  const [fan, setFan] = useState<Fan>(CLOSED);
  const cur = useRef(fan);
  const [press, setPress] = useState<"" | "dn" | "hold">("");
  const [width, setWidth] = useState(() => window.innerWidth);
  const g = useRef<Press | null>(null);
  const skipClick = useRef(false);
  const dwell = useRef<{ id: Act; tm: ReturnType<typeof setTimeout> } | null>(null);
  const pending = useRef<{ run: () => void; tm: ReturnType<typeof setTimeout> } | null>(null);
  const byeTm = useRef<ReturnType<typeof setTimeout>>(undefined);
  const mid = useRef<Origin | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const byKey = useRef(false);
  const { key } = useLocation();

  const ids = useMemo(() => lists.map((l) => l.id), [lists]);
  const geo = useMemo<Record<Level, FanLevel>>(
    () => ({ main: levelGeo("main", width), receipt: levelGeo("receipt", width), recipe: levelGeo("recipe", width), voice: voiceGeo(ids, width) }),
    [ids, width],
  );

  const set = useCallback((next: Partial<Fan>) => {
    cur.current = { ...cur.current, ...next };
    setFan(cur.current);
  }, []);
  const stopDwell = () => {
    if (dwell.current) clearTimeout(dwell.current.tm);
    dwell.current = null;
  };
  const close = useCallback((gone: Fan["gone"] = null) => {
    // Zatvorená ponuka sa už nemení (inak by zmena obrazovky prerušila rozplynutie).
    if (!cur.current.level) return;
    stopDwell();
    if (byKey.current) btn.current?.focus({ preventScroll: true });
    set({ ...CLOSED, gone });
    clearTimeout(byeTm.current);
    if (gone) byeTm.current = setTimeout(() => set({ gone: null }), BYE_MS);
  }, [set]);
  const open = useCallback(
    (level: Level, drag = false) => {
      clearTimeout(byeTm.current);
      set({ level, drag, hot: null, gone: null });
    },
    [set],
  );

  // Otočenie telefónu alebo zmena okna: ponuka sa zavrie a prepočíta.
  useEffect(() => {
    const f = () => {
      mid.current = null;
      setWidth(window.innerWidth);
      close();
    };
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, [close]);
  // Obrazovka sa zmenila (Späť, odkaz z upozornenia) – ponuka k nej už nepatrí.
  useEffect(() => close(), [key, close]);
  useEffect(() => {
    const f = (e: Event) => {
      byKey.current = false;
      open((e as CustomEvent<Level>).detail);
    };
    window.addEventListener(FAN_EVENT, f);
    return () => window.removeEventListener(FAN_EVENT, f);
  }, [open]);
  useEffect(
    () => () => {
      stopDwell();
      clearTimeout(byeTm.current);
      if (pending.current) clearTimeout(pending.current.tm);
    },
    [],
  );

  const level = fan.level;
  const isOpen = !!level;
  // Kým je ponuka otvorená, obrazovka a lišta pod ňou nereagujú (ani na čítačku) a stránka sa neposúva: prstom to rieši
  // touch-action závoja, kolieskom myši toto. (overflow: hidden na <body> by prepočítal celú stránku uprostred animácie.)
  useLayoutEffect(() => {
    if (!isOpen) return;
    const uncover = cover([...document.querySelectorAll<HTMLElement>("main, nav.tabbar")], OPEN_MS);
    const el = root.current;
    const still = (e: Event) => e.preventDefault();
    el?.addEventListener("wheel", still, { passive: false });
    document.body.classList.add("plus-open");
    return () => {
      uncover();
      el?.removeEventListener("wheel", still);
      document.body.classList.remove("plus-open");
    };
  }, [isOpen]);
  // Klávesnica a čítačka: po otvorení a po zmene úrovne ide fokus do ponuky.
  useEffect(() => {
    if (!level || cur.current.drag) return;
    const layer = root.current?.querySelector<HTMLElement>(`[data-l="${level}"]`);
    if (byKey.current) layer?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
    else layer?.focus({ preventScroll: true });
  }, [level]);
  useEffect(() => {
    if (!isOpen) return;
    const f = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      byKey.current = true;
      if (cur.current.level === "main") close();
      else open("main");
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [isOpen, close, open]);

  /** Stred vejára na obrazovke (nula súradníc bublín). */
  const centre = (): Origin => (mid.current ??= measure());
  const measure = (): Origin => {
    const r = root.current?.querySelector(".plus-fan")?.getBoundingClientRect();
    return r ? { x: r.left, y: r.top } : { x: window.innerWidth / 2, y: window.innerHeight - 50 };
  };
  const run = (id: Act) => {
    haptic(12);
    const next = subLevel(id, loading ? 1 : lists.length);
    if (next) return open(next);
    const act: Act = id === "voice" ? "to:new" : id;
    const c = centre();
    const s = geo[cur.current.level ?? "main"].spots.find((x) => x.id === id);
    close({ level: cur.current.level ?? "main", id });
    onRun(act, { x: c.x + (s?.x ?? 0), y: c.y + (s?.y ?? 0) });
  };
  /** Akcia po zdvihnutí prsta: na dotykovom displeji až v touchend (iPhone inak nepustí mikrofón ani výber súboru). */
  const release = (e: PointerEvent, fn: () => void) => {
    if (e.pointerType === "mouse") return fn();
    pending.current = {
      run: fn,
      tm: setTimeout(() => {
        pending.current = null;
        fn();
      }, 90),
    };
  };
  const onTouchEnd = (e: TouchEvent) => {
    const p = pending.current;
    // Dotyk je vybavený: oneskorené „click“ by inak padlo na okno, ktoré sa práve otvorilo pod prstom.
    if (p || skipClick.current) {
      e.preventDefault();
      skipClick.current = false;
    }
    if (!p) return;
    clearTimeout(p.tm);
    pending.current = null;
    p.run();
  };

  /* ---- gestá na tlačidle ---- */
  const startDrag = () => {
    if (!g.current || cur.current.level) return;
    set({ left: false });
    open("main", true);
    haptic(14);
  };
  const aim = (px: number, py: number) => {
    const c = centre();
    const x = px - c.x;
    const y = py - c.y;
    const d = Math.hypot(x, y);
    const lv = cur.current.level;
    if (!lv) return;
    if (d > 46 && !cur.current.left) set({ left: true });
    let hot: Act | null;
    let on = false;
    if (lv === "main") {
      hot = aimByAngle(geo.main.spots, x, y);
      const s = hot && geo.main.spots.find((q) => q.id === hot);
      on = !!s && distTo(s, x, y) < 26;
    } else {
      if (d < 40) {
        stopDwell();
        if (g.current) g.current.at = null;
        return open("main", true);
      }
      const at = g.current?.at;
      if (at && Math.hypot(px - at.x, py - at.y) < STILL_PX) return;
      if (at && g.current) g.current.at = null;
      hot = nearest(geo[lv].spots, x, y, 34);
    }
    if (hot !== cur.current.hot) {
      stopDwell();
      if (hot) haptic(6);
      set({ hot });
    }
    // Prst na bubline s ďalším výberom chvíľu počká a rovno pod ním sa otvorí druhá úroveň.
    const next = lv === "main" && on && hot ? subLevel(hot, loading ? 1 : lists.length) : null;
    if (next && hot && dwell.current?.id !== hot) {
      const id = hot;
      stopDwell();
      dwell.current = {
        id,
        tm: setTimeout(() => {
          dwell.current = null;
          if (!cur.current.drag || cur.current.hot !== id || cur.current.level !== "main") return;
          open(next, true);
          haptic(10);
          if (g.current) g.current.at = { x: g.current.px, y: g.current.py };
        }, DWELL_MS),
      };
    } else if (!on) stopDwell();
  };
  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button) return;
    byKey.current = false;
    skipClick.current = false;
    setPress("dn");
    g.current = {
      x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, far: 0, t0: performance.now(), at: null,
      tm: setTimeout(() => {
        if (!g.current || cur.current.level) return;
        setPress("hold");
        startDrag();
      }, HOLD_MS),
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* bez zachytenia funguje aspoň ťuk */
    }
  };
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    const p = g.current;
    if (!p) return;
    const d = Math.hypot(e.clientX - p.x, e.clientY - p.y);
    p.far = Math.max(p.far, d);
    p.px = e.clientX;
    p.py = e.clientY;
    if (!cur.current.drag && !cur.current.level && d > 14 && e.clientY < p.y) {
      clearTimeout(p.tm);
      startDrag();
    }
    if (cur.current.drag) aim(e.clientX, e.clientY);
  };
  const up = (e: PointerEvent<HTMLButtonElement>) => {
    const p = g.current;
    if (!p) return;
    clearTimeout(p.tm);
    stopDwell();
    setPress("");
    g.current = null;
    const f = cur.current;
    if (e.type === "pointercancel") {
      if (f.drag) close();
      return;
    }
    if (f.drag) {
      skipClick.current = true;
      if (f.hot) {
        const id = f.hot;
        return release(e, () => run(id));
      }
      // Ponuka ostane otvorená len po pomalšom ťuknutí a po pustení na bubline, ktorá práve otvorila druhý výber.
      const stay = p.at || (f.level === "main" && !f.left && performance.now() - p.t0 < SLOW_TAP_MS);
      return stay ? set({ drag: false, hot: null }) : close();
    }
    if (p.far < 14) {
      skipClick.current = true;
      tap();
    }
  };
  const tap = () => {
    if (cur.current.level === "main") return close();
    haptic(10);
    set({ left: false });
    open("main");
  };
  const onScrim = (e: React.MouseEvent) => {
    const lv = cur.current.level;
    if (!lv) return;
    const c = centre();
    const id = nearest(geo[lv].spots, e.clientX - c.x, e.clientY - c.y, 34);
    if (id) run(id);
    else close();
  };
  const onItem = (e: React.MouseEvent, id: Act) => {
    byKey.current = e.detail === 0;
    run(id);
  };
  /** Šípky v ponuke posúvajú fokus medzi bublinami (Tab funguje tiež). */
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!dir) return;
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>("button")];
    const i = all.indexOf(document.activeElement as HTMLElement);
    e.preventDefault();
    byKey.current = true;
    all[(i + dir + all.length) % all.length]?.focus();
  };

  /* ---- vzhľad tlačidla: + a slovo „Pridať“ zatvorené, × otvorené, ‹ o krok späť ---- */
  const face = fan.drag
    ? level === "main"
      ? { k: "x", l: t(fan.hot ? "plus.let" : "plus.cancel") }
      : { k: "caret-left", l: t(fan.hot ? "plus.let" : "plus.back") }
    : level === "main"
      ? { k: "x", l: t("plus.close") }
      : level
        ? { k: "caret-left", l: t("plus.back") }
        : { k: "plus", l: t("plus.add") };

  const angle = (l: Level, id: Act | null) => (l === "voice" ? undefined : LEVELS[l].items.find((b) => b.id === id)?.a);
  // Svetlo na dráhe: pri ťahu je pod bublinou, na ktorú mieri prst; po ťuknutí raz preblikne z bubliny, ktorá otvorila druhý výber.
  const beam = useRef(0);
  const mode = !level || level === "voice" ? "" : fan.drag ? (fan.hot ? "aim" : "") : level !== "main" ? "flash" : "";
  if (mode && level) beam.current = (mode === "aim" ? angle(level, fan.hot) : angle("main", level as Act)) ?? beam.current;

  const layerCls = (l: Level) => `plus-lay${level === l ? " on" : ""}${fan.gone?.level === l ? " bye" : ""}${l === "main" && level && level !== "main" ? " deep" : ""}`;
  const from = (l: Level) => {
    const s = geo.main.spots.find((x) => x.id === l);
    return { "--px": `${s?.x ?? 0}px`, "--py": `${s?.y ?? 0}px`, "--pa": `${angle("main", l as Act) ?? 0}deg` } as CSSProperties;
  };
  const r = fanRadius(width);
  /** Miesto na dráhe: uhol a doladenie na celý bod (inak by bol text bubliny jemne rozmazaný). */
  const onArc = (l: Exclude<Level, "voice">, b: Bubble) => {
    const s = geo[l].spots.find((x) => x.id === b.id)!;
    const rad = (b.a * Math.PI) / 180;
    return { "--a": `${b.a}deg`, "--x": `${s.x}px`, "--y": `${s.y}px`, "--wait": `${Math.round(30 + Math.abs(b.a) * 0.5)}ms`, "--dx": `${(s.x - r * Math.sin(rad)).toFixed(3)}px`, "--dy": `${(s.y - ARC_Y + r * Math.cos(rad)).toFixed(3)}px` } as CSSProperties;
  };
  const at = (l: Level, id: Act, i: number) => {
    const s = geo[l].spots.find((x) => x.id === id)!;
    return { "--x": `${s.x}px`, "--y": `${s.y}px`, "--i": i } as CSSProperties;
  };
  const hot = (l: Level, id: Act) => `${fan.drag && level === l && fan.hot === id ? " hot" : ""}${fan.gone?.level === l && fan.gone.id === id ? " src" : ""}`;
  const rows = lists.slice(0, MAX_CARDS);
  const more = lists.length - rows.length;

  return (
    <div ref={root} className={`bhm bhm-plus${isOpen ? " open" : ""}${fan.gone ? " gone" : ""}${level === "voice" || fan.gone?.level === "voice" ? " cards" : ""}${fan.drag ? " drag" : ""}`}>
      <div className="plus-scrim" onClick={onScrim} aria-hidden="true">
        <i className="fog a" />
        <i className="fog b" />
        <i className="fog tint" />
        {rows.length > 2 && <i className="fog high" />}
        <FanRings />
      </div>
      <div className="plus-fan" style={{ "--r": `${r}px` } as CSSProperties}>
        <FanArc r={r} light={beam.current} mode={mode} />
        {LAYERS.map((l) => (
          <div key={l} className={layerCls(l)} data-l={l} role="group" aria-labelledby={`plus-h-${l}`} tabIndex={-1} inert={level !== l} style={l === "main" ? undefined : from(l)} onKeyDown={onKey}>
            <h2 id={`plus-h-${l}`} style={{ "--y": `${geo[l].top}px` } as CSSProperties}>
              {t(LEVELS[l].title)}
            </h2>
            {l === "main" && (
              // Len pri podržaní, kým sa prst nepohne: čo ďalej. Pri ťuknutí je ponuka bez textu.
              <p className={`plus-tip${fan.drag && !fan.left && !fan.hot ? " on" : ""}`}>{t("plus.drag")}</p>
            )}
            {LEVELS[l].items.map((b) => (
              <span key={b.id} className={`plus-b plus-a${l === "main" && level === b.id ? " src" : ""}${hot(l, b.id)}`} style={onArc(l, b)}>
                <button type="button" data-act={b.id} onClick={(e) => onItem(e, b.id)}>
                  <span className="c">
                    <I n={b.icon} />
                  </span>
                  <span className="l">{t(b.label)}</span>
                </button>
              </span>
            ))}
          </div>
        ))}
        <div className={layerCls("voice")} data-l="voice" role="group" aria-labelledby="plus-h-voice" tabIndex={-1} inert={level !== "voice"} style={{ ...from("voice"), "--cw": `${cardWidth(width)}px` } as CSSProperties} onKeyDown={onKey}>
          <h2 id="plus-h-voice" style={{ "--y": `${geo.voice.top}px` } as CSSProperties}>
            {t("plus.voiceWhere")}
          </h2>
          {rows.map((x, i) => (
            <span key={x.id} className={`plus-b plus-t${hot("voice", `to:${x.id}`)}`} style={at("voice", `to:${x.id}`, i)}>
              <button type="button" data-act={`to:${x.id}`} onClick={(e) => onItem(e, `to:${x.id}`)}>
                <DayTile day={x.day} />
                <span className="tx">
                  <b>{x.name}</b>
                  <small>{x.sub}</small>
                </span>
                <I n="microphone" />
              </button>
            </span>
          ))}
          <span className={`plus-b plus-t${more > 0 ? " half" : ""}${hot("voice", "to:new")}`} style={at("voice", "to:new", rows.length)}>
            <button type="button" data-act="to:new" onClick={(e) => onItem(e, "to:new")}>
              <span className="hday ic">
                <I n="plus" w="bold" />
              </span>
              <span className="tx">
                <b>{t(more > 0 ? "plus.newShort" : "ls.newList")}</b>
                {more <= 0 && <small>{t("plus.newSub")}</small>}
              </span>
            </button>
          </span>
          {more > 0 && (
            <span className={`plus-b plus-t half${hot("voice", "to:more")}`} style={at("voice", "to:more", rows.length)}>
              <button type="button" data-act="to:more" onClick={(e) => onItem(e, "to:more")}>
                <span className="hday ic">
                  <I n="list-bullets" />
                </span>
                <span className="tx">
                  <b>{t("plus.more", { n: more })}</b>
                </span>
              </button>
            </span>
          )}
        </div>
      </div>
      <div className="plus-dock">
        <button
          ref={btn}
          type="button"
          className={`plus-btn${press ? ` ${press}` : ""}`}
          aria-label={face.l}
          aria-expanded={isOpen}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onTouchEnd={onTouchEnd}
          onContextMenu={(e) => e.preventDefault()}
          onClick={(e) => {
            // Ťuk prstom vybavil pointerup; sem sa dostane len klávesnica, čítačka a nápoveda.
            if (skipClick.current) {
              skipClick.current = false;
              return;
            }
            byKey.current = e.detail === 0;
            tap();
          }}
        >
          <span className={`w${face.k === "plus" ? " on" : ""}`}>{t("plus.add")}</span>
          <span className={`fi${face.k === "plus" ? " up" : ""}${face.k === "plus" || face.k === "x" ? " on" : ""}${face.k === "x" ? " x" : ""}`}>
            <I n="plus" w="bold" />
          </span>
          <span className={`fi${face.k === "caret-left" ? " on" : ""}`}>
            <I n="caret-left" w="bold" />
          </span>
        </button>
      </div>
    </div>
  );
}
