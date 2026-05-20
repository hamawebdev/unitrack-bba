"use client";

import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { ChevronLeft, ChevronRight, Loader2, MapPin, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth/auth-context";
import { can } from "@/lib/auth/permissions";
import {
  createMeeting,
  deleteMeeting,
  getMeeting,
  listMeetings,
  updateMeeting,
  type MeetingInput,
} from "@/lib/db/meetings";
import { listModules } from "@/lib/db/modules";
import type { Meeting, MeetingColor, Module, User } from "@/lib/db/types";
import { listActiveUsers } from "@/lib/db/users";
import { formatDateTime } from "@/lib/format";
import { useAsyncData } from "@/lib/use-async-data";

const COLORS: MeetingColor[] = [
  "blue",
  "green",
  "red",
  "yellow",
  "purple",
  "orange",
];

const COLOR_DOT: Record<MeetingColor, string> = {
  blue: "bg-blue-500",
  green: "bg-emerald-500",
  red: "bg-red-500",
  yellow: "bg-yellow-500",
  purple: "bg-purple-500",
  orange: "bg-orange-500",
};

function toLocalInput(date: Date): string {
  return format(date, "yyyy-MM-dd'T'HH:mm");
}

// --- Meeting form dialog -----------------------------------------------------

interface MeetingFormState {
  title: string;
  description: string;
  location: string;
  startDate: string;
  endDate: string;
  color: MeetingColor;
  participantIds: Set<number>;
  moduleIds: Set<number>;
}

function emptyForm(start?: Date): MeetingFormState {
  const begin = start ?? new Date();
  const end = new Date(begin.getTime() + 60 * 60 * 1000);
  return {
    title: "",
    description: "",
    location: "",
    startDate: toLocalInput(begin),
    endDate: toLocalInput(end),
    color: "blue",
    participantIds: new Set(),
    moduleIds: new Set(),
  };
}

function MeetingFormDialog({
  open,
  onOpenChange,
  editingId,
  presetDate,
  users,
  modules,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingId: number | null;
  presetDate: Date | null;
  users: User[];
  modules: Module[];
  onSaved: () => void;
}) {
  const { user } = useAuth();
  const [form, setForm] = useState<MeetingFormState>(emptyForm());
  const [saving, setSaving] = useState(false);

  const sync = async () => {
    if (editingId == null) {
      setForm(emptyForm(presetDate ?? undefined));
      return;
    }
    const meeting = await getMeeting(editingId);
    if (!meeting) return;
    setForm({
      title: meeting.title,
      description: meeting.description ?? "",
      location: meeting.location ?? "",
      startDate: meeting.startDate,
      endDate: meeting.endDate,
      color: meeting.color,
      participantIds: new Set(meeting.participantIds),
      moduleIds: new Set(meeting.moduleIds),
    });
  };

  const toggle = (set: Set<number>, id: number): Set<number> => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  };

  const save = async () => {
    if (!form.title.trim() || !form.startDate || !form.endDate) {
      toast.error("Title, start and end are required.");
      return;
    }
    if (form.endDate < form.startDate) {
      toast.error("The end time must be after the start time.");
      return;
    }
    setSaving(true);
    const payload: MeetingInput = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      location: form.location.trim() || null,
      startDate: form.startDate,
      endDate: form.endDate,
      color: form.color,
      participantIds: [...form.participantIds],
      moduleIds: [...form.moduleIds],
    };
    try {
      if (editingId == null) {
        await createMeeting(payload, user?.id ?? null);
        toast.success("Meeting scheduled.");
      } else {
        await updateMeeting(editingId, payload);
        toast.success("Meeting updated.");
      }
      onSaved();
      onOpenChange(false);
    } catch {
      toast.error("Could not save the meeting.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) void sync();
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editingId == null ? "New meeting" : "Edit meeting"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="meeting-title">Title</Label>
            <Input
              id="meeting-title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="meeting-start">Start</Label>
              <Input
                id="meeting-start"
                type="datetime-local"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="meeting-end">End</Label>
              <Input
                id="meeting-end"
                type="datetime-local"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="meeting-location">Location</Label>
            <Input
              id="meeting-location"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="meeting-desc">Agenda / description</Label>
            <Textarea
              id="meeting-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Colour</Label>
            <div className="flex gap-2">
              {COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={color}
                  onClick={() => setForm({ ...form, color })}
                  className={`size-7 rounded-full ${COLOR_DOT[color]} ${
                    form.color === color
                      ? "ring-2 ring-foreground ring-offset-2 ring-offset-background"
                      : ""
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Participants</Label>
              <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border p-2">
                {users.length === 0 && (
                  <p className="text-xs text-muted-foreground">No users.</p>
                )}
                {users.map((u) => (
                  <label key={u.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="size-3.5"
                      checked={form.participantIds.has(u.id)}
                      onChange={() =>
                        setForm({
                          ...form,
                          participantIds: toggle(form.participantIds, u.id),
                        })
                      }
                    />
                    <span className="truncate">{u.name}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Discussed modules</Label>
              <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border p-2">
                {modules.length === 0 && (
                  <p className="text-xs text-muted-foreground">No modules.</p>
                )}
                {modules.map((m) => (
                  <label key={m.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="size-3.5"
                      checked={form.moduleIds.has(m.id)}
                      onChange={() =>
                        setForm({
                          ...form,
                          moduleIds: toggle(form.moduleIds, m.id),
                        })
                      }
                    />
                    <span className="truncate">{m.code}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="size-4 animate-spin" />}
            {editingId == null ? "Schedule" : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// --- Page --------------------------------------------------------------------

export default function MeetingsPage() {
  const { user } = useAuth();
  const canManage = can(user?.role, "meetings.manage");

  const meetings = useAsyncData<Meeting[]>(listMeetings);
  const users = useAsyncData<User[]>(listActiveUsers);
  const modules = useAsyncData<Module[]>(() => listModules());

  const [cursor, setCursor] = useState(() => new Date());
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [presetDate, setPresetDate] = useState<Date | null>(null);
  const [detail, setDetail] = useState<Meeting | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Meeting | null>(null);
  const [deleting, setDeleting] = useState(false);

  const gridDays = useMemo(() => {
    return eachDayOfInterval({
      start: startOfWeek(startOfMonth(cursor), { weekStartsOn: 1 }),
      end: endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 }),
    });
  }, [cursor]);

  const meetingsByDay = useMemo(() => {
    const map = new Map<string, Meeting[]>();
    for (const meeting of meetings.data ?? []) {
      const date = parseISO(meeting.startDate);
      if (Number.isNaN(date.getTime())) continue;
      const key = format(date, "yyyy-MM-dd");
      const list = map.get(key) ?? [];
      list.push(meeting);
      map.set(key, list);
    }
    return map;
  }, [meetings.data]);

  const openCreate = (date: Date | null) => {
    setEditingId(null);
    setPresetDate(date);
    setFormOpen(true);
  };

  const openEdit = (id: number) => {
    setDetail(null);
    setEditingId(id);
    setPresetDate(null);
    setFormOpen(true);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteMeeting(deleteTarget.id);
      meetings.reload();
      toast.success("Meeting deleted.");
      setDeleteTarget(null);
      setDetail(null);
    } catch {
      toast.error("Could not delete the meeting.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Meetings"
        description="Schedule university committee meetings and coordinate participants."
        action={
          canManage && (
            <Button onClick={() => openCreate(null)}>
              <Plus className="size-4" />
              New meeting
            </Button>
          )
        }
      />

      <div className="mb-3 flex items-center gap-2">
        <Button variant="outline" size="icon-sm" onClick={() => setCursor(subMonths(cursor, 1))}>
          <ChevronLeft className="size-4" />
        </Button>
        <Button variant="outline" size="icon-sm" onClick={() => setCursor(addMonths(cursor, 1))}>
          <ChevronRight className="size-4" />
        </Button>
        <Button variant="outline" size="sm" onClick={() => setCursor(new Date())}>
          Today
        </Button>
        <span className="ml-1 font-semibold">{format(cursor, "MMMM yyyy")}</span>
      </div>

      {meetings.loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border">
          <div className="grid grid-cols-7 border-b bg-muted/50 text-xs font-medium">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
              <div key={day} className="p-2 text-center">
                {day}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {gridDays.map((day) => {
              const key = format(day, "yyyy-MM-dd");
              const dayMeetings = meetingsByDay.get(key) ?? [];
              const inMonth = isSameMonth(day, cursor);
              const today = isSameDay(day, new Date());
              return (
                <div
                  key={key}
                  onClick={() => canManage && openCreate(day)}
                  className={`min-h-24 border-b border-r p-1.5 last:border-r-0 ${
                    inMonth ? "" : "bg-muted/30 text-muted-foreground"
                  } ${canManage ? "cursor-pointer hover:bg-muted/40" : ""}`}
                >
                  <div
                    className={`mb-1 inline-flex size-6 items-center justify-center rounded-full text-xs ${
                      today ? "bg-primary font-medium text-primary-foreground" : ""
                    }`}
                  >
                    {format(day, "d")}
                  </div>
                  <div className="space-y-1">
                    {dayMeetings.map((meeting) => (
                      <button
                        key={meeting.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDetail(meeting);
                        }}
                        className="flex w-full items-center gap-1 rounded px-1 py-0.5 text-left text-xs hover:bg-muted"
                      >
                        <span
                          className={`size-2 shrink-0 rounded-full ${COLOR_DOT[meeting.color]}`}
                        />
                        <span className="truncate">{meeting.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Details dialog */}
      <Dialog open={detail !== null} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{detail?.title}</DialogTitle>
            <DialogDescription>
              {detail && `${formatDateTime(detail.startDate)} - ${formatDateTime(detail.endDate)}`}
            </DialogDescription>
          </DialogHeader>
          {detail && (
            <div className="space-y-2 text-sm">
              {detail.location && (
                <p className="flex items-center gap-1.5 text-muted-foreground">
                  <MapPin className="size-4" />
                  {detail.location}
                </p>
              )}
              {detail.description && (
                <p className="whitespace-pre-wrap">{detail.description}</p>
              )}
            </div>
          )}
          {canManage && detail && (
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setDeleteTarget(detail)}
              >
                <Trash2 className="size-4 text-destructive" />
                Delete
              </Button>
              <Button onClick={() => openEdit(detail.id)}>Edit meeting</Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      <MeetingFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editingId={editingId}
        presetDate={presetDate}
        users={users.data ?? []}
        modules={modules.data ?? []}
        onSaved={meetings.reload}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={`Delete "${deleteTarget?.title ?? ""}"?`}
        description="This permanently removes the meeting and its participant list."
        confirmLabel="Delete meeting"
        destructive
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
