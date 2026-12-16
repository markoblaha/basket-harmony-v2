import { lazy, Suspense, useEffect, useRef, useState, type RefObject } from "react";
import { Outlet, useLocation, useNavigate } from "react-router";
import { ErrorBoundary } from "./ErrorBoundary";
import { I } from "@/mockup/ui";
import { animateChange, restoreScroll, setNextTransition } from "./navMotion";
import { goTab, setNoTabbar, stackOf, tabState, type TabKey } from "./navStack";
import { useToast } from "./toast";
import { useHousehold } from "@/features/household/HouseholdProvider";
import { useHouseholdRealtime } from "@/features/realtime/useHouseholdRealtime";
import { useFrequentItems, useHubSessions, useLists, useRequests, useStapleItems } from "@/features/lists/api";
import { useUserId } from "@/features/auth/AuthProvider";
import { haptic } from "./kit";
import { useInAppNotices } from "./useInAppNotices";
import { needsAttention, useReceipts } from "@/features/receipts/api";
import { t, tn, type Key } from "@/i18n";
import { OfflineBanner } from "./ui";
import { primeAudio } from "@/features/voice/useRecorder";
import { VOICE_EVENT } from "@/features/voice/open";
import { useTheme } from "@/theme/ThemeProvider";
import { Coach } from "@/features/help/Coach";
import { MISSING_NEW_MS, isMissing } from "@/features/lists/missing";
import { Demo, HelpMenu, Welcome } from "@/features/help/Help";
import { useHelp, useHelpUi } from "@/features/help/state";

const VoiceSession = lazy(() => import("@/features/voice/VoiceSession").then((m) => ({ default: m.VoiceSession })));

type Badge = "analytics" | "lists";
/** Spodná lišta ako v mockupe: Domov · Nákupy · (mikrofón) · Recepty · Výdavky. Viac je pod avatarom vľavo hore. */
// Svieti záložka, v ktorej rade obrazovka je (zoznam otvorený z Domova = Domov), pozri navStack.ts.
// Doklady sú časťou Výdavkov (záložka Doklady).
const TABS: { key: TabKey; label: Key; icon: string; badge?: Badge }[] = [
  { key: "home", label: "nav.home", icon: "house" },
  { key: "lists", label: "nav.lists", icon: "basket", badge: "lists" },
  { key: "recipes", label: "nav.recipes", icon: "cooking-pot" },
  { key: "money", label: "nav.analytics", icon: "wallet", badge: "analytics" },
];

/**
 * Obrazovky bez spodnej lišty (v prototype tabBar: false / celá plocha): kontrola surovín,
 * košík receptov, varenie. Hlášky (toast) sa na nich ukazujú hore (pozri toast.tsx).
 */
const NO_TABBAR = [/^\/recipes\/check\/?$/, /^\/recipes\/cart\/?$/, /^\/recipes\/r\/[^/]+\/cook\/?$/, /^\/lists\/[^/]+\/?$/, /^\/scan\/?$/, /^\/recipes\/r\/[^/]+\/?$/, /^\/recipes\/taste\/?$/];
setNoTabbar(NO_TABBAR);

/**
 * Počet vecí, ktoré čakajú na používateľa – číslo na ikone lišty.
 * Analytika: nové nákupy bez dokladu (7 dní, UX-008) + bločky na kontrolu.
 * Recepty číslo nemajú (ako v mockupe) – naplánované recepty sú v Pláne týždňa a na Domove.
 */
function useBadges(householdId: string): Record<Badge, number> {
  // Zoznamy: fialová bodka, keď nakupujem a čaká na mňa žiadosť o pridanie.
  const me = useUserId();
  const mine = (useHubSessions(householdId).data ?? []).find((s) => s.shopper_id === me);
  const requests = useRequests(mine?.list_id, mine?.id);
  const pendingReq = (requests.data ?? []).filter((r) => r.status === "PENDING").length;
  const lists = useLists(householdId);
  const receipts = useReceipts(householdId);
  const now = Date.now();
  // Len nové chýbajúce bločky (7 dní); celý zoznam za 30 dní je na Domove a vo Výdavkoch.
  const missing = (lists.data ?? []).filter((l) => isMissing(l, now, MISSING_NEW_MS)).length;
  const review = (receipts.data ?? []).filter(needsAttention).length;
  return { analytics: missing + review, lists: pendingReq };
}

