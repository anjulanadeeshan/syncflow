import { Suspense } from "react";
import { OrganizationSettings } from "@/components/organizations/organization-settings";
import { RouteLoading } from "@/components/ui/feedback";

type OrganizationSettingsPageProps = {
  params: Promise<{ organizationId: string }>;
};

async function OrganizationSettingsContent({
  params,
}: OrganizationSettingsPageProps) {
  const { organizationId } = await params;
  return <OrganizationSettings organizationId={organizationId} />;
}

export default function OrganizationSettingsPage(
  props: OrganizationSettingsPageProps,
) {
  return (
    <Suspense fallback={<RouteLoading label="Loading organization settings…" />}>
      <OrganizationSettingsContent {...props} />
    </Suspense>
  );
}
