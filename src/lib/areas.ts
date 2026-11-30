import type { Area, Database } from "./types";

export function areaAncestors(areas: Area[], areaId: string): Area[] {
  const ancestors: Area[] = [];
  const visited = new Set<string>();
  let current = areas.find((area) => area.id === areaId);
  while (current && !visited.has(current.id)) {
    ancestors.push(current);
    visited.add(current.id);
    const parentId = current.parentId;
    current = parentId === null ? undefined : areas.find((area) => area.id === parentId);
  }
  return ancestors;
}

export function areaPath(areas: Area[], areaId: string): string {
  return areaAncestors(areas, areaId)
    .reverse()
    .map((area) => area.name)
    .join(" / ");
}

export function upsertArea(
  database: Database,
  fields: Pick<Area, "projectId" | "name" | "parentId">,
  id?: string,
): Database {
  const name = fields.name.trim();
  const { projectId, parentId } = fields;
  if (!name) throw new Error("場所の名前を入力してください。");
  if (!database.projects.some((project) => project.id === projectId)) {
    throw new Error("案件が見つかりません。");
  }
  const projectAreas = database.areas.filter((area) => area.projectId === projectId);
  if (id && !projectAreas.some((area) => area.id === id)) throw new Error("場所が見つかりません。");
  if (parentId !== null) {
    const ancestors = areaAncestors(projectAreas, parentId);
    if (!ancestors.length || ancestors.some((area) => area.id === id)) {
      throw new Error("上位の場所を選び直してください。");
    }
  }
  if (
    projectAreas.some((area) => area.id !== id && area.parentId === parentId && area.name === name)
  ) {
    throw new Error("同じ階層にこの名前の場所があります。");
  }
  const area = { id: id ?? crypto.randomUUID(), projectId, parentId, name };
  const areas = id
    ? database.areas.map((item) => (item.id === id ? area : item))
    : [...database.areas, area];
  return { ...database, areas };
}
