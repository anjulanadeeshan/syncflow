import 'server-only';
import { NotFoundException } from "@/server/nest-compat";
import type {
  OrganizationRole,
  ProjectPermission,
  ProjectRole,
} from './permissions';
import { PermissionService } from './permission.service';

export type ProjectAccessContext = {
  organizationRole: OrganizationRole | null;
  projectRole: ProjectRole | null;
};

export class ProjectAccessPolicyService {
  constructor(private readonly permissions: PermissionService) {}

  can(
    context: ProjectAccessContext,
    permission: ProjectPermission,
  ): boolean {
    return Boolean(
      context.organizationRole &&
        context.projectRole &&
        this.permissions.hasProjectPermission(context.projectRole, permission),
    );
  }

  require(
    context: ProjectAccessContext,
    permission: ProjectPermission,
  ): void {
    if (!context.organizationRole || !context.projectRole) {
      throw new NotFoundException({
        code: 'PROJECT_NOT_FOUND',
        message: 'Project not found.',
      });
    }
    this.permissions.requireProjectPermission(context.projectRole, permission);
  }
}
