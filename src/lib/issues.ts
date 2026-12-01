import { areaAncestors, areaPath } from "./areas";
import { isDate } from "./dates";
import type { Area, Database, HistoryEntry, HistoryFields, Issue, Severity, Status } from "./types";

export const STATUS_LABELS: Record<Status, string> = {
  open: "未着手",
  "in-progress": "是正中",
  review: "是正済み・確認待ち",
  verified: "確認OK",
  hold: "保留",
};

const transitions: Record<Status, Status[]> = {
  open: ["in-progress", "hold"],
  "in-progress": ["review", "hold"],
  review: ["verified", "in-progress"],
  verified: [],
  hold: ["open", "in-progress"],
};

export function canTransition(from: Status, to: Status): boolean {
  return Object.hasOwn(transitions, from) && transitions[from].includes(to);
}

export function transitionOptions(status: Status): Status[] {
  return status === "review" || !Object.hasOwn(transitions, status) ? [] : [...transitions[status]];
}

export function appendHistory(
  issue: Issue,
  fields: HistoryFields & Pick<HistoryEntry, "kind" | "status" | "result">,
): Issue {
  const author = fields.author.trim();
  const note = fields.note.trim();
  if (!author) throw new Error("記入者を入力してください。");
  if (!isDate(fields.date) || fields.date < issue.foundDate) {
    throw new Error("発見日以降の日付を入力してください。");
  }
  if (!note && fields.kind === "comment") throw new Error("コメントを入力してください。");
  if (!note && fields.result === "returned") throw new Error("差し戻し理由を入力してください。");
  const existingIds = new Set(issue.history.map((entry) => entry.id));
  let id = "";
  do {
    id = "hist-" + crypto.randomUUID();
  } while (existingIds.has(id) || id.length > 100);
  return {
    ...issue,
    status: fields.status ?? issue.status,
    history: [...issue.history, { ...fields, id, author, note }],
  };
}

export function transitionIssue(issue: Issue, to: Status, fields: HistoryFields): Issue {
  if (!canTransition(issue.status, to)) throw new Error("この状態には変更できません。");
  if (to === "verified") throw new Error("再確認の結果を登録してください。");
  if (issue.status === "review") {
    if (!fields.note.trim()) throw new Error("差し戻し理由を入力してください。");
    return appendHistory(issue, { ...fields, kind: "inspection", status: to, result: "returned" });
  }
  return appendHistory(issue, { ...fields, kind: "transition", status: to });
}

export function isOverdue(issue: Pick<Issue, "dueDate" | "status">, today: string): boolean {
  return Boolean(today) && issue.status !== "verified" && issue.dueDate < today;
}

export function issueNumber(number: number): string {
  return String(number).padStart(3, "0");
}

type IssueFields = Pick<
  Issue,
  | "projectId"
  | "areaId"
  | "title"
  | "description"
  | "category"
  | "severity"
  | "foundDate"
  | "reporter"
  | "assignee"
  | "dueDate"
>;

export function createIssue(
  database: Database,
  fields: IssueFields,
): { database: Database; issue: Issue } {
  const area = database.areas.find((item) => item.id === fields.areaId);
  if (!area || area.projectId !== fields.projectId) {
    throw new Error("この案件の場所を選択してください。");
  }
  if (!database.projects.some((project) => project.id === fields.projectId)) {
    throw new Error("案件が見つかりません。");
  }
  const title = fields.title.trim();
  const description = fields.description.trim();
  const category = fields.category.trim();
  const reporter = fields.reporter.trim();
  const assignee = fields.assignee.trim();
  if (!title || !description || !category || !reporter || !assignee) {
    throw new Error("件名・詳細・分類・発見者・担当を入力してください。");
  }
  if (!isDate(fields.foundDate) || !isDate(fields.dueDate) || fields.dueDate < fields.foundDate) {
    throw new Error("期限に発見日以降の日付を指定してください。");
  }
  if (!["A", "B", "C"].includes(fields.severity)) throw new Error("重大度を選択してください。");
  const number =
    database.issues.reduce(
      (max, issue) => (issue.projectId === fields.projectId ? Math.max(max, issue.number) : max),
      0,
    ) + 1;
  if (!Number.isSafeInteger(number)) throw new Error("この案件の指摘番号が上限に達しました。");
  const issue: Issue = {
    ...fields,
    id: crypto.randomUUID(),
    number,
    status: "open",
    title,
    description,
    category,
    reporter,
    assignee,
    history: [],
    photos: {},
  };
  return { database: { ...database, issues: [...database.issues, issue] }, issue };
}

export interface IssueFilters {
  projectId?: string;
  areaId?: string;
  severity?: Severity;
  status?: Status;
  assignee?: string;
  overdue?: boolean;
  query?: string;
}

function normalizeSearch(value: string): string {
  return value.normalize("NFKC").trim().toLowerCase();
}

export function filterIssues(
  issues: Issue[],
  filters: IssueFilters,
  today: string,
  areas: Area[] = [],
): Issue[] {
  const query = normalizeSearch(filters.query ?? "");
  return issues.filter(
    (issue) =>
      (!filters.projectId || issue.projectId === filters.projectId) &&
      (!filters.areaId ||
        issue.areaId === filters.areaId ||
        areaAncestors(areas, issue.areaId).some((area) => area.id === filters.areaId)) &&
      (!filters.severity || issue.severity === filters.severity) &&
      (!filters.status || issue.status === filters.status) &&
      (!filters.assignee || issue.assignee === filters.assignee) &&
      (!filters.overdue || isOverdue(issue, today)) &&
      (!query ||
        [
          issue.title,
          issue.description,
          issue.category,
          issue.assignee,
          issue.reporter,
          issueNumber(issue.number),
          areaPath(areas, issue.areaId),
        ].some((value) => normalizeSearch(value).includes(query))),
  );
}

export function replaceIssue(database: Database, issue: Issue): Database {
  return {
    ...database,
    issues: database.issues.map((item) => (item.id === issue.id ? issue : item)),
  };
}
