"use client";

import { CheckCircle2, Loader2 } from "lucide-react";
import { useMemo, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { ProgressBar } from "@/components/progress-bar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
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
import { listModules } from "@/lib/db/modules";
import type { Module } from "@/lib/db/types";
import {
  moduleDelay,
  severityBadgeClasses,
  severityLabel,
  type DelaySeverity,
} from "@/lib/domain/delay";
import { formatProgress, weightedProgress } from "@/lib/domain/progress";
import { useAsyncData } from "@/lib/use-async-data";

const SEVERITY_ORDER: DelaySeverity[] = ["critical", "high", "medium", "low"];
const RANK: Record<DelaySeverity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
  none: 4,
};

interface DelayedModule {
  module: Module;
  delayDays: number;
  severity: DelaySeverity;
}

export default function DelaysPage() {
  const modules = useAsyncData<Module[]>(() => listModules());
  const [filter, setFilter] = useState<DelaySeverity | "all">("all");

  const delayed = useMemo<DelayedModule[]>(() => {
    return (modules.data ?? [])
      .map((module) => {
        const delay = moduleDelay(module);
        return { module, delayDays: delay.delayDays, severity: delay.severity };
      })
      .filter((entry) => entry.severity !== "none")
      .sort(
        (a, b) =>
          RANK[a.severity] - RANK[b.severity] || b.delayDays - a.delayDays,
      );
  }, [modules.data]);

  const counts = useMemo(() => {
    const result: Record<DelaySeverity, number> = {
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      none: 0,
    };
    for (const entry of delayed) result[entry.severity] += 1;
    return result;
  }, [delayed]);

  const visible =
    filter === "all" ? delayed : delayed.filter((e) => e.severity === filter);

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Delay Management"
        description="Modules past their planned completion date. Severity: Low <3d, Medium 3-7d, High >7d, Critical >14d."
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {SEVERITY_ORDER.map((severity) => (
          <Card key={severity}>
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-2xl font-semibold tabular-nums">
                  {counts[severity]}
                </p>
                <p className="text-xs text-muted-foreground">
                  {severityLabel(severity)}
                </p>
              </div>
              <span
                className={`size-3 rounded-full ${severityBadgeClasses(severity)}`}
              />
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mb-4 flex justify-end">
        <Select
          value={filter}
          onValueChange={(value) =>
            setFilter((value as DelaySeverity | "all") ?? "all")
          }
        >
          <SelectTrigger className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All severities</SelectItem>
            {SEVERITY_ORDER.map((severity) => (
              <SelectItem key={severity} value={severity}>
                {severityLabel(severity)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {modules.loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title={delayed.length === 0 ? "No delayed modules" : "Nothing in this filter"}
          description={
            delayed.length === 0
              ? "Every module is either on track or already complete."
              : "No modules match the selected severity."
          }
        />
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Module</TableHead>
                <TableHead>Teacher</TableHead>
                <TableHead>Planned date</TableHead>
                <TableHead>Progress</TableHead>
                <TableHead>Delay</TableHead>
                <TableHead>Severity</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map(({ module, delayDays, severity }) => {
                const progress = weightedProgress(
                  module.coursProgress,
                  module.tdProgress,
                  module.tpProgress,
                );
                return (
                  <TableRow key={module.id}>
                    <TableCell>
                      <div className="font-medium">{module.code}</div>
                      <div className="text-xs text-muted-foreground">
                        {module.name}
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {module.teacherName ?? "Unassigned"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {module.plannedCompletionDate ?? "-"}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <ProgressBar value={progress} className="w-24" />
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {formatProgress(progress)}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {delayDays} day{delayDays === 1 ? "" : "s"}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={severityBadgeClasses(severity)}
                      >
                        {severityLabel(severity)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
