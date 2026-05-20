import { isComplete, moduleProgress } from "@/lib/domain/progress";
import { moduleDelay } from "@/lib/domain/delay";
import { unreadAlertCount } from "./alerts";
import { getDb } from "./client";
import { listModules } from "./modules";

/** The eight KPI values shown on the Dashboard (PRD 2.2). */
export interface DashboardStats {
  globalCompletion: number;
  modulesAtRisk: number;
  activeAlerts: number;
  upcomingMeetings: number;
  delayedModules: number;
  completedModules: number;
  averageTeacherProgress: number;
  criticalDelays: number;
  totalModules: number;
}

async function countUpcomingMeetings(): Promise<number> {
  const db = await getDb();
  const rows = await db.select<{ n: number }[]>(
    "SELECT COUNT(*) AS n FROM meetings WHERE start_date >= datetime('now')",
  );
  return rows[0]?.n ?? 0;
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const modules = await listModules();
  const today = new Date();

  let progressSum = 0;
  let completed = 0;
  let delayed = 0;
  let atRisk = 0;
  let critical = 0;

  // Per-teacher progress accumulation for "Average Teacher Progress".
  const teacherTotals = new Map<number, { sum: number; count: number }>();

  for (const mod of modules) {
    const progress = moduleProgress(mod);
    progressSum += progress;
    if (isComplete(progress)) completed += 1;

    const { severity } = moduleDelay(mod, today);
    if (severity !== "none") delayed += 1;
    if (severity === "high" || severity === "critical") atRisk += 1;
    if (severity === "critical") critical += 1;

    if (mod.teacherId != null) {
      const entry = teacherTotals.get(mod.teacherId) ?? { sum: 0, count: 0 };
      entry.sum += progress;
      entry.count += 1;
      teacherTotals.set(mod.teacherId, entry);
    }
  }

  const totalModules = modules.length;
  const globalCompletion = totalModules ? progressSum / totalModules : 0;

  let teacherAverage = 0;
  if (teacherTotals.size) {
    let acc = 0;
    for (const { sum, count } of teacherTotals.values()) acc += sum / count;
    teacherAverage = acc / teacherTotals.size;
  }

  const [activeAlerts, upcomingMeetings] = await Promise.all([
    unreadAlertCount(),
    countUpcomingMeetings(),
  ]);

  return {
    globalCompletion,
    modulesAtRisk: atRisk,
    activeAlerts,
    upcomingMeetings,
    delayedModules: delayed,
    completedModules: completed,
    averageTeacherProgress: teacherAverage,
    criticalDelays: critical,
    totalModules,
  };
}
