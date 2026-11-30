import { areaAncestors } from "./areas";
import { isOverdue } from "./issues";
import { isCritical } from "./severity";
import type { Area, Issue, Severity } from "./types";

export function remainingByArea(issues: Issue[], areas: Area[]): Record<string, number> {
  const counts: Record<string, number> = Object.fromEntries(areas.map((area) => [area.id, 0]));
  for (const issue of issues) {
    if (issue.status === "verified") continue;
    for (const area of areaAncestors(areas, issue.areaId)) counts[area.id]++;
  }
  return counts;
}

export function summarizeIssues(issues: Issue[], today: string) {
  const remaining = issues.filter((issue) => issue.status !== "verified");
  const bySeverity: Record<Severity, number> = { A: 0, B: 0, C: 0 };
  const assignees = new Map<string, number>();
  for (const issue of remaining) {
    bySeverity[issue.severity]++;
    assignees.set(issue.assignee, (assignees.get(issue.assignee) ?? 0) + 1);
  }
  return {
    total: issues.length,
    remaining: remaining.length,
    overdue: remaining.filter((issue) => isOverdue(issue, today)).length,
    review: remaining.filter((issue) => issue.status === "review").length,
    critical: remaining.filter(isCritical).length,
    bySeverity,
    byAssignee: Object.fromEntries(assignees),
  };
}
