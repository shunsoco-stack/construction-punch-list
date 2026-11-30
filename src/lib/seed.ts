import { addDays, todayInJapan } from "./dates";
import { mizumori } from "./seed-mizumori";
import { naginiwa } from "./seed-naginiwa";
import type { Database, Issue } from "./types";

export function createSeed(now: Date): Database {
  const today = todayInJapan(now);
  const database: Database = { version: 1, projects: [], areas: [], issues: [] };

  for (const { areas, handoverIn, issues, ...project } of [naginiwa, mizumori]) {
    database.projects.push({ ...project, handoverDate: addDays(today, handoverIn) });

    for (const [id, parent, name] of areas) {
      database.areas.push({
        id: `${project.id}-${id}`,
        parentId: parent === null ? null : `${project.id}-${parent}`,
        projectId: project.id,
        name,
      });
    }

    for (const { area, due, found, history = [], photos = {}, ...issue } of issues) {
      const id = `${project.id}-${String(issue.number).padStart(2, "0")}`;
      const photosForIssue: Issue["photos"] = {};
      if (photos.before !== undefined) {
        photosForIssue.before = { kind: "sample", variant: photos.before };
      }
      if (photos.after !== undefined) {
        photosForIssue.after = { kind: "sample", variant: photos.after };
      }

      database.issues.push({
        ...issue,
        id,
        projectId: project.id,
        areaId: `${project.id}-${area}`,
        foundDate: addDays(today, found),
        dueDate: addDays(today, due),
        history: history.map(({ offset, ...entry }, position) => ({
          ...entry,
          id: `${id}-h${position + 1}`,
          date: addDays(today, offset),
        })),
        photos: photosForIssue,
      });
    }
  }

  return database;
}
