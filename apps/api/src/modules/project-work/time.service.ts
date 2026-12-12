import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import { localDateString } from '../dashboard/dashboard.time.js';
import { addDays } from '../learning/learning.stats.js';
import { badRequest, fromDateOnly, notFound, toDateOnly } from '../learning/learning.helpers.js';
import type { CreateTimeEntryDto, StartTimerDto, UpdateTimeEntryDto } from './dto/project-work.dto.js';
import { mondayOf, weekDays } from './week.js';

/** A forgotten timer must not log days of work. */
export const MAX_TIMER_MINUTES = 720;

const entrySelect = {
  id: true,
  projectId: true,
  workedOn: true,
  minutes: true,
  timerStartedAt: true,
  note: true,
  task: { select: { id: true, number: true, title: true } },
  project: { select: { key: true, name: true, organizationId: true } },
} as const;

type EntryRow = {
  id: string; projectId: string; workedOn: Date; minutes: number; timerStartedAt: Date | null; note: string | null;
  task: { id: string; number: number; title: string } | null;
  project: { key: string; name: string; organizationId: string };
};

export function elapsedMinutes(startedAt: Date, now: Date): number {
  const minutes = Math.round((now.getTime() - startedAt.getTime()) / 60_000);
  return Math.min(MAX_TIMER_MINUTES, Math.max(1, minutes));
}

function toEntry(row: EntryRow, now: Date) {
  const running = row.timerStartedAt !== null;
  return {
    id: row.id,
    projectId: row.projectId,
    organizationId: row.project.organizationId,
    project: { key: row.project.key, name: row.project.name },
    task: row.task,
    workedOn: fromDateOnly(row.workedOn)!,
    minutes: running ? elapsedMinutes(row.timerStartedAt!, now) : row.minutes,
    running,
    timerStartedAt: row.timerStartedAt?.toISOString() ?? null,
    note: row.note,
  };
}

@Injectable()
export class TimeService {
  constructor(private readonly prisma: PrismaService) {}

  /** The user's running timer, in any project. */
  async currentTimer(userId: string) {
    const row = await this.prisma.timeEntry.findFirst({
      where: { userId, timerStartedAt: { not: null } },
      select: entrySelect,
    });
    return { timer: row ? toEntry(row, new Date()) : null };
  }

  async start(userId: string, timeZone: string, organizationId: string, projectId: string, input: StartTimerDto) {
    if (input.taskId) await this.requireTask(organizationId, projectId, input.taskId);
    const now = new Date();
    // Serializable: two quick clicks must not leave two timers running.
    const row = await this.prisma.$transaction(
      async (tx) => {
        const running = await tx.timeEntry.findMany({ where: { userId, timerStartedAt: { not: null } } });
        for (const entry of running) {
          await tx.timeEntry.update({
            where: { id: entry.id },
            data: { minutes: elapsedMinutes(entry.timerStartedAt!, now), timerStartedAt: null },
          });
        }
        return tx.timeEntry.create({
          data: {
            organizationId,
            projectId,
            userId,
            taskId: input.taskId ?? null,
            workedOn: toDateOnly(localDateString(now, timeZone)),
            timerStartedAt: now,
            note: input.note || null,
          },
          select: entrySelect,
        });
      },
      { isolationLevel: 'Serializable' },
    );
    return { timer: toEntry(row, now) };
  }

  async stop(userId: string, organizationId: string, projectId: string, id: string) {
    const entry = await this.requireOwn(userId, organizationId, projectId, id);
    if (entry.timerStartedAt === null) badRequest('TIMER_NOT_RUNNING', 'That timer is not running.');
    const now = new Date();
    const row = await this.prisma.timeEntry.update({
      where: { id },
      data: { minutes: elapsedMinutes(entry.timerStartedAt, now), timerStartedAt: null },
      select: entrySelect,
    });
    return { entry: toEntry(row, now) };
  }

