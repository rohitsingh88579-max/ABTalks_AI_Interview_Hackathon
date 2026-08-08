/**
 * Group discussion — the candidate discusses one topic with a panel of four
 * AI discussants (moderator / tech lead / devil's advocate / product). Like
 * the interview engine it is fully deterministic and offline-capable: each
 * panelist builds on the candidate's last point using stance templates, and
 * after three rounds the moderator summarizes the discussion and gives the
 * candidate structured feedback.
 *
 * API (server.ts):
 *   GET  /api/group-topics        → { topics, panelists }
 *   POST /api/group-discussion
 *     start    : { sessionId, topic? }            → panelist 1 opens
 *     continue : { sessionId, message }           → next panelist responds
 *     response : { reply, done, feedback?, meta: { kind: "gd", speaker, round, topicTitle } }
 */
import type { GDPanelist, GDSession, GDTopic, InterviewFeedback } from "./types.ts";

export const PANELISTS: GDPanelist[] = [
  {
    id: "aarav",
    name: "Aarav",
    role: "Moderator · keeps the discussion structured",
    emoji: "🧑‍💼",
    color: "#7c6cff",
    stance: "moderator",
  },
  {
    id: "priya",
    name: "Priya",
    role: "Tech Lead · pushes the technical angle",
    emoji: "👩‍💻",
    color: "#22d3ee",
    stance: "tech",
  },
  {
    id: "rohan",
    name: "Rohan",
    role: "Devil's advocate · challenges every point",
    emoji: "🧑‍🔧",
    color: "#fbbf24",
    stance: "contrarian",
  },
  {
    id: "meera",
    name: "Meera",
    role: "Product & market · users, cost, impact",
    emoji: "👩‍🎓",
    color: "#34d399",
    stance: "product",
  },
];

export const GD_TOPICS: GDTopic[] = [
  {
    id: "ai-jobs",
    title: "Will AI replace software engineers?",
    hint: "Think automation vs new roles, quality, and who stays in control.",
  },
  {
    id: "rag-finetune",
    title: "RAG vs fine-tuning — which should enterprises choose?",
    hint: "Compare cost, freshness, hallucination, and when each wins.",
  },
  {
    id: "remote",
    title: "Remote work vs office — which is the future?",
    hint: "Productivity, culture, mentoring, and work-life balance.",
  },
  {
    id: "ai-hiring",
    title: "Should AI be used to screen job candidates?",
    hint: "Fairness, bias, efficiency, and the human-in-the-loop.",
  },
  {
    id: "healthcare-ai",
    title: "AI in healthcare: promise vs risk",
    hint: "Accuracy, accountability, cost, and who takes responsibility.",
  },
  {
    id: "data-privacy",
    title: "Data privacy vs convenience — where's the line?",
    hint: "Personalization vs surveillance, regulation, and consent.",
  },
  {
    id: "exams",
    title: "Should exams be replaced by continuous assessment?",
    hint: "Pressure, fairness, rote learning vs consistent evaluation.",
  },
  {
    id: "social-media",
    title: "Is social media doing more harm than good?",
    hint: "Connection, misinformation, mental health, and regulation.",
  },
  {
    id: "startup-vs-corp",
    title: "Startups vs established companies — where should talent go?",
    hint: "Learning, risk, stability, ownership, and long-term growth.",
  },
  {
    id: "ai-education",
    title: "Is AI making education easier or lazier?",
    hint: "Personalized learning, cheating, critical thinking, and teachers.",
  },
];

const GD_TTL_MS = 3 * 60 * 60 * 1000;
const gdSessions = new Map<string, GDSession>();

export function findTopic(id?: string): GDTopic {
  if (id) {
    const t = GD_TOPICS.find((x) => x.id === id);
    if (t) return t;
  }
  return GD_TOPICS[Math.floor(Math.random() * GD_TOPICS.length)] as GDTopic;
}

export function getGDSession(sessionId: string): GDSession | undefined {
  const s = gdSessions.get(sessionId);
  if (s && Date.now() - s.updatedAt > GD_TTL_MS) gdSessions.delete(sessionId);
  return s;
}

/* ------------------------------------------------------------------ */
/* Templates                                                           */
/* ------------------------------------------------------------------ */

const OPENERS: Record<string, string> = {
  moderator: "Good morning, everyone. Let me open the discussion with a clear question: {topic}. I'd say the answer is never black and white — the real question is how we handle the trade-offs. {name}, I'd love your take first.",
  tech: "From where I sit, the interesting part is technical feasibility. On {topic}, I think the practical constraints matter more than the ideology — what can we actually build and operate reliably? {name}, what's your view?",
  contrarian: "I'm going to push back a little before we all agree. On {topic}, most people assume the obvious answer — but I'd argue the opposite is closer to the truth. {name}, defend your position — what's the strongest case for your side?",
  product: "Let me bring it back to people. Whatever we decide on {topic}, the winners will be whoever delivers real value to real users at a cost they'll pay. {name}, how does your view hold up for the average user?",
};

