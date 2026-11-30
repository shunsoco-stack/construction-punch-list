"use client";

import { useSearchParams } from "next/navigation";
import { Missing } from "./feedback";
import { IssueEditor } from "./issues/issue-editor";
import { IssuesScreen } from "./issues/issue-list";
import { IssueScreen } from "./issues/issue-screen";
import { PrintScreen } from "./print-screen";
import { ProjectScreen } from "./projects/project-screens";

export function StaticNotebookScreen() {
  const params = useSearchParams();
  const id = params.get("id");
  if (!id) return <Missing label="対象" />;

  switch (params.get("screen")) {
    case "project":
      return <ProjectScreen key={id} projectId={id} />;
    case "issues":
      return <IssuesScreen key={id} projectId={id} />;
    case "new":
      return <IssueEditor key={id} projectId={id} />;
    case "issue":
      return <IssueScreen key={id} issueId={id} />;
    case "print":
      return <PrintScreen key={id} projectId={id} />;
    default:
      return <Missing label="対象" />;
  }
}
