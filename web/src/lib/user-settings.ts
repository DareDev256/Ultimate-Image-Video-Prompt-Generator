/**
 * User-tunable defaults persisted to `localStorage`.
 *
 * The app already stores per-provider API keys under `<id>ApiKey`. This module
 * adds *generation defaults* — size/quality/aspect/duration/audio — that the
 * wizard and quick mode read at submit-time so users don't have to re-pick
 * every shoot.
 *
 * All values are best-effort: a missing or malformed entry falls back to the
 * provider default. Server-side routes still validate inputs — settings are
 * just convenience.
 */

import type { ModelType } from '@/context/WizardContext';
import { MODELS, type ModelLimits } from '@/lib/registry';

/** localStorage key namespace. Bump if shape changes incompatibly. */
const STORAGE_KEY = 'uipg.user-settings.v1';

/* ─── Image-model defaults ─── */
export interface ImageModelDefaults {
  size: string;    // '1024x1024', '1536x1024', etc.
  quality: string; // model-specific, see the registry's `qualities`
}

/* ─── Video-model defaults ─── */
export interface VideoModelDefaults {
  aspectRatio: string;
  duration: number;        // seconds
  resolution?: string;     // '720p' / '1080p' / etc
  tier?: string;           // models with a fast tier
  generateAudio?: boolean; // models with a sound switch
}

export type ModelDefaults = ImageModelDefaults | VideoModelDefaults;

export interface UserSettings {
  defaults: Partial<Record<ModelType, ModelDefaults>>;
}

/** Per-model factory defaults, read from the registry. Used when nothing is in localStorage. */
export const FACTORY_DEFAULTS: Record<ModelType, ModelDefaults> = Object.fromEntries(
  MODELS.map((m) => [m.id, { ...m.defaults }]),
) as Record<ModelType, ModelDefaults>;

type OptionLists = Record<string, readonly (string | number | boolean)[]>;

/** Per-model UI option lists, read from the registry's limits. Same lists the generate routes check. */
export const OPTIONS: Record<ModelType, OptionLists> = Object.fromEntries(
  MODELS.map((m): [string, OptionLists] => {
    const l: ModelLimits = m.limits;
    const lists: OptionLists = {};
    if (m.kind === 'image') {
      if (l.sizes) lists.size = l.sizes;
      if (l.qualities) lists.quality = l.qualities;
    } else {
      lists.aspectRatio = l.aspects;
      if (l.durations.length) lists.duration = l.durations;
      if (l.resolutions.length) lists.resolution = l.resolutions;
      if (l.tiers) lists.tier = l.tiers;
      if (l.audioToggle) lists.generateAudio = [true, false];
    }
    return [m.id, lists];
  }),
) as Record<ModelType, OptionLists>;

export function loadSettings(): UserSettings {
  if (typeof window === 'undefined') return { defaults: {} };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { defaults: {} };
    const parsed = JSON.parse(raw) as UserSettings;
    return parsed?.defaults ? parsed : { defaults: {} };
  } catch {
    return { defaults: {} };
  }
}

export function saveSettings(s: UserSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // localStorage full or unavailable — silently fall back
  }
}

export function resetSettings(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(STORAGE_KEY);
}

/** Read the effective defaults for a model (user override → factory). */
export function getModelDefaults<T extends ModelDefaults = ModelDefaults>(model: ModelType): T {
  const stored = loadSettings();
  const userOverride = stored.defaults[model];
  return { ...(FACTORY_DEFAULTS[model] as T), ...(userOverride as T | undefined) };
}

/** Persist a partial update for one model. */
export function setModelDefaults(model: ModelType, patch: Partial<ModelDefaults>): void {
  const current = loadSettings();
  const next: UserSettings = {
    ...current,
    defaults: {
      ...current.defaults,
      [model]: { ...FACTORY_DEFAULTS[model], ...current.defaults[model], ...patch },
    },
  };
  saveSettings(next);
}
