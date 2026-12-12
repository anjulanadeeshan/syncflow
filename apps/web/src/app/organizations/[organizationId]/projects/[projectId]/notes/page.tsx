import { NotesView } from "@/components/project-work/notes-view";
import { ProjectRoute } from "@/components/project-work/project-route";

export default function Page(props: { params: Promise<{ organizationId: string; projectId: string }> }) {
  return (
    <ProjectRoute
      params={props.params}
      label="Loading notes…"
      render={(ids) => <NotesView {...ids} />}
    />
  );
}
