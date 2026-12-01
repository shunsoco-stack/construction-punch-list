const load = module.require.bind(module);
const assert = load("node:assert/strict");
const { test } = load("node:test");
const source = load("./load-source");

const { areaAncestors, areaPath, upsertArea } = source("areas");
const { recordInspection } = source("inspections");
const {
  appendHistory,
  canTransition,
  createIssue,
  filterIssues,
  replaceIssue,
  transitionIssue,
  transitionOptions,
} = source("issues");
const { upsertProject } = source("projects");
const { issueHref, issuesHref, isStaticNotebook, newIssueHref, printHref, projectHref } =
  source("routes");
const { createSeed } = source("seed");
const { issueStaticParams, projectStaticParams } = source("static-params");
const { remainingByArea, summarizeIssues } = source("stats");

const today = "2026-11-30";
const projectFields = {
  name: "風待ち別棟改修",
  site: "西工区",
  client: "風待ち工房",
  kind: "内装改修",
  handoverDate: "2026-12-05",
};
const project = { id: "trial-project", ...projectFields };
const otherProject = { ...project, id: "trial-annex", name: "風待ち事務所改修" };
const areas = [
  { id: "wing", projectId: project.id, parentId: null, name: "本棟" },
  { id: "floor", projectId: project.id, parentId: "wing", name: "2階" },
  { id: "hall", projectId: project.id, parentId: "floor", name: "廊下" },
  { id: "room", projectId: project.id, parentId: "floor", name: "休憩室" },
  { id: "office", projectId: otherProject.id, parentId: null, name: "事務所" },
];
const issueFields = {
  projectId: project.id,
  areaId: "hall",
  title: "排煙窓 STOP 金物を固定",
  description: "開放時の振れ止めに隙間がある。",
  category: "取付",
  severity: "A",
  foundDate: "2026-11-26",
  reporter: "検査班",
  assignee: "設備班",
  dueDate: "2026-11-29",
};
const issue = {
  ...issueFields,
  id: "trial-issue-hall",
  number: 7,
  status: "open",
  history: [],
  photos: {},
};
const reviewIssue = {
  ...issue,
  id: "trial-issue-room",
  areaId: "room",
  number: 13,
  title: "床見切りを固定",
  description: "段差を解消する。",
  category: "床",
  severity: "B",
  reporter: "内装班",
  assignee: "床施工班",
  status: "review",
  dueDate: today,
};
const verifiedIssue = {
  ...reviewIssue,
  id: "trial-issue-office",
  projectId: otherProject.id,
  areaId: "office",
  number: 20,
  title: "配線の表示",
  status: "verified",
};
const database = {
  version: 1,
  projects: [project, otherProject],
  areas,
  issues: [reviewIssue, verifiedIssue, issue],
};
const historyFields = { date: today, author: "確認班", note: "金物を再確認した。" };

for (const [status, expected] of [
  ["open", ["in-progress", "hold"]],
  ["in-progress", ["review", "hold"]],
  ["review", []],
  ["verified", []],
  ["hold", ["open", "in-progress"]],
]) {
  test("状態変更フォームの選択肢 " + status, () => {
    assert.deepEqual(transitionOptions(status), expected);
  });
}

for (const status of ["", "unknown", "constructor", "__proto__"]) {
  test("未知の状態値を拒否する " + JSON.stringify(status), () => {
    assert.equal(canTransition(status, "open"), false);
    assert.equal(canTransition("open", status), false);
    assert.deepEqual(transitionOptions(status), []);
    assert.throws(() => transitionIssue(issue, status, historyFields), /この状態/);
  });
}

test("変更候補を受け取る側で書き換えても遷移ルールを変更しない", () => {
  transitionOptions("open").push("verified");
  assert.equal(canTransition("open", "verified"), false);
  assert.deepEqual(transitionOptions("open"), ["in-progress", "hold"]);
});

for (const date of ["", "2026-11-25", "2026-11-31", "2026-11-26T00:00:00"]) {
  test("履歴には発見日以降の暦日が必要 " + JSON.stringify(date), () => {
    assert.throws(
      () => appendHistory(issue, { ...historyFields, kind: "comment", date }),
      /発見日以降/,
    );
    assert.deepEqual(issue.history, []);
  });
}

test("発見日のコメントを登録でき、記入者とコメントの前後の余白は除く", () => {
  const updated = appendHistory(issue, {
    kind: "comment",
    date: issue.foundDate,
    author: " 確認班　",
    note: "　当日の追加確認。 ",
  });
  assert.equal(updated.status, issue.status);
  assert.equal(updated.history[0].author, "確認班");
  assert.equal(updated.history[0].note, "当日の追加確認。");
  assert.equal(updated.history[0].date, issue.foundDate);
  assert.deepEqual(issue.history, []);
});

