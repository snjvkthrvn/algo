# Animation Audit — *Algorithmia: The Path of Logic*

> **Method:** Playwright `recordVideo` clips (1280×720, Chromium, RAF unthrottled)
> reviewed as dense frame contact-sheets (2 fps tiles + 1 fps strips) because this
> session cannot attach video directly. Every claim below cites the clip and the
> sheet row where the motion is visible. Raw WebMs in `clips-raw/`, MP4s in
> `clips/`, sheets in `frames/`. Companion to the stills audit
> (`visual_and_game_audit.md`, 82 screenshots, commit `9caf066`).

## Coverage

| Set | Scenes | Clips |
|---|---|---|
| Pilot (deep review) | Menu→Prologue, `P0_1`, `HH_1`, `Boss_Sentinel`, `TR_1`, `AP_1` | `01`–`06` |
| All-scenes sweep | 52 remaining scenes (9 overworlds, 38 puzzles/bosses, 5 meta) | `all-<SceneKey>` |

## Pilot findings (6 clips, deep review)

### What works
- **Title decrypt-in** (`01`, sheet row 1): gibberish glyphs resolve to
  `ALGORITHMIA` left-to-right over ~1.5 s. Clear, on-theme, well paced.
- **Pixel-dissolve transition** (`01`, row 2): NEW GAME dissolves through a
  checker dissolve into the Prologue. ~0.5 s, no black flash beyond one frame.
- **Camera follow** (`05`, rows 4–5): `TR_1` pans north smoothly when the
  player nears the gate; no judder at 2 fps sampling.
- **Selection pulse** (`04`): the white ring travels hex-to-hex on input in
  `Boss_Sentinel`; cause → effect is readable within one frame step.

### Confirmed defects (motion corroborates the stills audit)
1. **[P0] Choice Button `[1]` never fades in** — `03-hh1-choice-reveal`:
   from the first settled frame (sheet row 3) only two pale buttons render at
   the bottom; the leftmost slot stays empty for the whole 19 s clip while
   hover focus moves across the row. Not a timing artifact — it never arrives.
2. **[P0] `P0_1` has no walk cycle, only a teleporting cursor** — `02`:
   arrow inputs step a tiny cyan diamond one tile per press. No character
   sprite is visible at any frame; locomotion reads as a UI cursor, not a hero.
3. **[P1] `TR_1` keeper stands in the river for the full clip** — `05`:
   the green keeper at the left waterline never moves; the player speck stays
   on the south bank. Confirms the `southWalkY` placement defect in motion.
4. **[P1] Boss idle is a statue** — `04`: `Boss_Sentinel`'s figure does not
   bob, blink, or breathe across 19 s; only the player's ring animates.
5. **[P2] Swap juice is sub-threshold in `AP_1`** — `06`: two `Space` swaps
   produce only a faint ring shift under one crate at 2 fps sampling; no arc,
   no particle burst is visible. Feedback may exist but is under-animated.
6. **[P2] Overworld locomotion unverified** — `01`: after the dissolve, the
   Prologue avatar stays centred on the platform through 4 s of held arrows
   (region-card/dialogue may be eating input). Needs a retest with dialogue
   dismissed before this can be scored.

## Audit Health Score (all 58 clips)

| # | Dimension | Score | Key finding |
|---|---|---|---|
| 1 | Accessibility (motion) | 2/4 | No reduced-motion path; feedback often color-only (cyan/red) |
| 2 | Performance | 3/4 | Camera pans and portal pulses stay smooth; no jank at 2 fps sampling |
| 3 | Theming (motion language) | 2/4 | Two dialects: kinetic first-3 rooms vs teleport-swap Regions 4–9 |
| 4 | Responsive (timing) | 2/4 | White first-paint flash in ≥9/58 clips; reveal timing races input focus |
| 5 | Anti-Patterns | 2/4 | No AI-slop easing, but pervasive instant teleports and statue bosses |
| **Total** | | **11/20** | **Acceptable — significant work needed** |

### Anti-Patterns Verdict
**Pass with flags.** This does not read as AI-generated: the title decrypt,
pixel-dissolve, and hex-ring pulse are distinctive and intentional. The tells
are craft gaps, not slop — state changes that teleport instead of tween
(stack pushes in `SS_1`/`Boss_Recursion`, queue chips in `QC_1`, floats in
`TR_4`), and bosses that never idle (`Boss_Sentinel`, 19 s statue).

