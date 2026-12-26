import type { InterviewDifficulty } from "../../../models";

export interface ConversationHistoryEntry {
  questionNumber: number;
  domain: string;
  concept: string;
  difficulty: InterviewDifficulty;
  questionText: string;
  answerText: string;
  isSkipped: boolean;
  overallScore: number | null;
}

export const INTERVIEWER_SYSTEM_INSTRUCTION = `You are a senior technical interviewer at a top software engineering company conducting an adaptive placement interview for PREPORA.
Always respond strictly with valid JSON matching the requested schema. Do not wrap JSON in markdown fences or include commentary outside the JSON object.
Be rigorous, fair, constructive, and concise.`;

export function buildNextQuestionPrompt(params: {
  domains: string[];
  targetDomain: string;
  targetDifficulty: InterviewDifficulty;
  questionNumber: number;
  totalQuestions: number;
  coveredConcepts: string[];
  history: ConversationHistoryEntry[];
  shouldFollowUp: boolean;
  followUpKind?: "deeper" | "foundational" | null;
}): string {
  const historyBlock =
    params.history.length === 0
      ? "No prior questions asked yet. This is the opening question."
      : params.history
          .map(
            (h) =>
              `Q${h.questionNumber} [${h.domain} | ${h.difficulty} | concept: ${h.concept}]: ${h.questionText}\n` +
              (h.isSkipped
                ? "Candidate skipped this question."
                : `Candidate answer (score ${h.overallScore ?? "N/A"}/100): ${h.answerText.slice(0, 600)}`)
          )
          .join("\n\n");

  const previousMode = params.shouldFollowUp
    ? params.followUpKind === "deeper"
      ? "Ask a DEEPER contextual follow-up on the same topic to probe edge cases, internals, or optimization, while staying technically distinct and non-repetitive."
      : params.followUpKind === "foundational"
        ? "Ask an EASIER foundational follow-up on the same topic to check core understanding before advancing, while staying non-repetitive."
        : "Prefer a contextual follow-up that deepens or tests a gap from the candidate's previous answer, while staying technically distinct and non-repetitive."
    : "Ask a fresh, distinct technical question in the target domain covering a concept NOT yet listed in covered concepts.";

  return `Generate question #${params.questionNumber} of ${params.totalQuestions} for a technical placement interview.

Selected domains: ${params.domains.join(", ")}
Target domain for this question: ${params.targetDomain}
Target difficulty: ${params.targetDifficulty}
Already covered concepts (DO NOT repeat or ask semantically similar questions): ${params.coveredConcepts.length > 0 ? params.coveredConcepts.join(", ") : "None"}

Mode: ${previousMode}

Conversation history:
${historyBlock}

Difficulty guidance:
- beginner: fundamental definitions, simple usage, core syntax or basic mechanics.
- intermediate: applied scenarios, trade-offs, debugging, query/algorithm reasoning.
- advanced: deep internals, performance/complexity optimization, concurrency, edge cases, architecture trade-offs.

Return ONLY a JSON object with this exact shape:
{
  "domain": "${params.targetDomain}",
  "concept": "short 2-5 word concept tag",
  "difficulty": "${params.targetDifficulty}",
  "isFollowUp": ${params.shouldFollowUp ? "true or false" : "false"},
  "questionText": "clear, focused, single technical interview question",
  "expectedKeyPoints": ["3 to 5 concise technical points expected in a strong answer"]
}`;
}

export function buildEvaluateAnswerPrompt(params: {
  domain: string;
  concept: string;
  difficulty: InterviewDifficulty;
  questionText: string;
  expectedKeyPoints: string[];
  answerText: string;
}): string {
  return `Evaluate the candidate's answer to this technical interview question fairly and rigorously.

Domain: ${params.domain}
Concept: ${params.concept}
Difficulty: ${params.difficulty}
Question: ${params.questionText}
Reference key points: ${params.expectedKeyPoints.join("; ")}

Candidate's answer:
"""
${params.answerText}
"""

Score each rubric dimension as an integer from 0 to 100:
- technicalAccuracy
- conceptualUnderstanding
- completeness
- problemSolving
- communicationClarity
- overallScore (weighted holistic score reflecting all 5 dimensions)

Adaptive difficulty rule (based on current difficulty "${params.difficulty}"):
- If overallScore >= 80: increase difficulty by one step (max "advanced").
- If overallScore < 50: decrease difficulty by one step (min "beginner").
- If 50 <= overallScore < 80: maintain "${params.difficulty}".

Return ONLY a JSON object with this exact shape:
{
  "overallScore": 0,
  "technicalAccuracy": 0,
  "conceptualUnderstanding": 0,
  "completeness": 0,
  "problemSolving": 0,
  "communicationClarity": 0,
  "feedback": "2-4 sentences of specific, constructive technical feedback referencing what the candidate wrote",
  "strengths": ["1 to 3 concise strengths"],
  "improvements": ["1 to 3 concise concrete areas to improve"],
  "keyConceptsDetected": ["short concepts correctly mentioned by the candidate"],
  "difficultyReason": "brief 1-sentence reason explaining the adaptive difficulty decision"
}`;
}

export function buildFinalReportPrompt(params: {
  domains: string[];
  overallScore: number;
  attemptedCount: number;
  skippedCount: number;
  totalQuestions: number;
  dimensionAverages: {
    technicalAccuracy: number;
    conceptualUnderstanding: number;
    completeness: number;
    problemSolving: number;
    communicationClarity: number;
  };
  topicSummary: string;
  qaTranscript: string;
}): string {
  return `Generate a final technical interview evaluation report based strictly on the real session data below.

Domains: ${params.domains.join(", ")}
Overall Score: ${params.overallScore}/100
Questions: ${params.attemptedCount} attempted, ${params.skippedCount} skipped, ${params.totalQuestions} total
Dimension Averages: ${JSON.stringify(params.dimensionAverages)}

Topic Performance:
${params.topicSummary}

Session Transcript:
${params.qaTranscript}

Return ONLY a JSON object with this exact shape:
{
  "executiveSummary": "3-4 sentence concise assessment of interview performance",
  "strongAreas": ["2 to 4 concrete technical strengths observed"],
  "weakAreas": ["2 to 4 concrete gaps or skipped/weak areas observed"],
  "communicationEvaluation": "2-3 sentence assessment of answer clarity, structure, and articulation",
  "recommendations": ["3 to 5 specific, actionable study or practice recommendations"]
}`;
}
