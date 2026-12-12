import { LogbookView } from "@/components/project-work/logbook-view";
import { ProjectRoute } from "@/components/project-work/project-route";

export default function Page(props: { params: Promise<{ organizationId: string; projectId: string }> }) {
  return (
    <ProjectRoute
      params={props.params}
      label="Loading logbook…"
      render={(ids) => <LogbookView {...ids} />}
    />
  );
}
