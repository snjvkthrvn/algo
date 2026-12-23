#!/usr/bin/env python3
"""Package high-resolution AI art repairs into runtime pixel-art PNG exports.

Reads a repair manifest (default: ``.tmp/art-repair-manifest.json``), copies
each original high-res source verbatim into its repository ``raw`` path,
exports exact native-resolution RGBA PNGs to ``target`` using Pillow NEAREST
resampling with full alpha preservation (never flattening alpha=0 pixels,
quantizing palettes, drawing, or reconstructing backgrounds), records exact
prompt/reference metadata in ``art_sources/visual_revamp/asset_repairs/prompts.json``,
and writes a verification report JSON.
"""

from __future__ import annotations

import argparse
import io
import json
import sys
from pathlib import Path
from typing import Any

from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_MANIFEST = REPO_ROOT / ".tmp" / "art-repair-manifest.json"
DEFAULT_REPORT = REPO_ROOT / ".tmp" / "art-repair-report.json"
PROMPTS_RECORD_PATH = (
    REPO_ROOT / "art_sources" / "visual_revamp" / "asset_repairs" / "prompts.json"
)

NEAREST_RESAMPLE = (
    Image.Resampling.NEAREST if hasattr(Image, "Resampling") else Image.NEAREST
)

# Bounded runtime export limits (screen viewport is 1280x720; raw AI outputs are >= 1024x1024).
MIN_PADDED_DIM = 3
MIN_ATLAS_DIM = 1
MAX_EXPORT_WIDTH = 1280
MAX_EXPORT_HEIGHT = 1280
MAX_EXPORT_PIXELS = 1280 * 720
MAX_ATLAS_WIDTH = 2048
MAX_ATLAS_HEIGHT = 2048
MAX_ATLAS_PIXELS = 2048 * 1024
SPRITE_PADDING_PX = 1
ATLAS_TILE_SIZE = 32
FRAME_GRID_ALPHA_THRESHOLD = 64
FRAME_GRID_BBOX_EXPAND_PX = 2
FRAME_GRID_KEYS = (
    "source_columns",
    "source_rows",
    "target_columns",
    "target_rows",
    "frame_count",
)
ALPHA_THRESHOLD_LUT = [
    255 if alpha >= FRAME_GRID_ALPHA_THRESHOLD else 0 for alpha in range(256)
]


class ArtRepairError(ValueError):
    """Raised when manifest validation, path containment, or image export fails."""


def normalize_rel(path: Path, repo_root: Path) -> str:
    """Return a clean POSIX path relative to repo_root."""
    return path.resolve().relative_to(repo_root.resolve()).as_posix()


def resolve_repo_path(raw_path: Any, repo_root: Path, label: str) -> Path:
    """Resolve raw_path relative to repo_root and verify it stays inside repo_root."""
    if not isinstance(raw_path, str) or not raw_path.strip():
        raise ArtRepairError(f"{label} must be a non-empty path string")
    candidate = Path(raw_path.strip())
    if not candidate.is_absolute():
        candidate = repo_root / candidate
    resolved = candidate.resolve()
    root_resolved = repo_root.resolve()
    if not resolved.is_relative_to(root_resolved):
        raise ArtRepairError(
            f"{label} escapes repository root: {raw_path!r} -> {resolved}"
        )
    if resolved == root_resolved:
        raise ArtRepairError(f"{label} cannot point to the repository root itself")
    return resolved


def resolve_cli_path(raw_path: str, base_dir: Path) -> Path:
    """Resolve an explicit CLI path against base_dir without constraining read-only tests."""
    p = Path(raw_path)
    return p.resolve() if p.is_absolute() else (base_dir / p).resolve()


def infer_kind(entry: dict[str, Any], target_rel: str) -> str:
    """Determine packaging mode: 'atlas', 'portrait', or 'sprite'."""
    explicit_kind = entry.get("kind")
    if explicit_kind is not None:
        if not isinstance(explicit_kind, str) or not explicit_kind.strip():
            raise ArtRepairError(f"Asset {entry.get('id')!r}: invalid 'kind' field")
        normalized = explicit_kind.strip().lower()
        if normalized not in {"atlas", "portrait", "sprite"}:
            raise ArtRepairError(
                f"Asset {entry.get('id')!r}: unsupported kind {explicit_kind!r}"
            )
        return normalized

    asset_id = str(entry.get("id", "")).lower()
    if "/portraits/" in target_rel.lower() or asset_id.startswith("portrait"):
        return "portrait"
    return "sprite"