const BUILDERS: Record<string, string> = {
  moderator: "That's a fair point, {name}. Let's build on it — if we accept what you just said, then the next question becomes: what do we do about it? {last}, does that change your view?",
  tech: "I want to zoom into the technical detail of what {name} just raised. In practice, on {topic}, the thing that actually breaks is usually… well, let me hear your take first, {name}.",
  contrarian: "{name}, I disagree with the last point, and here's why: it sounds good in theory but ignores how people actually behave. On {topic}, the evidence points the other way. {name}, convince me otherwise.",
  product: "{name} made a strong point. Now let me ask the uncomfortable question no one has raised yet — on {topic}, who pays for this, and who gets left out? {name}, what's your answer?",
};

const DEEPENERS: Record<string, string> = {
  moderator: "We're in the final stretch of this discussion on {topic}. Let me ask the closing question — if you had to advise a decision-maker today, what is the ONE thing they should act on? {name}?",
  tech: "Last technical thought from me — the teams that win on {topic} won't be the ones with the fanciest tools, but the ones with the best feedback loops. {name}, agree or disagree?",
  contrarian: "I'll close my side by conceding one thing and challenging another. On {topic}, I concede the obvious benefits — but I still believe the risks are underestimated. {name}, final word from you?",
  product: "To close from my side — on {topic}, the difference between a fad and a durable shift is whether it measurably helps the end user. {name}, does your position survive that test?",
};

const pick = (list: string[], seed: number): string => list[seed % list.length] as string;

function panelistFor(index: number): GDPanelist {
  return PANELISTS[index % PANELISTS.length] as GDPanelist;
}

function echoOf(text: string): string {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length <= 12) return text;
  return words.slice(0, 12).join(" ") + "…";
}

function stanceLine(p: GDPanelist, topic: GDTopic, name: string, round: number, seed: number): string {
  const template = round === 1 ? OPENERS[p.stance] : round === 2 ? BUILDERS[p.stance] : DEEPENERS[p.stance];
  return (template as string)
    .replaceAll("{topic}", `“${topic.title}”`)
    .replaceAll("{name}", name)
    .replaceAll("{last}", PANELISTS[(PANELISTS.indexOf(p) + PANELISTS.length - 1) % PANELISTS.length]?.name ?? "");
}

/* ------------------------------------------------------------------ */
/* Session lifecycle                                                   */
/* ------------------------------------------------------------------ */

