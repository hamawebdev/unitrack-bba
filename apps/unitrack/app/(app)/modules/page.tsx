"use client";

import {
  BookOpen,
  Check,
  ChevronDown,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { ProgressBar } from "@/components/progress-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/lib/auth/auth-context";
import { can, canEditModuleProgress } from "@/lib/auth/permissions";
import { listSemesterOptions, type SemesterOption } from "@/lib/db/academic";
import {
  createModule,
  deleteModule,
  listModules,
  updateModule,
  updateModuleProgress,
} from "@/lib/db/modules";
import type { Module, User } from "@/lib/db/types";
import { listTeachers } from "@/lib/db/users";
import { moduleDelay, severityBadgeClasses, severityLabel } from "@/lib/domain/delay";
import { formatProgress, weightedProgress } from "@/lib/domain/progress";
import { useAsyncData } from "@/lib/use-async-data";

const NO_TEACHER = "none";

// --- Progress editor ---------------------------------------------------------

function ProgressEditor({
  module,
  canEdit,
  onSaved,
}: {
  module: Module;
  canEdit: boolean;
  onSaved: () => void;
}) {
  const [cours, setCours] = useState(module.coursProgress);
  const [td, setTd] = useState(module.tdProgress);
  const [tp, setTp] = useState(module.tpProgress);
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false);

  // Debounced instant save — persists ~600ms after the last edit.
  useEffect(() => {
    if (!dirty.current) return;
    setState("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      updateModuleProgress(module.id, { cours, td, tp })
        .then(() => {
          setState("saved");
          onSaved();
        })
        .catch(() => {
          setState("idle");
          toast.error("Could not save progress.");
        });
    }, 600);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cours, td, tp]);

  const clamp = (n: number) => Math.min(100, Math.max(0, n));
  const bind =
    (setter: (n: number) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
      dirty.current = true;
      setter(clamp(Number(e.target.value)));
    };

  const fields: { key: string; label: string; value: number; set: (n: number) => void }[] = [
    { key: "cours", label: "Cours (50%)", value: cours, set: setCours },
    { key: "td", label: "TD (30%)", value: td, set: setTd },
    { key: "tp", label: "TP (20%)", value: tp, set: setTp },
  ];

  return (
    <div className="grid gap-4 border-t bg-muted/30 p-4 sm:grid-cols-4">
      {fields.map((field) => (
        <div key={field.key} className="space-y-1.5">
          <Label className="text-xs">{field.label}</Label>
          <Input
            type="number"
            min={0}
            max={100}
            step={0.1}
            value={field.value}
            disabled={!canEdit}
            onChange={bind(field.set)}
          />
        </div>
      ))}
      <div className="space-y-1.5">
        <Label className="text-xs">Weighted progress</Label>
        <div className="flex h-9 items-center gap-2">
          <span className="text-lg font-semibold tabular-nums">
            {formatProgress(weightedProgress(cours, td, tp))}
          </span>
          {canEdit && state === "saving" && (
            <Loader2 className="size-3.5 animate-spin text-muted-foreground" />
          )}
          {canEdit && state === "saved" && (
            <span className="flex items-center gap-1 text-xs text-emerald-600">
              <Check className="size-3.5" /> Saved
            </span>
          )}
        </div>
      </div>
      {!canEdit && (
        <p className="text-xs text-muted-foreground sm:col-span-4">
          You do not have permission to edit this module&apos;s progress.
        </p>
      )}
    </div>
  );
}

// --- Module create / edit dialog --------------------------------------------

interface ModuleFormState {
  semesterId: string;
  code: string;
  name: string;
  teacherId: string;
  plannedCompletionDate: string;
}

