import { format } from "date-fns";

/**
 * Parse a date string from the database.
 * SQLite `datetime('now')` returns "YYYY-MM-DD HH:MM:SS" in UTC; meeting
 * fields are stored as ISO strings. Both are normalised here.
 */
export function parseDbDate(value: string): Date {
  if (value.includes("T")) return new Date(value);
  return new Date(`${value.replace(" ", "T")}Z`);
}

/** "5 May 2026, 14:30" */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "-";
  const date = parseDbDate(value);
  return Number.isNaN(date.getTime()) ? "-" : format(date, "d MMM yyyy, HH:mm");
}

/** "5 May 2026" */
export function formatDate(value: string | null | undefined): string {
  if (!value) return "-";
  const date = parseDbDate(value);
  return Number.isNaN(date.getTime()) ? "-" : format(date, "d MMM yyyy");
}