def validate_dims(dims: Any, kind: str, asset_id: str) -> tuple[int, int]:
    """Validate target [width, height] and fail loud on forbidden sizes."""
    if not isinstance(dims, list) or len(dims) != 2:
        raise ArtRepairError(
            f"Asset {asset_id!r}: 'dims' must be a 2-element [width, height] list"
        )
    w, h = dims
    if (
        isinstance(w, bool)
        or isinstance(h, bool)
        or not isinstance(w, int)
        or not isinstance(h, int)
    ):
        raise ArtRepairError(
            f"Asset {asset_id!r}: 'dims' must contain integers, got {dims!r}"
        )

    if kind == "atlas":
        if (
            w < MIN_ATLAS_DIM
            or h < MIN_ATLAS_DIM
            or w > MAX_ATLAS_WIDTH
            or h > MAX_ATLAS_HEIGHT
            or (w * h) > MAX_ATLAS_PIXELS
        ):
            raise ArtRepairError(
                f"Asset {asset_id!r}: forbidden atlas dims {dims!r} "
                f"(allowed 1..{MAX_ATLAS_WIDTH}x1..{MAX_ATLAS_HEIGHT}, <= {MAX_ATLAS_PIXELS} px)"
            )
    else:
        if (
            w < MIN_PADDED_DIM
            or h < MIN_PADDED_DIM
            or w > MAX_EXPORT_WIDTH
            or h > MAX_EXPORT_HEIGHT
            or (w * h) > MAX_EXPORT_PIXELS
        ):
            raise ArtRepairError(
                f"Asset {asset_id!r}: forbidden {kind} dims {dims!r} "
                f"(allowed {MIN_PADDED_DIM}..{MAX_EXPORT_WIDTH}x"
                f"{MIN_PADDED_DIM}..{MAX_EXPORT_HEIGHT}, <= {MAX_EXPORT_PIXELS} px)"
            )
    return w, h


def copy_source_to_raw(source_path: Path, raw_path: Path) -> int:
    """Copy source image bytes verbatim to raw_path without modifying or deleting files."""
    if source_path.resolve() == raw_path.resolve():
        return raw_path.stat().st_size

    source_bytes = source_path.read_bytes()
    raw_path.parent.mkdir(parents=True, exist_ok=True)
    if raw_path.exists():
        if raw_path.is_dir():
            raise ArtRepairError(f"Raw path points to a directory: {raw_path}")
        if raw_path.read_bytes() == source_bytes:
            return len(source_bytes)
    raw_path.write_bytes(source_bytes)
    return len(source_bytes)


def apply_crop_box(
    img: Image.Image,
    crop_box: list[int] | None = None,
) -> Image.Image:
    """Validate and apply an explicit [x0, y0, x1, y1] crop without trimming cells."""
    if crop_box is None:
        return img
    if (
        not isinstance(crop_box, list)
        or len(crop_box) != 4
        or not all(isinstance(v, int) and not isinstance(v, bool) for v in crop_box)
    ):
        raise ArtRepairError(f"Invalid crop box {crop_box!r}")
    x0, y0, x1, y1 = crop_box
    if x0 < 0 or y0 < 0 or x1 <= x0 or y1 <= y0 or x1 > img.width or y1 > img.height:
        raise ArtRepairError(f"Out-of-bounds crop box {crop_box!r} for {img.size}")
    return img.crop((x0, y0, x1, y1))


