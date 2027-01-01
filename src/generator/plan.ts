import { generateText, parseJsonLoose } from './api';
import type { Aspect } from './aspect';
import { PLAN_SCHEMA, planSystem, planUser, type StyleSpec } from './prompts';

export type PlanCue = { start: number; end: number; text: string };
export type PlanAct = { start: number; end: number; title: string; brief: string };
export type Plan = {
  title: string;
  log: { outline: string; code: string[]; voice: string; sound: string; render: string; done: string };
  cues: PlanCue[];
  acts: PlanAct[];
};

export const MAX_CUE_CHARS = 96;

export async function makePlan(opts: {
  topic: string;
  style: StyleSpec;
  lengthSec: number;
  episodeIndex: number;
  episodeCount: number;
  uploadsNote?: string;
  aspect?: Aspect;
  signal?: AbortSignal;
}): Promise<{ plan: Plan; model: string }> {
  // Every episode is its own video: the plan covers one episode only.
  const total = opts.lengthSec;
  const actCount = Math.max(1, Math.ceil(total / 15));
  const system = planSystem(total, opts.episodeIndex, opts.episodeCount, opts.lengthSec, actCount, MAX_CUE_CHARS, opts.style, opts.aspect ?? '9:16');
  const baseUser = planUser(opts.topic, opts.style, opts.episodeIndex, opts.episodeCount, opts.lengthSec, opts.uploadsNote);
  let lastRaw = '';
  let lastError = '';
  // The free models sometimes send broken JSON or copy the schema: ask again with the error, up to three times.
  for (let attempt = 0; attempt < 3; attempt++) {
    if (opts.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    const schemaEcho = attempt > 0 && /"properties"\s*:/.test(lastRaw) && !/"(cues|acts)"\s*:/.test(lastRaw);
    const prev = schemaEcho || !lastRaw ? '' : `\n\nPrevious answer:\n${lastRaw.slice(0, 6000)}`;
    const user =
      attempt === 0
        ? baseUser
        : `${baseUser}\n\nYour previous answer was not usable (${lastError}). Write the video plan itself as ONE valid JSON object with the keys "title", "log", "cues" and "acts". Do not return the JSON Schema or an example: replace every value with real content for this topic. Escape quotes inside strings, do not use raw line breaks inside strings, no markdown fences, no text around it.${prev}`;
    const { text, model } = await generateText({
      system,
      user,
      schema: PLAN_SCHEMA,
      temperature: attempt === 0 ? 0.9 : 0.5,
      maxOutputTokens: 8192,
      signal: opts.signal,
    });
    try {
      let raw = parseJsonLoose(text);
      // The model sometimes wraps the real plan inside a schema-like envelope: {"type":"OBJECT","properties":{...plan...}}.
      if (raw && typeof raw === 'object' && !Array.isArray(raw) && raw.properties && typeof raw.properties === 'object') {
        const inner = raw.properties;
        if (Array.isArray(inner.cues) || Array.isArray(inner.narration) || Array.isArray(inner.lines)) raw = inner;
      }
      if (looksLikeSchema(raw)) throw new Error('the answer was the JSON Schema, not the plan');
      const cues = pickCues(raw).filter((c: any) => (typeof c === 'string' ? c.trim() : String(c?.text ?? '').trim()));
      if (cues.length === 0) throw new Error('the plan has no cues (narration lines)');
      const plan = normalizePlan(raw, total, actCount);
      return { plan, model };
    } catch (err) {
      lastRaw = text;
      lastError = (err as Error)?.message || 'invalid JSON';
    }
  }
  // Every AI attempt failed: use a simple local plan so the video still finishes.
  return { plan: fallbackPlan(opts.topic, opts.style, total, actCount), model: 'local-fallback' };
}

// The model sometimes answers with the JSON Schema, or names the lists differently.
function looksLikeSchema(raw: any): boolean {
  return Boolean(raw && typeof raw === 'object' && !Array.isArray(raw) && (raw.properties || raw.$schema) && !raw.cues && !raw.narration && !raw.lines);
}

function pickCues(raw: any): any[] {
  if (Array.isArray(raw?.cues)) return raw.cues;
  if (Array.isArray(raw?.narration)) return raw.narration;
  if (Array.isArray(raw?.lines)) return raw.lines;
  if (Array.isArray(raw?.captions)) return raw.captions;
  return [];
}

function pickActs(raw: any): any[] {
  if (Array.isArray(raw?.acts)) return raw.acts;
  if (Array.isArray(raw?.scenes)) return raw.scenes;
  return [];
}

// Last resort: a plain local plan so the video still finishes when the AI storyboard fails.
function fallbackPlan(topic: string, style: StyleSpec, total: number, actCount: number): Plan {
  const clean = topic.replace(/\s+/g, ' ').trim().replace(/[.!?]+$/, '');
  const short = clean.length > 60 ? `${clean.slice(0, 57)}…` : clean || 'this topic';
  const templates = [
    `Let's look at ${short} in simple words.`,
    'Here is the main idea behind it.',
    'It changes the way things work every day.',
    'One key detail makes the whole picture clear.',
    'A simple example shows how the parts fit together.',
    `Now you know the basics of ${short}.`,
  ];
  const cueCount = Math.max(2, Math.min(20, Math.round(total / 4.5)));
  const cues = Array.from({ length: cueCount }, (_, i) => {
    const start = (total * i) / cueCount;
    const end = (total * (i + 1)) / cueCount;
    let text = i === 0 ? templates[0] : i === cueCount - 1 ? templates[5] : templates[1 + ((i - 1) % 4)];
    if (text.length > 96) text = `${text.slice(0, 95)}…`;
    return { start, end, text };
  });
  const acts = Array.from({ length: actCount }, (_, i) => {
    const start = (total * i) / actCount;
    const end = (total * (i + 1)) / actCount;
    const title = i === 0 ? 'Opening' : i === actCount - 1 ? 'Takeaway' : `Part ${i + 1}`;
    return {
      start,
      end,
      title,
      brief: `Draw a scene about "${short}" in the ${style.title} style: a clear focal subject that moves with the narration, three to five depth layers or panels, background treatment that fills the whole frame, supporting details and accents, and a slow camera move. Use the palette colours, ink and paper of the style.`,
    };
  });
  return {
    title: (short || 'Short explainer').slice(0, 70),
    log: {
      outline: 'Writing a simple storyboard',
      code: acts.map((_, i) => `Drawing a simple scene ${i + 1}`),
      voice: "Recording the narrator's voice",
      sound: 'Making sound: a warm pad',
      render: 'Rendering the frames into video',
      done: 'Sending your video',
    },
    cues,
    acts,
  };
}

export function normalizePlan(raw: any, total: number, actCount: number): Plan {
  const rawCues: any[] = pickCues(raw);
  const rawActs: any[] = pickActs(raw);

  // --- acts: force exactly actCount contiguous acts covering 0..total
  const acts: PlanAct[] = [];
  for (let i = 0; i < actCount; i++) {
    const start = (total * i) / actCount;
    const end = (total * (i + 1)) / actCount;
    const src = rawActs[i] ?? rawActs[rawActs.length - 1] ?? {};
    const title = String(src.title ?? `Scene ${i + 1}`).trim() || `Scene ${i + 1}`;
    let brief = String(src.brief ?? '').trim();
    if (!brief) {
      brief =
        'Draw a layered scene that fits the topic and the selected style: three to five depth layers or panels, a clear focal subject that moves with the narration, supporting details and a slow camera move. Use the palette colours with the ink and highlight colours of the style.';
    }
    acts.push({ start, end, title, brief });
  }

  // --- cues: clamp, sort, remove overlaps, then close gaps
  const cues: PlanCue[] = [];
  const sorted = rawCues
    .map((c, idx) =>
      typeof c === 'string'
        ? {
            start: (total * idx) / Math.max(1, rawCues.length),
            end: (total * (idx + 1)) / Math.max(1, rawCues.length),
            text: c.replace(/\s+/g, ' ').trim(),
          }
        : {
            start: Number(c?.start),
            end: Number(c?.end),
            text: String(c?.text ?? '').replace(/\s+/g, ' ').trim(),
          },
    )
    .filter((c) => c.text && Number.isFinite(c.start) && Number.isFinite(c.end))
    .sort((a, b) => a.start - b.start);
  for (const c of sorted) {
    let start = Math.min(total, Math.max(0, c.start));
    let end = Math.min(total, Math.max(start, c.end));
    if (cues.length > 0) {
      const prev = cues[cues.length - 1];
      start = Math.max(start, prev.end);
      end = Math.max(end, start);
    }
    if (end - start < 1.2) continue;
    if (c.text.length > 140) {
      const cut = c.text.slice(0, 139);
      const sp = cut.lastIndexOf(' ');
      cues.push({ start, end, text: (sp > 60 ? cut.slice(0, sp) : cut) + '…' });
    } else {
      cues.push({ start, end, text: c.text });
    }
  }
  // close gaps and snap edges
  if (cues.length === 0) {
    cues.push({ start: 0, end: total, text: '' });
  } else {
    cues[0].start = 0;
    for (let i = 0; i < cues.length; i++) {
      const next = cues[i + 1];
      if (next) {
        if (next.start > cues[i].end) cues[i].end = next.start;
        if (next.start < cues[i].end) next.start = cues[i].end;
        if (next.end <= next.start) next.end = Math.min(total, next.start + 0.5);
      } else {
        cues[i].end = total;
      }
    }
  }

  // --- log lines
  const rawLog = raw?.log ?? {};
  const codeLines: string[] = [];
  const rawCode: any[] = Array.isArray(rawLog.code) ? rawLog.code : [];
  for (let i = 0; i < actCount; i++) {
    const line = String(rawCode[i] ?? rawCode[rawCode.length - 1] ?? '').trim();
    codeLines.push(line || `Drawing shapes for scene ${i + 1}`);
  }
  const pick = (value: any, fallback: string) => String(value ?? '').trim() || fallback;
  const title = String(raw?.title ?? '').trim() || 'Short explainer';

  return {
    title: title.slice(0, 70),
    log: {
      outline: pick(rawLog.outline, 'Sketching the storyboard'),
      code: codeLines,
      voice: pick(rawLog.voice, "Recording the narrator's voice"),
      sound: pick(rawLog.sound, 'Making sound: a warm pad'),
      render: pick(rawLog.render, 'Rendering the frames into video'),
      done: pick(rawLog.done, 'Sending your video'),
    },
    cues,
    acts,
  };
}
