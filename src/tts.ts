/**
 * ElevenLabs Text-to-Speech integration (server-side proxy).
 *
 * The browser never sees the API key: the UI calls POST /api/tts on this
 * server, which proxies to ElevenLabs and streams the audio back. If no
 * ELEVEN_LABS_API_KEY is set, the UI automatically falls back to the
 * browser's built-in speechSynthesis voices, so voice still works — it just
 * sounds less premium.
 *
 *   ELEVEN_LABS_API_KEY       ElevenLabs API key (enables the proxy)
 *   ELEVEN_LABS_MODEL         model id, default "eleven_flash_v2_5" (low latency)
 *   ELEVEN_LABS_VOICE_MALE    voice id for the male interviewer  (default: Adam)
 *   ELEVEN_LABS_VOICE_FEMALE  voice id for the female interviewer (default: Rachel)
 */

const KEY = process.env.ELEVEN_LABS_API_KEY ?? "";
const MODEL = process.env.ELEVEN_LABS_MODEL ?? "eleven_flash_v2_5";

export interface VoiceInfo {
  voice_id: string;
  name: string;
  labels: Record<string, string>;
}

export const DEFAULT_VOICES: VoiceInfo[] = [
  {
    voice_id: process.env.ELEVEN_LABS_VOICE_FEMALE ?? "21m00Tcm4TlvDq8ikWAM",
    name: "Rachel",
    labels: { gender: "female" },
  },
  {
    voice_id: process.env.ELEVEN_LABS_VOICE_MALE ?? "pNInz6obpgDQGcFmaJgB",
    name: "Adam",
    labels: { gender: "male" },
  },
];

export function ttsEnabled(): boolean {
  return KEY.length > 0;
}

export function ttsDescription(): string {
  return ttsEnabled()
    ? `enabled (${MODEL})`
    : "disabled (set ELEVEN_LABS_API_KEY to enable; browser TTS fallback active)";
}

export function ttsStatus(): { elevenlabs: boolean; description: string } {
  return { elevenlabs: ttsEnabled(), description: ttsDescription() };
}

/**
 * List ElevenLabs voices. Fails soft: when the API key is missing or the
 * upstream call fails, returns the two default interviewer voices.
 */
export async function listVoices(): Promise<VoiceInfo[]> {
  if (!ttsEnabled()) return DEFAULT_VOICES;
  try {
    const res = await fetch("https://api.elevenlabs.io/v1/voices", {
      headers: { "xi-api-key": KEY },
    });
    if (!res.ok) return DEFAULT_VOICES;
    const data = (await res.json()) as { voices?: VoiceInfo[] };
    const voices = (data.voices ?? []).filter((v) => v && v.voice_id && v.name);
    return voices.length > 0 ? voices : DEFAULT_VOICES;
  } catch {
    return DEFAULT_VOICES;
  }
}

/**
 * Synthesize speech via ElevenLabs. Returns the upstream body stream so the
 * server can pipe audio/mpeg straight back to the browser.
 */
export async function synthesize(
  text: string,
  voiceId: string,
): Promise<{ stream: ReadableStream<Uint8Array> | null; status: number; error?: string }> {
  const upstream = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`,
    {
      method: "POST",
      headers: {
        "xi-api-key": KEY,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text,
        model_id: MODEL,
        voice_settings: {
          stability: 0.55,
          similarity_boost: 0.8,
          style: 0.15,
          use_speaker_boost: true,
        },
      }),
    },
  );

  if (!upstream.ok) {
    const detail = await upstream.text().catch(() => "");
    return { stream: null, status: upstream.status, error: detail.slice(0, 300) };
  }
  return { stream: upstream.body, status: 200 };
}
