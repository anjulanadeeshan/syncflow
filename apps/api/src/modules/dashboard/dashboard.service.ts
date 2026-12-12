import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import { TASK_PRIORITIES } from '../tasks/task.types.js';
import type { MyTasksQueryDto } from './dto/my-tasks-query.dto.js';
import { localDateString, localDayBounds } from './dashboard.time.js';
import { toDateOnly } from '../learning/learning.helpers.js';
import { addDays } from '../learning/learning.stats.js';
import { daysUntil, milestoneState } from '../project-work/milestone-status.js';
import { computeProjectHealth } from './project-health.js';

const DAY_MS = 86_400_000;
const TREND_DAYS = 30;

const taskCardSelect = {
  id: true,
  number: true,
  title: true,
  priority: true,
  status: true,
  dueDate: true,
  organizationId: true,
  project: { select: { id: true, key: true, name: true, color: true } },
} satisfies Prisma.TaskSelect;

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Single-user view across every project the user is a member of.
   * Membership is the only visibility rule: tasks, counts and activity for
   * projects the user does not belong to never enter any query below.
   */
  async getDashboard(userId: string, timeZone: string) {
    const now = new Date();
    const { start: todayStart, end: todayEnd } = localDayBounds(now, timeZone);

    const memberships = await this.prisma.projectMember.findMany({
      where: { userId, project: { archivedAt: null } },
      select: {
        project: {
          select: {
            id: true,
            organizationId: true,
            name: true,
            key: true,
            color: true,
            status: true,
            pinned: true,
            startDate: true,
            targetDate: true,
            organization: { select: { name: true } },
          },
        },
      },
      take: 200,
    });
    const projects = memberships.map((membership) => membership.project);
    const projectIds = projects.map((project) => project.id);

    if (projectIds.length === 0) return this.emptyDashboard(now, todayStart);

    const todayDate = localDateString(now, timeZone);
    const inMyProjects = { projectId: { in: projectIds }, archivedAt: null };
    const open = { status: { not: 'DONE' as const } };
    const weekAhead = new Date(todayEnd.getTime() + 6 * DAY_MS);
    const fortnightAhead = new Date(todayEnd.getTime() + 13 * DAY_MS);
    const trendStart = new Date(todayStart.getTime() - (TREND_DAYS - 1) * DAY_MS);
    const weekAgo = new Date(todayStart.getTime() - 6 * DAY_MS);
    const assignedToMe = { assignees: { some: { userId } } };

    const [
      statusCounts,
      overdueCounts,
      nextDeadlines,
      priorityCounts,
      dueThisWeek,
      completedThisWeek,
      assignedOpen,
      attention,
      upcoming,
      trendRows,
      activity,
      milestoneRows,
    ] = await Promise.all([
      this.prisma.task.groupBy({
        by: ['projectId', 'status'],
        where: inMyProjects,
        _count: { _all: true },
      }),
      this.prisma.task.groupBy({
        by: ['projectId'],
        where: { ...inMyProjects, ...open, dueDate: { lt: todayStart } },
        _count: { _all: true },
      }),
      this.prisma.task.groupBy({
        by: ['projectId'],
        where: { ...inMyProjects, ...open, dueDate: { gte: todayStart } },
        _min: { dueDate: true },
      }),
      this.prisma.task.groupBy({
        by: ['priority'],
        where: { ...inMyProjects, ...open },
        _count: { _all: true },
      }),
      this.prisma.task.count({
        where: {
          ...inMyProjects,
          ...open,
          dueDate: { gte: todayStart, lt: weekAhead },
        },
      }),
      this.prisma.task.count({
        where: { ...inMyProjects, completedAt: { gte: weekAgo } },
      }),
      this.prisma.task.count({
        where: { ...inMyProjects, ...open, ...assignedToMe },
      }),
      this.prisma.task.findMany({
        where: {
          ...inMyProjects,
          ...open,
          ...assignedToMe,
          dueDate: { lt: todayEnd },
        },
        select: taskCardSelect,
        orderBy: [{ dueDate: 'asc' }, { priority: 'desc' }],
        take: 20,
      }),
      this.prisma.task.findMany({
        where: {
          ...inMyProjects,
          ...open,
          ...assignedToMe,
          dueDate: { gte: todayEnd, lt: fortnightAhead },
        },
        select: taskCardSelect,
        orderBy: { dueDate: 'asc' },
        take: 30,
      }),
      this.prisma.$queryRaw<Array<{ day: string; count: bigint }>>(Prisma.sql`
        SELECT to_char((completed_at AT TIME ZONE ${timeZone}), 'YYYY-MM-DD') AS day,
               count(*) AS count
        FROM tasks
        WHERE project_id = ANY(${projectIds}::uuid[])
          AND archived_at IS NULL
          AND completed_at >= ${trendStart}
        GROUP BY 1
      `),
      this.prisma.activityLog.findMany({
        where: { projectId: { in: projectIds } },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          action: true,
          createdAt: true,
          metadata: true,
          actor: { select: { id: true, name: true } },
          task: {
            select: {
              id: true,
              number: true,
              title: true,
              project: { select: { id: true, key: true, color: true } },
            },
          },
        },
      }),
      // Open milestones that are overdue or due within two months.
      this.prisma.milestone.findMany({
        where: {
          projectId: { in: projectIds },
          completedAt: null,
          dueDate: { lte: toDateOnly(addDays(todayDate, 60)) },
        },
        orderBy: { dueDate: 'asc' },
        take: 8,
        select: {
          id: true,
          title: true,
          dueDate: true,
          organizationId: true,
          project: { select: { id: true, key: true, name: true, color: true } },
        },
      }),
    ]);

    const perProject = new Map<
      string,
      { total: number; done: number; inProgress: number }
    >();
    for (const row of statusCounts) {
      const entry = perProject.get(row.projectId) ?? {
        total: 0,
        done: 0,
        inProgress: 0,
      };
      entry.total += row._count._all;
      if (row.status === 'DONE') entry.done += row._count._all;
      if (row.status === 'IN_PROGRESS') entry.inProgress += row._count._all;
      perProject.set(row.projectId, entry);
    }
    const overdueByProject = new Map(
      overdueCounts.map((row) => [row.projectId, row._count._all]),
    );
    const deadlineByProject = new Map(
      nextDeadlines.map((row) => [row.projectId, row._min.dueDate]),
    );

    const projectCards = projects
      .map((project) => {
        const counts = perProject.get(project.id) ?? {
          total: 0,
          done: 0,
          inProgress: 0,
        };
        const overdue = overdueByProject.get(project.id) ?? 0;
        return {
          id: project.id,
          organizationId: project.organizationId,
          organizationName: project.organization.name,
          name: project.name,
          key: project.key,
          color: project.color,
          status: project.status,
          pinned: project.pinned,
          startDate: project.startDate,
          targetDate: project.targetDate,
          totalTasks: counts.total,
          doneTasks: counts.done,
          inProgressTasks: counts.inProgress,
          progressPercent:
            counts.total === 0
              ? 0
              : Math.round((counts.done / counts.total) * 100),
          overdueTasks: overdue,
          nextDeadline: deadlineByProject.get(project.id) ?? null,
          health: computeProjectHealth({
            status: project.status,
            startDate: project.startDate,
            targetDate: project.targetDate,
            total: counts.total,
            done: counts.done,
            overdue,
            now,
          }),
        };
      })
      .sort(
        (a, b) =>
          Number(b.pinned) - Number(a.pinned) || a.name.localeCompare(b.name),
      );

    const openTasks = projectCards.reduce(
      (sum, card) => sum + (card.totalTasks - card.doneTasks),
      0,
    );
    const overdueTasks = projectCards.reduce(
      (sum, card) => sum + card.overdueTasks,
      0,
    );

    const priorities = Object.fromEntries(
      TASK_PRIORITIES.map((priority) => [priority, 0]),
    ) as Record<(typeof TASK_PRIORITIES)[number], number>;
    for (const row of priorityCounts) priorities[row.priority] = row._count._all;

    const trendByDay = new Map(
      trendRows.map((row) => [row.day, Number(row.count)]),
    );
    const completionTrend = Array.from({ length: TREND_DAYS }, (_, index) => {
      const dayStart = new Date(trendStart.getTime() + index * DAY_MS);
      const label = new Intl.DateTimeFormat('en-CA', {
        timeZone: timeZone,
      }).format(new Date(dayStart.getTime() + 12 * 3_600_000));
      return { date: label, count: trendByDay.get(label) ?? 0 };
    });

    return {
      generatedAt: now.toISOString(),
      today: todayStart.toISOString(),
      summary: {
        activeProjects: projectCards.filter((card) => card.status === 'ACTIVE')
          .length,
        totalProjects: projectCards.length,
        openTasks,
        overdueTasks,
        dueThisWeek,
        completedThisWeek,
        assignedToMe: assignedOpen,
      },
      projects: projectCards,
      attention,
      upcoming,
      milestones: milestoneRows.map((row) => {
        const dueDate = row.dueDate.toISOString().slice(0, 10);
        return {
          id: row.id,
          title: row.title,
          dueDate,
          daysLeft: daysUntil(dueDate, todayDate),
          state: milestoneState(dueDate, false, todayDate),
          organizationId: row.organizationId,
          project: row.project,
        };
      }),
      workloadByPriority: priorities,
      completionTrend,
      recentActivity: activity,
    };
  }

  /** Tasks assigned to the user across every project they belong to. */
  async listMyTasks(userId: string, timeZone: string, query: MyTasksQueryDto) {
    const now = new Date();
    const { start: todayStart, end: todayEnd } = localDayBounds(now, timeZone);
    const weekAhead = new Date(todayEnd.getTime() + 6 * DAY_MS);

    const due: Prisma.TaskWhereInput =
      query.due === 'overdue'
        ? { dueDate: { lt: todayStart } }
        : query.due === 'today'
          ? { dueDate: { gte: todayStart, lt: todayEnd } }
          : query.due === 'week'
            ? { dueDate: { gte: todayStart, lt: weekAhead } }
            : query.due === 'none'
              ? { dueDate: null }
              : {};
    const status: Prisma.TaskWhereInput = query.status
      ? { status: query.status }
      : query.includeDone === 'true'
        ? {}
        : { status: { not: 'DONE' } };

    const where: Prisma.TaskWhereInput = {
      archivedAt: null,
      assignees: { some: { userId } },
      project: {
        archivedAt: null,
        memberships: { some: { userId } },
        ...(query.projectId ? { id: query.projectId } : {}),
      },
      ...(query.priority ? { priority: query.priority } : {}),
      ...status,
      ...due,
      ...(query.search
        ? { title: { contains: query.search, mode: 'insensitive' as const } }
        : {}),
    };

    const [tasks, total] = await this.prisma.$transaction([
      this.prisma.task.findMany({
        where,
        select: { ...taskCardSelect, completedAt: true },
        orderBy: [
          { dueDate: { sort: 'asc', nulls: 'last' } },
          { priority: 'desc' },
          { createdAt: 'desc' },
        ],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.task.count({ where }),
    ]);
    return { tasks, total, page: query.page, limit: query.limit };
  }

  private emptyDashboard(now: Date, todayStart: Date) {
    return {
      generatedAt: now.toISOString(),
      today: todayStart.toISOString(),
      summary: {
        activeProjects: 0,
        totalProjects: 0,
        openTasks: 0,
        overdueTasks: 0,
        dueThisWeek: 0,
        completedThisWeek: 0,
        assignedToMe: 0,
      },
      projects: [],
      attention: [],
      upcoming: [],
      milestones: [],
      workloadByPriority: { LOW: 0, MEDIUM: 0, HIGH: 0, URGENT: 0 },
      completionTrend: [],
      recentActivity: [],
    };
  }
}
