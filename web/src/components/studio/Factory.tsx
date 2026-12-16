'use client';

/**
 * Factory: a small canvas where five steps connect (subject, look, shot,
 * variations, set). Each card shows its own result on its face, and the last
 * card is the batch of prompts. Change any card and everything downstream
 * rewrites itself. The set card can make every version in place: each one is
 * a tile that fills in on the card, through the same route the workspace uses.
 */
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from 'react';
import type { ModelType } from '@/context/WizardContext';
import type { StudioFlow } from '@/lib/server/studio-apps';
import { useFreeTier } from '@/hooks/useFreeTier';
import { modelHasFreeTier, readApiKey } from '@/lib/api-key-resolver';
import { MODEL_KIND, MODEL_NAMES, MENU_IDS } from '@/lib/models';
import { defaultModel, getModel } from '@/lib/registry';
import { scoreShot } from '@/lib/shot-grammar';
import { tapQuestions, tapSentence } from '@/lib/tap-questions';
import { SHAPES, coerceShape, finalPrompt, shapesFor } from '@/lib/studio/compose';
import { COUNTS, VARY_LABELS, buildSet, planBatch, setItemId, variationValues, varyAxes, type VaryAxis } from '@/lib/studio/factory';
import { requestMake, runPool } from '@/lib/studio/make';
import { saveMedia } from '@/lib/studio/media-store';
import { studioHref } from '@/lib/studio/prefill';
import { fillFraction } from '@/lib/studio/results';
import { Pop } from './Pop';
import { INBOX_KEY, type InboxItem, type LookLite } from './Workspace';

const ENGINES: readonly ModelType[] = MENU_IDS;
const STEPS = ['Subject', 'Look', 'Shot', 'Variations', 'Set'];

/** One version's picture on the set card, keyed by its id (which is its prompt, engine and shape). */
interface Made {
  status: 'making' | 'done' | 'failed';
  startedAt: number;
  media?: string;
  error?: string;
}

interface Wire {
  d: string;
  live: boolean;
  fan: boolean;
  lx: number;
  ly: number;
}

