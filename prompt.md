# AI Interview Agent — Hackathon Challenge

## The Situation

The AI Cohort is a 31-day enterprise AI engineering program covering modern AI
topics including:

- Retrieval-Augmented Generation (RAG)
- Vector Databases
- Prompt Engineering
- Agentic AI
- Model Context Protocol (MCP)
- AI Deployment
- Production AI Systems

After completing the cohort, learners should be able to confidently explain the
systems they built and the engineering decisions behind them. However,
preparing for technical interviews and effectively communicating this knowledge
remains one of the biggest challenges.

**Your task is to build an AI Interview Agent that conducts personalized
technical interviews based on a candidate's learning journey throughout the
cohort.**

## Your Challenge

Design and build an AI agent capable of conducting a realistic, multi-turn
technical interview. The interview should:

- Assess the candidate's understanding of the concepts they have completed.
- Adapt naturally throughout the conversation.
- Ask intelligent follow-up questions.
- Maintain context across the interview.
- Provide actionable feedback at the end.

The overall experience should resemble a real technical interview rather than a
scripted questionnaire.

## What You're Given

Every team will receive the following resources:

1. **Curriculum** — a structured JSON containing the complete 31-day AI Cohort
   curriculum, including modules, daily topics, learning objectives, and tools
   used throughout the program. (In this repo: `data/curriculum.json`)
2. **Candidate Profiles** — a collection of candidate profiles describing each
   participant's progress through the cohort, including completed missions,
   attempts, skipped topics, and learning signals. (In this repo:
   `data/candidates.json`)
3. **Technical Specification** — a separate document defining the required API
   contract, submission requirements, and request/response formats.

## Minimum Requirements

Your solution must:

- Conduct a conversational technical interview.
- Ask a minimum of 8 questions covering at least 4 different curriculum days.
- Generate follow-up questions based on previous responses.
- Maintain conversation context throughout the interview.
- Produce structured feedback at the end of the interview.
- Expose the required HTTP endpoint defined in the Technical Specification.

You are free to choose any:

- AI models
- Frameworks
- Agent orchestration strategy
- Retrieval pipeline
- System architecture

## Out of Scope

The following are not required:

- Voice interaction
- User authentication
- Persistent user accounts
- Long-term conversation history
- Mobile applications

## Notes

- All curriculum and candidate data provided for this challenge are synthetic
  and intended solely for the hackathon.
- Teams may use any AI models, agent frameworks, vector databases, or
  supporting technologies.
- Creativity in interview flow, reasoning, interaction design, and overall user
  experience is highly encouraged.

---

## This Submission

### How the minimum requirements are met

| Requirement | Where |
|---|---|
| Conversational multi-turn interview | `src/engine.ts` — adaptive turn state machine (question → follow-up → next) |
| 8+ questions across 4+ days | `src/planner.ts` picks topics from ≥4 curriculum days; question count 8–20 |
| Follow-ups based on previous responses | `src/engine.ts` + `src/questionBank.ts` score each answer and branch |
| Conversation context | Session store keyed by `sessionId` (`src/server.ts`) |
| Structured feedback | `src/feedback.ts` — per-day scores, strengths, gaps, next steps |
| HTTP endpoint | `POST /api/interview` (see contract below) |

### Implemented HTTP API contract

| Method | Route | Body | Purpose |
|---|---|---|---|
| `POST` | `/api/interview` | `{ "sessionId": string, "candidate"?: Candidate, "options"?: Options, "message"?: string }` | Start a session (no `message`) or continue it (`message` = candidate answer) |
| `GET` | `/api/curriculum` | — | Full 31-day curriculum (Courses tab) |
| `GET` | `/api/companies` | — | Company profiles for company-style interviews |
| `GET` | `/api/rounds` | — | Indian non-technical round definitions |
| `GET` | `/api/group-topics` | — | Group discussion topic list |
| `POST` | `/api/group-discussion` | `{ "sessionId": string, "topic": string, "message"?: string }` | Start/continue a 4-panelist group discussion |
| `POST` | `/api/tts` | `{ "text": string, "voiceId": string }` | ElevenLabs text-to-speech proxy (optional) |
| `GET` | `/api/health` | — | Health check |

`Options` includes: `questionCount` (8–20), `difficulty` (`easy`/`balanced`/`hard`),
`company` (e.g. `amazon`), `role`, and `round` (`hr`/`aptitude`/`gd`/`behavioral`/
`case`/`communication`) for Indian Rounds.

### Feature highlights

- Voice interviewers (Ava/Alex) with browser TTS or ElevenLabs, plus a 🎤
  dictation answer input
- Company-wise interview styles (Amazon, Google, Meta, Microsoft, Apple,
  Netflix, OpenAI, Uber, LinkedIn, IBM) with behavioral openers and "why us"
  closers
- Group discussion with 4 AI panelists on 15 topics
- Indian non-technical rounds (HR, Aptitude, GD, Behavioral, Case, Communication)
- Proctor cheating detection (tab-switch, paste/copy, fast answers) with
  kick-out at 5 flags or abuse/refusal, and an integrity report in feedback
- Live video call with the interviewer avatar (webcam + mic with audio meter)
- Light / dark / high-contrast themes
- Custom "My Profile" — set your own progress, skips, attempts, question count,
  and difficulty
