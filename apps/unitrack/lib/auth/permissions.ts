import type { Module } from "@/lib/db/types";
import type { Role, User } from "@/lib/db/types";

// Central RBAC matrix. Every role can *view* every feature; these permissions
// gate the actions that mutate data.
export type Permission =
  | "users.manage"
  | "academic.manage"
  | "modules.manage"
  | "modules.editProgress"
  | "meetings.manage"
  | "reports.manage"
  | "export.run";

const ALL_PERMISSIONS: Permission[] = [
  "users.manage",
  "academic.manage",
  "modules.manage",
  "modules.editProgress",
  "meetings.manage",
  "reports.manage",
  "export.run",
];

const MATRIX: Record<Role, Permission[]> = {
  Admin: ALL_PERMISSIONS,
  Coordinator: [
    "academic.manage",
    "modules.manage",
    "modules.editProgress",
    "meetings.manage",
    "reports.manage",
    "export.run",
  ],
  // Teachers may update progress (restricted to their own modules — see
  // canEditModuleProgress below) but cannot manage structure or other users.
  Teacher: ["modules.editProgress"],
  // Viewers are strictly read-only.
  Viewer: [],
};

/** Whether a role is granted a permission. */
export function can(role: Role | undefined, permission: Permission): boolean {
  if (!role) return false;
  return MATRIX[role].includes(permission);
}

/**
 * Whether a user may edit the Cours/TD/TP progress of a specific module.
 * Admin and Coordinator may edit any module; a Teacher may edit only the
 * modules assigned to them.
 */
export function canEditModuleProgress(
  user: User | null,
  module: Pick<Module, "teacherId">,
): boolean {
  if (!user) return false;
  if (user.role === "Admin" || user.role === "Coordinator") return true;
  if (user.role === "Teacher") return module.teacherId === user.id;
  return false;
}

/** Human-readable description of a role, shown in the UI. */
export function roleDescription(role: Role): string {
  switch (role) {
    case "Admin":
      return "Full access, including user management";
    case "Coordinator":
      return "Manages academics, modules, meetings, reports and exports";
    case "Teacher":
      return "Updates progress for their own modules";
    case "Viewer":
      return "Read-only access to all data";
  }
}
