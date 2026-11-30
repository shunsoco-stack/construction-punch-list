import { useState, type FormEvent } from "react";
import { useNotebook } from "@/components/notebook-provider";
import { replaceIssue } from "@/lib/issues";
import type { Issue } from "@/lib/types";
import styles from "./issues.module.css";

const defaultCategories = ["仕上げ", "建具", "設備", "電気", "水回り", "外構", "その他"];

export function categoryOptions(issues: Issue[]): string[] {
  return [...new Set([...defaultCategories, ...issues.map(({ category }) => category)])];
}

export function IssueCategory({ issue }: { issue: Issue }) {
  const { database, save } = useNotebook();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");

  if (!database) return null;
  const options = categoryOptions(database.issues);

  function close() {
    setEditing(false);
    setError("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!database) return;

    const values = new FormData(event.currentTarget);
    const category = String(values.get("category") ?? "").trim();
    if (!category) {
      setError("分類を入力してください。");
      return;
    }

    try {
      if (save(replaceIssue(database, { ...issue, category }))) close();
      else setError("分類を保存できませんでした。端末の保存領域を確認してください。");
    } catch (error) {
      setError(error instanceof Error ? error.message : "分類の入力を確認してください。");
    }
  }

  return (
    <div>
      <dt>分類</dt>
      <dd className={styles.categoryDetail}>
        {editing ? (
          <form className="stack" onSubmit={submit}>
            <label className="field">
              <span className="sr-only">変更後の分類</span>
              <input
                name="category"
                defaultValue={issue.category}
                list="category-edit-options"
                maxLength={50}
                required
                autoFocus
              />
            </label>
            <datalist id="category-edit-options">
              {options.map((category) => (
                <option key={category} value={category} />
              ))}
            </datalist>
            {error && (
              <p className="notice" role="alert">
                {error}
              </p>
            )}
            <div className="actions">
              <button type="submit" className="button">
                保存
              </button>
              <button type="button" className="button button-secondary" onClick={close}>
                キャンセル
              </button>
            </div>
          </form>
        ) : (
          <>
            <span>{issue.category}</span>
            <button
              type="button"
              className={styles.categoryAction}
              onClick={() => setEditing(true)}
            >
              分類を変更
            </button>
          </>
        )}
      </dd>
    </div>
  );
}
