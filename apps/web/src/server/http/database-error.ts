import "server-only";

// Detects errors that mean the database could not be reached or refused the
// connection (as opposed to a query or constraint error). These should surface
// as 503 Service Unavailable instead of an opaque 500.

const PRISMA_CONNECTION_CODES = new Set([
  "P1000", // authentication failed
  "P1001", // can"t reach database server
  "P1002", // server timed out
  "P1003", // database does not exist
  "P1008", // operation timed out
  "P1017", // server closed the connection
  "P2024", // timed out fetching a connection from the pool
]);

const DRIVER_CONNECTION_KINDS = new Set([
  "DatabaseNotReachable",
  "DatabaseDoesNotExist",
  "DatabaseAccessDenied",
  "AuthenticationFailed",
  "SocketTimeout",
  "TlsConnectionError",
  "TooManyConnections",
  "ConnectionClosed",
]);

const NODE_NETWORK_CODES = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "ENOTFOUND",
  "EAI_AGAIN",
  "ETIMEDOUT",
]);

type Inspectable = Record<string, unknown>;

function asObject(value: unknown): Inspectable | undefined {
  return typeof value === "object" && value !== null
    ? (value as Inspectable)
    : undefined;
}

function isConnectionCause(cause: Inspectable | undefined): boolean {
  if (!cause) return false;
  if (typeof cause.kind === "string" && DRIVER_CONNECTION_KINDS.has(cause.kind))
    return true;
  const code = String(cause.originalCode ?? cause.code ?? "");
  // SQLSTATE class 08 = connection exception, 28 = invalid authorization,
  // 57P = operator intervention (shutdown). FATAL severity means the server
  // (or pooler) terminated the session, e.g. Supabase "tenant/user not found".
  return (
    code.startsWith("08") ||
    code.startsWith("28") ||
    code.startsWith("57P") ||
    NODE_NETWORK_CODES.has(code) ||
    cause.severity === "FATAL"
  );
}

export function isDatabaseUnavailableError(error: unknown): boolean {
  const candidate = asObject(error);
  if (!candidate) return false;

  if (candidate.name === "PrismaClientInitializationError") return true;
  if (
    typeof candidate.code === "string" &&
    (PRISMA_CONNECTION_CODES.has(candidate.code) ||
      NODE_NETWORK_CODES.has(candidate.code))
  ) {
    return true;
  }

  const driverError =
    asObject(asObject(candidate.meta)?.driverAdapterError) ??
    (candidate.name === "DriverAdapterError" ? candidate : undefined);
  return isConnectionCause(asObject(driverError?.cause));
}

export function describeDatabaseError(error: unknown): string {
  const candidate = asObject(error);
  const cause = asObject(
    asObject(asObject(candidate?.meta)?.driverAdapterError)?.cause,
  );
  const message = cause?.message ?? candidate?.message;
  return typeof message === "string" ? message : "Unknown database error";
}
