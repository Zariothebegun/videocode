import { visionText, type VisionImage } from './api';

// A reference file the user added in Create, reduced to a few small JPEG frames
// so the AI can really look at it (and so it fits in the saved job).
export type UploadRef = {
  name: string;
  kind: 'image' | 'video';
  // Data URLs: one frame for an image, up to three frames in time order for a video.
  frames: string[];
  duration?: number;
};

const MAX_SIDE = 512;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read the image.'));
    img.src = url;
  });
}

function frameToJpeg(source: HTMLImageElement | HTMLVideoElement, width: number, height: number): string {
  const scale = Math.min(1, MAX_SIDE / Math.max(1, width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(source, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.72);
}

// Turn a picked file into frames the vision model can read.
export async function processUploadFile(file: File): Promise<UploadRef> {
  const url = URL.createObjectURL(file);
  try {
    if (file.type.startsWith('video/')) {
      const video = document.createElement('video');
      video.src = url;
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';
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
      const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 2;
      const points = [0.15, 0.5, 0.85].map((f) => Math.max(0.05, Math.min(duration - 0.05, duration * f)));
      const frames: string[] = [];
      for (const t of points) {
        if (!video.videoWidth) break;
        video.currentTime = t;
        await new Promise<void>((resolve) => {
          const timer = window.setTimeout(() => resolve(), 1500);
          video.onseeked = () => {
            window.clearTimeout(timer);
            resolve();
          };
        });
        if (video.videoWidth) {
          const frame = frameToJpeg(video, video.videoWidth, video.videoHeight);
          if (frame) frames.push(frame);
        }
      }
      if (frames.length === 0 && video.videoWidth) {
        const frame = frameToJpeg(video, video.videoWidth, video.videoHeight);
        if (frame) frames.push(frame);
      }
      if (frames.length === 0) throw new Error('Could not read a frame from the video.');
      return { name: file.name, kind: 'video', frames, duration: Math.round(duration * 10) / 10 };
    }
    const img = await loadImage(url);
    const frame = frameToJpeg(img, img.naturalWidth || img.width, img.naturalHeight || img.height);
    if (!frame) throw new Error('Could not read the image.');
    return { name: file.name, kind: 'image', frames: [frame] };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Send the frames to the vision model, in small groups, and get back a short description per file.
export async function describeUploads(uploads: UploadRef[], signal?: AbortSignal): Promise<string> {
  const usable = uploads.filter((item) => item.frames.length > 0);
  if (usable.length === 0) return '';

  const groups: UploadRef[][] = [];
  let current: UploadRef[] = [];
  let framesInGroup = 0;
  for (const item of usable) {
    const n = item.frames.length;
    if (current.length > 0 && framesInGroup + n > 6) {
      groups.push(current);
      current = [];
      framesInGroup = 0;
    }
    current.push(item);
    framesInGroup += n;
  }
  if (current.length > 0) groups.push(current);

  const offsets: number[] = [];
  let acc = 0;
  for (const group of groups) {
    offsets.push(acc);
    acc += group.length;
  }

  const runGroup = async (group: UploadRef[], offset: number): Promise<string> => {
    const images: VisionImage[] = [];
    let listing = '';
    let idx = offset;
    for (const item of group) {
      idx += 1;
      const what =
        item.kind === 'video'
          ? `video (${(item.duration ?? 0).toFixed(1)} s), shown as ${item.frames.length} frame(s) in time order`
          : 'image';
      listing += `File ${idx}: "${item.name}" — ${what}. The next ${item.frames.length} picture(s) come from this file.\n`;
      for (const frame of item.frames) {
        const comma = frame.indexOf(',');
        images.push({ mime: 'image/jpeg', data: comma >= 0 ? frame.slice(comma + 1) : frame });
      }
    }
    const prompt = `A user uploaded reference files for a short vertical explainer video. Look at every picture below.\n${listing}\nFor each file, write 1 or 2 short sentences in plain English: the main subject and objects, the setting, the main colours, the composition, and any visible text. Write one line per file like "File 1: ...". Describe only what you can see.`;
    const out = await visionText({ prompt, images, signal });
    return out.text.trim();
  };

  const results: string[] = new Array(groups.length).fill('');
  let failed = 0;
  let next = 0;
  const runner = async () => {
    while (next < groups.length) {
      const i = next++;
      try {
        results[i] = await runGroup(groups[i], offsets[i]);
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') throw err;
        failed += 1;
      }
    }
  };
  await Promise.all([runner(), runner()]);
  if (failed === groups.length) throw new Error('The vision model could not read the uploads.');
  return results
    .filter(Boolean)
    .join('\n')
    .trim()
    .slice(0, 4000);
}
