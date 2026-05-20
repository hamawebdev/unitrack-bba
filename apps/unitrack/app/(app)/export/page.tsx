"use client";

import { Download, FileSpreadsheet, Loader2, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/lib/auth/auth-context";
import { can } from "@/lib/auth/permissions";
import { saveCsv } from "@/lib/export/csv";
import { EXPORT_DATASETS, type ExportDataset } from "@/lib/export/datasets";

export default function ExportPage() {
  const { user } = useAuth();
  const [busyKey, setBusyKey] = useState<string | null>(null);

  if (!can(user?.role, "export.run")) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="Access restricted"
        description="Only administrators and coordinators can export data."
      />
    );
  }

  const runExport = async (dataset: ExportDataset) => {
    setBusyKey(dataset.key);
    try {
      const content = await dataset.build();
      const path = await saveCsv(dataset.fileName, content);
      if (path) {
        toast.success(`${dataset.label} exported.`);
      }
    } catch {
      toast.error(`Could not export ${dataset.label.toLowerCase()}.`);
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Data Export"
        description="Generate CSV files for local backups and spreadsheets. Data stays offline."
      />

      <div className="grid gap-3 sm:grid-cols-2">
        {EXPORT_DATASETS.map((dataset) => (
          <Card key={dataset.key}>
            <CardContent className="flex flex-col gap-3 p-4">
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <FileSpreadsheet className="size-4.5" />
                </span>
                <div>
                  <p className="font-medium">{dataset.label}</p>
                  <p className="text-xs text-muted-foreground">
                    {dataset.description}
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                className="w-full"
                disabled={busyKey !== null}
                onClick={() => runExport(dataset)}
              >
                {busyKey === dataset.key ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Download className="size-4" />
                )}
                Export CSV
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <p className="mt-6 text-xs text-muted-foreground">
        Google Sheets synchronisation is planned for a future release. The export
        layer is structured so it can be added without changing these datasets.
      </p>
    </div>
  );
}
