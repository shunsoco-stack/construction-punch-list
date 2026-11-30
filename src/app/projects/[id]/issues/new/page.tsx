import { IssueEditor } from "@/components/issues/issue-editor";
import { projectStaticParams } from "@/lib/static-params";

export function generateStaticParams() {
  return projectStaticParams();
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <IssueEditor key={id} projectId={id} />;
}
