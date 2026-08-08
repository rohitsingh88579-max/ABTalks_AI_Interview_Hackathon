/* AI Interview Agent — demo chat UI client */

const state = {
  sessionId: null,
  candidate: null,
  active: false, // interview in progress
  busy: false,
  allCandidates: [],
  gdMode: false, // true while a group discussion is running in the chat
  gdSessionId: null,
  kicked: false,
};

/* ---------- DOM refs ---------- */
const el = {
  list: document.getElementById("candidate-list"),
  search: document.getElementById("search"),
  chat: document.getElementById("chat"),
  empty: document.getElementById("empty-state"),
  input: document.getElementById("input"),
  send: document.getElementById("send-btn"),
  sessionLabel: document.getElementById("session-label"),
  dot: document.querySelector(".dot"),
  reset: document.getElementById("reset-btn"),
  llmBadge: document.getElementById("llm-badge"),
  voiceBadge: document.getElementById("voice-badge"),
  avatarWrap: document.getElementById("avatar-wrap"),
  avatarFemale: document.querySelector(".avatar-female"),
  avatarMale: document.querySelector(".avatar-male"),
  stageName: document.getElementById("stage-name"),
  stageStatus: document.getElementById("stage-status"),
  pickFemale: document.getElementById("pick-female"),
  pickMale: document.getElementById("pick-male"),
  voiceSelect: document.getElementById("voice-select"),
  voiceToggle: document.getElementById("voice-toggle"),
  micBtn: document.getElementById("mic-btn"),
  callBtn: document.getElementById("call-btn"),
  themeSelect: document.getElementById("theme-select"),
  kickOverlay: document.getElementById("kick-overlay"),
  kickTitle: document.getElementById("kick-title"),
  kickMsg: document.getElementById("kick-msg"),
  kickReasons: document.getElementById("kick-reasons"),
};

/* ---------- Theme (dark / light / high contrast) ---------- */
const THEMES = { dark: "dark", light: "light", contrast: "contrast" };
function applyTheme(name) {
  const t = THEMES[name] || "dark";
  document.documentElement.dataset.theme = t;
  el.themeSelect.value = t;
  try { localStorage.setItem("ai-interview-theme", t); } catch { /* private mode */ }
}
function initTheme() {
  let saved = "dark";
  try { saved = localStorage.getItem("ai-interview-theme") || "dark"; } catch { /* ignore */ }
  applyTheme(saved);
  el.themeSelect.addEventListener("change", () => applyTheme(el.themeSelect.value));
}

/* ================================================================== */
/* Proctor module — interview integrity monitor                        */
/* Flags: tab switches, window focus loss, paste/copy/cut, and         */
/* suspiciously fast answers. Live chip + panel, alert modal, and a    */
/* report card appended to the final feedback.                         */
/* ================================================================== */
const Proctor = {
  enabled: true,
  flags: [],
  log: [],
  questionAt: null,
  FAST_MS: 5000, // answering faster than this after the question renders
  KICK_AT: 5, // this many integrity flags removes the candidate
  alertShown: {}, // only modal-alert once per kind, then just log

  init() {
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && state.active && !state.busy) {
        this.flag("tab-switch", "Left the interview tab while the session was active");
      }
    });
    window.addEventListener("blur", () => {
      // only flag when the tab stays visible (e.g. clicked into devtools) —
      // a true app switch also fires visibilitychange, which flags tab-switch
      if (state.active && !state.busy && !document.hidden) {
        this.flag("window-blur", "Clicked away from the interview window");
      }
    });
    el.input.addEventListener("paste", () => {
      if (state.active) this.flag("paste", "Pasted text into the answer box");
    });
    el.input.addEventListener("copy", () => {
      if (state.active) this.flag("copy", "Copied text from the answer box");
    });
    el.input.addEventListener("cut", () => {
      if (state.active) this.flag("copy", "Cut text from the answer box");
    });

    document.getElementById("proctor-chip").addEventListener("click", () => this.togglePanel());
    document.getElementById("proctor-panel-close").addEventListener("click", () => this.hidePanel());
    document.getElementById("proctor-alert-ok").addEventListener("click", () => {
      document.getElementById("proctor-alert").hidden = true;
    });
    this.render(); // seed the chip with "Integrity: Clean"
  },

  /** Called when the interviewer's question is rendered — starts the fast-answer clock. */
  markQuestionShown() {
    this.questionAt = performance.now();
  },

  /** Called right before an answer is sent. */
  checkFastAnswer() {
    if (this.questionAt == null) return;
    const dt = performance.now() - this.questionAt;
    this.questionAt = null;
    if (dt < this.FAST_MS) {
      this.flag("fast-answer", `Answered in ${(dt / 1000).toFixed(1)}s — faster than the ${this.FAST_MS / 1000}s threshold`);
    }
  },

  flag(kind, detail) {
    if (!this.enabled || !state.active || state.kicked) return;
    const time = new Date().toLocaleTimeString();
    this.flags.push({ kind, detail, time });
    this.log.push({ kind, detail, time });
    this.render();
    if (!this.alertShown[kind]) {
      this.alertShown[kind] = true;
      this.showAlert(detail);
    }
    this.showPanel(); // surface the live log on the first flag
    // hard removal: 5 integrity flags → kick the candidate out
    if (this.flags.length >= this.KICK_AT) {
      kickOut("integrity", this.flags);
    }
  },

  showAlert(detail) {
    document.getElementById("proctor-alert-msg").textContent = detail;
    document.getElementById("proctor-alert").hidden = false;
  },

  showPanel() {
    document.getElementById("proctor-panel").hidden = false;
    document.getElementById("proctor-chip").classList.add("open");
  },

  hidePanel() {
    document.getElementById("proctor-panel").hidden = true;
    document.getElementById("proctor-chip").classList.remove("open");
  },

  togglePanel() {
    if (document.getElementById("proctor-panel").hidden) this.showPanel();
    else this.hidePanel();
  },

  counts() {
    const c = { "tab-switch": 0, "window-blur": 0, paste: 0, copy: 0, "fast-answer": 0 };
    for (const f of this.flags) c[f.kind] = (c[f.kind] ?? 0) + 1;
    return c;
  },

  render() {
    const c = this.counts();
    const n = this.flags.length;
    document.getElementById("proctor-count").textContent = n;
    document.getElementById("proctor-focus").textContent = c["tab-switch"] + c["window-blur"];
    document.getElementById("proctor-paste").textContent = c.paste;
    document.getElementById("proctor-copy").textContent = c.copy;
    document.getElementById("proctor-fast").textContent = c["fast-answer"];

    const chip = document.getElementById("proctor-chip");
    const label = document.getElementById("proctor-label");
    const verdict = document.getElementById("proctor-verdict");
    if (n === 0) {
      chip.classList.remove("alert");
      chip.setAttribute("aria-pressed", "false");
      label.textContent = "Integrity: Clean";
      verdict.textContent = "No issues";
      verdict.classList.remove("warn");
    } else {
      chip.classList.add("alert");
      chip.setAttribute("aria-pressed", "true");
      label.textContent = `Integrity: ${n} flag${n > 1 ? "s" : ""}`;
      verdict.textContent = n >= 3 ? "Caution" : "Watch";
      verdict.classList.toggle("warn", n >= 3);
    }

    const log = document.getElementById("proctor-log");
    if (n === 0) {
      log.innerHTML = `<div class="proctor-log-empty">No flags yet — the monitor watches for tab switches, pastes, copies, and suspiciously fast answers.</div>`;
      return;
    }
    log.innerHTML = "";
    for (const f of this.log.slice(-12).reverse()) {
      const row = document.createElement("div");
      row.className = "proctor-log-row";
      row.innerHTML = `<span>${escapeHtml(f.time)}</span><b>${escapeHtml(flagName(f.kind))}</b><p>${escapeHtml(f.detail)}</p>`;
      log.appendChild(row);
    }
  },

  reset() {
    this.flags = [];
    this.log = [];
    this.questionAt = null;
    this.alertShown = {};
    this.render();
    this.hidePanel();
    const alertEl = document.getElementById("proctor-alert");
    if (alertEl) alertEl.hidden = true;
  },

  report() {
    if (this.flags.length === 0) return null;
    const c = this.counts();
    const detail = this.flags
      .map((f) => `• ${f.time} — ${flagName(f.kind)}: ${f.detail}`)
      .join("\n");
    return {
      flags: this.flags.length,
      detail,
      verdict: this.flags.length >= 3 ? "Caution" : "Watch",
    };
  },
};

