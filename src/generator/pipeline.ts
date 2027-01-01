import { cleanCode, generateText, type TtsClip } from './api';
import { normalizeAspect, videoSize, type Aspect } from './aspect';
import { renderSoundtrack, retimeCues, synthesizeCues, type Cue } from './audio';
import { makePlan, type Plan } from './plan';
import { codeSystem, codeUser, repairUser, type StyleSpec } from './prompts';
import type { SavedOverlay } from './storage';
import { describeUploads, type UploadRef } from './uploads';
import { encodeVideo, RenderWorker, VIDEO_FPS, type RenderAct } from './video';

export type StepHandle = {
  update: (text: string) => void;
  done: () => void;
};

export type Reporter = {
  // key names the work item (plan, code-0, voice, sound, render, done) so the progress screen can show pending steps.
  step: (text: string, key?: string) => StepHandle;
};

export type StyleLook = StyleSpec;

export type ResumeState = {
  plan?: Plan | null;
  acts?: Record<number, string>;
  clips?: Record<number, TtsClip>;
  uploadNotes?: string;
  overlays?: SavedOverlay[];
};

export type GenerateInput = {
  prompt: string;
  style: StyleLook;
  // Video format: vertical 9:16 (default) or horizontal 16:9.
  aspect?: Aspect;
  lengthSec: number;
  // Series info: every episode is generated as its own separate video.
  episodeIndex: number;
  episodeCount: number;
  // Narrator voice name; the default voice is used when it is empty.
  voice?: string;
  signal: AbortSignal;
  reporter: Reporter;
  // Saved work from an earlier visit: the pipeline continues after the last finished step.
  resume?: ResumeState;
  // Reference files added by the user; the vision model looks at them before planning.
  uploads?: UploadRef[];
  onUploadsNote?: (notes: string) => void;
  onPlan?: (plan: Plan) => void;
  onAct?: (index: number, code: string) => void;
  onClip?: (index: number, clip: TtsClip) => void;
  // Final caption timing after the voice clips are fitted: the editor uses it to line up the text with the video.
  onCues?: (cues: Cue[]) => void;
  // A real frame taken early in the render: the gallery card shows it while the video is built.
  onCover?: (cover: string) => void;
};

export type GenerateOutput = {
  blob: Blob;
  mime: string;
  ext: string;
  duration: number;
  title: string;
  fps: number;
  // Format of the finished video.
  aspect: Aspect;
  // A real frame from the video, used as its gallery cover.
  cover?: string;
  overlays?: SavedOverlay[];
};

function throwIfAborted(signal: AbortSignal) {
  if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
}

