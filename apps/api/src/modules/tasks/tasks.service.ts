import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import {
  PROJECT_PERMISSIONS,
  type ProjectPermission as AuthorizationProjectPermission,
} from '../authorization/permissions.js';
import { ProjectAccessPolicyService } from '../authorization/project-access-policy.service.js';
import { ActivityService } from '../collaboration/activity.service.js';
import type { CreateSubtaskDto } from './dto/create-subtask.dto.js';
import type { CreateTaskDto } from './dto/create-task.dto.js';
import type { TaskPaginationDto } from './dto/task-pagination.dto.js';
import type { UpdateSubtaskDto } from './dto/update-subtask.dto.js';
import type { UpdateTaskDto } from './dto/update-task.dto.js';

const taskInclude = {
  createdBy: { select: { id: true, name: true, email: true } },
  assignees: {
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: { assignedAt: 'asc' as const },
  },
  subtasks: { orderBy: { position: 'asc' as const } },
  labelAssignments: {
    include: { label: true },
    orderBy: { assignedAt: 'asc' as const },
  },
} satisfies Prisma.TaskInclude;

@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectPolicy: ProjectAccessPolicyService,
    private readonly activity: ActivityService,
  ) {}

  async list(
    actorId: string,
    organizationId: string,
    projectId: string,
    pagination: TaskPaginationDto,
  ) {
    if (
      pagination.dueFrom &&
      pagination.dueTo &&
      this.parseDueBoundary(pagination.dueFrom, false) >
        this.parseDueBoundary(pagination.dueTo, true)
    ) {
      throw new BadRequestException({
        code: 'TASK_DUE_RANGE_INVALID',
        message: 'The due-from date must be earlier than the due-to date.',
      });
    }

    const membership = await this.prisma.projectMember.findFirst({
      where: { userId: actorId, projectId, organizationId },
      relationLoadStrategy: 'join',
      select: {
        role: true,
        project: {
          select: {
            id: true,
            organizationId: true,
            name: true,
            key: true,
            description: true,
            archivedAt: true,
          },
        },
      },
    });
    if (!membership) this.throwProjectNotFound();
    const project = { ...membership.project, role: membership.role };

    const dueDate =
      pagination.dueFrom || pagination.dueTo
        ? {
            ...(pagination.dueFrom
              ? { gte: this.parseDueBoundary(pagination.dueFrom, false) }
              : {}),
            ...(pagination.dueTo
              ? { lte: this.parseDueBoundary(pagination.dueTo, true) }
              : {}),
          }
        : undefined;
    const search = pagination.search
      ? {
          OR: [
            {
              title: {
                contains: pagination.search,
                mode: 'insensitive' as const,
              },
            },
            ...(pagination.includeDescription === 'true'
              ? [
                  {
                    description: {
                      contains: pagination.search,
                      mode: 'insensitive' as const,
                    },
                  },
                ]
              : []),
          ],
        }
      : {};

    const where: Prisma.TaskWhereInput = {
      organizationId,
      projectId,
      archivedAt: null,
      ...(pagination.priority ? { priority: pagination.priority } : {}),
      ...(pagination.status ? { status: pagination.status } : {}),
      ...(pagination.assigneeId
        ? { assignees: { some: { userId: pagination.assigneeId } } }
        : {}),
      ...(pagination.labelId
        ? { labelAssignments: { some: { labelId: pagination.labelId } } }
        : {}),
      ...(dueDate ? { dueDate } : {}),
      ...search,
    };
    const skip = (pagination.page - 1) * pagination.limit;
    const [tasks, total] = await this.prisma.$transaction([
      this.prisma.task.findMany({
        where,
        relationLoadStrategy: 'join',
        include: taskInclude,
        orderBy: this.taskOrderBy(pagination.sortBy, pagination.sortOrder),
        skip,
        take: pagination.limit,
      }),
      this.prisma.task.count({ where }),
    ]);

    return {
      project,
      tasks: tasks.map((task) => this.toTaskResponse(task)),
      total,
      page: pagination.page,
      limit: pagination.limit,
    };
  }

  async listAssignableMembers(organizationId: string, projectId: string) {
    const memberships = await this.prisma.projectMember.findMany({
      where: { organizationId, projectId },
      include: {
        organizationMembership: {
          select: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
      },
      orderBy: { joinedAt: 'asc' },
      take: 200,
    });
    return {
      members: memberships.map((membership) => ({
        user: {
          id: membership.organizationMembership.user.id,
          name: membership.organizationMembership.user.name,
          email: membership.organizationMembership.user.email,
        },
        role: membership.role,
      })),
    };
  }

  async get(organizationId: string, projectId: string, taskId: string) {
    const task = await this.prisma.task.findFirst({
      where: { id: taskId, organizationId, projectId, archivedAt: null },
      relationLoadStrategy: 'join',
      include: taskInclude,
    });
    if (!task) this.throwTaskNotFound();
    return { task: this.toTaskResponse(task) };
  }

  async create(
    actorId: string,
    organizationId: string,
    projectId: string,
    input: CreateTaskDto,
  ) {
    try {
      const task = await this.prisma.$transaction(
        async (transaction) => {
          await this.requireProjectForMutation(
            transaction,
            actorId,
            organizationId,
            projectId,
            PROJECT_PERMISSIONS.MANAGE_TASKS,
          );
          await this.validateAssignees(
            transaction,
            organizationId,
            projectId,
            input.assigneeIds,
          );
          await this.validateLabels(
            transaction,
            organizationId,
            projectId,
            input.labelIds,
          );
          const workflowColumn = await this.resolveWorkflowColumn(
            transaction,
            organizationId,
            projectId,
            input.workflowColumnId,
            input.status,
          );
          const lastTask = await transaction.task.aggregate({
            where: {
              organizationId,
              projectId,
              workflowColumnId: workflowColumn.id,
              archivedAt: null,
            },
            _max: { rank: true },
          });
          const project = await transaction.project.update({
            where: { id_organizationId: { id: projectId, organizationId } },
            data: { nextTaskNumber: { increment: 1 } },
            select: { nextTaskNumber: true },
          });
          const created = await transaction.task.create({
            data: {
              organizationId,
              projectId,
              number: project.nextTaskNumber - 1,
              title: input.title,
              description: input.description || null,
              priority: input.priority,
              workflowColumnId: workflowColumn.id,
              rank: (lastTask._max.rank ?? 0) + 1_000,
              status: workflowColumn.status,
              completedAt: workflowColumn.status === 'DONE' ? new Date() : null,
              createdById: actorId,
              dueDate: input.dueDate ? new Date(input.dueDate) : null,
            },
          });
          if (input.assigneeIds.length > 0) {
            await transaction.taskAssignee.createMany({
              data: input.assigneeIds.map((userId) => ({
                taskId: created.id,
                organizationId,
                projectId,
                userId,
              })),
            });
          }
          if (input.labelIds.length > 0) {
            await transaction.taskLabel.createMany({
              data: input.labelIds.map((labelId) => ({
                taskId: created.id,
                organizationId,
                projectId,
                labelId,
              })),
            });
          }
          await this.activity.record(transaction, {
            organizationId,
            projectId,
            taskId: created.id,
            actorId,
            entityType: 'TASK',
            entityId: created.id,
            action: 'TASK_CREATED',
            metadata: {
              priority: created.priority,
              status: created.status,
              assigneeIds: input.assigneeIds,
            },
          });
          return this.findTaskInTransaction(
            transaction,
            organizationId,
            projectId,
            created.id,
          );
        },
        { isolationLevel: 'Serializable' },
      );
      return { task: this.toTaskResponse(task) };
    } catch (error) {
      this.handleTransactionConflict(error);
    }
  }

  async update(
    actorId: string,
    organizationId: string,
    projectId: string,
    taskId: string,
    input: UpdateTaskDto,
  ) {
    if (!Object.keys(input).some((key) => key !== 'version')) {
      throw new BadRequestException({
        code: 'TASK_UPDATE_EMPTY',
        message: 'Provide at least one task field to update.',
      });
    }

    const task = await this.prisma.$transaction(async (transaction) => {
      await this.requireProjectForMutation(
        transaction,
        actorId,
        organizationId,
        projectId,
        PROJECT_PERMISSIONS.MANAGE_TASKS,
      );
      const existingTask = await transaction.task.findFirst({
        where: { id: taskId, organizationId, projectId, archivedAt: null },
        select: {
          status: true,
          priority: true,
          workflowColumnId: true,
          version: true,
          assignees: { select: { userId: true } },
          labelAssignments: { select: { labelId: true } },
        },
      });
      if (!existingTask) this.throwTaskNotFound();
      if (existingTask.version !== input.version) {
        throw new ConflictException({
          code: 'TASK_VERSION_CONFLICT',
          message:
            'This task changed since it was loaded. Refresh and try again.',
        });
      }

      const assigneesChanged =
        input.assigneeIds !== undefined &&
        !this.haveSameIds(
          input.assigneeIds,
          existingTask.assignees.map(({ userId }) => userId),
        );
      const labelsChanged =
        input.labelIds !== undefined &&
        !this.haveSameIds(
          input.labelIds,
          existingTask.labelAssignments.map(({ labelId }) => labelId),
        );

      if (assigneesChanged) {
        await this.validateAssignees(
          transaction,
          organizationId,
          projectId,
          input.assigneeIds!,
        );
      }
      if (labelsChanged) {
        await this.validateLabels(
          transaction,
          organizationId,
          projectId,
          input.labelIds!,
        );
      }

      let statusPlacement:
        | {
            workflowColumnId: string;
            rank: number;
            status: CreateTaskDto['status'];
            completedAt: Date | null;
          }
        | undefined;
      if (input.status !== undefined && input.status !== existingTask.status) {
        const workflowColumn = await this.resolveWorkflowColumn(
          transaction,
          organizationId,
          projectId,
          undefined,
          input.status,
        );
        const lastTask = await transaction.task.aggregate({
          where: {
            organizationId,
            projectId,
            workflowColumnId: workflowColumn.id,
            archivedAt: null,
          },
          _max: { rank: true },
        });
        statusPlacement = {
          workflowColumnId: workflowColumn.id,
          rank: (lastTask._max.rank ?? 0) + 1_000,
          status: input.status,
          completedAt: input.status === 'DONE' ? new Date() : null,
        };
      }

      const updated = await transaction.task.updateMany({
        where: {
          id: taskId,
          organizationId,
          projectId,
          archivedAt: null,
          version: input.version,
        },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.description !== undefined
            ? { description: input.description || null }
            : {}),
          ...(input.priority !== undefined ? { priority: input.priority } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...statusPlacement,
          ...(input.dueDate !== undefined
            ? { dueDate: input.dueDate ? new Date(input.dueDate) : null }
            : {}),
          version: { increment: 1 },
        },
      });
      if (updated.count !== 1) {
        await this.throwTaskConflictOrNotFound(
          transaction,
          organizationId,
          projectId,
          taskId,
        );
      }

      if (assigneesChanged) {
        const assigneeIds = input.assigneeIds!;
        await transaction.taskAssignee.deleteMany({
          where: { taskId, organizationId, projectId },
        });
        if (assigneeIds.length > 0) {
          await transaction.taskAssignee.createMany({
            data: assigneeIds.map((userId) => ({
              taskId,
              organizationId,
              projectId,
              userId,
            })),
          });
        }
      }
      if (labelsChanged) {
        const labelIds = input.labelIds!;
        await transaction.taskLabel.deleteMany({
          where: { taskId, organizationId, projectId },
        });
        if (labelIds.length > 0) {
          await transaction.taskLabel.createMany({
            data: labelIds.map((labelId) => ({
              taskId,
              organizationId,
              projectId,
              labelId,
            })),
          });
        }
      }
      const generalFields = [
        input.title !== undefined ? 'title' : null,
        input.description !== undefined ? 'description' : null,
        input.dueDate !== undefined ? 'dueDate' : null,
        labelsChanged ? 'labels' : null,
      ].filter((field): field is string => field !== null);
      if (generalFields.length > 0) {
        await this.activity.record(transaction, {
          organizationId,
          projectId,
          taskId,
          actorId,
          entityType: 'TASK',
          entityId: taskId,
          action: 'TASK_UPDATED',
          metadata: { fields: generalFields },
        });
      }
      if (assigneesChanged) {
        await this.activity.record(transaction, {
          organizationId,
          projectId,
          taskId,
          actorId,
          entityType: 'TASK',
          entityId: taskId,
          action: 'TASK_ASSIGNEES_CHANGED',
          metadata: {
            from: existingTask.assignees.map(({ userId }) => userId),
            to: input.assigneeIds!,
          },
        });
      }
      if (input.priority !== undefined && input.priority !== existingTask.priority) {
        await this.activity.record(transaction, {
          organizationId,
          projectId,
          taskId,
          actorId,
          entityType: 'TASK',
          entityId: taskId,
          action: 'TASK_PRIORITY_CHANGED',
          metadata: { from: existingTask.priority, to: input.priority },
        });
      }
      if (statusPlacement) {
        await this.activity.record(transaction, {
          organizationId,
          projectId,
          taskId,
          actorId,
          entityType: 'TASK',
          entityId: taskId,
          action: 'TASK_MOVED',
          metadata: {
            fromStatus: existingTask.status,
            toStatus: statusPlacement.status,
            fromColumnId: existingTask.workflowColumnId,
            toColumnId: statusPlacement.workflowColumnId,
          },
        });
        if (existingTask.status !== 'DONE' && statusPlacement.status === 'DONE') {
          await this.activity.record(transaction, {
            organizationId,
            projectId,
            taskId,
            actorId,
            entityType: 'TASK',
            entityId: taskId,
            action: 'TASK_COMPLETED',
            metadata: { fromStatus: existingTask.status },
          });
        }
      }
      return this.findTaskInTransaction(
        transaction,
        organizationId,
        projectId,
        taskId,
      );
    });
    return { task: this.toTaskResponse(task) };
  }

  async archive(
    actorId: string,
    organizationId: string,
    projectId: string,
    taskId: string,
    version: number,
  ): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      await this.requireProjectForMutation(
        transaction,
        actorId,
        organizationId,
        projectId,
        PROJECT_PERMISSIONS.MANAGE_TASKS,
      );
      const archived = await transaction.task.updateMany({
        where: {
          id: taskId,
          organizationId,
          projectId,
          archivedAt: null,
          version,
        },
        data: { archivedAt: new Date(), version: { increment: 1 } },
      });
      if (archived.count !== 1) {
        await this.throwTaskConflictOrNotFound(
          transaction,
          organizationId,
          projectId,
          taskId,
        );
      }
      await this.activity.record(transaction, {
        organizationId,
        projectId,
        taskId,
        actorId,
        entityType: 'TASK',
        entityId: taskId,
        action: 'TASK_ARCHIVED',
      });
    });
  }

  async createSubtask(
    actorId: string,
    organizationId: string,
    projectId: string,
    taskId: string,
    input: CreateSubtaskDto,
  ) {
    try {
      const task = await this.prisma.$transaction(
        async (transaction) => {
          await this.requireProjectForMutation(
            transaction,
            actorId,
            organizationId,
            projectId,
            PROJECT_PERMISSIONS.MANAGE_TASKS,
          );
          await this.bumpTaskVersion(
            transaction,
            organizationId,
            projectId,
            taskId,
            input.taskVersion,
          );
          const last = await transaction.subtask.aggregate({
            where: { organizationId, projectId, taskId },
            _max: { position: true },
          });
          await transaction.subtask.create({
            data: {
              organizationId,
              projectId,
              taskId,
              title: input.title,
              position: (last._max.position ?? 0) + 1,
            },
          });
          return this.findTaskInTransaction(
            transaction,
            organizationId,
            projectId,
            taskId,
          );
        },
        { isolationLevel: 'Serializable' },
      );
      return { task: this.toTaskResponse(task) };
    } catch (error) {
      this.handleTransactionConflict(error);
    }
  }

  async updateSubtask(
    actorId: string,
    organizationId: string,
    projectId: string,
    taskId: string,
    subtaskId: string,
    input: UpdateSubtaskDto,
  ) {
    if (input.title === undefined && input.isCompleted === undefined) {
      throw new BadRequestException({
        code: 'SUBTASK_UPDATE_EMPTY',
        message: 'Provide a title or completion state to update.',
      });
    }
    const task = await this.prisma.$transaction(async (transaction) => {
      await this.requireProjectForMutation(
        transaction,
        actorId,
        organizationId,
        projectId,
        PROJECT_PERMISSIONS.MANAGE_TASKS,
      );
      await this.bumpTaskVersion(
        transaction,
        organizationId,
        projectId,
        taskId,
        input.taskVersion,
      );
      const updated = await transaction.subtask.updateMany({
        where: { id: subtaskId, organizationId, projectId, taskId },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.isCompleted !== undefined
            ? { isCompleted: input.isCompleted }
            : {}),
        },
      });
      if (updated.count !== 1) this.throwSubtaskNotFound();
      return this.findTaskInTransaction(
        transaction,
        organizationId,
        projectId,
        taskId,
      );
    });
    return { task: this.toTaskResponse(task) };
  }

  async deleteSubtask(
    actorId: string,
    organizationId: string,
    projectId: string,
    taskId: string,
    subtaskId: string,
    taskVersion: number,
  ) {
    const task = await this.prisma.$transaction(async (transaction) => {
      await this.requireProjectForMutation(
        transaction,
        actorId,
        organizationId,
        projectId,
        PROJECT_PERMISSIONS.MANAGE_TASKS,
      );
      await this.bumpTaskVersion(
        transaction,
        organizationId,
        projectId,
        taskId,
        taskVersion,
      );
      const deleted = await transaction.subtask.deleteMany({
        where: { id: subtaskId, organizationId, projectId, taskId },
      });
      if (deleted.count !== 1) this.throwSubtaskNotFound();
      return this.findTaskInTransaction(
        transaction,
        organizationId,
        projectId,
        taskId,
      );
    });
    return { task: this.toTaskResponse(task) };
  }

  private async requireProjectForMutation(
    transaction: Prisma.TransactionClient,
    userId: string,
    organizationId: string,
    projectId: string,
    permission: AuthorizationProjectPermission,
  ) {
    const membership = await transaction.projectMember.findFirst({
      where: { userId, organizationId, projectId },
      relationLoadStrategy: 'join',
      include: {
        project: true,
        organizationMembership: { select: { role: true } },
      },
    });
    if (!membership) this.throwProjectNotFound();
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
    return membership;
  }

  private haveSameIds(left: string[], right: string[]): boolean {
    if (left.length !== right.length) return false;
    const rightIds = new Set(right);
    return left.every((id) => rightIds.has(id));
  }

  private async validateAssignees(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    projectId: string,
    userIds: string[],
  ): Promise<void> {
    if (userIds.length === 0) return;
    const validCount = await transaction.projectMember.count({
      where: { organizationId, projectId, userId: { in: userIds } },
    });
    if (validCount !== userIds.length) {
      throw new BadRequestException({
        code: 'TASK_ASSIGNEE_NOT_PROJECT_MEMBER',
        message: 'Every assignee must be a current member of this project.',
      });
    }
  }

  private async validateLabels(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    projectId: string,
    labelIds: string[],
  ): Promise<void> {
    if (labelIds.length === 0) return;
    const validCount = await transaction.label.count({
      where: { organizationId, projectId, id: { in: labelIds } },
    });
    if (validCount !== labelIds.length) {
      throw new BadRequestException({
        code: 'TASK_LABEL_NOT_PROJECT_LABEL',
        message: 'Every label must belong to this task project.',
      });
    }
  }

  private async resolveWorkflowColumn(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    projectId: string,
    workflowColumnId: string | undefined,
    status: CreateTaskDto['status'],
  ) {
    const column = await transaction.workflowColumn.findFirst({
      where: {
        organizationId,
        projectId,
        archivedAt: null,
        ...(workflowColumnId ? { id: workflowColumnId } : { status }),
      },
      orderBy: { rank: 'asc' },
      select: { id: true, status: true },
    });
    if (!column) {
      throw new BadRequestException({
        code: 'TASK_WORKFLOW_COLUMN_INVALID',
        message: 'Choose an active workflow column from this project.',
      });
    }
    return column;
  }

  private taskOrderBy(
    sortBy: TaskPaginationDto['sortBy'],
    sortOrder: TaskPaginationDto['sortOrder'],
  ): Prisma.TaskOrderByWithRelationInput[] {
    if (sortBy === 'dueDate') {
      return [
        { dueDate: { sort: sortOrder, nulls: 'last' } },
        { number: 'desc' },
      ];
    }
    if (sortBy === 'createdAt') {
      return [{ createdAt: sortOrder }, { number: 'desc' }];
    }
    if (sortBy === 'priority') {
      return [{ priority: sortOrder }, { number: 'desc' }];
    }
    return [{ updatedAt: sortOrder }, { number: 'desc' }];
  }

  private parseDueBoundary(value: string, endOfDay: boolean): Date {
    const date = new Date(value);
    if (endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      date.setUTCHours(23, 59, 59, 999);
    }
    return date;
  }

  private async bumpTaskVersion(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    projectId: string,
    taskId: string,
    version: number,
  ): Promise<void> {
    const updated = await transaction.task.updateMany({
      where: {
        id: taskId,
        organizationId,
        projectId,
        archivedAt: null,
        version,
      },
      data: { version: { increment: 1 } },
    });
    if (updated.count !== 1) {
      await this.throwTaskConflictOrNotFound(
        transaction,
        organizationId,
        projectId,
        taskId,
      );
    }
  }

  private async throwTaskConflictOrNotFound(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    projectId: string,
    taskId: string,
  ): Promise<never> {
    const task = await transaction.task.findFirst({
      where: { id: taskId, organizationId, projectId, archivedAt: null },
      select: { id: true },
    });
    if (!task) this.throwTaskNotFound();
    throw new ConflictException({
      code: 'TASK_VERSION_CONFLICT',
      message: 'This task changed since it was loaded. Refresh and try again.',
    });
  }

  private async findTaskInTransaction(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    projectId: string,
    taskId: string,
  ) {
    const task = await transaction.task.findFirst({
      where: { id: taskId, organizationId, projectId, archivedAt: null },
      relationLoadStrategy: 'join',
      include: taskInclude,
    });
    if (!task) this.throwTaskNotFound();
    return task;
  }

  private toTaskResponse<
    T extends {
      assignees: Array<{ user: unknown }>;
      labelAssignments: Array<{ label: unknown }>;
    },
  >(task: T) {
    const { labelAssignments, ...taskWithoutAssignments } = task;
    return {
      ...taskWithoutAssignments,
      assignees: task.assignees.map((assignment) => assignment.user),
      labels: labelAssignments
        .map((assignment) => assignment.label)
        .sort((left, right) => {
          const leftName = (left as { name: string }).name;
          const rightName = (right as { name: string }).name;
          return leftName.localeCompare(rightName);
        }),
    };
  }

  private handleTransactionConflict(error: unknown): never {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error.code === 'P2034' || error.code === 'P2002')
    ) {
      throw new ConflictException({
        code: 'TASK_CONCURRENT_UPDATE',
        message: 'Task state changed concurrently. Please retry.',
      });
    }
    throw error;
  }

  private throwProjectNotFound(): never {
    throw new NotFoundException({
      code: 'PROJECT_NOT_FOUND',
      message: 'Project not found.',
    });
  }

  private throwTaskNotFound(): never {
    throw new NotFoundException({
      code: 'TASK_NOT_FOUND',
      message: 'Task not found.',
    });
  }

  private throwSubtaskNotFound(): never {
    throw new NotFoundException({
      code: 'SUBTASK_NOT_FOUND',
      message: 'Subtask not found.',
    });
  }
}
