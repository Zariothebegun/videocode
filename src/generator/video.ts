import { ArrayBufferTarget, Muxer } from 'webm-muxer';
import type { Palette } from './api';
import type { Aspect } from './aspect';
import type { Cue } from './audio';
import type { StyleTexture } from './styleCatalog';

export const VIDEO_FPS = 30;
const RENDER_WORKER_REV = '11';

export type RenderAct = {
  index: number;
  start: number;
  end: number;
  duration: number;
  code: string;
  bg: string;
};

type InitCheck = { ok: boolean; softOnly?: boolean; errors: { act: number; error: string; soft?: boolean }[] };

type Pending = {
  resolve: (value: any) => void;
  reject: (error: Error) => void;
  timer: number;
};

export class RenderWorker {
  private worker: Worker;
  private seq = 0;
  private pending = new Map<number, Pending>();
  private dead = false;

  constructor() {
    this.worker = new Worker(`/render-worker.js?v=${RENDER_WORKER_REV}`, { type: 'module' });
    this.worker.onmessage = (event: MessageEvent) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object' || typeof msg.id !== 'number') return;
      const entry = this.pending.get(msg.id);
      if (!entry) return;
      window.clearTimeout(entry.timer);
      this.pending.delete(msg.id);
      if (msg.type === 'frame') {
        if (msg.error) entry.reject(new Error(msg.error));
        else entry.resolve(msg.bmp);
      } else {
        entry.resolve(msg);
      }
    };
    this.worker.onerror = (event: ErrorEvent) => {
      this.failAll(new Error(event.message || 'The render worker failed to load.'));
    };
    this.worker.onmessageerror = () => {
      this.failAll(new Error('The render worker sent an unreadable message.'));
    };
  }

  private failAll(error: Error) {
    this.dead = true;
    for (const [, entry] of this.pending) {
      window.clearTimeout(entry.timer);
      entry.reject(error);
    }
    this.pending.clear();
  }

  private call<T>(msg: Record<string, unknown>, timeoutMs: number): Promise<T> {
    if (this.dead) return Promise.reject(new Error('The render worker stopped.'));
    const id = ++this.seq;
    return new Promise<T>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        this.pending.delete(id);
        this.dispose();
        reject(new Error('The renderer timed out on a frame.'));
      }, timeoutMs);
      this.pending.set(id, { resolve: resolve as (v: any) => void, reject, timer });
      this.worker.postMessage({ ...msg, id });
    });
  }

  reset(palette: Palette, cues: Cue[], texture: StyleTexture, aspect: Aspect = '9:16'): Promise<InitCheck> {
    return this.call<InitCheck>({ type: 'reset', palette, cues, texture, aspect }, 20000);
  }

  setCues(cues: Cue[]): Promise<InitCheck> {
    return this.call<InitCheck>({ type: 'set-cues', cues }, 10000);
  }

  setOverlays(overlays: { start: number; end: number; text: string }[]): Promise<InitCheck> {
    return this.call<InitCheck>({ type: 'set-overlays', overlays }, 10000);
  }

  addAct(act: RenderAct): Promise<InitCheck> {
    return this.call<InitCheck>({ type: 'add-act', act }, 20000);
  }

  frame(index: number, t: number): Promise<ImageBitmap> {
    return this.call<ImageBitmap>({ type: 'frame', index, t }, 10000);
  }

  dispose() {
    if (this.dead) return;
    this.dead = true;
    this.worker.terminate();
    for (const [, entry] of this.pending) {
      window.clearTimeout(entry.timer);
      entry.reject(new Error('Rendering was cancelled.'));
    }
    this.pending.clear();
  }
}

export type EncodeResult = { blob: Blob; mime: string; ext: string; cover?: string };

// Gallery cover: a real picture from the video (not one flat colour). Take a few frames
// and keep the one with the most visible detail. The cover has the same format as the video.
const COVER_FRACTIONS = [0.3, 0.45, 0.6, 0.75];

type CoverCandidate = { url: string; score: number };

