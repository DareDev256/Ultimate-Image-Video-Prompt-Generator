import './test-app-root';
import { describe, expect, test } from 'bun:test';
import { ENGINE_PAGES, NEEDS_UPLOAD, buildEnginePage, eligible, loadEnginePage } from './engine-pages';
import { loadImagePrompts } from './prompt-data';
import { SOURCE_LICENSES } from '@/lib/source-licenses';
import held from '@/data/held-images.json';

const HELD_IDS = new Set(Object.keys(held.prompts).map(Number));

describe('engine landing pages', () => {
  test('each slug is its search phrase, hyphenated (named from autocomplete, never coined)', () => {
    for (const c of ENGINE_PAGES) expect(c.slug).toBe(c.query.replace(/ /g, '-'));
  });

  test('every page builds above its floor, and every prompt it shows passes every rule', () => {
    for (const c of ENGINE_PAGES) {
      const d = loadEnginePage(c.slug);
      expect(d.count).toBeGreaterThanOrEqual(c.minPrompts);
      const shown = [...d.uses.flatMap((u) => u.examples), ...d.newest];
      expect(shown.length).toBeGreaterThan(20);
      for (const p of shown) {
        expect(SOURCE_LICENSES[p.repo]?.reusable).toBe(true);
        expect(p.by.length).toBeGreaterThan(0);
        expect(p.byUrl).toMatch(/^https?:\/\//);
        expect(NEEDS_UPLOAD.test(p.text)).toBe(false);
        expect(HELD_IDS.has(p.id)).toBe(false);
        expect(p.image).toBeTruthy();
      }
    }
  });

  test('no prompt from a no-licence repo reaches a landing page, though the library holds them', () => {
    const all = loadImagePrompts();
    const unlicensed = all.filter((p) => SOURCE_LICENSES[p.origin?.repo ?? '']?.reusable === false);
    expect(unlicensed.length).toBeGreaterThan(0);
    for (const c of ENGINE_PAGES) {
      expect(eligible(c, all).filter((p) => !SOURCE_LICENSES[p.repo]?.reusable)).toEqual([]);
    }
  });

  test('held prompt ids are never eligible on any page', () => {
    const all = loadImagePrompts();
    for (const c of ENGINE_PAGES) {
      expect(eligible(c, all).filter((p) => HELD_IDS.has(p.id)).map((p) => p.id)).toEqual([]);
    }
    // the hold list is not vacuous: those ids are real library prompts
    const ids = new Set(all.map((p) => Number(p.id)));
    for (const id of HELD_IDS) expect(ids.has(id)).toBe(true);
  });

  test('a page under its floor refuses to build instead of shipping thin', () => {
    const c = { ...ENGINE_PAGES[1], minPrompts: 100_000 };
    expect(() => buildEnginePage(c, loadImagePrompts(), [])).toThrow(/refusing to build a thin page/);
  });

  test('the upload rule catches the phrasings found in the library, and not ordinary prompts', () => {
    for (const s of [
      'Use the facial features from the uploaded reference image.',
      'Using this portrait, create a diagram-first personal color analysis.',
      'Create a personal color analysis using this picture.',
      'Using the attached object, recreate it as identically as possible.',
      'Exact ref face: same structure, skin tone.',
    ])
      expect(NEEDS_UPLOAD.test(s)).toBe(true);
    for (const s of ['A weathered fisherman mending nets at dawn, 85mm lens.', 'Premium liquid glass Bento grid product infographic.'])
      expect(NEEDS_UPLOAD.test(s)).toBe(false);
  });

  test('the Nano Banana Pro page leads with the explained cards; GPT-Image-2 has none to show', () => {
    const nano = loadEnginePage('nano-banana-pro-prompts');
    expect(nano.cards.length).toBeGreaterThan(50);
    expect(nano.cardGroups.reduce((n, g) => n + g.cards.length, 0)).toBe(nano.cards.length);
    expect(loadEnginePage('gpt-image-2-prompts').cards).toEqual([]);
  });
});
