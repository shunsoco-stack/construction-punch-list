const load = module.require.bind(module);
const assert = load("node:assert/strict");
const { test } = load("node:test");
const source = load("./load-source");

const { areaPath } = source("areas");
const { recordInspection } = source("inspections");
const { canTransition, createIssue, filterIssues, isOverdue, issueNumber, transitionIssue } =
  source("issues");
const { isCritical } = source("severity");
const { remainingByArea, summarizeIssues } = source("stats");

const today = "2026-11-30";
const yesterday = "2026-11-29";
const tomorrow = "2026-12-01";
const project = {
  id: "project",
  name: "白波の試験工事",
  site: "試験区画",
  client: "施主役",
  kind: "改修",
  handoverDate: "2026-12-10",
};

const baseFields = {
  projectId: project.id,
  areaId: "wash",
  title: "洗面台の扉を調整",
  description: "閉じた状態の目地をそろえる。",
  category: "建具",
  severity: "A",
  foundDate: "2026-11-25",
  reporter: "発見担当",
  assignee: "建具担当",
  dueDate: today,
};

const baseIssue = {
  ...baseFields,
  id: "first",
  number: 1,
  status: "open",
  history: [],
  photos: {},
};

const details = { date: today, author: "確認担当", note: "蝶番の浮きが残っている。" };

const allowed = {
  open: ["in-progress", "hold"],
  "in-progress": ["review", "hold"],
  review: ["verified", "in-progress"],
  verified: [],
  hold: ["open", "in-progress"],
};

for (const [from, destinations] of Object.entries(allowed)) {
  for (const to of Object.keys(allowed)) {
    const expected = destinations.includes(to);

    test("遷移規則 " + from + " → " + to + " は " + expected, () => {
      assert.equal(canTransition(from, to), expected);
    });

    test("指摘を更新 " + from + " → " + to, () => {
      const original = { ...baseIssue, status: from };
      if (!expected || to === "verified") {
        assert.throws(() => transitionIssue(original, to, details));
        return;
      }

      const updated = transitionIssue(original, to, details);
      assert.equal(updated.status, to);
      assert.equal(original.status, from);
      assert.equal(original.history.length, 0);
      assert.equal(updated.history.length, 1);
      assert.equal(updated.history[0].date, details.date);
      assert.equal(updated.history[0].author, details.author);
      assert.equal(updated.history[0].note, details.note);
    });
  }
}

for (const note of ["", "  ", "\t\n", "　"]) {
  test("差し戻しに理由が必要 " + JSON.stringify(note), () => {
    const pending = { ...baseIssue, status: "review" };
    assert.throws(() => transitionIssue(pending, "in-progress", { ...details, note }));
    assert.throws(() => recordInspection(pending, { ...details, note, result: "returned" }));
  });
}

test("状態変更には記録者が必要", () => {
  assert.throws(() => transitionIssue(baseIssue, "in-progress", { ...details, author: " " }));
});

for (const [result, destination] of [
  ["ok", "verified"],
  ["returned", "in-progress"],
]) {
  for (const status of Object.keys(allowed)) {
    test("再確認 " + status + " / " + result, () => {
      const previous = { ...baseIssue, status };
      if (status !== "review") {
        assert.throws(() => recordInspection(previous, { ...details, result }));
        return;
      }

      const updated = recordInspection(previous, { ...details, result });
      assert.equal(updated.status, destination);
      assert.equal(previous.status, "review");
      assert.equal(updated.history.length, 1);
      assert.equal(previous.history.length, 0);
      const [entry] = updated.history;
      assert.equal(entry.kind, "inspection");
      assert.equal(entry.result, result);
      assert.equal(entry.note, details.note);
      assert.equal(entry.author, details.author);
      assert.equal(entry.date, details.date);
    });
  }
}

test("再確認には確認者が必要", () => {
  const pending = { ...baseIssue, status: "review" };
  assert.throws(() => recordInspection(pending, { ...details, author: "", result: "ok" }));
});

for (const status of Object.keys(allowed)) {
  for (const dueDate of [yesterday, today, tomorrow]) {
    test("期限超過 " + status + " / " + dueDate, () => {
      const issue = { ...baseIssue, status, dueDate };
      assert.equal(isOverdue(issue, today), status !== "verified" && dueDate === yesterday);
    });
  }

  for (const severity of ["A", "B", "C"]) {
    test("引き渡し前のA残件 " + status + " / " + severity, () => {
      assert.equal(
        isCritical({ ...baseIssue, status, severity }),
        status !== "verified" && severity === "A",
      );
    });
  }
}

