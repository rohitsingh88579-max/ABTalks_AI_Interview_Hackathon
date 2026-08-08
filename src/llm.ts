/**
 * Optional LLM enhancement layer.
 *
 * The interview engine is fully functional with zero configuration — it runs
 * on deterministic planning, scoring and templating. When these env vars are
 * present, the engine additionally asks an LLM (any OpenAI-compatible
 * endpoint) to polish the interviewer's natural-language turns and the final
 * feedback summary, giving an even more human interview experience.
 *
 *   AI_INTERVIEW_LLM_BASE   e.g. https://api.openai.com/v1  (default)
 *   AI_INTERVIEW_LLM_KEY    API key
 *   AI_INTERVIEW_LLM_MODEL  e.g. gpt-4o-mini (default)
 *
 * Every call fails soft: any error returns null and the engine falls back to
 * its template, so the interview can never break because of the LLM layer.
 */

const BASE = process.env.AI_INTERVIEW_LLM_BASE ?? "https://api.openai.com/v1";
const KEY = process.env.AI_INTERVIEW_LLM_KEY ?? "";
const MODEL = process.env.AI_INTERVIEW_LLM_MODEL ?? "gpt-4o-mini";

export function llmAvailable(): boolean {
  return KEY.length > 0;
}

export function llmDescription(): string {
  return llmAvailable()
    ? `enabled (${MODEL} @ ${BASE})`
    : "disabled (set AI_INTERVIEW_LLM_KEY to enable)";
}

interface ChatMsg {
  role: "system" | "user" | "assistant";
  content: string;
}

async function chat(messages: ChatMsg[], maxTokens = 500, temperature = 0.7): Promise<string | null> {
  if (!llmAvailable()) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    const res = await fetch(`${BASE.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${KEY}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages,
        max_tokens: maxTokens,
        temperature,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      console.warn(`[llm] HTTP ${res.status} from ${BASE}`);
      return null;
    }
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = data.choices?.[0]?.message?.content?.trim();
    return text && text.length > 0 ? text : null;
  } catch (err) {
    console.warn(`[llm] request failed, falling back to template: ${(err as Error).message}`);
    return null;
  }
}

const INTERVIEWER_PERSONA = `You are a warm but rigorous technical interviewer at a top AI company. You interview candidates about the "AI Cohort" they just completed — a 31-day program covering RAG, vector databases, prompt engineering, agents, MCP, deployment and production systems. You build on the candidate's exact words, you never repeat their phrases back at them verbatim, you ask one question at a time, and you keep every turn under 120 words. Never reveal that you are following a script. Never provide the answer yourself.`;

/**
 * Polish a templated interviewer turn into natural spoken language.
 * Returns null if the LLM is unavailable or fails (caller keeps the template).
 */
export async function polishInterviewerTurn(
  template: string,
  context: {
    candidateName: string;
    questionNumber: number;
    totalQuestions: number;
    dayTitle: string;
    level: string;
    priorExchange: string; // trimmed transcript of the last Q/A
  },
): Promise<string | null> {
  const user = [
    `You are about to ask question ${context.questionNumber} of ${context.totalQuestions} about "${context.dayTitle}" (difficulty: ${context.level}) to ${context.candidateName}.`,
    `Here is the last exchange:`,
    context.priorExchange.slice(-1400),
    ``,
    `Here is the exact question you must ask (keep its meaning, say it naturally, do not answer it):`,
    template,
  ].join("\n");

  return chat(
    [
      { role: "system", content: INTERVIEWER_PERSONA },
      { role: "user", content: user },
    ],
    180,
    0.8,
  );
}

/** Polish the final feedback summary only (arrays stay deterministic). */
export async function polishFeedbackSummary(
  draft: string,
  candidateName: string,
): Promise<string | null> {
  return chat(
    [
      { role: "system", content: INTERVIEWER_PERSONA },
      {
        role: "user",
        content: `Write the closing summary paragraph of the interview feedback for ${candidateName}. Keep it constructive, specific and under 120 words. Do not use bullet points. Draft to improve on:\n"""${draft}"""`,
      },
    ],
    200,
    0.7,
  );
}
