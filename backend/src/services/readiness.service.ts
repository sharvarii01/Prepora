import crypto from "node:crypto";
import pdfParse from "pdf-parse";
import {
  CompanyInterviewReport,
  DEFAULT_CLASSIFICATION_THRESHOLDS,
  DEFAULT_READINESS_WEIGHTS,
  InterviewReport,
  LearningRoadmap,
  PlacementReadiness,
  ReadinessConfig,
  ReadinessHistory,
  ResumeAnalysis,
  RoadmapProgress,
  SKILL_CATEGORIES,
  SKILL_CATEGORY_LABELS,
  SkillAssessment,
  type CandidateTrack,
  type IClassificationThresholds,
  type IReadinessCriteriaScores,
  type IReadinessWeights,
  type ISkillScoreEntry,
  type SkillCategory,
} from "../models";
import { ApiError } from "../utils/ApiError";
import { aiService } from "./ai";
import { analyzeResumeWithAI, generateRoadmapWithAI } from "./readiness-ai.service";
import {
  calculateWeightedReadiness,
  clampScore,
  classifyCandidate,
} from "./readiness-calculator";

function avg(nums: number[]): number {
  if (nums.length === 0) return 0;
  return Math.round(nums.reduce((s, n) => s + n, 0) / nums.length);
}

function mapDomainToSkillCategory(domain: string): SkillCategory {
  const lower = domain.toLowerCase();
  if (lower.includes("dsa") || lower.includes("algorithm") || lower.includes("data structure")) {
    return "dsa";
  }
  if (lower.includes("sql") || lower.includes("dbms") || lower.includes("database")) {
    return "dbms";
  }
  if (lower.includes("react") || lower.includes("javascript") || lower.includes("frontend") || lower.includes("web")) {
    return "web_development";
  }
  if (lower.includes("operating") || lower.includes("network") || lower.includes("system design")) {
    return "core_cs";
  }
  if (lower.includes("java") || lower.includes("python") || lower.includes("c++")) {
    return "programming_languages";
  }
  if (lower.includes("hr") || lower.includes("managerial") || lower.includes("communication")) {
    return "communication";
  }
  return "domain_specific";
}

export async function getOrCreateReadinessConfig() {
  const existing = await ReadinessConfig.findOne({ key: "default" });
  if (existing) return existing;

  return ReadinessConfig.create({
    key: "default",
    weights: { ...DEFAULT_READINESS_WEIGHTS },
    thresholds: { ...DEFAULT_CLASSIFICATION_THRESHOLDS },
    updatedBy: null,
  });
}

export async function updateReadinessConfig(params: {
  actorId: string;
  weights: IReadinessWeights;
  thresholds: IClassificationThresholds;
}) {
  const updated = await ReadinessConfig.findOneAndUpdate(
    { key: "default" },
    {
      $set: {
        weights: params.weights,
        thresholds: params.thresholds,
        updatedBy: params.actorId,
      },
    },
    { upsert: true, new: true }
  );

  return {
    weights: updated.weights,
    thresholds: updated.thresholds,
    updatedAt: updated.updatedAt.toISOString(),
  };
}

/**
 * Extracts text securely from an in-memory PDF buffer after verifying magic bytes.
 */
export async function extractPdfText(buffer: Buffer): Promise<{ text: string; pageCount: number }> {
  if (!buffer || buffer.length < 5) {
    throw ApiError.badRequest("Uploaded PDF file is empty or corrupted.", undefined, "INVALID_PDF");
  }
  const magic = buffer.subarray(0, 5).toString("ascii");
  if (!magic.startsWith("%PDF-")) {
    throw ApiError.badRequest("Only valid PDF files are accepted.", undefined, "INVALID_PDF_FORMAT");
  }

  try {
    const parsed = await pdfParse(buffer);
    const cleaned = (parsed.text ?? "").split("\0").join("").trim();
    if (cleaned.length < 40) {
      throw ApiError.badRequest(
        "Could not extract readable text from this PDF. Ensure it is a text-based PDF rather than a scanned image.",
        undefined,
        "PDF_NO_TEXT"
      );
    }
    return { text: cleaned, pageCount: Math.max(1, parsed.numpages ?? 1) };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw ApiError.badRequest(
      "Failed to parse the uploaded PDF file. Please verify it is not encrypted or corrupted.",
      undefined,
      "PDF_PARSE_ERROR"
    );
  }
}

