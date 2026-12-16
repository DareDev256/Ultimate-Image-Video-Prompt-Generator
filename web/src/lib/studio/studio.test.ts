import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  SHAPES,
  additions,
  applyAnswer,
  coerceShape,
  finalPrompt,
  liveAnswers,
  shapeParams,
  shapesFor,
} from './compose';
import { MAX_RESULTS, fillFraction, groupRuns, reduceResults, toStored, type NewResult, type StudioResult } from './results';
import { buildSet, planBatch, setItemId, variationValues, varyAxes } from './factory';
import { MAX_PREFILL_CHARS, parsePrefill, studioHref } from './prefill';
import { imageSize } from './image-size';
import { buildApps, buildJobs, nearestShape, type JobSpec, type StudioLook } from './apps';
import { buildSwipeCards, type CardCopy, type ShowcaseEntry } from '../server/swipe-cards';
import { OPTIONS } from '../user-settings';
import { MODEL_KIND, MODEL_NAMES } from '../models';
import { scoreShot } from '../shot-grammar';
import { isHeldImage } from '../held-images';
import type { ModelType } from '@/context/WizardContext';

const WEB = join(import.meta.dir, '..', '..', '..');
const read = <T,>(...p: string[]) => JSON.parse(readFileSync(join(WEB, ...p), 'utf-8')) as T;

describe('applyAnswer: a tapped answer lands in the text', () => {
  test('first answer starts the sentence, later ones join with their connector', () => {
    let t = applyAnswer('', 'subject.description', undefined, 'Weathered man in his 50s');
    expect(t).toBe('Weathered man in his 50s.');
    t = applyAnswer(t, 'lighting.source', undefined, 'Soft window light from left');
    expect(t).toBe('Weathered man in his 50s, lit by soft window light from left.');
    t = applyAnswer(t, 'color.grade', undefined, 'Cool blue undertones throughout');
    expect(t).toBe('Weathered man in his 50s, lit by soft window light from left, cool blue undertones throughout color grade.');
  });

  test('changing an answer swaps the words where they sit', () => {
    const before = 'A chef, lit by soft window light from left, using 85mm portrait.';
    expect(applyAnswer(before, 'lighting.source', 'Soft window light from left', 'Overhead sun at noon')).toBe(
      'A chef, lit by overhead sun at noon, using 85mm portrait.',
    );
  });

  test('clearing an answer removes its whole clause, connector and comma included', () => {
    const before = 'A chef, lit by soft window light from left, using 85mm portrait.';
    expect(applyAnswer(before, 'lighting.source', 'Soft window light from left', '')).toBe('A chef, using 85mm portrait.');
    expect(applyAnswer('A chef, warm color grade.', 'color.grade', 'Warm', '')).toBe('A chef.');
    expect(applyAnswer('A chef.', 'subject.description', 'A chef', '')).toBe('');
  });

  test('a subject tapped after typing goes in front of what was typed', () => {
    expect(applyAnswer('Standing in the rain', 'subject.description', undefined, 'Tall thin figure')).toBe(
      'Tall thin figure, standing in the rain.',
    );
  });

  test('an old answer the person typed over is not hunted for: the new one is appended', () => {
    expect(applyAnswer('A chef at night.', 'lighting.source', 'Soft window light from left', 'Overhead sun at noon')).toBe(
      'A chef at night, lit by overhead sun at noon.',
    );
  });

  test('acronyms keep their capitals mid-sentence', () => {
    expect(applyAnswer('A chef.', 'environment.location', undefined, 'NYC subway car')).toBe('A chef, in NYC subway car.');
  });

  test('liveAnswers drops an answer whose words left the text', () => {
    const answers = { 'lighting.source': 'Overhead sun at noon', 'camera.lens': '85mm portrait' };
    expect(liveAnswers('A chef, lit by overhead sun at noon.', answers)).toEqual({ 'lighting.source': 'Overhead sun at noon' });
  });
});

