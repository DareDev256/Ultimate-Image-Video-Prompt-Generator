import type { ModelType } from '@/context/WizardContext';
import { MENU, MODELS, getModel, isModelId, liveModel, type ModelId } from '@/lib/registry';

/**
 * Display lookups for the app, all read from the model registry
 * (src/lib/registry). No model name is typed here or anywhere else.
 *
 * Retired models stay in these maps so saved work still shows its label.
 * Menus use `MENU_IDS`, which lists current models only.
 */

const pick = <T,>(read: (m: (typeof MODELS)[number]) => T): Record<ModelId, T> =>
  Object.fromEntries(MODELS.map((m) => [m.id, read(m)])) as Record<ModelId, T>;

/** Human-readable display names keyed by model ID. */
export const MODEL_NAMES: Record<ModelType, string> = pick((m) => m.label);

/** Provider badges under the model name in UI. */
export const MODEL_PROVIDERS: Record<ModelType, string> = pick((m) => m.badge);

/** Whether the model produces video (vs image). Drives wizard category routing. */
export const MODEL_KIND: Record<ModelType, 'image' | 'video'> = pick((m) => m.kind);

/** Brand colors per model, used for badges, glows, and progress indicators. */
export const MODEL_COLORS: Record<ModelType, string> = pick((m) => m.color);

/** Ids shown in menus, in order: current models only. */
export const MENU_IDS: readonly ModelType[] = MENU.map((m) => m.id as ModelType);

/** Type guard: narrows an unknown string to `ModelType`. Retired ids pass: saved work uses them. */
export function isValidModel(id: string | undefined): id is ModelType {
  return typeof id === 'string' && isModelId(id);
}

/** True when this id can be picked in a menu. */
export function isMenuModel(id: string | undefined): id is ModelType {
  return isValidModel(id) && getModel(id).status === 'current';
}

/** The id to use now for a saved one: itself when current, its successor when retired, else null. */
export function liveId(id: string): ModelType | null {
  return (liveModel(id)?.id as ModelType | undefined) ?? null;
}

/** Convenience: is this model a video generator? */
export function isVideoModel(id: ModelType): boolean {
  return MODEL_KIND[id] === 'video';
}

/** True when a saved result's model id names a video model. Unknown ids read as image. */
export function isVideoId(id: string | undefined): boolean {
  return isValidModel(id) && MODEL_KIND[id] === 'video';
}
