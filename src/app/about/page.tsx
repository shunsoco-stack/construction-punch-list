import Link from "@/components/notebook-link";
import { ResetButton } from "@/components/backup-screen";

export default function Page() {
  return (
    <div className="stack">
      <header className="page-heading">
        <div>
          <h1>このデモについて</h1>
        </div>
      </header>
      <section className="panel stack">
        <h2>なおしノート</h2>
        <p>
          工事の竣工前や引き渡し前に、見つけた不具合を場所ごとに記録し、是正から再確認までを追うためのアプリです。
        </p>
        <p>デモ用の架空データです。工務店名、案件、現場、施主、担当者はすべて架空です。</p>
      </section>
      <section className="panel stack">
        <h2>データの保存先</h2>
        <p>
          入力したデータと写真は、この端末のブラウザの localStorage
          に保存します。写真のサンプルはブラウザの canvas で描画します。
        </p>
        <p>
          ブラウザのサイトデータを消去すると記録も消えます。バックアップをファイルに書き出すと復元できます。
        </p>
        <div className="actions">
          <Link className="button button-secondary" href="/backup">
            バックアップを開く
          </Link>
          <ResetButton />
        </div>
      </section>
      <p className="muted">作者　きんじょー</p>
    </div>
  );
}