const secondProject = { ...project, id: "second", name: "第2試験工事" };

const areas = [
  { id: "main", projectId: project.id, name: "1号棟", parentId: null },
  { id: "floor", projectId: project.id, name: "3階", parentId: "main" },
  { id: "room", projectId: project.id, name: "301号室", parentId: "floor" },
  { id: "wash", projectId: project.id, name: "洗面", parentId: "room" },
  { id: "annex", projectId: project.id, name: "共用部", parentId: "main" },
  { id: "empty", projectId: project.id, name: "物置", parentId: "floor" },
  { id: "other", projectId: secondProject.id, name: "離れ", parentId: null },
];

const issues = [
  { ...baseIssue, dueDate: yesterday },
  { ...baseIssue, id: "second", number: 2, status: "review", areaId: "room", severity: "B" },
  { ...baseIssue, id: "third", number: 3, status: "verified", dueDate: yesterday },
  {
    ...baseIssue,
    id: "fourth",
    number: 4,
    status: "hold",
    areaId: "annex",
    severity: "C",
    assignee: "外構担当",
    dueDate: tomorrow,
  },
  {
    ...baseIssue,
    id: "fifth",
    projectId: secondProject.id,
    status: "in-progress",
    areaId: "other",
    assignee: "内装担当",
    dueDate: yesterday,
  },
];

const database = { version: 1, projects: [project, secondProject], areas, issues };

test("棟・階・部屋・場所を順に表示", () => {
  assert.equal(areaPath(areas, "wash"), "1号棟 / 3階 / 301号室 / 洗面");
});

for (const [filters, expectedIds] of [
  [{}, ["first", "second", "third", "fourth", "fifth"]],
  [{ projectId: project.id }, ["first", "second", "third", "fourth"]],
  [{ areaId: "floor" }, ["first", "second", "third"]],
  [{ areaId: "wash" }, ["first", "third"]],
  [{ areaId: "empty" }, []],
  [{ severity: "B" }, ["second"]],
  [{ status: "hold" }, ["fourth"]],
  [{ assignee: "内装担当" }, ["fifth"]],
  [{ overdue: true }, ["first", "fifth"]],
  [{ projectId: secondProject.id, assignee: "建具担当" }, []],
  [{ projectId: project.id, areaId: "room", severity: "A", overdue: true }, ["first"]],
]) {
  test("指摘の絞り込み " + JSON.stringify(filters), () => {
    const filtered = filterIssues(issues, filters, today, areas).map((issue) => issue.id);
    assert.deepEqual(new Set(filtered), new Set(expectedIds));
  });
}

for (const [areaId, expected] of Object.entries({
  main: 3,
  floor: 2,
  room: 2,
  wash: 1,
  annex: 1,
  empty: 0,
  other: 1,
})) {
  test("場所別の残件数 " + areaId, () => {
    assert.equal(remainingByArea(issues, areas)[areaId], expected);
  });
}

test("案件横断の件数を集計", () => {
  const stats = summarizeIssues(issues, today);
  assert.equal(stats.total, 5);
  assert.equal(stats.remaining, 4);
  assert.equal(stats.overdue, 2);
  assert.equal(stats.review, 1);
  assert.equal(stats.critical, 2);
  assert.deepEqual(stats.bySeverity, { A: 2, B: 1, C: 1 });
  assert.deepEqual({ ...stats.byAssignee }, { 建具担当: 2, 外構担当: 1, 内装担当: 1 });
});

test("指摘ゼロでも集計できる", () => {
  const stats = summarizeIssues([], today);
  assert.equal(stats.total, 0);
  assert.equal(stats.remaining, 0);
  assert.equal(stats.overdue, 0);
  assert.equal(stats.review, 0);
  assert.equal(stats.critical, 0);
});

test("指摘番号を案件内で採番", () => {
  const first = createIssue(database, baseFields);
  const second = createIssue(first.database, {
    ...baseFields,
    projectId: secondProject.id,
    areaId: "other",
  });
  assert.equal(first.issue.number, 5);
  assert.equal(second.issue.number, 2);
  assert.equal(first.issue.status, "open");
  assert.notEqual(first.issue.id, second.issue.id);
  assert.equal(database.issues.length, 5);
});

test("別の案件の場所には指摘を登録できない", () => {
  assert.throws(() => createIssue(database, { ...baseFields, areaId: "other" }));
});

for (const [number, displayed] of [
  [1, "001"],
  [12, "012"],
  [999, "999"],
  [1000, "1000"],
]) {
  test("提出用の指摘番号 " + number, () => {
    assert.equal(issueNumber(number), displayed);
  });
}
