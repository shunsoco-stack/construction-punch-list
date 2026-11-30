"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { todayInJapan } from "@/lib/dates";
import { createSeed } from "@/lib/seed";
import { readDatabase, STORAGE_KEY, writeDatabase } from "@/lib/storage";
import type { Database } from "@/lib/types";

type Notebook = {
  database: Database | null;
  today: string;
  notice: string;
  save: (next: Database) => boolean;
  update: (change: (current: Database) => Database) => boolean;
  reset: () => boolean;
  clearNotice: () => void;
};

const NotebookContext = createContext<Notebook | null>(null);

export function NotebookProvider({ children }: { children: ReactNode }) {
  const [database, setDatabase] = useState<Database | null>(null);
  const [today, setToday] = useState("");
  const [notice, setNotice] = useState("");
  const currentDatabase = useRef<Database | null>(null);
  const temporary = useRef(false);

  useEffect(() => {
    const now = new Date();
    const updateDate = () => setToday(todayInJapan(new Date()));
    let initial: Database;
    let message = "";
    try {
      const loaded = readDatabase(window.localStorage, now);
      initial = loaded.database;
      message = loaded.notice;
      if (loaded.needsWrite) writeDatabase(window.localStorage, initial);
    } catch {
      initial = createSeed(now);
      temporary.current = true;
      message = "端末の保存先を利用できません。入力内容はページを閉じるまで保持します。";
    }

    const initialize = window.setTimeout(() => {
      currentDatabase.current = initial;
      setDatabase(initial);
      setToday(todayInJapan(now));
      setNotice(message);
    }, 0);

    function sync(event: StorageEvent) {
      if (event.key !== STORAGE_KEY && event.key !== null) return;
      try {
        const loaded = readDatabase(window.localStorage, new Date());
        if (loaded.needsWrite) writeDatabase(window.localStorage, loaded.database);
        currentDatabase.current = loaded.database;
        setDatabase(loaded.database);
        if (loaded.notice) setNotice(loaded.notice);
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

  function save(next: Database) {
    if (!temporary.current) {
      try {
        writeDatabase(window.localStorage, next);
      } catch {
        setNotice("保存できませんでした。端末の保存容量を確認するか、不要な写真を外してください。");
        return false;
      }
    }
    currentDatabase.current = next;
    setDatabase(next);
    return true;
  }

  function update(change: (current: Database) => Database) {
    return currentDatabase.current ? save(change(currentDatabase.current)) : false;
  }

  function reset() {
    if (!save(createSeed(new Date()))) return false;
    setNotice("既定のデモデータに戻しました。");
    return true;
  }

  return (
    <NotebookContext.Provider
      value={{
        database,
        today,
        notice,
        save,
        update,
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
