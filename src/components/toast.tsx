/**
 * Krátke hlášky ("Zoznam upravený", "Nepodarilo sa uložiť") ako v mockupe: tmavé sklo nad spodnou lištou
 * s ikonou podľa druhu (✓ hotovo, i informácia, ! chyba), voliteľne s tlačidlom Vrátiť a ešte jedným (Otvoriť, Zmeniť).
 * Vidno vždy jednu;
 * ďalšia počká v rade (chyba má prednosť a informácia ju neprepíše). Pridanie položky ukáže
 * nenápadná bublina hore („✓ Mlieko 2 ks · Lidl“), ktorá sa sama rozplynie.
 * Chyby nikdy nemiznú potichu – každá zlyhaná akcia ukáže hlášku.
 *
 * Ako dlho hláška ostane, závisí od dĺžky textu (čas na prečítanie, nie pevné 3 s), a kým na nej
 * človek drží prst alebo myš, nezmizne – po pustení ešte chvíľu ostane, aby ju stihol dočítať.
 */
import { createPortal } from "react-dom";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { Bell, Check } from "./icons";
import { haptic } from "./kit";
import { t } from "@/i18n";
import { ICONS } from "@/mockup/icons";

type Tone = "info" | "error" | "success";
/**
 * Čas na prečítanie: asi 15 znakov za sekundu (pomalšie čítanie v pohybe) + chvíľa na všimnutie si,
 * najmenej `min`, najviac `max` ms. Napr. „Zoznam upravený“ 3,5 s, dlhšia veta s menom a obchodom 5–6 s.
 */
export const readMs = (text: string, min: number, max: number) => Math.round(Math.min(max, Math.max(min, 1400 + text.length * 65)));
/** Tlačidlo v hláške alebo upozornení okrem Vrátiť („Otvoriť“, „Zmeniť“, „Iný zoznam“). */
export type ToastAction = { label: string; run: () => void };
export type QItem = { text: string; tone: Tone; undo?: () => void; action?: ToastAction };
/**
 * Rad hlášok: vidno jednu, ďalšie čakajú (najviac 3). Chyba má prednosť – hneď nahradí informáciu
 * (hláška s tlačidlom sa po chybe ešte ukáže); informácia chybu nikdy neprepíše. Rovnaká hláška sa nezopakuje.
 * Vráti, čo ukázať hneď (null = nechať aktuálnu), a nový rad.
 */
