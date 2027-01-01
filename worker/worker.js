import { generateSecMsGec } from './edge-gec.js';

const UPSTREAM = 'https://generativelanguage.googleapis.com/v1beta';


// NVIDIA's free endpoint (integrate.api.nvidia.com) sometimes accepts a request and never
// answers (models "jammed" for hours). So we stream each candidate, require a first chunk
// within NIM_FIRST_MS, and fall back to the next healthy model.
// Only the Nemotron models answer reliably right now. Kimi, minimax, GLM, qwen and step
// hang on the free endpoint, so they are not tried.
const NIM_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
const NIM_FIRST_MS = 12_000;
const NIM_DEADLINE_MS = 140_000;
const NIM_OFF = { chat_template_kwargs: { enable_thinking: false } };
const NIM_CANDIDATES = [
  // Fastest healthy model first: about 20 s for one scene. Ultra is stronger but slower.
  { model: 'nvidia/nemotron-3.5-lightning-30b-a3b', extra: NIM_OFF },
  { model: 'nvidia/nemotron-3-ultra-550b-a55b', extra: NIM_OFF },
  { model: 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning', extra: NIM_OFF },
];
const NIM_SKIP_MS = 5 * 60_000;
const nimSkipUntil = new Map();

async function nimOnce({ key, model, extra, messages, temperature, maxTokens, signal, deadline }) {
  const ac = new AbortController();
  const onAbort = () => ac.abort();
  if (signal) signal.addEventListener('abort', onAbort, { once: true });
  const left = () => Math.max(1000, deadline - Date.now());
  let firstTimer = setTimeout(() => ac.abort(), Math.min(NIM_FIRST_MS, left()));
  let totalTimer = null;
  try {
    const res = await fetch(NIM_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'text/event-stream',
        authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature,
        max_tokens: maxTokens,
        stream: true,
        ...extra,
      }),
      signal: ac.signal,
    });
    if (!res.ok) {
      const raw = await res.text();
      let msg = `HTTP ${res.status}`;
      try {
        const d = JSON.parse(raw);
        msg = d?.detail || d?.error?.message || d?.title || msg;
      } catch {
        if (raw) msg = raw.slice(0, 200);
      }
      return { ok: false, status: res.status === 401 || res.status === 403 ? 502 : res.status, message: `${model}: ${msg}` };
    }
    const ctype = (res.headers.get('content-type') || '').toLowerCase();
    if (ctype.includes('application/json')) {
      clearTimeout(firstTimer);
      firstTimer = null;
      const data = await res.json();
      const text = String(data?.choices?.[0]?.message?.content ?? '');
      if (!text.trim()) return { ok: false, status: 502, message: `${model}: empty answer` };
      return { ok: true, data: { ...data, model } };
    }
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    let text = '';
    let finish = null;
    let usage = null;
    let id = `chatcmpl-${Date.now()}`;
    let first = true;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let idx;
      while ((idx = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        let ev;
        try {
          ev = JSON.parse(payload);
        } catch {
          continue;
        }
        if (first) {
          first = false;
          clearTimeout(firstTimer);
          firstTimer = null;
          totalTimer = setTimeout(() => ac.abort(), left());
        }
        if (ev.id) id = ev.id;
        if (ev.usage) usage = ev.usage;
        const ch = ev.choices?.[0];
        if (ch) {
          if (typeof ch.delta?.content === 'string') text += ch.delta.content;
          if (ch.finish_reason) finish = ch.finish_reason;
        }
      }
    }
    if (!text.trim()) return { ok: false, status: 502, message: `${model}: empty answer` };
    return {
      ok: true,
      data: {
        id,
        object: 'chat.completion',
        model,
        choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: finish || 'stop' }],
        usage,
      },
    };
  } catch (err) {
    const aborted = ac.signal.aborted;
    return {
      ok: false,
      status: 504,
      message: `${model}: ${aborted ? 'no answer in time (jammed)' : 'network error'}`,
    };
  } finally {
    if (firstTimer) clearTimeout(firstTimer);
    if (totalTimer) clearTimeout(totalTimer);
    if (signal) signal.removeEventListener('abort', onAbort);
  }
}

