import { ConflictException, Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import type { CreateSkillDto, SetSkillLevelDto, UpdateSkillDto } from './dto/skill.dto.js';
import { assertAllOwned, badRequest, notFound } from './learning.helpers.js';
import { MAX_ITEMS_PER_USER } from './learning.types.js';
import { TARGET_ROLES, analyseGaps, normalizeSkillName } from './skill-roles.js';

const INITIAL_REASON = 'Initial level';
const ACTIVE_COURSE_STATUSES = ['PLANNED', 'IN_PROGRESS'] as const;

const skillInclude = {
  courses: { select: { id: true, title: true, status: true } },
  certificates: { select: { id: true, title: true } },
} satisfies Prisma.SkillInclude;

type SkillRecord = Prisma.SkillGetPayload<{ include: typeof skillInclude }>;

@Injectable()
export class SkillsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string) {
    const [skills, history] = await Promise.all([
      this.prisma.skill.findMany({
        where: { userId },
        include: skillInclude,
        relationLoadStrategy: 'join',
        orderBy: [{ category: 'asc' }, { name: 'asc' }],
        take: MAX_ITEMS_PER_USER,
      }),
      this.prisma.skillLevelHistory.findMany({
        where: { skill: { userId } },
        select: { skillId: true, level: true, recordedAt: true },
        orderBy: { recordedAt: 'asc' },
        take: 5_000,
      }),
    ]);
    const historyBySkill = new Map<string, Array<{ level: number; recordedAt: Date }>>();
    for (const entry of history) {
      const points = historyBySkill.get(entry.skillId) ?? [];
      points.push({ level: entry.level, recordedAt: entry.recordedAt });
      historyBySkill.set(entry.skillId, points);
    }
    return {
      skills: skills.map((skill) => this.toResponse(skill, historyBySkill.get(skill.id) ?? [])),
      suggestions: this.suggest(skills),
    };
  }

  async get(userId: string, skillId: string) {
    const skill = await this.findOwned(userId, skillId);
    const history = await this.prisma.skillLevelHistory.findMany({
      where: { skillId },
      orderBy: { recordedAt: 'asc' },
      take: 500,
    });
    return {
      skill: {
        ...this.toResponse(skill, history),
        history: history.map((entry) => ({ id: entry.id, level: entry.level, reason: entry.reason, recordedAt: entry.recordedAt })),
      },
    };
  }

  async create(userId: string, input: CreateSkillDto) {
    if (input.targetLevel !== undefined && input.targetLevel < input.level) {
      badRequest('SKILL_TARGET_BELOW_LEVEL', 'The target level cannot be lower than the current level.');
    }
    await this.assertLinksOwned(userId, input.courseIds, input.certificateIds);
    const existing = await this.prisma.skill.count({ where: { userId } });
    if (existing >= MAX_ITEMS_PER_USER) {
      throw new ConflictException({ code: 'SKILL_LIMIT_REACHED', message: 'You have reached the skill limit.' });
    }
    try {
      const skill = await this.prisma.skill.create({
        data: {
          userId,
          name: input.name,
          normalizedName: normalizeSkillName(input.name),
          category: input.category,
          level: input.level,
          targetLevel: input.targetLevel ?? null,
          notes: input.notes || null,
          history: { create: { level: input.level, reason: INITIAL_REASON } },
          ...(input.courseIds?.length ? { courses: { connect: [...new Set(input.courseIds)].map((id) => ({ id })) } } : {}),
          ...(input.certificateIds?.length ? { certificates: { connect: [...new Set(input.certificateIds)].map((id) => ({ id })) } } : {}),
        },
        include: skillInclude,
      });
      const history = await this.prisma.skillLevelHistory.findMany({ where: { skillId: skill.id } });
      return { skill: this.toResponse(skill, history) };
    } catch (error) {
      this.rethrowDuplicate(error);
    }
  }

  async update(userId: string, skillId: string, input: UpdateSkillDto) {
    const existing = await this.findOwned(userId, skillId);
    if (input.targetLevel !== undefined && input.targetLevel !== null && input.targetLevel < existing.level) {
      badRequest('SKILL_TARGET_BELOW_LEVEL', 'The target level cannot be lower than the current level.');
    }
    await this.assertLinksOwned(userId, input.courseIds, input.certificateIds);
    try {
      await this.prisma.skill.update({
        where: { id: skillId },
        data: {
          ...(input.name !== undefined ? { name: input.name, normalizedName: normalizeSkillName(input.name) } : {}),
          ...(input.category !== undefined ? { category: input.category } : {}),
          ...(input.targetLevel !== undefined ? { targetLevel: input.targetLevel } : {}),
          ...(input.notes !== undefined ? { notes: input.notes || null } : {}),
          ...(input.courseIds ? { courses: { set: [...new Set(input.courseIds)].map((id) => ({ id })) } } : {}),
          ...(input.certificateIds ? { certificates: { set: [...new Set(input.certificateIds)].map((id) => ({ id })) } } : {}),
        },
      });
    } catch (error) {
      this.rethrowDuplicate(error);
    }
    return this.get(userId, skillId);
  }

  /** Changes the level and records why, so progress can be charted over time. */
  async setLevel(userId: string, skillId: string, input: SetSkillLevelDto) {
    const existing = await this.findOwned(userId, skillId);
    if (existing.level === input.level) {
      badRequest('SKILL_LEVEL_UNCHANGED', 'The skill is already at that level.');
    }
    await this.prisma.$transaction([
      this.prisma.skill.update({ where: { id: skillId }, data: { level: input.level } }),
      this.prisma.skillLevelHistory.create({
        data: { skillId, level: input.level, reason: input.reason || null },
      }),
    ]);
    return this.get(userId, skillId);
  }

  async remove(userId: string, skillId: string): Promise<void> {
    const deleted = await this.prisma.skill.deleteMany({ where: { id: skillId, userId } });
    if (deleted.count !== 1) this.throwNotFound();
  }

  listRoles() {
    return {
      roles: TARGET_ROLES.map((role) => ({
        slug: role.slug,
        name: role.name,
        requirementCount: role.requirements.length,
      })),
    };
  }

  async gapAnalysis(userId: string, roleSlug: string) {
    const role = TARGET_ROLES.find((entry) => entry.slug === roleSlug);
    if (!role) notFound('ROLE_NOT_FOUND', 'Target role not found.');
    const skills = await this.prisma.skill.findMany({
      where: { userId },
      select: {
        name: true,
        level: true,
        courses: { where: { status: { in: [...ACTIVE_COURSE_STATUSES] } }, select: { id: true } },
      },
      relationLoadStrategy: 'join',
      take: MAX_ITEMS_PER_USER,
    });
    const result = analyseGaps(role, skills);
    const activeByName = new Map(
      skills.map((skill) => [normalizeSkillName(skill.name), skill.courses.length > 0]),
    );
    return {
      role: { slug: role.slug, name: role.name },
      ...result,
      items: result.items.map((item) => ({
        ...item,
        hasActiveCourse: activeByName.get(normalizeSkillName(item.skill)) ?? false,
        advice:
          item.status === 'MET'
            ? null
            : item.status === 'MISSING'
              ? `Add ${item.skill} and aim for level ${item.required}.`
              : `${item.skill} is level ${item.current}; ${item.required} is expected.`,
      })),
    };
  }

  /** Rule-based nudges: a target above the current level with no course lined up. */
  private suggest(skills: SkillRecord[]) {
    return skills
      .filter((skill) => skill.targetLevel !== null && skill.targetLevel > skill.level)
      .filter((skill) => !skill.courses.some((course) => (ACTIVE_COURSE_STATUSES as readonly string[]).includes(course.status)))
      .slice(0, 5)
      .map((skill) => ({
        skillId: skill.id,
        message: `${skill.name} is level ${skill.level}, target ${skill.targetLevel}, and no course is lined up. Add a course?`,
      }));
  }

  private async findOwned(userId: string, skillId: string): Promise<SkillRecord> {
    const skill = await this.prisma.skill.findFirst({
      where: { id: skillId, userId },
      include: skillInclude,
      relationLoadStrategy: 'join',
    });
    if (!skill) this.throwNotFound();
    return skill;
  }

  private async assertLinksOwned(userId: string, courseIds?: string[], certificateIds?: string[]) {
    if (courseIds?.length) {
      const owned = await this.prisma.course.count({ where: { userId, id: { in: courseIds } } });
      assertAllOwned(owned, courseIds, 'COURSE_NOT_FOUND', 'One of the courses was not found.');
    }
    if (certificateIds?.length) {
      const owned = await this.prisma.certificate.count({ where: { userId, id: { in: certificateIds } } });
      assertAllOwned(owned, certificateIds, 'CERTIFICATE_NOT_FOUND', 'One of the certificates was not found.');
    }
  }

  private rethrowDuplicate(error: unknown): never {
    if (typeof error === 'object' && error !== null && (error as { code?: string }).code === 'P2002') {
      throw new ConflictException({ code: 'SKILL_EXISTS', message: 'You already have a skill with that name.' });
    }
    throw error;
  }

  private throwNotFound(): never {
    return notFound('SKILL_NOT_FOUND', 'Skill not found.');
  }

  private toResponse(skill: SkillRecord, history: Array<{ level: number; recordedAt: Date }>) {
    return {
      id: skill.id,
      name: skill.name,
      category: skill.category,
      level: skill.level,
      targetLevel: skill.targetLevel,
      notes: skill.notes,
      courses: skill.courses,
      certificates: skill.certificates,
      evidenceCount: skill.courses.length + skill.certificates.length,
      trend: history.map((entry) => ({ level: entry.level, recordedAt: entry.recordedAt })),
      createdAt: skill.createdAt,
      updatedAt: skill.updatedAt,
    };
  }
}
