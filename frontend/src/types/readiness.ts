export type CandidateTrack = "fresher" | "internship" | "experienced";

export type SkillCategory =
  | "programming_languages"
  | "dsa"
  | "dbms"
  | "web_development"
  | "core_cs"
  | "problem_solving"
  | "communication"
  | "domain_specific";

export type RoadmapCategory =
  | "technologies"
  | "projects"
  | "certifications"
  | "interview_topics"
  | "dsa_practice"
  | "communication";

export interface ReadinessWeights {
  resumeQuality: number;
  technicalKnowledge: number;
  interviewPerformance: number;
  problemSolving: number;
  communication: number;
  industryRelevance: number;
}

export interface ClassificationThresholds {
  placementReadyMin: number;
  needsImprovementMin: number;
  highPotentialMinScore: number;
  highPotentialMinGrowth: number;
}

export interface ResumeAnalysisData {
  _id: string;
  originalFileName: string;
  fileSizeBytes: number;
  pageCount: number;
  targetTrack: CandidateTrack;
  targetRole: string;
  extracted: {
    education: string[];
    technicalSkills: string[];
    projects: string[];
    internships: string[];
    workExperience: string[];
    certifications: string[];
    achievements: string[];
  };
  insights: {
    missingSkills: string[];
    weaknesses: string[];
    skillGaps: string[];
    industryRelevanceSummary: string;
    improvementOpportunities: string[];
  };
  scores: {
    resumeQuality: number;
    industryRelevance: number;
    atsClarity: number;
  };
  createdAt: string;
}

export interface SkillScoreEntry {
  category: SkillCategory;
  label: string;
  score: number;
  evidenceCount: number;
  source: "interview" | "simulation" | "resume" | "self_check" | "combined";
}

export interface SkillAssessmentData {
  _id: string;
  skills: SkillScoreEntry[];
  overallTechnicalScore: number;
  evidenceSummary: {
    interviewReportsUsed: number;
    companyReportsUsed: number;
    hasResumeData: boolean;
    hasSelfRatings: boolean;
  };
  assessedAt: string;
}

export interface PlacementReadinessData {
  _id: string;
  overallScore: number;
  classification:
    | "Placement Ready"
    | "High Potential Candidate"
    | "Needs Improvement"
    | "Requires Strong Preparation";
  isHighPotential: boolean;
  classificationReason: string;
  criteriaScores: ReadinessWeights;
  weightsSnapshot: ReadinessWeights;
  methodologySummary: string;
  dataSources: {
    resumeId: string | null;
    interviewReportsCount: number;
    companyReportsCount: number;
    hasSkillAssessment: boolean;
  };
  strengths: string[];
  weaknesses: string[];
  recommendedNextSteps: string[];
  calculatedAt: string;
}

export interface RoadmapItem {
  itemId: string;
  category: RoadmapCategory;
  title: string;
  description: string;
  priority: "high" | "medium" | "low";
  estimatedHours: number;
  targetSkill: string;
}

export interface LearningRoadmapData {
  _id: string;
  candidateTrack: CandidateTrack;
  targetRole: string;
  summary: string;
  items: RoadmapItem[];
  isOutdated?: boolean;
  outdatedReason?: string | null;
  generatedAt: string;
}

export interface RoadmapProgressEntry {
  itemId: string;
  completed: boolean;
  notes: string;
  completedAt: string | null;
}

export interface ReadinessHistoryEntry {
  _id: string;
  overallScore: number;
  classification: string;
  isHighPotential: boolean;
  interviewAverageScore: number;
  completedRoadmapItems: number;
  trigger: string;
  recordedAt: string;
}

export interface ReadinessDashboardPayload {
  ai: { provider: "groq" | "google-gemini"; model: string; configured: boolean };
  config: { weights: ReadinessWeights; thresholds: ClassificationThresholds };
  resume: ResumeAnalysisData | null;
  assessment: SkillAssessmentData | null;
  readiness: PlacementReadinessData | null;
  roadmap: LearningRoadmapData | null;
  roadmapProgress: RoadmapProgressEntry[];
  history: ReadinessHistoryEntry[];
}
