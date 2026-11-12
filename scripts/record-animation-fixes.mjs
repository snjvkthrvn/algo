/** Focused animation regression recording. Start Vite first; ONLY=Scene,Scene filters. */
import { chromium } from 'playwright';
import { existsSync } from 'fs';
import { mkdir, rename, writeFile } from 'fs/promises';
import { join } from 'path';

const base = 'http://localhost:3000';
const audit = join('tests', 'animation-audit');
const raw = join(audit, 'clips-raw');
const frames = join(audit, 'frames');
const executablePath = [process.env.PW_CHROME,
  join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'chromium-1243', 'chrome-win64', 'chrome.exe'),
  join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'chromium_headless_shell-1243', 'chrome-headless-shell-win64', 'chrome-headless-shell.exe'),
].filter(Boolean).find(existsSync);
const scenes = [
  ['PrologueScene', null], ['P0_1_FollowThePath', 'PrologueScene'], ['Boss_Sentinel', 'PrologueScene'],
  ['Boss_Shuffler', 'ArrayPlainsScene'], ['Boss_MirrorSerpent', 'TwinRiversScene'],
  ...['P3_1_NameplateGates','P3_2_FrequencyForge','P3_3_AnagramGardens','P3_4_CacheCavern','Boss_Archivist'].map(k => [k, 'HashHighlandsScene']),
  ...['P8_1_EchoChamber','P8_2_WeightedStaircase','P8_3_GrandArchive','P8_4_HallOfPatterns','Boss_ProtocolOmega'].map(k => [k, 'CoreScene']),
  ...['P4_1_ScrollStack','Boss_Recursion'].map(k => [k, 'StackSpiresScene']),
  ...['P5_1_FerryQueue','Boss_Reconciler'].map(k => [k, 'QueueCanalsScene']),
  ...['P7_2_ShortestPath','P7_3_CycleCourt','P7_4_ComponentFields','Boss_Echo'].map(k => [k, 'GraphNexusScene']),
];
const requested = process.env.ONLY?.split(',').map(s => s.trim()).filter(Boolean);
if (requested?.some(k => !scenes.some(([name]) => name === k))) throw new Error(`Unknown ONLY scene: ${requested.filter(k => !scenes.some(([name]) => name === k)).join(', ')}`);
const selected = requested ? scenes.filter(([k]) => requested.includes(k)) : scenes;
await mkdir(raw, { recursive: true });
await mkdir(frames, { recursive: true });
// Raw recordings include Chromium's pre-navigation about:blank; a white first
// WebM frame alone therefore does not establish the application's first paint.
const facts = { startedAt: new Date().toISOString(), note: 'Raw WebM frame zero may show pre-navigation about:blank; it is not evidence of application first paint.', scenes: {} };
const browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}), args: ['--disable-webgl','--disable-frame-rate-limit','--disable-gpu-vsync','--run-all-compositor-stages-before-draw'] });
let failures = 0;
try {
  // Hold back the module entirely: this screenshot proves the actual HTML
  // paints dark before Phaser is available, independently of blank-tab video.
  const startupContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const startupPage = await startupContext.newPage();
  await startupPage.route('**/src/main.ts*', route => route.abort());
  await startupPage.goto(base, { waitUntil: 'domcontentloaded' });
  facts.firstAppPaint = await startupPage.evaluate(() => ({
    phaserLoaded: !!window.__PHASER_GAME__,
    html: getComputedStyle(document.documentElement).backgroundColor,
    container: getComputedStyle(document.querySelector('#game-container')).backgroundColor,
  }));
  if (facts.firstAppPaint.phaserLoaded || facts.firstAppPaint.html !== 'rgb(8, 24, 32)' ||
      facts.firstAppPaint.container !== 'rgb(8, 24, 32)') throw new Error('Pre-Phaser first paint is not dark');
  await startupPage.screenshot({ path: join(frames, 'fixed-first-app-paint.png') });
  await startupContext.close();
  for (const [key, returnScene] of selected) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, recordVideo: { dir: raw, size: { width: 1280, height: 720 } } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const result = facts.scenes[key] = { errors, status: 'running' };
    const started = Date.now();
    try {
      await page.goto(base, { waitUntil: 'domcontentloaded' });
      result.backgroundAtDOMContentLoaded = await page.evaluate(() => ({ html: getComputedStyle(document.documentElement).backgroundColor, body: document.body && getComputedStyle(document.body).backgroundColor }));
      await page.waitForLoadState('load');
      await page.waitForFunction(() => window.__PHASER_GAME__?.scene.isActive('MenuScene'), null, { timeout: 30000 });
      await page.evaluate(({ key, returnScene }) => {
        const game = window.__PHASER_GAME__;
        game.scene.stop('MenuScene');
        game.scene.start(key, returnScene ? { returnScene } : {});
      }, { key, returnScene });
      await page.waitForFunction(k => {
        const game = window.__PHASER_GAME__;
        const s = game?.scene.getScene(k);
        return game?.scene.isActive(k) && s?.sys?.isActive() && s.children && s.input && s.cameras?.main;
      }, key, { timeout: 30000 });
      await page.waitForTimeout(300);
      result.backgroundWhenReady = await page.evaluate(() => ({ html: getComputedStyle(document.documentElement).backgroundColor, body: getComputedStyle(document.body).backgroundColor, canvas: document.querySelector('canvas') && getComputedStyle(document.querySelector('canvas')).backgroundColor }));
      const run = (fn, arg) => page.evaluate(({ key, source, arg }) => {
        const s = window.__PHASER_GAME__.scene.getScene(key);
        return (0, eval)(`(${source})`)(s, arg);
      }, { key, source: fn.toString(), arg });
      const requireFact = (condition, message) => { if (!condition) throw new Error(message); };
      if (/^P[38]_|^Boss_(Archivist|ProtocolOmega)$/.test(key)) {
        await page.waitForTimeout(2600);
        result.choices = await run(s => {
          const found = [];
          const visit = o => { if (o?.type === 'Container' && o.input?.enabled && o.list?.some(c => c.type === 'Text' && /^[123]$/.test(c.text))) found.push(o); for (const child of o?.list ?? []) visit(child); };
          for (const child of s.children.list) visit(child);
          return found.map(o => ({ alpha: o.alpha, visible: o.visible }));
        });
        requireFact(result.choices.length === 3 && result.choices.every(c => c.visible && c.alpha >= 0.99), 'Three choices are not visible at auto focus');
        await page.keyboard.press('ArrowRight'); await page.waitForTimeout(400); await page.keyboard.press('ArrowLeft');
      } else if (key === 'PrologueScene') {
        await page.waitForFunction(() => {
          const visit = o => o.text?.includes('Begin walking') && o.visible || o.list?.some(visit);
          return window.__PHASER_GAME__.scene.getScene('PrologueScene').children.list.some(visit);
        }, null, { timeout: 20000 });
        await page.screenshot({ path: join(frames, `fixed-${key}-check.png`) });
        await page.keyboard.press('Space'); await page.waitForTimeout(1200);
        const before = await run(s => ({ ...s.player.getPosition() }));
        await page.keyboard.down('ArrowRight'); await page.waitForTimeout(1300); await page.keyboard.up('ArrowRight');
        result.movement = await run(s => ({ position: s.player.getPosition(), storyBeatActive: s.storyBeatActive }));
        requireFact(!result.movement.storyBeatActive && Math.hypot(result.movement.position.x-before.x, result.movement.position.y-before.y) > 2, 'Prologue did not release movement');
      } else if (key === 'P0_1_FollowThePath') {
        await page.waitForFunction(() => window.__PHASER_GAME__.scene.getScene('P0_1_FollowThePath').state === 'turn', null, { timeout: 30000 });
        result.walk = await run(s => new Promise(resolve => {
          const from = { ...s.playerPos }, to = { row: from.row, col: from.col + 1 };
          const samples = []; const collect = () => samples.push({ x: s.playerSprite.x, y: s.playerSprite.y });
          s.events.on('update', collect); const scale = s.playerSprite.scaleX; s.walkPlayerTo(from, to);
          s.time.delayedCall(350, () => { s.events.off('update', collect); s.positionPlayer(from); resolve({ scale, samples }); });
        }));
        const xs = result.walk.samples.map(p => p.x);
        requireFact(Math.abs(result.walk.scale - 1) < 0.01 && new Set(xs.map(x => Math.round(x * 10))).size > 2, 'Walk lacks scale or intermediate frames');
        await page.keyboard.press('ArrowRight');
      } else if (key === 'Boss_Sentinel') {
        await page.waitForTimeout(2000);
        result.idle = await run(s => new Promise(resolve => {
          const cast = s.cast; const objects = Object.values(cast ?? {}).filter(o => o && typeof o.scaleY === 'number');
          const before = objects.map(o => o.scaleY); cast?.speak?.('The sentinel watches.');
          s.time.delayedCall(600, () => resolve({ before, after: objects.map(o => o.scaleY) }));
        }));
        requireFact(result.idle.before.some((v, i) => Math.abs(v-result.idle.after[i]) > 0.0001), 'Sentinel breathing not observed');
      } else if (key === 'Boss_Shuffler' || key === 'Boss_MirrorSerpent') {
        await page.waitForTimeout(4500);
        result.bark = await run((s, k) => { const boss = k === 'Boss_Shuffler' ? s.boss : s.serpent; if (!boss?.bark) return false; boss.bark(); return true; }, key);
        requireFact(result.bark, 'Boss bark unavailable');
      } else if (key === 'P4_1_ScrollStack') {
        await page.waitForTimeout(1300);
        result.pop = await run(s => { const top = s.stack.at(-1); const before = s.popCount; s.tryPop(top); s.tryPop(top); return { before, after: s.popCount }; });
        requireFact(result.pop.after === result.pop.before + 1, 'Duplicate pop counted');
        await page.waitForTimeout(5200);
        result.stackLength = await run(s => s.stack.length);
      } else if (key === 'Boss_Recursion') {
        await page.waitForTimeout(1500);
        for (let i = 0; i < 4; i++) { await run(s => s.p1Pop(s.p1Stack.at(-1))); await page.waitForTimeout(350); }
        await page.waitForTimeout(700);
        for (const i of [0,1,4,3]) { await run((s, i) => s.p2Click(i), i); await page.waitForTimeout(450); }
        await page.waitForTimeout(900);
        result.phase = await run(s => s.phaseLabel.text);
        requireFact(result.phase.includes('PHASE 3'), 'Recursion did not reach phase 3');
      } else if (key === 'P5_1_FerryQueue') {
        await page.waitForTimeout(1500);
        result.scoreY = await run(s => { s.tryServe(s.queue[0]); return { y: s.scoreText.y, expected: s.cameras.main.height - 88 }; });
        requireFact(result.scoreY.y === result.scoreY.expected, 'Ferry score position incorrect');
        await page.waitForTimeout(4400);
      } else if (key === 'Boss_Reconciler') {
        await page.waitForTimeout(1500);
        for (let i = 0; i < 6; i++) {
          const available = await run(s => { if (!s.fifoQueue.length) s.spawnFifoBoat(); return s.fifoQueue.length; });
          requireFact(available > 0, 'Ferry queue failed to spawn');
          await page.waitForTimeout(700); await run(s => s.p1Serve(s.fifoQueue[0])); await page.waitForTimeout(350);
        }
        await page.waitForTimeout(800);
        result.phase = await run(s => s.phaseLabel.text);
        requireFact(result.phase.includes('PHASE 2'), 'Reconciler did not reach phase 2');
      } else if (key === 'P7_3_CycleCourt') {
        await page.waitForTimeout(800);
        await run(s => { const e = s.edges.find(e => e.isBackEdge); e.hitArea.emit('pointerdown'); });
        await page.waitForTimeout(1800);
        result.round = await run(s => ({ round: s.round, y: s.roundLabel.y, text: s.roundLabel.text }));
        requireFact(result.round.round === 1 && result.round.y === 152, 'Round 2 header placement incorrect');
      } else if (key === 'P7_4_ComponentFields') {
        await run(s => { s.floodFill(s.nodes[0]); s.floodFill(s.nodes[1]); s.floodFill(s.nodes[0]); });
        await page.waitForTimeout(900);
        result.firstCount = await run(s => s.componentCount);
        requireFact(result.firstCount === 1, 'Duplicate component counted');
        await page.screenshot({ path: join(frames, `fixed-${key}-check.png`) });
        await run(s => s.floodFill(s.nodes[3])); await page.waitForTimeout(900);
        await run(s => s.floodFill(s.nodes[6])); await page.waitForTimeout(900);
        result.finalCount = await run(s => s.componentCount);
        requireFact(result.finalCount === 3, 'Component count incorrect');
      } else {
        await page.waitForTimeout(1200);
        result.visual = await run(s => ({ phaseY: s.phaseLabel?.y, weightPositions: s.edges?.map(e => ({ weight: e.weight, x: e.weightText?.x, y: e.weightText?.y })) }));
      }
      await page.waitForTimeout(Math.max(700, 8000 - (Date.now() - started)));
      if (key !== 'PrologueScene' && key !== 'P7_4_ComponentFields') await page.screenshot({ path: join(frames, `fixed-${key}-check.png`) });
      if (errors.length) throw new Error(`Page errors: ${errors.join('; ')}`);
      result.status = 'passed';
      console.log(`PASS ${key}`);
    } catch (error) {
      failures++; result.status = 'failed'; result.failure = String(error.stack ?? error);
      console.error(`FAIL ${key}: ${error.message}`);
      try { await page.screenshot({ path: join(frames, `fixed-${key}-check.png`) }); } catch {}
    } finally {
      const video = page.video();
      await context.close();
      if (video) await rename(await video.path(), join(raw, `fixed-${key}.webm`));
      result.durationMs = Date.now() - started;
      await writeFile(join(audit, 'fix-verification.json'), JSON.stringify(facts, null, 2));
    }
  }
} finally { await browser.close(); }
if (failures) process.exitCode = 1;
