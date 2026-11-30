import type { HistoryEntry, Issue, PhotoStage, Project, Status } from "./types";

type SeedHistory = Omit<HistoryEntry, "id" | "date"> & { offset: number };

type SeedIssue = Omit<
  Issue,
  "id" | "projectId" | "areaId" | "foundDate" | "dueDate" | "history" | "photos"
> & {
  area: string;
  found: number;
  due: number;
  history?: SeedHistory[];
  photos?: Partial<Record<PhotoStage, number>>;
};

export type SeedProject = Omit<Project, "handoverDate"> & {
  handoverIn: number;
  areas: [id: string, parent: string | null, name: string][];
  issues: SeedIssue[];
};

export function comment(offset: number, author: string, note: string): SeedHistory {
  return { kind: "comment", offset, author, note };
}

export function transition(
  offset: number,
  author: string,
  status: Status,
  note: string,
): SeedHistory {
  return { kind: "transition", offset, author, status, note };
}

export function inspection(
  offset: number,
  author: string,
  result: NonNullable<HistoryEntry["result"]>,
  note: string,
): SeedHistory {
  const status = result === "ok" ? "verified" : "in-progress";
  return { kind: "inspection", offset, author, result, status, note };
}
