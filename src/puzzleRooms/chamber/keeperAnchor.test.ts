import { describe, expect, it } from "vitest";
import {
  getTwinRiversKeeperAnchor,
  TWIN_RIVERS_KEEPER_BASE_X,
  TWIN_RIVERS_KEEPER_BASE_Y,
  REFERENCE_VIEWPORT_HEIGHT,
} from "./keeperAnchor";

describe("getTwinRiversKeeperAnchor", () => {
  it("returns the exact approved bank anchor at standard 720p height", () => {
    const anchor = getTwinRiversKeeperAnchor(REFERENCE_VIEWPORT_HEIGHT);
    expect(anchor.x).toBe(TWIN_RIVERS_KEEPER_BASE_X);
    expect(anchor.y).toBe(TWIN_RIVERS_KEEPER_BASE_Y);
    expect(anchor.x).toBe(112);
    expect(anchor.y).toBe(512);
  });

  it("snaps both coordinates to the 8px grid", () => {
    for (const h of [600, 720, 800, 900, 1080]) {
      const { x, y } = getTwinRiversKeeperAnchor(h);
      expect(x % 8).toBe(0);
      expect(y % 8).toBe(0);
    }
  });

  it("scales height proportionally and stays south of the river waterline", () => {
    const at720 = getTwinRiversKeeperAnchor(720);
    const at1080 = getTwinRiversKeeperAnchor(1080);
    // At standard height, dock floor is well south of the river channel (water ends ~420-440)
    expect(at720.y).toBeGreaterThan(440);
    // 1080p scales up while remaining on the south bank
    expect(at1080.y).toBe(768);
  });
});
