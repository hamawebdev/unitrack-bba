"use client";

import {
  AlarmClock,
  BellOff,
  CalendarClock,
  CheckCheck,
  Loader2,
  Trash2,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  deleteAlert,
  listAlerts,
  markAlertRead,
  markAllAlertsRead,
} from "@/lib/db/alerts";
import type { Alert, AlertType } from "@/lib/db/types";
import { severityBadgeClasses, severityLabel } from "@/lib/domain/delay";
import { emitAlertsChanged } from "@/lib/events";
import { formatDateTime } from "@/lib/format";
import { useAsyncData } from "@/lib/use-async-data";

const TYPE_ICON: Record<AlertType, LucideIcon> = {
  delay: AlarmClock,
  deadline: CalendarClock,
  meeting: Users,
};

export default function AlertsPage() {
  const alerts = useAsyncData<Alert[]>(() => listAlerts(false));
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [busy, setBusy] = useState(false);

  const visible = useMemo(() => {
    const list = alerts.data ?? [];
    return filter === "unread" ? list.filter((a) => !a.isRead) : list;
  }, [alerts.data, filter]);

  const unreadCount = (alerts.data ?? []).filter((a) => !a.isRead).length;

  const refresh = () => {
    alerts.reload();
    emitAlertsChanged();
  };

  const handleMarkRead = async (id: number) => {
    await markAlertRead(id);
    refresh();
  };

  const handleMarkAll = async () => {
    setBusy(true);
    try {
      await markAllAlertsRead();
      refresh();
      toast.success("All alerts marked as read.");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: number) => {
    await deleteAlert(id);
    refresh();
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Alerts"
        description="Critical delays, deadline reminders and upcoming meetings."
        action={
          <div className="flex items-center gap-2">
            <Select
              value={filter}
              onValueChange={(value) =>
                setFilter((value as "all" | "unread") ?? "all")
              }
            >
              <SelectTrigger className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="unread">Unread</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              onClick={handleMarkAll}
              disabled={busy || unreadCount === 0}
            >
              <CheckCheck className="size-4" />
              Mark all read
            </Button>
          </div>
        }
      />

      {alerts.loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={BellOff}
          title={filter === "unread" ? "No unread alerts" : "No alerts"}
          description="The alert engine runs on launch and every 15 minutes while the app is open."
        />
      ) : (
        <div className="space-y-2">
          {visible.map((alert) => {
            const Icon = TYPE_ICON[alert.type];
            return (
              <div
                key={alert.id}
                className={`flex items-start gap-3 rounded-lg border p-3 ${
                  alert.isRead ? "opacity-65" : "bg-muted/30"
                }`}
              >
                <span
                  className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border ${severityBadgeClasses(
                    alert.severity,
                  )}`}
                >
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="font-medium">{alert.title}</p>
                    <Badge
                      variant="outline"
                      className={severityBadgeClasses(alert.severity)}
                    >
                      {severityLabel(alert.severity)}
                    </Badge>
                  </div>
                  {alert.message && (
                    <p className="text-sm text-muted-foreground">{alert.message}</p>
                  )}
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {formatDateTime(alert.createdAt)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {!alert.isRead && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      title="Mark as read"
                      onClick={() => handleMarkRead(alert.id)}
                    >
                      <CheckCheck className="size-4" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    title="Delete"
                    onClick={() => handleDelete(alert.id)}
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
