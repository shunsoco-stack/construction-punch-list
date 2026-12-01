"use client";

import Link from "@/components/notebook-link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Icon } from "./icons";
import { useNotebook } from "./notebook-provider";

const navigation = [
  { href: "/", icon: "home", label: "ホーム" },
  { href: "/projects", icon: "projects", label: "案件" },
  { href: "/stats", icon: "stats", label: "残件集計" },
  { href: "/backup", icon: "backup", label: "バックアップ" },
  { href: "/about", icon: "about", label: "このデモ" },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { notice, clearNotice } = useNotebook();

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        本文へ移動
      </a>
      <aside className="app-sidebar">
        <Link href="/" className="brand">
          <span className="brand-icon">
            <Icon name="clipboard" size={23} />
          </span>
          <span>
            <strong>なおしノート</strong>
            <small>施工是正・手直し管理</small>
          </span>
        </Link>
        <nav className="app-navigation" aria-label="メインナビゲーション">
          {navigation.map((item) => {
            const active =
              item.href === "/"
                ? path === "/"
                : path === item.href ||
                  path.startsWith(item.href + "/") ||
                  (item.href === "/projects" &&
                    (path.startsWith("/issues/") || path.startsWith("/open")));
            return (
              <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}>
                <Icon name={item.icon} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-site">
          <span />
          青葉工務店 <small>（架空）</small>
        </div>
      </aside>
      <div className="app-body">
        <header className="topbar">
          <span className="topbar-title">施工の是正指示・手直しリスト</span>
          <span className="demo-label">
            <i />
            デモ用の架空データです
          </span>
        </header>
        <main id="main" className="app-main" tabIndex={-1}>
          {notice && (
            <div className="notice app-notice" role="status">
              <p>{notice}</p>
              <button className="text-button" type="button" onClick={clearNotice}>
                閉じる
              </button>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
