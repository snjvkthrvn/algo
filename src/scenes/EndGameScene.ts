/**
 * EndGameScene - Closure scene played after Boss Protocol Omega falls.
 *
 * Three beats:
 *   1. Triumph hold — title assembles, Bit-Core radiates
 *   2. Journey ledger — puzzles solved, time, stars, hints, shards
 *   3. Credits + return to menu
 *
 * The scene only fires once via the `endgame_pending` flag set by ProgressionSystem.
 * After it plays, `game_complete` is set so the player can replay the Core or back out
 * without retriggering the ending.
 */

import Phaser from 'phaser';
import { COLORS, COLOR_HEX, FONTS, SCENE_KEYS } from '../config/constants';
import { VISUAL_REVAMP_KEYS, getSpriteAssetEntry } from '../config/assets';
import { gameState } from '../core/GameStateManager';
import { audioManager } from '../core/AudioManager';
import { saveLoadManager } from '../core/SaveLoadManager';
import { TransitionManager } from '../core/TransitionManager';
import { drawPanel } from '../ui/panel';
import { a11yManager } from '../core/A11yManager';
import { BitStage } from '../data/types';
import { prefersReducedMotion } from '../utils/motionPreference';
import { computeJourneyLedger, formatDuration } from './journeyLedger';

export class EndGameScene extends Phaser.Scene {
  private starField: Phaser.GameObjects.Arc[] = [];
  private isExiting = false;

  constructor() {
    super({ key: SCENE_KEYS.END_GAME });
  }

  preload(): void {
    // Direct ending visits also get the same existing companion art as a run.
    for (const key of [VISUAL_REVAMP_KEYS.BIT_SPARK, VISUAL_REVAMP_KEYS.BIT_BYTE, VISUAL_REVAMP_KEYS.BIT_FRAME]) {
      const asset = getSpriteAssetEntry(key);
      if (asset?.frameWidth && asset.frameHeight && !this.textures.exists(key)) {
        this.load.spritesheet(key, asset.path, { frameWidth: asset.frameWidth, frameHeight: asset.frameHeight });
      }
    }
  }

