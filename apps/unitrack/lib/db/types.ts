// Domain types shared across the data-access layer and the UI.
// SQLite stores booleans as 0/1; the data-access functions in lib/db/*
// map raw rows into these clean, camelCased shapes.

export type Role = "Admin" | "Coordinator" | "Teacher" | "Viewer";

export const ROLES: Role[] = ["Admin", "Coordinator", "Teacher", "Viewer"];

export interface User {
  id: number;
  email: string;
  name: string;
  role: Role;
  mustChangePassword: boolean;
  isActive: boolean;
  /** Derived: false when password_hash is still empty (account not set up). */
  hasPassword: boolean;
  createdAt: string;
}

export interface AcademicYear {
  id: number;
  name: string;
  isActive: boolean;
  createdAt: string;
}

export interface Semester {
  id: number;
  academicYearId: number;
  name: string;
  createdAt: string;
}

export interface Module {
  id: number;
  semesterId: number;
  code: string;
  name: string;
  teacherId: number | null;
  teacherName: string | null;
  plannedCompletionDate: string | null;
  coursProgress: number;
  tdProgress: number;
  tpProgress: number;
  createdAt: string;
  updatedAt: string;
}

export type MeetingColor = "blue" | "green" | "red" | "yellow" | "purple" | "orange";

export interface Meeting {
  id: number;
  title: string;
  description: string | null;
  location: string | null;
  startDate: string;
  endDate: string;
  color: MeetingColor;
  createdBy: number | null;
  createdAt: string;
}

export interface MeetingWithParticipants extends Meeting {
  participantIds: number[];
  moduleIds: number[];
}

export type ReportStatus = "draft" | "finalized";

export interface ReportAgendaItem {
  id?: number;
  position: number;
  content: string;
}

export interface ReportDecision {
  id?: number;
  position: number;
  content: string;
}

export interface ReportActionItem {
  id?: number;
  position: number;
  description: string;
  assignee: string | null;
  deadline: string | null;
  done: boolean;
}

export interface MeetingReport {
  id: number;
  meetingId: number | null;
  title: string;
  meetingDate: string | null;
  location: string | null;
  participants: string | null;
  notes: string | null;
  status: ReportStatus;
  createdBy: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface MeetingReportDetail extends MeetingReport {
  agendaItems: ReportAgendaItem[];
  decisions: ReportDecision[];
  actionItems: ReportActionItem[];
  moduleIds: number[];
}

export type AlertType = "delay" | "deadline" | "meeting";
export type AlertSeverity = "low" | "medium" | "high" | "critical";

export interface Alert {
  id: number;
  type: AlertType;
  severity: AlertSeverity;
  title: string;
  message: string | null;
  entityType: string | null;
  entityId: number | null;
  isRead: boolean;
  createdAt: string;
}
