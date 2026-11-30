"use client";

import Link from "@/components/notebook-link";
import { buildCsv, csvFileName } from "@/lib/csv";
import { downloadFile } from "@/lib/download";
import { buildPrintRows, printColumns } from "@/lib/print";
import { issuesHref } from "@/lib/routes";
import { Loading, Missing } from "./feedback";
import { Icon } from "./icons";
import { useNotebook } from "./notebook-provider";

export function PrintScreen({ projectId }: { projectId: string }) {
  const { database, today } = useNotebook();
  if (!database) return <Loading />;
  const project = database.projects.find((item) => item.id === projectId);
  if (!project) return <Missing label="案件" />;
  const rows = buildPrintRows(project, database.areas, database.issues);

  return (
    <div className="stack print-page">
      <Link href={issuesHref(project.id)} className="back-link no-print">
        ‹ 指摘一覧へ
      </Link>
      <header className="page-heading print-heading">
        <div>
          <p className="eyebrow">提出用一覧</p>
          <h1>是正指示・手直しリスト</h1>
          <p>{project.name}</p>
        </div>
        <div className="actions no-print">
          <button
            type="button"
            className="button button-secondary"
            onClick={() =>
              downloadFile(
                buildCsv(rows),
                csvFileName(project.name, today),
                "text/csv;charset=utf-8",
              )
            }
          >
            <Icon name="backup" size={18} /> CSVを保存
          </button>
          <button type="button" className="button" onClick={() => window.print()}>
            <Icon name="print" size={18} /> 印刷する
          </button>
        </div>
      </header>
      <section className="panel print-sheet">
        <dl className="print-facts">
          <div>
            <dt>工事名</dt>
            <dd>{project.name}</dd>
          </div>
          <div>
            <dt>現場</dt>
            <dd>{project.site}</dd>
          </div>
          <div>
            <dt>施主</dt>
            <dd>{project.client}</dd>
          </div>
          <div>
            <dt>引き渡し予定日</dt>
            <dd>{project.handoverDate}</dd>
          </div>
          <div>
            <dt>一覧作成日</dt>
            <dd>{today}</dd>
          </div>
          <div>
            <dt>指摘件数</dt>
            <dd>{rows.length} 件</dd>
          </div>
        </dl>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="提出用の指摘一覧">
          <table className="print-table">
            <caption className="visually-hidden">工事の指摘一覧</caption>
            <thead>
              <tr>
                {printColumns.map(({ field, label }) => (
                  <th key={field} scope="col">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.number}>
                  {printColumns.map(({ field }) => (
                    <td key={field} className={field === "description" ? "multiline" : undefined}>
                      {row[field]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && <p className="empty">この工事の指摘はありません。</p>}
        <p className="muted print-footnote">デモ用の架空データです</p>
      </section>
    </div>
  );
}
