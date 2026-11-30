import { useState, type FormEvent } from "react";
import { useNotebook } from "@/components/notebook-provider";
import { upsertProject } from "@/lib/projects";
import type { Project } from "@/lib/types";

type Props = { project?: Project; onClose: () => void };

export function ProjectEditor({ project, onClose }: Props) {
  const { database, today, save } = useNotebook();
  const [error, setError] = useState("");
  if (!database) return null;

  const kinds = [
    ...new Set([
      "新築",
      "改修",
      "内装",
      "リフォーム",
      ...database.projects.map(({ kind }) => kind),
    ]),
  ];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!database) return;

    const values = new FormData(event.currentTarget);
    const fields = {
      name: String(values.get("name") ?? "").trim(),
      site: String(values.get("site") ?? "").trim(),
      client: String(values.get("client") ?? "").trim(),
      kind: String(values.get("kind") ?? "").trim(),
      handoverDate: String(values.get("handoverDate") ?? ""),
    };

    try {
      const next = upsertProject(database, fields, project?.id);
      if (save(next)) onClose();
      else setError("案件を保存できませんでした。端末の保存領域を確認してください。");
    } catch (error) {
      setError(error instanceof Error ? error.message : "入力内容を確認してください。");
    }
  }

  return (
    <section className="panel stack" aria-labelledby="project-editor-title">
      <h2 id="project-editor-title">{project ? "案件を編集" : "案件を追加"}</h2>
      <form className="stack" onSubmit={submit}>
        <div className="field-grid">
          <label className="field">
            工事名
            <input name="name" defaultValue={project?.name} required maxLength={100} autoFocus />
          </label>
          <label className="field">
            現場
            <input name="site" defaultValue={project?.site} required maxLength={100} />
          </label>
          <label className="field">
            施主
            <input name="client" defaultValue={project?.client} required maxLength={100} />
          </label>
          <label className="field">
            種別
            <input
              name="kind"
              list="project-kinds"
              defaultValue={project?.kind}
              required
              maxLength={50}
            />
            <datalist id="project-kinds">
              {kinds.map((kind) => (
                <option key={kind} value={kind} />
              ))}
            </datalist>
          </label>
          <label className="field">
            引き渡し予定日
            <input
              type="date"
              name="handoverDate"
              defaultValue={project?.handoverDate ?? today}
              required
            />
          </label>
        </div>
        {error && (
          <p className="notice" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          <button className="button" type="submit">
            保存する
          </button>
          <button className="button button-secondary" type="button" onClick={onClose}>
            キャンセル
          </button>
        </div>
      </form>
    </section>
  );
}
