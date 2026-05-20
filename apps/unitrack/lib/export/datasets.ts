// CSV dataset builders. Each returns a ready-to-save CSV string.
//
// The Google Sheets sync from PRD 2.8 is deferred; when added it can consume
// the same { headers, rows } shape produced here, so it is a purely additive
// change rather than a rewrite.

import { listSemesterOptions } from "@/lib/db/academic";
import { listMeetings } from "@/lib/db/meetings";
import { listModules } from "@/lib/db/modules";
import { listReports } from "@/lib/db/reports";
import { moduleDelay, severityLabel } from "@/lib/domain/delay";
import { weightedProgress } from "@/lib/domain/progress";
import { toCsv } from "./csv";

export interface ExportDataset {
  key: string;
  label: string;
  description: string;
  fileName: string;
  build: () => Promise<string>;
}

async function buildModulesCsv(onlyDelayed: boolean): Promise<string> {
  const [modules, semesters] = await Promise.all([
    listModules(),
    listSemesterOptions(),
  ]);
  const semesterLabel = new Map(semesters.map((s) => [s.id, s.label]));
  const rows = modules
    .map((module) => {
      const progress = weightedProgress(
        module.coursProgress,
        module.tdProgress,
        module.tpProgress,
      );
      const delay = moduleDelay(module);
      return { module, progress, delay };
    })
    .filter((entry) => !onlyDelayed || entry.delay.severity !== "none")
    .map(({ module, progress, delay }) => [
      module.code,
      module.name,
      module.teacherName ?? "",
      semesterLabel.get(module.semesterId) ?? "",
      module.plannedCompletionDate ?? "",
      module.coursProgress,
      module.tdProgress,
      module.tpProgress,
      progress.toFixed(1),
      delay.delayDays,
      severityLabel(delay.severity),
    ]);
  return toCsv(
    [
      "Code",
      "Name",
      "Teacher",
      "Semester",
      "Planned completion",
      "Cours %",
      "TD %",
      "TP %",
      "Weighted progress %",
      "Delay (days)",
      "Severity",
    ],
    rows,
  );
}

async function buildMeetingsCsv(): Promise<string> {
  const meetings = await listMeetings();
  return toCsv(
    ["Title", "Start", "End", "Location", "Description"],
    meetings.map((meeting) => [
      meeting.title,
      meeting.startDate,
      meeting.endDate,
      meeting.location ?? "",
      meeting.description ?? "",
    ]),
  );
}

async function buildReportsCsv(): Promise<string> {
  const reports = await listReports();
  return toCsv(
    ["Title", "Meeting date", "Location", "Status", "Created"],
    reports.map((report) => [
      report.title,
      report.meetingDate ?? "",
      report.location ?? "",
      report.status,
      report.createdAt,
    ]),
  );
}

export const EXPORT_DATASETS: ExportDataset[] = [
  {
    key: "modules",
    label: "Modules",
    description: "Every module with weighted progress and delay status.",
    fileName: "unitrack-modules.csv",
    build: () => buildModulesCsv(false),
  },
  {
    key: "delays",
    label: "Delayed modules",
    description: "Only modules currently past their planned completion date.",
    fileName: "unitrack-delays.csv",
    build: () => buildModulesCsv(true),
  },
  {
    key: "meetings",
    label: "Meetings",
    description: "All scheduled meetings with times and locations.",
    fileName: "unitrack-meetings.csv",
    build: buildMeetingsCsv,
  },
  {
    key: "reports",
    label: "Meeting reports",
    description: "Summary of every archived meeting report.",
    fileName: "unitrack-reports.csv",
    build: buildReportsCsv,
  },
];