test("白紙のコメントを履歴に追加できない", () => {
  assert.throws(
    () => appendHistory(issue, { ...historyFields, kind: "comment", note: "　 \t" }),
    /コメント/,
  );
});

test("通常の状態変更は任意のメモを空欄にできる", () => {
  const updated = transitionIssue(issue, "in-progress", { ...historyFields, note: "　" });
  assert.equal(updated.history[0].kind, "transition");
  assert.equal(updated.history[0].note, "");
});

test("同じ状態変更を続けて登録できない", () => {
  const updated = transitionIssue(issue, "in-progress", historyFields);
  assert.throws(() => transitionIssue(updated, "in-progress", historyFields), /この状態/);
  assert.equal(updated.history.length, 1);
});

test("確認OKの再送信を拒否し、確認履歴を重複させない", () => {
  const result = { ...historyFields, result: "ok" };
  const updated = recordInspection(reviewIssue, result);
  assert.throws(() => recordInspection(updated, result), /確認待ち/);
  assert.equal(updated.history.length, 1);
});

test("未定義の再確認結果を拒否する", () => {
  assert.throws(
    () => recordInspection(reviewIssue, { ...historyFields, result: "pending" }),
    /確認結果/,
  );
});

test("差し戻しから再是正、再確認OKまでの履歴が順番に残る", () => {
  const before = { ...issue, photos: { before: { kind: "sample", variant: 1 } } };
  const started = transitionIssue(before, "in-progress", historyFields);
  const submitted = transitionIssue(started, "review", historyFields);
  const returned = recordInspection(submitted, {
    ...historyFields,
    note: "　窓枠の固定が不足。 ",
    result: "returned",
  });
  const corrected = transitionIssue(returned, "review", historyFields);
  const verified = recordInspection(corrected, { ...historyFields, note: "", result: "ok" });
  assert.deepEqual(
    verified.history.map(({ kind, status, result }) => [kind, status, result]),
    [
      ["transition", "in-progress", undefined],
      ["transition", "review", undefined],
      ["inspection", "in-progress", "returned"],
      ["transition", "review", undefined],
      ["inspection", "verified", "ok"],
    ],
  );
  assert.equal(verified.history[2].note, "窓枠の固定が不足。");
  assert.equal(verified.status, "verified");
  assert.deepEqual(verified.photos, before.photos);
  assert.equal(new Set(verified.history.map(({ id }) => id)).size, verified.history.length);
  assert.deepEqual(before.history, []);
});

test("確認待ちに進むと再確認残件が増え、確認OKで場所別の残件から外れる", () => {
  const started = transitionIssue(issue, "in-progress", historyFields);
  const submitted = transitionIssue(started, "review", historyFields);
  const verified = recordInspection(submitted, { ...historyFields, result: "ok" });
  assert.equal(summarizeIssues([started], today).review, 0);
  assert.equal(summarizeIssues([submitted], today).review, 1);
  assert.equal(summarizeIssues([verified], today).remaining, 0);
  assert.equal(remainingByArea([submitted], areas).wing, 1);
  assert.equal(remainingByArea([verified], areas).wing, 0);
});

for (const field of ["title", "description", "category", "reporter", "assignee"]) {
  test("指摘登録時に空白だけの必須項目を拒否する " + field, () => {
    assert.throws(() => createIssue(database, { ...issueFields, [field]: "　 \t" }), /入力/);
    assert.equal(database.issues.length, 3);
  });
}

for (const [field, value, message] of [
  ["foundDate", "2026-11-31", /発見日以降/],
  ["dueDate", "", /発見日以降/],
  ["dueDate", "2026-11-25", /発見日以降/],
  ["severity", "a", /重大度/],
  ["areaId", "missing-area", /場所/],
  ["projectId", "missing-project", /案件|場所/],
]) {
  test("不正な指摘登録を拒否する " + field + " / " + JSON.stringify(value), () => {
    assert.throws(() => createIssue(database, { ...issueFields, [field]: value }), message);
  });
}

test("当日期限の指摘を未着手で登録し、番号は同じ現場の最大値を使う", () => {
  const created = createIssue(database, {
    ...issueFields,
    title: "　廊下の金物を確認 ",
    dueDate: issueFields.foundDate,
  });
  assert.equal(created.issue.areaId, "hall");
  assert.equal(created.issue.dueDate, issueFields.foundDate);
  assert.equal(created.issue.title, "廊下の金物を確認");
  assert.equal(created.issue.status, "open");
  assert.equal(created.issue.number, 14);
  assert.deepEqual(created.issue.history, []);
  assert.deepEqual(created.issue.photos, {});
  assert.equal(filterIssues(created.database.issues, { areaId: "hall" }, today).length, 2);
  assert.equal(database.issues.length, 3);
});

