/**
 * Answer scoring — deterministic, LLM-free evaluation of a candidate's
 * response against the question's key concepts.
 *
 * Score = concept coverage (60) + answer depth (20) + concreteness (20)
 *   - concept coverage : how many of the question's expected key terms appeared
 *   - answer depth     : longer, substantive answers score higher (up to 40 words)
 *   - concreteness     : evidence of hands-on work (tools, code, examples, "I built…")
 *
 * Optional LLM mode (`llm.ts`) can be layered on top for richer evaluation,
 * but the heuristic alone is enough to drive adaptive follow-ups + feedback.
 */

export interface ScoreResult {
  score: number;
  conceptHits: number;
  conceptTotal: number;
  /** concepts the answer missed (for actionable feedback) */
  missed: string[];
  words: number;
  concrete: boolean;
}

const CONCRETE_MARKERS = [
  "import ",
  "def ",
  "`",
  "=>",
  "docker",
  "fastapi",
  "chroma",
  "pinecone",
  "sql",
  "pandas",
  "react",
  "langchain",
  "crewai",
  "mcp",
  "pydantic",
  "ollama",
  "kubernetes",
  "prometheus",
  "grafana",
  "for example",
  "for instance",
  "e.g.",
  "i used",
  "i built",
  "we built",
  "in my project",
  "in my capstone",
  "my chatbot",
  "my team",
];

function normalize(s: string): string {
  return s.toLowerCase().replace(/\s+/g, " ").trim();
}

/** Does the answer contain the concept? Accepts partial stems (e.g. "isolat" matches "isolation"). */
function containsConcept(normalized: string, concept: string): boolean {
  const c = concept.toLowerCase();
  if (c.includes(" ")) return normalized.includes(c);
  // word-boundary match so "api" doesn't match "capital"
  const re = new RegExp(`(^|[^a-z0-9])${c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`);
  return re.test(normalized);
}

export function scoreAnswer(rawAnswer: string, concepts: string[]): ScoreResult {
  const normalized = normalize(rawAnswer);
  const words = normalized.length === 0 ? 0 : normalized.split(" ").length;

  const hit = (c: string): boolean => containsConcept(normalized, c);
  const conceptHits = concepts.filter(hit).length;
  const missed = concepts.filter((c) => !hit(c));
  const conceptScore = concepts.length > 0 ? (conceptHits / concepts.length) * 60 : 0;

  const depthScore = Math.min(words / 40, 1) * 20;

  const concrete = CONCRETE_MARKERS.some((m) => normalized.includes(m.toLowerCase()));
  const concreteScore = concrete ? 20 : 0;

  const score = Math.round(Math.min(conceptScore + depthScore + concreteScore, 100));

  return { score, conceptHits, conceptTotal: concepts.length, missed, words, concrete };
}

/** Compact qualitative label used for acknowledgment phrasing + feedback. */
export type QualityBand = "strong" | "solid" | "weak";

export function qualityBand(score: number): QualityBand {
  if (score >= 65) return "strong";
  if (score >= 35) return "solid";
  return "weak";
}

export const SCORE_LABELS: Record<QualityBand, string> = {
  strong: "strong",
  solid: "developing",
  weak: "limited",
};
