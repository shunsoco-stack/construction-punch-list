"use client";

import Link from "@/components/notebook-link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Loading, Missing } from "@/components/feedback";
import { useNotebook } from "@/components/notebook-provider";
import { areaPath } from "@/lib/areas";
import { createIssue } from "@/lib/issues";
import { isStaticNotebook, issueHref, issuesHref, projectHref } from "@/lib/routes";
import { SEVERITY_DETAILS } from "@/lib/severity";
import type { Severity } from "@/lib/types";
import { categoryOptions } from "./issue-category";
import styles from "./issues.module.css";

const severities: Severity[] = ["A", "B", "C"];

export function IssueEditor({ projectId }: { projectId: string }) {
  const { database, today, save } = useNotebook();
  const [error, setError] = useState("");
  const router = useRouter();
  if (!database) return <Loading />;

  const project = database.projects.find((item) => item.id === projectId);
  if (!project) return <Missing label="案件" />;

  const areas = database.areas.filter((area) => area.projectId === projectId);
  const categories = categoryOptions(database.issues);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!database) return;
    const values = new FormData(event.currentTarget);

    try {
      const result = createIssue(database, {
        projectId,
        areaId: String(values.get("areaId") ?? ""),
        title: String(values.get("title") ?? "").trim(),
        description: String(values.get("description") ?? "").trim(),
        category: String(values.get("category") ?? "").trim(),
        severity: String(values.get("severity") ?? "") as Severity,
        foundDate: String(values.get("foundDate") ?? ""),
        reporter: String(values.get("reporter") ?? "").trim(),
        assignee: String(values.get("assignee") ?? "").trim(),
        dueDate: String(values.get("dueDate") ?? ""),
      });

      if (save(result.database)) {
        const href = issueHref(result.issue.id);
        if (isStaticNotebook) window.location.assign(href);
        else router.push(href);
      } else setError("指摘を保存できませんでした。端末の保存領域を確認してください。");
    } catch (error) {
      setError(error instanceof Error ? error.message : "入力内容を確認してください。");
    }
  }

  return (
    <div className="stack">
      <nav className={styles.breadcrumb} aria-label="現在の位置">
        <Link href={issuesHref(project.id)}>指摘一覧</Link>
      </nav>
      <header className="page-heading">
        <div>
          <h1>指摘を登録</h1>
          <p className="muted">{project.name}</p>
        </div>
      </header>
      {areas.length === 0 ? (
        <section className="panel stack">
          <p>指摘を登録するには場所が必要です。</p>
          <div className="actions">
            <Link className="button" href={projectHref(projectId)}>
              場所を登録する
            </Link>
          </div>
        </section>
      ) : (
        <form key={projectId} className="panel stack" onSubmit={submit}>
          <label className="field">
            タイトル
            <input name="title" required maxLength={120} />
          </label>
          <label className="field">
            詳細
            <textarea name="description" rows={4} required maxLength={3000} />
          </label>
          <div className="field-grid">
            <label className="field">
              場所
              <select name="areaId" defaultValue="" required>
                <option value="" disabled>
                  場所を選ぶ
                </option>
                {areas.map((area) => (
                  <option key={area.id} value={area.id}>
                    {areaPath(areas, area.id)}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              分類
              <input name="category" list="issue-categories" required maxLength={50} />
              <datalist id="issue-categories">
                {categories.map((category) => (
                  <option key={category} value={category} />
                ))}
              </datalist>
            </label>
          </div>
          <fieldset className={styles.severityField}>
            <legend>重大度</legend>
            {severities.map((severity) => (
              <label key={severity} className={styles.severityOption}>
                <input
                  type="radio"
                  name="severity"
                  value={severity}
                  defaultChecked={severity === "B"}
                  required
                />
                <span className={"badge badge-" + severity}>{severity}</span>
                <span>{SEVERITY_DETAILS[severity]}</span>
              </label>
            ))}
          </fieldset>
          <div className="field-grid">
            <label className="field">
              発見日
              <input type="date" name="foundDate" defaultValue={today} max={today} required />
            </label>
            <label className="field">
              期限
              <input
                type="date"
                name="dueDate"
                defaultValue={project.handoverDate < today ? today : project.handoverDate}
                required
              />
            </label>
            <label className="field">
              発見者
              <input name="reporter" required maxLength={80} />
            </label>
            <label className="field">
              是正の担当
              <input name="assignee" required maxLength={80} />
            </label>
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="actions">
            <button className="button" type="submit">
              指摘を登録する
            </button>
            <Link className="button button-secondary" href={issuesHref(project.id)}>
              キャンセル
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
