const load = module.require.bind(module);
const assert = load("node:assert/strict");
const { test } = load("node:test");
const source = load("./load-source");

const { addDays, isDate, todayInJapan } = source("dates");
const { isOverdue } = source("issues");
const { createSeed } = source("seed");

const instants = [
  ["2026-11-30T14:59:59.999Z", "2026-11-30"],
  ["2026-11-30T15:00:00.000Z", "2026-12-01"],
  ["2026-11-30T15:37:38.000Z", "2026-12-01"],
  ["2026-12-31T15:00:03.000Z", "2027-01-01"],
  ["2028-02-28T15:05:00.000Z", "2028-02-29"],
  ["2028-02-29T14:59:59.999Z", "2028-02-29"],
  ["2031-04-30T15:00:01.000Z", "2031-05-01"],
];

for (const [instant, date] of instants) {
  test("日本時間の日付 " + instant, () => {
    assert.equal(todayInJapan(new Date(instant)), date);
  });

  test("シードの発見日・履歴が未来にならない " + instant, () => {
    const seed = createSeed(new Date(instant));
    assert.ok(seed.issues.some((issue) => issue.history.length > 0));

    for (const issue of seed.issues) {
      assert.ok(isDate(issue.foundDate), issue.id);
      assert.ok(issue.foundDate <= date, issue.id);
      for (const entry of issue.history) {
        assert.ok(isDate(entry.date), entry.id);
        assert.ok(entry.date >= issue.foundDate && entry.date <= date, entry.id);
      }
    }
  });
}

for (const [date, offset, expected] of [
  ["2026-11-30", 0, "2026-11-30"],
  ["2026-11-30", 1, "2026-12-01"],
  ["2026-12-01", -1, "2026-11-30"],
  ["2026-01-01", -1, "2025-12-31"],
  ["2026-12-31", 1, "2027-01-01"],
  ["2028-02-28", 1, "2028-02-29"],
  ["2028-02-29", 1, "2028-03-01"],
  ["2027-03-01", -1, "2027-02-28"],
  ["2026-08-01", -32, "2026-06-30"],
]) {
  test("暦の日付を移動 " + date + " / " + offset, () => {
    assert.equal(addDays(date, offset), expected);
  });
}

for (const [value, valid] of [
  ["2026-01-01", true],
  ["2026-12-31", true],
  ["2028-02-29", true],
  ["2100-02-29", false],
  ["2026-02-29", false],
  ["2026-04-31", false],
  ["2026-13-01", false],
  ["2026-01-00", false],
  ["2026-1-01", false],
  ["2026-01-1", false],
  ["2026-11-30T00:00:00", false],
  [" 2026-11-30", false],
  [null, false],
  [20261130, false],
]) {
  test("暦の日付を検証 " + JSON.stringify(value), () => {
    assert.equal(isDate(value), valid);
  });
}

const seedDate = new Date("2026-11-30T15:00:00.000Z");
const seed = createSeed(seedDate);
const today = "2026-12-01";

test("シードの案件と指摘数が指定範囲内", () => {
  assert.equal(seed.projects.length, 2);
  assert.ok(seed.issues.length >= 20 && seed.issues.length <= 35);
  assert.notEqual(seed.projects[0].kind, seed.projects[1].kind);
});

test("案件ごとに複数の部屋と場所がある", () => {
  for (const project of seed.projects) {
    const projectAreas = seed.areas.filter((area) => area.projectId === project.id);
    const rooms = projectAreas.filter((area) => {
      const floor = projectAreas.find((candidate) => candidate.id === area.parentId);
      return floor?.parentId && projectAreas.some((candidate) => candidate.id === floor.parentId);
    });
    assert.ok(rooms.length >= 2, project.id);
  }
});

test("全指摘が同じ案件の場所を参照する", () => {
  for (const issue of seed.issues) {
    const matchingArea = seed.areas.find((area) => area.id === issue.areaId);
    assert.equal(matchingArea?.projectId, issue.projectId, issue.id);
  }
});

test("同じ場所に複数の指摘がある", () => {
  assert.ok(new Set(seed.issues.map((issue) => issue.areaId)).size < seed.issues.length);
});

