// Delay classification from PRD 2.4.
//
// Each module has a planned completion date. If the module is past that date
// and not yet 100% complete, the delay (in days) is today - planned date.
//   Low      < 3 days
//   Medium   3-7 days
//   High     > 7 days
//   Critical > 14 days

import type { Module } from "@/lib/db/types";
import { isComplete, moduleProgress } from "./progress";

export type DelaySeverity = "none" | "low" | "medium" | "high" | "critical";

export interface DelayInfo {
  delayDays: number;
  severity: DelaySeverity;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Map a positive delay (in days) to a severity bucket. */
export function severityForDays(days: number): DelaySeverity {
  if (days <= 0) return "none";
  if (days > 14) return "critical";
  if (days > 7) return "high";
  if (days >= 3) return "medium";
  return "low";
}

/**
 * Compute the delay for a module given its planned completion date and its
 * current weighted progress. Returns `{ delayDays: 0, severity: "none" }`
 * when the module has no planned date, is already complete, or is on time.
 */
export function computeDelay(
  plannedDate: string | null,
  progress: number,
  today: Date = new Date(),
): DelayInfo {
  if (!plannedDate || isComplete(progress)) {
    return { delayDays: 0, severity: "none" };
  }
  const planned = startOfDay(new Date(`${plannedDate}T00:00:00`));
  if (Number.isNaN(planned.getTime())) {
    return { delayDays: 0, severity: "none" };
  }
  const diffDays = Math.floor(
    (startOfDay(today).getTime() - planned.getTime()) / 86_400_000,
  );
  if (diffDays <= 0) return { delayDays: 0, severity: "none" };
  return { delayDays: diffDays, severity: severityForDays(diffDays) };
}

/** Convenience: delay for a full module row. */
export function moduleDelay(module: Module, today: Date = new Date()): DelayInfo {
  return computeDelay(module.plannedCompletionDate, moduleProgress(module), today);
}

/** Human label for a severity bucket. */
export function severityLabel(severity: DelaySeverity): string {
  switch (severity) {
    case "critical":
      return "Critical";
    case "high":
      return "High";
    case "medium":
      return "Medium";
    case "low":
      return "Low";
    default:
      return "On track";
  }
}

/**
 * Tailwind classes for a delay/severity badge. Shared by Module Tracking,
 * Delay Management and the Dashboard.
 */
export function severityBadgeClasses(severity: DelaySeverity): string {
  switch (severity) {
    case "critical":
      return "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30";
    case "high":
      return "bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30";
    case "medium":
      return "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400 border-yellow-500/30";
    case "low":
      return "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30";
    default:
      return "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30";
  }
}
