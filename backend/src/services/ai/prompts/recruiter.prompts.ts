import {
  ROUND_LABELS,
  type ExperienceLevel,
  type ICompanyProfile,
  type InterviewRoundType,
} from "../../../models";
import type { InterviewDifficulty } from "../../../models";
import type { ConversationHistoryEntry } from "./interview.prompts";

export function buildCompanyQuestionPrompt(params: {
  company: ICompanyProfile;
  targetRole: string;
  experienceLevel: ExperienceLevel;
  roundType: InterviewRoundType;
  targetDifficulty: InterviewDifficulty;
  questionNumber: number;
  totalQuestions: number;
  coveredConcepts: string[];
  history: ConversationHistoryEntry[];
  shouldFollowUp: boolean;
  followUpKind?: "deeper" | "foundational" | null;
}): string {
  const roundLabel = ROUND_LABELS[params.roundType];
  const historyBlock =
    params.history.length === 0
      ? "No prior questions asked yet. This is the opening simulation question."
      : params.history
          .slice(-6)
          .map(
            (h) =>
              `Q${h.questionNumber} [${h.domain} | ${h.difficulty} | ${h.concept}]: ${h.questionText}\n` +
              (h.isSkipped
                ? "Candidate skipped."
                : `Answer (score ${h.overallScore ?? "N/A"}/100): ${h.answerText.slice(0, 500)}`)
          )
          .join("\n\n");

  const roundGuidance: Record<InterviewRoundType, string> = {
    technical: `Ask a focused role-specific technical question for a ${params.targetRole} covering core fundamentals, practical usage, or debugging.`,
    dsa_coding: `Ask a data structures, algorithms, or coding-approach question tailored to ${params.targetRole} (${params.company.category} style). Ask them to explain approach, edge cases, and complexity.`,
    system_design: `Ask a scoped system design or architecture question relevant to ${params.targetRole} and ${params.experienceLevel} level (components, data flow, bottlenecks, trade-offs).`,
    project_discussion: `Ask a probing question about architecture decisions, technical challenges, testing, or measurable impact in a realistic project built by a ${params.targetRole}.`,
    hr: `Ask a realistic HR / culture-alignment / adaptability / career-motivation question suited to the ${params.company.name} simulation style.`,
    managerial: `Ask a behavioral or engineering-leadership scenario question (ownership, prioritization, conflict resolution, trade-offs, incident handling) appropriate for a ${params.experienceLevel} ${params.targetRole}.`,
  };

  return `You are simulating a ${params.company.name}-style ${roundLabel} (configurable practice simulation, NOT confidential company content).

Simulation profile:
- Company style: ${params.company.name} (${params.company.category}-based)
- Interviewer tone: ${params.company.styleGuide.interviewerTone}
- Emphasis areas: ${params.company.styleGuide.emphasisAreas.join(", ")}
- Typical patterns: ${params.company.styleGuide.typicalPatterns.join(", ")}

Candidate context:
- Target role: ${params.targetRole}
- Experience level: ${params.experienceLevel}
- Current round: ${roundLabel}
- Target difficulty: ${params.targetDifficulty}
- Question ${params.questionNumber} of ${params.totalQuestions}

Round directive: ${roundGuidance[params.roundType]}
${
  params.shouldFollowUp
    ? params.followUpKind === "deeper"
      ? "Ask a DEEPER contextual follow-up on the same topic probing edge cases, trade-offs, or internals while avoiding repetition."
      : params.followUpKind === "foundational"
        ? "Ask an EASIER foundational follow-up on the same topic to verify core fundamentals while avoiding repetition."
        : "Prefer a sharp contextual follow-up building on the candidate's previous response while avoiding repetition."
    : "Ask a fresh, distinct question covering a concept not yet listed below."
}

Already covered concepts (DO NOT repeat or ask semantically similar questions): ${params.coveredConcepts.length > 0 ? params.coveredConcepts.join(", ") : "None"}

Recent conversation history:
${historyBlock}

Return ONLY a JSON object with this exact shape:
{
  "domain": "${roundLabel}",
  "concept": "short 2-5 word concept tag",
  "difficulty": "${params.targetDifficulty}",
  "isFollowUp": ${params.shouldFollowUp ? "true or false" : "false"},
  "questionText": "single realistic, focused interview question in this company's tone",
  "expectedKeyPoints": ["3 to 5 concise evaluation points expected in a strong answer"]
}`;
}

