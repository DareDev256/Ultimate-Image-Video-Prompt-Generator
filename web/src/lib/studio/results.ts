/**
 * The workspace's results: a list, newest first. A result starts as a slate
 * (a written prompt), can be made (pending, then a picture or clip), and can
 * fail. Kept as a reducer so the rules are testable without a browser.
 */
import type { ModelType } from '@/context/WizardContext';

export type ResultStatus = 'slate' | 'making' | 'done' | 'failed';

export interface StudioResult {
  id: string;
  /** Take number, counted up for the life of the session list. */
  n: number;
  prompt: string;
  engine: ModelType;
  shape: string;
  kind: 'image' | 'video';
  score: number;
  status: ResultStatus;
  at: number;
  look?: string;
  title?: string;
  by?: { name: string; url: string };
  /** What was in the box when this take was written, so Reuse brings back the chips and the look, not flat text. */
  box?: { text: string; answers: Record<string, string>; lookId?: string };
  /** The Factory set this take came from, so the wall can keep the set together. */
  set?: { id: string; name: string };
  startedAt?: number;
  media?: string;
  error?: string;
}

export type NewResult = Omit<StudioResult, 'n' | 'status' | 'at'> & { at?: number };

export type ResultAction =
  | { type: 'add'; items: NewResult[]; now: number }
  | { type: 'start'; id: string; now: number }
  | { type: 'finish'; id: string; media: string }
  | { type: 'fail'; id: string; error: string }
  | { type: 'restore'; id: string; media: string }
  | { type: 'adopt'; id: string; media: string }
  | { type: 'remove'; id: string }
  | { type: 'load'; items: StudioResult[] };

export const MAX_RESULTS = 60;

export function reduceResults(state: StudioResult[], action: ResultAction): StudioResult[] {
  switch (action.type) {
    case 'add': {
      let n = state.reduce((max, r) => Math.max(max, r.n), 0);
      // Items arrive in reading order; the last one ends up on top with the highest take number.
      const seen = new Set(state.map((r) => r.id));
      const added = action.items
        .filter((item) => item.prompt.trim() && !seen.has(item.id) && seen.add(item.id))
        .map((item) => ({ ...item, n: ++n, status: 'slate' as const, at: item.at ?? action.now }));
      return [...added.reverse(), ...state].slice(0, MAX_RESULTS);
    }
    case 'start':
      return state.map((r) =>
        r.id === action.id && r.status !== 'making'
          ? { ...r, status: 'making', startedAt: action.now, error: undefined }
          : r,
      );
    case 'finish':
      return state.map((r) =>
        r.id === action.id && r.status === 'making' ? { ...r, status: 'done', media: action.media } : r,
      );
    case 'fail':
      return state.map((r) =>
        r.id === action.id && r.status === 'making' ? { ...r, status: 'failed', error: action.error } : r,
      );
    case 'restore':
      // A kept picture coming back after a reload. Only a finished result takes one.
      return state.map((r) => (r.id === action.id && r.status === 'done' && !r.media ? { ...r, media: action.media } : r));
    case 'adopt':
      // A picture made elsewhere (on a Factory card) arriving with its prompt.
      return state.map((r) =>
        r.id === action.id && (r.status === 'slate' || r.status === 'failed')
          ? { ...r, status: 'done', media: action.media, error: undefined }
          : r,
      );
    case 'remove':
      return state.filter((r) => r.id !== action.id);
    case 'load':
      return action.items.slice(0, MAX_RESULTS);
  }
}

/**
 * What goes to localStorage. Pictures come back from the server as data URLs
 * of a megabyte or more, which localStorage cannot hold, so they are left out
 * here and kept in IndexedDB by id. A result caught mid-make goes back to a
 * slate: the request died with the page.
 */
export function toStored(results: StudioResult[]): StudioResult[] {
  return results.map((r) => {
    const { media, startedAt, ...rest } = r;
    void startedAt;
    if (r.status === 'making') return { ...rest, status: 'slate' as const };
    return media && !media.startsWith('data:') ? { ...rest, media } : rest;
  });
}

/** Seconds a make usually takes, for the fill on a pending tile. An estimate, never a promise. */
export const TYPICAL_SECONDS: Record<'image' | 'video', number> = { image: 18, video: 90 };

/**
 * How full a pending tile is drawn, 0 to 1. Rises quickly, slows, and never
 * reaches the top on its own: only a finished picture completes it.
 */
export function fillFraction(elapsedMs: number, kind: 'image' | 'video'): number {
  const ms = Math.max(0, elapsedMs);
  const t = ms / 1000 / TYPICAL_SECONDS[kind];
  // A quick first step, so a tile is seen to start the moment it is pressed.
  return Math.min(0.94, 0.06 * Math.min(1, ms / 300) + 0.94 * (1 - Math.exp(-1.6 * t)));
}

export interface ResultRun {
  set?: { id: string; name: string };
  items: StudioResult[];
}

/** The wall in reading order: neighbours from one Factory set stay together, everything else runs loose. */
export function groupRuns(results: StudioResult[]): ResultRun[] {
  const runs: ResultRun[] = [];
  for (const r of results) {
    const last = runs[runs.length - 1];
    if (last && last.set?.id === r.set?.id) last.items.push(r);
    else runs.push({ set: r.set, items: [r] });
  }
  // The list is newest first; a set reads better in the order it was written.
  for (const run of runs) if (run.set) run.items.sort((a, b) => a.n - b.n);
  return runs;
}
