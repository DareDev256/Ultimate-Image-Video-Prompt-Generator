'use client';

/**
 * The workspace. Results fill the middle, newest first. The prompt box sits
 * at the bottom with the engine, shape and look on it; the guided questions
 * are chips on the box that open in place; the scorer is a number on the box
 * that explains itself when pressed. Picking a result opens its details on
 * the right.
 */
import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type CSSProperties } from 'react';
import type { ModelType } from '@/context/WizardContext';
import { useFreeTier } from '@/hooks/useFreeTier';
import { modelHasFreeTier, readApiKey } from '@/lib/api-key-resolver';
import { MODEL_KIND, MODEL_NAMES, MODEL_PROVIDERS, MENU_IDS, isValidModel, liveId } from '@/lib/models';
import { checkPrompt, defaultModel, freeTierModel, getModel } from '@/lib/registry';
import { AXIS_LABELS, AXIS_PROMPTS, SHOT_AXES, TIER_BLURBS, TIER_LABELS, scoreShot, type ShotAxis } from '@/lib/shot-grammar';
import { tapQuestions, type TapQuestion } from '@/lib/tap-questions';
import type { StudioApp, StudioTile } from '@/lib/studio/apps';
import {
  DEFAULT_SHAPE,
  SHAPES,
  additions,
  applyAnswer,
  coerceShape,
  finalPrompt,
  isShape,
  liveAnswers,
  shapesFor,
} from '@/lib/studio/compose';
import { planBatch } from '@/lib/studio/factory';
import { requestMake, runPool } from '@/lib/studio/make';
import { dropMedia, loadMedia, saveMedia } from '@/lib/studio/media-store';
import { parsePrefill } from '@/lib/studio/prefill';
import { fillFraction, groupRuns, reduceResults, toStored, type NewResult, type StudioResult } from '@/lib/studio/results';
import { Pop } from './Pop';

export interface LookLite {
  id: string;
  name: string;
  image: string;
  phrase: string;
}

interface Draft {
  text: string;
  engine: ModelType;
  shape: string;
  lookId?: string;
  answers: Record<string, string>;
  credit?: { title: string; by?: string; byUrl?: string; image?: string; w?: number; h?: number };
}

const EMPTY: Draft = { text: '', engine: defaultModel('image').id as ModelType, shape: '1:1', answers: {} };
const DRAFT_KEY = 'uipg.studio.draft.v1';
const RESULTS_KEY = 'uipg.studio.results.v1';
export const INBOX_KEY = 'uipg.studio.inbox.v1';
/** What the Factory hands over: takes, some of them already made on its card. */
export type InboxItem = NewResult & { made?: boolean };
const ENGINES: readonly ModelType[] = MENU_IDS;

/** An id from old saved work, as the engine to use now. */
const current = (id: ModelType): ModelType => liveId(id) ?? EMPTY.engine;

/** Which chip raises which score axis, so the score can send you to the fix. */
const AXIS_CHIP: Record<ShotAxis, string | null> = {
  subject: 'subject.description',
  setting: 'environment.location',
  light: 'lighting.source',
  camera: 'camera.lens',
  grade: 'color.grade',
  mood: 'look',
};

