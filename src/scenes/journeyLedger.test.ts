import { describe, expect, it } from 'vitest';
import {
  computeJourneyLedger,
  formatDuration,
  isCanonicalPuzzleId,
  isProductionPuzzleId,
  BETA_PUZZLE_IDS,
  CANONICAL_PUZZLE_IDS,
  MAX_JOURNEY_STARS,
  MAX_PRODUCTION_STARS,
  PRODUCTION_PUZZLE_COUNT,
  PRODUCTION_PUZZLE_IDS,
  TOTAL_CANONICAL_PUZZLES,
} from './journeyLedger';
import type { GameState, PuzzleResult } from '../data/types';

describe('journeyLedger canonical catalog', () => {
  it('has exactly 13 production encounters and 39 max production stars', () => {
    expect(PRODUCTION_PUZZLE_IDS).toHaveLength(13);
    expect(PRODUCTION_PUZZLE_COUNT).toBe(13);
    expect(MAX_PRODUCTION_STARS).toBe(39);
    expect(PRODUCTION_PUZZLE_IDS).toContain('p0_1');
    expect(PRODUCTION_PUZZLE_IDS).toContain('p0_2');
    expect(PRODUCTION_PUZZLE_IDS).toContain('boss_sentinel');
    expect(PRODUCTION_PUZZLE_IDS).toContain('ap_1');
    expect(PRODUCTION_PUZZLE_IDS).toContain('boss_shuffler');
    expect(PRODUCTION_PUZZLE_IDS).toContain('tr_1');
    expect(PRODUCTION_PUZZLE_IDS).toContain('boss_mirror_serpent');
  });

  it('has exactly 30 beta encounters across 6 future regions', () => {
    expect(BETA_PUZZLE_IDS).toHaveLength(30);
    expect(new Set(BETA_PUZZLE_IDS).size).toBe(30);
    expect(BETA_PUZZLE_IDS).toContain('hh_1');
    expect(BETA_PUZZLE_IDS).toContain('boss_archivist');
    expect(BETA_PUZZLE_IDS).toContain('core_1');
    expect(BETA_PUZZLE_IDS).toContain('boss_protocol_omega');
  });

  it('unions production and beta into exactly 43 unique canonical encounters (129 max stars)', () => {
    expect(CANONICAL_PUZZLE_IDS).toHaveLength(43);
    expect(TOTAL_CANONICAL_PUZZLES).toBe(43);
    expect(MAX_JOURNEY_STARS).toBe(129);
    expect(new Set(CANONICAL_PUZZLE_IDS).size).toBe(43);
  });

  it('correctly classifies production vs non-production puzzle IDs', () => {
    expect(isProductionPuzzleId('p0_1')).toBe(true);
    expect(isProductionPuzzleId('boss_sentinel')).toBe(true);
    expect(isProductionPuzzleId('tr_4')).toBe(true);
    expect(isProductionPuzzleId('hh_1')).toBe(false);
    expect(isProductionPuzzleId('unknown_id')).toBe(false);

    expect(isCanonicalPuzzleId('p0_1')).toBe(true);
    expect(isCanonicalPuzzleId('hh_1')).toBe(true);
    expect(isCanonicalPuzzleId('boss_protocol_omega')).toBe(true);
    expect(isCanonicalPuzzleId('non_existent_puzzle')).toBe(false);
  });
});