function ModuleFormDialog({
  open,
  onOpenChange,
  editing,
  semesters,
  teachers,
  defaultSemesterId,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: Module | null;
  semesters: SemesterOption[];
  teachers: User[];
  defaultSemesterId: number | null;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<ModuleFormState>({
    semesterId: "",
    code: "",
    name: "",
    teacherId: NO_TEACHER,
    plannedCompletionDate: "",
  });
  const [saving, setSaving] = useState(false);

  const sync = () => {
    setForm(
      editing
        ? {
            semesterId: String(editing.semesterId),
            code: editing.code,
            name: editing.name,
            teacherId: editing.teacherId ? String(editing.teacherId) : NO_TEACHER,
            plannedCompletionDate: editing.plannedCompletionDate ?? "",
          }
        : {
            semesterId: defaultSemesterId ? String(defaultSemesterId) : "",
            code: "",
            name: "",
            teacherId: NO_TEACHER,
            plannedCompletionDate: "",
          },
    );
  };

  const save = async () => {
    if (!form.semesterId || !form.code.trim() || !form.name.trim()) {
      toast.error("Semester, code and name are required.");
      return;
    }
    setSaving(true);
    const payload = {
      semesterId: Number(form.semesterId),
      code: form.code.trim(),
      name: form.name.trim(),
      teacherId: form.teacherId === NO_TEACHER ? null : Number(form.teacherId),
      plannedCompletionDate: form.plannedCompletionDate || null,
    };
    try {
      if (editing) {
        await updateModule(editing.id, payload);
        toast.success("Module updated.");
      } else {
        await createModule(payload);
        toast.success("Module created.");
      }
      onSaved();
      onOpenChange(false);
    } catch (err) {
      toast.error(
        String(err).includes("UNIQUE")
          ? "A module with that code already exists in this semester."
          : "Could not save the module.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) sync();
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit module" : "New module"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Semester</Label>
            <Select
              value={form.semesterId}
              onValueChange={(value) =>
                setForm({ ...form, semesterId: value ?? "" })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a semester" />
              </SelectTrigger>
              <SelectContent>
                {semesters.map((semester) => (
                  <SelectItem key={semester.id} value={String(semester.id)}>
                    {semester.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="module-code">Code</Label>
              <Input
                id="module-code"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
              />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="module-name">Name</Label>
              <Input
                id="module-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Teacher</Label>
            <Select
              value={form.teacherId}
              onValueChange={(value) =>
                setForm({ ...form, teacherId: value ?? NO_TEACHER })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_TEACHER}>Unassigned</SelectItem>
                {teachers.map((teacher) => (
                  <SelectItem key={teacher.id} value={String(teacher.id)}>
                    {teacher.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="module-planned">Planned completion date</Label>
            <Input
              id="module-planned"
              type="date"
              value={form.plannedCompletionDate}
              onChange={(e) =>
                setForm({ ...form, plannedCompletionDate: e.target.value })
              }
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="size-4 animate-spin" />}
            {editing ? "Save changes" : "Create module"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// --- Page --------------------------------------------------------------------

export default function ModulesPage() {
  const { user } = useAuth();
  const canManage = can(user?.role, "modules.manage");

  const semesters = useAsyncData<SemesterOption[]>(listSemesterOptions);
  const teachers = useAsyncData<User[]>(listTeachers);
  const modules = useAsyncData<Module[]>(() => listModules());

  const [semesterFilter, setSemesterFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<number | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Module | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Module | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const list = modules.data ?? [];
    const query = search.trim().toLowerCase();
    return list.filter((module) => {
      if (semesterFilter !== "all" && String(module.semesterId) !== semesterFilter) {
        return false;
      }
      if (!query) return true;
      return (
        module.code.toLowerCase().includes(query) ||
        module.name.toLowerCase().includes(query)
      );
    });
  }, [modules.data, semesterFilter, search]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteModule(deleteTarget.id);
      modules.reload();
      toast.success("Module deleted.");
      setDeleteTarget(null);
    } catch {
      toast.error("Could not delete this module.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Module Tracking"
        description="Weighted progression: Cours x 0.50 + TD x 0.30 + TP x 0.20."
        action={
          canManage && (
            <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
              <Plus className="size-4" />
              New module
            </Button>
          )
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by code or name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
        <Select
          value={semesterFilter}
          onValueChange={(value) => setSemesterFilter(value ?? "all")}
        >
          <SelectTrigger className="w-64">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All semesters</SelectItem>
            {semesters.data?.map((semester) => (
              <SelectItem key={semester.id} value={String(semester.id)}>
                {semester.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {modules.loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No modules found"
          description={
            (modules.data?.length ?? 0) === 0
              ? "Create a module to start tracking academic progress."
              : "No modules match the current filters."
          }
        />
      ) : (
        <div className="space-y-2">
          {filtered.map((module) => {
            const progress = weightedProgress(
              module.coursProgress,
              module.tdProgress,
              module.tpProgress,
            );
            const delay = moduleDelay(module);
            const isOpen = expanded === module.id;
            return (
              <div key={module.id} className="overflow-hidden rounded-lg border">
                <button
                  type="button"
                  onClick={() => setExpanded(isOpen ? null : module.id)}
                  className="flex w-full items-center gap-3 p-3 text-left hover:bg-muted/40"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{module.code}</span>
                      <span className="truncate text-muted-foreground">
                        {module.name}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <ProgressBar value={progress} className="max-w-48" />
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {formatProgress(progress)}
                      </span>
                    </div>
                  </div>
                  <span className="hidden text-sm text-muted-foreground sm:block">
                    {module.teacherName ?? "Unassigned"}
                  </span>
                  {delay.severity !== "none" && (
                    <Badge
                      variant="outline"
                      className={severityBadgeClasses(delay.severity)}
                    >
                      {severityLabel(delay.severity)} - {delay.delayDays}d
                    </Badge>
                  )}
                  <ChevronDown
                    className={`size-4 shrink-0 text-muted-foreground transition-transform ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <>
                    <ProgressEditor
                      module={module}
                      canEdit={canEditModuleProgress(user, module)}
                      onSaved={modules.reload}
                    />
                    {canManage && (
                      <div className="flex justify-end gap-2 border-t bg-muted/30 px-4 py-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => { setEditing(module); setFormOpen(true); }}
                        >
                          <Pencil className="size-4" />
                          Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setDeleteTarget(module)}
                        >
                          <Trash2 className="size-4 text-destructive" />
                          Delete
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ModuleFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editing={editing}
        semesters={semesters.data ?? []}
        teachers={teachers.data ?? []}
        defaultSemesterId={
          semesterFilter !== "all" ? Number(semesterFilter) : null
        }
        onSaved={modules.reload}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={`Delete ${deleteTarget?.code ?? ""}?`}
        description="This permanently removes the module and its progress data."
        confirmLabel="Delete module"
        destructive
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