def normalize_tile_crops(
    tile_crops: Any,
    target_w: int,
    target_h: int,
    asset_id: str = "<atlas>",
) -> list[dict[str, Any]] | None:
    """Validate optional row-major 32px atlas tile_crops entries and return normalized copies."""
    if tile_crops is None:
        return None
    if not isinstance(tile_crops, list):
        raise ArtRepairError(f"Asset {asset_id!r}: 'tile_crops' must be a list")
    if len(tile_crops) == 0:
        return []

    if (
        target_w < ATLAS_TILE_SIZE
        or target_h < ATLAS_TILE_SIZE
        or target_w % ATLAS_TILE_SIZE != 0
        or target_h % ATLAS_TILE_SIZE != 0
    ):
        raise ArtRepairError(
            f"Asset {asset_id!r}: atlas dims {[target_w, target_h]} must be multiples of "
            f"{ATLAS_TILE_SIZE}px for 'tile_crops'"
        )

    cols = target_w // ATLAS_TILE_SIZE
    rows = target_h // ATLAS_TILE_SIZE
    total_frames = cols * rows

    normalized: list[dict[str, Any]] = []
    for idx, item in enumerate(tile_crops):
        if not isinstance(item, dict):
            raise ArtRepairError(
                f"Asset {asset_id!r}: tile_crops[{idx}] must be an object"
            )
        frame = item.get("frame")
        if isinstance(frame, bool) or not isinstance(frame, int):
            raise ArtRepairError(
                f"Asset {asset_id!r}: tile_crops[{idx}].frame must be an integer, got {frame!r}"
            )
        if frame < 0 or frame >= total_frames:
            raise ArtRepairError(
                f"Asset {asset_id!r}: tile_crops[{idx}].frame {frame} out of range "
                f"[0, {total_frames}) for {cols}x{rows} atlas"
            )
        crop = item.get("crop")
        if crop is None:
            crop = item.get("crop_box")
        if crop is None:
            raise ArtRepairError(
                f"Asset {asset_id!r}: tile_crops[{idx}] missing 'crop'"
            )
        normalized.append(
            {
                "frame": frame,
                "crop": list(crop) if isinstance(crop, list) else crop,
            }
        )
    return normalized


