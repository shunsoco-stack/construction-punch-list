export type Severity = "A" | "B" | "C";

export type Status = "open" | "in-progress" | "review" | "verified" | "hold";

export type PhotoStage = "before" | "after";

export type Photo = { kind: "sample"; variant: number } | { kind: "local"; dataUrl: string };

export type InspectionResult = "ok" | "returned";

export interface Project {
  id: string;
  name: string;
  site: string;
  client: string;
  kind: string;
  handoverDate: string;
}

export interface Area {
  id: string;
  projectId: string;
  parentId: string | null;
  name: string;
}

export interface HistoryFields {
  date: string;
  author: string;
  note: string;
}

export interface HistoryEntry extends HistoryFields {
  id: string;
  kind: "comment" | "transition" | "inspection";
  status?: Status;
  result?: InspectionResult;
}

export interface Issue {
  id: string;
  projectId: string;
  areaId: string;
  number: number;
  title: string;
  description: string;
  category: string;
  severity: Severity;
  foundDate: string;
  reporter: string;
  assignee: string;
  dueDate: string;
  status: Status;
  history: HistoryEntry[];
  photos: Partial<Record<PhotoStage, Photo>>;
}

export interface Database {
  version: 1;
  projects: Project[];
  areas: Area[];
  issues: Issue[];
}
