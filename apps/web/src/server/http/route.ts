import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { clientIp } from "./client-ip";
import { assertCsrf } from "./csrf";
import { ApiError, toErrorResponse } from "./errors";
import type { RateLimit, RateLimiter } from "./rate-limit";
import { parseInput } from "./validation";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const MAX_BODY_BYTES = 100 * 1024;

type Schema = z.ZodType | undefined;
type Parsed<S extends Schema, Fallback> = S extends z.ZodType ? z.output<S> : Fallback;
type Params = Record<string, string>;

export type HandlerContext<Session, P, Q, B> = {
  request: NextRequest;
  session: Session;
  params: P;
  query: Q;
  body: B;
  /** Changes the successful response, for example to set cookies. */
  onResponse: (change: (response: NextResponse) => void) => void;
};

type RouteOptions<Auth extends boolean, Session, P extends Schema, Q extends Schema, B extends Schema> = {
  /** Every route needs a signed-in user unless it says `auth: false`. */
  auth?: Auth;
  rateLimit?: RateLimit;
  params?: P;
  query?: Q;
  body?: B;
  /** Permission check. Throw an ApiError to refuse. Runs before the query and body are checked. */
  authorize?: (context: { session: Auth extends false ? null : Session; params: Parsed<P, Params> }) => Promise<void>;
  status?: number;
  headers?: Record<string, string>;
  handler: (
    context: HandlerContext<
      Auth extends false ? null : Session,
      Parsed<P, Params>,
      Parsed<Q, Record<string, string>>,
      Parsed<B, undefined>
    >,
  ) => unknown;
};

export type RouteDependencies<Session> = {
  authenticate: (request: NextRequest) => Promise<Session | null>;
  rateLimiter: RateLimiter;
};

async function readJson(request: NextRequest): Promise<unknown> {
  const text = await request.text();
  if (Buffer.byteLength(text) > MAX_BODY_BYTES) {
    throw new ApiError(413, "HTTP_413", "The request body is too large.");
  }
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(400, "HTTP_400", "The request body must be valid JSON.");
  }
}

/**
 * Builds route handlers that apply the same checks in the same order:
 * CSRF, sign-in, rate limit, path parameters, permission, query and body, then the handler.
 */
export function createRoute<Session>({ authenticate, rateLimiter }: RouteDependencies<Session>) {
  return function route<
    P extends Schema = undefined,
    Q extends Schema = undefined,
    B extends Schema = undefined,
    Auth extends boolean = true,
  >(options: RouteOptions<Auth, Session, P, Q, B>) {
    return async (request: NextRequest, context?: { params: Promise<Params> }): Promise<Response> => {
      const path = `${request.nextUrl.pathname}${request.nextUrl.search}`;
      let response: Response;
      try {
        if (!SAFE_METHODS.has(request.method)) assertCsrf(request);

        let session: Session | null = null;
        if (options.auth !== false) {
          session = await authenticate(request);
          if (!session) throw new ApiError(401, "AUTH_REQUIRED", "Authentication is required.");
        }

        if (options.rateLimit) {
          const key = `${options.rateLimit.name}:${clientIp(request.headers)}`;
          const result = await rateLimiter(key, options.rateLimit);
          if (!result.allowed) {
            throw new ApiError(429, "HTTP_429", "Too many requests. Please wait and try again.", undefined, {
              "Retry-After": String(result.retryAfterSeconds),
            });
          }
        }

        const rawParams = (await context?.params) ?? {};
        const params = options.params ? parseInput(options.params, rawParams) : rawParams;
        // The types here follow from the options; TypeScript cannot narrow that inside the wrapper.
        await options.authorize?.({ session, params } as never);

        const rawQuery = Object.fromEntries(request.nextUrl.searchParams);
        const query = options.query ? parseInput(options.query, rawQuery) : rawQuery;
        const body = options.body ? parseInput(options.body, await readJson(request)) : undefined;
        const input = { request, session, params, query, body } as never as Omit<
          Parameters<typeof options.handler>[0],
          "onResponse"
        >;

        const changes: ((response: NextResponse) => void)[] = [];
        const onResponse = (change: (response: NextResponse) => void) => {
          changes.push(change);
        };
        const data = await options.handler({ ...input, onResponse });

        const success =
          data === undefined
            ? new NextResponse(null, { status: options.status ?? 204 })
            : NextResponse.json(data, { status: options.status ?? (request.method === "POST" ? 201 : 200) });
        for (const change of changes) change(success);
        for (const [name, value] of Object.entries(options.headers ?? {})) success.headers.set(name, value);
        response = success;
      } catch (error) {
        response = toErrorResponse(error, path);
      }
      response.headers.set("Cache-Control", "no-store");
      return response;
    };
  };
}
