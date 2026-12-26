import type { CorsOptions } from "cors";
import { env } from "./env";
import { ApiError } from "../utils/ApiError";

export const corsOptions: CorsOptions = {
  origin(origin, callback) {
    // Allow non-browser requests (curl, server-to-server, health checks)
    if (!origin) {
      callback(null, true);
      return;
    }

    if (env.allowedOrigins.includes(origin)) {
      callback(null, true);
      return;
    }

    callback(ApiError.forbidden(`Origin '${origin}' is not allowed by CORS policy`));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id", "X-CSRF-Token"],
  exposedHeaders: ["X-Request-Id"],
  maxAge: 86400,
};
