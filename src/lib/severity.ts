import type { Issue, Severity } from "./types";

export const SEVERITY_LABELS: Record<Severity, string> = {
  A: "A",
  B: "B",
  C: "C",
};

export const SEVERITY_DETAILS: Record<Severity, string> = {
  A: "引き渡し前に必須",
  B: "なるべく直す",
  C: "経過観察",
};

export function isCritical(issue: Pick<Issue, "severity" | "status">): boolean {
  return issue.severity === "A" && issue.status !== "verified";
}
