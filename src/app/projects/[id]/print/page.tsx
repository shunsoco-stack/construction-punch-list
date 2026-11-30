import { PrintScreen } from "@/components/print-screen";
import { projectStaticParams } from "@/lib/static-params";

export function generateStaticParams() {
  return projectStaticParams();
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PrintScreen key={id} projectId={id} />;
}
