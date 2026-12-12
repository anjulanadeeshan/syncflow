import { ConflictException, Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import type { CreateCertificateDto, UpdateCertificateDto } from './dto/certificate.dto.js';
import { assertAllOwned, assertDateOrder, fromDateOnly, notFound, toDateOnly } from './learning.helpers.js';
import { addDays } from './learning.stats.js';
import { MAX_ITEMS_PER_USER } from './learning.types.js';

const EXPIRING_SOON_DAYS = 60;

const certificateInclude = {
  course: { select: { id: true, title: true } },
  skills: { select: { id: true, name: true, category: true } },
} satisfies Prisma.CertificateInclude;

type CertificateRecord = Prisma.CertificateGetPayload<{ include: typeof certificateInclude }>;
export type ExpiryStatus = 'NONE' | 'VALID' | 'EXPIRING_SOON' | 'EXPIRED';

export function expiryStatus(expiryDate: string | null, today: string): ExpiryStatus {
  if (!expiryDate) return 'NONE';
  if (expiryDate < today) return 'EXPIRED';
  return expiryDate <= addDays(today, EXPIRING_SOON_DAYS) ? 'EXPIRING_SOON' : 'VALID';
}

@Injectable()
export class CertificatesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string, today: string) {
    const certificates = await this.prisma.certificate.findMany({
      where: { userId },
      include: certificateInclude,
      relationLoadStrategy: 'join',
      orderBy: [{ issueDate: 'desc' }, { createdAt: 'desc' }],
      take: MAX_ITEMS_PER_USER,
    });
    return { certificates: certificates.map((record) => this.toResponse(record, today)) };
  }

  async get(userId: string, certificateId: string, today: string) {
    return { certificate: this.toResponse(await this.findOwned(userId, certificateId), today) };
  }

  async create(userId: string, input: CreateCertificateDto, today: string) {
    assertDateOrder(input.issueDate, input.expiryDate, 'CERTIFICATE_DATES_INVALID', 'The expiry date cannot be before the issue date.');
    if (input.courseId) await this.assertCourseOwned(userId, input.courseId);
    if (input.skillIds?.length) await this.assertSkillsOwned(userId, input.skillIds);
    const existing = await this.prisma.certificate.count({ where: { userId } });
    if (existing >= MAX_ITEMS_PER_USER) {
      throw new ConflictException({ code: 'CERTIFICATE_LIMIT_REACHED', message: 'You have reached the certificate limit.' });
    }

    const created = await this.prisma.certificate.create({
      data: {
        userId,
        title: input.title,
        issuer: input.issuer,
        kind: input.kind,
        issueDate: toDateOnly(input.issueDate),
        expiryDate: input.expiryDate ? toDateOnly(input.expiryDate) : null,
        credentialId: input.credentialId || null,
        verifyUrl: input.verifyUrl ?? null,
        notes: input.notes || null,
        courseId: input.courseId ?? null,
        ...(input.skillIds?.length
          ? { skills: { connect: [...new Set(input.skillIds)].map((id) => ({ id })) } }
          : {}),
      },
      include: certificateInclude,
    });
    return { certificate: this.toResponse(created, today) };
  }

  async update(userId: string, certificateId: string, input: UpdateCertificateDto, today: string) {
    const existing = await this.findOwned(userId, certificateId);
    const issueDate = input.issueDate ?? fromDateOnly(existing.issueDate)!;
    const expiryDate = input.expiryDate === undefined ? fromDateOnly(existing.expiryDate) : input.expiryDate;
    assertDateOrder(issueDate, expiryDate, 'CERTIFICATE_DATES_INVALID', 'The expiry date cannot be before the issue date.');
    if (input.courseId) await this.assertCourseOwned(userId, input.courseId);
    if (input.skillIds) await this.assertSkillsOwned(userId, input.skillIds);

    const updated = await this.prisma.certificate.update({
      where: { id: certificateId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.issuer !== undefined ? { issuer: input.issuer } : {}),
        ...(input.kind !== undefined ? { kind: input.kind } : {}),
        ...(input.issueDate !== undefined ? { issueDate: toDateOnly(input.issueDate) } : {}),
        ...(input.expiryDate !== undefined ? { expiryDate: input.expiryDate ? toDateOnly(input.expiryDate) : null } : {}),
        ...(input.credentialId !== undefined ? { credentialId: input.credentialId || null } : {}),
        ...(input.verifyUrl !== undefined ? { verifyUrl: input.verifyUrl } : {}),
        ...(input.notes !== undefined ? { notes: input.notes || null } : {}),
        ...(input.courseId !== undefined ? { courseId: input.courseId } : {}),
        ...(input.skillIds ? { skills: { set: [...new Set(input.skillIds)].map((id) => ({ id })) } } : {}),
      },
      include: certificateInclude,
    });
    return { certificate: this.toResponse(updated, today) };
  }

  async remove(userId: string, certificateId: string): Promise<void> {
    const deleted = await this.prisma.certificate.deleteMany({ where: { id: certificateId, userId } });
    if (deleted.count !== 1) notFound('CERTIFICATE_NOT_FOUND', 'Certificate not found.');
  }

  private async findOwned(userId: string, certificateId: string): Promise<CertificateRecord> {
    const record = await this.prisma.certificate.findFirst({
      where: { id: certificateId, userId },
      include: certificateInclude,
      relationLoadStrategy: 'join',
    });
    if (!record) notFound('CERTIFICATE_NOT_FOUND', 'Certificate not found.');
    return record;
  }

  private async assertCourseOwned(userId: string, courseId: string) {
    const owned = await this.prisma.course.count({ where: { userId, id: courseId } });
    assertAllOwned(owned, [courseId], 'COURSE_NOT_FOUND', 'Course not found.');
  }

  private async assertSkillsOwned(userId: string, skillIds: string[]) {
    const owned = await this.prisma.skill.count({ where: { userId, id: { in: skillIds } } });
    assertAllOwned(owned, skillIds, 'SKILL_NOT_FOUND', 'One of the skills was not found.');
  }

  private toResponse(record: CertificateRecord, today: string) {
    const expiryDate = fromDateOnly(record.expiryDate);
    return {
      id: record.id,
      title: record.title,
      issuer: record.issuer,
      kind: record.kind,
      issueDate: fromDateOnly(record.issueDate),
      expiryDate,
      expiryStatus: expiryStatus(expiryDate, today),
      credentialId: record.credentialId,
      verifyUrl: record.verifyUrl,
      notes: record.notes,
      course: record.course,
      skills: record.skills,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }
}
