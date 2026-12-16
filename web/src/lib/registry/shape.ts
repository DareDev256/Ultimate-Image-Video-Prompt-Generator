/**
 * Each model's own prompt shape, built from the rules in the registry and
 * nothing else. Pure functions, no framework imports: the web studio, the CLI
 * and the tests all call these.
 *
 * Two jobs:
 *  - compose: put parts (subject, action, sound...) into the order and the
 *    marks the maker documents for that model.
 *  - check: read a finished prompt and say what the maker's rules would
 *    change. A check never rewrites the text.
 */
import type { ModelEntry, PromptPart } from './types';

export interface Shot {
  text: string;
  /** Length in whole seconds. */
  seconds: number;
}

export interface Dialogue {
  speaker: string;
  line: string;
}

export interface Parts {
  subject?: string;
  action?: string;
  scene?: string;
  light?: string;
  style?: string;
  camera?: string;
  sound?: string;
  /** Words to draw in the picture. Each is quoted. */
  text?: readonly string[];
  dialogue?: readonly Dialogue[];
  /** Things to leave out. */
  avoid?: readonly string[];
  /** Timed shots. When set they replace subject, action and scene. */
  shots?: readonly Shot[];
}

export interface Composed {
  text: string;
  /** Plain notes on anything the model's rules made us change or drop. */
  notes: string[];
}

const DEFAULT_ORDER: Record<'image' | 'video', readonly PromptPart[]> = {
  image: ['subject', 'action', 'scene', 'light', 'style', 'camera', 'text'],
  video: ['subject', 'action', 'scene', 'light', 'style', 'camera', 'sound'],
};

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const stripEnd = (s: string) => s.trim().replace(/[.\s]+$/, '');
const sentence = (s: string) => (s.trim() ? `${stripEnd(s)}.` : '');

const KIND_WORD: Record<string, string> = { image: 'Image', video: 'Video', audio: 'Audio', element: 'Element', voice: 'Voice' };
const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];

/** How this model names reference number `n` (1-based) of a kind. */
export function refTag(m: ModelEntry, kind: 'image' | 'video' | 'audio' | 'element', n: number): string {
  const r = m.rules.references;
  if (!r) return '';
  const word = KIND_WORD[kind];
  if (r.style === 'at-number') return `@${word}${n}`;
  if (r.style === 'word-number') return `${r.lower ? word.toLowerCase() : word} ${n}`;
  return `the ${ORDINAL[n - 1] ?? `${n}th`} ${word.toLowerCase()}`;
}

