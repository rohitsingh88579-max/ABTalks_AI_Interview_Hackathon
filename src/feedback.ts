/**
 * Feedback generation — turns scored answers + the candidate's learning
 * signals into the structured `{ summary, strengths, gaps, next }` block
 * required by the Technical Specification.
 */
import { dayInfo } from "./data.ts";
import { qualityBand } from "./scoring.ts";
import type {
  AnswerRecord,
  Candidate,
  InterviewFeedback,
  Mission,
  PlannedTopic,
} from "./types.ts";

interface DayScore {
  day: number;
  title: string;
  scores: number[];
  avg: number;
  band: ReturnType<typeof qualityBand>;
  level: string;
  missed: Set<string>;
}

function aggregate(answers: AnswerRecord[], plan: PlannedTopic[]): DayScore[] {
  const map = new Map<number, DayScore>();
  for (const a of answers) {
    // company behavioral questions (day 0) aren't curriculum days — keep
    // per-day feedback focused on the actual curriculum
    if (a.day === 0) continue;
    let d = map.get(a.day);
    if (!d) {
      const p = plan.find((t) => t.day === a.day);
      d = {
        day: a.day,
        title: a.title,
        scores: [],
        avg: 0,
        band: "weak",
        level: p?.level ?? "basic",
        missed: new Set<string>(),
      };
      map.set(a.day, d);
    }
    d.scores.push(a.score);
    for (const m of a.missed) d.missed.add(m);
  }
  const out: DayScore[] = [];
  for (const d of map.values()) {
    d.avg = Math.round(d.scores.reduce((s, x) => s + x, 0) / d.scores.length);
    d.band = qualityBand(d.avg);
    out.push(d);
  }
  out.sort((a, b) => b.avg - a.avg);
  return out;
}

const skipOrFail = (m: Mission): m is Mission & { skipped?: true } =>
  Boolean(m.skipped || (m.passed === false));

export function buildFeedback(
  candidate: Candidate,
  plan: PlannedTopic[],
  answers: AnswerRecord[],
): InterviewFeedback {
  const byDay = aggregate(answers, plan);
  const name = candidate.member.name.split(" ")[0] ?? candidate.member.name;

  const strongDays = byDay.filter((d) => d.band === "strong");
  const weakDays = byDay.filter((d) => d.band === "weak");
  const gapDays = byDay.filter((d) => d.avg < 50);

  /* ---------- strengths ---------- */
  const strengths: string[] = [];
  for (const d of strongDays.slice(0, 3)) {
    const firstTry = plan.find((t) => t.day === d.day)?.attempts === 1;
    const tag = firstTry ? " — and you passed that mission on the first try" : "";
    strengths.push(
      `Strong grasp of ${d.title.toLowerCase()} (avg ${d.avg}/100)${tag}; you used the right vocabulary and explained the underlying reasoning.`,
    );
  }
  if (strengths.length === 0 && byDay.length > 0) {
    const best = byDay[0] as DayScore;
    strengths.push(
      `Most confident on ${best.title.toLowerCase()} (avg ${best.avg}/100) — with more practice this can become a headline strength.`,
    );
  }
  if (candidate.signals.missionsFirstTry >= candidate.signals.missionsCompleted * 0.6) {
    strengths.push(
      `Learning efficiency: ${candidate.signals.missionsFirstTry}/${candidate.signals.missionsCompleted} missions passed on the first attempt shows you absorb new material quickly.`,
    );
  } else if (candidate.member.yearsExperience >= 8) {
    strengths.push(
      `You communicated with confidence and grounded your answers in real engineering experience (${candidate.member.yearsExperience} years).`,
    );
  } else {
    strengths.push(
      `You stayed engaged through tough follow-up questions and recovered well when asked to go deeper.`,
    );
  }

  /* ---------- gaps ---------- */
  const gaps: string[] = [];
  for (const d of gapDays.slice(0, 3)) {
    const missed = [...d.missed].slice(0, 4).join(", ");
    gaps.push(
      `Shaky on ${d.title.toLowerCase()} (avg ${d.avg}/100) — answers missed key concepts like ${missed || "expected terminology"}.`,
    );
  }
  const skipped = candidate.missions.filter(skipOrFail);
  for (const m of skipped.slice(0, 3)) {
    const verb = m.skipped ? "skipped" : "did not pass";
    gaps.push(`${m.title} was ${verb} in the cohort, so you couldn't lean on it in the interview.`);
  }
  if (gaps.length === 0) {
    gaps.push(
      `No critical gaps surfaced in the topics covered — watch for shallow answers when interviewers push past the first explanation.`,
    );
  }

  /* ---------- next steps ---------- */
  const next: string[] = [];
  for (const d of weakDays.slice(0, 2)) {
    const info = dayInfo(d.day);
    const tools = info?.tools.slice(0, 3).join(", ");
    next.push(
      `Revisit ${d.title.toLowerCase()} — re-run the mission and practice explaining it out loud, touching on ${tools ?? "its core concepts"}.`,
    );
  }
  for (const m of skipped.filter((s) => s.skipped).slice(0, 2)) {
    next.push(`Close the ${m.title.toLowerCase()} gap so it doesn't surface in a real interview.`);
  }
  if (next.length === 0) {
    next.push(
      `Stress-test yourself with harder "what breaks in production?" variants of the questions you answered well.`,
    );
  }
  next.push(
    `Practice the 60-second "architecture story": pipeline → retrieval → grounding → memory → deployment, in plain words.`,
  );
  next.push(
    `For each completed mission, prepare one concrete example (a bug you hit, a trade-off you made) — interviewers remember stories, not definitions.`,
  );

  /* ---------- summary ---------- */
  const totalAsked = answers.length;
  const daysCovered = new Set(answers.map((a) => a.day).filter((d) => d > 0)).size;
  const overall = Math.round(answers.reduce((s, a) => s + a.score, 0) / answers.length);
  const band = qualityBand(overall);
  const bandPhrase =
    band === "strong"
      ? `a strong, interview-ready performance`
      : band === "solid"
        ? `a solid, developing performance with clear strengths`
        : `a limited performance that needs focused review before a real interview`;

  const summary = `${name} answered ${totalAsked} questions across ${daysCovered} curriculum days. Overall, this was ${bandPhrase} (average score ${overall}/100). The answers were scored against the core concepts of each mission while ${candidate.member.jobRole} knowledge and ${candidate.member.yearsExperience} years of experience were factored into difficulty calibration. Follow these strengths, gaps, and next steps to convert this practice run into a confident technical interview.`;

  return { summary, strengths, gaps, next };
}

