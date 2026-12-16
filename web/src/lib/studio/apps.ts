/**
 * Joins the curated tile list (src/data/studio-apps.json) to the prompts and
 * pictures already in the repo. Pure: the caller passes the data in, so the
 * same code runs on the server at build time and in tests.
 */
import type { ModelType } from '@/context/WizardContext';
import { defaultModel } from '@/lib/registry';
import type { SwipeCard } from '../swipe-types';
import { tapQuestions, tapSentence } from '../tap-questions';
import { SHAPES, coerceShape } from './compose';

export interface StudioLook {
  id: string;
  name: string;
  kind: string;
  image: string;
  w: number;
  h: number;
  phrase: string;
  answers: Record<string, string>;
}

/** What a tile needs to draw. Small on purpose: the home page ships dozens. */
export interface StudioTile {
  id: string;
  title: string;
  image: string;
  w: number;
  h: number;
  /** Creator credit for a borrowed prompt. */
  by?: string;
  /** Camera move the tile performs, for video apps. */
  move?: string;
}

/** What the workspace loads when a tile is pressed. */
export interface StudioApp extends StudioTile {
  job: string;
  engine: ModelType;
  shape: string;
  text: string;
  answers?: Record<string, string>;
  lookId?: string;
  byUrl?: string;
}

export interface JobSpec {
  id: string;
  label: string;
  line: string;
  items: { id: string; title: string; move?: string }[];
}

export interface StudioJob {
  id: string;
  label: string;
  line: string;
  tiles: StudioTile[];
}

/** The listed shape closest to a picture's own proportions. */
export function nearestShape(w: number, h: number): string {
  const ratio = w / h;
  let best = SHAPES[0];
  for (const s of SHAPES) {
    if (Math.abs(Math.log(s.w / s.h / ratio)) < Math.abs(Math.log(best.w / best.h / ratio))) best = s;
  }
  return best.id;
}

export interface AppSources {
  cards: SwipeCard[];
  looks: StudioLook[];
  /** Pixel size of a picture under /public, by its path. */
  size: (image: string) => { w: number; h: number };
}

/**
 * Every app, in page order. An id with no card or look behind it throws: a
 * tile that opens an empty workspace is worse than a failed build.
 */
export function buildApps(jobs: JobSpec[], src: AppSources): StudioApp[] {
  const cards = new Map(src.cards.map((c) => [c.id, c]));
  const looks = new Map(src.looks.map((l) => [l.id, l]));
  const out: StudioApp[] = [];

  for (const job of jobs) {
    for (const item of job.items) {
      const look = looks.get(item.id);
      const card = cards.get(item.id);
      if (look) {
        const kind = item.move ? 'video' : 'image';
        const engine = defaultModel(kind).id as ModelType;
        const answers = item.move ? { ...look.answers, 'motion.camera': item.move } : look.answers;
        out.push({
          id: item.move ? `move-${look.id.slice(5)}` : look.id,
          job: job.id,
          title: item.title,
          image: look.image,
          w: look.w,
          h: look.h,
          move: item.move,
          engine,
          shape: coerceShape(engine, nearestShape(look.w, look.h)),
          text: tapSentence(tapQuestions(kind), answers).map((p) => p.text).join(''),
          answers,
          lookId: look.id,
        });
      } else if (card) {
        const { w, h } = src.size(card.img);
        out.push({
          id: card.id,
          job: job.id,
          title: item.title,
          image: card.img,
          w,
          h,
          engine: defaultModel('image').id as ModelType,
          shape: nearestShape(w, h),
          text: card.full,
          by: card.by,
          byUrl: card.byUrl,
        });
      } else {
        throw new Error(`studio-apps.json lists "${item.id}" in "${job.id}", but no card or look has that id`);
      }
    }
  }

  const ids = new Set<string>();
  for (const app of out) {
    if (ids.has(app.id)) throw new Error(`studio app id "${app.id}" is listed twice`);
    ids.add(app.id);
  }
  return out;
}

export function toTile(app: StudioApp): StudioTile {
  const { id, title, image, w, h, by, move } = app;
  return { id, title, image, w, h, by, move };
}

export function buildJobs(jobs: JobSpec[], apps: StudioApp[]): StudioJob[] {
  return jobs.map((job) => ({
    id: job.id,
    label: job.label,
    line: job.line,
    tiles: apps.filter((a) => a.job === job.id).map(toTile),
  }));
}
