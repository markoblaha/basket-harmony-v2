/**
 * Poistka pre neočakávanú chybu pri vykresľovaní (audit FRONTEND-001). Bez nej React 19 zhodí celú appku
 * a ostane biela obrazovka bez cesty ďalej. Obrazovka s chybou ukáže hlášku a „Obnoviť“; v obale obrazovky
 * (AppShell) ostane lišta, takže sa dá prejsť inam. Údaje sa nestratia – sú v databáze a v pamäti zariadenia.
 */
import { Component, type ErrorInfo, type ReactNode } from "react";
import { t } from "@/i18n";
import { reportError } from "@/lib/errorReport";
import { Banner, Button } from "./ui";

type Props = { children: ReactNode };
type State = { failed: boolean };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Chyba obrazovky", error, info.componentStack);
    // Hlásenie do client_errors (audit N-3) – majiteľ uvidí, kde a prečo obrazovka spadla.
    reportError("render", error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="p-4" role="alert">
        <Banner tone="danger" title={t("common.crashTitle")} action={<Button onClick={() => location.reload()}>{t("common.reload")}</Button>}>
          {t("common.crashBody")}
        </Banner>
      </div>
    );
  }
}
