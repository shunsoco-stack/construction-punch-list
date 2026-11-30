import { parseBackup } from "./backup";
import { createSeed } from "./seed";
import type { Database } from "./types";

export const STORAGE_KEY = "cpl:v1";

export function writeDatabase(storage: Storage, database: Database): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(database));
}

export function readDatabase(storage: Storage, now: Date) {
  const saved = storage.getItem(STORAGE_KEY);
  if (saved !== null) {
    try {
      return { database: parseBackup(saved), notice: "", needsWrite: false };
    } catch {
      return {
        database: createSeed(now),
        notice: "保存データを読み取れなかったため、既定のデモデータに戻しました。",
        needsWrite: true,
      };
    }
  }
  return { database: createSeed(now), notice: "", needsWrite: true };
}
