export type Palette = {
  colors: string[];
  ink: string;
  paper: string;
  bg: string;
};

export class AIError extends Error {
  code: string;
  status: number;
  constructor(code: string, message: string, status = 0) {
    super(message);
    this.name = 'AIError';
    this.code = code;
    this.status = status;
  }
}

// Working models first (fast and free on the site key); the others are only fallbacks.
const TEXT_MODELS = ['gemini-3-flash-preview', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

export type VisionImage = { mime: string; data: string };

// Ask a vision model to look at pictures (uploaded images and frames taken from uploaded videos).
export async function visionText({
  prompt,
  images,
  signal,
}: {
  prompt: string;
  images: VisionImage[];
  signal?: AbortSignal;
}): Promise<{ text: string; model: string }> {
  let res: Response;
  try {
    res = await fetch('/api/ai/vision', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt, images }),
      signal,
    });
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err;
    throw new AIError('VISION_NETWORK', 'Could not reach the AI service to look at your uploads.', 599);
  }
  const raw = await res.text();
  let data: any = null;
  try {
    data = JSON.parse(raw);
  } catch {
    data = null;
  }
  if (!res.ok) {
    const msg =
      (typeof data?.message === 'string' && data.message) ||
      (typeof data?.error === 'string' && data.error) ||
      `The vision model failed (HTTP ${res.status}).`;
    throw new AIError('VISION_ERROR', msg, res.status);
  }
  const text = String(data?.text ?? '').trim();
  if (!text) throw new AIError('VISION_EMPTY', 'The vision model returned no answer.');
  return { text, model: String(data?.model || 'vision') };
}

type ModelResult = { text: string; model: string };

function extractText(data: any): { text: string; finishReason: string } {
  const candidate = data?.candidates?.[0];
  if (!candidate) return { text: '', finishReason: 'NO_CANDIDATE' };
  const parts = candidate?.content?.parts ?? [];
  const text = parts.map((p: any) => (typeof p?.text === 'string' ? p.text : '')).join('');
  return { text, finishReason: candidate?.finishReason ?? '' };
}

// Keep each call under the edge limit (100 s). A slow model must fall back to the next one.
const REQUEST_TIMEOUT_MS = 90_000;

