import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import { fromDateOnly, notFound, toDateOnly } from '../learning/learning.helpers.js';
import type { CreateMilestoneDto, UpdateMilestoneDto } from './dto/project-work.dto.js';
import { daysUntil, milestoneState } from './milestone-status.js';

type MilestoneRow = {
  id: string; title: string; description: string | null; dueDate: Date; completedAt: Date | null;
};

export function toMilestone(row: MilestoneRow, today: string) {
  const dueDate = fromDateOnly(row.dueDate)!;
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    dueDate,
    completedAt: row.completedAt?.toISOString() ?? null,
    daysLeft: daysUntil(dueDate, today),
    state: milestoneState(dueDate, row.completedAt !== null, today),
  };
}

@Injectable()
export class MilestonesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(organizationId: string, projectId: string, today: string) {
    const rows = await this.prisma.milestone.findMany({
      where: { organizationId, projectId },
      orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }],
    });
    return { milestones: rows.map((row) => toMilestone(row, today)) };
  }

  async create(organizationId: string, projectId: string, input: CreateMilestoneDto, today: string) {
    const row = await this.prisma.milestone.create({
      data: {
        organizationId,
        projectId,
        title: input.title,
        description: input.description || null,
        dueDate: toDateOnly(input.dueDate),
      },
    });
    return { milestone: toMilestone(row, today) };
  }

  async update(organizationId: string, projectId: string, id: string, input: UpdateMilestoneDto, today: string) {
    await this.require(organizationId, projectId, id);
    const row = await this.prisma.milestone.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description || null } : {}),
        ...(input.dueDate !== undefined ? { dueDate: toDateOnly(input.dueDate) } : {}),
        ...(input.completed !== undefined ? { completedAt: input.completed ? new Date() : null } : {}),
      },
    });
    return { milestone: toMilestone(row, today) };
  }

  async remove(organizationId: string, projectId: string, id: string): Promise<void> {
    await this.require(organizationId, projectId, id);
    await this.prisma.milestone.delete({ where: { id } });
  }

  /** The id must belong to this project; anything else looks like a missing milestone. */
  private async require(organizationId: string, projectId: string, id: string) {
    const row = await this.prisma.milestone.findFirst({ where: { id, organizationId, projectId }, select: { id: true } });
    if (!row) notFound('MILESTONE_NOT_FOUND', 'Milestone not found.');
  }
}
