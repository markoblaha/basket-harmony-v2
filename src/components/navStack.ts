/**
 * Navigácia ako v appkách iPhonu: každá záložka lišty má vlastný rad obrazoviek („zásobník“).
 *
 * - Obrazovka otvorená z inej obrazovky patrí do záložky, v ktorej si bol (zoznam otvorený z Domova je v Domove:
 *   Späť vedie na Domov, v lište svieti Domov). Späť je vždy krok na predchádzajúcu obrazovku toho istého radu
 *   a nesie jej názov („‹ Domov“, „‹ Týždenný nákup“).
 * - Ťuk na inú záložku ju otvorí tam, kde si ju opustil (napr. Výdavky → Kategória), ale len na obrazovke jej
 *   vlastnej časti – nastavenia či obrazovka inej záložky otvorená odtiaľ sa nevracia (`restoreChain`); ťuk na
 *   aktívnu záložku vráti na jej začiatok, ďalší ťuk posunie navrch.
 * - Domov (/) je začiatok appky: prechod naň vždy začína nový rad.
 *
 * Poloha v rade sa ukladá do stavu histórie (`bh`), takže funguje aj krok späť prehliadača, gesto z okraja
 * a obnovenie stránky. Otvorenie appky priamo na podstránke (odkaz z upozornenia) nemá predchádzajúcu
 * obrazovku – Späť vtedy vedie na začiatok záložky.
 */
import { useEffect } from "react";
import { useLocation, useNavigate, type NavigateFunction } from "react-router";
import { t, type Key } from "@/i18n";

export type TabKey = "home" | "lists" | "recipes" | "money";
export type Stack = { tab: TabKey; depth: number; parent?: string; parentTitle?: string };
type Loc = { pathname: string; search: string; state: unknown; key: string };

export const TAB_ROOT: Record<TabKey, string> = { home: "/", lists: "/lists", recipes: "/recipes", money: "/analytics" };

/** Záložka, kam obrazovka patrí podľa adresy (keď nevieme, odkiaľ prišla). */
export function sectionOf(p: string): TabKey {
  if (p.startsWith("/lists") || p.startsWith("/history") || p.startsWith("/scan")) return "lists";
  if (p.startsWith("/recipes")) return "recipes";
  if (p.startsWith("/analytics") || p.startsWith("/receipts")) return "money";
  return "home";
}

const clean = (p: string) => p.replace(/\/$/, "") || "/";

/** Poloha obrazovky v rade záložky (zo stavu histórie; bez neho podľa adresy). */
export function stackOf(state: unknown, pathname: string): Stack {
  const s = (state as { bh?: Stack } | null)?.bh;
  if (s) return s;
  return { tab: sectionOf(pathname), depth: 0 };
}

/* ---------------------------------------------------------- názvy obrazoviek pre tlačidlo Späť */
const titles = new Map<string, string>();
/** Obrazovka s vlastným názvom (zoznam, recept, kolekcia): ďalšia obrazovka ukáže „‹ názov“. */
export function useScreenTitle(title: string | undefined) {
  const { key } = useLocation();
  useEffect(() => {
    if (title) titles.set(key, title);
  }, [key, title]);
}

/** Názvy začiatkov záložiek a častých obrazoviek (keď obrazovka svoj názov neohlásila). */
const LABELS: Record<string, Key> = {
  "/": "nav.home",
  "/lists": "nav.lists",
  "/history": "ls.history",
  "/recipes": "recipes.title",
  "/analytics": "mn.title",
  "/receipts": "mn.receipts",
  "/more": "more.title",
  "/health": "hl.title",
};

/* ---------------------------------------------------------- zápis do histórie */
const TAB_FLAG = "bhTab";
/** Stav pre prechod, ktorý má začať nový rad záložky (napr. po uložení hlasom → Nákupy). */
export function tabState<T extends object>(extra?: T): T & { [TAB_FLAG]: true } {
  return { ...(extra as T), [TAB_FLAG]: true };
}

/* eslint-disable @typescript-eslint/no-explicit-any -- obal ľubovoľnej histórie (react-router BrowserHistory) */
type Hist = {
  location: { pathname: string; state: unknown; key: string };
  push: (to: any, state?: any, ...rest: any[]) => void;
  replace: (to: any, state?: any, ...rest: any[]) => void;
};
/* eslint-enable @typescript-eslint/no-explicit-any */

