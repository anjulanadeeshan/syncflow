import { Suspense } from "react";
import { ProjectTasks } from "@/components/tasks/project-tasks";
import { RouteLoading } from "@/components/ui/feedback";

type ProjectTasksPageProps = {
  params: Promise<{ organizationId: string; projectId: string }>;
};

async function ProjectTasksContent({
  params,
}: ProjectTasksPageProps) {
  const { organizationId, projectId } = await params;
  return <ProjectTasks organizationId={organizationId} projectId={projectId} />;
}

export default function ProjectTasksPage(props: ProjectTasksPageProps) {
  return (
    <Suspense fallback={<RouteLoading label="Loading project tasks…" />}>
      <ProjectTasksContent {...props} />
    </Suspense>
  );
}
