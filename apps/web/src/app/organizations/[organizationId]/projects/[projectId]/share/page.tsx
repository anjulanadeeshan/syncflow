import { ShareView } from "@/components/project-work/share-view";
import { ProjectRoute } from "@/components/project-work/project-route";

export default function Page(props: { params: Promise<{ organizationId: string; projectId: string }> }) {
  return (
    <ProjectRoute
      params={props.params}
      label="Loading sharing…"
      render={(ids) => <ShareView {...ids} />}
    />
  );
}
