import "server-only";
import { getDb } from "./db";
import { ConfigService } from "./nest-compat";
import { OrganizationAccessService } from "./modules/authorization/organization-access.service";
import { PermissionService } from "./modules/authorization/permission.service";
import { ProjectAccessPolicyService } from "./modules/authorization/project-access-policy.service";
import { ProjectAccessService } from "./modules/authorization/project-access.service";
import { BoardService } from "./modules/board/board.service";
import { ActivityService } from "./modules/collaboration/activity.service";
import { CollaborationService } from "./modules/collaboration/collaboration.service";
import { DashboardService } from "./modules/dashboard/dashboard.service";
import { CertificatesService } from "./modules/learning/certificates.service";
import { CoursesService } from "./modules/learning/courses.service";
import { SkillsService } from "./modules/learning/skills.service";
import { StudyService } from "./modules/learning/study.service";
import { InvitationTokenService } from "./modules/organizations/invitation-token.service";
import { OrganizationPolicyService } from "./modules/organizations/organization-policy.service";
import { OrganizationsService } from "./modules/organizations/organizations.service";
import { LinksService } from "./modules/project-work/links.service";
import { LogbookService } from "./modules/project-work/logbook.service";
import { MilestonesService } from "./modules/project-work/milestones.service";
import { NotesService } from "./modules/project-work/notes.service";
import { ShareService } from "./modules/project-work/share.service";
import { TimeService } from "./modules/project-work/time.service";
import { ProjectsService } from "./modules/projects/projects.service";
import { LabelsService } from "./modules/tasks/labels.service";
import { TasksService } from "./modules/tasks/tasks.service";

/** Creates on first use, so importing a route never needs the database or secrets. */
function once<T>(create: () => T): () => T {
  let value: T | undefined;
  return () => (value ??= create());
}

const permissions = once(() => new PermissionService());
const projectPolicy = once(() => new ProjectAccessPolicyService(permissions()));
const activity = once(() => new ActivityService());
const logbookService = once(() => new LogbookService(getDb()));

export const organizationAccess = once(() => new OrganizationAccessService(getDb(), permissions()));
export const projectAccess = once(() => new ProjectAccessService(getDb(), projectPolicy()));
export const organizations = once(
  () =>
    new OrganizationsService(
      getDb(),
      new OrganizationPolicyService(organizationAccess()),
      permissions(),
      new InvitationTokenService(new ConfigService()),
      new ConfigService(),
    ),
);
export const projects = once(() => new ProjectsService(getDb(), permissions(), projectPolicy()));
export const tasks = once(() => new TasksService(getDb(), projectPolicy(), activity()));
export const labels = once(() => new LabelsService(getDb(), projectPolicy()));
export const board = once(() => new BoardService(getDb(), projectPolicy(), activity()));
export const collaboration = once(() => new CollaborationService(getDb(), projectPolicy(), activity()));
export const dashboard = once(() => new DashboardService(getDb()));
export const milestones = once(() => new MilestonesService(getDb()));
export const time = once(() => new TimeService(getDb()));
export const logbook = logbookService;
export const notes = once(() => new NotesService(getDb()));
export const links = once(() => new LinksService(getDb()));
export const shares = once(() => new ShareService(getDb(), logbookService()));
export const courses = once(() => new CoursesService(getDb()));
export const study = once(() => new StudyService(getDb()));
export const certificates = once(() => new CertificatesService(getDb()));
export const skills = once(() => new SkillsService(getDb()));
