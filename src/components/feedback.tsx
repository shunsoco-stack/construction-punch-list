import Link from "@/components/notebook-link";

export function Loading() {
  return (
    <p className="panel empty" role="status">
      端末のデータを読み込んでいます。
    </p>
  );
}

export function Missing({ label }: { label: string }) {
  return (
    <section className="panel stack">
      <h1>{label}が見つかりません</h1>
      <p className="muted">
        開いたリンクに対応するデータがこの端末にありません。案件一覧から開き直してください。
      </p>
      <Link className="button button-secondary" href="/projects">
        案件一覧へ
      </Link>
    </section>
  );
}
