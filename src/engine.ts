/**
 * Interview engine — the adaptive state machine that drives the whole
 * interview.
 *
 * Architecture (agent-style orchestration):
 *
 *   1. PLANNER  — selects which completed missions to probe and at what
 *                 difficulty (planner.ts).
 *   2. ROUTER   — decides the next conversational action: ask main question,
 *                 ask adaptive follow-up, wrap up, or finish (this file).
 *   3. SCORER   — evaluates each answer against the question's concepts
 *                 (scoring.ts).
 *   4. GENERATOR— renders natural interviewer language (templates here,
 *                 optionally LLM-polished via llm.ts).
 *   5. FEEDBACK — produces the structured `{summary, strengths, gaps, next}`
 *                 block at the end (feedback.ts).
 *
 * The state machine is deterministic and fully offline-capable; the optional
 * LLM layer only improves the *phrasing*, never the logic.
 */
import { buildFeedback, buildRoundFeedback } from "./feedback.ts";
import { findCompany } from "./data.ts";
import { llmAvailable, polishFeedbackSummary, polishInterviewerTurn } from "./llm.ts";
import { describePlan, planInterview } from "./planner.ts";
import { questionForDay } from "./questionBank.ts";
import { findRound } from "./rounds.ts";
import { qualityBand, scoreAnswer } from "./scoring.ts";
import type {
  Candidate,
  InterviewFeedback,
  InterviewOptions,
  InterviewResponse,
  InterviewSession,
  PendingQuestion,
  PlannedTopic,
  QuestionVariant,
} from "./types.ts";

const WRAP_QUESTION =
  "We've covered the core material. Before we wrap up: if you could rebuild your capstone from scratch with everything you know now, what is one thing you would do differently — and why?";

const WRAP_QUESTION_CONCEPTS = ["refactor", "improve", "architecture", "tradeoff", "scale", "design"];

/* ------------------------------------------------------------------ */
/* Session store                                                       */
/* ------------------------------------------------------------------ */

const SESSION_TTL_MS = 3 * 60 * 60 * 1000; // 3 hours

const sessions = new Map<string, InterviewSession>();

export function getSession(sessionId: string): InterviewSession | undefined {
  const s = sessions.get(sessionId);
  if (s) pruneSession(s);
  return s;
}

/* ------------------------------------------------------------------ */
/* Misconduct guard (abuse / refusal to answer)                         */
/* ------------------------------------------------------------------ */

const ABUSE_PATTERNS = [
  /\b(f+u+c+k+|s+h+i+t+|b+i+t+c+h+|a+s+s+h+o+l+e+|d+a+m+n+|b+a+s+t+a+r+d+|m+o+t+h+e+r+f+u+c+k+|d+i+c+k+|p+i+s+s+|c+u+n+t+|n+i+g+g+e+r+|r+e+t+a+r+d+|i+d+i+o+t+)\b/i,
  /\b(stfu|wtf|gtfo|kys|dumb|stupid|idiot|moron|useless|shut up)\b/i,
];