// Last-resort scene: plain, safe drawing code that always runs in the render worker.
// It is only used when every AI attempt for a scene fails, so the video still finishes.
// Works in both formats: it uses h.W, h.H and h.C, so it fits 9:16 and 16:9.
const SAFE_SCENE = `
const D = h.D;
const W = h.W, H = h.H, cx = h.C.x, cy = h.C.y;
const col = (n) => h.colors[((n % h.colors.length) + h.colors.length) % h.colors.length] || h.paper;
const a = col(0), b = col(1), c2 = col(2), d3 = col(3), e4 = col(4) || h.paper;
const ease = h.ease;
h.zoom = 1 + 0.05 * ease(0, D, t);
h.panX = h.lerp(-12, 12, ease(0, D, t));
h.wash(a, h.paper);
h.pools(0.45);
h.at(cx, cy * 0.95, 1, t * 0.25, () => {
  h.circle(0, 0, H * 0.3, c2 + '33', null);
  h.circle(0, 0, H * 0.22, d3 + '33', null);
  h.circle(0, 0, H * 0.14, e4 + '33', null);
});
h.path('M' + (-W * 0.2) + ' ' + (H * 0.78) + ' Q' + (W * 0.15) + ' ' + (H * 0.66) + ' ' + (W * 0.45) + ' ' + (H * 0.72) + ' Q' + (W * 0.78) + ' ' + (H * 0.66) + ' ' + (W * 1.2) + ' ' + (H * 0.74) + ' L' + (W * 1.2) + ' ' + (H * 1.2) + ' L' + (-W * 0.2) + ' ' + (H * 1.2) + ' Z', c2, h.ink, 2);
h.path('M' + (-W * 0.2) + ' ' + (H * 0.88) + ' Q' + (W * 0.2) + ' ' + (H * 0.78) + ' ' + (W * 0.5) + ' ' + (H * 0.84) + ' Q' + (W * 0.8) + ' ' + (H * 0.78) + ' ' + (W * 1.2) + ' ' + (H * 0.86) + ' L' + (W * 1.2) + ' ' + (H * 1.2) + ' L' + (-W * 0.2) + ' ' + (H * 1.2) + ' Z', d3, h.ink, 2.4);
const rise = ease(0, Math.min(2.4, D * 0.5), t);
h.circle(cx + W * 0.24, cy - H * 0.12 - H * 0.14 * rise, H * 0.075 + H * 0.008 * h.sin(t * 1.6), e4, h.ink, 2.2);
const pop = ease(0, Math.min(1.2, D * 0.3), t);
const tilt = -0.08 + 0.16 * ease(0.3 * D, 0.75 * D, t);
const s = H < 900 ? 0.82 : 1;
h.fade(pop, () => {
  h.at(cx, cy + H * 0.012 * h.sin(t * 1.3), s * (0.82 + 0.18 * pop), tilt, () => {
    h.rect(-150, -190, 300, 380, h.paper, 26);
    h.rect(-150, -190, 300, 18, h.ink, 0);
    h.circle(0, -60, 82, c2, h.ink, 3);
    h.rect(-92, 52, 184, 14, h.ink, 7);
    h.rect(-92, 84, 128, 12, d3, 6);
    h.rect(-92, 112, 150, 12, c2, 6);
  });
});
for (let p = 0; p < 5; p++) {
  const ang = t * (0.6 + p * 0.12) + p * 1.26;
  const ox = cx + Math.cos(ang) * (W * 0.34 + p * 12);
  const oy = cy + Math.sin(ang) * (H * 0.3 + p * 8);
  h.circle(ox, oy, 16 + 6 * h.sin(t * 3 + p), p % 2 ? c2 : e4, h.ink, 2);
}
const rng = h.createRng(7);
for (let q = 0; q < 18; q++) {
  const px = W * 0.08 + rng() * W * 0.84;
  const py = (rng() * H + t * (30 + 50 * rng())) % H;
  const sz = 6 + 8 * rng();
  h.rect(px + 12 * h.sin(t * 2 + q), py, sz, sz, q % 2 ? e4 : d3, 3);
}
`;