describe('finalPrompt: what is sent and copied', () => {
  test('image engines get the look and the shape in words', () => {
    const d = { text: 'A chef at night', engine: 'nano-banana' as ModelType, shape: '4:5', lookPhrase: 'harsh contrast, deep shadows' };
    expect(additions(d)).toEqual(['Harsh contrast, deep shadows', 'Aspect ratio 4:5']);
    expect(finalPrompt(d)).toBe('A chef at night. Harsh contrast, deep shadows. Aspect ratio 4:5.');
  });

  test('video engines take the shape as a setting, never as words', () => {
    const d = { text: 'A chef at night.', engine: 'veo' as ModelType, shape: '9:16' };
    expect(finalPrompt(d)).toBe('A chef at night.');
    expect(shapeParams('veo', '9:16')).toEqual({ aspectRatio: '9:16' });
  });

  test('nothing is added twice, and nothing is added to nothing', () => {
    expect(finalPrompt({ text: '  ', engine: 'nano-banana', shape: '1:1' })).toBe('');
    const d = { text: 'A chef, harsh contrast, deep shadows. Aspect ratio 16:9', engine: 'openai' as ModelType, shape: '1:1', lookPhrase: 'Harsh contrast, deep shadows' };
    expect(additions(d)).toEqual([]);
  });

  test('every shape param is one the generate route already accepts', () => {
    for (const engine of Object.keys(MODEL_NAMES) as ModelType[]) {
      for (const shape of SHAPES) {
        const params = shapeParams(engine, shape.id);
        for (const [key, value] of Object.entries(params)) {
          expect(OPTIONS[engine][key] as readonly unknown[]).toContain(value);
        }
      }
      // And every shape offered for an engine is one it can be asked for.
      for (const shape of shapesFor(engine)) {
        if (MODEL_KIND[engine] === 'video') expect(shapeParams(engine, shape.id)).toEqual({ aspectRatio: shape.id });
      }
    }
    expect(shapeParams('nano-banana', '16:9')).toEqual({});
  });

  test('switching engine keeps a shape it can make and replaces one it cannot', () => {
    expect(coerceShape('veo', '9:16')).toBe('9:16');
    expect(coerceShape('veo', '4:5')).toBe('16:9');
    expect(coerceShape('mochi', '9:16')).toBe('16:9');
    expect(coerceShape('openai', '4:5')).toBe('4:5');
  });
});