const REFUSAL_PATTERNS = [
  /\b(i (don't|do not|won't|will not|refuse to|cannot|can't) (want to )?(answer|respond|say|talk|do this|continue))\b/i,
  /\b(no (comment|answer)|skip (this|that|the question)|next question|move on|pass on this|i'm? out|not answering)\b/i,
  /\b(i don't know.*(next|move on)|give up|can't be bothered)\b/i,
];

/**
 * Detect abusive or refusal-to-answer messages. Returns a description +
 * warning reply, or null when the message is a legitimate answer.
 */
export function detectMisconduct(raw: string): { kind: "abuse" | "refusal"; reply: string } | null {
  const t = raw.trim();
  if (ABUSE_PATTERNS.some((re) => re.test(t))) {
    return {
      kind: "abuse",
      reply:
        "⚠️ That language is not acceptable in this interview. This is a formal evaluation — one more incident like that and I'll have to terminate the session. Let's continue professionally: answer the question on the table.",
    };
  }
  if (REFUSAL_PATTERNS.some((re) => re.test(t))) {
    return {
      kind: "refusal",
      reply:
        "⚠️ Refusing to answer counts against you in a real interview. I need you to attempt the question — even a partial answer with your reasoning is better than a pass. Try again?",
    };
  }
  return null;
}

const clamp = (n: number, lo: number, hi: number): number => Math.min(Math.max(n, lo), hi);

/* ------------------------------------------------------------------ */
/* Session store                                                       */
/* ------------------------------------------------------------------ */

export function createSession(sessionId: string, candidate: Candidate, options?: InterviewOptions): InterviewSession {
  const now = Date.now();
  const company = options?.company ? findCompany(options.company) : undefined;

  let plan = planInterview(candidate, options);
  if (options?.round) {
    // Indian non-technical round: the plan IS the round's question set.
    const round = findRound(options.round);
    if (round && round.questions.length > 0) {
      const count = clamp(options.questionCount ?? round.questions.length, 3, round.questions.length);
      plan = round.questions.slice(0, count).map((q, i) => ({
        day: 0,
        title: `${round.name} · Question ${i + 1}`,
        module: 0,
        level: "basic" as const,
        prompt: q.prompt,
        concepts: q.concepts,
        answer: q.answer,
        explanation: q.explanation,
        round: true,
      }));
      const session: InterviewSession = {
        sessionId,
        candidate,
        round,
        phase: "intro",
        plan,
        topicIndex: 0,
        lastMainIndex: plan.length - 1,
        currentTopic: plan[0] ?? null,
        followUpDepth: 0,
        questionsAsked: 0,
        answers: [],
        transcript: [],
        turnCount: 0,
        createdAt: now,
        updatedAt: now,
      };
      sessions.set(sessionId, session);
      return session;
    }
  }
  if (company) {
    // Company mode: open with one behavioral question in the company's style,
    // then the curriculum plan, then the company's closing question.
    const behavioral =
      company.behavioral[Math.floor(now / 1000) % company.behavioral.length] ?? company.behavioral[0];
    plan = [
      {
        day: 0,
        title: `${company.name} · Behavioral`, // feedback-safe label
        module: 0,
        level: "basic" as const,
        prompt: behavioral?.prompt,
        concepts: behavioral?.concepts,
        company: true,
      },
      ...plan,
    ];
  }

  const session: InterviewSession = {
    sessionId,
    candidate,
    company,
    phase: "intro",
    plan,
    topicIndex: 0,
    lastMainIndex: plan.length - 1,
    currentTopic: plan[0] ?? null,
    followUpDepth: 0,
    questionsAsked: 0,
    answers: [],
    transcript: [],
    turnCount: 0,
    createdAt: now,
    updatedAt: now,
  };
  sessions.set(sessionId, session);
  return session;
}

export function deleteSession(sessionId: string): void {
  sessions.delete(sessionId);
}

export function sessionCount(): number {
  return sessions.size;
}

function pruneSession(s: InterviewSession): void {
  if (Date.now() - s.updatedAt > SESSION_TTL_MS) {
    sessions.delete(s.sessionId);
  }
}

/* ------------------------------------------------------------------ */
/* Templates                                                           */
/* ------------------------------------------------------------------ */

const INTROS = [
  "Let's start here.",
  "Next, let's talk about",
  "Let's switch gears to",
  "Moving on,",
  "Alright, this one is important:",
  "Let's go back to",
];

const WEAK_ACK = [
  "Thanks. Let's go a bit deeper here —",
  "Got it. Let's unpack that a little more:",
  "I appreciate that. Let's dig into the detail:",
  "Understood — let me ask that from another angle:",
];

const SOLID_ACK = [
  "Good start. Let's push a little further:",
  "Solid. One level deeper:",
  "Good — now let's get more specific:",
  "That's a fair answer. Can you go deeper on this:",
];

const STRONG_ACK = [
  "Excellent — that's the depth I'm looking for. One more:",
  "Great answer. Let me stretch you on that:",
  "Exactly right. A tougher one to finish:",
  "Very strong. Let's see how far it goes:",
];

const CAPSTONE_INTRO =
  "You've made it to the capstone — this is where it all comes together.";

function pick(list: string[], seed: number): string {
  return list[seed % list.length] as string;
}

function ackFor(score: number, seed: number): string {
  const band = qualityBand(score);
  if (band === "weak") return pick(WEAK_ACK, seed);
  if (band === "solid") return pick(SOLID_ACK, seed);
  return pick(STRONG_ACK, seed);
}

function firstOrLastName(c: Candidate): string {
  return c.member.name.split(" ")[0] ?? c.member.name;
}

/* ------------------------------------------------------------------ */
/* Question selection                                                  */
/* ------------------------------------------------------------------ */

function variantFor(topic: PlannedTopic): QuestionVariant {
  // company behavioral topics carry their own question text + concepts
  if (topic.prompt) {
    return {
      prompt: topic.prompt,
      concepts: topic.concepts ?? ["example", "experience", "outcome", "team"],
    };
  }
  const entry = questionForDay(topic.day);
  if (!entry) {
    return {
      prompt: `Tell me about what you learned in "${topic.title}" — the key ideas and the decisions you made.`,
      concepts: ["decision", "learn", "build", "tool", "problem"],
    };
  }
  return topic.level === "advanced" ? entry.advanced : entry.basic;
}

function followUpFor(topic: PlannedTopic, kind: "dig" | "stretch"): QuestionVariant {
  const entry = questionForDay(topic.day);
  if (!entry) {
    return {
      prompt:
        kind === "dig"
          ? "Can you give me a concrete example of how you handled that in your project?"
          : "How would you handle that if it needed to work at production scale?",
      concepts: ["example", "project", "production", "scale"],
    };
  }
  return kind === "dig" ? entry.followUps.dig : entry.followUps.stretch;
}

/* ------------------------------------------------------------------ */
/* Interview actions                                                   */
/* ------------------------------------------------------------------ */

function setPending(session: InterviewSession, pq: PendingQuestion): void {
  session.currentTopic = session.plan[pq.topicIndex] ?? null;
  session.pending = pq;
}

function pendingOf(session: InterviewSession): PendingQuestion | null {
  return session.pending ?? null;
}

/** Render the interviewer's next message (template) for the current pending question. */
function renderTemplate(session: InterviewSession, pq: PendingQuestion): string {
  const topic = session.plan[pq.topicIndex];
  const name = firstOrLastName(session.candidate);

  if (pq.kind === "main") {
    const idx = pq.topicIndex;
    if (topic?.capstone) {
      return `${CAPSTONE_INTRO}\n\n${pq.prompt}`;
    }
    if (idx === 0) return pq.prompt; // the welcome already wraps the first question
    const intro = pick(INTROS, idx + session.turnCount);
    return `${intro} ${topic?.title ?? "this topic"}. ${pq.prompt}`;
  }

  if (pq.kind === "followup") {
    // score of the answer that just arrived
    const last = session.answers[session.answers.length - 1];
    const ack = ackFor(last?.score ?? 50, session.answers.length);
    return `${ack} ${pq.prompt}`;
  }

  // wrap — company mode swaps in the company's closing question
  return `We've covered a lot of ground, ${name}. ${pq.prompt}`;
}

/** Build the final InterviewResponse for the pending question. */
async function respondWithQuestion(
  session: InterviewSession,
  pq: PendingQuestion,
  meta: InterviewResponse["meta"],
): Promise<InterviewResponse> {
  let reply = renderTemplate(session, pq);
  const topic = session.plan[pq.topicIndex];

  // Optional LLM polish (never blocks the interview on failure).
  if (llmAvailable() && topic) {
    const lastTurn = session.transcript.slice(-2);
    const priorExchange = lastTurn.map((t) => `${t.role.toUpperCase()}: ${t.text}`).join("\n");
    const polished = await polishInterviewerTurn(reply, {
      candidateName: session.candidate.member.name,
      questionNumber: Math.min(session.topicIndex + 1, session.plan.length),
      totalQuestions: session.plan.length,
      dayTitle: topic.title,
      level: topic.level,
      priorExchange,
    });
    if (polished && polished.length >= 20 && polished.length <= 600) {
      reply = polished;
    }
  }

  session.transcript.push({ role: "interviewer", text: reply, meta });
  session.updatedAt = Date.now();
  return { reply, done: false, meta };
}

function askMainQuestion(session: InterviewSession): Promise<InterviewResponse> {
  const idx = session.topicIndex;
  const topic = session.plan[idx] as PlannedTopic;
  const variant = variantFor(topic);
  setPending(session, {
    prompt: variant.prompt,
    concepts: variant.concepts,
    kind: "main",
    topicIndex: idx,
  });
  session.currentTopic = topic;
  session.followUpDepth = 0;
  const meta = {
    kind: "question" as const,
    questionNumber: idx + 1,
    totalQuestions: session.plan.length,
    day: topic.day,
    dayTitle: topic.title,
    level: topic.level,
  };
  return respondWithQuestion(session, pendingOf(session) as PendingQuestion, meta);
}

function askFollowUp(session: InterviewSession, kind: "dig" | "stretch"): Promise<InterviewResponse> {
  const idx = session.topicIndex;
  const topic = session.plan[idx] as PlannedTopic;
  const variant = followUpFor(topic, kind);
  setPending(session, {
    prompt: variant.prompt,
    concepts: variant.concepts,
    kind: "followup",
    followUpKind: kind,
    topicIndex: idx,
  });
  session.followUpDepth += 1;
  return respondWithQuestion(session, pendingOf(session) as PendingQuestion, {
    kind: "followup",
    questionNumber: idx + 1,
    totalQuestions: session.plan.length,
    day: topic.day,
    dayTitle: topic.title,
    level: topic.level,
  });
}

function askWrapQuestion(session: InterviewSession): Promise<InterviewResponse> {
  session.phase = "wrapup";
  const closing = session.company?.closing;
  setPending(session, {
    prompt: closing ?? WRAP_QUESTION,
    concepts: closing
      ? ["company", "role", "team", "passion", "culture", "build", "trust"]
      : WRAP_QUESTION_CONCEPTS,
    kind: "wrap",
    topicIndex: session.plan.length - 1,
  });
  return respondWithQuestion(session, pendingOf(session) as PendingQuestion, {
    kind: "wrap",
    questionNumber: session.plan.length + 1,
    totalQuestions: session.plan.length + 1,
  });
}

function advance(session: InterviewSession): Promise<InterviewResponse> {
  if (session.topicIndex + 1 < session.plan.length) {
    session.topicIndex += 1;
    session.currentTopic = session.plan[session.topicIndex] ?? null;
    return askMainQuestion(session);
  }
  // Round mode has no reflective wrap question — the last answer finishes it.
  if (session.round) return finishInterview(session);
  return askWrapQuestion(session);
}

/* ------------------------------------------------------------------ */
/* Feedback                                                            */
/* ------------------------------------------------------------------ */

/** Reveal the correct answer + explanation after an aptitude-style question. */
async function askReveal(session: InterviewSession, topic: PlannedTopic, correct: boolean): Promise<InterviewResponse> {
  const ans = topic.answer ?? "";
  const expl = topic.explanation ?? "";
  const reply = correct
    ? `✓ Correct — ${ans}. ${expl}`
    : `✗ Not quite — the correct answer is ${ans}. ${expl}`;
  session.pending = null; // the next candidate message advances to the next question
  session.transcript.push({ role: "interviewer", text: reply, meta: { kind: "reveal" } });
  session.updatedAt = Date.now();
  return { reply, done: false, meta: { kind: "reveal" } };
}

async function finishInterview(session: InterviewSession): Promise<InterviewResponse> {
  const feedback: InterviewFeedback = session.round
    ? buildRoundFeedback(session.candidate, session.answers, session.round.name, session.round.mode)
    : buildFeedback(session.candidate, session.plan, session.answers);

  if (llmAvailable()) {
    const polished = await polishFeedbackSummary(feedback.summary, session.candidate.member.name);
    if (polished && polished.length > 40 && polished.length < 400) {
      feedback.summary = polished;
    }
  }

  session.phase = "done";
  session.feedback = feedback;
  session.updatedAt = Date.now();

  session.transcript.push({
    role: "interviewer",
    text: "Interview completed.",
    meta: { kind: "done" },
  });

  return {
    reply: "Interview completed.",
    done: true,
    feedback,
    meta: { kind: "done" },
  };
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

/** Handle the initializing request (sessionId + candidate). */
export async function startInterview(
  sessionId: string,
  candidate: Candidate,
  options?: InterviewOptions,
): Promise<InterviewResponse> {
  const session = createSession(sessionId, candidate, options);
  const company = session.company;
  const c = candidate;
  const name = firstOrLastName(c);
  const planSummary = describePlan(session.plan);

  const stats = [
    c.signals.missionsCompleted > 0
      ? `${c.signals.missionsCompleted} missions completed`
      : "",
    c.signals.missionsFirstTry > 0
      ? `${c.signals.missionsFirstTry} passed on the first try`
      : "",
    `${c.member.yearsExperience} years as ${c.member.jobRole}`,
  ]
    .filter(Boolean)
    .join(", ");

  // Set up the first question without emitting its own turn yet, so the
  // welcome + first question arrive as a single, natural message.
  const firstMeta = {
    kind: (company ? "company" : "question") as const,
    questionNumber: 1,
    totalQuestions: session.plan.length,
    day: session.plan[0]?.day ?? 0,
    dayTitle: session.plan[0]?.title ?? "",
    level: session.plan[0]?.level ?? "basic",
  };
  session.phase = "intro";
  const variant = variantFor(session.plan[0] as PlannedTopic);
  setPending(session, {
    prompt: variant.prompt,
    concepts: variant.concepts,
    kind: "main",
    topicIndex: 0,
  });
  session.currentTopic = session.plan[0] ?? null;

  const welcome = session.round
    ? `Welcome, ${name}. This is your ${session.round.name} — ${session.round.desc} I'll ask you ${session.plan.length} question(s), one at a time, and give you structured feedback at the end. ${session.round.mode === "aptitude" ? "Answer numerically — I'll reveal the correct answer after each one." : "Answer in complete sentences, as you would in a real round."} Let's begin.\n\n${variant.prompt}`
    : company
      ? `Welcome, ${name}. I'm ${company.name}'s interviewer today, and we'll do a real technical interview for the ${options?.role?.trim() || c.member.jobRole} role. ${company.intro} We'll cover ${planSummary} from the cohort you just finished, and I've reviewed your profile: ${stats}. Let's start with a question and go from there.\n\n${variant.prompt}`
      : `Welcome, ${name}. I'm your interviewer today, and we'll do a real technical interview — ${planSummary} from the cohort you just finished. I've reviewed your profile: ${stats}. I'll start with a question and adapt from there; just answer as if you were in a live interview.\n\n${variant.prompt}`;

  session.transcript.push({ role: "interviewer", text: welcome, meta: firstMeta });
  session.updatedAt = Date.now();

  return { reply: welcome, done: false, meta: firstMeta };
}

/** Handle one candidate message in an existing session. */
export async function continueInterview(
  sessionId: string,
  message: string,
): Promise<InterviewResponse> {
  const session = getSession(sessionId);
  if (!session) {
    return {
      reply:
        "I don't have an interview session for that ID. Start one by POSTing with a sessionId and the candidate profile.",
      done: false,
    };
  }

  if (session.phase === "done") {
    return {
      reply: "This interview is already complete. Start a new session to practice again.",
      done: true,
      feedback: session.feedback,
    };
  }

  const trimmed = message.trim();
  if (trimmed.length === 0) {
    return {
      reply: "I didn't catch that — go ahead and give me your best answer to the question on the table.",
      done: false,
    };
  }

  // ---- misconduct guard: abuse / refusal to answer ----
  const misconduct = detectMisconduct(trimmed);
  if (misconduct) {
    session.misconduct = (session.misconduct ?? 0) + 1;
    session.transcript.push({ role: "candidate", text: trimmed });
    session.transcript.push({ role: "interviewer", text: misconduct.reply, meta: { kind: "ack" } });
    session.updatedAt = Date.now();
    if (misconduct.kind === "abuse" || (session.misconduct ?? 0) >= 2) {
      // hard removal — the session is terminated for API clients too
      session.phase = "done";
      const reply =
        "🚨 This interview has been terminated. You've been removed for " +
        (misconduct.kind === "abuse" ? "using abusive language." : "refusing to answer.") +
        " Professional conduct is part of the evaluation.";
      session.transcript.push({ role: "interviewer", text: reply, meta: { kind: "done" } });
      session.updatedAt = Date.now();
      return { reply, done: true, meta: { kind: "done" } };
    }
    return { reply: misconduct.reply, done: false, meta: { kind: "ack" } };
  }

  session.turnCount += 1;
  session.transcript.push({ role: "candidate", text: trimmed });

  const pending = pendingOf(session);

  // ---- wrap phase: the final reflective answer → produce feedback ----
  if (session.phase === "wrapup" || pending?.kind === "wrap") {
    return finishInterview(session);
  }

  if (!pending) {
    // defensive: should never happen in normal flow
    return advance(session);
  }

  // ---- score the answer ----
  const topic = session.plan[pending.topicIndex];
  let res = scoreAnswer(trimmed, pending.concepts);
  let correct = false;

  // aptitude-style questions: check the literal answer (numbers normalized)
  if (topic?.answer) {
    // extract the first number — tolerates units like "km/h" or "₹540"
    const norm = (s: string): string => {
      const m = s.replace(/₹/g, "").match(/-?\d+(\.\d+)?/);
      return m ? m[0] : "";
    };
    correct = norm(trimmed) === norm(topic.answer);
    res = {
      score: correct ? 90 : 15,
      conceptHits: correct ? pending.concepts.length : 0,
      conceptTotal: pending.concepts.length,
      missed: correct ? [] : ["correct-answer"],
      words: trimmed.split(/\s+/).filter(Boolean).length,
      concrete: false,
    };
  }

  session.answers.push({
    question: pending.prompt,
    day: topic?.day ?? 0,
    title: topic?.title ?? "",
    level: topic?.level ?? "basic",
    score: res.score,
    conceptsHit: res.conceptHits,
    conceptsTotal: res.conceptTotal,
    missed: res.missed,
    words: res.words,
    kind: pending.kind === "followup" ? "followup" : "main",
    followUpKind: pending.followUpKind,
  });
  session.questionsAsked += 1;
  session.updatedAt = Date.now();

  // ---- round mode: aptitude answers reveal the answer, then move on ----
  if (topic?.round) {
    if (pending.kind === "followup") return advance(session);
    if (topic.answer) return askReveal(session, topic, correct);
    return advance(session);
  }

  // ---- decide the next action ----
  if (pending.kind === "followup") {
    // one follow-up per topic is enough — move on
    return advance(session);
  }

  const band = qualityBand(res.score);
  if (band === "weak" && session.followUpDepth < 1) {
    return askFollowUp(session, "dig");
  }
  if (band === "solid" && session.followUpDepth < 1) {
    return askFollowUp(session, "dig");
  }
  if (band === "strong" && session.followUpDepth < 1 && session.turnCount % 2 === 0) {
    return askFollowUp(session, "stretch");
  }
  return advance(session);
}
