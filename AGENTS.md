# AGENTS.md

This is the canonical rules file for every coding agent working in this repository
(Codex, Muse, Claude Code via `CLAUDE.md`, Gemini/agy via `GEMINI.md`). Those two files
only import this one. **Change rules here, never in the per-agent files**, so the agents
cannot drift apart again.

## Commands

```bash
npm run dev           # Start Vite dev server on :3000 with hot reload
npm run build         # TypeScript check + Vite production build → dist/
npm run test          # Vitest in watch mode (unit tests only)
npm run test:run      # Vitest single-run (unit tests)
npm run test:visual   # Playwright screenshot audit (requires dev server running)
```

Run a single unit test file:
```bash
npx vitest run src/core/EventBus.test.ts
```

Run a single Playwright test by title:
```bash
npx playwright test --grep "prologue region card"
```

View Playwright HTML report after a run:
```bash
npx playwright show-report
```

OpenAI proxy: add `OPENAI_API_KEY=<key>` to `.env.local` (no `VITE_` prefix — it never enters the bundle). The Vite dev server proxies `/api/openai → https://api.openai.com`. In production, that route must be hosted server-side.

## Architecture

**Algorithmia: The Path of Logic** is a Phaser 3 educational game teaching CS algorithms. The codebase implements 9 themed regions (4 puzzles + a boss each), and **all 9 regions are production scope** (revised 2026-11-15). The Twin Rivers → Hash Highlands beta warning still exists in code and is slated for removal.

> **Direction authority:** [`docs/VISION.md`](docs/VISION.md) is the design north star. When it conflicts with this file, the older audits, or the existing code, VISION.md wins. The sections below describe the *current* code, which predates VISION.md in places (e.g. the `ScriptedChoiceScene` choice-card puzzles in regions 4–9 are slated to be rebuilt as embodied action rooms).

### Scene pipeline

All scenes are registered in `src/config/gameConfig.ts`. The launch order:

```
BootScene → CRTScene (overlay, always running) → MenuScene → PrologueScene
  → overworld region scenes (ArrayPlainsScene, TwinRiversScene, …)
    → puzzle scenes (P0_1_FollowThePath, P1_1_BubbleSort, …)
      → NameItBeat (in-scene) → back to overworld
  → EndGameScene (final conclusion after The Core)
```

`CRTScene` runs in parallel with all other scenes (Phaser scene layering) as a scanline overlay. `PauseOverlayScene` can be invoked from any playable region to access resume, settings, or return to title flows.

Puzzle scenes extend `BasePuzzleScene` (`src/scenes/puzzles/BasePuzzleScene.ts`), which provides the retro frame, hint/exit buttons, star rating, keyboard shortcuts (Esc/H/R), and the `onPuzzleComplete` → NameItBeat → overworld flow. Regions 4–9 currently use `ScriptedChoiceScene`, the shared choice-puzzle shell.

### State & events

- **`gameState`** (`src/core/GameStateManager.ts`) — single source of truth singleton. Never mutate `GameState` directly; always go through its methods.
- **`eventBus`** (`src/core/EventBus.ts`) — typed pub/sub for decoupled cross-scene communication. All event name constants live in `GameEvents`.
- **`progressionSystem`** (`src/systems/ProgressionSystem.ts`) — imported once in `main.ts` to register its EventBus listener. It listens to `PUZZLE_COMPLETE` and gates unlock logic (boss gates, region unlocks, Bit evolution).
- **`saveLoadManager`** (`src/core/SaveLoadManager.ts`) — persists `GameState` to `localStorage` key `algorithmia_save_v1`.

### Region → puzzle → lesson flow

Current code:

1. Overworld scene detects player entering a puzzle trigger zone.
2. Overworld calls `scene.start(PUZZLE_SCENE_KEY, { returnScene, puzzleData })`.
3. Puzzle scene extends `BasePuzzleScene`; calls `onPuzzleComplete(stars)` when solved. (`arcadePrologue` puzzles use `completeAlgorithmiaPuzzle` in `src/arcadePrologue/game/algorithmiaIntegration.ts`, which follows the same steps.)
4. `onPuzzleComplete` saves the result via `gameState.setPuzzleResult`, plays a one-line `NameItBeat` (`src/ui/NameItBeat.ts`, lines in `src/data/dialogue/name_it_beats.ts`) or a codex whisper on replays, then fades back to `returnScene`.

Design target (VISION §3, restored 2026-11-15): after the naming beat, `ConceptBridgeScene` teaches the lesson in 5 sections (story recap → pattern reveal → pseudocode → mini-forge → codex unlock), sourced from `src/data/dialogue/concept_bridge_content.ts`, then returns to the overworld. The scene and its content still exist, but nothing launches it from puzzle completion yet; re-wiring it is pending work. `shouldSkipConceptBridge` in `src/prologue/sentinelScriptRules.ts` exempts `boss_sentinel`.

### Visual design rules

Pixel-art rendering — assets load with `pixelArt: true`, `antialias: false`, `roundPixels: true`. The game is **full-color pixel art** (Stardew Valley register): region backdrops, characters, and props use a full, art-directed palette chosen per region. There is **no fixed or limited palette** — and no Game Boy / 4-color constraint.

The `COLORS` constants in `src/config/constants.ts` are **UI theme tokens** for generic interface chrome (panels, HUD text, menus) — use them there instead of hardcoding hex. Their GameBoy-era names and values do not make the game a GameBoy palette game; they scope to UI chrome only.

