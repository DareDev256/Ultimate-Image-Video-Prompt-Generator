/**
 * Engine landing pages (v2.5.0): one page per image engine, named for the
 * phrase people type into Google (autocomplete, 2026-11-16). Each page
 * carries only prompts whose source licence allows reuse, credits every
 * creator, and leads with what no copy of the upstream list has: the
 * swipe cards that show the one phrase that made each image.
 *
 * Server-only (reads public/data through prompt-data).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Metadata } from 'next';
import { canonicalModel, loadImagePrompts, type RawImagePrompt } from './prompt-data';
import { fillSlots, loadSwipeCards } from './swipe-cards';
import { SOURCE_LICENSES } from '@/lib/source-licenses';
import held from '@/data/held-images.json';
import type { SwipeCard } from '@/lib/swipe-types';
import type { ModelType } from '@/context/WizardContext';

export interface EnginePageConfig {
  slug: string;
  /** The search phrase the slug is built from (Google autocomplete's top suggestion). */
  query: string;
  engine: string;
  wizard: ModelType;
  /** Fewer reusable prompts than this and the page refuses to build: a thin page hurts more than none. */
  minPrompts: number;
  match: (p: RawImagePrompt) => boolean;
}

const NANO_REPO = 'YouMind-OpenLab/awesome-nano-banana-pro-prompts';

export const ENGINE_PAGES: EnginePageConfig[] = [
  {
    slug: 'nano-banana-pro-prompts',
    query: 'nano banana pro prompts',
    engine: 'Nano Banana Pro',
    wizard: 'nano-banana',
    minPrompts: 200,
    match: (p) => canonicalModel(p.model) === 'Nano Banana Pro' || (!p.model && p.origin?.repo === NANO_REPO),
  },
  {
    slug: 'gpt-image-2-prompts',
    query: 'gpt image 2 prompts',
    engine: 'GPT-Image-2',
    wizard: 'openai',
    minPrompts: 40,
    match: (p) => (canonicalModel(p.model) ?? '').startsWith('GPT-Image-2'),
  },
];

export interface EnginePrompt {
  id: number;
  title: string;
  text: string;
  image: string | null;
  by: string;
  byUrl: string;
  category: string | null;
  repo: string;
  repoUrl: string;
}

export interface UseGroup {
  id: string;
  label: string;
  count: number;
  examples: EnginePrompt[];
}

export interface EnginePageData {
  config: EnginePageConfig;
  count: number;
  creators: number;
  withImages: number;
  cards: SwipeCard[];
  cardGroups: { ing: string; cards: SwipeCard[] }[];
  uses: UseGroup[];
  newest: EnginePrompt[];
  sources: { repo: string; repoUrl: string; label: string; url: string | null; count: number }[];
}

const USE_LABELS: Record<string, string> = {
  avatar: 'Avatars and profile pictures',
  thumbnail: 'YouTube thumbnails',
  comic: 'Comics and manga',
  product: 'Product shots',
  infographic: 'Infographics',
  'social-media': 'Social media posts',
  'game-asset': 'Game assets',
  poster: 'Posters',
  photography: 'Photography',
  'ui-mockup': 'UI mockups',
  character: 'Characters',
};

/** Library prompts whose generated image is held (a real person's likeness or suggestive framing) stay off landing pages. */
const HELD_GENERATED = new Set(Object.keys(held.images));
const HELD_PROMPTS = new Set(Object.keys((held as { prompts?: Record<string, string> }).prompts ?? {}).map(Number));

/**
 * Prompts that work from an uploaded photo ("use the facial features from the
 * uploaded reference image") show whoever was uploaded, usually a real person,
 * and do nothing useful for a reader without that photo.
 */
export const NEEDS_UPLOAD =
  /\b(upload(ed)?|attached|reference (image|photo|face)|ref(erence)? face|input image|provided (image|photo)|this (photo|image|selfie|portrait|picture)|(my|your) (photo|selfie|face|portrait|picture))\b/i;

/** Mostly Latin text: the pages are English, and a Japanese or Chinese prompt reads as noise there. */
function isEnglish(text: string): boolean {
  const letters = text.replace(/[\s\d\p{P}\p{S}]/gu, '');
  if (!letters) return false;
  const latin = letters.replace(/[^\p{Script=Latin}]/gu, '').length;
  return latin / letters.length > 0.9;
}

export function toEnginePrompt(p: RawImagePrompt): EnginePrompt | null {
  const text = fillSlots((p.prompts?.[0] ?? '').trim());
  const repo = p.origin?.repo;
  if (!text || !repo || !p.source?.name) return null;
  return {
    id: Number(p.id),
    title: (p.title ?? '').trim(),
    text,
    image: p.coverImage || p.images?.[0] || p.generatedImage || null,
    by: p.source.name,
    byUrl: p.source.url,
    category: p.category && USE_LABELS[p.category] ? p.category : null,
    repo,
    repoUrl: p.origin?.repoUrl ?? `https://github.com/${repo}`,
  };
}

