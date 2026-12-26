import { Router } from "express";
import * as authController from "../controllers/auth.controller";
import {
  requireAuth,
  requireDatabaseReady,
  requireVerifiedEmail,
  verifyCsrf,
} from "../middleware/auth.middleware";
import {
  loginRateLimiter,
  recoveryRateLimiter,
  registerRateLimiter,
  verificationRateLimiter,
} from "../middleware/rateLimiters";
import { validateRequest } from "../middleware/validateRequest";
import {
  alertIdParamsSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  sessionIdParamsSchema,
  verifyEmailSchema,
} from "../validators/auth.validator";
import { paginationQuerySchema } from "../validators/common.validator";

const authRouter = Router();

// CSRF token bootstrap
authRouter.get("/csrf", authController.issueCsrfToken);

// All auth actions below require an active MongoDB connection
authRouter.use(requireDatabaseReady);

// Public authentication & recovery routes
authRouter.post(
  "/register",
  registerRateLimiter,
  validateRequest({ body: registerSchema }),
  authController.register
);
authRouter.post(
  "/verify-email",
  verificationRateLimiter,
  validateRequest({ body: verifyEmailSchema }),
  authController.verifyEmail
);
authRouter.post(
  "/resend-verification",
  verificationRateLimiter,
  validateRequest({ body: resendVerificationSchema }),
  authController.resendVerification
);
authRouter.post(
  "/login",
  loginRateLimiter,
  validateRequest({ body: loginSchema }),
  authController.login
);
authRouter.post("/refresh", verifyCsrf, authController.refresh);
authRouter.post("/logout", verifyCsrf, authController.logout);
authRouter.post(
  "/forgot-password",
  recoveryRateLimiter,
  validateRequest({ body: forgotPasswordSchema }),
  authController.forgotPassword
);
authRouter.post(
  "/reset-password",
  recoveryRateLimiter,
  validateRequest({ body: resetPasswordSchema }),
  authController.resetPassword
);

// Authenticated routes (server-side JWT + Session validation + CSRF protection)
authRouter.get("/me", requireAuth, authController.getMe);
authRouter.post(
  "/change-password",
  verifyCsrf,
  requireAuth,
  requireVerifiedEmail,
  validateRequest({ body: changePasswordSchema }),
  authController.changePassword
);

// Active session management (mount /sessions/others BEFORE /sessions/:sessionId)
authRouter.get("/sessions", requireAuth, authController.getSessions);
authRouter.delete(
  "/sessions/others",
  verifyCsrf,
  requireAuth,
  authController.deleteOtherSessions
);
authRouter.delete(
  "/sessions/:sessionId",
  verifyCsrf,
  requireAuth,
  validateRequest({ params: sessionIdParamsSchema }),
  authController.deleteSession
);

// Login activity & security alerts
authRouter.get(
  "/login-history",
  requireAuth,
  validateRequest({ query: paginationQuerySchema }),
  authController.getLoginHistory
);
authRouter.get(
  "/security-alerts",
  requireAuth,
  validateRequest({ query: paginationQuerySchema }),
  authController.getSecurityAlerts
);
authRouter.patch(
  "/security-alerts/:alertId/read",
  verifyCsrf,
  requireAuth,
  validateRequest({ params: alertIdParamsSchema }),
  authController.markAlertRead
);

export default authRouter;