function flagName(kind) {
  return (
    {
      "tab-switch": "Tab switch",
      "window-blur": "Focus loss",
      paste: "Paste",
      copy: "Copy / cut",
      "fast-answer": "Fast answer",
      misconduct: "Misconduct",
    }[kind] ?? kind
  );
}

/* ================================================================== */
/* Kick-out — removes the candidate from the interview. Triggered by   */
/* 5 integrity flags (Proctor) or abuse / repeated refusal (Guard).    */
/* ================================================================== */
function kickOut(kind, payload) {
  if (state.kicked) return;
  state.kicked = true;
  state.active = false;
  Call.end();
  Voice.stop();
  Voice.stopListening(true);
  setComposerEnabled(false);
  el.micBtn.disabled = true;
  el.callBtn.disabled = true;
  el.sessionLabel.textContent = "Session terminated";
  el.dot.classList.remove("live");

  if (kind === "integrity") {
    const list = payload || [];
    el.kickTitle.textContent = "Removed for integrity violations";
    el.kickMsg.textContent =
      "You reached 5 integrity flags. In a real interview this is exactly what a proctor would do — the session has been terminated and your answers were not evaluated.";
    el.kickReasons.innerHTML = list
      .slice(-6)
      .map(
        (f) =>
          `<div class="kick-reason"><b>${flagName(f.kind)} · ${escapeHtml(f.time)}</b><span>${escapeHtml(f.detail)}</span></div>`,
      )
      .join("");
  } else if (kind === "abuse") {
    el.kickTitle.textContent = "Removed for abusive language";
    el.kickMsg.textContent =
      "Abusive language is not acceptable in any professional setting. The interview has been terminated and your conduct will be noted in the report.";
    el.kickReasons.innerHTML = `<div class="kick-reason"><b>Abuse detected</b><span>${escapeHtml(payload || "")}</span></div>`;
  } else {
    el.kickTitle.textContent = "Removed for refusing to answer";
    el.kickMsg.textContent =
      "You refused to answer twice. Refusal is treated as a failed attempt in a real interview — the session has been terminated.";
    el.kickReasons.innerHTML = `<div class="kick-reason"><b>Refusals</b><span>${escapeHtml(payload || "")}</span></div>`;
  }
  el.kickOverlay.hidden = false;
}

/* ================================================================== */
/* Guard — abuse / refusal-to-answer detection on the candidate's text */
/* ================================================================== */
const Guard = {
  refusalStrikes: 0,
  ABUSE: [
    /\b(f+u+c+k+|s+h+i+t+|b+i+t+c+h+|a+s+s+h+o+l+e+|d+a+m+n+|b+a+s+t+a+r+d+|d+i+c+k+|p+i+s+s+|c+u+n+t+|i+d+i+o+t+|r+e+t+a+r+d+|m+o+r+o+n+|s+c+u+m+)\b/i,
    /\b(stfu|wtf|gtfo|kys|dumb|stupid|idiot|moron|useless|shut up|screw you|piss off)\b/i,
  ],
  REFUSAL: [
    /\b(i (don't|do not|won't|will not|refuse to|cannot|can't) (want to )?(answer|respond|say|talk|do this|continue))\b/i,
    /\b(no (comment|answer)|skip (this|that|the question)|next question|move on|pass on this|i'm out|not answering)\b/i,
    /\b(i don't know.*(next|move on)|give up|can't be bothered)\b/i,
  ],

  detect(text) {
    const t = String(text || "");
    if (this.ABUSE.some((re) => re.test(t))) return { kind: "abuse", reason: "Abusive language detected in your answer." };
    if (this.REFUSAL.some((re) => re.test(t))) return { kind: "refusal", reason: "You refused to answer the question." };
    return null;
  },

  /** Handle a flagged message. Returns true when the message was consumed (not sent). */
  handle(text) {
    const m = this.detect(text);
    if (!m) return false;
    Proctor.flag("misconduct", m.reason); // logged + counted toward the 5-flag kick too
    if (m.kind === "abuse") {
      kickOut("abuse", text);
      return true;
    }
    this.refusalStrikes++;
    addMessage(
      "interviewer",
      `⚠️ ${m.kind === "refusal" ? "Refusing to answer counts against you in a real interview. I need you to attempt the question — even a partial answer with your reasoning is better than a pass." : m.reason}`,
      { kind: "ack" },
    );
    if (this.refusalStrikes >= 2) {
      kickOut("refusal", "Two refusals recorded.");
      return true;
    }
    return true;
  },

  reset() {
    this.refusalStrikes = 0;
  },
};

/* ---------- Helpers ---------- */
async function api(url, opts) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `HTTP ${res.status}`);
  }
  return res.json();
}

function scrollBottom() {
  el.chat.scrollTop = el.chat.scrollHeight;
}

function setComposerEnabled(on) {
  el.input.disabled = !on;
  el.send.disabled = !on;
}

function setBusy(busy) {
  state.busy = busy;
  el.send.disabled = busy || !state.active;
  el.input.disabled = busy || !state.active;
  el.micBtn.disabled = busy || !state.active;
}

