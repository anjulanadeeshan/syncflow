import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { CertificatesService } from './certificates.service.js';
import { CoursesService } from './courses.service.js';
import { LearningController } from './learning.controller.js';
import { SkillsService } from './skills.service.js';
import { StudyService } from './study.service.js';

@Module({
  imports: [AuthModule],
  controllers: [LearningController],
  providers: [CoursesService, StudyService, CertificatesService, SkillsService],
})
export class LearningModule {}
