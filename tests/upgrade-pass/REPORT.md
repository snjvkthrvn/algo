# Game upgrade pass — 2026-11-11

Gemini **3.8 Flash High**, invoked through `agy`, performed the broad source
inspection and implemented the three batches. Opus **5.5 High** advised on
priorities and reviewed the physical-feedback diff. Codex reviewed the changes,
corrected integration issues, and ran the final checks independently.

Production work stays in Prologue, Array Plains and Twin Rivers. Later-region
work in this pass consists of code fixes and existing-asset reuse.

Implementation commits: `1fe79ea` (room staging), `9862740` (physical feedback
and cancellation), `19b3890` (Codex, ending and restart fixes).

## Observable changes

| Area | Before | After |
| --- | --- | --- |
| Twin Rivers keepers | TR_1/TR_2 keepers stood in the painted river. | Their anchors are on the south timber dock, at (112,512) for the standard viewport. Board positions and player paths stay reachable. |
| Boss visibility | A second title panel covered Shuffler and Mirror Serpent after their entry introductions. | These two rooms use their existing boss introduction alone. Figures, faces and plaques remain visible; serpent speech sits beside its figure. |
| Overworld badges | Region and encounter badges had almost no vertical clearance. | Measured layout leaves **12px** between their boxes in the browser, with anchors on the 8px grid. |
| Grain swaps | Crates moved up, across and down in separate stages. | Adjacent crates move through simultaneous horizontal/vertical arcs and settle with an impact squash. Reduced motion uses a short straight slide. |
| Current Run floats | Tiny or absent buoyancy made the river read as still. | Visual children bob and drift while the logical float anchors remain stable. Both OS and game reduced-motion settings suppress that idle movement. |
| Ripple Map | Flooding changed color without an outward response. | A visited-state ring and staggered frontier pulses carry the action through the board. Rapid repeated clicks count once; delayed pulses skip cells already flooded. |
| Animation replacement | Replacing or destroying an animated row/run could leave pending work unresolved. | Operations settle with a cancellation result, and generation guards prevent old callbacks from changing new rows or releasing new locks. Callers stop stale continuations. |
| Pairing Grounds keeper | Keeper stood against the north wall. | Keeper is farther onto the open floor. |
| BST Grove restart | Node arrays and progress could carry across scene restarts. | Arrays, target cursor and mistakes reset on creation; repeated entry retains seven circles and seven labels. |
| Optional Codex | Entry content switched abruptly. | A short cancellable fade shows the latest selection. Rapid navigation does not queue old content; reduced motion updates instantly. |
| Journey ending | Star ceiling depended on solved records, yielding `0 / 0` for an empty save. Repeated exits retained a latch. | A catalog-derived ceiling yields `0 / 129` for the full Omega ending, repeat visits can return to the menu, and reduced motion shows content immediately. Existing Bit artwork and factual credits complete the presentation. |

The ending derives 13 production encounters (**39** possible stars) and 30
beta encounters (**90**) from existing data. The full Omega catalog contains
43 unique IDs, so its ceiling is **129**. Unknown stale records do not inflate
the total. No save-schema or progression-gate changes were needed.

## Verification

- **578 Vitest tests across 102 files pass**, including motion preference,
  badge layout, cancellation/stale-callback and journey-ledger regressions.
- **Production build passes.** The existing Vite large-chunk advisory remains.
- **38 browser checks pass**, with zero page errors, across normal motion,
  in-game reduced motion and OS reduced motion.
- Browser probes confirm dock anchors, visible boss figures, badge clearance,
  intermediate swap coordinates, normalized landing positions/scales, stable
  logical float positions, cancellation results, flood/reset behavior, latest
  Codex selection, and returning from the ending twice per motion mode.
- Screenshots were visually inspected for keeper placement, boss visibility,
  the mid-swap arc, the Codex, and ending layout.

Machine-readable results: [verification.json](verification.json).

```powershell
npm run test:run -- --maxWorkers=1 --minWorkers=1
npm run build
# With the dev server running:
node scripts/verify-upgrade-pass.mjs
```

The browser harness accepts `ONLY` (comma-separated check names), `MODES`
(`normal,game-reduced,os-reduced`) and `BASE_URL`. It runs one browser context
at a time. Most mechanical checks call scene/component methods directly to
reproduce exact states; ending exit and rapid Codex navigation use real keys.
These checks do not establish complete gamepad or end-to-end campaign coverage.

Generated screenshots are kept locally under `before/` and `after/`:

- [Keeper before](before/P2_1_MirrorWalk.png) · [after](after/normal-P2_1_MirrorWalk.png)
- [Shuffler before](before/Boss_Shuffler.png) · [after](after/normal-Boss_Shuffler.png)
- [Serpent after](after/normal-Boss_MirrorSerpent.png)
- [Swap midpoint](after/normal-crate-swap-mid.png)
- [HUD clearance](after/game-reduced-ArrayPlainsScene.png)
- [Ending before](before/EndGameScene.png) · [after](after/normal-EndGameScene.png)

## Remaining work

- The six beta boss figures remain absent. No new region or boss art was made.
- The duplicate painted/stamped portal correspondence needs a verified
  trigger-to-art alignment before hiding a sprite. This pass leaves it intact.
- The earlier BST background-drift claim was not established as a source
  defect. Navigation/restart evidence is available; no blanket camera override
  was added.
- Legacy animation systems still need a broader motion-policy pass. This
  pass covers the changed HUD, crate, float, Codex and ending presentations.
- The larger VISION work—remaining room chrome, world integration and final
  production art cohesion—continues beyond this pass. Existing mandatory-
  lecture removal and timer-free non-boss rooms were preserved.
- Later beta companion forms use existing Frame artwork in the ending.
  Spark and Byte use their corresponding shipped sprites.
