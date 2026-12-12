import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';

export type ActivityAction =
  | 'TASK_CREATED'
  | 'TASK_UPDATED'
  | 'TASK_ASSIGNEES_CHANGED'
  | 'TASK_PRIORITY_CHANGED'
  | 'TASK_MOVED'
  | 'TASK_COMPLETED'
  | 'TASK_ARCHIVED'
  | 'COMMENT_CREATED'
  | 'COMMENT_EDITED'
  | 'COMMENT_DELETED';

@Injectable()
export class ActivityService {
  record(
    transaction: Prisma.TransactionClient,
    input: {
      organizationId: string;
      projectId: string;
      taskId: string;
      actorId: string;
      entityType: 'TASK' | 'COMMENT';
      entityId: string;
      action: ActivityAction;
      metadata?: Prisma.InputJsonObject;
    },
  ) {
    return transaction.activityLog.create({
      data: {
        organizationId: input.organizationId,
        projectId: input.projectId,
        taskId: input.taskId,
        actorId: input.actorId,
        entityType: input.entityType,
        entityId: input.entityId,
        action: input.action,
        metadata: input.metadata ?? {},
      },
    });
  }
}