test("状態がすべて登場し、確認待ちが複数ある", () => {
  const statuses = seed.issues.map((issue) => issue.status);
  assert.deepEqual(
    new Set(statuses),
    new Set(["open", "in-progress", "review", "verified", "hold"]),
  );
  assert.ok(statuses.filter((status) => status === "review").length >= 2);
  assert.ok(statuses.filter((status) => status === "verified").length >= 2);
});

test("期限に超過、直近、先の日がある", () => {
  const active = seed.issues.filter((issue) => issue.status !== "verified");
  assert.ok(active.filter((issue) => isOverdue(issue, today)).length >= 2);
  assert.ok(active.some((issue) => today <= issue.dueDate && issue.dueDate <= addDays(today, 3)));
  assert.ok(active.some((issue) => issue.dueDate > addDays(today, 7)));
});

test("差し戻し履歴が1〜2件あり、それぞれの理由が読める", () => {
  const returned = seed.issues
    .flatMap((issue) => issue.history)
    .filter((entry) => entry.result === "returned");
  assert.ok(returned.length >= 1 && returned.length <= 2);
  assert.ok(returned.every((entry) => entry.note.trim().length > 3));
});

for (const field of ["title", "description"]) {
  test("個別の内容を再利用しない " + field, () => {
    const values = seed.issues.map((issue) => issue[field]);
    assert.equal(new Set(values).size, values.length);
    assert.ok(values.every((value) => value.trim().length > 3));
  });
}

test("メモとコメントを再利用しない", () => {
  const notes = seed.issues
    .flatMap((issue) => issue.history)
    .map((entry) => entry.note.trim())
    .filter(Boolean);
  assert.ok(notes.length >= 3);
  assert.equal(new Set(notes).size, notes.length);
});

function repeatsPattern(items) {
  for (let period = 1; period <= Math.floor(items.length / 2); period += 1) {
    if (items.every((item, index) => item === items[index % period])) {
      return true;
    }
  }

  return false;
}

for (const field of ["areaId", "dueDate", "category", "status"]) {
  test("指摘の並びが単純に循環しない " + field, () => {
    for (const project of seed.projects) {
      const values = seed.issues
        .filter((issue) => issue.projectId === project.id)
        .map((issue) => issue[field]);
      assert.equal(repeatsPattern(values), false, project.id);
    }
  });
}

test("発見者の初出が一般的な名字のランキング順にならない", () => {
  const highRanked = [
    "佐藤",
    "鈴木",
    "高橋",
    "田中",
    "伊藤",
    "渡辺",
    "山本",
    "中村",
    "小林",
    "加藤",
  ];
  const names = [...new Set(seed.issues.map((issue) => issue.reporter))];
  const ranks = names
    .map((name) => highRanked.findIndex((surname) => name.startsWith(surname)))
    .filter((rank) => rank >= 0);
  assert.ok(names.length >= 4);
  assert.ok(ranks.length < 4 || ranks.some((rank, index) => index > 0 && rank < ranks[index - 1]));
});

test("発見日・履歴・期限・引き渡し予定日を日本時間の日付に連動させる", () => {
  const tomorrow = createSeed(new Date("2026-12-01T15:00:00.000Z"));

  for (const project of seed.projects) {
    const next = tomorrow.projects.find((candidate) => candidate.id === project.id);
    assert.equal(next.handoverDate, addDays(project.handoverDate, 1));
  }

  for (const issue of seed.issues) {
    const next = tomorrow.issues.find((candidate) => candidate.id === issue.id);
    assert.equal(next.foundDate, addDays(issue.foundDate, 1));
    assert.equal(next.dueDate, addDays(issue.dueDate, 1));
    assert.deepEqual(
      next.history.map((entry) => entry.date),
      issue.history.map((entry) => addDays(entry.date, 1)),
    );
  }
});

test("案件ごとのシードの指摘番号が連番になる", () => {
  for (const project of seed.projects) {
    const numbers = seed.issues
      .filter((issue) => issue.projectId === project.id)
      .map((issue) => issue.number)
      .sort((first, second) => first - second);
    assert.deepEqual(
      numbers,
      Array.from({ length: numbers.length }, (_, index) => index + 1),
    );
  }
});
