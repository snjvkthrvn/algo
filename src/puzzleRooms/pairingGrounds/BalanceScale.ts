/**
 * BalanceScale — the Pairing Grounds' diegetic target and judge.
 *
 * The round's target is carved on the scale's plaque (a numeral, never a
 * formula). Offering a pair sends both values' ghosts arcing onto the
 * pans: a true pair settles the beam level with a chime and the pair
 * locks onto the dais; a false pair slams the beam sideways with a camera
 * nudge — the caller cracks the stones and keeps the anchor.
 *
 * Texture-guarded: a procedural post-and-beam scale until art lands.
 */

import Phaser from "phaser";
import { FONTS } from "../../config/constants";
import { PAIRING_GROUNDS_KEYS } from "../../config/assets";
import { audioManager } from "../../core/AudioManager";
import { JuiceSystem } from "../../systems/JuiceSystem";
import { prefersReducedMotion } from "../../utils/motionPreference";

const BEAM_W = 120;
const SCALE_TEX_PX = 160;
const SCALE_DISPLAY_PX = 150;
const DISPLAY_SCALE = SCALE_DISPLAY_PX / SCALE_TEX_PX;

// Pivot and shackle coordinates measured on public/assets/visual_revamp/pairing_grounds/scale.png (160x160).
const PIVOT_TEX_X = 80;
const PIVOT_TEX_Y = 41.5;
const LEFT_SHACKLE_OFFSET_X = (23 - PIVOT_TEX_X) * DISPLAY_SCALE;
const LEFT_SHACKLE_OFFSET_Y = (47 - PIVOT_TEX_Y) * DISPLAY_SCALE;
const RIGHT_SHACKLE_OFFSET_X = (136 - PIVOT_TEX_X) * DISPLAY_SCALE;
const RIGHT_SHACKLE_OFFSET_Y = (47 - PIVOT_TEX_Y) * DISPLAY_SCALE;

