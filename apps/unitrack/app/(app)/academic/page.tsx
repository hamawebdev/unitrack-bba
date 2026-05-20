"use client";

import { CalendarRange, Layers, Loader2, Plus, Star, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { TextFieldDialog } from "@/components/text-field-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth/auth-context";
import { can } from "@/lib/auth/permissions";
import {
  createAcademicYear,
  createSemester,
  deleteAcademicYear,
  deleteSemester,
  listAcademicYears,
  listSemesters,
  setActiveAcademicYear,
} from "@/lib/db/academic";
import type { AcademicYear, Semester } from "@/lib/db/types";
import { useAsyncData } from "@/lib/use-async-data";

export default function AcademicPage() {
  const { user } = useAuth();
  const canManage = can(user?.role, "academic.manage");

  const years = useAsyncData<AcademicYear[]>(listAcademicYears);
  const [selectedYearId, setSelectedYearId] = useState<number | null>(null);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [yearDialogOpen, setYearDialogOpen] = useState(false);
  const [semesterDialogOpen, setSemesterDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<
    { kind: "year" | "semester"; id: number; label: string } | null
  >(null);
  const [deleting, setDeleting] = useState(false);

  // Default the selection to the active (or first) year once loaded.
  useEffect(() => {
    if (!years.data || years.data.length === 0) {
      setSelectedYearId(null);
      return;
    }
    setSelectedYearId((current) => {
      if (current && years.data!.some((y) => y.id === current)) return current;
      return (years.data!.find((y) => y.isActive) ?? years.data![0]).id;
    });
  }, [years.data]);

  const loadSemesters = (yearId: number | null) => {
    if (yearId == null) {
      setSemesters([]);
      return;
    }
    listSemesters(yearId)
      .then(setSemesters)
      .catch(() => setSemesters([]));
  };

  useEffect(() => {
    loadSemesters(selectedYearId);
  }, [selectedYearId]);

  const selectedYear = years.data?.find((y) => y.id === selectedYearId) ?? null;

  const handleSetActive = async (id: number) => {
    try {
      await setActiveAcademicYear(id);
      years.reload();
      toast.success("Active academic year updated.");
    } catch {
      toast.error("Could not update the active year.");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.kind === "year") {
        await deleteAcademicYear(deleteTarget.id);
        years.reload();
      } else {
        await deleteSemester(deleteTarget.id);
        loadSemesters(selectedYearId);
      }
      toast.success("Deleted.");
      setDeleteTarget(null);
    } catch {
      toast.error("Could not delete. It may still have linked records.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Academic Structure"
        description="Academic years and their semesters. Modules are organised under semesters."
        action={
          canManage && (
            <Button onClick={() => setYearDialogOpen(true)}>
              <Plus className="size-4" />
              New academic year
            </Button>
          )
        }
      />

      {years.loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : years.data && years.data.length === 0 ? (
        <EmptyState
          icon={CalendarRange}
          title="No academic years yet"
          description="Create an academic year to start organising semesters and modules."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Academic years</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {years.data?.map((year) => (
                <button
                  key={year.id}
                  type="button"
                  onClick={() => setSelectedYearId(year.id)}
                  className={`flex w-full items-center justify-between rounded-lg border p-3 text-left transition-colors ${
                    year.id === selectedYearId
                      ? "border-primary bg-primary/5"
                      : "hover:bg-muted/50"
                  }`}
                >
                  <span className="flex items-center gap-2 font-medium">
                    {year.name}
                    {year.isActive && <Badge variant="secondary">Active</Badge>}
                  </span>
                  {canManage && (
                    <span className="flex items-center gap-1">
                      {!year.isActive && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          title="Set as active year"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleSetActive(year.id);
                          }}
                        >
                          <Star className="size-4" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Delete year"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTarget({
                            kind: "year",
                            id: year.id,
                            label: year.name,
                          });
                        }}
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </span>
                  )}
                </button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">
                Semesters {selectedYear ? `— ${selectedYear.name}` : ""}
              </CardTitle>
              {canManage && selectedYear && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSemesterDialogOpen(true)}
                >
                  <Plus className="size-4" />
                  Add
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-2">
              {!selectedYear ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  Select an academic year.
                </p>
              ) : semesters.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No semesters in this year yet.
                </p>
              ) : (
                semesters.map((semester) => (
                  <div
                    key={semester.id}
                    className="flex items-center justify-between rounded-lg border p-3"
                  >
                    <span className="flex items-center gap-2 font-medium">
                      <Layers className="size-4 text-muted-foreground" />
                      {semester.name}
                    </span>
                    {canManage && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Delete semester"
                        onClick={() =>
                          setDeleteTarget({
                            kind: "semester",
                            id: semester.id,
                            label: semester.name,
                          })
                        }
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <TextFieldDialog
        open={yearDialogOpen}
        onOpenChange={setYearDialogOpen}
        title="New academic year"
        label="Year name"
        placeholder="e.g. 2026-2027"
        submitLabel="Create"
        onSubmit={async (value) => {
          await createAcademicYear(value);
          years.reload();
          toast.success("Academic year created.");
        }}
      />

      <TextFieldDialog
        open={semesterDialogOpen}
        onOpenChange={setSemesterDialogOpen}
        title="New semester"
        label="Semester name"
        placeholder="e.g. Semester 1"
        submitLabel="Create"
        onSubmit={async (value) => {
          if (selectedYearId == null) return;
          await createSemester(selectedYearId, value);
          loadSemesters(selectedYearId);
          toast.success("Semester created.");
        }}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={`Delete ${deleteTarget?.label ?? ""}?`}
        description={
          deleteTarget?.kind === "year"
            ? "All semesters and modules under this year will also be deleted."
            : "All modules under this semester will also be deleted."
        }
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