test("指摘番号が安全に扱える最大の整数まで採番できる", () => {
  const highNumber = { ...issue, number: Number.MAX_SAFE_INTEGER - 1 };
  const largeDatabase = { ...database, issues: [highNumber] };
  assert.equal(createIssue(largeDatabase, issueFields).issue.number, Number.MAX_SAFE_INTEGER);
});

test("指摘番号が安全に扱える最大の整数を超える場合は登録しない", () => {
  const highNumber = { ...issue, number: Number.MAX_SAFE_INTEGER };
  const largeDatabase = { ...database, issues: [highNumber] };
  assert.throws(() => createIssue(largeDatabase, issueFields), /番号/);
  assert.deepEqual(largeDatabase.issues, [highNumber]);
});

test("場所があっても所属案件が存在しなければ指摘を登録できない", () => {
  const orphanedDatabase = { ...database, projects: [otherProject] };
  assert.throws(() => createIssue(orphanedDatabase, issueFields), /案件/);
});

test("シードに含まれない場所でも指摘を登録できる", () => {
  const withArea = upsertArea(database, {
    projectId: project.id,
    name: "点検通路",
    parentId: "floor",
  });
  const area = withArea.areas.at(-1);
  const created = createIssue(withArea, { ...issueFields, areaId: area.id });
  assert.equal(areaPath(withArea.areas, created.issue.areaId), "本棟 / 2階 / 点検通路");
  assert.equal(remainingByArea(created.database.issues, withArea.areas)[area.id], 1);
});

test("存在しないIDの指摘を置換しても行は追加されない", () => {
  const updated = replaceIssue(database, { ...issue, id: "missing-issue" });
  assert.deepEqual(updated.issues, database.issues);
});

test("指摘の置換は同じIDだけを書き換え、並びと入力データを保つ", () => {
  const replacement = { ...issue, title: "廊下の金物を固定" };
  const updated = replaceIssue(database, replacement);
  assert.deepEqual(updated.issues, [reviewIssue, verifiedIssue, replacement]);
  assert.deepEqual(database.issues, [reviewIssue, verifiedIssue, issue]);
});

for (const [filters, expected] of [
  [{ query: "　ｓＴｏＰ " }, [issue.id]],
  [{ query: "振れ止め" }, [issue.id]],
  [{ query: "廊下にない指摘" }, []],
  [{ query: "取付" }, [issue.id]],
  [{ query: "検査班" }, [issue.id]],
  [{ query: "床施工班" }, [reviewIssue.id, verifiedIssue.id]],
  [{ query: "2階 / 廊下" }, [issue.id]],
  [{ query: "００７" }, [issue.id]],
  [{ query: "　 \t" }, database.issues.map(({ id }) => id)],
  [{ query: "固定", projectId: project.id }, [reviewIssue.id, issue.id]],
  [{ query: "固定", status: "review", areaId: "floor" }, [reviewIssue.id]],
  [{ query: "固定", status: "verified" }, []],
  [{ query: "固定", overdue: true }, [issue.id]],
  [{ assignee: "施工班" }, []],
  [{ areaId: "missing-area" }, []],
  [{ projectId: "missing-project" }, []],
]) {
  test("キーワードと絞り込みを併用する " + JSON.stringify(filters), () => {
    const result = filterIssues(database.issues, filters, today, areas);
    assert.deepEqual(
      result.map(({ id }) => id),
      expected,
    );
    assert.deepEqual(database.issues, [reviewIssue, verifiedIssue, issue]);
  });
}

test("日付の初期化前は期限超過フィルターに該当しない", () => {
  assert.deepEqual(filterIssues(database.issues, { overdue: true }, "", areas), []);
});

test("知らない場所IDの階層と表示名は空で返る", () => {
  assert.deepEqual(areaAncestors(areas, "missing-area"), []);
  assert.equal(areaPath(areas, "missing-area"), "");
});

test("親IDの参照先が欠けた場所でも辿れる範囲を返す", () => {
  const orphan = { ...areas[2], parentId: "missing-area" };
  assert.equal(areaPath([orphan], orphan.id), "廊下");
});

test("循環する場所の階層でも同じIDを二度数えない", () => {
  const loop = [{ ...areas[0], parentId: "floor" }, areas[1], areas[2]];
  assert.deepEqual(
    areaAncestors(loop, "hall").map(({ id }) => id),
    ["hall", "floor", "wing"],
  );
  assert.deepEqual(remainingByArea([issue], loop), { wing: 1, floor: 1, hall: 1 });
});

const areaFields = { projectId: project.id, name: "試験区画", parentId: "floor" };

