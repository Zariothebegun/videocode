import type { Plan } from './plan';
import type { Aspect } from './aspect';

export type JobClip = { samples: Float32Array; sampleRate: number; duration: number };
export type JobStep = { id: string; key?: string; text: string; status: 'active' | 'done' | 'error' };

// An uploaded reference file the AI can look at (small JPEG frames as data URLs).
export type JobUpload = { name: string; kind: 'image' | 'video'; frames: string[]; duration?: number };

// Text drawn on top of the video for a time range (the Text tool in the editor).
export type SavedOverlay = { id: string; start: number; end: number; text: string };

// Everything needed to edit a finished video later: plan, scene code, voice clips and text overlays.
export type SavedProject = {
  plan: Plan;
  acts: Record<number, string>;
  clips: Record<number, JobClip>;
  uploadNotes?: string;
  overlays?: SavedOverlay[];
  // Format of the video; videos saved before 16:9 existed have no aspect (they are 9:16).
  aspect?: Aspect;
};

// An edit job changes one time range of a finished video.
// scenes = how many scenes the edited range must have (more than now = add scenes inside the cut).
export type JobEdit = {
  basePrompt: string;
  start: number;
  end: number;
  instruction: string;
  sourceId: string;
  scenes?: number;
  keepCues?: boolean;
};

export type Job = {
  id: string;
  prompt: string;
  styleId: string;
  lengthSec: number;
  episodeIndex: number;
  episodeCount: number;
  plan: Plan | null;
  acts: Record<number, string>;
  clips: Record<number, JobClip>;
  steps: JobStep[];
  error: string | null;
  stopped?: boolean;
  createdAt: number;
  updatedAt: number;
  uploads?: JobUpload[];
  uploadNotes?: string;
  edit?: JobEdit;
  base?: SavedProject;
  overlays?: SavedOverlay[];
  // Narrator voice name; the app's default voice is used when it is empty.
  voice?: string;
  // Format of the video; jobs saved before 16:9 existed have no aspect (they are 9:16).
  aspect?: Aspect;
  // A real frame taken while rendering: the gallery card shows the video, not the style art.
  cover?: string;
};

export type SavedGeneration = {
  id: string;
  styleId: string;
  prompt: string;
  title: string;
  duration: number;
  mime: string;
  ext: string;
  createdAt: number;
  blob: Blob;
  // Small picture taken from the video, shown as its gallery cover.
  cover?: string;
  // Saved so the video can be edited again later; older videos have no project.
  project?: SavedProject;
  aspect?: Aspect;
};

export type ComposerState = {
  prompt: string;
  styleId: string | null;
  lengthSec: number;
  episodes: number;
  aspect?: Aspect;
  // Old saved values 'making' and 'generations' still load; they now open the Videos tab.
  tab: 'explore' | 'create' | 'videos' | 'making' | 'generations';
};

const DB_NAME = 'content-factory';
const DB_VERSION = 2;
const STORE_STATE = 'state';
const STORE_JOBS = 'jobs';
const STORE_GENERATIONS = 'generations';
const COMPOSER_KEY = 'cf-composer-v1';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('This browser has no local database.'));
        return;
      }
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_STATE)) db.createObjectStore(STORE_STATE);
        if (!db.objectStoreNames.contains(STORE_JOBS)) db.createObjectStore(STORE_JOBS, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(STORE_GENERATIONS)) db.createObjectStore(STORE_GENERATIONS, { keyPath: 'id' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Could not open the local database.'));
    });
    dbPromise.catch(() => {
      dbPromise = null;
    });
  }
  return dbPromise;
}

function idbGet<T>(store: string, key: IDBValidKey): Promise<T | undefined> {
  return openDb().then(
    (db) =>
      new Promise<T | undefined>((resolve, reject) => {
        const tx = db.transaction(store, 'readonly');
        const request = tx.objectStore(store).get(key);
        request.onsuccess = () => resolve(request.result as T | undefined);
        request.onerror = () => reject(request.error ?? new Error('Could not read the local database.'));
      }),
  );
}

function idbGetAll<T>(store: string): Promise<T[]> {
  return openDb().then(
    (db) =>
      new Promise<T[]>((resolve, reject) => {
        const tx = db.transaction(store, 'readonly');
        const request = tx.objectStore(store).getAll();
        request.onsuccess = () => resolve((request.result as T[]) ?? []);
        request.onerror = () => reject(request.error ?? new Error('Could not read the local database.'));
      }),
  );
}

