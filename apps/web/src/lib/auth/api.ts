import { invalidateCachedResources } from "@/lib/dashboard/resource-cache";
import type { AuthResponse, ValidationDetail } from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api";
let csrfToken: string | undefined;
let csrfTokenRequest: Promise<string> | undefined;
const inFlightGetRequests = new Map<string, Promise<unknown>>();

type ApiErrorPayload = {
  statusCode?: number;
  code?: string;
  message?: string;
  details?: ValidationDetail[];
};

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: ValidationDetail[] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function executeRequest<T>(
  path: string,
  init: RequestInit = {},
  csrfProtected = false,
  allowCsrfRetry = true,
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set("Content-Type", "application/json");
  if (csrfProtected) headers.set("X-CSRF-Token", await getCsrfToken());

  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers,
    credentials: "include",
    cache: "no-store",
  });

  if (!response.ok) {
    const payload = (await response
      .json()
      .catch(() => ({}))) as ApiErrorPayload;
    if (
      csrfProtected &&
      allowCsrfRetry &&
      response.status === 403 &&
      payload.code === "CSRF_TOKEN_INVALID"
    ) {
      csrfToken = undefined;
      return executeRequest(path, init, csrfProtected, false);
    }
    throw new ApiError(
      response.status,
      payload.code ?? `HTTP_${response.status}`,
      payload.message ?? "The request could not be completed.",
      payload.details,
    );
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  csrfProtected = false,
): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const canDedupe = method === "GET" && !init.body && !init.signal;
  if (!canDedupe) {
    const request = executeRequest<T>(path, init, csrfProtected);
    // Any successful write can change dashboard numbers; drop cached reads.
    if (method !== "GET") {
      void request.then(() => invalidateCachedResources()).catch(() => undefined);
    }
    return request;
  }

  const existing = inFlightGetRequests.get(path);
  if (existing) return existing as Promise<T>;

  const request = executeRequest<T>(path, init, csrfProtected);
  inFlightGetRequests.set(path, request);
  void request
    .finally(() => {
      if (inFlightGetRequests.get(path) === request) {
        inFlightGetRequests.delete(path);
      }
    })
    .catch(() => undefined);
  return request;
}

export async function getCsrfToken(): Promise<string> {
  if (csrfToken) return csrfToken;
  if (!csrfTokenRequest) {
    csrfTokenRequest = apiRequest<{ csrfToken: string }>("/auth/csrf")
      .then((response) => {
        csrfToken = response.csrfToken;
        return response.csrfToken;
      })
      .finally(() => {
        csrfTokenRequest = undefined;
      });
  }
  return csrfTokenRequest;
}

export function getCurrentUser(): Promise<AuthResponse> {
  return apiRequest("/auth/me");
}

export function register(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return apiRequest(
    "/auth/register",
    { method: "POST", body: JSON.stringify(input) },
    true,
  );
}

export function login(input: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return apiRequest(
    "/auth/login",
    { method: "POST", body: JSON.stringify(input) },
    true,
  );
}

export function refreshSession(): Promise<AuthResponse> {
  return apiRequest("/auth/refresh", { method: "POST" }, true);
}

export async function logout(): Promise<void> {
  try {
    await apiRequest("/auth/logout", { method: "POST" }, true);
  } finally {
    csrfToken = undefined;
    csrfTokenRequest = undefined;
  }
}

export function requestPasswordReset(email: string): Promise<{ accepted: true }> {
  return apiRequest(
    "/auth/password/forgot",
    { method: "POST", body: JSON.stringify({ email }) },
    true,
  );
}

export function completePasswordReset(input: {
  token: string;
  password: string;
}): Promise<void> {
  return apiRequest(
    "/auth/password/reset",
    { method: "POST", body: JSON.stringify(input) },
    true,
  );
}

export function changePassword(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  return apiRequest(
    "/auth/password/change",
    { method: "POST", body: JSON.stringify(input) },
    true,
  );
}

export function updateProfile(input: {
  name?: string;
  timezone?: string;
}): Promise<AuthResponse> {
  return apiRequest(
    "/auth/me",
    { method: "PATCH", body: JSON.stringify(input) },
    true,
  );
}
