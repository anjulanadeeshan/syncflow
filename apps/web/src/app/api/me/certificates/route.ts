import { route } from "@/server/route";
import { localDateString } from "@/server/modules/dashboard/dashboard.time";
import { createCertificateSchema } from "@/server/modules/learning/schemas";
import { certificates } from "@/server/services";

export const GET = route({
  handler: ({ session }) => certificates().list(session.user.id, localDateString(new Date(), session.user.timezone)),
});

export const POST = route({
  body: createCertificateSchema,
  handler: ({ session, body }) => certificates().create(session.user.id, body, localDateString(new Date(), session.user.timezone)),
});
