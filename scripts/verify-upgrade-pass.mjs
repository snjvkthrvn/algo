import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const root = 'tests/upgrade-pass';
const output = join(root, 'after');
await mkdir(output, { recursive: true });
const executablePath = [process.env.PW_CHROME,
  'C:/Users/kathi/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe',
].filter(Boolean).find(existsSync);
const browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}), args: ['--disable-webgl'] });
const results = [];
const selected = process.env.ONLY?.split(',');
try {
  for (const mode of (process.env.MODES?.split(',') ?? ['normal', 'game-reduced', 'os-reduced'])) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: mode === 'os-reduced' ? 'reduce' : 'no-preference' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const check = async (name, run) => {
      if (selected && !selected.includes(name)) return;
      try {
        const facts = await run();
        results.push({ mode, name, passed: true, facts });
        console.log(`PASS ${mode} ${name}`);
      } catch (error) {
        results.push({ mode, name, passed: false, error: error.stack });
        console.error(`FAIL ${mode} ${name}: ${error.message}`);
      }
    };
    const go = async key => {
      await page.evaluate(key => {
        const game = window.__PHASER_GAME__;
        for (const scene of game.scene.getScenes(true)) if (scene.scene.key !== 'CRTScene') game.scene.stop(scene.scene.key);
        game.scene.start(key, { returnScene: 'MenuScene' });
      }, key);
      await page.waitForFunction(key => window.__PHASER_GAME__?.scene.isActive(key), key);
      await page.waitForTimeout(300);
    };
    const shot = name => page.screenshot({ path: join(output, `${mode}-${name}.png`) });
    try {
      await page.goto(process.env.BASE_URL ?? 'http://127.0.0.1:3000');
      await page.waitForFunction(() => window.__PHASER_GAME__?.scene.isActive('MenuScene'));
      await page.evaluate(reduceMotion => window.__gameState__.updateSettings({ reduceMotion }), mode === 'game-reduced');
      for (const key of ['P2_1_MirrorWalk', 'P2_2_PointerBridge']) {
        await check(key, async () => {
          await go(key);
          const position = await page.evaluate(key => {
            const sprite = window.__PHASER_GAME__.scene.getScene(key).cast.sprite;
            return { x: sprite.x, y: sprite.y };
          }, key);
          assert.equal(position.y, 512);
          await shot(key);
          return position;
        });
      }
      for (const key of ['Boss_Shuffler', 'Boss_MirrorSerpent']) {
        await check(key, async () => {
          await go(key);
          await page.waitForTimeout(3400);
          const titleSuppressed = await page.evaluate(key => {
            const scene = window.__PHASER_GAME__.scene.getScene(key);
            (scene.boss ?? scene.serpent).bark('The pattern waits.');
            return !scene.shouldRenderTitlePanel();
          }, key);
          assert.equal(titleSuppressed, true);
          await shot(key);
          return { titleSuppressed };
        });
      }
      for (const key of ['ArrayPlainsScene', 'TwinRiversScene']) {
        await check(`${key}-HUD`, async () => {
          await go(key);
          await page.waitForTimeout(3700);
          const facts = await page.evaluate(key => {
            const hud = window.__PHASER_GAME__.scene.getScene(key).hud;
            hud.layoutHud();
            // Surface both badges to exercise their worst-case simultaneous state.
            hud.regionText.setAlpha(1); hud.encountersText.setAlpha(1);
            const region = hud.regionText.getBounds(), encounters = hud.encountersText.getBounds();
            return { gap: encounters.top - region.bottom, regionY: region.y, encountersY: encounters.y };
          }, key);
          assert.ok(facts.gap >= 8, `HUD gap ${facts.gap}`);
          await shot(key);
          return facts;
        });
      }
      await check('crate-swap', async () => {
        await go('P1_1_BubbleSort');
        const motion = page.evaluate(() => {
          const scene = window.__PHASER_GAME__.scene.getScene('P1_1_BubbleSort');
          const lane = scene.lane;
          const first = lane.crates[0].container, second = lane.crates[1].container;
          const x = first.x, targetX = second.x, y = first.y;
          const samples = [];
          const sample = () => samples.push({ x: first.x, y: first.y });
          scene.events.on('update', sample);
          const trade = lane.animateTrade(0);
          lane.animateTrade(0); // A duplicate action must not trade the pair twice.
          return trade.then(() => {
            scene.events.off('update', sample);
            return { arc: samples.some(p => Math.abs(p.y - y) > 1), moved: samples.some(p => p.x > Math.min(x, targetX) && p.x < Math.max(x, targetX)),
              targetX, finalX: first.x, finalY: first.y, initialY: y, scaleX: first.scaleX, scaleY: first.scaleY, animating: lane.isAnimating };
          });
        });
        await page.waitForTimeout(mode === 'normal' ? 180 : 60);
        await shot('crate-swap-mid');
        const facts = await motion;
        assert.ok(facts.moved);
        assert.equal(facts.arc, mode === 'normal');
        assert.equal(facts.finalX, facts.targetX);
        assert.equal(facts.finalY, facts.initialY);
        assert.equal(facts.scaleX, 1); assert.equal(facts.scaleY, 1);
        assert.equal(facts.animating, false);
        const cancelled = await page.evaluate(async () => {
          const lane = window.__PHASER_GAME__.scene.getScene('P1_1_BubbleSort').lane;
          const trade = lane.animateTrade(0);
          lane.setRow([7, 4, 2]);
          const completed = await trade;
          return { completed, values: lane.values(), busy: lane.isAnimating };
        });
        assert.equal(cancelled.completed, false);
        assert.deepEqual(cancelled.values, [7, 4, 2]);
        assert.equal(cancelled.busy, false);
        facts.cancelled = cancelled;
        return facts;
      });
      await check('float-buoyancy', async () => {
        await go('P2_4_CurrentRider');
        const snapshot = () => page.evaluate(() => window.__PHASER_GAME__.scene.getScene('P2_4_CurrentRider').run.floats.map(p => ({ x: p.container.x, y: p.container.y, visualX: p.visual.x, visualY: p.visual.y })));
        const before = await snapshot();
        await page.waitForTimeout(750);
        const after = await snapshot();
        const logicalStable = before.every((p, i) => p.x === after[i].x && p.y === after[i].y);
        const visualMoves = before.some((p, i) => Math.abs(p.visualX-after[i].visualX) + Math.abs(p.visualY-after[i].visualY) > 0.1);
        assert.ok(logicalStable); assert.equal(visualMoves, mode === 'normal');
        await shot('float-buoyancy');
        const cancelled = await page.evaluate(async () => {
          const scene = window.__PHASER_GAME__.scene.getScene('P2_4_CurrentRider');
          const claim = scene.run.claim(0, 1, scene.postXPx, true);
          scene.run.setRound(['X', 'Y']);
          return { completed: await claim, count: scene.run.floats.length, busy: scene.run.isBusy };
        });
        assert.equal(cancelled.completed, false); assert.equal(cancelled.count, 2); assert.equal(cancelled.busy, false);
        return { logicalStable, visualMoves, cancelled };
      });
      await check('BFS-repeat-and-restart', async () => {
        await go('P5_2_BfsLocks');
        const count = await page.evaluate(() => {
          const scene = window.__PHASER_GAME__.scene.getScene('P5_2_BfsLocks');
          scene.tryFlood(2, 3); scene.tryFlood(2, 3);
          return scene.lit.size;
        });
        assert.equal(count, 2);
        await page.waitForTimeout(160); await shot('BFS-wave');
        await page.waitForTimeout(450);
        await go('P5_2_BfsLocks');
        const resetCount = await page.evaluate(() => window.__PHASER_GAME__.scene.getScene('P5_2_BfsLocks').lit.size);
        assert.equal(resetCount, 1);
        return { count, resetCount };
      });
      if (mode === 'normal') {
        await check('BST-restart', async () => {
          await go('P6_2_BstGrove');
          await page.evaluate(() => window.__PHASER_GAME__.scene.getScene('P6_2_BstGrove').search('left'));
          await page.waitForTimeout(400); await shot('BST-navigation');
          await go('P6_2_BstGrove');
          const facts = await page.evaluate(() => {
            const s = window.__PHASER_GAME__.scene.getScene('P6_2_BstGrove');
            return { circles: s.nodeCircles.length, labels: s.nodeLabels.length, targetIdx: s.targetIdx, scrollX: s.cameras.main.scrollX, scrollY: s.cameras.main.scrollY };
          });
          assert.equal(facts.circles, 7); assert.equal(facts.labels, 7); assert.equal(facts.targetIdx, 0);
          return facts;
        });
        await check('P1_4-ground', async () => { await go('P1_4_TwoSum'); await shot('P1_4_TwoSum'); });
      }
      await check('Codex-latest-selection', async () => {
        await page.evaluate(async () => {
          const { CONCEPT_BRIDGE_DATA } = await import('/src/data/dialogue/concept_bridge_content.ts');
          for (const entry of Object.values(CONCEPT_BRIDGE_DATA)) window.__gameState__.unlockCodexEntry(entry.sections.codexEntryId);
        });
        await go('CodexScene');
        await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
        const selectedIndex = await page.evaluate(() => window.__PHASER_GAME__.scene.getScene('CodexScene').selectedIndex);
        await page.waitForTimeout(180);
        const facts = await page.evaluate(() => {
          const scene = window.__PHASER_GAME__.scene.getScene('CodexScene');
          return { index: scene.selectedIndex, alpha: scene.contentContainer.alpha, title: scene.contentContainer.list[0].text };
        });
        assert.equal(facts.index, selectedIndex); assert.equal(facts.alpha, 1); assert.ok(facts.title);
        await shot('CodexScene');
        return facts;
      });
      await check('ending-revisit', async () => {
        await go('EndGameScene');
        await page.waitForTimeout(4800); await shot('EndGameScene');
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => window.__PHASER_GAME__.scene.isActive('MenuScene'));
        await go('EndGameScene'); await page.waitForTimeout(4800);
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => window.__PHASER_GAME__.scene.isActive('MenuScene'));
        return { returnedTwice: true };
      });
      results.push({ mode, name: 'browser-errors', passed: errors.length === 0, errors });
    } finally { await context.close(); }
  }
} finally {
  await browser.close();
  await writeFile(join(root, 'verification.json'), JSON.stringify(results, null, 2));
}
if (results.some(r => !r.passed)) process.exitCode = 1;
