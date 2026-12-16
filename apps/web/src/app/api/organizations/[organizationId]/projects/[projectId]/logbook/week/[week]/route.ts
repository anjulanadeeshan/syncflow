import { z } from "zod";
import { route } from "@/server/route";
import { inProject } from "@/server/guards";
import { ApiError } from "@/server/http/errors";
import { dateOnly, ids } from "@/server/http/fields";
import { PROJECT_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { saveReflectionSchema } from "@/server/modules/project-work/schemas";
import { logbook } from "@/server/services";

const params = ids("organizationId", "projectId").extend({ week: z.string() });

export const PUT = route({
  params,
  body: saveReflectionSchema,
  authorize: inProject(PROJECT_PERMISSIONS.MANAGE_TASKS),
  handler: ({ session, params, body }) => {
    if (!dateOnly.safeParse(params.week).success) {
      throw new ApiError(400, "INVALID_DATE", "Dates must be written as YYYY-MM-DD.");
    }
    return logbook().saveReflection(session.user.id, params.organizationId, params.projectId, params.week, body.reflection);
  },
});
