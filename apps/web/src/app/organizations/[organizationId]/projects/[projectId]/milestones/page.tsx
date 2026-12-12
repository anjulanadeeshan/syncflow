import { MilestonesView } from "@/components/project-work/milestones-view";
import { ProjectRoute } from "@/components/project-work/project-route";

export default function Page(props: { params: Promise<{ organizationId: string; projectId: string }> }) {
  return (
    <ProjectRoute
      params={props.params}
      label="Loading milestones…"
      render={(ids) => <MilestonesView {...ids} />}
    />
  );
}
