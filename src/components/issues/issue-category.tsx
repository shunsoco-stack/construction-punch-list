import { useRef, useState, type FormEvent } from "react";
import { useNotebook } from "@/components/notebook-provider";
import { replaceIssue } from "@/lib/issues";
import type { Issue } from "@/lib/types";
import styles from "./issues.module.css";

const defaultCategories = ["仕上げ", "建具", "設備", "電気", "水回り", "外構", "その他"];

export function categoryOptions(issues: Issue[]): string[] {
  return [...new Set([...defaultCategories, ...issues.map(({ category }) => category)])];
}

export function IssueCategory({ issue }: { issue: Issue }) {
  const { database, update } = useNotebook();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const editButton = useRef<HTMLButtonElement>(null);

  if (!database) return null;
  const options = categoryOptions(database.issues);

  function close() {
    setEditing(false);
    setError("");
    requestAnimationFrame(() => editButton.current?.focus());
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const category = String(values.get("category") ?? "").trim();
    if (!category) {
      setError("分類を入力してください。");
      return;
    }

    try {
      const saved = update((current) => {
        const latest = current.issues.find(({ id }) => id === issue.id);
        if (!latest) {
          throw new Error("この指摘はこの端末にありません。一覧から開き直してください。");
        }
        return replaceIssue(current, { ...latest, category });
      });
      if (saved) close();
      else setError("分類を保存できませんでした。入力した分類はこのフォームに残っています。");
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
              <p className="form-error" role="alert">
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
              ref={editButton}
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
