import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import {
  Check,
  ChevronDown,
  LoaderCircle,
  SkipForward,
  SlidersHorizontal,
  Sparkle,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { isLandscape, normalizeAspect, type Aspect } from './generator/aspect';
import { makeNextEpisodeIdeas, type EpisodeIdea } from './generator/ideas';

// Live progress of an edit job running in the player.
export type EditJobView = {
  running: boolean;
  error: string | null;
  step: string;
  percent: number;
  index: number;
  total: number;
};

// The finished video, in full screen.
export type PlayerTarget = {
  id: string;
  title: string;
  prompt: string;
  duration: number;
  // Video format: vertical 9:16 or horizontal 16:9.
  aspect?: Aspect;
  videoUrl: string;
  ext: string;
  styleTitle: string;
  // Narration lines of the video: the next-episode ideas are written from them.
  cues: string[];
  // false when the video was made before editing existed: there is no saved project to change.
  ready: boolean;
  // Real frame from the video, shown in the "Make next episode" row.
  cover?: string;
  // When the video was made: shown next to the style name ("Gas Giant · 5 h ago").
  createdAt?: number;
};

// What "Create episode 2" sends: the chosen idea and what to keep from episode 1.
export type NextEpisodeOptions = {
  idea: string;
  keep: { style: boolean; voice: boolean; characters: boolean };
};

const KEEP_KEYS: (keyof NextEpisodeOptions['keep'])[] = ['style', 'voice', 'characters'];
const KEEP_LABELS: Record<keyof NextEpisodeOptions['keep'], string> = {
  style: 'Style',
  voice: 'Voice',
  characters: 'Characters',
};

function ageLabel(ts: number) {
  const diff = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} d ago`;
}

// "0:30" / "1:20": the clock under the progress bar.
function clock(seconds: number) {
  const value = Math.max(0, Math.floor(seconds));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
}

export default function PlayerScreen({
  item,
  job,
  onClose,
  onEdit,
  onNextEpisode,
  onDelete,
  onStopJob,
  onRetryJob,
  onDiscardJob,
}: {
  item: PlayerTarget;
  job: EditJobView | null;
  onClose: () => void;
  onEdit: (instruction: string) => void;
  onNextEpisode: (options: NextEpisodeOptions) => void;
  onDelete: () => void;
  onStopJob: () => void;
  onRetryJob: () => void;
  onDiscardJob: () => void;
}) {
  const aspect = normalizeAspect(item.aspect);
  const landscape = isLandscape(aspect);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  const seeking = useRef(false);
  const startedRef = useRef(false);
  const prevId = useRef(item?.id ?? '');
  const [mutedHint, setMutedHint] = useState(false);
  const [toast, setToast] = useState('');
  const [time, setTime] = useState(0);
  const [total, setTotal] = useState(item.duration);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // "Edit video" prompt panel.
  const [editOpen, setEditOpen] = useState(false);
  const [editText, setEditText] = useState('');
  const editInputRef = useRef<HTMLInputElement | null>(null);

  // "Episode 2" panel.
  const [nextOpen, setNextOpen] = useState(false);
  const [ideas, setIdeas] = useState<EpisodeIdea[]>([]);
  const [ideasState, setIdeasState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [ideasError, setIdeasError] = useState('');
  const [picked, setPicked] = useState(0);
  const [ownIdea, setOwnIdea] = useState('');
  const [keep, setKeep] = useState<NextEpisodeOptions['keep']>({ style: true, voice: true, characters: true });
  const ideasAbort = useRef<AbortController | null>(null);

  useEffect(() => {
    startedRef.current = false;
    setMutedHint(false);
    setTime(0);
    setTotal(item.duration);
    setConfirmDelete(false);
    setEditOpen(false);
    setEditText('');
  }, [item.videoUrl, item.duration]);

  useEffect(() => () => ideasAbort.current?.abort(), []);

  // The video starts with sound. If the browser blocks sound before a tap, it starts muted;
  // the first tap on the video turns the sound on.
  const startVideo = () => {
    const video = videoRef.current;
    if (!video || startedRef.current) return;
    startedRef.current = true;
    video.muted = false;
    video.play().catch(() => {
      video.muted = true;
      setMutedHint(true);
      video.play().catch(() => undefined);
    });
  };

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused || video.ended) {
      if (video.muted) {
        video.muted = false;
        setMutedHint(false);
      }
      video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  };

  // Scrub the video with the bar under the title.
  const seekFromX = (clientX: number) => {
    const el = progressRef.current;
    const video = videoRef.current;
    if (!el || !video) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width)));
    const length = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : item.duration;
    const at = ratio * length;
    video.currentTime = at;
    setTime(at);
  };

  const onProgressDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // The pointer is already gone: scrubbing still works below.
    }
    seeking.current = true;
    seekFromX(event.clientX);
  };

  const onProgressMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (seeking.current) seekFromX(event.clientX);
  };

  const onProgressUp = () => {
    seeking.current = false;
  };

  // A finished AI edit gives the screen a new video object: tell the user that the old one stays.
  useEffect(() => {
    if (!item || prevId.current === item.id) return;
    prevId.current = item.id;
    setConfirmDelete(false);
    setToast('New version saved. The old version stays.');
  }, [item]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // --- "Edit video" prompt panel: one prompt, the AI changes the video.
  const openEdit = () => {
    setEditOpen(true);
    setEditText('');
    window.setTimeout(() => editInputRef.current?.focus(), 80);
  };

  const closeEdit = () => {
    setEditOpen(false);
  };

  const cleanEdit = editText.replace(/\s+/g, ' ').trim();
  const canSendEdit = item.ready && cleanEdit.length > 0 && !job;

  const sendEdit = () => {
    if (!canSendEdit) return;
    onEdit(cleanEdit);
    setEditOpen(false);
    setEditText('');
  };

  useEffect(() => {
    if (!editOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setEditOpen(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [editOpen]);

  // --- "Next episode" panel
  const loadIdeas = () => {
    ideasAbort.current?.abort();
    const controller = new AbortController();
    ideasAbort.current = controller;
    setIdeasState('loading');
    setIdeasError('');
    makeNextEpisodeIdeas({
      prompt: item.prompt,
      title: item.title,
      cues: item.cues,
      styleTitle: item.styleTitle,
      signal: controller.signal,
    })
      .then((list) => {
        if (controller.signal.aborted) return;
        setIdeas(list);
        setPicked(0);
        setIdeasState('ready');
      })
      .catch((err) => {
        if (controller.signal.aborted || (err as Error)?.name === 'AbortError') return;
        setIdeasError((err as Error)?.message || 'Could not get ideas right now.');
        setIdeasState('error');
      });
  };

  const openNext = () => {
    setNextOpen(true);
    setOwnIdea('');
    if (ideasState !== 'ready' || ideas.length !== 3) loadIdeas();
  };

  const closeNext = () => {
    ideasAbort.current?.abort();
    setNextOpen(false);
  };

  useEffect(() => {
    if (!nextOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      ideasAbort.current?.abort();
      setNextOpen(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [nextOpen]);

  const own = ownIdea.replace(/\s+/g, ' ').trim();
  const chosen = own ? null : ideas[picked] ?? null;
  const canCreate = !job && (own.length > 0 || (ideasState === 'ready' && chosen !== null));

  const createEpisode = () => {
    if (!canCreate) return;
    const idea = own || [chosen?.title, chosen?.note].filter(Boolean).join(' — ');
    if (!idea) return;
    ideasAbort.current?.abort();
    setNextOpen(false);
    onNextEpisode({ idea, keep });
  };

  const length = Number.isFinite(total) && total > 0 ? total : item.duration;
  const percent = Math.min(100, Math.max(0, (time / Math.max(0.1, length)) * 100));
  const meta = `${item.styleTitle}${typeof item.createdAt === 'number' ? ` · ${ageLabel(item.createdAt)}` : ''}`;

  return (
    <div className="screen-layer screen-layer--player">
      <section
        className={`screen result-screen player-screen${landscape ? ' is-landscape' : ''}`}
        aria-label="Video player"
      >
        <div className="player-stage">
          <video
            key={item.videoUrl}
            ref={videoRef}
            className="player-video"
            src={item.videoUrl}
            poster={item.cover}
            playsInline
            loop
            preload="auto"
            onClick={togglePlay}
            onCanPlay={startVideo}
            onTimeUpdate={(event) => {
              if (!seeking.current) setTime(event.currentTarget.currentTime);
            }}
            onLoadedMetadata={(event) => {
              const d = event.currentTarget.duration;
              if (Number.isFinite(d) && d > 0) setTotal(d);
            }}
            onDurationChange={(event) => {
              const d = event.currentTarget.duration;
              if (Number.isFinite(d) && d > 0) setTotal(d);
            }}
            aria-label="Your video. Tap to play or pause."
          />
          <header className="player-top">
            <button type="button" className="player-glass player-back" onClick={onClose} aria-label="Back">
              <ChevronDown size={24} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </header>
          {mutedHint && (
            <span className="player-mutehint" role="status">
              Tap the video for sound
            </span>
          )}
          {toast && (
            <p className="player-toast" role="status">
              {toast}
            </p>
          )}
        </div>

        <div className="player-bottom">
          {/* The video fades to black under the info and the buttons. */}
          <span className="player-fade" aria-hidden="true" />

          {job && (
            <div className={`player-job${job.error ? ' is-error' : ''}`} role="status">
              <div className="player-job__row">
                {job.error ? (
                  <X size={14} strokeWidth={2.8} aria-hidden="true" />
                ) : (
                  <LoaderCircle className="spin" size={14} strokeWidth={2.8} aria-hidden="true" />
                )}
                <span>{job.error ? 'The edit failed' : job.running ? 'Making a new version…' : 'Waiting to start…'}</span>
                {!job.error && <b className="player-job__pct">{job.percent}%</b>}
              </div>
              {!job.error && (
                <div className="player-job__bar" aria-hidden="true">
                  <span style={{ width: `${job.percent}%` }} />
                </div>
              )}
              {job.error ? (
                <p className="player-job__msg">{job.error}</p>
              ) : (
                <p className="player-job__msg">
                  Step {job.index} of {job.total} · {job.step}
                </p>
              )}
              <div className="player-job__actions">
                {job.error ? (
                  <>
                    <button type="button" className="player-mini player-mini--lime" onClick={onRetryJob}>
                      Try again
                    </button>
                    <button type="button" className="player-mini" onClick={onDiscardJob}>
                      Remove
                    </button>
                  </>
                ) : job.running ? (
                  <button type="button" className="player-mini" onClick={onStopJob}>
                    Stop
                  </button>
                ) : null}
              </div>
            </div>
          )}

          <div className="player-info">
            <h2 className="player-title">{item.title}</h2>
            <p className="player-meta">{meta}</p>
          </div>

          <div
            className="player-progress"
            ref={progressRef}
            role="slider"
            tabIndex={0}
            aria-label="Video progress"
            aria-valuemin={0}
            aria-valuemax={Math.round(length)}
            aria-valuenow={Math.round(Math.min(time, length))}
            aria-valuetext={`${clock(time)} of ${clock(length)}`}
            onPointerDown={onProgressDown}
            onPointerMove={onProgressMove}
            onPointerUp={onProgressUp}
            onPointerCancel={onProgressUp}
            onLostPointerCapture={onProgressUp}
            onKeyDown={(event) => {
              const video = videoRef.current;
              if (!video) return;
              const step: Record<string, number | 'start' | 'end'> = {
                ArrowRight: 5,
                ArrowUp: 5,
                ArrowLeft: -5,
                ArrowDown: -5,
                Home: 'start',
                End: 'end',
              };
              if (!(event.key in step)) return;
              event.preventDefault();
              const value = step[event.key];
              const at = value === 'start' ? 0 : value === 'end' ? length : Math.min(length, Math.max(0, video.currentTime + value));
              video.currentTime = at;
              setTime(at);
            }}
          >
            <span className="player-progress__track" aria-hidden="true" />
            <span className="player-progress__fill" style={{ width: `${percent}%` }} />
          </div>
          <div className="player-times" aria-hidden="true">
            <span>{clock(time)}</span>
            <span>-{clock(Math.max(0, length - time))}</span>
          </div>

          {confirmDelete ? (
            <div className="player-confirm" role="alertdialog" aria-label="Delete this video?">
              <span>Delete this video?</span>
              <button type="button" className="player-confirm__del" onClick={onDelete}>
                Delete
              </button>
              <button type="button" className="player-confirm__keep" onClick={() => setConfirmDelete(false)}>
                Keep
              </button>
            </div>
          ) : (
            <div className="player-actions">
              <a
                className="player-round player-export"
                href={item.videoUrl}
                download={`content-factory-${item.id}.${item.ext}`}
                aria-label="Export video"
              >
                <Upload size={20} strokeWidth={2.3} aria-hidden="true" />
              </a>
              <div className="player-pill">
                <button
                  type="button"
                  className="player-pill__btn player-edit"
                  onClick={openEdit}
                  disabled={Boolean(job)}
                  aria-label="Edit: describe what to change"
                >
                  <SlidersHorizontal size={17} strokeWidth={2.2} aria-hidden="true" />
                  <span>Edit</span>
                </button>
                <span className="player-pill__sep" aria-hidden="true" />
                <button
                  type="button"
                  className="player-pill__btn player-next-ep"
                  onClick={openNext}
                  aria-label="Next episode. Episode 2 with the same style and voice."
                >
                  <SkipForward size={17} strokeWidth={2.3} aria-hidden="true" />
                  <span>Next episode</span>
                </button>
              </div>
              <button
                type="button"
                className="player-round player-trash"
                onClick={() => setConfirmDelete(true)}
                aria-label="Delete video"
              >
                <Trash2 size={19} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {editOpen && (
          <div
            className="nx-layer"
            onClick={(event) => {
              if (event.target === event.currentTarget) closeEdit();
            }}
          >
            <section className="nx-sheet" role="dialog" aria-modal="true" aria-label="Edit video">
              <span className="nx-grab" aria-hidden="true" />
              <header className="nx-head">
                <h2>Edit video</h2>
                <button type="button" className="nx-close" onClick={closeEdit} aria-label="Close">
                  <X size={22} strokeWidth={2.2} aria-hidden="true" />
                </button>
              </header>

              <div className="nx-own">
                <Sparkle size={18} strokeWidth={2} aria-hidden="true" />
                <label className="visually-hidden" htmlFor="player-edit-prompt">
                  Describe the change
                </label>
                <input
                  id="player-edit-prompt"
                  ref={editInputRef}
                  type="text"
                  value={editText}
                  onChange={(event) => setEditText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      sendEdit();
                    }
                  }}
                  placeholder="Describe the change..."
                  spellCheck="true"
                  autoComplete="off"
                  enterKeyHint="send"
                  disabled={!item.ready || Boolean(job)}
                />
              </div>

              {!item.ready && (
                <p className="nx-note">This video was made before editing was added. Make a new video to edit it.</p>
              )}
              <p className="nx-note">The AI makes a new version. The old one stays.</p>

              <button
                type="button"
                className="player-chrome nx-create"
                onClick={sendEdit}
                disabled={!canSendEdit}
              >
                Apply change
              </button>
            </section>
          </div>
        )}

        {nextOpen && (
          <div
            className="nx-layer"
            onClick={(event) => {
              if (event.target === event.currentTarget) closeNext();
            }}
          >
            <section className="nx-sheet" role="dialog" aria-modal="true" aria-label="Make next episode">
              <span className="nx-grab" aria-hidden="true" />
              <header className="nx-head">
                <h2>Episode 2</h2>
                <button type="button" className="nx-close" onClick={closeNext} aria-label="Close">
                  <X size={22} strokeWidth={2.2} aria-hidden="true" />
                </button>
              </header>

              {ideasState === 'loading' && (
                <div className="nx-ideas" aria-live="polite">
                  <p className="nx-status">Writing 3 ideas from this episode…</p>
                  {[0, 1, 2].map((key) => (
                    <span key={key} className="nx-idea nx-idea--skeleton" aria-hidden="true" />
                  ))}
                </div>
              )}

              {ideasState === 'error' && (
                <div className="nx-error" role="alert">
                  <p>{ideasError}</p>
                  <button type="button" className="nx-retry" onClick={loadIdeas}>
                    Try again
                  </button>
                </div>
              )}

              {ideasState === 'ready' && (
                <div className="nx-ideas" role="group" aria-label="Ideas for episode 2">
                  {ideas.map((idea, index) => {
                    const active = !own && picked === index;
                    return (
                      <button
                        key={`${index}-${idea.title}`}
                        type="button"
                        className={`nx-idea${active ? ' is-active' : ''}`}
                        onClick={() => {
                          setPicked(index);
                          setOwnIdea('');
                        }}
                        aria-pressed={active}
                      >
                        <span className="nx-idea__title">{idea.title}</span>
                        {idea.note && <span className="nx-idea__note">{idea.note}</span>}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="nx-own">
                <Sparkle size={18} strokeWidth={2} aria-hidden="true" />
                <label className="visually-hidden" htmlFor="nx-own-input">
                  Or write your own idea
                </label>
                <input
                  id="nx-own-input"
                  type="text"
                  value={ownIdea}
                  onChange={(event) => setOwnIdea(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      createEpisode();
                    }
                  }}
                  placeholder="Or write your own idea..."
                  spellCheck="true"
                  autoComplete="off"
                  enterKeyHint="done"
                />
              </div>

              <p className="nx-keeplabel">Keep from episode 1</p>
              <div className="nx-chips" role="group" aria-label="Keep from episode 1">
                {KEEP_KEYS.map((key) => {
                  const on = keep[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      className={`nx-chip${on ? ' is-on' : ''}`}
                      aria-pressed={on}
                      onClick={() => setKeep((value) => ({ ...value, [key]: !value[key] }))}
                    >
                      {on && <Check size={14} strokeWidth={3} aria-hidden="true" />}
                      <span>{KEEP_LABELS[key]}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                className="player-chrome nx-create"
                onClick={createEpisode}
                disabled={!canCreate}
              >
                Create episode 2
              </button>
            </section>
          </div>
        )}
      </section>
    </div>
  );
}
