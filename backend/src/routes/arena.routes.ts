import { Router } from "express";
import { PERMISSIONS } from "../config/permissions";
import * as arenaController from "../controllers/arena.controller";
import {
  requireAuth,
  requireDatabaseReady,
  verifyCsrf,
} from "../middleware/auth.middleware";
import { requireAnyPermission, requirePermission } from "../middleware/rbac.middleware";
import { validateRequest } from "../middleware/validateRequest";
import {
  challengeIdParamsSchema,
  generateChallengeSchema,
  leaderboardQuerySchema,
  listChallengesQuerySchema,
  submitChallengeSchema,
} from "../validators/arena.validator";

const arenaRouter = Router();

arenaRouter.use(requireDatabaseReady, requireAuth);

// Mount static routes BEFORE /:challengeId
arenaRouter.get(
  "/arena",
  requirePermission(PERMISSIONS.CHALLENGE_PARTICIPATE),
  arenaController.getArenaOverview
);
arenaRouter.get(
  "/leaderboard",
  requirePermission(PERMISSIONS.LEADERBOARD_READ),
  validateRequest({ query: leaderboardQuerySchema }),
  arenaController.getLeaderboard
);
arenaRouter.get(
  "/achievements",
  requirePermission(PERMISSIONS.CHALLENGE_PARTICIPATE),
  arenaController.getAchievements
);
arenaRouter.get(
  "/stats/me",
  requirePermission(PERMISSIONS.CHALLENGE_PARTICIPATE),
  arenaController.getMyStats
);

arenaRouter.get(
  "/",
  requireAnyPermission([PERMISSIONS.CHALLENGE_PARTICIPATE, PERMISSIONS.CHALLENGE_MANAGE]),
  validateRequest({ query: listChallengesQuerySchema }),
  arenaController.listChallenges
);

arenaRouter.post(
  "/generate",
  verifyCsrf,
  requireAnyPermission([PERMISSIONS.CHALLENGE_MANAGE, PERMISSIONS.CHALLENGE_PARTICIPATE]),
  validateRequest({ body: generateChallengeSchema }),
  arenaController.generateChallenge
);

arenaRouter.get(
  "/:challengeId",
  requireAnyPermission([PERMISSIONS.CHALLENGE_PARTICIPATE, PERMISSIONS.CHALLENGE_MANAGE]),
  validateRequest({ params: challengeIdParamsSchema }),
  arenaController.getChallenge
);

arenaRouter.post(
  "/:challengeId/submit",
  verifyCsrf,
  requirePermission(PERMISSIONS.CHALLENGE_PARTICIPATE),
  validateRequest({ params: challengeIdParamsSchema, body: submitChallengeSchema }),
  arenaController.submitChallenge
);

export default arenaRouter;
