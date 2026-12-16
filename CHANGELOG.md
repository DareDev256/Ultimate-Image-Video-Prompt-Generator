# Changelog

## [3.0.0] - 2026-12-16

The app becomes a studio: you open it and you are in the tool. Gate, reference notes and the calls made along the way are in `gates/studio.md` and `docs/studio-layout/`.

### Added
- **Workspace** at `/studio`. Results fill the middle, newest first; the prompt box sits at the bottom with the engine, shape and look on it. The guided questions (subject, place, light, lens, colour, plus camera move on video engines) are chips on the box that open in place; a tapped answer lands in the text as its clause, changing it swaps the words where they sit, clearing it removes the clause. The scorer is a number on the box; press it for the six axes, what each is missing and a button that opens the chip that fixes it. A line on the box shows what gets added when you send (the look, the aspect ratio).
- **Takes.** Copy saves the prompt as a take and copies it. Make shows a tile that fills while the picture is made and lands with one short zoom. Pick a take and its details open on the right (a sheet on phones): full prompt, Copy, Reuse in box, Make or Try again, Download, Blur a face, Delete. Takes are kept in this browser; pictures go to IndexedDB because they are too big for localStorage.
- **Home** is a wall of finished work you can run: four featured workflows, then 67 tiles by job (product ad, character, camera move, thumbnail, look, photo, poster and layout, miniature), built from the swipe-feed cards and the 30 showcase looks already in the repo. Pressing a tile opens the workspace filled in, creator credited. Camera-move tiles perform their move.
- **Factory** at `/factory`: five connected cards (subject, look, shot, variations, set). One thing is varied across 4, 6 or 8 versions and everything else is held; each card shows its result on its face and the last card is the batch, scored, with Copy all and Open in Create. Four presets: `/factory`, `/factory/character`, `/factory/thumbnail`, `/factory/moves`. Cards can be dragged; the wires follow.
- **Rail**: Home, Create, Factory, Swipe, Library on every studio and library page (left edge on desktop, bottom edge on phones). The swipe feed, the tap wizard and the photo editor keep their own full-screen chrome.
- Shapes (1:1, 4:5, 9:16, 3:2, 16:9). Image engines get the shape in words; video engines and GPT-Image-2 get it as the setting their route already accepts. A shape a video engine cannot make is not offered.
- `/about` holds the landing page that used to be the home.
- 37 tests for the new logic in `web/src/lib/studio/studio.test.ts` (547 in all).

- **Factory makes the set**: Make all on the set card, one tile per version that fills in place, and the set arrives in Create as one group with its own Make all. Same route, key and free tier as the Make button.
- A tile pressed on the home page opens Create with its reference picture on the stage.

- **Stage in Create**: the picked take is shown large with its prompt, reference and actions beside it; the other takes stay in a row under it (arrow keys step, a press opens the picture full size, hover gives Again, Reuse and Copy).
- A take remembers its chips and look, so Reuse brings them back.
- `web/src/lib/studio/make.ts`: one make request shared by Create and the Factory.

### Changed
- `/` is the studio home on every screen size. Phones used to get the swipe feed there; it is one tap away on the rail and still at `/swipe`.
- Fonts are self-hosted (Inter, Inter Tight, JetBrains Mono, SIL OFL) through `next/font`. The render-blocking Google Fonts stylesheet is gone. Cormorant Garamond, used by one utility class, falls back to the system serif.

### Unchanged on purpose
- The free tier: same limit, same server checks, same key handling. The workspace sends the generate routes the same request the generate page sends, plus the shape where a route already takes one.
- Every old URL: `/create`, `/create/[model]` and its preview, generate, result and quick pages, `/feed`, `/swipe`, `/showcase`, `/gallery`, `/sources`, `/anatomy`, `/settings`, `/blog`, `/blur-face-in-photo`. Old Quick mode links with `?prompt=` also fill the workspace box.

### Fixed
- Picture sizes are read from the file's bytes. The generated pictures are JPEG data saved under a `.png` name, so reading them as PNG gave nonsense sizes.

## [2.4.2] - 2026-11-24

- Copy: section headings are labels; no indicator lights or staccato slogans (James 2026-11-24)

## [2.4.1] - 2026-11-16

Finishes plan P2 as specced: Nano Banana by default, the engine as a switch inside the taps.

### Changed
- The swipe feed's **Prompt** tab and end card open the tap wizard on Nano Banana directly (`/create/nano-banana`) instead of the nine-engine picker. The picker stays at `/create`.
- The engine pill in the tap wizard is a switch: a sheet lists all 9 engines (image, then video; Nano Banana marked free to try), and picking one carries every answer to the new engine and resumes at its first open question. A video engine adds its camera-move question. Escape or the scrim closes the sheet.

### Fixed
- On phones, the option under the last tap lit up pink on the next screen (sticky hover). Tap-wizard hover styles now apply only where a pointer can hover.

## [2.4.0] - 2026-11-16

Plan P2 from the Fable 5.2 review: the wizard becomes taps.

### Added
- **Tap wizard** is now the default at `/create/[model]`: five questions, one per screen (subject, place, light, lens, colour; video engines add the camera move for six), each answered with one tap. Each question carries one line on why it matters. The answers build a sentence at the bottom of the screen as you tap, each one highlighted where it landed. Surprise me, Type my own and Skip on every question; the progress bar jumps to any question; coming back resumes at the first unanswered one. Answers land in the same fields the nine-step wizard uses, so preview, generate and result are unchanged. Logic in `web/src/lib/tap-questions.ts` (5 tests, its 3 guards mutation-checked), screen in `web/src/components/wizard/TapWizard.tsx`.
- The nine-step wizard stays one tap away ("All 9 steps", "Add more detail"), and its first-step Back returns to tap mode.
- `web/src/data/held-images.json`: 19 generated showcase images held off public pages, 10 for a real person's likeness (Steve Jobs, Donald Trump, Taylor Swift, Ana de Armas and others) and 9 for suggestive framing. Checked by eye. `held-images.test.ts` (4 tests, 3 guards mutation-checked) keeps the list in step with the swipe feed's own holds and proves the desktop hero carries none of them.

### Changed
- `/showcase` shows 84 generated examples, not 103; the desktop 3D hero cloud draws 114 cards, not 133 (`scripts/build-holo-manifest.mjs` reads the held list); `/llms.txt` counts the 84.

### Fixed
- Preview no longer blocks Nano Banana behind "Configure API Key" when no key is saved. It runs on the free tier there, as Quick mode and the swipe feed's "Make it" already did, with a one-line note on adding your own Gemini key.
- The preview header crowded EDIT, a two-line title and a wrapping engine pill together at 390px; phones get the short title "Preview".
- README: the test count read 399 across 17 files and 501 in the badges; it is 510 tests and 6,841 assertions across 25 files.

## [2.3.1] - 2026-11-16

### Added
- Vercel Web Analytics (cookieless page views per route, `@vercel/analytics` 2.0.1) so the swipe feed, remix-to-generate and blur pages can be measured. The site had no analytics at all.

