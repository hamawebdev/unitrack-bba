-- UniTrack initial schema.
-- sqlx (via tauri-plugin-sql) enables foreign keys and WAL by default.

-- Accounts & RBAC ------------------------------------------------------------
CREATE TABLE users (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  email                TEXT    NOT NULL UNIQUE,
  name                 TEXT    NOT NULL,
  -- Empty string means "no password set yet" (seeded admin / new account).
  password_hash        TEXT    NOT NULL DEFAULT '',
  role                 TEXT    NOT NULL CHECK (role IN ('Admin', 'Coordinator', 'Teacher', 'Viewer')),
  must_change_password INTEGER NOT NULL DEFAULT 0,
  is_active            INTEGER NOT NULL DEFAULT 1,
  created_at           TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Academic structure: Academic Year -> Semester -> Module --------------------
CREATE TABLE academic_years (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT    NOT NULL UNIQUE,
  is_active  INTEGER NOT NULL DEFAULT 0,
  created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE semesters (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  academic_year_id INTEGER NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  name             TEXT    NOT NULL,
  created_at       TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (academic_year_id, name)
);

CREATE TABLE modules (
  id                      INTEGER PRIMARY KEY AUTOINCREMENT,
  semester_id             INTEGER NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
  code                    TEXT    NOT NULL,
  name                    TEXT    NOT NULL,
  teacher_id              INTEGER REFERENCES users(id) ON DELETE SET NULL,
  planned_completion_date TEXT,
  cours_progress          REAL    NOT NULL DEFAULT 0 CHECK (cours_progress BETWEEN 0 AND 100),
  td_progress             REAL    NOT NULL DEFAULT 0 CHECK (td_progress    BETWEEN 0 AND 100),
  tp_progress             REAL    NOT NULL DEFAULT 0 CHECK (tp_progress    BETWEEN 0 AND 100),
  created_at              TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at              TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (semester_id, code)
);

-- Meetings -------------------------------------------------------------------
CREATE TABLE meetings (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT    NOT NULL,
  description TEXT,
  location    TEXT,
  start_date  TEXT    NOT NULL,
  end_date    TEXT    NOT NULL,
  color       TEXT    NOT NULL DEFAULT 'blue',
  created_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE meeting_participants (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  meeting_id INTEGER NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE (meeting_id, user_id)
);

CREATE TABLE meeting_modules (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  meeting_id INTEGER NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  module_id  INTEGER NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
  UNIQUE (meeting_id, module_id)
);

-- Meeting Reports (Comptes Rendus) -------------------------------------------
CREATE TABLE meeting_reports (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  meeting_id   INTEGER REFERENCES meetings(id) ON DELETE SET NULL,
  title        TEXT    NOT NULL,
  meeting_date TEXT,
  location     TEXT,
  participants TEXT,
  notes        TEXT,
  status       TEXT    NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'finalized')),
  created_by   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE report_agenda_items (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  report_id INTEGER NOT NULL REFERENCES meeting_reports(id) ON DELETE CASCADE,
  position  INTEGER NOT NULL DEFAULT 0,
  content   TEXT    NOT NULL
);

CREATE TABLE report_decisions (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  report_id INTEGER NOT NULL REFERENCES meeting_reports(id) ON DELETE CASCADE,
  position  INTEGER NOT NULL DEFAULT 0,
  content   TEXT    NOT NULL
);

CREATE TABLE report_action_items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  report_id   INTEGER NOT NULL REFERENCES meeting_reports(id) ON DELETE CASCADE,
  position    INTEGER NOT NULL DEFAULT 0,
  description TEXT    NOT NULL,
  assignee    TEXT,
  deadline    TEXT,
  done        INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE report_modules (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  report_id INTEGER NOT NULL REFERENCES meeting_reports(id) ON DELETE CASCADE,
  module_id INTEGER NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
  UNIQUE (report_id, module_id)
);

-- Alerts ---------------------------------------------------------------------
CREATE TABLE alerts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  type        TEXT    NOT NULL CHECK (type IN ('delay', 'deadline', 'meeting')),
  severity    TEXT    NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  title       TEXT    NOT NULL,
  message     TEXT,
  entity_type TEXT,
  entity_id   INTEGER,
  -- Stable key so the alerts engine can re-run without creating duplicates.
  dedupe_key  TEXT    NOT NULL UNIQUE,
  is_read     INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Indexes --------------------------------------------------------------------
CREATE INDEX idx_semesters_year             ON semesters(academic_year_id);
CREATE INDEX idx_modules_semester           ON modules(semester_id);
CREATE INDEX idx_modules_teacher            ON modules(teacher_id);
CREATE INDEX idx_modules_planned            ON modules(planned_completion_date);
CREATE INDEX idx_meetings_start             ON meetings(start_date);
CREATE INDEX idx_meeting_participants_mtg   ON meeting_participants(meeting_id);
CREATE INDEX idx_meeting_participants_user  ON meeting_participants(user_id);
CREATE INDEX idx_meeting_modules_mtg        ON meeting_modules(meeting_id);
CREATE INDEX idx_reports_meeting            ON meeting_reports(meeting_id);
CREATE INDEX idx_alerts_unread              ON alerts(is_read);
