import "server-only";
import { describeDatabaseError, isDatabaseUnavailableError } from "./database-error";

export type FieldError = { field: string; messages: string[] };

/** An error that is safe to show to the caller. Anything else becomes a plain 500. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: FieldError[],
    readonly headers: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function toErrorResponse(error: unknown, path: string): Response {
  let known: ApiError;
  if (error instanceof ApiError) {
    known = error;
  } else if (isDatabaseUnavailableError(error)) {
    console.error(`Database unavailable while handling ${path}: ${describeDatabaseError(error)}`);
    known = new ApiError(503, "DATABASE_UNAVAILABLE", "The service is temporarily unavailable. Please try again shortly.");
  } else {
    known = new ApiError(500, "HTTP_500", "An unexpected error occurred.");
  }
  // Never send internals to the client, but always record them.
  if (known.status === 500) console.error(`Unhandled error on ${path}`, error);

  return Response.json(
    {
      statusCode: known.status,
      code: known.code,
      message: known.message,
      ...(known.details ? { details: known.details } : {}),
      timestamp: new Date().toISOString(),
      path,
    },
    { status: known.status, headers: known.headers },
  );
}