- **Characters keep their own voice colors.** Speech bubbles, barks, and taunts use each character's art-directed colors (e.g. the Sentinel's icy blue, Glitch's purple, the Serpent's sea-teal). Never replace character or region colors with `COLORS` tokens.
- All UI panel chrome goes through `drawPanel()` (`src/ui/panel.ts`) so borders stay 1-pixel sharp.
- Positions must snap to 8-pixel grid for crisp rendering.

### Production bar (all regions)

**Read `docs/VISION.md` first — it is the binding north star and wins over anything below that conflicts with it.** In brief: living explorable overworlds + embodied puzzle rooms (the overworld `Player` walks inside puzzles via `src/puzzleRooms/PuzzleRoom.ts` / `RowWalker.ts`); feel it first, then the lesson (keepers never lecture before play, `ConceptBridgeScene` teaches after each solve, the Codex carries the optional deep layer); code may appear on screen once the player has felt the mechanic; Stardew Valley as the sole visual anchor; timers allowed where they serve the puzzle; and persistent UI allowed if it is styled to belong to the world.

Every puzzle in every region must play like a top-down action-room encounter, not a passive form or quiz card. Every puzzle needs keyboard, mouse, and gamepad play, smooth movement/selection, clear spatial rules, and immediate cause/effect animation from input to board state to feedback.

- Use `VISUAL_REVAMP_KEYS.PUZZLE_PROLOGUE_ACTION_ARENA_BG`, `PUZZLE_ARRAY_ACTION_ARENA_BG`, and `PUZZLE_TWIN_ACTION_ARENA_BG` for Prologue, Array Plains, and Twin Rivers puzzle rooms unless intentionally replacing them with better project-bound art. Regions 4–9 need their own action-room art made the same way.
- Use `$imagegen`/the imagegen skill for new raster room assets, then copy the output into `public/assets/visual_revamp/...` and register it in `src/config/assets.ts`. Never leave a game-referenced asset only under `$CODEX_HOME/generated_images`.
- Preserve `PuzzleKinetics`, `BasePuzzleScene.emitPuzzleActionPulse`, and the `JuiceSystem` pulse hook so actions visibly travel through the room instead of appearing as disconnected UI flashes.
- Direct board interaction is required. Row, tile, and object puzzles should respond to pointer, keyboard, and gamepad controls; `RiverRow.onTilePress`, `PuzzleCursor`, and `GamepadActionBridge` are the current patterns.
- Algorithm concepts should be embodied as mechanics: swaps move physical objects, pointers walk, windows slide, hashes route to buckets, and failures visibly rebound or misroute. Do not solve this by adding explanatory text alone.

### Key systems

- **`PuzzleKinetics`** (`src/ui/PuzzleKinetics.ts`) - shared action-room rail/core feedback for puzzle rooms. `JuiceSystem.correctBurst`/`wrongBurst`, `PuzzleCursor`, and `RiverRow` feed into it when a scene exposes `emitPuzzleActionPulse`.

- **`JuiceSystem`** (`src/systems/JuiceSystem.ts`) — stateless particle/feedback utilities. Call from any scene: `JuiceSystem.correctBurst`, `wrongBurst`, `screenFlash`, `cameraShake`, etc.
- **`TransitionManager`** (`src/core/TransitionManager.ts`) — scene transitions: `swirl`, `fade`, `flash`, `pixelDissolve`. Use `pixelDissolve` to exit a puzzle back to overworld.
- **`HUDManager`** (`src/systems/HUDManager.ts`) — region name badge + progress display. Instantiated per overworld scene.
- **`A11yManager`** (`src/core/A11yManager.ts`) — pipes game messages to an offscreen `aria-live` region. Call `a11yManager.announce(text, assertive)` whenever showing feedback.
- **`AudioManager`** (`src/core/AudioManager.ts`) — call `audioManager.setScene(this)` in every scene's `create()` before playing sounds.

### Asset system

All asset keys and paths are declared in `src/config/assets.ts`. Assets are preloaded in `BootScene`. Use the exported key objects (`VISUAL_REVAMP_KEYS`, `PROLOGUE_REWORK_KEYS`, etc.) rather than raw strings.

### Tests

Unit tests (`src/**/*.test.ts`) run in Node via Vitest. They test pure logic (puzzle rules, state management, progression gates) — no DOM or canvas required. Visual/integration tests (`tests/prologue-visual.spec.ts`) use Playwright against the live dev server and capture screenshots to `tests/screenshots/`.

Playwright tests inject scene jumps via `window.__PHASER_GAME__.scene.start(...)` to reach deep states without replaying the full game. RAF throttling in headless Chromium means all `waitForTimeout` values use a ~1.8× multiplier over nominal game-time durations.

## Implementation with agy

The `gemini` CLI is outdated; don't use it. **All implementation work goes through `agy`** (Antigravity CLI) running **Gemini 4 Hydrogen at extra-high effort**:

```bash
agy -p "<task>" --model gemini-4-hydrogen-xhigh --effort xhigh
```

- The effort tier is part of the model ID; pass `--effort xhigh` as well so the two never disagree.
- Run it from the repo root so agy loads these rules through `GEMINI.md`.
- If you are agy, implement directly with this model and effort; don't start another agy session.
- `agy models` lists the current model IDs if this one is renamed.
