"use client";

import { useId, useState, type ChangeEvent } from "react";
import { parseBackup, serializeBackup } from "@/lib/backup";
import { downloadFile } from "@/lib/download";
import { Icon } from "./icons";
import { useNotebook } from "./notebook-provider";

export function ResetButton() {
  const { reset, database } = useNotebook();
  return (
    <button
      type="button"
      className="button button-secondary"
      disabled={!database}
      onClick={() => {
        if (window.confirm("この端末の変更を消去し、既定のデモデータに戻しますか？")) reset();
      }}
    >
      既定データに戻す
    </button>
  );
}

export function BackupScreen() {
  const { database, save, today } = useNotebook();
  const inputId = useId();
  const [preview, setPreview] = useState<ReturnType<typeof parseBackup> | null>(null);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    setPreview(null);
    setFeedback("");
    setError("");
    try {
      if (file.size > 12 * 1024 * 1024)
        throw new Error("バックアップファイルは 12 MB 以下にしてください。");
      setPreview(parseBackup(await file.text()));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "ファイルを読み込めませんでした。");
    }
  }

  return (
    <div className="stack">
      <header className="page-heading">
        <div>
          <h1>バックアップ</h1>
          <p className="muted">この端末のデータをファイルで保存・復元できます。</p>
        </div>
      </header>
      <section className="panel stack">
        <h2>書き出し・読み込み</h2>
        <p>案件、場所、指摘、対応履歴、写真をまとめて扱います。</p>
        <div className="actions">
          <button
            type="button"
            className="button"
            disabled={!database}
            onClick={() => {
              if (database)
                downloadFile(
                  serializeBackup(database),
                  `なおしノート_${today}.json`,
                  "application/json",
                );
            }}
          >
            <Icon name="backup" size={18} /> バックアップを書き出す（JSON）
          </button>
          <span className="file-control">
            <input
              id={inputId}
              type="file"
              className="visually-hidden"
              accept=".json,application/json"
              onChange={readFile}
            />
            <label htmlFor={inputId} className="button button-secondary">
              バックアップを読み込む（JSON）
            </label>
          </span>
        </div>
        {preview && (
          <div className="notice stack">
            <p>
              案件 {preview.projects.length} 件・指摘 {preview.issues.length}{" "}
              件を読み込みました。復元すると、この端末のデータを置き換えます。
            </p>
            <div className="actions">
              <button
                type="button"
                className="button"
                onClick={() => {
                  if (save(preview)) {
                    setPreview(null);
                    setFeedback("バックアップを復元しました。");
                  }
                }}
              >
                このデータを復元する
              </button>
              <button
                type="button"
                className="button button-secondary"
                onClick={() => setPreview(null)}
              >
                キャンセル
              </button>
            </div>
          </div>
        )}
        {feedback && (
          <p className="notice" role="status">
            {feedback}
          </p>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </section>
      <section className="panel stack">
        <h2>デモデータの初期化</h2>
        <p>この端末での追加・変更を消去して、今日を基準にしたデモデータを作り直します。</p>
        <ResetButton />
      </section>
    </div>
  );
}
