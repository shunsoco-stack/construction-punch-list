import { IssueScreen } from "@/components/issues/issue-screen";
import { issueStaticParams } from "@/lib/static-params";

export function generateStaticParams() {
  return issueStaticParams();
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <IssueScreen key={id} issueId={id} />;
}
