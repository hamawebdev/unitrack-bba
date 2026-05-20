import { getDb, toBool } from "./client";
import type {
  MeetingReport,
  MeetingReportDetail,
  ReportActionItem,
  ReportAgendaItem,
  ReportDecision,
  ReportStatus,
} from "./types";

interface ReportRow {
  id: number;
  meeting_id: number | null;
  title: string;
  meeting_date: string | null;
  location: string | null;
  participants: string | null;
  notes: string | null;
  status: ReportStatus;
  created_by: number | null;
  created_at: string;
  updated_at: string;
}

function mapReport(row: ReportRow): MeetingReport {
  return {
    id: row.id,
    meetingId: row.meeting_id,
    title: row.title,
    meetingDate: row.meeting_date,
    location: row.location,
    participants: row.participants,
    notes: row.notes,
    status: row.status,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listReports(): Promise<MeetingReport[]> {
  const db = await getDb();
  const rows = await db.select<ReportRow[]>(
    "SELECT * FROM meeting_reports ORDER BY COALESCE(meeting_date, created_at) DESC",
  );
  return rows.map(mapReport);
}

export async function getReport(id: number): Promise<MeetingReportDetail | null> {
  const db = await getDb();
  const rows = await db.select<ReportRow[]>(
    "SELECT * FROM meeting_reports WHERE id = $1",
    [id],
  );
  if (!rows.length) return null;

  const agenda = await db.select<{ id: number; position: number; content: string }[]>(
    "SELECT id, position, content FROM report_agenda_items WHERE report_id = $1 ORDER BY position",
    [id],
  );
  const decisions = await db.select<{ id: number; position: number; content: string }[]>(
    "SELECT id, position, content FROM report_decisions WHERE report_id = $1 ORDER BY position",
    [id],
  );
  const actions = await db.select<
    {
      id: number;
      position: number;
      description: string;
      assignee: string | null;
      deadline: string | null;
      done: number;
    }[]
  >(
    "SELECT id, position, description, assignee, deadline, done FROM report_action_items WHERE report_id = $1 ORDER BY position",
    [id],
  );
  const modules = await db.select<{ module_id: number }[]>(
    "SELECT module_id FROM report_modules WHERE report_id = $1",
    [id],
  );

  return {
    ...mapReport(rows[0]),
    agendaItems: agenda,
    decisions,
    actionItems: actions.map((a) => ({ ...a, done: toBool(a.done) })),
    moduleIds: modules.map((m) => m.module_id),
  };
}

export interface ReportInput {
  meetingId: number | null;
  title: string;
  meetingDate: string | null;
  location: string | null;
  participants: string | null;
  notes: string | null;
  status: ReportStatus;
  agendaItems: ReportAgendaItem[];
  decisions: ReportDecision[];
  actionItems: ReportActionItem[];
  moduleIds: number[];
}

async function writeSections(reportId: number, input: ReportInput): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM report_agenda_items WHERE report_id = $1", [reportId]);
  await db.execute("DELETE FROM report_decisions WHERE report_id = $1", [reportId]);
  await db.execute("DELETE FROM report_action_items WHERE report_id = $1", [reportId]);
  await db.execute("DELETE FROM report_modules WHERE report_id = $1", [reportId]);

  for (const [i, item] of input.agendaItems.entries()) {
    await db.execute(
      "INSERT INTO report_agenda_items (report_id, position, content) VALUES ($1, $2, $3)",
      [reportId, i, item.content],
    );
  }
  for (const [i, item] of input.decisions.entries()) {
    await db.execute(
      "INSERT INTO report_decisions (report_id, position, content) VALUES ($1, $2, $3)",
      [reportId, i, item.content],
    );
  }
  for (const [i, item] of input.actionItems.entries()) {
    await db.execute(
      `INSERT INTO report_action_items (report_id, position, description, assignee, deadline, done)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [reportId, i, item.description, item.assignee, item.deadline, item.done ? 1 : 0],
    );
  }
  for (const moduleId of input.moduleIds) {
    await db.execute(
      "INSERT OR IGNORE INTO report_modules (report_id, module_id) VALUES ($1, $2)",
      [reportId, moduleId],
    );
  }
}

export async function createReport(
  input: ReportInput,
  createdBy: number | null,
): Promise<number> {
  const db = await getDb();
  const result = await db.execute(
    `INSERT INTO meeting_reports
       (meeting_id, title, meeting_date, location, participants, notes, status, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      input.meetingId,
      input.title,
      input.meetingDate,
      input.location,
      input.participants,
      input.notes,
      input.status,
      createdBy,
    ],
  );
  const id = result.lastInsertId as number;
  await writeSections(id, input);
  return id;
}

export async function updateReport(id: number, input: ReportInput): Promise<void> {
  const db = await getDb();
  await db.execute(
    `UPDATE meeting_reports
     SET meeting_id = $1, title = $2, meeting_date = $3, location = $4,
         participants = $5, notes = $6, status = $7, updated_at = datetime('now')
     WHERE id = $8`,
    [
      input.meetingId,
      input.title,
      input.meetingDate,
      input.location,
      input.participants,
      input.notes,
      input.status,
      id,
    ],
  );
  await writeSections(id, input);
}

export async function deleteReport(id: number): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM meeting_reports WHERE id = $1", [id]);
}
