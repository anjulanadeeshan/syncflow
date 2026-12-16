import { route } from "@/server/route";
import { createOrganizationSchema } from "@/server/modules/organizations/schemas";
import { organizations } from "@/server/services";

export const POST = route({
  body: createOrganizationSchema,
  handler: ({ session, body }) => organizations().create(session.user.id, body),
});

export const GET = route({ handler: ({ session }) => organizations().list(session.user.id) });
