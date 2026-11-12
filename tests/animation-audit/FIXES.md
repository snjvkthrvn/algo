# Animation audit fixes

The master [REPORT.md](REPORT.md) governs this work. The struck duplicate-D
claim was left alone. The seven implementation changes were committed in the
requested order on `feature/huashu-full-game-revamp`.

| Step | Before | After | Evidence |
| --- | --- | --- | --- |
| 1 · `ead204b` | Cursor auto-focus killed the choice entrance tween at zero/partial alpha. | Hover/focus finishes visibility before applying its state; disabled choices keep their dimming. Four regression tests cover zero/partial alpha and disabled state. | `fixed-P3_1_NameplateGates` and all HH/Core choice recordings; all three choices have alpha 1 before navigation. |
| 2 · `866cd76` | P0_1 used scale 0.25; tiny movement and competing tweens read as teleportation. Door light remained as a slab. | Scale 1 (64×64 frame), 120 ms slides with directional animation, input protected during each step, and a fading/destroyed door light. | `fixed-P0_1_FollowThePath`; frame-by-frame position samples contain intermediate coordinates. |
| 3 · `56937d9` | Root/container/canvas defaults could disagree; raw clips opened on white. | Root, body, container, canvas CSS and Phaser boot use `#081820`. An early inline root style and dark color-scheme precede loading. | [Pre-Phaser paint](frames/fixed-first-app-paint.png), captured with the main module blocked, is uniformly RGB(8,24,32). See the raw-video limitation below. |
| 4 · `54ff842` | An invisible, unskippable 11.2 s opening froze the hero. UI camera routing hid nested cinematic children. | Visible Space / gamepad A / click dismissal releases the story gate and cancels its remaining timers and tweens. Nested children inherit their container's camera. | `fixed-PrologueScene`; held Right moves after dismissal. UI camera regression test passes. |
| 5 · `992cd3c` | Ferry score overlapped boat #3; arrivals began near a destination. Round text covered the graph, weights 7/6 shared an anchor, Echo phase text hit the controls. | Score at height−88, offscreen boat arrivals/reflow, round and Echo labels at y=152, and distinct grid-snapped diagonal weights. | `fixed-P5_1_FerryQueue`, `fixed-P7_2_ShortestPath`, `fixed-P7_3_CycleCourt` (Round 2), `fixed-Boss_Echo`. |
| 6 · `d3c680a` | Sentinel lacked breathing; barks covered figures/plaques; serpent had edge remnants. | 1200 ms yoyo breathing (respects reduced motion at creation), side-positioned Sentinel/Shuffler speech, and transparent serpent edge cleanup. | `fixed-Boss_Sentinel`, `fixed-Boss_Shuffler`, `fixed-Boss_MirrorSerpent`; PNG is RGBA with transparent corners. |
| 7 · `40e6c41` | Stack/queue arrivals appeared in place or competed with removal; component fill snapped and accepted duplicate pending clicks. | Staggered stack entries, physical push-to-stack / pop-to-tile motion, queue entry/reflow, BFS-ordered scale/fill tweens, and guards against repeated actions. Scene restarts reset local state; scene-owned timers/tweens are cleaned up. | `fixed-P4_1_ScrollStack`, `fixed-Boss_Recursion`, `fixed-Boss_Reconciler`, `fixed-P7_4_ComponentFields`; component spam counts once, Recursion reaches phase 3, Reconciler reaches phase 2. |

## Verification

- Vitest: 96 files, 533 tests passing, including the new ChoiceButton and UI camera regressions. Single-worker execution respects the 8 GB machine.
- `npm run build`: passed. Vite retains its existing large-chunk warning.
- `scripts/record-animation-fixes.mjs` records 23 affected scenes sequentially,
  checks behavior, and collects browser errors and machine-readable facts in
  [fix-verification.json](fix-verification.json). It uses the existing Chromium
  installation, so no browser installation is required.
- All 23 recorded scene checks passed, with zero browser page errors. All
  23 MP4s and contact sheets were regenerated. The choice buttons, larger
  walking hero, ferry arrivals, Round 2 header, weights and Echo label were
  visually checked in the new evidence. The first sampled tile is dark in
  every new contact sheet; that sample does not replace decoding frame zero.
- Raw recordings: `clips-raw/fixed-<SceneKey>.webm`; MP4 exports:
  `clips/fixed-<SceneKey>.mp4`; 2 fps contact sheets:
  `frames/fixed-<SceneKey>-sheet.png`; focused stills:
  `frames/fixed-<SceneKey>-check.png`.
- The original recorder was also run with `ONLY=P7_4_ComponentFields`.
  Its original artifacts were backed up under `before/` before recording.

```powershell
npm run dev
node scripts/record-animation-fixes.mjs
pwsh -File scripts/convert-animation-clips.ps1
```

The harness supports `ONLY=SceneKey,SceneKey`. Captures of direct calls into
scene methods are instrumentation for reproducible animation/phase checks;
they do not establish end-to-end keyboard/gamepad coverage for every puzzle.
P0_1 separately receives a real keyboard step, and Prologue uses Space and
held Right.

## Remaining limitations and follow-up

- **Raw recording frame zero still can be white.** Playwright starts video on
  the new `about:blank` tab before navigation. A freshly recorded P7_4 raw
  frame zero was all 921,600 white pixels even after the page fix. This was
  preserved, not trimmed or hidden. Decoding the actual first frame of each
  new MP4 found white in 22 of 23 exports ([frame data](fix-frame0.json)).
  The 2 fps contact-sheet filter skips that very brief prefix; all first
  sampled tiles are dark ([sheet data](fix-contact-sheets.json)). Therefore
  the literal requirement for no white video frame zero remains unmet.
  The separate pre-Phaser screenshot verifies that the application's first
  paint is dark; the JSON records `phaserLoaded: false` during that check.
- Archivist, Recursion, Reconciler, Pattern, Echo, and Protocol Omega still
  need boss figures. No replacement figures or Regions 4–9 art were created.
- Other findings in the master report outside the seven requested steps
  (keeper placement, overworld HUD overlap, water ambience, etc.) were not
  part of this change.

## Existing serpent asset edit

The built-in imagegen tool edited
`public/assets/visual_revamp/bosses/mirror_serpent.png` in place; the existing
manifest key/path and in-game display size are retained. The selected RGBA
output is 1774×887, larger than the original 480×240 canvas; it is an image
model cleanup, not a pixel-identical alpha-only operation. The sprite's pose
and identity were visually checked in the game.

Final prompt:

> Edit only this existing game sprite's alpha mask. The faint blue / gray /
> checkerboard stippling just outside the black silhouette is unwanted
> leftover background. Erase ALL those detached dither pixels, blue fringe,
> rectangular checker remnants, halo and edge speckles. Do not add anything.
> Keep every opaque interior pixel of the serpent and water-splash artwork
> unchanged. Maintain the same low-resolution chunky pixel-art appearance,
> face, horns, scale motifs, blue colors, curled body, tail, water splashes and
> composition. Output real transparency around the black outer contour and
> through the negative spaces inside the curl. Hard clean pixel silhouette,
> zero halo, zero semitransparent checkerboard edge. Preserve original 480 by
> 240 canvas if possible; no resynthesis or smoother new art.
