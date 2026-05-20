import { getDb, toBool } from "./client";
import type { Role, User } from "./types";

interface UserRow {
  id: number;
  email: string;
  name: string;
  password_hash: string;
  role: Role;
  must_change_password: number;
  is_active: number;
  created_at: string;
}

function mapUser(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    mustChangePassword: toBool(row.must_change_password),
    isActive: toBool(row.is_active),
    hasPassword: row.password_hash !== "",
    createdAt: row.created_at,
  };
}

export async function listUsers(): Promise<User[]> {
  const db = await getDb();
  const rows = await db.select<UserRow[]>("SELECT * FROM users ORDER BY name");
  return rows.map(mapUser);
}

export async function listActiveUsers(): Promise<User[]> {
  const db = await getDb();
  const rows = await db.select<UserRow[]>(
    "SELECT * FROM users WHERE is_active = 1 ORDER BY name",
  );
  return rows.map(mapUser);
}

export async function listTeachers(): Promise<User[]> {
  const db = await getDb();
  const rows = await db.select<UserRow[]>(
    "SELECT * FROM users WHERE role = 'Teacher' AND is_active = 1 ORDER BY name",
  );
  return rows.map(mapUser);
}

export async function getUserById(id: number): Promise<User | null> {
  const db = await getDb();
  const rows = await db.select<UserRow[]>("SELECT * FROM users WHERE id = $1", [id]);
  return rows.length ? mapUser(rows[0]) : null;
}

export async function getUserByEmail(email: string): Promise<User | null> {
  const db = await getDb();
  const rows = await db.select<UserRow[]>(
    "SELECT * FROM users WHERE email = $1 COLLATE NOCASE LIMIT 1",
    [email],
  );
  return rows.length ? mapUser(rows[0]) : null;
}

/** Stored Argon2 hash for a user — kept out of the `User` type on purpose. */
export async function getPasswordHash(userId: number): Promise<string | null> {
  const db = await getDb();
  const rows = await db.select<{ password_hash: string }[]>(
    "SELECT password_hash FROM users WHERE id = $1",
    [userId],
  );
  return rows.length ? rows[0].password_hash : null;
}

export interface CreateUserInput {
  email: string;
  name: string;
  role: Role;
  /** Argon2 hash, or "" for an account whose owner must set a password. */
  passwordHash: string;
  mustChangePassword: boolean;
}

export async function createUser(input: CreateUserInput): Promise<number> {
  const db = await getDb();
  const result = await db.execute(
    `INSERT INTO users (email, name, password_hash, role, must_change_password, is_active)
     VALUES ($1, $2, $3, $4, $5, 1)`,
    [
      input.email,
      input.name,
      input.passwordHash,
      input.role,
      input.mustChangePassword ? 1 : 0,
    ],
  );
  return result.lastInsertId as number;
}

export async function updateUser(
  id: number,
  input: { name: string; role: Role; isActive: boolean },
): Promise<void> {
  const db = await getDb();
  await db.execute(
    "UPDATE users SET name = $1, role = $2, is_active = $3 WHERE id = $4",
    [input.name, input.role, input.isActive ? 1 : 0, id],
  );
}

/** Set (or reset) a user's password. */
export async function setPassword(
  id: number,
  passwordHash: string,
  mustChangePassword = false,
): Promise<void> {
  const db = await getDb();
  await db.execute(
    "UPDATE users SET password_hash = $1, must_change_password = $2 WHERE id = $3",
    [passwordHash, mustChangePassword ? 1 : 0, id],
  );
}

export async function deleteUser(id: number): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM users WHERE id = $1", [id]);
}
