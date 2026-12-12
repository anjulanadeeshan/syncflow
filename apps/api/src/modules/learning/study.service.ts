import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import { localDateString } from '../dashboard/dashboard.time.js';
import type { CreateGoalDto, CreateStudySessionDto } from './dto/study.dto.js';
import { badRequest, fromDateOnly, notFound, toDateOnly } from './learning.helpers.js';
import { addDays, computeGoalProgress, computeStreak } from './learning.stats.js';
import { expiryStatus } from './certificates.service.js';

const MAX_GOALS = 20;
const STREAK_LOOKBACK_DAYS = 800;

@Injectable()
export class StudyService {
  constructor(private readonly prisma: PrismaService) {}

  async logSession(userId: string, timeZone: string, input: CreateStudySessionDto) {
    const today = localDateString(new Date(), timeZone);
    const studiedOn = input.studiedOn ?? today;
    if (studiedOn > today) badRequest('STUDY_DATE_IN_FUTURE', 'You cannot log study time for a future date.');
    if (input.courseId) {
      const owned = await this.prisma.course.count({ where: { id: input.courseId, userId } });
      if (owned !== 1) notFound('COURSE_NOT_FOUND', 'Course not found.');
    }
    const session = await this.prisma.studySession.create({
      data: {
        userId,
        courseId: input.courseId ?? null,
        minutes: input.minutes,
        studiedOn: toDateOnly(studiedOn),
        note: input.note || null,
      },
      include: { course: { select: { id: true, title: true } } },
    });
    // Studying a planned course means it has started.
    if (input.courseId) {
      await this.prisma.course.updateMany({
        where: { id: input.courseId, userId, status: 'PLANNED' },
        data: { status: 'IN_PROGRESS' },
      });
    }
    return { session: this.toSession(session) };
  }

  async listSessions(userId: string, limit: number) {
    const sessions = await this.prisma.studySession.findMany({
      where: { userId },
      include: { course: { select: { id: true, title: true } } },
      relationLoadStrategy: 'join',
      orderBy: [{ studiedOn: 'desc' }, { createdAt: 'desc' }],
      take: limit,
    });
    return { sessions: sessions.map((session) => this.toSession(session)) };
  }

  async removeSession(userId: string, sessionId: string): Promise<void> {
    const deleted = await this.prisma.studySession.deleteMany({ where: { id: sessionId, userId } });
    if (deleted.count !== 1) notFound('STUDY_SESSION_NOT_FOUND', 'Study session not found.');
  }

  async listGoals(userId: string, timeZone: string) {
    const summary = await this.summary(userId, timeZone);
    return { goals: summary.goals };
  }

  async createGoal(userId: string, timeZone: string, input: CreateGoalDto) {
    if (input.type === 'WEEKLY_STUDY_HOURS' && input.dueDate) {
      badRequest('GOAL_DUE_DATE_NOT_ALLOWED', 'A weekly study goal repeats; it has no due date.');
    }
    const count = await this.prisma.learningGoal.count({ where: { userId } });
    if (count >= MAX_GOALS) {
      throw new ConflictException({ code: 'GOAL_LIMIT_REACHED', message: 'You have reached the goal limit.' });
    }
    const today = localDateString(new Date(), timeZone);
    if (input.dueDate && input.dueDate < today) badRequest('GOAL_DUE_DATE_PAST', 'The due date has already passed.');
    await this.prisma.learningGoal.create({
      data: {
        userId,
        type: input.type,
        target: input.target,
        dueDate: input.dueDate ? toDateOnly(input.dueDate) : null,
      },
    });
    return this.listGoals(userId, timeZone);
  }

  async removeGoal(userId: string, goalId: string): Promise<void> {
    const deleted = await this.prisma.learningGoal.deleteMany({ where: { id: goalId, userId } });
    if (deleted.count !== 1) notFound('GOAL_NOT_FOUND', 'Goal not found.');
  }

