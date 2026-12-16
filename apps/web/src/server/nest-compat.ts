import "server-only";
import { getEnv } from "./env";
import { ApiError } from "./http/errors";

/**
 * The few NestJS names the moved services use, so their logic could be copied unchanged.
 * New code should throw ApiError directly.
 */
type Payload = string | { code?: string; message?: string };

function exception(status: number, fallback: string) {
  return class extends ApiError {
    constructor(payload: Payload = fallback) {
      const { code, message } = typeof payload === "string" ? { code: undefined, message: payload } : payload;
      super(status, code ?? `HTTP_${status}`, message ?? fallback);
    }
  };
}

export const BadRequestException = exception(400, "Bad Request");
export const UnauthorizedException = exception(401, "Unauthorized");
export const ForbiddenException = exception(403, "Forbidden");
export const NotFoundException = exception(404, "Not Found");
export const ConflictException = exception(409, "Conflict");
export const GoneException = exception(410, "Gone");
export const ServiceUnavailableException = exception(503, "Service Unavailable");

export class Logger {
  constructor(private readonly context: string) {}
  log = (message: string) => console.log(`[${this.context}] ${message}`);
  warn = (message: string) => console.warn(`[${this.context}] ${message}`);
  error = (message: string, detail?: unknown) => console.error(`[${this.context}] ${message}`, detail ?? "");
}

export class ConfigService {
  constructor(private readonly values?: Record<string, unknown>) {}
  get<T = unknown>(key: string): T | undefined {
    const source: Record<string, unknown> = this.values ?? getEnv();
    return source[key] as T | undefined;
  }
  getOrThrow<T = unknown>(key: string): T {
    const value = this.get<T>(key);
    if (value === undefined) throw new Error(`Missing setting: ${key}`);
    return value;
  }
}
