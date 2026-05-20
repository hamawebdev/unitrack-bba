import { getDb } from "./client";
import type { Meeting, MeetingColor, MeetingWithParticipants } from "./types";

interface MeetingRow {
  id: number;
  title: string;
  description: string | null;
  location: string | null;
  start_date: string;
  end_date: string;
  color: MeetingColor;
  created_by: number | null;
  created_at: string;
}

function mapMeeting(row: MeetingRow): Meeting {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    location: row.location,
    startDate: row.start_date,
    endDate: row.end_date,
    color: row.color,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

export async function listMeetings(): Promise<Meeting[]> {
  const db = await getDb();
  const rows = await db.select<MeetingRow[]>(
    "SELECT * FROM meetings ORDER BY start_date",
  );
  return rows.map(mapMeeting);
}

/** Meetings whose start time is in the future, soonest first. */
export async function listUpcomingMeetings(limit = 5): Promise<Meeting[]> {
  const db = await getDb();
  const rows = await db.select<MeetingRow[]>(
    "SELECT * FROM meetings WHERE start_date >= datetime('now') ORDER BY start_date LIMIT $1",
    [limit],
  );
  return rows.map(mapMeeting);
}

export async function getMeeting(id: number): Promise<MeetingWithParticipants | null> {
  const db = await getDb();
  const rows = await db.select<MeetingRow[]>("SELECT * FROM meetings WHERE id = $1", [id]);
  if (!rows.length) return null;
  const participants = await db.select<{ user_id: number }[]>(
    "SELECT user_id FROM meeting_participants WHERE meeting_id = $1",
    [id],
  );
  const modules = await db.select<{ module_id: number }[]>(
    "SELECT module_id FROM meeting_modules WHERE meeting_id = $1",
    [id],
  );
  return {
    ...mapMeeting(rows[0]),
    participantIds: participants.map((p) => p.user_id),
    moduleIds: modules.map((m) => m.module_id),
  };
}

export interface MeetingInput {
  title: string;
  description: string | null;
  location: string | null;
  startDate: string;
  endDate: string;
  color: MeetingColor;
  participantIds: number[];
  moduleIds: number[];
}

async function writeLinks(
  meetingId: number,
  participantIds: number[],
  moduleIds: number[],
): Promise<void> {
  const db = await getDb();
  for (const userId of participantIds) {
    await db.execute(
      "INSERT OR IGNORE INTO meeting_participants (meeting_id, user_id) VALUES ($1, $2)",
      [meetingId, userId],
    );
  }
  for (const moduleId of moduleIds) {
    await db.execute(
      "INSERT OR IGNORE INTO meeting_modules (meeting_id, module_id) VALUES ($1, $2)",
      [meetingId, moduleId],
    );
  }
}

export async function createMeeting(
  input: MeetingInput,
  createdBy: number | null,
): Promise<number> {
  const db = await getDb();
  const result = await db.execute(
    `INSERT INTO meetings (title, description, location, start_date, end_date, color, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      input.title,
      input.description,
      input.location,
      input.startDate,
      input.endDate,
      input.color,
      createdBy,
    ],
  );
  const id = result.lastInsertId as number;
  await writeLinks(id, input.participantIds, input.moduleIds);
  return id;
}

export async function updateMeeting(id: number, input: MeetingInput): Promise<void> {
  const db = await getDb();
  await db.execute(
    `UPDATE meetings
     SET title = $1, description = $2, location = $3, start_date = $4,
         end_date = $5, color = $6
     WHERE id = $7`,
    [
      input.title,
      input.description,
      input.location,
      input.startDate,
      input.endDate,
      input.color,
      id,
    ],
  );
  await db.execute("DELETE FROM meeting_participants WHERE meeting_id = $1", [id]);
  await db.execute("DELETE FROM meeting_modules WHERE meeting_id = $1", [id]);
  await writeLinks(id, input.participantIds, input.moduleIds);
}

/** Move a meeting to a new time window (used by calendar drag-and-drop). */
export async function rescheduleMeeting(
  id: number,
  startDate: string,
  endDate: string,
): Promise<void> {
  const db = await getDb();
  await db.execute(
    "UPDATE meetings SET start_date = $1, end_date = $2 WHERE id = $3",
    [startDate, endDate, id],
  );
}

export async function deleteMeeting(id: number): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM meetings WHERE id = $1", [id]);
}
