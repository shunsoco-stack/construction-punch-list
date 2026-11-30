import { printColumns, type PrintRow } from "./print";

function csvCell(value: string): string {
  const safeValue = /^[\s\uFEFF]*[=+@-]/.test(value) ? "'" + value : value;
  return /[",\r\n]/.test(safeValue) ? '"' + safeValue.replaceAll('"', '""') + '"' : safeValue;
}

export function buildCsv(rows: PrintRow[]): string {
  const headers = printColumns.map((column) => column.label).join(",");
  const lines = rows.map((row) => printColumns.map(({ field }) => csvCell(row[field])).join(","));
  return "\uFEFF" + [headers, ...lines].join("\r\n") + "\r\n";
}

export function csvFileName(projectName: string, date: string): string {
  const safeName = projectName
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "_")
    .replace(/[. ]+$/, "");
  return "手直しリスト_" + (safeName || "工事") + "_" + date + ".csv";
}
