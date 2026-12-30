/**
 * Deň nákupu ako malý kalendár (Domov aj Nákupy; pokyn majiteľa 8. 12.): hore „dnes“ alebo skratka dňa,
 * dole číslo dňa. Pri viacerých nákupoch v tom istom obchode ich hneď rozlíšiš. Bez dňa košík.
 * Dátum je aj v texte karty, preto je dlaždica pre čítačku skrytá. Štýly .hday v src/styles/home.css.
 */
import { formatDateTime, t } from "@/i18n";
import { I } from "@/mockup/ui";

export function DayTile({ day }: { day: string | null }) {
  if (!day) return <span className="hday ic" aria-hidden="true"><I n="basket" /></span>;
  const d = new Date(`${day}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((d.getTime() - today.getTime()) / 86_400_000);
  // „zajtra“ by sa do dlaždice nezmestilo – je v texte riadku, tu skratka dňa
  const top = diff === 0 ? t("date.today") : formatDateTime(d, { weekday: "short" });
  return (
    <span className={`hday${diff === 0 ? " now" : diff < 0 ? " past" : ""}`} aria-hidden="true">
      <small>{top}</small>
      <b>{d.getDate()}</b>
    </span>
  );
}
