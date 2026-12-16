/**
 * Read side of the model registry. Every consumer imports from here, never
 * from models.ts directly, so the lookups stay in one place.
 *
 * No `@/` imports: the CLI (src/) and the skill scripts import this folder
 * with relative paths, and they have no Next alias.
 */
import { CHECKED, MODELS } from './models';
import type { ModelEntry, ModelKind } from './types';

export { CHECKED, MODELS };
export type { ModelEntry, ModelKind, PromptRules, ModelLimits, ModelDefaults } from './types';

/** Every id the registry knows, current and retired. */
export type ModelId = (typeof MODELS)[number]['id'];

const ALL: readonly ModelEntry[] = MODELS;
const BY_ID = new Map<string, ModelEntry>(ALL.map((m) => [m.id, m]));

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

/** Lookup keys: id, label, aliases. Lower case, single spaces. */
const BY_NAME = new Map<string, ModelEntry>();
for (const m of ALL) {
  for (const k of [m.id, m.label, ...(m.aliases ?? [])]) BY_NAME.set(norm(k), m);
}

/**
 * Names the prompt corpus uses for models that were never products here.
 * Kept so the feed filters still group them; they do not open in the studio.
 */
const CORPUS_ONLY: Record<string, string> = {
  gpt4o: 'GPT-4o Image',
  'gpt-4o': 'GPT-4o Image',
  'gpt-4o image': 'GPT-4o Image',
};

/** Every id, in menu order, retired last. */
export const MODEL_IDS: readonly ModelId[] = [...ALL.filter((m) => m.status === 'current'), ...ALL.filter((m) => m.status === 'retired')].map(
  (m) => m.id,
) as ModelId[];

export function isModelId(id: unknown): id is ModelId {
  return typeof id === 'string' && BY_ID.has(id);
}

/** Entry for an id. Retired entries resolve too: saved work keeps opening. */
export function getModel(id: string): ModelEntry {
  const m = BY_ID.get(id);
  if (!m) throw new Error(`Unknown model id: ${id}`);
  return m;
}

/** Entry for an id, an alias or a label in any case. undefined when unknown. */
export function findModel(name: string | null | undefined): ModelEntry | undefined {
  if (!name) return undefined;
  return BY_NAME.get(norm(name));
}

/** Entries shown in menus: current only, in registry order. */
export const MENU: readonly ModelEntry[] = ALL.filter((m) => m.status === 'current');

export function menuFor(kind: ModelKind): readonly ModelEntry[] {
  return MENU.filter((m) => m.kind === kind);
}

/**
 * The entry to use now for an id. A current id returns itself; a retired id
 * follows `replacedBy`. undefined when a retired model has no successor.
 */
export function liveModel(id: string): ModelEntry | undefined {
  let m: ModelEntry | undefined = BY_ID.get(id);
  for (let hops = 0; m && m.status === 'retired' && hops < 5; hops++) {
    m = m.replacedBy ? BY_ID.get(m.replacedBy) : undefined;
  }
  return m && m.status === 'current' ? m : undefined;
}

export function labelOf(id: string): string {
  return BY_ID.get(id)?.label ?? id;
}

/** The first menu entry of a kind: the default engine. */
export function defaultModel(kind: ModelKind): ModelEntry {
  const free = MENU.find((m) => m.kind === kind && m.freeTier);
  return free ?? menuFor(kind)[0];
}

/** Which localStorage key holds the API key for this model, or null when none can make it. */
export function keySlotOf(m: ModelEntry): string | null {
  switch (m.access.via) {
    case 'gemini':
      return 'nano-bananaApiKey'; // slot name kept so saved keys still work
    case 'openai':
      return 'openaiApiKey';
    case 'fal':
      return 'falApiKey';
    default:
      return null;
  }
}

/** True when the app has a route that can make this model. */
export function canMake(m: ModelEntry): boolean {
  return m.access.via !== 'none';
}

export function freeTierModel(): ModelEntry | undefined {
  return MENU.find((m) => m.freeTier);
}

/** The label the prompt corpus should show for a raw model tag. */
export function canonicalModelName(raw: string | null | undefined): string | undefined {
  if (!raw) return raw ?? undefined;
  const k = norm(raw);
  return BY_NAME.get(k)?.label ?? CORPUS_ONLY[k] ?? raw.trim();
}

/** Plain list for copy: "A, B and C". */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** Current entries whose `checked` date is older than `days` before `today`. */
export function staleEntries(today: Date, days = 60): ModelEntry[] {
  const limit = today.getTime() - days * 86_400_000;
  return MENU.filter((m) => Date.parse(m.checked) < limit);
}

/** Maker names of the current menu, in order of first appearance. */
export function makersOf(kind?: ModelKind): string[] {
  return [...new Set(MENU.filter((m) => !kind || m.kind === kind).map((m) => m.maker))];
}
export * from './shape';
