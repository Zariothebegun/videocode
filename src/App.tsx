import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  Clapperboard,
  Clock,
  Compass,
  ImagePlus,
  LoaderCircle,
  Plus,
  RectangleVertical,
  Scan,
  Search,
  Send,
  Share2,
  Sparkle,
  X,
} from 'lucide-react';
import PlayerScreen, { type EditJobView, type NextEpisodeOptions } from './PlayerScreen';
import { normalizeAspect, type Aspect } from './generator/aspect';
import { generateEditedVideo } from './generator/edit';
import { generateVideo, type Reporter } from './generator/pipeline';
import { captureCoverFromBlob } from './generator/video';
import { DEFAULT_STYLE_ID, STYLE_CATALOG, type CatalogStyle } from './generator/styleCatalog';
import {
  deleteGeneration,
  deleteJob,
  listGenerations,
  listJobs,
  loadComposer,
  saveComposer,
  saveGeneration,
  saveJob,
  updateGenerationCover,
  type Job,
  type JobUpload,
  type SavedProject,
} from './generator/storage';
import { processUploadFile, type UploadRef } from './generator/uploads';

// Three places: Explore, Create, and Videos (videos being made + the gallery).
type Tab = 'explore' | 'create' | 'videos';

const isCreateTab = (value: Tab): boolean => value === 'create';

type Style = CatalogStyle;

type Upload = {
  id: string;
  name: string;
  url: string;
  kind: 'image' | 'video';
  // 'reading' = the app is turning the file into small frames for the vision model.
  status: 'reading' | 'ready' | 'error';
  ref?: UploadRef;
};

type GeneratedResult = {
  id: string;
  style: Style;
  prompt: string;
  title: string;
  duration: number;
  // Video format: vertical 9:16 or horizontal 16:9.
  aspect: Aspect;
  videoUrl: string;
  mime: string;
  ext: string;
  createdAt: number;
  // A real frame from the video, shown as the gallery cover.
  cover?: string;
  // Plan, scene code and voice: needed to edit this video later.
  project?: SavedProject;
};

// Explore: style groups shown as chips and as card rows.
type ExploreGroup = 'all' | 'viral' | 'explainers' | 'story' | 'maps' | 'tech';
const EXPLORE_GROUPS: { id: ExploreGroup; label: string; stations: string[] }[] = [
  { id: 'all', label: 'All', stations: [] },
  { id: 'viral', label: 'Viral', stations: ['02-viral-shorts'] },
  { id: 'explainers', label: 'Explainers', stations: ['06-science-3d'] },
  { id: 'story', label: 'Story', stations: ['04-documentary', '07-courses-books', '08-creative-brand'] },
  { id: 'maps', label: 'Maps', stations: ['05-finance-maps'] },
  { id: 'tech', label: 'Tech', stations: ['03-ai-tech'] },
];

const STYLES: Style[] = STYLE_CATALOG;

// Length ruler: 15 seconds to 5 minutes, in steps of 5 seconds.
const LEN_MIN = 15;
const LEN_MAX = 300;
const LEN_STEP = 5;
const LEN_STEPS = (LEN_MAX - LEN_MIN) / LEN_STEP + 1;

function clampLength(seconds: number) {
  const safe = Number.isFinite(seconds) ? seconds : 30;
  return Math.min(LEN_MAX, Math.max(LEN_MIN, Math.round(safe / LEN_STEP) * LEN_STEP));
}

// "15 sec", "1 min 20 sec", "5 min": the same words as the length chip in the design.
function formatLength(seconds: number) {
  const safe = clampLength(seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins === 0) return `${secs} sec`;
  return secs === 0 ? `${mins} min` : `${mins} min ${secs} sec`;
}

// Narrator voice used when the user does not keep the voice of episode 1.
const ALT_VOICE = 'en-US-AndrewMultilingualNeural';

const MAX_UPLOADS = 40;
// Two videos render at the same time; the rest wait in line.
const MAX_RUNNING = 2;

function creditsFor(seconds: number, episodes: number) {
  return Math.round(seconds * 1.05 * episodes * 100) / 100;
}

function formatCredits(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0$/, '');
}

function formatEpisodes(episodes: number) {
  return `${episodes} ${episodes === 1 ? 'episode' : 'episodes'}`;
}

// Short form for the chips, like the design: "1m 20s", "1 ep".
function formatShortLength(seconds: number) {
  const safe = clampLength(seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins === 0) return `${secs}s`;
  return secs === 0 ? `${mins}m` : `${mins}m ${secs}s`;
}

function formatShortEpisodes(episodes: number) {
  return episodes === 1 ? '1 ep' : `${episodes} eps`;
}

function formatDuration(seconds: number) {
  const safe = Math.max(1, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins === 0) return `${secs}s`;
  return secs === 0 ? `${mins}m` : `${mins}m ${secs}s`;
}

function styleOf(id: string): Style {
  return STYLES.find((style) => style.id === id) ?? STYLES[0];
}

function jobTitle(job: Job): string {
  const title = job.plan?.title?.trim();
  if (title) return title;
  // A next-episode topic has several lines; the card shows the idea line only.
  return (job.prompt.split('\n')[0] || job.prompt).trim();
}

type StepRow = { key: string; text: string; status: 'done' | 'active' | 'error' | 'pending'; percent: number | null };

// Build the full step list for a job: finished work, the current step, and the steps still to come.
function buildSteps(job: Job): { rows: StepRow[]; index: number; total: number; percent: number; activePercent: number } {
  const phases: { key: string; text: string }[] = [];
  const plan = job.plan;
  if (job.uploads && job.uploads.length > 0) {
    const many = job.uploads.length > 1 ? `${job.uploads.length} uploads` : 'your upload';
    phases.push({
      key: 'vision',
      text: job.uploadNotes ? `Looked at ${many}` : `Looking at ${many}…`,
    });
  }
  if (plan) {
    phases.push({ key: 'plan', text: plan.log.outline });
    plan.acts.forEach((_, i) => phases.push({ key: `code-${i}`, text: plan.log.code[i] ?? `Drawing scene ${i + 1}` }));
    phases.push({ key: 'voice', text: plan.log.voice });
    phases.push({ key: 'sound', text: plan.log.sound });
    phases.push({ key: 'render', text: plan.log.render });
    phases.push({ key: 'done', text: plan.log.done });
  } else {
    // Before the storyboard is ready, show the fixed steps that always come after it.
    phases.push({ key: 'plan', text: job.edit ? 'Reading your edit…' : 'Reading your idea…' });
    phases.push({ key: 'voice', text: "Recording the narrator's voice" });
    phases.push({ key: 'sound', text: 'Making sound: a warm pad' });
    phases.push({ key: 'render', text: 'Rendering the frames into video' });
    phases.push({ key: 'done', text: 'Sending your video' });
  }
  const hasKeys = job.steps.some((step) => step.key);
  const rows: StepRow[] = phases.map((phase, i) => {
    let step = job.steps.find((item) => item.key === phase.key);
    // Saved jobs from older versions have no step keys: match them by order.
    if (!step && !hasKeys) step = job.steps[i];
    if (!step) return { key: phase.key, text: phase.text, status: 'pending', percent: null };
    const match = /·\s*(\d{1,3})%/.exec(step.text);
    const pct = match ? Math.max(0, Math.min(100, Number(match[1]))) : null;
    // The percent is shown on the right side of the active row, so drop it from the line text.
    const text = pct !== null ? step.text.replace(/\s*·\s*\d{1,3}%\s*$/, '') : step.text;
    return { key: phase.key, text, status: step.status, percent: pct };
  });
  const total = Math.max(1, rows.length);
  const doneCount = rows.filter((row) => row.status === 'done').length;
  const activeIdx = rows.findIndex((row) => row.status === 'active' || row.status === 'error');
  const index = Math.max(1, Math.min(total, doneCount + (activeIdx >= 0 ? 1 : 0)));
  let stepPercent: number | null = null;
  if (activeIdx >= 0) {
    stepPercent = rows[activeIdx].percent ?? Math.round(((doneCount + 0.5) / total) * 100);
  }
  const activePercent = Math.max(0, Math.min(100, Math.round(stepPercent ?? 0)));
  const percent =
    doneCount >= total
      ? 100
      : activeIdx >= 0 && rows[activeIdx].status === 'active'
        ? activePercent
        : Math.round((doneCount / total) * 100);
  return { rows, index, total, percent, activePercent };
}