export async function uploadAndAnalyzeResume(params: {
  userId: string;
  fileBuffer: Buffer;
  originalFileName: string;
  fileSizeBytes: number;
  targetTrack: CandidateTrack;
  targetRole: string;
}) {
  const { text, pageCount } = await extractPdfText(params.fileBuffer);

  // Run AI analysis BEFORE persisting so AI failures leave clean DB state
  const aiResult = await analyzeResumeWithAI({
    resumeText: text,
    targetTrack: params.targetTrack,
    targetRole: params.targetRole,
  });

  await ResumeAnalysis.updateMany({ userId: params.userId, isLatest: true }, { $set: { isLatest: false } });

  const resumeDoc = await ResumeAnalysis.create({
    userId: params.userId,
    originalFileName: params.originalFileName.slice(0, 200),
    fileSizeBytes: params.fileSizeBytes,
    pageCount,
    extractedTextHash: crypto.createHash("sha256").update(text).digest("hex"),
    textExcerpt: text.slice(0, 1200),
    targetTrack: params.targetTrack,
    targetRole: params.targetRole,
    extracted: aiResult.extracted,
    insights: aiResult.insights,
    scores: aiResult.scores,
    isLatest: true,
  });

  const readiness = await recalculatePlacementReadiness(params.userId, "resume_uploaded");
  return { resume: resumeDoc, readiness };
}

