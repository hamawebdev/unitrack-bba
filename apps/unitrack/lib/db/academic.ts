import { getDb, toBool } from "./client";
import type { AcademicYear, Semester } from "./types";

interface AcademicYearRow {
  id: number;
  name: string;
  is_active: number;
  created_at: string;
}

interface SemesterRow {
  id: number;
  academic_year_id: number;
  name: string;
  created_at: string;
}

function mapYear(row: AcademicYearRow): AcademicYear {
  return {
    id: row.id,
    name: row.name,
    isActive: toBool(row.is_active),
    createdAt: row.created_at,
  };
}

function mapSemester(row: SemesterRow): Semester {
  return {
    id: row.id,
    academicYearId: row.academic_year_id,
    name: row.name,
    createdAt: row.created_at,
  };
}

// Academic years -------------------------------------------------------------

export async function listAcademicYears(): Promise<AcademicYear[]> {
  const db = await getDb();
  const rows = await db.select<AcademicYearRow[]>(
    "SELECT * FROM academic_years ORDER BY name DESC",
  );
  return rows.map(mapYear);
}

export async function getActiveAcademicYear(): Promise<AcademicYear | null> {
  const db = await getDb();
  const rows = await db.select<AcademicYearRow[]>(
    "SELECT * FROM academic_years WHERE is_active = 1 LIMIT 1",
  );
  return rows.length ? mapYear(rows[0]) : null;
}

export async function createAcademicYear(name: string): Promise<number> {
  const db = await getDb();
  const result = await db.execute(
    "INSERT INTO academic_years (name, is_active) VALUES ($1, 0)",
    [name],
  );
  return result.lastInsertId as number;
}

/** Mark one academic year active, clearing the flag on all others. */
export async function setActiveAcademicYear(id: number): Promise<void> {
  const db = await getDb();
  await db.execute("UPDATE academic_years SET is_active = 0");
  await db.execute("UPDATE academic_years SET is_active = 1 WHERE id = $1", [id]);
}

export async function deleteAcademicYear(id: number): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM academic_years WHERE id = $1", [id]);
}

// Semesters ------------------------------------------------------------------

export async function listSemesters(academicYearId: number): Promise<Semester[]> {
  const db = await getDb();
  const rows = await db.select<SemesterRow[]>(
    "SELECT * FROM semesters WHERE academic_year_id = $1 ORDER BY name",
    [academicYearId],
  );
  return rows.map(mapSemester);
}

export async function listAllSemesters(): Promise<Semester[]> {
  const db = await getDb();
  const rows = await db.select<SemesterRow[]>(
    "SELECT * FROM semesters ORDER BY academic_year_id DESC, name",
  );
  return rows.map(mapSemester);
}

export async function createSemester(
  academicYearId: number,
  name: string,
): Promise<number> {
  const db = await getDb();
  const result = await db.execute(
    "INSERT INTO semesters (academic_year_id, name) VALUES ($1, $2)",
    [academicYearId, name],
  );
  return result.lastInsertId as number;
}

export async function deleteSemester(id: number): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM semesters WHERE id = $1", [id]);
}

export interface SemesterOption {
  id: number;
  /** "<year> - <semester>", for use in dropdowns across the whole app. */
  label: string;
}

/** All semesters labelled with their academic year, newest year first. */
export async function listSemesterOptions(): Promise<SemesterOption[]> {
  const db = await getDb();
  const rows = await db.select<{ id: number; sname: string; yname: string }[]>(
    `SELECT s.id AS id, s.name AS sname, y.name AS yname
     FROM semesters s
     JOIN academic_years y ON y.id = s.academic_year_id
     ORDER BY y.name DESC, s.name`,
  );
  return rows.map((row) => ({ id: row.id, label: `${row.yname} - ${row.sname}` }));
}