const pathOf = (to: unknown, current: string) => {
  if (typeof to === "string") return clean(to.split(/[?#]/)[0] || current);
  return clean((to as { pathname?: string }).pathname || current);
};

/** Poloha novej obrazovky: pri vstupe hlbšie (push) o krok ďalej v tom istom rade, pri výmene (replace) rovnaká. */
export function nextStack(kind: "push" | "replace", to: string, state: unknown, cur: { pathname: string; state: unknown; key: string }): Stack {
  const here = stackOf(cur.state, cur.pathname);
  if ((state as Record<string, unknown> | null)?.[TAB_FLAG]) return { tab: sectionOf(to), depth: 0 };
  // Domov je začiatok appky – nikdy nie je „vnútri“ inej záložky.
  if (to === "/") return { tab: "home", depth: 0 };
  // Odkaz na začiatok vlastnej záložky (napr. „Výdavky“ v drobčekovej ceste) = späť na začiatok, nie ďalšia vrstva.
  if (to === TAB_ROOT[here.tab]) return { tab: here.tab, depth: 0 };
  if (kind === "replace") return here;
  return { tab: here.tab, depth: here.depth + 1, parent: clean(cur.pathname), parentTitle: titles.get(cur.key) };
}

/** Zabalí push/replace histórie tak, aby každý záznam niesol svoju polohu v rade záložky. */
export function withStacks<H extends Hist>(h: H): H {
  const wrap = (kind: "push" | "replace") => (to: unknown, state?: unknown, ...rest: unknown[]) => {
    const cur = h.location;
    const bh = nextStack(kind, pathOf(to, cur.pathname), state, cur);
    const usr = { ...((state as object | null) ?? {}), bh } as Record<string, unknown>;
    delete usr[TAB_FLAG];
    return (h[kind] as (...a: unknown[]) => void)(to, usr, ...rest);
  };
  const push = wrap("push");
  const replace = wrap("replace");
  return new Proxy(h, {
    get(target, prop, recv) {
      if (prop === "push") return push;
      if (prop === "replace") return replace;
      return Reflect.get(target, prop, recv);
    },
  });
}

/* ---------------------------------------------------------- tlačidlo Späť */
/** Dlhý názov sa do hlavičky nezmestí – vtedy len „Späť“ (ako iPhone). */
const fit = (s: string) => (s.length > 18 ? t("common.back") : s);

/**
 * Späť na predchádzajúcu obrazovku toho istého radu, s jej názvom. `fallback` je názov, ktorý obrazovka ukazovala
 * doteraz (použije sa, keď predchádzajúca obrazovka svoj názov neohlásila). Bez predchádzajúcej obrazovky
 * (appka otvorená priamo tu) vedie na `fallbackTo` alebo začiatok záložky.
 */
export function useBack(fallback?: string, fallbackTo?: string) {
  const loc = useLocation();
  const navigate = useNavigate();
  const s = stackOf(loc.state, loc.pathname);
  const to = fallbackTo ?? TAB_ROOT[s.tab];
  const named = s.parent ? s.parentTitle ?? (LABELS[s.parent] ? t(LABELS[s.parent]!) : undefined) : undefined;
  const label = fit(s.depth > 0 ? named ?? fallback ?? t("common.back") : fallback ?? (LABELS[to] ? t(LABELS[to]!) : t("common.back")));
  const go = () => (s.depth > 0 ? navigate(-1) : navigate(to, { replace: true }));
  return { label, go, depth: s.depth, tab: s.tab };
}

/* ---------------------------------------------------------- lišta: pamäť radov záložiek */
const stacks: Partial<Record<TabKey, Loc[]>> = {};

/** Obrazovky, z ktorých sa lištou odísť nedá (bez lišty) – po návrate na záložku sa neobnovujú. */
let noTabbar: RegExp[] = [];
export function setNoTabbar(list: RegExp[]) {
  noTabbar = list;
}

/** Zapamätá si zobrazenú obrazovku v rade jej záložky (volá sa po každom prechode). */
export function rememberScreen(loc: Loc) {
  const s = stackOf(loc.state, loc.pathname);
  const prev = stacks[s.tab] ?? [];
  stacks[s.tab] = [...prev.slice(0, s.depth), loc];
}

/**
 * Časť radu záložky, ktorá sa po návrate na ňu obnoví: len obrazovky jej vlastnej časti appky, bez obrazoviek bez lišty.
 * Rad sa končí pred prvou cudzou obrazovkou – nastavenia (/more) otvorené z Receptov, bloček otvorený z Domova
 * či kategória výdavkov z Nákupov sa po odchode lištou nevracajú pod inou záložkou (ťuk na Recepty = recepty).
 */
export function restoreChain<L extends { pathname: string }>(tab: TabKey, saved: L[], blocked: RegExp[] = noTabbar): L[] {
  const cut = saved.findIndex((l) => !ownScreen(tab, l.pathname) || blocked.some((re) => re.test(l.pathname)));
  return cut < 0 ? saved : saved.slice(0, cut);
}

/** Obrazovka patrí záložke: jej časť appky. Nastavenia a profil (/more…) nepatria žiadnej. */
function ownScreen(tab: TabKey, pathname: string) {
  const p = clean(pathname);
  if (p === "/more" || p.startsWith("/more/")) return false;
  return sectionOf(p) === tab;
}

/**
 * Ťuk na záložku v lište. Iná záložka → tam, kde si ju opustil (rad jej vlastných obrazoviek, aby Späť fungovalo);
 * aktívna záložka hlbšie v rade → na jej začiatok; na začiatku → navrch.
 */
export function goTab(tab: TabKey, navigate: NavigateFunction, here: { pathname: string; state: unknown }, restoreScroll: (key: string) => void) {
  const cur = stackOf(here.state, here.pathname);
  if (cur.tab === tab) {
    if (cur.depth > 0) navigate(-cur.depth);
    else if (clean(here.pathname) !== TAB_ROOT[tab]) navigate(TAB_ROOT[tab], { state: tabState() });
    else window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  const chain = restoreChain(tab, stacks[tab] ?? []);
  if (chain.length <= 1) {
    if (chain[0]) restoreScroll(chain[0].key);
    navigate(chain[0] ? chain[0].pathname + chain[0].search : TAB_ROOT[tab], { state: tabState() });
    return;
  }
  // Predchádzajúce obrazovky radu sa vrátia do histórie potichu (s pôvodnými kľúčmi – aj s polohou posúvania),
  // posledná sa otvorí normálne.
  const base = (window.history.state as { idx?: number } | null)?.idx ?? 0;
  chain.slice(0, -1).forEach((l, i) => {
    window.history.pushState({ usr: l.state, key: l.key, idx: base + 1 + i }, "", l.pathname + l.search);
  });
  const last = chain[chain.length - 1]!;
  const { bh: _bh, ...rest } = (last.state as { bh?: Stack } | null) ?? {};
  restoreScroll(last.key);
  navigate(last.pathname + last.search, { state: rest });
}
