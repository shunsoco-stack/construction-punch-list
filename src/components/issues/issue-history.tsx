import { STATUS_LABELS } from "@/lib/issues";
import type { HistoryEntry } from "@/lib/types";

function historyLabel(entry: HistoryEntry) {
  if (entry.kind === "comment") return "コメント";
  if (entry.kind === "inspection") return entry.result === "ok" ? "再確認 OK" : "再確認で差し戻し";
  return entry.status ? STATUS_LABELS[entry.status] : "状態の変更";
}

export function IssueHistory({ entries }: { entries: HistoryEntry[] }) {
  return (
    <section className="panel stack">
      <h2>対応履歴</h2>
      {!entries.length ? (
        <p className="empty">履歴はまだありません。</p>
      ) : (
        <ol className="history-list">
          {[...entries].reverse().map((entry) => (
            <li key={entry.id}>
              <div className="history-heading">
                <strong>{historyLabel(entry)}</strong>
                <span className="muted">
                  <time dateTime={entry.date}>{entry.date}</time> · {entry.author}
                </span>
              </div>
              {entry.note && <p className="multiline">{entry.note}</p>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
