import { describe, it, expect, vi } from "vitest";
vi.mock('phaser', () => ({ default: {
  Scenes: { Events: { SHUTDOWN: 'shutdown' } },
  Math: { Between: (min: number, max: number) => Math.floor((min + max) / 2) },
} }));
vi.mock('../../core/AudioManager', () => ({ audioManager: { playTone: vi.fn() } }));
import { FloatRun } from "./FloatRun";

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
      graphics: vi.fn(() => ({
        setDepth: vi.fn().mockReturnThis(),
        clear: vi.fn().mockReturnThis(),
        lineStyle: vi.fn().mockReturnThis(),
        strokeRoundedRect: vi.fn().mockReturnThis(),
        beginPath: vi.fn().mockReturnThis(),
        moveTo: vi.fn().mockReturnThis(),
        lineTo: vi.fn().mockReturnThis(),
        strokePath: vi.fn().mockReturnThis(),
        destroy: vi.fn(),
      })),
      container: vi.fn((x = 0, y = 0) => {
        const c: { x: number; y: number; [key: string]: unknown } = {
          x,
          y,
          setPosition: vi.fn((nx: number, ny: number) => {
            c.x = nx;
            c.y = ny;
            return c;
          }),
          setDepth: vi.fn().mockReturnThis(),
          setAlpha: vi.fn().mockReturnThis(),
          add: vi.fn().mockReturnThis(),
          destroy: vi.fn(),
        };
        return c;
      }),
      ellipse: vi.fn(() => ({
        setStrokeStyle: vi.fn().mockReturnThis(),
        destroy: vi.fn(),
      })),
      text: vi.fn(() => ({
        setOrigin: vi.fn().mockReturnThis(),
        destroy: vi.fn(),
      })),
      rectangle: vi.fn(() => ({
        setDepth: vi.fn().mockReturnThis(),
        destroy: vi.fn(),
      })),
    },
  };

  return { scene, tweensAdded, killedTargets, events };
}

describe("FloatRun lifecycle and cancellation", () => {
  it("completes successful claim and resolves true", async () => {
    const { scene, tweensAdded } = createMockScene();
    const run = new FloatRun(scene as never, 260, 440, false);
    run.setRound(["A", "B", "C"]);

    const claimPromise = run.claim(0, 2, 700, true);
    expect(run.isBusy).toBe(true);

    while (tweensAdded.length > 0) {
      const tw = tweensAdded.shift();
      if (typeof tw?.onComplete === "function") {
        tw.onComplete();
      }
    }

    const completed = await claimPromise;
    expect(completed).toBe(true);
    expect(run.isBusy).toBe(false);
  });

  it("completes gameplay failure claim and resolves true without flight tweens", async () => {
    const { scene } = createMockScene();
    const run = new FloatRun(scene as never, 260, 440, false);
    run.setRound(["A", "B"]);

    const claimPromise = run.claim(0, 1, 700, false);
    const completed = await claimPromise;

    expect(completed).toBe(true);
    expect(run.isBusy).toBe(false);
    expect(run.debrisPositions().length).toBeGreaterThan(0);
  });

  it("settles in-flight claim promise to false on setRound and preserves new floats", async () => {
    const { scene, tweensAdded } = createMockScene();
    const run = new FloatRun(scene as never, 260, 440, false);
    run.setRound(["A", "B"]);

    const claim = run.claim(0, 1, 700, true);

    expect(run.isBusy).toBe(true);

    // Round replaced while claim is in flight
    run.setRound(["X", "Y", "Z", "W"]);
    await expect(claim).resolves.toBe(false);
    expect(run.isBusy).toBe(false);
    expect(run.geometry().count).toBe(4);

    // Fire lingering tweens from cancelled claim
    while (tweensAdded.length > 0) {
      const tw = tweensAdded.shift();
      if (typeof tw?.onComplete === "function") {
        tw.onComplete();
      }
    }

    expect(run.geometry().count).toBe(4);
    expect(run.isBusy).toBe(false);
  });

  it("does not clear a new claim lock when stale callbacks from cancelled claim fire", async () => {
    const { scene, tweensAdded } = createMockScene();
    const run = new FloatRun(scene as never, 260, 440, false);
    run.setRound(["A", "B"]);

    const staleTweens: Array<Record<string, unknown>> = [];
    run.claim(0, 1, 700, true);
    staleTweens.push(...tweensAdded.splice(0, tweensAdded.length));

    // Reset round and start fresh claim
    run.setRound(["C", "D"]);
    run.claim(0, 1, 700, true);
    expect(run.isBusy).toBe(true);

    // Fire stale callbacks
    for (const tw of staleTweens) {
      if (typeof tw.onComplete === "function") {
        tw.onComplete();
      }
    }
    await Promise.resolve();
    await Promise.resolve();

    // New claim lock must still be active!
    expect(run.isBusy).toBe(true);
  });

  it("settles in-flight claim to false on destroy and detaches SHUTDOWN listener", async () => {
    const { scene, events } = createMockScene();
    const run = new FloatRun(scene as never, 260, 440, false);
    expect(events.once).toHaveBeenCalledWith("shutdown", expect.any(Function));

    run.setRound(["A", "B"]);
    const claim = run.claim(0, 1, 700, true);

    run.destroy();
    await expect(claim).resolves.toBe(false);
    expect(run.isBusy).toBe(false);
    expect(events.off).toHaveBeenCalledWith("shutdown", expect.any(Function));
  });
});
