"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { BackupValidationError } from "@/lib/backup";
import { todayInJapan } from "@/lib/dates";
import { createSeed } from "@/lib/seed";
import { readDatabase, restoreBackup, STORAGE_KEY, writeDatabase } from "@/lib/storage";
import type { Database } from "@/lib/types";

type Notebook = {
  database: Database | null;
  today: string;
  notice: string;
  recoveryRequired: boolean;
  save: (next: Database) => boolean;
  update: (change: (current: Database) => Database) => boolean;
  restore: (json: string) => boolean;
  reset: () => boolean;
  clearNotice: () => void;
};

const NotebookContext = createContext<Notebook | null>(null);
const recoveryNotice =
  "この端末の保存データを読み取れません。保存内容を保持したままデモを表示しています。バックアップ画面でファイルを復元するか、デモデータに戻してください。";
const temporaryNotice =
  "この端末の保存先を利用できません。変更はページを開いている間だけ保持されます。必要に応じてバックアップを書き出してください。";

export function NotebookProvider({ children }: { children: ReactNode }) {
  const [database, setDatabase] = useState<Database | null>(null);
  const [today, setToday] = useState("");
  const [notice, setNotice] = useState("");
  const [recoveryRequired, setRecoveryRequired] = useState(false);
  const currentDatabase = useRef<Database | null>(null);
  const recovering = useRef(false);
  const temporary = useRef(false);

  useEffect(() => {
    const now = new Date();
    const updateDate = () => setToday(todayInJapan(new Date()));
    let initial: Database;
    let invalid = false;
    let unavailable = false;
    try {
      const loaded = readDatabase(window.localStorage, now);
      initial = loaded.database;
      invalid = loaded.source === "invalid";
      if (loaded.source === "missing") writeDatabase(window.localStorage, initial);
    } catch {
      initial = createSeed(now);
      unavailable = true;
    }

    const initialize = window.setTimeout(() => {
      currentDatabase.current = initial;
      recovering.current = invalid;
      temporary.current = unavailable;
      setDatabase(initial);
      setToday(todayInJapan(now));
      setRecoveryRequired(invalid);
      setNotice(invalid ? recoveryNotice : unavailable ? temporaryNotice : "");
    }, 0);

    function sync(event: StorageEvent) {
      if (event.key !== STORAGE_KEY && event.key !== null) return;
      try {
        if (event.storageArea !== window.localStorage) return;
        const loaded = readDatabase(window.localStorage, new Date());
        window.clearTimeout(initialize);
        if (currentDatabase.current === null) setToday(todayInJapan(new Date()));
        const wasRecovering = recovering.current || temporary.current;
        recovering.current = loaded.source === "invalid";
        temporary.current = false;
        currentDatabase.current = loaded.database;
        setDatabase(loaded.database);
        setRecoveryRequired(recovering.current);
        if (recovering.current || wasRecovering) {
          setNotice(recovering.current ? recoveryNotice : "");
        }
      } catch {
        setNotice("別のタブでの変更を読み取れませんでした。");
      }
    }

    const timer = window.setInterval(updateDate, 30_000);
    window.addEventListener("focus", updateDate);
    window.addEventListener("storage", sync);
    return () => {
      window.clearTimeout(initialize);
      window.clearInterval(timer);
      window.removeEventListener("focus", updateDate);
      window.removeEventListener("storage", sync);
    };
  }, []);

  function persist(write: () => Database) {
    let next: Database;
    try {
      next = write();
    } catch (problem) {
      if (problem instanceof BackupValidationError) throw problem;
      const quotaExceeded =
        problem instanceof DOMException && problem.name === "QuotaExceededError";
      setNotice(
        quotaExceeded
          ? "ブラウザの保存容量が足りないため、変更を保存できませんでした。登録する写真を減らしてから再試行してください。"
          : "この端末に変更を保存できませんでした。ブラウザのサイトデータの保存設定を確認してから再試行してください。",
      );
      return false;
    }
    recovering.current = false;
    temporary.current = false;
    setRecoveryRequired(false);
    currentDatabase.current = next;
    setDatabase(next);
    setNotice("");
    return true;
  }

  function save(next: Database) {
    if (recovering.current) {
      setNotice(recoveryNotice);
      return false;
    }
    if (temporary.current) {
      currentDatabase.current = next;
      setDatabase(next);
      setNotice(temporaryNotice);
      return true;
    }
    return persist(() => {
      writeDatabase(window.localStorage, next);
      return next;
    });
  }

  function update(change: (current: Database) => Database) {
    return currentDatabase.current ? save(change(currentDatabase.current)) : false;
  }

  function restore(json: string) {
    return persist(() => restoreBackup(window.localStorage, json));
  }

  function reset() {
    const resetSaved = persist(() => {
      const seed = createSeed(new Date());
      writeDatabase(window.localStorage, seed);
      return seed;
    });
    if (resetSaved) setNotice("既定のデモデータに戻しました。");
    return resetSaved;
  }

  return (
    <NotebookContext.Provider
      value={{
        database,
        today,
        notice,
        recoveryRequired,
        save,
        update,
        restore,
        reset,
        clearNotice: () => setNotice(""),
      }}
    >
      {children}
    </NotebookContext.Provider>
  );
}

export function useNotebook() {
  const notebook = useContext(NotebookContext);
  if (!notebook) throw new Error("NotebookProvider is missing");
  return notebook;
}
