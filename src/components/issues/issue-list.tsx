"use client";

import Link from "@/components/notebook-link";
import { useState } from "react";
import { Loading, Missing } from "@/components/feedback";
import { useNotebook } from "@/components/notebook-provider";
import { areaPath } from "@/lib/areas";
import { filterIssues, isOverdue, issueNumber, STATUS_LABELS } from "@/lib/issues";
import { issueHref, issuesHref, newIssueHref, printHref, projectHref } from "@/lib/routes";
import { SEVERITY_DETAILS } from "@/lib/severity";
import type { Issue, Project, Severity, Status } from "@/lib/types";
import styles from "./issues.module.css";

const severities: Severity[] = ["A", "B", "C"];

export function SeverityGuide() {
  return (
    <ul className={styles.severityGuide} aria-label="重大度の基準">
      {severities.map((severity) => (
        <li key={severity}>
          <span className={"badge badge-" + severity}>{severity}</span>
          <span>{SEVERITY_DETAILS[severity]}</span>
        </li>
      ))}
    </ul>
  );
}

export function IssueList({
  issues,
  emptyText = "該当する指摘はありません。",
}: {
  issues: Issue[];
  emptyText?: string;
}) {
  const { database, today } = useNotebook();
  if (!database) return <Loading />;
  if (issues.length === 0) return <p className="empty">{emptyText}</p>;

  const projectNames = new Map(database.projects.map(({ id, name }) => [id, name]));

  return (
    <ul className={styles.issueList}>
      {issues.map((issue) => {
        const overdue = isOverdue(issue, today);

        return (
          <li className={styles.issueItem} key={issue.id}>
            <Link className={styles.issueLink} href={issueHref(issue.id)}>
              <div className={styles.issueSummary}>
                <p className={styles.issueNumber}>
                  <span
                    className={"badge badge-" + issue.severity}
                    aria-label={"重大度" + issue.severity}
                  >
                    {issue.severity}
                  </span>
                  <span>{issueNumber(issue.number)}</span>
                  <span>{issue.category}</span>
                </p>
                <strong className={styles.issueTitle}>{issue.title}</strong>
                <p className={styles.issuePlace}>
                  {projectNames.get(issue.projectId)}
                  <span aria-hidden="true"> / </span>
                  {areaPath(database.areas, issue.areaId)}
                </p>
              </div>
              <div className={styles.issueMeta}>
                <span className={"badge " + styles[issue.status]}>
                  {STATUS_LABELS[issue.status]}
                </span>
                <span>担当 {issue.assignee}</span>
                <span className={overdue ? styles.overdue : undefined}>
                  {overdue ? "期限超過 " : "期限 "}
                  <time dateTime={issue.dueDate}>{issue.dueDate}</time>
                </span>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

type Filters = {
  query: string;
  areaId: string;
  severity: Severity | "";
  status: Status | "";
  assignee: string;
  overdue: boolean;
};

const emptyFilters: Filters = {
  query: "",
  areaId: "",
  severity: "",
  status: "",
  assignee: "",
  overdue: false,
};

function ProjectIssueList({ project }: { project: Project }) {
  const { database, today } = useNotebook();
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [projectChoice, setSelectedProject] = useState(project.id);
  if (!database) return <Loading />;

  const areas = database.areas.filter((area) => area.projectId === project.id);
  const projectIssues = database.issues.filter((issue) => issue.projectId === project.id);
  const selectedProject = database.projects.some(({ id }) => id === projectChoice)
    ? projectChoice
    : project.id;
  const assignees = [...new Set(projectIssues.map(({ assignee }) => assignee))].sort(
    (first, second) => first.localeCompare(second, "ja"),
  );
  const result = filterIssues(
    projectIssues,
    {
      projectId: project.id,
      query: filters.query,
      areaId: filters.areaId || undefined,
      severity: filters.severity || undefined,
      status: filters.status || undefined,
      assignee: filters.assignee || undefined,
      overdue: filters.overdue || undefined,
    },
    today,
    areas,
  );

  function updateFilter<Key extends keyof Filters>(name: Key, value: Filters[Key]) {
    setFilters((previous) => ({ ...previous, [name]: value }));
  }

  function clearFilters() {
    setFilters(emptyFilters);
    setSelectedProject(project.id);
  }

  return (
    <div className="stack">
      <nav className={styles.breadcrumb} aria-label="現在の位置">
        <Link href={projectHref(project.id)}>{project.name}</Link>
      </nav>
      <header className="page-heading">
        <div>
          <h1>指摘一覧</h1>
          <p className="muted">{project.name}</p>
        </div>
        <div className="actions">
          <Link className="button button-secondary" href={printHref(project.id)}>
            提出用一覧
          </Link>
          <Link className="button" href={newIssueHref(project.id)}>
            指摘を登録
          </Link>
        </div>
      </header>
      <section className="panel stack" aria-labelledby="filter-title">
        <div className={styles.filterHeader}>
          <h2 id="filter-title">絞り込み</h2>
          <button className="button button-secondary" type="button" onClick={clearFilters}>
            絞り込みを解除
          </button>
        </div>
        <label className="field">
          キーワード
          <input
            type="search"
            value={filters.query}
            onChange={(event) => updateFilter("query", event.target.value)}
            placeholder="例：洗面室、建具、001"
          />
        </label>
        <div className={styles.filterGrid}>
          <label className="field">
            案件
            <select
              value={selectedProject}
              onChange={(event) => setSelectedProject(event.target.value)}
            >
              {database.projects.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            場所
            <select
              value={filters.areaId}
              onChange={(event) => updateFilter("areaId", event.target.value)}
            >
              <option value="">すべての場所</option>
              {areas.map((area) => (
                <option key={area.id} value={area.id}>
                  {areaPath(areas, area.id)}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            重大度
            <select
              value={filters.severity}
              onChange={(event) =>
                updateFilter("severity", event.target.value as Filters["severity"])
              }
            >
              <option value="">すべての重大度</option>
              {severities.map((severity) => (
                <option key={severity} value={severity}>
                  {severity}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            状態
            <select
              value={filters.status}
              onChange={(event) => updateFilter("status", event.target.value as Filters["status"])}
            >
              <option value="">すべての状態</option>
              {Object.entries(STATUS_LABELS).map(([status, label]) => (
                <option key={status} value={status}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            担当
            <select
              value={filters.assignee}
              onChange={(event) => updateFilter("assignee", event.target.value)}
            >
              <option value="">すべての担当</option>
              {assignees.map((assignee) => (
                <option key={assignee} value={assignee}>
                  {assignee}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.overdueFilter}>
            <input
              type="checkbox"
              checked={filters.overdue}
              onChange={(event) => updateFilter("overdue", event.target.checked)}
            />
            期限超過のみ
          </label>
        </div>
        {selectedProject !== project.id && (
          <div className="actions">
            <Link className="button" href={issuesHref(selectedProject)}>
              選んだ案件に切り替える
            </Link>
          </div>
        )}
        <SeverityGuide />
      </section>
      <section className="stack" aria-labelledby="issue-result-title">
        <h2 className={styles.resultHeading} id="issue-result-title" aria-live="polite">
          {result.length} 件 <span className="muted">/ 全 {projectIssues.length} 件</span>
        </h2>
        {projectIssues.length === 0 ? (
          <div className="panel stack">
            <p>この案件には指摘がまだありません。場所を選んで指摘を登録できます。</p>
            <Link className="button button-secondary" href={newIssueHref(project.id)}>
              最初の指摘を登録する
            </Link>
          </div>
        ) : (
          <IssueList
            issues={result}
            emptyText="条件に合う指摘はありません。キーワードや絞り込み条件を見直してください。"
          />
        )}
      </section>
    </div>
  );
}

export function IssuesScreen({ projectId }: { projectId: string }) {
  const { database } = useNotebook();
  if (!database) return <Loading />;

  const project = database.projects.find((item) => item.id === projectId);
  if (!project) return <Missing label="案件" />;

  return <ProjectIssueList key={project.id} project={project} />;
}
