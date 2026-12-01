"use client";

import { useId, useRef, useState, type ChangeEvent } from "react";
import { parseBackup, serializeBackup } from "@/lib/backup";
import { downloadFile } from "@/lib/download";
import { ConfirmAction } from "./confirm-action";
import { Icon } from "./icons";
import { useNotebook } from "./notebook-provider";

export function ResetButton() {
  const { reset, database } = useNotebook();
  return (
    <ConfirmAction
      label="既定データに戻す"
      title="既定データに戻す"
      description="この端末で追加・変更した案件、指摘、写真をすべて消去します。残しておきたい記録は、先にバックアップを書き出してください。"
      confirmLabel="データを消去して戻す"
      failure="デモデータに戻せませんでした。ブラウザでこのサイトのデータを保存できるか確認してください。"
      disabled={!database}
      onConfirm={reset}
    />
  );
}

export function BackupScreen() {
  const { database, restore, today, recoveryRequired } = useNotebook();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<{
    json: string;
    projects: number;
    issues: number;
  } | null>(null);
  const [reading, setReading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  function dismissPreview() {
    setPreview(null);
    inputRef.current?.focus();
  }

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    setPreview(null);
    setFeedback("");
    setError("");
    setReading(true);
    try {
      if (file.size > 12 * 1024 * 1024)
        throw new Error("12 MB 以下のバックアップファイルを選んでください。");
      const json = await file.text();
      const data = parseBackup(json);
      setPreview({ json, projects: data.projects.length, issues: data.issues.length });
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "ファイルを読み込めませんでした。");
    } finally {
      setReading(false);
    }
  }

  function restorePreview() {
    if (!preview) return;
    setError("");
    try {
      if (restore(preview.json)) {
        dismissPreview();
        setFeedback("バックアップを復元しました。");
      } else {
        setError(
          "バックアップを保存できませんでした。ブラウザの保存設定や空き容量を確認してください。",
        );
      }
    } catch (problem) {
      dismissPreview();
      setError(problem instanceof Error ? problem.message : "ファイルを復元できませんでした。");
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
        {recoveryRequired && (
          <p className="notice">
            端末の記録を読み取れないため、デモデータを表示しています。保存済みのバックアップがあれば、ここから復元できます。
          </p>
        )}
        <div className="actions">
          <button
            type="button"
            className="button"
            disabled={!database || recoveryRequired}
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
              ref={inputRef}
              id={inputId}
              type="file"
              className="visually-hidden"
              accept=".json,application/json"
              disabled={!database || reading}
              onChange={readFile}
            />
            <label htmlFor={inputId} className="button button-secondary">
              バックアップを読み込む（JSON）
            </label>
          </span>
        </div>
        {reading && <p role="status">バックアップファイルを確認しています。</p>}
        {preview && (
          <div className="notice stack">
            <p role="status">
              案件 {preview.projects} 件・指摘 {preview.issues} 件を読み込みました。
              復元すると、この端末のデータを置き換えます。
            </p>
            <div className="actions">
              <button type="button" className="button button-secondary" onClick={dismissPreview}>
                キャンセル
              </button>
              <button type="button" className="button button-danger" onClick={restorePreview}>
                このデータを復元する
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
