import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { LinksService } from './links.service.js';
import { LogbookService } from './logbook.service.js';
import { MilestonesService } from './milestones.service.js';
import { MyTimerController, ProjectTemplatesController, ProjectWorkController } from './project-work.controller.js';
import { NotesService } from './notes.service.js';
import { PublicShareController, ReferencesController } from './references.controller.js';
import { ShareService } from './share.service.js';
import { TimeService } from './time.service.js';

@Module({
  imports: [AuthModule, AuthorizationModule],
  controllers: [ProjectTemplatesController, MyTimerController, ProjectWorkController, ReferencesController, PublicShareController],
  providers: [MilestonesService, TimeService, LogbookService, NotesService, LinksService, ShareService],
})
export class ProjectWorkModule {}
