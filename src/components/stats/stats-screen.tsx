"use client";

import Link from "@/components/notebook-link";
import { Loading } from "@/components/feedback";
import { useNotebook } from "@/components/notebook-provider";
import { issuesHref } from "@/lib/routes";
import { SEVERITY_DETAILS } from "@/lib/severity";
import { summarizeIssues } from "@/lib/stats";
import type { Severity } from "@/lib/types";
import styles from "./stats.module.css";

const severities: Severity[] = ["A", "B", "C"];

function BreakdownBar({
  count,
  total,
  severity,
}: {
  count: number;
  total: number;
  severity?: Severity;
}) {
  const percentage = total ? (count / total) * 100 : 0;

  return (
    <div className={styles.bar} aria-hidden="true">
      <span
        className={severity ? styles["bar" + severity] : undefined}
        style={{ width: percentage + "%" }}
      />
    </div>
  );
}

export function StatsScreen() {
  const { database, today } = useNotebook();
  if (!database) return <Loading />;

  const stats = summarizeIssues(database.issues, today);
  const assignees = Object.entries(stats.byAssignee).sort(
    ([firstName, firstCount], [secondName, secondCount]) =>
      secondCount - firstCount || firstName.localeCompare(secondName, "ja"),
  );

  return (
    <div className="stack">
      <header className="page-heading">
        <div>
          <h1>集計</h1>
          <p className="muted">案件を横断して、未完了の指摘を確認できます。</p>
        </div>
      </header>
      <dl className="metric-grid" aria-label="全案件の指摘件数">
        <div className="metric">
          <dt>未完了</dt>
          <dd>
            {stats.remaining}
            <span> 件</span>
          </dd>
        </div>
        <div className="metric">
          <dt>重大度Aの残り</dt>
          <dd>
            {stats.critical}
            <span> 件</span>
          </dd>
        </div>
        <div className="metric">
          <dt>期限超過</dt>
          <dd>
            {stats.overdue}
            <span> 件</span>
          </dd>
        </div>
        <div className="metric">
          <dt>確認待ち</dt>
          <dd>
            {stats.review}
            <span> 件</span>
          </dd>
        </div>
      </dl>
      <section className="panel stack" aria-labelledby="project-stats-title">
        <h2 id="project-stats-title">案件別の残件数</h2>
        {database.projects.length === 0 ? (
          <p className="empty">登録された案件はありません。</p>
        ) : (
          <div className="table-scroll" tabIndex={0} role="region" aria-label="案件別の残件数表">
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">工事名</th>
                  <th scope="col">未完了</th>
                  <th scope="col">重大度A</th>
                  <th scope="col">期限超過</th>
                  <th scope="col">確認待ち</th>
                </tr>
              </thead>
              <tbody>
                {database.projects.map((project) => {
                  const values = summarizeIssues(
                    database.issues.filter((issue) => issue.projectId === project.id),
                    today,
                  );
                  return (
                    <tr key={project.id}>
                      <th scope="row">
                        <Link href={issuesHref(project.id)}>{project.name}</Link>
                      </th>
                      <td>{values.remaining}</td>
                      <td>{values.critical}</td>
                      <td>{values.overdue}</td>
                      <td>{values.review}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <div className={styles.breakdowns}>
        <section className="panel stack" aria-labelledby="severity-stats-title">
          <h2 id="severity-stats-title">重大度別</h2>
          <ul className={styles.breakdownList}>
            {severities.map((severity) => (
              <li className={styles.breakdownItem} key={severity}>
                <p>
                  <span className={"badge badge-" + severity}>{severity}</span>
                  <span className={styles.barName}>{SEVERITY_DETAILS[severity]}</span>
                  <strong>{stats.bySeverity[severity]} 件</strong>
                </p>
                <BreakdownBar
                  count={stats.bySeverity[severity]}
                  total={stats.remaining}
                  severity={severity}
                />
              </li>
            ))}
          </ul>
        </section>
        <section className="panel stack" aria-labelledby="assignee-stats-title">
          <h2 id="assignee-stats-title">担当別</h2>
          {assignees.length === 0 ? (
            <p className="empty">未完了の指摘はありません。</p>
          ) : (
            <ul className={styles.breakdownList}>
              {assignees.map(([assignee, count]) => (
                <li className={styles.breakdownItem} key={assignee}>
                  <p>
                    <span className={styles.barName}>{assignee}</span>
                    <strong>{count} 件</strong>
                  </p>
                  <BreakdownBar count={count} total={stats.remaining} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
