import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import { PROJECT_PERMISSIONS } from '../authorization/permissions.js';
import { ProjectAccessPolicyService } from '../authorization/project-access-policy.service.js';
import type { CreateLabelDto } from './dto/create-label.dto.js';
import type { UpdateLabelDto } from './dto/update-label.dto.js';

@Injectable()
export class LabelsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectPolicy: ProjectAccessPolicyService,
  ) {}

  async list(organizationId: string, projectId: string) {
    const labels = await this.prisma.label.findMany({
      where: { organizationId, projectId },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take: 200,
    });
    return { labels };
  }

  async create(
    actorId: string,
    organizationId: string,
    projectId: string,
    input: CreateLabelDto,
  ) {
    try {
      const label = await this.prisma.$transaction(async (transaction) => {
        await this.requireLabelManagement(
          transaction,
          actorId,
          organizationId,
          projectId,
        );
        return transaction.label.create({
          data: {
            organizationId,
            projectId,
            name: input.name,
            normalizedName: this.normalizeName(input.name),
            color: input.color.toLowerCase(),
          },
        });
      });
      return { label };
    } catch (error) {
      this.handleMutationError(error);
    }
  }

  async update(
    actorId: string,
    organizationId: string,
    projectId: string,
    labelId: string,
    input: UpdateLabelDto,
  ) {
    if (input.name === undefined && input.color === undefined) {
      throw new BadRequestException({
        code: 'LABEL_UPDATE_EMPTY',
        message: 'Provide a label name or color to update.',
      });
    }
    try {
      const label = await this.prisma.$transaction(async (transaction) => {
        await this.requireLabelManagement(
          transaction,
          actorId,
          organizationId,
          projectId,
        );
        const updated = await transaction.label.updateMany({
          where: { id: labelId, organizationId, projectId },
          data: {
            ...(input.name !== undefined
              ? {
                  name: input.name,
                  normalizedName: this.normalizeName(input.name),
                }
              : {}),
            ...(input.color !== undefined
              ? { color: input.color.toLowerCase() }
              : {}),
          },
        });
        if (updated.count !== 1) this.throwLabelNotFound();
        const result = await transaction.label.findFirst({
          where: { id: labelId, organizationId, projectId },
        });
        if (!result) this.throwLabelNotFound();
        return result;
      });
      return { label };
    } catch (error) {
      this.handleMutationError(error);
    }
  }

  async delete(
    actorId: string,
    organizationId: string,
    projectId: string,
    labelId: string,
  ): Promise<void> {
    try {
      await this.prisma.$transaction(async (transaction) => {
        await this.requireLabelManagement(
          transaction,
          actorId,
          organizationId,
          projectId,
        );
        const deleted = await transaction.label.deleteMany({
          where: { id: labelId, organizationId, projectId },
        });
        if (deleted.count !== 1) this.throwLabelNotFound();
      });
    } catch (error) {
      this.handleMutationError(error);
    }
  }

  private async requireLabelManagement(
    transaction: Prisma.TransactionClient,
    userId: string,
    organizationId: string,
    projectId: string,
  ) {
    const membership = await transaction.projectMember.findFirst({
      where: { userId, organizationId, projectId },
      include: {
        project: { select: { archivedAt: true } },
        organizationMembership: { select: { role: true } },
      },
    });
    if (!membership) this.throwProjectNotFound();
    this.projectPolicy.require(
      {
        organizationRole: membership.organizationMembership.role,
        projectRole: membership.role,
      },
      PROJECT_PERMISSIONS.MANAGE_LABELS,
    );
    if (membership.project.archivedAt) {
      throw new ConflictException({
        code: 'PROJECT_ARCHIVED',
        message: 'Archived projects are read-only.',
      });
    }
  }

  private normalizeName(name: string): string {
    return name.trim().toLocaleLowerCase('en-US');
  }

  private handleMutationError(error: unknown): never {
    if (this.isPrismaError(error, 'P2002')) {
      throw new ConflictException({
        code: 'LABEL_NAME_TAKEN',
        message: 'A label with this name already exists in the project.',
      });
    }
    if (this.isPrismaError(error, 'P2034')) {
      throw new ConflictException({
        code: 'LABEL_CONCURRENT_UPDATE',
        message: 'Label state changed concurrently. Please retry.',
      });
    }
    throw error;
  }

  private isPrismaError(error: unknown, code: string): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === code
    );
  }

  private throwProjectNotFound(): never {
    throw new NotFoundException({
      code: 'PROJECT_NOT_FOUND',
      message: 'Project not found.',
    });
  }

  private throwLabelNotFound(): never {
    throw new NotFoundException({
      code: 'LABEL_NOT_FOUND',
      message: 'Label not found.',
    });
  }
}
