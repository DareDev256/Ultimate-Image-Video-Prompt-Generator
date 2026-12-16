/**
 * Studio prompt box logic: how a tapped answer lands in the text, what gets
 * added when the prompt is sent, and how a shape maps onto each engine.
 * Pure functions, no browser APIs, so they run in tests and on the server.
 */
import type { ModelType } from '@/context/WizardContext';
import { MODEL_KIND } from '../models';
import { OPTIONS } from '../user-settings';
import { getModel } from '../registry';
import { LEAD, TAIL, soften, tapPhrase } from '../tap-questions';

export interface Shape {
  id: string;
  label: string;
  w: number;
  h: number;
}

export const SHAPES: Shape[] = [
  { id: '1:1', label: 'Square', w: 1, h: 1 },
  { id: '4:5', label: 'Portrait', w: 4, h: 5 },
  { id: '9:16', label: 'Tall', w: 9, h: 16 },
  { id: '3:2', label: 'Photo', w: 3, h: 2 },
  { id: '16:9', label: 'Wide', w: 16, h: 9 },
];

export const DEFAULT_SHAPE: Record<'image' | 'video', string> = { image: '1:1', video: '16:9' };

export function isShape(id: string | null | undefined): boolean {
  return SHAPES.some((s) => s.id === id);
}

/** Shapes an engine can make. Video routes only accept what their validators list. */
export function shapesFor(engine: ModelType): Shape[] {
  if (MODEL_KIND[engine] === 'image') return SHAPES;
  const allowed = (OPTIONS[engine].aspectRatio ?? ['16:9']) as readonly string[];
  return SHAPES.filter((s) => allowed.includes(s.id));
}

/** Keep the shape when the new engine can make it, otherwise fall to that engine's first. */
export function coerceShape(engine: ModelType, shape: string): string {
  const ok = shapesFor(engine);
  if (ok.some((s) => s.id === shape)) return shape;
  const fallback = DEFAULT_SHAPE[MODEL_KIND[engine]];
  return ok.some((s) => s.id === fallback) ? fallback : ok[0].id;
}

const stripEnd = (s: string) => s.trim().replace(/[.\s]+$/, '');
const finish = (s: string) => (s ? `${s}.` : '');

/**
 * Put a tapped answer into the prompt text.
 *
 * The text is the prompt: there is no hidden second copy. A new answer is
 * appended as its clause ("lit by …"); changing an answer swaps the old words
 * where they sit; clearing one removes its clause. If the person has since
 * typed over the old answer, the new one is appended instead of guessing.
 */
export function applyAnswer(text: string, key: string, prev: string | undefined, next: string): string {
  const body = stripEnd(text);
  const was = prev?.trim() ?? '';
  const now = next.trim();

  if (was) {
    const at = body.toLowerCase().indexOf(was.toLowerCase());
    if (at >= 0) {
      if (now) {
        return finish(body.slice(0, at) + soften(now, at === 0) + body.slice(at + was.length));
      }
      let a = at;
      let b = at + was.length;
      const lead = LEAD[key] ?? '';
      if (lead && body.slice(Math.max(0, a - lead.length), a).toLowerCase() === lead) a -= lead.length;
      const tail = TAIL[key] ?? '';
      if (tail && body.slice(b, b + tail.length).toLowerCase() === tail) b += tail.length;
      const before = body.slice(0, a).replace(/[,\s]+$/, '');
      const after = body.slice(b).replace(/^[,\s]+/, '');
      return finish(before && after ? `${before}, ${after}` : before || after);
    }
  }

  if (!now) return text;
  if (!body) return finish(tapPhrase(key, now, true));
  if (key === 'subject.description') return finish(`${now}, ${soften(body, false)}`);
  return finish(`${body}, ${tapPhrase(key, now, false)}`);
}

/** The answers whose words are still in the text. An answer typed over is no longer set. */
export function liveAnswers(text: string, answers: Record<string, string>): Record<string, string> {
  const hay = text.toLowerCase();
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(answers)) {
    if (value && hay.includes(value.trim().toLowerCase())) out[key] = value;
  }
  return out;
}

export interface Draft {
  text: string;
  engine: ModelType;
  shape: string;
  /** Phrase of the chosen look, if any. */
  lookPhrase?: string;
}

/** What the studio adds to the typed text when it sends or copies, in order. */
export function additions(draft: Draft): string[] {
  const out: string[] = [];
  const text = draft.text.toLowerCase();
  if (draft.lookPhrase && !text.includes(draft.lookPhrase.toLowerCase())) {
    out.push(draft.lookPhrase[0].toUpperCase() + draft.lookPhrase.slice(1));
  }
  // Image engines read the shape from the words; video engines take it as a setting.
  if (MODEL_KIND[draft.engine] === 'image' && !/aspect ratio/i.test(draft.text)) {
    out.push(`Aspect ratio ${draft.shape}`);
  }
  return out;
}

/** The prompt as sent and copied: the text, then the look, then the shape. */
export function finalPrompt(draft: Draft): string {
  const body = stripEnd(draft.text);
  if (!body) return '';
  return [body, ...additions(draft)].map((s) => `${s}.`).join(' ');
}

const OPENAI_SIZE: Record<string, string> = {
  '1:1': '1024x1024',
  '4:5': '1024x1536',
  '9:16': '1024x1536',
  '3:2': '1536x1024',
  '16:9': '1536x1024',
};

/**
 * The shape as the settings each generate route already accepts. Nothing here
 * widens what a route takes; a shape a route cannot make is left out.
 */
export function shapeParams(engine: ModelType, shape: string): Record<string, string> {
  if (getModel(engine).access.via === 'openai') return OPENAI_SIZE[shape] ? { size: OPENAI_SIZE[shape] } : {};
  if (MODEL_KIND[engine] === 'video') {
    return shapesFor(engine).some((s) => s.id === shape) ? { aspectRatio: shape } : {};
  }
  return {};
}
