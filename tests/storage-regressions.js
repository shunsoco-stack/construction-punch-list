const load = module.require.bind(module);
const assert = load("node:assert/strict");
const { test } = load("node:test");
const source = load("./load-source");

const { BackupValidationError, serializeBackup } = source("backup");
const { createSeed } = source("seed");
const { readDatabase, restoreBackup, STORAGE_KEY, writeDatabase } = source("storage");

const now = new Date("2026-12-01T03:00:00.000Z");
const rolledBack = new Date("2026-11-01T03:00:00.000Z");
const seed = createSeed(now);

function storageWith(raw, failure) {
  const values = new Map();
  if (raw !== null) values.set(STORAGE_KEY, raw);
  const writes = [];
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem(key, value) {
      writes.push([key, value]);
      if (failure) throw failure;
      values.set(key, value);
    },
  };
  return { storage, writes };
}

test("初回は現在の日付を使ったデモを返し、読み込み自体では書き込まない", () => {
  const { storage, writes } = storageWith(null);
  assert.deepEqual(readDatabase(storage, now), { database: seed, source: "missing" });
  assert.deepEqual(writes, []);
});

test("時計の巻き戻り後も発見日と履歴が未来になる保存データを保持する", () => {
  const database = structuredClone(seed);
  database.projects[0].name = "前回の作業で登録した工事";
  const cutoff = "2026-11-01";
  assert.ok(database.issues.some((issue) => issue.foundDate > cutoff));
  assert.ok(database.issues.some((issue) => issue.history.some((entry) => entry.date > cutoff)));
  const original = serializeBackup(database);
  const { storage, writes } = storageWith(original);
  assert.deepEqual(readDatabase(storage, rolledBack), { database, source: "saved" });
  assert.equal(storage.getItem(STORAGE_KEY), original);
  assert.deepEqual(writes, []);
});

test("時計が進んだ後もデモを作り直さず既存の期限を維持する", () => {
  const { storage, writes } = storageWith(serializeBackup(seed));
  const later = new Date("2027-12-01T03:00:00.000Z");
  assert.deepEqual(readDatabase(storage, later), { database: seed, source: "saved" });
  assert.deepEqual(writes, []);
});

test("空のデータベースも登録済みの保存データとして扱う", () => {
  const database = { version: 1, projects: [], areas: [], issues: [] };
  const { storage, writes } = storageWith(serializeBackup(database));
  assert.deepEqual(readDatabase(storage, now), { database, source: "saved" });
  assert.deepEqual(writes, []);
});

const invalidSavedData = [
  ["空文字", ""],
  ["空白文字", " \t\r\n"],
  ["途中で切れたJSON", '{"version":1,'],
  ["null", "null"],
  ["配列", "[]"],
  ["未対応のバージョン", serializeBackup({ ...seed, version: 2 })],
  ["未知の状態", serializeBackup({ ...seed, issues: [{ ...seed.issues[0], status: "unknown" }] })],
  [
    "継承プロパティと同名の状態",
    serializeBackup({ ...seed, issues: [{ ...seed.issues[0], status: "constructor" }] }),
  ],
  [
    "存在しない場所",
    serializeBackup({ ...seed, issues: [{ ...seed.issues[0], areaId: "missing-area" }] }),
  ],
];

for (const [name, original] of invalidSavedData) {
  test("壊れた保存内容は元の文字列を保持して復旧待ちにする " + name, () => {
    const { storage, writes } = storageWith(original);
    assert.deepEqual(readDatabase(storage, rolledBack), {
      database: createSeed(rolledBack),
      source: "invalid",
    });
    assert.equal(storage.getItem(STORAGE_KEY), original);
    assert.deepEqual(writes, []);
  });
}

test("保存先へのアクセス拒否を保存データの破損として扱わない", () => {
  const denied = new DOMException("Access denied", "SecurityError");
  assert.throws(
    () =>
      readDatabase(
        {
          getItem: () => {
            throw denied;
          },
        },
        now,
      ),
    (error) => error === denied,
  );
});

test("保存後に同じデータベースを読み込める", () => {
  const { storage, writes } = storageWith(null);
  writeDatabase(storage, seed);
  assert.deepEqual(writes, [[STORAGE_KEY, JSON.stringify(seed)]]);
  assert.deepEqual(readDatabase(storage, now), { database: seed, source: "saved" });
});

for (const [name, json] of invalidSavedData) {
  test("不正なバックアップで唯一の保存内容を消さない " + name, () => {
    const original = serializeBackup(seed);
    const { storage, writes } = storageWith(original);
    assert.throws(() => restoreBackup(storage, json), BackupValidationError);
    assert.deepEqual(writes, []);
    assert.equal(storage.getItem(STORAGE_KEY), original);
  });
}

test("正常なバックアップはBOM付きでも復元できる", () => {
  const { storage, writes } = storageWith("壊れた保存内容");
  const restored = restoreBackup(storage, "\uFEFF" + serializeBackup(seed));
  assert.deepEqual(restored, seed);
  assert.deepEqual(writes, [[STORAGE_KEY, JSON.stringify(seed)]]);
  assert.deepEqual(readDatabase(storage, now), { database: seed, source: "saved" });
});

test("バックアップ復元時の保存容量不足で既存データを維持する", () => {
  const original = serializeBackup(seed);
  const failure = new DOMException("Storage full", "QuotaExceededError");
  const { storage, writes } = storageWith(original, failure);
  const replacement = serializeBackup(createSeed(rolledBack));
  assert.throws(
    () => restoreBackup(storage, replacement),
    (error) => error === failure,
  );
  assert.equal(writes.length, 1);
  assert.equal(storage.getItem(STORAGE_KEY), original);
});
