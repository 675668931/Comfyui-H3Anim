#!/usr/bin/env python3
"""Combine Mina's 8-direction H3Anim sprite sheets into a complete 360-degree
turntable GIF + WebP.

Starts Forward and turns all the way around:
  1. Forward       (S)
  2. Forward-Right (SE)
  3. Right         (E)
  4. Back-Right    (NE)
  5. Backward      (N)
  6. Back-Left     (NW)
  7. Left          (W)
  8. Forward-Left  (SW)

Requirements:
    pip install Pillow numpy
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image

IMAGE_EXTS = {".png", ".webp", ".jpg", ".jpeg"}

# Ordered 360-degree clockwise sequence starting Forward
ROTATION_SEQUENCE = [
    ("forward",       "Forward (S)",       ["forward", "front", "_s_", "_s."]),
    ("forward_right", "Forward-Right (SE) ", ["forward_right", "front_right", "_se_", "_se."]),
    ("right",         "Right (E)",         ["right", "_e_", "_e."]),
    ("back_right",    "Back-Right (NE)",   ["back_right", "backward_right", "_ne_", "_ne."]),
    ("backward",      "Backward (N)",      ["backward", "back", "_n_", "_n."]),
    ("back_left",     "Back-Left (NW)",    ["back_left", "backward_left", "_nw_", "_nw."]),
    ("left",          "Left (W)",          ["left", "_w_", "_w."]),
    ("forward_left",  "Forward-Left (SW)",  ["forward_left", "front_left", "_sw_", "_sw."]),
]


def clean_stem(stem: str) -> str:
    s = re.sub(r"(_atlas|_sheet)$", "", stem.casefold())
    return s


def classify_direction(filename: str) -> int | None:
    """Classify filename into 0..7. Longer/compound tags are checked first so

    'forward_right' is never misclassified as 'right'.
    """
    s = clean_stem(filename)

    # Priority 1: Check 2-word diagonals first
    if "forward_right" in s or "front_right" in s or "_se" in s:
        return 1
    if "back_right" in s or "backward_right" in s or "_ne" in s:
        return 3
    if "back_left" in s or "backward_left" in s or "_nw" in s:
        return 5
    if "forward_left" in s or "front_left" in s or "_sw" in s:
        return 7

    # Priority 2: Check cardinals
    if "forward" in s or "front" in s or s.endswith("_s"):
        return 0
    if "backward" in s or s.endswith("_back") or s.endswith("_n"):
        return 4
    if "right" in s or s.endswith("_e"):
        return 2
    if "left" in s or s.endswith("_w"):
        return 6

    return None


def find_matching_sheet(json_path: Path, folder: Path) -> Path:
    images = [p for p in folder.iterdir() if p.is_file() and p.suffix.casefold() in IMAGE_EXTS]
    target = clean_stem(json_path.stem)

    # Exact stem match
    for p in images:
        if clean_stem(p.stem) == target:
            return p

    # Partial stem match
    for p in images:
        c = clean_stem(p.stem)
        if target in c or c in target:
            return p

    raise FileNotFoundError(f"Could not find matching sprite sheet for '{json_path.name}'.")


def measure_character_box(frame: Image.Image) -> tuple[int, int, int, int, float]:
    """Calculate tight crop bounding box and torso center X."""
    arr = np.array(frame)
    if arr.shape[-1] < 4:
        return 0, 0, frame.width, frame.height, frame.width / 2.0

    alpha = arr[..., 3]
    ys, xs = np.where(alpha > 80)
    if len(xs) == 0:
        return 0, 0, frame.width, frame.height, frame.width / 2.0

    x0, x1 = int(xs.min()), int(xs.max()) + 1
    y0, y1 = int(ys.min()), int(ys.max()) + 1

    # Filter out single-pixel dust below soles
    row_counts = (alpha[y0:y1, x0:x1] > 80).sum(axis=1)
    solid_rows = np.where(row_counts >= 3)[0]
    if len(solid_rows) > 0:
        y1 = y0 + int(solid_rows[-1]) + 1

    # Torso zone (25% to 65% height) gives stable X center
    h = max(1, y1 - y0)
    ty0 = y0 + int(h * 0.25)
    ty1 = y0 + int(h * 0.65)
    _, txs = np.where(alpha[ty0:ty1, :] > 110)
    torso_cx = float(np.median(txs)) if len(txs) > 0 else (x0 + x1) / 2.0

    return x0, y0, x1, y1, torso_cx


def read_atlas(json_path: Path, image_path: Path, fps_override: float | None):
    data = json.loads(json_path.read_text(encoding="utf-8-sig"))
    if not isinstance(data, dict) or not data.get("frames"):
        return None

    meta = data.get("meta", {})
    fps = float(fps_override if fps_override else meta.get("fps", 12))
    if fps <= 0:
        fps = 12

    sheet = Image.open(image_path).convert("RGBA")
    frames: list[Image.Image] = []

    for item in data["frames"]:
        r = item["rect"]
        x, y, w, h = int(r["x"]), int(r["y"]), int(r["w"]), int(r["h"])
        frames.append(sheet.crop((x, y, x + w, y + h)))

    heights = [measure_character_box(f)[3] - measure_character_box(f)[1] for f in frames]
    median_h = float(np.median(heights)) if heights else 1.0

    return frames, max(1, round(1000 / fps)), median_h


def build_aligned_directions(
    animations: list[tuple[str, list[Image.Image], int, float]],
    global_scale: float,
):
    """Normalizes height across all directions and anchors feet + torso center."""
    ref_h = max(med_h for _, _, _, med_h in animations) * global_scale

    dir_crops = []
    min_left = 0
    max_right = 0
    max_above_feet = 0

    for name, frames, duration, med_h in animations:
        scale = ref_h / max(1.0, med_h)
        crops_for_dir = []
        for frame in frames:
            if abs(scale - 1.0) > 0.01:
                nw = max(1, round(frame.width * scale))
                nh = max(1, round(frame.height * scale))
                frame = frame.resize((nw, nh), Image.Resampling.LANCZOS)

            x0, y0, x1, y1, torso_cx = measure_character_box(frame)
            crop = frame.crop((x0, y0, x1, y1))
            left_span = int(round(torso_cx - x0))
            right_span = crop.width - left_span

            min_left = max(min_left, left_span)
            max_right = max(max_right, right_span)
            max_above_feet = max(max_above_feet, crop.height)
            crops_for_dir.append((crop, left_span))
        dir_crops.append((name, crops_for_dir, duration))

    pad = 12
    canvas_w = min_left + max_right + pad * 2
    canvas_h = max_above_feet + pad * 2
    center_x = min_left + pad
    floor_y = canvas_h - pad

    aligned_dirs = []
    for name, crops_for_dir, duration in dir_crops:
        out_frames = []
        for crop, left_span in crops_for_dir:
            canvas = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
            canvas.alpha_composite(crop, (center_x - left_span, floor_y - crop.height))
            out_frames.append(canvas)
        aligned_dirs.append((name, out_frames, duration))

    return aligned_dirs


def sequence_rotation(
    aligned_dirs: list[tuple[str, list[Image.Image], int]],
    spin_frames: int,
):
    frames_out: list[Image.Image] = []
    durations_out: list[int] = []

    if spin_frames <= 0:
        # Full walk cycle per direction
        for _, dir_frames, dur in aligned_dirs:
            frames_out.extend(dir_frames)
            durations_out.extend([dur] * len(dir_frames))
    else:
        # Quick spin: turn direction every N frames mid-stride
        num_dirs = len(aligned_dirs)
        max_len = max(len(df) for _, df, _ in aligned_dirs)
        block = num_dirs * spin_frames
        total_steps = max(block, max_len * num_dirs)
        total_steps = ((total_steps + block - 1) // block) * block

        for step in range(total_steps):
            dir_idx = (step // spin_frames) % num_dirs
            _, dir_frames, dur = aligned_dirs[dir_idx]
            f_idx = step % len(dir_frames)
            frames_out.append(dir_frames[f_idx])
            durations_out.append(dur)

    return frames_out, durations_out


def save_gif_clean(frames: list[Image.Image], durations: list[int], output_path: Path, loop: int):
    palette_frames = []
    for rgba in frames:
        arr = np.array(rgba)
        alpha = arr[..., 3]
        solid = alpha >= 128
        rgb_arr = arr[..., :3].copy()
        rgb_arr[~solid] = 0

        rgb = Image.fromarray(rgb_arr, mode="RGB")
        pal = rgb.convert("P", palette=Image.Palette.ADAPTIVE, colors=255)
        trans_mask = Image.fromarray(np.where(solid, 0, 255).astype(np.uint8), mode="L")
        pal.paste(255, mask=trans_mask)
        palette_frames.append(pal)

    palette_frames[0].save(
        output_path,
        save_all=True,
        append_images=palette_frames[1:],
        duration=durations,
        loop=loop,
        transparency=255,
        disposal=2,
        optimize=False,
    )


def save_webp_smooth(frames: list[Image.Image], durations: list[int], output_path: Path, loop: int):
    frames[0].save(
        output_path,
        save_all=True,
        append_images=frames[1:],
        duration=durations,
        loop=loop,
        lossless=False,
        quality=92,
    )


def main():
    parser = argparse.ArgumentParser(
        description="Combine 8-direction Mina walking sprite sheets into a smooth 360-degree rotating GIF/WebP."
    )
    parser.add_argument("--input", type=Path, default=Path(__file__).resolve().parent,
                        help="Folder containing sprite sheets and JSON atlas files.")
    parser.add_argument("--output", type=Path, default=None,
                        help="Output GIF filename.")
    parser.add_argument("--fps", type=float, default=None,
                        help="Override frame rate (e.g., 12 or 14).")
    parser.add_argument("--scale", type=float, default=1.0,
                        help="Resize scale multiplier (e.g., 0.5 for half-size).")
    parser.add_argument("--spin-frames", type=int, default=0,
                        help="0 = full walk cycle per direction; N > 0 = switch direction every N frames.")
    parser.add_argument("--loop", type=int, default=0,
                        help="0 = infinite loop.")
    args = parser.parse_args()

    folder = args.input.expanduser().resolve()
    if not folder.is_dir():
        print(f"Error: Directory '{folder}' does not exist.", file=sys.stderr)
        return 1

    # 1. Discover all atlas JSON files (ignore animations manifest)
    atlas_files = [p for p in folder.glob("*_atlas.json") if not p.name.endswith("_animations.json")]
    if not atlas_files:
        print(f"Error: No *_atlas.json files found in '{folder}'.", file=sys.stderr)
        return 1

    # 2. Slot each file into its exact position (0..7)
    slots: list[Path | None] = [None] * 8
    unmatched: list[Path] = []

    for af in atlas_files:
        idx = classify_direction(af.stem)
        if idx is not None and slots[idx] is None:
            slots[idx] = af
        else:
            unmatched.append(af)

    print("\n--- 8-Direction Slot Mapping ---")
    missing = []
    for idx, (canonical, label, _) in enumerate(ROTATION_SEQUENCE):
        af = slots[idx]
        if af:
            print(f"  [{idx + 1}/8] {label:<22} -> {af.name}")
        else:
            print(f"  [{idx + 1}/8] {label:<22} -> [MISSING]")
            missing.append(label)

    if unmatched:
        print(f"Unmatched files: {[p.name for p in unmatched]}")

    if len(missing) > 0:
        print(f"\nWarning: {len(missing)} direction(s) are missing: {', '.join(missing)}")
        print("Continuing with available directions...\n")

    # 3. Load matched animations in exact order 0..7
    loaded_animations = []
    for idx, (canonical, label, _) in enumerate(ROTATION_SEQUENCE):
        af = slots[idx]
        if not af:
            continue
        try:
            sheet_p = find_matching_sheet(af, folder)
            anim = read_atlas(af, sheet_p, args.fps)
            if anim:
                frames, dur, med_h = anim
                loaded_animations.append((canonical, frames, dur, med_h))
        except Exception as exc:
            print(f"Error loading {af.name}: {exc}", file=sys.stderr)

    if not loaded_animations:
        print("No valid animations could be loaded.", file=sys.stderr)
        return 1

    # 4. Normalize heights and anchor baseline
    aligned_dirs = build_aligned_directions(loaded_animations, args.scale)
    frames, durations = sequence_rotation(aligned_dirs, args.spin_frames)

    # 5. Save outputs
    prefix = "mina"
    first = slots[0] or next(p for p in slots if p)
    parts = first.stem.split("_")
    if len(parts) > 1:
        prefix = parts[0]

    out_gif = (args.output or folder / f"{prefix}_walk_8dir_spin.gif").expanduser().resolve()
    out_webp = out_gif.with_suffix(".webp")

    save_gif_clean(frames, durations, out_gif, args.loop)
    save_webp_smooth(frames, durations, out_webp, args.loop)

    print(f"\nSaved 360 rotation GIF:  {out_gif}")
    print(f"Saved 360 rotation WebP: {out_webp}")
    print(f"Total directions loaded: {len(aligned_dirs)} / 8 | Total frames: {len(frames)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())