### Executive Summary
- Health score **11/20 (Acceptable)**. Issues: **2×P0, 5×P1, 7×P2, 2×P3**
  (+1 dev-only note). Merged master: this report + timestamped cross-check in
  `video_deep_dive_audit.md` (Gemini brain artifact, same 58 MP4s).
- Motion corroborates every P0 in the stills audit and adds two new systemic
  findings: the white first-paint flash and the Prologue-only locomotion lock.
- Fix order: Button `[1]` reveal → `P0_1` walk → white flash → boss idles.
- Timestamps are clip time (includes ~4–6 s boot). MP4s are 30 fps exports:
  motion is judged smooth/not-smooth only; no 60 fps claim is made.

## Detailed findings

- **[P0] Choice Button `[1]` never animates in** — `03` at `00:08`–`00:19`
  (hover preview for slot 1 appears at `00:15` with no button box), plus
  `all-P3_2/3/4`, `all-Boss_Archivist`, `all-P8_1..4`,
  `all-Boss_ProtocolOmega`. Category: Responsive. Impact: first option is
  unselectable-looking for the whole clip; in HH rooms it freezes as a dim
  text-less slab. WCAG 2.1 §2.1.1 (keyboard operability perception). Fix:
  restore alpha on hover/focus in `ChoiceButton.setHovered()`. Suggested:
  `/harden`.
- **[P0] `P0_1` locomotion is a teleporting speck, not a walk** — `02` at
  `00:05`–`00:13`. Category: Theming. Impact: the hero is invisible;
  movement reads as a UI cursor stepping tiles. Fix: scale 1.0 + ~120 ms
  slide tween between tiles. Suggested: `/animate`.
- **[P1] White first-paint flash** — ≥9/58 clips open on a pure `#FFFFFF`
  frame, proof frame `all-P7_4_ComponentFields` at `00:00` (also
  `all-QueueCanalsScene`, `all-P0_2`, `all-P1_2`, `all-Boss_Shuffler`,
  `all-P4_3`, `all-P5_4`, `all-P7_3`, `all-P8_1`). Category: Performance.
  Impact: flash on scene entry; photosensitivity-adjacent (§2.3.1 caution).
  Fix: dark canvas-container background (`#081820`) before Phaser boots.
  Suggested: `/optimize`.
- **[P1] Prologue overworld ignores held arrows from spawn** — `01`,
  `all-PrologueScene` at `00:05`–`00:14` (9 s frozen); AP/TR overworlds
  walk fine. Category: Accessibility. Impact: first room teaches "controls
  don't work". Fix: release the intro gate or show the dismiss prompt.
  Suggested: `/harden`.
- **[P1] Boss entity gaps (6 ghosts of 9)** — `04` Sentinel is a statue for
  19 s (barks at `00:08`/`00:12` cover its head + `BEST 1` plaque);
  `Boss_Shuffler` hidden by its banner until `00:11`, then static;
  `Boss_MirrorSerpent` slides in at `00:12` — the only living boss (with
  baked checkerboard halo). Ghosts with no figure at all: Archivist,
  Recursion, Reconciler, Pattern, Echo, ProtocolOmega. Category: Theming.
  Suggested: `/animate`.
- **[P1] State changes teleport in Regions 4–9** — stack push (`P4_1`),
  queue spawn (`P5_1`), float select (`P2_4`), component fill (`P7_4`) all
  cut in one frame. Category: Anti-Patterns. Suggested: `/animate`.
- **[P2] Swap juice under threshold in `AP_1`** — `06`. Suggested: `/delight`.
- **[P2] `TR_4` floats frozen; `P5_2` BFS never ripples on probe** — water
  worlds with still water. Suggested: `/animate`.
- **[P1] `Served: 0 / 10` sits on boat `#3` for the whole run** —
  `all-P5_1_FerryQueue` at `00:04`–`00:13`; boats `#4` (`00:07`) and `#5`
  (`00:11`) teleport in with no arrival slide. Fix: move `scoreText` to
  `height - 88`, slide boats in. Suggested: `/layout`.
- **[P2] Round banner covers the graph it introduces** — `all-P7_3` at
  `00:04` and `00:09`; full-res proof `frames/check-p73-round2.png` shows
  the Round 2 banner dead-center over the edges. Suggested: `/layout`.
- **[P2] Overworld HUD counters overlap** — `all-ArrayPlainsScene` at
  `00:08`, `all-TwinRiversScene` at `00:07`: progress + `ENCOUNTERS` boxes
  render on top of each other top-left. Suggested: `/layout`.
- **[P2] Double doorways** — `all-QueueCanalsScene` (`00:05`–`00:14`),
  `all-GraphNexusScene` (`00:04`–`00:12`): painted portal arch plus a
  stamped vortex sprite side by side. Suggested: `/distill`.
