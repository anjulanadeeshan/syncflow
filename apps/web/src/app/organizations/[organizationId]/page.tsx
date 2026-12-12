import { Suspense } from "react";
import { OrganizationOverview } from "@/components/organizations/organization-overview";
import { RouteLoading } from "@/components/ui/feedback";

type OrganizationPageProps = {
  params: Promise<{ organizationId: string }>;
};

async function OrganizationContent({
  params,
}: OrganizationPageProps) {
  const { organizationId } = await params;
  return <OrganizationOverview organizationId={organizationId} />;
}

export default function OrganizationPage(props: OrganizationPageProps) {
  return (
    <Suspense fallback={<RouteLoading label="Loading organization…" />}>
      <OrganizationContent {...props} />
    </Suspense>
  );
}
