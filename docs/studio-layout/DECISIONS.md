# Decisions made during the night run

Nobody was awake. Each line is a call that would otherwise have been a question.

1. **Branch name.** The run was told `studio-layout`. This session may only push to `claude/studio-layout-hu05wv`, so the work is there. Same intent, different name.
2. **Fourth reference: Freepik Spaces.** Picked for its list node (one input fans out into many runs), which is what the Factory's variations step does.
3. **Accent stays hot pink `#ff2d7a` on true black.** It is already the product's Night palette from 2.3.0; a new colour would be a second redesign nobody asked for.
4. **The prompt text is the prompt.** Chips write into the text you can see; there is no hidden structured copy. What the studio adds on send (look, aspect ratio) is shown on the box as "Adds: ...". Reason: a studio that sends words you cannot see is hard to trust.
5. **Every engine gets plain sentences in the studio.** The wizard sends Nano Banana a JSON object; the workspace sends it the sentence, so one box works for all nine engines. The wizard is untouched.
6. **Copy saves a take.** Most visitors have no key for eight of the nine engines, so a studio whose middle only fills when you spend would stay empty. A written prompt is a result here.
7. **Phones get the studio home at `/`, not the swipe feed.** The brief asks for the home to be a wall of work at 390 px. Swipe is the fourth tab on the rail and keeps `/swipe`.
8. **The old landing page moved to `/about`** instead of being deleted. It never had its own URL, so there is nothing to redirect; its copy is kept for search and for anyone who wants the explanation.
9. **`/create` (the engine picker) stays.** The tap wizard's back button and the swipe feed point at it, and the brief says the taps wizard stays. The studio's engine pill does the same job inside the box.
10. **Home tiles are only pictures that live in the repo and passed the existing likeness and suggestive-framing holds.** The 1,393 library prompts without a local picture stay in the Library. Five cards that draw someone else's character or a real person in another medium (a crocheted Einstein, Lara Croft, Zootopia, Kirby, a branded horror set) were left off the wall even though the swipe feed shows them.
11. **Camera-move tiles animate a still.** There is no video in the repo and making one costs money. The tile performs the move (push in, pan, orbit) on the picture with CSS, on hover with a mouse and always on touch, never under reduced motion.
12. **Factory writes prompts; it does not batch-generate.** Eight free pictures in one press would burn a third of a visitor's daily free tier. The set opens in Create as takes, and each is made one at a time by choice.
13. **Factory cards have a fixed chain, not free wiring.** A newcomer has to get it in ten seconds; a board where wires can be wrong does not pass that. Cards drag and the wires follow, so it still reads as a canvas.
14. **Fonts self-hosted.** The Google Fonts `@import` blocked first paint. The same three families now ship from the app (SIL OFL). Cormorant Garamond (one utility class) was dropped to the system serif.
15. **Version 3.0.0.** The home page and the main flow changed; that is a major.
16. **The rail is on the older library pages too** (feed, showcase, gallery, sources, anatomy, settings, blog) so the Library tab does not drop you out of the studio. Those pages keep their old headers; restyling them is a separate job.
17. **Critic rounds use a mocked make.** The test browser answers `/api/generate/*` itself with a picture from the repo. No image or video API was called at any point.
18. **The Factory can make its set (changes decision 12).** Critic round 1 named this as the one gap: every reference shows each step's result as a picture on the card. The set card now has Make all, each version is a tile that fills in place, and the set arrives in Create grouped under one line. It uses the same route, the same key and the same free tier as the Make button: nothing on the server changed. On the free tier it runs only as many as are left today and says how many wait. Two at a time, so a set does not hammer the route.
19. **Takes keep one size on desktop.** A justified wall made one take bigger than its neighbours. Takes now sit at one row height and their own shape.
20. **Details moved from a right panel to a stage.** Critic round 2: a made picture stayed a thumbnail. The brief asked for details on the right only when you pick one; they are still only there when you pick one, but they now sit beside a large view of the take instead of in a narrow panel. Making a take puts it on the stage.
21. **Phone sheets stop above the tab bar.** They used to slide under it and hide their last row.
22. **The stage gives up height for the takes row.** Critic round 3: work has to pile up where you can see it. The picture is a little smaller on the stage; pressing it still opens it full size.
23. **A take remembers its box.** Reuse and a Factory set restore the chips and the look, not flat text. Copying an unchanged prompt twice does not make a second take.