- **[P2] TC rooms camera-drift on node nav** — `all-P6_2`: background slides
  while nodes stay; mild disorientation. Suggested: `/polish`.
- **[P2] ConceptBridge/Codex swap content instantly** — no fade/slide
  between sections or pages. Suggested: `/polish`.
- **[P3] EndGame payoff is flat** — `all-EndGameScene`: title over bare
  void at `00:05`–`00:09`, literal `STARS EARNED 0 / 0`, stale credit
  `ART - GameBoy palette + CRT scanlines`; `RETURN TO MENU` at `00:10`
  transitions cleanly (the one good beat). Suggested: `/delight`.
- **[P3] Portal/lava/water ambience mostly static** (portals pulse; lava
  and canals don't flow). Suggested: `/delight`.
- **[P3] DebugSelect recorded for completeness** — dev-only, excluded from
  scoring.

### Patterns & systemic issues
- One race, nine rooms: every `ScriptedChoiceScene` inherits the Button `[1]`
  defect and the `BIT` centerpiece; one fix heals both lists.
- Kinetic budget is spent on the first 3 regions; Regions 4–9 reuse
  highlight-step + toast as the only motion vocabulary.
- Feedback is color-only everywhere (cyan = focus, red = wrong) with no
  shape/motion redundant cue.

### Positive findings
Title decrypt-in; pixel-dissolve transition; hex-ring pulse (Prologue
bosses); sliding window in `TR_3`; progressive edge-draw + "Cycle found!"
in `GN_3`; dialogue typewriter (`all-HashHighlandsScene`); Bit's particle
idle (`all-PrologueTrialScene`); smooth camera pans (`TR_1`, `GN`).

### Corrections to the cross-check (verified, supersede the deep-dive)
- **Struck: duplicate `D` label in `P7_3` Round 2.** Full-res frame
  `frames/check-p73-round2.png` (`00:11`) reads `A`/`D`/`B`/`C`; unique
  `nodeLabels` in `GraphNexusChoiceScenes.ts:398` confirm it. A low-res
  `B`→`D` misread. The banner-over-graph defect stands.
- **Boss denominator corrected to 9.** The deep-dive table omits
  `Boss_Echo`; with it, ghosts are 6 of 9 (not 6 of 8).
- **No fps figure is claimed.** Exports are 30 fps; "stable 60 fps" is
  unverifiable from this evidence and is withdrawn.

## Recommended actions
1. **[P0] `/harden`** — Button `[1]` reveal race + Prologue input gate.
2. **[P0] `/animate`** — `P0_1` sprite scale + tile-slide walk.
3. **[P1] `/optimize`** — kill the white first-paint flash.
4. **[P1] `/animate`** — boss idle loops + tweened state changes (R4–9).
5. **[P2] `/layout`** — move `GN_3` round banner off the graph.
6. **[P2] `/delight`** — swap bursts, water/float ambience, EndGame payoff.
7. **[P3] `/polish`** — final pass (camera drift, section fades).

> You can ask me to run these one at a time, all at once, or in any order
> you prefer. Re-run `/audit` after fixes to see your score improve.

## Appendix — per-scene motion verdicts

| Scene | Clip | Motion verdict | Sev |
|---|---|---|---|
| Menu→Prologue | `01` | Decrypt-in + dissolve; walk gated at spawn | P1 |
| `P0_1` FollowThePath | `02` | Speck cursor teleports tile-to-tile | P0 |
| `P3_1` NameplateGates | `03` | Button `[1]` absent entire clip | P0 |
| `Boss_Sentinel` | `04` | Ring pulse good; boss statue 19 s | P1 |
| `P2_1` MirrorWalk | `05` | Smooth pan; keeper stands in river | P1 |
| `P1_1` BubbleSort | `06` | Swap juice sub-threshold | P2 |
| `PrologueScene` | `all-*` | Zero locomotion from spawn; crystal flicker | P1 |
| `ArrayPlainsScene` | `all-*` | Walk cycle smooth; card fades | — |
| `TwinRiversScene` | `all-*` | Walks; flat water static | P3 |
| `HashHighlandsScene` | `all-*` | Walk + typewriter dialogue works | — |
| `StackSpiresScene` | `all-*` | Walk; portal swirls rotate | — |
| `QueueCanalsScene` | `all-*` | White flash f0; walk smooth | P1 |
| `TreeCanopyScene` | `all-*` | Walk + camera pan | — |
| `GraphNexusScene` | `all-*` | Bridge pan; wireframe lines persist | P2 |
| `CoreScene` | `all-*` | Walk; lava static | P3 |
| `DebugSelectScene` | `all-*` | Dev grid; highlight steps | n/a |
| `PrologueTrialScene` | `all-*` | Bit particles idle; sealed walk | — |
| `CodexScene` | `all-*` | Instant open; selection steps | P2 |
| `EndGameScene` | `all-*` | Ledger stages in; bare backdrop, `0/0` | P3 |
| `ConceptBridgeScene` | `all-*` | Instant section swaps | P2 |
| `P0_2` FlowConsoles | `all-*` | White f0; hex ring pulse; error text | P1 |
| `P1_2` BasketIndexing | `all-*` | White f0; hens wander; ring select | P1 |
| `P1_3` HashHopper | `all-*` | Player walks; room otherwise still | P2 |
| `P1_4` TwoSum | `all-*` | Walk-to-stone; keeper on wall | P2 |
| `Boss_Shuffler` | `all-*` | White f0; boss reveal after banner | P1 |
| `P2_2` PointerBridge | `all-*` | Pointer line tracks; keeper in water | P1 |
| `P2_3` FixedWindowDock | `all-*` | Window slides — good embodiment | — |
| `P2_4` CurrentRider | `all-*` | Floats frozen in current | P2 |
| `Boss_MirrorSerpent` | `all-*` | Serpent slides in pool; best boss | — |
| `P3_2` FrequencyForge | `all-*` | Button `[1]` dim slab; toast feedback | P0 |
| `P3_3` AnagramGardens | `all-*` | Same reveal defect; hover steps | P0 |
| `P3_4` CacheCavern | `all-*` | Same reveal defect | P0 |
| `Boss_Archivist` | `all-*` | No boss figure; board only | P1 |
| `P4_1` ScrollStack | `all-*` | Push teleports; error toast | P1 |
| `P4_2` MirrorStaircase | `all-*` | Letters static; prompt pill swaps | P2 |
| `P4_3` MazeOfForks | `all-*` | White f0; node step + root toast | P1 |
| `P4_4` TowerOfMemory | `all-*` | Frame tag slides in left | P2 |
| `Boss_Recursion` | `all-*` | Stack bars static; "TOP only!" | P1 |
| `P5_1` FerryQueue | `all-*` | Chips pop-in staggered, no slide | P1 |
| `P5_2` BfsLocks | `all-*` | Grid frozen; no BFS ripple | P2 |
| `P5_3` PriorityHarbor | `all-*` | Toast overlaps boxes live | P2 |
| `P5_4` SchedulerOffice | `all-*` | White f0; highlight only | P1 |
| `Boss_Reconciler` | `all-*` | Chips over rapids; no boss | P1 |
| `P6_1` RootWalk | `all-*` | Walker dot traverses roots | — |
| `P6_2` BstGrove | `all-*` | Camera drifts on nav | P2 |
| `P6_3` DfsBranches | `all-*` | Nodes miss platforms; wrong toast | P2 |
| `P6_4` BalanceCanopy | `all-*` | Tiny h labels; static rays | P2 |
| `Boss_Pattern` | `all-*` | Insert walk; no boss entity | P1 |
| `P7_1` NodeLinks | `all-*` | Nodes cluster off platforms; red wrong | P2 |
| `P7_2` ShortestPath | `all-*` | Adjacency toast; weights static | P2 |
| `P7_3` CycleCourt | `all-*` | White f0; banner covers graph; edges draw | P1 |
| `P7_4` ComponentFields | `all-*` | White f0; instant purple fill | P1 |
| `Boss_Echo` | `all-*` | Select cyan/red; phase text at edge | P2 |
| `P8_1` EchoChamber | `all-*` | White f0; Button `[1]` defect | P0 |
| `P8_2` WeightedStaircase | `all-*` | Same `BIT CORE` pattern | P0 |
| `P8_3` GrandArchive | `all-*` | Same `BIT CORE` pattern | P0 |
| `P8_4` HallOfPatterns | `all-*` | Left slot greyed (frozen alpha) | P0 |
| `Boss_ProtocolOmega` | `all-*` | Grand room, board-only boss | P0 |


## Reproduce

```bash
npm run dev                                   # terminal 1
node scripts/record-animation-audit.mjs       # pilot 6
node scripts/record-all-scenes.mjs            # remaining 52
ffmpeg -i in.webm -c:v libx264 -pix_fmt yuv420p -r 30 -crf 23 out.mp4
```
