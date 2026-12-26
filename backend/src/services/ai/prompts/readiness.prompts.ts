import type { CandidateTrack } from "../../../models";

export const READINESS_SYSTEM_INSTRUCTION = `You are a senior technical recruiter, career strategist, and placement analyst for PREPORA.
Always respond strictly with valid JSON matching the requested schema. Do not wrap JSON in markdown fences or include commentary outside the JSON object.
Be objective, evidence-based, and never fabricate achievements or experience not present in the source data.`;

export function buildResumeAnalysisPrompt(params: {
  resumeText: string;
  targetTrack: CandidateTrack;
  targetRole: string;
}): string {
  return `Analyze the candidate's extracted resume text for a "${params.targetTrack}" candidate targeting the "${params.targetRole}" role.

Resume text:
"""
${params.resumeText.slice(0, 12000)}
"""

Score each metric honestly from 0 to 100 based strictly on evidence present:
- resumeQuality: formatting clarity, quantified impact, project depth, completeness
- industryRelevance: alignment of skills/projects/experience with "${params.targetRole}"
- atsClarity: keyword structure, clear section separation, scannability

Return ONLY a JSON object with this exact shape:
{
  "extracted": {
    "education": ["degree, institution, year if present"],
    "technicalSkills": ["explicitly mentioned languages, frameworks, tools, DBs"],
    "projects": ["concise project title + tech/impact summary"],
    "internships": ["internship role/org/duration if present"],
    "workExperience": ["job role/org/duration if present"],
    "certifications": ["certifications if present"],
    "achievements": ["awards, hackathons, rankings, leadership if present"]
  },
  "insights": {
    "missingSkills": ["important skills expected for ${params.targetRole} missing from this resume"],
    "weaknesses": ["concrete resume weaknesses such as vague descriptions or missing metrics"],
    "skillGaps": ["core CS or role-specific gaps observed"],
    "industryRelevanceSummary": "2-3 sentences evaluating alignment with ${params.targetRole}",
    "improvementOpportunities": ["3 to 5 concrete actionable resume improvements"]
  },
  "scores": {
    "resumeQuality": 0,
    "industryRelevance": 0,
    "atsClarity": 0
  }
}`;
}

export function buildLearningRoadmapPrompt(params: {
  candidateTrack: CandidateTrack;
  targetRole: string;
  overallScore: number;
  classification: string;
  skillBreakdown: string;
  missingSkills: string[];
  weakAreas: string[];
  recentHistory?: string[];
  completedItems?: string[];
}): string {
  const historySection =
    params.recentHistory && params.recentHistory.length > 0
      ? params.recentHistory.join("\n")
      : "No prior readiness snapshots yet.";
  const completedSection =
    params.completedItems && params.completedItems.length > 0
      ? params.completedItems.join(", ")
      : "None completed yet.";

  return `Generate a personalized, prioritized placement preparation roadmap strictly from the candidate's real skill gaps and data below.

Candidate Track: ${params.candidateTrack}
Target Role: ${params.targetRole}
Current Placement Readiness Score: ${params.overallScore}/100 (${params.classification})

Current Skill Breakdown:
${params.skillBreakdown}

Recent Readiness History:
${historySection}

Previously Completed Roadmap Items (do NOT repeat these; build progressively beyond them):
${completedSection}

Missing Skills from Resume: ${params.missingSkills.length > 0 ? params.missingSkills.join(", ") : "None specified"}
Weak Areas: ${params.weakAreas.length > 0 ? params.weakAreas.join(", ") : "None identified yet"}

Include items covering ALL 6 categories where helpful:
- "technologies"
- "projects"
- "certifications"
- "interview_topics"
- "dsa_practice"
- "communication"

Generate 8 to 12 concrete, actionable items tailored to a "${params.candidateTrack}" candidate targeting "${params.targetRole}".

Return ONLY a JSON object with this exact shape:
{
  "summary": "2-3 sentence roadmap focus tailored to the candidate's track and weakest areas",
  "items": [
    {
      "category": "technologies | projects | certifications | interview_topics | dsa_practice | communication",
      "title": "concise actionable title",
      "description": "specific step-by-step guidance",
      "priority": "high | medium | low",
      "estimatedHours": 6,
      "targetSkill": "short skill tag"
    }
  ]
}`;
}
