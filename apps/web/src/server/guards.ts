import "server-only";
import type { Session } from "./modules/auth/types";
import type { OrganizationPermission, ProjectPermission } from "./modules/authorization/permissions";
import { organizationAccess, projectAccess } from "./services";

/** For `authorize` on routes under /organizations/:organizationId. */
export const inOrganization =
  (permission: OrganizationPermission) =>
  async ({ session, params }: { session: Session | null; params: { organizationId: string } }) => {
    await organizationAccess().requireMembership(session!.user.id, params.organizationId, permission);
  };

/** For `authorize` on routes under .../projects/:projectId. */
export const inProject =
  (permission: ProjectPermission) =>
  async ({ session, params }: { session: Session | null; params: { organizationId: string; projectId: string } }) => {
    await projectAccess().requireMembership(session!.user.id, params.organizationId, params.projectId, permission);
  };
