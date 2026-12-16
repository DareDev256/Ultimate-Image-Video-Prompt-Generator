/**
 * Factory: five steps (subject, look, shot, variations, set) that write a
 * batch of prompts. One step is varied across the batch; everything else is
 * held, so the set shows what that one choice does.
 */
import { tapQuestions, tapSentence } from '../tap-questions';

export type VaryAxis =
  | 'lighting.source'
  | 'camera.lens'
  | 'environment.location'
  | 'color.grade'
  | 'motion.camera';

export const VARY_LABELS: Record<VaryAxis, string> = {
  'lighting.source': 'Light',
  'camera.lens': 'Lens',
  'environment.location': 'Place',
  'color.grade': 'Colour',
  'motion.camera': 'Camera move',
};

export const COUNTS = [4, 6, 8] as const;

export interface FactoryInput {
  subject: string;
  /** The chosen look's phrase; empty for none. */
  lookPhrase: string;
  /** Held answers for the shot, keyed like the wizard's fields. */
  shot: Record<string, string>;
  vary: VaryAxis;
  count: number;
  kind: 'image' | 'video';
}

/** The axes an image or video set can vary. Camera move only exists for video. */
export function varyAxes(kind: 'image' | 'video'): VaryAxis[] {
  const all: VaryAxis[] = ['lighting.source', 'camera.lens', 'environment.location', 'color.grade'];
  return kind === 'video' ? ['motion.camera', ...all] : all;
}

/**
 * The values one axis takes across the set: the held answer first (so the
 * person's own choice is always in the batch), then the guided options.
 */
export function variationValues(axis: VaryAxis, count: number, kind: 'image' | 'video', held?: string): string[] {
  const question = tapQuestions(kind).find((q) => q.key === axis);
  if (!question) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of [held?.trim() ?? '', ...question.options]) {
    const k = value.toLowerCase();
    if (!value || seen.has(k)) continue;
    seen.add(k);
    out.push(value);
    if (out.length === count) break;
  }
  return out;
}

export interface SetItem {
  /** The value this version changed. */
  label: string;
  prompt: string;
  /** The sentence before the look is added, and the answers it was built from: what Create's box needs to keep the chips live. */
  sentence: string;
  answers: Record<string, string>;
}

/** The batch. Empty until there is a subject: a set of shots of nothing teaches nothing. */
export function buildSet(input: FactoryInput): SetItem[] {
  const subject = input.subject.trim();
  if (!subject) return [];
  const questions = tapQuestions(input.kind);
  const look = input.lookPhrase.trim();
  return variationValues(input.vary, input.count, input.kind, input.shot[input.vary]).map((value) => {
    const answers = { ...input.shot, 'subject.description': subject, [input.vary]: value };
    const sentence = tapSentence(questions, answers).map((p) => p.text).join('');
    return {
      label: value,
      prompt: look ? `${sentence} ${look[0].toUpperCase()}${look.slice(1)}.` : sentence,
      sentence,
      answers,
    };
  });
}

/** A stable id for one version, so a made picture can follow its prompt into Create. */
export function setItemId(prompt: string, engine: string, shape: string): string {
  let h = 5381;
  for (const ch of `${engine}|${shape}|${prompt}`) h = ((h << 5) + h + ch.codePointAt(0)!) >>> 0;
  return `f${h.toString(36)}${prompt.length.toString(36)}`;
}

/**
 * Which of a batch can be made now. With a key, all of them. On the free tier,
 * as many as are left today, in order; the rest are held and named.
 */
export function planBatch<T>(items: T[], budget: { hasKey: boolean; freeTier: boolean; remaining: number }): { run: T[]; held: T[] } {
  if (budget.hasKey) return { run: items, held: [] };
  if (!budget.freeTier) return { run: [], held: items };
  const n = Math.max(0, Math.min(items.length, Math.floor(budget.remaining)));
  return { run: items.slice(0, n), held: items.slice(n) };
}
