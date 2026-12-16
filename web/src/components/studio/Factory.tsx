'use client';

/**
 * Factory: a small canvas where five steps connect (subject, look, shot,
 * variations, set). Each card shows its own result on its face, and the last
 * card is the batch of prompts. Change any card and everything downstream
 * rewrites itself. Nothing here calls an image or video API.
 */
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import type { ModelType } from '@/context/WizardContext';
import type { StudioFlow } from '@/lib/server/studio-apps';
import { MODEL_KIND, MODEL_NAMES } from '@/lib/models';
import { scoreShot } from '@/lib/shot-grammar';
import { tapQuestions, tapSentence } from '@/lib/tap-questions';
import { coerceShape, finalPrompt, shapesFor } from '@/lib/studio/compose';
import { COUNTS, VARY_LABELS, buildSet, variationValues, varyAxes, type VaryAxis } from '@/lib/studio/factory';
import { studioHref } from '@/lib/studio/prefill';
import type { NewResult } from '@/lib/studio/results';
import { Pop } from './Pop';
import { INBOX_KEY, type LookLite } from './Workspace';

const ENGINES = Object.keys(MODEL_NAMES) as ModelType[];
const STEPS = ['Subject', 'Look', 'Shot', 'Variations', 'Set'];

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
  const [engine, setEngineState] = useState<ModelType>(flow.kind === 'video' ? 'veo' : 'nano-banana');
  const [shape, setShape] = useState(flow.shape);
  const [open, setOpen] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [offsets, setOffsets] = useState<{ x: number; y: number }[]>(() => STEPS.map(() => ({ x: 0, y: 0 })));
  const [dragging, setDragging] = useState<number | null>(null);
  const [wires, setWires] = useState<Wire[]>([]);
  const nodesRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ i: number; sx: number; sy: number; ox: number; oy: number } | null>(null);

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
        return { ...item, prompt, score: scoreShot(prompt).total };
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
    const stamp = Date.now().toString(36);
    const items: NewResult[] = set.map((item, i) => ({
      id: `f${stamp}-${i}`,
      prompt: item.prompt,
      engine,
      shape,
      kind,
      score: item.score,
      look: look?.name,
      title: `${VARY_LABELS[axis]}: ${item.label}`,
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
                <button type="button" className="st-btn st-btn-sm" onClick={() => copy('all', all)} disabled={set.length === 0}>
                  {copied === 'all' ? 'Copied' : `Copy all ${set.length || ''}`}
                </button>
                <button type="button" className="st-btn st-btn-sm st-btn-go" onClick={send} disabled={set.length === 0}>
                  Open in Create
                </button>
              </div>
            </div>
            <div className="st-node-out">
              <div className="st-node-out-label">
                <span>Out</span>
                <span>{set.length} prompts</span>
              </div>
              {set.length === 0 ? (
                <p className="is-empty">The set appears here once step 1 has a subject.</p>
              ) : (
                <ol className="st-set">
                  {set.map((item, i) => (
                    <li key={item.label}>
                      <div className="st-set-top">
                        <b>
                          {i + 1}. {item.label}
                        </b>
                        <span>{item.score}/30</span>
                      </div>
                      <p>{item.prompt}</p>
                      <div className="st-set-acts">
                        <button type="button" onClick={() => copy(item.label, item.prompt)}>
                          {copied === item.label ? 'Copied' : 'Copy'}
                        </button>
                        <Link href={studioHref({ text: item.prompt, engine, shape })}>Edit in Create</Link>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>
            <span className="st-port is-in" />
          </section>
        </div>
      </div>

      <div className="st-fac-dock">
        <span>
          <b className="st-num">{set.length}</b> prompts ready
        </span>
        <button type="button" className="st-btn st-btn-sm" onClick={() => copy('all', all)} disabled={set.length === 0}>
          {copied === 'all' ? 'Copied' : 'Copy all'}
        </button>
        <button type="button" className="st-btn st-btn-sm st-btn-go" onClick={send} disabled={set.length === 0}>
          Open in Create
        </button>
      </div>
    </div>
  );
}
