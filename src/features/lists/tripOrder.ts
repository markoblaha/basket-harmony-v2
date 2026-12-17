/**
 * Poradie otvorených nákupov – jedno pravidlo pre Domov aj Nákupy, aby obe obrazovky ukazovali zoznamy
 * v rovnakom poradí (dva zoznamy „Lidl“ na ten istý deň nesmú mať na Domove a v Nákupoch prehodené ceny).
 * Dnes · tento týždeň · zmeškané (najnovší deň hore) · neskôr a bez dňa; v rámci dňa podľa času, potom najnovší.
 */
import { addDays, isoDay } from "./dates";

export type TripBucket = "today" | "week" | "past" | "later";
export const TRIP_BUCKETS: TripBucket[] = ["today", "week", "past", "later"];

type Trip = { planned_for: string | null; planned_time: string | null; created_at: string };

export function tripBucket(day: string | null, now = new Date()): TripBucket {
  if (!day) return "later";
  const today = isoDay(now);
  if (day === today) return "today";
  if (day < today) return "past";
  return day <= isoDay(addDays(now, 6)) ? "week" : "later";
}

export function compareTrips(a: Trip, b: Trip, now = new Date()): number {
  const ba = TRIP_BUCKETS.indexOf(tripBucket(a.planned_for, now));
  const bb = TRIP_BUCKETS.indexOf(tripBucket(b.planned_for, now));
  if (ba !== bb) return ba - bb;
  const day = (a.planned_for ?? "9999").localeCompare(b.planned_for ?? "9999");
  return (TRIP_BUCKETS[ba] === "past" ? -day : day) || (a.planned_time ?? "99").localeCompare(b.planned_time ?? "99") || b.created_at.localeCompare(a.created_at);
}