/**
 * Feedback for Indian non-technical round sessions (HR / aptitude / case / …).
 * Aptitude rounds count literal correct answers; open rounds are concept-scored.
 */
export function buildRoundFeedback(
  candidate: Candidate,
  answers: AnswerRecord[],
  roundName: string,
  mode: string,
): InterviewFeedback {
  const name = candidate.member.name.split(" ")[0] ?? candidate.member.name;
  const total = answers.length;
  const overall = total > 0 ? Math.round(answers.reduce((s, a) => s + a.score, 0) / total) : 0;
  const band = qualityBand(overall);

  const strengths: string[] = [];
  const gaps: string[] = [];
  const next: string[] = [];

  if (mode === "aptitude") {
    const correct = answers.filter((a) => a.score >= 80).length;
    const acc = total > 0 ? Math.round((correct / total) * 100) : 0;
    strengths.push(
      acc >= 70
        ? `Strong accuracy — you solved ${correct}/${total} aptitude questions correctly (${acc}%).`
        : `You solved ${correct}/${total} questions correctly (${acc}%) — the foundations are there.`,
    );
    gaps.push(
      acc < 70
        ? `Accuracy is below the 70% bar most aptitude tests expect — review the explanations shown after each answer.`
        : `Watch your speed — accuracy is good, but real tests are timed and reward quick, confident arithmetic.`,
    );
    next.push(
      `Re-do the aptitude round targeting 8/8 — drill percentages, averages, and work-time problems until they're automatic.`,
    );
  } else {
    const best = answers[0];
    const worst = answers[answers.length - 1];
    if (best) strengths.push(`Your strongest answer was on “${best.question.slice(0, 70)}…” — you used the right structure and concrete detail.`);
    if (worst) gaps.push(`Your weakest area was “${worst.question.slice(0, 70)}…” — the answer missed key ideas like ${worst.missed.slice(0, 3).join(", ") || "specific structure"}.`);
    if (answers.length >= 5) strengths.push("You held a consistent, confident tone across the whole round — stamina matters in real HR/case rounds.");
    next.push(
      `Replay the ${roundName.replace(/ Round$/i, " round")} with a different question order and time-box each answer (2–3 minutes) to build pacing.`,
    );
    next.push(
      `For every question, practise the STAR-style skeleton: Situation → Task → Action → Result. Interviewers reward structure.`,
    );
  }

  if (strengths.length === 0) strengths.push("You attempted every question — that's the right starting point for this round.");
  if (gaps.length === 0) gaps.push("No critical gaps surfaced — keep practising with fresh questions and tighter time limits.");

  const bandPhrase =
    band === "strong"
      ? "a strong, interview-ready performance"
      : band === "solid"
        ? "a solid, developing performance"
        : "a limited performance that needs focused practice";

  const summary = `${name} completed the ${roundName.replace(/ Round$/i, " round")} with ${total} question(s) and scored ${overall}/100 overall — ${bandPhrase}. ${mode === "aptitude" ? "Aptitude rounds are scored on accuracy and speed, so review every explanation and re-attempt the round." : "Non-technical rounds reward structure and confidence as much as content — use the feedback below to sharpen both."}`;

  return { summary, strengths, gaps, next };
}


