/* eslint-disable @typescript-eslint/no-require-imports -- Node のテストで TypeScript ローダーを先に登録するため。 */
require("./load-source.js");

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { appendHistory } = require("../src/lib/issues.ts");

const idPattern = /^[a-zA-Z0-9_-]{1,100}$/;

function issueWithId(id) {
  return {
    id,
    projectId: "proj",
    areaId: "area",
    number: 1,
    title: "点検口の建付け",
    description: "扉が閉まりきらない。",
    category: "建具",
    severity: "B",
    status: "open",
    foundDate: "2026-11-01",
    dueDate: "2026-12-01",
    reporter: "山田",
    assignee: "佐藤",
    history: [],
    photos: [],
  };
}

test("履歴IDは指摘IDが100文字でもバックアップ形式に収まる", () => {
  const issueId = "i".repeat(100);
  const updated = appendHistory(issueWithId(issueId), {
    kind: "comment",
    author: "佐藤",
    date: "2026-12-01",
    note: "現地を確認した。",
  });
  assert.equal(updated.history.length, 1);
  assert.match(updated.history[0].id, idPattern);
  assert.notEqual(updated.history[0].id, issueId);
  const second = appendHistory(updated, {
    kind: "comment",
    author: "佐藤",
    date: "2026-12-01",
    note: "再確認した。",
  });
  assert.equal(second.history.length, 2);
  assert.match(second.history[0].id, idPattern);
  assert.match(second.history[1].id, idPattern);
  assert.notEqual(second.history[0].id, second.history[1].id);
});
