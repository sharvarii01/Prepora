export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;
  public readonly isOperational: boolean;

  constructor(
    statusCode: number,
    message: string,
    options?: { code?: string; details?: unknown; isOperational?: boolean }
  ) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.code = options?.code ?? "INTERNAL_ERROR";
    this.details = options?.details;
    this.isOperational = options?.isOperational ?? true;

    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message = "Bad request", details?: unknown, code = "BAD_REQUEST"): ApiError {
    return new ApiError(400, message, { code, details });
  }

  static unauthorized(message = "Unauthorized", code = "UNAUTHORIZED"): ApiError {
    return new ApiError(401, message, { code });
  }

  static forbidden(message = "Forbidden", code = "FORBIDDEN"): ApiError {
    return new ApiError(403, message, { code });
  }

  static notFound(message = "Resource not found", code = "NOT_FOUND"): ApiError {
    return new ApiError(404, message, { code });
  }

  static conflict(message = "Resource conflict", code = "CONFLICT"): ApiError {
    return new ApiError(409, message, { code });
  }

  static unprocessable(
    message = "Validation failed",
    details?: unknown,
    code = "VALIDATION_ERROR"
  ): ApiError {
    return new ApiError(422, message, { code, details });
  }

  static tooManyRequests(
    message = "Too many requests. Please try again later.",
    code = "RATE_LIMITED"
  ): ApiError {
    return new ApiError(429, message, { code });
  }

  static serviceUnavailable(
    message = "Service temporarily unavailable",
    code = "SERVICE_UNAVAILABLE"
  ): ApiError {
    return new ApiError(503, message, { code });
  }

  static internal(message = "Internal server error", code = "INTERNAL_ERROR"): ApiError {
    return new ApiError(500, message, { code, isOperational: false });
  }
}