### Build
- Vercel's Git integration is connected (root directory `web`): a push to main deploys production. Commits that change nothing under `web/` skip the build (`git diff HEAD^ HEAD --quiet -- .`). Deploying by hand now runs `vercel --prod` from the repo root, not from `web/`.
- Phone screenshots of 2.3.0 live: `docs/screenshots/2026-11-16_v2.3.0-live-390.jpg`.

## [2.3.0] - 2026-11-16

Plan A1 from the Fable 5.2 review: swipe first, Night colours, an on-device photo editor last.

### Added
- **Swipe feed** as the phone home page (and `/swipe` on desktop): one real Nano Banana Pro output per screen, the one phrase in its prompt that made it highlighted, a one-line why, and the creator credited. 73 cards; the copy lives in `web/src/data/feed-cards.json`, joined to the showcase on the server (`web/src/lib/server/swipe-cards.ts`, 5 tests). Cards whose image shows a real public figure, needs an uploaded reference photo, or is suggestive are held back (30, each with a reason in the file).
- **Remix in three taps** from any card: subject, light, lens, then "Make it with Nano Banana" hands the prompt to the free-tier generate flow, or Copy.
- First-visit onboarding (one screen, one button), keyboard arrows and j/k on desktop, 44px targets, safe-area insets.
- **Blur Face in Photo** (`/blur-face-in-photo`, name from autocomplete demand): see the editor notes below.
- The generate result has a **Blur** action that opens the image in the editor.
- `/llms.txt` is now a route that counts prompts, cards, categories, posts and showcase entries from the data, with the library's fetch date.
- Each source's licence on `/sources` (CC BY 4.0 links its licence, as the licence requires).

### Changed
- **Night colours**: true black ground, white type, hot pink `#ff2d7a` accent. The cream type and cobalt accent are retired; navy-tinted panels are true black.
- The desktop home keeps the 3D showreel and gains a "Swipe and learn" button. The 3D cloud only mounts while it is visible, so phones no longer load three.js for a hidden hero.
- **Library refreshed**: 119 new Nano Banana Pro prompts from YouMind-OpenLab (all published in 2026), 1,496 image + 50 video = 1,546.
- Typed counts removed: the site description, the feed's meta description and llms.txt said 1,377 or "1,300+"; they are counted from the data now or carry no number.

