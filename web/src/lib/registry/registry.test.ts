import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import {
  CHECKED,
  MENU,
  MODELS,
  canMake,
  canonicalModelName,
  defaultModel,
  freeTierModel,
  getModel,
  isModelId,
  liveModel,
  staleEntries,
} from './index';
import { modelBlock, START, END } from '../../../../skill/scripts/models';

const REPO = join(import.meta.dir, '..', '..', '..', '..');
const TODAY = new Date();

describe('registry rows', () => {
  test('ids are unique and slug-shaped', () => {
    const ids = MODELS.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  test('labels are unique', () => {
    const labels = MODELS.map((m) => m.label.toLowerCase());
    expect(new Set(labels).size).toBe(labels.length);
  });

  test('every current model has an official source link, a release date field and a checked date', () => {
    for (const m of MENU) {
      expect(m.source, m.id).toMatch(/^https:\/\//);
      expect(m.checked, m.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(m.released === null || /^\d{4}-\d{2}(-\d{2})?$/.test(m.released), m.id).toBe(true);
      expect(m.apiId === null || m.apiId.length > 0, m.id).toBe(true);
    }
  });

  test('every current model has at least one official example, each with a link', () => {
    for (const m of MENU) {
      expect(m.examples.length, m.id).toBeGreaterThan(0);
      for (const e of m.examples) {
        expect(e.prompt.trim().length, m.id).toBeGreaterThan(10);
        expect(e.url, m.id).toMatch(/^https:\/\//);
      }
    }
  });

  test('retired models point at a current model, or at nothing', () => {
    for (const m of MODELS.filter((x) => x.status === 'retired')) {
      if (m.replacedBy) {
        expect(isModelId(m.replacedBy), m.id).toBe(true);
        expect(getModel(m.replacedBy).status, m.id).toBe('current');
      }
      expect(liveModel(m.id)?.status ?? 'current').toBe('current');
    }
  });

  test('retired models stay readable but never show in a menu', () => {
    for (const m of MODELS.filter((x) => x.status === 'retired')) {
      expect(getModel(m.id).label.length).toBeGreaterThan(0);
      expect(MENU.some((x) => x.id === m.id)).toBe(false);
    }
  });

  test('a checked date older than 60 days fails this test', () => {
    // Re-check the sources and bump `checked` in models.ts. That is the job this test exists to force.
    const stale = staleEntries(TODAY, 60).map((m) => `${m.id} (${m.checked})`);
    expect(stale).toEqual([]);
  });

  test('staleEntries notices an old date', () => {
    const later = new Date(Date.parse(CHECKED) + 61 * 86_400_000);
    expect(staleEntries(later, 60).length).toBe(MENU.length);
    expect(staleEntries(new Date(Date.parse(CHECKED) + 59 * 86_400_000), 60).length).toBe(0);
  });

  test('exactly one model carries the free tier, and it can make', () => {
    expect(MODELS.filter((m) => m.freeTier && m.status === 'current').length).toBe(1);
    expect(canMake(freeTierModel())).toBe(true);
    expect(defaultModel('image').id).toBe(freeTierModel().id);
  });

  test('limits fit the defaults', () => {
    for (const m of MENU.filter((x) => x.kind === 'video')) {
      const d = m.defaults;
      if (d.aspectRatio) expect(m.limits.aspects, m.id).toContain(d.aspectRatio);
      if (d.duration) expect(m.limits.durations, m.id).toContain(d.duration);
      if (d.resolution) expect(m.limits.resolutions, m.id).toContain(d.resolution);
    }
  });

  test('old names from saved work still resolve', () => {
    expect(canonicalModelName('Nano Banana Pro')).toBe(getModel('nano-banana').label);
    expect(canonicalModelName('GPT-4o Image')).toBeTruthy();
  });
});

describe('one copy of every model name', () => {
  // Places allowed to hold a model name: the registry, tests, blog posts, the
  // upstream-repo credit list, generated asset names, data files and docs.
  const ALLOW = [
    ['web', 'src', 'lib', 'registry'],
    ['web', 'src', 'lib', 'blog'],
    ['web', 'src', 'lib', 'source-licenses'],
    ['web', 'src', 'components', 'hero', 'holo-cards-manifest'],
    ['web', 'src', 'data'],
    ['web', 'scripts'],
    ['web', 'public'],
  ].map((p) => p.join(sep));

  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      if (name === 'node_modules' || name === '.next' || name.startsWith('.')) continue;
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)) files.push(p);
    }
  };
  for (const root of [join(REPO, 'web', 'src'), join(REPO, 'src'), join(REPO, 'skill', 'scripts')]) walk(root);

  const names = MODELS.flatMap((m) => [m.label, ...(m.aliases ?? [])]).filter((n) => n.length >= 4);
  const escaped = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const NAME = new RegExp(`(?<![\\w-])(${escaped.join('|')})(?![\\w-])`, 'i');

  test('no file outside the allowlist types a model label or alias', () => {
    const hits: string[] = [];
    for (const f of files) {
      const rel = relative(REPO, f);
      if (ALLOW.some((a) => rel.startsWith(a))) continue;
      const lines = readFileSync(f, 'utf8').split('\n');
      lines.forEach((line, i) => {
        // Comment lines may name a model when explaining history.
        if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
        const m = line.match(NAME);
        if (m) hits.push(`${rel}:${i + 1} ${m[1]}`);
      });
    }
    expect(hits).toEqual([]);
  });

  test('no second list of api ids', () => {
    const ids = MODELS.map((m) => m.apiId).filter((x): x is string => !!x && x.length > 8);
    const hits: string[] = [];
    for (const f of files) {
      const rel = relative(REPO, f);
      if (ALLOW.some((a) => rel.startsWith(a))) continue;
      const text = readFileSync(f, 'utf8');
      for (const id of ids) if (text.includes(`'${id}'`) || text.includes(`"${id}"`)) hits.push(`${rel} ${id}`);
    }
    expect(hits).toEqual([]);
  });

  test('every generate route folder is a registry id that can make, and every wired model has a route', () => {
    const dir = join(REPO, 'web', 'src', 'app', 'api', 'generate');
    const routes = readdirSync(dir).filter((n) => statSync(join(dir, n)).isDirectory());
    for (const r of routes) {
      expect(isModelId(r), r).toBe(true);
      expect(canMake(getModel(r)), r).toBe(true);
    }
    for (const m of MENU.filter((x) => x.access.via !== 'none')) expect(routes, m.id).toContain(m.id);
  });
});

describe('skill file', () => {
  test('the model block in SKILL.md matches the registry', () => {
    const text = readFileSync(join(REPO, 'skill', 'SKILL.md'), 'utf8');
    const a = text.indexOf(START);
    const b = text.indexOf(END) + END.length;
    expect(a).toBeGreaterThan(-1);
    expect(text.slice(a, b)).toBe(modelBlock());
  });
});
