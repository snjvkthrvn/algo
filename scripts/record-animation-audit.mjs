/**
 * Animation audit recorder.
 *
 * Captures short Playwright video clips of animation-critical scenes so the
 * motion (not just stills) can be reviewed: scene transitions, choice-button
 * reveal timing, walk cycles, boss idle barks, and juice pulses.
 *
 * Run with the dev server already up:  node scripts/record-animation-audit.mjs
 * WebM clips land in tests/animation-audit/clips-raw/ (convert to MP4 after).
 */
import { chromium } from "playwright";
import { existsSync } from "fs";
import { mkdir, rename } from "fs/promises";
import { join } from "path";

// node_modules Playwright expects a browser revision that is not downloaded;
// fall back to the full Chromium build already in the Playwright cache.
const BROWSER_CANDIDATES = [
  process.env.PW_CHROME,
  join(
    process.env.LOCALAPPDATA ?? "",
    "ms-playwright",
    "chromium-1243",
    "chrome-win64",
    "chrome.exe",
  ),
  join(
    process.env.LOCALAPPDATA ?? "",
    "ms-playwright",
    "chromium_headless_shell-1243",
    "chrome-headless-shell-win64",
    "chrome-headless-shell.exe",
  ),
].filter(Boolean);
const executablePath = BROWSER_CANDIDATES.find((p) => existsSync(p));

const BASE = "http://localhost:3000";
const RAW_DIR = join("tests", "animation-audit", "clips-raw");

async function waitForScene(page, key, timeout = 30_000) {
  await page.waitForFunction(
    (k) => !!window.__PHASER_GAME__?.scene.isActive(k),
    key,
    { timeout },
  );
}

async function jumpTo(page, key, data = {}) {
  await page.evaluate(
    ({ k, d }) => window.__PHASER_GAME__?.scene.start(k, d),
    { k: key, d: data },
  );
  await waitForScene(page, key);
}

async function bootToMenu(page) {
  await page.goto(BASE, { waitUntil: "load" });
  await page.waitForFunction(() => !!window.__PHASER_GAME__, undefined, {
    timeout: 30_000,
  });
  await waitForScene(page, "MenuScene");
  await page.bringToFront();
}

async function holdKey(page, key, ms) {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
}

const CLIPS = [
  {
    name: "01-menu-to-prologue",
    async act(page) {
      await page.waitForTimeout(1800); // menu idle / title shimmer
      await page.keyboard.press("Enter"); // NEW GAME -> swirl transition
      await waitForScene(page, "PrologueScene");
      await page.waitForTimeout(1800); // settle + region card
      await holdKey(page, "ArrowRight", 1600);
      await holdKey(page, "ArrowDown", 1300);
      await holdKey(page, "ArrowLeft", 1100);
      await page.waitForTimeout(1200);
    },
  },
  {
    name: "02-p01-follow-path",
    async act(page) {
      await jumpTo(page, "P0_1_FollowThePath");
      // Wait (best effort) for the player-turn state, then steer the pulse.
      await page
        .waitForFunction(
          () => {
            const s = window.__PHASER_GAME__?.scene.getScene(
              "P0_1_FollowThePath",
            );
            return s?.state === "turn" || s?.puzzleState === "PLAYER_TURN";
          },
          undefined,
          { timeout: 25_000 },
        )
        .catch(() => console.log("  (player-turn state not observed; idling)"));
      await page.waitForTimeout(1200);
      for (const key of ["ArrowRight", "ArrowRight", "ArrowUp", "ArrowLeft"]) {
        await page.keyboard.press(key);
        await page.waitForTimeout(1100);
      }
      await page.waitForTimeout(2500); // idle glow / pedestal pulse
    },
  },
  {
    name: "03-hh1-choice-reveal",
    async act(page) {
      // No settle wait: the reveal race lives in the first ~500 ms.
      await jumpTo(page, "P3_1_NameplateGates", {
        returnScene: "HashHighlandsScene",
      });
      await page.waitForTimeout(4200); // reveal window (Button 1 bug is here)
      await page.keyboard.press("ArrowDown");
      await page.waitForTimeout(900);
      await page.keyboard.press("ArrowDown");
      await page.waitForTimeout(900);
      await page.keyboard.press("ArrowUp");
      await page.waitForTimeout(900);
      await page.keyboard.press("1");
      await page.waitForTimeout(2200);
    },
  },
  {
    name: "04-boss-sentinel",
    async act(page) {
      await jumpTo(page, "Boss_Sentinel", { returnScene: "PrologueScene" });
      await page.waitForTimeout(6500); // bark bubble + timer bar idle
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(1200);
      await page.keyboard.press("Space");
      await page.waitForTimeout(3000);
    },
  },
  {
    name: "05-tr1-mirror-walk",
    async act(page) {
      await jumpTo(page, "P2_1_MirrorWalk", {
        returnScene: "TwinRiversScene",
      });
      await page.waitForTimeout(2200);
      await holdKey(page, "ArrowRight", 2600); // crossing (water vs dock?)
      await holdKey(page, "ArrowLeft", 2600);
      await page.waitForTimeout(1600);
    },
  },
  {
    name: "06-ap1-bubble-sort",
    async act(page) {
      await jumpTo(page, "P1_1_BubbleSort", {
        returnScene: "ArrayPlainsScene",
      });
      await page.waitForTimeout(2600); // hens ambient loop
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(900);
      await page.keyboard.press("Space"); // swap attempt -> juice pulse
      await page.waitForTimeout(2000);
      await page.keyboard.press("ArrowLeft");
      await page.waitForTimeout(900);
      await page.keyboard.press("Space");
      await page.waitForTimeout(2600);
    },
  },
];

await mkdir(RAW_DIR, { recursive: true });
const browser = await chromium.launch({
  ...(executablePath ? { executablePath } : {}),
  args: [
    "--disable-webgl",
    "--disable-frame-rate-limit",
    "--disable-gpu-vsync",
    "--run-all-compositor-stages-before-draw",
  ],
});

const ONLY = process.env.ONLY?.split(",").map((s) => s.trim());
const clipsToRun = ONLY ? CLIPS.filter((c) => ONLY.includes(c.name)) : CLIPS;
console.log(`Recording ${clipsToRun.length} clip(s)`);
for (const clip of clipsToRun) {
  const started = Date.now();
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
    recordVideo: { dir: RAW_DIR, size: { width: 1280, height: 720 } },
  });
  const page = await context.newPage();
  page.on("pageerror", (err) => console.log(`  [pageerror] ${err.message}`));
  try {
    await bootToMenu(page);
    await clip.act(page);
    console.log(`CLIP_OK ${clip.name} ${Date.now() - started}ms`);
  } catch (err) {
    console.log(`CLIP_FAIL ${clip.name}: ${err.message}`);
  }
  const video = page.video();
  await context.close(); // flushes the WebM to disk
  if (video) {
    const src = await video.path();
    const dest = join(RAW_DIR, `${clip.name}.webm`);
    await rename(src, dest);
    console.log(`CLIP_FILE ${dest}`);
  }
}

await browser.close();
console.log("ALL_CLIPS_DONE");
