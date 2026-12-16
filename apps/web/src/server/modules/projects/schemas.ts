import "server-only";
import { z } from "zod";
import { PROJECT_ROLES } from "@/server/modules/authorization/permissions";
import { PROJECT_TEMPLATES } from "@/server/modules/project-work/project-templates";
import { hexColor, isoDate, limit, page, text, trimmed, uppercased } from "@/server/http/fields";
import { PROJECT_STATUSES } from "./project.types";

const role = z.enum(PROJECT_ROLES);
const key = trimmed(
  uppercased(
    z
      .string()
      .min(2)
      .max(10)
      .regex(/^[A-Z][A-Z0-9]*$/, "key must start with a letter and contain only uppercase letters and numbers"),
  ),
);
const description = trimmed(z.string().max(10_000));
const shared = {
  status: z.enum(PROJECT_STATUSES).optional(),
  color: hexColor.optional(),
  pinned: z.boolean().optional(),
  startDate: isoDate.nullish(),
  targetDate: isoDate.nullish(),
};

export const addProjectMemberSchema = z.strictObject({ userId: z.uuidv4(), role: role.default("MEMBER") });
export const createProjectSchema = z.strictObject({
  ...shared,
  name: text(2, 120),
  key,
  description: description.optional(),
  /** Pre-creates labels, starter tasks and milestones. */
  templateId: z.enum(PROJECT_TEMPLATES.map((template) => template.id) as [string, ...string[]]).optional(),
});
export const updateProjectSchema = z.strictObject({
  ...shared,
  name: text(2, 120).optional(),
  key: key.optional(),
  description: description.nullish(),
});
export const updateProjectMemberRoleSchema = z.strictObject({ role });
export const projectPaginationSchema = z.strictObject({ page, limit: limit(25) });

export type AddProjectMemberDto = z.output<typeof addProjectMemberSchema>;
export type CreateProjectDto = z.output<typeof createProjectSchema>;
export type UpdateProjectDto = z.output<typeof updateProjectSchema>;
export type UpdateProjectMemberRoleDto = z.output<typeof updateProjectMemberRoleSchema>;
export type ProjectPaginationDto = z.output<typeof projectPaginationSchema>;