export async function computeSkillAssessment(
  userId: string,
  selfRatings?: Array<{ category: SkillCategory; score: number }>
) {
  const [interviewReports, companyReports, latestResume, previousAssessment] = await Promise.all([
    InterviewReport.find({ userId }).sort({ generatedAt: -1 }),
    CompanyInterviewReport.find({ userId }).sort({ generatedAt: -1 }),
    ResumeAnalysis.findOne({ userId, isLatest: true }),
    SkillAssessment.findOne({ userId }).sort({ assessedAt: -1 }),
  ]);

  const buckets = new Map<
    SkillCategory,
    { scores: number[]; sources: Set<"interview" | "simulation" | "resume" | "self_check"> }
  >();

  for (const cat of SKILL_CATEGORIES) {
    buckets.set(cat, { scores: [], sources: new Set() });
  }

  // Pull real topic-wise performance from Task 1 Interview Reports
  for (const r of interviewReports) {
    for (const topic of r.topicPerformance) {
      if (topic.attemptedCount === 0) continue;
      const cat = mapDomainToSkillCategory(topic.domain);
      const b = buckets.get(cat)!;
      b.scores.push(topic.averageScore);
      b.sources.add("interview");
    }
    buckets.get("problem_solving")!.scores.push(r.dimensionAverages.problemSolving);
    buckets.get("problem_solving")!.sources.add("interview");
    buckets.get("communication")!.scores.push(r.dimensionAverages.communicationClarity);
    buckets.get("communication")!.sources.add("interview");
  }

  // Pull real round-wise performance from Task 3 Company Simulation Reports
  for (const r of companyReports) {
    for (const round of r.roundPerformance) {
      if (round.attemptedCount === 0) continue;
      const cat = mapDomainToSkillCategory(round.label);
      const b = buckets.get(cat)!;
      b.scores.push(round.averageScore);
      b.sources.add("simulation");
    }
    buckets.get("problem_solving")!.scores.push(r.dimensionAverages.problemSolving);
    buckets.get("problem_solving")!.sources.add("simulation");
    buckets.get("communication")!.scores.push(r.dimensionAverages.communicationClarity);
    buckets.get("communication")!.sources.add("simulation");
  }

  // Factor resume skill presence gently when skills are explicitly found
  if (latestResume) {
    const skillText = latestResume.extracted.technicalSkills.join(" ").toLowerCase();
    const bumpIfMentioned = (cat: SkillCategory, keywords: string[]) => {
      if (keywords.some((kw) => skillText.includes(kw))) {
        const b = buckets.get(cat)!;
        b.scores.push(clampScore(latestResume.scores.industryRelevance * 0.85));
        b.sources.add("resume");
      }
    };
    bumpIfMentioned("programming_languages", ["java", "python", "c++", "typescript", "javascript", "go"]);
    bumpIfMentioned("dsa", ["dsa", "algorithm", "data structure", "leetcode"]);
    bumpIfMentioned("dbms", ["sql", "mysql", "postgres", "mongodb", "dbms", "redis"]);
    bumpIfMentioned("web_development", ["react", "next", "node", "express", "html", "css", "rest"]);
    bumpIfMentioned("core_cs", ["operating system", "network", "oop", "docker", "linux", "system design"]);
  }

  // Apply candidate self-assessment ratings ONLY from explicit persisted selfRatings (never legacy skills[])
  const selfMap = new Map<SkillCategory, number>();
  if (previousAssessment && Array.isArray(previousAssessment.selfRatings)) {
    for (const sr of previousAssessment.selfRatings) {
      selfMap.set(sr.category, clampScore(sr.score));
    }
  }
  if (selfRatings && selfRatings.length > 0) {
    for (const sr of selfRatings) {
      selfMap.set(sr.category, clampScore(sr.score));
    }
  }

  const persistedSelfRatings = Array.from(selfMap.entries()).map(([category, score]) => ({
    category,
    score,
  }));

  const skills: ISkillScoreEntry[] = SKILL_CATEGORIES.map((category) => {
    const b = buckets.get(category)!;
    const hasEvidence = b.scores.length > 0;
    const hasSelf = selfMap.has(category);
    const selfScore = hasSelf ? selfMap.get(category)! : 0;

    let score = 0;
    let evidenceCount = b.scores.length;
    let source: ISkillScoreEntry["source"] = "self_check";

    if (hasEvidence && hasSelf) {
      // Blend each explicit user rating ONCE: 75% evidence average + 25% self rating
      const evidenceAvg = avg(b.scores);
      score = clampScore(Math.round(evidenceAvg * 0.75 + selfScore * 0.25));
      evidenceCount = b.scores.length + 1;
      source = "combined";
    } else if (hasEvidence) {
      score = clampScore(avg(b.scores));
      evidenceCount = b.scores.length;
      source = b.sources.size > 1 ? "combined" : Array.from(b.sources)[0];
    } else if (hasSelf) {
      score = clampScore(selfScore);
      evidenceCount = 1;
      source = "self_check";
    } else {
      // Unrated skill with no evidence: excluded from averages
      score = 0;
      evidenceCount = 0;
      source = "self_check";
    }

    return {
      category,
      label: SKILL_CATEGORY_LABELS[category],
      score,
      evidenceCount,
      source,
    };
  });

  const nonZeroSkills = skills.filter((s) => s.evidenceCount > 0);
  const overallTechnicalScore = avg(nonZeroSkills.map((s) => s.score));

  const assessment = await SkillAssessment.create({
    userId,
    skills,
    selfRatings: persistedSelfRatings,
    overallTechnicalScore,
    evidenceSummary: {
      interviewReportsUsed: interviewReports.length,
      companyReportsUsed: companyReports.length,
      hasResumeData: Boolean(latestResume),
      hasSelfRatings: persistedSelfRatings.length > 0,
    },
    assessedAt: new Date(),
  });

  return assessment;
}

