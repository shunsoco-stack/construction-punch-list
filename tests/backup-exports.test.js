const load = module.require.bind(module);
const assert = load("node:assert/strict");
const { test } = load("node:test");
const source = load("./load-source");

const { parseBackup, serializeBackup } = source("backup");
const { buildCsv, csvFileName } = source("csv");
const { recordInspection } = source("inspections");
const { getPhoto } = source("photos");
const { buildPrintRows } = source("print");
const { createSeed } = source("seed");

const today = "2026-11-30";
const seed = createSeed(new Date("2026-11-30T04:00:00.000Z"));

test("既定データのJSONバックアップを往復できる", () => {
  assert.deepEqual(parseBackup(serializeBackup(seed)), seed);
});

for (const text of ["", "{", "[]", "null", "false", "{}", '"test"']) {
  test("バックアップの不正JSONや不正ルートを拒否 " + JSON.stringify(text), () => {
    assert.throws(() => parseBackup(text));
  });
}

function firstInspection(database) {
  return database.issues
    .flatMap((issue) => issue.history)
    .find((entry) => entry.kind === "inspection");
}

const invalidBackups = [
  ["異なるバージョン", (db) => (db.version = 2)],
  ["案件配列が欠落", (db) => delete db.projects],
  ["場所が配列でない", (db) => (db.areas = {})],
  ["指摘が配列でない", (db) => (db.issues = null)],
  ["案件名が文字列でない", (db) => (db.projects[0].name = 1)],
  ["引き渡し予定日が暦に存在しない", (db) => (db.projects[0].handoverDate = "2026-02-29")],
  ["指摘期限が暦に存在しない", (db) => (db.issues[0].dueDate = "2026-12-32")],
  ["発見日が不正", (db) => (db.issues[0].foundDate = "昨日")],
  ["指摘タイトルが欠落", (db) => delete db.issues[0].title],
  ["重大度が定義外", (db) => (db.issues[0].severity = "D")],
  ["状態が定義外", (db) => (db.issues[0].status = "unknown")],
  ["指摘番号がゼロ", (db) => (db.issues[0].number = 0)],
  ["指摘番号が小数", (db) => (db.issues[0].number = 1.5)],
  ["同じ案件の指摘番号が重複", (db) => db.issues.push({ ...db.issues[0], id: "duplicate-number" })],
  ["案件IDが重複", (db) => db.projects.push(db.projects[0])],
  ["場所IDが重複", (db) => db.areas.push(db.areas[0])],
  ["指摘IDが重複", (db) => db.issues.push(db.issues[0])],
  ["存在しない案件の指摘", (db) => (db.issues[0].projectId = "unknown")],
  ["存在しない案件の場所", (db) => (db.areas[0].projectId = "unknown")],
  ["存在しない場所の指摘", (db) => (db.issues[0].areaId = "unknown")],
  ["存在しない親場所", (db) => (db.areas[0].parentId = "unknown")],
  ["親場所が自分自身", (db) => (db.areas[0].parentId = db.areas[0].id)],
  [
    "親場所の循環",
    (db) => {
      const first = db.areas[0];
      const second = db.areas.find(
        (area) => area.id !== first.id && area.projectId === first.projectId,
      );
      first.parentId = second.id;
      second.parentId = first.id;
    },
  ],
  [
    "別の案件の親場所",
    (db) => {
      const area = db.areas[0];
      area.parentId = db.areas.find((candidate) => candidate.projectId !== area.projectId).id;
    },
  ],
  [
    "別の案件の場所に属する指摘",
    (db) => {
      const issue = db.issues[0];
      issue.areaId = db.areas.find((area) => area.projectId !== issue.projectId).id;
    },
  ],
  ["履歴が配列でない", (db) => (db.issues[0].history = null)],
  ["履歴の日付が不正", (db) => (firstInspection(db).date = "2026-11-31")],
  ["存在しない確認結果", (db) => (firstInspection(db).result = "unknown")],
  [
    "差し戻しの理由が空白",
    (db) => {
      const entry = db.issues
        .flatMap((issue) => issue.history)
        .find((entry) => entry.result === "returned");
      entry.note = " ";
    },
  ],
  [
    "写真の外部URL",
    (db) =>
      (db.issues[0].photos.before = { kind: "local", dataUrl: "https://example.invalid/a.png" }),
  ],
  ["不明な写真の種類", (db) => (db.issues[0].photos.before = { kind: "unknown", variant: 1 })],
  [
    "サンプル画像の番号が文字列",
    (db) => (db.issues[0].photos.before = { kind: "sample", variant: "1" }),
  ],
];