/** Prompts a landing page may carry: this engine, a reusable licence, English, not held. */
export function eligible(config: EnginePageConfig, all: RawImagePrompt[]): EnginePrompt[] {
  const out: EnginePrompt[] = [];
  for (const p of all) {
    if (!config.match(p)) continue;
    if (!SOURCE_LICENSES[p.origin?.repo ?? '']?.reusable) continue;
    if (p.generatedImage && HELD_GENERATED.has(p.generatedImage)) continue;
    if (HELD_PROMPTS.has(Number(p.id))) continue;
    const e = toEnginePrompt(p);
    if (e && isEnglish(e.text) && !NEEDS_UPLOAD.test(e.text)) out.push(e);
  }
  return out;
}

export function buildEnginePage(config: EnginePageConfig, all: RawImagePrompt[], swipeCards: SwipeCard[]): EnginePageData {
  const prompts = eligible(config, all);
  if (prompts.length < config.minPrompts) {
    throw new Error(
      `engine page "${config.slug}" has ${prompts.length} reusable prompts, under its floor of ${config.minPrompts}; refusing to build a thin page`,
    );
  }
  const cards = config.engine === 'Nano Banana Pro' ? swipeCards : [];
  const byIng = new Map<string, SwipeCard[]>();
  for (const c of cards) byIng.set(c.ing, [...(byIng.get(c.ing) ?? []), c]);
  const cardGroups = [...byIng.entries()]
    .map(([ing, list]) => ({ ing, cards: list }))
    .sort((a, b) => b.cards.length - a.cards.length || a.ing.localeCompare(b.ing));

  const withImage = prompts.filter((p) => p.image);
  const uses: UseGroup[] = Object.keys(USE_LABELS)
    .map((id) => {
      const inUse = prompts.filter((p) => p.category === id);
      return {
        id,
        label: USE_LABELS[id],
        count: inUse.length,
        examples: inUse.filter((p) => p.image).sort((a, b) => b.id - a.id).slice(0, 4),
      };
    })
    .filter((u) => u.count >= 6 && u.examples.length >= 2)
    .sort((a, b) => b.count - a.count);

  const shown = new Set(uses.flatMap((u) => u.examples.map((e) => e.id)));
  const newest = withImage
    .filter((p) => !shown.has(p.id))
    .sort((a, b) => b.id - a.id)
    .slice(0, 24);

  const sourceCounts = new Map<string, { repoUrl: string; count: number }>();
  for (const p of prompts) {
    const s = sourceCounts.get(p.repo);
    sourceCounts.set(p.repo, { repoUrl: p.repoUrl, count: (s?.count ?? 0) + 1 });
  }
  const sources = [...sourceCounts.entries()].map(([repo, s]) => ({
    repo,
    repoUrl: s.repoUrl,
    label: SOURCE_LICENSES[repo]?.label ?? 'unknown',
    url: SOURCE_LICENSES[repo]?.url ?? null,
    count: s.count,
  }));

  return {
    config,
    count: prompts.length,
    creators: new Set(prompts.map((p) => p.by)).size,
    withImages: withImage.length,
    cards,
    cardGroups,
    uses,
    newest,
    sources,
  };
}

const cache = new Map<string, EnginePageData>();

export function loadEnginePage(slug: string): EnginePageData {
  const hit = cache.get(slug);
  if (hit) return hit;
  const config = ENGINE_PAGES.find((c) => c.slug === slug);
  if (!config) throw new Error(`no engine page "${slug}"`);
  const data = buildEnginePage(config, loadImagePrompts(), loadSwipeCards());
  cache.set(slug, data);
  return data;
}

/** The library's fetch date (YYYY-MM-DD), read from public/data/meta.json, never typed. */
export function libraryFetched(): string {
  const meta = JSON.parse(readFileSync(join(process.cwd(), 'public', 'data', 'meta.json'), 'utf-8')) as { lastFetched: string };
  return meta.lastFetched.slice(0, 10);
}

export function engineMetadata(slug: string): Metadata {
  const d = loadEnginePage(slug);
  const n = d.count.toLocaleString('en-US');
  const title = `${d.config.engine} Prompts: ${n} Free Examples With Images`;
  const description =
    d.cards.length > 0
      ? `${n} ${d.config.engine} prompts with the image each one made, credited to ${d.creators} creators. ${d.cards.length} explained: the one phrase that made the shot. Copy one or make your own free.`
      : `${n} ${d.config.engine} prompts with the image each one made, credited to ${d.creators} creators and grouped by use: posters, photography, UI mockups and more. Copy any of them.`;
  return {
    // Absolute: the site template would append the 42-character site name and push the query words out of view.
    title: { absolute: title },
    description,
    alternates: { canonical: `/${slug}` },
    openGraph: { title, description, url: `/${slug}`, type: 'website' },
    twitter: { card: 'summary_large_image', title, description },
  };
}
