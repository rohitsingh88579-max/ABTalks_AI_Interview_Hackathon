# PROMPTS.md — AI-Assisted Build Trail

This repo was **vibe-coded** end-to-end with an AI coding agent (Buffy/Codebuff
in the Freebuff desktop app). This file is the exported prompt trail — the
chronological user prompts that drove every feature — so the build can be
verified as genuinely AI-assisted.

All prompts below are verbatim user requests from the single continuous build
session. Each is followed by what the agent produced in response.

---

## 1. The original challenge (kickoff)

> The Situation — The AI Cohort is a 31-day enterprise AI engineering program…
> Your task is to build an AI Interview Agent that conducts personalized
> technical interviews based on a candidate's learning journey throughout the
> cohort… Minimum Requirements: conversational interview, 8+ questions across
> 4+ days, follow-ups, conversation context, structured feedback, required HTTP
> endpoint. (Full prompt in `prompt.md`.)
>
> Attached: Curriculum JSON, Candidate Profiles, Technical Specification.

**Built:** the complete `ai-interview-agent` — zero-dependency TypeScript
server (`src/server.ts`, `src/engine.ts`, `src/planner.ts`, `src/questionBank.ts`,
`src/scoring.ts`, `src/feedback.ts`, `src/data.ts`, `src/types.ts`) + chat UI
(`public/`), serving the 20 roster candidates, adaptive interviews, follow-ups,
per-day scoring, and structured feedback over `POST /api/interview`.

## 2. Voice + avatars

> "Enhance this with a voice assistane, i.e. connect it with Eleven Labs and
> also add a virtual avatar of a male and a female interviewer for practice"

**Built:** `src/tts.ts` + `POST /api/tts` ElevenLabs proxy (browser
speechSynthesis fallback), Ava (female) / Alex (male) animated interviewer
avatars with speaking state machine, voice picker, 🔊 TTS toggle.

## 3. Courses tab + My Profile

> "Make it so that I can also view and learn the course that is make a new tab
> for courses and also add so that I can enter my own personal information
> including details like which courses I have skipped and which courses I have
> passed and on how many tries also add a section for selecting the amount of
> questions and difficulty level"

**Built:** 📚 Courses tab (`GET /api/curriculum`), 🧑 My Profile tab (custom
candidate: passed/skipped/failed per day + attempts, question count 8–20,
difficulty easy/balanced/hard), wired into `options`.

## 4. Speak answers + company-wise interviews

> "Make it so that I can Speak the answers and prepare another column for
> company wise interviews"

**Built:** 🎤 live dictation (Web Speech interim results, auto-submit ~0.9s
after silence), 🏢 Companies tab (10 companies, behavioral openers in company
style, "why us" closers, `options.company`/`options.role`, `GET /api/companies`).

## 5. Cheating detection + live video call

> "Also add Cheating detection and live video call feature"

**Built:** 🛡 Proctor module (tab-switch, focus-loss, paste/copy/cut,
sub-5s answers → flags, alert modals, verdict escalation, integrity report in
feedback) and 📹 live video call (ringing → connected, avatar clone as remote,
webcam self-view, mute/camera toggles, timer).

## 6. Kick-out, real camera/mic, group discussion, Indian rounds

> "Make a Kick out function and use it whenever the integrity flags reach the
> number 5 or the candidate abuses/refuses to answer and make the camera and
> microphone function usable also make Group discussion ai where the candidates
> discuss 1 topic with a group of 4 ai and also add indian non technical job
> interview round as options"

**Built:** kick-out (5 proctor flags or abuse/refusal → red KICKED OUT overlay
+ session end), call upgraded to real `audio: true` capture with live mic-level
meter and mic/camera indicators, 🎤 Group Discussion tab (`src/group.ts`, 4 AI
panelists — Aarav Sharma, Meera Iyer, Rohan Gupta, Ananya Rao — 15 topics,
closing summary + feedback; `GET /api/group-topics`, `POST /api/group-discussion`),
🇮🇳 Indian Rounds tab (`src/rounds.ts` — HR, Aptitude with answer checking,
Behavioral, Case, Communication, GD; `options.round`; `GET /api/rounds`).

## 7. Themes

> "Also add themes like light dark and high contrst"

**Built:** theme switcher — 🌙 Dark / ☀️ Light / 🔲 High contrast, all colors
as CSS variables via `data-theme` overrides on `:root`.

## 8. Packaging

> "save this folder as the name ABTalks_AI_Interview_Hackathon"

**Built:** clean copy of the project as `ABTalks_AI_Interview_Hackathon/`
(+ zip), `.gitignore` + `.env.example` for upload readiness.

## 9. Publishing

> "Upload this to github"

**Built:** `git init` + initial commit, SSH key setup, remote
`git@github.com:rohitsingh88579-max/ABTalks_AI_Interview_Hackathon.git`, pushed
`main`.

## 10. Challenge docs

> "areate prompt.md"

**Built:** `prompt.md` (full challenge + requirements mapping + API contract).

---

## Verification

- **Reproducibility:** `npm start` (Node ≥ 23.6, zero dependencies) runs the
  whole app; see `README.md` for details.
- **AI-assisted evidence:** every feature above was implemented in a live
  agent session with tool use (file edits, terminal verification, preview
  testing, code review) — no hand-written scaffold.
