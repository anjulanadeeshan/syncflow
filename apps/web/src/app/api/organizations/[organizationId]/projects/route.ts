import { route } from "@/server/route";
import { inOrganization } from "@/server/guards";
import { ids } from "@/server/http/fields";
import { ORGANIZATION_PERMISSIONS } from "@/server/modules/authorization/permissions";
import { createProjectSchema, projectPaginationSchema } from "@/server/modules/projects/schemas";
import { projects } from "@/server/services";

const params = ids("organizationId");

export const POST = route({
  params,
  body: createProjectSchema,
  authorize: inOrganization(ORGANIZATION_PERMISSIONS.CREATE_PROJECTS),
  handler: ({ session, params, body }) => projects().create(session.user.id, params.organizationId, body),
});

export const GET = route({
  params,
  query: projectPaginationSchema,
  authorize: inOrganization(ORGANIZATION_PERMISSIONS.READ),
  handler: ({ session, params, query }) => projects().list(session.user.id, params.organizationId, query),
});
