import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { localDateString } from "@/server/modules/dashboard/dashboard.time";
import { createMilestoneSchema } from "@/server/modules/project-work/schemas";
import { milestones } from "@/server/services";

const params = ids("organizationId", "projectId");

export const GET = route({
  params,
  authorize: inProject(PROJECT_PERMISSIONS.READ),
  handler: ({ session, params }) => milestones().list(params.organizationId, params.projectId, localDateString(new Date(), session.user.timezone)),
});

export const POST = route({
  params,
  body: createMilestoneSchema,
  authorize: inProject(PROJECT_PERMISSIONS.UPDATE),
  handler: ({ session, params, body }) => milestones().create(params.organizationId, params.projectId, body, localDateString(new Date(), session.user.timezone)),
});