  /** Everything the learning dashboard needs, in one round of parallel queries. */
  async summary(userId: string, timeZone: string) {
    const now = new Date();
    const today = localDateString(now, timeZone);
    const weekStart = addDays(today, -6);
    const yearStart = `${today.slice(0, 4)}-01-01`;
    const quarterAgo = new Date(now.getTime() - 90 * 86_400_000);

    const [days, statusCounts, active, certificatesThisYear, certificatesWithExpiry, history, totalSkills, goals, completedCourses] =
      await Promise.all([
        this.prisma.studySession.groupBy({
          by: ['studiedOn'],
          where: { userId, studiedOn: { gte: toDateOnly(addDays(today, -STREAK_LOOKBACK_DAYS)) } },
          _sum: { minutes: true },
        }),
        this.prisma.course.groupBy({ by: ['status'], where: { userId }, _count: { _all: true } }),
        this.prisma.course.findMany({
          where: { userId, status: 'IN_PROGRESS' },
          select: {
            id: true, title: true, provider: true, progressPercent: true, targetDate: true,
            modules: { select: { id: true, title: true, completedAt: true }, orderBy: { rank: 'asc' } },
          },
          relationLoadStrategy: 'join',
          orderBy: { updatedAt: 'desc' },
          take: 5,
        }),
        this.prisma.certificate.count({ where: { userId, issueDate: { gte: toDateOnly(yearStart) } } }),
        this.prisma.certificate.findMany({
          where: { userId, expiryDate: { not: null, lte: toDateOnly(addDays(today, 60)) } },
          select: { id: true, title: true, issuer: true, expiryDate: true },
          orderBy: { expiryDate: 'asc' },
          take: 5,
        }),
        this.prisma.skillLevelHistory.groupBy({
          by: ['skillId'],
          where: { skill: { userId }, recordedAt: { gte: quarterAgo }, NOT: { reason: 'Initial level' } },
          _count: { _all: true },
        }),
        this.prisma.skill.count({ where: { userId } }),
        this.prisma.learningGoal.findMany({ where: { userId }, orderBy: { createdAt: 'asc' }, take: MAX_GOALS }),
        this.prisma.course.findMany({
          where: { userId, status: 'COMPLETED', completedAt: { not: null } },
          select: { completedAt: true },
          take: 500,
        }),
      ]);

    const minutesByDay = new Map(days.map((row) => [row.studiedOn.toISOString().slice(0, 10), row._sum.minutes ?? 0]));
    const streak = computeStreak(minutesByDay.keys(), today);
    const studyByDay = Array.from({ length: 28 }, (_, index) => {
      const date = addDays(today, index - 27);
      return { date, minutes: minutesByDay.get(date) ?? 0 };
    });
    let minutesLast7Days = 0;
    for (const [date, minutes] of minutesByDay) if (date >= weekStart && date <= today) minutesLast7Days += minutes;

    const courseCounts = Object.fromEntries(statusCounts.map((row) => [row.status, row._count._all]));

    return {
      today,
      streak,
      minutesLast7Days,
      studyByDay,
      courseCounts,
      activeCourses: active.map((course) => ({
        id: course.id,
        title: course.title,
        provider: course.provider,
        progressPercent: course.progressPercent,
        targetDate: fromDateOnly(course.targetDate),
        nextModule: course.modules.find((module) => !module.completedAt)?.title ?? null,
      })),
      certificates: {
        issuedThisYear: certificatesThisYear,
        needingAttention: certificatesWithExpiry.map((certificate) => ({
          id: certificate.id,
          title: certificate.title,
          issuer: certificate.issuer,
          expiryDate: fromDateOnly(certificate.expiryDate),
          expiryStatus: expiryStatus(fromDateOnly(certificate.expiryDate), today),
        })),
      },
      skills: { total: totalSkills, improvedLast90Days: history.length },
      goals: goals.map((goal) => {
        const startedOn = goal.createdAt.getTime();
        const dueEnd = goal.dueDate ? goal.dueDate.getTime() + 86_400_000 : Number.POSITIVE_INFINITY;
        const coursesCompleted = completedCourses.filter(
          (course) => course.completedAt && course.completedAt.getTime() >= startedOn && course.completedAt.getTime() < dueEnd,
        ).length;
        return {
          id: goal.id,
          type: goal.type,
          target: goal.target,
          dueDate: fromDateOnly(goal.dueDate),
          progress: computeGoalProgress(goal, { minutesLast7Days, coursesCompleted }),
        };
      }),
    };
  }

  private toSession(session: {
    id: string; minutes: number; studiedOn: Date; note: string | null; createdAt: Date;
    course: { id: string; title: string } | null;
  }) {
    return {
      id: session.id,
      minutes: session.minutes,
      studiedOn: fromDateOnly(session.studiedOn),
      note: session.note,
      course: session.course,
      createdAt: session.createdAt,
    };
  }
}
