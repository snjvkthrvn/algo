/**
 * CrateLane — the row of grain crates on the chamber's floor plane.
 *
 * Replaces P1_1's floating mid-screen tile row. Crates sit IN the furrow
 * lane the player walks beside; standing in a gap addresses that adjacent
 * pair; trades physically lift both crates, swing them past each other,
 * and land with a thud. Each crate grows a sprout whose height tracks its
 * value; a full sort blooms the row in a cascade.
 *
 * Texture-guarded: with no crate sheet, crates render as wooden rectangles
 * with the value painted on — playable before art lands.
 */

import Phaser from "phaser";
import { FONTS } from "../../config/constants";
import { GRAIN_CHAMBER_KEYS } from "../../config/assets";
import { audioManager } from "../../core/AudioManager";
import { prefersReducedMotion } from "../../utils/motionPreference";
import type { LaneGeometry } from "./chamberRules";

const CRATE_W = 64;
const CRATE_H = 52;
const GAP_W = 24;

interface Crate {
  readonly value: number;
  readonly container: Phaser.GameObjects.Container;
  readonly sprout: Phaser.GameObjects.Rectangle;
}

export class CrateLane {
  private scene: Phaser.Scene;
  private crates: Crate[] = [];
  private laneY: number;
  private animating = false;
  private reduceMotion?: boolean;
  private generation = 0;
  private pendingResolvers = new Set<(completed: boolean) => void>();
  private readonly handleShutdown = () => this.destroy();

  constructor(scene: Phaser.Scene, laneY: number, reduceMotion?: boolean) {
    this.scene = scene;
    this.laneY = laneY;
    this.reduceMotion = reduceMotion;
    this.scene.events?.once?.(Phaser.Scenes.Events.SHUTDOWN, this.handleShutdown);
  }

  geometry(): LaneGeometry {
    return {
      startX: this.startX(),
      crateW: CRATE_W,
      gapW: GAP_W,
      count: this.crates.length,
    };
  }

  private startX(): number {
    const { width } = this.scene.cameras.main;
    const rowW =
      this.crates.length * CRATE_W + (this.crates.length - 1) * GAP_W;
    return Math.round((width / 2 - rowW / 2) / 8) * 8;
  }

  get isAnimating(): boolean {
    return this.animating;
  }

  private cancelPending(): void {
    this.generation++;
    this.animating = false;
    const resolvers = Array.from(this.pendingResolvers);
    for (const resolve of resolvers) {
      resolve(false);
    }
    this.pendingResolvers.clear();
  }

  /** (Re)build crates for a working row. Existing crates are cleanly destroyed. */
  setRow(values: ReadonlyArray<number>): void {
    this.cancelPending();
    this.crates.forEach((crate) => {
      this.scene.tweens.killTweensOf(crate.container);
      this.scene.tweens.killTweensOf(crate.sprout);
      crate.container.destroy();
    });
    this.crates = values.map((value) => this.buildCrate(value));
    this.layout();
  }

  destroy(): void {
    this.scene.events?.off?.(Phaser.Scenes.Events.SHUTDOWN, this.handleShutdown);
    this.cancelPending();
    this.crates.forEach((crate) => {
      this.scene.tweens.killTweensOf(crate.container);
      this.scene.tweens.killTweensOf(crate.sprout);
      crate.container.destroy();
    });
    this.crates = [];
  }

  values(): number[] {
    return this.crates.map((crate) => crate.value);
  }

  crateCenter(index: number): { x: number; y: number } | null {
    const crate = this.crates[index];
    if (!crate) return null;
    return { x: crate.container.x, y: crate.container.y };
  }

  private buildCrate(value: number): Crate {
    const container = this.scene.add.container(0, this.laneY).setDepth(20);
    if (this.scene.textures.exists(GRAIN_CHAMBER_KEYS.CRATE_SHEET)) {
      container.add(
        this.scene.add
          .image(0, 0, GRAIN_CHAMBER_KEYS.CRATE_SHEET)
          .setDisplaySize(CRATE_W, CRATE_H + 8),
      );
    } else {
      container.add(
        this.scene.add
          .rectangle(0, 0, CRATE_W, CRATE_H, 0x8a6233, 1)
          .setStrokeStyle(2, 0x5b3f1e, 1),
      );
    }
    // The value reads as stenciled paint on the crate face in both modes.
    container.add(
      this.scene.add
        .text(0, 2, String(value), {
          fontSize: "18px",
          fontFamily: FONTS.RETRO,
          color: "#f4e3c1",
        })
        .setOrigin(0.5),
    );
    // Sprout above the crate; height tracks value (seedling → tall stalk).
    const sprout = this.scene.add
      .rectangle(0, -CRATE_H / 2 - 2, 5, 6 + value * 4, 0x6f9b3f, 1)
      .setOrigin(0.5, 1);
    container.add(sprout);
    return { value, container, sprout };
  }

