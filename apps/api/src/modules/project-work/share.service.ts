import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import { localDateString } from '../dashboard/dashboard.time.js';
import { fromDateOnly, notFound, toDateOnly } from '../learning/learning.helpers.js';
import { milestoneState, daysUntil } from './milestone-status.js';
import type { CreateShareLinkDto } from './dto/references.dto.js';
import { LogbookService } from './logbook.service.js';

const DAY_MS = 86_400_000;
const LOGBOOK_WEEKS = 6;

export const hashShareToken = (token: string) => createHash('sha256').update(token).digest('hex');

const shareSelect = {
  id: true, label: true, includeLogbook: true, expiresAt: true, revokedAt: true, lastViewedAt: true, viewCount: true, createdAt: true,
} as const;
type ShareRow = {
  id: string; label: string; includeLogbook: boolean; expiresAt: Date; revokedAt: Date | null;
  lastViewedAt: Date | null; viewCount: number; createdAt: Date;
};

function toShare(row: ShareRow, now: Date) {
  return {
    id: row.id,
    label: row.label,
    includeLogbook: row.includeLogbook,
    expiresAt: row.expiresAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    lastViewedAt: row.lastViewedAt?.toISOString() ?? null,
    viewCount: row.viewCount,
    status: row.revokedAt ? 'REVOKED' : row.expiresAt <= now ? 'EXPIRED' : 'ACTIVE',
  } as const;
}

/**
 * Supervisor share links. The token is 256 random bits, shown once and stored
 * only as a SHA-256 hash. A link is bound to one project and exposes a fixed,
 * read-only set of fields: no comments, no other projects, no member emails.
 */
@Injectable()
export class ShareService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logbook: LogbookService,
  ) {}

  async list(organizationId: string, projectId: string) {
    const rows = await this.prisma.projectShareLink.findMany({
      where: { organizationId, projectId }, select: shareSelect, orderBy: { createdAt: 'desc' }, take: 50,
    });
    const now = new Date();
    return { links: rows.map((row) => toShare(row, now)) };
  }

  async create(userId: string, organizationId: string, projectId: string, input: CreateShareLinkDto) {
    const token = randomBytes(32).toString('base64url');
    const now = new Date();
    const row = await this.prisma.projectShareLink.create({
      data: {
        organizationId, projectId, createdById: userId,
        tokenHash: hashShareToken(token),
        label: input.label,
        includeLogbook: input.includeLogbook ?? true,
        expiresAt: new Date(now.getTime() + input.expiresInDays * DAY_MS),
      },
      select: shareSelect,
    });
    // The only time the raw token leaves the server.
    return { ...toShare(row, now), token };
  }

  async revoke(organizationId: string, projectId: string, shareId: string) {
    const result = await this.prisma.projectShareLink.updateMany({
      where: { id: shareId, organizationId, projectId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (result.count === 0) notFound('SHARE_LINK_NOT_FOUND', 'Share link not found.');
  }

  /** What an anonymous visitor with a valid token sees. Any failure is the same 404. */
  async view(token: string) {
    const now = new Date();
    const link = await this.prisma.projectShareLink.findUnique({
      where: { tokenHash: hashShareToken(token) },
      select: {
        id: true, label: true, includeLogbook: true, expiresAt: true, revokedAt: true,
        organizationId: true, projectId: true, createdById: true,
        createdBy: { select: { name: true, timezone: true } },
        project: { select: { name: true, key: true, description: true, color: true, archivedAt: true } },
      },
    });
    if (!link || link.revokedAt || link.expiresAt <= now) notFound('SHARE_LINK_NOT_FOUND', 'This link is invalid or has expired.');

    const { organizationId, projectId } = link;
    const timeZone = link.createdBy.timezone;
    const today = localDateString(now, timeZone);

    const [total, done, milestones, weeks] = await Promise.all([
      this.prisma.task.count({ where: { organizationId, projectId, archivedAt: null } }),
      this.prisma.task.count({ where: { organizationId, projectId, archivedAt: null, completedAt: { not: null } } }),
      this.prisma.milestone.findMany({ where: { organizationId, projectId }, orderBy: { dueDate: 'asc' }, take: 50 }),
      link.includeLogbook ? this.weekly(link.createdById, timeZone, organizationId, projectId) : Promise.resolve(null),
      this.prisma.projectShareLink.update({ where: { id: link.id }, data: { lastViewedAt: now, viewCount: { increment: 1 } }, select: { id: true } }),
    ]);

    return {
      label: link.label,
      sharedBy: link.createdBy.name,
      project: { name: link.project.name, key: link.project.key, description: link.project.description, color: link.project.color },
      expiresAt: link.expiresAt.toISOString(),
      progress: { total, done, percent: total === 0 ? 0 : Math.round((done / total) * 100) },
      milestones: milestones.map((milestone) => {
        const dueDate = fromDateOnly(milestone.dueDate)!;
        return {
          title: milestone.title,
          dueDate,
          completed: milestone.completedAt !== null,
          daysLeft: daysUntil(dueDate, today),
          state: milestoneState(dueDate, milestone.completedAt !== null, today),
        };
      }),
      logbook: weeks,
    };
  }

  private async weekly(userId: string, timeZone: string, organizationId: string, projectId: string) {
    const { weeks } = await this.logbook.weeks(userId, timeZone, organizationId, projectId, LOGBOOK_WEEKS);
    const oldest = weeks[weeks.length - 1]!.weekStart;
    const entries = await this.prisma.logbookEntry.findMany({
      where: { userId, projectId, weekStart: { gte: toDateOnly(oldest) } },
      select: { weekStart: true, reflection: true },
    });
    const text = new Map(entries.map((entry) => [fromDateOnly(entry.weekStart)!, entry.reflection]));
    return weeks.map((week) => ({
      weekStart: week.weekStart,
      weekEnd: week.weekEnd,
      tasksCompleted: week.tasksCompleted,
      timeMinutes: week.timeMinutes,
      reflection: text.get(week.weekStart) ?? '',
    }));
  }
}
