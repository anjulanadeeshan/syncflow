import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { CollaborationModule } from '../collaboration/collaboration.module.js';
import { LabelsController } from './labels.controller.js';
import { LabelsService } from './labels.service.js';
import { TasksController } from './tasks.controller.js';
import { TasksService } from './tasks.service.js';

@Module({
  imports: [AuthModule, AuthorizationModule, CollaborationModule],
  controllers: [TasksController, LabelsController],
  providers: [TasksService, LabelsService],
})
export class TasksModule {}
