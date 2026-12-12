import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { CollaborationModule } from '../collaboration/collaboration.module.js';
import { BoardController } from './board.controller.js';
import { BoardService } from './board.service.js';

@Module({
  imports: [AuthModule, AuthorizationModule, CollaborationModule],
  controllers: [BoardController],
  providers: [BoardService],
})
export class BoardModule {}