  private layout(): void {
    const startX = this.startX();
    this.crates.forEach((crate, i) => {
      const x = startX + CRATE_W / 2 + i * (CRATE_W + GAP_W);
      crate.container.setPosition(x, this.laneY);
    });
  }

  /**
   * Animate the adjacent trade at gapIndex.
   * X and Y move concurrently over a readable arc (~430ms total) with slight landing impact.
   * Under reduced motion, performs a short direct slide with no arc or squash.
   * Resolves when settled; preserves object identities, coordinates, and board state.
   * Returns Promise<boolean> indicating whether the trade completed (true) or was cancelled/skipped (false).
   */
  animateTrade(
    gapIndex: number,
    reduceMotionOverride?: boolean,
  ): Promise<boolean> {
    const left = this.crates[gapIndex];
    const right = this.crates[gapIndex + 1];
    if (!left || !right || this.animating) return Promise.resolve(false);
    this.animating = true;
    const opGen = ++this.generation;
    audioManager.playSFX("crate_lift");
    const leftX = left.container.x;
    const rightX = right.container.x;
    const isReduced = prefersReducedMotion(
      this.reduceMotion === true || reduceMotionOverride === true,
    );

    return new Promise<boolean>((resolve) => {
      const settle = (completed: boolean) => {
        if (!this.pendingResolvers.has(settle)) return;
        this.pendingResolvers.delete(settle);
        resolve(completed);
      };
      this.pendingResolvers.add(settle);

      const moveCrate = (
        crate: Crate,
        targetX: number,
        arcDir: -1 | 1,
      ): Promise<void> =>
        new Promise((res) => {
          if (isReduced) {
            this.scene.tweens.add({
              targets: crate.container,
              x: targetX,
              duration: 140,
              ease: "Sine.easeInOut",
              onComplete: () => {
                if (this.generation === opGen) {
                  crate.container.setPosition(targetX, this.laneY);
                  crate.container.setScale(1, 1);
                  crate.container.setDepth(20);
                }
                res();
              },
            });
            return;
          }

          // Standard motion: concurrent X slide and Y arc over 380ms, followed by 50ms landing squash (430ms total)
          crate.container.setDepth(arcDir === -1 ? 22 : 21);
          const arcApex = 28 - arcDir * 6;

          this.scene.tweens.add({
            targets: crate.container,
            x: targetX,
            duration: 380,
            ease: "Sine.easeInOut",
          });

          this.scene.tweens.add({
            targets: crate.container,
            y: this.laneY - arcApex,
            duration: 190,
            yoyo: true,
            ease: "Quad.easeOut",
            onComplete: () => {
              if (this.generation !== opGen) {
                res();
                return;
              }
              crate.container.y = this.laneY;
              // Slight landing impact squash & recover
              this.scene.tweens.add({
                targets: crate.container,
                scaleY: 0.93,
                scaleX: 1.05,
                duration: 25,
                yoyo: true,
                ease: "Quad.easeOut",
                onComplete: () => {
                  if (this.generation === opGen) {
                    crate.container.setPosition(targetX, this.laneY);
                    crate.container.setScale(1, 1);
                    crate.container.setDepth(20);
                  }
                  res();
                },
              });
            },
          });
        });

      Promise.all([
        moveCrate(left, rightX, -1),
        moveCrate(right, leftX, 1),
      ]).then(() => {
        if (this.generation !== opGen) {
          settle(false);
          return;
        }

        if (this.crates[gapIndex] === left && this.crates[gapIndex + 1] === right) {
          this.crates[gapIndex] = right;
          this.crates[gapIndex + 1] = left;
        }

        audioManager.playSFX("crate_thud");
        // Procedural thud fallback so the trade lands audibly pre-asset:
        // heavier values land lower.
        audioManager.playTone(140 - right.value * 6, 70, "square");
        this.animating = false;
        settle(true);
      });
    });
  }

  /** Bloom cascade when the row sorts: sprouts flare left → right. */
  bloomCascade(deliveryIndex = 0): Promise<void> {
    audioManager.playSFX("bloom_chime");
    audioManager.playTone(440 + deliveryIndex * 110, 220, "triangle");
    return new Promise((resolve) => {
      this.crates.forEach((crate, i) => {
        this.scene.tweens.add({
          targets: crate.sprout,
          scaleX: 2.2,
          duration: 240,
          delay: i * 90,
          yoyo: true,
          ease: "Back.easeOut",
          onStart: () => crate.sprout.setFillStyle(0x9bd35a),
        });
      });
      this.scene.time.delayedCall(this.crates.length * 90 + 480, resolve);
    });
  }
}
