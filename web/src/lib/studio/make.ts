/**
 * One make request, shared by the workspace and the Factory. It sends the same
 * body the generate page sends, plus the shape where the route accepts one.
 * The server's own checks (key, free tier, rate limit) stay the authority.
 */
import type { ModelType } from '@/context/WizardContext';
import { modelHasFreeTier, readApiKey } from '@/lib/api-key-resolver';
import { MODEL_NAMES } from '@/lib/models';
import { getModelDefaults } from '@/lib/user-settings';
import { shapeParams } from './compose';

export interface MakeJob {
  prompt: string;
  engine: ModelType;
  shape: string;
}

export type MakeOutcome = { ok: true; media: string; usedFree: boolean } | { ok: false; error: string };

export async function requestMake(job: MakeJob, canUseFreeTier: boolean): Promise<MakeOutcome> {
  const apiKey = readApiKey(job.engine);
  const useFree = !apiKey && modelHasFreeTier(job.engine) && canUseFreeTier;
  if (!apiKey && !useFree) {
    return {
      ok: false,
      error: modelHasFreeTier(job.engine)
        ? 'Free pictures are used up for today. Add your own key in Keys, or come back tomorrow.'
        : `${MODEL_NAMES[job.engine]} needs your own key. Add it in Keys.`,
    };
  }
  try {
    const res = await fetch(`/api/generate/${job.engine}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: job.prompt,
        apiKey: apiKey || undefined,
        useFreeMode: useFree,
        ...getModelDefaults(job.engine),
        ...shapeParams(job.engine, job.shape),
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { imageUrl?: string; videoUrl?: string; error?: string };
    const media = data.imageUrl || data.videoUrl;
    if (!res.ok || !media) return { ok: false, error: data.error || 'Nothing came back. Try again.' };
    return { ok: true, media, usedFree: useFree };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Nothing came back. Try again.' };
  }
}

/** Run jobs a few at a time, in order. */
export async function runPool<T>(items: T[], width: number, work: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const lane = async () => {
    while (next < items.length) await work(items[next++]);
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(width, items.length)) }, lane));
}
