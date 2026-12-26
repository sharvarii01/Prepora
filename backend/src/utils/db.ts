import mongoose from "mongoose";

/**
 * Validates whether a string is a syntactically valid MongoDB ObjectId.
 */
export function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}

/**
 * Normalizes pagination query parameters with safe upper bounds.
 */
export function normalizePagination(
  page?: number,
  limit?: number,
  maxLimit = 100
): { page: number; limit: number; skip: number } {
  const safePage = Math.max(1, Math.floor(page ?? 1));
  const safeLimit = Math.min(maxLimit, Math.max(1, Math.floor(limit ?? 20)));
  return {
    page: safePage,
    limit: safeLimit,
    skip: (safePage - 1) * safeLimit,
  };
}

/**
 * Executes a Mongoose operation inside a transaction when supported by the deployment topology.
 */
export async function withTransaction<T>(
  work: (session: mongoose.ClientSession) => Promise<T>
): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
