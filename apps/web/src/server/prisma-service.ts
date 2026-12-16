import "server-only";
import type { PrismaClient } from "@/generated/prisma/client";

/** The name the moved services use for the database client. */
export type PrismaService = PrismaClient;