for (const [fields, id, message] of [
  [{ name: "　" }, undefined, /場所の名前/],
  [{ projectId: "missing-project" }, undefined, /案件/],
  [{ parentId: "missing-area" }, undefined, /上位の場所/],
  [{ parentId: "office" }, undefined, /上位の場所/],
  [{ name: " 廊下 " }, undefined, /同じ階層/],
  [{}, "missing-area", /場所が見つかりません/],
  [{}, "office", /場所が見つかりません/],
  [{ parentId: "floor" }, "floor", /上位の場所/],
  [{ parentId: "hall" }, "wing", /上位の場所/],
]) {
  test("不正な場所の保存を拒否する " + JSON.stringify([fields, id]), () => {
    assert.throws(() => upsertArea(database, { ...areaFields, ...fields }, id), message);
    assert.equal(database.areas.length, 5);
  });
}

test("親が異なる場所には同じ名前を登録できる", () => {
  const updated = upsertArea(database, { ...areaFields, name: " 廊下 ", parentId: "wing" });
  const added = updated.areas.at(-1);
  assert.equal(added.name, "廊下");
  assert.equal(areaPath(updated.areas, added.id), "本棟 / 廊下");
  assert.equal(areaPath(updated.areas, "hall"), "本棟 / 2階 / 廊下");
});

test("場所の名称を変更しても既存指摘と親子関係を保つ", () => {
  const updated = upsertArea(database, { ...areaFields, name: "3階", parentId: "wing" }, "floor");
  assert.equal(areaPath(updated.areas, "hall"), "本棟 / 3階 / 廊下");
  assert.equal(filterIssues(updated.issues, { areaId: "floor" }, today, updated.areas).length, 2);
  assert.equal(areaPath(database.areas, "hall"), "本棟 / 2階 / 廊下");
});

for (const [field, value, message] of [
  ["name", "　", /工事名/],
  ["site", "", /現場/],
  ["client", " ", /施主/],
  ["kind", "\t", /種別/],
  ["handoverDate", "2026-02-29", /引き渡し予定日/],
]) {
  test("案件入力の不備を拒否する " + field, () => {
    assert.throws(() => upsertProject(database, { ...projectFields, [field]: value }), message);
  });
}

test("存在しない案件IDを更新できない", () => {
  assert.throws(() => upsertProject(database, projectFields, "missing-project"), /案件/);
});

test("案件を新規登録すると空白を除いた名前と新しいIDを付与する", () => {
  const updated = upsertProject(database, { ...projectFields, name: "　風待ち倉庫改修 " });
  const added = updated.projects.at(-1);
  assert.equal(added.name, "風待ち倉庫改修");
  assert.ok(added.id && !database.projects.some(({ id }) => id === added.id));
  assert.equal(updated.projects.length, database.projects.length + 1);
});

test("案件の情報を更新しても同じIDで場所と指摘を参照できる", () => {
  const updated = upsertProject(database, { ...projectFields, site: "北工区" }, project.id);
  assert.equal(updated.projects[0].id, project.id);
  assert.equal(updated.projects[0].site, "北工区");
  assert.equal(updated.areas.filter(({ projectId }) => projectId === project.id).length, 4);
  assert.equal(filterIssues(updated.issues, { projectId: project.id }, today).length, 2);
  assert.equal(database.projects[0].site, "西工区");
});

for (const [href, screen, path] of [
  [projectHref, "project", "/projects/{id}"],
  [issuesHref, "issues", "/projects/{id}/issues"],
  [newIssueHref, "new", "/projects/{id}/issues/new"],
  [printHref, "print", "/projects/{id}/print"],
  [issueHref, "issue", "/issues/{id}"],
]) {
  test("シード外のIDをURLに安全に渡す " + screen, () => {
    const id = "追加/区画?記号#";
    const encoded = encodeURIComponent(id);
    const expected = isStaticNotebook
      ? "/open/?screen=" + screen + "&id=" + encoded
      : path.replace("{id}", encoded);
    assert.equal(href(id), expected);
  });
}

test("静的に用意する案件URLはシードの案件IDを網羅する", () => {
  const seed = createSeed(new Date("2026-11-30T15:00:00.000Z"));
  assert.deepEqual(
    projectStaticParams()
      .map(({ id }) => id)
      .sort(),
    seed.projects.map(({ id }) => id).sort(),
  );
});

test("静的に用意する指摘URLはシードの指摘IDを網羅する", () => {
  const seed = createSeed(new Date("2026-11-30T15:00:00.000Z"));
  assert.deepEqual(
    issueStaticParams()
      .map(({ id }) => id)
      .sort(),
    seed.issues.map(({ id }) => id).sort(),
  );
});