function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  return online;
}

/** Rám aplikácie: obsah + spodná navigácia + hlásenia o spojení. */
export function AppShell() {
  const { household } = useHousehold();
  const realtime = useHouseholdRealtime(household.id);
  const online = useOnline();
  const location = useLocation();
  const { pathname } = location;
  const stack = stackOf(location.state, pathname);
  const navigate = useNavigate();
  const toast = useToast();
  const [voice, setVoice] = useState<false | { listId?: string }>(false);
  // Mikrofón v poli zoznamu otvorí ten istý hlasový režim, rovno pre daný zoznam.
  useEffect(() => {
    const f = (e: Event) => setVoice({ listId: (e as CustomEvent<{ listId?: string }>).detail?.listId });
    window.addEventListener(VOICE_EVENT, f);
    return () => window.removeEventListener(VOICE_EVENT, f);
  }, []);
  // Kým sa píše do textového poľa (na telefóne je otvorená klávesnica), spodná lišta sa skryje – inak by
  // ležala nad klávesnicou a zakrývala výsledky (bod 13). Na počítači ostáva (pravidlo len pre dotyk v adapt.css).
  useEffect(() => {
    const isText = (el: EventTarget | null) =>
      el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && /^(text|search|email|url|tel|number|password)$/.test(el.type));
    const on = (e: FocusEvent) => document.body.classList.toggle("kb-field", isText(e.target));
    const off = (e: FocusEvent) => !isText(e.relatedTarget) && document.body.classList.remove("kb-field");
    document.addEventListener("focusin", on);
    document.addEventListener("focusout", off);
    return () => {
      document.removeEventListener("focusin", on);
      document.removeEventListener("focusout", off);
      document.body.classList.remove("kb-field");
    };
  }, []);
  const badges = useBadges(household.id);
  // Návrhy v poli zoznamu sa načítajú vopred, aby po otvorení zoznamu nepribudli neskôr (skok poľa).
  useFrequentItems(household.id);
  useStapleItems(household.id);
  useInAppNotices(household.id);
  const showTabs = !NO_TABBAR.some((re) => re.test(pathname));
  const screen = useRef<HTMLDivElement>(null);
  const { style } = useTheme();
  const help = useHelp();
  const helpUi = useHelpUi();
  useEffect(() => {
    document.body.classList.toggle("no-tabs", !showTabs);
  }, [showTabs]);

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col pt-safe">
      {!online && <OfflineBanner />}
      {online && realtime === "reconnecting" && (
        <div role="status" className="bg-info-soft px-4 py-2 text-center text-sm text-info">
          {t("status.reconnecting")}
        </div>
      )}
      <main className="flex-1" style={showTabs ? { paddingBottom: "var(--tabbar-space)" } : undefined}>
        {/* Čakanie na kód obrazovky je mimo obrazovky: pri prechode ostane stará, kým nie je nová hotová. */}
        <Suspense fallback={null}>
          <div key={screenKey(pathname)} ref={screen} className="screen-in">
            {/* Chyba jednej obrazovky nezhodí lištu ani appku; po prechode inam sa poistka obnoví (kľúč obrazovky). */}
            <ErrorBoundary>
              <Outlet />
            </ErrorBoundary>
          </div>
        </Suspense>
      </main>
      {/* Varenie a Ochutnávač majú vlastné ťahy do strán (krok / fotka) – tam okraj nezatvára obrazovku. */}
      {/* Späť ťahom z okraja len tam, kde je kam sa vrátiť v rade záložky (nie na jej začiatku). */}
      <EdgeBack screen={screen} enabled={stack.depth > 0 && !OWN_SWIPE.test(pathname)} />
      {style === "glass" && (
        // Pozadie Fotiek a skla ako v mockupe: rozmazaná fotka trhu so závojom.
        <div className="bhm bhm-bg" aria-hidden>
          <div className="bgl">
            <div className="bgb pic-trh_p" />
            <div className="veil" />
          </div>
        </div>
      )}
      {showTabs && (
        <div className="bhm bhm-tabs">
          <div className="tabfade" aria-hidden="true" />
          <TabBar location={location} badges={badges} voiceOn={!!voice} onVoice={() => setVoice({})} />
        </div>
      )}
      {voice && (
        <Suspense fallback={null}>
          {/* Hlasový režim prekrýva lištu – hlášky idú hore. */}
          <div data-notab style={{ display: "contents" }} />
          <VoiceSession
            listId={voice.listId}
            onClose={() => animateChange("down", () => setVoice(false))}
            onSaved={(store, r) => {
              const fromList = !!voice.listId;
              setVoice(false);
              // Otvorené zo zoznamu → späť doň. Z lišty → Nákupy, kde sa zoznam na pár sekúnd rozsvieti.
              if (fromList) navigate(`/lists/${r.listId}`);
              else navigate("/lists", { state: tabState({ highlight: r.listId }) });
              const n = r.added + r.merged + r.requests;
              // Až po zatvorení hlasového režimu, aby sa hláška ukázala nad lištou (nie hore).
              setTimeout(() =>
                toast.show(
                  r.requests
                    ? tn("voice.savedRequests", r.requests, { store })
                    : t("voice.savedItems", { store, count: tn("shop.itemCount", n) }),
                  "success",
                ),
              );
            }}
          />
        </Suspense>
      )}
      {/* Pomoc: nápovedy („?“), ponuka pomoci, ukážka a uvítanie pri prvom spustení. */}
      <Coach blocked={!!helpUi.demo || !help.started} />
      <HelpMenu />
      <Demo />
      <Welcome />
    </div>
  );
}

