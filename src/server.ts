/**
 * HTTP server — exposes the Technical Specification API contract:
 *
 *   POST /api/interview
 *     body (start)  : { "sessionId": "...", "candidate": { ... } }
 *     body (turn)   : { "sessionId": "...", "message": "..." }
 *     response      : { "reply": "...", "done": false }
 *                     { "reply": "Interview completed.", "done": true,
 *                       "feedback": { summary, strengths, gaps, next } }
 *
 * Also serves:
 *   GET  /api/candidates  — candidate list for the demo UI
 *   GET  /api/health      — liveness + config info
 *   GET  /                — the demo chat UI (public/)
 *
 * Zero external dependencies: Node's built-in http module + global fetch.
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { candidates, companies, curriculum } from "./data.ts";
import { continueInterview, sessionCount, startInterview } from "./engine.ts";
import {
  continueGroupDiscussion,
  GD_TOPICS,
  PANELISTS,
  startGroupDiscussion,
} from "./group.ts";
import { llmAvailable, llmDescription } from "./llm.ts";
import { ROUNDS } from "./rounds.ts";
import { DEFAULT_VOICES, listVoices, synthesize, ttsStatus } from "./tts.ts";
import type { Candidate, InterviewOptions, InterviewRequest, InterviewResponse } from "./types.ts";

const HOST = process.env.HOST ?? "127.0.0.1";
const PORT = Number(process.env.PORT ?? 3000);

const publicDir = fileURLToPath(new URL("../public/", import.meta.url));

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  });
  res.end(payload);
}

function sendError(res: ServerResponse, status: number, message: string): void {
  sendJson(res, status, { error: message });
}

/** Read and parse a JSON request body (bounded to 1MB). */
function readBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > 1024 * 1024) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

/* ------------------------------------------------------------------ */
/* Routing                                                             */
/* ------------------------------------------------------------------ */

async function handleInterview(req: IncomingMessage, res: ServerResponse): Promise<void> {
  let body: unknown;
  try {
    body = await readBody(req);
  } catch (err) {
    sendError(res, 400, (err as Error).message);
    return;
  }

  const { sessionId, candidate, message, options } = body as {
    sessionId?: unknown;
    candidate?: unknown;
    message?: unknown;
    options?: InterviewOptions;
  };

  if (typeof sessionId !== "string" || sessionId.trim().length === 0) {
    sendError(res, 400, "sessionId is required");
    return;
  }

  // ---- start / restart: candidate profile provided ----
  if (candidate) {
    const c = candidate as Candidate;
    if (!c.member || !c.missions || !c.signals) {
      sendError(res, 400, "candidate must include member, missions and signals");
      return;
    }
    try {
      const response = await startInterview(sessionId.trim(), c, options);
      sendJson(res, 200, response satisfies InterviewResponse);
    } catch (err) {
      sendError(res, 500, `Failed to start interview: ${(err as Error).message}`);
    }
    return;
  }

  // ---- conversation turn ----
  if (typeof message !== "string") {
    sendError(res, 400, "Provide either a candidate object (start) or a message (turn)");
    return;
  }
  try {
    const response = await continueInterview(sessionId.trim(), message);
    sendJson(res, 200, response satisfies InterviewResponse);
  } catch (err) {
    sendError(res, 500, `Interview error: ${(err as Error).message}`);
  }
}

/* ------------------------------------------------------------------ */
/* Group discussion                                                    */
/* ------------------------------------------------------------------ */

async function handleGroupDiscussion(req: IncomingMessage, res: ServerResponse): Promise<void> {
  let body: unknown;
  try {
    body = await readBody(req);
  } catch (err) {
    sendError(res, 400, (err as Error).message);
    return;
  }

  const { sessionId, topic, message } = body as {
    sessionId?: unknown;
    topic?: unknown;
    message?: unknown;
  };

  if (typeof sessionId !== "string" || sessionId.trim().length === 0) {
    sendError(res, 400, "sessionId is required");
    return;
  }
  const sid = sessionId.trim();

  if (typeof message === "string") {
    sendJson(res, 200, continueGroupDiscussion(sid, message));
    return;
  }

  // start — optional topic id
  const tid = typeof topic === "string" && topic.trim().length > 0 ? topic.trim() : undefined;
  sendJson(res, 200, startGroupDiscussion(sid, tid));
}

/* ------------------------------------------------------------------ */
/* Text-to-speech proxy (ElevenLabs)                                   */
/* ------------------------------------------------------------------ */

