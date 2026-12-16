import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { localDateString } from "@/server/modules/dashboard/dashboard.time";
import { updateMilestoneSchema } from "@/server/modules/project-work/schemas";
import { milestones } from "@/server/services";

const params = ids("organizationId", "projectId", "milestoneId");

export const PATCH = route({
  params,
  body: updateMilestoneSchema,
  authorize: inProject(PROJECT_PERMISSIONS.UPDATE),
  handler: ({ session, params, body }) => milestones().update(params.organizationId, params.projectId, params.milestoneId, body, localDateString(new Date(), session.user.timezone)),
});

export const DELETE = route({
  params,
  authorize: inProject(PROJECT_PERMISSIONS.UPDATE),
  handler: async ({ params }) => {
    await milestones().remove(params.organizationId, params.projectId, params.milestoneId);
  },
});
