import { getDb } from "./client";
import type { Module } from "./types";

interface ModuleRow {
  id: number;
  semester_id: number;
  code: string;
  name: string;
  teacher_id: number | null;
  teacher_name: string | null;
  planned_completion_date: string | null;
  cours_progress: number;
  td_progress: number;
  tp_progress: number;
  created_at: string;
  updated_at: string;
}

function mapModule(row: ModuleRow): Module {
  return {
    id: row.id,
    semesterId: row.semester_id,
    code: row.code,
    name: row.name,
    teacherId: row.teacher_id,
    teacherName: row.teacher_name,
    plannedCompletionDate: row.planned_completion_date,
    coursProgress: row.cours_progress,
    tdProgress: row.td_progress,
    tpProgress: row.tp_progress,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const SELECT_WITH_TEACHER = `
  SELECT m.*, u.name AS teacher_name
  FROM modules m
  LEFT JOIN users u ON u.id = m.teacher_id
`;

/** All modules, optionally scoped to a semester. */
export async function listModules(semesterId?: number): Promise<Module[]> {
  const db = await getDb();
  const rows = semesterId
    ? await db.select<ModuleRow[]>(
        `${SELECT_WITH_TEACHER} WHERE m.semester_id = $1 ORDER BY m.code`,
        [semesterId],
      )
    : await db.select<ModuleRow[]>(`${SELECT_WITH_TEACHER} ORDER BY m.code`);
  return rows.map(mapModule);
}

/** Modules assigned to a particular teacher. */
export async function listModulesByTeacher(teacherId: number): Promise<Module[]> {
  const db = await getDb();
  const rows = await db.select<ModuleRow[]>(
    `${SELECT_WITH_TEACHER} WHERE m.teacher_id = $1 ORDER BY m.code`,
    [teacherId],
  );
  return rows.map(mapModule);
}

export async function getModule(id: number): Promise<Module | null> {
  const db = await getDb();
  const rows = await db.select<ModuleRow[]>(
    `${SELECT_WITH_TEACHER} WHERE m.id = $1`,
    [id],
  );
  return rows.length ? mapModule(rows[0]) : null;
}

export interface ModuleInput {
  semesterId: number;
  code: string;
  name: string;
  teacherId: number | null;
  plannedCompletionDate: string | null;
}

export async function createModule(input: ModuleInput): Promise<number> {
  const db = await getDb();
  const result = await db.execute(
    `INSERT INTO modules (semester_id, code, name, teacher_id, planned_completion_date)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      input.semesterId,
      input.code,
      input.name,
      input.teacherId,
      input.plannedCompletionDate,
    ],
  );
  return result.lastInsertId as number;
}

export async function updateModule(id: number, input: ModuleInput): Promise<void> {
  const db = await getDb();
  await db.execute(
    `UPDATE modules
     SET semester_id = $1, code = $2, name = $3, teacher_id = $4,
         planned_completion_date = $5, updated_at = datetime('now')
     WHERE id = $6`,
    [
      input.semesterId,
      input.code,
      input.name,
      input.teacherId,
      input.plannedCompletionDate,
      id,
    ],
  );
}

/** Persist the Cours/TD/TP progress values (called by the inline editor). */
export async function updateModuleProgress(
  id: number,
  progress: { cours: number; td: number; tp: number },
): Promise<void> {
  const db = await getDb();
  await db.execute(
    `UPDATE modules
     SET cours_progress = $1, td_progress = $2, tp_progress = $3,
         updated_at = datetime('now')
     WHERE id = $4`,
    [progress.cours, progress.td, progress.tp, id],
  );
}

export async function deleteModule(id: number): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM modules WHERE id = $1", [id]);
}
