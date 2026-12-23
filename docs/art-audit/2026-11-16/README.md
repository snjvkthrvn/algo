# Full-game image audit — 2026-11-16

All **604 PNGs in the starting inventory were individually opened** by `agy` using `gemini-4-hydrogen-xhigh` with `--effort xhigh`, across 31 batches. Coverage was checked against successful native image-read records, not just the model's file lists. There are **604 unique results, 604 verified reads, and zero missing or unresolved image reviews**. SHA-256 verification confirms all 604 original files are preserved.

The binding visual standard is **full-color Stardew Valley pixel art**, following `docs/VISION.md` and `AGENTS.md`. There is no Game Boy, four-color, or global palette-count requirement. The audit also consulted fresh screenshots of all nine overworlds, one puzzle and each boss (27 captures), plus available detailed scene screenshots.

| Raw agy verdict | Registered paths | Unregistered paths | Total |
| --- | ---: | ---: | ---: |
| KEEP | 109 | 18 | 127 |
| REPAIR | 48 | 33 | 81 |
| REGEN | 101 | 229 | 330 |
| STUB | 6 | 60 | 66 |
| **Total** | **264** | **340** | **604** |

These are raw model verdicts, not a list of assets to replace automatically. Registration/preloading does not establish live rendering. Unregistered files are preserved. Approved art, invisible alpha-zero RGB, intentional effects, and defects caused by scene layout require separate adjudication before replacement.

- [Per-image CSV](assets.csv): every filename, verdict, priority, scores, concrete observation, proposed repair, dimensions, hash and read verification.
- [Full results](raw-results.json): structured per-image data.
- [Coverage evidence](coverage.json): model, effort, conversation IDs and per-batch coverage checks.
- [Starting inventory](../../../.tmp/fullgame-art-audit/inventory.json): measured source dimensions, alpha extrema and hashes.
- Fresh baseline screenshots: `tests/fullgame-art-audit/before/`.
- Replacement assets and exact prompts are tracked separately in `art_sources/visual_revamp/fullgame_repair_2026_11_16/manifest.json` and `art_sources/visual_revamp/asset_repairs/prompts.json`. New replacements are outside this 604-image snapshot.

## Findings that change repair decisions

The newest v3 Watcher portrait, Array Plains gate pair and overhead bridge pair are retained. Many old four-color placeholders and watermarked source sheets are dormant; their defects do not justify regenerating unused art. Conversely, live small props and keeper bodies need native-size inspection, not only large source previews.

Later-region room backgrounds are not uniformly defective: several have clean pixel art and useful floor space. The clearest backdrop failures are cluttered Core rooms and Graph Nexus scenes with scenery competing with live board objects. Floating shrines, route mismatches, card overlays and title-banner collisions remain scene/layout findings rather than defects in otherwise good raster files.

Two verification corrections matter: alpha-zero colored pixels do not render as a halo; and the replacement Glitch sheet's six boot baselines are aligned despite an initial model critique claiming drift. Model observations are retained verbatim in the raw results so these decisions remain reviewable.

## Repair progress and quota hold

The audit is complete; the asset repair pass remains in progress. Built-in imagegen produced 61 versioned native PNG replacements, with source images and exact prompts saved in the [repair manifest](../../../art_sources/visual_revamp/fullgame_repair_2026_11_16/manifest.json). All original PNGs are preserved.

47 replacements are wired through agy. The production build passes, all 586 unit tests in 102 files pass, and 23 browser captures across all nine regions have no page errors. Captures are in `tests/fullgame-art-audit/after-wired-47/`.

14 prepared replacements remain staged. The user chose to wait for the agy quota reset rather than permit Codex implementation. A hidden local helper is queued for **2026-11-16 at 4:15 p.m. America/New_York (21:15 UTC)**, using only `gemini-4-hydrogen-xhigh` with `--effort xhigh`. It checks current paths for conflicts, submits the [bounded task](deferred/task.md), then runs build and unit checks serially. It retries quota errors at most three times. The machine must remain running; a later quota reset can leave the batch blocked.

- [Current repair inventory](repair-status.json): wired/staged paths and additional raster candidates that still need live-use adjudication and generation.
- [Deferred job status](deferred/status.json): live phase, verification results and any failure.
- [Prepared batch](deferred/staged-batch.json): the exact 14 replacements; this batch does not complete the remaining raster work.

Browser verification of the newly wired batch remains pending after the deferred job. Remove `.tmp/fullgame-art-audit/agy-resume.enabled` before dispatch to cancel the waiting helper.
