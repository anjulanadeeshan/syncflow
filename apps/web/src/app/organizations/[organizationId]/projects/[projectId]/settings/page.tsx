import { Suspense } from "react";
import { ProjectSettings } from "@/components/projects/project-settings";
import { RouteLoading } from "@/components/ui/feedback";

type ProjectSettingsPageProps = {
  params: Promise<{ organizationId: string; projectId: string }>;
};

async function ProjectSettingsContent({
  params,
}: ProjectSettingsPageProps) {
  const { organizationId, projectId } = await params;
  return (
    <ProjectSettings organizationId={organizationId} projectId={projectId} />
  );
}

export default function ProjectSettingsPage(props: ProjectSettingsPageProps) {
  return (
    <Suspense fallback={<RouteLoading label="Loading project settings…" />}>
      <ProjectSettingsContent {...props} />
    </Suspense>
  );
}
