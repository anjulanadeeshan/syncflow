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
import { localDateString } from '../dashboard/dashboard.time.js';
import { CertificatesService } from './certificates.service.js';
import { CoursesService } from './courses.service.js';
import { CreateCertificateDto, UpdateCertificateDto } from './dto/certificate.dto.js';
import {
  CourseListQueryDto,
  CreateCourseDto,
  CreateModuleDto,
  UpdateCourseDto,
  UpdateModuleDto,
} from './dto/course.dto.js';
import { CreateSkillDto, GapAnalysisQueryDto, SetSkillLevelDto, UpdateSkillDto } from './dto/skill.dto.js';
import { CreateGoalDto, CreateStudySessionDto, StudyListQueryDto } from './dto/study.dto.js';
import { SkillsService } from './skills.service.js';
import { StudyService } from './study.service.js';

/**
 * Personal skills and learning. Everything here belongs to the signed-in user
 * and is never scoped to an organization: each service filters by `user.id`.
 */
@Controller('me')
@UseGuards(SessionAuthGuard)
export class LearningController {
  constructor(
    private readonly courses: CoursesService,
    private readonly study: StudyService,
    private readonly certificates: CertificatesService,
    private readonly skills: SkillsService,
  ) {}

  // ----- Courses ---------------------------------------------------------

  @Get('courses')
  listCourses(@CurrentUser() user: PublicUser, @Query() query: CourseListQueryDto) {
    return this.courses.list(user.id, query.status);
  }

  @Post('courses')
  createCourse(@CurrentUser() user: PublicUser, @Body() input: CreateCourseDto) {
    return this.courses.create(user.id, input);
  }

  @Get('courses/:courseId')
  getCourse(@CurrentUser() user: PublicUser, @Param('courseId', ParseUUIDPipe) courseId: string) {
    return this.courses.get(user.id, courseId);
  }

  @Patch('courses/:courseId')
  updateCourse(
    @CurrentUser() user: PublicUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Body() input: UpdateCourseDto,
  ) {
    return this.courses.update(user.id, courseId, input);
  }

  @Delete('courses/:courseId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeCourse(@CurrentUser() user: PublicUser, @Param('courseId', ParseUUIDPipe) courseId: string) {
    return this.courses.remove(user.id, courseId);
  }

  @Post('courses/:courseId/modules')
  addModule(
    @CurrentUser() user: PublicUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Body() input: CreateModuleDto,
  ) {
    return this.courses.addModule(user.id, courseId, input);
  }

  @Patch('courses/:courseId/modules/:moduleId')
  updateModule(
    @CurrentUser() user: PublicUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('moduleId', ParseUUIDPipe) moduleId: string,
    @Body() input: UpdateModuleDto,
  ) {
    return this.courses.updateModule(user.id, courseId, moduleId, input);
  }

  @Delete('courses/:courseId/modules/:moduleId')
  removeModule(
    @CurrentUser() user: PublicUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('moduleId', ParseUUIDPipe) moduleId: string,
  ) {
    return this.courses.removeModule(user.id, courseId, moduleId);
  }

  // ----- Study log, goals and the learning summary -----------------------

  @Get('learning')
  learningSummary(@CurrentUser() user: PublicUser) {
    return this.study.summary(user.id, user.timezone);
  }

  @Get('study-sessions')
  listSessions(@CurrentUser() user: PublicUser, @Query() query: StudyListQueryDto) {
    return this.study.listSessions(user.id, query.limit);
  }

  @Post('study-sessions')
  logSession(@CurrentUser() user: PublicUser, @Body() input: CreateStudySessionDto) {
    return this.study.logSession(user.id, user.timezone, input);
  }

  @Delete('study-sessions/:sessionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeSession(@CurrentUser() user: PublicUser, @Param('sessionId', ParseUUIDPipe) sessionId: string) {
    return this.study.removeSession(user.id, sessionId);
  }

  @Get('learning-goals')
  listGoals(@CurrentUser() user: PublicUser) {
    return this.study.listGoals(user.id, user.timezone);
  }

  @Post('learning-goals')
  createGoal(@CurrentUser() user: PublicUser, @Body() input: CreateGoalDto) {
    return this.study.createGoal(user.id, user.timezone, input);
  }

  @Delete('learning-goals/:goalId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeGoal(@CurrentUser() user: PublicUser, @Param('goalId', ParseUUIDPipe) goalId: string) {
    return this.study.removeGoal(user.id, goalId);
  }

  // ----- Certificates ----------------------------------------------------

  @Get('certificates')
  listCertificates(@CurrentUser() user: PublicUser) {
    return this.certificates.list(user.id, localDateString(new Date(), user.timezone));
  }

  @Post('certificates')
  createCertificate(@CurrentUser() user: PublicUser, @Body() input: CreateCertificateDto) {
    return this.certificates.create(user.id, input, localDateString(new Date(), user.timezone));
  }

  @Get('certificates/:certificateId')
  getCertificate(
    @CurrentUser() user: PublicUser,
    @Param('certificateId', ParseUUIDPipe) certificateId: string,
  ) {
    return this.certificates.get(user.id, certificateId, localDateString(new Date(), user.timezone));
  }

  @Patch('certificates/:certificateId')
  updateCertificate(
    @CurrentUser() user: PublicUser,
    @Param('certificateId', ParseUUIDPipe) certificateId: string,
    @Body() input: UpdateCertificateDto,
  ) {
    return this.certificates.update(user.id, certificateId, input, localDateString(new Date(), user.timezone));
  }

  @Delete('certificates/:certificateId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeCertificate(
    @CurrentUser() user: PublicUser,
    @Param('certificateId', ParseUUIDPipe) certificateId: string,
  ) {
    return this.certificates.remove(user.id, certificateId);
  }

  // ----- Skills ----------------------------------------------------------

  @Get('skill-roles')
  listRoles() {
    return this.skills.listRoles();
  }

  @Get('skills')
  listSkills(@CurrentUser() user: PublicUser) {
    return this.skills.list(user.id);
  }

  @Get('skills/gap-analysis')
  gapAnalysis(@CurrentUser() user: PublicUser, @Query() query: GapAnalysisQueryDto) {
    return this.skills.gapAnalysis(user.id, query.role);
  }

  @Post('skills')
  createSkill(@CurrentUser() user: PublicUser, @Body() input: CreateSkillDto) {
    return this.skills.create(user.id, input);
  }

  @Get('skills/:skillId')
  getSkill(@CurrentUser() user: PublicUser, @Param('skillId', ParseUUIDPipe) skillId: string) {
    return this.skills.get(user.id, skillId);
  }

  @Patch('skills/:skillId')
  updateSkill(
    @CurrentUser() user: PublicUser,
    @Param('skillId', ParseUUIDPipe) skillId: string,
    @Body() input: UpdateSkillDto,
  ) {
    return this.skills.update(user.id, skillId, input);
  }

  @Post('skills/:skillId/level')
  @HttpCode(HttpStatus.OK)
  setSkillLevel(
    @CurrentUser() user: PublicUser,
    @Param('skillId', ParseUUIDPipe) skillId: string,
    @Body() input: SetSkillLevelDto,
  ) {
    return this.skills.setLevel(user.id, skillId, input);
  }

  @Delete('skills/:skillId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeSkill(@CurrentUser() user: PublicUser, @Param('skillId', ParseUUIDPipe) skillId: string) {
    return this.skills.remove(user.id, skillId);
  }
}
