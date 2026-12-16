import "server-only";
import { z } from "zod";
import { limit, lowercased, page, text, trimmed } from "@/server/http/fields";
import { ORGANIZATION_ROLES } from "./organization.types";

const slug = trimmed(
  lowercased(
    z
      .string()
      .min(3)
      .max(50)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "slug must contain lowercase letters, numbers, and single hyphens"),
  ),
);
const role = z.enum(ORGANIZATION_ROLES);

export const createOrganizationSchema = z.strictObject({ name: text(2, 100), slug: slug.optional() });
export const updateOrganizationSchema = z.strictObject({ name: text(2, 100).optional(), slug: slug.optional() });
export const inviteMemberSchema = z.strictObject({
  email: trimmed(lowercased(z.email("email must be an email").max(254))),
  role,
});
export const updateMemberRoleSchema = z.strictObject({ role });
export const paginationSchema = z.strictObject({ page, limit: limit(50) });

export type CreateOrganizationDto = z.output<typeof createOrganizationSchema>;
export type UpdateOrganizationDto = z.output<typeof updateOrganizationSchema>;
export type InviteMemberDto = z.output<typeof inviteMemberSchema>;
export type UpdateMemberRoleDto = z.output<typeof updateMemberRoleSchema>;
export type PaginationDto = z.output<typeof paginationSchema>;
