import {
  BadRequestException, Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe,
  Patch, PipeTransform, Post, Put, Query, UseGuards,
} from '@nestjs/common';
import type { PublicUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { SessionAuthGuard } from '../auth/session-auth.guard.js';
import { PROJECT_PERMISSIONS } from '../authorization/permissions.js';
import { ProjectPermissionGuard } from '../authorization/project-permission.guard.js';
import { RequireProjectPermission } from '../authorization/require-project-permission.decorator.js';
import { localDateString } from '../dashboard/dashboard.time.js';
import {
  CreateMilestoneDto, CreateTimeEntryDto, ListWeeksQueryDto, SaveReflectionDto, StartTimerDto,
  UpdateMilestoneDto, UpdateTimeEntryDto, WeekQueryDto,
} from './dto/project-work.dto.js';
import { LogbookService } from './logbook.service.js';
import { MilestonesService } from './milestones.service.js';
import { PROJECT_TEMPLATES } from './project-templates.js';
import { TimeService } from './time.service.js';

class DatePipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(`${value}T00:00:00Z`))) {
      throw new BadRequestException({ code: 'INVALID_DATE', message: 'Dates must be written as YYYY-MM-DD.' });
    }
    return value;
  }
}

const today = (user: PublicUser) => localDateString(new Date(), user.timezone);

/** Starter templates for new projects. Public data, but still behind a session. */
@Controller('project-templates')
@UseGuards(SessionAuthGuard)
export class ProjectTemplatesController {
  @Get()
  list() {
    return {
      templates: PROJECT_TEMPLATES.map((template) => ({
        id: template.id,
        name: template.name,
        description: template.description,
        color: template.color,
        taskCount: template.tasks.length,
        milestoneCount: template.milestones.length,
        labels: template.labels.map((label) => label.name),
      })),
    };
  }
}

/** The caller's running timer, whichever project it is in. */
@Controller('me/timer')
@UseGuards(SessionAuthGuard)
export class MyTimerController {
  constructor(private readonly time: TimeService) {}

  @Get()
  current(@CurrentUser() user: PublicUser) {
    return this.time.currentTimer(user.id);
  }
}

@Controller('organizations/:organizationId/projects/:projectId')
@UseGuards(SessionAuthGuard, ProjectPermissionGuard)
export class ProjectWorkController {
  constructor(
    private readonly milestones: MilestonesService,
    private readonly time: TimeService,
    private readonly logbook: LogbookService,
  ) {}

  // Milestones: anyone on the project reads, project managers change.
  @Get('milestones')
  @RequireProjectPermission(PROJECT_PERMISSIONS.READ)
  listMilestones(@CurrentUser() user: PublicUser, @Param('organizationId', ParseUUIDPipe) organizationId: string, @Param('projectId', ParseUUIDPipe) projectId: string) {
    return this.milestones.list(organizationId, projectId, today(user));
  }

  @Post('milestones')
  @RequireProjectPermission(PROJECT_PERMISSIONS.UPDATE)
  createMilestone(@CurrentUser() user: PublicUser, @Param('organizationId', ParseUUIDPipe) organizationId: string, @Param('projectId', ParseUUIDPipe) projectId: string, @Body() input: CreateMilestoneDto) {
    return this.milestones.create(organizationId, projectId, input, today(user));
  }

  @Patch('milestones/:milestoneId')
  @RequireProjectPermission(PROJECT_PERMISSIONS.UPDATE)
  updateMilestone(@CurrentUser() user: PublicUser, @Param('organizationId', ParseUUIDPipe) organizationId: string, @Param('projectId', ParseUUIDPipe) projectId: string, @Param('milestoneId', ParseUUIDPipe) milestoneId: string, @Body() input: UpdateMilestoneDto) {
    return this.milestones.update(organizationId, projectId, milestoneId, input, today(user));
  }

  @Delete('milestones/:milestoneId')
  @RequireProjectPermission(PROJECT_PERMISSIONS.UPDATE)
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteMilestone(@Param('organizationId', ParseUUIDPipe) organizationId: string, @Param('projectId', ParseUUIDPipe) projectId: string, @Param('milestoneId', ParseUUIDPipe) milestoneId: string) {
    return this.milestones.remove(organizationId, projectId, milestoneId);
  }

