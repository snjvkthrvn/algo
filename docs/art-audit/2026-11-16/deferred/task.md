Resume ONLY the prepared asset-wiring batch for Algorithmia in D:/algo. The user explicitly chose to wait for the agy quota reset and requires Gemini4Hydrogen xhigh for implementation. Do not switch models or launch other agents.

Read AGENTS.md and docs/VISION.md, then docs/art-audit/2026-11-16/deferred/staged-batch.json and the current asset manifests. Use native filesystem read/search/edit tools (grep_search/find_by_name allowed). NO shell or command tools. Parent orchestration handles checks after you finish.

The staged JSON lists exactly14 PNG replacements, their original registered paths, exact asset keys, final native dimensions and sheet geometry. All final PNGs already exist. Their source files and exact prompts are in art_sources/visual_revamp/fullgame_repair_2026_11_16/manifest.json. Open EACH of the14 final PNGs individually with native read_file; judge for its role at native size. Full-color Stardew Valley is the sole visual anchor, no GameBoy/4color or global palette cap. Particle glints and flat crack decals are intentionally simple effects; alpha-zero RGB does not render as a halo.

Preserve all existing dirty work,47 already wired repairs, approved v3 Watcher/AP gates/bridges, all604 original PNGs, and all unused files. No raster generation/editing, pruning, gameplay rewrites, layout/position/scale changes, commits or publishing.

For each staged record:
- Check the CURRENT path for its exact key in its declaring asset bundle. Some kit entries are NOT in IMAGE_ASSETS; use their defining bundle arrays, without adding duplicate global loads.
- If already using the target path, skip it.
- If still using the listed original path, replace only that path with the prepared target path.
- If it now uses a different replacement, preserve that newer work and report a conflict.
- Preserve native frame sizes/count/order. Two Tree backgrounds intentionally normalize to640x360; their existing display fitter already fills the canvas. Other canvases match originals.
- Check any consuming cold-entry preload that hardcodes an old path; resolve through the existing manifest patterns if needed.
- Update existing relevant manifest/geometry test expectations. Avoid repetitive tests that merely mirror path assignments.
- If a concrete visual/geometry defect makes an export unusable, leave that file staged and report precisely; do not substitute code-drawn art.

Return a concise list of keys changed, any conflicts or unusable exports, and explicitly state that parent verification remains. Do NOT run build/tests yourself. Do not work on the additional ungenerated raster candidates in repair-status.json.
