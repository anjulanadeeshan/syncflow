import 'server-only';
import { NotFoundException } from "@/server/nest-compat";
import type { OrganizationMember } from '@/generated/prisma/client';
import type { PrismaService } from '@/server/prisma-service';
import type { OrganizationPermission } from './permissions';
import { PermissionService } from './permission.service';

export class OrganizationAccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissions: PermissionService,
  ) {}

  async requireMembership(
    userId: string,
    organizationId: string,
    permission: OrganizationPermission,
  ): Promise<OrganizationMember> {
    const membership = await this.prisma.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
    });
    if (!membership) {
      throw new NotFoundException({
        code: 'ORGANIZATION_NOT_FOUND',
        message: 'Organization not found.',
      });
    }
    this.permissions.requireOrganizationPermission(membership.role, permission);
    return membership;
  }
}
