import { BackupValidationError, parseBackup } from "./backup";
import { createSeed } from "./seed";
import type { Database } from "./types";

export const STORAGE_KEY = "cpl:v1";

export function writeDatabase(storage: Pick<Storage, "setItem">, database: Database): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(database));
}

export function restoreBackup(storage: Pick<Storage, "setItem">, json: string): Database {
  const database = parseBackup(json);
  writeDatabase(storage, database);
  return database;
}

export function readDatabase(
  storage: Pick<Storage, "getItem">,
  now: Date,
): { database: Database; source: "saved" | "missing" | "invalid" } {
  const saved = storage.getItem(STORAGE_KEY);
  if (saved === null) return { database: createSeed(now), source: "missing" };
  try {
    return { database: parseBackup(saved), source: "saved" };
  } catch (problem) {
    if (!(problem instanceof BackupValidationError)) throw problem;
    return { database: createSeed(now), source: "invalid" };
  }
}
