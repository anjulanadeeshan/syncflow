import "server-only";
import { z } from "zod";
import { ApiError, type FieldError } from "./errors";

/**
 * Parses input or throws `VALIDATION_FAILED`, listing each bad field.
 * Use `z.strictObject` for request bodies and queries so unknown fields are rejected.
 */
export function parseInput<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  const fields = new Map<string, string[]>();
  const add = (field: string, message: string) => fields.set(field, [...(fields.get(field) ?? []), message]);
  for (const issue of result.error.issues) {
    if (issue.code === "unrecognized_keys") {
      for (const key of issue.keys) {
        const field = [...issue.path, key].join(".");
        add(field, `property ${key} should not exist`);
      }
    } else {
      add(issue.path.join("."), issue.message);
    }
  }
  const details: FieldError[] = [...fields].map(([field, messages]) => ({ field, messages }));
  throw new ApiError(400, "VALIDATION_FAILED", "Request validation failed.", details);
}
