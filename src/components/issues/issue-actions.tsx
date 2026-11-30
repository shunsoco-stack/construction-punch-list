"use client";

import { useState, type FormEvent } from "react";
import { recordInspection } from "@/lib/inspections";
import {
  appendHistory,
  replaceIssue,
  STATUS_LABELS,
  transitionIssue,
  transitionOptions,
} from "@/lib/issues";
import type { InspectionResult, Issue, Status } from "@/lib/types";
import { useNotebook } from "../notebook-provider";

export function IssueActions({ issue }: { issue: Issue }) {
  return (
    <div className="stack issue-actions">
      {issue.status === "review" && (
        <IssueAction key={issue.status} issue={issue} mode="inspection" />
      )}
      {transitionOptions(issue.status).length > 0 && (
        <IssueAction key={issue.status} issue={issue} mode="transition" />
      )}
      <IssueAction issue={issue} mode="comment" />
    </div>
  );
}

function IssueAction({
  issue,
  mode,
}: {
  issue: Issue;
  mode: "transition" | "inspection" | "comment";
}) {
  const { today, update } = useNotebook();
  const [error, setError] = useState("");
  const [result, setResult] = useState<InspectionResult>("ok");
  const inspection = mode === "inspection";
  const comment = mode === "comment";
  const noteRequired = comment || (inspection && result === "returned");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const date = String(data.get("date") ?? today);
    const author = String(data.get("author") ?? "");
    const note = String(data.get("note") ?? "");
    try {
      if (date > today) throw new Error("今日までの日付を選んでください。");
      const saved = update((database) => {
        const current = database.issues.find(({ id }) => id === issue.id);
        if (!current) throw new Error("この指摘が見つかりません。");
        const fields = { date, author, note };
        const changed =
          mode === "inspection"
            ? recordInspection(current, { ...fields, result })
            : mode === "transition"
              ? transitionIssue(current, String(data.get("status")) as Status, fields)
              : appendHistory(current, { ...fields, kind: "comment" });
        return replaceIssue(database, changed);
      });
      if (saved) {
        form.reset();
        setResult("ok");
        setError("");
      }
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "変更を保存できませんでした。");
    }
  }

  const heading = inspection ? "是正後の再確認" : comment ? "コメントを追加" : "状態を変更";
  return (
    <section className="panel stack">
      <h2>{heading}</h2>
      <form className="stack" onSubmit={submit}>
        {mode === "transition" && (
          <label className="field">
            変更先
            <select name="status" required defaultValue="">
              <option value="" disabled>
                状態を選択
              </option>
              {transitionOptions(issue.status).map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </label>
        )}
        {inspection && (
          <label className="field">
            結果
            <select
              value={result}
              onChange={(event) => setResult(event.target.value as InspectionResult)}
            >
              <option value="ok">OK</option>
              <option value="returned">差し戻し</option>
            </select>
          </label>
        )}
        {inspection && (
          <label className="field">
            確認日
            <input
              name="date"
              type="date"
              min={issue.foundDate}
              max={today}
              defaultValue={today}
              required
            />
          </label>
        )}
        <label className="field">
          {inspection ? "確認者" : "記入者"}
          <input name="author" required maxLength={80} />
        </label>
        <label className="field">
          {comment ? "コメント" : noteRequired ? "差し戻し理由" : "メモ（任意）"}
          <textarea name="note" required={noteRequired} maxLength={1000} rows={3} />
        </label>
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <button className="button" type="submit">
          {comment ? "コメントを保存" : inspection ? "確認結果を保存" : "状態を保存"}
        </button>
      </form>
    </section>
  );
}
