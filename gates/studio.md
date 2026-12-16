# Gate: studio layout

The app today is a landing page with a wizard behind a button. The gate is passed when it reads and works as a studio: you open it, you are already in the tool, and work piles up where you can see it.

## References

Read from their public pages and help docs on 2026-12-16. Notes only, no images taken. Full notes with sources and what could not be verified: `docs/studio-layout/REFERENCES.md`.

| Reference | What it does | What it does better than us today |
|---|---|---|
| Higgsfield home and apps | The home is finished work and apps, each a card with a picture, a name, one line and one action. Apps are grouped by job (Ads and Products, Games and Characters, Face and Identity). A showcase has "Recreate" on the work itself. | Our home explains the product in paragraphs. You cannot press a picture and land in a tool with that picture's prompt in it. |
| Higgsfield Canvas | A board of nodes (text prompt, generation, reference) wired output to input. Templates name inputs by role (Product, Start Frame, Style Reference). Each node runs on its own and keeps its result on its face. | We have no way to see a prompt as steps. Our nine-step wizard hides each answer once you leave the step. |
| Runway app | Quiet dark workspace. A left bar that never moves (New Session, Home, Tool, Workflows, Assets). The prompt panel carries the model picker and cost. Results stack in one session. | Our tools are separate pages. Engine, prompt, preview, generating and result are five full-page loads, and nothing you made is visible while you write the next one. |
| Krea image tool | Prompt box at the bottom of the screen, model name on its left edge, settings (aspect ratio, style) under the box. Each prompt adds a row; hover gives Retry and Reuse parameters. | Our engine, shape and style live in three places (engine picker, settings page, wizard steps). Nothing can be reused from a result. |
| Freepik Spaces (the one we picked) | Input ports on the left of a node, output on the right, flow one way. A list wired into one input runs once per item. Work happens inside the node. | We have no batch. One prompt at a time, and a variation means retyping. |

## What stays ours

Nine engines. The guided questions (subject, place, light, lens, colour, camera move). 1,546 prompts. The scorer (six axes, 30 points). The tap wizard at `/create/[model]`. Creators credited on every borrowed prompt. The free tier exactly as it works now: same limits, same keys, same server checks.

## Numbers

Measured on the running build (`next build && next start`), Chromium, phone profile 390 x 844 with 4x CPU slowdown and "Fast 4G" (1.6 Mbps down, 150 ms round trip).

| # | Gate | Pass |
|---|---|---|
| 1 | First contentful paint on `/`, `/studio`, `/factory`, phone profile | under 1.5 s |
| 2 | Cumulative layout shift on the same three pages, both sizes, through load and one prefill | 0.00 (under 0.01 counted as none) |
| 3 | Every control reachable by keyboard: tab order follows the screen, focus is visible, popovers close on Escape and return focus, no trap | 100% of controls on the three pages |
| 4 | Newcomer reaches a finished, scored, copyable prompt from a cold `/` | under 20 s, and no more than 3 presses |
| 5 | Phone, 390 px: no sideways scroll, targets at least 44 px, prompt box reachable with a thumb on every workspace state | all |
| 6 | Reduced motion: no zoom, no fill animation, no moving tiles | all |
| 7 | Existing test suite | green, with new tests for the new logic |
| 8 | Money spent by the build, tests and critic rounds | 0 (no image or video API call) |
| 9 | Old URLs | each one answers 200 or redirects |

## Look

Real black ground, white type, one loud accent (the hot pink already in the product). No cream, beige, muted gold, sage, taupe. No gradient text, tickers, marquees, glowing status dots, sparkle icons, or rows of three identical cards. Section headings are plain labels. Motion is quick and physical: things grow from where they were pressed.

## Critic

A critic with fresh context gets this file and the running pages at 1440 and 390. It scores out of 100 against the references and names one gap. Stop at 85 or after 6 rounds. Two rounds without movement means the approach changes, not the polish.

| Round | Score | The one gap |
|---|---|---|
| 1 | 76 | The Factory never made anything, and its batch landed in Create as a wall of identical text. Fixed: the set card makes each version on its own tile, and a set stays grouped in Create with a Make all button. |
| 2 | 82 | The workspace never showed a made picture at a size you can judge. Fixed: the picked take fills a stage with its details and the reference beside it, other takes sit in a strip with Reuse, Copy and Retry on hover, and a press opens the picture full size. |
| 3 | 83 | With a picture on the stage, earlier takes fell behind the prompt box. Fixed: the stage is capped so stage, a full row of takes and the box all fit at 900 px with no scrolling. Reuse and Factory sets now bring their chips and look back into the box. |
| 4 | 84 | A Factory set dissolved the moment one of its pictures went on the stage. Fixed: the set row stays under the stage in order, with its title, count and Make the rest, labels under the pictures, and arrow keys to step. Approach changed here (gains had slowed to a point a round): this pass also swept every listed defect, not only the one gap. |
| 5 | 83 | The workspace opened black: the pressed picture and the starters were gone. This was a regression from the round 4 pass (a block of markup was cut by mistake), not a design choice. Fixed and made stronger: the pressed picture now lands on the stage as the reference with a Make yours button. A browser smoke check of every key state at both sizes now runs before each round. |
| 6 | 85 | Stop line reached. Next gap, not fixed: a typed sentence gets less help than a pressed tile (low score, empty chips, and the existing scorer misses plain subjects). One gate item from this round was fixed after scoring: under reduced motion the pending fill now holds still. |
