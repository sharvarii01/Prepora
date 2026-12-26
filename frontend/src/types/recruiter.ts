import type {
  AnswerEvaluation,
  DifficultyStep,
  DimensionAverages,
  InterviewAnswerItem,
  InterviewDifficulty,
  InterviewQuestionItem,
  InterviewStatus,
} from "@/types/interview";

export type CompanyCategory = "product" | "service" | "startup";
export type ExperienceLevel = "fresher" | "junior" | "mid" | "senior";
export type InterviewRoundType =
  | "technical"
  | "dsa_coding"
  | "system_design"
  | "project_discussion"
  | "hr"
  | "managerial";

export interface CompanyProfileItem {
  id: string;
  slug: string;
  name: string;
  shortCode: string;
  brandAccent: string;
  category: CompanyCategory;
  tagline: string;
  description: string;
  styleGuide: {
    interviewerTone: string;
    emphasisAreas: string[];
    evaluationFocus: string[];
    typicalPatterns: string[];
    difficultyBias: InterviewDifficulty;
  };
  defaultRounds: InterviewRoundType[];
  supportedRoles: string[];
  performanceStandards: {
    strongThreshold: number;
    passingThreshold: number;
    rubricNote: string;
  };
  isConfigurable: boolean;
}

export interface RoundDefinition {
  type: InterviewRoundType;
  label: string;
}

export interface RecruiterCatalog {
  companies: CompanyProfileItem[];
  supportedRoles: string[];
  experienceLevels: ExperienceLevel[];
  rounds: RoundDefinition[];
  ai: {
    provider: "groq" | "google-gemini";
    model: string;
    configured: boolean;
  };
  disclaimer: string;
}

export interface SessionRoundProgress {
  roundType: InterviewRoundType;
  label: string;
  questionCount: number;
  attemptedCount: number;
  skippedCount: number;
  status: "pending" | "in_progress" | "completed";
}

export interface CompanySessionSummary {
  id: string;
  interviewId: string;
  configurationId: string;
  companySlug: string;
  companyName: string;
  companyCategory: CompanyCategory;
  targetRole: string;
  experienceLevel: ExperienceLevel;
  initialDifficulty: InterviewDifficulty;
  currentDifficulty: InterviewDifficulty;
  durationMinutes: number;
  totalQuestions: number;
  questionsPerRound: number;
  rounds: SessionRoundProgress[];
  currentRoundIndex: number;
  attemptNumber: number;
  status: InterviewStatus;
  overallScore: number | null;
  startedAt: string;
  endsAt: string;
  completedAt: string | null;
  createdAt: string;
}

export interface CompanyQuestionItem extends InterviewQuestionItem {
  roundType: InterviewRoundType | null;
}

export interface CompanyTimelineEntry {
  question: CompanyQuestionItem;
  answer: InterviewAnswerItem | null;
}

export interface RoundPerformanceItem {
  roundType: InterviewRoundType;
  label: string;
  averageScore: number;
  questionsCount: number;
  attemptedCount: number;
  skippedCount: number;
}

export interface CompanyReportData {
  id: string;
  sessionId: string;
  companySlug: string;
  companyName: string;
  targetRole: string;
  experienceLevel: string;
  overallScore: number;
  passingThreshold: number;
  strongThreshold: number;
  totalQuestions: number;
  attemptedCount: number;
  skippedCount: number;
  durationUsedSeconds: number;
  roundPerformance: RoundPerformanceItem[];
  dimensionAverages: DimensionAverages;
  difficultyProgression: DifficultyStep[];
  technicalStrengths: string[];
  weaknesses: string[];
  expectedPerformanceStandards: string;
  recommendations: string[];
  suggestedTopics: string[];
  executiveSummary: string;
  communicationEvaluation: string;
  simulationDisclaimer: string;
  generatedAt: string;
}

export interface CompanySessionDetail {
  session: CompanySessionSummary;
  company: CompanyProfileItem | null;
  difficultyProgression: DifficultyStep[];
  currentQuestion: CompanyQuestionItem | null;
  timeline: CompanyTimelineEntry[];
  report: CompanyReportData | null;
}

export interface CompanySessionsListResponse {
  sessions: CompanySessionSummary[];
  stats: {
    totalAttempts: number;
    completedCount: number;
    averageScore: number;
    companiesPracticed: number;
  };
}

export type CompanyEvaluation = AnswerEvaluation;
