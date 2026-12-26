export type InterviewDifficulty = "beginner" | "intermediate" | "advanced";
export type InterviewStatus = "in_progress" | "completed" | "abandoned";

export interface DifficultyStep {
  questionNumber: number;
  difficulty: InterviewDifficulty;
  score: number | null;
  reason: string;
}

export interface InterviewEngineStatus {
  provider: "groq" | "google-gemini";
  model: string;
  configured: boolean;
  supportedDomains: string[];
  difficultyLevels: InterviewDifficulty[];
}

export interface InterviewSummary {
  id: string;
  title: string;
  domains: string[];
  initialDifficulty: InterviewDifficulty;
  currentDifficulty: InterviewDifficulty;
  durationMinutes: number;
  totalQuestions: number;
  status: InterviewStatus;
  currentQuestionNumber: number;
  attemptedCount: number;
  skippedCount: number;
  coveredConcepts: string[];
  difficultyProgression: DifficultyStep[];
  startedAt: string;
  endsAt: string;
  completedAt: string | null;
  createdAt: string;
  overallScore?: number | null;
}

export interface InterviewQuestionItem {
  id: string;
  questionNumber: number;
  domain: string;
  concept: string;
  difficulty: InterviewDifficulty;
  questionText: string;
  isFollowUp: boolean;
  status: "pending" | "answered" | "skipped";
  askedAt: string;
  answeredAt: string | null;
}

export interface AnswerEvaluation {
  overallScore: number;
  technicalAccuracy: number;
  conceptualUnderstanding: number;
  completeness: number;
  problemSolving: number;
  communicationClarity: number;
  feedback: string;
  strengths: string[];
  improvements: string[];
  recommendedNextDifficulty: InterviewDifficulty;
  difficultyReason: string;
  keyConceptsDetected: string[];
}

export interface InterviewAnswerItem {
  id: string;
  questionId: string;
  answerText: string;
  isSkipped: boolean;
  timeTakenSeconds: number;
  evaluation: AnswerEvaluation | null;
  createdAt: string;
}

export interface InterviewTimelineEntry {
  question: InterviewQuestionItem;
  answer: InterviewAnswerItem | null;
}

export interface TopicPerformance {
  domain: string;
  averageScore: number;
  questionsCount: number;
  attemptedCount: number;
  skippedCount: number;
}

export interface DimensionAverages {
  technicalAccuracy: number;
  conceptualUnderstanding: number;
  completeness: number;
  problemSolving: number;
  communicationClarity: number;
}

export interface InterviewReportData {
  id: string;
  overallScore: number;
  totalQuestions: number;
  attemptedCount: number;
  skippedCount: number;
  durationUsedSeconds: number;
  dimensionAverages: DimensionAverages;
  topicPerformance: TopicPerformance[];
  difficultyProgression: DifficultyStep[];
  strongAreas: string[];
  weakAreas: string[];
  communicationEvaluation: string;
  executiveSummary: string;
  recommendations: string[];
  generatedAt: string;
}

export interface InterviewDetailPayload {
  interview: InterviewSummary;
  currentQuestion: InterviewQuestionItem | null;
  timeline: InterviewTimelineEntry[];
  report: InterviewReportData | null;
}
