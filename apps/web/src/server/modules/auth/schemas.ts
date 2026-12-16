import "server-only";
import { z } from "zod";

const trimmed = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (typeof value === "string" ? value.trim() : value), schema);

const email = z.preprocess(
  (value) => (typeof value === "string" ? value.trim().toLowerCase() : value),
  z.email("email must be an email").max(254),
);

const name = trimmed(z.string().min(2).max(80));

const strongPassword = z
  .string()
  .min(12)
  .max(128)
  .regex(/[a-z]/, "password must contain a lowercase letter")
  .regex(/[A-Z]/, "password must contain an uppercase letter")
  .regex(/\d/, "password must contain a number");

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const registerSchema = z.strictObject({ email, name, password: strongPassword });
export const loginSchema = z.strictObject({ email, password: z.string().max(128) });
export const changePasswordSchema = z.strictObject({
  currentPassword: z.string().max(128),
  newPassword: strongPassword,
});
export const updateProfileSchema = z.strictObject({
  name: name.optional(),
  timezone: z
    .string()
    .min(1)
    .max(64)
    .refine(isTimeZone, "timezone must be a valid IANA time zone, such as Asia/Colombo")
    .optional(),
});
