import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  IMAGE_ASSETS,
  BOOT_IMAGE_ASSETS,
  BOOT_SPRITE_ASSETS,
  PROLOGUE_SCENE_IMAGE_ASSETS,
  PROLOGUE_SCENE_SPRITE_ASSETS,
  OVERWORLD_PLAYER_SPRITE_ASSETS,
  OVERWORLD_SHARED_CHARACTER_SPRITE_ASSETS,
  ARRAY_PLAINS_CHARACTER_SPRITE_ASSETS,
  ARRAY_PLAINS_TILEMAP_KEYS,
  ARRAY_PLAINS_TILEMAP_SHEET_ASSETS,
  TWIN_RIVERS_TILEMAP_KEYS,
  TWIN_RIVERS_TILEMAP_SHEET_ASSETS,
  TWIN_RIVERS_CHARACTER_SPRITE_ASSETS,
  ARRAY_PLAINS_SCENE_SPRITE_ASSETS,
  TWIN_RIVERS_SCENE_SPRITE_ASSETS,
  ARRAY_PLAINS_SCENE_IMAGE_ASSETS,
  TWIN_RIVERS_SCENE_IMAGE_ASSETS,
  HASH_HIGHLANDS_SCENE_IMAGE_ASSETS,
  AP_LANDMARK_IMAGE_ASSETS,
  AP_LANDMARK_KEYS,
  AP_FENCE_KEYS,
  AP_FENCE_SHEET_ASSETS,
  TR_LANDMARK_IMAGE_ASSETS,
  TR_LANDMARK_KEYS,
  getPuzzlePortraitKeys,
  ARRAY_PLAINS_IMAGE_ASSETS,
  ARRAY_PLAINS_KEYS,
  TWIN_RIVERS_IMAGE_ASSETS,
  TWIN_RIVERS_KEYS,
  VISUAL_REVAMP_IMAGE_ASSETS,
  VISUAL_REVAMP_KEYS,
  PROLOGUE_SHEET_KEYS,
  PROLOGUE_SHEET_SPRITE_ASSETS,
  PROLOGUE_REWORK_IMAGE_ASSETS,
  PROLOGUE_REWORK_KEYS,
  P0_1_PUZZLE_ASSETS,
  P0_1_PUZZLE_KEYS,
  REGION_PROP_SPRITE_ASSETS,
  GRAIN_CHAMBER_KEYS,
  GRAIN_CHAMBER_SHEET_ASSETS,
  PAIRING_GROUNDS_KEYS,
  PAIRING_GROUNDS_SHEET_ASSETS,
  getImageAssetPath,
  getSpriteAssetEntry,
  SPRITE_ASSETS,
  TILEMAP_ASSETS,
} from './assets';

