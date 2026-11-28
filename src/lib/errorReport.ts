/**
 * Hlásenie chýb z prevádzky (audit N-3): pád obrazovky (ErrorBoundary) a nezachytené chyby JS sa zapíšu
 * do tabuľky client_errors (funkcia log_client_error – len prihlásený, najviac 30 za hodinu). Majiteľ ich vidí v Supabase.
 * Neposiela sa obsah zoznamov ani iné údaje používateľa – len text chyby, stopa, obrazovka bez id a verzia appky.
 */
import { supabase } from "./supabase";

type Kind = "render" | "error" | "promise";
const seen = new Set<string>();
let sent = 0;
/** Šum a výpadky siete – nie sú chybou appky (offline režim ich rieši sám). */
const NOISE = /ResizeObserver loop|Failed to fetch|NetworkError|Load failed|AbortError|The user aborted|Importing a module script failed/i;

export function reportError(kind: Kind, err: unknown): void {
  try {
    const e = err instanceof Error ? err : null;
    const message = (e?.message ?? (typeof err === "string" ? err : String((err as { message?: unknown } | null)?.message ?? err))).slice(0, 500);
    if (!message || NOISE.test(message)) return;
    const key = `${kind}:${message}`;
    if (seen.has(key) || sent >= 20) return;
    seen.add(key);
    sent++;
    void supabase
      .rpc("log_client_error", {
        p_kind: kind,
        p_message: message,
        p_stack: (e?.stack ?? "").slice(0, 4000),
        p_route: location.pathname.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ":id").slice(0, 200),
        p_build: __BUILD_TIME__,
        p_agent: navigator.userAgent.slice(0, 200),
      })
      .then(
        () => undefined,
        () => undefined,
      );
  } catch {
    /* hlásenie chyby nesmie spôsobiť ďalšiu chybu */
  }
}

/** Zachytí chyby mimo Reactu (udalosti, časovače, nezachytené prísľuby). */
export function installErrorReporting(): void {
  window.addEventListener("error", (ev) => reportError("error", ev.error ?? ev.message));
  window.addEventListener("unhandledrejection", (ev) => reportError("promise", ev.reason));
}
