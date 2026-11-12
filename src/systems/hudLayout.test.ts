import { describe, it, expect } from "vitest";
import { snap8, computeRegionBadgeLayout } from "./hudLayout";

describe("hudLayout", () => {
  describe("snap8", () => {
    it("snaps arbitrary coordinates to nearest multiple of 8", () => {
      expect(snap8(0)).toBe(0);
      expect(snap8(4)).toBe(8);
      expect(snap8(3)).toBe(0);
      expect(snap8(16)).toBe(16);
      expect(snap8(46)).toBe(48);
      expect(snap8(58)).toBe(56);
    });
  });

  describe("computeRegionBadgeLayout", () => {
    it("returns default anchors snapped to 8px grid", () => {
      const layout = computeRegionBadgeLayout();
      expect(layout.regionX).toBe(24);
      expect(layout.regionY).toBe(16);
      expect(layout.encountersX).toBe(24);
      expect(layout.encountersY % 8).toBe(0);
      expect(layout.gap).toBeGreaterThanOrEqual(8);
    });

    it("ensures at least an 8px gap for measured regionText height of 32px", () => {
      const layout = computeRegionBadgeLayout({
        startY: 16,
        regionHeight: 32,
        minGap: 8,
      });

      // regionY = 16, bottom = 16 + 32 = 48.
      // encountersY must be >= 48 + 8 = 56.
      expect(layout.regionY).toBe(16);
      expect(layout.encountersY).toBe(56);
      expect(layout.encountersY - (layout.regionY + 32)).toBe(8);
      expect(layout.gap).toBe(8);
      expect(layout.encountersY % 8).toBe(0);
    });

    it("ensures at least an 8px gap for measured regionText height of 28px", () => {
      const layout = computeRegionBadgeLayout({
        startY: 16,
        regionHeight: 28,
        minGap: 8,
      });

      // regionY = 16, bottom = 44.
      // rawTargetY = 44 + 8 = 52 -> snapped up to 56.
      expect(layout.regionY).toBe(16);
      expect(layout.encountersY).toBe(56);
      expect(layout.encountersY - (layout.regionY + 28)).toBe(12);
      expect(layout.gap).toBe(12);
      expect(layout.gap).toBeGreaterThanOrEqual(8);
      expect(layout.encountersY % 8).toBe(0);
    });

    it("handles large multi-line regionText badges dynamically", () => {
      const layout = computeRegionBadgeLayout({
        startY: 16,
        regionHeight: 52,
        minGap: 8,
      });

      // regionY = 16, bottom = 68.
      // rawTargetY = 68 + 8 = 76 -> snapped up to 80.
      expect(layout.regionY).toBe(16);
      expect(layout.encountersY).toBe(80);
      expect(layout.gap).toBe(12);
      expect(layout.gap).toBeGreaterThanOrEqual(8);
      expect(layout.encountersY % 8).toBe(0);
    });

    it("respects custom startX and startY positions with snapping", () => {
      const layout = computeRegionBadgeLayout({
        startX: 22, // snaps to 24
        startY: 18, // snaps to 16
        regionHeight: 30,
        minGap: 10,
      });

      expect(layout.regionX).toBe(24);
      expect(layout.regionY).toBe(16);
      expect(layout.encountersX).toBe(24);
      // bottom = 16 + 30 = 46. target = 46 + 10 = 56 -> snaps to 56.
      expect(layout.encountersY).toBe(56);
      expect(layout.gap).toBe(10);
      expect(layout.encountersY % 8).toBe(0);
    });
  });
});
