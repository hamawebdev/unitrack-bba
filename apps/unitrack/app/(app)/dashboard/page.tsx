"use client";

import { format, parseISO } from "date-fns";
import {
  AlarmClock,
  Bell,
  CalendarDays,
  CheckCircle2,
  GraduationCap,
  Loader2,
  TrendingUp,
  TriangleAlert,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth/auth-context";
import { listAlerts } from "@/lib/db/alerts";
import { getDashboardStats, type DashboardStats } from "@/lib/db/dashboard";
import { listUpcomingMeetings } from "@/lib/db/meetings";
import { listModules } from "@/lib/db/modules";
import type { Alert, Meeting, Module } from "@/lib/db/types";
import { moduleDelay, severityBadgeClasses, severityLabel } from "@/lib/domain/delay";
import { formatProgress } from "@/lib/domain/progress";
import { useAsyncData } from "@/lib/use-async-data";

interface DashboardData {
  stats: DashboardStats;
  modules: Module[];
  meetings: Meeting[];
  alerts: Alert[];
}

const SEVERITY_COLORS: Record<string, string> = {
  Low: "#3b82f6",
  Medium: "#eab308",
  High: "#f97316",
  Critical: "#ef4444",
};

function KpiCard({
  title,
  value,
  icon: Icon,
  hint,
}: {
  title: string;
  value: string;
  icon: LucideIcon;
  hint?: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-3 p-4">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{title}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
          {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        </div>
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="size-4.5" />
        </span>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { data, loading } = useAsyncData<DashboardData>(async () => {
    const [stats, modules, meetings, alerts] = await Promise.all([
      getDashboardStats(),
      listModules(),
      listUpcomingMeetings(5),
      listAlerts(true),
    ]);
    return { stats, modules, meetings, alerts };
  });

  const severityChart = useMemo(() => {
    const buckets = { Low: 0, Medium: 0, High: 0, Critical: 0 };
    for (const mod of data?.modules ?? []) {
      const { severity } = moduleDelay(mod);
      if (severity === "low") buckets.Low += 1;
      else if (severity === "medium") buckets.Medium += 1;
      else if (severity === "high") buckets.High += 1;
      else if (severity === "critical") buckets.Critical += 1;
    }
    return Object.entries(buckets).map(([name, value]) => ({ name, value }));
  }, [data?.modules]);

  if (loading || !data) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const { stats } = data;
  const kpis = [
    {
      title: "Global Completion",
      value: formatProgress(stats.globalCompletion),
      icon: TrendingUp,
      hint: `${stats.totalModules} modules`,
    },
    { title: "Modules At Risk", value: String(stats.modulesAtRisk), icon: TriangleAlert },
    { title: "Active Alerts", value: String(stats.activeAlerts), icon: Bell },
    {
      title: "Upcoming Meetings",
      value: String(stats.upcomingMeetings),
      icon: CalendarDays,
    },
    { title: "Delayed Modules", value: String(stats.delayedModules), icon: AlarmClock },
    {
      title: "Completed Modules",
      value: String(stats.completedModules),
      icon: CheckCircle2,
    },
    {
      title: "Avg. Teacher Progress",
      value: formatProgress(stats.averageTeacherProgress),
      icon: GraduationCap,
    },
    { title: "Critical Delays", value: String(stats.criticalDelays), icon: TriangleAlert },
  ];

  const hasDelays = severityChart.some((entry) => entry.value > 0);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title={`Welcome, ${user?.name ?? ""}`}
        description="University-wide module tracking overview."
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <KpiCard key={kpi.title} {...kpi} />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Delays by severity</CardTitle>
          </CardHeader>
          <CardContent>
            {hasDelays ? (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={severityChart}>
                    <XAxis
                      dataKey="name"
                      tickLine={false}
                      axisLine={false}
                      fontSize={12}
                    />
                    <YAxis
                      allowDecimals={false}
                      tickLine={false}
                      axisLine={false}
                      fontSize={12}
                      width={28}
                    />
                    <Tooltip
                      cursor={{ fill: "var(--muted)" }}
                      contentStyle={{
                        background: "var(--popover)",
                        border: "1px solid var(--border)",
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                      {severityChart.map((entry) => (
                        <Cell key={entry.name} fill={SEVERITY_COLORS[entry.name]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="py-16 text-center text-sm text-muted-foreground">
                No delayed modules — everything is on track.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Upcoming meetings</CardTitle>
            <Link href="/meetings" className="text-xs text-primary hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.meetings.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No meetings scheduled.
              </p>
            ) : (
              data.meetings.map((meeting) => (
                <div key={meeting.id} className="rounded-lg border p-2.5">
                  <p className="text-sm font-medium">{meeting.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {format(parseISO(meeting.startDate), "EEE d MMM, HH:mm")}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Active alerts</CardTitle>
          <Link href="/alerts" className="text-xs text-primary hover:underline">
            View all
          </Link>
        </CardHeader>
        <CardContent>
          {data.alerts.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="No active alerts"
              description="Critical delays, deadlines and meeting reminders appear here."
            />
          ) : (
            <div className="space-y-2">
              {data.alerts.slice(0, 6).map((alert) => (
                <div
                  key={alert.id}
                  className="flex items-center justify-between rounded-lg border p-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{alert.title}</p>
                    {alert.message && (
                      <p className="truncate text-xs text-muted-foreground">
                        {alert.message}
                      </p>
                    )}
                  </div>
                  <Badge
                    variant="outline"
                    className={severityBadgeClasses(alert.severity)}
                  >
                    {severityLabel(alert.severity)}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
