import { route } from "@/server/route";
import { time } from "@/server/services";

/** The caller's running timer, whichever project it is in. */
export const GET = route({ handler: ({ session }) => time().currentTimer(session.user.id) });
