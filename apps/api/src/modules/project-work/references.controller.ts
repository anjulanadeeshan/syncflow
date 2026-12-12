import { Body, Controller, Delete, Get, Header, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { PublicUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { SessionAuthGuard } from '../auth/session-auth.guard.js';
import { PROJECT_PERMISSIONS } from '../authorization/permissions.js';
import { ProjectPermissionGuard } from '../authorization/project-permission.guard.js';
import { RequireProjectPermission } from '../authorization/require-project-permission.decorator.js';
import {
  CreateLinkDto, CreateNoteDto, CreateShareLinkDto, ListNotesQueryDto, UpdateLinkDto, UpdateNoteDto,
} from './dto/references.dto.js';
import { LinksService } from './links.service.js';
import { NotesService } from './notes.service.js';
import { ShareService } from './share.service.js';

const org = () => Param('organizationId', ParseUUIDPipe);
const proj = () => Param('projectId', ParseUUIDPipe);

/** Notes, links and share-link management for one project. */
@Controller('organizations/:organizationId/projects/:projectId')
@UseGuards(SessionAuthGuard, ProjectPermissionGuard)
export class ReferencesController {
  constructor(
    private readonly notes: NotesService,
    private readonly links: LinksService,
    private readonly shares: ShareService,
  ) {}

  // Notes: members read and write; only the author edits or deletes.
  @Get('notes')
  @RequireProjectPermission(PROJECT_PERMISSIONS.READ)
  listNotes(@CurrentUser() user: PublicUser, @org() organizationId: string, @proj() projectId: string, @Query() query: ListNotesQueryDto) {
    return this.notes.list(user.id, organizationId, projectId, query.taskId);
  }

  @Post('notes')
  @RequireProjectPermission(PROJECT_PERMISSIONS.MANAGE_TASKS)
  createNote(@CurrentUser() user: PublicUser, @org() organizationId: string, @proj() projectId: string, @Body() body: CreateNoteDto) {
    return this.notes.create(user.id, organizationId, projectId, body);
  }

  @Patch('notes/:noteId')
  @RequireProjectPermission(PROJECT_PERMISSIONS.MANAGE_TASKS)
  updateNote(@CurrentUser() user: PublicUser, @org() organizationId: string, @proj() projectId: string, @Param('noteId', ParseUUIDPipe) noteId: string, @Body() body: UpdateNoteDto) {
    return this.notes.update(user.id, organizationId, projectId, noteId, body);
  }

  @Delete('notes/:noteId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequireProjectPermission(PROJECT_PERMISSIONS.MANAGE_TASKS)
  removeNote(@CurrentUser() user: PublicUser, @org() organizationId: string, @proj() projectId: string, @Param('noteId', ParseUUIDPipe) noteId: string) {
    return this.notes.remove(user.id, organizationId, projectId, noteId);
  }

  // Links and references.
  @Get('links')
  @RequireProjectPermission(PROJECT_PERMISSIONS.READ)
  listLinks(@org() organizationId: string, @proj() projectId: string) {
    return this.links.list(organizationId, projectId);
  }

  @Post('links')
  @RequireProjectPermission(PROJECT_PERMISSIONS.MANAGE_TASKS)
  createLink(@CurrentUser() user: PublicUser, @org() organizationId: string, @proj() projectId: string, @Body() body: CreateLinkDto) {
    return this.links.create(user.id, organizationId, projectId, body);
  }

  @Patch('links/:linkId')
  @RequireProjectPermission(PROJECT_PERMISSIONS.MANAGE_TASKS)
  updateLink(@org() organizationId: string, @proj() projectId: string, @Param('linkId', ParseUUIDPipe) linkId: string, @Body() body: UpdateLinkDto) {
    return this.links.update(organizationId, projectId, linkId, body);
  }

  @Delete('links/:linkId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequireProjectPermission(PROJECT_PERMISSIONS.MANAGE_TASKS)
  removeLink(@org() organizationId: string, @proj() projectId: string, @Param('linkId', ParseUUIDPipe) linkId: string) {
    return this.links.remove(organizationId, projectId, linkId);
  }

  // Supervisor share links: project managers only.
  @Get('share-links')
  @RequireProjectPermission(PROJECT_PERMISSIONS.UPDATE)
  listShares(@org() organizationId: string, @proj() projectId: string) {
    return this.shares.list(organizationId, projectId);
  }

  @Post('share-links')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @RequireProjectPermission(PROJECT_PERMISSIONS.UPDATE)
  createShare(@CurrentUser() user: PublicUser, @org() organizationId: string, @proj() projectId: string, @Body() body: CreateShareLinkDto) {
    return this.shares.create(user.id, organizationId, projectId, body);
  }

  @Delete('share-links/:shareId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequireProjectPermission(PROJECT_PERMISSIONS.UPDATE)
  revokeShare(@org() organizationId: string, @proj() projectId: string, @Param('shareId', ParseUUIDPipe) shareId: string) {
    return this.shares.revoke(organizationId, projectId, shareId);
  }
}

/** The anonymous, read-only supervisor view. No session; the token is the credential. */
@Controller('share')
export class PublicShareController {
  constructor(private readonly shares: ShareService) {}

  @Get(':token')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Header('Cache-Control', 'no-store')
  @Header('X-Robots-Tag', 'noindex, nofollow')
  @Header('Referrer-Policy', 'no-referrer')
  view(@Param('token') token: string) {
    // Tokens are 43 base64url characters; reject anything else before hashing.
    return this.shares.view(/^[A-Za-z0-9_-]{43}$/.test(token) ? token : '');
  }
}
