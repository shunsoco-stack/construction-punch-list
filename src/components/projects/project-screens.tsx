"use client";

import Link from "@/components/notebook-link";
import { useRef, useState } from "react";
import { Loading, Missing } from "@/components/feedback";
import { useNotebook } from "@/components/notebook-provider";
import { issuesHref, newIssueHref, printHref, projectHref } from "@/lib/routes";
import { summarizeIssues } from "@/lib/stats";
import type { Project } from "@/lib/types";
import { AreaTree } from "./area-tree";
import { ProjectEditor } from "./project-editor";
import styles from "./projects.module.css";

function ProjectFacts({ project }: { project: Project }) {
  return (
    <dl className={styles.facts}>
      <div>
        <dt>現場</dt>
        <dd>{project.site}</dd>
      </div>
      <div>
        <dt>施主</dt>
        <dd>{project.client}</dd>
      </div>
      <div>
        <dt>引き渡し予定</dt>
        <dd>
          <time dateTime={project.handoverDate}>{project.handoverDate}</time>
        </dd>
      </div>
    </dl>
  );
}

export function ProjectsScreen() {
  const { database, today } = useNotebook();
  const [adding, setAdding] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);
  if (!database) return <Loading />;

  return (
    <div className="stack">
      <header className="page-heading">
        <div>
          <h1>案件一覧</h1>
          <p className="muted">工事ごとの場所と是正指示を管理します。</p>
        </div>
        {!adding && (
          <button ref={addButton} className="button" type="button" onClick={() => setAdding(true)}>
            案件を追加
          </button>
        )}
      </header>
      {adding && (
        <ProjectEditor
          onClose={() => {
            setAdding(false);
            requestAnimationFrame(() => addButton.current?.focus());
          }}
        />
      )}
      {database.projects.length === 0 ? (
        <p className="empty">案件はまだありません。「案件を追加」から登録できます。</p>
      ) : (
        <ul className={styles.projectList}>
          {database.projects.map((project) => {
            const stats = summarizeIssues(
              database.issues.filter((issue) => issue.projectId === project.id),
              today,
            );

            return (
              <li key={project.id} className="panel">
                <div className={styles.projectCard}>
                  <div className={styles.sectionHeader}>
                    <h2>
                      <Link href={projectHref(project.id)}>{project.name}</Link>
                    </h2>
                    <span className="badge">{project.kind}</span>
                  </div>
                  <ProjectFacts project={project} />
                  <div className={styles.sectionHeader}>
                    <p className={styles.cardCounts}>
                      <span>
                        未完了 <strong>{stats.remaining}</strong> 件
                      </span>
                      <span>
                        確認待ち <strong>{stats.review}</strong> 件
                      </span>
                      <span className={stats.overdue ? styles.urgent : undefined}>
                        期限超過 <strong>{stats.overdue}</strong> 件
                      </span>
                    </p>
                    <Link className="button button-secondary" href={projectHref(project.id)}>
                      案件を開く
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function ProjectOverview({ project }: { project: Project }) {
  const { database, today } = useNotebook();
  const [editing, setEditing] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  if (!database) return <Loading />;

  const areas = database.areas.filter((area) => area.projectId === project.id);
  const issues = database.issues.filter((issue) => issue.projectId === project.id);
  const stats = summarizeIssues(issues, today);

  return (
    <div className="stack">
      <nav className={styles.breadcrumb} aria-label="現在の位置">
        <Link href="/projects">案件一覧</Link>
      </nav>
      <header className="page-heading">
        <div>
          <p className="eyebrow">{project.kind}</p>
          <h1>{project.name}</h1>
        </div>
        <div className="actions">
          <Link className="button button-secondary" href={issuesHref(project.id)}>
            指摘一覧
          </Link>
          <Link className="button" href={newIssueHref(project.id)}>
            指摘を登録
          </Link>
        </div>
      </header>
      <section className="panel stack" aria-labelledby="project-summary-title">
        <div className={styles.sectionHeader}>
          <h2 id="project-summary-title">案件概要</h2>
          <div className="actions">
            <Link className="button button-secondary" href={printHref(project.id)}>
              提出用一覧
            </Link>
            {!editing && (
              <button
                className="button button-secondary"
                type="button"
                ref={editButton}
                onClick={() => setEditing(true)}
              >
                案件を編集
              </button>
            )}
          </div>
        </div>
        <ProjectFacts project={project} />
      </section>
      {editing && (
        <ProjectEditor
          project={project}
          onClose={() => {
            setEditing(false);
            requestAnimationFrame(() => editButton.current?.focus());
          }}
        />
      )}
      <dl className="metric-grid" aria-label="案件の指摘件数">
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
      <AreaTree areas={areas} issues={issues} projectId={project.id} />
    </div>
  );
}

export function ProjectScreen({ projectId }: { projectId: string }) {
  const { database } = useNotebook();
  if (!database) return <Loading />;

  const project = database.projects.find((item) => item.id === projectId);
  if (!project) return <Missing label="案件" />;

  return <ProjectOverview key={project.id} project={project} />;
}
