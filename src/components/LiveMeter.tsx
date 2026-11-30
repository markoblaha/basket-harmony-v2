/** Aktívny nákup: odznak „Naživo“ s blikajúcou bodkou a pruh postupu s leskom (štýly src/styles/live.css). */
import { t } from "@/i18n";

export function LiveMeter({ done, n }: { done: number; n: number }) {
  const pct = n ? Math.round((done / n) * 100) : 0;
  return (
    <span className="lv-meta">
      <span className="lv-badge">
        <i aria-hidden="true" />
        {t("home.liveBadge")}
      </span>
      <span className="lv-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={t("home.inCart", { done, n })}>
        <i style={{ width: `${pct}%` }} />
      </span>
    </span>
  );
}