async function nimChat({ key, messages, temperature, maxTokens }) {
  const attempts = [];
  const deadline = Date.now() + NIM_DEADLINE_MS;
  for (const cand of NIM_CANDIDATES) {
    const skipUntil = nimSkipUntil.get(cand.model) || 0;
    if (Date.now() < skipUntil) {
      attempts.push(`${cand.model}: skipped (recently jammed)`);
      continue;
    }
    if (deadline - Date.now() < 8000) {
      attempts.push(`${cand.model}: skipped (no time left)`);
      continue;
    }
    const r = await nimOnce({ key, ...cand, messages, temperature, maxTokens, deadline });
    if (r.ok) {
      nimSkipUntil.delete(cand.model);
      return r;
    }
    attempts.push(r.message);
    // A timeout means the model is jammed: stop trying it for a while.
    if (r.status === 504) nimSkipUntil.set(cand.model, Date.now() + NIM_SKIP_MS);
  }
  return { ok: false, status: 502, message: `All NVIDIA models failed: ${attempts.join('; ')}`, attempts };
}

const ALLOWED_MODELS = new Set([
  'gemini-3-flash-preview',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-3.7-flash',
]);
// Models that can look at pictures (uploaded images and video frames).
const VISION_MODELS = ['gemini-3-flash-preview', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

function sameOrigin(request, url) {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === url.host;
  } catch {
    return false;
  }
}


// --- Microsoft Edge read-aloud voices (the same neural voices as "Read aloud" in Edge).
// Free, no account. Protocol ported from rany2/edge-tts (MIT).
const EDGE_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const EDGE_WS = 'https://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1';
const EDGE_WS_NEW = 'https://api.msedgeservices.com/tts/cognitiveservices/websocket/v1';
const EDGE_VERSION = '2-143.0.3650.75';
const EDGE_VOICE = 'en-US-AvaMultilingualNeural';
const EDGE_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0';

class VoiceError extends Error {
  constructor(code, message, status = 502) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

function edgeDate() {
  const d = new Date();
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const p = (n) => String(n).padStart(2, '0');
  return `${days[d.getUTCDay()]} ${months[d.getUTCMonth()]} ${p(d.getUTCDate())} ${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(
    d.getUTCMinutes(),
  )}:${p(d.getUTCSeconds())} GMT+0000 (Coordinated Universal Time)`;
}

function cleanXml(text) {
  return text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, ' ');
}

function edgeVoiceFull(voice) {
  const m = /^([a-z]{2,})-([A-Z]{2,})-(.+Neural)$/.exec(voice);
  if (!m) return voice;
  let name = m[3];
  let region = m[2];
  if (name.includes('-')) {
    const parts = name.split('-');
    region += `-${parts.shift()}`;
    name = parts.join('-');
  }
  return `Microsoft Server Speech Text to Speech Voice (${m[1]}-${region}, ${name})`;
}

