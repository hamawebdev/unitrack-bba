"use client";

import { FileText, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth/auth-context";
import { can } from "@/lib/auth/permissions";
import { listModules } from "@/lib/db/modules";
import {
  createReport,
  deleteReport,
  getReport,
  listReports,
  updateReport,
  type ReportInput,
} from "@/lib/db/reports";
import type { MeetingReport, Module, ReportStatus } from "@/lib/db/types";
import { formatDate } from "@/lib/format";
import { useAsyncData } from "@/lib/use-async-data";

interface ActionDraft {
  description: string;
  assignee: string;
  deadline: string;
  done: boolean;
}

interface ReportFormState {
  title: string;
  meetingDate: string;
  location: string;
  participants: string;
  notes: string;
  status: ReportStatus;
  agenda: string[];
  decisions: string[];
  actions: ActionDraft[];
  moduleIds: Set<number>;
}

function emptyForm(): ReportFormState {
  return {
    title: "",
    meetingDate: "",
    location: "",
    participants: "",
    notes: "",
    status: "draft",
    agenda: [""],
    decisions: [""],
    actions: [],
    moduleIds: new Set(),
  };
}

// A small editor for an ordered list of single-line text values.
function StringListEditor({
  label,
  items,
  placeholder,
  onChange,
}: {
  label: string;
  items: string[];
  placeholder: string;
  onChange: (items: string[]) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <div className="space-y-2">
        {items.map((value, index) => (
          // eslint-disable-next-line react/no-array-index-key
          <div key={index} className="flex gap-2">
            <Input
              value={value}
              placeholder={placeholder}
              onChange={(e) => {
                const next = [...items];
                next[index] = e.target.value;
                onChange(next);
              }}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => onChange(items.filter((_, i) => i !== index))}
            >
              <X className="size-4" />
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onChange([...items, ""])}
        >
          <Plus className="size-4" />
          Add
        </Button>
      </div>
    </div>
  );
}

function ReportFormDialog({
  open,
  onOpenChange,
  editingId,
  modules,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingId: number | null;
  modules: Module[];
  onSaved: () => void;
}) {
  const { user } = useAuth();
  const [form, setForm] = useState<ReportFormState>(emptyForm());
  const [saving, setSaving] = useState(false);

  const sync = async () => {
    if (editingId == null) {
      setForm(emptyForm());
      return;
    }
    const report = await getReport(editingId);
    if (!report) return;
    setForm({
      title: report.title,
      meetingDate: report.meetingDate ?? "",
      location: report.location ?? "",
      participants: report.participants ?? "",
      notes: report.notes ?? "",
      status: report.status,
      agenda: report.agendaItems.length
        ? report.agendaItems.map((a) => a.content)
        : [""],
      decisions: report.decisions.length
        ? report.decisions.map((d) => d.content)
        : [""],
      actions: report.actionItems.map((a) => ({
        description: a.description,
        assignee: a.assignee ?? "",
        deadline: a.deadline ?? "",
        done: a.done,
      })),
      moduleIds: new Set(report.moduleIds),
    });
  };

  const save = async () => {
    if (!form.title.trim()) {
      toast.error("A report title is required.");
      return;
    }
    setSaving(true);
    const payload: ReportInput = {
      meetingId: null,
      title: form.title.trim(),
      meetingDate: form.meetingDate || null,
      location: form.location.trim() || null,
      participants: form.participants.trim() || null,
      notes: form.notes.trim() || null,
      status: form.status,
      agendaItems: form.agenda
        .map((content) => content.trim())
        .filter(Boolean)
        .map((content, position) => ({ position, content })),
      decisions: form.decisions
        .map((content) => content.trim())
        .filter(Boolean)
        .map((content, position) => ({ position, content })),
      actionItems: form.actions
        .filter((a) => a.description.trim())
        .map((a, position) => ({
          position,
          description: a.description.trim(),
          assignee: a.assignee.trim() || null,
          deadline: a.deadline || null,
          done: a.done,
        })),
      moduleIds: [...form.moduleIds],
    };
    try {
      if (editingId == null) {
        await createReport(payload, user?.id ?? null);
        toast.success("Report created.");
      } else {
        await updateReport(editingId, payload);
        toast.success("Report updated.");
      }
      onSaved();
      onOpenChange(false);
    } catch {
      toast.error("Could not save the report.");
    } finally {
      setSaving(false);
    }
  };

  const updateAction = (index: number, patch: Partial<ActionDraft>) => {
    const next = [...form.actions];
    next[index] = { ...next[index], ...patch };
    setForm({ ...form, actions: next });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) void sync();
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {editingId == null ? "New meeting report" : "Edit meeting report"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Meeting information */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold">Meeting information</h3>
            <div className="space-y-1.5">
              <Label htmlFor="report-title">Title</Label>
              <Input
                id="report-title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="report-date">Meeting date</Label>
                <Input
                  id="report-date"
                  type="date"
                  value={form.meetingDate}
                  onChange={(e) => setForm({ ...form, meetingDate: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="report-location">Location</Label>
                <Input
                  id="report-location"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                />
              </div>
            </div>
          </section>

          {/* Participants */}
          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold">Participants</h3>
            <Textarea
              rows={2}
              placeholder="One participant per line"
              value={form.participants}
              onChange={(e) => setForm({ ...form, participants: e.target.value })}
            />
          </section>

          {/* Agenda */}
          <section>
            <h3 className="mb-2 text-sm font-semibold">Agenda</h3>
            <StringListEditor
              label=""
              items={form.agenda}
              placeholder="Agenda point"
              onChange={(agenda) => setForm({ ...form, agenda })}
            />
          </section>

          {/* Discussed modules */}
          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold">Discussed modules</h3>
            <div className="grid max-h-32 grid-cols-2 gap-1 overflow-y-auto rounded-lg border p-2 sm:grid-cols-3">
              {modules.length === 0 && (
                <p className="text-xs text-muted-foreground">No modules.</p>
              )}
              {modules.map((m) => (
                <label key={m.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-3.5"
                    checked={form.moduleIds.has(m.id)}
                    onChange={() => {
                      const next = new Set(form.moduleIds);
                      if (next.has(m.id)) next.delete(m.id);
                      else next.add(m.id);
                      setForm({ ...form, moduleIds: next });
                    }}
                  />
                  <span className="truncate">{m.code}</span>
                </label>
              ))}
            </div>
          </section>

          {/* Decisions */}
          <section>
            <h3 className="mb-2 text-sm font-semibold">Decisions</h3>
            <StringListEditor
              label=""
              items={form.decisions}
              placeholder="Decision taken"
              onChange={(decisions) => setForm({ ...form, decisions })}
            />
          </section>

          {/* Action items & deadlines */}
          <section className="space-y-2">
            <h3 className="text-sm font-semibold">Action items &amp; deadlines</h3>
            {form.actions.map((action, index) => (
              // eslint-disable-next-line react/no-array-index-key
              <div key={index} className="space-y-2 rounded-lg border p-2">
                <div className="flex gap-2">
                  <Input
                    placeholder="Action description"
                    value={action.description}
                    onChange={(e) =>
                      updateAction(index, { description: e.target.value })
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() =>
                      setForm({
                        ...form,
                        actions: form.actions.filter((_, i) => i !== index),
                      })
                    }
                  >
                    <X className="size-4" />
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    className="w-40"
                    placeholder="Assignee"
                    value={action.assignee}
                    onChange={(e) =>
                      updateAction(index, { assignee: e.target.value })
                    }
                  />
                  <Input
                    className="w-44"
                    type="date"
                    value={action.deadline}
                    onChange={(e) =>
                      updateAction(index, { deadline: e.target.value })
                    }
                  />
                  <label className="flex items-center gap-1.5 text-sm">
                    <input
                      type="checkbox"
                      className="size-3.5"
                      checked={action.done}
                      onChange={(e) =>
                        updateAction(index, { done: e.target.checked })
                      }
                    />
                    Done
                  </label>
                </div>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setForm({
                  ...form,
                  actions: [
                    ...form.actions,
                    { description: "", assignee: "", deadline: "", done: false },
                  ],
                })
              }
            >
              <Plus className="size-4" />
              Add action item
            </Button>
          </section>

          {/* Notes */}
          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold">Notes</h3>
            <Textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </section>

          {/* Status */}
          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold">Status</h3>
            <Select
              value={form.status}
              onValueChange={(value) =>
                setForm({ ...form, status: (value as ReportStatus) ?? "draft" })
              }
            >
              <SelectTrigger className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="finalized">Finalized</SelectItem>
              </SelectContent>
            </Select>
          </section>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="size-4 animate-spin" />}
            {editingId == null ? "Create report" : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function ReportsPage() {
  const { user } = useAuth();
  const canManage = can(user?.role, "reports.manage");
  const reports = useAsyncData<MeetingReport[]>(listReports);
  const modules = useAsyncData<Module[]>(() => listModules());

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MeetingReport | null>(null);
  const [deleting, setDeleting] = useState(false);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteReport(deleteTarget.id);
      reports.reload();
      toast.success("Report deleted.");
      setDeleteTarget(null);
    } catch {
      toast.error("Could not delete the report.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Meeting Reports"
        description="Official meeting minutes (comptes rendus) with agenda, decisions and action items."
        action={
          canManage && (
            <Button
              onClick={() => {
                setEditingId(null);
                setFormOpen(true);
              }}
            >
              <Plus className="size-4" />
              New report
            </Button>
          )
        }
      />

      {reports.loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : reports.data && reports.data.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No reports yet"
          description="Create a meeting report to archive official minutes."
        />
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Meeting date</TableHead>
                <TableHead>Status</TableHead>
                {canManage && <TableHead className="text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {reports.data?.map((report) => (
                <TableRow key={report.id}>
                  <TableCell className="font-medium">{report.title}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(report.meetingDate)}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={report.status === "finalized" ? "default" : "secondary"}
                    >
                      {report.status === "finalized" ? "Finalized" : "Draft"}
                    </Badge>
                  </TableCell>
                  {canManage && (
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          title="Edit"
                          onClick={() => {
                            setEditingId(report.id);
                            setFormOpen(true);
                          }}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          title="Delete"
                          onClick={() => setDeleteTarget(report)}
                        >
                          <Trash2 className="size-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <ReportFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editingId={editingId}
        modules={modules.data ?? []}
        onSaved={reports.reload}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={`Delete "${deleteTarget?.title ?? ""}"?`}
        description="This permanently removes the report and all of its sections."
        confirmLabel="Delete report"
        destructive
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