type Tab = (typeof TABS)[number];

/** Obrazovky s vlastným ťahom do strán (varenie: kroky, Ochutnávač: fotky). */
const OWN_SWIPE = /\/cook\/?$|\/recipes\/taste\/?$/;


/**
 * Návrat potiahnutím z ľavého okraja doprava (ako v iPhone appkách). Obrazovka ide za prstom
 * a za ňou sa stmaví; po pustení za tretinou šírky (alebo rýchlym švihom) sa appka vráti späť.
 * Len v appke spustenej z plochy – v Safari má rovnaké gesto prehliadač sám.
 */
function EdgeBack({ screen, enabled }: { screen: RefObject<HTMLDivElement | null>; enabled: boolean }) {
  const navigate = useNavigate();
  const dim = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    if (!enabled || !standalone) return;
    let start: { x: number; y: number; t: number } | null = null;
    let dx = 0;
    let active = false;
    const el = () => screen.current;
    // Posun obrazovky (transform) z nej urobí kontajner pre pevné prvky (pole dole, okná) – bez opravy by
    // počas ťahu odskočili na koniec stránky. Preto sa im pri začiatku ťahu dopočíta vyrovnanie.
    let fixed: HTMLElement[] = [];
    const pin = () => {
      const node = el();
      if (!node) return;
      const cand = [...node.querySelectorAll<HTMLElement>(".dock, .bhm-full, .bhm-ovl, .fixed, [data-fixed]")].filter((x) => getComputedStyle(x).position === "fixed");
      const before = cand.map((x) => x.getBoundingClientRect());
      node.style.transform = "translateX(0px)";
      fixed = cand;
      cand.forEach((x, i) => {
        const r = x.getBoundingClientRect();
        x.style.translate = `${before[i]!.left - r.left}px ${before[i]!.top - r.top}px`;
      });
    };
    const unpin = () => {
      fixed.forEach((x) => (x.style.translate = ""));
      fixed = [];
    };
    const paint = (x: number, anim: boolean) => {
      const node = el();
      if (!node) return;
      node.style.transition = anim ? "transform var(--dur-3) var(--ease-out)" : "none";
      node.style.transform = `translateX(${x}px)`;
      if (dim.current) {
        dim.current.style.transition = anim ? "opacity var(--dur-3)" : "none";
        dim.current.style.setProperty("--dim", String(Math.max(0, 0.18 * (1 - x / window.innerWidth))));
        dim.current.style.opacity = x ? "1" : "0";
      }
    };
    let from = "";
    const down = (e: TouchEvent) => {
      const p = e.touches[0];
      if (!p || p.clientX > 20 || e.touches.length > 1) return;
      start = { x: p.clientX, y: p.clientY, t: Date.now() };
      from = window.location.href;
      dx = 0;
      active = false;
    };
    const move = (e: TouchEvent) => {
      const p = e.touches[0];
      if (!start || !p) return;
      const x = p.clientX - start.x;
      const y = p.clientY - start.y;
      if (!active) {
        if (Math.abs(y) > 10 && Math.abs(y) > Math.abs(x)) { start = null; return; }
        if (x < 10) return;
        active = true;
        pin();
      }
      e.preventDefault();
      dx = Math.max(0, x);
      paint(dx, false);
    };
    const up = () => {
      if (!start || !active) { start = null; return; }
      const fast = dx > 40 && Date.now() - start.t < 250;
      start = null;
      active = false;
      if (dx > window.innerWidth / 3 || fast) {
        haptic(8);
        paint(window.innerWidth, true);
        window.setTimeout(() => {
          // Obrazovka už odišla prstom – návrat len jemne prelinie (bez druhej animácie posunu).
          // Stav sa vráti až po vykreslení predchádzajúcej obrazovky, aby nebolo vidieť bliknutie.
          setNextTransition("fade", () => {
            const node = el();
            if (node) { node.style.transition = ""; node.style.transform = ""; }
            unpin();
            if (dim.current) { dim.current.style.transition = "none"; dim.current.style.opacity = "0"; }
          });
          // Poistka: ak sa medzitým vrátil aj systém (gesto späť v iPhone), druhý krok späť nerobíme – inak by
          // appka skočila o dve obrazovky (recept → kategória → Recepty).
          if (window.location.href === from) navigate(-1);
        }, 230);
      } else {
        paint(0, true);
        window.setTimeout(() => {
          const node = el();
          if (node && !active) { node.style.transition = ""; node.style.transform = ""; }
          unpin();
        }, 300);
      }
    };
    document.addEventListener("touchstart", down, { passive: true });
    document.addEventListener("touchmove", move, { passive: false });
    document.addEventListener("touchend", up);
    document.addEventListener("touchcancel", up);
    return () => {
      document.removeEventListener("touchstart", down);
      document.removeEventListener("touchmove", move);
      document.removeEventListener("touchend", up);
      document.removeEventListener("touchcancel", up);
    };
  }, [enabled, navigate, screen]);
  return <div ref={dim} className="edge-dim" style={{ opacity: 0 }} aria-hidden />;
}