async function postModel(model: string, payload: unknown, signal?: AbortSignal): Promise<{ ok: boolean; status: number; data: any; raw: string }> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  let res: Response;
  try {
    res = await fetch(`/api/ai/model?model=${encodeURIComponent(model)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: typeof payload === 'string' ? payload : JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (err) {
    if (timedOut && !signal?.aborted) {
      return { ok: false, status: 504, data: { error: { message: 'The AI model took too long to answer.' } }, raw: '' };
    }
    if ((err as Error)?.name === 'AbortError' && signal?.aborted) throw err;
    // A dropped connection is not fatal: the caller tries the next model.
    return { ok: false, status: 599, data: { error: { message: 'Network connection dropped.' } }, raw: '' };
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
  const raw = await res.text();
  let data: any = null;
  try {
    data = JSON.parse(raw);
  } catch {
    data = null;
  }
  return { ok: res.ok, status: res.status, data, raw };
}

function describeFailure(status: number, data: any): { retryable: boolean; code: string; message: string } {
  const apiError = data?.error;
  const apiMessage: string = apiError?.message || '';
  if (apiError === 'AI_NOT_CONFIGURED') {
    return { retryable: false, code: 'AI_NOT_CONFIGURED', message: 'Video generation is not connected yet. Add the AI key in the site secrets.' };
  }
  if (apiError && typeof apiError === 'string' && apiError === 'MODEL_NOT_ALLOWED') {
    return { retryable: false, code: 'MODEL_NOT_ALLOWED', message: `Model ${data?.model ?? ''} is not allowed.` };
  }
  if (status === 599) {
    return { retryable: true, code: 'NETWORK', message: 'Could not reach the AI service. Check your connection and try again.' };
  }
  const lower = apiMessage.toLowerCase();
  if (status === 503 || status === 504 || status === 500 || status === 429 || status === 524 || lower.includes('high demand') || lower.includes('overloaded') || lower.includes('try again') || lower.includes('too long')) {
    return { retryable: true, code: 'BUSY', message: apiMessage || `The AI service is busy (HTTP ${status}).` };
  }
  if (status === 404 && (lower.includes('no longer available') || lower.includes('not found') || lower.includes('not supported'))) {
    return { retryable: true, code: 'MODEL_UNAVAILABLE', message: apiMessage || `Model unavailable (HTTP ${status}).` };
  }
  if (!data && (status === 404 || status === 405)) {
    return { retryable: false, code: 'AI_NOT_CONFIGURED', message: 'Video generation is not connected yet. Add the AI key in the site secrets.' };
  }
  if (status === 400) {
    return { retryable: false, code: 'BAD_REQUEST', message: apiMessage || 'The AI service rejected the request.' };
  }
  return { retryable: false, code: 'AI_ERROR', message: apiMessage || `The AI service failed (HTTP ${status}).` };
}

// The worker gives up on the NVIDIA models after 140 s; wait a little longer to get its answer.
const NIM_TIMEOUT_MS = 160_000;
// Skip the NVIDIA call for a while after a failure, so the fallback models answer fast.
let nimDownUntil = 0;

async function nimText({
  system,
  user,
  schema,
  temperature,
  maxOutputTokens,
  signal,
}: {
  system: string;
  user: string;
  schema?: Record<string, unknown>;
  temperature: number;
  maxOutputTokens: number;
  signal?: AbortSignal;
}): Promise<{ text: string; model: string }> {
  if (Date.now() < nimDownUntil) throw new AIError('NIM_SKIP', 'The NVIDIA model is cooling down.', 503);
  const sys =
    system +
    (schema
      ? `\n\nReturn ONLY one valid JSON object with real content, no markdown fences, no text around it. It must match this JSON Schema (the schema only describes the shape of the answer: never return the schema itself):\n${JSON.stringify(schema)}`
      : '');
  const controller = new AbortController();
  let timedOut = false;
  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, NIM_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  let res: Response;
  try {
    res = await fetch('/api/ai/nim', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        messages: [
          { role: 'system', content: sys },
          { role: 'user', content: user },
        ],
        max_tokens: maxOutputTokens,
        temperature,
        stream: false,
      }),
      signal: controller.signal,
    });
  } catch (err) {
    if ((err as Error)?.name === 'AbortError' && signal?.aborted) throw err;
    nimDownUntil = Date.now() + 2 * 60_000;
    throw new AIError('NIM_NETWORK', timedOut ? 'The AI model took too long to answer.' : 'Could not reach the AI model.', timedOut ? 504 : 599);
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
  const raw = await res.text();
  let data: any = null;
  try {
    data = JSON.parse(raw);
  } catch {
    data = null;
  }
  // The worker sends an error inside the answer body when a long call fails after it began.
  if (res.ok && data && !Array.isArray(data?.choices) && data.error) {
    const status = Number(data.httpStatus) || 502;
    nimDownUntil = Date.now() + (status === 503 ? 10 * 60_000 : status === 502 ? 30_000 : 60_000);
    const msg =
      (typeof data.error === 'string' && typeof data.message === 'string' && data.message) ||
      (typeof data.error === 'string' ? data.error : data.error?.message) ||
      'The AI model failed.';
    throw new AIError('NIM_ERROR', String(msg).slice(0, 300), status);
  }
  if (!res.ok) {
    const msg =
      data?.error?.message || (typeof data?.error === 'string' ? data.error : '') || data?.detail || `The AI model failed (HTTP ${res.status}).`;
    nimDownUntil = Date.now() + (res.status === 503 ? 10 * 60_000 : res.status === 502 ? 30_000 : 60_000);
    throw new AIError('NIM_ERROR', String(msg).slice(0, 300), res.status);
  }
  const choice = data?.choices?.[0];
  const text = String(choice?.message?.content ?? '').trim();
  if (!text) {
    nimDownUntil = Date.now() + 60_000;
    throw new AIError('NIM_EMPTY', `The AI model returned no content (${choice?.finish_reason || 'empty'}).`);
  }
  return { text, model: String(data?.model || 'nvidia') };
}

export async function generateText({
  system,
  user,
  schema,
  temperature = 0.85,
  maxOutputTokens = 8192,
  models = TEXT_MODELS,
  signal,
}: {
  system: string;
  user: string;
  schema?: Record<string, unknown>;
  temperature?: number;
  maxOutputTokens?: number;
  models?: string[];
  signal?: AbortSignal;
}): Promise<ModelResult> {
  const payload: Record<string, unknown> = {
    contents: [{ role: 'user', parts: [{ text: user }] }],
    systemInstruction: { parts: [{ text: system }] },
    generationConfig: {
      temperature,
      maxOutputTokens,
      thinkingConfig: { thinkingBudget: 0 },
      ...(schema ? { responseMimeType: 'application/json', responseSchema: schema } : {}),
    },
  };

  let lastError: AIError | null = null;

  // 1. NVIDIA Nemotron first (fast and free). The worker picks the healthy model.
  if (!signal?.aborted) {
    try {
      const out = await nimText({
        system,
        user,
        schema,
        temperature,
        maxOutputTokens,
        signal,
      });
      return { text: out.text, model: out.model };
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') throw err;
      lastError = err as AIError;
      // Fall through to the Gemini models.
    }
  }

  // 2. Gemini models (fallback while the NVIDIA models are unavailable).
  const rounds = 2;
  for (let round = 0; round < rounds; round++) {
    for (const model of models) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      const result = await postModel(model, payload, signal);
      if (result.ok) {
        const { text, finishReason } = extractText(result.data);
        if (!text.trim()) {
          lastError = new AIError('EMPTY', `The AI returned no content (${finishReason || 'empty'}).`);
          continue;
        }
        return { text, model };
      }
      const fail = describeFailure(result.status, result.data);
      // Some models reject thinkingConfig; retry once without it.
      if (result.status === 400 && /thinking/i.test(fail.message)) {
        const cfg = { ...(payload.generationConfig as Record<string, unknown>) };
        delete (cfg as Record<string, unknown>).thinkingConfig;
        const retry = await postModel(model, { ...payload, generationConfig: cfg }, signal);
        if (retry.ok) {
          const { text, finishReason } = extractText(retry.data);
          if (text.trim()) return { text, model };
          lastError = new AIError('EMPTY', `The AI returned no content (${finishReason || 'empty'}).`);
          continue;
        }
        const retryFail = describeFailure(retry.status, retry.data);
        lastError = new AIError(retryFail.code, retryFail.message, retry.status);
        if (!retryFail.retryable) throw lastError;
        continue;
      }
      lastError = new AIError(fail.code, fail.message, result.status);
      if (!fail.retryable) throw lastError;
    }
    // One more pass over all models after a short pause for busy or dropped calls.
    if (round < rounds - 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 700));
    }
  }
  // All models failed: show a short, clear message instead of the raw provider error.
  if (lastError && (lastError.status === 429 || lastError.status === 502 || lastError.status === 503 || lastError.status === 504)) {
    throw new AIError('BUSY', 'The AI models are busy right now. Wait a moment and try again.', lastError.status);
  }
  throw lastError ?? new AIError('AI_ERROR', 'No AI model answered.');
}

// Escape raw newlines, tabs and control characters that sit inside JSON strings.
function escapeJsonControls(text: string): string {
  let out = '';
  let inStr = false;
  let esc = false;
  for (const ch of text) {
    if (inStr) {
      if (esc) {
        out += ch;
        esc = false;
        continue;
      }
      if (ch === '\\') {
        out += ch;
        esc = true;
        continue;
      }
      if (ch === '"') {
        inStr = false;
        out += ch;
        continue;
      }
      const code = ch.charCodeAt(0);
      if (code < 0x20) {
        if (ch === '\n' || ch === '\r' || ch === '\t') out += ' ';
        continue;
      }
      out += ch;
    } else {
      if (ch === '"') inStr = true;
      out += ch;
    }
  }
  return out;
}

export function parseJsonLoose(text: string): any {
  let cleaned = text.trim();
  const fence = cleaned.match(/^```(?:json)?\s*([\s\S]*?)```$/i);
  if (fence) cleaned = fence[1].trim();
  const tryParse = (value: string) => {
    try {
      return { ok: true as const, value: JSON.parse(value) };
    } catch (err) {
      return { ok: false as const, error: (err as Error)?.message || 'invalid JSON' };
    }
  };
  const first = tryParse(cleaned);
  if (first.ok) return first.value;
  const open = cleaned.indexOf('{');
  const close = cleaned.lastIndexOf('}');
  const body = open >= 0 && close > open ? cleaned.slice(open, close + 1) : '';
  if (!body) throw new Error('The AI answer was not valid JSON.');
  const second = tryParse(body);
  if (second.ok) return second.value;
  // Last try: raw line breaks inside strings and trailing commas are the usual model mistakes.
  const fixed = escapeJsonControls(body).replace(/,\s*([}\]])/g, '$1');
  const third = tryParse(fixed);
  if (third.ok) return third.value;
  throw new Error(`The AI answer was not valid JSON (${second.error}).`);
}

export function cleanCode(text: string): string {
  let code = text.trim();
  const fence = code.match(/^```(?:js|javascript)?\s*\n([\s\S]*?)```$/i);
  if (fence) code = fence[1];
  // If a full HTML document slipped through, keep only the script body.
  const script = code.match(/<script[^>]*>([\s\S]*?)<\/script>/i);
  if (script) code = script[1];
  code = code.replace(/^\s*import\s+.*$/gm, '');
  code = code.replace(/^\s*export\s+/gm, '');
  return code.trim();
}

function trimSilence(samples: Float32Array, sampleRate: number): Float32Array {
  const threshold = 0.004;
  let first = 0;
  let last = samples.length - 1;
  while (first < last && Math.abs(samples[first]) < threshold) first++;
  while (last > first && Math.abs(samples[last]) < threshold) last--;
  const pad = Math.round(sampleRate * 0.04);
  const start = Math.max(0, first - pad);
  const end = Math.min(samples.length, last + pad);
  return samples.subarray(start, end);
}

export type TtsClip = { samples: Float32Array; sampleRate: number; duration: number };

function parseWav(buffer: ArrayBuffer): { samples: Float32Array; sampleRate: number } {
  const view = new DataView(buffer);
  const tag = (off: number) =>
    String.fromCharCode(view.getUint8(off), view.getUint8(off + 1), view.getUint8(off + 2), view.getUint8(off + 3));
  if (view.byteLength < 44 || tag(0) !== 'RIFF' || tag(8) !== 'WAVE') {
    throw new AIError('TTS_BAD_AUDIO', 'The voice service returned an audio file the app cannot read.');
  }
  let off = 12;
  let format = 1;
  let channels = 1;
  let sampleRate = 24000;
  let bits = 16;
  let dataOff = -1;
  let dataLen = 0;
  while (off + 8 <= view.byteLength) {
    const id = tag(off);
    const size = view.getUint32(off + 4, true);
    const body = off + 8;
    if (id === 'fmt ') {
      format = view.getUint16(body, true);
      channels = Math.max(1, view.getUint16(body + 2, true));
      sampleRate = view.getUint32(body + 4, true) || 24000;
      bits = view.getUint16(body + 14, true) || 16;
    } else if (id === 'data') {
      dataOff = body;
      dataLen = Math.min(size, view.byteLength - body);
      break;
    }
    off = body + size + (size & 1);
  }
  if (dataOff < 0 || dataLen <= 0) {
    throw new AIError('TTS_BAD_AUDIO', 'The voice service returned an empty audio file.');
  }
  const bytesPer = Math.max(1, bits / 8);
  const frames = Math.floor(dataLen / (bytesPer * channels));
  const samples = new Float32Array(frames);
  const read = (p: number) => {
    if (format === 3) {
      return bits === 64 ? view.getFloat64(p, true) : bits === 32 ? view.getFloat32(p, true) : 0;
    }
    if (bits === 8) return (view.getUint8(p) - 128) / 128;
    if (bits === 16) return view.getInt16(p, true) / 32768;
    if (bits === 24) return (view.getUint8(p) | (view.getUint8(p + 1) << 8) | (view.getInt8(p + 2) << 16)) / 8388608;
    if (bits === 32) return view.getInt32(p, true) / 2147483648;
    return 0;
  };
  for (let i = 0; i < frames; i++) {
    let sum = 0;
    for (let c = 0; c < channels; c++) sum += read(dataOff + (i * channels + c) * bytesPer);
    samples[i] = sum / channels;
  }
  return { samples, sampleRate };
}

async function decodeAudio(buffer: ArrayBuffer): Promise<{ samples: Float32Array; sampleRate: number }> {
  const head = new TextDecoder('latin1').decode(new Uint8Array(buffer, 0, Math.min(12, buffer.byteLength)));
  if (head.startsWith('RIFF') && head.slice(8, 12) === 'WAVE') return parseWav(buffer);
  const Ctor: typeof OfflineAudioContext | undefined =
    window.OfflineAudioContext || (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  if (!Ctor) throw new AIError('TTS_BAD_AUDIO', 'This browser cannot decode the voice audio.');
  const ctx = new Ctor(1, 1, 24000);
  let decoded: AudioBuffer;
  try {
    decoded = await ctx.decodeAudioData(buffer.slice(0));
  } catch {
    throw new AIError('TTS_BAD_AUDIO', 'The voice service returned an audio file the app cannot read.');
  }
  const frames = decoded.length;
  const samples = new Float32Array(frames);
  const chans = decoded.numberOfChannels;
  for (let c = 0; c < chans; c++) {
    const data = decoded.getChannelData(c);
    for (let i = 0; i < frames; i++) samples[i] += data[i] / chans;
  }
  return { samples, sampleRate: decoded.sampleRate };
}

// Voice comes from the Microsoft Edge read-aloud voices (free), through our own worker route.
// Only the narration text is sent: no instruction text, so nothing extra can be read aloud.
export async function synthesizeSpeech(text: string, signal?: AbortSignal, voice?: string): Promise<TtsClip> {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) throw new AIError('EMPTY', 'There is no text to speak.');

  let lastError: AIError | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    let res: Response;
    try {
      res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(voice && voice.trim() ? { text: clean, voice: voice.trim() } : { text: clean }),
        signal,
      });
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') throw err;
      lastError = new AIError('TTS_NETWORK', 'Could not reach the voice service. Check your connection.', 599);
      await new Promise((resolve) => window.setTimeout(resolve, 600));
      continue;
    }
    if (!res.ok) {
      let data: any = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }
      const code = typeof data?.error === 'string' ? data.error : 'TTS_ERROR';
      const message =
        typeof data?.message === 'string' && data.message.trim()
          ? data.message.trim()
          : `The voice service failed (HTTP ${res.status}).`;
      if (code === 'TTS_NOT_CONFIGURED' || code === 'TTS_AUTH' || code === 'TTS_BAD_AUDIO' || code === 'BAD_REQUEST') {
        throw new AIError(code, message, res.status);
      }
      lastError = new AIError(code, message, res.status);
      await new Promise((resolve) => window.setTimeout(resolve, 600));
      continue;
    }
    const buffer = await res.arrayBuffer();
    const { samples, sampleRate } = await decodeAudio(buffer);
    const trimmed = trimSilence(samples, sampleRate);
    if (trimmed.length < sampleRate * 0.05) {
      lastError = new AIError('TTS_EMPTY', 'The voice service returned empty audio.');
      await new Promise((resolve) => window.setTimeout(resolve, 500));
      continue;
    }
    return { samples: trimmed, sampleRate, duration: trimmed.length / sampleRate };
  }
  throw lastError ?? new AIError('TTS_ERROR', 'The voice service failed.');
}
