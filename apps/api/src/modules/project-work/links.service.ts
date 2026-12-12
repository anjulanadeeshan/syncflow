import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import { notFound } from '../learning/learning.helpers.js';
import type { CreateLinkDto, UpdateLinkDto } from './dto/references.dto.js';

const linkSelect = { id: true, title: true, url: true, kind: true, note: true, createdAt: true } as const;
type LinkRow = { id: string; title: string; url: string; kind: string; note: string | null; createdAt: Date };

const toLink = (row: LinkRow) => ({ ...row, createdAt: row.createdAt.toISOString() });

/** Papers, repositories and docs attached to a project. URLs are http(s) only (validated in the DTO). */
@Injectable()
export class LinksService {
  constructor(private readonly prisma: PrismaService) {}

  async list(organizationId: string, projectId: string) {
    const rows = await this.prisma.projectLink.findMany({
      where: { organizationId, projectId }, select: linkSelect, orderBy: { createdAt: 'desc' }, take: 200,
    });
    return { links: rows.map(toLink) };
  }

  async create(userId: string, organizationId: string, projectId: string, input: CreateLinkDto) {
    const row = await this.prisma.projectLink.create({
      data: { organizationId, projectId, createdById: userId, title: input.title, url: input.url, kind: input.kind, note: input.note || null },
      select: linkSelect,
    });
    return toLink(row);
  }

  async update(organizationId: string, projectId: string, linkId: string, input: UpdateLinkDto) {
    await this.require(organizationId, projectId, linkId);
    const row = await this.prisma.projectLink.update({
      where: { id: linkId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.url !== undefined ? { url: input.url } : {}),
        ...(input.kind !== undefined ? { kind: input.kind } : {}),
        ...(input.note !== undefined ? { note: input.note || null } : {}),
      },
      select: linkSelect,
    });
    return toLink(row);
  }

  async remove(organizationId: string, projectId: string, linkId: string) {
    await this.require(organizationId, projectId, linkId);
    await this.prisma.projectLink.delete({ where: { id: linkId } });
  }

  private async require(organizationId: string, projectId: string, linkId: string) {
    const link = await this.prisma.projectLink.findFirst({ where: { id: linkId, organizationId, projectId }, select: { id: true } });
    if (!link) notFound('LINK_NOT_FOUND', 'Link not found.');
  }
}
