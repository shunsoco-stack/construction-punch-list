"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import { replaceIssue } from "@/lib/issues";
import { drawSample, prepareLocalPhoto } from "@/lib/photo-canvas";
import { getPhoto, PHOTO_STAGES, setPhoto } from "@/lib/photos";
import type { Issue, Photo, PhotoStage } from "@/lib/types";
import { ConfirmAction } from "../confirm-action";
import { Icon } from "../icons";
import { useNotebook } from "../notebook-provider";

function SamplePreview({ variant, stage }: { variant: number; stage: PhotoStage }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvas.current) drawSample(canvas.current, variant, stage);
  }, [stage, variant]);
  return (
    <canvas
      ref={canvas}
      width={480}
      height={280}
      role="img"
      aria-label={PHOTO_STAGES[stage] + "のサンプル画像"}
    />
  );
}

export function IssuePhotos({ issue }: { issue: Issue }) {
  return (
    <section className="panel stack">
      <h2>証拠写真</h2>
      <div className="field-grid photo-grid">
        <PhotoSlot issue={issue} stage="before" />
        <PhotoSlot issue={issue} stage="after" />
      </div>
    </section>
  );
}

function PhotoSlot({ issue, stage }: { issue: Issue; stage: PhotoStage }) {
  const { update } = useNotebook();
  const inputId = useId();
  const photoInput = useRef<HTMLInputElement>(null);
  const loading = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const title = PHOTO_STAGES[stage];
  const photo = getPhoto(issue, stage);

  function savePhoto(next: Photo | null) {
    return update((database) => {
      const current = database.issues.find(({ id }) => id === issue.id);
      if (!current) {
        throw new Error("この指摘はこの端末にありません。一覧から開き直してください。");
      }
      return replaceIssue(database, setPhoto(current, stage, next));
    });
  }

  function applyPhoto(next: Photo | null) {
    setError("");
    try {
      if (savePhoto(next)) return true;
      setError(
        "写真の変更を保存できませんでした。ブラウザの保存設定や空き容量を確認してください。",
      );
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "写真の変更を保存できませんでした。");
    }
    return false;
  }

  async function selectPhoto(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file || loading.current) return;
    loading.current = true;
    setBusy(true);
    setError("");
    try {
      applyPhoto(await prepareLocalPhoto(file));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "写真を読み取れませんでした。");
    } finally {
      loading.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="photo-slot">
      <h3>{title}</h3>
      {photo?.kind === "sample" && <SamplePreview variant={photo.variant} stage={stage} />}
      {photo?.kind === "local" && (
        <Image
          src={photo.dataUrl}
          alt={title + "の証拠写真"}
          width={480}
          height={280}
          unoptimized
        />
      )}
      {!photo && (
        <div className="photo-empty">
          <Icon name="photo" size={25} />
          写真が登録されていません
        </div>
      )}
      <div className="actions">
        <span className="file-control">
          <input
            ref={photoInput}
            id={inputId}
            type="file"
            className="visually-hidden"
            accept="image/*"
            aria-label={title + (photo ? "の別の写真を選ぶ" : "の写真を選ぶ")}
            disabled={busy}
            onChange={selectPhoto}
          />
          <label htmlFor={inputId} className="button button-secondary">
            {busy ? "画像を処理中" : photo ? "別の写真を選ぶ" : "写真を選ぶ"}
          </label>
        </span>
        {photo?.kind === "local" ? (
          <ConfirmAction
            label="サンプルを使う"
            title={title + "の写真を置き換える"}
            description="登録した写真を削除し、サンプル画像に置き換えます。必要なら先にバックアップを書き出してください。"
            confirmLabel="サンプルに置き換える"
            failure="写真を置き換えられませんでした。ブラウザの保存設定を確認してください。"
            className="text-button"
            disabled={busy}
            onConfirm={() => applyPhoto({ kind: "sample", variant: 1 })}
            afterConfirm={() => {
              photoInput.current?.focus();
            }}
          />
        ) : (
          <button
            type="button"
            className="text-button"
            disabled={busy}
            onClick={() =>
              applyPhoto({
                kind: "sample",
                variant: photo?.kind === "sample" ? (photo.variant % 6) + 1 : 1,
              })
            }
          >
            {photo?.kind === "sample" ? "別のサンプル" : "サンプルを使う"}
          </button>
        )}
        {photo && (
          <ConfirmAction
            label="写真を外す"
            title={title + "の写真を外す"}
            description="登録した写真をこの指摘から削除します。必要なら先にバックアップを書き出してください。"
            confirmLabel="写真を削除する"
            failure="写真を削除できませんでした。ブラウザの保存設定を確認してください。"
            className="text-button"
            disabled={busy}
            onConfirm={() => applyPhoto(null)}
            afterConfirm={() => {
              photoInput.current?.focus();
            }}
          />
        )}
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
