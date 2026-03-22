import { parseISO } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";

/** India Standard Time — church calendar and displayed times. */
export const APP_TIMEZONE = "Asia/Kolkata";

function toDate(value: string | Date): Date {
  if (value instanceof Date) return value;
  const s = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return parseISO(`${s}T12:00:00`);
  }
  return parseISO(s);
}

/** Format an ISO or date-only string (or Date) in IST. */
export function formatIst(value: string | Date | undefined | null, pattern: string): string {
  if (value == null || value === "") return "";
  const d = typeof value === "string" ? toDate(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return formatInTimeZone(d, APP_TIMEZONE, pattern);
}

/** Today's calendar date in IST as `yyyy-MM-dd` (for forms and filters). */
export function istCalendarDateString(ref: Date = new Date()): string {
  return formatInTimeZone(ref, APP_TIMEZONE, "yyyy-MM-dd");
}

export function isIstSameDayAsDateOnly(dateOnly: string, ref: Date = new Date()): boolean {
  const norm = dateOnly.slice(0, 10);
  return norm === istCalendarDateString(ref);
}

export function isDateOnlyBeforeIstToday(dateOnly: string, ref: Date = new Date()): boolean {
  return dateOnly.slice(0, 10) < istCalendarDateString(ref);
}