describe('results: newest first, honest about state', () => {
  const item = (id: string, prompt = 'A chef at night.'): NewResult => ({
    id, prompt, engine: 'nano-banana', shape: '1:1', kind: 'image', score: 9,
  });

  test('added prompts are slates, newest on top, numbered upward', () => {
    let s = reduceResults([], { type: 'add', items: [item('a')], now: 1 });
    s = reduceResults(s, { type: 'add', items: [item('b'), item('c')], now: 2 });
    expect(s.map((r) => [r.id, r.n, r.status])).toEqual([['c', 3, 'slate'], ['b', 2, 'slate'], ['a', 1, 'slate']]);
  });

  test('empty prompts and repeated ids are refused', () => {
    const s = reduceResults([], { type: 'add', items: [item('a'), item('a'), item('b', '   ')], now: 1 });
    expect(s.map((r) => r.id)).toEqual(['a']);
    expect(reduceResults(s, { type: 'add', items: [item('a')], now: 2 })).toHaveLength(1);
  });

  test('a make goes slate, making, done; a finish for a tile that is not making is ignored', () => {
    let s = reduceResults([], { type: 'add', items: [item('a')], now: 1 });
    expect(reduceResults(s, { type: 'finish', id: 'a', media: 'x' })[0].status).toBe('slate');
    s = reduceResults(s, { type: 'start', id: 'a', now: 5 });
    expect(s[0]).toMatchObject({ status: 'making', startedAt: 5 });
    s = reduceResults(s, { type: 'finish', id: 'a', media: 'data:image/png;base64,AA' });
    expect(s[0]).toMatchObject({ status: 'done', media: 'data:image/png;base64,AA' });
  });

  test('a failure keeps the prompt and can be retried', () => {
    let s = reduceResults([], { type: 'add', items: [item('a')], now: 1 });
    s = reduceResults(s, { type: 'start', id: 'a', now: 2 });
    s = reduceResults(s, { type: 'fail', id: 'a', error: 'Daily free tier limit reached.' });
    expect(s[0]).toMatchObject({ status: 'failed', error: 'Daily free tier limit reached.', prompt: 'A chef at night.' });
    s = reduceResults(s, { type: 'start', id: 'a', now: 3 });
    expect(s[0]).toMatchObject({ status: 'making', error: undefined });
  });

  test('the list is capped, dropping the oldest', () => {
    const many = Array.from({ length: MAX_RESULTS + 5 }, (_, i) => item(`r${i}`));
    const s = reduceResults([], { type: 'add', items: many, now: 1 });
    expect(s).toHaveLength(MAX_RESULTS);
    expect(s[0].id).toBe(`r${MAX_RESULTS + 4}`);
    expect(s.some((r) => r.id === 'r0')).toBe(false);
  });

  test('storage drops data URLs, keeps hosted clips, and never restores a dead request', () => {
    const base = reduceResults([], { type: 'add', items: [item('a'), item('b'), item('c')], now: 1 });
    const live: StudioResult[] = [
      { ...base[0], status: 'making', startedAt: 9 },
      { ...base[1], status: 'done', media: 'data:image/png;base64,AAAA' },
      { ...base[2], status: 'done', kind: 'video', media: 'https://cdn.example/clip.mp4' },
    ];
    const stored = toStored(live);
    expect(stored[0].status).toBe('slate');
    expect(stored[0].startedAt).toBeUndefined();
    expect(stored[1].media).toBeUndefined();
    expect(stored[2].media).toBe('https://cdn.example/clip.mp4');
    expect(JSON.stringify(stored)).not.toContain('base64');
    // After a reload the kept picture goes back onto the finished result only.
    let back = reduceResults(stored, { type: 'restore', id: 'b', media: 'data:image/png;base64,AAAA' });
    expect(back[1].media).toBe('data:image/png;base64,AAAA');
    back = reduceResults(back, { type: 'restore', id: 'a', media: 'x' });
    expect(back[0].media).toBeUndefined();
  });

  test('a pending tile fills as time passes and never completes by itself', () => {
    expect(fillFraction(0, 'image')).toBe(0);
    expect(fillFraction(-50, 'image')).toBe(0);
    let last = 0;
    for (const ms of [1000, 5000, 18000, 60000, 600000]) {
      const f = fillFraction(ms, 'image');
      expect(f).toBeGreaterThanOrEqual(last);
      expect(f).toBeLessThan(1);
      last = f;
    }
    expect(fillFraction(18000, 'video')).toBeLessThan(fillFraction(18000, 'image'));
  });
});

