/**
 * motionPreference.ts
 *
 * Central motion preference resolver for UI and puzzle components.
 * Combines in-game settings (gameState.reduceMotion) with OS-level preference
 * (prefers-reduced-motion media query).
 *
 * Safe in Node / SSR / headless environments where window or matchMedia is absent.
 */

import { gameState } from "../core/GameStateManager";

/**
 * Checks if OS-level prefers-reduced-motion media query is active.
 * Safe when window or matchMedia is undefined.
 */
export function getOsPrefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  try {
    return Boolean(
      window.matchMedia("(prefers-reduced-motion: reduce)")?.matches,
    );
  } catch {
    return false;
  }
}

/**
 * Checks if the in-game reduceMotion setting is active.
 * Safe if gameState is uninitialized or throws.
 */
export function getGamePrefersReducedMotion(): boolean {
  try {
    return Boolean(gameState?.getSettings?.()?.reduceMotion);
  } catch {
    return false;
  }
}

/**
 * Returns whether reduced motion is active.
 *
 * Combines explicit per-call preference with game and OS settings.
 * Explicit `true` always forces reduced motion.
 * Explicit `false` does NOT override an active game or OS setting (never overrides true to false).
 */
export function prefersReducedMotion(explicitPreference?: boolean): boolean {
  if (explicitPreference === true) {
    return true;
  }
  return getGamePrefersReducedMotion() || getOsPrefersReducedMotion();
}

export default prefersReducedMotion;