export class BalanceScale {
  private scene: Phaser.Scene;
  private x: number;
  private y: number;
  private explicitReduceMotion?: boolean;
  private beam: Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle;
  private leftPan: Phaser.GameObjects.Image | null = null;
  private rightPan: Phaser.GameObjects.Image | null = null;
  private ownedObjects: Array<{ destroy?: () => void }> = [];
  private pivotBaseY: number;
  private tiltState = { angle: 0, dip: 0 };
  private activeTween: Phaser.Tweens.Tween | null = null;
  private targetText!: Phaser.GameObjects.Text;
  private lockedPairs = 0;
  private generation = 0;
  private destroyed = false;
  private readonly handleShutdown = () => this.destroy();

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    reduceMotion?: boolean,
  ) {
    this.scene = scene;
    this.x = x;
    this.y = y;
    this.explicitReduceMotion = reduceMotion;

    if (scene.textures.exists(PAIRING_GROUNDS_KEYS.SCALE)) {
      this.pivotBaseY = y + (PIVOT_TEX_Y - SCALE_TEX_PX / 2) * DISPLAY_SCALE;

      const post = scene.add
        .image(x, y, PAIRING_GROUNDS_KEYS.SCALE)
        .setDisplaySize(SCALE_DISPLAY_PX, SCALE_DISPLAY_PX)
        .setDepth(14);
      post.setCrop?.(49, 48, 62, 112);

      const finial = scene.add
        .image(x, y, PAIRING_GROUNDS_KEYS.SCALE)
        .setDisplaySize(SCALE_DISPLAY_PX, SCALE_DISPLAY_PX)
        .setDepth(14);
      finial.setCrop?.(68, 0, 24, 34);

      const leftPan = scene.add
        .image(
          x + LEFT_SHACKLE_OFFSET_X,
          this.pivotBaseY + LEFT_SHACKLE_OFFSET_Y,
          PAIRING_GROUNDS_KEYS.SCALE,
        )
        .setOrigin(23 / SCALE_TEX_PX, 47 / SCALE_TEX_PX)
        .setDisplaySize(SCALE_DISPLAY_PX, SCALE_DISPLAY_PX)
        .setDepth(14);
      leftPan.setCrop?.(0, 47, 49, 73);

      const rightPan = scene.add
        .image(
          x + RIGHT_SHACKLE_OFFSET_X,
          this.pivotBaseY + RIGHT_SHACKLE_OFFSET_Y,
          PAIRING_GROUNDS_KEYS.SCALE,
        )
        .setOrigin(136 / SCALE_TEX_PX, 47 / SCALE_TEX_PX)
        .setDisplaySize(SCALE_DISPLAY_PX, SCALE_DISPLAY_PX)
        .setDepth(14);
      rightPan.setCrop?.(111, 47, 49, 73);

      const beam = scene.add
        .image(x, this.pivotBaseY, PAIRING_GROUNDS_KEYS.SCALE)
        .setOrigin(PIVOT_TEX_X / SCALE_TEX_PX, PIVOT_TEX_Y / SCALE_TEX_PX)
        .setDisplaySize(SCALE_DISPLAY_PX, SCALE_DISPLAY_PX)
        .setDepth(15);
      beam.setCrop?.(14, 33, 132, 15);

      this.beam = beam;
      this.leftPan = leftPan;
      this.rightPan = rightPan;
      this.ownedObjects.push(post, finial, leftPan, rightPan, beam);
    } else {
      this.pivotBaseY = y - 6;
      const post = scene.add
        .rectangle(x, y + 30, 12, 70, 0x6e5232, 1)
        .setStrokeStyle(2, 0x46341e, 1)
        .setDepth(14);
      const beam = scene.add
        .rectangle(x, this.pivotBaseY, BEAM_W, 8, 0x9a7a3a, 1)
        .setStrokeStyle(2, 0x5e4a22, 1)
        .setDepth(15);
      this.beam = beam;
      this.ownedObjects.push(post, beam);
    }

    // Carved into the dais stone — no panel box (VISION §5 wound #3).
    this.targetText = scene.add
      .text(x, y + 64, "", {
        fontSize: "16px",
        fontFamily: FONTS.RETRO,
        color: "#2e2417",
      })
      .setOrigin(0.5)
      .setDepth(16)
      .setShadow(0, 1, "#d8c8a8", 0, false, true);
    this.ownedObjects.push(this.targetText);

    this.scene.events?.once?.(Phaser.Scenes.Events.SHUTDOWN, this.handleShutdown);
  }

  /** Carve the round's target onto the plaque. */
  setTarget(target: number): void {
    this.targetText.setText(`⚖ ${target}`);
  }

  private applyTilt(angle: number, dip: number): void {
    if (this.destroyed) return;
    this.tiltState.angle = angle;
    this.tiltState.dip = dip;
    const pivotY = this.pivotBaseY + dip;
    this.beam.setPosition(this.x, pivotY);
    this.beam.setAngle(angle);
    if (this.leftPan && this.rightPan) {
      const rad = (angle * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      this.leftPan.setPosition(
        this.x + LEFT_SHACKLE_OFFSET_X * cos - LEFT_SHACKLE_OFFSET_Y * sin,
        pivotY + LEFT_SHACKLE_OFFSET_X * sin + LEFT_SHACKLE_OFFSET_Y * cos,
      );
      this.rightPan.setPosition(
        this.x + RIGHT_SHACKLE_OFFSET_X * cos - RIGHT_SHACKLE_OFFSET_Y * sin,
        pivotY + RIGHT_SHACKLE_OFFSET_X * sin + RIGHT_SHACKLE_OFFSET_Y * cos,
      );
    }
  }

  private stopActiveTween(): void {
    this.activeTween?.stop?.();
    this.activeTween = null;
    this.scene.tweens?.killTweensOf?.(this.tiltState);
    this.scene.tweens?.killTweensOf?.(this.beam);
  }

  private tweenTilt(
    angle: number,
    dip: number,
    duration: number,
    ease: string,
    opGen: number,
    onDone: () => void,
  ): void {
    if (this.destroyed || opGen !== this.generation) return;
    this.activeTween = this.scene.tweens.add({
      targets: this.tiltState,
      angle,
      dip,
      duration,
      ease,
      onUpdate: () => {
        if (!this.destroyed && opGen === this.generation) {
          this.applyTilt(this.tiltState.angle, this.tiltState.dip);
        }
      },
      onComplete: () => {
        this.activeTween = null;
        if (this.destroyed || opGen !== this.generation) return;
        this.applyTilt(angle, dip);
        onDone();
      },
    });
  }

  /**
   * Judge an offered pair. Resolves true (settled level, pair locked)
   * or false (slammed sideways and returned to neutral) once feedback ends.
   */
  offer(a: number, b: number, target: number): Promise<boolean> {
    if (this.destroyed) return Promise.resolve(false);
    const correct = a + b === target;
    const reduced = prefersReducedMotion(this.explicitReduceMotion);
    const opGen = ++this.generation;
    this.stopActiveTween();
    this.applyTilt(0, 0);

    const side = a > b ? -1 : 1;
    const weighAngle =
      a === b ? (reduced ? 0 : -4) : side * (reduced ? 3 : 8);
    const weighDip = reduced ? 1 : 3;

    return new Promise((resolve) => {
      if (correct) {
        this.tweenTilt(
          weighAngle,
          weighDip,
          reduced ? 45 : 140,
          "Sine.easeOut",
          opGen,
          () => {
            this.tweenTilt(
              0,
              0,
              reduced ? 45 : 160,
              "Sine.easeInOut",
              opGen,
              () => {
                audioManager.playSFX("scale_settle");
                audioManager.playTone(620, 160, "triangle");
                this.lockedPairs++;
                // The locked pair rests on the dais as a small twin-stone trophy —
                // no arithmetic text in the room (VISION §4).
                const px = this.x - 50 + this.lockedPairs * 24;
                const leftStone = this.scene.add
                  .ellipse(px - 4, this.y + 84, 10, 12, 0x8d8d96, 1)
                  .setStrokeStyle(1, 0x5a5a64, 1)
                  .setDepth(16);
                const rightStone = this.scene.add
                  .ellipse(px + 5, this.y + 86, 10, 12, 0x8d8d96, 1)
                  .setStrokeStyle(1, 0x5a5a64, 1)
                  .setDepth(16);
                this.ownedObjects.push(leftStone, rightStone);
                resolve(true);
              },
            );
          },
        );
        return;
      }

      const preAngle = side * (reduced ? 2 : 5);
      const slamAngle = side * (reduced ? 6 : 16);
      this.tweenTilt(
        preAngle,
        weighDip,
        reduced ? 40 : 120,
        "Sine.easeInOut",
        opGen,
        () => {
          audioManager.playSFX("scale_slam");
          audioManager.playTone(120, 160, "square");
          if (!reduced) {
            JuiceSystem.cameraShake(this.scene, 100, 0.003);
          }
          this.tweenTilt(
            slamAngle,
            reduced ? 1 : 4,
            reduced ? 55 : 140,
            "Quad.easeOut",
            opGen,
            () => {
              this.tweenTilt(
                0,
                0,
                reduced ? 55 : 160,
                "Sine.easeInOut",
                opGen,
                () => {
                  resolve(false);
                },
              );
            },
          );
        },
      );
    });
  }

  /** Stop scale tweens and destroy owned objects without disturbing scene peers. */
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.generation++;
    this.scene.events?.off?.(Phaser.Scenes.Events.SHUTDOWN, this.handleShutdown);
    this.stopActiveTween();
    for (const obj of this.ownedObjects) {
      obj?.destroy?.();
    }
    this.ownedObjects = [];
    this.leftPan = null;
    this.rightPan = null;
  }
}
