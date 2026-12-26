import { z } from "zod";
import { isValidObjectId } from "../utils/db";

export const objectIdSchema = z
  .string()
  .trim()
  .refine(isValidObjectId, { message: "Invalid MongoDB ObjectId format" });

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
