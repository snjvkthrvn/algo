/**
 * keeperAnchor — layout helper for Twin Rivers chamber rooms.
 *
 * Positions the chamber keeper on the visible south-bank timber dock rather
 * than in the river water, anchored to an 8px-snapped grid coordinate.
 */

export const TWIN_RIVERS_KEEPER_BASE_X = 112;
export const TWIN_RIVERS_KEEPER_BASE_Y = 512;
export const REFERENCE_VIEWPORT_HEIGHT = 720;

export function getTwinRiversKeeperAnchor(viewportHeight: number): {
  x: number;
  y: number;
} {
  const x = TWIN_RIVERS_KEEPER_BASE_X;
  const y =
    Math.round(
      ((viewportHeight * (TWIN_RIVERS_KEEPER_BASE_Y / REFERENCE_VIEWPORT_HEIGHT)) / 8),
    ) * 8;
  return { x, y };
}