export function Factory({ flow, flows, looks }: { flow: StudioFlow; flows: { id: string; title: string }[]; looks: LookLite[] }) {
  const router = useRouter();
  const [subject, setSubject] = useState(flow.subject);
  const [lookId, setLookId] = useState<string | null>(flow.look);
  const [shot, setShot] = useState<Record<string, string>>(flow.shot);
  const [vary, setVary] = useState<VaryAxis>(flow.vary);
  const [count, setCount] = useState<number>(flow.count);
  const [engine, setEngineState] = useState<ModelType>(defaultModel(flow.kind === 'video' ? 'video' : 'image').id as ModelType);
  const [shape, setShape] = useState(flow.shape);
  const [open, setOpen] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [offsets, setOffsets] = useState<{ x: number; y: number }[]>(() => STEPS.map(() => ({ x: 0, y: 0 })));
  const [dragging, setDragging] = useState<number | null>(null);
  const [wires, setWires] = useState<Wire[]>([]);
  const nodesRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ i: number; sx: number; sy: number; ox: number; oy: number } | null>(null);
  const [made, setMade] = useState<Record<string, Made>>({});
  const [peek, setPeek] = useState<string | null>(null);
  const [landed, setLanded] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [hasKey, setHasKey] = useState(false);
  const [note, setNote] = useState('');
  const { canUseFreeTier, remaining, incrementUsage } = useFreeTier();

  const kind = MODEL_KIND[engine];
  const look = looks.find((l) => l.id === lookId) ?? null;
  const questions = useMemo(() => tapQuestions(kind).filter((q) => q.key !== 'subject.description'), [kind]);
  const axes = varyAxes(kind);
  const axis: VaryAxis = axes.includes(vary) ? vary : 'lighting.source';
  const values = variationValues(axis, count, kind, shot[axis]);
  const set = useMemo(
    () =>
      buildSet({ subject, lookPhrase: look?.phrase ?? '', shot, vary: axis, count, kind }).map((item) => {
        const prompt = finalPrompt({ text: item.prompt, engine, shape });
        return { ...item, prompt, score: scoreShot(prompt).total, id: setItemId(prompt, engine, shape) };
      }),
    [subject, look, shot, axis, count, kind, engine, shape],
  );
  const shotLine = tapSentence(
    questions.filter((q) => q.key !== axis),
    shot,
  )
    .map((p) => p.text)
    .join('')
    .replace(/^./, (c) => c.toUpperCase());
  const live = [!!subject.trim(), !!subject.trim() && !!look, !!subject.trim(), set.length > 0];

  useEffect(() => setHasKey(!!readApiKey(engine)), [engine]);
  const freeTier = modelHasFreeTier(engine);
  const canMake = hasKey || (freeTier && canUseFreeTier);
  const unmade = set.filter((item) => !made[item.id] || made[item.id].status === 'failed');
  const busy = set.some((item) => made[item.id]?.status === 'making');
  const doneCount = set.filter((item) => made[item.id]?.status === 'done').length;
  const plan = planBatch(unmade, { hasKey, freeTier, remaining });
  const ratio = (() => {
    const s = SHAPES.find((x) => x.id === shape) ?? SHAPES[0];
    return s.w / s.h;
  })();

  // One clock for every tile that is filling.
  useEffect(() => {
    if (!busy) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 400);
    return () => clearInterval(t);
  }, [busy]);

  const makeOne = async (item: { id: string; prompt: string }) => {
    setMade((m) => ({ ...m, [item.id]: { status: 'making', startedAt: Date.now() } }));
    const out = await requestMake({ prompt: item.prompt, engine, shape }, canUseFreeTier);
    if (out.ok) {
      if (out.usedFree) incrementUsage();
      // Kept by id so the picture can follow its prompt into Create.
      saveMedia(item.id, out.media);
      setLanded(item.id);
    }
    setMade((m) => ({
      ...m,
      [item.id]: out.ok
        ? { status: 'done', startedAt: 0, media: out.media }
        : { status: 'failed', startedAt: 0, error: out.error },
    }));
    // A failure says why straight away, on the card.
    if (!out.ok) setPeek((p) => p ?? item.id);
  };
  const makeAll = () => {
    if (busy || plan.run.length === 0) return;
    setNote(plan.held.length ? `${plan.held.length} wait: today's free pictures cover ${plan.run.length}.` : '');
    runPool(plan.run, 2, makeOne);
    // On a phone the set card is far below the button: go to where the pictures arrive.
    if (window.matchMedia('(max-width: 767px)').matches) {
      document.querySelector('.st-node.is-set .st-node-out')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  };
  const makeLabel = busy
    ? 'Making'
    : unmade.length === 0 && set.length > 0
      ? 'All made'
      : doneCount > 0
        ? `Make the other ${plan.run.length}`
        : `Make all ${plan.run.length}`;

  // A pressed version's prompt can open below the fold: bring it into view.
  useEffect(() => {
    if (peek && window.matchMedia('(max-width: 767px)').matches) {
      document.querySelector('.st-shot-peek')?.scrollIntoView({ block: 'nearest' });
    }
  }, [peek]);

  const setEngine = (next: ModelType) => {
    setEngineState(next);
    setShape((s) => coerceShape(next, s));
  };

  // Wires run from each card's out port to the next card's in port, wherever the cards are.
  const measure = useCallback(() => {
    const root = nodesRef.current;
    if (!root) return;
    const base = root.getBoundingClientRect();
    const nodes = Array.from(root.querySelectorAll<HTMLElement>('.st-node'));
    const vertical = window.matchMedia('(max-width: 767px)').matches;
    const next: Wire[] = [];
    for (let i = 0; i < nodes.length - 1; i++) {
      const a = nodes[i].querySelector('.st-port.is-out')?.getBoundingClientRect();
      const b = nodes[i + 1].querySelector('.st-port.is-in')?.getBoundingClientRect();
      if (!a || !b) continue;
      const x1 = a.left + a.width / 2 - base.left;
      const y1 = a.top + a.height / 2 - base.top;
      const x2 = b.left + b.width / 2 - base.left;
      const y2 = b.top + b.height / 2 - base.top;
      const bend = vertical ? Math.max(14, Math.abs(y2 - y1) / 2) : Math.max(18, Math.abs(x2 - x1) / 2);
      const d = vertical
        ? `M${x1},${y1} C${x1},${y1 + bend} ${x2},${y2 - bend} ${x2},${y2}`
        : `M${x1},${y1} C${x1 + bend},${y1} ${x2 - bend},${y2} ${x2},${y2}`;
      next.push({ d, live: live[i], fan: i === 3, lx: (x1 + x2) / 2, ly: (y1 + y2) / 2 });
    }
    setWires(next);
    // `live` is derived from the same state that changes the layout below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live.join()]);

  useLayoutEffect(() => {
    measure();
  }, [measure, offsets, set.length, kind, lookId, open]);
  useEffect(() => {
    const root = nodesRef.current;
    if (!root) return;
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    root.querySelectorAll('.st-node').forEach((n) => ro.observe(n));
    return () => ro.disconnect();
  }, [measure]);

  const onGrab = (i: number) => (e: RPointerEvent<HTMLDivElement>) => {
    if (window.matchMedia('(max-width: 767px)').matches) return;
    drag.current = { i, sx: e.clientX, sy: e.clientY, ox: offsets[i].x, oy: offsets[i].y };
    setDragging(i);
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onDrag = (e: RPointerEvent<HTMLDivElement>) => {
    const g = drag.current;
    if (!g) return;
    setOffsets((prev) => prev.map((o, i) => (i === g.i ? { x: g.ox + e.clientX - g.sx, y: Math.max(-20, g.oy + e.clientY - g.sy) } : o)));
  };
  const onDrop = () => {
    drag.current = null;
    setDragging(null);
  };

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 1800);
    } catch {
      /* clipboard refused: the text is on screen to select */
    }
  };

  const send = () => {
    const name = `${VARY_LABELS[axis]} ×${set.length} · ${subject.trim()}`;
    const setId = `s${Date.now().toString(36)}`;
    const items: InboxItem[] = set.map((item) => ({
      id: item.id,
      prompt: item.prompt,
      engine,
      shape,
      kind,
      score: item.score,
      look: look?.name,
      title: item.label,
      set: { id: setId, name },
      box: { text: item.sentence, answers: item.answers, lookId: look?.id },
      // A picture that came back as a link travels as it is; one kept in this browser follows by id.
      made: made[item.id]?.status === 'done',
    }));
    try {
      sessionStorage.setItem(INBOX_KEY, JSON.stringify(items));
    } catch {
      /* no session storage: the workspace opens without the set */
    }
    router.push('/studio');
  };

  const node = (i: number, extra = '') => ({
    className: `st-node${extra}${dragging === i ? ' is-dragging' : ''}`,
    style: { transform: `translate(${offsets[i].x}px, ${offsets[i].y}px)` },
  });
  const head = (i: number) => (
    <div className="st-node-head" onPointerDown={onGrab(i)} onPointerMove={onDrag} onPointerUp={onDrop} onPointerCancel={onDrop}>
      <span className="st-num">{i + 1}</span>
      <h2 style={{ font: 'inherit' }}>{STEPS[i]}</h2>
    </div>
  );
  const sixLooks = useMemo(() => {
    const first = looks.slice(0, 6);
    return look && !first.some((l) => l.id === look.id) ? [look, ...first.slice(0, 5)] : first;
  }, [looks, look]);
  const all = set.map((s) => s.prompt).join('\n\n');

  return (
    <div className="st-fac">
      <header className="st-fac-bar">
        <h1>Factory</h1>
        <p>Five steps in a chain. Change any card and the set at the end rewrites itself.</p>
        <nav className="st-fac-flows st-seg" aria-label="Workflows">
          {flows.map((f) => (
            <Link key={f.id} href={f.id === 'product' ? '/factory' : `/factory/${f.id}`} aria-current={f.id === flow.id ? 'page' : undefined}>
              {f.title}
            </Link>
          ))}
        </nav>
      </header>

      <div className="st-canvas">
        <div className="st-nodes" ref={nodesRef}>
          <svg className="st-wires" aria-hidden="true">
            {wires.map((w, i) => (
              <g key={i}>
                <path d={w.d} className={`${w.live ? 'is-live' : ''}${w.fan ? ' is-fan' : ''}`} />
                {w.fan && set.length > 0 && (
                  <text x={w.lx} y={w.ly - 8} textAnchor="middle" fill="#fff" fontSize="11" fontFamily="var(--font-mono)">
                    ×{set.length}
                  </text>
                )}
              </g>
            ))}
          </svg>

          {/* 1. Subject */}
          <section {...node(0)} aria-label="Step 1, subject">
            {head(0)}
            <div className="st-node-body">
              <textarea
                className="st-area"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Who or what is in every shot?"
                aria-label="Subject"
                maxLength={300}
              />
              {flow.picks.map((p) => (
                <button key={p} type="button" className="st-pick" aria-pressed={p === subject} onClick={() => setSubject(p)}>
                  {p}
                </button>
              ))}
            </div>
            <div className="st-node-out">
              <div className="st-node-out-label">Out</div>
              <p className={subject.trim() ? undefined : 'is-empty'}>{subject.trim() || 'Type a subject to start the chain.'}</p>
            </div>
            <span className={`st-port is-out${live[0] ? ' is-live' : ''}`} />
          </section>

          {/* 2. Look */}
          <section {...node(1)} aria-label="Step 2, look">
            {head(1)}
            <div className="st-node-body">
              <div className="st-looks">
                {sixLooks.map((l) => (
                  <button key={l.id} type="button" className="st-look" aria-pressed={l.id === lookId} aria-label={l.name} onClick={() => setLookId(l.id)}>
                    <Image src={l.image} alt="" width={96} height={96} sizes="96px" />
                  </button>
                ))}
              </div>
              <Pop
                label="All looks"
                wide
                below
                open={open === 'looks'}
                onOpenChange={(o) => setOpen(o ? 'looks' : null)}
                triggerClass="st-pick"
                trigger={<>All {looks.length} looks, or none</>}
              >
                <div className="st-looks">
                  <button type="button" className="st-look st-look-none" aria-pressed={!look} onClick={() => { setLookId(null); setOpen(null); }}>
                    No look
                  </button>
                  {looks.map((l) => (
                    <button key={l.id} type="button" className="st-look" aria-pressed={l.id === lookId} onClick={() => { setLookId(l.id); setOpen(null); }}>
                      <Image src={l.image} alt="" width={120} height={120} sizes="120px" />
                      <span>{l.name}</span>
                    </button>
                  ))}
                </div>
              </Pop>
            </div>
            <div className="st-node-out">
              <div className="st-node-out-label">Out</div>
              {look ? (
                <div className="st-node-look">
                  <Image src={look.image} alt="" width={88} height={88} sizes="44px" />
                  <p>
                    {look.name}
                    <small>{look.phrase}</small>
                  </p>
                </div>
              ) : (
                <p className="is-empty">No look. The shot card decides everything.</p>
              )}
            </div>
            <span className="st-port is-in" />
            <span className={`st-port is-out${live[1] ? ' is-live' : ''}`} />
          </section>

          {/* 3. Shot */}
          <section {...node(2)} aria-label="Step 3, shot">
            {head(2)}
            <div className="st-node-body">
              {questions.map((q) => (
                <Pop
                  key={q.key}
                  label={q.eyebrow}
                  title={q.ask}
                  below
                  open={open === q.key}
                  onOpenChange={(o) => setOpen(o ? q.key : null)}
                  triggerClass={`st-row${q.key === axis ? ' is-varied' : ''}`}
                  triggerLabel={`${q.eyebrow}: ${q.key === axis ? `varies across the set, starting from ${shot[q.key] ?? 'the first option'}` : shot[q.key] ?? 'not set'}. Change.`}
                  trigger={
                    <>
                      <b>{q.eyebrow === 'Camera move' ? 'Move' : q.eyebrow}</b>
                      <span>{q.key === axis ? `Varies ×${values.length}` : shot[q.key] ?? 'Not set'}</span>
                    </>
                  }
                >
                  <p className="st-pop-teach">{q.teach}</p>
                  <ul className="st-opts">
                    {q.options.map((o) => (
                      <li key={o}>
                        <button
                          type="button"
                          className="st-opt"
                          aria-pressed={o === shot[q.key]}
                          onClick={() => {
                            setShot((s) => ({ ...s, [q.key]: o }));
                            setOpen(null);
                          }}
                        >
                          {o}
                        </button>
                      </li>
                    ))}
                  </ul>
                </Pop>
              ))}
            </div>
            <div className="st-node-out">
              <div className="st-node-out-label">Out</div>
              <p className={shotLine ? undefined : 'is-empty'}>{shotLine || 'Nothing held. Every answer is left to the engine.'}</p>
            </div>
            <span className="st-port is-in" />
            <span className={`st-port is-out${live[2] ? ' is-live' : ''}`} />
          </section>

          {/* 4. Variations */}
          <section {...node(3)} aria-label="Step 4, variations">
            {head(3)}
            <div className="st-node-body">
              <div className="st-node-out-label" style={{ margin: 0 }}>Change one thing</div>
              {axes.map((a) => (
                <button key={a} type="button" className="st-pick" aria-pressed={a === axis} onClick={() => setVary(a)}>
                  {VARY_LABELS[a]}
                </button>
              ))}
              <div className="st-seg" role="group" aria-label="How many versions">
                {COUNTS.map((c) => (
                  <button key={c} type="button" aria-pressed={c === count} onClick={() => setCount(c)} style={{ flex: 1, justifyContent: 'center' }}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <div className="st-node-out">
              <div className="st-node-out-label">
                <span>Out</span>
                <span>{values.length} × {VARY_LABELS[axis].toLowerCase()}</span>
              </div>
              <ol className="st-vals">
                {values.map((v, i) => (
                  <li key={v}>
                    <span className="st-num">{i + 1}</span>
                    {v}
                  </li>
                ))}
              </ol>
            </div>
            <span className="st-port is-in" />
            <span className={`st-port is-out${live[3] ? ' is-live' : ''}`} />
          </section>

          {/* 5. Set */}
          <section {...node(4, ' is-set')} aria-label="Step 5, the set">
            {head(4)}
            <div className="st-node-body">
              <div className="st-set-foot">
                <select className="st-select" value={engine} onChange={(e) => setEngine(e.target.value as ModelType)} aria-label="Engine">
                  <optgroup label="Image">
                    {ENGINES.filter((e) => MODEL_KIND[e] === 'image').map((e) => (
                      <option key={e} value={e}>{MODEL_NAMES[e]}</option>
                    ))}
                  </optgroup>
                  <optgroup label="Video">
                    {ENGINES.filter((e) => MODEL_KIND[e] === 'video').map((e) => (
                      <option key={e} value={e}>{MODEL_NAMES[e]}</option>
                    ))}
                  </optgroup>
                </select>
                <select className="st-select" value={shape} onChange={(e) => setShape(e.target.value)} aria-label="Shape">
                  {shapesFor(engine).map((s) => (
                    <option key={s.id} value={s.id}>{s.label} {s.id}</option>
                  ))}
                </select>
                {canMake ? (
                  <button type="button" className="st-btn st-btn-sm st-btn-go" onClick={makeAll} disabled={busy || plan.run.length === 0}>
                    {makeLabel}
                  </button>
                ) : (
                  <Link href="/settings" className="st-btn st-btn-sm">
                    Add key to make
                  </Link>
                )}
                <button type="button" className="st-btn st-btn-sm" onClick={send} disabled={set.length === 0}>
                  Open in Create
                </button>
              </div>
              <p className="st-fine" style={{ margin: 0 }} aria-live="polite">
                {busy
                  ? 'Each version fills in on its tile below.'
                  : unmade.length === 0 && set.length > 0
                    ? 'All made. Change any card and the set rewrites itself.'
                    : note ||
                  (hasKey
                    ? 'Uses your key.'
                    : freeTier
                      ? `${remaining} free pictures left today. Making the set uses ${plan.run.length}.`
                      : getModel(engine).access.via === 'none'
                        ? `${MODEL_NAMES[engine]} writes the prompt only. The prompts are ready to copy.`
                        : `${MODEL_NAMES[engine]} needs your key to make. The prompts are ready either way.`)}
              </p>
            </div>
            <div className="st-node-out">
              <div className="st-node-out-label">
                <span>Out</span>
                <span>
                  {doneCount > 0 ? `${doneCount} of ${set.length} made` : `${set.length} versions`}
                </span>
              </div>
              {set.length === 0 ? (
                <p className="is-empty">The set appears here once step 1 has a subject.</p>
              ) : (
                <>
                  {(() => {
                    const item = set.find((x) => x.id === peek);
                    if (!item) return <p className="st-shot-hint">Press a version to read its prompt.</p>;
                    const m = made[item.id];
                    return (
                      <div className="st-shot-peek">
                        <div className="st-set-top">
                          <b>{item.label}</b>
                          <span>{item.score}/30</span>
                        </div>
                        <p>{m?.status === 'failed' ? m.error : item.prompt}</p>
                        <div className="st-set-acts">
                          <button type="button" onClick={() => copy(item.id, item.prompt)}>
                            {copied === item.id ? 'Copied' : 'Copy'}
                          </button>
                          <Link href={studioHref({ text: item.prompt, engine, shape })}>Edit in Create</Link>
                          {canMake && m?.status !== 'making' && m?.status !== 'done' && (
                            <button type="button" onClick={() => makeOne(item)}>
                              {m?.status === 'failed' ? 'Try again' : 'Make this one'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                  <ol className={`st-shots is-${set.length}${ratio < 0.7 ? ' is-tall' : ''}`}>
                    {set.map((item, i) => {
                      const m = made[item.id];
                      const elapsed = m?.status === 'making' && now ? Math.max(0, now - m.startedAt) : 0;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            className={`st-shot${landed === item.id ? ' is-landed' : ''}`}
                            style={{ '--r': ratio.toFixed(3) } as CSSProperties}
                            aria-pressed={peek === item.id}
                            aria-label={`Version ${i + 1}, ${item.label}, ${
                              m?.status === 'done' ? 'made' : m?.status === 'making' ? 'being made' : m?.status === 'failed' ? 'failed' : 'prompt ready'
                            }. Show its prompt.`}
                            onClick={() => setPeek(peek === item.id ? null : item.id)}
                          >
                            {m?.status === 'done' && m.media ? (
                              kind === 'video' ? (
                                <video className="st-res-media" src={m.media} muted loop playsInline autoPlay preload="metadata" />
                              ) : (
                                // eslint-disable-next-line @next/next/no-img-element -- a data URL from the generate route
                                <img className="st-res-media" src={m.media} alt="" />
                              )
                            ) : (
                              <span className="st-shot-n">
                                {m?.status === 'making' ? `${Math.round(elapsed / 1000)}s` : m?.status === 'failed' ? 'Failed' : String(i + 1).padStart(2, '0')}
                              </span>
                            )}
                            {m?.status === 'making' && (
                              <span className="st-res-fill" style={{ height: `${Math.round(fillFraction(elapsed, kind) * 100)}%` }} />
                            )}
                            <span className="st-shot-cap">{item.label}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                  <button type="button" className="st-shot-copyall" onClick={() => copy('all', all)}>
                    {copied === 'all' ? 'Copied' : `Copy all ${set.length} prompts`}
                  </button>
                </>
              )}
            </div>
            <span className="st-port is-in" />
          </section>
        </div>
      </div>

      <div className="st-fac-dock">
        <span>
          <b className="st-num">{doneCount > 0 ? `${doneCount}/${set.length}` : set.length}</b> {doneCount > 0 ? 'made' : 'versions ready'}
        </span>
        <button type="button" className="st-btn st-btn-sm" onClick={send} disabled={set.length === 0}>
          Open in Create
        </button>
        {canMake ? (
          <button type="button" className="st-btn st-btn-sm st-btn-go" onClick={makeAll} disabled={busy || plan.run.length === 0}>
            {makeLabel}
          </button>
        ) : (
          <button type="button" className="st-btn st-btn-sm st-btn-go" onClick={() => copy('all', all)} disabled={set.length === 0}>
            {copied === 'all' ? 'Copied' : 'Copy all'}
          </button>
        )}
      </div>
    </div>
  );
}
