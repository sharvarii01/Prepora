import { Router } from "express";
import arenaRouter from "./arena.routes";
import authRouter from "./auth.routes";
import dashboardRouter from "./dashboard.routes";
import healthRouter from "./health.routes";
import interviewRouter from "./interview.routes";
import rbacRouter from "./rbac.routes";
import readinessRouter from "./readiness.routes";
import recruiterRouter from "./recruiter.routes";

const apiV1Router = Router();

// Core platform health & connectivity endpoint
apiV1Router.use("/health", healthRouter);

// Task 5: Enterprise Authentication & Session Management
apiV1Router.use("/auth", authRouter);

// Task 6: Role-Based Access Control & Permission Management
apiV1Router.use("/rbac", rbacRouter);
apiV1Router.use("/dashboards", dashboardRouter);

// Task 1: Adaptive AI Interview Engine
apiV1Router.use("/interviews", interviewRouter);

// Task 2: AI Placement Readiness Engine
apiV1Router.use("/readiness", readinessRouter);

// Task 3: AI Recruiter Simulator
apiV1Router.use("/recruiter", recruiterRouter);

// Task 4: Peer Challenge Arena
apiV1Router.use("/challenges", arenaRouter);

export default apiV1Router;
