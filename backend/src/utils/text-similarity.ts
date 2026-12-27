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

const QUESTION_STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "is",
  "are",
  "was",
  "were",
  "be",
  "been",
  "being",
  "in",
  "of",
  "to",
  "for",
  "on",
  "at",
  "by",
  "from",
  "with",
  "about",
  "into",
  "as",
  "and",
  "or",
  "that",
  "this",
  "it",
  "its",
  "what",
  "which",
  "who",
  "whom",
  "can",
  "could",
  "would",
  "should",
  "will",
  "shall",
  "may",
  "might",
  "must",
  "do",
  "does",
  "did",
  "please",
  "me",
  "you",
  "your",
  "explain",
  "describe",
  "define",
  "discuss",
  "tell",
  "elaborate",
  "outline",
  "state",
  "briefly",
  "shortly",
  "detail",
  "detailed",
  "mean",
  "means",
  "meaning",
  "concept",
  "question",
]);

function contentTokens(text: string): Set<string> {
  // Keep single-character technical/numeric tokens (e.g. "1", "n", "2", "3", "c")
  // so questions like "O(1) vs O(n)" or "HTTP/2 vs HTTP/3" stay distinct.
  const tokens = tokenize(text).filter((t) => t.length > 0 && !QUESTION_STOP_WORDS.has(t));
  return new Set(tokens);
}

function computeSetOverlap(setA: Set<string>, setB: Set<string>): number {
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const tok of setA) {
    if (setB.has(tok)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Detects genuinely duplicate or substantially repetitive questions while allowing
 * distinct contextual follow-ups within the same concept label.
 *
 * Example:
 * - Prior: "What is polymorphism in Java?" (concept: "Polymorphism")
 * - Duplicate: "Explain polymorphism in Java." -> content overlap 1.00 -> rejected
 * - Follow-up: "How does runtime polymorphism work through method overriding?"
 *   -> content overlap ~0.14 -> allowed even with the same concept label
 */
export function isDuplicateQuestion(
  candidateText: string,
  candidateConcept: string,
  priorQuestions: Array<{ questionText: string; concept: string }>
): boolean {
  const normText = normalizeText(candidateText);
  if (!normText) return false;

  const normConcept = normalizeText(candidateConcept);
  const candidateContent = contentTokens(normText);

  for (const q of priorQuestions) {
    const priorNorm = normalizeText(q.questionText);
    if (!priorNorm) continue;

    // 1. Exact normalized text match
    if (priorNorm === normText) return true;

    // 2. High raw token overlap catches near-verbatim rewrites
    if (computeTokenOverlap(normText, priorNorm) >= 0.78) return true;

    // 3. Content-token overlap catches semantic paraphrases (e.g. "What is X in Y?" vs "Explain X in Y.")
    const priorContent = contentTokens(priorNorm);
    const contentOverlap = computeSetOverlap(candidateContent, priorContent);
    const sameConcept = Boolean(normConcept && normalizeText(q.concept) === normConcept);

    // Same concept does NOT automatically reject a follow-up — it only tightens the
    // wording-similarity threshold slightly so genuinely distinct follow-ups pass.
    const threshold = sameConcept ? 0.6 : 0.7;
    if (candidateContent.size >= 2 && priorContent.size >= 2 && contentOverlap >= threshold) {
      return true;
    }
  }
  return false;
}
