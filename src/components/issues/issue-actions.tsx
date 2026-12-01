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

export function IssueActions({
  issue,
  onStatusChange,
}: {
  issue: Issue;
  onStatusChange: () => void;
}) {
  return (
    <div className="stack issue-actions">
      {issue.status === "review" && (
        <IssueAction key={issue.status} issue={issue} mode="inspection" onSaved={onStatusChange} />
      )}
      {transitionOptions(issue.status).length > 0 && (
        <IssueAction key={issue.status} issue={issue} mode="transition" onSaved={onStatusChange} />
      )}
      <IssueAction issue={issue} mode="comment" />
    </div>
  );
}

function IssueAction({
  issue,
  mode,
  onSaved,
}: {
  issue: Issue;
  mode: "transition" | "inspection" | "comment";
  onSaved?: () => void;
}) {
  const { today, update } = useNotebook();
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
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
    setError("");
    setFeedback("");
    try {
      if (date > today) throw new Error("今日までの日付を選んでください。");
      if (today < issue.foundDate) {
        throw new Error("端末の日付が指摘の発見日より前です。端末の日付を確認してください。");
      }
      const saved = update((database) => {
        const current = database.issues.find(({ id }) => id === issue.id);
        if (!current) {
          throw new Error("この指摘はこの端末にありません。一覧から開き直してください。");
        }
        if (!comment && current.status !== issue.status) {
          throw new Error("この指摘の状態が変わりました。現在の状態を確認してください。");
        }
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
        if (comment) setFeedback("コメントを保存しました。");
        onSaved?.();
      } else {
        setError("保存できませんでした。入力内容はこのフォームに残っています。");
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
        {feedback && <p role="status">{feedback}</p>}
        <button className="button" type="submit">
          {comment ? "コメントを保存" : inspection ? "確認結果を保存" : "状態を保存"}
        </button>
      </form>
    </section>
  );
}
