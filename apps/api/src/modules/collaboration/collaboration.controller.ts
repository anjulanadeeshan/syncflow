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
  Query,
  UseGuards,
} from '@nestjs/common';
import type { PublicUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { SessionAuthGuard } from '../auth/session-auth.guard.js';
import { ProjectPermissionGuard } from '../authorization/project-permission.guard.js';
import { PROJECT_PERMISSIONS } from '../authorization/permissions.js';
import { RequireProjectPermission } from '../authorization/require-project-permission.decorator.js';
import { CollaborationService } from './collaboration.service.js';
import { CommentPaginationDto } from './dto/comment-pagination.dto.js';
import { CreateCommentDto } from './dto/create-comment.dto.js';
import { UpdateCommentDto } from './dto/update-comment.dto.js';

@Controller('organizations/:organizationId/projects/:projectId/tasks/:taskId')
@UseGuards(SessionAuthGuard, ProjectPermissionGuard)
export class CollaborationController {
  constructor(private readonly collaboration: CollaborationService) {}

  @Get('comments')
  @RequireProjectPermission(PROJECT_PERMISSIONS.READ)
  listComments(
    @CurrentUser() user: PublicUser,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Query() pagination: CommentPaginationDto,
  ) {
    return this.collaboration.listComments(user.id, organizationId, projectId, taskId, pagination);
  }

  @Post('comments')
  @RequireProjectPermission(PROJECT_PERMISSIONS.COMMENT)
  createComment(
    @CurrentUser() user: PublicUser,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() input: CreateCommentDto,
  ) {
    return this.collaboration.createComment(user.id, organizationId, projectId, taskId, input);
  }

  @Patch('comments/:commentId')
  @RequireProjectPermission(PROJECT_PERMISSIONS.COMMENT)
  updateComment(
    @CurrentUser() user: PublicUser,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Param('commentId', ParseUUIDPipe) commentId: string,
    @Body() input: UpdateCommentDto,
  ) {
    return this.collaboration.updateComment(
      user.id,
      organizationId,
      projectId,
      taskId,
      commentId,
      input,
    );
  }

  @Delete('comments/:commentId')
  @RequireProjectPermission(PROJECT_PERMISSIONS.COMMENT)
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteComment(
    @CurrentUser() user: PublicUser,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Param('commentId', ParseUUIDPipe) commentId: string,
  ) {
    return this.collaboration.deleteComment(
      user.id,
      organizationId,
      projectId,
      taskId,
      commentId,
    );
  }

  @Get('activity')
  @RequireProjectPermission(PROJECT_PERMISSIONS.READ)
  listActivity(
    @CurrentUser() user: PublicUser,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Query() pagination: CommentPaginationDto,
  ) {
    return this.collaboration.listActivity(user.id, organizationId, projectId, taskId, pagination);
  }
}