export function createGDSession(sessionId: string, topicId?: string): GDSession {
  const session: GDSession = {
    sessionId,
    topic: findTopic(topicId),
    round: 1,
    speakerIndex: 0,
    contributions: [],
    turnCount: 0,
    done: false,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  gdSessions.set(sessionId, session);
  return session;
}

export function deleteGDSession(sessionId: string): void {
  gdSessions.delete(sessionId);
}

/** Name the candidate is addressed by — short & friendly. */
function callerName(): string {
  return "candidate";
}

export function startGroupDiscussion(sessionId: string, topicId?: string): {
  reply: string;
  done: boolean;
  meta: Record<string, unknown>;
} {
  const session = createGDSession(sessionId, topicId);
  const speaker = panelistFor(0);
  const line = stanceLine(speaker, session.topic, callerName(), 1, session.turnCount);
  const reply = `${speaker.emoji} ${speaker.name} (${speaker.role}): ${line}`;
  session.updatedAt = Date.now();
  return {
    reply,
    done: false,
    meta: {
      kind: "gd",
      speaker: { id: speaker.id, name: speaker.name, role: speaker.role, emoji: speaker.emoji, color: speaker.color },
      round: session.round,
      topicTitle: session.topic.title,
    },
  };
}

/** Build the closing summary + candidate feedback once the discussion wraps. */
function buildGDFeedback(session: GDSession): InterviewFeedback {
  const words = session.contributions.reduce((s, c) => s + c.text.split(/\s+/).filter(Boolean).length, 0);
  const turns = session.contributions.length;
  const avgLen = turns > 0 ? Math.round(words / turns) : 0;

  const strong = words >= 120 || (turns >= 3 && avgLen >= 30);
  const structured = session.contributions.some((c) => /first|second|third|firstly|lastly|in conclusion|on the other hand/i.test(c.text));
  const rebutted = session.contributions.some((c) => /disagree|but|however|i'd argue|not necessarily|push back/i.test(c.text));
  const exemplified = session.contributions.some((c) => /example|for instance|for example|i saw|in practice|case/i.test(c.text));

  const strengths: string[] = [];
  if (strong) strengths.push(`Substantial participation — ${words} words across ${turns} contribution(s), showing you can hold the floor without rambling.`);
  if (structured) strengths.push("You structured your points (firstly/secondly/on the other hand), which makes you easy to follow in a real GD.");
  if (rebutted) strengths.push("You engaged with other viewpoints instead of just repeating your own — that's exactly what evaluators look for in pushback.");
  if (exemplified) strengths.push("You grounded arguments in examples, which turns abstract claims into persuasive points.");
  if (strengths.length === 0) strengths.push("You participated in the discussion — building on that with structure and examples will make your points land harder.");

  const gaps: string[] = [];
  if (turns < 3) gaps.push("You spoke fewer than three times — in a real GD, silence is scored as absence; aim to contribute in every round.");
  if (avgLen > 0 && avgLen < 25) gaps.push(`Your contributions averaged only ${avgLen} words — short inputs don't give the panel enough to evaluate.`);
  if (!structured) gaps.push("Your points lacked clear structure — practice the 'point, reason, example' pattern so your argument is easy to follow.");
  if (!rebutted) gaps.push("You didn't directly engage with the panel's counterpoints — try explicitly agreeing, refuting, or building on the previous speaker.");
  if (gaps.length === 0) gaps.push("Watch your delivery — pace, eye contact, and not interrupting other speakers matter as much as content.");

  const next: string[] = [
    "Practice the 90-second opening: state your stance, give two reasons, and one concrete example — then invite the next speaker.",
    "In your next GD, deliberately take a side opposite to your instinct once, to practice structured disagreement.",
    "Collect 3–4 real-world examples per hot topic (AI, remote work, privacy) so you never reach for generic statements.",
    "Rehearse the closing: if asked to summarize, compress the whole discussion into three bullet points and name who contributed what.",
  ];

  const summary = `You took part in a ${session.round}-round group discussion on “${session.topic.title}” with four panelists (moderator, tech lead, devil's advocate, product). You spoke ${turns} time(s) (${words} words total). ${strong ? "This was a strong, engaged performance." : "There's clear room to build a stronger presence — the gaps below tell you exactly where."} In a real GD, evaluators score participation, structure, rebuttal, and examples — not just how much you talk.`;

  return { summary, strengths, gaps, next };
}

export function continueGroupDiscussion(sessionId: string, message: string): {
  reply: string;
  done: boolean;
  feedback?: InterviewFeedback;
  meta: Record<string, unknown>;
} {
  const session = getGDSession(sessionId);
  if (!session) {
    return {
      reply: "I don't have a group discussion session for that ID. Start one with { sessionId, topic? }.",
      done: false,
      meta: { kind: "gd", speaker: null },
    };
  }
  if (session.done) {
    return {
      reply: "This discussion has already concluded. Start a new session to discuss another topic.",
      done: true,
      feedback: session.feedback,
      meta: { kind: "gd", speaker: null },
    };
  }

  const trimmed = message.trim();
  session.turnCount += 1;
  session.updatedAt = Date.now();

  if (trimmed.length > 0) {
    session.contributions.push({ speaker: "candidate", text: trimmed });
  }

  // Candidate can ask to wrap early ("conclude", "end", "summarize").
  const wrapRequested = /^(conclude|end|summar|wrap|finish|close)\b/i.test(trimmed);
  const finalRoundDone = session.round >= 3 && session.speakerIndex === PANELISTS.length - 1;

  // Advance to the next speaker (rounds increment when we wrap past the last panelist).
  session.speakerIndex += 1;
  if (session.speakerIndex >= PANELISTS.length) {
    session.speakerIndex = 0;
    session.round += 1;
  }

  const speaker = panelistFor(session.speakerIndex);
  const echo = echoOf(trimmed);

  if (wrapRequested || finalRoundDone) {
    session.done = true;
    const feedback = buildGDFeedback(session);
    session.feedback = feedback;
    const summaryLine = trimmed.length > 0
      ? `Noted — let's wrap it there. You've made your points, ${echo.length > 0 ? `and your last contribution (“${echo}”)` : ""} was on record.`
      : "Time's up — let's wrap it there.";
    const reply = `${PANELISTS[0]?.emoji} ${PANELISTS[0]?.name} (${PANELISTS[0]?.role}): ${summaryLine} Here's the summary of today's discussion on “${session.topic.title}”:\n\n• Priya emphasised the technical feasibility and what's practical to build.\n• Rohan challenged the consensus and argued the risks are understated.\n• Meera anchored the debate in user value, cost, and who gets left out.\n\n${feedback.summary}`;
    return { reply, done: true, feedback, meta: { kind: "gd", speaker: { id: PANELISTS[0]?.id, name: PANELISTS[0]?.name, role: PANELISTS[0]?.role, emoji: PANELISTS[0]?.emoji, color: PANELISTS[0]?.color }, round: session.round, topicTitle: session.topic.title } };
  }

  let line = stanceLine(speaker, session.topic, callerName(), Math.min(session.round, 3), session.turnCount + session.speakerIndex);
  if (echo.length > 0) {
    // Weave the candidate's actual words in so it feels like a real back-and-forth.
    line = `${line} And to pick up on your point — “${echo}” — that's exactly the kind of angle we need on the table.`;
  }
  const reply = `${speaker.emoji} ${speaker.name} (${speaker.role}): ${line}`;
  return {
    reply,
    done: false,
    meta: {
      kind: "gd",
      speaker: { id: speaker.id, name: speaker.name, role: speaker.role, emoji: speaker.emoji, color: speaker.color },
      round: session.round,
      topicTitle: session.topic.title,
    },
  };
}
