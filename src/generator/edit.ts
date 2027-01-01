import { generateText, parseJsonLoose, type TtsClip } from './api';
import type { Aspect } from './aspect';
import { generateVideo, type GenerateOutput, type Reporter } from './pipeline';
import { MAX_CUE_CHARS, type Plan, type PlanAct, type PlanCue } from './plan';
import { paletteText, styleBlock, type StyleSpec } from './prompts';
import type { SavedOverlay, SavedProject } from './storage';

export type EditRange = { start: number; end: number };

export function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

const EDIT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    cues: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          start: { type: 'NUMBER' },
          end: { type: 'NUMBER' },
          text: { type: 'STRING' },
        },
        required: ['start', 'end', 'text'],
      },
    },
    acts: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          title: { type: 'STRING' },
          brief: { type: 'STRING' },
        },
        required: ['title', 'brief'],
      },
    },
  },
  required: ['cues', 'acts'],
};

function cutText(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${space > max * 0.6 ? cut.slice(0, space) : cut}…`;
}

// Keep the AI's cue boundaries inside the segment and make them tile 0..dur with no gaps.
function normalizeSegmentCues(raw: any, dur: number, fallbackText: string): PlanCue[] {
  const list: { start: number; end: number; text: string }[] = (Array.isArray(raw) ? raw : [])
    .map((c: any) =>
      typeof c === 'string'
        ? { start: NaN, end: NaN, text: c }
        : { start: Number(c?.start), end: Number(c?.end), text: String(c?.text ?? '') },
    )
    .map((c) => ({ ...c, text: cutText(c.text, Math.max(MAX_CUE_CHARS, 110)) }))
    .filter((c) => c.text && Number.isFinite(c.start) && Number.isFinite(c.end))
    .sort((a, b) => a.start - b.start);

  if (list.length === 0) return [{ start: 0, end: dur, text: fallbackText || 'Here is the change.' }];

  const out: PlanCue[] = [];
  for (let i = 0; i < list.length; i++) {
    const start = i === 0 ? 0 : out[out.length - 1].end;
    if (start >= dur - 0.2) break;
    const wanted = Math.max(start + 0.8, Math.min(dur, list[i].end));
    out.push({ start, end: wanted, text: list[i].text });
  }
  if (out.length === 0) return [{ start: 0, end: dur, text: fallbackText || 'Here is the change.' }];
  out[0].start = 0;
  out[out.length - 1].end = dur;
  return out;
}

// Split an original act into the part before the edit and the part after it.
// The scene code is written for local time 0..origDuration, so a cut tail jumps its clock.
function rebaseCode(code: string, offset: number, origDuration: number): string {
  const head = `h.D = ${origDuration.toFixed(4)};\n${offset > 0 ? `t = t + ${offset.toFixed(3)};\n` : ''}`;
  return `${head}${code}`;
}

type Piece = {
  start: number;
  end: number;
  title: string;
  brief: string;
  code: string | null;
  fromOld?: number;
};

// Build the full new plan for the video: the old parts stay, and the selected range is replaced.
export async function buildEdit(opts: {
  base: SavedProject;
  range: EditRange;
  instruction: string;
  style: StyleSpec;
  basePrompt: string;
  // Exact number of scenes to draw in the range (used to add scenes inside a cut).
  scenes?: number;
  // Keep the old narration and only draw new scenes (adding scenes does not change the voice).
  keepCues?: boolean;
  aspect?: Aspect;
  signal?: AbortSignal;
}): Promise<{ plan: Plan; acts: Record<number, string>; clips: Record<number, TtsClip> }> {
  const { base, instruction, style, basePrompt, signal } = opts;
  const land = (opts.aspect ?? base.aspect ?? '9:16') === '16:9';
  const frameName = land ? 'horizontal 16:9 (landscape)' : 'vertical 9:16';
  const old = base.plan;
  const total = Math.max(
    1,
    ...old.acts.map((act) => act.end),
    ...old.cues.map((cue) => cue.end),
  );
  const a = Math.max(0, Math.min(total - 0.8, opts.range.start));
  const b = Math.max(a + 0.8, Math.min(total, opts.range.end));
  const dur = b - a;
  const keepCues = Boolean(opts.keepCues);
  const wanted = Number.isFinite(opts.scenes) ? Math.round(Number(opts.scenes)) : 0;
  const actCount = wanted > 0 ? Math.max(1, Math.min(8, wanted)) : dur <= 12 ? 1 : dur <= 26 ? 2 : 3;

  const oldCuesIn = old.cues.filter((cue) => cue.end > a + 0.05 && cue.start < b - 0.05);
  const prevCue = [...old.cues].reverse().find((cue) => cue.end <= a + 0.05);
  const nextCue = old.cues.find((cue) => cue.start >= b - 0.05);
  const oldActsIn = old.acts.filter((act) => act.end > a + 0.05 && act.start < b - 0.05);
  const maxCues = Math.max(1, Math.round(dur / 4));

  const system = `You are the director of a ${frameName} short explainer video inside a mobile app. An AI artist draws every frame in code from your plan, in ONE chosen visual style, and a narrator reads your captions. The video already exists. The user wants to CHANGE ONLY ONE PART of it with an edit request. The rest of the video stays exactly the same, so your new part must fit the story, tone, style and language of the original video and connect smoothly with the caption just before and just after it.

${styleBlock(style, 2000)}

FRAME FORMAT: ${land ? 'horizontal 16:9 (wide). Compose the new scenes left to right with the main subject near the centre; use the wide frame for layered backgrounds, panels and side-by-side elements.' : 'vertical 9:16 (tall). Compose the new scenes top to bottom with the main subject near the centre.'}

TIMELINE: the edited part is ${dur.toFixed(1)} seconds long. All times you write are relative to the start of this part: from 0 to ${dur} seconds.
Return JSON with exactly two keys: "cues" and "acts".
- cues: ${keepCues ? 'the narration stays the same during this edit, so return the same lines as the original narration lines listed below, one cue each, tiling 0..' + dur : `the NEW narration for this part, ${Math.max(1, maxCues - 1)} to ${maxCues} short spoken sentences that talk about the user's edit request. They must tile 0..${dur} with no gaps and no overlaps (first starts at 0, each starts where the previous ends, last ends at ${dur}). Each cue lasts 3.2 to 5 seconds and its text is ONE short spoken sentence of at most ${MAX_CUE_CHARS} characters. Same language as the original topic and captions. Do not use emojis, hashtags, stage directions or quotation marks.`}
- acts: EXACTLY ${actCount} scene(s) that tile 0..${dur} evenly (about ${(dur / actCount).toFixed(1)} seconds each) with "title" (max 5 words) and "brief" (3 to 5 sentences). The brief is concrete visual direction for the code artist, written IN THIS STYLE: the main subject and its size and position, background and depth layers that fill the whole frame, the palette colours that dominate, and at least THREE timed beats in seconds relative to the start of this act (for example "0-2s: ...; 2-4s: ...; 4s-end: ...") that show the user's requested change clearly. Only ask for shapes that 2D canvas code can draw: panels, cards, geometric shapes, simple characters and objects, icons, charts, maps, grids, diagrams and short display words. Never ask for real photos, live footage or true 3D. No paragraphs of on-screen text.

Return JSON only, matching the schema. Never return the schema itself.`;

  const oldCaptions = oldCuesIn.map((cue) => `- ${cutText(cue.text, 120)}`).join('\n') || '(none)';
  const oldBriefs = oldActsIn.map((act) => `- ${act.title}: ${cutText(act.brief, 260)}`).join('\n') || '(none)';
  const user = `Original topic from the user: "${basePrompt}"
Video title: "${old.title}"
Selected style preset: ${style.title} — ${style.mood}
Palette to art-direct around: ${paletteText(style.palette)}

EDIT REQUEST FROM THE USER: "${instruction}"
Time range to change in the video: ${formatClock(a)} to ${formatClock(b)} (${dur.toFixed(1)} seconds).

What happens now in that part (old narration lines):
${oldCaptions}
${prevCue ? `Caption just before this part: "${cutText(prevCue.text, 120)}"` : 'This part starts at the beginning of the video.'}
${nextCue ? `Caption just after this part: "${cutText(nextCue.text, 120)}"` : 'This part ends at the end of the video.'}

Old scene direction in that part:
${oldBriefs}

Write the replacement narration (cues) and ${actCount} scene(s) (acts) for this part only, in JSON. The change the user asked for must be clear and visible on screen.`;

  const res = await generateText({
    system,
    user,
    schema: EDIT_SCHEMA,
    temperature: 0.85,
    maxOutputTokens: 4096,
    signal,
  });

  let raw: any = null;
  try {
    raw = parseJsonLoose(res.text);
    if (raw && typeof raw === 'object' && raw.properties && typeof raw.properties === 'object') raw = raw.properties;
  } catch {
    raw = null;
  }

  const segCues = normalizeSegmentCues(raw?.cues ?? raw?.narration ?? raw?.lines, dur, cutText(instruction, MAX_CUE_CHARS));
  const rawActs: any[] = Array.isArray(raw?.acts) ? raw.acts : Array.isArray(raw?.scenes) ? raw.scenes : [];
  const actDur = dur / actCount;
  const newActs: PlanAct[] = Array.from({ length: actCount }, (_, i) => {
    const src = rawActs[i] ?? rawActs[rawActs.length - 1] ?? {};
    const title = cutText(String(src?.title ?? `Edited scene ${i + 1}`), 60) || `Edited scene ${i + 1}`;
    const brief =
      cutText(String(src?.brief ?? ''), 900) ||
      `Show the user's edit clearly in the ${style.title} style: "${cutText(instruction, 120)}". 0-2s: the change appears with a bold focal subject; 2-${actDur.toFixed(1)}s: motion and supporting details keep changing; fill the whole frame with the style's background, depth layers and palette colours.`;
    return {
      start: a + i * actDur,
      end: a + (i + 1) * actDur,
      title,
      brief,
    };
  });

  // --- pieces of the old scenes that stay + the new scenes
  const pieces: Piece[] = [];
  old.acts.forEach((act, index) => {
    const code = base.acts[index] ?? null;
    if (act.end <= a + 0.05 || act.start >= b - 0.05) {
      pieces.push({ start: act.start, end: act.end, title: act.title, brief: act.brief, code, fromOld: index });
      return;
    }
    const origDuration = act.end - act.start;
    if (act.start < a - 0.05) {
      pieces.push({
        start: act.start,
        end: a,
        title: act.title,
        brief: act.brief,
        code: code === null ? null : rebaseCode(code, 0, origDuration),
        fromOld: index,
      });
    }
    if (act.end > b + 0.05) {
      pieces.push({
        start: b,
        end: act.end,
        title: act.title,
        brief: act.brief,
        code: code === null ? null : rebaseCode(code, b - act.start, origDuration),
        fromOld: index,
      });
    }
  });
  for (const act of newActs) pieces.push({ ...act, code: null });
  pieces.sort((x, y) => x.start - y.start);

  const acts: Record<number, string> = {};
  pieces.forEach((piece, index) => {
    if (piece.code !== null) acts[index] = piece.code;
  });

  // --- cues and voice clips: keep the old lines outside the range, add the new lines inside
  let merged: { cue: PlanCue; clip: TtsClip | undefined }[];
  if (keepCues) {
    // Adding scenes inside a cut: the narration and the voice stay exactly as they are.
    merged = old.cues.map((cue, index) => ({ cue: { ...cue }, clip: base.clips[index] ?? undefined }));
  } else {
    const keptCues: { cue: PlanCue; clip: TtsClip | undefined }[] = [];
    old.cues.forEach((cue, index) => {
      if (cue.end <= a + 0.05 || cue.start >= b - 0.05) {
        keptCues.push({ cue: { ...cue }, clip: base.clips[index] ?? undefined });
      }
    });
    const newCues: PlanCue[] = segCues.map((cue) => ({ start: a + cue.start, end: a + cue.end, text: cue.text }));
    merged = [
      ...keptCues.map((item) => ({ cue: item.cue, clip: item.clip })),
      ...newCues.map((cue) => ({ cue, clip: undefined as TtsClip | undefined })),
    ].sort((x, y) => x.cue.start - y.cue.start);
  }

  const clips: Record<number, TtsClip> = {};
  merged.forEach((item, index) => {
    if (item.clip) clips[index] = item.clip;
  });

  const plan: Plan = {
    title: old.title,
    log: {
      outline: `Editing ${formatClock(a)}–${formatClock(b)}: ${cutText(instruction, 46)}`,
      code: pieces.map((piece, index) =>
        piece.fromOld !== undefined ? old.log.code[piece.fromOld] ?? `Drawing scene ${index + 1}` : `Drawing ${piece.title}`,
      ),
      voice: old.log.voice || "Recording the narrator's voice",
      sound: old.log.sound || 'Making sound: a warm pad',
      render: old.log.render || 'Rendering the frames into video',
      done: old.log.done || 'Sending your video',
    },
    cues: merged.map((item) => item.cue),
    acts: pieces.map((piece) => ({ start: piece.start, end: piece.end, title: piece.title, brief: piece.brief })),
  };

  return { plan, acts, clips };
}

// Run an edit job: build the new plan for the range once, then reuse the normal pipeline
// (it loads the kept scenes, draws the new ones, speaks the new lines and renders the video).
export async function generateEditedVideo(input: {
  base: SavedProject;
  basePrompt: string;
  start: number;
  end: number;
  instruction: string;
  // Exact number of scenes for the edited range (to add scenes inside a cut).
  scenes?: number;
  // Keep the old narration; only draw the new scenes.
  keepCues?: boolean;
  style: StyleSpec;
  // Video format; older videos and projects without one are 9:16.
  aspect?: Aspect;
  lengthSec: number;
  signal: AbortSignal;
  reporter: Reporter;
  resume: { plan: Plan | null; acts: Record<number, string>; clips: Record<number, TtsClip>; overlays?: SavedOverlay[] };
  onPlan?: (plan: Plan) => void;
  onAct?: (index: number, code: string) => void;
  onClip?: (index: number, clip: TtsClip) => void;
  onCues?: (cues: PlanCue[]) => void;
  onCover?: (cover: string) => void;
}): Promise<GenerateOutput> {
  let plan = input.resume.plan;
  let acts = input.resume.acts ?? {};
  let clips = input.resume.clips ?? {};
  let overlays: SavedOverlay[] = input.resume.overlays ?? input.base.overlays ?? [];

  if (!plan) {
    const step = input.reporter.step('Reading your edit…', 'plan');
    const built = await buildEdit({
      base: input.base,
      range: { start: input.start, end: input.end },
      instruction: input.instruction,
      style: input.style,
      basePrompt: input.basePrompt,
      scenes: input.scenes,
      keepCues: input.keepCues,
      aspect: input.aspect ?? input.base.aspect ?? '9:16',
      signal: input.signal,
    });
    // Text overlays inside the part that is being rewritten are removed with the old scene.
    overlays = overlays.filter((o) => o.end <= input.start + 0.05 || o.start >= input.end - 0.05);
    step.update(built.plan.log.outline);
    step.done();
    plan = built.plan;
    acts = built.acts;
    clips = built.clips;
    input.onPlan?.(plan);
    for (const key of Object.keys(acts)) {
      const index = Number(key);
      const code = acts[index];
      if (code) input.onAct?.(index, code);
    }
    for (const key of Object.keys(clips)) {
      const index = Number(key);
      const clip = clips[index];
      if (clip) input.onClip?.(index, clip);
    }
  }

  return generateVideo({
    prompt: `${input.basePrompt}\n\nEDIT REQUEST for only this part of the video: "${input.instruction}". New narration and scenes for the edited part are already in the plan; for every new scene, show the requested change clearly.`,
    style: input.style,
    aspect: input.aspect ?? input.base.aspect ?? '9:16',
    lengthSec: input.lengthSec,
    episodeIndex: 0,
    episodeCount: 1,
    signal: input.signal,
    reporter: input.reporter,
    resume: { plan, acts, clips, uploadNotes: input.base.uploadNotes, overlays },
    onAct: input.onAct,
    onClip: input.onClip,
    onCues: input.onCues,
    onCover: input.onCover,
  });
}
