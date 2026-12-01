"use client";

import Link from "@/components/notebook-link";
import { useState } from "react";
import { areaPath } from "@/lib/areas";
import { dateLabel, daysBetween } from "@/lib/dates";
import { isOverdue, issueNumber, STATUS_LABELS } from "@/lib/issues";
import { issueHref, issuesHref, projectHref } from "@/lib/routes";
import { isCritical } from "@/lib/severity";
import { summarizeIssues } from "@/lib/stats";
import { Loading } from "./feedback";
import { Icon } from "./icons";
import { useNotebook } from "./notebook-provider";

const priorities = [
  {
    key: "overdue",
    label: "期限超過",
    icon: "alert",
    color: "red",
    empty: "期限を過ぎた未完了の指摘はありません。",
  },
  {
    key: "critical",
    label: "引き渡し前のA指摘",
    icon: "clock",
    color: "amber",
    empty: "引き渡し前に対応が必要な重大度Aの指摘はありません。",
  },
  {
    key: "review",
    label: "確認待ち",
    icon: "check",
    color: "green",
    empty: "再確認を待っている指摘はありません。",
  },
] as const;

export function HomeScreen() {
  const { database, today } = useNotebook();
  const [priority, setPriority] = useState<(typeof priorities)[number]["key"]>("overdue");
  if (!database) return <Loading />;

  const { projects, areas, issues } = database;
  const totals = summarizeIssues(issues, today);
  const selected = priorities.find((item) => item.key === priority);
  const projectNames = new Map(projects.map((project) => [project.id, project.name]));
  const rows = issues
    .filter((issue) => {
      if (priority === "overdue") return isOverdue(issue, today);
      if (priority === "critical") return isCritical(issue);
      return issue.status === "review";
    })
    .sort((first, second) => first.dueDate.localeCompare(second.dueDate));

  return (
    <div className="stack home">
      <header className="dashboard-heading">
        <div>
          <div className="dashboard-kicker">
            <Icon name="clipboard" size={17} /> 現場ダッシュボード
          </div>
          <h1>今日の手直し</h1>
          <p>引き渡しに向けて、対応が必要な指摘を確認します。</p>
        </div>
        <time dateTime={today} className="dashboard-date">
          <Icon name="clock" size={17} />
          {dateLabel(today)}
        </time>
      </header>

      <div className="metric-grid priority-grid" role="group" aria-label="対応が必要な指摘">
        {priorities.map(({ key, label, icon, color }) => (
          <button
            key={key}
            type="button"
            className={`metric priority-card priority-${color}`}
            aria-pressed={priority === key}
            onClick={() => setPriority(key)}
          >
            <span className="metric-icon">
              <Icon name={icon} size={20} />
            </span>
            <span className="metric-information">
              <span>{label}</span>
              <span className="metric-value">
                <strong>{totals[key]}</strong>
                <small>件</small>
              </span>
            </span>
            <Icon name="arrow" size={16} />
          </button>
        ))}
      </div>

      <div className="home-columns">
        <section className="panel priority-panel" aria-labelledby="priority-title">
          <div className="section-heading">
            <div>
              <h2 id="priority-title">今見るべき指摘</h2>
              <p className="muted">{selected?.label}</p>
            </div>
            <span className="badge badge-neutral">{rows.length} 件</span>
          </div>
          {rows.length ? (
            <ul className="priority-list">
              {rows.map((issue) => (
                <li key={issue.id}>
                  <Link href={issueHref(issue.id)} className="priority-row">
                    <span className={`badge badge-${issue.severity}`}>{issue.severity}</span>
                    <span className="priority-row-body">
                      <small>
                        {projectNames.get(issue.projectId)} · #{issueNumber(issue.number)}
                      </small>
                      <strong>{issue.title}</strong>
                      <small>{areaPath(areas, issue.areaId)}</small>
                    </span>
                    <span className="priority-row-due">
                      <small>{STATUS_LABELS[issue.status]}</small>
                      <time
                        className={isOverdue(issue, today) ? "overdue" : undefined}
                        dateTime={issue.dueDate}
                      >
                        {issue.dueDate}
                      </time>
                    </span>
                    <Icon name="arrow" size={16} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty" role="status">
              {selected?.empty}
            </p>
          )}
        </section>

        <section className="panel handover-panel" aria-labelledby="handover-title">
          <div className="section-heading">
            <h2 id="handover-title">案件の引き渡し</h2>
            <Icon name="projects" />
          </div>
          <ul className="handover-list">
            {[...projects]
              .sort((first, second) => first.handoverDate.localeCompare(second.handoverDate))
              .map((project) => {
                const projectIssues = issues.filter((issue) => issue.projectId === project.id);
                const summary = summarizeIssues(projectIssues, today);
                const days = daysBetween(today, project.handoverDate);
                const progress = summary.total
                  ? ((summary.total - summary.remaining) / summary.total) * 100
                  : 0;
                return (
                  <li key={project.id} className="handover-item">
                    <div className="handover-top">
                      <span className="badge badge-neutral">{project.kind}</span>
                      <span className={days < 0 ? "overdue" : "muted"}>
                        {days === 0 ? "引き渡し当日" : days < 0 ? "予定日経過" : `あと ${days} 日`}
                      </span>
                    </div>
                    <Link href={projectHref(project.id)} className="handover-name">
                      {project.name}
                      <Icon name="arrow" size={15} />
                    </Link>
                    <time className="muted" dateTime={project.handoverDate}>
                      {project.handoverDate}
                    </time>
                    <div className="progress-track" aria-hidden="true">
                      <span style={{ width: progress + "%" }} />
                    </div>
                    <div className="handover-count">
                      <Link href={issuesHref(project.id)}>残り {summary.remaining} 件</Link>
                      {summary.critical > 0 && (
                        <span className="overdue">うち A {summary.critical} 件</span>
                      )}
                    </div>
                  </li>
                );
              })}
          </ul>
          {projects.length === 0 && <p className="empty">案件はまだありません。</p>}
          <Link href="/projects" className="button button-secondary panel-action">
            案件一覧へ <Icon name="arrow" size={16} />
          </Link>
        </section>
      </div>

      <section className="panel severity-legend" aria-label="重大度の定義">
        <h2>重大度の目安</h2>
        <span>
          <span className="badge badge-A">A</span> 引き渡し前に必須
        </span>
        <span>
          <span className="badge badge-B">B</span> なるべく直す
        </span>
        <span>
          <span className="badge badge-C">C</span> 経過観察
        </span>
      </section>
    </div>
  );
}
