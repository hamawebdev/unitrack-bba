import { getDb, toBool } from "./client";
import type { Alert, AlertSeverity, AlertType } from "./types";

interface AlertRow {
  id: number;
  type: AlertType;
  severity: AlertSeverity;
  title: string;
  message: string | null;
  entity_type: string | null;
  entity_id: number | null;
  is_read: number;
  created_at: string;
}

function mapAlert(row: AlertRow): Alert {
  return {
    id: row.id,
    type: row.type,
    severity: row.severity,
    title: row.title,
    message: row.message,
    entityType: row.entity_type,
    entityId: row.entity_id,
    isRead: toBool(row.is_read),
    createdAt: row.created_at,
  };
}

// Severity order used for sorting (critical first).
const SEVERITY_RANK: Record<AlertSeverity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

export async function listAlerts(onlyUnread = false): Promise<Alert[]> {
  const db = await getDb();
  const rows = await db.select<AlertRow[]>(
    onlyUnread
      ? "SELECT * FROM alerts WHERE is_read = 0 ORDER BY created_at DESC"
      : "SELECT * FROM alerts ORDER BY created_at DESC",
  );
  return rows
    .map(mapAlert)
    .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);
}

export async function unreadAlertCount(): Promise<number> {
  const db = await getDb();
  const rows = await db.select<{ n: number }[]>(
    "SELECT COUNT(*) AS n FROM alerts WHERE is_read = 0",
  );
  return rows[0]?.n ?? 0;
}

export interface AlertInput {
  type: AlertType;
  severity: AlertSeverity;
  title: string;
  message: string | null;
  entityType: string | null;
  entityId: number | null;
  /** Stable key so re-running the alerts engine does not duplicate alerts. */
  dedupeKey: string;
}

/** Insert an alert, ignoring it if one with the same dedupe key already exists. */
export async function insertAlert(input: AlertInput): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT OR IGNORE INTO alerts
       (type, severity, title, message, entity_type, entity_id, dedupe_key)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      input.type,
      input.severity,
      input.title,
      input.message,
      input.entityType,
      input.entityId,
      input.dedupeKey,
    ],
  );
}

export async function markAlertRead(id: number): Promise<void> {
  const db = await getDb();
  await db.execute("UPDATE alerts SET is_read = 1 WHERE id = $1", [id]);
}

export async function markAllAlertsRead(): Promise<void> {
  const db = await getDb();
  await db.execute("UPDATE alerts SET is_read = 1 WHERE is_read = 0");
}

export async function deleteAlert(id: number): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM alerts WHERE id = $1", [id]);
}
