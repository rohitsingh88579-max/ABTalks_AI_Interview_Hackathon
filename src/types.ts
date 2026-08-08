/**
 * Shared types for the AI Interview Agent.
 * Written with "erasable syntax only" so Node's native TypeScript
 * type-stripping can execute these files directly.
 */

/* ---------- Data types (curriculum + candidates) ---------- */

export interface CurriculumModule {
  n: number;
  title: string;
  days: number[];
}

export interface CurriculumDay {
  day: number;
  title: string;
  type: string;
  tools: string[];
  objectives: string[];
}

export interface Curriculum {
  cohort: string;
  modules: CurriculumModule[];
  days: CurriculumDay[];
}

export interface Mission {
  day: number;
  title: string;
  passed?: boolean;
  skipped?: boolean;
  attempts?: number;
}

export interface Member {
  id: string;
  name: string;
  jobRole: string;
  yearsExperience: number;
  education: string;
  status: string;
}

export interface Signals {
  commitDays: number;
  missionsCompleted: number;
  missionsFirstTry: number;
}

export interface Candidate {
  member: Member;
  missions: Mission[];
  signals: Signals;
}

/* ---------- Question bank ---------- */

export type QuestionLevel = "basic" | "advanced";

/** Interview tuning requested by the user (optional; defaults are balanced). */
export type InterviewDifficulty = "easy" | "balanced" | "hard";

export interface InterviewOptions {
  /** number of main questions — clamped to 8..20 by the planner (default 8) */
  questionCount?: number;
  /** difficulty bias: easy → basic questions, hard → advanced, balanced → calibrated */
  difficulty?: InterviewDifficulty;
  /** company interview mode — a company id from companies.json */
  company?: string;
  /** job title being interviewed for (used in company intros) */
  role?: string;
  /** Indian non-technical round mode — a round id from rounds.ts (HR, aptitude, …) */
  round?: string;
}

/* ---------- Company interview mode ---------- */

export interface CompanyQuestion {
  prompt: string;
  concepts: string[];
}

export interface CompanyInfo {
  id: string;
  name: string;
  emoji: string;
  accent: string;
  tagline: string;
  focus: string[];
  intro: string;
  behavioral: CompanyQuestion[];
  closing: string;
}

export interface QuestionVariant {
  prompt: string;
  concepts: string[];
}

export interface FollowUp {
  /** trigger: 'dig' — candidate was weak; 'stretch' — candidate was strong */
  kind: "dig" | "stretch";
  prompt: string;
  concepts: string[];
}

export interface DayQuestion {
  day: number;
  title: string;
  basic: QuestionVariant;
  advanced: QuestionVariant;
  followUps: {
    dig: FollowUp;
    stretch: FollowUp;
  };
}

/* ---------- Interview engine ---------- */

export interface PlannedTopic {
  day: number;
  title: string;
  module: number;
  level: QuestionLevel;
  /** signals.attempts on the mission; undefined if not a passed mission */
  attempts?: number;
  /** is this the capstone anchor topic? */
  capstone?: boolean;
  /** custom question text (used by company behavioral topics instead of the question bank) */
  prompt?: string;
  /** concepts used to score the custom question */
  concepts?: string[];
  /** is this a company behavioral topic (day 0, not part of the curriculum)? */
  company?: boolean;
  /** exact expected answer for aptitude-style round questions (compared loosely, numbers normalized) */
  answer?: string;
  /** explanation revealed after an aptitude question is answered */
  explanation?: string;
  /** belongs to an Indian non-technical round (HR / aptitude / case / …) */
  round?: boolean;
}

export interface AnswerRecord {
  question: string;
  day: number;
  title: string;
  level: QuestionLevel;
  score: number;
  conceptsHit: number;
  conceptsTotal: number;
  /** concepts from the question the answer missed (for actionable feedback) */
  missed: string[];
  words: number;
  kind: "main" | "followup";
  followUpKind?: "dig" | "stretch";
}

export interface ChatTurn {
  role: "interviewer" | "candidate";
  text: string;
  /** message metadata shown in the UI (question number, day, level) */
  meta?: {
    kind: "welcome" | "question" | "followup" | "ack" | "wrap" | "company" | "reveal" | "done";
    questionNumber?: number;
    totalQuestions?: number;
    day?: number;
    dayTitle?: string;
    level?: QuestionLevel;
  };
}

export interface PendingQuestion {
  prompt: string;
  concepts: string[];
  kind: "main" | "followup" | "wrap";
  followUpKind?: "dig" | "stretch";
  topicIndex: number;
}

export type SessionPhase = "intro" | "questioning" | "wrapup" | "done";

export interface InterviewSession {
  sessionId: string;
  candidate: Candidate;
  /** company interview mode (when options.company was set) */
  company?: CompanyInfo;
  /** Indian non-technical round mode (when options.round was set) */
  round?: InterviewRound;
  /** misconduct strikes (abuse / refusal to answer) */
  misconduct?: number;
  phase: SessionPhase;
  plan: PlannedTopic[];
  topicIndex: number;
  /** index into the plan that is the capstone/wrap main question */
  lastMainIndex: number;
  currentTopic: PlannedTopic | null;
  /** the question currently awaiting an answer */
  pending?: PendingQuestion;
  followUpDepth: number;
  questionsAsked: number;
  answers: AnswerRecord[];
  transcript: ChatTurn[];
  turnCount: number;
  createdAt: number;
  updatedAt: number;
  feedback?: InterviewFeedback;
}

export interface InterviewFeedback {
  summary: string;
  strengths: string[];
  gaps: string[];
  next: string[];
}

/* ---------- Indian non-technical interview rounds ---------- */

export interface RoundQuestion {
  prompt: string;
  /** exact expected answer (aptitude rounds) — compared loosely, numbers normalized */
  answer?: string;
  /** explanation revealed after the candidate answers */
  explanation?: string;
  /** concepts used to score open answers */
  concepts: string[];
}

export interface InterviewRound {
  id: string;
  name: string;
  emoji: string;
  accent: string;
  desc: string;
  /** how answers are judged */
  mode: "concept" | "aptitude" | "case";
  questions: RoundQuestion[];
}

/* ---------- Group discussion (4 AI panelists) ---------- */

export interface GDPanelist {
  id: string;
  name: string;
  role: string;
  emoji: string;
  color: string;
  /** one-word stance used by the generator templates */
  stance: "moderator" | "tech" | "contrarian" | "product";
}

export interface GDTopic {
  id: string;
  title: string;
  hint: string;
}

export interface GDSession {
  sessionId: string;
  topic: GDTopic;
  /** 1-based discussion round (each panelist speaks once per round) */
  round: number;
  /** index into PANELISTS of the next speaker */
  speakerIndex: number;
  /** candidate contributions so far */
  contributions: { speaker: string; text: string }[];
  turnCount: number;
  done: boolean;
  createdAt: number;
  updatedAt: number;
  feedback?: InterviewFeedback;
}

/* ---------- API contract (per Technical Specification) ---------- */

export interface StartRequest {
  sessionId: string;
  candidate: Candidate;
  /** optional interview tuning (question count + difficulty) */
  options?: InterviewOptions;
}

export interface TurnRequest {
  sessionId: string;
  message?: string;
}

export type InterviewRequest = StartRequest | TurnRequest;

export interface InterviewResponse {
  reply: string;
  done: boolean;
  feedback?: InterviewFeedback;
  /** extra UI metadata (not part of the required contract, but harmless) */
  meta?: ChatTurn["meta"];
}
