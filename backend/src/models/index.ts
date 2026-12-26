export {
  User,
  toSafeUser,
  getEffectivePasswordExpiry,
  isUserPasswordExpired,
  type IUser,
  type SafeUserDTO,
  type UserRole,
} from "./user.model";
export { Session, type ISession } from "./session.model";
export {
  LoginActivity,
  type ILoginActivity,
  type LoginActivityStatus,
} from "./login-activity.model";
export {
  SecurityAlert,
  type ISecurityAlert,
  type SecurityAlertSeverity,
  type SecurityAlertType,
} from "./security-alert.model";
export {
  EmailVerificationToken,
  type IEmailVerificationToken,
} from "./email-verification-token.model";
export { PasswordResetToken, type IPasswordResetToken } from "./password-reset-token.model";
export { PasswordHistory, type IPasswordHistory } from "./password-history.model";
export { Role, type IRole } from "./role.model";
export { Permission, type IPermission, type PermissionCategory } from "./permission.model";
export { RolePermission, type IRolePermission } from "./role-permission.model";
export {
  MentorAssignment,
  type IMentorAssignment,
  type MentorAssignmentStatus,
} from "./mentor-assignment.model";
export { AuditLog, type IAuditLog, type AuditOutcome } from "./audit-log.model";
export {
  Interview,
  SUPPORTED_INTERVIEW_DOMAINS,
  type IInterview,
  type IDifficultyStep,
  type InterviewDifficulty,
  type InterviewDomain,
  type InterviewStatus,
} from "./interview.model";
export {
  InterviewQuestion,
  type IInterviewQuestion,
  type QuestionStatus,
} from "./interview-question.model";
export {
  InterviewAnswer,
  type IInterviewAnswer,
  type IAnswerEvaluation,
} from "./interview-answer.model";
export {
  InterviewReport,
  type IInterviewReport,
  type ITopicPerformance,
  type IDimensionAverages,
} from "./interview-report.model";
export {
  CompanyProfile,
  SUPPORTED_RECRUITER_ROLES,
  INTERVIEW_ROUND_TYPES,
  ROUND_LABELS,
  EXPERIENCE_LEVELS,
  type ICompanyProfile,
  type ICompanyStyleGuide,
  type CompanyCategory,
  type RecruiterTargetRole,
  type InterviewRoundType,
  type ExperienceLevel,
} from "./company-profile.model";
export {
  InterviewConfiguration,
  type IInterviewConfiguration,
} from "./interview-configuration.model";
export {
  CompanyInterviewSession,
  type ICompanyInterviewSession,
  type ISessionRoundProgress,
} from "./company-interview-session.model";
export {
  CompanyInterviewReport,
  type ICompanyInterviewReport,
  type IRoundPerformance,
} from "./company-interview-report.model";
export {
  ReadinessConfig,
  DEFAULT_READINESS_WEIGHTS,
  DEFAULT_CLASSIFICATION_THRESHOLDS,
  type IReadinessConfig,
  type IReadinessWeights,
  type IClassificationThresholds,
} from "./readiness-config.model";
export {
  ResumeAnalysis,
  CANDIDATE_TRACKS,
  type IResumeAnalysis,
  type CandidateTrack,
} from "./resume-analysis.model";
export {
  SkillAssessment,
  SKILL_CATEGORIES,
  SKILL_CATEGORY_LABELS,
  type ISkillAssessment,
  type ISkillScoreEntry,
  type SkillCategory,
} from "./skill-assessment.model";
export {
  PlacementReadiness,
  type IPlacementReadiness,
  type IReadinessCriteriaScores,
  type ReadinessClassification,
} from "./placement-readiness.model";
export {
  LearningRoadmap,
  ROADMAP_CATEGORIES,
  type ILearningRoadmap,
  type IRoadmapItem,
  type RoadmapCategory,
} from "./learning-roadmap.model";
export { ReadinessHistory, type IReadinessHistory } from "./readiness-history.model";
export { RoadmapProgress, type IRoadmapProgress } from "./roadmap-progress.model";
export {
  Challenge,
  CHALLENGE_CATEGORIES,
  CHALLENGE_CATEGORY_LABELS,
  CHALLENGE_CADENCES,
  type IChallenge,
  type ChallengeCategory,
  type ChallengeCadence,
} from "./challenge.model";
export {
  ChallengeSubmission,
  type IChallengeSubmission,
} from "./challenge-submission.model";
export {
  ChallengeEvaluation,
  type IChallengeEvaluation,
} from "./challenge-evaluation.model";
export {
  LeaderboardEntry,
  type ILeaderboardEntry,
  type LeaderboardScope,
} from "./leaderboard-entry.model";
export { Achievement, type IAchievement } from "./achievement.model";
export { UserAchievement, type IUserAchievement } from "./user-achievement.model";
export { UserStreak, type IUserStreak } from "./user-streak.model";
export { RankingHistory, type IRankingHistory } from "./ranking-history.model";

/**
 * Registry of platform MongoDB collection names for PREPORA.
 */
export const PLANNED_COLLECTIONS = {
  USERS: "users",
  SESSIONS: "sessions",
  LOGIN_ACTIVITIES: "login_activities",
  SECURITY_ALERTS: "security_alerts",
  EMAIL_VERIFICATION_TOKENS: "email_verification_tokens",
  PASSWORD_RESET_TOKENS: "password_reset_tokens",
  PASSWORD_HISTORIES: "password_histories",
  ROLES: "roles",
  PERMISSIONS: "permissions",
  ROLE_PERMISSIONS: "role_permissions",
  MENTOR_ASSIGNMENTS: "mentor_assignments",
  AUDIT_LOGS: "audit_logs",
  INTERVIEWS: "interviews",
  QUESTIONS: "questions",
  ANSWERS: "answers",
  INTERVIEW_REPORTS: "interview_reports",
  RESUMES: "resumes",
  PLACEMENT_ASSESSMENTS: "placement_assessments",
  ROADMAPS: "roadmaps",
  CHALLENGES: "challenges",
  SUBMISSIONS: "submissions",
  LEADERBOARDS: "leaderboards",
} as const;

export type PlannedCollectionName =
  (typeof PLANNED_COLLECTIONS)[keyof typeof PLANNED_COLLECTIONS];
