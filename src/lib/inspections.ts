import { appendHistory, canTransition } from "./issues";
import type { HistoryFields, InspectionResult, Issue, Status } from "./types";

export function recordInspection(
  issue: Issue,
  fields: HistoryFields & { result: InspectionResult },
): Issue {
  if (fields.result !== "ok" && fields.result !== "returned") {
    throw new Error("確認結果を選択してください。");
  }
  const status: Status = fields.result === "ok" ? "verified" : "in-progress";
  if (issue.status !== "review" || !canTransition(issue.status, status)) {
    throw new Error("確認待ちの指摘を選択してください。");
  }
  return appendHistory(issue, { ...fields, kind: "inspection", status });
}
