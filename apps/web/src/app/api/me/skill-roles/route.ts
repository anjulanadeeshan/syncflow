import { route } from "@/server/route";
import { skills } from "@/server/services";

export const GET = route({
  handler: () => skills().listRoles(),
});
