import { Suspense, type ReactNode } from "react";
import { RouteLoading } from "@/components/ui/feedback";

type Params = Promise<{ organizationId: string; projectId: string }>;

async function Content({ params, render }: { params: Params; render: (ids: { organizationId: string; projectId: string }) => ReactNode }) {
  return render(await params);
}

/** Server-side wrapper: awaits the route params inside Suspense, as the other project pages do. */
export function ProjectRoute(props: { params: Params; label: string; render: (ids: { organizationId: string; projectId: string }) => ReactNode }) {
  return (
    <Suspense fallback={<RouteLoading label={props.label} />}>
      <Content params={props.params} render={props.render} />
    </Suspense>
  );
}