// Cover pixel size with the same shape as the frame (portrait 360 x 640, landscape 640 x 360).
function coverDims(width: number, height: number): { w: number; h: number } {
  if (!width || !height) return { w: 360, h: 640 };
  const long = 640;
  const scale = long / Math.max(width, height);
  return { w: Math.max(1, Math.round(width * scale)), h: Math.max(1, Math.round(height * scale)) };
}

function coverScore(source: CanvasImageSource, width: number, height: number): number {
  try {
    const dims = coverDims(width, height);
    const small = document.createElement('canvas');
    small.width = 48;
    small.height = Math.max(1, Math.round((48 * dims.h) / dims.w));
    const g = small.getContext('2d', { willReadFrequently: true });
    if (!g) return 0;
    g.drawImage(source, 0, 0, small.width, small.height);
    const { data } = g.getImageData(0, 0, small.width, small.height);
    let n = 0;
    let sum = 0;
    let sum2 = 0;
    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      sum += lum;
      sum2 += lum * lum;
      n++;
    }
    if (!n) return 0;
    const mean = sum / n;
    return sum2 / n - mean * mean;
  } catch {
    return 0;
  }
}

function makeCover(source: CanvasImageSource, width: number, height: number): CoverCandidate | null {
  try {
    const dims = coverDims(width, height);
    const canvas = document.createElement('canvas');
    canvas.width = dims.w;
    canvas.height = dims.h;
    const g = canvas.getContext('2d');
    if (!g) return null;
    g.drawImage(source, 0, 0, dims.w, dims.h);
    return { url: canvas.toDataURL('image/jpeg', 0.72), score: coverScore(source, width, height) };
  } catch {
    return null;
  }
}

function keepCover(best: CoverCandidate | null, next: CoverCandidate | null): CoverCandidate | null {
  if (!next) return best;
  if (!best) return next;
  return next.score > best.score ? next : best;
}

// Make a cover from a finished video file (used for videos saved before covers existed).
export async function captureCoverFromBlob(blob: Blob, duration: number): Promise<string | undefined> {
  const url = URL.createObjectURL(blob);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = url;
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error('The video took too long to load.')), 10000);
      video.onloadeddata = () => {
        window.clearTimeout(timer);
        resolve();
      };
      video.onerror = () => {
        window.clearTimeout(timer);
        reject(new Error('Could not read the video.'));
      };
    });
    const real = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : duration;
    let best: CoverCandidate | null = null;
    for (const fraction of COVER_FRACTIONS) {
      const t = Math.max(0.02, Math.min(real - 0.05, real * fraction));
      video.currentTime = t;
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(resolve, 2500);
        video.onseeked = () => {
          window.clearTimeout(timer);
          resolve();
        };
      });
      const size = { w: video.videoWidth, h: video.videoHeight };
      best = keepCover(best, makeCover(video, size.w, size.h));
    }
    return best?.url;
  } catch {
    return undefined;
  } finally {
    video.removeAttribute('src');
    URL.revokeObjectURL(url);
  }
}

function coverFrames(totalFrames: number): Set<number> {
  const set = new Set<number>();
  for (const fraction of COVER_FRACTIONS) set.add(Math.max(0, Math.min(totalFrames - 1, Math.round(fraction * (totalFrames - 1)))));
  return set;
}

function abortError() {
  return new DOMException('Aborted', 'AbortError');
}

async function supportsWebCodecs(width: number, height: number): Promise<boolean> {
  if (
    typeof VideoEncoder === 'undefined' ||
    typeof AudioEncoder === 'undefined' ||
    typeof VideoFrame === 'undefined' ||
    typeof AudioData === 'undefined'
  ) {
    return false;
  }
  try {
    const v = await VideoEncoder.isConfigSupported({
      codec: 'vp09.00.10.08',
      width,
      height,
      bitrate: 2_200_000,
      framerate: VIDEO_FPS,
    });
    const a = await AudioEncoder.isConfigSupported({ codec: 'opus', sampleRate: 48000, numberOfChannels: 1, bitrate: 96_000 });
    return Boolean(v.supported && a.supported);
  } catch {
    return false;
  }
}

