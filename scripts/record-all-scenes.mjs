/**
 * All-scenes animation recorder (companion to record-animation-audit.mjs).
 * Records one short clip per remaining scene with a uniform input probe:
 * settle -> hover/step -> act -> observe. Dev server must already be up.
 *
 * Run:  node scripts/record-all-scenes.mjs
 * WebM clips land in tests/animation-audit/clips-raw/ as all-<SceneKey>.webm
 */
import { chromium } from "playwright";
import { existsSync } from "fs";
import { mkdir, rename } from "fs/promises";
import { join } from "path";

const BASE = "http://localhost:3000";
const RAW_DIR = join("tests", "animation-audit", "clips-raw");
const BROWSER_CANDIDATES = [
  process.env.PW_CHROME,
  join(process.env.LOCALAPPDATA ?? "", "ms-playwright", "chromium-1243", "chrome-win64", "chrome.exe"),
  join(process.env.LOCALAPPDATA ?? "", "ms-playwright", "chromium_headless_shell-1243", "chrome-headless-shell-win64", "chrome-headless-shell.exe"),
].filter(Boolean);
const executablePath = BROWSER_CANDIDATES.find((p) => existsSync(p));

// [sceneKey, returnScene] — returnScene is null for overworld/meta scenes.
const SCENES = [
  ["PrologueScene", null], ["ArrayPlainsScene", null], ["TwinRiversScene", null],
  ["HashHighlandsScene", null], ["StackSpiresScene", null], ["QueueCanalsScene", null],
  ["TreeCanopyScene", null], ["GraphNexusScene", null], ["CoreScene", null],
  ["DebugSelectScene", null], ["PrologueTrialScene", null],
  ["CodexScene", null], ["EndGameScene", null], ["ConceptBridgeScene", null],
  ["P0_2_FlowConsoles", "PrologueScene"],
  ["P1_2_BasketIndexing", "ArrayPlainsScene"], ["P1_3_HashHopper", "ArrayPlainsScene"],
  ["P1_4_TwoSum", "ArrayPlainsScene"], ["Boss_Shuffler", "ArrayPlainsScene"],
  ["P2_2_PointerBridge", "TwinRiversScene"], ["P2_3_FixedWindowDock", "TwinRiversScene"],
  ["P2_4_CurrentRider", "TwinRiversScene"], ["Boss_MirrorSerpent", "TwinRiversScene"],
  ["P3_2_FrequencyForge", "HashHighlandsScene"], ["P3_3_AnagramGardens", "HashHighlandsScene"],
  ["P3_4_CacheCavern", "HashHighlandsScene"], ["Boss_Archivist", "HashHighlandsScene"],
  ["P4_1_ScrollStack", "StackSpiresScene"], ["P4_2_MirrorStaircase", "StackSpiresScene"],
  ["P4_3_MazeOfForks", "StackSpiresScene"], ["P4_4_TowerOfMemory", "StackSpiresScene"],
  ["Boss_Recursion", "StackSpiresScene"],
  ["P5_1_FerryQueue", "QueueCanalsScene"], ["P5_2_BfsLocks", "QueueCanalsScene"],
  ["P5_3_PriorityHarbor", "QueueCanalsScene"], ["P5_4_SchedulerOffice", "QueueCanalsScene"],
  ["Boss_Reconciler", "QueueCanalsScene"],
  ["P6_1_RootWalk", "TreeCanopyScene"], ["P6_2_BstGrove", "TreeCanopyScene"],
  ["P6_3_DfsBranches", "TreeCanopyScene"], ["P6_4_BalanceCanopy", "TreeCanopyScene"],
  ["Boss_Pattern", "TreeCanopyScene"],
  ["P7_1_NodeLinks", "GraphNexusScene"], ["P7_2_ShortestPath", "GraphNexusScene"],
  ["P7_3_CycleCourt", "GraphNexusScene"], ["P7_4_ComponentFields", "GraphNexusScene"],
  ["Boss_Echo", "GraphNexusScene"],
  ["P8_1_EchoChamber", "CoreScene"], ["P8_2_WeightedStaircase", "CoreScene"],
  ["P8_3_GrandArchive", "CoreScene"], ["P8_4_HallOfPatterns", "CoreScene"],
  ["Boss_ProtocolOmega", "CoreScene"],
];

async function waitForScene(page, key, timeout = 30_000) {
  await page.waitForFunction((k) => !!window.__PHASER_GAME__?.scene.isActive(k), key, { timeout });
}

const ONLY = process.env.ONLY?.split(",").map((s) => s.trim());
const scenesToRun = ONLY ? SCENES.filter(([k]) => ONLY.includes(k)) : SCENES;
await mkdir(RAW_DIR, { recursive: true });
const browser = await chromium.launch({
  ...(executablePath ? { executablePath } : {}),
  args: ["--disable-webgl", "--disable-frame-rate-limit", "--disable-gpu-vsync", "--run-all-compositor-stages-before-draw"],
});
console.log(`Recording ${scenesToRun.length} scene(s)`);

for (const [key, returnScene] of scenesToRun) {
  const name = `all-${key}`;
  const started = Date.now();
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
    recordVideo: { dir: RAW_DIR, size: { width: 1280, height: 720 } },
  });
  const page = await context.newPage();
  page.on("pageerror", (err) => console.log(`  [pageerror ${key}] ${err.message}`));
  try {
    await page.goto(BASE, { waitUntil: "load" });
    await page.waitForFunction(() => !!window.__PHASER_GAME__, undefined, { timeout: 30_000 });
    await waitForScene(page, "MenuScene");
    await page.bringToFront();
    if (key !== "MenuScene") {
      await page.evaluate(
        ({ k, d }) => window.__PHASER_GAME__?.scene.start(k, d),
        { k: key, d: returnScene ? { returnScene } : {} },
      );
      await waitForScene(page, key, 20_000);
    }
    await page.waitForTimeout(2800); // settle + reveal window
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(900);
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(900);
    await page.keyboard.press("Space");
    await page.waitForTimeout(2200);
    await page.keyboard.press("2");
    await page.waitForTimeout(1800);
    console.log(`CLIP_OK ${name} ${Date.now() - started}ms`);
  } catch (err) {
    console.log(`CLIP_FAIL ${name}: ${err.message.split("\n")[0]}`);
  }
  const video = page.video();
  await context.close();
  if (video) {
    const dest = join(RAW_DIR, `${name}.webm`);
    await rename(await video.path(), dest);
    console.log(`CLIP_FILE ${dest}`);
  }
}

await browser.close();
console.log("ALL_SCENES_DONE");