async function handleTTS(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (!ttsStatus().elevenlabs) {
    sendError(
      res,
      501,
      "ElevenLabs not configured — set ELEVEN_LABS_API_KEY on the server (the UI falls back to browser TTS)",
    );
    return;
  }

  let body: unknown;
  try {
    body = await readBody(req);
  } catch (err) {
    sendError(res, 400, (err as Error).message);
    return;
  }

  const { text, voiceId } = body as { text?: unknown; voiceId?: unknown };
  if (typeof text !== "string" || text.trim().length === 0) {
    sendError(res, 400, "text is required");
    return;
  }
  if (text.length > 4000) {
    sendError(res, 400, "text too long (max 4000 chars)");
    return;
  }

  const vid = typeof voiceId === "string" && voiceId.trim().length > 0
    ? voiceId.trim()
    : DEFAULT_VOICES[0].voice_id;

  try {
    const out = await synthesize(text.trim(), vid);
    if (!out.stream) {
      sendError(res, out.status >= 500 ? 502 : 400, `ElevenLabs error (${out.status}): ${out.error ?? "unknown"}`);
      return;
    }
    res.writeHead(200, {
      "Content-Type": "audio/mpeg",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*",
    });
    const reader = out.stream.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      res.write(value);
    }
    res.end();
  } catch (err) {
    // If the stream broke mid-pipe the 200 headers are already sent —
    // writing an error then would throw ERR_HTTP_HEADERS_SENT and, since
    // this handler is fired fire-and-forget, crash the process.
    if (res.headersSent) {
      res.destroy();
    } else {
      sendError(res, 502, `TTS failed: ${(err as Error).message}`);
    }
  }
}

async function handleVoices(res: ServerResponse): Promise<void> {
  try {
    sendJson(res, 200, { voices: await listVoices(), elevenlabs: ttsStatus().elevenlabs });
  } catch (err) {
    sendError(res, 502, `Failed to list voices: ${(err as Error).message}`);
  }
}

function serveStatic(urlPath: string, res: ServerResponse): void {
  // resolve within public/, blocking path traversal
  const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const safe = rel.split("/").filter((p) => p !== ".." && p.length > 0).join("/");
  const filePath = `${publicDir}${safe}`;
  try {
    const st = statSync(filePath);
    if (!st.isFile()) throw new Error("not a file");
    const ext = filePath.slice(filePath.lastIndexOf(".")).toLowerCase();
    const body = readFileSync(filePath);
    res.writeHead(200, {
      "Content-Type": MIME[ext] ?? "application/octet-stream",
      "Cache-Control": "no-cache",
    });
    res.end(body);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
}

const server = createServer((req, res) => {
  const url = (req.url ?? "/").split("?")[0] as string;

  // CORS preflight
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    });
    res.end();
    return;
  }

  if (req.method === "POST" && url === "/api/interview") {
    void handleInterview(req, res);
    return;
  }

  if (req.method === "GET" && url === "/api/candidates") {
    sendJson(res, 200, { candidates });
    return;
  }

  if (req.method === "GET" && url === "/api/curriculum") {
    sendJson(res, 200, curriculum);
    return;
  }

  if (req.method === "GET" && url === "/api/companies") {
    sendJson(res, 200, { companies });
    return;
  }

  if (req.method === "GET" && url === "/api/rounds") {
    sendJson(res, 200, { rounds: ROUNDS });
    return;
  }

  if (req.method === "GET" && url === "/api/group-topics") {
    sendJson(res, 200, { topics: GD_TOPICS, panelists: PANELISTS });
    return;
  }

  if (req.method === "POST" && url === "/api/group-discussion") {
    void handleGroupDiscussion(req, res);
    return;
  }

  if (req.method === "GET" && url === "/api/health") {
    sendJson(res, 200, {
      status: "ok",
      sessions: sessionCount(),
      llm: llmDescription(),
      voice: ttsStatus(),
      endpoint: "POST /api/interview",
    });
    return;
  }

  if (req.method === "GET" && url === "/api/voices") {
    void handleVoices(res);
    return;
  }

  if (req.method === "POST" && url === "/api/tts") {
    void handleTTS(req, res);
    return;
  }

  if (req.method === "GET") {
    serveStatic(url, res);
    return;
  }

  sendError(res, 404, "Not found");
});

server.listen(PORT, HOST, () => {
  console.log("--------------------------------------------------------------");
  console.log("  AI Interview Agent  ·  AI Cohort");
  console.log(`  UI      : http://${HOST}:${PORT}`);
  console.log(`  API     : POST http://${HOST}:${PORT}/api/interview`);
  console.log(`  Health  : http://${HOST}:${PORT}/api/health`);
  console.log(`  LLM     : ${llmDescription()}`);
  console.log(`  Voice   : ${ttsStatus().description}`);
  console.log(`  Sessions: in-memory, TTL 3h`);
  console.log("--------------------------------------------------------------");
});

server.on("error", (err: NodeJS.ErrnoException) => {
  if (err.code === "EADDRINUSE") {
    console.error(`Port ${PORT} is already in use — set PORT=<other> to change it.`);
  } else {
    console.error(err);
  }
  process.exit(1);
});
