import { ProjectScreen } from "@/components/projects/project-screens";
import { projectStaticParams } from "@/lib/static-params";

export function generateStaticParams() {
  return projectStaticParams();
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProjectScreen key={id} projectId={id} />;
}
