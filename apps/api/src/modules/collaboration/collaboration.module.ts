import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { ActivityService } from './activity.service.js';
import { CollaborationController } from './collaboration.controller.js';
import { CollaborationService } from './collaboration.service.js';

@Module({
  imports: [AuthModule, AuthorizationModule],
  controllers: [CollaborationController],
  providers: [ActivityService, CollaborationService],
  exports: [ActivityService],
})
export class CollaborationModule {}