describe('computeJourneyLedger', () => {
  it('returns maxStars 129 (not 0) and zero counts for empty or missing state', () => {
    const emptyResult = computeJourneyLedger();
    expect(emptyResult).toEqual({
      puzzlesSolved: 0,
      totalStars: 0,
      maxStars: 129,
      totalTimeSec: 0,
      totalHints: 0,
      shardCount: 0,
      bitStage: 'spark',
    });

    const nullResult = computeJourneyLedger(null);
    expect(nullResult.maxStars).toBe(129);
    expect(nullResult.puzzlesSolved).toBe(0);

    const emptyStateResult = computeJourneyLedger({ puzzleResults: {} });
    expect(emptyStateResult.maxStars).toBe(129);
    expect(emptyStateResult.puzzlesSolved).toBe(0);
    expect(emptyStateResult.totalStars).toBe(0);
  });

  it('computes correct sums for partial known records', () => {
    const partialState: Partial<GameState> = {
      puzzleResults: {
        p0_1: { stars: 3, time: 24, attempts: 1, hintsUsed: 0 },
        p0_2: { stars: 2, time: 35, attempts: 2, hintsUsed: 1 },
        ap_1: { stars: 3, time: 42, attempts: 1, hintsUsed: 0 },
      },
      shardsCollected: ['prologue_shard_1', 'prologue_shard_2'],
      companion: { stage: 'byte' as any, mood: 'excited' as any },
    };

    const ledger = computeJourneyLedger(partialState);
    expect(ledger.puzzlesSolved).toBe(3);
    expect(ledger.totalStars).toBe(8);
    expect(ledger.maxStars).toBe(129);
    expect(ledger.totalTimeSec).toBe(101);
    expect(ledger.totalHints).toBe(1);
    expect(ledger.shardCount).toBe(2);
    expect(ledger.bitStage).toBe('byte');
  });

  it('yields 39 / 129 stars for the full production subset', () => {
    const productionResults: Record<string, PuzzleResult> = {};
    for (const id of PRODUCTION_PUZZLE_IDS) {
      productionResults[id] = { stars: 3, time: 30, attempts: 1, hintsUsed: 0 };
    }

    const ledger = computeJourneyLedger({
      puzzleResults: productionResults,
      shardsCollected: ['s1', 's2', 's3'],
      companion: { stage: 'frame' as any, mood: 'neutral' as any },
    });

    expect(ledger.puzzlesSolved).toBe(13);
    expect(ledger.totalStars).toBe(39);
    expect(ledger.maxStars).toBe(129);
    expect(ledger.totalTimeSec).toBe(13 * 30);
    expect(ledger.totalHints).toBe(0);
    expect(ledger.shardCount).toBe(3);
    expect(ledger.bitStage).toBe('frame');
  });

  it('yields 129 / 129 stars with no double count for full catalog', () => {
    const fullResults: Record<string, PuzzleResult> = {};
    for (const id of CANONICAL_PUZZLE_IDS) {
      fullResults[id] = { stars: 3, time: 20, attempts: 1, hintsUsed: 0 };
    }

    const ledger = computeJourneyLedger({
      puzzleResults: fullResults,
      shardsCollected: Array.from({ length: 9 }, (_, i) => `shard_${i + 1}`),
      companion: { stage: 'core' as any, mood: 'excited' as any },
    });

    expect(ledger.puzzlesSolved).toBe(43);
    expect(ledger.totalStars).toBe(129);
    expect(ledger.maxStars).toBe(129);
    expect(ledger.totalTimeSec).toBe(43 * 20);
    expect(ledger.totalHints).toBe(0);
    expect(ledger.shardCount).toBe(9);
    expect(ledger.bitStage).toBe('core');
  });

  it('ignores unknown and stale deprecated IDs', () => {
    const staleState: Partial<GameState> = {
      puzzleResults: {
        p0_1: { stars: 3, time: 20, attempts: 1, hintsUsed: 0 },
        stale_deprecated_puzzle_id: { stars: 3, time: 999, attempts: 10, hintsUsed: 5 },
        hallucinated_15_puzzle: { stars: 3, time: 500, attempts: 5, hintsUsed: 2 },
      },
      shardsCollected: ['s1'],
    };

    const ledger = computeJourneyLedger(staleState);
    expect(ledger.puzzlesSolved).toBe(1);
    expect(ledger.totalStars).toBe(3);
    expect(ledger.maxStars).toBe(129);
    expect(ledger.totalTimeSec).toBe(20);
    expect(ledger.totalHints).toBe(0);
  });

  it('handles PuzzleResult fields without completed boolean and performs defensive clamping', () => {
    const edgeState: Partial<GameState> = {
      puzzleResults: {
        p0_1: { stars: 5, time: 30, attempts: 1, hintsUsed: 0 } as any, // clamped to 3
        p0_2: { stars: -1, time: -10, attempts: 1, hintsUsed: -4 } as any, // clamped to 0
        boss_sentinel: { stars: 2.7, time: 45.5, attempts: 2, hintsUsed: 1.9 } as any, // stars floored to 2, hints to 1
      },
    };

    const ledger = computeJourneyLedger(edgeState);
    expect(ledger.puzzlesSolved).toBe(3);
    expect(ledger.totalStars).toBe(3 + 0 + 2); // 5
    expect(ledger.totalTimeSec).toBe(30 + 0 + 45.5);
    expect(ledger.totalHints).toBe(0 + 0 + 1);
  });

  it('preserves existing shard counts and companion stage', () => {
    const state: Partial<GameState> = {
      puzzleResults: {},
      shardsCollected: ['alpha', 'beta', 'gamma', 'delta'],
      companion: { stage: 'branch' as any, mood: 'neutral' as any },
    };

    const ledger = computeJourneyLedger(state);
    expect(ledger.shardCount).toBe(4);
    expect(ledger.bitStage).toBe('branch');
  });
});

describe('formatDuration', () => {
  it('formats zero and negative durations', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(-15)).toBe('0:00');
  });

  it('formats mm:ss for durations under an hour', () => {
    expect(formatDuration(5)).toBe('0:05');
    expect(formatDuration(65)).toBe('1:05');
    expect(formatDuration(599)).toBe('9:59');
    expect(formatDuration(3599)).toBe('59:59');
  });

  it('formats h:mm:ss for durations of an hour or more', () => {
    expect(formatDuration(3600)).toBe('1:00:00');
    expect(formatDuration(3665)).toBe('1:01:05');
    expect(formatDuration(7322)).toBe('2:02:02');
  });
});