describe('factory: one step varied, the rest held', () => {
  const input = {
    subject: 'Matte black sneaker on ice',
    lookPhrase: 'dramatic and theatrical, clean digital',
    shot: { 'lighting.source': 'Large softbox from 45 degrees', 'camera.lens': 'Macro extreme detail' },
    vary: 'lighting.source' as const,
    count: 4,
    kind: 'image' as const,
  };

  test('the set has the asked number of prompts, each different, the held answer first', () => {
    const set = buildSet(input);
    expect(set).toHaveLength(4);
    expect(new Set(set.map((s) => s.prompt)).size).toBe(4);
    expect(set[0].label).toBe('Large softbox from 45 degrees');
    expect(set[0].prompt).toBe(
      'Matte black sneaker on ice, lit by large softbox from 45 degrees, using macro extreme detail. Dramatic and theatrical, clean digital.',
    );
  });

  test('only the varied step changes between prompts', () => {
    for (const s of buildSet(input)) {
      expect(s.prompt).toStartWith('Matte black sneaker on ice, lit by ');
      expect(s.prompt).toContain('using macro extreme detail');
      expect(s.prompt.toLowerCase()).toContain(s.label.toLowerCase());
    }
  });

  test('no subject, no set', () => {
    expect(buildSet({ ...input, subject: '   ' })).toEqual([]);
  });

  test('camera move can only vary a video set', () => {
    expect(varyAxes('image')).not.toContain('motion.camera');
    expect(varyAxes('video')[0]).toBe('motion.camera');
    expect(variationValues('motion.camera', 4, 'image')).toEqual([]);
    const moves = buildSet({ ...input, kind: 'video', vary: 'motion.camera', count: 6 });
    expect(moves).toHaveLength(6);
    expect(moves[1].prompt).toContain('camera: ');
  });

  test('a held answer that is also a listed option appears once', () => {
    const values = variationValues('camera.lens', 8, 'image', '85mm portrait');
    expect(values[0]).toBe('85mm portrait');
    expect(values.filter((v) => v === '85mm portrait')).toHaveLength(1);
    expect(values).toHaveLength(8);
  });

  test('a varied set scores better than its bare subject', () => {
    const bare = scoreShot(input.subject).total;
    for (const s of buildSet(input)) expect(scoreShot(s.prompt).total).toBeGreaterThan(bare);
  });
});

describe('prefill: links into the workspace', () => {
  test('reads app, text, engine and shape, and round-trips through studioHref', () => {
    const href = studioHref({ text: 'A chef at night', engine: 'veo', shape: '9:16' });
    expect(parsePrefill(new URL(href, 'https://x.test').searchParams)).toEqual({
      text: 'A chef at night', engine: 'veo', shape: '9:16',
    });
    expect(studioHref({})).toBe('/studio');
    expect(studioHref({ app: 'gen-097' })).toBe('/studio?app=gen-097');
  });

  test('refuses engines, shapes and app ids it does not know', () => {
    const p = parsePrefill(new URLSearchParams('app=../../etc&engine=dall-e&shape=7:3'));
    expect(p).toEqual({});
  });

  test('old Quick mode links (?prompt=) still fill the box, and long text is cut', () => {
    expect(parsePrefill(new URLSearchParams({ prompt: 'A red door' })).text).toBe('A red door');
    const long = parsePrefill(new URLSearchParams({ p: 'x'.repeat(MAX_PREFILL_CHARS + 500) }));
    expect(long.text).toHaveLength(MAX_PREFILL_CHARS);
  });
});

