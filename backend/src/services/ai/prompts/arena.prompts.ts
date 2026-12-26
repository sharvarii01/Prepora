import {
  CHALLENGE_CATEGORY_LABELS,
  type ChallengeCadence,
  type ChallengeCategory,
  type InterviewDifficulty,
} from "../../../models";

export const ARENA_SYSTEM_INSTRUCTION = `You are a senior technical interviewer and placement challenge designer for PREPORA's Peer Challenge Arena.
Always respond strictly with valid JSON matching the requested schema. Do not wrap JSON in markdown fences or include commentary outside JSON.`;

export function buildGenerateChallengePrompt(params: {
  category: ChallengeCategory;
  cadence: ChallengeCadence;
  difficulty: InterviewDifficulty;
  recentTitles: string[];
}): string {
  const label = CHALLENGE_CATEGORY_LABELS[params.category];
  const avoid = params.recentTitles.length > 0 ? params.recentTitles.join("; ") : "None";

  return `Create a fresh, engaging ${params.cadence} interview challenge in the "${label}" category at "${params.difficulty}" difficulty.

Scope by category:
- HR: behavioral/situational workplace scenario (STAR-friendly).
- Technical: core CS, programming, DBMS, OS, networking, or architecture question.
- Aptitude: logical reasoning, quantitative word problem, or analytical puzzle requiring explained steps.
- Domain-Specific: applied real-world engineering scenario (backend, frontend, cloud, or data).
- DSA: algorithmic problem asking for approach, data structure choice, edge cases, and Big-O complexity.
- Communication Skills: explaining a technical concept clearly to a non-technical stakeholder or structuring a concise pitch.

Do NOT repeat any of these recent titles: ${avoid}

Return ONLY a JSON object with this exact shape:
{
  "title": "catchy 3-7 word title",
  "description": "1-2 sentence overview summarizing the challenge goal",
  "promptText": "complete, clear challenge prompt that candidates can answer in text",
  "expectedKeyPoints": ["3 to 5 concise grading points"]
}`;
}

export function buildEvaluateChallengePrompt(params: {
  category: ChallengeCategory;
  difficulty: InterviewDifficulty;
  title: string;
  promptText: string;
  expectedKeyPoints: string[];
  responseText: string;
}): string {
  const label = CHALLENGE_CATEGORY_LABELS[params.category];

  return `Evaluate a student's submission to this Peer Challenge Arena prompt fairly and rigorously.

Category: ${label} | Difficulty: ${params.difficulty}
Challenge: ${params.title}
Prompt: ${params.promptText}
Expected key points: ${params.expectedKeyPoints.join("; ")}

Candidate Submission:
"""
${params.responseText}
"""

Score each rubric criterion as an integer from 0 to 100:
- correctness
- technicalUnderstanding
- problemSolving
- responseQuality
- communication
- overallScore

Return ONLY a JSON object with this exact shape:
{
  "correctness": 0,
  "technicalUnderstanding": 0,
  "problemSolving": 0,
  "responseQuality": 0,
  "communication": 0,
  "overallScore": 0,
  "feedback": "2-4 sentences of specific constructive feedback",
  "strengths": ["1 to 3 concise strengths"],
  "improvements": ["1 to 3 concrete improvements"]
}`;
}