export async function recalculatePlacementReadiness(
  userId: string,
  trigger:
    | "resume_uploaded"
    | "skill_assessment"
    | "manual_recalculate"
    | "roadmap_progress"
    | "weights_updated"
    | "interview_completed"
    | "simulation_completed" = "manual_recalculate",
  selfRatings?: Array<{ category: SkillCategory; score: number }>
) {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86_400_000);
  const [config, latestResume, interviewReports, companyReports, earliestWindowDoc, activeRoadmap] =
    await Promise.all([
      getOrCreateReadinessConfig(),
      ResumeAnalysis.findOne({ userId, isLatest: true }),
      InterviewReport.find({ userId }).sort({ generatedAt: -1 }),
      CompanyInterviewReport.find({ userId }).sort({ generatedAt: -1 }),
      ReadinessHistory.findOne({ userId, recordedAt: { $gte: thirtyDaysAgo } }).sort({ recordedAt: 1 }),
      LearningRoadmap.findOne({ userId, isActive: true }),
    ]);

  const latestAssessment = await computeSkillAssessment(userId, selfRatings);

  const allInterviewScores = [
    ...interviewReports.map((r) => r.overallScore),
    ...companyReports.map((r) => r.overallScore),
  ];
  const allProblemSolving = [
    ...interviewReports.map((r) => r.dimensionAverages.problemSolving),
    ...companyReports.map((r) => r.dimensionAverages.problemSolving),
  ];
  const allCommunication = [
    ...interviewReports.map((r) => r.dimensionAverages.communicationClarity),
    ...companyReports.map((r) => r.dimensionAverages.communicationClarity),
  ];

  const skillByCat = new Map(latestAssessment.skills.map((s) => [s.category, s.score]));

  const criteriaScores: IReadinessCriteriaScores = {
    resumeQuality: latestResume ? latestResume.scores.resumeQuality : 0,
    technicalKnowledge: latestAssessment.overallTechnicalScore,
    interviewPerformance: avg(allInterviewScores),
    problemSolving:
      allProblemSolving.length > 0
        ? avg(allProblemSolving)
        : (skillByCat.get("problem_solving") ?? 0),
    communication:
      allCommunication.length > 0
        ? avg(allCommunication)
        : (skillByCat.get("communication") ?? 0),
    industryRelevance: latestResume
      ? latestResume.scores.industryRelevance
      : avg(allInterviewScores),
  };

  const { overallScore, methodologySummary } = calculateWeightedReadiness(
    criteriaScores,
    config.weights
  );

  // M5: Compare against earliest score inside the recent 30-day window
  const previousScore = earliestWindowDoc ? earliestWindowDoc.overallScore : null;
  const { classification, isHighPotential, classificationReason } = classifyCandidate({
    overallScore,
    previousScore,
    thresholds: config.thresholds,
  });

  // Identify deterministic strengths & weaknesses
  const rankedCriteria = [
    { label: "Resume Quality", score: criteriaScores.resumeQuality },
    { label: "Technical Knowledge", score: criteriaScores.technicalKnowledge },
    { label: "Interview Performance", score: criteriaScores.interviewPerformance },
    { label: "Problem Solving", score: criteriaScores.problemSolving },
    { label: "Communication", score: criteriaScores.communication },
    { label: "Industry Skill Relevance", score: criteriaScores.industryRelevance },
  ].sort((a, b) => b.score - a.score);

  const strengths = rankedCriteria
    .filter((c) => c.score >= 70)
    .slice(0, 3)
    .map((c) => `${c.label} (${c.score}/100)`);
  const weaknesses = rankedCriteria
    .filter((c) => c.score < 60)
    .slice(-3)
    .map((c) =>
      c.score === 0 ? `${c.label} (no evidence yet)` : `${c.label} (${c.score}/100)`
    );

  const recommendedNextSteps: string[] = [];
  if (!latestResume) recommendedNextSteps.push("Upload your PDF resume for AI extraction and gap analysis.");
  if (interviewReports.length === 0) recommendedNextSteps.push("Complete an Adaptive AI Interview in /interviews to record real technical evidence.");
  if (companyReports.length === 0) recommendedNextSteps.push("Attempt a company-style simulation in /recruiter to benchmark interview performance.");
  if (latestResume && latestResume.insights.missingSkills.length > 0) {
    recommendedNextSteps.push(`Bridge missing skills: ${latestResume.insights.missingSkills.slice(0, 3).join(", ")}.`);
  }
  if (recommendedNextSteps.length === 0) {
    recommendedNextSteps.push("Continue completing your active learning roadmap and retry simulations to maintain growth.");
  }

  const readinessDoc = await PlacementReadiness.findOneAndUpdate(
    { userId },
    {
      $set: {
        overallScore,
        classification,
        isHighPotential,
        classificationReason,
        criteriaScores,
        weightsSnapshot: {
          resumeQuality: config.weights.resumeQuality,
          technicalKnowledge: config.weights.technicalKnowledge,
          interviewPerformance: config.weights.interviewPerformance,
          problemSolving: config.weights.problemSolving,
          communication: config.weights.communication,
          industryRelevance: config.weights.industryRelevance,
        },
        methodologySummary,
        dataSources: {
          resumeId: latestResume ? String(latestResume._id) : null,
          interviewReportsCount: interviewReports.length,
          companyReportsCount: companyReports.length,
          hasSkillAssessment: true,
        },
        strengths,
        weaknesses,
        recommendedNextSteps,
        calculatedAt: new Date(),
      },
    },
    { upsert: true, new: true }
  );

  const completedRoadmapItems = activeRoadmap
    ? await RoadmapProgress.countDocuments({ roadmapId: activeRoadmap._id, completed: true })
    : 0;

  // M4: Flag active roadmap outdated when weak areas change
  if (activeRoadmap) {
    const prevKey = [...(activeRoadmap.weakAreasSnapshot ?? [])].sort().join("|");
    const nextKey = [...weaknesses].sort().join("|");
    if (prevKey !== nextKey && !activeRoadmap.isOutdated) {
      activeRoadmap.isOutdated = true;
      activeRoadmap.outdatedReason =
        "Your weak areas have changed since this roadmap was generated. Regenerate for updated recommendations.";
      await activeRoadmap.save();
    }
  }

  await ReadinessHistory.create({
    userId,
    overallScore,
    classification,
    isHighPotential,
    criteriaScores,
    interviewAverageScore: avg(allInterviewScores),
    completedRoadmapItems,
    trigger,
    recordedAt: new Date(),
  });

  return { readiness: readinessDoc, assessment: latestAssessment };
}

