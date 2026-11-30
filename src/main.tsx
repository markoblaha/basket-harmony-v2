import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { App } from "./App";
import { AuthProvider } from "./features/auth/AuthProvider";
import { ToastProvider } from "./components/toast";
import { TestEnvBadge } from "./components/ui";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { installErrorReporting } from "./lib/errorReport";
import { I18nProvider, getLocale } from "./i18n";
import { loadLocale, setActiveLocale } from "./i18n/core";
import { ThemeProvider } from "./theme/ThemeProvider";
import { isNetworkError, persistCache, restoreCache } from "./lib/offlineCache";
import "./styles.css";
import frauncesLatin from "@fontsource-variable/fraunces/files/fraunces-latin-opsz-normal.woff2?url";
import frauncesLatinExt from "@fontsource-variable/fraunces/files/fraunces-latin-ext-opsz-normal.woff2?url";
import "./design.css";
import "./styles/shell.css";
import "./styles/lists.css";
import "./styles/list-detail.css";
import "./styles/shopping.css";
import "./styles/analytics.css";
import "./styles/receipts.css";
import "./styles/recipes.css";
import "./styles/more.css";
import "./styles/voice.css";
import "./styles/themes.css";
import "./mockup/mockup.css";
import "./mockup/assets.css";
import "./features/recipes/kniha.css";
import "./mockup/adapt.css";
import "./features/lists/pick.css";
import "./styles/analytics-v2.css";
import "./styles/perf.css";
import "./styles/bistro.css";
import "./styles/live.css";
import "./styles/pro.css";

// Náhľad vzhľadu „pro“ (zatiaľ len pre tému Sklo): ?pro=1 zapne, ?pro=0 vypne; pamätá sa v zariadení.
try {
  const q = new URLSearchParams(location.search).get("pro");
  if (q === "1") localStorage.setItem("bh.pro", "1");
  if (q === "0") localStorage.removeItem("bh.pro");
  document.documentElement.classList.toggle("pro", localStorage.getItem("bh.pro") === "1");
} catch {
  /* bez úložiska ostáva pôvodný vzhľad */
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Údaje sa obnovia pri návrate do aplikácie (napr. z inej appky v mobile).
      refetchOnWindowFocus: true,
      staleTime: 10_000,
      retry: (count, error) => {
        // Chyby oprávnení nemá zmysel opakovať.
        const msg = (error as { message?: string })?.message ?? "";
        if (/^[A-Z_]+$/.test(msg) || /permission/i.test(msg)) return false;
        return count < 2;
      },
    },
    mutations: {
      // Slabý signál v obchode: úprava sa skúsi znova (s odstupom), kým sa nepodarí. Bez signálu čaká
      // a odošle sa sama po pripojení. Opakovanie je bezpečné: odškrtnutie nastavuje stav a pridanie má
      // jedinečné ID požiadavky (server ho nevytvorí dvakrát).
      retry: (count, error) => isNetworkError(error) && count < 8,
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 15_000),
    },
  },
});
// Posledné údaje z telefónu (zoznamy, položky…) – appka sa ukáže hneď, aj bez signálu.
restoreCache(queryClient);
persistCache(queryClient);
// Po nasadení novej verzie môže uložená (stará) stránka chcieť časť kódu, ktorá už na serveri nie je –
// appka sa vtedy raz sama obnoví (inak by ostala prázdna obrazovka). Poistka proti opakovaniu: raz za minútu.
window.addEventListener("vite:preloadError", (e) => {
  try {
    const last = Number(sessionStorage.getItem("bh.reloadAt") ?? 0);
    if (Date.now() - last < 60_000) return;
    sessionStorage.setItem("bh.reloadAt", String(Date.now()));
  } catch {
    /* bez úložiska – obnoví sa aj tak */
  }
  e.preventDefault();
  location.reload();
});
// Písmo nadpisov a krokov varenia (Fraunces) sťahovať hneď pri štarte: obrazovka, ktorá najprv ukazuje len „Načítavam…“
// (varenie), by inak text vykreslila náhradným písmom a po stiahnutí Fraunces ho celý prelomila (CLS 0,46, audit
// PERFORMANCE-007). Väčšina obrazoviek písmo aj tak potrebuje, takže sa nič navyše nesťahuje – len skôr.
for (const href of [frauncesLatin, frauncesLatinExt]) {
  const link = document.createElement("link");
  link.rel = "preload";
  link.as = "font";
  link.type = "font/woff2";
  link.crossOrigin = "anonymous";
  link.href = href;
  document.head.appendChild(link);
}
// Chyby z prevádzky do client_errors (audit N-3) – len v zostavenej appke, nie pri vývoji.
if (import.meta.env.PROD) installErrorReporting();
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => void navigator.serviceWorker.register("/sw.js").catch(() => undefined));
}

// Anglický slovník sa stiahne pred prvým vykreslením len vtedy, keď je zvolená angličtina.
// Keď sa nestiahne (napr. prvé spustenie bez signálu), appka sa ukáže po slovensky.
void loadLocale(getLocale())
  .catch(() => setActiveLocale("sk"))
  .then(render);

function render() {
  createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ToastProvider>
            <I18nProvider>
              <ErrorBoundary>
                <App />
              </ErrorBoundary>
              <TestEnvBadge />
            </I18nProvider>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
  );
}
