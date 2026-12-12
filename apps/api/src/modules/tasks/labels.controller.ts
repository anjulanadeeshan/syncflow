import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { PublicUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { SessionAuthGuard } from '../auth/session-auth.guard.js';
import { ProjectPermissionGuard } from '../authorization/project-permission.guard.js';
import { PROJECT_PERMISSIONS } from '../authorization/permissions.js';
import { RequireProjectPermission } from '../authorization/require-project-permission.decorator.js';
import { CreateLabelDto } from './dto/create-label.dto.js';
import { UpdateLabelDto } from './dto/update-label.dto.js';
import { LabelsService } from './labels.service.js';

@Controller('organizations/:organizationId/projects/:projectId/labels')
@UseGuards(SessionAuthGuard, ProjectPermissionGuard)
export class LabelsController {
  constructor(private readonly labels: LabelsService) {}

  @Get()
  @RequireProjectPermission(PROJECT_PERMISSIONS.READ)
  list(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
  ) {
    return this.labels.list(organizationId, projectId);
  }

  @Post()
  @RequireProjectPermission(PROJECT_PERMISSIONS.MANAGE_LABELS)
  create(
    @CurrentUser() user: PublicUser,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() input: CreateLabelDto,
  ) {
    return this.labels.create(user.id, organizationId, projectId, input);
  }

  @Patch(':labelId')
  @RequireProjectPermission(PROJECT_PERMISSIONS.MANAGE_LABELS)
  update(
    @CurrentUser() user: PublicUser,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('labelId', ParseUUIDPipe) labelId: string,
    @Body() input: UpdateLabelDto,
  ) {
    return this.labels.update(
      user.id,
      organizationId,
      projectId,
      labelId,
      input,
    );
  }

  @Delete(':labelId')
  @RequireProjectPermission(PROJECT_PERMISSIONS.MANAGE_LABELS)
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @CurrentUser() user: PublicUser,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('labelId', ParseUUIDPipe) labelId: string,
  ) {
    return this.labels.delete(user.id, organizationId, projectId, labelId);
  }
}
