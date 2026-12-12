import { TimeView } from "@/components/project-work/time-view";
import { ProjectRoute } from "@/components/project-work/project-route";

export default function Page(props: { params: Promise<{ organizationId: string; projectId: string }> }) {
  return (
    <ProjectRoute
      params={props.params}
      label="Loading time…"
      render={(ids) => <TimeView {...ids} />}
    />
  );
}
