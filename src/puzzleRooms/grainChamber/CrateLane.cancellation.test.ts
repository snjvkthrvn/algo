import { describe, it, expect, vi } from "vitest";
vi.mock('phaser', () => ({ default: { Scenes: { Events: { SHUTDOWN: 'shutdown' } } } }));
vi.mock('../../core/AudioManager', () => ({ audioManager: { playSFX: vi.fn(), playTone: vi.fn() } }));
import { CrateLane } from "./CrateLane";

function createMockScene() {
  const tweensAdded: Array<Record<string, unknown>> = [];
  const killedTargets: unknown[] = [];
  const events = {
    once: vi.fn(),
    off: vi.fn(),
  };

  const scene = {
    cameras: {
      main: { width: 800, height: 600 },
    },
    textures: {
      exists: vi.fn(() => false),
    },
    events,
    tweens: {
      add: vi.fn((config: Record<string, unknown>) => {
        tweensAdded.push(config);
        return { stop: vi.fn() };
      }),
      killTweensOf: vi.fn((target: unknown) => {
        killedTargets.push(target);
      }),
    },
    add: {
      container: vi.fn((x = 0, y = 0) => {
        const c: { x: number; y: number; [key: string]: unknown } = {
          x,
          y,
          setPosition: vi.fn((nx: number, ny: number) => {
            c.x = nx;
            c.y = ny;
            return c;
          }),
          setDepth: vi.fn(() => c),
          setScale: vi.fn(() => c),
          add: vi.fn(() => c),
          destroy: vi.fn(),
        };
        return c;
      }),
      rectangle: vi.fn(() => {
        const r: Record<string, unknown> = {
          setOrigin: vi.fn(() => r),
          setFillStyle: vi.fn(() => r),
          setStrokeStyle: vi.fn(() => r),
          destroy: vi.fn(),
        };
        return r;
      }),
      text: vi.fn(() => {
        const t: Record<string, unknown> = {
          setOrigin: vi.fn(() => t),
          destroy: vi.fn(),
        };
        return t;
      }),
    },
  };

  return { scene, tweensAdded, killedTargets, events };
}

describe("CrateLane lifecycle and cancellation", () => {
  it("completes normal trade and resolves true with swapped values", async () => {
    const { scene, tweensAdded } = createMockScene();
    const lane = new CrateLane(scene as never, 300, false);
    lane.setRow([2, 5, 3]);

    const tradePromise = lane.animateTrade(0, false);
    expect(lane.isAnimating).toBe(true);

    // Simulate completion of X and Y arc tweens, then squash tween
    while (tweensAdded.length > 0) {
      const tween = tweensAdded.shift();
      if (typeof tween?.onComplete === "function") {
        tween.onComplete();
      }
    }

    const result = await tradePromise;
    expect(result).toBe(true);
    expect(lane.values()).toEqual([5, 2, 3]);
    expect(lane.isAnimating).toBe(false);
  });

  it("settles in-flight trade promise to false on setRow and prevents stale reordering", async () => {
    const { scene, tweensAdded } = createMockScene();
    const lane = new CrateLane(scene as never, 300, false);
    lane.setRow([4, 1]);

    const trade = lane.animateTrade(0, false);

    expect(lane.isAnimating).toBe(true);

    // Rebuild the row before tweens complete
    lane.setRow([9, 8, 7]);
    await expect(trade).resolves.toBe(false);
    expect(lane.values()).toEqual([9, 8, 7]);
    expect(lane.isAnimating).toBe(false);

    // Fire stale callbacks from previous animation
    while (tweensAdded.length > 0) {
      const tween = tweensAdded.shift();
      if (typeof tween?.onComplete === "function") {
        tween.onComplete();
      }
    }

    // Row must NOT be reordered by old callbacks
    expect(lane.values()).toEqual([9, 8, 7]);
    expect(lane.isAnimating).toBe(false);
  });

  it("does not clear a new trade lock when stale callbacks from an interrupted trade fire", async () => {
    const { scene, tweensAdded } = createMockScene();
    const lane = new CrateLane(scene as never, 300, false);
    lane.setRow([1, 2]);

    const staleTweens: Array<Record<string, unknown>> = [];
    lane.animateTrade(0, false);
    staleTweens.push(...tweensAdded.splice(0, tweensAdded.length));

    // Reset and start a new valid trade
    lane.setRow([10, 20]);
    lane.animateTrade(0, false);
    expect(lane.isAnimating).toBe(true);

    // Fire stale tweens from the cancelled trade
    for (const tw of staleTweens) {
      if (typeof tw.onComplete === "function") {
        tw.onComplete();
      }
    }
    await Promise.resolve();
    await Promise.resolve();

    // New operation's lock must remain held!
    expect(lane.isAnimating).toBe(true);
  });

  it("settles in-flight trade to false on destroy and hooks SHUTDOWN", async () => {
    const { scene, events } = createMockScene();
    const lane = new CrateLane(scene as never, 300, false);
    expect(events.once).toHaveBeenCalledWith("shutdown", expect.any(Function));

    lane.setRow([1, 2]);
    const trade = lane.animateTrade(0, false);

    lane.destroy();
    await expect(trade).resolves.toBe(false);
    expect(lane.isAnimating).toBe(false);
    expect(events.off).toHaveBeenCalledWith("shutdown", expect.any(Function));
  });

  it("completes reduced-motion trade and resolves true", async () => {
    const { scene, tweensAdded } = createMockScene();
    const lane = new CrateLane(scene as never, 300, true);
    lane.setRow([3, 7]);

    const promise = lane.animateTrade(0, true);
    expect(lane.isAnimating).toBe(true);

    while (tweensAdded.length > 0) {
      const tw = tweensAdded.shift();
      if (typeof tw?.onComplete === "function") {
        tw.onComplete();
      }
    }

    const completed = await promise;
    expect(completed).toBe(true);
    expect(lane.values()).toEqual([7, 3]);
    expect(lane.isAnimating).toBe(false);
  });
});
