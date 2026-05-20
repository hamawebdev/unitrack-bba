// Weighted module-progression formula from PRD 2.3:
//   Progress = (Cours x 0.50) + (TD x 0.30) + (TP x 0.20)

import type { Module } from "@/lib/db/types";

export const PROGRESS_WEIGHTS = { cours: 0.5, td: 0.3, tp: 0.2 } as const;

/** Weighted completion percentage (0-100) from the three session types. */
export function weightedProgress(cours: number, td: number, tp: number): number {
  return (
    cours * PROGRESS_WEIGHTS.cours +
    td * PROGRESS_WEIGHTS.td +
    tp * PROGRESS_WEIGHTS.tp
  );
}

/** Weighted completion percentage for a module row. */
export function moduleProgress(module: Module): number {
  return weightedProgress(module.coursProgress, module.tdProgress, module.tpProgress);
}

/** A module counts as complete once its weighted progress reaches 100%. */
export function isComplete(progress: number): boolean {
  return progress >= 100 - 1e-6;
}

/** Round a progress value for display (one decimal place). */
export function formatProgress(progress: number): string {
  return `${Math.round(progress * 10) / 10}%`;
}
