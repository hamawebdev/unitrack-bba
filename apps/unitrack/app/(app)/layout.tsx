"use client";

import { useEffect, type ReactNode } from "react";
import { AppHeader } from "@/components/app-header";
import { AppSidebar } from "@/components/app-sidebar";
import { RouteGuard } from "@/components/auth/route-guard";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { runAlertsEngine } from "@/lib/domain/alerts-engine";
import { emitAlertsChanged } from "@/lib/events";

const ALERT_SCAN_INTERVAL_MS = 15 * 60 * 1000;

export default function AppLayout({ children }: { children: ReactNode }) {
  // Run the alert engine on launch and on an interval. Reminders can only
  // fire while the app is open — a documented offline-desktop limitation.
  useEffect(() => {
    const scan = () => {
      runAlertsEngine()
        .then(emitAlertsChanged)
        .catch(() => {});
    };
    scan();
    const interval = setInterval(scan, ALERT_SCAN_INTERVAL_MS);
    return () => clearInterval(interval);
  }, []);

  return (
    <RouteGuard>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset>
          <AppHeader />
          <div className="flex-1 p-4 md:p-6">{children}</div>
        </SidebarInset>
      </SidebarProvider>
    </RouteGuard>
  );
}
