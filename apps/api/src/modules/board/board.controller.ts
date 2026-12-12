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
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { PublicUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { SessionAuthGuard } from '../auth/session-auth.guard.js';
import { ProjectPermissionGuard } from '../authorization/project-permission.guard.js';
import { PROJECT_PERMISSIONS } from '../authorization/permissions.js';
import { RequireProjectPermission } from '../authorization/require-project-permission.decorator.js';
import { BoardService } from './board.service.js';
import { CreateWorkflowColumnDto } from './dto/create-workflow-column.dto.js';
import { MoveTaskDto } from './dto/move-task.dto.js';
import { ReorderWorkflowColumnsDto } from './dto/reorder-workflow-columns.dto.js';
import { UpdateWorkflowColumnDto } from './dto/update-workflow-column.dto.js';
import { WorkflowColumnVersionDto } from './dto/workflow-column-version.dto.js';

@Controller('organizations/:organizationId/projects/:projectId/board')
@UseGuards(SessionAuthGuard, ProjectPermissionGuard)
export class BoardController {
  constructor(private readonly board: BoardService) {}

  @Get()
  @RequireProjectPermission(PROJECT_PERMISSIONS.READ)
  getBoard(
    @CurrentUser() user: PublicUser,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
  ) {
    return this.board.getBoard(user.id, organizationId, projectId);
  }

  @Post('columns')
  @RequireProjectPermission(PROJECT_PERMISSIONS.MANAGE_WORKFLOW)
  createColumn(
    @CurrentUser() user: PublicUser,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() input: CreateWorkflowColumnDto,
  ) {
    return this.board.createColumn(user.id, organizationId, projectId, input);
  }

  @Patch('columns/:columnId')
  @RequireProjectPermission(PROJECT_PERMISSIONS.MANAGE_WORKFLOW)
  updateColumn(
    @CurrentUser() user: PublicUser,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('columnId', ParseUUIDPipe) columnId: string,
    @Body() input: UpdateWorkflowColumnDto,
  ) {
    return this.board.updateColumn(
      user.id,
      organizationId,
      projectId,
      columnId,
      input,
    );
  }

  @Put('columns/reorder')
  @RequireProjectPermission(PROJECT_PERMISSIONS.MANAGE_WORKFLOW)
  reorderColumns(
    @CurrentUser() user: PublicUser,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() input: ReorderWorkflowColumnsDto,
  ) {
    return this.board.reorderColumns(user.id, organizationId, projectId, input);
  }

  @Delete('columns/:columnId')
  @RequireProjectPermission(PROJECT_PERMISSIONS.MANAGE_WORKFLOW)
  @HttpCode(HttpStatus.NO_CONTENT)
  archiveColumn(
    @CurrentUser() user: PublicUser,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('columnId', ParseUUIDPipe) columnId: string,
    @Query() query: WorkflowColumnVersionDto,
  ) {
    return this.board.archiveColumn(
      user.id,
      organizationId,
      projectId,
      columnId,
      query.version,
    );
  }

  @Patch('tasks/:taskId/move')
  @RequireProjectPermission(PROJECT_PERMISSIONS.MANAGE_TASKS)
  moveTask(
    @CurrentUser() user: PublicUser,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() input: MoveTaskDto,
  ) {
    return this.board.moveTask(
      user.id,
      organizationId,
      projectId,
      taskId,
      input,
    );
  }
}