export function enqueue(cur: QItem | null, queue: QItem[], next: QItem): { show: QItem | null; queue: QItem[] } {
  if (!cur) return { show: next, queue };
  const same = (a?: QItem) => !!a && a.text === next.text && a.tone === next.tone;
  if (same(cur) || same(queue[queue.length - 1])) return { show: null, queue };
  if (next.tone === "error" && cur.tone !== "error") return { show: next, queue: cur.undo || cur.action ? [cur, ...queue].slice(0, 3) : queue };
  return { show: null, queue: [...queue, next].slice(-3) };
}
/** Kým čaká ďalšia hláška, aktuálna (nie chyba) ostane už len toľkoto – rad sa nezahltí. */
const QUEUED_REST = 1500;
/** Po pustení prsta / odchode myši ostane hláška ešte toľkoto. */
const AFTER_HOLD = 2200;
type Toast = QItem & { id: number; high: boolean; out?: boolean };
/** Upozornenie v appke (banner hore): kto/čo sa stalo, ťuknutím otvorí cieľ. */
export type Notice = { title: string; body?: string; onOpen?: () => void; action?: ToastAction };
export type Added = { title: string; qty?: string; note?: string; undo?: () => void };
type Api = {
  show: (text: string, tone?: Tone, opts?: { undo?: () => void; action?: ToastAction }) => void;
  /** Stiahne hlášku s týmto textom, keď už neplatí (jej ponuka je medzitým na obrazovke). */
  drop: (text: string) => void;
  /** Bublina hore po pridaní položky. */
  added: (a: Added) => void;
  /** Banner hore ako upozornenie z telefónu; sám zmizne po 5–9 s (podľa dĺžky textu). */
  notify: (n: Notice) => void;
};
const ToastContext = createContext<Api | null>(null);
/** Ikona podľa druhu hlášky (Phosphor, plná) – druh sa nerozlišuje len farbou. */
const TONE_ICON: Record<Tone, string> = { success: "check-circle", info: "info", error: "warning-circle" };

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const [pill, setPill] = useState<(Added & { id: number }) | null>(null);
  const nextId = useRef(1);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pillTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [notice, setNotice] = useState<(Notice & { id: number; out?: boolean }) | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const queue = useRef<QItem[]>([]);
  const cur = useRef<Toast | null>(null);
  const put = (q: QItem) => {
    const id = nextId.current++;
    // Bez spodnej lišty (nákup, hlas, varenie) je hláška hore, aby neprekryla tlačidlá dole.
    // Celoobrazovkový režim, ktorý lištu len prekrýva, sa označí atribútom data-notab na svojom obale.
    const high = typeof document !== "undefined" && (!document.querySelector("nav.tabbar") || !!document.querySelector("[data-notab]"));
    const x: Toast = { id, text: q.text, tone: q.tone, undo: q.undo, action: q.action, high };
    cur.current = x;
    setToast(x);
    hideToast(id, q.tone === "error" ? readMs(q.text, 6000, 10000) : q.undo || q.action ? readMs(q.text, 5500, 9000) : readMs(q.text, 3500, 8000));
  };
  const show = useCallback<Api["show"]>((text, tone = "info", opts) => {
    const r = enqueue(cur.current, queue.current, { text, tone, undo: opts?.undo, action: opts?.action });
    queue.current = r.queue;
    if (r.show) put(r.show);
    // Niečo čaká: aktuálna informácia sa skráti, chyba ostane celý čas na prečítanie.
    else if (cur.current && cur.current.tone !== "error" && r.queue.length) hideToast(cur.current.id, QUEUED_REST);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Na konci hláška plynulo odíde (trieda „out“), až potom sa odstráni a príde ďalšia z radu.
  const hideToast = (id: number, ms: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setToast((x) => (x?.id === id ? { ...x, out: true } : x));
      timer.current = setTimeout(() => {
        if (cur.current?.id !== id) return;
        cur.current = null;
        setToast(null);
        const next = queue.current.shift();
        if (next) put(next);
      }, 220);
    }, ms);
  };
  /** Hláška zmizne hneď (Vrátiť, zavretie) a ukáže sa ďalšia z radu. */
  const dropToast = () => {
    clearTimeout(timer.current);
    cur.current = null;
    setToast(null);
    const next = queue.current.shift();
    if (next) put(next);
  };
  const drop = useCallback<Api["drop"]>((text) => {
    queue.current = queue.current.filter((x) => x.text !== text);
    if (cur.current?.text === text) dropToast();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const added = useCallback<Api["added"]>((a) => {
    const id = nextId.current++;
    setPill({ ...a, id });
    hidePill(id, readMs([a.title, a.qty, a.note].filter(Boolean).join(" "), a.undo ? 4500 : 3400, 6500));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const hidePill = (id: number, ms: number) => {
    clearTimeout(pillTimer.current);
    pillTimer.current = setTimeout(() => setPill((x) => (x?.id === id ? null : x)), ms);
  };
  const notify = useCallback<Api["notify"]>((n) => {
    const id = nextId.current++;
    setNotice({ ...n, id });
    haptic(20);
    hideNotice(id, readMs(`${n.title} ${n.body ?? ""}`, 5000, 9000));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const hideNotice = (id: number, ms: number) => {
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => {
      setNotice((x) => (x?.id === id ? { ...x, out: true } : x));
      noticeTimer.current = setTimeout(() => setNotice((x) => (x?.id === id ? null : x)), 260);
    }, ms);
  };
  /** Kým je na hláške prst alebo myš, nezmizne; po pustení ešte AFTER_HOLD ms. */
  const holdable = (hold: () => void, release: () => void) => ({
    onPointerEnter: hold,
    onPointerDown: hold,
    onPointerLeave: release,
    onPointerUp: (e: React.PointerEvent) => e.pointerType !== "mouse" && release(),
    onPointerCancel: release,
    onFocus: hold,
    onBlur: release,
  });
  const value = useMemo(() => ({ show, drop, added, notify }), [show, drop, added, notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* Vlastná vrstva v <body>: keď je otvorený panel, appka pod ním je `inert` – hlášky musia ostať
          ťukateľné (Vrátiť) a čítačka ich musí prečítať. */}
      {createPortal(
        <>
          {pill && (
            <div className="addpill fixed top-[calc(env(safe-area-inset-top)+0.5rem)]" role="status" aria-live="polite">
              <div key={pill.id} {...holdable(() => clearTimeout(pillTimer.current), () => hidePill(pill.id, AFTER_HOLD))}>
                <span className="ok">
                  <Check size={14} strokeWidth={3} />
                </span>
                <span className="tt">{pill.title}</span>
                {pill.qty && <span className="qq num">{pill.qty}</span>}
                {pill.note && <span className="nn">{pill.note}</span>}
                {pill.undo && (
                  <button
                    type="button"
                    onClick={() => {
                      pill.undo?.();
                      setPill(null);
                    }}
                  >
                    {t("common.undo")}
                  </button>
                )}
              </div>
            </div>
          )}
          {toast && (
            <div
              className={toast.high ? "toast high fixed top-[calc(env(safe-area-inset-top)+4rem)]" : "toast fixed bottom-[calc(7.5rem+env(safe-area-inset-bottom))]"}
              aria-live="polite"
            >
              <div
                key={toast.id}
                className={`tst-${toast.tone}${toast.undo && toast.action ? " two" : ""}${toast.out ? " out" : ""}`}
                {...holdable(
                  () => {
                    clearTimeout(timer.current);
                    setToast((x) => (x?.id === toast.id && x.out ? { ...x, out: false } : x));
                  },
                  () => hideToast(toast.id, AFTER_HOLD),
                )}
                role={toast.tone === "error" ? "alert" : "status"}
              >
                <span className="tst-ic" aria-hidden="true">
                  <svg viewBox="0 0 256 256" dangerouslySetInnerHTML={{ __html: ICONS[TONE_ICON[toast.tone]] ?? "" }} />
                </span>
                <span className="tst-t">{toast.text}</span>
                {toast.undo && (
                  <button
                    type="button"
                    onClick={() => {
                      toast.undo?.();
                      dropToast();
                    }}
                  >
                    {t("common.undo")}
                  </button>
                )}
                {toast.action && (
                  <button
                    type="button"
                    onClick={() => {
                      const run = toast.action!.run;
                      dropToast();
                      run();
                    }}
                  >
                    {toast.action.label}
                  </button>
                )}
              </div>
            </div>
          )}
          {notice && (
            <div
              className={`banner fixed top-[calc(env(safe-area-inset-top)+0.5rem)]${notice.out ? " out" : ""}`}
              key={notice.id}
              role="status"
              aria-live="polite"
              {...holdable(() => clearTimeout(noticeTimer.current), () => hideNotice(notice.id, AFTER_HOLD))}
            >
              <button
                type="button"
                onClick={() => {
                  setNotice(null);
                  notice.onOpen?.();
                }}
              >
                <span className="app-ic">
                  <Bell size={18} />
                </span>
                <span className="grow stack g-2">
                  <span className="t-xs t-2">{t("notice.from")}</span>
                  <span className="t-h">{notice.title}</span>
                  {notice.body && <span className="t-sm t-2">{notice.body}</span>}
                </span>
              </button>
              {notice.action && (
                <button
                  type="button"
                  className="bn-act"
                  onClick={() => {
                    setNotice(null);
                    notice.action!.run();
                  }}
                >
                  {notice.action.label}
                </button>
              )}
            </div>
          )}
        </>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast mimo ToastProvider");
  return ctx;
}