/** Obrazovka pre animáciu prechodu: záložky Prehľadov sú jedna obrazovka (animuje sa len obsah pod nimi). */
function screenKey(pathname: string) {
  return /^\/analytics(\/(products|stores))?\/?$/.test(pathname) ? "/analytics" : pathname;
}

/** Spodná lišta presne ako v mockupe (prototyp/src/main.jsx TabBar). */
function TabBar({ location, badges, voiceOn, onVoice }: { location: { pathname: string; state: unknown }; badges: Record<Badge, number>; voiceOn: boolean; onVoice: () => void }) {
  const navigate = useNavigate();
  const current = stackOf(location.state, location.pathname).tab;
  const btn = (tab: Tab) => {
    const on = current === tab.key && !voiceOn;
    const n = tab.badge ? badges[tab.badge] : 0;
    return (
      <button
        type="button"
        key={tab.key}
        className={on ? "on" : ""}
        aria-current={on ? "page" : undefined}
        // Iná záložka = tam, kde si ju opustil; aktívna = na jej začiatok, na začiatku navrch.
        onClick={() => goTab(tab.key, navigate, location, restoreScroll)}
      >
        <span className="tic">
          <I n={tab.icon} />
          {n > 0 && (
            // Odznak je len vizuálny („9+“); čítačka prečíta presný počet zo skrytého textu za názvom karty.
            <span className="tbadge" key={n} aria-hidden="true">
              {n > 9 ? "9+" : n}
            </span>
          )}
        </span>
        {t(tab.label)}
        {n > 0 && <span className="sr-only">, {tab.badge === "lists" ? t("nav.request") : tn("nav.waiting", n)}</span>}
      </button>
    );
  };
  return (
    <nav className="tabbar" aria-label={t("nav.label")}>
      {TABS.slice(0, 2).map(btn)}
      <button
        type="button"
        className={`tmic${voiceOn ? " on" : ""}`}
        onClick={() => {
          haptic(12);
          // iPhone pustí mikrofón do nahrávania len z ťuknutia – pripravíme ho hneď.
          primeAudio();
          onVoice();
        }}
        aria-label={t("voice.open")}
      >
        <span className="tmb">
          <I n="microphone" w="fill" />
        </span>
      </button>
      {TABS.slice(2).map(btn)}
    </nav>
  );
}
