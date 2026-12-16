/**
 * The model registry's shape. Plain TypeScript with no framework imports, so
 * the web app, the CLI (src/) and the skill scripts all read the same file.
 *
 * Rule: every fact in an entry came from a page its `source` or `notes` names.
 * A model with no official page is not listed at all.
 */

export type ModelKind = 'image' | 'video';

/** current: shown in menus. retired: still resolves in saved work, never in a menu. */
export type ModelStatus = 'current' | 'retired';

/** How this app reaches the model. `none` means it only writes the prompt. */
export type ModelAccess =
  | { via: 'gemini' }
  | { via: 'openai' }
  | { via: 'fal'; path: string; fastPath?: string }
  | { via: 'none'; why: string };

/** The parts of a prompt, in the words the maker uses. */
export type PromptPart = 'subject' | 'action' | 'scene' | 'light' | 'style' | 'camera' | 'sound' | 'text';

/** How a second-by-second plan is written inside one prompt. */
export type TimelineStyle =
  | 'seconds-range' // 0-5 seconds: text
  | 'clock-range' //   (0:00 - 0:03) text
  | 'bracket-range' // [0-5s] text
  | 'prose'; //        First ..., then ... (no marks documented)

/** How a reference is named in the prompt text. */
export type RefStyle =
  | 'at-number' //   @Image1, @Video1, @Element1
  | 'word-number' // Image 1, image 1, video 1, audio 1
  | 'natural'; //    "the first image" (no tag documented)

/** How speech is written. */
export type DialogueStyle =
  | 'says-quoted' //  The man says: "line"
  | 'name-quoted' //  name who speaks, put each line in quotes
  | 'none'; //        no audio

/** What the maker says about things to leave out. */
export type AvoidStyle =
  | 'field' //          a separate negative field (not used by this app's text box)
  | 'inline-no' //      "no subtitles, no watermark" written in the prompt
  | 'avoid-line' //     a closing "Avoid: ..." line
  | 'positive-list' //  describe what to leave out as a plain list, never "no" or "don't"
  | 'positive-only' //  the maker says: write what you want, not what to avoid
  | 'none'; //          nothing documented, say what you want instead

export interface PromptRules {
  /** The order the maker recommends writing the parts. Empty when it gives none. */
  order: readonly PromptPart[];
  /** Longest prompt the maker documents, in characters. null when none is printed. */
  maxChars: number | null;
  /** Longest prompt the maker documents, in tokens. null when none is printed. */
  maxTokens: number | null;
  /** How references are named and how many fit (max null when the maker prints no count). null when not supported. */
  references: { max: number | null; style: RefStyle; kinds: readonly ('image' | 'video' | 'audio' | 'element')[]; lower?: boolean } | null;
  /** Native sound. */
  audio: { native: boolean; dialogue: DialogueStyle; closingLine: string | null };
  /** One prompt can hold several timed shots, and how that is written. */
  timeline: TimelineStyle | null;
  /** Words the maker documents for camera work. Empty when it documents none. */
  cameraTerms: readonly string[];
  avoid: AvoidStyle;
  /** What changed in how you write for this one. One short line, plain words. */
  tip: string;
  /** True when the maker says quoted text is drawn as written. */
  quotedText: boolean;
}

export interface ModelLimits {
  /** Shapes the model accepts, as ratios. Images with free sizes list the common five. */
  aspects: readonly string[];
  /** Seconds. Empty for images. */
  durations: readonly number[];
  resolutions: readonly string[];
  /** Image sizes a route sends (OpenAI style). */
  sizes?: readonly string[];
  qualities?: readonly string[];
  /** Speed tiers a route offers. */
  tiers?: readonly string[];
  /** Whether the app can switch sound off on this route. */
  audioToggle?: boolean;
}

export interface ModelDefaults {
  aspectRatio?: string;
  duration?: number;
  resolution?: string;
  size?: string;
  quality?: string;
  tier?: string;
  generateAudio?: boolean;
}

export interface OfficialExample {
  prompt: string;
  url: string;
  /** True when the page only printed the start of a longer prompt. */
  excerpt?: boolean;
}

export interface ModelEntry {
  /** Stable. Also the route slug and the key saved work stores. Never reused. */
  id: string;
  label: string;
  /** The family word the text scan looks for, e.g. "Kling". */
  brand: string;
  maker: string;
  kind: ModelKind;
  /** Exact id string the maker's API takes. null when the maker has no API id. */
  apiId: string | null;
  /** YYYY-MM-DD or YYYY-MM as the maker prints it. null when the maker prints none. */
  released: string | null;
  /** YYYY-MM-DD: the day someone last read the source page. */
  checked: string;
  /** Official page. Retired entries may keep null: they only open old work. */
  source: string | null;
  status: ModelStatus;
  /** For a retired entry: the entry that replaced it. */
  replacedBy?: string;
  /** Other names that mean this entry, lower case. Saved work and the prompt corpus use them. */
  aliases?: readonly string[];
  access: ModelAccess;
  /** The server's free tier runs on this model. */
  freeTier?: boolean;
  /** Price as printed, with the page it came from. null when none is printed. */
  price: { text: string; url: string } | null;
  rules: PromptRules;
  limits: ModelLimits;
  defaults: ModelDefaults;
  /** Word-for-word prompts from the maker's own pages. */
  examples: readonly OfficialExample[];
  /** Plain notes: what was not confirmed, what a second read found. */
  notes?: string;
  /** Hex colour for badges. */
  color: string;
  /** Text under the name in menus. */
  badge: string;
}