function readJson<T>(store: Storage, key: string): T | null {
  try {
    const raw = store.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function newId(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function ratioOf(shape: string): number {
  const s = SHAPES.find((x) => x.id === shape) ?? SHAPES[0];
  return s.w / s.h;
}

function ShapeGlyph({ shape }: { shape: string }) {
  const r = ratioOf(shape);
  const w = r >= 1 ? 16 : Math.round(16 * r);
  const h = r >= 1 ? Math.round(16 / r) : 16;
  return <i className="st-shape-glyph" style={{ width: w, height: h }} aria-hidden="true" />;
}

/** The scorer matches word stems, so "shadow" and "shadows" both come back. Show each idea once. */
function plainWords(words: string[]): string[] {
  return words.filter((w) => !words.some((o) => o !== w && o.length > w.length && o.includes(w)));
}

/** The clock, read only from event handlers. */
const stamp = () => new Date().getTime();

const take = (n: number) => `Take ${String(n).padStart(2, '0')}`;

export function Workspace({ looks, starters }: { looks: LookLite[]; starters: StudioTile[] }) {
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [results, dispatch] = useReducer(reduceResults, [] as StudioResult[]);
  const [loaded, setLoaded] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [landed, setLanded] = useState<string | null>(null);
  const [zoom, setZoom] = useState(false);
  const feedRef = useRef<HTMLElement>(null);
  const [toast, setToast] = useState('');
  const [now, setNow] = useState(0);
  const [hasKey, setHasKey] = useState(false);
  const [own, setOwn] = useState('');
  const textRef = useRef<HTMLTextAreaElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { canUseFreeTier, remaining, limit, incrementUsage } = useFreeTier();

  const kind = MODEL_KIND[draft.engine];
  const questions = useMemo(() => tapQuestions(kind), [kind]);
  const look = looks.find((l) => l.id === draft.lookId);
  const sendable = { text: draft.text, engine: draft.engine, shape: draft.shape, lookPhrase: look?.phrase };
  const final = finalPrompt(sendable);
  const adds = additions(sendable);
  const engineEntry = getModel(draft.engine);
  const score = useMemo(() => scoreShot(final), [final]);
  const checks = useMemo(() => checkPrompt(engineEntry, final), [engineEntry, final]);
  const live = liveAnswers(draft.text, draft.answers);
  const free = modelHasFreeTier(draft.engine) && canUseFreeTier;
  const canMake = hasKey || free;
  const picked = results.find((r) => r.id === selected) ?? null;
  const making = results.some((r) => r.status === 'making');

  const applyApp = useCallback((app: StudioApp) => {
    setDraft({
      text: app.text,
      engine: app.engine,
      shape: app.shape,
      lookId: app.lookId,
      answers: app.answers ?? {},
      credit: { title: app.title, by: app.by, byUrl: app.byUrl, image: app.image, w: app.w, h: app.h },
    });
    textRef.current?.focus({ preventScroll: true });
  }, []);

  const loadApp = useCallback(
    async (id: string) => {
      setFetching(true);
      try {
        const res = await fetch(`/api/studio/apps/${id}`);
        if (res.ok) applyApp((await res.json()) as StudioApp);
      } catch {
        /* offline: the box stays as it was */
      }
      setFetching(false);
    },
    [applyApp],
  );

  // Restore the last session, take in anything the Factory sent, then apply a link's prefill.
  useEffect(() => {
    let d = readJson<Draft>(localStorage, DRAFT_KEY) ?? EMPTY;
    if (!isValidModel(d.engine)) d = EMPTY;
    else if (current(d.engine) !== d.engine) d = { ...d, engine: current(d.engine) };
    if (!isShape(d.shape)) d = { ...d, shape: DEFAULT_SHAPE[MODEL_KIND[d.engine]] };
    const stored = readJson<StudioResult[]>(localStorage, RESULTS_KEY) ?? [];
    dispatch({ type: 'load', items: stored.filter((r) => isValidModel(r.engine)) });
    for (const r of stored) {
      if (r.status === 'done' && !r.media) {
        loadMedia(r.id).then((media) => {
          if (media) dispatch({ type: 'restore', id: r.id, media });
        });
      }
    }
    const inbox = readJson<InboxItem[]>(sessionStorage, INBOX_KEY);
    if (inbox?.length) {
      sessionStorage.removeItem(INBOX_KEY);
      dispatch({ type: 'add', items: inbox.map(({ made, ...item }) => (void made, item)), now: Date.now() });
      // The box follows the set: its first version, on the set's engine and shape, ready to change.
      const first = inbox[0];
      if (isValidModel(first.engine)) {
        const engine = current(first.engine);
        d = {
          text: first.box?.text ?? first.prompt,
          engine,
          shape: coerceShape(engine, first.shape),
          answers: first.box?.answers ?? {},
          lookId: first.box?.lookId,
        };
      }
      // Pictures made on the Factory card were kept by id; they follow their prompts in.
      for (const item of inbox) {
        if (item.made) {
          loadMedia(item.id).then((media) => {
            if (media) dispatch({ type: 'adopt', id: item.id, media });
          });
        }
      }
    }
    const pre = parsePrefill(new URLSearchParams(window.location.search));
    if (pre.text || pre.engine || pre.shape) {
      const engine = current(pre.engine ?? d.engine);
      d = {
        text: pre.text ?? d.text,
        engine,
        shape: coerceShape(engine, pre.shape ?? d.shape),
        answers: pre.text ? {} : d.answers,
        lookId: pre.text ? undefined : d.lookId,
      };
    }
    setDraft(d);
    setLoaded(true);
    if (pre.app) loadApp(pre.app);
    // The prefill is applied once; a reload should not wipe what was typed since.
    if (window.location.search) window.history.replaceState(null, '', '/studio');
  }, [loadApp]);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      /* storage full or private mode */
    }
  }, [draft, loaded]);
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(RESULTS_KEY, JSON.stringify(toStored(results)));
    } catch {
      /* storage full or private mode */
    }
  }, [results, loaded]);

  useEffect(() => setHasKey(!!readApiKey(draft.engine)), [draft.engine]);

  // One clock for every pending tile.
  useEffect(() => {
    if (!making) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 400);
    return () => clearInterval(t);
  }, [making]);

  useEffect(() => {
    if (!picked) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('.st-pop')) return;
      if (zoom) {
        setZoom(false);
        document.querySelector<HTMLElement>('.st-stage-open')?.focus();
      } else {
        setSelected(null);
        textRef.current?.focus({ preventScroll: true });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [picked, zoom]);

  // Under the stage: the picked take's own set, in the order it was written, or every take.
  const inSet = picked?.set ? results.filter((r) => r.set?.id === picked.set?.id).sort((a, b) => a.n - b.n) : null;
  const strip = inSet ?? results;

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const el = document.activeElement;
      if (el && /^(TEXTAREA|INPUT|SELECT)$/.test(el.tagName)) return;
      if (document.querySelector('.st-pop')) return;
      const i = strip.findIndex((r) => r.id === selected);
      const next = strip[i + (e.key === 'ArrowRight' ? 1 : -1)];
      if (next) {
        e.preventDefault();
        setSelected(next.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  /** The same prompt again, as a new take. */
  const again = (r: StudioResult) => {
    const id = newId();
    const { n: _n, status: _s, at: _a, media: _m, error: _e, startedAt: _t, set: _set, ...rest } = r;
    void [_n, _s, _a, _m, _e, _t, _set];
    const item: NewResult = { ...rest, id };
    dispatch({ type: 'add', items: [item], now: stamp() });
    pick(id);
    runMake(item);
  };
  const able = (r: StudioResult) => !!readApiKey(r.engine) || (modelHasFreeTier(r.engine) && canUseFreeTier);
  const makeFor = (r: StudioResult) =>
    r.status === 'making' || !able(r) ? undefined : r.status === 'done' ? () => again(r) : () => runMake(r);

  const pick = (id: string | null) => {
    setZoom(false);
    setSelected(id);
    if (id) feedRef.current?.scrollTo({ top: 0 });
  };

  const say = (message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2400);
  };

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  };

  const runMake = useCallback(
    async (r: Pick<StudioResult, 'id' | 'prompt' | 'engine' | 'shape' | 'kind'>) => {
      dispatch({ type: 'start', id: r.id, now: Date.now() });
      const out = await requestMake(r, canUseFreeTier);
      setToast('');
      if (!out.ok) {
        dispatch({ type: 'fail', id: r.id, error: out.error });
        return;
      }
      if (out.usedFree) incrementUsage();
      if (out.media.startsWith('data:')) saveMedia(r.id, out.media);
      dispatch({ type: 'finish', id: r.id, media: out.media });
      setLanded(r.id);
    },
    [canUseFreeTier, incrementUsage],
  );

  /** Make every unmade take of a set, two at a time, within what the free tier has left. */
  const makeSet = (items: StudioResult[]) => {
    const todo = items.filter((r) => r.status === 'slate' || r.status === 'failed');
    if (todo.length === 0) return;
    const engine = todo[0].engine;
    const plan = planBatch(todo, { hasKey: !!readApiKey(engine), freeTier: modelHasFreeTier(engine), remaining });
    if (plan.run.length === 0) {
      say(modelHasFreeTier(engine) ? 'Free pictures are used up for today' : `${MODEL_NAMES[engine]} needs your key`);
      return;
    }
    say(
      plan.held.length
        ? `Making ${plan.run.length}. ${plan.held.length} wait: that is today's free pictures.`
        : `Making ${plan.run.length}`,
    );
    runPool(plan.run, 2, runMake);
  };

  /** Save the prompt as a take (so work piles up), copy it, and make it if asked. */
  const commit = async (make: boolean) => {
    if (!final) {
      textRef.current?.focus();
      return;
    }
    // The same prompt copied twice is one take, not two.
    const twin = results.find((r) => r.prompt === final && r.engine === draft.engine && r.shape === draft.shape);
    if (!make && twin) {
      say((await copyText(final)) ? `Copied. Already saved as ${take(twin.n).toLowerCase()}.` : `Already saved as ${take(twin.n).toLowerCase()}.`);
      return;
    }
    const id = newId();
    const item: NewResult = {
      id,
      prompt: final,
      engine: draft.engine,
      shape: draft.shape,
      kind,
      score: score.total,
      look: look?.name,
      title: draft.credit?.title,
      by: draft.credit?.by && draft.credit.byUrl ? { name: draft.credit.by, url: draft.credit.byUrl } : undefined,
      box: { text: draft.text, answers: draft.answers, lookId: draft.lookId },
    };
    const n = results.reduce((max, r) => Math.max(max, r.n), 0) + 1;
    dispatch({ type: 'add', items: [item], now: stamp() });
    if (make) {
      say(`${take(n)} is being made`);
      pick(id);
      runMake(item);
    } else {
      say((await copyText(final)) ? `Copied. Saved as ${take(n).toLowerCase()}.` : `Saved as ${take(n).toLowerCase()}.`);
    }
  };

  const setAnswer = (key: string, value: string) => {
    setDraft((d) => {
      const answers = { ...d.answers };
      const text = applyAnswer(d.text, key, liveAnswers(d.text, d.answers)[key], value);
      if (value.trim()) answers[key] = value.trim();
      else delete answers[key];
      return { ...d, text, answers };
    });
  };

  const setEngine = (engine: ModelType) => {
    setDraft((d) => ({ ...d, engine, shape: coerceShape(engine, d.shape) }));
    setOpen(null);
  };

  const reuse = (r: StudioResult) => {
    const engine = current(r.engine);
    setDraft({
      text: r.box?.text ?? r.prompt,
      engine,
      shape: coerceShape(engine, r.shape),
      answers: r.box?.answers ?? {},
      lookId: r.box?.lookId,
    });
    textRef.current?.focus();
    say(`${take(r.n)} is back in the box`);
  };

  const remove = (r: StudioResult) => {
    dispatch({ type: 'remove', id: r.id });
    dropMedia(r.id);
    setSelected(null);
  };

  const toggle = (name: string) => (next: boolean) => {
    setOwn('');
    setOpen(next ? name : null);
  };

  // The score is on the box twice in markup (beside the prompt on phones, in the settings row on desktop); CSS shows one.
  const scorePop = (openKey: string, className: string) => (
            <Pop
              label="Shot score"
              title={final ? `Shot score ${score.total} of 30 · ${TIER_LABELS[score.tier].toLowerCase()}` : 'Shot score'}
              wide
              open={open === openKey}
              onOpenChange={toggle(openKey)}
              className={className}
              triggerClass={`st-score${score.total < 9 ? ' is-low' : ''}`}
              triggerLabel={final ? `Shot score ${score.total} of 30. Press for the breakdown.` : 'Shot score. Write a prompt first.'}
              trigger={
                <>
                  {final ? score.total : '–'}
                  <small>/30</small>
                </>
              }
            >
              {final ? (
                <>
                  <p className="st-pop-teach">{TIER_BLURBS[score.tier]}</p>
                  <ul className="st-axes">
                    {SHOT_AXES.map((axis) => {
                      const a = score.axes[axis];
                      const chip = AXIS_CHIP[axis];
                      return (
                        <li key={axis} className="st-axis">
                          <span className="st-axis-name">{AXIS_LABELS[axis]}</span>
                          <span className="st-pips" role="img" aria-label={`${a.score} of 5`}>
                            {[1, 2, 3, 4, 5].map((i) => (
                              <i key={i} className={i <= a.score ? 'on' : undefined} />
                            ))}
                          </span>
                          <span className="st-axis-note">
                            {a.score >= 4 ? (
                              plainWords(a.matched).slice(0, 3).join(', ')
                            ) : (
                              <>
                                {a.matched.length > 0
                                  ? `Found: ${plainWords(a.matched).slice(0, 2).join(', ')}. One more detail lifts it. `
                                  : `${AXIS_PROMPTS[axis].split('. ')[0].replace(/\.+$/, '')}. `}
                                {chip && (
                                  <button type="button" onClick={() => toggle(chip)(true)}>
                                    {chip === 'look' ? 'Pick a look' : `Add ${AXIS_LABELS[axis].toLowerCase()}`}
                                  </button>
                                )}
                              </>
                            )}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  {score.modifiers.length > 0 && (
                    <ul className="st-mods">
                      {score.modifiers.map((m) => (
                        <li key={m.label}>
                          <span className="st-num">{m.delta > 0 ? `+${m.delta}` : m.delta}</span> {m.label}: {m.reason}
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ) : (
                <p className="st-pop-teach">Six things make a shot: subject, setting, light, camera, grade and mood. Write a prompt and each gets up to 5 points.</p>
              )}
              <div className="st-axis-note">
                <p className="st-fine"><b>{engineEntry.label}:</b> {engineEntry.rules.tip}</p>
                {checks.length > 0 && (
                  <ul className="st-mods">
                    {checks.map((c) => (
                      <li key={c.text}>{c.text}</li>
                    ))}
                  </ul>
                )}
              </div>
              <p className="st-fine">Scored on the words, on this device, against 1,070 prompts from the library. Nothing is sent.</p>
            </Pop>
  );

  const tierLine = hasKey
    ? 'Using your key'
    : modelHasFreeTier(draft.engine)
      ? `${remaining} of ${limit} free pictures left today`
      : engineEntry.access.via === 'none'
        ? 'This engine writes the prompt. Make it on the maker\'s site.'
        : 'This engine needs your key';

  return (
    <div className="st-work">
      <header className="st-bar">
        <h1>Create</h1>
        <span className="st-bar-credit">
          {draft.credit ? (
            <>
              {draft.credit.title}
              {draft.credit.by && draft.credit.byUrl && (
                <>
                  {' · prompt by '}
                  <a href={draft.credit.byUrl} target="_blank" rel="noopener noreferrer">
                    {draft.credit.by}
                  </a>
                </>
              )}
            </>
          ) : (
            loaded && results.length > 0 && `${results.length} ${results.length === 1 ? 'take' : 'takes'}`
          )}
        </span>
        <span className="st-bar-right">
          <span className="st-only-desk">{loaded ? tierLine : ''}</span>
          <Link href="/settings">Keys</Link>
        </span>
      </header>

      <main className={`st-feed${picked ? ' has-stage' : ''}${inSet ? ' has-set' : ''}`} aria-label="Results" ref={feedRef}>
        <div className="st-col">
        {picked && (
          <section className="st-stage" aria-label={`${take(picked.n)} on the stage`}>
            <div className="st-stage-view" style={{ '--r': ratioOf(picked.shape).toFixed(3) } as CSSProperties}>
              <StageFrame r={picked} now={now} landed={picked.id === landed} onZoom={() => setZoom(true)} />
            </div>
            <Detail
              r={picked}
              reference={draft.credit?.image && draft.credit.w && draft.credit.h ? { src: draft.credit.image, w: draft.credit.w, h: draft.credit.h, title: draft.credit.title } : undefined}
              onClose={() => {
                pick(null);
                textRef.current?.focus({ preventScroll: true });
              }}
              onCopy={async () => say((await copyText(picked.prompt)) ? 'Copied' : 'Could not copy')}
              onReuse={() => reuse(picked)}
              onMake={() => runMake(picked)}
              onRemove={() => remove(picked)}
              canMake={!!readApiKey(picked.engine) || (modelHasFreeTier(picked.engine) && canUseFreeTier)}
            />
          </section>
        )}
        {loaded && !picked && final && (results.length === 0 || draft.credit?.image) && (
          <section className="st-stage st-ready" aria-label="In the box">
            {draft.credit?.image && draft.credit.w && draft.credit.h && (
              <div className="st-stage-view" style={{ '--r': (draft.credit.w / draft.credit.h).toFixed(3) } as CSSProperties}>
                <div className="st-stage-frame">
                  <Image
                    className="st-res-media"
                    src={draft.credit.image}
                    alt=""
                    width={draft.credit.w}
                    height={draft.credit.h}
                    sizes="(max-width: 767px) 92vw, 640px"
                    priority
                  />
                  <span className="st-res-tag">Reference</span>
                </div>
              </div>
            )}
            <div className="st-ready-side">
              <p className="st-label">{draft.credit?.image ? 'Reference' : 'In the box'}</p>
              <h2>{draft.credit?.title ?? 'Your shot'} is in the box.</h2>
              {draft.credit?.by && draft.credit.byUrl && (
                <p className="st-ready-by">
                  Prompt by{' '}
                  <a href={draft.credit.byUrl} target="_blank" rel="noopener noreferrer">
                    {draft.credit.by}
                  </a>
                </p>
              )}
              <p>
                {canMake ? 'Make yours' : 'Copy the prompt'}, or change it first:{' '}
                {Object.keys(live).length > 0 ? 'the chips swap one part at a time' : 'edit the words, or add a part with a chip'}.
                It scores {score.total} of 30{score.total < 12 ? ': press the score on the box to see what is missing' : ''}.
              </p>
              <div className="st-detail-actions">
                <button type="button" className="st-btn st-btn-go" onClick={() => commit(canMake)}>
                  {canMake ? 'Make yours' : 'Copy the prompt'}
                </button>
                {canMake && (
                  <button type="button" className="st-btn" onClick={() => commit(false)}>
                    Copy the prompt
                  </button>
                )}
              </div>
            </div>
          </section>
        )}
        {loaded && results.length === 0 && !final && !fetching && (
          <div className="st-empty">
            <h2>Write a shot in the box, or start from a finished one.</h2>
            <p>
              Each prompt you copy or make lands here as a take, newest first. Nothing leaves this browser until you
              press Make.
            </p>
            <p className="st-label">Starters</p>
            <div className="st-wall is-small">
              {starters.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="st-tile"
                  style={{ '--r': (t.w / t.h).toFixed(3) } as CSSProperties}
                  onClick={() => loadApp(t.id)}
                  aria-label={`Start from ${t.title}`}
                >
                  <Image src={t.image} alt="" width={t.w} height={t.h} sizes="(max-width: 767px) 40vw, 220px" />
                  <span className="st-tile-cap">
                    <span className="st-tile-name">{t.title}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
        {loaded && picked && strip.length > 1 && (
          <section className={`st-under${inSet ? ' is-set' : ''}`} aria-label={inSet ? `Set: ${picked.set?.name}` : 'All takes'}>
            <header className="st-run-head">
              <h2>{inSet ? picked.set?.name : 'All takes'}</h2>
              {inSet && (
                <>
                  <span className="st-num">
                    {inSet.filter((r) => r.status === 'done').length} of {inSet.length} made
                  </span>
                  {inSet.some((r) => r.status === 'slate' || r.status === 'failed') && able(picked) && (
                    <button
                      type="button"
                      className="st-btn st-btn-sm st-btn-go"
                      onClick={() => makeSet(inSet)}
                      disabled={inSet.some((r) => r.status === 'making')}
                    >
                      {inSet.some((r) => r.status === 'making') ? 'Making' : 'Make the rest'}
                    </button>
                  )}
                  <button type="button" className="st-btn st-btn-sm" onClick={() => pick(null)}>
                    All takes
                  </button>
                </>
              )}
              <span className="st-keys st-only-desk" aria-hidden="true">← → to step</span>
            </header>
            <div className="st-wall is-strip">
              {strip.map((r) => (
                <div key={r.id} className="st-strip-item" style={{ '--r': ratioOf(r.shape).toFixed(3) } as CSSProperties}>
                  <ResultTile
                    r={r}
                    now={now}
                    selected={r.id === selected}
                    landed={false}
                    bare={!!inSet}
                    plain
                    onSelect={() => pick(r.id)}
                    onReuse={() => reuse(r)}
                    onCopy={async () => say((await copyText(r.prompt)) ? 'Copied' : 'Could not copy')}
                    onMake={makeFor(r)}
                  />
                  {inSet && <span className="st-strip-cap">{r.title}</span>}
                </div>
              ))}
            </div>
          </section>
        )}
        {loaded &&
          !picked &&
          groupRuns(results).map((run) => {
            const tiles = (
              <div className="st-wall">
                {run.items.map((r) => (
                  <ResultTile
                    key={r.id}
                    r={r}
                    now={now}
                    selected={r.id === selected}
                    landed={r.id === landed && r.id !== selected}
                    onSelect={() => pick(r.id === selected ? null : r.id)}
                    onReuse={() => reuse(r)}
                    onCopy={async () => say((await copyText(r.prompt)) ? 'Copied' : 'Could not copy')}
                    onMake={makeFor(r)}
                  />
                ))}
              </div>
            );
            if (!run.set) return <div key={run.items[0].id} className="st-run">{tiles}</div>;
            const done = run.items.filter((r) => r.status === 'done').length;
            const busy = run.items.some((r) => r.status === 'making');
            const left = run.items.length - done;
            const engine = run.items[0].engine;
            const able = !!readApiKey(engine) || (modelHasFreeTier(engine) && canUseFreeTier);
            return (
              <section key={run.set.id + run.items[0].id} className="st-run is-set" aria-label={`Set: ${run.set.name}`}>
                <header className="st-run-head">
                  <h2>{run.set.name}</h2>
                  <span className="st-num">
                    {done} of {run.items.length} made
                  </span>
                  {left > 0 &&
                    (able ? (
                      <button type="button" className="st-btn st-btn-sm st-btn-go" onClick={() => makeSet(run.items)} disabled={busy}>
                        {busy ? 'Making' : done > 0 ? `Make the other ${left}` : `Make all ${left}`}
                      </button>
                    ) : (
                      <Link href="/settings" className="st-btn st-btn-sm">
                        Add key to make
                      </Link>
                    ))}
                </header>
                {tiles}
              </section>
            );
          })}
        </div>
      </main>

      {zoom && picked?.status === 'done' && picked.media && picked.kind === 'image' && (
        <div className="st-zoom" role="dialog" aria-modal="true" aria-label={`${take(picked.n)} full size`} onClick={() => setZoom(false)}>
          {/* eslint-disable-next-line @next/next/no-img-element -- data URL result */}
          <img src={picked.media} alt={picked.prompt.slice(0, 120)} />
          <p className="st-zoom-cap">
            {take(picked.n)}
            {picked.title ? ` · ${picked.title}` : ''}
            {strip.length > 1 && <span> · ← → to step</span>}
          </p>
          <button type="button" className="st-btn st-zoom-close" autoFocus onClick={() => setZoom(false)}>
            Close
          </button>
        </div>
      )}

      <div className="st-dock">
        <div className="st-box">
          {toast && (
            <span className="st-toast" role="status">
              {toast}
            </span>
          )}

          <div className="st-chips" role="group" aria-label="Guided questions">
            {questions.map((q) => (
              <ChipPop
                key={q.key}
                q={q}
                value={live[q.key]}
                open={open === q.key}
                onOpenChange={toggle(q.key)}
                own={own}
                setOwn={setOwn}
                onPick={(v) => {
                  setAnswer(q.key, v);
                  setOpen(null);
                  textRef.current?.focus({ preventScroll: true });
                }}
              />
            ))}
          </div>

          <div className="st-box-text">
            <textarea
              ref={textRef}
              className="st-text"
              value={draft.text}
              onChange={(e) => setDraft((d) => ({ ...d, text: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  commit(canMake);
                }
              }}
              placeholder="Describe the shot, or tap the chips above"
              aria-label="Prompt"
              maxLength={6000}
            />
            <span className="st-box-side">
              {scorePop('score-phone', '')}
              <button type="button" className="st-btn st-btn-go" onClick={() => commit(canMake)} disabled={!final}>
                {canMake ? 'Make' : 'Copy'}
              </button>
            </span>
          </div>

          <p className="st-engine-note" title={[engineEntry.rules.tip, ...checks.map((c) => c.text)].join(' ')}>
            <b>{engineEntry.label}</b>
            <span className={checks[0]?.level === 'warn' ? 'is-warn' : undefined}>{checks[0]?.text ?? engineEntry.rules.tip}</span>
          </p>

          <div className="st-box-row">
            <Pop
              label="Engine"
              open={open === 'engine'}
              onOpenChange={toggle('engine')}
              triggerClass="st-pill"
              triggerLabel={`Engine: ${MODEL_NAMES[draft.engine]}`}
              trigger={
                <>
                  <span>{MODEL_NAMES[draft.engine]}</span>
                  <i className="st-caret" aria-hidden="true">▾</i>
                </>
              }
            >
              <p className="st-pop-teach">
                Every engine writes and scores prompts in the shape its maker documents. Making one here needs a key, except {freeTierModel()?.label}, which
                is free to try. Engines marked Prompt only are made on the maker&apos;s own site. <Link href="/settings">Add keys</Link>
              </p>
              {(['image', 'video'] as const).map((group) => (
                <div key={group}>
                  <p className="st-group-label">{group === 'image' ? 'Image' : 'Video'}</p>
                  <ul className="st-opts">
                    {ENGINES.filter((e) => MODEL_KIND[e] === group).map((e) => (
                      <li key={e}>
                        <button type="button" className="st-opt" aria-pressed={e === draft.engine} onClick={() => setEngine(e)}>
                          <span>
                            {MODEL_NAMES[e]}
                            <small>{MODEL_PROVIDERS[e]}</small>
                          </span>
                          <EngineTag engine={e} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </Pop>

            <Pop
              label="Shape"
              open={open === 'shape'}
              onOpenChange={toggle('shape')}
              triggerClass="st-pill"
              triggerLabel={`Shape: ${draft.shape}`}
              trigger={
                <>
                  <ShapeGlyph shape={draft.shape} />
                  <span className="st-num">{draft.shape}</span>
                </>
              }
            >
              <ul className="st-opts">
                {shapesFor(draft.engine).map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      className="st-opt"
                      aria-pressed={s.id === draft.shape}
                      onClick={() => {
                        setDraft((d) => ({ ...d, shape: s.id }));
                        setOpen(null);
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <span style={{ width: 18, display: 'grid', placeItems: 'center' }}>
                          <ShapeGlyph shape={s.id} />
                        </span>
                        {s.label}
                      </span>
                      <span className="st-opt-tag">{s.id}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {kind === 'video' && <p className="st-fine">{MODEL_NAMES[draft.engine]} makes these shapes only.</p>}
            </Pop>

            <Pop
              label="Look"
              wide
              open={open === 'look'}
              onOpenChange={toggle('look')}
              triggerClass="st-pill is-look"
              triggerLabel={`Look: ${look?.name ?? 'none'}`}
              trigger={
                <>
                  {look ? (
                    <Image className="st-pill-thumb" src={look.image} alt="" width={40} height={40} />
                  ) : (
                    <i className="st-chip-plus" aria-hidden="true">+</i>
                  )}
                  <span className={look ? 'st-only-desk' : undefined}>{look?.name ?? 'Look'}</span>
                </>
              }
            >
              <p className="st-pop-teach">A look adds its light quality, grain and reference to the end of your prompt.</p>
              <div className="st-looks">
                <button
                  type="button"
                  className="st-look st-look-none"
                  aria-pressed={!look}
                  onClick={() => {
                    setDraft((d) => ({ ...d, lookId: undefined }));
                    setOpen(null);
                  }}
                >
                  No look
                </button>
                {looks.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    className="st-look"
                    aria-pressed={l.id === draft.lookId}
                    onClick={() => {
                      setDraft((d) => ({ ...d, lookId: l.id }));
                      setOpen(null);
                    }}
                  >
                    <Image src={l.image} alt="" width={120} height={120} sizes="120px" />
                    <span>{l.name}</span>
                  </button>
                ))}
              </div>
            </Pop>

            <span className="st-adds st-grow" aria-live="polite">
              {final && adds.length > 0 && (
                <>
                  Adds: <b>{adds.join(' · ')}</b>
                </>
              )}
            </span>

            {scorePop('score', 'st-only-desk')}

            {/* Phones show one main action beside the prompt (Make, or Copy when this engine cannot make here). */}
            <button
              type="button"
              className={`st-btn${canMake ? '' : ' st-only-desk'}`}
              onClick={() => commit(false)}
              disabled={!final}
            >
              Copy
            </button>
            {canMake ? (
              <button type="button" className="st-btn st-btn-go st-only-desk" onClick={() => commit(true)} disabled={!final} title="Ctrl or Cmd + Enter">
                Make
              </button>
            ) : engineEntry.access.via === 'none' ? null : (
              <Link href="/settings" className="st-btn" title={`${MODEL_NAMES[draft.engine]} needs your own key to make here`}>
                Add key<span className="st-only-desk">&nbsp;to make</span>
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function EngineTag({ engine }: { engine: ModelType }) {
  // Read on render: the list only exists while the popover is open, in the browser.
  const key = !!readApiKey(engine);
  if (key) return <span className="st-opt-tag">Key saved</span>;
  if (modelHasFreeTier(engine)) return <span className="st-opt-tag is-free">Free to try</span>;
  if (getModel(engine).access.via === 'none') return <span className="st-opt-tag">Prompt only</span>;
  return <span className="st-opt-tag">Needs key</span>;
}

function ChipPop({
  q,
  value,
  open,
  onOpenChange,
  onPick,
  own,
  setOwn,
}: {
  q: TapQuestion;
  value?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (value: string) => void;
  own: string;
  setOwn: (v: string) => void;
}) {
  return (
    <Pop
      label={q.eyebrow}
      title={q.ask}
      open={open}
      onOpenChange={onOpenChange}
      triggerClass={`st-chip${value ? ' is-set' : ''}`}
      triggerLabel={value ? `${q.eyebrow}: ${value}. Change.` : `Add ${q.eyebrow.toLowerCase()}`}
      trigger={
        value ? (
          <>
            <b>{q.eyebrow}</b>
            <span className="st-chip-val">{value}</span>
          </>
        ) : (
          <>
            <i className="st-chip-plus" aria-hidden="true">+</i>
            {q.eyebrow}
          </>
        )
      }
    >
      <p className="st-pop-teach">{q.teach}</p>
      <ul className="st-opts">
        {q.options.map((o) => (
          <li key={o}>
            <button type="button" className="st-opt" aria-pressed={o === value} onClick={() => onPick(o)}>
              {o}
            </button>
          </li>
        ))}
      </ul>
      <form
        className="st-pop-own"
        onSubmit={(e) => {
          e.preventDefault();
          if (own.trim()) onPick(own.trim());
        }}
      >
        <input
          className="st-input"
          value={own}
          onChange={(e) => setOwn(e.target.value)}
          placeholder="Or type your own"
          aria-label={`Your own ${q.eyebrow.toLowerCase()}`}
          maxLength={200}
        />
        <button type="submit" className="st-btn st-btn-sm" disabled={!own.trim()}>
          Add
        </button>
      </form>
      <div className="st-pop-foot">
        <button
          type="button"
          className="st-btn st-btn-sm"
          onClick={() => onPick(q.options[Math.floor(Math.random() * q.options.length)])}
        >
          Surprise me
        </button>
        {value && (
          <button type="button" className="st-btn st-btn-sm" onClick={() => onPick('')}>
            Clear
          </button>
        )}
      </div>
    </Pop>
  );
}

function ResultTile({
  r,
  now,
  selected,
  landed,
  onSelect,
  onReuse,
  onCopy,
  onMake,
  bare,
  plain,
}: {
  r: StudioResult;
  now: number;
  selected: boolean;
  landed: boolean;
  /** In a set row the label sits under the picture, not on it. */
  bare?: boolean;
  /** In the all-takes row every tile is named by its take number. */
  plain?: boolean;
  onSelect: () => void;
  onReuse: () => void;
  onCopy: () => void;
  onMake?: () => void;
}) {
  const elapsed = r.status === 'making' && r.startedAt && now ? Math.max(0, now - r.startedAt) : 0;
  const shown = r.status === 'done' && r.media;
  return (
    <div className="st-res-wrap" style={{ '--r': ratioOf(r.shape).toFixed(3) } as CSSProperties}>
    <button
      type="button"
      className={`st-res${landed ? ' is-landed' : ''}${r.status === 'making' ? ' is-making' : ''}`}
      aria-pressed={selected}
      aria-label={`${take(r.n)}, ${MODEL_NAMES[r.engine]}, ${
        r.status === 'making' ? 'being made' : r.status === 'failed' ? 'failed' : shown ? r.kind : 'prompt'
      }. ${r.prompt.slice(0, 80)}`}
      onClick={onSelect}
    >
      {shown ? (
        <>
          {r.kind === 'video' ? (
            <video className="st-res-media" src={r.media} muted loop playsInline preload="metadata" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- a data URL from the generate route; nothing for the optimizer to do
            <img className="st-res-media" src={r.media} alt="" />
          )}
          {!bare && <span className="st-res-tag">{r.set && r.title && !plain ? r.title : take(r.n)}</span>}
        </>
      ) : (
        <span className="st-slate">
          <span className="st-slate-top">
            <span>{take(r.n).toUpperCase()}</span>
            {r.status === 'making' ? (
              <span className="st-res-status" role="status">
                Making · {Math.round(elapsed / 1000)}s
              </span>
            ) : (
              <span>{r.score}/30</span>
            )}
          </span>
          {r.title && <span className="st-slate-title">{r.title}</span>}
          <span className={`st-slate-text${r.title ? ' is-sub' : ''}`}>{r.prompt}</span>
          {r.status === 'failed' && <span className="st-res-err">{r.error}</span>}
          <span className="st-slate-meta">
            {MODEL_NAMES[r.engine]} · {r.shape}
            {r.look ? ` · ${r.look}` : ''}
          </span>
        </span>
      )}
      {r.status === 'making' && (
        <span className="st-res-fill" style={{ height: `${Math.round(fillFraction(elapsed, r.kind) * 100)}%` }} />
      )}
    </button>
      {r.status !== 'making' && (
        <span className="st-res-acts">
          {onMake && (
            <button
              type="button"
              onClick={onMake}
              aria-label={`${r.status === 'failed' ? 'Retry' : r.status === 'done' ? 'Make again:' : 'Make'} ${take(r.n)}`}
            >
              {r.status === 'failed' ? 'Retry' : r.status === 'done' ? 'Again' : 'Make'}
            </button>
          )}
          <button type="button" onClick={onReuse} aria-label={`Reuse ${take(r.n)} in the box`}>
            Reuse
          </button>
          <button type="button" onClick={onCopy} aria-label={`Copy the prompt of ${take(r.n)}`}>
            Copy
          </button>
        </span>
      )}
    </div>
  );
}

/** The picked take at a size you can judge. A picture opens full size when pressed. */
function StageFrame({ r, now, landed, onZoom }: { r: StudioResult; now: number; landed: boolean; onZoom: () => void }) {
  const elapsed = r.status === 'making' && r.startedAt && now ? Math.max(0, now - r.startedAt) : 0;
  const shown = r.status === 'done' && r.media;
  if (shown && r.kind === 'video') {
    return (
      <div className="st-stage-frame">
        <video className="st-res-media" src={r.media} controls loop playsInline />
      </div>
    );
  }
  if (shown) {
    return (
      <button type="button" className={`st-stage-frame st-stage-open${landed ? ' is-landed' : ''}`} onClick={onZoom} aria-label={`${take(r.n)}. Open full size.`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- data URL result */}
        <img className="st-res-media" src={r.media} alt={r.prompt.slice(0, 120)} />
      </button>
    );
  }
  return (
    <div className={`st-stage-frame is-slate${r.status === 'making' ? ' is-making' : ''}`}>
      <span className="st-slate">
        <span className="st-slate-top">
          <span>{take(r.n).toUpperCase()}</span>
          {r.status === 'making' ? (
            <span className="st-res-status" role="status">
              Making · {Math.round(elapsed / 1000)}s
            </span>
          ) : (
            <span>{r.status === 'failed' ? 'FAILED' : 'PROMPT ONLY'}</span>
          )}
        </span>
        <span className="st-slate-text">{r.status === 'failed' ? r.error : r.prompt}</span>
      </span>
      {r.status === 'making' && (
        <span className="st-res-fill" style={{ height: `${Math.round(fillFraction(elapsed, r.kind) * 100)}%` }} />
      )}
    </div>
  );
}

function Detail({
  r,
  reference,
  onClose,
  onCopy,
  onReuse,
  onMake,
  onRemove,
  canMake,
}: {
  r: StudioResult;
  reference?: { src: string; w: number; h: number; title: string };
  onClose: () => void;
  onCopy: () => void;
  onReuse: () => void;
  onMake: () => void;
  onRemove: () => void;
  canMake: boolean;
}) {
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => head.current?.focus({ preventScroll: true }), [r.id]);
  const shown = r.status === 'done' && r.media;

  const toEditor = () => {
    // The blur editor reads the same slot the generate result page fills.
    try {
      localStorage.setItem(
        'generationResult',
        JSON.stringify({ prompt: r.prompt, result: { imageUrl: r.media }, model: r.engine, timestamp: r.at }),
      );
    } catch {
      /* too large for storage: the editor opens empty and takes an upload */
    }
  };

  return (
    <aside className="st-detail" aria-label={`${take(r.n)} details`}>
      <div className="st-detail-head">
        <h2 ref={head} tabIndex={-1}>
          {take(r.n)}
          {r.title ? ` · ${r.title}` : ''}
        </h2>
        <button type="button" className="st-pop-close" onClick={onClose} aria-label="Take it off the stage">
          ×
        </button>
      </div>
      <p className="st-detail-meta">
        {MODEL_NAMES[r.engine]} · {r.shape}
        {r.look ? ` · ${r.look}` : ''} · score <span className="st-num">{r.score}/30</span>
        {r.by && (
          <>
            <br />
            Prompt by{' '}
            <a href={r.by.url} target="_blank" rel="noopener noreferrer">
              {r.by.name}
            </a>
          </>
        )}
        {r.status === 'failed' && (
          <>
            <br />
            <span className="st-res-err">{r.error}</span>
          </>
        )}
        {r.status === 'done' && !r.media && (
          <>
            <br />
            The picture was not kept by this browser. The prompt is below.
          </>
        )}
      </p>
      <pre className="st-detail-prompt" tabIndex={0} aria-label="Full prompt">
        {r.prompt}
      </pre>
      {reference && (
        <div className="st-detail-ref">
          <Image src={reference.src} alt="" width={reference.w} height={reference.h} sizes="96px" />
          <span>
            <span className="st-label">Reference</span>
            {reference.title}
          </span>
        </div>
      )}
      <div className="st-detail-actions">
        <button type="button" className="st-btn st-btn-sm" onClick={onCopy}>
          Copy prompt
        </button>
        <button type="button" className="st-btn st-btn-sm" onClick={onReuse}>
          Reuse in box
        </button>
        {r.status !== 'making' &&
          !shown &&
          (canMake ? (
            <button type="button" className="st-btn st-btn-sm st-btn-go" onClick={onMake}>
              {r.status === 'failed' ? 'Try again' : 'Make'}
            </button>
          ) : (
            <Link href="/settings" className="st-btn st-btn-sm">
              Add key to make
            </Link>
          ))}
        {shown && (
          <a className="st-btn st-btn-sm" href={r.media} download={`take-${r.n}.${r.kind === 'video' ? 'mp4' : 'png'}`}>
            Download
          </a>
        )}
        {shown && r.kind === 'image' && (
          <Link className="st-btn st-btn-sm" href="/blur-face-in-photo?from=result" onClick={toEditor}>
            Blur a face
          </Link>
        )}
        <button type="button" className="st-btn st-btn-sm" onClick={onRemove}>
          Delete
        </button>
      </div>
    </aside>
  );
}
