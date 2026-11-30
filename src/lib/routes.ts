export const isStaticNotebook = process.env.NEXT_PUBLIC_CPL_STATIC_EXPORT === "1";

function notebookHref(path: string, screen: string, id: string): string {
  return isStaticNotebook ? "/open/?screen=" + screen + "&id=" + encodeURIComponent(id) : path;
}

export function projectHref(id: string): string {
  return notebookHref("/projects/" + encodeURIComponent(id), "project", id);
}

export function issuesHref(id: string): string {
  return notebookHref("/projects/" + encodeURIComponent(id) + "/issues", "issues", id);
}

export function newIssueHref(id: string): string {
  return notebookHref("/projects/" + encodeURIComponent(id) + "/issues/new", "new", id);
}

export function printHref(id: string): string {
  return notebookHref("/projects/" + encodeURIComponent(id) + "/print", "print", id);
}

export function issueHref(id: string): string {
  return notebookHref("/issues/" + encodeURIComponent(id), "issue", id);
}