/* ================================================================== */
/* Voice module — ElevenLabs TTS (with browser TTS fallback), avatar   */
/* state machine, speech-to-text input.                                */
/* ================================================================== */
const Voice = {
  enabled: true,
  backend: "browser", // "eleven" | "browser"  (decided from /api/health)
  elevenlabs: false,
  voices: [], // { id, name, gender, raw }
  selectedId: null,
  gender: "female",
  queue: [],
  speaking: false,
  epoch: 0, // bumped on every stop() — invalidates in-flight pumps
  resolvePending: null, // lets stop() un-wedge an in-flight playback promise
  currentAudio: null,
  recognition: null,
  listening: false,

  setGender(g) {
    this.gender = g;
    const female = g === "female";
    el.avatarFemale.classList.toggle("show", female);
    el.avatarMale.classList.toggle("show", !female);
    el.pickFemale.classList.toggle("active", female);
    el.pickMale.classList.toggle("active", !female);
    el.pickFemale.setAttribute("aria-checked", String(female));
    el.pickMale.setAttribute("aria-checked", String(!female));
    el.stageName.textContent = female ? "Ava" : "Alex";
    Call.refreshAvatar(); // keep the call's remote avatar in sync
    if (this.voices.length) {
      const next = this.voices.find((v) => v.gender === g);
      if (next) {
        el.voiceSelect.value = next.id;
        this.selectedId = next.id;
      }
    }
  },

  setStatus(text) {
    el.stageStatus.textContent = text;
  },

  setSpeaking(on) {
    el.avatarWrap.classList.toggle("speaking", on);
    Call.syncAvatar();
    if (on) this.setStatus(`${el.stageName.textContent} is speaking…`);
    else this.setStatus(state.active ? "Ready for your answer" : "Ready");
  },

  async init() {
    el.voiceToggle.addEventListener("click", () => {
      this.enabled = !this.enabled;
      el.voiceToggle.classList.toggle("on", this.enabled);
      el.voiceToggle.classList.toggle("off", !this.enabled);
      el.voiceToggle.setAttribute("aria-pressed", String(this.enabled));
      el.voiceToggle.textContent = this.enabled ? "🔊" : "🔇";
      if (!this.enabled) this.stop();
    });
    el.pickFemale.addEventListener("click", () => this.setGender("female"));
    el.pickMale.addEventListener("click", () => this.setGender("male"));
    el.voiceSelect.addEventListener("change", () => {
      this.selectedId = el.voiceSelect.value;
      const v = this.voices.find((x) => x.id === this.selectedId);
      if (v && v.gender && v.gender !== this.gender) this.setGender(v.gender);
    });

    try {
      const health = await api("/api/health");
      el.llmBadge.textContent = `LLM: ${health.llm}`;
      this.elevenlabs = !!(health.voice && health.voice.elevenlabs);
      this.backend = this.elevenlabs ? "eleven" : "browser";
      el.voiceBadge.textContent = `Voice: ${this.elevenlabs ? "ElevenLabs" : "browser TTS"}`;
      if (this.elevenlabs) {
        const data = await api("/api/voices");
        this.voices = (data.voices ?? []).map((v) => ({
          id: v.voice_id,
          name: v.name,
          gender: (v.labels && v.labels.gender) || "",
        }));
        this.populateSelect();
      } else {
        this.loadBrowserVoices();
      }
    } catch {
      el.llmBadge.textContent = "LLM: —";
      el.voiceBadge.textContent = "Voice: —";
      this.loadBrowserVoices();
    }

    this.setupRecognition();

    // Chrome requires at least one user gesture before audio/voice APIs
    const unlock = () => {
      window.speechSynthesis?.getVoices();
      document.removeEventListener("pointerdown", unlock);
      document.removeEventListener("keydown", unlock);
    };
    document.addEventListener("pointerdown", unlock);
    document.addEventListener("keydown", unlock);
  },

  loadBrowserVoices() {
    const pick = () => {
      const vs = (window.speechSynthesis?.getVoices() ?? []).filter((v) =>
        v.lang.toLowerCase().startsWith("en"));
      if (!vs.length) return;
      this.voices = vs.map((v, i) => ({
        id: "b" + i,
        name: v.name.replace(/\s*\(.*\)\s*$/, ""),
        gender: /female|woman|zira|samantha|victoria|karen|moira|tessa|serena|susan/i.test(v.name)
          ? "female"
          : /male|man|david|mark|daniel|alex|george|fred|guy|ryan|arthur|aaron/i.test(v.name)
            ? "male"
            : "",
        raw: v,
      }));
      this.populateSelect();
    };
    pick();
    window.speechSynthesis?.addEventListener?.("voiceschanged", pick);
  },

  populateSelect() {
    el.voiceSelect.innerHTML = "";
    for (const g of ["female", "male", ""]) {
      for (const v of this.voices.filter((x) => x.gender === g)) {
        const opt = document.createElement("option");
        opt.value = v.id;
        opt.textContent = g ? `${v.name} · ${g}` : v.name;
        el.voiceSelect.appendChild(opt);
      }
    }
    const match = this.voices.find((v) => v.gender === this.gender) || this.voices[0];
    if (match) {
      el.voiceSelect.value = match.id;
      this.selectedId = match.id;
    }
  },

  /** Queue an interviewer line for playback. */
  speak(text) {
    const t = String(text || "").trim();
    if (!t || t.startsWith("⚠️")) return;
    if (!this.enabled) {
      // voice is off — just keep the stage status truthful
      this.setStatus(state.active ? "Ready for your answer" : "Ready");
      return;
    }
    this.queue.push(t);
    this.pump();
  },

  stop() {
    this.queue = [];
    this.epoch++; // invalidate any in-flight pump
    this.cancelMicSend();
    if (this.currentAudio) {
      try { this.currentAudio.pause(); } catch { /* noop */ }
      this.currentAudio = null;
    }
    window.speechSynthesis?.cancel();
    this.resolvePending?.(); // un-wedge a paused playback promise
    this.resolvePending = null;
    this.speaking = false;
    this.setSpeaking(false);
  },

  async pump() {
    if (this.speaking || !this.queue.length) return;
    const myEpoch = this.epoch;
    this.speaking = true;
    const text = this.queue.shift();
    this.setSpeaking(true);
    try {
      if (this.backend === "eleven" && this.elevenlabs) await this.playEleven(text);
      else await this.playBrowser(text);
    } catch (err) {
      console.warn("[voice]", err);
    }
    if (this.epoch !== myEpoch) return; // stop() happened mid-play — don't touch state
    this.speaking = false;
    this.setSpeaking(false);
    if (this.queue.length) this.pump();
  },

  async playEleven(text) {
    const myEpoch = this.epoch;
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, voiceId: this.selectedId }),
    });
    if (this.epoch !== myEpoch) return; // stopped while fetching
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || `TTS HTTP ${res.status}`);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    this.currentAudio = audio;
    const done = new Promise((resolve) => {
      this.resolvePending = resolve;
      const cleanup = () => {
        if (this.resolvePending === resolve) this.resolvePending = null;
        URL.revokeObjectURL(url);
        resolve();
      };
      audio.onended = cleanup; // attach before play() so short clips can't slip through
      audio.onerror = cleanup;
    });
    audio.muted = true; // start muted to bypass autoplay policy, then unmute
    try {
      await audio.play();
      audio.muted = false;
    } catch (err) {
      URL.revokeObjectURL(url);
      this.resolvePending = null;
      throw err;
    }
    await done;
  },

  playBrowser(text) {
    return new Promise((resolve) => {
      if (!window.speechSynthesis) {
        resolve();
        return;
      }
      this.resolvePending = resolve;
      const u = new SpeechSynthesisUtterance(text);
      const selected = this.voices.find((v) => v.id === this.selectedId);
      const vs = window.speechSynthesis.getVoices() ?? [];
      const voice = selected?.raw || vs.find((v) => v.lang.toLowerCase().startsWith("en")) || null;
      if (voice) u.voice = voice;
      u.rate = 1.02;
      u.pitch = this.gender === "female" ? 1.1 : 0.9;
      const done = () => {
        if (this.resolvePending === resolve) this.resolvePending = null;
        resolve();
      };
      u.onend = done;
      u.onerror = done;
      window.speechSynthesis.speak(u);
    });
  },

  /* ---------- speech-to-text (browser SpeechRecognition) ---------- */
  setupRecognition() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      el.micBtn.disabled = true;
      el.micBtn.classList.add("unsupported");
      el.micBtn.title = "Voice input not supported in this browser";
      return;
    }
    const rec = new SR();
    rec.lang = "en-US";
    rec.continuous = true;
    rec.interimResults = true; // live dictation straight into the answer box
    rec.maxAlternatives = 1;
    this.recognition = rec;
    this.micBase = "";
    this.micSendScheduled = false;
    this.micFinalTimer = null;
    this.micHadSpeech = false; // only auto-send when something was actually spoken
    this.micErrorShown = false; // keep a helpful error status until the next attempt

    rec.onresult = (e) => {
      let final = "";
      let interim = "";
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) final += r[0].transcript;
        else interim += r[0].transcript;
      }
      const text = (this.micBase + " " + final + " " + interim).replace(/\s+/g, " ").trim();
      el.input.value = text;
      autoResize();
      if (text) this.micHadSpeech = true;
      if (interim) this.setStatus("Listening — keep speaking…");
      if (final) this.scheduleMicSend();
    };

    rec.onerror = (e) => {
      console.warn("[mic]", e.error);
      this.cancelMicSend();
      this.micErrorShown = true;
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        el.micBtn.title = "Microphone permission denied — allow it in your browser";
        this.setStatus("Microphone blocked — type your answer instead");
      } else if (e.error === "no-speech") {
        this.setStatus("Didn't catch that — try the 🎤 again");
      } else {
        this.setStatus("Speech service unavailable — type your answer instead");
      }
      this.stopListening(false);
    };

    // stop right after the user stops speaking (continuous mode otherwise waits)
    rec.onspeechend = () => { try { rec.stop(); } catch { /* noop */ } };

    rec.onend = () => {
      this.stopListening(false);
      // never auto-submit pre-typed text when no speech was captured
      if (this.micHadSpeech) this.scheduleMicSend();
    };

    el.micBtn.addEventListener("click", () => {
      if (!state.active || state.busy) return;
      if (this.listening) this.stopListening(true);
      else this.startListening();
    });

    // if the user edits the transcript, cancel the pending auto-send
    el.input.addEventListener("input", () => {
      if (this.micSendScheduled) this.cancelMicSend();
    });
  },

  startListening() {
    if (!this.recognition) return;
    this.cancelMicSend();
    this.micBase = el.input.value.trim(); // keep any typed prefix
    this.micHadSpeech = false;
    this.micErrorShown = false;
    this.listening = true;
    el.micBtn.classList.add("listening");
    el.micBtn.setAttribute("aria-pressed", "true");
    el.avatarWrap.classList.add("listening");
    Call.syncAvatar();
    this.setStatus("Listening — speak your answer…");
    try { this.recognition.start(); } catch { this.stopListening(false); }
  },

  stopListening(send = true) {
    this.listening = false;
    el.micBtn.classList.remove("listening");
    el.micBtn.setAttribute("aria-pressed", "false");
    el.avatarWrap.classList.remove("listening");
    Call.syncAvatar();
    if (this.recognition) {
      try { this.recognition.stop(); } catch { /* noop */ }
    }
    if (send) this.scheduleMicSend();
    if (!this.speaking && !this.micSendScheduled && !this.micErrorShown) {
      this.setStatus(state.active ? "Ready for your answer" : "Ready");
    }
  },

  /** Auto-submit the dictated answer ~0.9s after silence (cancel if user edits). */
  scheduleMicSend() {
    if (this.micSendScheduled) return;
    if (!el.input.value.trim()) return;
    this.micSendScheduled = true;
    this.micFinalTimer = setTimeout(() => {
      this.micSendScheduled = false;
      if (el.input.value.trim() && state.active && !state.busy) sendMessage();
    }, 900);
  },

  cancelMicSend() {
    this.micSendScheduled = false;
    if (this.micFinalTimer) {
      clearTimeout(this.micFinalTimer);
      this.micFinalTimer = null;
    }
    if (!this.speaking && !this.listening && !this.micErrorShown) {
      this.setStatus(state.active ? "Ready for your answer" : "Ready");
    }
  },
};