type EncodeInput = {
  worker: RenderWorker;
  duration: number;
  // Pixel size of the video: 720 x 1280 for 9:16, 1280 x 720 for 16:9.
  width: number;
  height: number;
  audio: AudioBuffer | null;
  onProgress: (fraction: number) => void;
  // Called once, early in the render, with a real frame for the gallery card while the video is built.
  onPreview?: (cover: string) => void;
  signal?: AbortSignal;
};

async function encodeFast(input: EncodeInput): Promise<EncodeResult> {
  const { worker, duration, width, height, audio, onProgress, onPreview, signal } = input;
  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: { codec: 'V_VP9', width, height, frameRate: VIDEO_FPS },
    audio: audio ? { codec: 'A_OPUS', numberOfChannels: 1, sampleRate: 48000 } : undefined,
  });

  let fatal: Error | null = null;
  const venc = new VideoEncoder({
    output: (chunk, meta) => {
      try {
        muxer.addVideoChunk(chunk, meta);
      } catch (err) {
        fatal = err as Error;
      }
    },
    error: (err) => {
      fatal = err;
    },
  });
  venc.configure({
    codec: 'vp09.00.10.08',
    width,
    height,
    bitrate: 2_200_000,
    framerate: VIDEO_FPS,
  });

  let aenc: AudioEncoder | null = null;
  if (audio) {
    aenc = new AudioEncoder({
      output: (chunk, meta) => {
        try {
          muxer.addAudioChunk(chunk, meta);
        } catch (err) {
          fatal = err as Error;
        }
      },
      error: (err) => {
        fatal = err;
      },
    });
    aenc.configure({ codec: 'opus', sampleRate: 48000, numberOfChannels: 1, bitrate: 96_000 });
    const channel = audio.getChannelData(0);
    const totalSamples = Math.min(audio.length, Math.ceil(duration * 48000));
    for (let off = 0; off < totalSamples; off += 4800) {
      const n = Math.min(4800, totalSamples - off);
      const data = channel.slice(off, off + n);
      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate: 48000,
        numberOfFrames: n,
        numberOfChannels: 1,
        timestamp: Math.round((off / 48000) * 1_000_000),
        data,
      });
      aenc.encode(audioData);
      audioData.close();
    }
    await aenc.flush();
    if (fatal) throw fatal;
  }

  const totalFrames = Math.round(duration * VIDEO_FPS);
  const frameDuration = Math.round(1_000_000 / VIDEO_FPS);
  const coverAt = coverFrames(totalFrames);
  const previewAt = Math.max(0, Math.min(totalFrames - 1, Math.round(0.3 * (totalFrames - 1))));
  let cover: CoverCandidate | null = null;
  let previewSent = false;

  const waitDequeue = () =>
    new Promise<void>((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        venc.removeEventListener('dequeue', finish);
        resolve();
      };
      venc.addEventListener('dequeue', finish);
      window.setTimeout(finish, 250);
    });

  for (let i = 0; i < totalFrames; i++) {
    if (signal?.aborted) {
      try {
        venc.close();
      } catch {
        /* ignore */
      }
      throw abortError();
    }
    const bmp = await worker.frame(i, i / VIDEO_FPS);
    if (fatal) {
      bmp.close();
      throw fatal;
    }
    if (coverAt.has(i)) cover = keepCover(cover, makeCover(bmp, bmp.width, bmp.height));
    if (!previewSent && i >= previewAt && cover?.url && onPreview) {
      previewSent = true;
      try {
        onPreview(cover.url);
      } catch {
        // The preview is only a nicer gallery card; the render never stops for it.
      }
    }
    const vf = new VideoFrame(bmp, { timestamp: Math.round((i * 1_000_000) / VIDEO_FPS), duration: frameDuration });
    bmp.close();
    venc.encode(vf, { keyFrame: i % (VIDEO_FPS * 2) === 0 });
    vf.close();
    while (venc.encodeQueueSize > 6 && !fatal) {
      await waitDequeue();
    }
    if (fatal) throw fatal;
    onProgress(((i + 1) / totalFrames) * 0.98);
  }

  await venc.flush();
  if (fatal) throw fatal;
  muxer.finalize();
  const buffer = (muxer.target as ArrayBufferTarget).buffer;
  if (!buffer || buffer.byteLength === 0) throw new Error('The video encoder produced an empty file.');
  return { blob: new Blob([buffer], { type: 'video/webm' }), mime: 'video/webm', ext: 'webm', cover: cover?.url };
}