describe('home tiles: built from what is in the repo', () => {
  const spec = read<{ jobs: JobSpec[]; flows: { id: string; art: string; look: string; vary: string; kind: 'image' | 'video'; shot: Record<string, string> }[] }>('src', 'data', 'studio-apps.json');
  const looks = read<StudioLook[]>('src', 'data', 'studio-looks.json');
  const cards = buildSwipeCards(
    read<ShowcaseEntry[]>('public', 'data', 'generated-showcase.json'),
    read<CardCopy[]>('src', 'data', 'feed-cards.json'),
  );
  const size = (image: string) => imageSize(readFileSync(join(WEB, 'public', image)));
  const apps = buildApps(spec.jobs, { cards, looks, size });

  test('every listed tile resolves to a prompt, a picture with a size, and an engine', () => {
    expect(apps.length).toBe(spec.jobs.reduce((n, j) => n + j.items.length, 0));
    for (const app of apps) {
      expect(app.text.length).toBeGreaterThan(20);
      // A real picture size: between 256 and 4096 px a side, never a misread header.
      for (const side of [app.w, app.h]) {
        expect(side).toBeGreaterThanOrEqual(256);
        expect(side).toBeLessThanOrEqual(4096);
      }
      expect(MODEL_NAMES[app.engine]).toBeDefined();
      expect(shapesFor(app.engine).map((s) => s.id)).toContain(app.shape);
    }
  });

  test('no tile shows a held image, and every borrowed prompt carries its creator', () => {
    for (const app of apps) {
      expect(isHeldImage(app.image)).toBe(false);
      if (app.id.startsWith('gen-')) {
        expect(app.by).toBeTruthy();
        expect(app.byUrl).toMatch(/^https:\/\//);
      }
    }
  });

  test('camera move tiles are video prompts that name their move', () => {
    const moves = apps.filter((a) => a.job === 'move');
    expect(moves.length).toBeGreaterThan(3);
    for (const m of moves) {
      expect(MODEL_KIND[m.engine]).toBe('video');
      expect(m.text.toLowerCase()).toContain(`camera: ${m.move!.toLowerCase()}`);
    }
  });

  test('a look tile opens with its five answers present in the text', () => {
    const look = apps.find((a) => a.id === 'look-01')!;
    expect(Object.keys(liveAnswers(look.text, look.answers!))).toHaveLength(5);
  });

  test('an id with nothing behind it fails the build instead of opening an empty workspace', () => {
    const bad: JobSpec[] = [{ id: 'x', label: 'X', line: '', items: [{ id: 'gen-999', title: 'Nope' }] }];
    expect(() => buildApps(bad, { cards, looks, size })).toThrow('gen-999');
    const twice: JobSpec[] = [{ id: 'x', label: 'X', line: '', items: [{ id: 'look-01', title: 'A' }, { id: 'look-01', title: 'B' }] }];
    expect(() => buildApps(twice, { cards, looks, size })).toThrow('twice');
  });

  test('jobs keep their order and no job is a row of three', () => {
    const jobs = buildJobs(spec.jobs, apps);
    expect(jobs.map((j) => j.id)).toEqual(spec.jobs.map((j) => j.id));
    for (const j of jobs) expect(j.tiles.length).not.toBe(3);
  });

  test('every featured workflow writes a full set from its own preset', () => {
    for (const flow of spec.flows) {
      const look = looks.find((l) => l.id === flow.look);
      expect(look).toBeDefined();
      expect(looks.some((l) => l.id === flow.art) || apps.some((a) => a.id === flow.art)).toBe(true);
      const set = buildSet({
        subject: 'Test subject', lookPhrase: look!.phrase, shot: flow.shot,
        vary: flow.vary as never, count: 4, kind: flow.kind,
      });
      expect(set).toHaveLength(4);
    }
  });

  test('imageSize reads PNG and JPEG headers and refuses anything else', () => {
    // The generated pictures are JPEG bytes under a .png name; the showcase ones are real PNGs.
    expect(size('/generated-inspiration/nano-banana-104.png')).toEqual({ w: 1024, h: 1024 });
    expect(size('/showcase/01-neon-noir.png')).toEqual({ w: 1024, h: 681 });
    expect(() => imageSize(new TextEncoder().encode('GIF89a not supported here at all'))).toThrow('not a PNG or JPEG');
    expect(() => imageSize(new Uint8Array([0xff, 0xd8, 0xff]))).toThrow();
  });

  test('nearestShape picks the listed shape closest to the picture', () => {
    expect(nearestShape(1024, 1024)).toBe('1:1');
    expect(nearestShape(1024, 681)).toBe('3:2');
    expect(nearestShape(768, 1376)).toBe('9:16');
    expect(nearestShape(1376, 768)).toBe('16:9');
  });
});

describe('sets: a Factory batch that can be made and stays together', () => {
  const item = (id: string, set?: { id: string; name: string }): NewResult => ({
    id,
    prompt: `shot ${id}`,
    engine: 'nano-banana',
    shape: '1:1',
    kind: 'image',
    score: 12,
    set,
  });
  const lens = { id: 's1', name: 'Lens ×3 · Bottle' };

  test('with a key the whole batch runs', () => {
    expect(planBatch([1, 2, 3], { hasKey: true, freeTier: false, remaining: 0 })).toEqual({ run: [1, 2, 3], held: [] });
  });

  test('the free tier runs only what is left today, in order, and names the rest', () => {
    expect(planBatch([1, 2, 3, 4], { hasKey: false, freeTier: true, remaining: 3 })).toEqual({ run: [1, 2, 3], held: [4] });
    expect(planBatch([1, 2], { hasKey: false, freeTier: true, remaining: 0 }).run).toEqual([]);
    expect(planBatch([1, 2], { hasKey: false, freeTier: true, remaining: -4 }).run).toEqual([]);
  });

  test('an engine with no key and no free tier runs nothing', () => {
    expect(planBatch([1, 2], { hasKey: false, freeTier: false, remaining: 25 })).toEqual({ run: [], held: [1, 2] });
  });

  test('a version keeps its id until its prompt, engine or shape changes', () => {
    const id = setItemId('A bottle in smoke.', 'nano-banana', '1:1');
    expect(setItemId('A bottle in smoke.', 'nano-banana', '1:1')).toBe(id);
    expect(setItemId('A bottle in fog.', 'nano-banana', '1:1')).not.toBe(id);
    expect(setItemId('A bottle in smoke.', 'openai', '1:1')).not.toBe(id);
    expect(setItemId('A bottle in smoke.', 'nano-banana', '4:5')).not.toBe(id);
    expect(id).toMatch(/^f[a-z0-9]+$/);
  });

  test('every version of a built set has its own id', () => {
    const set = buildSet({ subject: 'Gold perfume bottle', lookPhrase: '', shot: {}, vary: 'camera.lens', count: 8, kind: 'image' });
    expect(new Set(set.map((x) => setItemId(x.prompt, 'nano-banana', '1:1'))).size).toBe(set.length);
  });

  test('a set stays together on the wall, in the order it was written', () => {
    let state = reduceResults([], { type: 'add', items: [item('solo')], now: 1 });
    state = reduceResults(state, { type: 'add', items: [item('a', lens), item('b', lens), item('c', lens)], now: 2 });
    state = reduceResults(state, { type: 'add', items: [item('later')], now: 3 });
    const runs = groupRuns(state);
    expect(runs.map((r) => r.set?.id)).toEqual([undefined, 's1', undefined]);
    expect(runs[1].items.map((r) => r.id)).toEqual(['a', 'b', 'c']);
    expect(runs[0].items.map((r) => r.id)).toEqual(['later']);
  });

  test('two sets side by side do not merge', () => {
    const other = { id: 's2', name: 'Light ×2 · Bottle' };
    const state = reduceResults([], { type: 'add', items: [item('a', lens), item('b', other)], now: 1 });
    expect(groupRuns(state).map((r) => r.items.length)).toEqual([1, 1]);
  });

  test('a picture made on the Factory card is adopted by its prompt, and only once', () => {
    let state = reduceResults([], { type: 'add', items: [item('a', lens), item('b', lens)], now: 1 });
    state = reduceResults(state, { type: 'adopt', id: 'a', media: 'https://example.com/a.png' });
    expect(state.find((r) => r.id === 'a')).toMatchObject({ status: 'done', media: 'https://example.com/a.png' });
    expect(state.find((r) => r.id === 'b')?.status).toBe('slate');
    const again = reduceResults(state, { type: 'adopt', id: 'a', media: 'https://example.com/other.png' });
    expect(again.find((r) => r.id === 'a')?.media).toBe('https://example.com/a.png');
  });

  test('a version carries what the box needs, so its chips stay live in Create', () => {
    const shot = { 'environment.location': 'Pristine white studio', 'lighting.source': 'Soft window light from left' };
    const set = buildSet({ subject: 'Gold perfume bottle', lookPhrase: 'dramatic and theatrical', shot, vary: 'camera.lens', count: 4, kind: 'image' });
    for (const item of set) {
      expect(item.prompt.startsWith(item.sentence)).toBe(true);
      expect(item.sentence).not.toContain('dramatic and theatrical');
      expect(item.answers['camera.lens']).toBe(item.label);
      // Every answer is findable in the sentence: that is what keeps a chip filled.
      expect(Object.keys(liveAnswers(item.sentence, item.answers)).sort()).toEqual(Object.keys(item.answers).sort());
    }
  });
});