/* ================================================================== */
/* Call module — live video call with the interviewer avatar           */
/* Ringing → connected, webcam self-view, mute/camera/end controls.    */
/* The remote avatar mirrors the stage avatar's speaking/listening     */
/* state so it stays in sync with the interview.                       */
/* ================================================================== */
const Call = {
  active: false,
  state: "idle", // idle | ringing | connected
  stream: null,
  muted: false,
  camOff: false,
  timerInt: null,
  syncInt: null,
  meterInt: null,
  audioCtx: null,
  analyser: null,
  seconds: 0,

  init() {
    el.callBtn.addEventListener("click", () => this.start());
    document.getElementById("call-end").addEventListener("click", () => this.end());
    document.getElementById("call-mute").addEventListener("click", () => this.toggleMute());
    document.getElementById("call-cam").addEventListener("click", () => this.toggleCam());
  },

  refreshAvatar() {
    const remote = document.getElementById("call-avatar");
    if (!remote) return;
    remote.querySelectorAll("svg").forEach((s) => s.remove());
    const svg = (Voice.gender === "female" ? el.avatarFemale : el.avatarMale).cloneNode(true);
    svg.classList.add("show");
    remote.appendChild(svg);
    document.getElementById("call-remote-name").textContent =
      Voice.gender === "female" ? "Ava" : "Alex";
  },

  /** Copy the stage avatar's speaking/listening classes onto the call avatar. */
  syncAvatar() {
    const remote = document.getElementById("call-avatar");
    if (!remote) return;
    remote.classList.toggle("speaking", el.avatarWrap.classList.contains("speaking"));
    remote.classList.toggle("listening", el.avatarWrap.classList.contains("listening"));
  },

  async start() {
    if (!state.active || this.active || state.busy) return;
    this.active = true;
    this.state = "ringing";
    this.seconds = 0;
    this.muted = false;
    this.camOff = false;
    document.getElementById("call-window").className = "call-window ringing";
    document.getElementById("call-timer").textContent = "00:00";
    document.getElementById("call-status").textContent = "Ringing…";
    document.getElementById("call-overlay").hidden = false;
    el.callBtn.classList.add("on");
    this.refreshAvatar();
    Voice.stopListening(true); // stop any dictation before the call
    Voice.stop(); // don't talk over the call greeting
    Voice.setStatus("Ringing…");
    this.timerInt = setInterval(() => this.tick(), 1000);
    this.syncInt = setInterval(() => this.syncAvatar(), 200);
    this.startCam(); // grab the webcam now so it's live by the time we connect
    setTimeout(() => this.connect(), 2400);
  },

  connect() {
    if (!this.active) return;
    this.state = "connected";
    document.getElementById("call-window").className = "call-window connected";
    document.getElementById("call-status").textContent = "Connected";
    Voice.setStatus("In a live call — answer naturally");
    this.syncAvatar();
  },

  async startCam() {
    const self = document.getElementById("call-self");
    try {
      // both camera AND microphone — a real call, not just a self-view
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      if (!this.active) {
        // call ended while the permission prompt was pending — release it
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      const video = document.getElementById("call-video");
      video.srcObject = this.stream;
      video.play().catch(() => {});
      self.hidden = false;
      this.camOff = false;
      document.getElementById("call-video").style.display = "";
      document.getElementById("call-self-off").hidden = true;
      document.getElementById("call-cam").textContent = "📷";
      document.getElementById("call-cam").classList.remove("off");

      // live mic-level meter via Web Audio
      this.setupMeter(stream);
      document.getElementById("call-self-mic").textContent = "🎙 on";
    } catch (err) {
      console.warn("[call] camera unavailable:", err);
      self.hidden = false;
      document.getElementById("call-self-off").hidden = false;
      document.getElementById("call-self-off").textContent = "📷 Camera unavailable";
      document.getElementById("call-self-mic").textContent = "🎙 off";
    }
  },

  setupMeter(stream) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.audioCtx = new AC();
      const src = this.audioCtx.createMediaStreamSource(stream);
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 256;
      src.connect(this.analyser);
      const data = new Uint8Array(this.analyser.frequencyBinCount);
      const bar = document.getElementById("call-meter-bar");
      this.meterInt = setInterval(() => {
        if (!this.analyser || this.muted) {
          if (bar) bar.style.width = "0%";
          return;
        }
        this.analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const level = Math.min(100, Math.round((sum / data.length / 255) * 160));
        if (bar) bar.style.width = level + "%";
      }, 100);
    } catch (err) {
      console.warn("[call] mic meter unavailable:", err);
    }
  },

  toggleMute() {
    if (!this.active) return;
    this.muted = !this.muted;
    const audioTrack = this.stream?.getAudioTracks()[0];
    if (audioTrack) audioTrack.enabled = !this.muted; // actually mute the mic
    const b = document.getElementById("call-mute");
    b.classList.toggle("off", this.muted);
    b.setAttribute("aria-pressed", String(this.muted));
    b.textContent = this.muted ? "🔇" : "🎙";
    document.getElementById("call-self-mic").textContent = this.muted ? "🔇 muted" : "🎙 on";
    if (this.muted && this.meterInt) {
      document.getElementById("call-meter-bar").style.width = "0%";
    }
    Voice.setStatus(this.muted ? "Muted — the interviewer can't hear you" : "In a live call — answer naturally");
  },

  toggleCam() {
    if (!this.active) return;
    this.camOff = !this.camOff;
    const track = this.stream?.getVideoTracks()[0];
    if (track) track.enabled = !this.camOff;
    document.getElementById("call-video").style.display = this.camOff ? "none" : "";
    document.getElementById("call-self-off").hidden = !this.camOff;
    document.getElementById("call-self-off").textContent = "📷 off";
    const b = document.getElementById("call-cam");
    b.classList.toggle("off", this.camOff);
    b.setAttribute("aria-pressed", String(this.camOff));
  },

  tick() {
    this.seconds++;
    const m = String(Math.floor(this.seconds / 60)).padStart(2, "0");
    const s = String(this.seconds % 60).padStart(2, "0");
    document.getElementById("call-timer").textContent = `${m}:${s}`;
  },

  end() {
    if (!this.active) return;
    this.active = false;
    this.state = "idle";
    clearInterval(this.timerInt);
    clearInterval(this.syncInt);
    clearInterval(this.meterInt);
    this.timerInt = this.syncInt = this.meterInt = null;
    if (this.audioCtx) {
      try { this.audioCtx.close(); } catch { /* noop */ }
      this.audioCtx = null;
      this.analyser = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    document.getElementById("call-meter-bar").style.width = "0%";
    document.getElementById("call-overlay").hidden = true;
    document.getElementById("call-video").srcObject = null;
    el.callBtn.classList.remove("on");
    Voice.setStatus(state.active ? "Ready for your answer" : "Ready");
  },
};

