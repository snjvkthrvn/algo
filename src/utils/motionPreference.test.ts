import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  prefersReducedMotion,
  getGamePrefersReducedMotion,
  getOsPrefersReducedMotion,
} from "./motionPreference";
import { gameState } from "../core/GameStateManager";

describe("motionPreference", () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    gameState.resetState();
  });

  afterEach(() => {
    // Restore window
    if (originalWindow !== undefined) {
      globalThis.window = originalWindow;
    } else {
      delete (globalThis as { window?: unknown }).window;
    }
    vi.restoreAllMocks();
  });

  function mockMatchMedia(matches: boolean) {
    const mm = vi.fn().mockImplementation((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)" ? matches : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    if (typeof globalThis.window === "undefined") {
      (globalThis as unknown as { window: unknown }).window = { matchMedia: mm };
    } else {
      globalThis.window.matchMedia = mm as unknown as typeof window.matchMedia;
    }
    return mm;
  }

  describe("game true/false x OS true/false matrix", () => {
    it("returns false when both game and OS preferences are false", () => {
      gameState.updateSettings({ reduceMotion: false });
      mockMatchMedia(false);

      expect(getGamePrefersReducedMotion()).toBe(false);
      expect(getOsPrefersReducedMotion()).toBe(false);
      expect(prefersReducedMotion()).toBe(false);
    });

    it("returns true when game setting is true and OS preference is false", () => {
      gameState.updateSettings({ reduceMotion: true });
      mockMatchMedia(false);

      expect(getGamePrefersReducedMotion()).toBe(true);
      expect(getOsPrefersReducedMotion()).toBe(false);
      expect(prefersReducedMotion()).toBe(true);
    });

    it("returns true when game setting is false and OS preference is true", () => {
      gameState.updateSettings({ reduceMotion: false });
      mockMatchMedia(true);

      expect(getGamePrefersReducedMotion()).toBe(false);
      expect(getOsPrefersReducedMotion()).toBe(true);
      expect(prefersReducedMotion()).toBe(true);
    });

    it("returns true when both game setting and OS preference are true", () => {
      gameState.updateSettings({ reduceMotion: true });
      mockMatchMedia(true);

      expect(getGamePrefersReducedMotion()).toBe(true);
      expect(getOsPrefersReducedMotion()).toBe(true);
      expect(prefersReducedMotion()).toBe(true);
    });
  });

  describe("missing browser / headless environments", () => {
    it("handles undefined window safely without throwing", () => {
      // Simulate non-browser environment
      delete (globalThis as { window?: unknown }).window;

      gameState.updateSettings({ reduceMotion: false });
      expect(getOsPrefersReducedMotion()).toBe(false);
      expect(prefersReducedMotion()).toBe(false);

      gameState.updateSettings({ reduceMotion: true });
      expect(getOsPrefersReducedMotion()).toBe(false);
      expect(prefersReducedMotion()).toBe(true);
    });

    it("handles window without matchMedia function safely", () => {
      (globalThis as unknown as { window: unknown }).window = {};

      gameState.updateSettings({ reduceMotion: false });
      expect(getOsPrefersReducedMotion()).toBe(false);
      expect(prefersReducedMotion()).toBe(false);

      gameState.updateSettings({ reduceMotion: true });
      expect(getOsPrefersReducedMotion()).toBe(false);
      expect(prefersReducedMotion()).toBe(true);
    });

    it("handles matchMedia throwing an error gracefully", () => {
      (globalThis as unknown as { window: unknown }).window = {
        matchMedia: vi.fn().mockImplementation(() => {
          throw new Error("Security / environment error");
        }),
      };

      gameState.updateSettings({ reduceMotion: false });
      expect(getOsPrefersReducedMotion()).toBe(false);
      expect(prefersReducedMotion()).toBe(false);
    });
  });

  describe("explicit per-call preference handling", () => {
    it("forces true when explicit preference is true, even if game and OS are false", () => {
      gameState.updateSettings({ reduceMotion: false });
      mockMatchMedia(false);

      expect(prefersReducedMotion(true)).toBe(true);
    });

    it("never overrides true to false when game setting is true", () => {
      gameState.updateSettings({ reduceMotion: true });
      mockMatchMedia(false);

      expect(prefersReducedMotion(false)).toBe(true);
    });

    it("never overrides true to false when OS preference is true", () => {
      gameState.updateSettings({ reduceMotion: false });
      mockMatchMedia(true);

      expect(prefersReducedMotion(false)).toBe(true);
    });

    it("returns false when explicit is false and both game and OS are false", () => {
      gameState.updateSettings({ reduceMotion: false });
      mockMatchMedia(false);

      expect(prefersReducedMotion(false)).toBe(false);
    });

    it("treats undefined explicit preference as transparent fallback to settings", () => {
      gameState.updateSettings({ reduceMotion: false });
      mockMatchMedia(false);
      expect(prefersReducedMotion(undefined)).toBe(false);

      gameState.updateSettings({ reduceMotion: true });
      expect(prefersReducedMotion(undefined)).toBe(true);
    });
  });
});
