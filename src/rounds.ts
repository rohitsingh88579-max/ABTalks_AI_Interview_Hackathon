/**
 * Indian non-technical interview rounds.
 *
 * Every round is a curated question set that the engine drives like a normal
 * interview (adaptive scoring + structured feedback) but with no curriculum
 * dependency. Aptitude questions carry an exact `answer` + `explanation` —
 * the engine checks them literally and reveals the answer afterwards.
 *
 * Round ids are referenced via `options.round` in the interview API.
 */
import type { InterviewRound } from "./types.ts";

export const ROUNDS: InterviewRound[] = [
  {
    id: "hr",
    name: "HR Round",
    emoji: "🤝",
    accent: "#7c6cff",
    desc: "The classic Indian HR interview — about you, your background, salary expectations, and cultural fit.",
    mode: "concept",
    questions: [
      {
        prompt:
          "Tell me about yourself — your background, what you've worked on, and why you're here today.",
        concepts: ["experience", "skills", "passion", "career", "learn"],
      },
      {
        prompt:
          "What are your biggest strengths and weaknesses? Be honest — and tell me what you do about the weakness.",
        concepts: ["strength", "weakness", "improve", "example", "aware"],
      },
      {
        prompt:
          "Where do you see yourself in five years? How does this role fit into that plan?",
        concepts: ["goal", "growth", "role", "learn", "career"],
      },
      {
        prompt:
          "Why do you want to work for this company? What do you know about us?",
        concepts: ["company", "culture", "product", "growth", "research"],
      },
      {
        prompt:
          "Tell me about a time you disagreed with your manager or a teammate. How did you handle it?",
        concepts: ["disagree", "communication", "respect", "resolve", "example"],
      },
      {
        prompt:
          "What are your salary expectations for this role, and how did you arrive at that number?",
        concepts: ["market", "range", "experience", "skills", "value"],
      },
      {
        prompt:
          "Why did you leave your last job, and why should we hire you over other candidates?",
        concepts: ["reason", "growth", "value", "strength", "fit"],
      },
      {
        prompt:
          "Tell me about a time you failed. What happened, and what did you learn from it?",
        concepts: ["fail", "learn", "example", "reflect", "growth"],
      },
      {
        prompt:
          "Are you comfortable with the notice period, relocation, and hybrid work expectations for this role?",
        concepts: ["notice", "relocation", "flexible", "commit", "role"],
      },
      {
        prompt:
          "Do you have any questions for us about the role, the team, or the company?",
        concepts: ["question", "team", "growth", "culture", "curious"],
      },
    ],
  },
  {
    id: "aptitude",
    name: "Aptitude Round",
    emoji: "🧮",
    accent: "#22d3ee",
    desc: "Quantitative & logical reasoning — speed and accuracy under time pressure, exactly like the written test.",
    mode: "aptitude",
    questions: [
      {
        prompt:
          "A train travels 60 km in 45 minutes. What is its speed in km/h?",
        answer: "80",
        explanation: "45 minutes is 0.75 hours, so speed = 60 / 0.75 = 80 km/h.",
        concepts: ["speed", "distance", "time"],
      },
      {
        prompt:
          "If 5 machines can produce 120 items in 4 hours, how many items will 10 machines produce in 8 hours?",
        answer: "480",
        explanation: "Rate per machine per hour = 120 / (5 × 4) = 6. So 10 machines × 8 hours × 6 = 480.",
        concepts: ["rate", "proportion", "work"],
      },
      {
        prompt:
          "The average of 5 numbers is 24. If one number is removed, the average becomes 22. What is the removed number?",
        answer: "32",
        explanation: "Sum of 5 = 120; sum of remaining 4 = 88; removed = 120 − 88 = 32.",
        concepts: ["average", "sum", "arithmetic"],
      },
      {
        prompt:
          "A shopkeeper sells an item for ₹540 at a 20% profit. What was the cost price in rupees?",
        answer: "450",
        explanation: "Selling price = cost × 1.2, so cost = 540 / 1.2 = ₹450.",
        concepts: ["profit", "percentage", "cost"],
      },
      {
        prompt:
          "In a row of students, Rahul is 7th from the left and 9th from the right. How many students are in the row?",
        answer: "15",
        explanation: "Total = position from left + position from right − 1 = 7 + 9 − 1 = 15.",
        concepts: ["position", "counting", "logical"],
      },
      {
        prompt:
          "A number when multiplied by 4 and then increased by 12 gives 60. What is the number?",
        answer: "12",
        explanation: "4x + 12 = 60 → 4x = 48 → x = 12.",
        concepts: ["equation", "algebra", "arithmetic"],
      },
      {
        prompt:
          "If 15 men can build a wall in 20 days, how many days will 25 men take to build the same wall?",
        answer: "12",
        explanation: "Work is constant: 15 × 20 = 25 × d → d = 300 / 25 = 12 days.",
        concepts: ["work", "inverse", "proportion"],
      },
      {
        prompt:
          "What comes next in the series: 2, 6, 12, 20, 30, ?",
        answer: "42",
        explanation: "Differences increase by 2 each step: +4, +6, +8, +10, so next is +12 → 42.",
        concepts: ["series", "pattern", "logical"],
      },
    ],
  },
  {
    id: "behavioral",
    name: "Behavioral / Attitude Round",
    emoji: "🧭",
    accent: "#34d399",
    desc: "Situational and attitude questions — how you behave under pressure, with people, and in ambiguity.",
    mode: "concept",
    questions: [
      {
        prompt:
          "Describe a situation where you had to work with a difficult teammate to meet a deadline. What did you do?",
        concepts: ["team", "conflict", "deadline", "communication", "example"],
      },
      {
        prompt:
          "Your manager gives you a task with unclear requirements and a tight deadline. How do you proceed?",
        concepts: ["clarify", "plan", "prioritize", "ask", "deliver"],
      },
      {
        prompt:
          "Tell me about a time you went above and beyond your job description. What motivated you?",
        concepts: ["initiative", "effort", "ownership", "example", "impact"],
      },
      {
        prompt:
          "How do you handle receiving critical feedback? Give me a concrete example.",
        concepts: ["feedback", "open", "improve", "example", "growth"],
      },
      {
        prompt:
          "You discover a mistake you made that could affect the team's delivery. What do you do?",
        concepts: ["own", "report", "fix", "honest", "learn"],
      },
      {
        prompt:
          "How do you prioritize when everything on your plate feels urgent? Walk me through your approach.",
        concepts: ["priority", "impact", "deadline", "communicate", "method"],
      },
      {
        prompt:
          "Tell me about a time you had to persuade someone senior to change their mind.",
        concepts: ["persuade", "data", "argument", "example", "result"],
      },
    ],
  },
  {
    id: "case",
    name: "Case Study / Problem-Solving",
    emoji: "🧩",
    accent: "#fbbf24",
    desc: "A structured business case — think out loud, structure your answer, and land on a decision.",
    mode: "case",
    questions: [
      {
        prompt:
          "A grocery chain's online orders have dropped 20% in two months. Walk me through how you'd diagnose the problem and what you'd do about it.",
        concepts: ["diagnose", "data", "customers", "price", "experience", "test"],
      },
      {
        prompt:
          "Your company wants to launch a budget food-delivery service. Structure how you'd assess whether it's a good idea.",
        concepts: ["market", "cost", "demand", "competition", "profit", "risk"],
      },
      {
        prompt:
          "A retail store wants to increase average bill value by 15%. Propose a plan — what levers would you pull?",
        concepts: ["bundle", "promotion", "loyalty", "pricing", "upsell", "measure"],
      },
      {
        prompt:
          "Estimate how many petrol pumps there are in a city like Mumbai. Walk me through your assumptions.",
        concepts: ["estimate", "assumption", "demand", "calculation", "logic"],
      },
      {
        prompt:
          "Your team's productivity has fallen since moving to hybrid work. How would you investigate and fix it?",
        concepts: ["measure", "process", "communication", "tools", "feedback", "culture"],
      },
    ],
  },
  {
    id: "communication",
    name: "Communication / English",
    emoji: "🗣️",
    accent: "#f87171",
    desc: "Spoken and written English — clarity, structure, and confidence. Answer in complete, well-organized sentences.",
    mode: "concept",
    questions: [
      {
        prompt:
          "Describe your current or most recent project in three sentences — what it is, your role, and the outcome.",
        concepts: ["project", "role", "outcome", "clear", "result"],
      },
      {
        prompt:
          "Explain a technical concept (like RAG or an API) to a non-technical colleague, as simply as you can.",
        concepts: ["simple", "analogy", "audience", "clear", "example"],
      },
      {
        prompt:
          "Tell me about your proudest achievement so far. Structure your answer with a clear beginning, middle, and end.",
        concepts: ["achievement", "story", "action", "result", "reflection"],
      },
      {
        prompt:
          "Summarize a recent news story or trend you found interesting in 3–4 sentences.",
        concepts: ["summary", "topic", "opinion", "clear", "concise"],
      },
      {
        prompt:
          "Give me a one-minute pitch for yourself — your background, strengths, and what you're looking for.",
        concepts: ["pitch", "strength", "background", "goal", "confident"],
      },
    ],
  },
  {
    id: "gd",
    name: "Group Discussion",
    emoji: "🎤",
    accent: "#a78bfa",
    desc: "Discuss one topic with a panel of four AI discussants — speak up, build on points, and handle pushback.",
    mode: "concept",
    questions: [],
  },
];

export function findRound(id: string): InterviewRound | undefined {
  return ROUNDS.find((r) => r.id === id);
}
