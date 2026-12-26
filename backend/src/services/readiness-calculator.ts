import type {
  IClassificationThresholds,
  IReadinessCriteriaScores,
  IReadinessWeights,
  ReadinessClassification,
} from "../models";

export function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function validateWeightsSum(weights: IReadinessWeights): boolean {
  const total =
    weights.resumeQuality +
    weights.technicalKnowledge +
    weights.interviewPerformance +
    weights.problemSolving +
    weights.communication +
    weights.industryRelevance;
  return Math.abs(total - 100) < 0.001;
}

/**
 * Deterministic weighted Placement Readiness calculation.
 * Never introduces random scores; every point maps directly to candidate evidence.
 */
export function calculateWeightedReadiness(
  criteria: IReadinessCriteriaScores,
  weights: IReadinessWeights
): { overallScore: number; methodologySummary: string } {
  const totalWeight =
    weights.resumeQuality +
    weights.technicalKnowledge +
    weights.interviewPerformance +
    weights.problemSolving +
    weights.communication +
    weights.industryRelevance;

  const divisor = totalWeight > 0 ? totalWeight : 100;

  const weightedSum =
    criteria.resumeQuality * weights.resumeQuality +
    criteria.technicalKnowledge * weights.technicalKnowledge +
    criteria.interviewPerformance * weights.interviewPerformance +
    criteria.problemSolving * weights.problemSolving +
    criteria.communication * weights.communication +
    criteria.industryRelevance * weights.industryRelevance;

  const overallScore = clampScore(weightedSum / divisor);

  const methodologySummary =
    `Weighted Score = (` +
    `Resume ${criteria.resumeQuality}×${weights.resumeQuality}% + ` +
    `Technical ${criteria.technicalKnowledge}×${weights.technicalKnowledge}% + ` +
    `Interviews ${criteria.interviewPerformance}×${weights.interviewPerformance}% + ` +
    `Problem Solving ${criteria.problemSolving}×${weights.problemSolving}% + ` +
    `Communication ${criteria.communication}×${weights.communication}% + ` +
    `Industry Relevance ${criteria.industryRelevance}×${weights.industryRelevance}%` +
    `) = ${overallScore}/100.`;

  return { overallScore, methodologySummary };
}

/**
 * Classifies candidate readiness using configurable thresholds.
 * Also flags "High Potential Candidate" when score meets minimum AND historical
 * growth momentum satisfies the configured threshold.
 */
export function classifyCandidate(params: {
  overallScore: number;
  previousScore: number | null;
  thresholds: IClassificationThresholds;
}): {
  classification: ReadinessClassification;
  isHighPotential: boolean;
  classificationReason: string;
} {
  const { overallScore, previousScore, thresholds } = params;

  let classification: ReadinessClassification;
  if (overallScore >= thresholds.placementReadyMin) {
    classification = "Placement Ready";
  } else if (overallScore >= thresholds.needsImprovementMin) {
    classification = "Needs Improvement";
  } else {
    classification = "Requires Strong Preparation";
  }

  const growth = previousScore !== null ? overallScore - previousScore : 0;
  const isHighPotential =
    overallScore >= thresholds.highPotentialMinScore &&
    (growth >= thresholds.highPotentialMinGrowth || overallScore >= thresholds.placementReadyMin);

  const reasons: string[] = [];
  if (classification === "Placement Ready") {
    reasons.push(`Score ${overallScore}/100 meets the Placement Ready threshold (>= ${thresholds.placementReadyMin}).`);
  } else if (classification === "Needs Improvement") {
    reasons.push(
      `Score ${overallScore}/100 falls in the Needs Improvement band (${thresholds.needsImprovementMin}–${thresholds.placementReadyMin - 1}).`
    );
  } else {
    reasons.push(
      `Score ${overallScore}/100 is below ${thresholds.needsImprovementMin} and requires focused preparation.`
    );
  }

  if (isHighPotential) {
    reasons.push(
      growth >= thresholds.highPotentialMinGrowth
        ? `Additionally flagged as High Potential Candidate (+${growth} point improvement momentum).`
        : "Additionally flagged as High Potential Candidate based on sustained high readiness."
    );
  }

  return {
    classification,
    isHighPotential,
    classificationReason: reasons.join(" "),
  };
}