export function buildCompanyEvaluationPrompt(params: {
  company: ICompanyProfile;
  targetRole: string;
  experienceLevel: ExperienceLevel;
  roundType: InterviewRoundType;
  difficulty: InterviewDifficulty;
  questionText: string;
  expectedKeyPoints: string[];
  answerText: string;
}): string {
  const roundLabel = ROUND_LABELS[params.roundType];

  return `Evaluate the candidate's answer inside a simulated ${params.company.name}-style ${roundLabel} for a ${params.experienceLevel} ${params.targetRole}.

Simulation evaluation criteria:
- Style focus: ${params.company.styleGuide.evaluationFocus.join("; ")}
- Difficulty: ${params.difficulty}
- Passing benchmark: ${params.company.performanceStandards.passingThreshold}/100
- Strong benchmark: ${params.company.performanceStandards.strongThreshold}/100

Question: ${params.questionText}
Reference key points: ${params.expectedKeyPoints.join("; ")}

Candidate's answer:
"""
${params.answerText}
"""

Score each rubric dimension as an integer 0 to 100:
- technicalAccuracy (for HR/managerial rounds, score scenario realism & role relevance)
- conceptualUnderstanding
- completeness
- problemSolving
- communicationClarity
- overallScore

Adaptive difficulty rule (current "${params.difficulty}"):
- >= 80: step up one level (max "advanced")
- < 50: step down one level (min "beginner")
- 50-79: maintain "${params.difficulty}"

Return ONLY a JSON object with this exact shape:
{
  "overallScore": 0,
  "technicalAccuracy": 0,
  "conceptualUnderstanding": 0,
  "completeness": 0,
  "problemSolving": 0,
  "communicationClarity": 0,
  "feedback": "2-4 sentences of specific constructive feedback framed around ${params.company.name}-style simulation expectations",
  "strengths": ["1 to 3 concise strengths"],
  "improvements": ["1 to 3 concrete improvements"],
  "keyConceptsDetected": ["concepts or STAR elements identified"],
  "difficultyReason": "brief 1-sentence adaptive difficulty reason"
}`;
}

export function buildCompanyReportPrompt(params: {
  company: ICompanyProfile;
  targetRole: string;
  experienceLevel: ExperienceLevel;
  overallScore: number;
  attemptedCount: number;
  skippedCount: number;
  totalQuestions: number;
  roundSummary: string;
  dimensionAverages: Record<string, number>;
  qaTranscript: string;
}): string {
  return `Generate a company-specific SIMULATION evaluation report (NOT an actual company hiring decision).

Profile: ${params.company.name} (${params.company.category}-based configurable profile)
Role: ${params.targetRole} | Experience: ${params.experienceLevel}
Overall Score: ${params.overallScore}/100 (simulation passing benchmark: ${params.company.performanceStandards.passingThreshold}, strong: ${params.company.performanceStandards.strongThreshold})
Questions: ${params.attemptedCount} attempted, ${params.skippedCount} skipped, ${params.totalQuestions} total
Rubric Averages: ${JSON.stringify(params.dimensionAverages)}

Round-wise Performance:
${params.roundSummary}

Transcript:
${params.qaTranscript}

Return ONLY a JSON object with this exact shape:
{
  "executiveSummary": "3-4 sentence assessment framed strictly as simulation feedback",
  "technicalStrengths": ["2 to 4 concrete strengths shown"],
  "weaknesses": ["2 to 4 concrete gaps or skipped/weak areas"],
  "expectedPerformanceStandards": "2-3 sentences explaining the configurable benchmark expectations for this simulation style and how the candidate compared",
  "communicationEvaluation": "2-3 sentences on clarity, structure, and articulation",
  "recommendations": ["3 to 5 actionable next steps"],
  "suggestedTopics": ["4 to 6 short focused preparation topics"]
}`;
}
