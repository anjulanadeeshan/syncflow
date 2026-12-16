import { route } from "@/server/route";
import { ids } from "@/server/http/fields";
import { localDateString } from "@/server/modules/dashboard/dashboard.time";
import { updateCertificateSchema } from "@/server/modules/learning/schemas";
import { certificates } from "@/server/services";

const params = ids("certificateId");

export const GET = route({
  params,
  handler: ({ session, params }) => certificates().get(session.user.id, params.certificateId, localDateString(new Date(), session.user.timezone)),
});

export const PATCH = route({
  params,
  body: updateCertificateSchema,
  handler: ({ session, params, body }) => certificates().update(session.user.id, params.certificateId, body, localDateString(new Date(), session.user.timezone)),
});

export const DELETE = route({
  params,
  handler: async ({ session, params }) => {
    await certificates().remove(session.user.id, params.certificateId);
  },
});