async function edgeAttempt(text, voiceName, extraOrigin, endpoint) {
  const url = new URL(endpoint === 'new' ? EDGE_WS_NEW : EDGE_WS);
  if (endpoint === 'new') url.searchParams.set('Ocp-Apim-Subscription-Key', EDGE_TOKEN);
  else url.searchParams.set('TrustedClientToken', EDGE_TOKEN);
  url.searchParams.set('Sec-MS-GEC', generateSecMsGec(EDGE_TOKEN));
  url.searchParams.set('Sec-MS-GEC-Version', EDGE_VERSION);
  url.searchParams.set('ConnectionId', crypto.randomUUID().replace(/-/g, ''));
  const muid = Array.from(crypto.getRandomValues(new Uint8Array(16)))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  const headers = {
    'User-Agent': EDGE_UA,
    'Accept-Language': 'en-US,en;q=0.9',
    'Accept-Encoding': 'gzip, deflate, br, zstd',
    Pragma: 'no-cache',
    'Cache-Control': 'no-cache',
    'Sec-WebSocket-Version': '13',
    Upgrade: 'websocket',
    Cookie: `muid=${muid};`,
  };
  if (extraOrigin) headers.Origin = 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold';

  let res;
  try {
    res = await fetch(url.toString(), { headers });
  } catch {
    throw new VoiceError('TTS_NETWORK', 'Could not reach the Microsoft voice service.');
  }
  if (res.status !== 101 || !res.webSocket) {
    if (res.status === 429) throw new VoiceError('TTS_BUSY', 'The Microsoft voice service is busy. Try again in a moment.', 429);
    throw new VoiceError('TTS_BLOCKED', `The Microsoft voice service refused the connection (HTTP ${res.status}).`);
  }
  const ws = res.webSocket;
  ws.accept();

  const mp3 = await new Promise((resolve, reject) => {
    const parts = [];
    const pending = [];
    let seq = 0;
    let done = false;
    const timer = setTimeout(() => finish(new VoiceError('TTS_TIMEOUT', 'The Microsoft voice service took too long.', 504)), 30000);

    function finish(err) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try {
        ws.close();
      } catch {
        // already closed
      }
      if (err) {
        reject(err);
        return;
      }
      Promise.all(pending)
        .catch(() => undefined)
        .then(() => {
          if (parts.length === 0) {
            reject(new VoiceError('TTS_EMPTY', 'The voice service returned no audio.'));
            return;
          }
          parts.sort((a, b) => a.seq - b.seq);
          let total = 0;
          for (const part of parts) total += part.body.length;
          const out = new Uint8Array(total);
          let at = 0;
          for (const part of parts) {
            out.set(part.body, at);
            at += part.body.length;
          }
          resolve(out.buffer);
        });
    }

    function takeAudio(mySeq, bytes) {
      if (bytes.length < 4) return;
      const headerLen = (bytes[0] << 8) | bytes[1];
      if (bytes.length <= 2 + headerLen) return;
      const header = new TextDecoder().decode(bytes.subarray(2, 2 + headerLen));
      if (!header.includes('Path:audio')) return;
      const body = bytes.subarray(2 + headerLen);
      if (body.length === 0) return;
      parts.push({ seq: mySeq, body: body.slice() });
    }

    ws.addEventListener('message', (event) => {
      const data = event.data;
      if (typeof data === 'string') {
        if (data.includes('Path:turn.end')) finish(null);
        return;
      }
      const mySeq = seq++;
      if (data instanceof ArrayBuffer) {
        takeAudio(mySeq, new Uint8Array(data));
        return;
      }
      if (ArrayBuffer.isView(data)) {
        takeAudio(mySeq, new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
        return;
      }
      if (data && typeof data.arrayBuffer === 'function') {
        pending.push(
          Promise.resolve(data.arrayBuffer())
            .then((buf) => takeAudio(mySeq, new Uint8Array(buf)))
            .catch(() => undefined),
        );
      }
    });
    ws.addEventListener('close', () => {
      if (!done) finish(parts.length > 0 || pending.length > 0 ? null : new VoiceError('TTS_EMPTY', 'The voice service closed before sending audio.'));
    });
    ws.addEventListener('error', () => finish(new VoiceError('TTS_NETWORK', 'The voice connection failed.')));

    const stamp = edgeDate();
    ws.send(
      `X-Timestamp:${stamp}\r\n` +
        'Content-Type:application/json; charset=utf-8\r\n' +
        'Path:speech.config\r\n\r\n' +
        '{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},' +
        '"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}\r\n',
    );
    const ssml =
      `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='en-US'><voice name='${xmlEscape(voiceName)}'>` +
      `<prosody pitch='+0Hz' rate='+0%' volume='+0%'>${xmlEscape(cleanXml(text))}</prosody></voice></speak>`;
    ws.send(
      `X-RequestId:${crypto.randomUUID().replace(/-/g, '')}\r\n` +
        'Content-Type:application/ssml+xml\r\n' +
        `X-Timestamp:${stamp}Z\r\n` +
        'Path:ssml\r\n\r\n' +
        ssml,
    );
  });
  return mp3;
}

async function edgeSynthesize(text, voice) {
  const variants = [
    { name: edgeVoiceFull(voice), origin: true, endpoint: 'old' },
    { name: edgeVoiceFull(voice), origin: true, endpoint: 'new' },
  ];
  let lastErr = null;
  for (let round = 0; round < 3; round++) {
    for (let i = 0; i < variants.length; i++) {
      const v = variants[i];
      try {
        return await edgeAttempt(text, v.name, v.origin, v.endpoint);
      } catch (err) {
        lastErr = err;
        // A dead endpoint is not worth a second try; a busy one is.
        if (err instanceof VoiceError && err.code === 'TTS_BLOCKED') variants.splice(i, 1), i--;
        if (err instanceof VoiceError && err.code === 'TTS_BUSY') break;
        if (err instanceof VoiceError && err.code === 'TTS_NETWORK') break;
      }
    }
    if (round < 2) await new Promise((resolve) => setTimeout(resolve, 900 + round * 900));
  }
  throw lastErr instanceof VoiceError ? lastErr : new VoiceError('TTS_ERROR', 'The voice service failed.');
}

