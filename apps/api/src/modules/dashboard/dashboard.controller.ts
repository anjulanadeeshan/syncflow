import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import type { PublicUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { SessionAuthGuard } from '../auth/session-auth.guard.js';
import { DashboardService } from './dashboard.service.js';
import { MyTasksQueryDto } from './dto/my-tasks-query.dto.js';

@Controller('me')
@UseGuards(SessionAuthGuard)
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('dashboard')
  getDashboard(@CurrentUser() user: PublicUser) {
    return this.dashboard.getDashboard(user.id, user.timezone);
  }

  @Get('tasks')
  listMyTasks(
    @CurrentUser() user: PublicUser,
    @Query() query: MyTasksQueryDto,
  ) {
    return this.dashboard.listMyTasks(user.id, user.timezone, query);
  }
}
