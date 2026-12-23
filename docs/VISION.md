# Algorithmia — North Star (2026-06-09, revised 2026-11-15)

This document records the game's true vision, elicited explicitly after 3-4 months of
build drift. **When any other document, audit, test, or existing code conflicts with
this file, this file wins.** The script (`docs/story/game_script.md`) remains narrative
canon; this file governs what kind of game gets built around it. The 2026-11-15 revision
changed scope, teaching, code-on-screen, timers, and UI persistence — see the revision log
at the end.

## The game in one sentence

Pokemon Red/Blue's structure, Stardew Valley's visual warmth, Zelda-shrine puzzle depth —
a world that *is* data structures, where you feel every algorithm before anyone names it.

## Binding decisions

### 1. Scope: all nine regions, one bar
All nine regions — Prologue, Array Plains, Twin Rivers, Hash Highlands, Stack Spires,
Queue Canals, Tree Canopy, Graph Nexus, and The Core — are the production game and are
held to the same bar. There is no beta tier: the Twin Rivers → Hash Highlands beta warning
is retired as a scope rule and should be removed from the game.

### 2. Core loop: a living world AND great puzzle rooms
Both halves matter and neither substitutes for the other:
- **The overworld is a place you play, not travel.** Every region's overworld is rebuilt:
  real tile-based maps with multiple routes, secrets, optional micro-encounters, NPCs that
  move and react (not `type: 'sign'` text dispensers), and traversal unlocks tied to
  mastered algorithms (the script's HM parallel — sorting fixes bridges, hashing opens
  keyed doors). The corridor `ROUTE_RECTS` overworlds are what's being replaced.
- **Every puzzle is an embodied action room** at the rebuilt-Prologue (`arcadePrologue`)
  standard: you move a character in a space and the algorithm happens through your body.
  No framed UI minigames, no choice cards. This now covers all nine regions, so the
  `ScriptedChoiceScene` choice-card puzzles in regions 4-9 must be rebuilt as action rooms.

### 3. Teaching: feel it first, then the lesson
The script's hardest rule is law: *the player never reads about an algorithm before
experiencing it.*
- Keepers never lecture before play. They set the scene and the stakes; they do not
  explain the mechanic.
- After a solve, the ConceptBridge lesson teaches what the player just did: story recap →
  pattern reveal → pseudocode → mini-forge → codex unlock. *(Revised 2026-11-15: the
  post-puzzle lesson is back; the earlier decision cut it in favor of a one-line naming
  beat.)*
- The Codex remains the optional deep layer, opened by choice.

### 4. Two audiences, world-first layering
- The never-coded beginner is the first audience; the CS student / interview-prepper is
  the second.
- **Code may appear on screen.** Pseudocode or real code can show during play — in lessons,
  Bit demos, or puzzle UI — not only in the Codex. It still obeys §3: the player feels a
  mechanic before reading its code. *(Revised 2026-11-15; previously the playable game
  never showed code.)*
- The **optional, genuinely deep Codex** serves the second audience: real pattern names,
  pseudocode, complexity, LeetCode mapping — opened by choice, never forced, never
  homework.

### 5. Visual anchor: Stardew Valley, alone
Every screenshot is measured against one question: *could this be mistaken for a Stardew
Valley region?* Warm, dense, hand-crafted pixel scenes full of ambient life.
- **Full-color pixel art.** Backdrops, characters, and props use an art-directed palette
  chosen per region. There is no fixed or limited palette and no Game Boy / 4-color
  constraint.
- **`COLORS` tokens are for generic UI chrome only** (panels, HUD text, menus).
  Characters keep their own voice colors: speech bubbles, barks, and taunts use each
  character's art-directed colors, never the UI tokens.

The four confirmed wounds this anchors against:
1. **Nothing coheres** — AI backdrops, procedural sprites, and UI panels currently read as
   three different games. One art direction, enforced everywhere.
2. **Unreadable at a glance** — walkable space, interactive objects, and goals must be
   instantly legible from the art itself.
3. **Looks like a web app** — UI may persist on screen (HUD, legends, objectives, hint and
   exit controls), but it must be styled to belong to the world. If it could be a website
   widget, it's wrong. *(Revised 2026-11-15; previously UI had to fade after entry.)*
4. **Dead and stiff** — idle life everywhere: wind, animals, NPC motion, Bit behavior,
   weighty interactions. A paused screenshot should still look alive.

### 6. Tone: wonder first
The opening register is curiosity and warmth. Timers are allowed in any puzzle where they
serve the design, not only in bosses. *(Revised 2026-11-15; previously urgency belonged
to bosses alone.)*

## What survives the rebuild

- `docs/story/game_script.md` — the script was always right; the build drifted, not the vision.
- Core systems: `GameStateManager`, `EventBus`, `ProgressionSystem`, `SaveLoadManager`,
  `AudioManager`, `A11yManager`.
- The `arcadePrologue` componentized architecture — it is the puzzle pattern, not the exception.
- `ConceptBridgeScene` and `src/data/dialogue/concept_bridge_content.ts` — restored as the
  post-puzzle lesson (2026-11-15).
- The imagegen asset pipeline and `src/config/assets.ts` manifest discipline.
- The Playwright visual harness (its checkpoints will need rebuilding alongside scenes).

## Why this document exists

Three months of sessions each optimized a measurable local bar — "juice", "cohesion",
"production-ready" — because that bar was written down and the vision wasn't. Audits dated
before 2026-06-09 (`puzzle-audit.md`, `production_quality_cohesion_findings.md`,
`agent_progress.md`) are historical record, not direction. Check new work against this
file first.

## Revision log

- **2026-06-09** — Original binding decisions: three-region scope, living world + embodied
  rooms, radical FEEL→NAME (ConceptBridge cut), no code on screen, Stardew anchor, serene
  wonder with boss-only urgency.
- **2026-11-15** — Scope widened to all nine regions (beta tier retired). ConceptBridge
  restored as the post-puzzle lesson. Code allowed on screen after the player has felt the
  mechanic. Timers allowed outside bosses. Persistent UI allowed if it belongs to the
  world. Character voice colors made explicit after a pass replaced them with UI tokens.
  Embodied action rooms remain required everywhere.