async function encodeRealtime(input: EncodeInput): Promise<EncodeResult> {
  const { worker, duration, width, height, audio, onProgress, onPreview, signal } = input;
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('This browser cannot record video. Open the site in Chrome, Edge, Firefox or Safari.');
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('This browser cannot create a drawing canvas.');

  const stream = canvas.captureStream(VIDEO_FPS);
  const AudioCtor: typeof AudioContext | undefined =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  let ac: AudioContext | null = null;
  let source: AudioBufferSourceNode | null = null;
  if (audio && AudioCtor) {
    ac = new AudioCtor({ sampleRate: 48000 });
    const dest = ac.createMediaStreamDestination();
    source = ac.createBufferSource();
    source.buffer = audio;
    source.connect(dest);
    dest.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
  }

  const mime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((m) =>
    MediaRecorder.isTypeSupported(m),
  );
  const recorder = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: 2_500_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };
  const stopped = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });
  let cover: CoverCandidate | null = null;
  let previewSent = false;

  try {
    if (ac) {
      await ac.resume().catch(() => undefined);
      source?.start();
    }
    recorder.start(250);
    const totalFrames = Math.round(duration * VIDEO_FPS);
    const coverAt = coverFrames(totalFrames);
    const previewAt = Math.max(0, Math.min(totalFrames - 1, Math.round(0.3 * (totalFrames - 1))));
    const started = performance.now();
    for (let i = 0; i < totalFrames; i++) {
      if (signal?.aborted) throw abortError();
      const bmp = await worker.frame(i, i / VIDEO_FPS);
      g.drawImage(bmp, 0, 0, width, height);
      if (coverAt.has(i)) cover = keepCover(cover, makeCover(bmp, bmp.width, bmp.height));
      if (!previewSent && i >= previewAt && cover?.url && onPreview) {
        previewSent = true;
        try {
          onPreview(cover.url);
        } catch {
          // The preview is only a nicer gallery card; the render never stops for it.
        }
      }
      bmp.close();
      onProgress(((i + 1) / totalFrames) * 0.98);
      const target = started + ((i + 1) * 1000) / VIDEO_FPS;
      const wait = target - performance.now();
      if (wait > 0) await new Promise((resolve) => window.setTimeout(resolve, wait));
    }
    await new Promise((resolve) => window.setTimeout(resolve, 300));
  } finally {
    if (recorder.state !== 'inactive') recorder.stop();
    await stopped;
    stream.getTracks().forEach((track) => track.stop());
    if (ac) {
      await ac.close().catch(() => undefined);
    }
  }

  const outMime = recorder.mimeType || mime || 'video/webm';
  const blob = new Blob(chunks, { type: outMime });
  if (blob.size === 0) throw new Error('The video recorder produced an empty file.');
  return { blob, mime: outMime, ext: outMime.includes('mp4') ? 'mp4' : 'webm', cover: cover?.url };
}

export async function encodeVideo(input: EncodeInput): Promise<EncodeResult> {
  const fast = await supportsWebCodecs(input.width, input.height);
  if (fast) {
    try {
      return await encodeFast(input);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') throw err;
      // If the hardware/software encoder refuses the config, fall back to real-time recording.
      console.warn('Fast encoder failed, falling back to MediaRecorder:', err);
    }
  }
  return encodeRealtime(input);
}
