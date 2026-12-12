import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import { PROJECT_PERMISSIONS } from '../authorization/permissions.js';
import type { ProjectPermission as AuthorizationProjectPermission } from '../authorization/permissions.js';
import { ProjectAccessPolicyService } from '../authorization/project-access-policy.service.js';
import { ActivityService } from './activity.service.js';
import type { CommentPaginationDto } from './dto/comment-pagination.dto.js';
import type { CreateCommentDto } from './dto/create-comment.dto.js';
import type { UpdateCommentDto } from './dto/update-comment.dto.js';

const authorSelect = { id: true, name: true, email: true } as const;

@Injectable()
export class CollaborationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectPolicy: ProjectAccessPolicyService,
    private readonly activity: ActivityService,
  ) {}

  async listComments(
    actorId: string,
    organizationId: string,
    projectId: string,
    taskId: string,
    pagination: CommentPaginationDto,
  ) {
    await this.requireReadAccess(actorId, organizationId, projectId, taskId);
    const where = { organizationId, projectId, taskId };
    const [comments, total] = await this.prisma.$transaction([
      this.prisma.comment.findMany({
        where,
        include: { author: { select: authorSelect } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (pagination.page - 1) * pagination.limit,
        take: pagination.limit,
      }),
      this.prisma.comment.count({ where }),
    ]);
    return {
      comments: comments.map((comment) => this.toCommentResponse(comment)),
      total,
      page: pagination.page,
      limit: pagination.limit,
    };
  }

  async createComment(
    actorId: string,
    organizationId: string,
    projectId: string,
    taskId: string,
    input: CreateCommentDto,
  ) {
    const comment = await this.prisma.$transaction(async (transaction) => {
      await this.requireMutationAccess(
        transaction,
        actorId,
        organizationId,
        projectId,
        taskId,
        PROJECT_PERMISSIONS.COMMENT,
      );
      const created = await transaction.comment.create({
        data: { organizationId, projectId, taskId, authorId: actorId, body: input.body },
        include: { author: { select: authorSelect } },
      });
      await this.activity.record(transaction, {
        organizationId,
        projectId,
        taskId,
        actorId,
        entityType: 'COMMENT',
        entityId: created.id,
        action: 'COMMENT_CREATED',
        metadata: { commentId: created.id },
      });
      return created;
    });
    return { comment: this.toCommentResponse(comment) };
  }

  async updateComment(
    actorId: string,
    organizationId: string,
    projectId: string,
    taskId: string,
    commentId: string,
    input: UpdateCommentDto,
  ) {
    const comment = await this.prisma.$transaction(async (transaction) => {
      await this.requireMutationAccess(
        transaction,
        actorId,
        organizationId,
        projectId,
        taskId,
        PROJECT_PERMISSIONS.COMMENT,
      );
      const existing = await transaction.comment.findFirst({
        where: { id: commentId, organizationId, projectId, taskId },
      });
      if (!existing) this.throwCommentNotFound();
      if (existing.authorId !== actorId) {
        throw new ForbiddenException({
          code: 'COMMENT_AUTHOR_REQUIRED',
          message: 'Only the comment author can edit this comment.',
        });
      }
      if (existing.deletedAt) this.throwCommentDeleted();
      const updated = await transaction.comment.update({
        where: { id: existing.id },
        data: { body: input.body, editedAt: new Date() },
        include: { author: { select: authorSelect } },
      });
      await this.activity.record(transaction, {
        organizationId,
        projectId,
        taskId,
        actorId,
        entityType: 'COMMENT',
        entityId: existing.id,
        action: 'COMMENT_EDITED',
        metadata: { commentId: existing.id },
      });
      return updated;
    });
    return { comment: this.toCommentResponse(comment) };
  }

  async deleteComment(
    actorId: string,
    organizationId: string,
    projectId: string,
    taskId: string,
    commentId: string,
  ): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      const membership = await this.requireMutationAccess(
        transaction,
        actorId,
        organizationId,
        projectId,
        taskId,
        PROJECT_PERMISSIONS.COMMENT,
      );
      const existing = await transaction.comment.findFirst({
        where: { id: commentId, organizationId, projectId, taskId },
      });
      if (!existing) this.throwCommentNotFound();
      const canModerate = this.projectPolicy.can(
        {
          organizationRole: membership.organizationMembership.role,
          projectRole: membership.role,
        },
        PROJECT_PERMISSIONS.MODERATE_COMMENTS,
      );
      if (existing.authorId !== actorId && !canModerate) {
        throw new ForbiddenException({
          code: 'COMMENT_DELETE_DENIED',
          message: 'Only the author or a project manager can delete this comment.',
        });
      }
      if (existing.deletedAt) this.throwCommentDeleted();
      await transaction.comment.update({
        where: { id: existing.id },
        data: { body: '', deletedAt: new Date() },
      });
      await this.activity.record(transaction, {
        organizationId,
        projectId,
        taskId,
        actorId,
        entityType: 'COMMENT',
        entityId: existing.id,
        action: 'COMMENT_DELETED',
        metadata: { commentId: existing.id, moderated: existing.authorId !== actorId },
      });
    });
  }

  async listActivity(
    actorId: string,
    organizationId: string,
    projectId: string,
    taskId: string,
    pagination: CommentPaginationDto,
  ) {
    await this.requireReadAccess(actorId, organizationId, projectId, taskId);
    const where = { organizationId, projectId, taskId };
    const [activity, total] = await this.prisma.$transaction([
      this.prisma.activityLog.findMany({
        where,
        include: { actor: { select: authorSelect } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (pagination.page - 1) * pagination.limit,
        take: pagination.limit,
      }),
      this.prisma.activityLog.count({ where }),
    ]);
    return { activity, total, page: pagination.page, limit: pagination.limit };
  }

  private async requireReadAccess(
    actorId: string,
    organizationId: string,
    projectId: string,
    taskId: string,
  ) {
    const membership = await this.prisma.projectMember.findFirst({
      where: { userId: actorId, organizationId, projectId },
      include: { organizationMembership: { select: { role: true } } },
    });
    if (!membership) this.throwTaskNotFound();
    this.projectPolicy.require(
      {
        organizationRole: membership.organizationMembership.role,
        projectRole: membership.role,
      },
      PROJECT_PERMISSIONS.READ,
    );
    const task = await this.prisma.task.findFirst({
      where: { id: taskId, organizationId, projectId },
      select: { id: true },
    });
    if (!task) this.throwTaskNotFound();
  }

  private async requireMutationAccess(
    transaction: Prisma.TransactionClient,
    actorId: string,
    organizationId: string,
    projectId: string,
    taskId: string,
    permission: AuthorizationProjectPermission,
  ) {
    const membership = await transaction.projectMember.findFirst({
      where: { userId: actorId, organizationId, projectId },
      include: {
        project: { select: { archivedAt: true } },
        organizationMembership: { select: { role: true } },
      },
    });
    if (!membership) this.throwTaskNotFound();
    this.projectPolicy.require(
      {
        organizationRole: membership.organizationMembership.role,
        projectRole: membership.role,
      },
      permission,
    );
    if (membership.project.archivedAt) {
      throw new ConflictException({
        code: 'PROJECT_ARCHIVED',
        message: 'Archived projects are read-only.',
      });
    }
    const task = await transaction.task.findFirst({
      where: { id: taskId, organizationId, projectId, archivedAt: null },
      select: { id: true },
    });
    if (!task) this.throwTaskNotFound();
    return membership;
  }

  private toCommentResponse<T extends { body: string; deletedAt: Date | null }>(comment: T) {
    return { ...comment, body: comment.deletedAt ? null : comment.body };
  }

  private throwTaskNotFound(): never {
    throw new NotFoundException({ code: 'TASK_NOT_FOUND', message: 'Task not found.' });
  }

  private throwCommentNotFound(): never {
    throw new NotFoundException({ code: 'COMMENT_NOT_FOUND', message: 'Comment not found.' });
  }

  private throwCommentDeleted(): never {
    throw new ConflictException({
      code: 'COMMENT_DELETED',
      message: 'This comment has already been deleted.',
    });
  }
}
