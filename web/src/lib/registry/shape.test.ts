import { describe, expect, test } from 'bun:test';
import { MENU, MODELS, getModel } from './index';
import { checkPrompt, composePrompt, avoidText, dialogueLine, refTag, timelineText, estimateTokens } from './shape';

describe('official examples pass their own model rules', () => {
  for (const m of MENU) {
    for (const [i, e] of m.examples.entries()) {
      test(`${m.id} example ${i + 1}`, () => {
        // An excerpt may stop mid prompt, so length limits are not judged on it.
        const warns = checkPrompt(m, e.prompt).filter((x) => x.level === 'warn' && !(e.excerpt && /at most/.test(x.text)));
        expect(warns).toEqual([]);
      });
    }
  }
});

describe('compose follows each model order', () => {
  const parts = {
    subject: 'A fox in snow',
    action: 'trots toward the camera',
    scene: 'at dawn in a pine forest',
    light: 'soft pink light',
    style: 'filmed on 35mm',
    camera: 'slow dolly in',
    sound: 'snow crunching underfoot',
  };

  for (const m of MENU) {
    test(`${m.id} makes one clean prompt from the same parts`, () => {
      const c = composePrompt(m, parts);
      expect(c.text.length).toBeGreaterThan(20);
      expect(c.text).toContain('fox');
      expect(c.text).not.toMatch(/\bundefined\b|\[object/);
      // Composed output must not trip the model's own checks.
      expect(checkPrompt(m, c.text).filter((x) => x.level === 'warn')).toEqual([]);
    });
  }

  test('models without sound drop sound', () => {
    const silent = MENU.find((m) => m.kind === 'video' && !m.rules.audio.native);
    if (!silent) return;
    const c = composePrompt(silent, parts);
    expect(c.text).not.toContain('crunching');
  });

  test('image models never get sound', () => {
    for (const m of MENU.filter((x) => x.kind === 'image')) {
      expect(composePrompt(m, parts).text).not.toContain('crunching');
    }
  });

  test('drawn words are quoted', () => {
    for (const m of MENU.filter((x) => x.kind === 'image')) {
      expect(composePrompt(m, { subject: 'A poster', text: ['OPEN LATE'] }).text).toContain('"OPEN LATE"');
    }
  });
});

describe('marks that differ by model', () => {
  const withRefs = MENU.filter((m) => m.rules.references);
  test('reference tags follow the maker style', () => {
    for (const m of withRefs) {
      const tag = refTag(m, 'image', 1);
      if (m.rules.references!.style === 'at-number') expect(tag).toMatch(/^@Image ?1$/i);
      if (m.rules.references!.style === 'word-number') expect(tag).toMatch(/image 1/i);
    }
  });

  test('a tag beyond the limit is a warning', () => {
    const capped = withRefs.find((m) => m.rules.references!.max !== null && m.rules.references!.style === 'at-number');
    if (!capped) return;
    const over = `Use @Image${capped.rules.references!.max! + 1} as the face.`;
    expect(checkPrompt(capped, over).some((x) => x.level === 'warn')).toBe(true);
  });

  test('a model with no references flags an @ tag', () => {
    const none = MENU.find((m) => !m.rules.references);
    if (!none) return;
    expect(checkPrompt(none, 'Keep @Image1 in the corner.').some((x) => x.level === 'warn')).toBe(true);
  });

  test('negation warns where the maker says to list plain nouns', () => {
    const lists = MENU.filter((m) => m.rules.avoid === 'positive-list');
    for (const m of lists) {
      expect(checkPrompt(m, 'A street at night, no people, no cars').some((x) => x.level === 'warn')).toBe(true);
      const a = avoidText(m, ['people', 'cars']);
      expect(a.text).toBe('Without: people, cars.');
    }
  });

  test('dialogue is written the way the maker asks', () => {
    const talkers = MENU.filter((m) => m.rules.audio.dialogue !== 'none');
    expect(talkers.length).toBeGreaterThan(0);
    for (const m of talkers) {
      const line = dialogueLine(m, { speaker: 'The chef', line: 'Dinner is ready.' });
      expect(line).toContain('Dinner is ready.');
      expect(line).toContain('chef');
    }
    for (const m of MENU.filter((x) => x.rules.audio.dialogue === 'none')) {
      expect(dialogueLine(m, { speaker: 'The chef', line: 'Dinner is ready.' })).toBe('');
    }
  });

  test('timeline style writes seconds for models that take them', () => {
    for (const m of MENU.filter((x) => x.rules.timeline && x.rules.timeline !== 'prose')) {
      const style = m.rules.timeline;
      const t = timelineText(m, [
        { seconds: 3, text: 'A door opens.' },
        { seconds: 3, text: 'She steps out.' },
      ]);
      expect(t.text).toContain('A door opens.');
      expect(t.text).toContain('She steps out.');
      if (style === 'seconds-range') expect(t.text).toContain('3-6 seconds:');
      if (style === 'bracket-range') expect(t.text).toContain('[3-6s]');
    }
  });
});

describe('limits in the rules', () => {
  test('length checks fire past the limit and not before', () => {
    for (const m of MENU) {
      const r = m.rules;
      if (r.maxChars !== null) {
        expect(checkPrompt(m, 'a'.repeat(r.maxChars + 1)).some((x) => x.level === 'warn')).toBe(true);
        expect(checkPrompt(m, 'a quiet street at dawn').some((x) => /at most/.test(x.text))).toBe(false);
      }
    }
  });

  test('token estimate is one per four characters, rounded up', () => {
    expect(estimateTokens('abcd')).toBe(1);
    expect(estimateTokens('abcde')).toBe(2);
  });

  test('an empty prompt raises nothing', () => {
    for (const m of MODELS) expect(checkPrompt(m, '   ')).toEqual([]);
  });

  test('every video model that makes sound says so in its rules', () => {
    for (const m of MENU.filter((x) => x.kind === 'video' && x.limits.audioToggle)) {
      expect(getModel(m.id).rules.audio.native).toBe(true);
    }
  });
});