function idbPut(store: string, value: unknown, key?: IDBValidKey): Promise<void> {
  return openDb().then(
    (db) =>
      new Promise<void>((resolve, reject) => {
        const tx = db.transaction(store, 'readwrite');
        if (key === undefined) tx.objectStore(store).put(value);
        else tx.objectStore(store).put(value, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Could not write the local database.'));
        tx.onabort = () => reject(tx.error ?? new Error('Could not write the local database.'));
      }),
  );
}

function idbDelete(store: string, key: IDBValidKey): Promise<void> {
  return openDb().then(
    (db) =>
      new Promise<void>((resolve, reject) => {
        const tx = db.transaction(store, 'readwrite');
        tx.objectStore(store).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Could not write the local database.'));
        tx.onabort = () => reject(tx.error ?? new Error('Could not write the local database.'));
      }),
  );
}

// Writes run one after another so an old snapshot never lands after a delete.
let writeChain: Promise<void> = Promise.resolve();

export function saveJob(job: Job): Promise<void> {
  const copy: Job = {
    ...job,
    // Active lines are rebuilt live; only finished steps are kept for a reload.
    steps: job.steps.filter((step) => step.status !== 'active'),
    acts: { ...job.acts },
    clips: { ...job.clips },
  };
  writeChain = writeChain
    .then(() => idbPut(STORE_JOBS, copy))
    .catch(() => undefined);
  return writeChain;
}

export async function deleteJob(id: string): Promise<void> {
  writeChain = writeChain
    .then(() => idbDelete(STORE_JOBS, id))
    .catch(() => undefined);
  return writeChain;
}

export async function listJobs(): Promise<Job[]> {
  try {
    await writeChain;
    const jobs = await idbGetAll<Job>(STORE_JOBS);
    const valid = jobs
      .filter((job) => job && typeof job.id === 'string' && typeof job.prompt === 'string' && Array.isArray(job.steps))
      .sort((a, b) => a.createdAt - b.createdAt);
    if (valid.length > 0) return valid;
    // One-time move of the old single saved job into the new job list.
    const legacy = await idbGet<any>(STORE_STATE, 'job');
    if (legacy && typeof legacy.prompt === 'string' && Array.isArray(legacy.steps)) {
      const episodes = Math.max(1, Number(legacy.episodes) || 1);
      const migrated: Job = {
        id: typeof legacy.id === 'string' ? legacy.id : `legacy-${Date.now()}`,
        prompt: legacy.prompt,
        styleId: typeof legacy.styleId === 'string' ? legacy.styleId : '',
        lengthSec: Math.max(1, Number(legacy.lengthSec) || 30) * episodes,
        episodeIndex: 0,
        episodeCount: 1,
        plan: legacy.plan ?? null,
        acts: legacy.acts ?? {},
        clips: legacy.clips ?? {},
        steps: legacy.steps,
        error: legacy.error ?? null,
        createdAt: Number(legacy.createdAt) || Date.now(),
        updatedAt: Number(legacy.updatedAt) || Date.now(),
      };
      await idbPut(STORE_JOBS, migrated);
      await idbDelete(STORE_STATE, 'job');
      return [migrated];
    }
    return valid;
  } catch {
    return [];
  }
}

export async function saveGeneration(generation: SavedGeneration): Promise<void> {
  await idbPut(STORE_GENERATIONS, generation);
}

export async function deleteGeneration(id: string): Promise<void> {
  writeChain = writeChain
    .then(() => idbDelete(STORE_GENERATIONS, id))
    .catch(() => undefined);
  return writeChain;
}

// Add a cover to a video saved before covers existed.
export async function updateGenerationCover(id: string, cover: string): Promise<void> {
  try {
    const item = await idbGet<SavedGeneration>(STORE_GENERATIONS, id);
    if (!item || item.cover) return;
    await idbPut(STORE_GENERATIONS, { ...item, cover });
  } catch {
    // The local database is full or blocked: the cover still shows for this visit.
  }
}

export async function listGenerations(): Promise<SavedGeneration[]> {
  try {
    const items = await idbGetAll<SavedGeneration>(STORE_GENERATIONS);
    return items.filter((item) => item && item.blob instanceof Blob).sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

export function loadComposer(): Partial<ComposerState> {
  try {
    const raw = window.localStorage.getItem(COMPOSER_KEY);
    if (!raw) return {};
    const data = JSON.parse(raw);
    return data && typeof data === 'object' ? (data as Partial<ComposerState>) : {};
  } catch {
    return {};
  }
}

export function saveComposer(state: ComposerState): void {
  try {
    window.localStorage.setItem(COMPOSER_KEY, JSON.stringify(state));
  } catch {
    // Local storage is full or blocked: the app still works for this visit.
  }
}
