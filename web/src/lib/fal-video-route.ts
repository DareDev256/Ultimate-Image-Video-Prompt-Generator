/**
 * One route factory for every video model that runs through fal.ai.
 *
 * The model's path, name, and allowed values come from the registry, so a new
 * fal model is a registry entry plus a three-line route file:
 *
 *   export const POST = createFalVideoRoute('seedance-2-5', { durationAs: 'string' });
 *
 * Request shape: { prompt, apiKey, duration?, aspectRatio?, resolution?, tier?, generateAudio? }
 * Anything outside the registry's limits for that model is a 400.
 *
 * These routes have not been called against the live API (no key, no spend in
 * the build that added them). Input names come from the fal pages recorded in
 * the registry's `source` links.
 */

import { NextRequest, NextResponse } from 'next/server';
import { validatePrompt, validateApiKey } from '@/lib/validation';
import { falQueueGenerate, FalQueueError } from '@/lib/fal-queue';
import { getModel } from '@/lib/registry';

interface FalVideoOutput {
  video?: { url: string };
  seed?: number;
}

export interface FalRouteOptions {
  /** How fal wants the length: 8, "8" or "8s". */
  durationAs?: 'number' | 'string' | 'seconds';
  /** Send generate_audio. Off for models where sound is always on. */
  sendAudioFlag?: boolean;
  /** Longest wait, in poll attempts of 5 seconds. */
  maxAttempts?: number;
}

export function createFalVideoRoute(modelId: string, opts: FalRouteOptions = {}) {
  const model = getModel(modelId);
  if (model.access.via !== 'fal') throw new Error(`${modelId} is not a fal model`);
  const access = model.access;
  const { limits, defaults } = model;

  const fail = (what: string, allowed: readonly (string | number)[]) =>
    NextResponse.json({ error: `Invalid ${what}. Must be one of: ${allowed.join(', ')}` }, { status: 400 });

  return async function POST(request: NextRequest) {
    try {
      const body = (await request.json()) as Record<string, unknown>;

      const promptResult = validatePrompt(body.prompt);
      if (!promptResult.valid) return promptResult.error;
      const keyResult = validateApiKey(body.apiKey);
      if (!keyResult.valid) return keyResult.error;

      const duration = body.duration ?? defaults.duration;
      const aspectRatio = body.aspectRatio ?? defaults.aspectRatio;
      const resolution = body.resolution ?? defaults.resolution;
      const tier = body.tier ?? defaults.tier ?? 'pro';
      const generateAudio = body.generateAudio ?? defaults.generateAudio ?? true;

      if (typeof duration !== 'number' || !limits.durations.includes(duration)) return fail('duration', limits.durations);
      if (typeof aspectRatio !== 'string' || !limits.aspects.includes(aspectRatio)) return fail('aspect ratio', limits.aspects);
      if (typeof resolution !== 'string' || !limits.resolutions.includes(resolution)) return fail('resolution', limits.resolutions);
      if (limits.tiers && (typeof tier !== 'string' || !limits.tiers.includes(tier))) return fail('tier', limits.tiers);
      if (typeof generateAudio !== 'boolean') return NextResponse.json({ error: 'generateAudio must be true or false' }, { status: 400 });

      const path = tier === 'fast' && access.fastPath ? access.fastPath : access.path;
      const input: Record<string, unknown> = {
        prompt: promptResult.sanitized,
        duration:
          opts.durationAs === 'seconds' ? `${duration}s` : opts.durationAs === 'string' ? String(duration) : duration,
        aspect_ratio: aspectRatio,
        resolution,
      };
      if (opts.sendAudioFlag !== false && limits.audioToggle) input.generate_audio = generateAudio;

      const { output, requestId } = await falQueueGenerate<Record<string, unknown>, FalVideoOutput>({
        model: path,
        apiKey: keyResult.key,
        input,
        maxAttempts: opts.maxAttempts,
      });

      const videoUrl = output.video?.url;
      if (!videoUrl) return NextResponse.json({ error: 'No video URL in response' }, { status: 502 });

      return NextResponse.json({
        videoUrl,
        taskId: requestId,
        duration,
        seed: output.seed,
        model: tier === 'fast' && access.fastPath ? `${model.label} Fast` : model.label,
        hasAudio: limits.audioToggle ? generateAudio : true,
      });
    } catch (error) {
      if (error instanceof FalQueueError) {
        return NextResponse.json({ error: error.publicMessage }, { status: error.status });
      }
      console.error(`${model.label} generation error:`, error);
      return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
  };
}
