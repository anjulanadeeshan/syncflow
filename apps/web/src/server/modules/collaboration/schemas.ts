import "server-only";
import { z } from "zod";
import { limit, page, text } from "@/server/http/fields";

export const commentPaginationSchema = z.strictObject({ page, limit: limit(20, 50) });
export const createCommentSchema = z.strictObject({ body: text(1, 5_000) });
export const updateCommentSchema = createCommentSchema;

export type CommentPaginationDto = z.output<typeof commentPaginationSchema>;
export type CreateCommentDto = z.output<typeof createCommentSchema>;
export type UpdateCommentDto = z.output<typeof updateCommentSchema>;
