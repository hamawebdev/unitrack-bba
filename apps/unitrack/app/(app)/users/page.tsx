"use client";

import {
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  ShieldAlert,
  Trash2,
  UserPlus,
} from "lucide-react";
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
  DialogDescription,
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
import { useAuth } from "@/lib/auth/auth-context";
import { can, roleDescription } from "@/lib/auth/permissions";
import {
  createUser,
  deleteUser,
  listUsers,
  setPassword,
  updateUser,
} from "@/lib/db/users";
import { ROLES, type Role, type User } from "@/lib/db/types";
import { useAsyncData } from "@/lib/use-async-data";

interface UserFormState {
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
}

function UserFormDialog({
  open,
  onOpenChange,
  editing,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: User | null;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<UserFormState>({
    name: "",
    email: "",
    role: "Teacher",
    isActive: true,
  });
  const [saving, setSaving] = useState(false);

  // Sync form state whenever the dialog opens.
  const sync = () => {
    setForm(
      editing
        ? {
            name: editing.name,
            email: editing.email,
            role: editing.role,
            isActive: editing.isActive,
          }
        : { name: "", email: "", role: "Teacher", isActive: true },
    );
  };

  const save = async () => {
    if (!form.name.trim() || !form.email.trim()) {
      toast.error("Name and email are required.");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await updateUser(editing.id, {
          name: form.name.trim(),
          role: form.role,
          isActive: form.isActive,
        });
        toast.success("User updated.");
      } else {
        // New accounts are created without a password; the owner sets one
        // on first login via the setup screen.
        await createUser({
          email: form.email.trim(),
          name: form.name.trim(),
          role: form.role,
          passwordHash: "",
          mustChangePassword: false,
        });
        toast.success("User created. They set their password at first login.");
      }
      onSaved();
      onOpenChange(false);
    } catch (err) {
      const message = String(err);
      toast.error(
        message.includes("UNIQUE")
          ? "A user with that email already exists."
          : "Could not save the user.",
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
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit user" : "New user"}</DialogTitle>
          <DialogDescription>
            {editing
              ? "Update the account details and role."
              : "Create an account. The user sets their own password at first login."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="user-name">Full name</Label>
            <Input
              id="user-name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="user-email">Email</Label>
            <Input
              id="user-email"
              type="email"
              value={form.email}
              disabled={!!editing}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Role</Label>
            <Select
              value={form.role}
              onValueChange={(value) =>
                value && setForm({ ...form, role: value as Role })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROLES.map((role) => (
                  <SelectItem key={role} value={role}>
                    {role}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {roleDescription(form.role)}
            </p>
          </div>
          {editing && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              />
              Account active
            </label>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="size-4 animate-spin" />}
            {editing ? "Save changes" : "Create user"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const users = useAsyncData<User[]>(listUsers);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);

  if (!can(currentUser?.role, "users.manage")) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="Access restricted"
        description="Only administrators can manage user accounts."
      />
    );
  }

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (target: User) => {
    setEditing(target);
    setFormOpen(true);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteUser(deleteTarget.id);
      users.reload();
      toast.success("User deleted.");
      setDeleteTarget(null);
    } catch {
      toast.error("Could not delete this user.");
    } finally {
      setBusy(false);
    }
  };

  const confirmReset = async () => {
    if (!resetTarget) return;
    setBusy(true);
    try {
      await setPassword(resetTarget.id, "", false);
      users.reload();
      toast.success("Password cleared. The user will set a new one at next login.");
      setResetTarget(null);
    } catch {
      toast.error("Could not reset the password.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="User Management"
        description="Create accounts and assign roles for access control."
        action={
          <Button onClick={openCreate}>
            <Plus className="size-4" />
            New user
          </Button>
        }
      />

      {users.loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : users.data && users.data.length === 0 ? (
        <EmptyState
          icon={UserPlus}
          title="No users"
          description="Create the first staff account."
        />
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.data?.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">
                    {u.name}
                    {u.id === currentUser?.id && (
                      <span className="ml-2 text-xs text-muted-foreground">
                        (you)
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{u.email}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">{u.role}</Badge>
                  </TableCell>
                  <TableCell>
                    {!u.isActive ? (
                      <Badge variant="destructive">Inactive</Badge>
                    ) : u.hasPassword ? (
                      <Badge variant="outline">Active</Badge>
                    ) : (
                      <Badge variant="outline">Awaiting setup</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Edit"
                        onClick={() => openEdit(u)}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      {u.hasPassword && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          title="Reset password"
                          onClick={() => setResetTarget(u)}
                        >
                          <KeyRound className="size-4" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Delete"
                        disabled={u.id === currentUser?.id}
                        onClick={() => setDeleteTarget(u)}
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <UserFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editing={editing}
        onSaved={users.reload}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={`Delete ${deleteTarget?.name ?? ""}?`}
        description="This permanently removes the account. Modules assigned to this teacher become unassigned."
        confirmLabel="Delete user"
        destructive
        loading={busy}
        onConfirm={confirmDelete}
      />

      <ConfirmDialog
        open={resetTarget !== null}
        onOpenChange={(open) => !open && setResetTarget(null)}
        title={`Reset password for ${resetTarget?.name ?? ""}?`}
        description="Their current password is cleared. They will set a new one at next login."
        confirmLabel="Reset password"
        loading={busy}
        onConfirm={confirmReset}
      />
    </div>
  );
}
