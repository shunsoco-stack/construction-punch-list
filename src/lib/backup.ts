import { areaAncestors } from "./areas";
import { isDate } from "./dates";
import { STATUS_LABELS } from "./issues";
import { isPhoto } from "./photos";
import type { Area, Database, HistoryEntry, Issue, Project, Status } from "./types";

function isRecord(input: unknown): input is Record<string, unknown> {
  return typeof input === "object" && input !== null && !Array.isArray(input);
}

function isText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isId(value: unknown): value is string {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(value);
}

function isStatus(value: unknown): value is Status {
  return typeof value === "string" && Object.hasOwn(STATUS_LABELS, value);
}

function isProject(value: unknown): value is Project {
  return (
    isRecord(value) &&
    isId(value.id) &&
    isDate(value.handoverDate) &&
    [value.name, value.site, value.client, value.kind].every(isText)
  );
}

function isArea(value: unknown): value is Area {
  return (
    isRecord(value) &&
    isId(value.id) &&
    isId(value.projectId) &&
    (value.parentId === null || isId(value.parentId)) &&
    isText(value.name)
  );
}

function isHistoryEntry(value: unknown): value is HistoryEntry {
  if (
    !isRecord(value) ||
    !isId(value.id) ||
    !isDate(value.date) ||
    !isText(value.author) ||
    typeof value.note !== "string"
  )
    return false;
  if (value.kind === "comment") {
    return isText(value.note) && value.status === undefined && value.result === undefined;
  }
  if (value.kind === "transition") {
    return isStatus(value.status) && value.status !== "verified" && value.result === undefined;
  }
  if (value.kind !== "inspection") return false;
  return (
    (value.result === "ok" && value.status === "verified") ||
    (value.result === "returned" && value.status === "in-progress" && isText(value.note))
  );
}

function isIssue(value: unknown): value is Issue {
  if (
    !isRecord(value) ||
    !isId(value.id) ||
    !isId(value.projectId) ||
    !isId(value.areaId) ||
    typeof value.number !== "number" ||
    !Number.isSafeInteger(value.number) ||
    value.number < 1 ||
    ![value.title, value.description, value.category, value.reporter, value.assignee].every(
      isText,
    ) ||
    !isDate(value.foundDate) ||
    !isDate(value.dueDate) ||
    value.dueDate < value.foundDate ||
    !isStatus(value.status) ||
    !["A", "B", "C"].some((severity) => severity === value.severity) ||
    !Array.isArray(value.history) ||
    !value.history.every(isHistoryEntry) ||
    !isRecord(value.photos)
  ) {
    return false;
  }
  const foundDate = value.foundDate;
  return (
    value.history.every((entry: HistoryEntry) => entry.date >= foundDate) &&
    unique(value.history.map((entry: HistoryEntry) => entry.id)) &&
    Object.entries(value.photos).every(
      ([stage, photo]) => (stage === "before" || stage === "after") && isPhoto(photo),
    )
  );
}

function unique(values: string[]): boolean {
  return new Set(values).size === values.length;
}

function isDatabase(value: unknown): value is Database {
  if (
    !isRecord(value) ||
    value.version !== 1 ||
    !Array.isArray(value.projects) ||
    !value.projects.every(isProject) ||
    !Array.isArray(value.areas) ||
    !value.areas.every(isArea) ||
    !Array.isArray(value.issues) ||
    !value.issues.every(isIssue)
  )
    return false;

  const { projects, areas, issues } = value as unknown as Database;
  const projectIds = new Set(projects.map((project) => project.id));
  const areaById = new Map(areas.map((area) => [area.id, area]));
  if (
    !unique(projects.map((project) => project.id)) ||
    !unique(areas.map((area) => area.id)) ||
    !unique(issues.map((issue) => issue.id)) ||
    !unique(issues.map((issue) => issue.projectId + "/" + issue.number))
  )
    return false;

  return (
    areas.every((area) => {
      if (!projectIds.has(area.projectId)) return false;
      if (area.parentId !== null && areaById.get(area.parentId)?.projectId !== area.projectId)
        return false;
      return areaAncestors(areas, area.id).at(-1)?.parentId === null;
    }) && issues.every((issue) => areaById.get(issue.areaId)?.projectId === issue.projectId)
  );
}

export class BackupValidationError extends Error {}

// 端末時計から独立して、保存内容の構造と日付の整合性を検証する。
export function parseBackup(json: string): Database {
  let data: unknown;
  try {
    data = JSON.parse(json.replace(/^\uFEFF/, ""));
  } catch {
    throw new BackupValidationError(
      "JSONを読み取れませんでした。書き出したバックアップファイルを選び直してください。",
    );
  }
  if (!isDatabase(data)) {
    throw new BackupValidationError(
      "なおしノートのバックアップ形式と一致しません。書き出したファイルを選び直してください。",
    );
  }
  return data;
}

export function serializeBackup(database: Database): string {
  return JSON.stringify(database, null, 2);
}