export async function generatePersonalizedRoadmap(params: {
  userId: string;
  candidateTrack: CandidateTrack;
  targetRole: string;
}) {
  const { readiness, assessment } = await recalculatePlacementReadiness(
    params.userId,
    "manual_recalculate"
  );
  const [latestResume, recentHistoryDocs, prevRoadmap] = await Promise.all([
    ResumeAnalysis.findOne({ userId: params.userId, isLatest: true }),
    ReadinessHistory.find({ userId: params.userId }).sort({ recordedAt: -1 }).limit(5).lean(),
    LearningRoadmap.findOne({ userId: params.userId, isActive: true }),
  ]);

  const completedProgress = prevRoadmap
    ? await RoadmapProgress.find({ roadmapId: prevRoadmap._id, completed: true }).lean()
    : [];
  const completedIdSet = new Set(completedProgress.map((p) => p.itemId));
  const completedItems = prevRoadmap
    ? prevRoadmap.items.filter((i) => completedIdSet.has(i.itemId)).map((i) => i.title)
    : [];
  const recentHistory = recentHistoryDocs
    .slice()
    .reverse()
    .map(
      (h) =>
        `- ${new Date(h.recordedAt).toISOString().slice(0, 10)}: ${h.overallScore}/100 (${h.classification}, trigger: ${h.trigger})`
    );

  const skillBreakdown = assessment.skills
    .map((s) => `- ${s.label}: ${s.score}/100 (source: ${s.source}, evidence: ${s.evidenceCount})`)
    .join("\n");

  const aiRoadmap = await generateRoadmapWithAI({
    candidateTrack: params.candidateTrack,
    targetRole: params.targetRole,
    overallScore: readiness.overallScore,
    classification: readiness.classification,
    skillBreakdown,
    missingSkills: latestResume?.insights.missingSkills ?? [],
    weakAreas: readiness.weaknesses,
    recentHistory,
    completedItems,
  });

  await LearningRoadmap.updateMany(
    { userId: params.userId, isActive: true },
    { $set: { isActive: false } }
  );

  const roadmap = await LearningRoadmap.create({
    userId: params.userId,
    readinessId: readiness._id,
    candidateTrack: params.candidateTrack,
    targetRole: params.targetRole,
    summary: aiRoadmap.summary,
    items: aiRoadmap.items,
    weakAreasSnapshot: readiness.weaknesses,
    isOutdated: false,
    outdatedReason: null,
    isActive: true,
    generatedAt: new Date(),
  });

  return { roadmap, progress: [] };
}

