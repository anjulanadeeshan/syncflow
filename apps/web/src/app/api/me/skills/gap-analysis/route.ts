import { route } from "@/server/route";
import { gapAnalysisQuerySchema } from "@/server/modules/learning/schemas";
import { skills } from "@/server/services";

export const GET = route({
  query: gapAnalysisQuerySchema,
  handler: ({ session, query }) => skills().gapAnalysis(session.user.id, query.role),
});
