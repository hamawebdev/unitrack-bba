// Event-driven alert generation (PRD 2.7).
//
// The engine scans the database for three conditions and inserts alerts with
// stable dedupe keys, so it can run safely on every app launch (and on an
// in-app interval) without creating duplicates:
//   - delay        modules that are High or Critically delayed
//   - meeting      meetings starting within the next 24 hours
//   - deadline     report action items due within 3 days (or overdue)
//
// Limitation: because this is an offline desktop app, alerts can only be
// generated while the app is running.

import { insertAlert } from "@/lib/db/alerts";
import { getDb } from "@/lib/db/client";
import { listMeetings } from "@/lib/db/meetings";
import { listModules } from "@/lib/db/modules";
import { moduleDelay } from "./delay";

function startOfToday(): number {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

async function generateDelayAlerts(): Promise<void> {
  const modules = await listModules();
  for (const mod of modules) {
    const { severity, delayDays } = moduleDelay(mod);
    if (severity !== "high" && severity !== "critical") continue;
    await insertAlert({
      type: "delay",
      severity,
      title: `Module ${mod.code} is delayed`,
      message: `${mod.name} is ${delayDays} day(s) past its planned completion date.`,
      entityType: "module",
      entityId: mod.id,
      // Escalation (high -> critical) intentionally creates a fresh alert.
      dedupeKey: `delay-module-${mod.id}-${severity}`,
    });
  }
}

async function generateMeetingAlerts(): Promise<void> {
  const meetings = await listMeetings();
  const now = Date.now();
  for (const meeting of meetings) {
    const start = new Date(meeting.startDate).getTime();
    if (Number.isNaN(start)) continue;
    const hoursAway = (start - now) / 3_600_000;
    if (hoursAway > 0 && hoursAway <= 24) {
      await insertAlert({
        type: "meeting",
        severity: "medium",
        title: `Upcoming meeting: ${meeting.title}`,
        message: "This meeting starts within the next 24 hours.",
        entityType: "meeting",
        entityId: meeting.id,
        dedupeKey: `meeting-${meeting.id}`,
      });
    }
  }
}

async function generateDeadlineAlerts(): Promise<void> {
  const db = await getDb();
  const rows = await db.select<
    { id: number; description: string; deadline: string; report_id: number }[]
  >(
    `SELECT id, description, deadline, report_id
     FROM report_action_items
     WHERE done = 0 AND deadline IS NOT NULL AND deadline <> ''`,
  );
  const today = startOfToday();
  for (const row of rows) {
    const due = new Date(`${row.deadline}T00:00:00`).getTime();
    if (Number.isNaN(due)) continue;
    const daysAway = Math.floor((due - today) / 86_400_000);
    if (daysAway > 3) continue;
    const overdue = daysAway < 0;
    await insertAlert({
      type: "deadline",
      severity: overdue ? "high" : "medium",
      title: overdue ? "Action item overdue" : "Action item deadline approaching",
      message: row.description,
      entityType: "report",
      entityId: row.report_id,
      dedupeKey: `deadline-action-${row.id}`,
    });
  }
}

/** Run all alert generators. Safe to call repeatedly. */
export async function runAlertsEngine(): Promise<void> {
  await generateDelayAlerts();
  await generateMeetingAlerts();
  await generateDeadlineAlerts();
}
