---
name: shot-grammar
description: Search, score and direct AI image and video prompts. Use when the user asks for an image or video prompt, wants a draft prompt improved or critiqued, asks "is this prompt any good", "why does this look AI", "make this more cinematic", wants prompts shaped for a named image or video model (the current list is in the Choosing an engine section), or wants to find a working reference prompt for a look. Scores a draft on six axes (subject, setting, light, camera, grade, mood) before anything is rendered, so weak prompts get fixed instead of paid for. Every corpus prompt carries its author credit.
---

# Shot Grammar

Most prompt tooling hands you text and leaves you to find out whether it was
any good by paying for a render. This one grades the prompt first, names the
axis that is weakest, and tells you what to add.

## The six axes

A prompt is scored 0–5 on each, out of 30:

| Axis | What it wants |
|------|---------------|
| **Subject** | Who or what is in frame, and what they are doing |
| **Setting** | Where this happens |
| **Light** | Source *and* quality. The single biggest knob between "looks AI" and "looks real" |
| **Camera** | Lens, angle, distance, depth of field |
| **Grade** | How colour behaves — teal-orange, bleach bypass, film stock |
| **Mood** | The feeling or the reference |

Tiers: **FLAT** (0–8) · **WORKABLE** (9–16) · **STRONG** (17–23) · **DIRECTED** (24–30).

Calibrated, not asserted: 85% of the 1,070 known-good prompts in the corpus
score workable or better (median 22/30), while junk like
`8k masterpiece highly detailed` tops out at 2.

## Score a draft

```bash
bun run skill/scripts/score.ts "your prompt here"
bun run skill/scripts/score.ts --json "your prompt here"   # machine-readable
```

Prints each axis, which terms matched, every modifier that moved the score
and why, and the single highest-leverage next addition.

Use this **before** rendering, and again after editing. If the user gives you
a prompt and asks for a render, score it first and say what you found — a
5/30 prompt is worth thirty seconds of fixing before it is worth money.

## Find a reference prompt

```bash
bun run skill/scripts/search.ts "neon portrait"
bun run skill/scripts/search.ts --video --limit 10 "drone shot"
bun run skill/scripts/search.ts --json "film grain"
```

Searches 1,427 prompts that are known to work. Title and tag matches outrank
body matches. Each result carries its shot score, so you can see at a glance
which references are actually well-built.

**Every result carries its author.** Keep the credit line when you reuse one.
These were written by named people, and two of the upstream repos carry
licence terms that require attribution to travel with the text. Stripping it
launders someone else's work.

## Writing a prompt from scratch

Work the six axes in order. Do not stop at Subject, which is where almost
every weak prompt stops.

A prompt that scores DIRECTED reads roughly like:

> A weathered fisherman mending nets on a rain-slicked harbour wall at dawn,
> backlit by low golden hour sun with a soft rim on his shoulders, shot on
> 85mm with shallow depth of field and heavy bokeh behind him, muted teal and
> orange grade on Kodak Portra film grain, quiet nostalgic documentary mood.

Every clause after the first is doing work. Note what is *not* in it.

## What not to append

`8k` · `masterpiece` · `best quality` · `highly detailed` · `award winning` ·
`trending on artstation` · `unreal engine` · `octane render` · `stunning` ·
`beautiful` · `hyperrealistic`

These read as effort and steer nothing. They have been trained through, and
they compete for attention with the tokens that actually carry the shot. The
scorer penalises them, capped, because their presence usually means the rest
of the prompt is thin — the fix is to specify an axis, not to delete a word.

A **negative prompt** is worth more than any of them and most people skip it.
The scorer rewards one.

## Choosing an engine

Match the engine to the job rather than defaulting. Each entry below carries the
maker's own page and the date it was checked. Models with no official page
are left out. Retired models still open from saved work but are not offered.

<!-- models:start -->
Checked 2026-12-16. Written from the registry; run `bun run skill/scripts/models.ts --write` after it changes.

**Image**
- **Nano Banana 3** (Google, 2026-12, can make). Write full sentences. Put each word to draw in quotes and say what it is. Name HEX colours. Change one thing per turn and say what to keep. Source: https://aistudio.google.com/docs/models/gemini-nano-banana-3.md
- **Nano Banana Pro** (Google, 2025-11-20, can make). Write full sentences. Put each word to draw in quotes and say what it is. Up to 14 reference images. Change one thing per turn and say what to keep. Source: https://aistudio.google.com/docs/models/gemini-3-pro-image.md
- **GPT-Image-2.6 Sunburst** (OpenAI, date not printed, can make). Say what you want, not what to avoid: there is no negative field. Quote exact words to draw. Detailed compositions and editing. Source: https://developers.openai.com/api/docs/models/gpt-image-2.6-sunburst
- **GPT-Image-2.6 Flare** (OpenAI, date not printed, can make). Say what you want, not what to avoid: there is no negative field. Quote exact words to draw. Fast generation. Source: https://developers.openai.com/api/docs/models/gpt-image-2.6-flare
- **Seedream 5.5** (ByteDance, 2026-10-28, prompt only). Name reference images as Image 1, Image 2. Up to 10. Edits keep subject, composition and style across turns. Source: https://ai.byteplus.com/ark/region:ap-southeast-1/docs/seedream-5-5
- **Qwen-Image 3.0** (Alibaba, 2026-08-04, prompt only). Up to 4,500 tokens is fine. A negative prompt is a separate field on 3.0, so keep exclusions out of the sentence. Name edit images in plain words. Source: https://www.alibabacloud.com/help/en/model-studio/qwen-image-generation-and-editing-api-reference
- **FLUX 3.1 Image** (Black Forest Labs, 2026-12-03, prompt only). Name references as Image 1, Image 2. Put exact words to draw in quotes and say where. HEX colours work. There is no negative field. Source: https://docs.bfl.ml/flux_3_1/flux31_image_overview.md
- **Ideogram 4.6** (Ideogram, 2026-11-19, prompt only). Up to 10,000 characters. Quote the words to draw, keep them short, name them early. Say what you want; there is no negative field. Source: https://ideogram.ai/models/4.6/