/* ---------- Rendering ---------- */
function labelChips(meta) {
  if (!meta) return "";
  const parts = [];
  if (meta.kind === "question" || meta.kind === "followup" || meta.kind === "company") {
    parts.push(`<span class="label-chip">Q ${meta.questionNumber}/${meta.totalQuestions}</span>`);
  }
  if (meta.kind === "company") {
    parts.push(`<span class="label-chip company">🏢 ${escapeHtml(meta.dayTitle ?? "Company")}</span>`);
  }
  if (meta.day) {
    parts.push(`<span class="label-chip day">Day ${meta.day} · ${escapeHtml(meta.dayTitle)}</span>`);
  }
  if (meta.level) {
    parts.push(`<span class="label-chip level">${meta.level}</span>`);
  }
  if (meta.kind === "followup") parts.push(`<span class="label-chip followup">Follow-up</span>`);
  if (meta.kind === "wrap") parts.push(`<span class="label-chip wrap">Final question</span>`);
  return parts.join("");
}

function addMessage(role, text, meta) {
  const wrap = document.createElement("div");
  const gd = meta && meta.kind === "gd" && meta.speaker;
  const isGd = Boolean(gd);
  wrap.className = `msg ${role}${isGd ? " gd" : ""}`;
  if (isGd && /^#[0-9a-fA-F]{6}$/.test(gd.color || "")) {
    wrap.style.setProperty("--gd-color", gd.color);
  }
  const head =
    role === "interviewer" && isGd
      ? `<div class="gd-speaker-label"><span class="gs-emoji">${escapeHtml(gd.emoji || "")}</span><span>${escapeHtml(gd.name || "Panelist")}</span><span class="gs-role">${escapeHtml(gd.role || "")}</span></div>`
      : role === "interviewer"
        ? `<div class="msg-label">${labelChips(meta)}</div>`
        : `<div class="msg-label">${state.gdMode ? "You · candidate" : `You · ${escapeHtml(state.candidate?.member?.name ?? "")}`}</div>`;
  wrap.innerHTML = `${head}<div class="bubble"></div>`;
  wrap.querySelector(".bubble").textContent = text;
  el.chat.appendChild(wrap);
  scrollBottom();
  if (role === "interviewer") {
    // for GD turns, speak only the line after the speaker prefix
    Voice.speak(isGd ? text.replace(/^[^:]+:\s*/, "") : text);
    // start the fast-answer clock only on actual questions, not the welcome/error turns
    if (meta && ["question", "followup", "company", "wrap"].includes(meta.kind)) {
      Proctor.markQuestionShown();
    }
  }
}

function showTyping() {
  const wrap = document.createElement("div");
  wrap.className = "msg interviewer";
  wrap.id = "typing-msg";
  wrap.innerHTML = `<div class="bubble"><div class="typing"><span></span><span></span><span></span></div></div>`;
  el.chat.appendChild(wrap);
  scrollBottom();
  Voice.setStatus(`${el.stageName.textContent} is thinking…`);
}

function hideTyping() {
  document.getElementById("typing-msg")?.remove();
  // If nothing is currently being spoken (e.g. voice off, or an error turn),
  // clear the "thinking…" status so the stage doesn't go stale.
  if (!Voice.speaking && !Voice.listening) {
    Voice.setStatus(state.active ? "Ready for your answer" : "Ready");
  }
}

