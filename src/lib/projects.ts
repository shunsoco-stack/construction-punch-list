import { isDate } from "./dates";
import type { Database, Project } from "./types";

export function upsertProject(
  database: Database,
  fields: Omit<Project, "id">,
  id?: string,
): Database {
  const project = {
    id: id ?? crypto.randomUUID(),
    name: fields.name.trim(),
    site: fields.site.trim(),
    client: fields.client.trim(),
    kind: fields.kind.trim(),
    handoverDate: fields.handoverDate,
  };
  if (!project.name || !project.site || !project.client || !project.kind) {
    throw new Error("工事名・現場・施主・種別を入力してください。");
  }
  if (!isDate(project.handoverDate)) throw new Error("引き渡し予定日を入力してください。");
  if (id && !database.projects.some((item) => item.id === id)) {
    throw new Error("案件が見つかりません。");
  }
  const projects = id
    ? database.projects.map((item) => (item.id === id ? project : item))
    : [...database.projects, project];
  return { ...database, projects };
}
