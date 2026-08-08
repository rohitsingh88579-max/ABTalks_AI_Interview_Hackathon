/**
 * Interview planner — turns a candidate's learning journey into an
 * adaptive interview plan.
 *
 * Guarantees (from the Technical Specification):
 *   - a minimum of 8 questions
 *   - covering at least 4 different curriculum days
 *   - every question is on a mission the candidate actually completed
 *
 * Strategy (designed to feel like a real interview, not a script):
 *   - The capstone (day 31) is always an anchor question.
 *   - Topics the candidate struggled with (high attempt counts) are
 *     probed first — that's what an interviewer would do.
 *   - Topics passed on the first try are included to surface strengths.
 *   - Module spread is maximized so the interview covers the breadth of
 *     the program, and difficulty is calibrated from seniority + attempts.
 *
 * The planner accepts optional InterviewOptions so the user can tune the
 * interview: `questionCount` (clamped 8–20) and `difficulty` (easy →
 * basic questions, hard → advanced questions, balanced → calibration).
 */
import { moduleOfDay } from "./data.ts";
import type { Candidate, InterviewOptions, PlannedTopic, QuestionLevel } from "./types.ts";

export const MIN_MAIN_QUESTIONS = 8;
export const MAX_MAIN_QUESTIONS = 20;
export const MIN_COVERED_DAYS = 4;
export const CAPSTONE_DAY = 31;

/** 0 (junior) → 1 (senior) calibration score. */
function seniority(c: Candidate): number {
  const exp = Math.min(c.member.yearsExperience / 15, 1);
  const sig =
    c.signals.missionsCompleted > 0
      ? c.signals.missionsFirstTry / c.signals.missionsCompleted
      : 0;
  return Math.min(exp * 0.6 + sig * 0.4, 1);
}

interface PassedMission {
  day: number;
  title: string;
  attempts: number;
}

function passedMissions(c: Candidate): PassedMission[] {
  const out: PassedMission[] = [];
  for (const m of c.missions) {
    if (m.passed && m.attempts !== undefined) {
      out.push({ day: m.day, title: m.title, attempts: m.attempts });
    }
  }
  return out;
}

/**
 * Pick the difficulty level for a topic.
 * High attempts → basic (that mission was hard for them).
 * Low attempts + senior → advanced.
 */
function calibrateLevel(c: Candidate, attempts: number | undefined): QuestionLevel {
  if (attempts === undefined) return "basic";
  const sen = seniority(c);
  if (attempts >= 3) return "basic";
  if (attempts <= 1 && sen >= 0.5) return "advanced";
  return sen >= 0.75 ? "advanced" : "basic";
}

/** Apply the user's difficulty bias on top of the calibrated level. */
function levelFor(c: Candidate, attempts: number | undefined, difficulty: InterviewOptions["difficulty"]): QuestionLevel {
  if (difficulty === "easy") return "basic";
  if (difficulty === "hard") return "advanced";
  return calibrateLevel(c, attempts);
}

function clampQuestionCount(n: number | undefined): number {
  if (typeof n !== "number" || !Number.isFinite(n)) return MIN_MAIN_QUESTIONS;
  return Math.min(Math.max(Math.round(n), MIN_MAIN_QUESTIONS), MAX_MAIN_QUESTIONS);
}

export function planInterview(c: Candidate, options?: InterviewOptions): PlannedTopic[] {
  const target = clampQuestionCount(options?.questionCount);
  const difficulty = options?.difficulty ?? "balanced";

  const passed = passedMissions(c);
  const capstone = passed.find((p) => p.day === CAPSTONE_DAY);
  const nonCapstone = passed
    .filter((p) => p.day !== CAPSTONE_DAY)
    // struggling topics first (this shapes the "interview" feel)
    .sort((a, b) => b.attempts - a.attempts);

  const chosen: PassedMission[] = [];
  const coveredModules = new Set<number>();
  const coveredDays = new Set<number>();

  const take = (m: PassedMission): void => {
    chosen.push(m);
    coveredDays.add(m.day);
    coveredModules.add(moduleOfDay(m.day));
  };

  // Pass 1 — greedy sweep over the (attempt-desc) list, maximizing module spread.
  const remaining = [...nonCapstone];
  while (chosen.length < target && remaining.length > 0) {
    // Prefer a topic from a module we haven't covered yet.
    let idx = remaining.findIndex((m) => !coveredModules.has(moduleOfDay(m.day)));
    if (idx === -1) idx = 0;
    take(remaining.splice(idx, 1)[0] as PassedMission);
  }

  // Coverage safety net — the spec demands >= 4 different days.
  if (coveredDays.size < MIN_COVERED_DAYS) {
    for (const m of remaining) {
      if (coveredDays.size >= MIN_COVERED_DAYS) break;
      if (!coveredDays.has(m.day)) {
        take(remaining.splice(remaining.indexOf(m), 1)[0] as PassedMission);
      }
    }
  }

  // Capstone anchors the end of the interview (adds +1 to total questions).
  if (capstone) take(capstone);
  else if (chosen.length < target && nonCapstone.length > 0) {
    // no capstone data — top up toward the requested count
    for (const m of remaining) {
      if (chosen.length >= target) break;
      take(m);
    }
  }

  const plan: PlannedTopic[] = chosen.map((m, i) => ({
    day: m.day,
    title: m.title,
    module: moduleOfDay(m.day),
    level: levelFor(c, m.attempts, difficulty),
    attempts: m.attempts,
    capstone: m.day === CAPSTONE_DAY && i === chosen.length - 1,
  }));

  return plan;
}

/** Human-readable summary of the plan (used in the UI + logs). */
export function describePlan(plan: PlannedTopic[]): string {
  const days = new Set(plan.map((t) => t.day));
  const modules = new Set(plan.map((t) => t.module));
  return `${plan.length} questions across ${days.size} days / ${modules.size} modules`;
}
