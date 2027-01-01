import { synthesizeSpeech, type TtsClip } from './api';

export type Cue = { start: number; end: number; text: string };

export async function synthesizeCues(
  cues: Cue[],
  signal?: AbortSignal,
  opts?: { cached?: Record<number, TtsClip>; onClip?: (index: number, clip: TtsClip) => void; voice?: string },
): Promise<{ clips: (TtsClip | null)[]; spoken: number }> {
  const cached = opts?.cached ?? {};
  const clips: (TtsClip | null)[] = cues.map((_, i) => cached[i] ?? null);
  let next = 0;
  let spoken = clips.filter((clip) => clip !== null).length;

  const run = async () => {
    while (true) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      const i = next++;
      if (i >= cues.length) return;
      const text = cues[i].text.trim();
      if (!text || clips[i]) continue;
      try {
        const clip = await synthesizeSpeech(text, signal, opts?.voice);
        clips[i] = clip;
        spoken++;
        opts?.onClip?.(i, clip);
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') throw err;
        const code = (err as { code?: string })?.code;
        // A missing or refused voice key stops the whole job: no silent video.
        if (code === 'TTS_NOT_CONFIGURED' || code === 'TTS_AUTH' || code === 'BAD_REQUEST') throw err;
        clips[i] = null;
      }
    }
  };

  await Promise.all(Array.from({ length: Math.max(1, Math.min(2, cues.length)) }, run));
  return { clips, spoken };
}

// Move caption windows so no narration clip overlaps the next one.
// Speech that runs longer than its planned window pushes the next lines later.
export function retimeCues(cues: Cue[], clips: (TtsClip | null)[], duration: number, gap = 0.16): Cue[] {
  const out = cues.map((c) => ({ ...c }));
  let prevEnd = 0;
  for (let i = 0; i < out.length; i++) {
    const clip = clips[i];
    let start = out[i].start;
    if (i === 0) start = 0;
    else if (prevEnd > 0) start = Math.max(start, prevEnd + gap);
    start = Math.max(0, Math.min(start, Math.max(0, duration - 0.3)));
    out[i].start = start;
    if (clip && clip.duration > 0) {
      prevEnd = Math.min(duration, start + clip.duration);
    } else if (out[i].end > start) {
      prevEnd = Math.min(duration, out[i].end);
    } else {
      prevEnd = start;
    }
  }
  for (let i = 0; i < out.length; i++) {
    const next = out[i + 1];
    out[i].end = next ? Math.max(out[i].start + 0.2, next.start) : duration;
  }
  return out;
}

export async function renderSoundtrack({
  cues,
  clips,
  duration,
}: {
  cues: Cue[];
  clips: (TtsClip | null)[];
  duration: number;
}): Promise<AudioBuffer> {
  const RATE = 48000;
  const length = Math.max(1, Math.ceil(duration * RATE));
  const OfflineCtor: typeof OfflineAudioContext | undefined =
    window.OfflineAudioContext || (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  if (!OfflineCtor) throw new Error('This browser has no Web Audio support.');
  const ctx = new OfflineCtor(1, length, RATE);

  const master = ctx.createGain();
  master.gain.value = 0.92;
  master.connect(ctx.destination);

  // --- music bed: slow warm pad, changes chord every 7.5 s
  const padBus = ctx.createGain();
  padBus.gain.value = 1;
  padBus.connect(master);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 760;
  filter.Q.value = 0.4;
  filter.connect(padBus);

  const chords: number[][] = [
    [130.81, 196.0, 329.63],
    [110.0, 164.81, 261.63],
    [87.31, 174.61, 220.0, 349.23],
    [98.0, 146.83, 246.94, 392.0],
  ];
  const seg = 7.5;
  const voices: Array<[OscillatorType, number, number]> = [
    ['triangle', 0, 0.5],
    ['sine', 7, 0.3],
  ];
  let idx = 0;
  for (let start = 0; start < duration; start += seg, idx++) {
    const notes = chords[idx % chords.length];
    const end = Math.min(duration, start + seg + 1.2);
    for (const f of notes) {
      for (const [type, detune, level] of voices) {
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.value = f;
        osc.detune.value = detune;
        const g = ctx.createGain();
        const peak = 0.07 * level;
        g.gain.setValueAtTime(0, start);
        g.gain.linearRampToValueAtTime(peak, start + 1.6);
        g.gain.setValueAtTime(peak, Math.max(start + 1.7, end - 1.8));
        g.gain.linearRampToValueAtTime(0, end);
        osc.connect(g);
        g.connect(filter);
        osc.start(start);
        osc.stop(end + 0.05);
      }
    }
  }

  // --- narration clips placed on their captions
  const voiceBus = ctx.createGain();
  voiceBus.gain.value = 1;
  voiceBus.connect(master);
  for (let i = 0; i < cues.length; i++) {
    const clip = clips[i];
    if (!clip || clip.samples.length === 0) continue;
    const buf = ctx.createBuffer(1, clip.samples.length, clip.sampleRate);
    buf.getChannelData(0).set(clip.samples);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = 1;
    src.connect(g);
    g.connect(voiceBus);
    const at = Math.max(0, cues[i].start + 0.05);
    if (at > duration - 0.2) continue;
    src.start(at);
  }

  return ctx.startRendering();
}