export async function generateVideo(input: GenerateInput): Promise<GenerateOutput> {
  const { prompt, style, lengthSec, episodeIndex, episodeCount, signal, reporter } = input;
  const aspect = normalizeAspect(input.aspect);
  const size = videoSize(aspect);
  const total = lengthSec;
  const worker = new RenderWorker();
  const cachedActs = input.resume?.acts ?? {};
  const cachedClips = input.resume?.clips ?? {};
  const overlays = input.resume?.overlays ?? [];
  let plan = input.resume?.plan ?? null;
  let uploadNotes = input.resume?.uploadNotes ?? '';

  try {
    // 0. look at the uploads: the vision model describes them so the writer and the artist can use them
    if (!plan && input.uploads && input.uploads.length > 0 && !uploadNotes) {
      const names = input.uploads.map((item) => item.name).join(', ');
      const sLook = reporter.step(`Looking at your ${input.uploads.length === 1 ? 'upload' : input.uploads.length + ' uploads'}…`, 'vision');
      try {
        const notes = await describeUploads(input.uploads, signal);
        uploadNotes = notes || `The user attached ${input.uploads.length} reference file(s): ${names}.`;
        sLook.update(input.uploads.length === 1 ? 'Looked at your upload' : `Looked at your ${input.uploads.length} uploads`);
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') throw err;
        uploadNotes = `The user attached ${input.uploads.length} reference file(s): ${names} (their pictures could not be read).`;
        sLook.update('Could not read the uploads; using the file names');
      }
      sLook.done();
      input.onUploadsNote?.(uploadNotes);
      throwIfAborted(signal);
    }

    // 1. plan: storyboard, narration lines, log lines
    if (plan) {
      await worker.reset(style.palette, plan.cues, style.texture, aspect);
      await worker.setOverlays(overlays);
    } else {
      const sPlan = reporter.step('Reading your idea…', 'plan');
      const result = await makePlan({
        topic: prompt,
        style,
        aspect,
        lengthSec,
        episodeIndex,
        episodeCount,
        uploadsNote: uploadNotes || undefined,
        signal,
      });
      plan = result.plan;
      sPlan.update(plan.log.outline);
      sPlan.done();
      input.onPlan?.(plan);
      throwIfAborted(signal);
      await worker.reset(style.palette, plan.cues, style.texture, aspect);
      await worker.setOverlays(overlays);
    }

    // 2. code: one Gemini-written canvas act at a time, validated in the render worker
    const system = codeSystem(style, aspect);
    for (let i = 0; i < plan.acts.length; i++) {
      const act = plan.acts[i];
      const actDuration = act.end - act.start;
      const cachedCode = cachedActs[i];
      if (cachedCode) {
        // Scene saved on an earlier visit: load it again, and draw it again only if the worker rejects it.
        const reused = await worker.addAct({
          index: i,
          start: act.start,
          end: act.end,
          duration: actDuration,
          code: cachedCode,
          bg: style.palette.bg,
        });
        // A soft-only pass was accepted on the earlier run too: keep it instead of asking again.
        if (reused.ok || reused.softOnly) {
          throwIfAborted(signal);
          continue;
        }
      }
      const actCues = plan.cues.filter((c) => c.end > act.start && c.start < act.end);
      const captions = actCues.map((c) => c.text);
      const brief = codeUser({
        topic: prompt,
        videoTitle: plan.title,
        actIndex: i,
        actCount: plan.acts.length,
        actTitle: act.title,
        actDuration,
        actStart: act.start,
        brief: act.brief,
        previous: i > 0 ? `${plan.acts[i - 1].title} — ${plan.acts[i - 1].brief.split(/(?<=[.!?])\s/).slice(-1)[0] ?? ''}` : '',
        next: i < plan.acts.length - 1 ? `${plan.acts[i + 1].title}` : '',
        captions,
        captionTimes: actCues.map((c) => ({ start: c.start, end: c.end })),
        references: uploadNotes || undefined,
      });

      const step = reporter.step(plan.log.code[i] ?? `Drawing scene ${i + 1}`, `code-${i}`);
      let code = '';
      let lastError = '';
      let accepted = false;
      // A scene that draws without errors but is a bit simple: kept as a backup.
      let softCode = '';
      const maxAttempts = 3;
      const baseText = plan.log.code[i] ?? `Drawing scene ${i + 1}`;
      const makeAct = (source: string): RenderAct => ({ index: i, start: act.start, end: act.end, duration: actDuration, code: source, bg: style.palette.bg });
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        throwIfAborted(signal);
        const res = await generateText({
          system,
          user: attempt === 0 ? brief : repairUser(code, lastError),
          temperature: attempt === 0 ? 0.9 : 0.5,
          maxOutputTokens: 6000,
          signal,
        });
        code = cleanCode(res.text);
        const sent = code;
        const check = await worker.addAct(makeAct(code));
        if (check.ok) {
          accepted = true;
          break;
        }
        lastError = check.errors.map((e) => e.error).join(' | ');
        if (check.softOnly) {
          softCode = sent;
          // The picture is drawable but a bit empty or too still: give it one better pass, then keep it rather than failing.
          if (attempt >= 1) {
            accepted = true;
            step.update(`${baseText} · kept the drawing simpler`);
            break;
          }
        }
        if (attempt < maxAttempts - 1) step.update(`${baseText} · refining the drawing`);
      }
      if (!accepted && softCode) {
        // Later attempts broke the drawing: go back to the last version that could be drawn.
        const back = await worker.addAct(makeAct(softCode));
        if (back.ok || back.softOnly) {
          code = softCode;
          accepted = true;
          step.update(`${baseText} · kept the drawing simpler`);
        }
      }
      if (!accepted) {
        // Every AI attempt failed: draw a safe built-in scene so the video still finishes.
        const safe = await worker.addAct(makeAct(SAFE_SCENE));
        if (safe.ok || safe.softOnly) {
          code = SAFE_SCENE;
          accepted = true;
          step.update(`${baseText} · used a simple scene`);
        }
      }
      if (!accepted) {
        throw new Error(`Scene ${i + 1} ("${act.title}") could not be rendered: ${lastError}`);
      }
      step.done();
      input.onAct?.(i, code);
      throwIfAborted(signal);
    }

    // 3. narration voice per caption line (clips saved on an earlier visit are reused)
    throwIfAborted(signal);
    const missingVoice = plan.cues.some((c, i) => c.text.trim().length > 0 && !cachedClips[i]);
    let clips: (TtsClip | null)[];
    if (missingVoice) {
      const sVoice = reporter.step(plan.log.voice, 'voice');
      const voice = await synthesizeCues(plan.cues, signal, {
        cached: cachedClips,
        onClip: (index, clip) => input.onClip?.(index, clip),
        voice: input.voice,
      });
      clips = voice.clips;
      // Fit captions to the real voice length so two voices never play at the same time.
      const cues = retimeCues(plan.cues, clips, total);
      await worker.setCues(cues);
      const hasSpeech = plan.cues.some((c) => c.text.trim().length > 0);
      if (hasSpeech && voice.spoken === 0) {
        throw new Error('The narration voice could not be generated. Check the voice service and try again.');
      }
      sVoice.done();
    } else {
      clips = plan.cues.map((_, i) => cachedClips[i] ?? null);
    }
    const plannedCues: Cue[] = plan ? plan.cues : [];
    const cues = retimeCues(plannedCues, clips, total);
    if (!missingVoice) await worker.setCues(cues);
    if (
      plan &&
      (cues.length !== plannedCues.length ||
        cues.some((cue, i) => Math.abs(cue.start - plannedCues[i].start) > 0.01 || Math.abs(cue.end - plannedCues[i].end) > 0.01))
    ) {
      input.onCues?.(cues);
    }

    // 4. sound: pad music + mixed narration
    throwIfAborted(signal);
    const sSound = reporter.step(plan.log.sound, 'sound');
    const audio = await renderSoundtrack({ cues, clips, duration: total });
    sSound.done();

    // 5. frames -> video file
    throwIfAborted(signal);
    if (!plan) throw new Error('The storyboard is missing.');
    const renderLabel = plan.log.render;
    const sRender = reporter.step(renderLabel, 'render');
    const encoded = await encodeVideo({
      worker,
      duration: total,
      width: size.w,
      height: size.h,
      audio,
      signal,
      onPreview: input.onCover,
      onProgress: (fraction) => {
        sRender.update(`${renderLabel} · ${Math.min(100, Math.round(fraction * 100))}%`);
      },
    });
    sRender.update(`${renderLabel} · 100%`);
    sRender.done();

    // 6. done
    const sDone = reporter.step(plan.log.done, 'done');
    await new Promise((resolve) => window.setTimeout(resolve, 450));
    sDone.done();

    return {
      blob: encoded.blob,
      mime: encoded.mime,
      ext: encoded.ext,
      duration: total,
      title: plan.title,
      fps: VIDEO_FPS,
      aspect,
      cover: encoded.cover,
      overlays,
    };
  } finally {
    worker.dispose();
  }
}