for (const [name, mutate] of invalidBackups) {
  test("バックアップを拒否 " + name, () => {
    const invalid = structuredClone(seed);
    mutate(invalid);
    assert.throws(() => parseBackup(JSON.stringify(invalid)));
  });
}

for (const stage of ["before", "after"]) {
  test("写真がなくても段階ごとに空を返す " + stage, () => {
    const issue = { ...seed.issues[0], photos: {} };
    assert.equal(getPhoto(issue, stage), null);
  });

  test("登録したサンプル画像を段階ごとに取得 " + stage, () => {
    const sample = { kind: "sample", variant: 1 };
    const issue = { ...seed.issues[0], photos: { [stage]: sample } };
    assert.deepEqual(getPhoto(issue, stage), sample);
  });
}

test("写真がなくても指摘を再確認できる", () => {
  const pending = seed.issues.find((issue) => issue.status === "review");
  const checked = recordInspection(
    { ...pending, photos: {} },
    { author: "試験確認担当", date: today, note: "扉の調整を確認した。", result: "ok" },
  );
  assert.equal(checked.status, "verified");
  assert.equal(getPhoto(checked, "after"), null);
});

const project = seed.projects[0];
const printRows = buildPrintRows(project, seed.areas, [...seed.issues].reverse());

test("提出用一覧は案件内の指摘を採番順に表示", () => {
  const expected = seed.issues.filter((issue) => issue.projectId === project.id);
  assert.equal(printRows.length, expected.length);
  assert.deepEqual(
    printRows.map((row) => row.number),
    expected.map((issue) => String(issue.number).padStart(3, "0")).sort(),
  );
});

test("提出用一覧に階層と日本語の状態を表示", () => {
  assert.ok(printRows.some((row) => row.location.includes(" / ")));
  const statusLabels = ["未着手", "是正中", "是正済み・確認待ち", "確認OK", "保留"];
  assert.ok(printRows.every((row) => statusLabels.includes(row.status)));
});

test("指摘ゼロで提出用一覧を作成できる", () => {
  assert.deepEqual(buildPrintRows(project, seed.areas, []), []);
});

test("BOM付きの日本語CSV", () => {
  const csv = buildCsv(printRows);
  assert.equal(csv.charCodeAt(0), 0xfeff);
  assert.match(csv, /指摘番号/u);
  assert.ok(csv.includes(printRows[0].title));
});

test("CSVはカンマ・引用符・改行を含むセルを維持", () => {
  const title = '洗面, "扉"\n調整';
  const csv = buildCsv([{ ...printRows[0], title }]);
  assert.match(csv, /"洗面, ""扉""\r?\n調整"/u);
});

test("提出用のCSVファイル名に工事名と日付を使用", () => {
  assert.equal(csvFileName("白波工事", today), "手直しリスト_白波工事_2026-11-30.csv");
});

test("CSVファイル名にパス区切りや予約記号を含めない", () => {
  const name = csvFileName('工事/別棟\\付室:*?"<>|', today);
  assert.doesNotMatch(name, /[<>:"/\\|?*]/u);
  assert.ok(name.endsWith("_2026-11-30.csv"));
});