/** One spoken line, written the way the maker says to write it. */
export function dialogueLine(m: ModelEntry, d: Dialogue): string {
  const line = d.line.trim().replace(/^["“']|["”']$/g, '');
  switch (m.rules.audio.dialogue) {
    case 'says-quoted':
      return `${d.speaker.trim()} says: "${line}"`;
    case 'name-quoted':
      return `${d.speaker.trim()} says, "${line}"`;
    default:
      return '';
  }
}

const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

/** Timed shots inside one prompt. Models with no documented marks get plain ordered prose. */
export function timelineText(m: ModelEntry, shots: readonly Shot[]): Composed {
  const notes: string[] = [];
  const style = m.rules.timeline;
  let at = 0;
  const lines: string[] = [];
  shots.forEach((shot, i) => {
    const from = at;
    const to = at + Math.max(1, Math.round(shot.seconds));
    at = to;
    const body = sentence(shot.text);
    if (style === 'seconds-range') lines.push(`${from}-${to} seconds: ${body}`);
    else if (style === 'clock-range') lines.push(`(${mmss(from)} - ${mmss(to)}) ${body}`);
    else if (style === 'bracket-range') lines.push(`[${from}-${to}s] ${body}`);
    else lines.push(i === 0 ? body : `Then ${body[0].toLowerCase()}${body.slice(1)}`);
  });
  if (!style && shots.length > 1) {
    notes.push(`${m.label} documents no shot marks, so the shots are written as one ordered paragraph.`);
  }
  const joiner = style === 'prose' || !style ? ' ' : '\n';
  return { text: lines.join(joiner), notes };
}

/** What to leave out, in the model's own style. Empty when the maker documents no way. */
export function avoidText(m: ModelEntry, items: readonly string[]): Composed {
  const list = items.map((s) => stripEnd(s)).filter(Boolean);
  if (list.length === 0) return { text: '', notes: [] };
  switch (m.rules.avoid) {
    case 'inline-no':
      return { text: sentence(`No ${list.join(', no ')}`), notes: [] };
    case 'avoid-line':
      return { text: sentence(`Avoid: ${list.join(', ')}`), notes: [] };
    case 'positive-list':
      return { text: sentence(`Without: ${list.join(', ')}`), notes: [] };
    default:
      return {
        text: '',
        notes: [
          `${m.label} has no way to leave things out. Say what you want instead of ${list.join(', ')}.`,
        ],
      };
  }
}

/** Compose a whole prompt from parts, in this model's order and marks. */
export function composePrompt(m: ModelEntry, parts: Parts): Composed {
  const notes: string[] = [];
  const out: string[] = [];
  const order = m.rules.order.length ? m.rules.order : DEFAULT_ORDER[m.kind];

  if (parts.shots?.length) {
    const t = timelineText(m, parts.shots);
    notes.push(...t.notes);
    out.push(t.text);
  }

  for (const part of order) {
    if (part === 'text') {
      const words = (parts.text ?? []).map((w) => w.trim()).filter(Boolean);
      if (words.length === 0) continue;
      if (!m.rules.quotedText) notes.push(`${m.label} gives no rule for drawn words; they are quoted anyway.`);
      out.push(sentence(`Text reading ${words.map((w) => `"${w}"`).join(' and ')}`));
      continue;
    }
    if (parts.shots?.length && (part === 'subject' || part === 'action' || part === 'scene')) continue;
    if (part === 'sound') {
      if (!m.rules.audio.native) {
        if (parts.sound || parts.dialogue?.length) notes.push(`${m.label} makes no sound. Sound and speech were left out.`);
        continue;
      }
      const spoken = (parts.dialogue ?? []).map((d) => dialogueLine(m, d)).filter(Boolean);
      const sound = parts.sound?.trim();
      const closing = m.rules.audio.closingLine;
      if (sound) out.push(sentence(closing ? `${closing} ${sound}` : cap(sound)));
      for (const s of spoken) out.push(sentence(s));
      continue;
    }
    const value = parts[part];
    if (typeof value === 'string' && value.trim()) out.push(sentence(cap(value.trim())));
  }

  const avoid = avoidText(m, parts.avoid ?? []);
  notes.push(...avoid.notes);
  if (avoid.text) out.push(avoid.text);

  return { text: out.filter(Boolean).join(m.rules.timeline && m.rules.timeline !== 'prose' && parts.shots?.length ? '\n' : ' '), notes };
}

export interface Issue {
  level: 'warn' | 'tip';
  /** Plain words, one line. */
  text: string;
}

/** Rough token count: one token per four characters, the maker rule of thumb. */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

const TAG_AT = /@(image|video|audio|element|voice)\s?(\d+)/gi;
const TAG_WORD = /\b(image|video|audio)\s(\d+)\b/gi;
const NEGATION = /\b(no|don't|dont|do not|never|without|avoid)\b/i;
const SOUND_WORDS =
  /\b(sound|sounds|hear|heard|audio|music|score|song|says|said|whisper|whispers|shout|shouts|voice|ambience|ambient|footsteps|echo|hum|hums|crash|crashes|roar|roars|silence|rain|wind|waves|crunch|crunching|hiss|hisses|murmur|murmurs)\b/i;

/** Read a finished prompt against this model's rules. Never rewrites it. */
export function checkPrompt(m: ModelEntry, text: string): Issue[] {
  const issues: Issue[] = [];
  const body = text.trim();
  if (!body) return issues;
  const r = m.rules;

  if (r.maxChars !== null && body.length > r.maxChars) {
    issues.push({ level: 'warn', text: `${m.label} reads ${r.maxChars.toLocaleString('en-US')} characters at most. This is ${body.length.toLocaleString('en-US')}.` });
  }
  if (r.maxTokens !== null && estimateTokens(body) > r.maxTokens) {
    issues.push({ level: 'warn', text: `${m.label} reads about ${r.maxTokens.toLocaleString('en-US')} tokens at most. This is about ${estimateTokens(body).toLocaleString('en-US')}.` });
  }

  const atTags = [...body.matchAll(TAG_AT)];
  const wordTags = r.references?.style === 'word-number' ? [...body.matchAll(TAG_WORD)] : [];
  if (!r.references && atTags.length > 0) {
    issues.push({ level: 'warn', text: `${m.label} takes no reference files, so ${atTags[0][0]} points at nothing.` });
  } else if (r.references?.style === 'natural' && atTags.length > 0) {
    issues.push({ level: 'tip', text: `${m.label} documents no @ tags. Say "the first image" in plain words.` });
  } else if (r.references) {
    const tags = r.references.style === 'at-number' ? atTags : wordTags;
    const top = tags.reduce((n, t) => Math.max(n, Number(t[2])), 0);
    if (r.references.max !== null && top > r.references.max) {
      issues.push({ level: 'warn', text: `${m.label} takes ${r.references.max} references at most. This names number ${top}.` });
    }
    if (r.references.style === 'at-number' && atTags.length === 0 && wordTags.length === 0 && /\b(image|video) \d\b/i.test(body)) {
      issues.push({ level: 'tip', text: `Name references like ${refTag(m, 'image', 1)} so ${m.label} can match them.` });
    }
    if (r.references.style === 'word-number' && atTags.length > 0) {
      issues.push({ level: 'tip', text: `${m.label} names references as "${refTag(m, 'image', 1)}", not with an @ tag.` });
    }
  }

  if ((r.avoid === 'positive-list' || r.avoid === 'positive-only') && NEGATION.test(body)) {
    issues.push({
      level: r.avoid === 'positive-list' ? 'warn' : 'tip',
      text:
        r.avoid === 'positive-list'
          ? `${m.label} misreads "no" and "don't". List what to leave out as plain nouns.`
          : `${m.label} works best when you say what you want, not what to avoid.`,
    });
  }

  if (r.audio.native && r.order.includes('sound') && !SOUND_WORDS.test(body)) {
    issues.push({ level: 'tip', text: `${m.label} makes sound with the picture. Say what we hear.` });
  }
  if (!r.audio.native && m.kind === 'video' && /\b(says|said|dialogue|sings)\b/i.test(body)) {
    issues.push({ level: 'warn', text: `${m.label} makes no sound, so spoken lines will not be heard.` });
  }
  if (r.quotedText && m.kind === 'image' && /\b(text|words|reads|reading|says|title)\b/i.test(body) && !/["“”]/.test(body)) {
    issues.push({ level: 'tip', text: `Put the exact words to draw in quotes so ${m.label} spells them as written.` });
  }
  return issues;
}