function xmlEscape(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}

function getKey(env) {
  return env.GEMINI_API_KEY || env.Gemini || env.GOOGLE_API_KEY || '';
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/ai/health') {
      const key = getKey(env);
      if (!key) return json({ ok: false, error: 'AI_NOT_CONFIGURED' }, 503);
      const upstream = await fetch(`${UPSTREAM}/models?pageSize=1`, { headers: { 'x-goog-api-key': key } });
      return json({ ok: upstream.ok, upstreamStatus: upstream.status }, upstream.ok ? 200 : 502);
    }

    if (url.pathname === '/api/ai/tts') {
      if (request.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);
      if (!sameOrigin(request, url)) return json({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
      let body = null;
      try {
        body = await request.json();
      } catch {
        body = null;
      }
      const text = String(body && typeof body.text === 'string' ? body.text : '').replace(/\s+/g, ' ').trim();
      if (!text) return json({ error: 'BAD_REQUEST', message: 'There is no text to speak.' }, 400);
      if (text.length > 1200) return json({ error: 'BAD_REQUEST', message: 'The narration line is too long.' }, 400);
      const voice = String(body && typeof body.voice === 'string' && body.voice.trim() ? body.voice.trim() : EDGE_VOICE);
      try {
        const audio = await edgeSynthesize(text, voice);
        return new Response(audio, { status: 200, headers: { 'content-type': 'audio/mpeg', 'cache-control': 'no-store' } });
      } catch (err) {
        if (err instanceof VoiceError) {
          return json({ error: err.code, message: err.message }, err.status);
        }
        return json({ error: 'TTS_ERROR', message: 'The voice service failed.' }, 502);
      }
    }

    if (url.pathname === '/api/ai/nim' || url.pathname === '/api/ai/kimi') {
      if (request.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);
      if (!sameOrigin(request, url)) return json({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
      const key = (env.KIMI_API_KEY || env.NVIDIA_API_KEY || '').trim();
      if (!key) {
        return json(
          { error: 'AI_NOT_CONFIGURED', message: 'The AI model is not connected yet. Add the NVIDIA key in the site secrets.' },
          503,
        );
      }
      const body = await request.text();
      if (body.length > 2_000_000) return json({ error: 'BODY_TOO_LARGE' }, 413);
      let reqBody;
      try {
        reqBody = JSON.parse(body);
      } catch {
        return json({ error: 'BAD_REQUEST', message: 'Invalid JSON.' }, 400);
      }
      const messages = Array.isArray(reqBody?.messages) ? reqBody.messages : [];
      if (!messages.length) return json({ error: 'BAD_REQUEST', message: 'No messages.' }, 400);
      const temperature = typeof reqBody?.temperature === 'number' ? reqBody.temperature : 0.6;
      const maxTokens = Number.isFinite(reqBody?.max_tokens) ? Number(reqBody.max_tokens) : 8192;
      const job = nimChat({ key, messages, temperature, maxTokens });
      // Answer at once and keep the response alive with harmless spaces (JSON allows them
      // before the body), so the site gateway does not cut the request before the model answers.
      const { readable, writable } = new TransformStream();
      const writer = writable.getWriter();
      const enc = new TextEncoder();
      let chain = Promise.resolve();
      const write = (text) => {
        chain = chain.then(() => writer.write(enc.encode(text))).catch(() => undefined);
        return chain;
      };
      void write(' ');
      const keep = setInterval(() => void write(' '), 4000);
      void job
        .then((result) => {
          clearInterval(keep);
          const payload = result.ok
            ? result.data
            : { error: 'AI_ERROR', message: result.message, attempts: result.attempts, httpStatus: result.status || 502 };
          return write(JSON.stringify(payload));
        })
        .catch(() => {
          clearInterval(keep);
          return write(JSON.stringify({ error: 'AI_ERROR', message: 'All NVIDIA models failed.' }));
        })
        .finally(() => {
          chain = chain.then(() => writer.close()).catch(() => undefined);
        });
      return new Response(readable, {
        status: 200,
        headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
      });
    }

    if (url.pathname === '/api/ai/vision') {
      if (request.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);
      if (!sameOrigin(request, url)) return json({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
      const key = getKey(env);
      if (!key) {
        return json(
          { error: 'AI_NOT_CONFIGURED', message: 'Looking at uploads is not connected yet. Add the Gemini key in the site secrets.' },
          503,
        );
      }
      const body = await request.text();
      if (body.length > 6_000_000) return json({ error: 'BODY_TOO_LARGE' }, 413);
      let reqBody;
      try {
        reqBody = JSON.parse(body);
      } catch {
        return json({ error: 'BAD_REQUEST', message: 'Invalid JSON.' }, 400);
      }
      const prompt = String(reqBody?.prompt ?? '').trim();
      const images = Array.isArray(reqBody?.images)
        ? reqBody.images.filter((im) => im && typeof im.data === 'string' && im.data.length > 0).slice(0, 12)
        : [];
      if (!prompt || images.length === 0) return json({ error: 'BAD_REQUEST', message: 'No images to look at.' }, 400);
      const parts = [
        { text: prompt },
        ...images.map((im) => ({
          inline_data: { mime_type: typeof im.mime === 'string' && im.mime ? im.mime : 'image/jpeg', data: im.data },
        })),
      ];
      const payload = JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 1024 },
      });
      const attempts = [];
      for (const model of VISION_MODELS) {
        try {
          const upstream = await fetch(`${UPSTREAM}/models/${model}:generateContent`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
            body: payload,
          });
          const data = await upstream.json().catch(() => null);
          if (!upstream.ok) {
            attempts.push(`${model}: HTTP ${upstream.status}`);
            if ([429, 500, 503, 404].includes(upstream.status)) continue;
            break;
          }
          const text = (data?.candidates?.[0]?.content?.parts ?? [])
            .map((p) => (typeof p?.text === 'string' ? p.text : ''))
            .join('')
            .trim();
          if (!text) {
            attempts.push(`${model}: empty answer`);
            continue;
          }
          return json({ text, model });
        } catch {
          attempts.push(`${model}: network error`);
        }
      }
      return json({ error: 'VISION_ERROR', message: `No vision model answered (${attempts.join('; ')}).` }, 502);
    }

    if (url.pathname === '/api/ai/model') {
      if (request.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);
      if (!sameOrigin(request, url)) return json({ error: 'ORIGIN_NOT_ALLOWED' }, 403);
      const key = getKey(env);
      if (!key) return json({ error: 'AI_NOT_CONFIGURED', message: 'Add GEMINI_API_KEY to Sites -> Secrets.' }, 503);
      const model = url.searchParams.get('model') || '';
      if (!ALLOWED_MODELS.has(model)) return json({ error: 'MODEL_NOT_ALLOWED', model }, 400);
      const body = await request.text();
      if (body.length > 2_000_000) return json({ error: 'BODY_TOO_LARGE' }, 413);
      const upstream = await fetch(`${UPSTREAM}/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body,
      });
      const text = await upstream.text();
      return new Response(text, {
        status: upstream.status,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'no-store',
          'x-ai-model': model,
        },
      });
    }

    const res = await env.ASSETS.fetch(request);
    const ctype = (res.headers.get('content-type') || '').toLowerCase();
    const path = url.pathname;
    // A missing script, style or media file must be a 404, never the HTML page.
    if (ctype.includes('text/html') && /^\/(assets|styles|explainer)\//.test(path)) {
      return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }
    if (ctype.includes('text/html') && /\.(js|mjs|css|webm|png|jpe?g|webp|svg|woff2?|mp3|json)$/i.test(path)) {
      return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }
    // Never serve a stale copy of the page after a deploy: the page names the current build files.
    if (ctype.includes('text/html')) {
      const headers = new Headers(res.headers);
      headers.set('cache-control', 'no-store');
      return new Response(res.body, { status: res.status, headers });
    }
    return res;
  },
};