function LogoMark() {
  return (
    <svg className="brand__mark" viewBox="0 0 40 32" fill="none" aria-hidden="true">
      <path
        d="M7.5 18.5c-4.3-4.2-3.4-10 1.7-12.2 5-2.1 9.9.8 12.8 5.8l4 6.6c2.2 3.6.3 7.6-3.7 8.4-4.1.8-7.8-1.1-9.7-4.2"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M32.5 13.5c4.3 4.2 3.4 10-1.7 12.2-5 2.1-9.9-.8-12.8-5.8l-4-6.6c-2.2-3.6-.3-7.6 3.7-8.4 4.1-.8 7.8 1.1 9.7 4.2"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function StyleMedia({ style, className, loop = true }: { style: Style; className?: string; loop?: boolean }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (typeof IntersectionObserver === 'undefined') {
      setShow(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setShow(true);
            el.play().catch(() => undefined);
          } else {
            el.pause();
          }
        }
      },
      { rootMargin: '80px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <video
      ref={ref}
      className={className}
      poster={style.image}
      src={show ? `/styles/${style.id}.webm` : undefined}
      muted
      loop={loop}
      playsInline
      autoPlay
      controls={false}
      disablePictureInPicture
      disableRemotePlayback
      tabIndex={-1}
      preload="none"
      aria-hidden="true"
      draggable={false}
      onCanPlay={(event) => {
        if (show) event.currentTarget.play().catch(() => undefined);
      }}
    />
  );
}

function PresetCard({
  style,
  onOpen,
  pick,
}: {
  style: Style;
  onOpen: (style: Style) => void;
  pick?: boolean;
}) {
  return (
    <button
      type="button"
      className="preset-card"
      onClick={() => onOpen(style)}
      aria-label={pick ? `Use ${style.title} as reference` : `Open ${style.title}`}
    >
      <StyleMedia style={style} />
      <span className="preset-card__meta">
        <span className="preset-card__title">{style.title}</span>
        {style.channel && <span className="preset-card__channel">{style.channel}</span>}
      </span>
      <span className="preset-card__use">Use as reference</span>
    </button>
  );
}

// A finished video in the gallery. Press and hold (or right-click) to show the delete buttons.
function ReadyCard({
  item,
  deleting,
  onOpen,
  onAskDelete,
  onCancelDelete,
  onDelete,
}: {
  item: GeneratedResult;
  deleting: boolean;
  onOpen: () => void;
  onAskDelete: () => void;
  onCancelDelete: () => void;
  onDelete: () => void;
}) {
  const press = useRef<{ timer: number | null; x: number; y: number; fired: boolean }>({ timer: null, x: 0, y: 0, fired: false });
  const clearTimer = () => {
    if (press.current.timer !== null) {
      window.clearTimeout(press.current.timer);
      press.current.timer = null;
    }
  };
  const onDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    press.current.x = event.clientX;
    press.current.y = event.clientY;
    press.current.fired = false;
    clearTimer();
    press.current.timer = window.setTimeout(() => {
      press.current.timer = null;
      press.current.fired = true;
      onAskDelete();
    }, 520);
  };
  const onMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (Math.abs(event.clientX - press.current.x) > 10 || Math.abs(event.clientY - press.current.y) > 10) clearTimer();
  };
  const onClick = (event: ReactMouseEvent<HTMLButtonElement>) => {
    if (press.current.fired) {
      press.current.fired = false;
      event.preventDefault();
      return;
    }
    clearTimer();
    onOpen();
  };
  const cover = item.cover || item.style.image;

  if (deleting) {
    return (
      <div className="ready-tile ready-tile--delete">
        <img src={cover} alt="" />
        <span className="make-card__confirm" role="group" aria-label={`Delete ${item.title}`}>
          <span className="make-card__confirm-text">Delete this video?</span>
          <button type="button" className="make-card__del" onClick={onDelete}>
            Delete
          </button>
          <button type="button" className="make-card__keep" onClick={onCancelDelete}>
            Keep
          </button>
        </span>
      </div>
    );
  }

  return (
    <button
      type="button"
      className="ready-tile"
      onClick={onClick}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={clearTimer}
      onPointerCancel={clearTimer}
      onPointerLeave={clearTimer}
      onContextMenu={(event) => {
        event.preventDefault();
        clearTimer();
        press.current.fired = true;
        onAskDelete();
      }}
      aria-label={`Open video: ${item.title}. Press and hold to delete.`}
      title={item.title}
    >
      {/* A real frame from the video is the cover. */}
      <img src={cover} alt="" />
    </button>
  );
}

