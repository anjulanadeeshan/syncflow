import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service.js';
import { notFound } from '../learning/learning.helpers.js';
import type { CreateNoteDto, UpdateNoteDto } from './dto/references.dto.js';

const noteSelect = {
  id: true, title: true, body: true, taskId: true, authorId: true, createdAt: true, updatedAt: true,
  author: { select: { name: true } },
  task: { select: { number: true, title: true, project: { select: { key: true } } } },
} as const;

type NoteRow = {
  id: string; title: string; body: string; taskId: string | null; authorId: string; createdAt: Date; updatedAt: Date;
  author: { name: string }; task: { number: number; title: string; project: { key: string } } | null;
};

function toNote(row: NoteRow, userId: string) {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    task: row.task && row.taskId ? { id: row.taskId, key: `${row.task.project.key}-${row.task.number}`, title: row.task.title } : null,
    authorName: row.author.name,
    mine: row.authorId === userId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** Markdown notes on a project, optionally pinned to a task. Only the author edits or deletes. */
@Injectable()
export class NotesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string, organizationId: string, projectId: string, taskId?: string) {
    const rows = await this.prisma.projectNote.findMany({
      where: { organizationId, projectId, ...(taskId ? { taskId } : {}) },
      select: noteSelect,
      orderBy: { updatedAt: 'desc' },
      take: 200,
    });
    return { notes: rows.map((row) => toNote(row, userId)) };
  }

  async create(userId: string, organizationId: string, projectId: string, input: CreateNoteDto) {
    if (input.taskId) await this.requireTask(organizationId, projectId, input.taskId);
    const row = await this.prisma.projectNote.create({
      data: { organizationId, projectId, authorId: userId, title: input.title, body: input.body, taskId: input.taskId ?? null },
      select: noteSelect,
    });
    return toNote(row, userId);
  }

  async update(userId: string, organizationId: string, projectId: string, noteId: string, input: UpdateNoteDto) {
    await this.requireOwn(userId, organizationId, projectId, noteId);
    if (input.taskId) await this.requireTask(organizationId, projectId, input.taskId);
    const row = await this.prisma.projectNote.update({
      where: { id: noteId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.body !== undefined ? { body: input.body } : {}),
        ...(input.taskId !== undefined ? { taskId: input.taskId } : {}),
      },
      select: noteSelect,
    });
    return toNote(row, userId);
  }

  async remove(userId: string, organizationId: string, projectId: string, noteId: string) {
    await this.requireOwn(userId, organizationId, projectId, noteId);
    await this.prisma.projectNote.delete({ where: { id: noteId } });
  }

  private async requireOwn(userId: string, organizationId: string, projectId: string, noteId: string) {
    const note = await this.prisma.projectNote.findFirst({ where: { id: noteId, organizationId, projectId, authorId: userId }, select: { id: true } });
    if (!note) notFound('NOTE_NOT_FOUND', 'Note not found.');
  }

  private async requireTask(organizationId: string, projectId: string, taskId: string) {
    const task = await this.prisma.task.findFirst({ where: { id: taskId, organizationId, projectId }, select: { id: true } });
    if (!task) notFound('TASK_NOT_FOUND', 'Task not found.');
  }
}
