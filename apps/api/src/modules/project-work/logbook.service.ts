import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import { localDateString, startOfLocalDate } from '../dashboard/dashboard.time.js';
import { addDays } from '../learning/learning.stats.js';
import { fromDateOnly, toDateOnly } from '../learning/learning.helpers.js';
import { mondayOf, weekDays } from './week.js';

@Injectable()
export class LogbookService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * One logbook week: the computed summary (tasks completed, time logged,
   * milestones) plus the caller's own reflection. Tasks and milestones are
   * project-wide; time is only the caller's.
   */
  async week(userId: string, timeZone: string, organizationId: string, projectId: string, weekParam: string | undefined) {
    const weekStart = mondayOf(weekParam ?? localDateString(new Date(), timeZone));
    const weekEnd = addDays(weekStart, 7);
    const from = startOfLocalDate(weekStart, timeZone);
    const to = startOfLocalDate(weekEnd, timeZone);

    const [completed, created, time, milestones, entry, project] = await Promise.all([
      this.prisma.task.findMany({
        where: { organizationId, projectId, completedAt: { gte: from, lt: to } },
        select: { id: true, number: true, title: true },
        orderBy: { completedAt: 'asc' },
      }),
      this.prisma.task.count({ where: { organizationId, projectId, createdAt: { gte: from, lt: to } } }),
      this.prisma.timeEntry.findMany({
        where: { userId, organizationId, projectId, timerStartedAt: null, workedOn: { gte: toDateOnly(weekStart), lt: toDateOnly(weekEnd) } },
        select: { workedOn: true, minutes: true },
      }),
      this.prisma.milestone.findMany({
        where: {
          organizationId,
          projectId,
          OR: [
            { dueDate: { gte: toDateOnly(weekStart), lt: toDateOnly(weekEnd) } },
            { completedAt: { gte: from, lt: to } },
          ],
        },
        orderBy: { dueDate: 'asc' },
      }),
      this.prisma.logbookEntry.findUnique({
        where: { projectId_userId_weekStart: { projectId, userId, weekStart: toDateOnly(weekStart) } },
      }),
      this.prisma.project.findUnique({ where: { id: projectId }, select: { key: true, name: true } }),
    ]);

    const byDay = weekDays(weekStart).map((date) => ({
      date,
      minutes: time.filter((row) => fromDateOnly(row.workedOn) === date).reduce((sum, row) => sum + row.minutes, 0),
    }));
    return {
      project,
      weekStart,
      weekEnd: addDays(weekStart, 6),
      tasksCompleted: completed.map((task) => ({ id: task.id, key: `${project?.key}-${task.number}`, title: task.title })),
      tasksCreated: created,
      timeMinutes: byDay.reduce((sum, day) => sum + day.minutes, 0),
      timeByDay: byDay,
      milestones: milestones.map((milestone) => ({
        id: milestone.id,
        title: milestone.title,
        dueDate: fromDateOnly(milestone.dueDate)!,
        completed: milestone.completedAt !== null,
      })),
      reflection: entry?.reflection ?? '',
      reflectionUpdatedAt: entry?.updatedAt.toISOString() ?? null,
    };
  }

  /** The last N weeks at a glance, newest first: three queries however many weeks. */
  async weeks(userId: string, timeZone: string, organizationId: string, projectId: string, count: number) {
    const thisWeek = mondayOf(localDateString(new Date(), timeZone));
    const starts = Array.from({ length: count }, (_unused, index) => addDays(thisWeek, -7 * index));
    const oldest = starts[starts.length - 1]!;
    const from = startOfLocalDate(oldest, timeZone);

    const [time, completed, reflections] = await Promise.all([
      this.prisma.timeEntry.findMany({
        where: { userId, organizationId, projectId, timerStartedAt: null, workedOn: { gte: toDateOnly(oldest) } },
        select: { workedOn: true, minutes: true },
      }),
      this.prisma.task.findMany({
        where: { organizationId, projectId, completedAt: { gte: from } },
        select: { completedAt: true },
      }),
      this.prisma.logbookEntry.findMany({
        where: { userId, projectId, weekStart: { gte: toDateOnly(oldest) } },
        select: { weekStart: true },
      }),
    ]);

    const weekOf = (date: string) => mondayOf(date);
    const minutes = new Map<string, number>();
    for (const row of time) {
      const key = weekOf(fromDateOnly(row.workedOn)!);
      minutes.set(key, (minutes.get(key) ?? 0) + row.minutes);
    }
    const done = new Map<string, number>();
    for (const row of completed) {
      const key = weekOf(localDateString(row.completedAt!, timeZone));
      done.set(key, (done.get(key) ?? 0) + 1);
    }
    const written = new Set(reflections.map((row) => fromDateOnly(row.weekStart)!));
    return {
      weeks: starts.map((weekStart) => ({
        weekStart,
        weekEnd: addDays(weekStart, 6),
        timeMinutes: minutes.get(weekStart) ?? 0,
        tasksCompleted: done.get(weekStart) ?? 0,
        hasReflection: written.has(weekStart),
      })),
    };
  }

  /** An empty reflection removes the entry. */
  async saveReflection(userId: string, organizationId: string, projectId: string, weekParam: string, reflection: string) {
    const weekStart = toDateOnly(mondayOf(weekParam));
    const key = { projectId_userId_weekStart: { projectId, userId, weekStart } };
    if (!reflection) {
      await this.prisma.logbookEntry.deleteMany({ where: { projectId, userId, weekStart } });
      return { reflection: '' };
    }
    const row = await this.prisma.logbookEntry.upsert({
      where: key,
      create: { organizationId, projectId, userId, weekStart, reflection },
      update: { reflection },
    });
    return { reflection: row.reflection };
  }
}