def apply_tile_crops(
    atlas: Image.Image,
    source_img: Image.Image,
    tile_crops: list[dict[str, Any]] | None,
) -> Image.Image:
    """Patch specified row-major 32x32 atlas frames from source_img without touching other cells."""
    normalized = normalize_tile_crops(tile_crops, atlas.width, atlas.height)
    if not normalized:
        return atlas

    cols = atlas.width // ATLAS_TILE_SIZE
    patched = atlas.copy()
    for item in normalized:
        frame = item["frame"]
        tile_src = apply_crop_box(source_img, item["crop"])
        tile_cell = tile_src.resize(
            (ATLAS_TILE_SIZE, ATLAS_TILE_SIZE), NEAREST_RESAMPLE
        )
        dest_x = (frame % cols) * ATLAS_TILE_SIZE
        dest_y = (frame // cols) * ATLAS_TILE_SIZE
        # Paste without a mask so the replacement tile's RGBA values overwrite the cell verbatim.
        patched.paste(tile_cell, (dest_x, dest_y))
    return patched


def normalize_frame_grid(
    frame_grid: Any,
    target_w: int,
    target_h: int,
    asset_id: str = "<atlas>",
) -> dict[str, int] | None:
    """Validate optional frame_grid repackaging settings and return normalized copy."""
    if frame_grid is None:
        return None
    if not isinstance(frame_grid, dict):
        raise ArtRepairError(f"Asset {asset_id!r}: 'frame_grid' must be an object")

    parsed: dict[str, int] = {}
    for key in FRAME_GRID_KEYS:
        if key not in frame_grid:
            raise ArtRepairError(f"Asset {asset_id!r}: frame_grid missing '{key}'")
        value = frame_grid[key]
        if isinstance(value, bool) or not isinstance(value, int) or value <= 0:
            raise ArtRepairError(
                f"Asset {asset_id!r}: frame_grid.{key} must be a positive integer, got {value!r}"
            )
        parsed[key] = value

    source_columns = parsed["source_columns"]
    source_rows = parsed["source_rows"]
    target_columns = parsed["target_columns"]
    target_rows = parsed["target_rows"]
    frame_count = parsed["frame_count"]

    source_capacity = source_columns * source_rows
    if frame_count > source_capacity:
        raise ArtRepairError(
            f"Asset {asset_id!r}: frame_grid.frame_count ({frame_count}) exceeds "
            f"source grid capacity ({source_columns}x{source_rows}={source_capacity})"
        )
    target_capacity = target_columns * target_rows
    if frame_count > target_capacity:
        raise ArtRepairError(
            f"Asset {asset_id!r}: frame_grid.frame_count ({frame_count}) exceeds "
            f"target grid capacity ({target_columns}x{target_rows}={target_capacity})"
        )

    if target_w % target_columns != 0 or target_h % target_rows != 0:
        raise ArtRepairError(
            f"Asset {asset_id!r}: atlas dims {[target_w, target_h]} must be divisible "
            f"by target grid {target_columns}x{target_rows}"
        )

    target_cell_w = target_w // target_columns
    target_cell_h = target_h // target_rows
    if target_cell_w < MIN_PADDED_DIM or target_cell_h < MIN_PADDED_DIM:
        raise ArtRepairError(
            f"Asset {asset_id!r}: target cell dims {[target_cell_w, target_cell_h]} "
            f"must be at least {MIN_PADDED_DIM}x{MIN_PADDED_DIM} px"
        )

    return parsed


def compute_padded_fit_layout(
    src_w: int,
    src_h: int,
    cell_w: int,
    cell_h: int,
    padding: int = SPRITE_PADDING_PX,
) -> tuple[int, int, int, int]:
    """Compute aspect-preserving fit dims and baseline-aligned cell placement."""
    avail_w = cell_w - 2 * padding
    avail_h = cell_h - 2 * padding
    scale = min(avail_w / src_w, avail_h / src_h)
    fit_w = max(1, min(avail_w, int(round(src_w * scale))))
    fit_h = max(1, min(avail_h, int(round(src_h * scale))))
    paste_x = (cell_w - fit_w) // 2
    paste_y = cell_h - padding - fit_h
    return fit_w, fit_h, paste_x, paste_y


def slice_and_normalize_frame_grid_cells(
    working: Image.Image,
    source_columns: int,
    source_rows: int,
    frame_count: int,
    asset_id: str = "<atlas>",
) -> list[Image.Image]:
    """Extract row-major source cells via integer boundary floor and pad to common dims."""
    src_w, src_h = working.size
    if src_w < source_columns or src_h < source_rows:
        raise ArtRepairError(
            f"Asset {asset_id!r}: source dims {[src_w, src_h]} too small for "
            f"source grid {source_columns}x{source_rows}"
        )

    raw_cells: list[Image.Image] = []
    for frame_idx in range(frame_count):
        src_row = frame_idx // source_columns
        src_col = frame_idx % source_columns
        x0 = (src_col * src_w) // source_columns
        x1 = ((src_col + 1) * src_w) // source_columns
        y0 = (src_row * src_h) // source_rows
        y1 = ((src_row + 1) * src_h) // source_rows
        raw_cells.append(working.crop((x0, y0, x1, y1)))

    common_w = max(cell.width for cell in raw_cells)
    common_h = max(cell.height for cell in raw_cells)
    normalized_cells: list[Image.Image] = []
    for cell in raw_cells:
        if cell.size == (common_w, common_h):
            normalized_cells.append(cell)
        else:
            # Pad narrower/shorter cells from floor-divided edges without resampling RGBA.
            padded = Image.new("RGBA", (common_w, common_h), (0, 0, 0, 0))
            padded.paste(cell, (0, 0))
            normalized_cells.append(padded)
    return normalized_cells


def compute_frame_grid_common_crop(
    cells: list[Image.Image],
    asset_id: str = "<atlas>",
) -> tuple[tuple[int, int, int, int], tuple[int, int, int, int]]:
    """Compute single union alpha>=64 bbox across selected cells and safely expand by 2px."""
    if not cells:
        raise ArtRepairError(f"Asset {asset_id!r}: frame_grid selected zero cells")

    cell_bboxes: list[tuple[int, int, int, int]] = []
    for frame_idx, cell in enumerate(cells):
        alpha_mask = cell.getchannel("A").point(ALPHA_THRESHOLD_LUT)
        cell_bbox = alpha_mask.getbbox()
        if cell_bbox is None:
            raise ArtRepairError(
                f"Asset {asset_id!r}: frame_grid frame {frame_idx} has no pixels "
                f"with alpha >= {FRAME_GRID_ALPHA_THRESHOLD}"
            )
        cell_bboxes.append(cell_bbox)

    ux0 = min(bbox[0] for bbox in cell_bboxes)
    uy0 = min(bbox[1] for bbox in cell_bboxes)
    ux1 = max(bbox[2] for bbox in cell_bboxes)
    uy1 = max(bbox[3] for bbox in cell_bboxes)
    union_bbox = (ux0, uy0, ux1, uy1)

    common_w, common_h = cells[0].size
    common_crop = (
        max(0, ux0 - FRAME_GRID_BBOX_EXPAND_PX),
        max(0, uy0 - FRAME_GRID_BBOX_EXPAND_PX),
        min(common_w, ux1 + FRAME_GRID_BBOX_EXPAND_PX),
        min(common_h, uy1 + FRAME_GRID_BBOX_EXPAND_PX),
    )
    return union_bbox, common_crop


def export_frame_grid_atlas(
    working: Image.Image,
    target_w: int,
    target_h: int,
    frame_grid: Any,
    asset_id: str = "<atlas>",
) -> tuple[Image.Image, list[int], list[int]]:
    """Repackage row-major source frames into row-major target grid with shared crop/scale."""
    normalized_grid = normalize_frame_grid(
        frame_grid, target_w, target_h, asset_id=asset_id
    )
    if normalized_grid is None:
        raise ArtRepairError(f"Asset {asset_id!r}: 'frame_grid' is required")

    rgba_working = working if working.mode == "RGBA" else working.convert("RGBA")
    cells = slice_and_normalize_frame_grid_cells(
        rgba_working,
        normalized_grid["source_columns"],
        normalized_grid["source_rows"],
        normalized_grid["frame_count"],
        asset_id=asset_id,
    )
    union_bbox, common_crop = compute_frame_grid_common_crop(cells, asset_id=asset_id)

    target_cols = normalized_grid["target_columns"]
    target_rows = normalized_grid["target_rows"]
    target_cell_w = target_w // target_cols
    target_cell_h = target_h // target_rows
    crop_w = common_crop[2] - common_crop[0]
    crop_h = common_crop[3] - common_crop[1]

    fit_w, fit_h, local_paste_x, local_paste_y = compute_padded_fit_layout(
        crop_w, crop_h, target_cell_w, target_cell_h
    )

    atlas_canvas = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    for frame_idx, cell in enumerate(cells):
        cropped = cell.crop(common_crop)
        fitted = cropped.resize((fit_w, fit_h), NEAREST_RESAMPLE)
        if fitted.getchannel("A").getbbox() is None:
            raise ArtRepairError(
                f"Asset {asset_id!r}: frame_grid frame {frame_idx} is completely transparent after fitting"
            )
        dst_row = frame_idx // target_cols
        dst_col = frame_idx % target_cols
        dest_x = dst_col * target_cell_w + local_paste_x
        dest_y = dst_row * target_cell_h + local_paste_y
        # Paste without a mask so fitted RGBA pixels overwrite the cell verbatim.
        atlas_canvas.paste(fitted, (dest_x, dest_y))

    return atlas_canvas, list(union_bbox), [crop_w, crop_h]


def export_atlas(
    img: Image.Image,
    target_w: int,
    target_h: int,
    crop_box: list[int] | None = None,
    tile_crops: list[dict[str, Any]] | None = None,
    frame_grid: dict[str, int] | None = None,
    asset_id: str = "<atlas>",
) -> tuple[Image.Image, list[int], list[int]]:
    """Optionally crop, pack frame_grid or NEAREST-scale atlas, then patch any tile_crops."""
    if frame_grid is not None and tile_crops is not None:
        raise ArtRepairError(
            f"Asset {asset_id!r}: 'frame_grid' and 'tile_crops' are mutually exclusive"
        )
    working = apply_crop_box(img, crop_box)
    if frame_grid is not None:
        return export_frame_grid_atlas(
            working, target_w, target_h, frame_grid, asset_id=asset_id
        )
    alpha_bbox = working.getchannel("A").getbbox()
    if alpha_bbox is None:
        raise ArtRepairError("Atlas source has no non-transparent pixels")
    exported = working.resize((target_w, target_h), NEAREST_RESAMPLE)
    exported = apply_tile_crops(exported, img, tile_crops)
    return exported, list(alpha_bbox), list(working.size)


def export_padded_sprite(
    img: Image.Image,
    target_w: int,
    target_h: int,
    kind: str,
    crop_box: list[int] | None = None,
) -> tuple[Image.Image, list[int], list[int]]:
    """Alpha-trim, aspect-preserve fit (NEAREST) onto transparent canvas with 1px pad."""
    working = apply_crop_box(img, crop_box)

    alpha_bbox = working.getchannel("A").getbbox()
    if alpha_bbox is None:
        raise ArtRepairError("Source image has no non-transparent pixels (alpha > 0)")

    trimmed = working.crop(alpha_bbox)
    tw, th = trimmed.size

    # Portraits target a tight head-and-shoulders 64x64 logical frame: if a generated
    # sprite delivered a tall full-body figure (>1.35x taller than wide), focus on
    # the upper head-and-shoulders crop before final trim and padded fit.
    if kind == "portrait" and th > int(tw * 1.35):
        head_h = max(1, min(th, int(round(tw * 1.15))))
        upper = trimmed.crop((0, 0, tw, head_h))
        upper_bbox = upper.getchannel("A").getbbox()
        if upper_bbox is not None:
            trimmed = upper.crop(upper_bbox)
            tw, th = trimmed.size
            alpha_bbox = (
                alpha_bbox[0] + upper_bbox[0],
                alpha_bbox[1] + upper_bbox[1],
                alpha_bbox[0] + upper_bbox[2],
                alpha_bbox[1] + upper_bbox[3],
            )

    fit_w, fit_h, paste_x, paste_y = compute_padded_fit_layout(tw, th, target_w, target_h)

    scaled = trimmed.resize((fit_w, fit_h), NEAREST_RESAMPLE)
    canvas = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    canvas.paste(scaled, (paste_x, paste_y))

    return canvas, list(alpha_bbox), [tw, th]


def encode_png_bytes(img: Image.Image, target_w: int, target_h: int, asset_id: str) -> tuple[bytes, int]:
    """Validate final RGBA canvas and serialize to PNG bytes in memory."""
    if img.mode != "RGBA":
        raise ArtRepairError(f"Asset {asset_id!r}: expected RGBA export, got {img.mode}")
    if img.size != (target_w, target_h):
        raise ArtRepairError(
            f"Asset {asset_id!r}: export dims {img.size} != expected {(target_w, target_h)}"
        )

    alpha_hist = img.getchannel("A").histogram()
    total_pixels = target_w * target_h
    nontransparent_pixels = total_pixels - alpha_hist[0]
    if nontransparent_pixels <= 0:
        raise ArtRepairError(
            f"Asset {asset_id!r}: exported image is completely transparent"
        )

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue(), nontransparent_pixels


def write_png_if_changed(target_path: Path, png_bytes: bytes) -> None:
    """Write target PNG safely without deleting existing files unnecessarily."""
    target_path.parent.mkdir(parents=True, exist_ok=True)
    if target_path.exists():
        if target_path.is_dir():
            raise ArtRepairError(f"Target path points to a directory: {target_path}")
        if target_path.read_bytes() == png_bytes:
            return
    target_path.write_bytes(png_bytes)


def upsert_prompts_record(
    prompts_path: Path,
    new_records: list[dict[str, Any]],
) -> None:
    """Merge prompt/ref metadata by asset id into tracked JSON without losing prior entries."""
    existing_by_id: dict[str, dict[str, Any]] = {}
    ordered_ids: list[str] = []

    if prompts_path.exists():
        loaded = json.loads(prompts_path.read_text(encoding="utf-8"))
        for item in loaded.get("assets", []):
            item_id = item.get("id")
            if isinstance(item_id, str) and item_id:
                if item_id not in existing_by_id:
                    ordered_ids.append(item_id)
                existing_by_id[item_id] = item

    for record in new_records:
        rec_id = record["id"]
        if rec_id not in existing_by_id:
            ordered_ids.append(rec_id)
        existing_by_id[rec_id] = record

    payload = {
        "version": 1,
        "assets": [existing_by_id[item_id] for item_id in ordered_ids],
    }
    serialized = json.dumps(payload, indent=2, ensure_ascii=False) + "\n"
    prompts_path.parent.mkdir(parents=True, exist_ok=True)
    if prompts_path.exists() and prompts_path.read_text(encoding="utf-8") == serialized:
        return
    prompts_path.write_text(serialized, encoding="utf-8")


def process_manifest(manifest_path: Path, report_path: Path, repo_root: Path) -> dict[str, Any]:
    """Validate and process all entries in manifest_path and write report_path."""
    if not manifest_path.is_file():
        raise ArtRepairError(f"Manifest file not found: {manifest_path}")

    manifest_data = json.loads(manifest_path.read_text(encoding="utf-8"))
    assets = manifest_data.get("assets")
    if not isinstance(assets, list) or len(assets) == 0:
        raise ArtRepairError("Manifest must contain a non-empty 'assets' array")

    public_dir = (repo_root / "public").resolve()
    seen_ids: set[str] = set()
    seen_raws: set[Path] = set()
    seen_targets: set[Path] = set()

    prompts_records: list[dict[str, Any]] = []
    report_assets: list[dict[str, Any]] = []

    for index, entry in enumerate(assets):
        if not isinstance(entry, dict):
            raise ArtRepairError(f"Manifest entry #{index} must be an object")

        asset_id = entry.get("id")
        if not isinstance(asset_id, str) or not asset_id.strip():
            raise ArtRepairError(f"Manifest entry #{index} missing valid 'id'")
        asset_id = asset_id.strip()
        if asset_id in seen_ids:
            raise ArtRepairError(f"Duplicate asset id in manifest: {asset_id!r}")
        seen_ids.add(asset_id)

        source_raw = entry.get("source")
        if not isinstance(source_raw, str) or not source_raw.strip():
            raise ArtRepairError(f"Asset {asset_id!r}: missing 'source' path")
        source_path = Path(source_raw.strip()).expanduser().resolve()
        if not source_path.is_file():
            raise ArtRepairError(
                f"Asset {asset_id!r}: missing source file: {source_path}"
            )

        raw_path = resolve_repo_path(entry.get("raw"), repo_root, f"{asset_id}.raw")
        target_path = resolve_repo_path(
            entry.get("target"), repo_root, f"{asset_id}.target"
        )

        if raw_path.suffix.lower() != ".png":
            raise ArtRepairError(f"Asset {asset_id!r}: raw path must be .png: {raw_path}")
        if target_path.suffix.lower() != ".png":
            raise ArtRepairError(
                f"Asset {asset_id!r}: target path must be .png: {target_path}"
            )
        if raw_path.is_relative_to(public_dir):
            raise ArtRepairError(
                f"Asset {asset_id!r}: raw source must stay outside public/: {raw_path}"
            )
        if raw_path == target_path or source_path == target_path:
            raise ArtRepairError(
                f"Asset {asset_id!r}: target path cannot match source or raw path"
            )
        if raw_path in seen_raws:
            raise ArtRepairError(f"Duplicate raw path in manifest: {raw_path}")
        if target_path in seen_targets:
            raise ArtRepairError(f"Duplicate target path in manifest: {target_path}")
        seen_raws.add(raw_path)
        seen_targets.add(target_path)

        raw_rel = normalize_rel(raw_path, repo_root)
        target_rel = normalize_rel(target_path, repo_root)
        kind = infer_kind(entry, target_rel)
        target_w, target_h = validate_dims(entry.get("dims"), kind, asset_id)

        prompt = entry.get("prompt")
        if not isinstance(prompt, str) or not prompt.strip():
            raise ArtRepairError(f"Asset {asset_id!r}: missing non-empty 'prompt'")
        refs = entry.get("refs")
        if not isinstance(refs, list) or not all(isinstance(r, str) for r in refs):
            raise ArtRepairError(f"Asset {asset_id!r}: 'refs' must be a list of strings")
        mode = entry.get("mode", "built-in image_gen")
        if not isinstance(mode, str) or not mode.strip():
            raise ArtRepairError(f"Asset {asset_id!r}: invalid 'mode' value")

        with Image.open(source_path) as opened:
            source_dims = [opened.width, opened.height]
            rgba_img = opened.convert("RGBA")

        crop_box = entry.get("crop")
        if crop_box is None:
            crop_box = entry.get("crop_box")

        raw_tile_crops = entry.get("tile_crops")
        raw_frame_grid = entry.get("frame_grid")
        if raw_tile_crops is not None and kind != "atlas":
            raise ArtRepairError(
                f"Asset {asset_id!r}: 'tile_crops' is only supported for 'atlas' assets"
            )
        if raw_frame_grid is not None and kind != "atlas":
            raise ArtRepairError(
                f"Asset {asset_id!r}: 'frame_grid' is only supported for 'atlas' assets"
            )
        if raw_frame_grid is not None and raw_tile_crops is not None:
            raise ArtRepairError(
                f"Asset {asset_id!r}: 'frame_grid' and 'tile_crops' are mutually exclusive"
            )
        normalized_tile_crops = (
            normalize_tile_crops(raw_tile_crops, target_w, target_h, asset_id=asset_id)
            if kind == "atlas"
            else None
        )
        normalized_frame_grid = (
            normalize_frame_grid(raw_frame_grid, target_w, target_h, asset_id=asset_id)
            if kind == "atlas"
            else None
        )

        if kind == "atlas":
            exported_img, alpha_bbox, trimmed_dims = export_atlas(
                rgba_img,
                target_w,
                target_h,
                crop_box=crop_box,
                tile_crops=normalized_tile_crops,
                frame_grid=normalized_frame_grid,
                asset_id=asset_id,
            )
        else:
            exported_img, alpha_bbox, trimmed_dims = export_padded_sprite(
                rgba_img,
                target_w,
                target_h,
                kind=kind,
                crop_box=crop_box,
            )

        png_bytes, nontransparent_pixels = encode_png_bytes(
            exported_img, target_w, target_h, asset_id
        )
        raw_bytes = copy_source_to_raw(source_path, raw_path)
        write_png_if_changed(target_path, png_bytes)

        total_pixels = target_w * target_h
        runtime_asset_path = (
            target_rel[len("public/") :]
            if target_rel.startswith("public/")
            else target_rel
        )

        prompt_record: dict[str, Any] = {
            "id": asset_id,
            "kind": kind,
            "mode": mode,
            "raw": raw_rel,
            "target": target_rel,
            "dims": [target_w, target_h],
            "prompt": prompt,
            "refs": list(refs),
        }
        if crop_box is not None:
            prompt_record["crop"] = list(crop_box)
        if normalized_tile_crops:
            prompt_record["tile_crops"] = normalized_tile_crops
        if normalized_frame_grid is not None:
            prompt_record["frame_grid"] = dict(normalized_frame_grid)
        prompts_records.append(prompt_record)
        report_asset: dict[str, Any] = {
            "id": asset_id,
            "kind": kind,
            "source": str(source_path),
            "source_dims": source_dims,
            "raw": raw_rel,
            "raw_bytes": raw_bytes,
            "target": target_rel,
            "runtime_asset_path": runtime_asset_path,
            "dims": [target_w, target_h],
            "export_dims": [exported_img.width, exported_img.height],
            "bytes": len(png_bytes),
            "alpha_bbox": alpha_bbox,
            "trimmed_dims": trimmed_dims,
            "nontransparent_pixels": nontransparent_pixels,
            "total_pixels": total_pixels,
            "nontransparent_ratio": round(nontransparent_pixels / total_pixels, 4),
        }
        if normalized_frame_grid is not None:
            report_asset["frame_grid"] = dict(normalized_frame_grid)
        report_assets.append(report_asset)

    prompts_resolved = PROMPTS_RECORD_PATH.resolve()
    if not prompts_resolved.is_relative_to(repo_root.resolve()):
        raise ArtRepairError(f"prompts record escapes repo root: {prompts_resolved}")
    upsert_prompts_record(prompts_resolved, prompts_records)

    report_payload = {
        "version": 1,
        "manifest": str(manifest_path),
        "prompts_record": normalize_rel(prompts_resolved, repo_root),
        "asset_count": len(report_assets),
        "assets": report_assets,
    }
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(
        json.dumps(report_payload, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    return report_payload


def build_parser() -> argparse.ArgumentParser:
    """Create CLI argument parser."""
    parser = argparse.ArgumentParser(
        description="Package generated art repair PNGs into native-resolution Phaser exports."
    )
    parser.add_argument(
        "--manifest",
        default=str(DEFAULT_MANIFEST),
        help="Path to art repair manifest JSON (default: .tmp/art-repair-manifest.json)",
    )
    parser.add_argument(
        "--report",
        default=str(DEFAULT_REPORT),
        help="Path to write JSON packaging report (default: .tmp/art-repair-report.json)",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    """CLI entry point."""
    args = build_parser().parse_args(argv)
    cwd = Path.cwd()
    manifest_path = resolve_cli_path(args.manifest, cwd)
    report_path = resolve_cli_path(args.report, cwd)

    try:
        report = process_manifest(manifest_path, report_path, REPO_ROOT)
    except (ArtRepairError, json.JSONDecodeError, OSError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1

    print(
        f"Packaged {report['asset_count']} asset(s); prompts -> {report['prompts_record']}; "
        f"report -> {report_path}"
    )
    for item in report["assets"]:
        w, h = item["export_dims"]
        ratio_pct = item["nontransparent_ratio"] * 100.0
        print(
            f"  - {item['id']} [{item['kind']}]: {w}x{h} px, {item['bytes']} B, "
            f"nontransparent={item['nontransparent_pixels']}/{item['total_pixels']} "
            f"({ratio_pct:.1f}%) -> {item['target']}"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