describe('prologue rework asset manifest', () => {
  it('registers every required Route In The Void image key', () => {
    expect(PROLOGUE_REWORK_KEYS).toEqual({
      VOID_BG: 'prologue-rework-void-bg',
      AWAKENING_PLATFORM: 'prologue-rework-awakening-platform',
      ROUTE_BRIDGE: 'prologue-rework-route-bridge',
      CENTRAL_HUB: 'prologue-rework-central-hub',
      RUNE_BRANCH: 'prologue-rework-rune-branch',
      CONSOLE_BRANCH: 'prologue-rework-console-branch',
      GATE_COURTYARD: 'prologue-rework-gate-courtyard',
      SPAWN_SHRINE: 'prologue-rework-spawn-shrine',
      CENTRAL_HUB_SHRINE: 'prologue-rework-central-hub-shrine',
      MOTE: 'prologue-rework-mote',
      PLAYER: 'prologue-rework-player',
      PROFESSOR_NODE: 'prologue-rework-professor-node',
      RUNE_KEEPER: 'prologue-rework-rune-keeper',
      CONSOLE_KEEPER: 'prologue-rework-console-keeper',
      GLITCH: 'prologue-rework-glitch',
      BIT_SPARK: 'prologue-rework-bit-spark',
      WATCHER: 'prologue-rework-watcher',
      BOSS_GATE_LOCKED: 'prologue-rework-boss-gate-locked',
      BOSS_GATE_OPEN: 'prologue-rework-boss-gate-open',
      ARRAY_PORTAL_LOCKED: 'prologue-rework-array-portal-locked',
      ARRAY_PORTAL_ACTIVE: 'prologue-rework-array-portal-active',
      RUNE_TILES: 'prologue-rework-rune-tiles',
      FLOW_CONSOLES: 'prologue-rework-flow-consoles',
      FLOW_CONSOLE_DAMAGED: 'prologue-rework-flow-console-damaged',
      ROUTE_BRIDGE_BROKEN: 'prologue-rework-route-bridge-broken',
      PUZZLE_CHAMBER_FRAME: 'prologue-rework-puzzle-chamber-frame',
      DIALOGUE_BOX: 'prologue-rework-dialogue-box',
      PROMPT: 'prologue-rework-prompt',
    });
  });

  it('loads rework images from assets/prologue_rework', () => {
    expect(PROLOGUE_REWORK_IMAGE_ASSETS).toHaveLength(Object.keys(PROLOGUE_REWORK_KEYS).length);

    for (const asset of PROLOGUE_REWORK_IMAGE_ASSETS) {
      expect(asset.path).toMatch(/^assets\/prologue_rework\//);
      expect(asset.path.endsWith('.png')).toBe(true);
    }
  });

  it('includes the rework images in the global image preload list', () => {
    const loadedKeys = new Set(IMAGE_ASSETS.map((asset) => asset.key));

    for (const key of Object.values(PROLOGUE_REWORK_KEYS)) {
      expect(loadedKeys.has(key), key).toBe(true);
    }
  });
});

describe('prologue spritesheet manifest', () => {
  it('registers the new tilemap and animated sheet keys', () => {
    expect(PROLOGUE_SHEET_KEYS).toEqual({
      ROUTE_TILESET: 'prologue-sheet-route-tileset',
      PLAYER: 'prologue-sheet-player-walk',
      NPCS: 'prologue-sheet-npc-idle',
      COMPANIONS: 'prologue-sheet-companions',
      OBJECTS: 'prologue-sheet-objects',
      UI: 'prologue-sheet-ui',
      GLITCH_ATTACK: 'prologue-sheet-glitch-attack',
    });
  });

  it('loads prologue sheets as spritesheets with fixed frame sizes', () => {
    expect(PROLOGUE_SHEET_SPRITE_ASSETS).toHaveLength(Object.keys(PROLOGUE_SHEET_KEYS).length);

    for (const asset of PROLOGUE_SHEET_SPRITE_ASSETS) {
      expect(asset.path).toMatch(/^assets\/prologue_sheets\//);
      expect(asset.path.endsWith('.png')).toBe(true);
      // Route tileset is native 32px; the player sheet is density-unified
      // 64px frames (2026-07-05); the remaining sheets are legacy 256px.
      const expectedFrameSize =
        asset.key === PROLOGUE_SHEET_KEYS.ROUTE_TILESET
          ? 32
          : asset.key === PROLOGUE_SHEET_KEYS.PLAYER
            ? 64
            : 256;
      expect(asset.frameWidth, asset.key).toBe(expectedFrameSize);
      expect(asset.frameHeight, asset.key).toBe(expectedFrameSize);
    }
  });

  it('uses a native 32px route tileset for batched overworld rendering', () => {
    const routeTileset = PROLOGUE_SHEET_SPRITE_ASSETS.find((asset) => asset.key === PROLOGUE_SHEET_KEYS.ROUTE_TILESET);

    expect(routeTileset).toMatchObject({
      path: 'assets/prologue_sheets/environment/prologue_route_tileset_v3.png',
      frameWidth: 32,
      frameHeight: 32,
    });
  });

  it('uses imagegen-derived field sheets for the playable prologue cast', () => {
    const sheets = new Map(PROLOGUE_SHEET_SPRITE_ASSETS.map((asset) => [asset.key, asset.path]));

    expect(sheets.get(PROLOGUE_SHEET_KEYS.PLAYER)).toBe('assets/prologue_sheets/characters/imagegen_player_walk_smooth_v10.png');
    expect(sheets.get(PROLOGUE_SHEET_KEYS.NPCS)).toBe('assets/prologue_sheets/characters/imagegen_npc_idle.png');
  });

  it('keeps the regenerated player movement sheet on the Phaser frame grid', () => {
    const sheet = PROLOGUE_SHEET_SPRITE_ASSETS.find((asset) => asset.key === PROLOGUE_SHEET_KEYS.PLAYER);
    expect(sheet).toBeDefined();

    const bytes = readFileSync(join(process.cwd(), 'public', sheet!.path));
    expect(bytes.readUInt32BE(16)).toBe(512);
    expect(bytes.readUInt32BE(20)).toBe(256);
    expect(bytes.length).toBeGreaterThan(25);

    // PNG color type 6 means RGBA; the movement sheet needs alpha because the
    // frames are drawn directly over painted overworld backgrounds.
    expect(bytes[25]).toBe(6);
  });

  it('registers imagegen-derived first-three overworld actor sheets with measured frames', () => {
    const shared = new Map(OVERWORLD_SHARED_CHARACTER_SPRITE_ASSETS.map((asset) => [asset.key, asset]));
    expect(shared.get(VISUAL_REVAMP_KEYS.GLITCH)).toMatchObject({
      path: 'assets/visual_revamp/characters/glitch_idle_v2.png',
      frameWidth: 128,
      frameHeight: 128,
    });
    expect(shared.get(VISUAL_REVAMP_KEYS.WATCHER)).toMatchObject({
      path: 'assets/visual_revamp/characters/watcher_idle_v1.png',
      frameWidth: 128,
      frameHeight: 160,
    });
    expect(shared.get(VISUAL_REVAMP_KEYS.BIT_SPARK)).toMatchObject({
      path: 'assets/visual_revamp/characters/bit_spark_idle_v1.png',
      frameWidth: 96,
      frameHeight: 96,
    });

    // Keeper sheets are density-unified 48px frames (2026-07-05): one
    // logical pixel shared with the 32px terrain grid.
    for (const asset of ARRAY_PLAINS_CHARACTER_SPRITE_ASSETS) {
      expect(asset.path).toMatch(/^assets\/visual_revamp\/characters\/.+_idle_v1\.png$/);
      expect(asset.frameWidth).toBe(48);
      expect(asset.frameHeight).toBe(48);
    }
    for (const asset of TWIN_RIVERS_CHARACTER_SPRITE_ASSETS) {
      expect(asset.path).toMatch(/^assets\/visual_revamp\/characters\/.+_idle_v1\.png$/);
      expect(asset.frameWidth).toBe(48);
      expect(asset.frameHeight).toBe(48);
    }
  });

  it('includes prologue sheets in the global spritesheet preload list', () => {
    const loadedKeys = new Set(SPRITE_ASSETS.map((asset) => asset.key));

    for (const key of Object.values(PROLOGUE_SHEET_KEYS)) {
      expect(loadedKeys.has(key), key).toBe(true);
    }
  });
});

describe('prologue tile terrain assets', () => {
  it('does not register an external TMJ background map for the restored terrain route', () => {
    expect(TILEMAP_ASSETS).toEqual([]);
  });
});

describe('P0-1 isometric puzzle asset manifest', () => {
  it('registers the arena, void, and rune tile assets used by the combined P0-1 scene', () => {
    expect(P0_1_PUZZLE_KEYS).toEqual({
      COSMIC_VOID: 'p0-1-cosmic-void',
      STONE_ARENA: 'p0-1-stone-arena',
      RUNE_TILES: 'p0-1-rune-tiles',
    });

    expect(P0_1_PUZZLE_ASSETS).toEqual([
      { key: P0_1_PUZZLE_KEYS.COSMIC_VOID, path: 'assets/visual_revamp/puzzles/p0_1/cosmic_void.png' },
      { key: P0_1_PUZZLE_KEYS.STONE_ARENA, path: 'assets/visual_revamp/puzzles/p0_1/stone_arena.png' },
      {
        key: P0_1_PUZZLE_KEYS.RUNE_TILES,
        path: 'assets/visual_revamp/puzzles/p0_1/rune_tiles.png',
        frameWidth: 512,
        frameHeight: 512,
      },
    ]);
  });

  it('keeps heavy P0-1 art out of BootScene and available for scene-level loading', () => {
    const globalKeys = new Set(IMAGE_ASSETS.map((asset) => asset.key));
    const bootKeys = new Set(BOOT_IMAGE_ASSETS.map((asset) => asset.key));

    for (const key of Object.values(P0_1_PUZZLE_KEYS)) {
      expect(globalKeys.has(key), key).toBe(true);
      expect(bootKeys.has(key), key).toBe(false);
    }
  });
});

describe('array plains asset manifest', () => {
  it('registers the starter field background image', () => {
    expect(ARRAY_PLAINS_KEYS).toEqual({
      FIELD_BACKGROUND: 'array-plains-field-background',
    });

    expect(ARRAY_PLAINS_IMAGE_ASSETS).toEqual([
      {
        key: ARRAY_PLAINS_KEYS.FIELD_BACKGROUND,
        path: 'assets/array_plains/environment/array_plains_field.png',
      },
    ]);
  });

  it('includes Array Plains images in the global preload list', () => {
    const loadedKeys = new Set(IMAGE_ASSETS.map((asset) => asset.key));

    for (const key of Object.values(ARRAY_PLAINS_KEYS)) {
      expect(loadedKeys.has(key), key).toBe(true);
    }
  });
});

describe('visual revamp asset manifest', () => {
  it('uses the generated v2 world-map panorama for the title screen', () => {
    const assetPaths = new Map(VISUAL_REVAMP_IMAGE_ASSETS.map((asset) => [asset.key, asset.path]));

    expect(assetPaths.get(VISUAL_REVAMP_KEYS.TITLE_BG)).toBe('assets/visual_revamp/title/title_first_three_overhaul_v1.png');
  });

  it('renders the first-three overworlds from real terrain tilesheets, not paintings', () => {
    expect(ARRAY_PLAINS_TILEMAP_SHEET_ASSETS).toEqual([
      {
        key: ARRAY_PLAINS_TILEMAP_KEYS.TERRAIN,
        path: 'assets/visual_revamp/regions/ap_terrain_v2.png',
        frameWidth: 32,
        frameHeight: 32,
      },
    ]);
    expect(TWIN_RIVERS_TILEMAP_SHEET_ASSETS).toEqual([
      {
        key: TWIN_RIVERS_TILEMAP_KEYS.TERRAIN,
        path: 'assets/visual_revamp/regions/tr_terrain_v2.png',
        frameWidth: 32,
        frameHeight: 32,
      },
    ]);
    // The retired living-map paintings must be gone from the runtime manifest.
    for (const asset of VISUAL_REVAMP_IMAGE_ASSETS) {
      expect(asset.path).not.toContain('array_plains_living');
      expect(asset.path).not.toContain('twin_rivers_living');
    }
  });

  it('uses grounded imagegen region backgrounds for every beta-gated overworld', () => {
    const assetPaths = new Map(VISUAL_REVAMP_IMAGE_ASSETS.map((asset) => [asset.key, asset.path]));

    expect(assetPaths.get(VISUAL_REVAMP_KEYS.HASH_HIGHLANDS_BG)).toBe('assets/visual_revamp/regions/hash_highlands_grounded_v1.png');
    expect(assetPaths.get(VISUAL_REVAMP_KEYS.STACK_SPIRES_BG)).toBe('assets/visual_revamp/regions/stack_spires_grounded_v1.png');
    expect(assetPaths.get(VISUAL_REVAMP_KEYS.QUEUE_CANALS_BG)).toBe('assets/visual_revamp/regions/queue_canals_grounded_v1.png');
    expect(assetPaths.get(VISUAL_REVAMP_KEYS.TREE_CANOPY_BG)).toBe('assets/visual_revamp/regions/tree_canopy_grounded_v1.png');
    expect(assetPaths.get(VISUAL_REVAMP_KEYS.GRAPH_NEXUS_BG)).toBe('assets/visual_revamp/regions/graph_nexus_grounded_v1.png');
    expect(assetPaths.get(VISUAL_REVAMP_KEYS.CORE_BG)).toBe('assets/visual_revamp/regions/core_grounded_v1.png');
  });

  it('registers the imagegen-derived grounded route material atlas', () => {
    expect(VISUAL_REVAMP_KEYS.ROUTE_MATERIALS).toBe('visual-revamp-route-materials');
    expect(VISUAL_REVAMP_IMAGE_ASSETS).toContainEqual({
      key: VISUAL_REVAMP_KEYS.ROUTE_MATERIALS,
      path: 'assets/visual_revamp/regions/grounded_route_material_reference.png',
    });
  });

  it('uses regenerated imagegen backdrops for the prologue arcade puzzle suite', () => {
    const assetPaths = new Map(VISUAL_REVAMP_IMAGE_ASSETS.map((asset) => [asset.key, asset.path]));

    expect(assetPaths.get(VISUAL_REVAMP_KEYS.PUZZLE_PROLOGUE_ACTION_ARENA_BG)).toBe('assets/visual_revamp/puzzles/action_arena_prologue_v1.png');
    expect(assetPaths.get(VISUAL_REVAMP_KEYS.PUZZLE_RUNE_MEMORY_BG)).toBe('assets/visual_revamp/puzzles/rune_memory_backdrop_v1.png');
    expect(assetPaths.get(VISUAL_REVAMP_KEYS.PUZZLE_FLOW_CONSOLES_BG)).toBe('assets/visual_revamp/puzzles/flow_consoles_backdrop_v4.png');
    expect(assetPaths.get(VISUAL_REVAMP_KEYS.PUZZLE_LITANY_TRIAL_BG)).toBe('assets/visual_revamp/puzzles/litany_trial_backdrop_v2.png');
  });

  it('registers cohesive action arenas for Array Plains and Twin Rivers puzzles', () => {
    const assetPaths = new Map(VISUAL_REVAMP_IMAGE_ASSETS.map((asset) => [asset.key, asset.path]));

    expect(assetPaths.get(VISUAL_REVAMP_KEYS.PUZZLE_ARRAY_ACTION_ARENA_BG)).toBe('assets/visual_revamp/puzzles/action_arena_array_plains_v1.png');
    expect(assetPaths.get(VISUAL_REVAMP_KEYS.PUZZLE_TWIN_ACTION_ARENA_BG)).toBe('assets/visual_revamp/puzzles/action_arena_twin_rivers_v1.png');
  });

  it('uses an imagegen artifact background for the Codex overlay', () => {
    const assetPaths = new Map(VISUAL_REVAMP_IMAGE_ASSETS.map((asset) => [asset.key, asset.path]));

    expect(assetPaths.get(VISUAL_REVAMP_KEYS.CODEX_ARTIFACT_BG)).toBe('assets/visual_revamp/ui/codex_artifact_bg_v1.png');
  });

  it('registers the full-region visual asset set', () => {
    // VISUAL_REVAMP_KEYS is partitioned across two registries: most are
    // single-image assets (VISUAL_REVAMP_IMAGE_ASSETS), and a small set of
    // animated region props live in SPRITE_ASSETS via REGION_PROP_SPRITE_ASSETS.
    // Together they must cover every key exactly once.
    const imageKeys = new Set(VISUAL_REVAMP_IMAGE_ASSETS.map((asset) => asset.key));
    const spriteKeys = new Set(SPRITE_ASSETS.map((asset) => asset.key));
    const visualKeys = new Set(Object.values(VISUAL_REVAMP_KEYS));
    expect(imageKeys.size + [...spriteKeys].filter((k) => visualKeys.has(k as never)).length).toBe(visualKeys.size);

    for (const asset of VISUAL_REVAMP_IMAGE_ASSETS) {
      expect(asset.path).toMatch(/^assets\/visual_revamp\//);
      expect(asset.path.endsWith('.png')).toBe(true);
    }
  });

  it('includes visual revamp images in the global preload list', () => {
    // Visual-revamp keys are loaded as either images or spritesheets â€” both
    // count as "preloaded somewhere", so we union the two registries.
    const loadedKeys = new Set([
      ...IMAGE_ASSETS.map((asset) => asset.key),
      ...SPRITE_ASSETS.map((asset) => asset.key),
    ]);

    for (const key of Object.values(VISUAL_REVAMP_KEYS)) {
      expect(loadedKeys.has(key), key).toBe(true);
    }
  });

  it('keeps the boot preload scoped to menu-critical assets only', () => {
    const bootKeys = new Set(BOOT_IMAGE_ASSETS.map((asset) => asset.key));

    expect(bootKeys.has(VISUAL_REVAMP_KEYS.TITLE_BG)).toBe(true);
    expect(bootKeys.has(VISUAL_REVAMP_KEYS.PROLOGUE_BG)).toBe(false);
    expect(bootKeys.has(VISUAL_REVAMP_KEYS.STACK_SPIRES_BG)).toBe(false);
    expect(bootKeys.has(VISUAL_REVAMP_KEYS.PUZZLE_STACK_SCROLL_STACK_BG)).toBe(false);
    expect(bootKeys.has(VISUAL_REVAMP_KEYS.PUZZLE_CORE_PROTOCOL_OMEGA_BG)).toBe(false);
    expect(BOOT_SPRITE_ASSETS).toEqual([]);
    expect(BOOT_IMAGE_ASSETS.length).toBeLessThan(10);
  });

  it('moves overworld and puzzle art into scene-level preload bundles', () => {
    const prologueImageKeys = new Set(PROLOGUE_SCENE_IMAGE_ASSETS.map((asset) => asset.key));
    const prologueSpriteKeys = new Set(PROLOGUE_SCENE_SPRITE_ASSETS.map((asset) => asset.key));
    const playerSpriteKeys = new Set(OVERWORLD_PLAYER_SPRITE_ASSETS.map((asset) => asset.key));
    const arrayKeys = new Set(ARRAY_PLAINS_SCENE_IMAGE_ASSETS.map((asset) => asset.key));
    const arraySpriteKeys = new Set(ARRAY_PLAINS_SCENE_SPRITE_ASSETS.map((asset) => asset.key));
    const twinKeys = new Set(TWIN_RIVERS_SCENE_IMAGE_ASSETS.map((asset) => asset.key));
    const twinSpriteKeys = new Set(TWIN_RIVERS_SCENE_SPRITE_ASSETS.map((asset) => asset.key));

    expect(prologueImageKeys.has(VISUAL_REVAMP_KEYS.PROLOGUE_BG)).toBe(true);
    expect(prologueImageKeys.has(VISUAL_REVAMP_KEYS.PROP_BOSS_GATE_LOCKED)).toBe(true);
    expect(prologueSpriteKeys.has(PROLOGUE_SHEET_KEYS.ROUTE_TILESET)).toBe(true);
    expect(prologueSpriteKeys.has(PROLOGUE_SHEET_KEYS.PLAYER)).toBe(true);
    expect(prologueSpriteKeys.has(PROLOGUE_SHEET_KEYS.COMPANIONS)).toBe(true);
    expect(prologueSpriteKeys.has(PROLOGUE_SHEET_KEYS.NPCS)).toBe(false);
    expect(prologueSpriteKeys.has(VISUAL_REVAMP_KEYS.BIT_SPARK)).toBe(true);
    expect(prologueSpriteKeys.has(VISUAL_REVAMP_KEYS.WATCHER)).toBe(true);
    expect(playerSpriteKeys).toEqual(new Set([PROLOGUE_SHEET_KEYS.PLAYER]));
    expect(arraySpriteKeys.has(ARRAY_PLAINS_TILEMAP_KEYS.TERRAIN)).toBe(true);
    expect(arrayKeys.has(VISUAL_REVAMP_KEYS.SORTING_FARMER)).toBe(false);
    expect(arraySpriteKeys.has(VISUAL_REVAMP_KEYS.SORTING_FARMER)).toBe(true);
    expect(arraySpriteKeys.has(VISUAL_REVAMP_KEYS.PROP_CHICKEN)).toBe(true);
    expect(arrayKeys.has(VISUAL_REVAMP_KEYS.PUZZLE_SHUFFLER_DOMAIN_BG)).toBe(false);
    expect(twinSpriteKeys.has(TWIN_RIVERS_TILEMAP_KEYS.TERRAIN)).toBe(true);
    expect(twinKeys.has(VISUAL_REVAMP_KEYS.MIRROR_WALKER)).toBe(false);
    expect(twinSpriteKeys.has(VISUAL_REVAMP_KEYS.MIRROR_WALKER)).toBe(true);
    expect(twinSpriteKeys.has(VISUAL_REVAMP_KEYS.PROP_DRAGONFLY)).toBe(true);
    expect(twinKeys.has(VISUAL_REVAMP_KEYS.PUZZLE_MIRROR_SERPENT_BG)).toBe(false);

    const hashKeys = new Set(HASH_HIGHLANDS_SCENE_IMAGE_ASSETS.map((asset) => asset.key));
    expect(prologueImageKeys.has(VISUAL_REVAMP_KEYS.PORTRAIT_PROFESSOR_NODE)).toBe(true);
    expect(prologueImageKeys.has(VISUAL_REVAMP_KEYS.PORTRAIT_RUNE_KEEPER)).toBe(true);
    expect(prologueImageKeys.has(VISUAL_REVAMP_KEYS.PORTRAIT_CONSOLE_KEEPER)).toBe(true);
    expect(prologueImageKeys.has(VISUAL_REVAMP_KEYS.PORTRAIT_WATCHER)).toBe(true);
    expect(prologueImageKeys.has(VISUAL_REVAMP_KEYS.PORTRAIT_GLITCH)).toBe(true);
    expect(arrayKeys.has(VISUAL_REVAMP_KEYS.PORTRAIT_VILLAGE_ELDER)).toBe(true);
    expect(arrayKeys.has(VISUAL_REVAMP_KEYS.PORTRAIT_SORTING_FARMER)).toBe(true);
    expect(arrayKeys.has(VISUAL_REVAMP_KEYS.PORTRAIT_GLITCH)).toBe(true);
    expect(twinKeys.has(VISUAL_REVAMP_KEYS.VILLAGE_ELDER)).toBe(true);
    expect(twinKeys.has(VISUAL_REVAMP_KEYS.PORTRAIT_VILLAGE_ELDER)).toBe(true);
    expect(twinKeys.has(VISUAL_REVAMP_KEYS.PORTRAIT_MIRROR_WALKER)).toBe(true);
    expect(twinKeys.has(VISUAL_REVAMP_KEYS.PORTRAIT_CURRENT_RIDER)).toBe(true);
    expect(hashKeys.has(VISUAL_REVAMP_KEYS.PORTRAIT_GLITCH)).toBe(true);
    expect(getPuzzlePortraitKeys('ap_1')).toContain(VISUAL_REVAMP_KEYS.PORTRAIT_SORTING_FARMER);
    expect(getPuzzlePortraitKeys('tr_1')).toContain(VISUAL_REVAMP_KEYS.PORTRAIT_VILLAGE_ELDER);
    expect(getPuzzlePortraitKeys('boss_mirror_serpent')).toContain(VISUAL_REVAMP_KEYS.PORTRAIT_CURRENT_RIDER);
  });

  it('wires all 29 current repaired art paths (v2 and v3) and packaged dimensions without changing stable keys', () => {
    const manifestEntries = new Map(
      [
        ...AP_LANDMARK_IMAGE_ASSETS,
        ...TR_LANDMARK_IMAGE_ASSETS,
        ...VISUAL_REVAMP_IMAGE_ASSETS,
        ...ARRAY_PLAINS_TILEMAP_SHEET_ASSETS,
        ...TWIN_RIVERS_TILEMAP_SHEET_ASSETS,
        ...AP_FENCE_SHEET_ASSETS,
      ].map((entry) => [entry.key, entry] as const),
    );

    const expectedRepairs: Array<readonly [key: string, path: string, width: number, height: number]> = [
      [AP_LANDMARK_KEYS.TREE_LARGE, 'assets/visual_revamp/props/ap_landmark_tree_large_v2.png', 96, 128],
      [TR_LANDMARK_KEYS.TREE_LARGE, 'assets/visual_revamp/props/tr_landmark_tree_large_v2.png', 96, 128],
      [AP_LANDMARK_KEYS.ARCH, 'assets/visual_revamp/props/ap_landmark_arch_v2.png', 128, 192],
      [AP_LANDMARK_KEYS.BUSH, 'assets/visual_revamp/props/ap_landmark_bush_v2.png', 64, 48],
      [TR_LANDMARK_KEYS.BUSH, 'assets/visual_revamp/props/tr_landmark_bush_v2.png', 64, 48],
      [AP_LANDMARK_KEYS.TREE_SMALL, 'assets/visual_revamp/props/ap_landmark_tree_small_v2.png', 64, 96],
      [TR_LANDMARK_KEYS.TREE_SMALL, 'assets/visual_revamp/props/tr_landmark_tree_small_v2.png', 64, 96],
      [AP_LANDMARK_KEYS.FARMHOUSE, 'assets/visual_revamp/props/ap_landmark_farmhouse_v2.png', 288, 224],
      [AP_LANDMARK_KEYS.BRIDGE_REPAIRED, 'assets/visual_revamp/props/ap_bridge_repaired_v3.png', 256, 128],
      [AP_LANDMARK_KEYS.GROVE_STONE, 'assets/visual_revamp/props/ap_landmark_grovestone_v2.png', 160, 128],
      [VISUAL_REVAMP_KEYS.PORTRAIT_SORTING_FARMER, 'assets/visual_revamp/portraits/sorting_farmer_v2.png', 64, 64],
      [VISUAL_REVAMP_KEYS.PORTRAIT_BASKET_KEEPER, 'assets/visual_revamp/portraits/basket_keeper_v2.png', 64, 64],
      [VISUAL_REVAMP_KEYS.PORTRAIT_CROP_SORTER, 'assets/visual_revamp/portraits/crop_sorter_v2.png', 64, 64],
      [VISUAL_REVAMP_KEYS.PORTRAIT_TILE_WORKER, 'assets/visual_revamp/portraits/tile_worker_v2.png', 64, 64],
      [ARRAY_PLAINS_TILEMAP_KEYS.TERRAIN, 'assets/visual_revamp/regions/ap_terrain_v2.png', 256, 224],
      [TWIN_RIVERS_TILEMAP_KEYS.TERRAIN, 'assets/visual_revamp/regions/tr_terrain_v2.png', 256, 320],
      [AP_LANDMARK_KEYS.BOSSGATE_LOCKED, 'assets/visual_revamp/props/ap_bossgate_locked_v3.png', 224, 224],
      [AP_LANDMARK_KEYS.BRIDGE_BROKEN, 'assets/visual_revamp/props/ap_bridge_broken_v3.png', 256, 128],
      [VISUAL_REVAMP_KEYS.PORTRAIT_MIRROR_WALKER, 'assets/visual_revamp/portraits/mirror_walker_v2.png', 64, 64],
      [VISUAL_REVAMP_KEYS.PORTRAIT_BRIDGE_KEEPER, 'assets/visual_revamp/portraits/bridge_keeper_v2.png', 64, 64],
      [VISUAL_REVAMP_KEYS.PORTRAIT_WINDOW_FISHER, 'assets/visual_revamp/portraits/window_fisher_v2.png', 64, 64],
      [VISUAL_REVAMP_KEYS.PORTRAIT_CURRENT_RIDER, 'assets/visual_revamp/portraits/current_rider_v2.png', 64, 64],
      [VISUAL_REVAMP_KEYS.PORTRAIT_WATCHER, 'assets/visual_revamp/portraits/watcher_v3.png', 64, 64],
      [VISUAL_REVAMP_KEYS.PORTRAIT_VILLAGE_ELDER, 'assets/visual_revamp/portraits/village_elder_v2.png', 64, 64],
      [AP_LANDMARK_KEYS.BOSSGATE_OPEN, 'assets/visual_revamp/props/ap_bossgate_open_v3.png', 224, 224],
      [VISUAL_REVAMP_KEYS.BOSS_MIRROR_SERPENT_FIGURE, 'assets/visual_revamp/bosses/mirror_serpent_v2.png', 232, 120],
      [AP_FENCE_KEYS.KIT, 'assets/visual_revamp/props/ap_fence_kit_v2.png', 192, 32],
      [TR_LANDMARK_KEYS.LANTERN, 'assets/visual_revamp/props/tr_prop_lantern_v2.png', 32, 64],
      [TR_LANDMARK_KEYS.PILLAR, 'assets/visual_revamp/props/tr_prop_pillar_v2.png', 32, 56],
    ];

    expect(expectedRepairs).toHaveLength(29);
    const opaqueTerrain = new Set<string>([
      ARRAY_PLAINS_TILEMAP_KEYS.TERRAIN,
      TWIN_RIVERS_TILEMAP_KEYS.TERRAIN,
    ]);
    for (const [key, expectedPath, width, height] of expectedRepairs) {
      const entry = manifestEntries.get(key);
      expect(entry?.path, key).toBe(expectedPath);

      const bytes = readFileSync(join(process.cwd(), 'public', expectedPath));
      expect(bytes.length, expectedPath).toBeGreaterThan(25);
      expect(bytes.toString('ascii', 1, 4), `${expectedPath} PNG header`).toBe('PNG');
      expect(bytes.readUInt32BE(16), `${expectedPath} width`).toBe(width);
      expect(bytes.readUInt32BE(20), `${expectedPath} height`).toBe(height);
      if (!opaqueTerrain.has(key)) {
        expect(bytes[25], `${expectedPath} RGBA`).toBe(6);
      }
    }

    expect(AP_FENCE_SHEET_ASSETS).toEqual([
      {
        key: AP_FENCE_KEYS.KIT,
        path: 'assets/visual_revamp/props/ap_fence_kit_v2.png',
        frameWidth: 32,
        frameHeight: 32,
      },
    ]);
    expect(manifestEntries.get(VISUAL_REVAMP_KEYS.PORTRAIT_PROFESSOR_NODE)?.path).toBe('assets/visual_revamp/portraits/professor_node_v2.png');
    expect(manifestEntries.get(VISUAL_REVAMP_KEYS.PORTRAIT_RUNE_KEEPER)?.path).toBe('assets/visual_revamp/portraits/rune_keeper_v2.png');
    expect(manifestEntries.get(VISUAL_REVAMP_KEYS.PORTRAIT_CONSOLE_KEEPER)?.path).toBe('assets/visual_revamp/portraits/console_keeper_v2.png');
    expect(manifestEntries.get(VISUAL_REVAMP_KEYS.PROFESSOR_NODE)?.path).toBe('assets/visual_revamp/characters/professor_node_v3.png');
    expect(manifestEntries.get(VISUAL_REVAMP_KEYS.RUNE_KEEPER)?.path).toBe('assets/visual_revamp/characters/rune_keeper_v3.png');
    expect(manifestEntries.get(VISUAL_REVAMP_KEYS.CONSOLE_KEEPER)?.path).toBe('assets/visual_revamp/characters/console_keeper_v4.png');
    expect(manifestEntries.get(VISUAL_REVAMP_KEYS.VILLAGE_ELDER)?.path).toBe('assets/visual_revamp/characters/village_elder_v3.png');
    expect(manifestEntries.get(VISUAL_REVAMP_KEYS.HASH_KEEPER)?.path).toBe('assets/visual_revamp/characters/hash_keeper_v3.png');
    expect(manifestEntries.get(VISUAL_REVAMP_KEYS.PORTRAIT_GLITCH)?.path).toBe('assets/visual_revamp/portraits/glitch_v2.png');
    expect(manifestEntries.get(VISUAL_REVAMP_KEYS.BOSS_SENTINEL_FIGURE)?.path).toBe('assets/visual_revamp/bosses/sentinel.png');
    expect(manifestEntries.get(VISUAL_REVAMP_KEYS.BOSS_SHUFFLER_FIGURE)?.path).toBe('assets/visual_revamp/bosses/shuffler_v2.png');
  });

  it('wires the 7 v2 region prop replacement paths and exact original dimensions', () => {
    const manifestEntries = new Map(
      VISUAL_REVAMP_IMAGE_ASSETS.map((entry) => [entry.key, entry] as const),
    );
    const prologueKeys = new Set(PROLOGUE_SCENE_IMAGE_ASSETS.map((entry) => entry.key));
    const arrayPlainsKeys = new Set(ARRAY_PLAINS_SCENE_IMAGE_ASSETS.map((entry) => entry.key));
    const twinRiversKeys = new Set(TWIN_RIVERS_SCENE_IMAGE_ASSETS.map((entry) => entry.key));

    const expectedProps: Array<
      readonly [key: string, path: string, width: number, height: number, sceneKeys: Set<string>]
    > = [
      [VISUAL_REVAMP_KEYS.PROP_HAY_BALE, 'assets/visual_revamp/props/array_plains/hay_bale_v2.png', 48, 32, arrayPlainsKeys],
      [VISUAL_REVAMP_KEYS.PROP_SCARECROW, 'assets/visual_revamp/props/array_plains/scarecrow_v2.png', 40, 64, arrayPlainsKeys],
      [VISUAL_REVAMP_KEYS.PROP_WATERING_CAN, 'assets/visual_revamp/props/array_plains/watering_can_v2.png', 28, 28, arrayPlainsKeys],
      [VISUAL_REVAMP_KEYS.PROP_SMALL_BOAT, 'assets/visual_revamp/props/twin_rivers/small_boat_v2.png', 56, 32, twinRiversKeys],
      [VISUAL_REVAMP_KEYS.PROP_FLOATING_ORB, 'assets/visual_revamp/props/prologue/floating_orb_v2.png', 32, 32, prologueKeys],
      [VISUAL_REVAMP_KEYS.PROP_RUNE_TOTEM, 'assets/visual_revamp/props/prologue/rune_totem_v2.png', 40, 80, prologueKeys],
      [VISUAL_REVAMP_KEYS.PROP_ENERGY_BEAM, 'assets/visual_revamp/props/prologue/energy_beam_v2.png', 8, 96, prologueKeys],
    ];

    expect(expectedProps).toHaveLength(7);
    for (const [key, expectedPath, width, height, sceneKeys] of expectedProps) {
      expect(manifestEntries.get(key)?.path, key).toBe(expectedPath);
      expect(sceneKeys.has(key), `${key} scene preload`).toBe(true);

      const bytes = readFileSync(join(process.cwd(), 'public', expectedPath));
      expect(bytes.length, expectedPath).toBeGreaterThan(25);
      expect(bytes.toString('ascii', 1, 4), `${expectedPath} PNG header`).toBe('PNG');
      expect(bytes.readUInt32BE(16), `${expectedPath} width`).toBe(width);
      expect(bytes.readUInt32BE(20), `${expectedPath} height`).toBe(height);
    }
  });

  it('wires the 8 v2 Core and Graph Nexus puzzle backdrop replacements at 640x360', () => {
    const manifestEntries = new Map(
      VISUAL_REVAMP_IMAGE_ASSETS.map((entry) => [entry.key, entry] as const),
    );
    const globalImagePaths = new Map(
      IMAGE_ASSETS.map((entry) => [entry.key, entry.path] as const),
    );

    const expectedBackdrops: Array<readonly [key: string, path: string]> = [
      [VISUAL_REVAMP_KEYS.PUZZLE_CORE_ECHO_CHAMBER_BG, 'assets/visual_revamp/puzzles/core_echo_chamber_backdrop_v2.png'],
      [VISUAL_REVAMP_KEYS.PUZZLE_CORE_WEIGHTED_STAIRCASE_BG, 'assets/visual_revamp/puzzles/core_weighted_staircase_backdrop_v2.png'],
      [VISUAL_REVAMP_KEYS.PUZZLE_CORE_HALL_OF_PATTERNS_BG, 'assets/visual_revamp/puzzles/core_hall_of_patterns_backdrop_v2.png'],
      [VISUAL_REVAMP_KEYS.PUZZLE_CORE_PROTOCOL_OMEGA_BG, 'assets/visual_revamp/puzzles/core_protocol_omega_backdrop_v2.png'],
      [VISUAL_REVAMP_KEYS.PUZZLE_GRAPH_BRIDGE_MAP_BG, 'assets/visual_revamp/puzzles/graph_bridge_map_backdrop_v2.png'],
      [VISUAL_REVAMP_KEYS.PUZZLE_GRAPH_COURIER_DILEMMA_BG, 'assets/visual_revamp/puzzles/graph_courier_dilemma_backdrop_v2.png'],
      [VISUAL_REVAMP_KEYS.PUZZLE_GRAPH_CYCLE_BAZAAR_BG, 'assets/visual_revamp/puzzles/graph_cycle_bazaar_backdrop_v2.png'],
      [VISUAL_REVAMP_KEYS.PUZZLE_GRAPH_ISLAND_CENSUS_BG, 'assets/visual_revamp/puzzles/graph_island_census_backdrop_v2.png'],
    ];

    expect(expectedBackdrops).toHaveLength(8);
    for (const [key, expectedPath] of expectedBackdrops) {
      expect(manifestEntries.get(key)?.path, key).toBe(expectedPath);
      expect(globalImagePaths.get(key), `${key} IMAGE_ASSETS`).toBe(expectedPath);

      const bytes = readFileSync(join(process.cwd(), 'public', expectedPath));
      expect(bytes.length, expectedPath).toBeGreaterThan(25);
      expect(bytes.toString('ascii', 1, 4), `${expectedPath} PNG header`).toBe('PNG');
      expect(bytes.readUInt32BE(16), `${expectedPath} width`).toBe(640);
      expect(bytes.readUInt32BE(20), `${expectedPath} height`).toBe(360);
    }

    expect(manifestEntries.get(VISUAL_REVAMP_KEYS.PUZZLE_GRAPH_ECHO_BG)?.path).toBe(
      'assets/visual_revamp/puzzles/graph_echo_backdrop_v1.png',
    );
    expect(manifestEntries.get(VISUAL_REVAMP_KEYS.PUZZLE_CORE_GRAND_ARCHIVE_BG)?.path).toBe(
      'assets/visual_revamp/puzzles/core_grand_archive_backdrop_v2.png',
    );
  });

  it('wires the 4 v2 native sprite sheets with exact paths and 4-frame geometry', () => {
    const manifestEntries = new Map(
      [
        ...REGION_PROP_SPRITE_ASSETS,
        ...GRAIN_CHAMBER_SHEET_ASSETS,
        ...PAIRING_GROUNDS_SHEET_ASSETS,
      ].map((entry) => [entry.key, entry] as const),
    );
    const prologueSpriteEntries = new Map(
      PROLOGUE_SCENE_SPRITE_ASSETS.map((entry) => [entry.key, entry] as const),
    );

    const expectedSheets: Array<
      readonly [
        key: string,
        path: string,
        sheetWidth: number,
        sheetHeight: number,
        frameWidth: number,
        frameHeight: number,
        frameCount: number,
      ]
    > = [
      [
        VISUAL_REVAMP_KEYS.PROP_RUNE_CRYSTAL,
        'assets/visual_revamp/props/prologue/rune_crystal_v2.png',
        192,
        48,
        48,
        48,
        4,
      ],
      [
        GRAIN_CHAMBER_KEYS.CHICKEN_SHEET,
        'assets/visual_revamp/grain_chamber/chicken_v2.png',
        96,
        24,
        24,
        24,
        4,
      ],
      [
        GRAIN_CHAMBER_KEYS.GRAIN_DECALS,
        'assets/visual_revamp/grain_chamber/grain_decals_v2.png',
        64,
        16,
        16,
        16,
        4,
      ],
      [
        PAIRING_GROUNDS_KEYS.CHIP_SHEET,
        'assets/visual_revamp/pairing_grounds/chips_v2.png',
        64,
        16,
        16,
        16,
        4,
      ],
    ];

    expect(expectedSheets).toHaveLength(4);
    expect(prologueSpriteEntries.get(VISUAL_REVAMP_KEYS.PROP_RUNE_CRYSTAL)).toEqual({
      key: VISUAL_REVAMP_KEYS.PROP_RUNE_CRYSTAL,
      path: 'assets/visual_revamp/props/prologue/rune_crystal_v2.png',
      frameWidth: 48,
      frameHeight: 48,
    });

    for (const [key, expectedPath, sheetWidth, sheetHeight, frameWidth, frameHeight, frameCount] of expectedSheets) {
      const expectedEntry = {
        key,
        path: expectedPath,
        frameWidth,
        frameHeight,
      };
      expect(manifestEntries.get(key), key).toEqual(expectedEntry);
      expect(getSpriteAssetEntry(key), `${key} SPRITE_ASSETS`).toEqual(expectedEntry);

      const bytes = readFileSync(join(process.cwd(), 'public', expectedPath));
      expect(bytes.length, expectedPath).toBeGreaterThan(25);
      expect(bytes.toString('ascii', 1, 4), `${expectedPath} PNG header`).toBe('PNG');
      expect(bytes.readUInt32BE(16), `${expectedPath} width`).toBe(sheetWidth);
      expect(bytes.readUInt32BE(20), `${expectedPath} height`).toBe(sheetHeight);
      expect(bytes.readUInt32BE(16) / frameWidth, `${expectedPath} frameCount`).toBe(frameCount);
      expect(bytes.readUInt32BE(20) / frameHeight, `${expectedPath} rows`).toBe(1);
    }
  });

  it('wires the 7 v3 portal replacement paths and exact original dimensions while keeping PORTAL_VOID untouched', () => {
    const manifestEntries = new Map(
      VISUAL_REVAMP_IMAGE_ASSETS.map((entry) => [entry.key, entry] as const),
    );
    const globalImagePaths = new Map(
      IMAGE_ASSETS.map((entry) => [entry.key, entry.path] as const),
    );
    const prologueKeys = new Set(PROLOGUE_SCENE_IMAGE_ASSETS.map((entry) => entry.key));
    const twinRiversKeys = new Set(TWIN_RIVERS_SCENE_IMAGE_ASSETS.map((entry) => entry.key));
    const hashHighlandsKeys = new Set(HASH_HIGHLANDS_SCENE_IMAGE_ASSETS.map((entry) => entry.key));

    const expectedPortals: Array<
      readonly [key: string, path: string, width: number, height: number]
    > = [
      [VISUAL_REVAMP_KEYS.PORTAL_FIELD, 'assets/visual_revamp/objects/portals/field_v3.png', 250, 357],
      [VISUAL_REVAMP_KEYS.PORTAL_MOUNTAIN, 'assets/visual_revamp/objects/portals/mountain_v3.png', 255, 377],
      [VISUAL_REVAMP_KEYS.PORTAL_WATER, 'assets/visual_revamp/objects/portals/water_v3.png', 264, 354],
      [VISUAL_REVAMP_KEYS.PORTAL_CANAL, 'assets/visual_revamp/objects/portals/canal_v3.png', 255, 379],
      [VISUAL_REVAMP_KEYS.PORTAL_FOREST, 'assets/visual_revamp/objects/portals/forest_v3.png', 243, 374],
      [VISUAL_REVAMP_KEYS.PORTAL_GRAPH, 'assets/visual_revamp/objects/portals/graph_v3.png', 256, 365],
      [VISUAL_REVAMP_KEYS.PORTAL_CORE, 'assets/visual_revamp/objects/portals/core_v3.png', 238, 356],
    ];

    expect(expectedPortals).toHaveLength(7);
    for (const [key, expectedPath, width, height] of expectedPortals) {
      expect(manifestEntries.get(key)?.path, key).toBe(expectedPath);
      expect(globalImagePaths.get(key), `${key} IMAGE_ASSETS`).toBe(expectedPath);

      const bytes = readFileSync(join(process.cwd(), 'public', expectedPath));
      expect(bytes.length, expectedPath).toBeGreaterThan(25);
      expect(bytes.toString('ascii', 1, 4), `${expectedPath} PNG header`).toBe('PNG');
      expect(bytes.readUInt32BE(16), `${expectedPath} width`).toBe(width);
      expect(bytes.readUInt32BE(20), `${expectedPath} height`).toBe(height);
    }

    expect(prologueKeys.has(VISUAL_REVAMP_KEYS.PORTAL_FIELD)).toBe(true);
    expect(twinRiversKeys.has(VISUAL_REVAMP_KEYS.PORTAL_MOUNTAIN)).toBe(true);
    expect(twinRiversKeys.has(VISUAL_REVAMP_KEYS.PORTAL_WATER)).toBe(true);
    expect(hashHighlandsKeys.has(VISUAL_REVAMP_KEYS.PORTAL_WATER)).toBe(true);
    expect(hashHighlandsKeys.has(VISUAL_REVAMP_KEYS.PORTAL_MOUNTAIN)).toBe(true);
    expect(manifestEntries.get(VISUAL_REVAMP_KEYS.PORTAL_VOID)?.path).toBe(
      'assets/visual_revamp/objects/portals/void.png',
    );
  });

  it('wires the 4 v3 overworld prop and 4 v2 puzzle backdrop replacements with exact dimensions while retaining keys', () => {
    const manifestEntries = new Map(
      VISUAL_REVAMP_IMAGE_ASSETS.map((entry) => [entry.key, entry] as const),
    );
    const globalImagePaths = new Map(
      IMAGE_ASSETS.map((entry) => [entry.key, entry.path] as const),
    );
    const hashHighlandsKeys = new Set(
      HASH_HIGHLANDS_SCENE_IMAGE_ASSETS.map((entry) => entry.key),
    );

    const expectedReplacements: Array<
      readonly [key: string, expectedKeyId: string, path: string, width: number, height: number]
    > = [
      [VISUAL_REVAMP_KEYS.PROP_ARRAY_MARKER, 'visual-revamp-prop-array-marker', 'assets/visual_revamp/objects/props/array_marker_v3.png', 216, 346],
      [VISUAL_REVAMP_KEYS.PROP_PUZZLE_SHRINE, 'visual-revamp-prop-puzzle-shrine', 'assets/visual_revamp/objects/props/puzzle_shrine_v3.png', 265, 377],
      [VISUAL_REVAMP_KEYS.PROP_SAVE_OBELISK, 'visual-revamp-prop-save-obelisk', 'assets/visual_revamp/objects/props/save_obelisk_v3.png', 194, 391],
      [VISUAL_REVAMP_KEYS.PROP_CORE_TERMINAL, 'visual-revamp-prop-core-terminal', 'assets/visual_revamp/objects/props/core_terminal_v3.png', 177, 304],
      [VISUAL_REVAMP_KEYS.PUZZLE_CORE_GRAND_ARCHIVE_BG, 'visual-revamp-puzzle-core-grand-archive-bg', 'assets/visual_revamp/puzzles/core_grand_archive_backdrop_v2.png', 640, 360],
      [VISUAL_REVAMP_KEYS.PUZZLE_HASH_FREQUENCY_FORGE_BG, 'visual-revamp-puzzle-hash-frequency-forge-bg', 'assets/visual_revamp/puzzles/hash_frequency_forge_backdrop_v2.png', 640, 360],
      [VISUAL_REVAMP_KEYS.PUZZLE_HASH_NAMEPLATE_GATES_BG, 'visual-revamp-puzzle-hash-nameplate-gates-bg', 'assets/visual_revamp/puzzles/hash_nameplate_gates_backdrop_v2.png', 640, 360],
      [VISUAL_REVAMP_KEYS.PUZZLE_QUEUE_PRIORITY_DOCK_BG, 'visual-revamp-puzzle-queue-priority-dock-bg', 'assets/visual_revamp/puzzles/queue_priority_dock_backdrop_v2.png', 640, 360],
    ];

    expect(expectedReplacements).toHaveLength(8);
    for (const [key, expectedKeyId, expectedPath, width, height] of expectedReplacements) {
      expect(key).toBe(expectedKeyId);
      expect(manifestEntries.get(key)?.path, key).toBe(expectedPath);
      expect(globalImagePaths.get(key), `${key} IMAGE_ASSETS`).toBe(expectedPath);
      expect(getImageAssetPath(key), `${key} getImageAssetPath`).toBe(expectedPath);

      const bytes = readFileSync(join(process.cwd(), 'public', expectedPath));
      expect(bytes.length, expectedPath).toBeGreaterThan(25);
      expect(bytes.toString('ascii', 1, 4), `${expectedPath} PNG header`).toBe('PNG');
      expect(bytes.readUInt32BE(16), `${expectedPath} width`).toBe(width);
      expect(bytes.readUInt32BE(20), `${expectedPath} height`).toBe(height);
    }

    expect(hashHighlandsKeys.has(VISUAL_REVAMP_KEYS.PROP_ARRAY_MARKER)).toBe(true);
    expect(hashHighlandsKeys.has(VISUAL_REVAMP_KEYS.PROP_PUZZLE_SHRINE)).toBe(true);
  });
});

describe('twin rivers asset manifest', () => {
  it('registers the generated river background image', () => {
    expect(TWIN_RIVERS_KEYS).toEqual({
      FIELD_BACKGROUND: 'twin-rivers-field-background',
    });

    expect(TWIN_RIVERS_IMAGE_ASSETS).toEqual([
      {
        key: TWIN_RIVERS_KEYS.FIELD_BACKGROUND,
        path: 'assets/twin_rivers/environment/twin_rivers_field.png',
      },
    ]);
  });

  it('includes Twin Rivers images in the global preload list', () => {
    const loadedKeys = new Set(IMAGE_ASSETS.map((asset) => asset.key));

    for (const key of Object.values(TWIN_RIVERS_KEYS)) {
      expect(loadedKeys.has(key), key).toBe(true);
    }
  });
});
