import { Suspense } from "react";
import { Loading } from "@/components/feedback";
import { StaticNotebookScreen } from "@/components/static-notebook-screen";

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <StaticNotebookScreen />
    </Suspense>
  );
}
