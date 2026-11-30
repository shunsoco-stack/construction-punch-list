import { areaPath } from "./areas";
import { issueNumber, STATUS_LABELS } from "./issues";
import type { Area, Issue, Project, Severity } from "./types";

export interface PrintRow {
  number: string;
  location: string;
  title: string;
  description: string;
  category: string;
  severity: Severity;
  status: string;
  assignee: string;
  dueDate: string;
  foundDate: string;
}

export const printColumns: { field: keyof PrintRow; label: string }[] = [
  { field: "number", label: "指摘番号" },
  { field: "location", label: "場所" },
  { field: "title", label: "件名" },
  { field: "description", label: "詳細" },
  { field: "category", label: "分類" },
  { field: "severity", label: "重大度" },
  { field: "status", label: "状態" },
  { field: "assignee", label: "是正担当" },
  { field: "dueDate", label: "期限" },
  { field: "foundDate", label: "発見日" },
];

export function buildPrintRows(project: Project, areas: Area[], issues: Issue[]): PrintRow[] {
  return issues
    .filter((issue) => issue.projectId === project.id)
    .sort((first, second) => first.number - second.number)
    .map((issue) => ({
      number: issueNumber(issue.number),
      location: areaPath(areas, issue.areaId),
      title: issue.title,
      description: issue.description,
      category: issue.category,
      severity: issue.severity,
      status: STATUS_LABELS[issue.status],
      assignee: issue.assignee,
      dueDate: issue.dueDate,
      foundDate: issue.foundDate,
    }));
}