  async create(userId: string, timeZone: string, organizationId: string, projectId: string, input: CreateTimeEntryDto) {
    if (input.taskId) await this.requireTask(organizationId, projectId, input.taskId);
    const today = localDateString(new Date(), timeZone);
    const workedOn = input.workedOn ?? today;
    if (workedOn > today) badRequest('TIME_IN_FUTURE', 'You cannot log time in the future.');
    const row = await this.prisma.timeEntry.create({
      data: {
        organizationId, projectId, userId,
        taskId: input.taskId ?? null,
        workedOn: toDateOnly(workedOn),
        minutes: input.minutes,
        note: input.note || null,
      },
      select: entrySelect,
    });
    return { entry: toEntry(row, new Date()) };
  }

  async update(userId: string, timeZone: string, organizationId: string, projectId: string, id: string, input: UpdateTimeEntryDto) {
    const entry = await this.requireOwn(userId, organizationId, projectId, id);
    if (entry.timerStartedAt !== null) badRequest('TIMER_RUNNING', 'Stop the timer before editing it.');
    if (input.workedOn && input.workedOn > localDateString(new Date(), timeZone)) {
      badRequest('TIME_IN_FUTURE', 'You cannot log time in the future.');
    }
    const row = await this.prisma.timeEntry.update({
      where: { id },
      data: {
        ...(input.minutes !== undefined ? { minutes: input.minutes } : {}),
        ...(input.workedOn !== undefined ? { workedOn: toDateOnly(input.workedOn) } : {}),
        ...(input.note !== undefined ? { note: input.note || null } : {}),
      },
      select: entrySelect,
    });
    return { entry: toEntry(row, new Date()) };
  }

  async remove(userId: string, organizationId: string, projectId: string, id: string): Promise<void> {
    await this.requireOwn(userId, organizationId, projectId, id);
    await this.prisma.timeEntry.delete({ where: { id } });
  }

  /** The caller's own time for one week: entries, totals by day and by task, and the running timer. */
  async week(userId: string, timeZone: string, organizationId: string, projectId: string, weekParam: string | undefined) {
    const now = new Date();
    const weekStart = mondayOf(weekParam ?? localDateString(now, timeZone));
    const rows = await this.prisma.timeEntry.findMany({
      where: {
        userId, organizationId, projectId,
        workedOn: { gte: toDateOnly(weekStart), lt: toDateOnly(addDays(weekStart, 7)) },
      },
      select: entrySelect,
      orderBy: [{ workedOn: 'desc' }, { createdAt: 'desc' }],
    });
    const entries = rows.map((row) => toEntry(row, now));
    const byDay = weekDays(weekStart).map((date) => ({
      date,
      minutes: entries.filter((entry) => entry.workedOn === date).reduce((sum, entry) => sum + entry.minutes, 0),
    }));
    const byTask = new Map<string, { taskId: string | null; label: string; minutes: number }>();
    for (const entry of entries) {
      const key = entry.task?.id ?? 'none';
      const current = byTask.get(key) ?? {
        taskId: entry.task?.id ?? null,
        label: entry.task ? `${entry.project.key}-${entry.task.number} ${entry.task.title}` : 'No task',
        minutes: 0,
      };
      current.minutes += entry.minutes;
      byTask.set(key, current);
    }
    const total = await this.prisma.timeEntry.aggregate({
      where: { userId, organizationId, projectId, timerStartedAt: null },
      _sum: { minutes: true },
    });
    return {
      weekStart,
      totalMinutes: byDay.reduce((sum, day) => sum + day.minutes, 0),
      projectTotalMinutes: total._sum.minutes ?? 0,
      byDay,
      byTask: [...byTask.values()].sort((a, b) => b.minutes - a.minutes),
      entries,
    };
  }

  private async requireOwn(userId: string, organizationId: string, projectId: string, id: string) {
    // Another user's entry is indistinguishable from a missing one.
    const row = await this.prisma.timeEntry.findFirst({ where: { id, userId, organizationId, projectId } });
    if (!row) notFound('TIME_ENTRY_NOT_FOUND', 'Time entry not found.');
    return row;
  }

  private async requireTask(organizationId: string, projectId: string, taskId: string) {
    const task = await this.prisma.task.findFirst({ where: { id: taskId, organizationId, projectId }, select: { id: true } });
    if (!task) notFound('TASK_NOT_FOUND', 'Task not found.');
  }
}