function renderFeedback(fb) {
  const card = document.createElement("div");
  card.className = "feedback-card";
  card.innerHTML = `
    <h3>🎓 Interview Feedback</h3>
    <div class="feedback-summary"></div>
    <div class="fb-section fb-strengths"><h4>Strengths</h4><ul></ul></div>
    <div class="fb-section fb-gaps"><h4>Gaps</h4><ul></ul></div>
    <div class="fb-section fb-next"><h4>Next steps</h4><ul></ul></div>
  `;
  card.querySelector(".feedback-summary").textContent = fb.summary;
  const fill = (sel, arr) => {
    const ul = card.querySelector(sel);
    for (const item of arr) {
      const li = document.createElement("li");
      li.textContent = item;
      ul.appendChild(li);
    }
  };
  fill(".fb-strengths ul", fb.strengths);
  fill(".fb-gaps ul", fb.gaps);
  fill(".fb-next ul", fb.next);
  el.chat.appendChild(card);
  scrollBottom();
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

/* ---------- Candidate list ---------- */
function candidateStats(c) {
  const passed = c.missions.filter((m) => m.passed).length;
  const skipped = c.missions.filter((m) => m.skipped).length;
  const failed = c.missions.filter((m) => m.passed === false).length;
  return [
    `<span class="chip purple">${passed} passed</span>`,
    skipped ? `<span class="chip amber">${skipped} skipped</span>` : "",
    failed ? `<span class="chip" style="color:var(--red)">${failed} failed</span>` : "",
    `<span class="chip green">${c.member.yearsExperience}y exp</span>`,
  ].join("");
}

function renderCandidates(list) {
  el.list.innerHTML = "";
  if (list.length === 0) {
    el.list.innerHTML = `<div class="about">No candidates match that search.</div>`;
    return;
  }
  for (const c of list) {
    const card = document.createElement("div");
    card.className = "candidate-card" + (state.candidate?.member?.id === c.member.id ? " active" : "");
    card.innerHTML = `
      <div class="cand-top">
        <div>
          <div class="cand-name">${escapeHtml(c.member.name)}</div>
          <div class="cand-role">${escapeHtml(c.member.jobRole)}</div>
        </div>
      </div>
      <div class="cand-stats">${candidateStats(c)}</div>
    `;
    card.addEventListener("click", () => startInterview(c));
    el.list.appendChild(card);
  }
}

async function loadCandidates() {
  try {
    const data = await api("/api/candidates");
    state.allCandidates = data.candidates;
    renderCandidates(state.allCandidates);
  } catch (err) {
    el.list.innerHTML = `<div class="about">Could not load candidates: ${escapeHtml(err.message)}</div>`;
  }
}

/* ---------- Interview flow ---------- */
async function startInterview(candidate, options) {
  if (state.busy) return;
  switchTab("interview"); // always surface the chat when an interview starts
  state.candidate = candidate;
  state.sessionId = crypto.randomUUID();
  state.gdMode = false;
  state.gdSessionId = null;
  state.kicked = false;
  Guard.reset();
  state.active = true;

  // reset chat
  el.chat.innerHTML = "";
  el.empty.style.display = "none";
  el.sessionLabel.textContent = `${candidate.member.name} · ${candidate.member.jobRole}`;
  el.dot.classList.add("live");
  el.reset.disabled = false;
  el.micBtn.disabled = false;
  el.callBtn.disabled = false;
  renderCandidates(state.allCandidates);

  setBusy(true);
  showTyping();
  try {
    const res = await api("/api/interview", {
      method: "POST",
      body: JSON.stringify({ sessionId: state.sessionId, candidate, options }),
    });
    hideTyping();
    addMessage("interviewer", res.reply, res.meta);
    state.active = !res.done;
    setBusy(false);
    if (res.done) onInterviewComplete(res);
  } catch (err) {
    hideTyping();
    addMessage("interviewer", `⚠️ ${err.message}`);
    state.active = false;
    setBusy(false);
  }
}

/* ---------- Group discussion (4 AI panelists, in the chat) ---------- */
async function startGroupDiscussion(topicId) {
  if (state.busy) return;
  switchTab("interview");
  state.gdMode = true;
  state.gdSessionId = crypto.randomUUID();
  state.sessionId = null;
  state.candidate = null;
  state.kicked = false;
  state.active = true;
  Guard.reset();

  el.chat.innerHTML = "";
  el.empty.style.display = "none";
  el.sessionLabel.textContent = "🎤 Group Discussion";
  el.dot.classList.add("live");
  el.reset.disabled = false;
  el.micBtn.disabled = false;
  el.callBtn.disabled = true; // no video call during a GD
  renderCandidates(state.allCandidates);

  setBusy(true);
  showTyping();
  try {
    const res = await api("/api/group-discussion", {
      method: "POST",
      body: JSON.stringify({ sessionId: state.gdSessionId, topic: topicId }),
    });
    hideTyping();
    addMessage("interviewer", res.reply, res.meta);
    state.active = !res.done;
    setBusy(false);
    if (res.done) onGDComplete(res);
  } catch (err) {
    hideTyping();
    addMessage("interviewer", `⚠️ ${err.message}`);
    state.active = false;
    setBusy(false);
  }
}

function onGDComplete(res) {
  el.sessionLabel.textContent = "Group discussion complete";
  el.dot.classList.remove("live");
  el.dot.style.background = "var(--green)";
  Voice.stop();
  Voice.setStatus("Discussion complete — read your GD report");
  if (res.feedback) renderFeedback(res.feedback);
}

async function sendMessage() {
  const text = el.input.value.trim();
  if (!text || state.busy || !state.active || state.kicked) return;

  // abuse / refusal guard — consumes the message and may kick the candidate
  if (!state.gdMode && Guard.handle(text)) {
    el.input.value = "";
    autoResize();
    return;
  }

  Proctor.checkFastAnswer(); // flag answers sent suspiciously fast
  el.input.value = "";
  autoResize();
  addMessage("candidate", text);

  setBusy(true);
  showTyping();
  try {
    const res = await api(state.gdMode ? "/api/group-discussion" : "/api/interview", {
      method: "POST",
      body: JSON.stringify(state.gdMode
        ? { sessionId: state.gdSessionId, message: text }
        : { sessionId: state.sessionId, message: text }),
    });
    hideTyping();
    addMessage("interviewer", res.reply, res.meta);
    state.active = !res.done;
    setBusy(false);
    if (res.done) {
      if (state.gdMode) onGDComplete(res);
      else onInterviewComplete(res);
    }
  } catch (err) {
    hideTyping();
    addMessage("interviewer", `⚠️ ${err.message}`);
    setBusy(false);
  }
}

function onInterviewComplete(res) {
  el.sessionLabel.textContent = "Interview complete";
  el.dot.classList.remove("live");
  el.dot.style.background = "var(--green)";
  Voice.stop();
  Call.end();
  Voice.setStatus("Interview complete — read your feedback");
  if (res.feedback) renderFeedback(res.feedback);
  const rep = Proctor.report();
  if (rep) renderProctorCard(rep);
}

function renderProctorCard(rep) {
  const card = document.createElement("div");
  card.className = "feedback-card proctor-card";
  card.innerHTML = `<h3>🛡 Integrity report</h3>`;
  const p = document.createElement("div");
  p.className = "feedback-summary";
  p.textContent = `${rep.flags} flag(s) recorded during this interview. Verdict: ${rep.verdict}.`;
  const pre = document.createElement("pre");
  pre.className = "proctor-report";
  pre.textContent = rep.detail;
  card.appendChild(p);
  card.appendChild(pre);
  el.chat.appendChild(card);
  scrollBottom();
}

function resetSession() {
  Call.end();
  Proctor.reset();
  Guard.reset();
  state.sessionId = null;
  state.candidate = null;
  state.gdMode = false;
  state.gdSessionId = null;
  state.kicked = false;
  state.active = false;
  el.kickOverlay.hidden = true;
  setComposerEnabled(false);
  el.micBtn.disabled = true;
  el.callBtn.disabled = true;
  el.chat.innerHTML = "";
  el.empty.style.display = "";
  el.sessionLabel.textContent = "Pick a candidate to begin";
  el.dot.classList.remove("live");
  el.dot.style.background = "";
  el.reset.disabled = true;
  Voice.stop();
  Voice.setStatus("Pick a candidate to begin");
  renderCandidates(state.allCandidates);
}

/* ================================================================== */
/* Tabs — Interview / Courses / My Profile                            */
/* ================================================================== */
function switchTab(name) {
  document.querySelectorAll(".tab").forEach((t) => {
    const on = t.dataset.tab === name;
    t.classList.toggle("active", on);
    t.setAttribute("aria-selected", String(on));
  });
  document.querySelectorAll(".tab-panel").forEach((p) => {
    p.classList.toggle("active", p.id === `panel-${name}`);
  });
}

document.querySelectorAll(".tab").forEach((t) => {
  t.addEventListener("click", () => switchTab(t.dataset.tab));
});
document.getElementById("my-profile-card").addEventListener("click", () => switchTab("profile"));

/* ================================================================== */
/* Courses tab — browse & learn the curriculum                        */
/* ================================================================== */
let curriculumData = null;
let profileDays = [];

function typeClass(type) {
  const t = String(type || "").toUpperCase().replace(/[^A-Z_]/g, "_");
  return ["SETUP", "BUILD", "OPTIMIZE", "SHIP_IT", "CAPSTONE"].includes(t) ? `type-${t}` : "type-BUILD";
}

/**
 * Module `days` are inclusive ranges (e.g. [7, 10] = days 7..10), or
 * enumerated lists in some datasets. A 2-element array is treated as a range.
 */
function moduleHasDay(mod, day) {
  if (Array.isArray(mod.days) && mod.days.length === 2) {
    return day >= mod.days[0] && day <= mod.days[1];
  }
  return Array.isArray(mod.days) && mod.days.includes(day);
}

function renderCourses(filter) {
  const wrap = document.getElementById("course-modules");
  const sub = document.getElementById("curriculum-sub");
  if (!curriculumData) {
    wrap.innerHTML = `<div class="about">Curriculum not loaded.</div>`;
    return;
  }
  const q = (filter || "").trim().toLowerCase();
  sub.textContent = curriculumData.cohort;
  wrap.innerHTML = "";

  for (const mod of curriculumData.modules) {
    const days = curriculumData.days.filter((d) => moduleHasDay(mod, d.day));
    const matched = days.filter((d) =>
      !q || `${d.title} ${d.type} ${(d.tools ?? []).join(" ")} ${(d.objectives ?? []).join(" ")}`.toLowerCase().includes(q));
    if (q && matched.length === 0) continue;

    const section = document.createElement("div");
    section.className = "course-module";
    section.innerHTML = `<div class="course-module-head"><b>Module ${mod.n}</b><span>${escapeHtml(mod.title)}</span></div>`;
    const daysWrap = document.createElement("div");
    daysWrap.className = "course-days";

    for (const d of (q ? matched : days)) {
      const card = document.createElement("div");
      card.className = "day-card";
      card.innerHTML = `
        <button class="day-card-head" aria-expanded="false">
          <span class="day-num">Day ${d.day}</span>
          <span class="day-title">${escapeHtml(d.title)}</span>
          <span class="type-badge ${typeClass(d.type)}">${escapeHtml(d.type)}</span>
          <span class="chevron">▾</span>
        </button>
        <div class="day-card-body" hidden>
          <div><div class="objectives-title">Learning objectives</div><ul class="objectives"></ul></div>
          <div><div class="tools-title">Tools</div><div class="tools"></div></div>
        </div>`;
      const ul = card.querySelector(".objectives");
      for (const o of d.objectives) {
        const li = document.createElement("li");
        li.textContent = o;
        ul.appendChild(li);
      }
      const tools = card.querySelector(".tools");
      for (const t of d.tools) {
        const chip = document.createElement("span");
        chip.className = "tool-chip";
        chip.textContent = t;
        tools.appendChild(chip);
      }
      card.querySelector(".day-card-head").addEventListener("click", () => {
        const open = card.classList.toggle("open");
        card.querySelector(".day-card-body").hidden = !open;
        card.querySelector(".day-card-head").setAttribute("aria-expanded", String(open));
      });
      daysWrap.appendChild(card);
    }
    section.appendChild(daysWrap);
    wrap.appendChild(section);
  }
  if (q && wrap.children.length === 0) {
    wrap.innerHTML = `<div class="about">No days match “${escapeHtml(q)}”.</div>`;
  }
}

/* ================================================================== */
/* Profile tab — personal info + per-day progress + interview settings */
/* ================================================================== */
function renderProgressGrid() {
  const grid = document.getElementById("progress-grid");
  grid.innerHTML = "";
  if (!curriculumData) return;
  profileDays = [...curriculumData.days].sort((a, b) => a.day - b.day);

  for (const mod of curriculumData.modules) {
    const days = profileDays.filter((d) => moduleHasDay(mod, d.day));
    const group = document.createElement("div");
    group.className = "progress-module";
    group.innerHTML = `<div class="progress-module-head">Module ${mod.n} · ${escapeHtml(mod.title)}</div>`;

    for (const d of days) {
      const row = document.createElement("div");
      row.className = "day-row";
      row.dataset.day = d.day;
      row.innerHTML = `
        <span class="day-title">Day ${d.day} · ${escapeHtml(d.title)}<small>${escapeHtml(d.type)}</small></span>
        <select class="day-status" aria-label="Status for day ${d.day}">
          <option value="none">Not taken</option>
          <option value="passed">Passed</option>
          <option value="failed">Failed</option>
          <option value="skipped">Skipped</option>
        </select>
        <input class="day-attempts" type="number" min="1" max="10" value="1" title="Attempts" disabled />`;
      const sel = row.querySelector(".day-status");
      const att = row.querySelector(".day-attempts");
      const update = () => {
        const v = sel.value;
        att.disabled = v !== "passed" && v !== "failed";
        row.classList.toggle("status-passed", v === "passed");
        row.classList.toggle("status-failed", v === "failed");
        row.classList.toggle("status-skipped", v === "skipped");
      };
      sel.addEventListener("change", update);
      update();
      group.appendChild(row);
    }
    grid.appendChild(group);
  }
}

function setAllStatus(status) {
  document.querySelectorAll(".day-row").forEach((row) => {
    const sel = row.querySelector(".day-status");
    const att = row.querySelector(".day-attempts");
    sel.value = status;
    if (status === "passed") att.value = "1";
    sel.dispatchEvent(new Event("change"));
  });
}

document.getElementById("qa-pass").addEventListener("click", () => setAllStatus("passed"));
document.getElementById("qa-skip").addEventListener("click", () => setAllStatus("skipped"));
document.getElementById("qa-clear").addEventListener("click", () => setAllStatus("none"));

let chosenDifficulty = "balanced";
document.querySelectorAll(".diff-pill").forEach((p) => {
  p.addEventListener("click", () => {
    chosenDifficulty = p.dataset.diff;
    document.querySelectorAll(".diff-pill").forEach((x) => {
      const on = x === p;
      x.classList.toggle("active", on);
      x.setAttribute("aria-checked", String(on));
    });
  });
});

function buildCustomCandidate() {
  const name = document.getElementById("p-name").value.trim() || "Practice Candidate";
  const role = document.getElementById("p-role").value.trim() || "Learner";
  const exp = Math.max(0, parseInt(document.getElementById("p-exp").value || "0", 10) || 0);
  const edu = document.getElementById("p-edu").value.trim() || "—";

  const missions = [];
  let completed = 0;
  let firstTry = 0;
  for (const row of document.querySelectorAll(".day-row")) {
    const day = Number(row.dataset.day);
    const info = profileDays.find((d) => d.day === day);
    const status = row.querySelector(".day-status").value;
    const attempts = Math.max(1, parseInt(row.querySelector(".day-attempts").value || "1", 10) || 1);
    const title = info?.title ?? `Day ${day}`;
    if (status === "passed") {
      missions.push({ day, title, passed: true, attempts });
      completed++;
      if (attempts === 1) firstTry++;
    } else if (status === "failed") {
      missions.push({ day, title, passed: false, attempts });
    } else if (status === "skipped") {
      missions.push({ day, title, skipped: true });
    }
  }
  return {
    member: {
      id: "CUSTOM-1", name, jobRole: role, yearsExperience: exp, education: edu, status: "COMPLETED",
    },
    missions,
    signals: { commitDays: completed, missionsCompleted: completed, missionsFirstTry: firstTry },
  };
}

document.getElementById("p-start").addEventListener("click", () => {
  const candidate = buildCustomCandidate();
  const passed = candidate.missions.filter((m) => m.passed).length;
  const hint = document.getElementById("p-hint");
  if (passed === 0) {
    hint.textContent = "⚠️ Mark at least one day as passed to start.";
    hint.style.color = "var(--red)";
    return;
  }
  hint.style.color = "";
  hint.textContent = "Tip: mark at least 4–5 days as passed for a richer interview.";
  const options = {
    questionCount: Number(document.getElementById("p-count").value || 8),
    difficulty: chosenDifficulty,
  };
  if (passed < options.questionCount) {
    hint.textContent = `Only ${passed} day(s) passed — the interview will cover ${passed} question(s) instead of ${options.questionCount}. Add more passed days for a fuller interview.`;
    hint.style.color = "var(--amber)";
  }
  startInterview(candidate, options);
});

async function loadCurriculum() {
  try {
    curriculumData = await api("/api/curriculum");
  } catch {
    curriculumData = null;
  }
  renderCourses("");
  renderProgressGrid();
}

/* ================================================================== */
/* Companies tab — company-wise interview mode                        */
/* ================================================================== */
let companies = [];
let companyDifficulty = "balanced";
state.selectedCompany = null;

function renderCompanies() {
  const grid = document.getElementById("company-grid");
  grid.innerHTML = "";
  for (const c of companies) {
    const card = document.createElement("div");
    card.className = "company-card" + (state.selectedCompany?.id === c.id ? " active" : "");
    // accent is interpolated into a style attribute — only allow safe hex colors
    const accent = /^#[0-9a-fA-F]{6}$/.test(c.accent || "") ? c.accent : "#7c6cff";
    card.innerHTML = `
      <div class="company-emoji" style="background:${accent}22;border-color:${accent}66">${c.emoji}</div>
      <div class="company-meta">
        <b>${escapeHtml(c.name)}</b>
        <small>${escapeHtml(c.tagline)}</small>
        <div class="focus-chips">${c.focus.map((f) => `<span>${escapeHtml(f)}</span>`).join("")}</div>
      </div>
      <span class="company-check">✓</span>`;
    card.addEventListener("click", () => {
      state.selectedCompany = c;
      renderCompanies();
      document.getElementById("c-hint").textContent =
        `Ready to interview for ${c.name}. Pick who you're practicing as and hit start.`;
    });
    grid.appendChild(card);
  }
}

function populateCandidateSelect() {
  const sel = document.getElementById("c-candidate");
  sel.innerHTML = "";
  const mine = document.createElement("option");
  mine.value = "my-profile";
  mine.textContent = "🧑 My profile (from the Profile tab)";
  sel.appendChild(mine);
  for (const c of state.allCandidates ?? []) {
    const o = document.createElement("option");
    o.value = c.member.id;
    o.textContent = `${c.member.name} · ${c.member.jobRole}`;
    sel.appendChild(o);
  }
}

document.querySelectorAll("#c-diff .diff-pill").forEach((p) => {
  p.addEventListener("click", () => {
    companyDifficulty = p.dataset.diff;
    document.querySelectorAll("#c-diff .diff-pill").forEach((x) => {
      const on = x === p;
      x.classList.toggle("active", on);
      x.setAttribute("aria-checked", String(on));
    });
  });
});

document.getElementById("c-start").addEventListener("click", () => {
  const company = state.selectedCompany;
  const hint = document.getElementById("c-hint");
  if (!company) {
    hint.textContent = "⚠️ Pick a company first.";
    hint.style.color = "var(--red)";
    return;
  }
  hint.style.color = "";

  const who = document.getElementById("c-candidate").value;
  let candidate;
  if (who === "my-profile") {
    candidate = buildCustomCandidate();
    if (candidate.missions.filter((m) => m.passed).length === 0) {
      hint.textContent = "⚠️ Your profile has no passed days — mark some in the 🧑 tab, or pick a roster candidate.";
      hint.style.color = "var(--red)";
      return;
    }
  } else {
    candidate = (state.allCandidates ?? []).find((c) => c.member.id === who) ?? state.allCandidates?.[0];
  }
  if (!candidate) return;

  const options = {
    questionCount: Number(document.getElementById("c-count").value || 8),
    difficulty: companyDifficulty,
    company: company.id,
    role: document.getElementById("c-role").value.trim() || candidate.member.jobRole,
  };
  switchTab("interview");
  startInterview(candidate, options);
});

async function loadCompanies() {
  try {
    const data = await api("/api/companies");
    companies = data.companies ?? [];
  } catch {
    companies = [];
  }
  renderCompanies();
  populateCandidateSelect();
}

/* ================================================================== */
/* Group Discussion tab — 4 AI panelists, one topic                    */
/* ================================================================== */
let gdPanelists = [];
let gdTopics = [];
let selectedGDTopic = null;

function renderPanelistStrip() {
  const strip = document.getElementById("panelist-strip");
  strip.innerHTML = "";
  for (const p of gdPanelists) {
    const color = /^#[0-9a-fA-F]{6}$/.test(p.color || "") ? p.color : "#7c6cff";
    const card = document.createElement("div");
    card.className = "panelist-card";
    card.id = `panelist-${p.id}`;
    card.innerHTML = `
      <div class="panelist-emoji" style="background:${color}22;border:1px solid ${color}66">${escapeHtml(p.emoji)}</div>
      <div class="panelist-meta"><b>${escapeHtml(p.name)}</b><small>${escapeHtml(p.role)}</small></div>`;
    strip.appendChild(card);
  }
}

function renderGDTopics() {
  const grid = document.getElementById("gd-topics");
  grid.innerHTML = "";
  for (const t of gdTopics) {
    const card = document.createElement("div");
    card.className = "gd-topic" + (selectedGDTopic?.id === t.id ? " active" : "");
    card.innerHTML = `<b>${escapeHtml(t.title)}</b><small>${escapeHtml(t.hint)}</small>`;
    card.addEventListener("click", () => {
      selectedGDTopic = t;
      renderGDTopics();
      document.getElementById("gd-hint").textContent =
        `Topic locked in: “${t.title}”. Hit start — the moderator opens the floor.`;
    });
    grid.appendChild(card);
  }
}

document.getElementById("gd-random").addEventListener("click", () => {
  if (!gdTopics.length) return;
  selectedGDTopic = gdTopics[Math.floor(Math.random() * gdTopics.length)];
  renderGDTopics();
  document.getElementById("gd-hint").textContent =
    `🎲 Random topic: “${selectedGDTopic.title}”. Hit start!`;
});

document.getElementById("gd-start").addEventListener("click", () => {
  const hint = document.getElementById("gd-hint");
  if (!gdTopics.length) {
    hint.textContent = "Topics are still loading — wait a second.";
    return;
  }
  startGroupDiscussion(selectedGDTopic?.id);
});

async function loadGroupTopics() {
  try {
    const data = await api("/api/group-topics");
    gdPanelists = data.panelists ?? [];
    gdTopics = data.topics ?? [];
  } catch {
    gdPanelists = [];
    gdTopics = [];
  }
  renderPanelistStrip();
  renderGDTopics();
}

/* ================================================================== */
/* Indian Rounds tab — HR / aptitude / behavioral / case / comms / GD  */
/* ================================================================== */
let rounds = [];
let selectedRound = null;

function renderRounds() {
  const grid = document.getElementById("round-grid");
  grid.innerHTML = "";
  for (const r of rounds) {
    const accent = /^#[0-9a-fA-F]{6}$/.test(r.accent || "") ? r.accent : "#7c6cff";
    const card = document.createElement("div");
    card.className = "round-card" + (selectedRound?.id === r.id ? " active" : "");
    const qcount = r.questions?.length ? `${r.questions.length} questions` : "launches the GD panel";
    card.innerHTML = `
      <div class="round-emoji" style="background:${accent}22;border-color:${accent}66">${r.emoji}</div>
      <div class="round-check">✓</div>
      <b>${escapeHtml(r.name)}</b>
      <small>${escapeHtml(r.desc)}</small>
      <div class="round-qcount">${qcount}</div>`;
    card.addEventListener("click", () => {
      selectedRound = r;
      renderRounds();
      const hint = document.getElementById("r-hint");
      hint.textContent =
        r.id === "gd"
          ? "The GD round opens the 🎤 Group Discussion tab — pick a topic there."
          : `Ready for the ${r.name}. Pick who you're practicing as and hit start.`;
      hint.style.color = "";
    });
    grid.appendChild(card);
  }
}

document.getElementById("r-start").addEventListener("click", () => {
  const hint = document.getElementById("r-hint");
  const round = selectedRound;
  if (!round) {
    hint.textContent = "⚠️ Pick a round first.";
    hint.style.color = "var(--red)";
    return;
  }
  hint.style.color = "";

  if (round.id === "gd") {
    switchTab("gd");
    hint.textContent = "Choose a topic in the Group Discussion tab and hit start.";
    return;
  }

  const who = document.getElementById("r-candidate").value;
  let candidate;
  if (who === "my-profile") {
    candidate = buildCustomCandidate();
    if (candidate.missions.filter((m) => m.passed).length === 0) {
      hint.textContent = "⚠️ Your profile has no passed days — mark some in the 🧑 tab, or pick a roster candidate.";
      hint.style.color = "var(--red)";
      return;
    }
  } else {
    candidate = (state.allCandidates ?? []).find((c) => c.member.id === who) ?? state.allCandidates?.[0];
  }
  if (!candidate) return;

  const count = Math.min(Number(document.getElementById("r-count").value || 8), round.questions.length);
  startInterview(candidate, { questionCount: count, round: round.id });
});

function populateRoundCandidateSelect() {
  const sel = document.getElementById("r-candidate");
  sel.innerHTML = "";
  const mine = document.createElement("option");
  mine.value = "my-profile";
  mine.textContent = "🧑 My profile (from the Profile tab)";
  sel.appendChild(mine);
  for (const c of state.allCandidates ?? []) {
    const o = document.createElement("option");
    o.value = c.member.id;
    o.textContent = `${c.member.name} · ${c.member.jobRole}`;
    sel.appendChild(o);
  }
}

async function loadRounds() {
  try {
    const data = await api("/api/rounds");
    rounds = data.rounds ?? [];
  } catch {
    rounds = [];
  }
  renderRounds();
  populateRoundCandidateSelect();
}

/* ---------- Wire up ---------- */
function autoResize() {
  el.input.style.height = "auto";
  el.input.style.height = Math.min(el.input.scrollHeight, 140) + "px";
}

el.send.addEventListener("click", sendMessage);
el.reset.addEventListener("click", resetSession);
el.input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});
el.input.addEventListener("input", autoResize);
el.search.addEventListener("input", () => {
  const q = el.search.value.trim().toLowerCase();
  const list = (state.allCandidates ?? []).filter((c) =>
    `${c.member.name} ${c.member.jobRole} ${c.member.education}`.toLowerCase().includes(q));
  renderCandidates(list);
});
document.getElementById("course-search").addEventListener("input", (e) => renderCourses(e.target.value));
document.getElementById("kick-new").addEventListener("click", () => {
  el.kickOverlay.hidden = true;
  resetSession();
});

Proctor.init();
Call.init();
initTheme();

(async () => {
  await loadCandidates();
  await Voice.init();
  await loadCurriculum();
  await loadCompanies();
  await loadGroupTopics();
  await loadRounds();
})();
