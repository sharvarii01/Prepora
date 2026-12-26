import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Application } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { corsOptions } from "./config/cors";
import { env } from "./config/env";
import { errorHandler } from "./middleware/errorHandler";
import { notFoundHandler } from "./middleware/notFound";
import { attachRequestId, requestLogger } from "./middleware/requestLogger";
import apiV1Router from "./routes";
import { sendResponse } from "./utils/ApiResponse";

export function createApp(): Application {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", env.isProduction ? 1 : 0);

  // Request correlation and security headers
  app.use(attachRequestId);
  app.use(helmet());
  app.use(cors(corsOptions));

  // Global rate limiter for API protection
  const apiRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.isProduction ? 300 : 1000,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: "RATE_LIMITED",
        message: "Too many requests from this IP. Please try again later.",
      },
      timestamp: new Date().toISOString(),
    },
  });

  // Body parsing & cookies
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true, limit: "2mb" }));
  app.use(cookieParser());

  // HTTP request logging
  app.use(requestLogger);

  // Root metadata endpoint
  app.get("/", (_req, res) => {
    sendResponse(res, 200, "PREPORA API Foundation", {
      name: "PREPORA",
      tagline: "Prepare. Perform. Progress.",
      apiBase: "/api/v1",
      healthEndpoint: "/api/v1/health",
    });
  });

  // Versioned REST API
  app.use("/api/v1", apiRateLimiter, apiV1Router);

  // 404 & centralized error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export const app = createApp();
export default app;