export default function App() {
  // Read the saved composer once, before the first render, so a reload restores the same screen.
  const [boot] = useState(() => loadComposer());
  const [tab, setTab] = useState<Tab>(() => {
    if (boot.tab === 'explore' || boot.tab === 'create') return boot.tab;
    // Saved tabs from the old 4-tab layout (making / generations) open the combined Videos tab.
    if (boot.tab === 'videos' || boot.tab === 'making' || boot.tab === 'generations') return 'videos';
    return 'explore';
  });

  const [prompt, setPrompt] = useState(() => (typeof boot.prompt === 'string' ? boot.prompt : ''));
  const [selectedStyleId, setSelectedStyleId] = useState<string | null>(() =>
    typeof boot.styleId === 'string' && STYLES.some((item) => item.id === boot.styleId) ? boot.styleId : DEFAULT_STYLE_ID,
  );
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [lengthSec, setLengthSec] = useState(() =>
    typeof boot.lengthSec === 'number' ? clampLength(boot.lengthSec) : 30,
  );
  // Video format: 9:16 vertical (default) or 16:9 landscape.
  const [aspect, setAspect] = useState<Aspect>(() => normalizeAspect(boot.aspect));
  const [episodes, setEpisodes] = useState(() =>
    typeof boot.episodes === 'number' && boot.episodes >= 1 && boot.episodes <= 4 ? boot.episodes : 1,
  );
  const [lengthOpen, setLengthOpen] = useState(false);
  const [presetPickerOpen, setPresetPickerOpen] = useState(false);

  const [previewStyle, setPreviewStyle] = useState<Style | null>(null);
  // The edit job that is running in the player (null when nothing is running there).
  const [editJobId, setEditJobId] = useState<string | null>(null);
  const editJobIdRef = useRef<string | null>(null);
  // The gallery video waiting for the delete confirmation.
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [runningIds, setRunningIds] = useState<string[]>([]);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [results, setResults] = useState<GeneratedResult[]>([]);
  const [result, setResult] = useState<GeneratedResult | null>(null);
  // The newest value of the open video, for the async job runner.
  const resultRef = useRef<GeneratedResult | null>(null);
  resultRef.current = result;
  const [makeSearchOpen, setMakeSearchOpen] = useState(false);
  const [makeQuery, setMakeQuery] = useState('');
  const [exploreQuery, setExploreQuery] = useState('');
  const [exploreGroup, setExploreGroup] = useState<ExploreGroup>('all');

  const appRef = useRef<HTMLDivElement>(null);
  const promptDivRef = useRef<HTMLDivElement>(null);
  // Last caret position inside the prompt, so a photo tap puts the chip where the user is typing.
  const promptRangeRef = useRef<Range | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Length ruler: the track element and a drag flag.
  const rulerRef = useRef<HTMLDivElement>(null);
  const rulerDrag = useRef(false);
  const lengthRef = useRef(lengthSec);
  lengthRef.current = lengthSec;
  const stepSeq = useRef(0);
  const uploadsRef = useRef<Upload[]>([]);
  uploadsRef.current = uploads;
  // One pending promise per upload while the app reads its frames.
  const uploadPromisesRef = useRef<Map<string, Promise<UploadRef>>>(new Map());
  const busyRef = useRef(false);

  // Jobs live in a ref so the runners always read the newest saved work (plan, scenes, voice clips).
  const jobsRef = useRef<Job[]>([]);
  const runningRef = useRef<Set<string>>(new Set());
  const controllersRef = useRef<Map<string, AbortController>>(new Map());
  const activeJobRef = useRef<string | null>(null);
  activeJobRef.current = activeJobId;

  const selectedStyle = selectedStyleId ? STYLES.find((style) => style.id === selectedStyleId) ?? null : null;
  const style = selectedStyle ?? STYLES[0];
  const lengthLabel = formatLength(lengthSec);
  const lengthPct = (lengthSec - LEN_MIN) / (LEN_MAX - LEN_MIN);
  const price = formatCredits(creditsFor(lengthSec, episodes));
  const runningSet = new Set(runningIds);
  const activeJob = activeJobId ? jobs.find((job) => job.id === activeJobId) ?? null : null;

  const liveJobs = jobs.filter((job) => !job.error && !job.stopped).sort((a, b) => b.createdAt - a.createdAt);
  const stoppedJobs = jobs.filter((job) => job.error || job.stopped).sort((a, b) => b.createdAt - a.createdAt);

  useEffect(() => {
    return () => {
      controllersRef.current.forEach((controller) => controller.abort());
      uploadsRef.current.forEach((item) => URL.revokeObjectURL(item.url));
    };
  }, []);

  // The progress screen closes itself when its job finishes or is removed (the video waits in the list).
  useEffect(() => {
    if (activeJobId && !jobs.some((job) => job.id === activeJobId)) setActiveJobId(null);
  }, [activeJobId, jobs]);

  const scrollToTop = () => {
    appRef.current?.scrollTo({ top: 0 });
  };

  const switchTab = (next: Tab) => {
    setTab(next);
    setLengthOpen(false);
    scrollToTop();
  };

  const mutateJob = (jobId: string, change: (job: Job) => Job) => {
    const current = jobsRef.current.find((job) => job.id === jobId);
    if (!current) return;
    const next: Job = { ...change(current), updatedAt: Date.now() };
    jobsRef.current = jobsRef.current.map((job) => (job.id === jobId ? next : job));
    setJobs(jobsRef.current);
    void saveJob(next);
  };

  const dropJob = (jobId: string) => {
    controllersRef.current.get(jobId)?.abort();
    controllersRef.current.delete(jobId);
    runningRef.current.delete(jobId);
    setRunningIds(Array.from(runningRef.current));
    jobsRef.current = jobsRef.current.filter((job) => job.id !== jobId);
    setJobs(jobsRef.current);
    void deleteJob(jobId);
  };

  const makeReporter = (jobId: string): Reporter => ({
    step(text: string, key?: string) {
      const id = `step-${Date.now().toString(36)}-${++stepSeq.current}`;
      mutateJob(jobId, (job) => ({ ...job, steps: [...job.steps, { id, key, text, status: 'active' as const }] }));
      return {
        update(next: string) {
          mutateJob(jobId, (job) => ({ ...job, steps: job.steps.map((item) => (item.id === id ? { ...item, text: next } : item)) }));
        },
        done() {
          mutateJob(jobId, (job) => ({
            ...job,
            steps: job.steps.map((item) => (item.id === id ? { ...item, status: 'done' as const } : item)),
          }));
        },
      };
    },
  });

  const startJob = async (jobId: string) => {
    const job = jobsRef.current.find((item) => item.id === jobId);
    if (!job || runningRef.current.has(jobId) || job.error || job.stopped) return;
    runningRef.current.add(jobId);
    setRunningIds(Array.from(runningRef.current));
    const controller = new AbortController();
    controllersRef.current.set(jobId, controller);
    const look = styleOf(job.styleId);
    const jobAspect = normalizeAspect(job.aspect);
    const styleSpec = {
      title: look.title,
      mood: look.mood,
      palette: look.palette,
      guide: look.guide,
      texture: look.texture,
      kind: look.kind,
    };
    const onPlan = (plan: Job['plan']) => mutateJob(jobId, (saved) => ({ ...saved, plan }));
    const onAct = (index: number, code: string) =>
      mutateJob(jobId, (saved) => ({ ...saved, acts: { ...saved.acts, [index]: code } }));
    const onClip = (index: number, clip: { samples: Float32Array; sampleRate: number; duration: number }) =>
      mutateJob(jobId, (saved) => ({
        ...saved,
        clips: {
          ...saved.clips,
          [index]: { samples: clip.samples, sampleRate: clip.sampleRate, duration: clip.duration },
        },
      }));
    // Keep the saved plan in step with the real voice timing.
    const onCues = (cues: { start: number; end: number; text: string }[]) =>
      mutateJob(jobId, (saved) => (saved.plan ? { ...saved, plan: { ...saved.plan, cues } } : saved));

    try {
      const out = job.edit && job.base
        ? await generateEditedVideo({
            base: job.base,
            basePrompt: job.edit.basePrompt,
            start: job.edit.start,
            end: job.edit.end,
            instruction: job.edit.instruction,
            scenes: job.edit.scenes,
            keepCues: job.edit.keepCues,
            style: styleSpec,
            aspect: jobAspect,
            lengthSec: job.lengthSec,
            signal: controller.signal,
            reporter: makeReporter(jobId),
            onCover: (cover) =>
              mutateJob(jobId, (saved) => (saved.cover ? saved : { ...saved, cover })),
            resume: {
              plan: job.plan,
              acts: job.acts,
              clips: job.clips,
              overlays: job.overlays ?? job.base?.overlays,
            },
            onPlan,
            onAct,
            onClip,
            onCues,
          })
        : await generateVideo({
            prompt: job.prompt,
            style: styleSpec,
            aspect: jobAspect,
            lengthSec: job.lengthSec,
            episodeIndex: job.episodeIndex,
            episodeCount: job.episodeCount,
            voice: job.voice,
            signal: controller.signal,
            reporter: makeReporter(jobId),
            onCover: (cover) =>
              mutateJob(jobId, (saved) => (saved.cover ? saved : { ...saved, cover })),
            resume: { plan: job.plan, acts: job.acts, clips: job.clips, uploadNotes: job.uploadNotes },
            uploads: job.uploads,
            onUploadsNote: (uploadNotes) => mutateJob(jobId, (saved) => ({ ...saved, uploadNotes })),
            onPlan,
            onAct,
            onClip,
            onCues,
          });
      const now = Date.now();
      const done = jobsRef.current.find((saved) => saved.id === jobId) ?? job;
      // Keep the plan, scene code and voice so this video can be edited again later.
      const project: SavedProject | undefined = done.plan
        ? {
            plan: done.plan,
            acts: done.acts,
            clips: done.clips,
            uploadNotes: done.uploadNotes ?? done.base?.uploadNotes,
            overlays: out.overlays ?? done.overlays ?? done.base?.overlays ?? [],
            aspect: jobAspect,
          }
        : done.base;
      const item: GeneratedResult = {
        id: `${now}-${job.episodeIndex}`,
        style: look,
        aspect: jobAspect,
        prompt: job.edit ? `${job.edit.basePrompt} — edit: ${job.edit.instruction}` : job.prompt,
        title:
          job.episodeCount > 1
            ? `${out.title} · Part ${job.episodeIndex + 1}`
            : job.edit
              ? `${out.title} · edited`
              : out.title,
        duration: out.duration,
        videoUrl: URL.createObjectURL(out.blob),
        mime: out.mime,
        ext: out.ext,
        createdAt: now,
        cover: out.cover,
        project,
      };
      setResults((list) => [item, ...list]);
      try {
        await saveGeneration({
          id: item.id,
          styleId: look.id,
          prompt: item.prompt,
          title: item.title,
          duration: item.duration,
          mime: item.mime,
          ext: item.ext,
          createdAt: now,
          aspect: jobAspect,
          blob: out.blob,
          cover: item.cover,
          project,
        });
      } catch {
        // The local database is full: keep the video in memory for this visit.
      }
      // An AI edit started in the player finishes there: the player gets the new version and stays open.
      if (editJobIdRef.current === jobId) {
        editJobIdRef.current = null;
        setEditJobId(null);
        setResult(item);
      }
      // The finished video waits in the lists; it never opens by itself.
      jobsRef.current = jobsRef.current.filter((saved) => saved.id !== jobId);
      setJobs(jobsRef.current);
      await deleteJob(jobId);
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        const message = (err as Error)?.message || 'Generation failed.';
        mutateJob(jobId, (saved) => ({
          ...saved,
          error: message,
          steps: saved.steps.map((step) => (step.status === 'active' ? { ...step, status: 'error' as const } : step)),
        }));
      }
    } finally {
      runningRef.current.delete(jobId);
      if (controllersRef.current.get(jobId) === controller) controllersRef.current.delete(jobId);
      setRunningIds(Array.from(runningRef.current));
    }
  };

  // Start waiting jobs while there is room, two at a time.
  useEffect(() => {
    const queued = jobs.filter((job) => !runningRef.current.has(job.id) && !job.error && !job.stopped);
    for (const job of queued) {
      if (runningRef.current.size >= MAX_RUNNING) break;
      void startJob(job.id);
    }
  });

  const handleGenerate = async () => {
    if (busyRef.current) return;
    const text = prompt.trim();
    if (!text) {
      focusPrompt();
      return;
    }
    // With no style picked, the app picks one for the user.
    const picked = selectedStyle ?? STYLES[Math.floor(Math.random() * STYLES.length)];
    busyRef.current = true;
    try {
      // Wait for every picked file to be read into frames for the vision model.
      const refs: UploadRef[] = [];
      for (const item of uploadsRef.current) {
        if (item.ref) {
          refs.push(item.ref);
          continue;
        }
        const pending = uploadPromisesRef.current.get(item.id);
        if (pending) {
          const ref = await pending.catch(() => null);
          if (ref) refs.push(ref);
        }
      }
      const uploads: JobUpload[] | undefined =
        refs.length > 0
          ? refs.map((ref) => ({ name: ref.name, kind: ref.kind, frames: ref.frames, duration: ref.duration }))
          : undefined;
      const now = Date.now();
      const count = Math.max(1, Math.min(4, episodes));
      // Every episode becomes its own separate video, made like a small series of the same topic.
      const created: Job[] = Array.from({ length: count }, (_, index) => ({
        id: `${now}-${index}`,
        prompt: text,
        styleId: picked.id,
        aspect,
        lengthSec,
        episodeIndex: index,
        episodeCount: count,
        plan: null,
        acts: {},
        clips: {},
        steps: [],
        error: null,
        createdAt: now + index,
        updatedAt: now + index,
        uploads,
      }));
      jobsRef.current = [...jobsRef.current, ...created];
      setJobs(jobsRef.current);
      for (const job of created) void saveJob(job);
      setPrompt('');
      // The picked files now belong to the job.
      const used = uploadsRef.current;
      uploadsRef.current = [];
      uploadPromisesRef.current.clear();
      for (const item of used) URL.revokeObjectURL(item.url);
      setUploads([]);
      setLengthOpen(false);
      switchTab('videos');
    } finally {
      busyRef.current = false;
    }
  };

  // Every edit started in the player runs there: the player stays open and shows the progress.
  const launchEditJob = (baseProject: SavedProject, job: Job) => {
    const fixed: Job = {
      ...job,
      base: {
        plan: baseProject.plan,
        acts: baseProject.acts,
        clips: baseProject.clips,
        uploadNotes: baseProject.uploadNotes,
        overlays: baseProject.overlays ?? [],
      },
    };
    jobsRef.current = [...jobsRef.current, fixed];
    setJobs(jobsRef.current);
    void saveJob(fixed);
    editJobIdRef.current = fixed.id;
    setEditJobId(fixed.id);
  };

  // Edit a video with one prompt: the AI rewrites the video and makes a new version.
  const applyEdit = (instruction: string) => {
    const item = resultRef.current;
    if (!item?.project || editJobIdRef.current) return;
    const now = Date.now();
    launchEditJob(item.project, {
      id: `${now}-edit`,
      prompt: instruction,
      styleId: item.style.id,
      aspect: normalizeAspect(item.aspect),
      lengthSec: item.duration,
      episodeIndex: 0,
      episodeCount: 1,
      plan: null,
      acts: {},
      clips: {},
      steps: [],
      error: null,
      createdAt: now,
      updatedAt: now,
      edit: { basePrompt: item.prompt, start: 0, end: item.duration, instruction, sourceId: item.id },
    });
  };

  const stopEditJob = () => {
    const jobId = editJobIdRef.current;
    if (jobId) dropJob(jobId);
    editJobIdRef.current = null;
    setEditJobId(null);
  };

  const discardEditJob = () => {
    const jobId = editJobIdRef.current;
    if (jobId) dropJob(jobId);
    editJobIdRef.current = null;
    setEditJobId(null);
  };

  const retryEditJob = () => {
    const jobId = editJobIdRef.current;
    if (jobId) retryJob(jobId);
  };

  const deleteResult = (id: string) => {
    const target = results.find((entry) => entry.id === id);
    setResults((list) => list.filter((entry) => entry.id !== id));
    setDeleteId(null);
    if (target) URL.revokeObjectURL(target.videoUrl);
    if (result?.id === id) {
      // An edit running in the player belongs to this video: stop it with the video.
      if (editJobIdRef.current) {
        dropJob(editJobIdRef.current);
        editJobIdRef.current = null;
        setEditJobId(null);
      }
      setResult(null);
    }
    void deleteGeneration(id);
  };

  const retryJob = (jobId: string) => {
    // Keep the saved plan, scenes and voice clips: the job continues where it stopped.
    mutateJob(jobId, (job) => ({
      ...job,
      error: null,
      stopped: false,
      steps: job.steps.filter((step) => step.status === 'done'),
    }));
  };

  const cancelJob = (jobId: string) => {
    mutateJob(jobId, (job) => ({
      ...job,
      stopped: true,
      error: 'Stopped. Your saved work is kept — tap Try again to continue.',
      steps: job.steps.map((step) => (step.status === 'active' ? { ...step, status: 'error' as const } : step)),
    }));
    controllersRef.current.get(jobId)?.abort();
  };

  const openComposer = (next?: Style) => {
    setPreviewStyle(null);
    setLengthOpen(false);
    setPresetPickerOpen(false);
    if (next) {
      setSelectedStyleId(next.id);
      setPrompt((current) => (current.trim() ? current : next.starterPrompt));
    }
    switchTab('create');
  };

  const pickPreset = (picked: Style) => {
    setSelectedStyleId(picked.id);
    setPrompt((current) => (current.trim() ? current : picked.starterPrompt));
    setPresetPickerOpen(false);
  };

  const openFilePicker = () => fileInputRef.current?.click();

  // Every new step of the length ruler gives a short vibration (phones only; other browsers ignore it).
  const applyLength = (next: number) => {
    const value = clampLength(next);
    if (value === lengthRef.current) return;
    lengthRef.current = value;
    try {
      navigator.vibrate?.(8);
    } catch {
      // Vibration is blocked in this browser.
    }
    setLengthSec(value);
  };

  // Turn a touch or mouse position on the ruler track into a length (steps of 5 seconds).
  const lengthFromX = (clientX: number) => {
    const el = rulerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pad = 8;
    const inner = Math.max(1, rect.width - pad * 2);
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left - pad) / inner));
    applyLength(LEN_MIN + ratio * (LEN_MAX - LEN_MIN));
  };

  const focusPrompt = () => {
    setLengthOpen(false);
    window.setTimeout(() => promptDivRef.current?.focus(), 0);
  };

  // ---- Prompt box with inline photo chips ----
  // Each reference photo sits inside the prompt text as a small chip. As text it is written
  // [photo: file name] (or [video: file name]), so the AI can match the token to its upload.
  const makeChipEl = (item: { id: string; name: string; kind: 'image' | 'video'; url: string }) => {
    const chip = document.createElement('span');
    chip.className = 'prompt-chip';
    chip.contentEditable = 'false';
    chip.dataset.upload = item.id;
    chip.dataset.name = item.name;
    chip.dataset.kind = item.kind;
    if (item.kind === 'image') {
      const img = document.createElement('img');
      img.src = item.url;
      img.alt = item.name;
      img.draggable = false;
      chip.appendChild(img);
    } else {
      chip.innerHTML =
        '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>';
    }
    return chip;
  };

  const readPromptDom = (): string => {
    const root = promptDivRef.current;
    if (!root) return '';
    let out = '';
    const walk = (node: Node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        out += (node.nodeValue ?? '').replace(/\u00a0/g, ' ');
        return;
      }
      if (!(node instanceof HTMLElement)) return;
      if (node.classList.contains('prompt-chip')) {
        const kind = node.dataset.kind === 'video' ? 'video' : 'photo';
        out += `[${kind}: ${node.dataset.name ?? ''}]`;
        return;
      }
      if (node.tagName === 'BR') {
        out += '\n';
        return;
      }
      const block = node.tagName === 'DIV' || node.tagName === 'P';
      if (block && out && !out.endsWith('\n')) out += '\n';
      node.childNodes.forEach(walk);
    };
    root.childNodes.forEach(walk);
    return out;
  };

  const writePromptDom = (text: string, items: Upload[]) => {
    const root = promptDivRef.current;
    if (!root) return;
    root.textContent = '';
    if (!text) return;
    const re = /\[(photo|video): ([^\]]+)\]/g;
    let last = 0;
    let match: RegExpExecArray | null;
    while ((match = re.exec(text))) {
      if (match.index > last) root.appendChild(document.createTextNode(text.slice(last, match.index)));
      const wantVideo = match[1] === 'video';
      const name = match[2];
      const found = items.find((u) => u.name === name && (u.kind === 'video') === wantVideo);
      root.appendChild(found ? makeChipEl(found) : document.createTextNode(match[0]));
      last = match.index + match[0].length;
    }
    if (last < text.length) root.appendChild(document.createTextNode(text.slice(last)));
  };

  // Tap a reference photo: put its chip into the prompt where the caret is (or at the end).
  const insertPromptChip = (item: Upload) => {
    const root = promptDivRef.current;
    if (!root) return;
    setLengthOpen(false);
    root.focus();
    let range = promptRangeRef.current;
    if (!range || !root.contains(range.startContainer)) {
      range = document.createRange();
      range.selectNodeContents(root);
      range.collapse(false);
    }
    range.deleteContents();
    const chip = makeChipEl(item);
    const space = document.createTextNode(' ');
    range.insertNode(space);
    range.insertNode(chip);
    const after = document.createRange();
    after.setStartAfter(space);
    after.collapse(true);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(after);
    promptRangeRef.current = after.cloneRange();
    const text = readPromptDom();
    setPrompt(text);
    if (!text) root.innerHTML = '';
  };

  const handleUploadsChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []).filter(
      (file) => file.type.startsWith('image/') || file.type.startsWith('video/'),
    );
    event.target.value = '';
    if (files.length === 0) return;

    const room = Math.max(0, MAX_UPLOADS - uploadsRef.current.length);
    const picked = files.slice(0, room);
    if (picked.length === 0) return;
    const added: Upload[] = picked.map((file, index) => {
      const id = `${Date.now()}-${index}-${file.name}`;
      // Read the file into small frames right away so the AI can look at it later.
      const pending = processUploadFile(file);
      uploadPromisesRef.current.set(id, pending);
      void pending
        .then((ref) => {
          if (uploadPromisesRef.current.get(id) !== pending) return;
          uploadPromisesRef.current.delete(id);
          setUploads((current) => current.map((item) => (item.id === id ? { ...item, status: 'ready', ref } : item)));
        })
        .catch(() => {
          if (uploadPromisesRef.current.get(id) !== pending) return;
          uploadPromisesRef.current.delete(id);
          setUploads((current) => current.map((item) => (item.id === id ? { ...item, status: 'error' } : item)));
        });
      return {
        id,
        name: file.name,
        url: URL.createObjectURL(file),
        kind: file.type.startsWith('video/') ? ('video' as const) : ('image' as const),
        status: 'reading' as const,
      };
    });
    setUploads((current) => [...current, ...added]);
  };

  const removeUpload = (id: string) => {
    uploadPromisesRef.current.delete(id);
    setUploads((current) => {
      const target = current.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return current.filter((item) => item.id !== id);
    });
    // Its chips in the prompt go away too.
    const root = promptDivRef.current;
    if (root) {
      for (const chip of Array.from(root.querySelectorAll<HTMLElement>('.prompt-chip'))) {
        if (chip.dataset.upload !== id) continue;
        const next = chip.nextSibling;
        if (next && next.nodeType === Node.TEXT_NODE && (next.nodeValue ?? '').startsWith(' ')) {
          next.nodeValue = (next.nodeValue ?? '').slice(1);
        }
        chip.remove();
      }
      const text = readPromptDom();
      if (!text) root.innerHTML = '';
      setPrompt(text);
    }
  };

  // On page load: bring back the saved videos and every unfinished job.
  useEffect(() => {
    let alive = true;

    void (async () => {
      const stored = await listGenerations();
      if (alive && stored.length > 0) {
        const restored: GeneratedResult[] = stored.map((item) => ({
          id: item.id,
          style: styleOf(item.styleId),
          prompt: item.prompt,
          title: item.title,
          duration: item.duration,
          aspect: normalizeAspect(item.aspect),
          videoUrl: URL.createObjectURL(item.blob),
          mime: item.mime,
          ext: item.ext,
          createdAt: item.createdAt,
          cover: item.cover,
          project: item.project,
        }));
        setResults(restored);
        // Videos saved before real covers existed: take a frame from the file now.
        for (const old of stored) {
          if (old.cover) continue;
          void captureCoverFromBlob(old.blob, old.duration).then((cover) => {
            if (!alive || !cover) return;
            setResults((list) => list.map((entry) => (entry.id === old.id ? { ...entry, cover } : entry)));
            void updateGenerationCover(old.id, cover);
          });
        }
      }
      const storedJobs = await listJobs();
      if (!alive) return;
      if (storedJobs.length > 0) {
        jobsRef.current = storedJobs;
        setJobs(storedJobs);
      }
    })();

    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Remember what the user typed and picked, so the composer is the same on return.
  // A short pause keeps typing smooth: one save after the typing stops instead of one per key.
  useEffect(() => {
    const timer = window.setTimeout(
      () => saveComposer({ prompt, styleId: selectedStyleId, lengthSec, episodes, aspect, tab }),
      250,
    );
    return () => window.clearTimeout(timer);
  }, [prompt, selectedStyleId, lengthSec, episodes, aspect, tab]);

  // Keep the prompt box in step with the text state (style picked, text cleared after Generate).
  useEffect(() => {
    const root = promptDivRef.current;
    if (!root || tab !== 'create') return;
    if (readPromptDom() !== prompt) writePromptDom(prompt, uploadsRef.current);
  }, [prompt, tab]);

  // Remember the caret inside the prompt while the user types or moves it.
  useEffect(() => {
    const onSelection = () => {
      const root = promptDivRef.current;
      const sel = window.getSelection();
      if (!root || !sel || sel.rangeCount === 0) return;
      const range = sel.getRangeAt(0);
      if (root.contains(range.startContainer)) promptRangeRef.current = range.cloneRange();
    };
    document.addEventListener('selectionchange', onSelection);
    return () => document.removeEventListener('selectionchange', onSelection);
  }, []);

  // The prompt grows with its text, up to four lines; the bar grows up over the video.
  useEffect(() => {
    const el = promptDivRef.current;
    if (!el || tab !== 'create' || lengthOpen) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [prompt, tab, lengthOpen]);

  const openGeneration = (item: GeneratedResult) => {
    editJobIdRef.current = null;
    setEditJobId(null);
    setResult(item);
  };

  const closeResult = () => {
    // An AI edit that is still running belongs to the player: close it with the player.
    if (editJobIdRef.current) {
      dropJob(editJobIdRef.current);
      editJobIdRef.current = null;
      setEditJobId(null);
    }
    setResult(null);
  };

  // "Create episode 2": a new video that continues this episode, with the same style, voice and characters.
  const createNextEpisode = (options: NextEpisodeOptions) => {
    const base = resultRef.current;
    if (!base) return;
    if (editJobIdRef.current) {
      dropJob(editJobIdRef.current);
      editJobIdRef.current = null;
      setEditJobId(null);
    }
    const now = Date.now();
    const look = options.keep.style ? base.style : style;
    const keepCharacters = options.keep.characters ? base.project?.uploadNotes?.trim() : '';
    const topic = [
      options.idea,
      `This is episode 2, a sequel to episode 1 ("${base.title}"). Episode 1 was about: ${base.prompt}`,
      keepCharacters ? `Keep the same characters and look as episode 1: ${keepCharacters}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');
    const job: Job = {
      id: `${now}-episode2`,
      prompt: topic,
      styleId: look.id,
      aspect: normalizeAspect(base.aspect),
      lengthSec: Math.max(1, Math.round(base.duration)),
      episodeIndex: 1,
      episodeCount: 2,
      plan: null,
      acts: {},
      clips: {},
      steps: [],
      error: null,
      createdAt: now,
      updatedAt: now,
      voice: options.keep.voice ? undefined : ALT_VOICE,
      uploadNotes: keepCharacters || undefined,
    };
    jobsRef.current = [...jobsRef.current, job];
    setJobs(jobsRef.current);
    void saveJob(job);
    setResult(null);
    switchTab('videos');
  };

  const shareStyle = async (target: Style) => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: target.title, url });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
      }
    } catch {
      // The share sheet was dismissed.
    }
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (presetPickerOpen) {
        setPresetPickerOpen(false);
      } else if (previewStyle) {
        setPreviewStyle(null);
      } else if (result) {
        closeResult();
      } else if (activeJobId) {
        setActiveJobId(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetPickerOpen, previewStyle, result, activeJobId]);

  const activePreviewUrl = previewStyle?.image ?? '';
  const makeCounts = { making: liveJobs.length };
  const query = exploreQuery.trim().toLowerCase();
  const groupStyles = (group: (typeof EXPLORE_GROUPS)[number]) =>
    group.id === 'all' ? STYLES : STYLES.filter((item) => group.stations.includes(item.station));
  const exploreGroups = EXPLORE_GROUPS.filter((group) => group.id === 'all' || groupStyles(group).length > 0);
  const matchingStyles = query
    ? STYLES.filter((item) =>
        [item.title, item.channel, item.category, item.tagline, item.mood].join(' ').toLowerCase().includes(query),
      )
    : STYLES;
  // A chip narrows the page to one group; search looks in every group.
  const shownGroups = (exploreGroup === 'all' ? exploreGroups.filter((group) => group.id !== 'all') : exploreGroups.filter((group) => group.id === exploreGroup)).map(
    (group) => ({ id: group.id, label: group.label, items: matchingStyles.filter((item) => groupStyles(group).includes(item)) }),
  );
  // The featured 3D preview is only decoration: it shows on the full list, without a search.
  const showFeatured = exploreGroup === 'all' && !query;
  // Search inside Your videos: title, style name or topic.
  const videoQuery = makeQuery.trim().toLowerCase();
  const matchesQuery = (parts: string[]) => !videoQuery || parts.join(' ').toLowerCase().includes(videoQuery);
  // Videos being made (and stopped ones, which can be kept going again) wait in one list; finished ones in the grid.
  const shownJobs = [...liveJobs, ...stoppedJobs]
    .sort((a, b) => b.createdAt - a.createdAt)
    .filter((job) => matchesQuery([jobTitle(job), styleOf(job.styleId).title, job.prompt]));
  const shownReady = results.filter((item) => matchesQuery([item.title, item.style.title, item.prompt]));

  // The Create tab is a full-screen composer: no top bar and no bottom nav there.
  const isCreate = isCreateTab(tab);

  // Progress of the edit that is running in the player (the player shows it in place).
  const editJob = result && editJobId ? jobs.find((job) => job.id === editJobId && job.edit) ?? null : null;
  let editJobView: EditJobView | null = null;
  if (editJob) {
    const info = buildSteps(editJob);
    const row = info.rows.find((entry) => entry.status === 'active' || entry.status === 'error');
    editJobView = {
      running: runningSet.has(editJob.id),
      error: editJob.error,
      step: row?.text ?? '',
      percent: info.percent,
      index: info.index,
      total: info.total,
    };
  }

  return (
    <div className="page">
      <div className="app-shell">
        <div className="app-scroll" ref={appRef}>
          <div className={`app-content${isCreate ? ' app-content--create' : ''}`}>
            {!isCreate && tab !== 'explore' && (
              <header className="topbar">
                <button type="button" className="brand" onClick={scrollToTop} aria-label="videocode, back to top">
                  <LogoMark />
                  <span className="brand__word">videocode</span>
                </button>
                <button
                  type="button"
                  className={`topbar-search${makeSearchOpen ? ' is-open' : ''}`}
                  onClick={() => {
                    setMakeSearchOpen((open) => !open);
                    if (makeSearchOpen) setMakeQuery('');
                  }}
                  aria-label={makeSearchOpen ? 'Close search' : 'Search videos'}
                >
                  {makeSearchOpen ? (
                    <X size={22} strokeWidth={2.2} aria-hidden="true" />
                  ) : (
                    <Search size={22} strokeWidth={2.2} aria-hidden="true" />
                  )}
                </button>
              </header>
            )}

            {tab === 'explore' ? (
              <section className="explore" aria-label="Explore styles">
                <div className="explore-search">
                  <Search size={18} strokeWidth={2.3} aria-hidden="true" />
                  <input
                    className="explore-search__input"
                    type="search"
                    value={exploreQuery}
                    onChange={(event) => setExploreQuery(event.target.value)}
                    placeholder="Search styles"
                    aria-label="Search styles"
                    enterKeyHint="search"
                  />
                  {exploreQuery && (
                    <button
                      type="button"
                      className="explore-search__clear"
                      onClick={() => setExploreQuery('')}
                      aria-label="Clear search"
                    >
                      <X size={13} strokeWidth={3} aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div className="explore-chips" role="tablist" aria-label="Style categories">
                  {exploreGroups.map((group) => (
                    <button
                      key={group.id}
                      type="button"
                      role="tab"
                      aria-selected={exploreGroup === group.id}
                      className={`explore-chip${exploreGroup === group.id ? ' is-active' : ''}`}
                      onClick={() => setExploreGroup(group.id)}
                    >
                      {group.label}
                    </button>
                  ))}
                </div>

                {showFeatured && (
                  <div className="explore-featured" aria-label="Featured preview: 3D black hole style">
                    <video
                      className="explore-featured__video"
                      src="/featured/blackhole.webm"
                      poster="/featured/blackhole.webp"
                      autoPlay
                      muted
                      loop
                      playsInline
                      preload="metadata"
                      disablePictureInPicture
                      disableRemotePlayback
                      tabIndex={-1}
                      aria-hidden="true"
                    />
                    <span className="explore-featured__scrim" aria-hidden="true" />
                    <span className="explore-featured__meta">
                      <span className="explore-featured__tag">Featured</span>
                      <strong className="explore-featured__title">Black Hole</strong>
                    </span>
                    <span className="explore-featured__use" aria-hidden="true">
                      Use
                    </span>
                  </div>
                )}

                {query && matchingStyles.length === 0 && (
                  <p className="styles-empty">No styles match “{exploreQuery.trim()}”. Try another word.</p>
                )}

                {shownGroups.map((group) =>
                  group.items.length === 0 ? null : (
                    <section className="explore-section" key={group.id} aria-label={group.label}>
                      <header className="explore-section__head">
                        <h2>{group.label}</h2>
                        {exploreGroup === 'all' && !query && (
                          <button type="button" className="explore-section__all" onClick={() => setExploreGroup(group.id)}>
                            See all
                          </button>
                        )}
                      </header>
                      <div className="explore-row">
                        {group.items.map((styleItem) => (
                          <PresetCard key={styleItem.id} style={styleItem} onOpen={setPreviewStyle} />
                        ))}
                      </div>
                    </section>
                  ),
                )}
              </section>
            ) : tab === 'videos' ? (
              <section className="making" aria-label="Your videos">
                <div className="lib-profile">
                  <span className="lib-avatar" aria-hidden="true">
                    <LogoMark />
                  </span>
                  <h1 className="lib-name">videocode</h1>
                </div>

                <div className="lib-row">
                  <h2 className="lib-title">
                    Library
                    <i className="lib-title__dot" aria-hidden="true" />
                  </h2>
                  {makeCounts.making > 0 && (
                    <span className="lib-generating">
                      <span className="lib-spinner" aria-hidden="true" />
                      <span>Generating ({makeCounts.making})</span>
                    </span>
                  )}
                </div>

                {makeSearchOpen && (
                  <div className="making-search">
                    <Search size={15} strokeWidth={2.4} aria-hidden="true" />
                    <input
                      className="making-search__input"
                      type="search"
                      value={makeQuery}
                      onChange={(event) => setMakeQuery(event.target.value)}
                      placeholder="Search your videos"
                      aria-label="Search your videos"
                      enterKeyHint="search"
                      autoFocus
                    />
                    {makeQuery && (
                      <button
                        type="button"
                        className="making-search__clear"
                        onClick={() => setMakeQuery('')}
                        aria-label="Clear search"
                      >
                        <X size={15} strokeWidth={2.6} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                )}

                {shownJobs.length === 0 && shownReady.length === 0 ? (
                  <div className="empty-state">
                    <span className="empty-state__icon" aria-hidden="true">
                      <Clapperboard size={22} strokeWidth={2} />
                    </span>
                    <h2>{videoQuery ? 'No videos match your search' : 'No videos here yet'}</h2>
                    <p>
                      {videoQuery
                        ? 'Try another word, or clear the search.'
                        : 'Write a topic in Create. Your videos show up here while they are made and when they are ready.'}
                    </p>
                    {!videoQuery && (
                      <button type="button" className="pill-btn pill-btn--primary" onClick={() => openComposer()}>
                        Start creating
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="lib-grid">
                    {shownJobs.map((job) => {
                      const look = styleOf(job.styleId);
                      const info = buildSteps(job);
                      const isRunning = runningSet.has(job.id);
                      const isStopped = Boolean(job.stopped || job.error);
                      const pct = isRunning || isStopped ? info.percent : 0;
                      return (
                        <button
                          key={job.id}
                          type="button"
                          className={`lib-tile job-tile${isStopped ? ' is-stopped' : ''}`}
                          onClick={() => setActiveJobId(job.id)}
                          aria-label={`Open progress: ${jobTitle(job)}`}
                        >
                          {/* A real frame from the render when there is one; the style art only before that. */}
                          <img src={job.cover || look.image} alt="" />
                          <span className="job-tile__chip">
                            {isStopped
                              ? `${job.stopped ? 'Stopped' : 'Failed'} • ${info.percent}%`
                              : isRunning
                                ? `Generating • ${info.percent}%`
                                : 'Waiting'}
                          </span>
                          <span className="job-tile__foot">
                            <span className="job-tile__title">{jobTitle(job)}</span>
                            <span className="job-tile__bar" aria-hidden="true">
                              <span style={{ width: `${pct}%` }} />
                            </span>
                          </span>
                        </button>
                      );
                    })}
                    {shownReady.map((item) => (
                      <ReadyCard
                        key={item.id}
                        item={item}
                        deleting={deleteId === item.id}
                        onOpen={() => openGeneration(item)}
                        onAskDelete={() => setDeleteId(item.id)}
                        onCancelDelete={() => setDeleteId((current) => (current === item.id ? null : current))}
                        onDelete={() => deleteResult(item.id)}
                      />
                    ))}
                  </div>
                )}
              </section>
            ) : (
              <section className="craft" aria-labelledby="create-title">
                <h1 id="create-title" className="visually-hidden">
                  Create a video
                </h1>

                {/* The chosen style plays large behind the bar: in a loop, without sound and without controls. */}
                <div
                  className={`craft-hero${aspect === '16:9' ? ' is-landscape' : ''}${selectedStyle ? '' : ' is-empty'}`}
                  aria-hidden="true"
                >
                  {/* Decorative preview only: it never takes taps, focus or a player UI. */}
                  <div className="craft-hero__frame">
                    {selectedStyle ? (
                      <StyleMedia key={selectedStyle.id} style={selectedStyle} />
                    ) : (
                      <span className="craft-hero__none">
                        <Sparkle size={22} strokeWidth={1.8} aria-hidden="true" />
                        <span>No style picked</span>
                      </span>
                    )}
                  </div>
                  {/* Scrim: the video melts into the #050506 background under the composer. */}
                  <span className="craft-scrim" aria-hidden="true" />
                </div>

                <header className="craft-top">
                  <button
                    type="button"
                    className="player-glass craft-back"
                    onClick={() => switchTab('explore')}
                    aria-label="Back"
                  >
                    <ChevronLeft size={24} strokeWidth={2.4} aria-hidden="true" />
                  </button>
                </header>

                <div className={`craft-bar${lengthOpen ? ' is-ruler' : ''}${selectedStyle ? '' : ' is-empty'}`}>
                  {selectedStyle && (
                    <div className="craft-thumb">
                      <button
                        type="button"
                        className="craft-thumb__pick"
                        onClick={() => setPresetPickerOpen(true)}
                        aria-label={`Style: ${selectedStyle.title}. Change style.`}
                      >
                        <img src={selectedStyle.image} alt="" draggable={false} />
                      </button>
                      <button
                        type="button"
                        className="craft-thumb__x"
                        onClick={() => setSelectedStyleId(null)}
                        aria-label={`Remove style ${selectedStyle.title}`}
                      >
                        <X size={15} strokeWidth={3} aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  <div className="craft-body">
                    {!lengthOpen && (
                      <div className="craft-style">
                        {selectedStyle ? (
                          <button
                            type="button"
                            className="craft-style__name"
                            onClick={() => setPresetPickerOpen(true)}
                            aria-label={`Style: ${selectedStyle.title}. Change style.`}
                          >
                            <span className="craft-style__title">{selectedStyle.title}</span>
                            <span className="craft-style__sub">Style</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="craft-style__pick"
                            onClick={() => setPresetPickerOpen(true)}
                          >
                            <Sparkle size={14} strokeWidth={2.2} aria-hidden="true" />
                            <span>Pick a style</span>
                          </button>
                        )}
                      </div>
                    )}

                    {lengthOpen ? (
                      <div className="craft-ruler">
                        <div className="craft-ruler__head">
                          <span className="craft-ruler__name">
                            <Clock size={17} strokeWidth={2.2} aria-hidden="true" />
                            <span>Length</span>
                          </span>
                          <strong className="craft-ruler__value">{lengthLabel}</strong>
                        </div>
                        <div
                          className="craft-ruler__track"
                          ref={rulerRef}
                          role="slider"
                          tabIndex={0}
                          aria-label="Video length"
                          aria-valuemin={LEN_MIN}
                          aria-valuemax={LEN_MAX}
                          aria-valuenow={lengthSec}
                          aria-valuetext={lengthLabel}
                          onPointerDown={(event) => {
                            event.preventDefault();
                            try {
                              event.currentTarget.setPointerCapture(event.pointerId);
                            } catch {
                              // The pointer is already gone: dragging still works below.
                            }
                            rulerDrag.current = true;
                            lengthFromX(event.clientX);
                          }}
                          onPointerMove={(event) => {
                            if (rulerDrag.current) lengthFromX(event.clientX);
                          }}
                          onPointerUp={() => {
                            rulerDrag.current = false;
                          }}
                          onPointerCancel={() => {
                            rulerDrag.current = false;
                          }}
                          onLostPointerCapture={() => {
                            rulerDrag.current = false;
                          }}
                          onKeyDown={(event) => {
                            const steps: Record<string, number | 'min' | 'max'> = {
                              ArrowRight: LEN_STEP,
                              ArrowUp: LEN_STEP,
                              ArrowLeft: -LEN_STEP,
                              ArrowDown: -LEN_STEP,
                              PageUp: 30,
                              PageDown: -30,
                              Home: 'min',
                              End: 'max',
                            };
                            if (!(event.key in steps)) return;
                            event.preventDefault();
                            const step = steps[event.key];
                            applyLength(
                              step === 'min' ? LEN_MIN : step === 'max' ? LEN_MAX : lengthRef.current + step,
                            );
                          }}
                        >
                          <span
                            className="craft-ruler__fill"
                            style={{ width: `calc(8px + (100% - 16px) * ${lengthPct})` }}
                          />
                          <span className="craft-ruler__ticks" aria-hidden="true">
                            {Array.from({ length: LEN_STEPS }, (_, index) => (
                              <i key={index} style={{ left: `${(index / (LEN_STEPS - 1)) * 100}%` }} />
                            ))}
                          </span>
                          <span
                            className="craft-ruler__thumb"
                            style={{ left: `calc(8px + (100% - 16px) * ${lengthPct})` }}
                          />
                        </div>
                        <div className="craft-ruler__scale">
                          <span>{formatLength(LEN_MIN)}</span>
                          <span>{formatLength(LEN_MAX)}</span>
                        </div>
                      </div>
                    ) : (
                      <>
                        {/* References: the uploaded pictures sit under the style, then the add tile. */}
                        <div className="craft-refs" aria-label="Reference images">
                          {uploads.map((item) => (
                            <span className={`craft-ref${item.status === 'reading' ? ' is-reading' : ''}`} key={item.id}>
                              <button
                                type="button"
                                className="craft-ref__pick"
                                onClick={() => insertPromptChip(item)}
                                aria-label={`Put ${item.name} in the prompt`}
                                title={item.name}
                              >
                                {item.kind === 'image' ? (
                                  <img src={item.url} alt="" draggable={false} />
                                ) : (
                                  <video src={item.url} muted playsInline />
                                )}
                                {item.status === 'reading' && (
                                  <span className="craft-ref__load" aria-hidden="true">
                                    <LoaderCircle className="spin" size={14} strokeWidth={3} />
                                  </span>
                                )}
                                {item.status === 'error' && (
                                  <span className="upload-thumb__err" aria-hidden="true">
                                    !
                                  </span>
                                )}
                              </button>
                              <button
                                type="button"
                                className="craft-ref__x"
                                onClick={() => removeUpload(item.id)}
                                aria-label={`Remove ${item.name}`}
                              >
                                <X size={11} strokeWidth={3.2} aria-hidden="true" />
                              </button>
                            </span>
                          ))}
                          <button
                            type="button"
                            className="craft-ref craft-ref__add"
                            onClick={openFilePicker}
                            aria-label="Add reference images or videos"
                          >
                            <ImagePlus size={21} strokeWidth={2} aria-hidden="true" />
                          </button>
                        </div>

                        {/* Prompt: plain text with small photo chips inside. */}
                        <div
                          id="prompt"
                          ref={promptDivRef}
                          className="craft-prompt"
                          contentEditable
                          role="textbox"
                          aria-multiline="true"
                          aria-label="Make a video about..."
                          data-placeholder="Make a video about..."
                          suppressContentEditableWarning
                          spellCheck
                          enterKeyHint="go"
                          onInput={(event) => {
                            const root = event.currentTarget;
                            const text = readPromptDom();
                            // An empty box must stay truly empty, so the placeholder shows again.
                            if (!text) root.innerHTML = '';
                            setPrompt(text);
                          }}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
                              event.preventDefault();
                              handleGenerate();
                              return;
                            }
                            if (event.key === 'Enter') {
                              event.preventDefault();
                              document.execCommand('insertLineBreak');
                            }
                          }}
                          onPaste={(event) => {
                            event.preventDefault();
                            const text = event.clipboardData.getData('text/plain');
                            if (text) document.execCommand('insertText', false, text);
                          }}
                        />
                      </>
                    )}

                    <div className="craft-bottom">
                      <div className="craft-chips">
                        <button
                          type="button"
                          className={`craft-chip craft-chip--len${lengthOpen ? ' is-open' : ''}`}
                          onClick={() => setLengthOpen((open) => !open)}
                          aria-expanded={lengthOpen}
                          aria-label={`Length: ${lengthLabel}. Change length.`}
                        >
                          <Clock size={16} strokeWidth={2.2} aria-hidden="true" />
                          <span>{formatShortLength(lengthSec)}</span>
                        </button>
                        <button
                          type="button"
                          className="craft-chip craft-chip--episodes"
                          onClick={() => setEpisodes((value) => (value % 4) + 1)}
                          aria-label={`Episodes: ${formatEpisodes(episodes)}. Tap to change.`}
                        >
                          <RectangleVertical size={15} strokeWidth={2.2} aria-hidden="true" />
                          <span>{formatShortEpisodes(episodes)}</span>
                        </button>
                        <button
                          type="button"
                          className={`craft-chip craft-chip--ratio${aspect === '16:9' ? ' is-landscape' : ''}`}
                          onClick={() => setAspect((value) => (value === '9:16' ? '16:9' : '9:16'))}
                          aria-label={`Format: ${aspect === '16:9' ? '16:9 landscape' : '9:16 vertical'}. Tap to change to ${aspect === '16:9' ? '9:16 vertical' : '16:9 landscape'}.`}
                        >
                          <Scan size={15} strokeWidth={2.2} aria-hidden="true" />
                          <span>{aspect}</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        className="craft-generate"
                        onClick={handleGenerate}
                        aria-label={`Generate video for about ${price} credits`}
                      >
                        <Send size={16} strokeWidth={2.4} aria-hidden="true" />
                        <span>~{price}</span>
                      </button>
                    </div>
                  </div>
                </div>

                <input
                  ref={fileInputRef}
                  className="visually-hidden"
                  type="file"
                  accept="image/*,video/*"
                  multiple
                  onChange={handleUploadsChange}
                  tabIndex={-1}
                />
              </section>
            )}
          </div>
        </div>

        {!isCreate && (
        <nav className="bottom-nav" aria-label="Main">
          <button
            type="button"
            className={`nav-item${tab === 'explore' ? ' is-active' : ''}`}
            onClick={() => switchTab('explore')}
            aria-current={tab === 'explore' ? 'page' : undefined}
          >
            <span className="nav-icon" aria-hidden="true">
              <Compass size={21} strokeWidth={1.9} />
            </span>
            <span>Explore</span>
          </button>
          <button
            type="button"
            className={`nav-item nav-item--create${tab === 'create' ? ' is-active' : ''}`}
            onClick={() => switchTab('create')}
            aria-current={tab === 'create' ? 'page' : undefined}
          >
            <span className="nav-create-icon" aria-hidden="true">
              <Plus size={22} strokeWidth={2.6} />
            </span>
            <span>Create</span>
          </button>
          <button
            type="button"
            className={`nav-item${tab === 'videos' ? ' is-active' : ''}`}
            onClick={() => switchTab('videos')}
            aria-current={tab === 'videos' ? 'page' : undefined}
          >
            <span className="nav-icon" aria-hidden="true">
              <Clapperboard size={20} strokeWidth={1.9} />
              {makeCounts.making > 0 && <span className="nav-badge">{makeCounts.making}</span>}
            </span>
            <span>Videos</span>
          </button>
        </nav>
        )}
      </div>

      {activeJob &&
        (() => {
          const look = styleOf(activeJob.styleId);
          const info = buildSteps(activeJob);
          const stopped = Boolean(activeJob.stopped);
          const failed = Boolean(activeJob.error) && !stopped;
          return (
            <div className="sheet-layer job-sheet-layer" onClick={() => setActiveJobId(null)}>
              <section
                className="job-sheet"
                role="dialog"
                aria-modal="true"
                aria-label={`Progress: ${jobTitle(activeJob)}`}
                onClick={(event) => event.stopPropagation()}
              >
                <header className="job-sheet__head">
                  <h2>{jobTitle(activeJob)}</h2>
                  <p>
                    {look.title} · {formatDuration(activeJob.lengthSec)} · {normalizeAspect(activeJob.aspect)}
                  </p>
                </header>

                {/* Our own progress steps, in the sheet design: dot, line and status on the right. */}
                <div className="job-sheet__steps">
                  {info.rows.map((row) => (
                    <div key={row.key} className={`job-step job-step--${row.status}`}>
                      <span className="job-step__dot" aria-hidden="true" />
                      <span className="job-step__text">{row.text}</span>
                      <span className="job-step__right">
                        {row.status === 'done'
                          ? 'Done'
                          : row.status === 'active'
                            ? `${info.activePercent}%`
                            : row.status === 'error'
                              ? 'Stopped'
                              : ''}
                      </span>
                    </div>
                  ))}
                </div>

                {failed && (
                  <div className="gen-error job-sheet__error" role="alert">
                    <p>{activeJob.error}</p>
                    <div className="gen-error__actions">
                      <button type="button" className="pill-btn pill-btn--primary" onClick={() => retryJob(activeJob.id)}>
                        Try again
                      </button>
                      <button type="button" className="pill-btn pill-btn--ghost" onClick={() => dropJob(activeJob.id)}>
                        Remove
                      </button>
                    </div>
                  </div>
                )}

                {/* Only "Cancel generation" shows first; after a cancel, "Keep generation" appears. */}
                <footer className="job-sheet__foot">
                  {stopped ? (
                    <>
                      <button type="button" className="job-sheet__keep" onClick={() => retryJob(activeJob.id)}>
                        Keep generation
                      </button>
                      <p className="job-sheet__note">It keeps generating from where it stopped. We tell you when it is ready.</p>
                    </>
                  ) : (
                    !failed && (
                      <button type="button" className="job-sheet__cancel" onClick={() => cancelJob(activeJob.id)}>
                        Cancel generation
                      </button>
                    )
                  )}
                </footer>
              </section>
            </div>
          );
        })()}

      {previewStyle && (
        <div className="screen-layer screen-layer--preview">
          <section className="screen preview-screen" aria-label={`${previewStyle.title} style preview`}>
            {activePreviewUrl ? (
              <StyleMedia key={previewStyle.id} style={previewStyle} className="preview-screen__img" />
            ) : null}
            <div className="preview-screen__top">
              <button
                type="button"
                className="round-btn"
                onClick={() => setPreviewStyle(null)}
                aria-label="Close preview"
              >
                <X size={19} strokeWidth={2.4} aria-hidden="true" />
              </button>
              {previewStyle.channel && <span className="preview-screen__channel">{previewStyle.channel}</span>}
            </div>
            <div className="preview-screen__bottom">
              <h2>{previewStyle.title}</h2>
              <p className="preview-screen__tag">{previewStyle.tagline}</p>
              <div className="preview-screen__actions">
                <button
                  type="button"
                  className="preview-screen__recreate"
                  onClick={() => openComposer(previewStyle)}
                >
                  Recreate
                </button>
                <button
                  type="button"
                  className="round-btn round-btn--share"
                  onClick={() => shareStyle(previewStyle)}
                  aria-label="Share style"
                >
                  <Share2 size={18} strokeWidth={2.2} aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {result && (
        <PlayerScreen
          item={{
            id: result.id,
            title: result.title,
            prompt: result.prompt,
            duration: result.duration,
            aspect: normalizeAspect(result.aspect),
            videoUrl: result.videoUrl,
            ext: result.ext,
            styleTitle: result.style.title,
            cues: result.project?.plan.cues.map((cue) => cue.text) ?? [],
            ready: Boolean(result.project),
            cover: result.cover,
            createdAt: result.createdAt,
          }}
          job={editJobView}
          onClose={closeResult}
          onEdit={applyEdit}
          onNextEpisode={createNextEpisode}
          onDelete={() => deleteResult(result.id)}
          onStopJob={stopEditJob}
          onRetryJob={retryEditJob}
          onDiscardJob={discardEditJob}
        />
      )}

      {tab === 'create' && presetPickerOpen && (
        <div className="sheet-layer sheet-layer--picker">
          <section className="sheet" role="dialog" aria-modal="true" aria-label="Select from presets">
            <header className="sheet__head sheet__head--picker">
              <button
                type="button"
                className="round-btn"
                onClick={() => setPresetPickerOpen(false)}
                aria-label="Back to composer"
              >
                <ArrowLeft size={18} strokeWidth={2.4} aria-hidden="true" />
              </button>
              <h2>Select from presets</h2>
            </header>
            <div className="sheet__body sheet__body--picker">
              <div className="styles-grid">
                {STYLES.map((styleItem) => (
                  <PresetCard key={styleItem.id} style={styleItem} onOpen={pickPreset} pick />
                ))}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
