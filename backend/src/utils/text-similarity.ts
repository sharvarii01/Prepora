export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenize(text: string): string[] {
  const norm = normalizeText(text);
  if (!norm) return [];
  return norm.split(" ").filter((t) => t.length > 0);
}

/**
 * Jaccard token overlap ratio in [0, 1].
 */
export function computeTokenOverlap(a: string, b: string): number {
  const setA = new Set(tokenize(a));
  const setB = new Set(tokenize(b));
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const tok of setA) {
    if (setB.has(tok)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Detects whether candidateAnswer repeats an earlier answer in the same session:
 * exact normalized match OR very high token overlap (>= 0.85 for >= 6 tokens).
 */
export function isRepeatedAnswer(candidateAnswer: string, previousAnswers: string[]): boolean {
  const normCandidate = normalizeText(candidateAnswer);
  if (!normCandidate) return false;
  const candidateTokens = new Set(tokenize(normCandidate));

  for (const prev of previousAnswers) {
    const normPrev = normalizeText(prev);
    if (!normPrev) continue;
    if (normCandidate === normPrev) return true;

    if (candidateTokens.size >= 6) {
      const overlap = computeTokenOverlap(normCandidate, normPrev);
      if (overlap >= 0.85) return true;
    }
  }
  return false;
}

/**
 * Detects duplicate generated question text or concept against prior session questions.
 */
export function isDuplicateQuestion(
  candidateText: string,
  candidateConcept: string,
  priorQuestions: Array<{ questionText: string; concept: string }>
): boolean {
  const normText = normalizeText(candidateText);
  const normConcept = normalizeText(candidateConcept);

  for (const q of priorQuestions) {
    if (normConcept && normalizeText(q.concept) === normConcept) return true;
    if (normText && normalizeText(q.questionText) === normText) return true;
    if (computeTokenOverlap(normText, q.questionText) >= 0.78) return true;
  }
  return false;
}