  // Time: every member tracks their own time; nobody sees or edits anyone else's.
  @Get('time')
  @RequireProjectPermission(PROJECT_PERMISSIONS.READ)
  week(@CurrentUser() user: PublicUser, @Param('organizationId', ParseUUIDPipe) organizationId: string, @Param('projectId', ParseUUIDPipe) projectId: string, @Query() query: WeekQueryDto) {
    return this.time.week(user.id, user.timezone, organizationId, projectId, query.week);
  }

  @Post('time')
  @RequireProjectPermission(PROJECT_PERMISSIONS.MANAGE_TASKS)
  createTime(@CurrentUser() user: PublicUser, @Param('organizationId', ParseUUIDPipe) organizationId: string, @Param('projectId', ParseUUIDPipe) projectId: string, @Body() input: CreateTimeEntryDto) {
    return this.time.create(user.id, user.timezone, organizationId, projectId, input);
  }

  @Post('time/timer')
  @RequireProjectPermission(PROJECT_PERMISSIONS.MANAGE_TASKS)
  startTimer(@CurrentUser() user: PublicUser, @Param('organizationId', ParseUUIDPipe) organizationId: string, @Param('projectId', ParseUUIDPipe) projectId: string, @Body() input: StartTimerDto) {
    return this.time.start(user.id, user.timezone, organizationId, projectId, input);
  }

  @Post('time/:entryId/stop')
  @RequireProjectPermission(PROJECT_PERMISSIONS.MANAGE_TASKS)
  @HttpCode(HttpStatus.OK)
  stopTimer(@CurrentUser() user: PublicUser, @Param('organizationId', ParseUUIDPipe) organizationId: string, @Param('projectId', ParseUUIDPipe) projectId: string, @Param('entryId', ParseUUIDPipe) entryId: string) {
    return this.time.stop(user.id, organizationId, projectId, entryId);
  }

  @Patch('time/:entryId')
  @RequireProjectPermission(PROJECT_PERMISSIONS.MANAGE_TASKS)
  updateTime(@CurrentUser() user: PublicUser, @Param('organizationId', ParseUUIDPipe) organizationId: string, @Param('projectId', ParseUUIDPipe) projectId: string, @Param('entryId', ParseUUIDPipe) entryId: string, @Body() input: UpdateTimeEntryDto) {
    return this.time.update(user.id, user.timezone, organizationId, projectId, entryId, input);
  }

  @Delete('time/:entryId')
  @RequireProjectPermission(PROJECT_PERMISSIONS.MANAGE_TASKS)
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteTime(@CurrentUser() user: PublicUser, @Param('organizationId', ParseUUIDPipe) organizationId: string, @Param('projectId', ParseUUIDPipe) projectId: string, @Param('entryId', ParseUUIDPipe) entryId: string) {
    return this.time.remove(user.id, organizationId, projectId, entryId);
  }

  // Logbook: a weekly summary plus the caller's own reflection.
  @Get('logbook')
  @RequireProjectPermission(PROJECT_PERMISSIONS.READ)
  logbookWeeks(@CurrentUser() user: PublicUser, @Param('organizationId', ParseUUIDPipe) organizationId: string, @Param('projectId', ParseUUIDPipe) projectId: string, @Query() query: ListWeeksQueryDto) {
    return this.logbook.weeks(user.id, user.timezone, organizationId, projectId, query.weeks ?? 12);
  }

  @Get('logbook/week')
  @RequireProjectPermission(PROJECT_PERMISSIONS.READ)
  logbookWeek(@CurrentUser() user: PublicUser, @Param('organizationId', ParseUUIDPipe) organizationId: string, @Param('projectId', ParseUUIDPipe) projectId: string, @Query() query: WeekQueryDto) {
    return this.logbook.week(user.id, user.timezone, organizationId, projectId, query.week);
  }

  @Put('logbook/week/:week')
  @RequireProjectPermission(PROJECT_PERMISSIONS.MANAGE_TASKS)
  saveReflection(@CurrentUser() user: PublicUser, @Param('organizationId', ParseUUIDPipe) organizationId: string, @Param('projectId', ParseUUIDPipe) projectId: string, @Param('week', DatePipe) week: string, @Body() input: SaveReflectionDto) {
    return this.logbook.saveReflection(user.id, organizationId, projectId, week, input.reflection);
  }
}
