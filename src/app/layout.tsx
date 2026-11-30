import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { NotebookProvider } from "@/components/notebook-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "施工の是正指示・手直しリスト（なおしノート）",
  description:
    "工事の引き渡し前に見つけた指摘を場所ごとに記録し、是正の進捗と再確認を管理する現場向けの手直しリスト。",
  applicationName: "なおしノート",
};

export const viewport: Viewport = {
  themeColor: "#142b28",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja">
      <body>
        <NotebookProvider>
          <AppShell>{children}</AppShell>
        </NotebookProvider>
      </body>
    </html>
  );
}