  create(): void {
    const { width, height } = this.cameras.main;
    audioManager.setScene(this);

    // Restart safety: reset starField and exiting latch
    this.starField = [];
    this.isExiting = false;

    // Clean up keyboard listeners on shutdown for repeated endings
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.removeExitListeners();
    });

    // Mark as complete so subsequent loads don't retrigger and the player can return freely.
    gameState.setFlag('game_complete', true);
    gameState.setFlag('endgame_pending', false);
    saveLoadManager.save();

    a11yManager.announce(
      'You have completed Algorithmia. The path of logic resolves.',
      true
    );

    this.cameras.main.setBackgroundColor(COLORS.TEXT_DARK);
    this.createStarField(width, height);

    const reducedMotion = prefersReducedMotion();

    // Soft core glow centered above title — visual echo of Bit's CORE form.
    // Styled with Game Boy palette tokens (decorative cyan reserved for interactive UI only).
    const coreGlow = this.add.graphics().setDepth(1);
    coreGlow.fillStyle(COLORS.SUCCESS, 0.08);
    coreGlow.fillCircle(width / 2, 200, 200);
    coreGlow.fillStyle(COLORS.WARNING, 0.12);
    coreGlow.fillCircle(width / 2, 200, 120);
    coreGlow.fillStyle(COLORS.TEXT_LIGHT, 0.22);
    coreGlow.fillCircle(width / 2, 200, 36);

    if (reducedMotion) {
      coreGlow.setAlpha(0.7);
    } else {
      this.tweens.add({
        targets: coreGlow,
        alpha: 0.7,
        duration: 1800,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // Reuse the companion's shipped forms; later beta forms share the Frame art.
    const bitStage = gameState.getState().companion.stage;
    const bitKey = bitStage === BitStage.SPARK ? VISUAL_REVAMP_KEYS.BIT_SPARK
      : bitStage === BitStage.BYTE ? VISUAL_REVAMP_KEYS.BIT_BYTE : VISUAL_REVAMP_KEYS.BIT_FRAME;
    if (this.textures.exists(bitKey)) this.add.image(width / 2, 200, bitKey, 0).setDepth(2);

    // Screen fade-in
    const fadeIn = this.add.rectangle(0, 0, width, height, 0x000000, 1).setOrigin(0).setDepth(10000);
    if (reducedMotion) {
      fadeIn.destroy();
    } else {
      this.tweens.add({
        targets: fadeIn,
        alpha: 0,
        duration: 1400,
        onComplete: () => fadeIn.destroy(),
      });
    }

    this.createTitle(width, reducedMotion);
    this.createSubtitle(width, reducedMotion);

    if (reducedMotion) {
      // Immediate readable staging without long forced waits
      this.renderLedger(width, true);
      this.renderCredits(width, height, true);
      this.renderContinueButton(width, height, true);
    } else {
      this.scheduleLedger(width);
      this.scheduleCredits(width, height);
      this.scheduleContinueButton(width, height);
    }
  }

  update(_time: number, delta: number): void {
    // Reduced motion stops idle star drift
    if (prefersReducedMotion()) return;

    const dt = delta / 16.67;
    for (const star of this.starField) {
      star.y += 0.06 * dt;
      if (star.y > this.cameras.main.height + 4) {
        star.y = -4;
        star.x = Math.random() * this.cameras.main.width;
      }
    }
  }

  private createStarField(width: number, height: number): void {
    for (let i = 0; i < 110; i++) {
      const star = this.add.circle(
        Math.random() * width,
        Math.random() * height,
        Math.random() < 0.85 ? 1 : 2,
        COLORS.TEXT_LIGHT,
        Math.random() * 0.6 + 0.15
      ).setDepth(0);
      this.starField.push(star);
    }
  }

  private createTitle(width: number, reducedMotion: boolean): void {
    const title = this.add.text(width / 2, 156, 'THE PATH RESOLVES', {
      fontSize: '32px',
      fontFamily: FONTS.RETRO,
      color: '#e0f8d0',
      stroke: '#081820',
      strokeThickness: 4,
    }).setOrigin(0.5).setAlpha(0).setDepth(5);

    if (reducedMotion) {
      title.setAlpha(1);
    } else {
      this.tweens.add({
        targets: title,
        alpha: 1,
        duration: 1200,
        delay: 400,
        ease: 'Power2.easeOut',
      });

      this.tweens.add({
        targets: title,
        scale: 1.04,
        duration: 2400,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
        delay: 1600,
      });
    }
  }

  private createSubtitle(width: number, reducedMotion: boolean): void {
    const subtitle = this.add.text(width / 2, 248, 'ALGORITHMIA - JOURNEY REMEMBERED', {
      fontSize: '12px',
      fontFamily: FONTS.RETRO,
      color: COLOR_HEX.TEXT_MUTED,
      stroke: '#081820',
      strokeThickness: 2,
    }).setOrigin(0.5).setAlpha(0).setDepth(5);

    if (reducedMotion) {
      subtitle.setAlpha(1);
    } else {
      this.tweens.add({
        targets: subtitle,
        alpha: 1,
        duration: 800,
        delay: 1400,
      });
    }
  }

  private scheduleLedger(width: number): void {
    this.time.delayedCall(2200, () => this.renderLedger(width, false));
  }

  private renderLedger(width: number, immediate: boolean): void {
    const ledger = computeJourneyLedger(gameState.getState());

    const PANEL_W = 560;
    const PANEL_H = 184;
    const panelX = Math.round(width / 2 - PANEL_W / 2);
    const panelY = 296;

    const panel = drawPanel(this, panelX, panelY, PANEL_W, PANEL_H, {
      depth: 4,
      fill: COLORS.ERROR,
      frame: COLORS.FRAME_BORDER_LIGHT,
      inner: COLORS.SUCCESS,
      alpha: 0.9,
      shadow: true,
      shadowAlpha: 0.26,
      accent: COLORS.GOLD_ACCENT,
      accentSide: 'top',
    });
    panel.setAlpha(0);

    const heading = this.add.text(width / 2, panelY + 16, 'JOURNEY LEDGER', {
      fontSize: '12px',
      fontFamily: FONTS.RETRO,
      color: COLOR_HEX.TEXT_LIGHT,
    }).setOrigin(0.5, 0).setAlpha(0).setDepth(5);

    const rows: Array<[string, string]> = [
      ['PUZZLES SOLVED', `${ledger.puzzlesSolved}`],
      ['STARS EARNED', `${ledger.totalStars} / ${ledger.maxStars}`],
      ['TOTAL TIME', formatDuration(ledger.totalTimeSec)],
      ['HINTS USED', `${ledger.totalHints}`],
      ['LOGIC SHARDS', `${ledger.shardCount}`],
      ['BIT FINAL FORM', ledger.bitStage.toUpperCase()],
    ];

    const colW = (PANEL_W - 64) / 2;
    const rowH = 22;
    const startY = panelY + 48;

    const rowObjects: Phaser.GameObjects.Text[] = [];
    rows.forEach(([label, value], i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const xLabel = panelX + 32 + col * colW;
      const xValue = panelX + 32 + col * colW + colW - 12;
      const y = startY + row * rowH;

      const labelText = this.add.text(xLabel, y, label, {
        fontSize: '9px',
        fontFamily: FONTS.RETRO,
        color: COLOR_HEX.TEXT_MUTED,
      }).setOrigin(0, 0.5).setAlpha(0).setDepth(5);

      const valueText = this.add.text(xValue, y, value, {
        fontSize: '11px',
        fontFamily: FONTS.RETRO,
        color: COLOR_HEX.TEXT_LIGHT,
      }).setOrigin(1, 0.5).setAlpha(0).setDepth(5);

      rowObjects.push(labelText, valueText);
    });

    if (immediate) {
      panel.setAlpha(0.9);
      heading.setAlpha(1);
      rowObjects.forEach((obj) => obj.setAlpha(1));
    } else {
      this.tweens.add({
        targets: [panel, heading, ...rowObjects],
        alpha: (target: Phaser.GameObjects.GameObject) => (target === panel ? 0.9 : 1),
        duration: 700,
        ease: 'Power2.easeOut',
      });
    }
  }

  private scheduleCredits(width: number, height: number): void {
    this.time.delayedCall(3400, () => this.renderCredits(width, height, false));
  }

  private renderCredits(width: number, height: number, immediate: boolean): void {
    const credits = [
      'DESIGN   -  algorithmic narrative',
      'CODE     -  Phaser 3 + TypeScript',
      'ART      -  pixel art & Game Boy palette',
      'TEACHING -  the path itself',
      '',
      'THE RECORD HOLDS. THE JOURNEY PERSISTS.',
    ];

    const credit = this.add.text(width / 2, height - 96, credits.join('\n'), {
      fontSize: '9px',
      fontFamily: FONTS.RETRO,
      color: '#88c070',
      align: 'center',
      lineSpacing: 6,
    }).setOrigin(0.5, 1).setAlpha(0).setDepth(5);

    if (immediate) {
      credit.setAlpha(0.85);
    } else {
      this.tweens.add({
        targets: credit,
        alpha: 0.85,
        duration: 1200,
      });
    }
  }

  private scheduleContinueButton(width: number, height: number): void {
    this.time.delayedCall(4400, () => this.renderContinueButton(width, height, false));
  }

  private renderContinueButton(width: number, height: number, immediate: boolean): void {
    const button = this.add.text(width / 2, height - 36, '> RETURN TO MENU <', {
      fontSize: '14px',
      fontFamily: FONTS.RETRO,
      color: COLOR_HEX.TEXT_DARK,
      backgroundColor: COLOR_HEX.CYAN_GLOW,
      padding: { x: 14, y: 8 },
    })
      .setOrigin(0.5, 1)
      .setAlpha(0)
      .setDepth(6)
      .setInteractive({ useHandCursor: true });

    if (immediate) {
      button.setAlpha(1);
    } else {
      this.tweens.add({
        targets: button,
        alpha: 1,
        duration: 600,
      });

      this.tweens.add({
        targets: button,
        scale: 1.04,
        duration: 1200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
        delay: 800,
      });
    }

    button.on('pointerdown', () => this.exitToMenu());
    this.registerExitListeners();

    a11yManager.announce('Press space or enter to return to the title.', false);
  }

  private handleExitKey = (): void => {
    this.exitToMenu();
  };

  private registerExitListeners(): void {
    this.removeExitListeners();
    this.input.keyboard?.on('keydown-ENTER', this.handleExitKey);
    this.input.keyboard?.on('keydown-SPACE', this.handleExitKey);
    this.input.keyboard?.on('keydown-ESC', this.handleExitKey);
  }

  private removeExitListeners(): void {
    this.input.keyboard?.off('keydown-ENTER', this.handleExitKey);
    this.input.keyboard?.off('keydown-SPACE', this.handleExitKey);
    this.input.keyboard?.off('keydown-ESC', this.handleExitKey);
  }

  private exitToMenu(): void {
    if (this.isExiting) return;
    this.isExiting = true;
    this.removeExitListeners();
    audioManager.playClickTone();
    audioManager.stopMusic(true);
    TransitionManager.fade(this, SCENE_KEYS.MENU, { preferResume: true }, 600);
  }
}
