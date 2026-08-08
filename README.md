# AI Interview Agent 🎙️

An adaptive, multi-turn **AI Interview Agent** for the 31-day AI Cohort. It runs
personalized technical interviews that probe what each candidate actually
learned, adapt follow-up questions to their answers, and finish with structured,
actionable feedback — plus **voice interviewers**: two animated avatars (Ava &
Alex) that speak each question via **ElevenLabs** (with a browser-TTS fallback)
and a **🎤 voice-input** mode.

Zero external dependencies — pure TypeScript run directly by Node 23.6+
(native type stripping). No `npm install`, no build step.

## Features

- **Adaptive interviews** — a deterministic planner selects topics from the
  candidate's own mission history (passed / failed / skipped / attempts) and
  calibrates difficulty from their learning signals. 9 questions across
  multiple days by default; always ≥ 8 questions across ≥ 4 days.
- **Intelligent follow-ups** — strong answers get harder follow-up probes;
  weak answers get grounding questions that check fundamentals without giving
  the answer away.
- **Context maintenance** — every session keeps a full transcript in memory
  (TTL 3h) so the interviewer can reference earlier answers.
- **Structured feedback** — `{ summary, strengths, gaps, next }` generated from
  scored answers, citing the specific concepts that were missed.
- **Voice interviewers** — pick Ava (female) or Alex (male), choose any
  ElevenLabs voice, and the avatar animates (mouth, blink, EQ bars, listening
  pulse) while speaking. **Speak your answers** with the 🎤 button: live
  dictation streams into the answer box as you talk, then auto-submits ~0.9s
  after you stop (editing cancels the auto-send).
- **Courses tab** — browse the full 31-day curriculum: 8 modules, expandable
  day cards with learning objectives and tools, plus live search.
- **My Profile tab** — enter your own details and mark each of the 31 days as
  passed (with attempt counts), failed, or skipped (with quick actions like
  “All passed · 1 try”), then start a personalized interview.
- **Interview settings** — choose the number of questions (8–20) and the
  difficulty (Easy / Balanced / Hard) before you start.
- **Companies tab** — practice an interview in the style of Amazon, Google,
  Meta, Microsoft, Apple, Netflix, OpenAI, Uber, LinkedIn, or IBM: a
  behavioral question in that company's format opens the interview, the
  curriculum follows, and a "why us" closing wraps it up. Pick who you're
  practicing as (your profile or any roster candidate) and the role.
- **Cheating detection (proctor)** — the 🛡 integrity monitor flags tab
  switches, window focus loss, pastes/copies in the answer box, and
  suspiciously fast answers (< 5s), with a live count chip, a collapsible
  event log, per-kind alert modals, an escalating verdict, and a "🛡
  Integrity report" card appended to the final feedback.
- **Live video call** — the 📹 button rings and connects to the interviewer
  avatar (which mirrors the speaking/listening animation), shows your webcam
  in a self-view with 🎙 mute and 📷 camera toggles, a call timer, and a
  clean end that releases the camera.
- **Optional LLM layer** — any OpenAI-compatible endpoint can polish the
  interviewer's natural-language turns; every call fails soft back to the
  templated engine.

## Quick start

```bash
node src/server.ts        # needs Node 23.6+; set PORT to override the default 3000
```

Open http://127.0.0.1:3000 — pick a candidate, pick an interviewer, hit 🔊, done.

> On Windows without Node on PATH, the Freebuff worktree uses
> `C:\Users\prana\AppData\Local\ms-playwright-go\1.57.0\node.exe` and always
> passes `PORT=3000` (the desktop shell injects its own `PORT`).

## API

### `POST /api/interview` — the required contract

Start (first request) — `options` is optional tuning:

```json
{ "sessionId": "abc-123", "candidate": { "member": {…}, "missions": […], "signals": {…} },
  "options": { "questionCount": 10, "difficulty": "hard",
                "company": "amazon", "role": "AI Engineer" } }
```

Turn (every subsequent request):

```json
{ "sessionId": "abc-123", "message": "…" }
```

Response (both):

```json
{ "reply": "…", "done": false, "meta": { "kind": "question|followup|wrap", "day": 12, "dayTitle": "…", "level": "basic|advanced", "questionNumber": 3, "totalQuestions": 9 } }
```

End (when done):

```json
{ "reply": "Interview completed.", "done": true, "feedback": { "summary": "…", "strengths": [], "gaps": [], "next": [] } }
```

### Supporting endpoints

| Endpoint | Purpose |
| --- | --- |
| `GET /api/candidates` | candidate roster for the demo UI |
| `GET /api/curriculum` | full curriculum (modules + days) for the Courses tab |
| `GET /api/companies` | company interview profiles (behavioral Qs, closing) |
| `GET /api/health` | liveness + `llm` / `voice` config status |
| `GET /api/voices` | ElevenLabs voice list (falls back to the two defaults) |
| `POST /api/tts` | `{ text, voiceId }` → ElevenLabs audio/mpeg proxy (key stays server-side; `501` if unconfigured) |

## Configuration (env vars)

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` / `HOST` | `3000` / `127.0.0.1` | listen address |
| `AI_INTERVIEW_LLM_KEY` | — | enables the LLM polish layer (OpenAI-compatible) |
| `AI_INTERVIEW_LLM_BASE` | `https://api.openai.com/v1` | LLM base URL |
| `AI_INTERVIEW_LLM_MODEL` | `gpt-4o-mini` | LLM model |
| `ELEVEN_LABS_API_KEY` | — | enables ElevenLabs TTS (without it the UI uses browser speechSynthesis) |
| `ELEVEN_LABS_MODEL` | `eleven_flash_v2_5` | TTS model |
| `ELEVEN_LABS_VOICE_MALE` | Adam `pNInz6obpgDQGcFmaJgB` | male interviewer voice |
| `ELEVEN_LABS_VOICE_FEMALE` | Rachel `21m00Tcm4TlvDq8ikWAM` | female interviewer voice |

Example with everything on:

```bash
PORT=3000 AI_INTERVIEW_LLM_KEY=… ELEVEN_LABS_API_KEY=… node src/server.ts
```

## Architecture

```
public/            demo chat UI (vanilla JS + CSS, inline SVG avatars)
  index.html         layout, avatar stage, two inline-SVG interviewers
  styles.css         theme + avatar animations (blink, talk, EQ, listening)
  app.js             Voice module: TTS playback queue, avatar state machine,
                     SpeechRecognition mic; renders the conversation
src/
  server.ts          zero-dep HTTP server (node:http + fetch): API contract,
                     static hosting, /api/tts + /api/voices proxies
  engine.ts          session state machine: plan → ask → score → adapt → feedback
  planner.ts         topic selection + difficulty calibration per candidate
  questionBank.ts    31 days × basic/advanced questions + follow-up templates
  scoring.ts         keyword/entity-based answer scoring (missed-concept tracking)
  feedback.ts        structured feedback generation from scored answers
  llm.ts             optional LLM polish layer (fails soft)
  tts.ts             ElevenLabs proxy helpers (config, voices, synthesize)
  data.ts / data/    curriculum.json + candidates.json loaders
```

The interview never blocks on external services: without LLM keys it runs fully
deterministically; without an ElevenLabs key the browser's built-in
speechSynthesis speaks instead.

## Project layout notes

- Missions record `passed`, `skipped` or `passed: false` (failed) plus
  `attempts`; `signals` capture `commitDays`, `missionsCompleted`,
  `missionsFirstTry`. The planner uses all of these to shape the interview.
- The final feedback names specific missed concepts (e.g. "Docker layer
  caching", "k-NN vs ANN search") rather than generic advice.