### Fixed
- **10 showcase images were attached to two different prompts each**, so the showcase showed at least 10 wrong pairings. Each image now sits only under the prompt it was made from (checked by eye), the other 10 entries are removed (103 remain), and the 10 prompts that shared an id got unique ids (10121 to 10130).
- Root cause: `scripts/fetch-nano-banana-prompts.ts` numbered prompts `10000 + No.` from the upstream README, which lists newest first, so every refresh reused taken ids (today's refresh would have made 120 more duplicates). Merging now goes through `scripts/lib/merge-prompts.ts`: existing prompts are skipped by text or YouMind id, new ones get the next free id, and the write refuses on any duplicate id or slug (3 tests, both guards mutation-checked). The fetcher also no longer overwrites `meta.json`'s source list with two of the five repos.
- `web/README.md` pointed at an old Vercel URL, said 13 categories and ~$0.03 an image, and credited the wrong repos.
- The generate result's share buttons (X, Facebook, copy link) and the showcase text files linked the old `web-ten-vert-46.vercel.app` address; they use the site's own domain now.

## [2.2.1] - 2026-11-16

### Fixed
- Phone layout (390px): the highlighted headline line no longer paints over the line above it ("SHOT" and "FEED" were cut in half on the home page and /feed). The marked line gets its own line box.
- The wizard's floating Inspiration button sat on top of NEXT on phones; it now lifts above the footer bar. The "Step 1 of 9" footer label (already shown by the progress bar) and the keyboard-arrows hint are hidden on phones.
- Touch screens see "drag · scroll to dive in" instead of "move mouse".
- The home eyebrow counted 1,377 prompts (image only, typed by hand); it is now counted from the data files at build time (1,427).

### Security
- Free tier on the site's Gemini key: the per-visitor key no longer includes the user agent (changing it bought a fresh 25), `x-real-ip` is preferred over a spoofable `x-forwarded-for`, a per-instance daily ceiling (`FREE_TIER_GLOBAL_DAILY`, default 100) bounds total use, and `FREE_TIER_ENABLED=false` turns the free tier off without a deploy. The limiter moved to `web/src/lib/server/free-tier.ts` with 6 tests. Still per-instance memory: a shared store is the real cap.
- `npm audit fix` inside existing ranges: Next.js 16.1.6 → 16.4.6 (critical advisory) and six transitive packages. `npm audit` reports 0.

### Build
- Test files are excluded from the web app's typecheck. Vercel's `next build` failed on `bun:test` imports (no bun types outside the repo root), which is why main had not reached the live site since June 8; `bun test` still runs them from the root.
- `turbopack.root` pinned to `web/` so a local `next build` resolves its PostCSS plugin; the repo root's bun.lock made Turbopack pick the parent folder.

## [2.2.0] - 2026-08-16

Scores a prompt before you pay to render it, ships an agent surface, and
corrects the attribution — including a credit that had been on the wrong
person for 1,180 prompts.

### Added

- **Shot Grammar (`web/src/lib/shot-grammar.ts`)** — scores an image or video
  prompt 0–30 across six axes: Subject, Setting, Light, Camera, Grade, Mood.
  Every axis maps back to the wizard steps that raise it, so the output is an
  instruction ("go fix step 4") rather than a grade. Reports which corpus
  terms matched, every modifier that moved the score with its reason, and the
  single highest-leverage next addition.

  The six-axis / 0–5 / four-tier shape comes from the COSTAR engine in
  [prompt-craft](https://github.com/DareDev256/prompt-craft). The axes do not:
  COSTAR grades *text* prompts, where "write a formal summary in bullet
  points" scores well and describes no shot at all.

  Empty tokens (`8k`, `masterpiece`, `trending on artstation`) are penalised,
  capped — five of them is one mistake made five times. A negative prompt is
  rewarded, because most people skip it.

- **A generated vocabulary (`scripts/build-shot-grammar-terms.ts`)** — 598
  terms, part seeded from the pattern dictionary and part mined from the 1,070
  Latin-script prompts in the corpus, weighted by log frequency. The first
  version scored 182 long, well-specified English prompts as "flat" because
  they said "harsh flash" and "grainy", which nobody had put in the seed list;
  the miner exists because of that. Where no term matches, a broad category
  marker sets a floor of 2 rather than reporting zero — telling someone to fix
  the one axis they did specify is worse than saying nothing.

- **Agent skill (`skill/`)** — a Claude Code skill that searches the corpus,
  scores a draft, and picks an engine without a browser. Search results carry
  their author and upstream repo, because two of the sources carry licence
  terms that require attribution to travel with the text.

  ```bash
  ln -s "$PWD/skill" ~/.claude/skills/shot-grammar
  ```

- **`scripts/backfill-origin.ts`** — stamps upstream repo and licence onto
  every prompt. Idempotent.

### Fixed

- **1,180 prompts were credited to the wrong person.** The README attributed
  them to @songguoxs. They come from the YouMind-OpenLab corpus via
  `fetch-nano-banana-prompts.ts`, which allocates `id: 10000+` and
  `slug: nano-banana-*`. songguoxs is credited for the video set, which is
  theirs. The corrected table is generated from the shipped data.

- **CC BY 4.0 terms were not met.** The YouMind corpus — 1,180 of 1,427
  prompts, the largest single block — is CC BY 4.0, which permits commercial
  use but requires the licence to be identified and changes to be stated.
  Neither was done, and changes *were* made: titles translated from Chinese,
  240 patterns extracted, preview images generated. Both are now stated in the
  README, in the skill, and in the data itself.

- **Provenance was missing on 1,230 of 1,427 prompts.** Three fetchers write
  the corpus and only one stamped where a prompt came from, so `/sources` and
  the README were both silently under-reporting. You cannot identify a licence
  for a repository you never recorded.

- **The test count was measured against a broken install.** v2.1.2 lowered the
  badge from 429 tests / 2,200 assertions to 399 / 2,159 as part of a "truth
  pass". The suite had been run without `bun install`, so six modules failed to
  resolve their imports and were counted as absent. The original numbers were
  right. Now 460 / 6,530.

- **`depth of field` was scored as a location.** "field" is a setting marker
  and a camera term; the miner now excludes it and the marker uses a lookbehind.

### Changed

- Prompt records carry `origin.license` and `origin.licenseUrl`.

## [2.1.2] - 2026-07-16

Documentation truth pass. The README had drifted badly from the app — every
headline number was wrong, and the screenshots showed a UI that no longer exists.

### Fixed
- **Screenshots replaced.** All three were captured before the editorial redesign
  and showed a UI that is gone — the "Theatrical Intro" screen no longer exists,
  and the model picker advertised **DALL-E 3**, which was removed from the registry
  in v2.0. Re-shot from the live app: `hero.png` (new), `model-selection.png`,
  `wizard-step.png`. `intro-loading.png` deleted.
- **Model count.** README claimed `3` AI models in the stat line and "five modern
  engines" in Features — 30 lines apart, contradicting each other. Real count is
  **9** (2 image, 7 video), per `web/src/lib/models.ts`. The four open-source video
  engines (Wan 2.6, HunyuanVideo, LTX-Video 2.0, Mochi 1) were missing from the
  model table entirely.
- **Prompt count.** Claimed `7,000+`; real total is **1,427** (1,377 image + 50
  video). The live app header already said 1,377.
- **Category count.** Claimed a flat `13`; the web wizard has **11** (9 steps for
  image models, 11 for video). The CLI genuinely has 13 — the README conflated the
  two platforms. Now stated per-platform. The listed field names (Fashion,
  Environment, Atmosphere, Composition, Technical) were the CLI's schema, not the
  web's.
- **Test/assertion counts.** Claimed `429 tests / 2,200 assertions`; a real run
  reports **399 tests / 2,159 expect() calls** across 17 files.
- **Free-tier limit.** Quick Start still advertised **10/day** — the exact number
  v2.1.1 fixed in code six weeks ago (server allows 25/day). The README was never
  updated with that fix.
- **DALL-E references** in the flow diagram, mermaid graph, and adapter notes now
  read GPT-Image-2, which replaced it.
- **Demo link** pointed at the raw `web-ten-vert-46.vercel.app` deployment; now
  points at the branded `prompts.tdotssolutionsz.com`.
- **`240 extracted patterns`** removed — unverifiable against the source.

### Kept
- `0 any types` — verified accurate. The only two `: any` hits are a `console` mock
  in a test file and the word "any" inside a comment. Production source is clean.

## [2.1.1] - 2026-06-08

Bug fix + version/doc reconciliation.

### Fixed
- **Free-tier limit mismatch.** The client (`useFreeTier.ts`) capped free
  usage at 10/day while the server (`api/generate/nano-banana/route.ts`)
  allows 25/day per IP. The client gate silently cut free users off at 10
  before the real server limit. Client now matches the server's documented
  25/day, with a comment to keep them in sync.

### Changed
- Root `package.json` version reconciled 2.0.0 → 2.1.1 (it had drifted
  behind `web/package.json` and the git tags).
- Docs synced to shipped code (merged from the 2026-06-08 cleanup pass):
  `docs/API.md` now documents all 9 model endpoints at the correct 25/day
  limit; `web/README.md` corrected to 13 categories / 9 models.

## [2.1.0] - 2026-05-20

The wagyu editorial reset. Site moves off the Y2K Flash-era neon palette
onto a near-black holo substrate with cobalt + iridescent accents. The
hero is now a 110-card WebGL cloud composed of the actual showcase + 103
generated-inspiration outputs, lit by a fresnel-driven holographic rim
shader. The wagyu pass also kills two pre-existing crashes on `/feed`.

### Added
- **`HoloCardCloud` hero component** — R3F + drei + postprocessing.
  Webgl-card-field Architecture 3 (Cloud-scatter). 110 textured planes
  scattered through 30+ units of depth on a Lissajous drift orbit,
  cursor parallax, scroll-z pull-in, DepthOfField bokeh, additive Bloom.
  Each card material extends `MeshBasicMaterial` with a custom
  `onBeforeCompile` shader injection: fresnel against the camera drives
  an iridescent cobalt→cyan→magenta rim that cycles with a `uTime`
  uniform — cards "glint" with camera motion like real holographic cards.
- **Holo cards manifest** + `scripts/build-holo-manifest.mjs` rebuilds
  the 133-card index (30 showcase + 103 generated-inspiration) at build
  time. Run when you drop new outputs in `public/`.
- **Hidden DOM mirror** of the cloud — `<ul class="sr-only">` lists the
  same images for screen readers and crawlers since WebGL canvases are
  invisible to both.
- **`.highlight` global utility** — the cobalt marker swatch
  (`var(--accent)` bg + `var(--paper)` text + halo) now works outside
  `.hero-lockup` too. Used across landing, `/create`, `/anatomy`.
- **AVIF + WebP via `next/image`** — `formats: ['image/avif', 'image/webp']`
  with 31-day edge cache and full deviceSizes ladder. 118 MB of PNGs
  drops 60–80% at LCP. `unoptimized: true` flipped off (Vercel does the
  compression now).

### Changed
- **Palette inversion**. `--ink` is now `#060608` (near-black with a
  blue cast), `--paper` is `#f4efe6` (cream foreground), `--accent` is
  `#3a5cff` electric cobalt, plus iridescent `--iri-cyan` `--iri-magenta`
  `--iri-lime` for shader rims and edge highlights. Legacy
  `--color-bg-*` and `--color-text-*` map onto the dark substrate so
  every page consuming the legacy vars cascades without per-file edits.
- **`HeroShowreel` rewrite** — work-strip thumbnail row is gone; the
  cloud IS the showreel. Lazy-imported with `ssr: false` so the WebGL
  context doesn't run on the server. Left-column gradient wash + a
  `text-shadow` halo on `.hero-lockup` keep the headline punchy against
  the bright cloud without sparsing out the field.
- **`/anatomy` long-form field guide** flipped to the dark substrate
  with the cobalt swatch on "A PROMPT", "TURN ONE SEE THE REST MOVE",
  "LIGHTING ALONE MOVES THE ERA", "DOES THE HEAVY LIFTING", and the
  inverted radial-gradient CTA close.
- **`LandingSections.tsx`** — How It Works → Models → Read Deeper now
  flows ink → ink-2 → ink+accent-tint gradient. Model icon chips swap
  cream wells for ink-3 wells with cobalt icons. Hover lifts use
  `accent-halo` instead of per-model neon glows.
- **`/create` engine picker retinted** — 9 model colors pulled into the
  iridescent register (cobalt / mint / amber / violet / cyan / lime /
  magenta) so the page reads as one DNA with the holo cloud. Y2K
  shimmer overlay removed.
- **`body::before`** — fixed iridescent vignette (cobalt + magenta +
  cyan radial gradients) sits behind every page so the dark substrate
  never reads as flat.
- **h1-h6 base rule** no longer sets `font-size`; pages opt in to the
  giant lockup via `.hero-lockup`. Fixes `/gallery` watermark blow-up.

### Fixed
- **`/feed` React error #418** — `LiveClock` was initializing state
  with `formatTime(new Date())` which differs between SSR and client
  hydration. Now SSR renders empty, `useEffect` sets the time on mount
  with `suppressHydrationWarning` on the span.
- **`/feed` `Cannot read properties of null (reading 'toLowerCase')`** —
  `mapToWizardModel` and the `modelName` derivation both assumed
  `item.model` was always defined for image prompts. Some feed entries
  ship without a model field. Defensive `(item.model ?? '').toLowerCase()`
  + fallback to nano-banana wizard.
- **Settings provider labels invisible** — h1-h6 base rule still
  pointed `color` at the now-near-black `--ink`. Flipped to `--paper`.
- **`.text-glow` / `.text-lcd` utilities** had the same now-dark text
  color. Flipped.
- **`/anatomy` CTA button** had cream-on-cream (both `background` and
  `color` set to `var(--paper)`). Fixed to ink text on paper button.
- **Bare `<span className="highlight">` outside hero** rendered as
  plain text because `.highlight` was scoped to `.hero-lockup`. Now a
  global utility — LandingSections, `/create`, `/anatomy` all carry
  the cobalt swatch.

### Tech
- New dependencies: `@react-three/fiber@^9.6.1`, `@react-three/drei@^10.7.7`,
  `@react-three/postprocessing@^3.0.4`, `three@^0.184.0`,
  `@types/three@^0.184.1`.

### Docs
- Documentation sync to match shipped code (no behavior change):
  - **Free-tier limit** corrected from `10` to `25` generations/day across
    `docs/API.md` and `web/README.md` (matches `FREE_TIER_DAILY_LIMIT = 25`).
  - **Model count** reconciled to **9 models** in `web/README.md`
    (Nano Banana, GPT-Image-2, Kling, Seedance, Veo, Wan, HunyuanVideo,
    LTX-Video, Mochi).
  - **`docs/API.md`** now documents all 9 generate endpoints — added the
    six fal.ai video routes (`seedance`, `veo`, `wan`, `hunyuan`, `ltx`,
    `mochi`) alongside `nano-banana`, `openai`, and `kling`.
  - Stale **DALL-E 3** references replaced with **GPT-Image-2**; OpenAI
    endpoint sizes and base64 response shape corrected in `docs/API.md`.
  - Free-tier model id corrected to `gemini-3-pro-image-preview` and
    category count aligned to **13** in `web/README.md`.

## [2.0.0] - 2026-04-29

Major feature release. Modernized AI surface (5 contemporary models), added editorial discovery layer (`/feed`, `/blog`, `/sources`), expanded prompt corpus by ~17% with 3 new sources, and replaced the AI-slop loading-screen landing with a Seedance-style showreel hero.

### Added
- **Seedance 2.0** (Pro + Fast tiers) text-to-video adapter via fal.ai — `$0.022/sec` Fast tier, multi-shot from one prompt, phoneme-level lip-sync, 20s coherent runtime
- **Veo 3.1** (Pro + Fast tiers) text-to-video adapter via fal.ai — native 4K@60fps, synced audio, best dialogue clarity
- **GPT-Image-2** image adapter (replaces dead DALL-E 3) — supports up to 4K, b64_json response, 4 sizes, 4 quality tiers
- **Nano Banana Pro** upgrade — `gemini-3-pro-image-preview` model, free-tier rate limit raised from 10/day to 25/day per IP
- **Shared `lib/fal-queue.ts` helper** — single fal.ai key unlocks both Seedance and Veo via a unified queue API client
- **Paginated `/api/prompts` route** with model/source/category/tag/search filtering and trending/recent/random sort modes — supports the new `/feed` without bundle bloat
- **`/api/prompts/meta` route** — full filter universe (models, categories, tags, sources) with per-bucket counts
- **`/feed` route** — editorial scrolling timeline with intersection-observer pagination, source attribution per card, asymmetric grid with feature-card variants
- **`/blog` route** with 5 launch posts — editorial breakdowns of standout prompts (Helmut Newton portrait, brutalist fashion, vintage Hollywood, avant-garde editorial, synthwave retro)
- **`/sources` route** — full credit page with GitHub stars, top contributors per repo, last-updated timestamps, one-click feed filter by source
- **`HeroShowreel` component** — full-bleed cycling-imagery hero with Ken Burns + flash-cut transitions, Seedance video swap-in via single `videoSrc` prop
- **`LandingSections` component** — How It Works (3 steps), 5-model showcase grid, Feed teaser with scroll-revealed motion
- **Per-prompt OG image generator** — `/api/og/prompt?id=N&type=image|video` returns shareable 1200×630 PNG cards with cover image, model badge, source attribution
- **3 new prompt sources** — Anil-matcha/Awesome-GPT-Image-2-API-Prompts (52 prompts), ZeroLu/awesome-gpt-image (69 X-curated prompts), ImgEdify/Awesome-GPT4o-Image-Prompts (76 prompts)
- **Unified scrape pipeline** — `scripts/fetch-x-curated-prompts.ts` parses the GPT-Image-2 family of source repos with dedup + idempotent re-runs
- **Server-side data helpers** — `lib/server/prompt-data.ts` provides shared loaders + canonical model-name normalization for routes and server components
- **Source attribution metadata** — every prompt carries `origin: { repo, repoUrl }` enabling source-filtered browsing and per-source GitHub stat displays

### Changed
- **Replaced 2.5s theatrical loading sequence on `/` with `HeroShowreel`** — landing page now drops users directly into the showreel + scroll-revealed below-fold sections
- **Model registry** expanded to 5 entries (`nano-banana`, `openai`, `kling`, `seedance`, `veo`) with brand colors, provider badges, and image/video kind metadata
- **`WizardContext`** routes the 3 video models (`kling`, `seedance`, `veo`) to video category sets
- **`/create` model selection page** updated with NEW/HOT badges, modern descriptions, and brand colors per model
- **Model-name canonicalization** — server-side normalization collapses casing variants (`Nano banana pro` ↔ `Nano Banana Pro`) so filters work consistently
- **README upgrade** — model table reflects 5 modern engines, free-tier limit, fal.ai-shared video access, updated env var docs
- **Gallery page** now uses canonical `MODEL_NAMES` / `MODEL_COLORS` registry instead of hardcoded model lists

### Removed
- **DALL-E 3** support — superseded by GPT-Image-2 (same OpenAI route, new model + new sizes/quality params + b64_json response handling)
- **Theatrical 2.5s loading screen on landing** — replaced with Seedance-style showreel hero
- **Duplicate stale `/dev/Ultimate-Image-Video-Prompt-Generator/` working copy** — kept Documents/Projects path canonical

### Fixed
- **Bundle-cliff risk** — paginated API route prevents shipping the entire 4.1MB prompt JSON to every page load
- **Source attribution gap** — every prompt now links back to original creator (Twitter handle) AND originating repo, with per-source counts visible at `/sources`

### Migration notes
- The `MODEL_NAMES.openai` value is now `'GPT-Image-2'`. UI components reading from the registry pick this up automatically; any hardcoded `'DALL-E 3'` strings need a manual sweep.
- The `useInspirationData` hook still loads the full `image-prompts.json` client-side for the existing slide-out panel. New surfaces (`/feed`) use `/api/prompts` with pagination. Migrating the panel to the API is recommended but non-blocking.

## [1.0.0] - 2026-03-11

### Changed
- Stable release — unified CLI + web versions, 6 AI provider integrations, gallery system, prompt analysis

## [0.11.3] - 2026-02-22

### Changed
- Replaced flat diversity-picking architecture table with a progressive API Layers diagram — shows the `diversePick → pickWithHistory → createPicker → useDiversePick` stack visually as an ASCII tower
- Added collapsible usage examples with copy-paste TypeScript for all 4 API layers (pure function, combined, factory, React hook)
- Restructured architecture table to foreground *concern* per layer instead of listing every export — scannable at a glance
- Noted migration path: `createPicker` and `useDiversePick` share an identical call signature, enabling React-free testing of the same logic

## [0.11.2] - 2026-02-22

### Changed
- Redesigned README hero section — replaced wall-of-badges with a scannable layout: bold tagline, intentional badge colors (`#3178c6` TypeScript, `#0ea5e9` Tailwind, `#d946ef` Framer, `#8b5cf6` zero-any, `#22d3ee` MIT), and HTML table screenshots for consistent rendering
- Replaced ASCII box-drawing `How It Works` diagram with rounded Unicode (`╭╰`) and circled numbers (`①②③`) for visual personality
- Added inline blockquote accents to "What Makes This Different", "Engineering Highlights", and "Design Philosophy" sections for typographic rhythm
- Consolidated at-a-glance stats into a single-line monospace counter strip — replaces the 3×2 table that repeated badge data
- Tightened footer to a 3-line sign-off with `<sub>` tagline

## [0.11.1] - 2026-02-22

### Changed
- Synced all test counts in README to 429 tests / 2,200 assertions (was 417/2,144 in 6 locations) — reflects diversity-picking test additions from 0.8.2–0.11.0
- Updated diversity-picking architecture table with `pickWithHistory`, `createPicker`, and `parseFieldKey` APIs added in 0.10.0–0.11.0
- Added "Temporal coupling elimination" to Engineering Highlights — documents the `pickWithHistory` → `createPicker` layered API design
- Updated diversity-picking doc reference to mention 71 tests and the full `diversePick → pickWithHistory → createPicker` API progression
- Added `createPicker` as a dedicated architecture layer row — headless/non-React consumers now have a documented entry point

## [0.11.0] - 2026-02-21

### Added
- `pickWithHistory<T>(options, recent, maxSize)` — combined pick+push that returns `{ value, recent }` in one call, eliminating the temporal coupling between `diversePick` and `pushRecent`
- `createPicker<T>(windowSize)` — stateful per-key picker factory for non-React consumers (tests, scripts, CLI), drop-in replacement for the `useDiversePick` hook's return value
- `PickResult<T>` interface for typed pick-with-history return values
- 12 new tests covering `pickWithHistory` (5 tests) and `createPicker` (4 tests) including sequential non-repeat guarantees, per-key isolation, and `buildRandomPrompt` integration

### Changed
- `useDiversePick` hook now delegates to `pickWithHistory` internally — same behavior, reduced surface area for bugs
- Test count: 71 tests / 701 assertions in `diverse-pick.test.ts` (up from 59/~600)
- Full suite: 429 tests / 2,200 assertions (up from 420/2,147)

## [0.10.0] - 2026-02-20

### Added
- `parseFieldKey` utility — single-responsibility parser for dot-delimited field keys, eliminates duplicated `split('.')` logic across `buildRandomPrompt`
- 3 new tests for `parseFieldKey` covering two-segment, multi-dot, and single-segment keys

### Changed
- `buildRandomPrompt` now **merges** categories sharing a field prefix instead of overwriting — fixes data loss when multiple wizard categories contribute fields to the same data model key (e.g. `subject-info` + `subject-detail` both writing to `subject.*`)
- `flattenPromptToText` now trims values before inclusion — whitespace-only strings are excluded from output instead of producing artifacts like `"  , real"`
- Updated 2 existing tests to reflect corrected merge and trim behaviors

### Fixed
- Data loss bug: when two categories shared a field prefix (e.g. both using `shared.*`), the second category's fields completely replaced the first. Now both categories' fields are preserved via merge

## [0.9.0] - 2026-02-20

### Removed
- Deleted deprecated `generateCompactJSON` export — all callers migrated to `generateJSON(prompt, true)` which has been the canonical API since 0.7.0
- Removed 10 stale imports of `generateCompactJSON` across 5 test files

### Changed
- Renamed `generateCompactJSON` describe blocks to `generateJSON compact mode` for clarity — tests now exercise the `compact` parameter directly instead of through a wrapper

## [0.8.5] - 2026-02-19

### Added
- Complexity analysis section in `docs/diversity-picking.md` — documents O(n) time/space for `diversePick`, O(w) for `pushRecent`, O(c×f) for `buildRandomPrompt`, and O(v) for `flattenPromptToText` with real-world scale context
- Three usage examples in diversity-picking doc — per-field randomize button (React), full-prompt Quick Mode pattern, and headless usage outside React for tests/scripts
- Six new proven invariants (#10–#15) in the invariants table: probabilistic fairness (chi-squared), pigeonhole coverage, reference equality semantics, large pool correctness, per-field isolation, and negative maxSize boundary

### Changed
- Updated test count in diversity-picking doc from 35 to 59 tests across 10 describe blocks — reflects all edge-case, probabilistic, and boundary tests added in 0.8.2–0.8.3
- Updated README documentation section with expanded description of diversity-picking doc contents

## [0.8.4] - 2026-02-19

### Changed
- Enhanced README hero section with a punchier tagline that sells the Flash Era personality and zero-blank-box-anxiety value prop
- Added "At a Glance" quick-stats table below the badge row — 6 key numbers (13 categories, 7,000+ prompts, 3 models, 417 tests, 2 platforms, 240 patterns) for instant scanability
- Added "What Makes This Different" subsection under "Why This Exists" — highlights diversity-aware randomization, model-aware output, composable architecture, and test invariants as portfolio differentiators
- Improved screenshot alt text from generic labels to descriptive captions that communicate what each screen shows
- Added "Why This Exists" entry to Table of Contents (was missing despite the section existing)
- Polished footer with a thematic closing line that ties the Flash Era aesthetic to the engineering story

## [0.8.3] - 2026-02-19

### Added
- 13 new tests for diversity-picking algorithm covering probabilistic fairness (chi-squared distribution sanity), pigeonhole coverage guarantee (window = n-1 forces all options before repeats), negative maxSize boundary, empty-suggestions contract propagation, field iteration order preservation, whitespace-only value behavior in flatten, mixed empty/populated category structure, insertion-order preservation in flatten output, and full-cycle multi-category simulation with diversity + structure invariants
- Total test count: 404 → 417 (17 files), assertions: 1,832 → 2,144

## [0.8.2] - 2026-02-19

### Added
- 11 new tests for diversity-picking edge cases and algorithm invariants — reference equality semantics for object options (Set uses `===`, not structural equality), duplicate handling in both `diversePick` and `pushRecent`, `maxSize=0` boundary, large pool (1000 options) correctness, single-segment and multi-dot key parsing in `buildRandomPrompt`, category prefix collision behavior ("last wins" documented), window eviction proof (items slide out and become re-eligible), full-window graceful degradation, and per-field history isolation simulating the real `useDiversePick` hook pattern
- Total test count: 393 → 404 (17 files), assertions: 1,707 → 1,832

## [0.8.1] - 2026-02-19

### Fixed
- Synced `web/package.json` version from `0.1.0` to `0.8.1` — was never bumped from the Next.js scaffold default, causing a 20-release drift from CHANGELOG versions

### Changed
- Added `.todoignore` at project root — excludes `node_modules/`, `.next/`, `dist/`, `build/`, `coverage/`, and `.git/` from TODO/code-debt scanning to prevent upstream dependency internals (e.g. Zod's `from-json-schema.js` TODOs for `uniqueItems`/`contains`) from being flagged as project debt

## [0.8.0] - 2026-02-18

### Changed
- Extracted `MODEL_NAMES`, `MODEL_COLORS`, and `isValidModel` type guard into shared `web/src/lib/models.ts` — eliminates 4× copy-pasted model metadata across wizard, quick, preview, and generate pages
- Created `useCopyToClipboard` hook (`web/src/hooks/useCopyToClipboard.ts`) — replaces 3× duplicated `useState`/`setTimeout` clipboard pattern in quick, preview, and result pages, with proper timer cleanup via `useRef`
- Replaced raw `['nano-banana', 'openai', 'kling'].includes()` checks with `isValidModel()` type guard in wizard and preview pages — adding a model is now a single-file change

## [0.7.9] - 2026-02-18

### Added
- Technical reference document `docs/diversity-picking.md` — comprehensive deep-dive into the sliding-window exclusion algorithm covering the problem statement, step-by-step click trace, graceful degradation behavior, 4-layer architecture diagram (pure algorithm → composition → React binding → integration), full API reference for all 5 exported functions/hooks, 9 proven invariants table with consequence analysis, and design decision rationale (window vs shuffle, Set-based exclusion, key derivation strategy, default window sizing)
- Linked new diversity-picking doc from README Documentation section

## [0.7.8] - 2026-02-18

### Changed
- Added collapsible "Proven properties" table to Diversity-Aware Randomization README section — documents 8 algorithmic properties verified by the 35-test suite (exclusion, graceful degradation, type generality, statistical diversity, window sliding, integration, key derivation, round-trip fidelity)
- Updated Engineering Highlights diversity row with exported interfaces, full function inventory, and cross-link to proven properties
- Refined test table description for diversity suite with superset-recent, immutability, 12-round no-triple-repeat, and build→flatten round-trip detail

## [0.7.7] - 2026-02-18

### Changed
- Exported `PickableField` and `PickableCategory` interfaces from `diverse-pick.ts` — consumers can now type-check against the expected shape instead of duck-typing
- Replaced `||` with `??` (nullish coalescing) in `buildRandomPrompt` category key derivation — only falls back to `category.id` when no fields exist, not on empty string
- Added inline documentation explaining why output keys derive from field key prefixes rather than category IDs (data model vs UI label divergence)

### Added
- 14 tests for `buildRandomPrompt` and `flattenPromptToText` — covers category key derivation, field pass-through, empty categories, unicode handling, empty value filtering, and build-flatten round-trip integration with diversity picker
- Total test count: 379 → 393 (17 files), assertions: 1,687 → 1,707

## [0.7.6] - 2026-02-17

### Changed
- Expanded "Diversity-Aware Randomization" README section from 4-line overview to full algorithm walkthrough with step-by-step click trace showing window sliding and graceful fallback behavior
- Added architecture table mapping the 4-layer stack (pure algorithm → React hook → wizard → Quick Mode) with file paths
- Enhanced feature bullet with cross-link to architecture detail section
- Updated Engineering Highlights and Challenges & Solutions entries with test counts, cross-links, and fallback documentation
- Improved test table description for diversity suite to explicitly name all tested functions

## [0.7.5] - 2026-02-17

### Changed
- Extracted `buildRandomPrompt` and `flattenPromptToText` pure functions from Quick Mode page into `diverse-pick.ts` — prompt assembly is now testable and reusable without React
- Made `useDiversePick` hook generic over value type `T` (default `string`) instead of hardcoded to `string`
- Reduced Quick Mode's `handleRandomize` from 18 lines of inline logic to 6 lines composing extracted utilities

## [0.7.4] - 2026-02-17

### Added
- 52 tests for web-side pure functions (`diverse-pick.ts`, `validation.ts`) — first test coverage for the web layer
- `diversePick` tests: empty array throw, exclusion behavior, full-pool fallback, statistical diversity, readonly safety, integration with `pushRecent` sliding window
- `validatePrompt` tests: type rejection (null/undefined/number/object/array/boolean), whitespace-only rejection, 10K char boundary, C0/C1 control char stripping, unicode preservation
- `validateApiKey` tests: format validation, injection defense (SQL, XSS, header injection), 256-char boundary, special character allowlist
- Total test count: 327 → 379 (17 files), assertions: 1,458 → 1,687

## [0.7.3] - 2026-02-17

### Changed
- Added "Data Pipeline" section to README documenting the 6 scripts that refresh and expand the prompt library (fetch → translate → extract → generate → update)
- Credited second prompt source `@YouMind-OpenLab/awesome-nano-banana-pro-prompts` (5,600+ prompts) — was previously undocumented
- Expanded multi-model table with per-model behavioral notes: DALL-E 3's revised-prompt feature, Kling's two-phase async polling architecture
- Updated Inspiration Gallery section with concrete numbers: 240 patterns across 5 categories, Showcase page with 13-category breakdowns
- Added `useInspirationData` hook to project structure (lazy-loading data layer for all prompt files)
- Expanded sound system description: 5 named sounds, off by default, opt-in, persisted preference
- Added Data Pipeline link to table of contents

## [0.7.2] - 2026-02-17

### Changed
- Added "Engineering Highlights" section to README — showcases technical decisions (zero-`any` types, composable pipeline, diversity-aware randomization, centralized validation, data-driven parsing, test invariants) with rationale for each
- Added "Diversity-Aware Randomization" and "Input Validation & Sanitization" architecture subsections documenting the sliding-window algorithm and centralized validation layer
- Updated project structure tree to reflect new files: `diverse-pick.ts`, `validation.ts`, `useDiversePick.ts`, `usePatterns.ts`
- Added 2 new Challenges & Solutions entries: randomize repetition fix and type safety at serialization boundaries
- Added "Zero Any" and "Assertions: 1,458" badges to header badge row

## [0.7.1] - 2026-02-17

### Security
- Added 7 HTTP security headers to all Next.js routes via `next.config.ts`: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, `X-XSS-Protection`, `X-DNS-Prefetch-Control`
- Sanitized upstream API error responses in all 3 generation routes (nano-banana, openai, kling) — error messages from third-party APIs are no longer forwarded to the client, preventing info leakage of internal hostnames, request IDs, and API internals
- Added `.catch()` guards on all upstream `response.json()` error parsing to prevent unhandled exceptions when APIs return non-JSON error bodies
- Mapped upstream HTTP status codes to generic client-facing messages (401 → invalid key, 429 → rate limited, other → upstream failure)
- Audited npm dependencies: 0 vulnerabilities in `web/` (root has no lockfile — CLI uses Bun)
- Reviewed CLI arg parsing and API input validation — existing `validation.ts` sanitization (length limits, control char stripping, API key format regex) is solid, no injection vectors found

## [0.7.0] - 2026-02-16

### Changed
- Extracted `diversePick` pure function and `pushRecent` helper into `web/src/lib/diverse-pick.ts` — diversity-aware random selection with sliding-window recent exclusion
- Created `useDiversePick` React hook (`web/src/hooks/useDiversePick.ts`) wrapping the pure function with per-field-key recent tracking via `useRef`
- Refactored `WizardStep.tsx` randomize handler to use `useDiversePick` instead of naive `Math.random()` — consecutive clicks now cycle through varied suggestions
- Refactored Quick Mode `handleRandomize` to use `useDiversePick` — full-prompt randomization avoids repeating the same suggestion per field across clicks

## [0.6.0] - 2026-02-16

### Changed
- Eliminated all `any` types from `cleanObject` in `src/generators/json.ts` — replaced with `unknown` for full type safety at the serialization boundary
- Unified `generateJSON` and `generateCompactJSON` into a single `generateJSON(prompt, compact?)` API — `generateCompactJSON` is kept as a deprecated re-export for backward compatibility
- Replaced 5-branch `else if` preset parsing chain in `src/cli/args.ts` with a data-driven `PRESET_FLAGS` lookup map — adding new presets is now a one-line change
- Removed dead `presetFlags` array from `args.ts` (declared but never referenced)

## [0.5.4] - 2026-02-16

### Changed
- Upgraded README to portfolio-grade with table of contents for quick navigation
- Added "How It Works" 3-step visual flow diagram for instant comprehension of the product
- Promoted Quick Mode feature to prominent callout (was previously undocumented in README)
- Updated testing section to reflect 327 tests across 15 test files (was stale at 303/14)
- Added cross-cutting invariants row to test table (24 tests were missing from the table)
- Wrapped Project Structure and Challenges & Solutions in collapsible `<details>` sections to reduce scroll fatigue
- Added author attribution link in footer
- Added showcase count detail (30 hand-picked + 113 AI-generated)

## [0.5.3] - 2026-02-16

### Added
- Cross-cutting test suite (`src/cross-cutting.test.ts`) — 24 tests covering cross-format consistency (NL vs JSON generators stay in sync on the same ImagePrompt), cleanObject edge cases (nested array filtering, deep empty object collapse, falsy value preservation), PROMPT_SECTIONS pipeline invariants (purity, return type contracts, fragment validation), and parseArgs boundary conditions (missing flag values, unknown flags, trailing commas)
- Documents intentional asymmetry: `semantic_negatives` is JSON-only, no NL section handles it
- Total tests: 327 (up from 303)

## [0.5.2] - 2026-02-16

### Added
- Template-through-pipeline integration tests (`src/core/templates.test.ts`) — 36 tests verifying every built-in template produces valid natural language and JSON output, vibes survive the pipeline, deep nested fields survive cleanObject, template merging with user data works correctly, and template data integrity (slug format, description length, aspect ratio consistency)
- Total tests: 303 (up from 267)

## [0.5.1] - 2026-02-16

### Fixed
- Widened `getNestedValue` type signature to accept `null | undefined` roots without throwing — matches runtime behavior that the function already handled safely
- Recovered 6 edge-case tests from failed agent branch (`passion/tests-diversity-picked-tests-mlofibhk`) that targeted the wrong file path after a refactor moved `setNestedValue`/`getNestedValue` to `lib/nested.ts`

### Added
- Tests for null/undefined root objects, falsy value preservation (`''`, `0`, `false`), in-place intermediate mutation, independent branch isolation, and a full wizard simulation roundtrip (267 total tests, up from 261)

## [0.5.0] - 2026-02-15

### Changed
- Converted `showPostGenerationMenu` from unbounded recursion to iterative `while` loop — eliminates stack overflow risk in long sessions with repeated copy/save actions
- Replaced 5 duplicated `p.cancel('Cancelled'); process.exit(0)` blocks in `prompts.ts` with a single `exitIfCancelled` assertion function that also provides TypeScript type narrowing
- Extracted `getNestedValue`/`setNestedValue` from `prompts.ts` into shared `src/lib/nested.ts` with proper `Record<string, unknown>` typing (replaced `any`), added guard against primitive intermediates in `setNestedValue`

### Added
- Unit tests for `getNestedValue` and `setNestedValue` (`src/lib/nested.test.ts`) — 13 tests covering dot-notation traversal, missing paths, null traversal, intermediate creation, sibling preservation, and primitive-to-object overwrite

## [0.4.5] - 2026-02-15

### Added
- API reference documentation (`docs/API.md`) covering all three generation endpoints (Nano Banana, DALL-E 3, Kling) with request/response schemas, validation rules, error codes, and rate limiting behavior
- Full CLI command reference with all flags, shortcuts, and usage examples
- Validation rules table documenting prompt length limits, control character stripping, and API key format requirements
- Documentation section in README linking to API reference and contributing guide

## [0.4.4] - 2026-02-15

### Changed
- Redesigned README as a portfolio-grade landing page with centered hero section, test count badge, and "Why This Exists" value proposition
- Added Quick Start section for instant onboarding (clone → run in 2 commands)
- Replaced ASCII architecture diagrams with Mermaid flowcharts (renders natively on GitHub)
- Restructured testing section as a scannable table with per-module test counts
- Converted Challenges & Solutions from prose paragraphs to a comparison table
- Promoted Privacy & Security to its own top-level section
- Added back-to-top navigation link and centered footer

## [0.4.3] - 2026-02-15

### Added
- Unit tests for category data integrity (`src/core/categories.test.ts`) — 16 tests validating all 13 categories are in `allCategories` and `categoryMap`, unique names and emojis, field key dot-notation validity, no duplicate keys across categories, non-empty suggestions, and core category prompt_type/subject.description presence
- Unit tests for display text wrapping (`src/cli/display.test.ts`) — 11 tests covering word-boundary wrapping, exact-width boundaries, long words exceeding width, unicode wrapping, empty input, and displayOutput integration via console capture
- Unit tests for Gemini analyzer error paths and parsing (`src/analyzer/gemini.test.ts`) — 14 tests covering missing API key error, missing file error, JSON markdown fence stripping (`\`\`\`json` and plain `\`\`\``), MIME type detection for all 5 supported formats plus fallback, and documents a known limitation where triple backticks inside JSON string values get silently stripped

## [0.4.2] - 2026-02-14

### Added
- Unit tests for all 13 section generator functions (`src/generators/sections.test.ts`) — 56 tests covering empty inputs, partial data, deduplication logic (hair style vs structure), action/body_position precedence, accessory field filtering, film texture date_stamp "none" exclusion, vibes formatting tiers (1/2/3+/4+), and PROMPT_SECTIONS pipeline order verification

## [0.4.1] - 2026-02-14

### Added
- Comprehensive TSDoc for the entire `ImagePrompt` type tree (`src/types/prompt.ts`) — every interface and field now has descriptions, examples, and cross-references
- JSDoc for all 13 section generators in `sections.ts` — documents output format, precedence rules, and edge cases
- JSDoc for `generateNaturalLanguage`, `generateJSON`, `generateCompactJSON`, and `cleanObject` with `@example` blocks and `{@link}` references
- Architecture note in README referencing inline documentation

## [0.4.0] - 2026-02-14

### Changed
- Extracted generic `useLocalStorage<T>` hook (`web/src/hooks/useLocalStorage.ts`) — typed, SSR-safe localStorage sync with cross-tab updates via `StorageEvent`
- Refactored `useFavorites` to use `useLocalStorage` — eliminated manual load/save boilerplate, fixed stale-closure bug in `toggleFavorite` by making it atomic
- Refactored `useFreeTier` to use `useLocalStorage` — removed standalone `getStoredUsage`/`saveUsage` functions, reduced from 86 to 52 lines

## [0.3.2] - 2026-02-13

### Added
- Unit tests for `JsonStore` (`src/lib/json-store.test.ts`) — 11 tests covering load defaults, deep-clone isolation, save/overwrite, roundtripping complex structures, exists check, and ensureDir callback
- Unit tests for packs and templates (`src/core/core.test.ts`) — 18 tests covering pack composition, preset expansion, deduplication, always-include-core invariant, full-coverage assertion, template integrity, unique names, and listing API surface

## [0.3.1] - 2026-02-13

### Fixed
- Fixed Passion Agent failures caused by hardcoded hook paths in `~/.claude/settings.json` — replaced `/Users/t./` with `$HOME` so hooks resolve correctly on both MacBook Pro and Mac Mini
- Root-caused 6 consecutive agent failures: SessionEnd hook `session-auto-save.mjs` couldn't be found on Mac Mini (user `tdot`) because paths were synced from MacBook Pro (user `t.`) via Syncthing

### Added
- Unit tests for CLI argument parser (`src/cli/args.test.ts`) — 22 tests covering all 15 flag branches, shorthand aliases, pack comma-splitting, favorites subcommands, and combined flag handling

## [0.3.0] - 2026-02-12

### Changed
- Extracted generic `JsonStore<T>` class into `src/lib/json-store.ts` to eliminate duplicated load/save boilerplate across storage modules
- Refactored `config.ts`, `favorites.ts`, and `presets.ts` to use `JsonStore` — reduced combined storage code by ~30% (52 deletions, 35 insertions)
- `presets.ts` uses a `storeFor(name)` factory pattern for its directory-backed collection
- Deep-clones default values to prevent shared-reference mutation bugs

## [0.2.3] - 2026-02-12

### Security
- Added centralized input validation and sanitization for all API routes (nano-banana, openai, kling)
- Enforce 10,000 character prompt length limit to prevent abuse via oversized payloads
- Strip control characters (null bytes, C0/C1 range) from prompts before forwarding to APIs
- Validate API key format and length (max 256 chars, alphanumeric + limited special chars)
- Updated Next.js from 16.1.1 to 16.1.6 to fix 3 high-severity vulnerabilities (DoS via Image Optimizer, HTTP deserialization DoS, unbounded memory via PPR)
- Verified no hardcoded API keys or secrets anywhere in codebase

## [0.2.2] - 2026-02-12

### Changed
- Added live demo link, bug report, and feature request links to README header
- Added environment variables table documenting `GEMINI_API_KEY` server-side scope
- Added "Deploy Your Own" section with Vercel one-click deploy button and manual instructions
- Added API key pricing table with per-image costs for Gemini, DALL-E 3, and Kling
- Fixed prompt count discrepancy: updated from 1,050+ to 1,180+ to match actual data

## [0.2.1] - 2026-02-12

### Changed
- Rewrote README as portfolio-grade documentation covering both web app and CLI tool
- Added multi-model comparison table, free tier documentation, CLI command reference
- Added architecture section with composable pipeline diagram and page flow
- Restructured project tree to reflect full codebase (analyzer, hooks, inspiration, data pipeline)
- Screenshots now displayed in responsive table layout
- Tech stack shown as web/CLI comparison table
- Added badges for Bun runtime and MIT license

## [0.2.0] - 2026-02-12

### Changed
- Refactored natural language generator into composable section pipeline
- Extracted 13 independent prompt section generators into `sections.ts`
- Reduced `natural.ts` from 131 lines to 18 lines using `flatMap` pipeline pattern
- Each section (subject, hair, clothing, camera, etc.) is now an independently testable pure function
- Exported `PROMPT_SECTIONS` array and individual section functions for external use and custom pipelines

## [0.1.1] - 2026-02-12

### Added
- Unit tests for prompt building edge cases: action/body_position precedence, section ordering, deep nesting cleanup, Unicode handling, generator consistency
- Testing section in README

### Fixed
- 15 pre-existing test failures caused by capitalization sensitivity when testing sections in isolation without a subject
