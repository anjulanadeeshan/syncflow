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
  type ProjectPermission,
} from '../authorization/permissions.js';
import { ProjectAccessPolicyService } from '../authorization/project-access-policy.service.js';
import { ActivityService } from '../collaboration/activity.service.js';
import type { CreateWorkflowColumnDto } from './dto/create-workflow-column.dto.js';
import type { MoveTaskDto } from './dto/move-task.dto.js';
import type { ReorderWorkflowColumnsDto } from './dto/reorder-workflow-columns.dto.js';
import type { UpdateWorkflowColumnDto } from './dto/update-workflow-column.dto.js';

const boardTaskInclude = {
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
export class BoardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectPolicy: ProjectAccessPolicyService,
    private readonly activity: ActivityService,
  ) {}

  async getBoard(actorId: string, organizationId: string, projectId: string) {
    const membership = await this.prisma.projectMember.findFirst({
      where: { userId: actorId, organizationId, projectId },
      relationLoadStrategy: 'join',
      include: {
        project: {
          include: {
            workflowColumns: {
              where: { archivedAt: null },
              orderBy: [{ rank: 'asc' }, { id: 'asc' }],
              include: {
                tasks: {
                  where: { archivedAt: null },
                  orderBy: [{ rank: 'asc' }, { id: 'asc' }],
                  include: boardTaskInclude,
                },
              },
            },
          },
        },
      },
    });
    if (!membership) this.throwProjectNotFound();
    return {
      project: {
        id: membership.project.id,
        organizationId: membership.project.organizationId,
        name: membership.project.name,
        key: membership.project.key,
        archivedAt: membership.project.archivedAt,
        boardVersion: membership.project.boardVersion,
        role: membership.role,
      },
      columns: membership.project.workflowColumns.map((column) => ({
        ...column,
        tasks: column.tasks.map((task) => this.toTaskResponse(task)),
      })),
    };
  }

  async createColumn(
    actorId: string,
    organizationId: string,
    projectId: string,
    input: CreateWorkflowColumnDto,
  ) {
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          await this.requireProjectForMutation(
            transaction,
            actorId,
            organizationId,
            projectId,
            PROJECT_PERMISSIONS.MANAGE_WORKFLOW,
          );
          await this.ensureUniqueColumnName(
            transaction,
            organizationId,
            projectId,
            input.name,
          );
          const last = await transaction.workflowColumn.aggregate({
            where: { organizationId, projectId, archivedAt: null },
            _max: { rank: true },
          });
          const column = await transaction.workflowColumn.create({
            data: {
              organizationId,
              projectId,
              name: input.name,
              color: input.color,
              status: input.status,
              rank: (last._max.rank ?? 0) + 1_000,
            },
          });
          const project = await transaction.project.update({
            where: { id_organizationId: { id: projectId, organizationId } },
            data: { boardVersion: { increment: 1 } },
            select: { boardVersion: true },
          });
          return { column, boardVersion: project.boardVersion };
        },
        { isolationLevel: 'Serializable' },
      );
    } catch (error) {
      this.handleBoardConflict(error);
    }
  }

  async updateColumn(
    actorId: string,
    organizationId: string,
    projectId: string,
    columnId: string,
    input: UpdateWorkflowColumnDto,
  ) {
    if (
      input.name === undefined &&
      input.color === undefined &&
      input.status === undefined
    ) {
      throw new BadRequestException({
        code: 'WORKFLOW_COLUMN_UPDATE_EMPTY',
        message: 'Provide a column name, color, or status to update.',
      });
    }
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          await this.requireProjectForMutation(
            transaction,
            actorId,
            organizationId,
            projectId,
            PROJECT_PERMISSIONS.MANAGE_WORKFLOW,
          );
          if (input.name !== undefined) {
            await this.ensureUniqueColumnName(
              transaction,
              organizationId,
              projectId,
              input.name,
              columnId,
            );
          }
          const updated = await transaction.workflowColumn.updateMany({
            where: {
              id: columnId,
              organizationId,
              projectId,
              archivedAt: null,
              version: input.version,
            },
            data: {
              ...(input.name !== undefined ? { name: input.name } : {}),
              ...(input.color !== undefined ? { color: input.color } : {}),
              ...(input.status !== undefined ? { status: input.status } : {}),
              version: { increment: 1 },
            },
          });
          if (updated.count !== 1) {
            await this.throwColumnConflictOrNotFound(
              transaction,
              organizationId,
              projectId,
              columnId,
            );
          }
          if (input.status !== undefined) {
            await transaction.task.updateMany({
              where: {
                organizationId,
                projectId,
                workflowColumnId: columnId,
                archivedAt: null,
              },
              data: { status: input.status, version: { increment: 1 } },
            });
            if (input.status === 'DONE') {
              await transaction.task.updateMany({
                where: {
                  organizationId,
                  projectId,
                  workflowColumnId: columnId,
                  archivedAt: null,
                  completedAt: null,
                },
                data: { completedAt: new Date() },
              });
            } else {
              await transaction.task.updateMany({
                where: {
                  organizationId,
                  projectId,
                  workflowColumnId: columnId,
                  archivedAt: null,
                },
                data: { completedAt: null },
              });
            }
          }
          const project = await transaction.project.update({
            where: { id_organizationId: { id: projectId, organizationId } },
            data: { boardVersion: { increment: 1 } },
            select: { boardVersion: true },
          });
          const column = await transaction.workflowColumn.findFirst({
            where: {
              id: columnId,
              organizationId,
              projectId,
              archivedAt: null,
            },
          });
          if (!column) this.throwColumnNotFound();
          return { column, boardVersion: project.boardVersion };
        },
        { isolationLevel: 'Serializable' },
      );
    } catch (error) {
      this.handleBoardConflict(error);
    }
  }

  async reorderColumns(
    actorId: string,
    organizationId: string,
    projectId: string,
    input: ReorderWorkflowColumnsDto,
  ) {
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          await this.requireProjectForMutation(
            transaction,
            actorId,
            organizationId,
            projectId,
            PROJECT_PERMISSIONS.MANAGE_WORKFLOW,
          );
          const projectUpdate = await transaction.project.updateMany({
            where: {
              id: projectId,
              organizationId,
              boardVersion: input.boardVersion,
            },
            data: { boardVersion: { increment: 1 } },
          });
          if (projectUpdate.count !== 1) this.throwBoardVersionConflict();

          const columns = await transaction.workflowColumn.findMany({
            where: { organizationId, projectId, archivedAt: null },
            orderBy: { rank: 'asc' },
            select: { id: true },
          });
          const activeIds = new Set(columns.map((column) => column.id));
          if (
            activeIds.size !== input.columnIds.length ||
            input.columnIds.some((columnId) => !activeIds.has(columnId))
          ) {
            throw new BadRequestException({
              code: 'WORKFLOW_COLUMN_ORDER_INVALID',
              message:
                'Column order must contain every active project column once.',
            });
          }

          for (let index = 0; index < input.columnIds.length; index += 1) {
            await transaction.workflowColumn.update({
              where: { id: input.columnIds[index] },
              data: { rank: -(index + 1), version: { increment: 1 } },
            });
          }
          for (let index = 0; index < input.columnIds.length; index += 1) {
            await transaction.workflowColumn.update({
              where: { id: input.columnIds[index] },
              data: { rank: (index + 1) * 1_000 },
            });
          }
          const reordered = await transaction.workflowColumn.findMany({
            where: { organizationId, projectId, archivedAt: null },
            orderBy: { rank: 'asc' },
          });
          return { columns: reordered, boardVersion: input.boardVersion + 1 };
        },
        { isolationLevel: 'Serializable' },
      );
    } catch (error) {
      this.handleBoardConflict(error);
    }
  }

  async archiveColumn(
    actorId: string,
    organizationId: string,
    projectId: string,
    columnId: string,
    version: number,
  ): Promise<void> {
    try {
      await this.prisma.$transaction(
        async (transaction) => {
          await this.requireProjectForMutation(
            transaction,
            actorId,
            organizationId,
            projectId,
            PROJECT_PERMISSIONS.MANAGE_WORKFLOW,
          );
          const activeColumns = await transaction.workflowColumn.count({
            where: { organizationId, projectId, archivedAt: null },
          });
          const activeTasks = await transaction.task.count({
            where: {
              organizationId,
              projectId,
              workflowColumnId: columnId,
              archivedAt: null,
            },
          });
          if (activeColumns <= 1) {
            throw new ConflictException({
              code: 'WORKFLOW_LAST_COLUMN',
              message: 'A project must retain at least one active column.',
            });
          }
          if (activeTasks > 0) {
            throw new ConflictException({
              code: 'WORKFLOW_COLUMN_NOT_EMPTY',
              message:
                'Move all active tasks out of this column before archiving it.',
            });
          }
          const archived = await transaction.workflowColumn.updateMany({
            where: {
              id: columnId,
              organizationId,
              projectId,
              archivedAt: null,
              version,
            },
            data: { archivedAt: new Date(), version: { increment: 1 } },
          });
          if (archived.count !== 1) {
            await this.throwColumnConflictOrNotFound(
              transaction,
              organizationId,
              projectId,
              columnId,
            );
          }
          await transaction.project.update({
            where: { id_organizationId: { id: projectId, organizationId } },
            data: { boardVersion: { increment: 1 } },
          });
        },
        { isolationLevel: 'Serializable' },
      );
    } catch (error) {
      this.handleBoardConflict(error);
    }
  }

  async moveTask(
    actorId: string,
    organizationId: string,
    projectId: string,
    taskId: string,
    input: MoveTaskDto,
  ) {
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          await this.requireProjectForMutation(
            transaction,
            actorId,
            organizationId,
            projectId,
            PROJECT_PERMISSIONS.MANAGE_TASKS,
          );
          const task = await transaction.task.findFirst({
            where: { id: taskId, organizationId, projectId, archivedAt: null },
            select: {
              id: true,
              workflowColumnId: true,
              status: true,
              version: true,
            },
          });
          if (!task) this.throwTaskNotFound();
          if (task.version !== input.taskVersion)
            this.throwTaskVersionConflict();

          const targetColumn = await transaction.workflowColumn.findFirst({
            where: {
              id: input.targetColumnId,
              organizationId,
              projectId,
              archivedAt: null,
            },
            select: { id: true, status: true },
          });
          if (!targetColumn) this.throwColumnNotFound();

          const sourceTasks = await transaction.task.findMany({
            where: {
              organizationId,
              projectId,
              workflowColumnId: task.workflowColumnId,
              archivedAt: null,
            },
            orderBy: [{ rank: 'asc' }, { id: 'asc' }],
            select: { id: true },
          });
          const sameColumn = task.workflowColumnId === targetColumn.id;
          const targetTasks = sameColumn
            ? sourceTasks
            : await transaction.task.findMany({
                where: {
                  organizationId,
                  projectId,
                  workflowColumnId: targetColumn.id,
                  archivedAt: null,
                },
                orderBy: [{ rank: 'asc' }, { id: 'asc' }],
                select: { id: true },
              });
          const sourceOrder = sourceTasks
            .map((item) => item.id)
            .filter((id) => id !== taskId);
          const targetOrder = targetTasks
            .map((item) => item.id)
            .filter((id) => id !== taskId);
          if (input.targetIndex > targetOrder.length) {
            throw new BadRequestException({
              code: 'TASK_MOVE_POSITION_INVALID',
              message:
                'The requested task position is outside the target column.',
            });
          }
          targetOrder.splice(input.targetIndex, 0, taskId);

          const affectedIds = Array.from(
            new Set([...sourceOrder, ...targetOrder, taskId]),
          );
          for (let index = 0; index < affectedIds.length; index += 1) {
            await transaction.task.update({
              where: { id: affectedIds[index] },
              data: { rank: -(index + 1) },
            });
          }

          if (!sameColumn) {
            for (let index = 0; index < sourceOrder.length; index += 1) {
              await transaction.task.update({
                where: { id: sourceOrder[index] },
                data: {
                  workflowColumnId: task.workflowColumnId,
                  rank: (index + 1) * 1_000,
                },
              });
            }
          }
          for (let index = 0; index < targetOrder.length; index += 1) {
            await transaction.task.update({
              where: { id: targetOrder[index] },
              data: {
                workflowColumnId: targetColumn.id,
                rank: (index + 1) * 1_000,
              },
            });
          }
          await transaction.task.update({
            where: { id: taskId },
            data: {
              status: targetColumn.status,
              ...(task.status !== targetColumn.status
                ? {
                    completedAt:
                      targetColumn.status === 'DONE' ? new Date() : null,
                  }
                : {}),
              version: { increment: 1 },
            },
          });
          await this.activity.record(transaction, {
            organizationId,
            projectId,
            taskId,
            actorId,
            entityType: 'TASK',
            entityId: taskId,
            action: 'TASK_MOVED',
            metadata: {
              fromColumnId: task.workflowColumnId,
              toColumnId: targetColumn.id,
              fromStatus: task.status,
              toStatus: targetColumn.status,
              targetIndex: input.targetIndex,
            },
          });
          if (task.status !== 'DONE' && targetColumn.status === 'DONE') {
            await this.activity.record(transaction, {
              organizationId,
              projectId,
              taskId,
              actorId,
              entityType: 'TASK',
              entityId: taskId,
              action: 'TASK_COMPLETED',
              metadata: { fromStatus: task.status },
            });
          }

          const movedTask = await transaction.task.findFirst({
            where: { id: taskId, organizationId, projectId, archivedAt: null },
            relationLoadStrategy: 'join',
            include: boardTaskInclude,
          });
          if (!movedTask) this.throwTaskNotFound();
          const placements = await transaction.task.findMany({
            where: {
              id: { in: affectedIds },
              organizationId,
              projectId,
              archivedAt: null,
            },
            orderBy: [{ workflowColumnId: 'asc' }, { rank: 'asc' }],
            select: {
              id: true,
              workflowColumnId: true,
              rank: true,
              status: true,
              version: true,
            },
          });
          return { task: this.toTaskResponse(movedTask), placements };
        },
        { isolationLevel: 'Serializable' },
      );
    } catch (error) {
      this.handleBoardConflict(error);
    }
  }

  private async requireProjectForMutation(
    transaction: Prisma.TransactionClient,
    userId: string,
    organizationId: string,
    projectId: string,
    permission: ProjectPermission,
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
  }

  private async ensureUniqueColumnName(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    projectId: string,
    name: string,
    excludedId?: string,
  ) {
    const duplicate = await transaction.workflowColumn.findFirst({
      where: {
        organizationId,
        projectId,
        archivedAt: null,
        name: { equals: name, mode: 'insensitive' },
        ...(excludedId ? { id: { not: excludedId } } : {}),
      },
      select: { id: true },
    });
    if (duplicate) {
      throw new ConflictException({
        code: 'WORKFLOW_COLUMN_NAME_TAKEN',
        message: 'An active workflow column already uses this name.',
      });
    }
  }

  private async throwColumnConflictOrNotFound(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    projectId: string,
    columnId: string,
  ): Promise<never> {
    const column = await transaction.workflowColumn.findFirst({
      where: { id: columnId, organizationId, projectId, archivedAt: null },
      select: { id: true },
    });
    if (!column) this.throwColumnNotFound();
    throw new ConflictException({
      code: 'WORKFLOW_COLUMN_VERSION_CONFLICT',
      message:
        'This column changed since it was loaded. Refresh and try again.',
    });
  }

  private handleBoardConflict(error: unknown): never {
    if (
      this.isPrismaError(error, 'P2034') ||
      this.isPrismaError(error, 'P2002')
    ) {
      throw new ConflictException({
        code: 'BOARD_CONCURRENT_UPDATE',
        message: 'The board changed concurrently. Reload and try again.',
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
      labels: labelAssignments.map((assignment) => assignment.label),
    };
  }

  private throwProjectNotFound(): never {
    throw new NotFoundException({
      code: 'PROJECT_NOT_FOUND',
      message: 'Project not found.',
    });
  }

  private throwColumnNotFound(): never {
    throw new NotFoundException({
      code: 'WORKFLOW_COLUMN_NOT_FOUND',
      message: 'Workflow column not found.',
    });
  }

  private throwTaskNotFound(): never {
    throw new NotFoundException({
      code: 'TASK_NOT_FOUND',
      message: 'Task not found.',
    });
  }

  private throwTaskVersionConflict(): never {
    throw new ConflictException({
      code: 'TASK_VERSION_CONFLICT',
      message: 'This task changed since it was loaded. Reload and try again.',
    });
  }

  private throwBoardVersionConflict(): never {
    throw new ConflictException({
      code: 'BOARD_VERSION_CONFLICT',
      message:
        'The workflow changed since it was loaded. Reload and try again.',
    });
  }
}
