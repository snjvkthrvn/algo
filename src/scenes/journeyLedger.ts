/**
 * journeyLedger.ts
 *
 * Pure computation of end-game journey metrics based on registered canonical puzzle IDs.
 *
 * Canonical catalog:
 * - Production: 13 puzzle and boss IDs from CONCEPT_BRIDGE_DATA (39 stars maximum)
 * - Future Beta: 30 encounter IDs from FUTURE_REGION_SCENE_CONFIGS (90 stars maximum)
 * - Union: 43 unique IDs (129 stars maximum) for the full Omega journey ledger.
 */

import { CONCEPT_BRIDGE_DATA } from '../data/dialogue/concept_bridge_content';
import { FUTURE_REGION_SCENE_CONFIGS } from '../data/regions/futureRegions';
import type { GameState } from '../data/types';

/**
 * Production puzzle and boss IDs (13 encounters, 39 stars maximum).
 */
export const PRODUCTION_PUZZLE_IDS: readonly string[] = Object.freeze(
  Object.keys(CONCEPT_BRIDGE_DATA)
);

/**
 * Beta encounter IDs across future regions (6 regions * 5 encounters = 30 encounters, 90 stars maximum).
 */
export const BETA_PUZZLE_IDS: readonly string[] = Object.freeze(
  Object.values(FUTURE_REGION_SCENE_CONFIGS).flatMap((config) =>
    (config.encounters ?? []).map((e) => e.id)
  )
);

/**
 * Canonical catalog of all 43 registered encounters for Algorithmia (129 stars maximum).
 * Union of production (13) and future region encounters (30).
 */
export const CANONICAL_PUZZLE_IDS: readonly string[] = Object.freeze(
  Array.from(new Set([...PRODUCTION_PUZZLE_IDS, ...BETA_PUZZLE_IDS]))
);

export const TOTAL_CANONICAL_PUZZLES = CANONICAL_PUZZLE_IDS.length; // 43
export const MAX_JOURNEY_STARS = TOTAL_CANONICAL_PUZZLES * 3; // 129
export const PRODUCTION_PUZZLE_COUNT = PRODUCTION_PUZZLE_IDS.length; // 13
export const MAX_PRODUCTION_STARS = PRODUCTION_PUZZLE_COUNT * 3; // 39

const CANONICAL_PUZZLE_SET = new Set(CANONICAL_PUZZLE_IDS);
const PRODUCTION_PUZZLE_SET = new Set(PRODUCTION_PUZZLE_IDS);

export function isCanonicalPuzzleId(id: string): boolean {
  return CANONICAL_PUZZLE_SET.has(id);
}

export function isProductionPuzzleId(id: string): boolean {
  return PRODUCTION_PUZZLE_SET.has(id);
}

export interface JourneyLedger {
  puzzlesSolved: number;
  totalStars: number;
  maxStars: number;
  totalTimeSec: number;
  totalHints: number;
  shardCount: number;
  bitStage: string;
}

/**
 * Format total play duration in seconds to standard retro game format (M:SS or H:MM:SS).
 */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/**
 * Pure computation of end-game journey ledger metrics from saved game state data.
 *
 * Rules:
 * - Empty state produces maxStars 129 (not 0) and 0 solved/stars.
 * - Only registered canonical IDs are counted; unknown or stale deprecated IDs are ignored.
 * - Star values are defensively clamped [0, 3] without masking valid data.
 * - Time and hints used are defensively normalized.
 * - Shards collected and companion stage summaries are preserved.
 */
export function computeJourneyLedger(state?: Partial<GameState> | null): JourneyLedger {
  let puzzlesSolved = 0;
  let totalStars = 0;
  let totalTimeSec = 0;
  let totalHints = 0;

  const results = state?.puzzleResults;
  if (results && typeof results === 'object') {
    for (const id of CANONICAL_PUZZLE_IDS) {
      const r = results[id];
      if (!r || typeof r !== 'object') continue;

      puzzlesSolved++;

      // Defensive clamped math for stars: [0, 3]
      const rawStars = Number(r.stars);
      if (Number.isFinite(rawStars)) {
        totalStars += Math.max(0, Math.min(3, Math.floor(rawStars)));
      }

      // Defensive time in seconds
      const rawTime = Number(r.time);
      if (Number.isFinite(rawTime) && rawTime > 0) {
        totalTimeSec += rawTime;
      }

      // Defensive hints used
      const rawHints = Number(r.hintsUsed);
      if (Number.isFinite(rawHints) && rawHints > 0) {
        totalHints += Math.floor(rawHints);
      }
    }
  }

  const shardCount = Array.isArray(state?.shardsCollected)
    ? state.shardsCollected.length
    : 0;

  const bitStage =
    typeof state?.companion?.stage === 'string' && state.companion.stage.length > 0
      ? state.companion.stage
      : 'spark';

  return {
    puzzlesSolved,
    totalStars,
    maxStars: MAX_JOURNEY_STARS,
    totalTimeSec,
    totalHints,
    shardCount,
    bitStage,
  };
}
