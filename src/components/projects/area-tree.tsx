import { useRef, useState, type FormEvent } from "react";
import { useNotebook } from "@/components/notebook-provider";
import { areaPath, upsertArea } from "@/lib/areas";
import { remainingByArea } from "@/lib/stats";
import type { Area, Issue } from "@/lib/types";
import styles from "./projects.module.css";

const areaLevels = ["棟", "階", "部屋・区画", "場所"];

type Target = { parentId: string | null; level: number; area?: Area };

type TreeProps = { projectId: string; areas: Area[]; issues: Issue[] };

function AreaEditor({
  areas,
  projectId,
  target,
  onClose,
}: Omit<TreeProps, "issues"> & {
  target: Target;
  onClose: () => void;
}) {
  const { update } = useNotebook();
  const [error, setError] = useState("");
  const levelName = areaLevels[target.level] ?? "場所";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const values = new FormData(event.currentTarget);
    const name = String(values.get("name") ?? "").trim();

    try {
      const saved = update((current) =>
        upsertArea(current, { projectId, name, parentId: target.parentId }, target.area?.id),
      );
      if (saved) onClose();
      else setError("場所を保存できませんでした。入力した名前はこのフォームに残っています。");
    } catch (error) {
      setError(error instanceof Error ? error.message : "入力内容を確認してください。");
    }
  }

  return (
    <form className={styles.areaEditor} onSubmit={submit} aria-labelledby="area-editor-title">
      <h3 id="area-editor-title">
        {levelName}を{target.area ? "変更" : "追加"}
      </h3>
      {target.parentId && <p className="muted">{areaPath(areas, target.parentId)}</p>}
      <label className="field">
        {levelName}の名前
        <input name="name" defaultValue={target.area?.name} required maxLength={80} autoFocus />
      </label>
      {error && (
        <p className="form-error" role="alert">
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
  );
}

type BranchProps = {
  areas: Area[];
  byParent: Map<string | null, Area[]>;
  remaining: Record<string, number>;
  parentId: string | null;
  level: number;
  onSelect: (target: Target, button: HTMLButtonElement) => void;
};

function AreaBranch({ areas, byParent, remaining, parentId, level, onSelect }: BranchProps) {
  const children = byParent.get(parentId);
  if (!children?.length) return null;

  const nextLevel = areaLevels[level + 1];

  return (
    <ul className={level === 0 ? styles.tree : styles.branch}>
      {children.map((area) => {
        const fullPath = areaPath(areas, area.id);

        return (
          <li className={styles.treeItem} key={area.id}>
            <div className={styles.areaRow}>
              <span className={styles.areaName}>{area.name}</span>
              <span className={styles.remaining}>
                残り <strong>{remaining[area.id] ?? 0}</strong> 件
              </span>
              <div className={styles.areaActions}>
                <button
                  className={styles.areaAction}
                  type="button"
                  aria-label={fullPath + "を変更"}
                  onClick={(event) => onSelect({ parentId, level, area }, event.currentTarget)}
                >
                  変更
                </button>
                {nextLevel && (
                  <button
                    className={styles.areaAction}
                    type="button"
                    aria-label={fullPath + "に" + nextLevel + "を追加"}
                    onClick={(event) =>
                      onSelect({ parentId: area.id, level: level + 1 }, event.currentTarget)
                    }
                  >
                    {nextLevel}を追加
                  </button>
                )}
              </div>
            </div>
            <AreaBranch
              areas={areas}
              byParent={byParent}
              remaining={remaining}
              parentId={area.id}
              level={level + 1}
              onSelect={onSelect}
            />
          </li>
        );
      })}
    </ul>
  );
}

export function AreaTree({ projectId, areas, issues }: TreeProps) {
  const [target, setTarget] = useState<Target | null>(null);
  const editorTrigger = useRef<HTMLButtonElement | null>(null);
  const remaining = remainingByArea(issues, areas);
  const byParent = new Map<string | null, Area[]>();

  for (const area of areas) {
    const siblings = byParent.get(area.parentId) ?? [];
    siblings.push(area);
    byParent.set(area.parentId, siblings);
  }

  function select(next: Target, button: HTMLButtonElement) {
    editorTrigger.current = button;
    setTarget(next);
  }

  function close() {
    setTarget(null);
    editorTrigger.current?.focus();
  }

  return (
    <section className="panel stack" aria-labelledby="area-tree-title">
      <div className={styles.sectionHeader}>
        <div>
          <h2 id="area-tree-title">場所ツリー</h2>
          <p className="muted">棟・階・部屋ごとに未完了の指摘を確認できます。</p>
        </div>
        <button
          className="button button-secondary"
          type="button"
          onClick={(event) => select({ parentId: null, level: 0 }, event.currentTarget)}
        >
          棟を追加
        </button>
      </div>
      {target && (
        <AreaEditor
          key={target.area ? "edit-" + target.area.id : "add-" + (target.parentId ?? "root")}
          projectId={projectId}
          areas={areas}
          target={target}
          onClose={close}
        />
      )}
      {areas.length === 0 ? (
        <p className="empty">棟を追加して、階や部屋・区画を登録できます。</p>
      ) : (
        <AreaBranch
          areas={areas}
          byParent={byParent}
          remaining={remaining}
          parentId={null}
          level={0}
          onSelect={select}
        />
      )}
    </section>
  );
}
