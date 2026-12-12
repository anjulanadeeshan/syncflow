import { ConflictException, Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import type { CreateCourseDto, CreateModuleDto, UpdateCourseDto, UpdateModuleDto } from './dto/course.dto.js';
import { assertAllOwned, assertDateOrder, badRequest, fromDateOnly, notFound, toDateOnly } from './learning.helpers.js';
import { moduleProgressPercent } from './learning.stats.js';
import { MAX_ITEMS_PER_USER, MAX_MODULES_PER_COURSE } from './learning.types.js';

const courseInclude = {
  modules: {
    select: { id: true, title: true, rank: true, completedAt: true },
    orderBy: { rank: 'asc' as const },
  },
  skills: { select: { id: true, name: true, category: true } },
} satisfies Prisma.CourseInclude;

type CourseRecord = Prisma.CourseGetPayload<{ include: typeof courseInclude }>;

@Injectable()
export class CoursesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string, status?: CourseRecord['status']) {
    const [courses, logged] = await Promise.all([
      this.prisma.course.findMany({
        where: { userId, ...(status ? { status } : {}) },
        include: courseInclude,
        relationLoadStrategy: 'join',
        orderBy: [{ updatedAt: 'desc' }],
        take: MAX_ITEMS_PER_USER,
      }),
      this.loggedMinutes(userId),
    ]);
    return { courses: courses.map((course) => this.toResponse(course, logged.get(course.id) ?? 0)) };
  }

  async get(userId: string, courseId: string) {
    const course = await this.findOwned(userId, courseId);
    const logged = await this.loggedMinutes(userId, courseId);
    return { course: this.toResponse(course, logged.get(course.id) ?? 0) };
  }

  async create(userId: string, input: CreateCourseDto) {
    assertDateOrder(input.startDate, input.targetDate, 'COURSE_DATES_INVALID', 'The target date cannot be before the start date.');
    if (input.skillIds?.length) await this.assertSkillsOwned(userId, input.skillIds);
    const existing = await this.prisma.course.count({ where: { userId } });
    if (existing >= MAX_ITEMS_PER_USER) {
      throw new ConflictException({ code: 'COURSE_LIMIT_REACHED', message: 'You have reached the course limit.' });
    }

    const completed = input.status === 'COMPLETED';
    const course = await this.prisma.course.create({
      data: {
        userId,
        title: input.title,
        provider: input.provider,
        url: input.url ?? null,
        status: input.status,
        startDate: input.startDate ? toDateOnly(input.startDate) : null,
        targetDate: input.targetDate ? toDateOnly(input.targetDate) : null,
        estimatedHours: input.estimatedHours ?? null,
        notes: input.notes || null,
        completedAt: completed ? new Date() : null,
        progressPercent: completed ? 100 : (input.progressPercent ?? 0),
        ...(input.modules?.length
          ? {
              modules: {
                create: input.modules.map((title, index) => ({
                  title,
                  rank: (index + 1) * 1_000,
                  completedAt: completed ? new Date() : null,
                })),
              },
            }
          : {}),
        ...(input.skillIds?.length
          ? { skills: { connect: [...new Set(input.skillIds)].map((id) => ({ id })) } }
          : {}),
      },
      include: courseInclude,
    });
    return { course: this.toResponse(course, 0) };
  }

  async update(userId: string, courseId: string, input: UpdateCourseDto) {
    const existing = await this.findOwned(userId, courseId);
    const startDate = input.startDate === undefined ? fromDateOnly(existing.startDate) : input.startDate;
    const targetDate = input.targetDate === undefined ? fromDateOnly(existing.targetDate) : input.targetDate;
    assertDateOrder(startDate, targetDate, 'COURSE_DATES_INVALID', 'The target date cannot be before the start date.');
    if (input.skillIds) await this.assertSkillsOwned(userId, input.skillIds);
    if (input.progressPercent !== undefined && existing.modules.length > 0) {
      badRequest('COURSE_PROGRESS_FROM_MODULES', 'Progress follows the modules of this course. Tick modules instead.');
    }

    const data: Prisma.CourseUpdateInput = {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.provider !== undefined ? { provider: input.provider } : {}),
      ...(input.url !== undefined ? { url: input.url } : {}),
      ...(input.startDate !== undefined ? { startDate: input.startDate ? toDateOnly(input.startDate) : null } : {}),
      ...(input.targetDate !== undefined ? { targetDate: input.targetDate ? toDateOnly(input.targetDate) : null } : {}),
      ...(input.estimatedHours !== undefined ? { estimatedHours: input.estimatedHours } : {}),
      ...(input.notes !== undefined ? { notes: input.notes || null } : {}),
      ...(input.progressPercent !== undefined ? { progressPercent: input.progressPercent } : {}),
      ...(input.skillIds ? { skills: { set: [...new Set(input.skillIds)].map((id) => ({ id })) } } : {}),
    };
    if (input.status !== undefined && input.status !== existing.status) {
      data.status = input.status;
      if (input.status === 'COMPLETED') {
        data.completedAt = existing.completedAt ?? new Date();
        data.progressPercent = 100;
      } else if (existing.status === 'COMPLETED') {
        data.completedAt = null;
      }
    }

    const updated = await this.prisma.course.update({
      where: { id: courseId },
      data,
      include: courseInclude,
    });
    const logged = await this.loggedMinutes(userId, courseId);
    return { course: this.toResponse(updated, logged.get(courseId) ?? 0) };
  }

  async remove(userId: string, courseId: string): Promise<void> {
    const deleted = await this.prisma.course.deleteMany({ where: { id: courseId, userId } });
    if (deleted.count !== 1) this.throwNotFound();
  }

  async addModule(userId: string, courseId: string, input: CreateModuleDto) {
    return this.prisma.$transaction(async (transaction) => {
      await this.requireOwnedIn(transaction, userId, courseId);
      const aggregate = await transaction.courseModule.aggregate({
        where: { courseId },
        _max: { rank: true },
        _count: { _all: true },
      });
      if (aggregate._count._all >= MAX_MODULES_PER_COURSE) {
        badRequest('MODULE_LIMIT_REACHED', 'This course has the maximum number of modules.');
      }
      await transaction.courseModule.create({
        data: { courseId, title: input.title, rank: (aggregate._max.rank ?? 0) + 1_000 },
      });
      return this.finishModuleChange(transaction, userId, courseId);
    });
  }

  async updateModule(userId: string, courseId: string, moduleId: string, input: UpdateModuleDto) {
    if (input.title === undefined && input.completed === undefined) {
      badRequest('MODULE_UPDATE_EMPTY', 'Provide a title or a completed flag.');
    }
    if (input.completed !== undefined && typeof input.completed !== 'boolean') {
      badRequest('MODULE_COMPLETED_INVALID', 'completed must be true or false.');
    }
    return this.prisma.$transaction(async (transaction) => {
      await this.requireOwnedIn(transaction, userId, courseId);
      const existing = await transaction.courseModule.findFirst({ where: { id: moduleId, courseId } });
      if (!existing) notFound('MODULE_NOT_FOUND', 'Module not found.');
      await transaction.courseModule.update({
        where: { id: moduleId },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.completed !== undefined
            ? { completedAt: input.completed ? (existing.completedAt ?? new Date()) : null }
            : {}),
        },
      });
      return this.finishModuleChange(transaction, userId, courseId);
    });
  }

  async removeModule(userId: string, courseId: string, moduleId: string) {
    return this.prisma.$transaction(async (transaction) => {
      await this.requireOwnedIn(transaction, userId, courseId);
      const deleted = await transaction.courseModule.deleteMany({ where: { id: moduleId, courseId } });
      if (deleted.count !== 1) notFound('MODULE_NOT_FOUND', 'Module not found.');
      return this.finishModuleChange(transaction, userId, courseId);
    });
  }

  /** Recomputes progress from the modules and starts a planned course once work begins. */
  private async finishModuleChange(transaction: Prisma.TransactionClient, userId: string, courseId: string) {
    const [done, total, course] = await Promise.all([
      transaction.courseModule.count({ where: { courseId, completedAt: { not: null } } }),
      transaction.courseModule.count({ where: { courseId } }),
      transaction.course.findFirstOrThrow({ where: { id: courseId, userId }, select: { status: true } }),
    ]);
    await transaction.course.update({
      where: { id: courseId },
      data: {
        progressPercent: total === 0 ? undefined : moduleProgressPercent(done, total),
        ...(course.status === 'PLANNED' && done > 0 ? { status: 'IN_PROGRESS' as const } : {}),
      },
    });
    const updated = await transaction.course.findFirstOrThrow({
      where: { id: courseId, userId },
      include: courseInclude,
    });
    return { course: this.toResponse(updated, 0) };
  }

  private async loggedMinutes(userId: string, courseId?: string) {
    const rows = await this.prisma.studySession.groupBy({
      by: ['courseId'],
      where: { userId, ...(courseId ? { courseId } : { courseId: { not: null } }) },
      _sum: { minutes: true },
    });
    return new Map(rows.flatMap((row) => (row.courseId ? [[row.courseId, row._sum.minutes ?? 0] as const] : [])));
  }

  private async findOwned(userId: string, courseId: string): Promise<CourseRecord> {
    const course = await this.prisma.course.findFirst({
      where: { id: courseId, userId },
      include: courseInclude,
      relationLoadStrategy: 'join',
    });
    if (!course) this.throwNotFound();
    return course;
  }

  private async requireOwnedIn(transaction: Prisma.TransactionClient, userId: string, courseId: string) {
    const course = await transaction.course.findFirst({ where: { id: courseId, userId }, select: { id: true } });
    if (!course) this.throwNotFound();
  }

  private async assertSkillsOwned(userId: string, skillIds: string[]) {
    const owned = await this.prisma.skill.count({ where: { userId, id: { in: skillIds } } });
    assertAllOwned(owned, skillIds, 'SKILL_NOT_FOUND', 'One of the skills was not found.');
  }

  private throwNotFound(): never {
    return notFound('COURSE_NOT_FOUND', 'Course not found.');
  }

  private toResponse(course: CourseRecord, loggedMinutes: number) {
    const modulesDone = course.modules.filter((module) => module.completedAt).length;
    const next = course.modules.find((module) => !module.completedAt);
    return {
      id: course.id,
      title: course.title,
      provider: course.provider,
      url: course.url,
      status: course.status,
      startDate: fromDateOnly(course.startDate),
      targetDate: fromDateOnly(course.targetDate),
      completedAt: course.completedAt,
      progressPercent: course.progressPercent,
      estimatedHours: course.estimatedHours,
      notes: course.notes,
      loggedMinutes,
      moduleCount: course.modules.length,
      modulesDone,
      nextModule: next ? { id: next.id, title: next.title } : null,
      modules: course.modules,
      skills: course.skills,
      createdAt: course.createdAt,
      updatedAt: course.updatedAt,
    };
  }
}
