/**
 * Server-side loader for the studio home and workspace: reads picture sizes
 * from the PNG headers so every tile reserves its space before it loads.
 */
import { openSync, readSync, closeSync } from 'node:fs';
import { join } from 'node:path';
import spec from '@/data/studio-apps.json';
import looksData from '@/data/studio-looks.json';
import { loadSwipeCards } from './swipe-cards';
import { isHeldImage } from '../held-images';
import {
  buildApps,
  buildJobs,
  type JobSpec,
  type StudioApp,
  type StudioJob,
  type StudioLook,
} from '../studio/apps';
import { imageSize } from '../studio/image-size';
import type { VaryAxis } from '../studio/factory';

export const STUDIO_LOOKS = looksData as StudioLook[];

/** Pixel size of a picture under /public. The size sits in the first 64 KB of both formats we ship. */
export function publicImageSize(image: string): { w: number; h: number } {
  const fd = openSync(join(process.cwd(), 'public', image), 'r');
  try {
    const buf = Buffer.alloc(65536);
    const n = readSync(fd, buf, 0, buf.length, 0);
    return imageSize(buf.subarray(0, n));
  } finally {
    closeSync(fd);
  }
}

let cache: StudioApp[] | null = null;

export function loadStudioApps(): StudioApp[] {
  if (cache) return cache;
  const apps = buildApps(spec.jobs as JobSpec[], {
    cards: loadSwipeCards(),
    looks: STUDIO_LOOKS,
    size: publicImageSize,
  });
  const held = apps.find((a) => isHeldImage(a.image));
  if (held) throw new Error(`studio app "${held.id}" uses a held image`);
  cache = apps;
  return cache;
}

export function loadStudioJobs(): StudioJob[] {
  return buildJobs(spec.jobs as JobSpec[], loadStudioApps());
}

export interface StudioFlow {
  id: string;
  title: string;
  line: string;
  image: string;
  w: number;
  h: number;
  kind: 'image' | 'video';
  shape: string;
  subject: string;
  picks: string[];
  look: string;
  shot: Record<string, string>;
  vary: VaryAxis;
  count: number;
}

export function loadStudioFlows(): StudioFlow[] {
  const apps = loadStudioApps();
  return spec.flows.map((flow) => {
    const { art, ...rest } = flow;
    const look = STUDIO_LOOKS.find((l) => l.id === art);
    const app = apps.find((a) => a.id === art);
    const pic = look ?? app;
    if (!pic) throw new Error(`flow "${flow.id}" names art "${art}" that is not a tile`);
    return { ...rest, image: pic.image, w: pic.w, h: pic.h } as StudioFlow;
  });
}
