"use client";

import Link from "@/components/notebook-link";
import { useRef } from "react";
import { areaPath } from "@/lib/areas";
import { isOverdue, issueNumber, STATUS_LABELS } from "@/lib/issues";
import { issuesHref } from "@/lib/routes";
import { SEVERITY_DETAILS } from "@/lib/severity";
import { Loading, Missing } from "../feedback";
import { useNotebook } from "../notebook-provider";
import { IssueActions } from "./issue-actions";
import { IssueCategory } from "./issue-category";
import { IssueHistory } from "./issue-history";
import { IssuePhotos } from "./issue-photos";

export function IssueScreen({ issueId }: { issueId: string }) {
  const { database, today } = useNotebook();
  const status = useRef<HTMLSpanElement>(null);
  if (!database) return <Loading />;
  const issue = database.issues.find((item) => item.id === issueId);
  const project = database.projects.find((item) => item.id === issue?.projectId);
  if (!issue || !project) return <Missing label="指摘" />;
  return (
    <div className="stack">
      <Link className="back-link" href={issuesHref(project.id)}>
        ‹ {project.name}の指摘一覧
      </Link>
      <header className="page-heading">
        <div>
          <p className="eyebrow">指摘 #{issueNumber(issue.number)}</p>
          <h1>{issue.title}</h1>
          <p className="muted">{areaPath(database.areas, issue.areaId)}</p>
        </div>
        <div className="actions">
          <span className={`badge badge-${issue.severity}`}>
            {issue.severity} · {SEVERITY_DETAILS[issue.severity]}
          </span>
          <span className="badge badge-neutral" ref={status} tabIndex={-1} aria-live="polite">
            <span className="visually-hidden">状態</span>
            {STATUS_LABELS[issue.status]}
          </span>
        </div>
      </header>
      <div className="detail-columns">
        <div className="stack">
          <section className="panel stack">
            <h2>指摘内容</h2>
            <p className="multiline">{issue.description}</p>
            <dl className="field-grid issue-facts">
              <IssueCategory key={issue.id} issue={issue} />
              <div>
                <dt>是正担当</dt>
                <dd>{issue.assignee}</dd>
              </div>
              <div>
                <dt>発見日</dt>
                <dd>{issue.foundDate}</dd>
              </div>
              <div>
                <dt>発見者</dt>
                <dd>{issue.reporter}</dd>
              </div>
              <div>
                <dt>期限</dt>
                <dd className={isOverdue(issue, today) ? "overdue" : undefined}>
                  {issue.dueDate}
                  {isOverdue(issue, today) && "（期限超過）"}
                </dd>
              </div>
            </dl>
          </section>
          <IssuePhotos issue={issue} />
          <IssueHistory entries={issue.history} />
        </div>
        <IssueActions key={issue.id} issue={issue} onStatusChange={() => status.current?.focus()} />
      </div>
    </div>
  );
}