export async function updateRoadmapItemProgress(params: {
  userId: string;
  roadmapId: string;
  itemId: string;
  completed: boolean;
  notes?: string;
}) {
  const roadmap = await LearningRoadmap.findOne({ _id: params.roadmapId, userId: params.userId });
  if (!roadmap) throw ApiError.notFound("Learning roadmap not found.", "ROADMAP_NOT_FOUND");
  if (!roadmap.items.some((i) => i.itemId === params.itemId)) {
    throw ApiError.notFound("Roadmap item not found.", "ROADMAP_ITEM_NOT_FOUND");
  }

  const record = await RoadmapProgress.findOneAndUpdate(
    { roadmapId: roadmap._id, itemId: params.itemId },
    {
      $set: {
        userId: params.userId,
        completed: params.completed,
        completedAt: params.completed ? new Date() : null,
        ...(params.notes !== undefined ? { notes: params.notes } : {}),
      },
    },
    { upsert: true, new: true }
  );

  const completedCount = await RoadmapProgress.countDocuments({
    roadmapId: roadmap._id,
    completed: true,
  });

  // Record history milestone snapshot cleanly
  const latestReadiness = await PlacementReadiness.findOne({ userId: params.userId });
  if (latestReadiness) {
    await ReadinessHistory.create({
      userId: params.userId,
      overallScore: latestReadiness.overallScore,
      classification: latestReadiness.classification,
      isHighPotential: latestReadiness.isHighPotential,
      criteriaScores: latestReadiness.criteriaScores,
      interviewAverageScore: latestReadiness.criteriaScores.interviewPerformance,
      completedRoadmapItems: completedCount,
      trigger: "roadmap_progress",
      recordedAt: new Date(),
    });
  }

  return { progress: record, completedCount, totalItems: roadmap.items.length };
}

export async function getReadinessDashboard(userId: string) {
  const [config, existingReadiness] = await Promise.all([
    getOrCreateReadinessConfig(),
    PlacementReadiness.findOne({ userId }),
  ]);

  // M4: Lazily recalculate user readiness when admin updates weights/thresholds
  if (
    existingReadiness &&
    config.updatedAt &&
    existingReadiness.calculatedAt &&
    config.updatedAt.getTime() > existingReadiness.calculatedAt.getTime()
  ) {
    await recalculatePlacementReadiness(userId, "weights_updated");
  }

  const [resume, assessment, readiness, roadmap, history] = await Promise.all([
    ResumeAnalysis.findOne({ userId, isLatest: true }),
    SkillAssessment.findOne({ userId }).sort({ assessedAt: -1 }),
    PlacementReadiness.findOne({ userId }),
    LearningRoadmap.findOne({ userId, isActive: true }),
    ReadinessHistory.find({ userId }).sort({ recordedAt: -1 }).limit(20),
  ]);

  const progressDocs = roadmap
    ? await RoadmapProgress.find({ roadmapId: roadmap._id }).lean()
    : [];

  const ai = aiService.getStatus();

  return {
    ai: { provider: ai.provider, model: ai.model, configured: ai.configured },
    config: { weights: config.weights, thresholds: config.thresholds },
    resume,
    assessment,
    readiness,
    roadmap,
    roadmapProgress: progressDocs.map((p) => ({
      itemId: p.itemId,
      completed: p.completed,
      notes: p.notes,
      completedAt: p.completedAt ? p.completedAt.toISOString() : null,
    })),
    history: history.slice().reverse(),
  };
}