**Video**
- **Kling 4.5 Preview** (Kuaishou, 2026-12-14, can make). Write subject, action, camera move, then sound. Put each spoken line in quotes and name who says it. 3 to 45 seconds, sound on every clip. No reference images in the preview. Source: https://kling.ai/blog/kling45preview-is-now-live-subscribers-get-early-access
- **Kling 4.0** (Kuaishou, date not printed, prompt only). Name references @Image1, @Video1, @Element1 by position. End with one Sound: line. Several shots go in a multi_prompt list, not in the text. Source: https://fal.ai/learn/tools/how-to-use-kling-4-0
- **Seedance 2.5** (ByteDance, 2026-07-31, can make). Write subject, action, scene, style, camera, sound. Name references @Image1, @Video1 in upload order. For several shots write time ranges like 0-5 seconds: ... on their own lines. Leave things out by writing "no subtitles" in the prompt. Source: https://ai.byteplus.com/ark/region:ap-southeast-1/docs/seedance-2-5
- **Veo 3.1** (Google, 2025-11-17, can make). Sound is always on. Write speech as: the man in the red hat says: "..." and put sound effects and ambience in their own sentences. Never write "no" or "don't": list what to leave out as plain nouns. Source: https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/veo/3-1-generate.md
- **Gemini Omni 1.2 Flash** (Google, 2026-11-05, prompt only). It may cut between shots unless you say "single continuous shot". Describe the sound you want, or say "No dialogue". Time blocks like [0-5s] work. Say what to keep when you edit. Source: https://aistudio.google.com/docs/models/gemini-omni-flash.md
- **Wan 3.0** (Alibaba, 2026-08-06, can make). Up to 20,000 characters. Sound is on by default. Write speech as: says: "line". For several shots use clock ranges like (0:00 - 0:03) with one shot each, about 4 to 6 seconds apiece. Source: https://www.alibabacloud.com/help/en/model-studio/wan3-video-generation-guide
- **FLUX 3.1 Video** (Black Forest Labs, 2026-12-09, prompt only). Sound is always on. Name references as image 1, video 1, audio 1. Use one framing term, one movement term and one action; do not stack camera words. 5 to 20 seconds. Source: https://docs.bfl.ml/flux_3_1/flux31_video_overview.md
- **Runway Gen-4.5** (Runway, 2025-12-01, prompt only). 1,000 characters at most. One shot. Write: [camera] shot of [subject] [action] in [environment]. Say what you want, never what to avoid. No sound. Source: https://runway.com/research/introducing-runway-gen-4.5
- **Luma Ray3.2** (Luma, 2026-06, prompt only). Plain prose. 5 or 10 seconds. A start frame and an end frame can anchor it. No sound is documented. Source: https://docs.agents.lumalabs.ai/guides/model/
- **MiniMax H3** (MiniMax, date not printed, prompt only). Up to 7,000 characters per text item. Sound is on unless switched off in the request. The docs give no camera words, shot syntax or speech format. Source: https://platform.minimax.io/docs/api-reference/video-generation-v2-create
- **LTX-2.5** (Lightricks, 2026-08-11, can make). Write one flowing paragraph and include the sound, with a source you can point to. Put speech in quotes and say the language. Do not ask for on-screen text. 2 to 4 shots can follow in order inside the paragraph. Source: https://github.com/Lightricks/LTX-Video
- **HunyuanVideo 1.5** (Tencent, 2025-11-20, prompt only). Longer, detailed prompts work better. Prompt rewriting is on by default in the maker code. No sound. Source: https://huggingface.co/tencent/HunyuanVideo-1.5
<!-- models:end -->

For one model's rules, limits and official example prompts, run
`bun run skill/scripts/models.ts <id>`.

Video prompts need two axes the image ones do not: **camera movement** and
**subject movement**. A static description rendered as video gives you a
still that drifts.

## Rendering

The generation routes live under `web/src/app/api/generate/<engine>/`. Start
the app with `cd web && npm run dev`, or use the hosted build at
<https://prompts.tdotssolutionsz.com>.

Do not spend a paid generation on a prompt you have not scored.

## Sources and credit

The corpus is assembled from five upstream repositories and the X creator
community, with per-prompt attribution down to individual handles — 387
distinct credited authors. Full breakdown, with live repo metadata, at
`/sources` on the site.

- **YouMind-OpenLab/awesome-nano-banana-pro-prompts** — CC BY 4.0
- **ZeroLu/awesome-gpt-image** — MIT
- **ImgEdify/Awesome-GPT4o-Image-Prompts** — MIT
- **songguoxs/gpt4o-image-prompts** and **songguoxs/awesome-video-prompts** — no
  stated licence; used with attribution pending a response from the author
- **Anil-matcha/Awesome-GPT-Image-2-API-Prompts** — no stated licence, same

Titles were translated from Chinese, patterns extracted, and preview images
generated — changes were made to the CC BY 4.0 material.
