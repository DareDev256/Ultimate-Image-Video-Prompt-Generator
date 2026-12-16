/**
 * Maps a model id to the localStorage slot that holds its API key, and says
 * what to tell the person when the key is missing. All of it is read from the
 * model registry: a model's `access` says which provider key opens it.
 *
 * Every model reached through the same provider shares one slot, so one
 * paste unlocks all of them.
 */

import type { ModelType } from '@/context/WizardContext';
import { getModel, keySlotOf, MENU, joinNames } from '@/lib/registry';

/** Returns the localStorage key name where the relevant API key lives. */
export function apiKeyStorageSlot(model: ModelType): string {
  return keySlotOf(getModel(model)) ?? `${model}ApiKey`;
}

/** Reads the user's API key for the given model from localStorage (browser only). */
export function readApiKey(model: ModelType): string | null {
  if (typeof window === 'undefined') return null;
  if (!keySlotOf(getModel(model))) return null;
  return window.localStorage.getItem(apiKeyStorageSlot(model));
}

/** Whether this model supports the server-side free tier (no key required). */
export function modelHasFreeTier(model: ModelType): boolean {
  return getModel(model).freeTier === true;
}

/** Plain-words reason this model cannot be made right now, or null when it can. */
export function whyCannotMake(model: ModelType, canUseFreeTier: boolean): string | null {
  const m = getModel(model);
  if (m.status === 'retired') return `${m.label} is retired.`;
  if (m.access.via === 'none') return `${m.label} writes the prompt only. ${m.access.why}`;
  if (readApiKey(model)) return null;
  if (m.freeTier && canUseFreeTier) return null;
  if (m.freeTier) return 'The free tries are used up for today. Add your own key in Keys, or come back tomorrow.';
  const same = MENU.filter((x) => x.access.via === m.access.via).map((x) => x.label);
  return same.length > 1
    ? `${m.label} needs your own key. One key in Keys opens ${joinNames(same)}.`
    : `${m.label} needs your own key. Add it in Keys.`;
}
