"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { OrganizationPermissionGate } from "@/components/authorization/permission-gate";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ProjectList } from "@/components/projects/project-list";
import { buttonClassName } from "@/components/ui/button";
import { ORGANIZATION_PERMISSIONS } from "@/lib/authorization/permissions";
import { ApiError } from "@/lib/auth/api";
import { getOrganization } from "@/lib/organizations/api";
import { useOrganizations } from "@/lib/organizations/organization-context";
import type { OrganizationDetails } from "@/lib/organizations/types";

export function OrganizationOverview({
  organizationId,
}: {
  organizationId: string;
}) {
  const { organizations, selectOrganization } = useOrganizations();
  const [organization, setOrganization] = useState<OrganizationDetails | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    selectOrganization(organizationId);
    getOrganization(organizationId)
      .then((response) => {
        if (active) setOrganization(response.organization);
      })
      .catch((caught) => {
        if (active) {
          setError(
            caught instanceof ApiError
              ? caught.message
              : "Unable to load this organization.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [organizationId, selectOrganization]);

  const organizationSummary = organizations.find(
    (item) => item.id === organizationId,
  );
  const organizationForNavigation = organization ?? organizationSummary;

  return (
    <DashboardShell
      title={organizationForNavigation?.name ?? "Organization"}
      description={
        organizationForNavigation
          ? `Workspace /${organizationForNavigation.slug}`
          : "Loading workspace details…"
      }
      actions={
        organizationForNavigation ? (
          <OrganizationPermissionGate
            role={organizationForNavigation.role}
            permission={ORGANIZATION_PERMISSIONS.INVITE_MEMBERS}
            fallback={
              <Link
                href={`/organizations/${organizationId}/settings`}
                className={buttonClassName()}
              >
                View members
              </Link>
            }
          >
            <Link
              href={`/organizations/${organizationId}/settings`}
              className={buttonClassName({ variant: "primary" })}
            >
              Manage organization
            </Link>
          </OrganizationPermissionGate>
        ) : null
      }
    >
      {error ? (
        <div
          role="alert"
          className="rounded-md border border-red-900/60 bg-red-950/30 p-4 text-sm text-red-300"
        >
          {error}
        </div>
      ) : organization ? (
        <div className="grid divide-y divide-line rounded-md border border-line bg-surface sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="px-4 py-3">
            <p className="text-xs text-muted">Your role</p>
            <p className="mt-1 text-sm font-medium capitalize">
              {organization.role.toLowerCase()}
            </p>
          </div>
          <div className="px-4 py-3">
            <p className="text-xs text-muted">Members</p>
            <p className="mt-1 text-sm font-medium">
              {organization.memberCount}
            </p>
          </div>
          <div className="px-4 py-3">
            <p className="text-xs text-muted">Open invitations</p>
            <p className="mt-1 text-sm font-medium">
              {organization.invitationCount}
            </p>
          </div>
        </div>
      ) : loading ? (
        <div className="rounded-md border border-line bg-surface p-5 text-secondary">
          Loading organization…
        </div>
      ) : null}

      {organizationForNavigation ? (
        <ProjectList
          organizationId={organizationId}
          organizationRole={organizationForNavigation.role}
        />
      ) : null}
    </DashboardShell>
  );
}
