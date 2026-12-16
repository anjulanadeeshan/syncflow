import "server-only";
import { z } from "zod";

/** Building blocks for request schemas. */
const map = <T extends z.ZodType>(schema: T, change: (value: string) => unknown) =>
  z.preprocess((value) => (typeof value === "string" ? change(value) : value), schema);

export const trimmed = <T extends z.ZodType>(schema: T) => map(schema, (value) => value.trim());
export const lowercased = <T extends z.ZodType>(schema: T) => map(schema, (value) => value.toLowerCase());
export const uppercased = <T extends z.ZodType>(schema: T) => map(schema, (value) => value.toUpperCase());

/** Trimmed text of a length between min and max. */
export const text = (min: number, max: number) => trimmed(z.string().min(min).max(max));

/** A whole number; numeric strings (from query strings and forms) are accepted. */
export const integer = (min: number, max = Number.MAX_SAFE_INTEGER) =>
  map(z.number().int().min(min).max(max), (value) => (value.trim() === "" ? value : Number(value)));

const isCalendarDate = (value: string) => {
  const date = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value.slice(0, 10));
};

/** A real calendar date written as YYYY-MM-DD. */
export const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "must be a date written as YYYY-MM-DD")
  .refine(isCalendarDate, "must be a real date");

/** An ISO 8601 date, with or without a time. */
export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/, "must be an ISO 8601 date")
  .refine((value) => isCalendarDate(value) && !Number.isNaN(Date.parse(value)), "must be a real date");

/** Only http and https. Anything else, notably `javascript:`, is a script risk once shown as a link. */
export const webUrl = z
  .string()
  .max(2_000)
  .refine((value) => {
    try {
      return /^https?:\/\//i.test(value) && !/\s/.test(value) && Boolean(new URL(value).hostname);
    } catch {
      return false;
    }
  }, "must be a valid http or https URL");

export const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "must be a hex value like #6366f1");

export const page = integer(1).default(1);
export const limit = (fallback: number, max = 100) => integer(1, max).default(fallback);
export const userIdList = z
  .array(z.uuidv4())
  .max(50)
  .refine((ids) => new Set(ids).size === ids.length, "values must be unique");

/** Path parameters that must all be UUIDs. */
export const ids = <const K extends string>(...names: K[]) =>
  z.object(Object.fromEntries(names.map((name) => [name, z.guid("must be a UUID")])) as Record<K, z.ZodGUID>);
