/**
 * hudLayout.ts
 *
 * Pure layout calculation helpers for HUDManager chrome.
 * Enforces 8px grid snapping and readable clearance between HUD badges.
 */

/**
 * Snap a coordinate or dimension to the 8-pixel retro rendering grid.
 */
export function snap8(value: number): number {
  return Math.round(value / 8) * 8;
}

export interface RegionBadgeLayoutOptions {
  /** Top-left X anchor (defaults to 24) */
  startX?: number;
  /** Top-left Y anchor (defaults to 16) */
  startY?: number;
  /** Measured height of the region badge text box */
  regionHeight?: number;
  /** Minimum vertical separation between the bottom of regionText and top of encountersText */
  minGap?: number;
}

export interface RegionBadgePositions {
  regionX: number;
  regionY: number;
  encountersX: number;
  encountersY: number;
  gap: number;
}

/**
 * Computes grid-snapped coordinates for the top-left region name and encounters badges.
 *
 * Guarantees that encountersText sits below regionText with at least `minGap` (default 8px)
 * vertical separation, with both anchors snapped to the 8px grid.
 */
export function computeRegionBadgeLayout(
  options: RegionBadgeLayoutOptions = {},
): RegionBadgePositions {
  const startX = snap8(options.startX ?? 24);
  const startY = snap8(options.startY ?? 16);
  const minGap = Math.max(0, options.minGap ?? 8);
  const regionHeight = Math.max(0, options.regionHeight ?? 0);

  const regionX = startX;
  const regionY = startY;

  // The bottom edge of regionText is (regionY + regionHeight).
  // We require encountersY >= regionY + regionHeight + minGap.
  // We snap encountersY upward to the nearest multiple of 8 to ensure >= minGap.
  const rawTargetY = regionY + regionHeight + minGap;
  const encountersY = Math.ceil(rawTargetY / 8) * 8;
  const encountersX = startX;
  const gap = encountersY - (regionY + regionHeight);

  return {
    regionX,
    regionY,
    encountersX,
    encountersY,
    gap,
  };
}
