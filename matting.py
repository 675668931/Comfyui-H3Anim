import json
import math
import torch
import torch.nn.functional as F
import numpy as np
from PIL import Image


PRESET_BG_COLORS = {
    "green_screen": (0.0, 1.0, 0.0),
    "magenta_screen": (1.0, 0.0, 1.0),
    "blue_screen": (0.0, 0.0, 1.0),
    "white": (1.0, 1.0, 1.0),
    "black": (0.0, 0.0, 0.0),
    "gray_studio": (0.5, 0.5, 0.5),
}


def parse_hex_color(hex_str: str) -> tuple[float, float, float]:
    s = (hex_str or "#00FF00").strip().lstrip("#")
    if len(s) == 3:
        s = "".join(c * 2 for c in s)
    if len(s) != 6:
        return (0.0, 1.0, 0.0)
    try:
        return (int(s[0:2], 16) / 255.0, int(s[2:4], 16) / 255.0, int(s[4:6], 16) / 255.0)
    except ValueError:
        return (0.0, 1.0, 0.0)


def detect_border_color(images: torch.Tensor) -> torch.Tensor:
    b, h, w, _ = images.shape
    pad = max(2, min(8, h // 32, w // 32))
    border = torch.cat([
        images[:, :pad, :, :].reshape(-1, 3),
        images[:, -pad:, :, :].reshape(-1, 3),
        images[:, :, :pad, :].reshape(-1, 3),
        images[:, :, -pad:, :].reshape(-1, 3),
    ], dim=0)
    return torch.median(border, dim=0).values


def _border_connected_mask(bg_candidate: torch.Tensor) -> torch.Tensor:
    b, h, w = bg_candidate.shape
    try:
        import cv2
        out = torch.zeros_like(bg_candidate)
        for i in range(b):
            arr = bg_candidate[i].cpu().numpy().astype(np.uint8)
            padded = np.pad(arr, 1, mode="constant", constant_values=1)
            _, labels = cv2.connectedComponents(padded, connectivity=4)
            connected = (labels[1:-1, 1:-1] == labels[0, 0]) & (arr == 1)
            out[i] = torch.from_numpy(connected).to(bg_candidate.device)
        return out
    except Exception:
        cand = bg_candidate.unsqueeze(1).float()
        seed = torch.zeros_like(cand)
        seed[:, :, 0, :] = cand[:, :, 0, :]
        seed[:, :, -1, :] = cand[:, :, -1, :]
        seed[:, :, :, 0] = cand[:, :, :, 0]
        seed[:, :, :, -1] = cand[:, :, :, -1]

        ds_h, ds_w = max(16, h // 4), max(16, w // 4)
        cand_ds = (F.interpolate(cand, size=(ds_h, ds_w), mode="nearest") > 0.5).float()
        seed_ds = (F.interpolate(seed, size=(ds_h, ds_w), mode="nearest") > 0.5).float()
        for _ in range(max(ds_h, ds_w)):
            nxt = F.max_pool2d(seed_ds, kernel_size=3, stride=1, padding=1) * cand_ds
            if torch.equal(nxt, seed_ds):
                break
            seed_ds = nxt

        seed = torch.maximum(seed, (F.interpolate(seed_ds, size=(h, w), mode="bilinear", align_corners=False) > 0.25).float() * cand)
        for _ in range(16):
            nxt = F.max_pool2d(seed, kernel_size=3, stride=1, padding=1) * cand
            if torch.equal(nxt, seed):
                break
            seed = nxt
        return seed.squeeze(1) > 0.5


def _erode_or_dilate(alpha: torch.Tensor, px: int) -> torch.Tensor:
    if px == 0:
        return alpha
    k = abs(int(px)) * 2 + 1
    pad = abs(int(px))
    a4 = alpha.unsqueeze(1)
    if px > 0:
        return -F.max_pool2d(-a4, kernel_size=k, stride=1, padding=pad).squeeze(1)
    return F.max_pool2d(a4, kernel_size=k, stride=1, padding=pad).squeeze(1)


def _decontaminate_edges(rgb: torch.Tensor, alpha: torch.Tensor, bg_rgb: torch.Tensor, strength: float) -> torch.Tensor:
    out_rgb = rgb.clone()
    if strength > 0.0:
        bg_view = bg_rgb.view(1, 1, 1, 3)
        edge_weight = ((1.0 - alpha) * float(strength)).clamp(0.0, 0.95).unsqueeze(-1)
        safe_a = alpha.clamp(min=0.15).unsqueeze(-1)
        unmixed = ((rgb - (1.0 - safe_a) * bg_view) / safe_a).clamp(0.0, 1.0)
        out_rgb = out_rgb * (1.0 - edge_weight) + unmixed * edge_weight
    return out_rgb * (alpha > 0.01).float().unsqueeze(-1)


def compute_rgba_frames(
    images: torch.Tensor,
    external_mask: torch.Tensor | None,
    bg_mode: str,
    custom_hex: str,
    key_tolerance: float,
    edge_softness: float,
    spill_suppression: float,
    protect_interior: bool,
    alpha_erode_px: int,
) -> tuple[torch.Tensor, torch.Tensor]:
    rgb = images[..., :3].float().clamp(0.0, 1.0)
    b, h, w, _ = rgb.shape

    if external_mask is not None:
        m = external_mask.float().to(rgb.device)
        if m.dim() == 4 and m.shape[1] == 1:
            m = m.squeeze(1)
        elif m.dim() == 4 and m.shape[-1] == 1:
            m = m.squeeze(-1)
        if m.dim() == 2:
            m = m.unsqueeze(0)
        if m.shape[0] == 1 and b > 1:
            m = m.expand(b, -1, -1)
        elif m.shape[0] != b:
            m = m[:b] if m.shape[0] > b else F.pad(m, (0, 0, 0, 0, 0, b - m.shape[0]))
        if m.shape[1:] != (h, w):
            m = F.interpolate(m.unsqueeze(1), size=(h, w), mode="bilinear", align_corners=False).squeeze(1)

        alpha = _erode_or_dilate(m.clamp(0.0, 1.0), alpha_erode_px)
        bg_rgb = detect_border_color(rgb)
        out_rgb = _decontaminate_edges(rgb, alpha, bg_rgb, spill_suppression)
        rgba = torch.cat([out_rgb.clamp(0.0, 1.0), alpha.clamp(0.0, 1.0).unsqueeze(-1)], dim=-1)
        return rgba, alpha

    if bg_mode == "none (keep RGB)":
        alpha = torch.ones((b, h, w), dtype=torch.float32, device=rgb.device)
        return torch.cat([rgb, alpha.unsqueeze(-1)], dim=-1), alpha

    if bg_mode == "auto_border":
        bg_rgb = detect_border_color(rgb)
    elif bg_mode == "custom_hex":
        bg_rgb = torch.tensor(parse_hex_color(custom_hex), dtype=torch.float32, device=rgb.device)
    else:
        bg_rgb = torch.tensor(PRESET_BG_COLORS.get(bg_mode, (0.0, 1.0, 0.0)), dtype=torch.float32, device=rgb.device)

    bg_view = bg_rgb.view(1, 1, 1, 3)
    diff = rgb - bg_view
    weights = torch.tensor([0.299, 0.587, 0.114], dtype=torch.float32, device=rgb.device).view(1, 1, 1, 3)
    dist = torch.sqrt(torch.sum((diff * diff) * weights * 3.0, dim=-1) + 1e-8)

    if (bg_rgb.max() - bg_rgb.min()) > 0.35:
        rgb_mean = rgb.mean(dim=-1, keepdim=True)
        bg_mean = bg_view.mean(dim=-1, keepdim=True)
        chroma_diff = torch.sqrt(torch.sum(((rgb - rgb_mean) - (bg_view - bg_mean)) ** 2, dim=-1) + 1e-8)
        dist = 0.55 * dist + 0.45 * chroma_diff

    t_low = max(0.005, float(key_tolerance))
    t_high = t_low + max(0.005, float(edge_softness))
    t = ((dist - t_low) / (t_high - t_low)).clamp(0.0, 1.0)
    alpha = t * t * (3.0 - 2.0 * t)

    if protect_interior:
        connected_bg = _border_connected_mask(dist < t_high)
        halo = F.max_pool2d(connected_bg.unsqueeze(1).float(), kernel_size=5, stride=1, padding=2).squeeze(1) > 0.5
        alpha = torch.where(halo, alpha, torch.ones_like(alpha))

    alpha = _erode_or_dilate(alpha, alpha_erode_px)
    out_rgb = _decontaminate_edges(rgb, alpha, bg_rgb, spill_suppression)
    rgba = torch.cat([out_rgb.clamp(0.0, 1.0), alpha.clamp(0.0, 1.0).unsqueeze(-1)], dim=-1)
    return rgba, alpha


def _shift_frame_rgba(frame: torch.Tensor, dx: int, dy: int) -> torch.Tensor:
    if dx == 0 and dy == 0:
        return frame
    h, w, _ = frame.shape
    out = torch.zeros_like(frame)
    src_x0, src_x1 = max(0, -dx), min(w, w - dx)
    dst_x0 = max(0, dx)
    dst_x1 = dst_x0 + (src_x1 - src_x0)

    src_y0, src_y1 = max(0, -dy), min(h, h - dy)
    dst_y0 = max(0, dy)
    dst_y1 = dst_y0 + (src_y1 - src_y0)

    if src_x1 > src_x0 and src_y1 > src_y0:
        out[dst_y0:dst_y1, dst_x0:dst_x1, :] = frame[src_y0:src_y1, src_x0:src_x1, :]
    return out


def _measure_box_and_torso(alpha_hw: torch.Tensor) -> tuple[int, int, int, int, int]:
    h, w = alpha_hw.shape
    ys, xs = torch.where(alpha_hw > 0.25)
    if len(xs) == 0:
        return 0, 0, w, h, w // 2
    x0, x1 = int(xs.min().item()), int(xs.max().item()) + 1
    y0, y1 = int(ys.min().item()), int(ys.max().item()) + 1

    # Ignore 1-2px isolated sole dust
    row_counts = (alpha_hw[y0:y1, x0:x1] > 0.25).sum(dim=1)
    solid_rows = torch.where(row_counts >= 3)[0]
    if len(solid_rows) > 0:
        y1 = y0 + int(solid_rows[-1].item()) + 1

    # Torso/hip band (25%..65% height) keeps character centered when hair/arms swing
    ty0 = y0 + int((y1 - y0) * 0.25)
    ty1 = y0 + int((y1 - y0) * 0.65)
    _, txs = torch.where(alpha_hw[ty0:ty1, x0:x1] > 0.45)
    rel_cx = int(torch.median(txs).item()) if len(txs) > 0 else (x1 - x0) // 2
    return x0, y0, x1, y1, rel_cx


def _apply_seam_blend(aligned: torch.Tensor, seam_blend_frames: int) -> torch.Tensor:
    n = int(aligned.shape[0])
    k = max(0, min(2, int(seam_blend_frames)))
    if k == 0 or n < 4:
        return aligned
    out = aligned.clone()
    f0 = out[0]
    if k == 1:
        out[-1] = (0.65 * out[-1] + 0.35 * f0).clamp(0.0, 1.0)
    else:
        out[-2] = (0.80 * out[-2] + 0.20 * f0).clamp(0.0, 1.0)
        out[-1] = (0.50 * out[-1] + 0.50 * f0).clamp(0.0, 1.0)
    return out


def stabilize_and_pack(
    rgba_frames: torch.Tensor,
    stabilize_mode: str,
    cell_padding_px: int,
    output_cell_size: int,
    target_char_height: int,
    columns: int,
    fps: int,
    frame_indices: list[int],
    frame_offsets: list[tuple[int, int]] | None = None,
    seam_blend_frames: int = 0,
) -> tuple[torch.Tensor, torch.Tensor, dict]:
    n, src_h, src_w, _ = rgba_frames.shape

    # Optional uniform height matching across different directions (e.g. walk_right -> 620px)
    if target_char_height > 0:
        heights = []
        for i in range(n):
            _, y0, _, y1, _ = _measure_box_and_torso(rgba_frames[i, ..., 3])
            heights.append(max(1, y1 - y0))
        med_h = float(np.median(heights)) if heights else float(src_h)
        scale = float(target_char_height) / max(1.0, med_h)
        if abs(scale - 1.0) > 0.01:
            nh = max(8, int(round(src_h * scale)))
            nw = max(8, int(round(src_w * scale)))
            rgba_frames = F.interpolate(
                rgba_frames.permute(0, 3, 1, 2),
                size=(nh, nw),
                mode="bilinear",
                align_corners=False,
            ).permute(0, 2, 3, 1).clamp(0.0, 1.0)
            src_h, src_w = nh, nw

    alpha = rgba_frames[..., 3]

    if stabilize_mode == "none (original framing)":
        aligned = rgba_frames
        if output_cell_size > 0:
            aligned = F.interpolate(
                aligned.permute(0, 3, 1, 2),
                size=(output_cell_size, output_cell_size),
                mode="bilinear",
                align_corners=False,
            ).permute(0, 2, 3, 1).clamp(0.0, 1.0)
    else:
        boxes = []
        torso_offsets = []
        max_left, max_right, max_bh = 1, 1, 1
        for i in range(n):
            x0, y0, x1, y1, rel_cx = _measure_box_and_torso(alpha[i])
            boxes.append((x0, y0, x1, y1))
            torso_offsets.append(rel_cx)
            max_left = max(max_left, rel_cx)
            max_right = max(max_right, (x1 - x0) - rel_cx)
            max_bh = max(max_bh, y1 - y0)

        pad = max(0, int(cell_padding_px))
        if output_cell_size > 0:
            target = int(output_cell_size)
            max_bw = max_left + max_right
            scale = max(0.05, min((target - 2 * pad) / max(1, max_bw), (target - 2 * pad) / max(1, max_bh)))
            aligned = torch.zeros((n, target, target, 4), dtype=torch.float32, device=rgba_frames.device)
            anchor_x = target // 2
            for i, (x0, y0, x1, y1) in enumerate(boxes):
                bw, bh = x1 - x0, y1 - y0
                nw, nh = max(1, int(round(bw * scale))), max(1, int(round(bh * scale)))
                crop = rgba_frames[i, y0:y1, x0:x1, :].permute(2, 0, 1).unsqueeze(0)
                resized = F.interpolate(crop, size=(nh, nw), mode="bilinear", align_corners=False).squeeze(0).permute(1, 2, 0)
                scaled_cx = int(round(torso_offsets[i] * scale))
                dst_x = max(0, min(target - nw, anchor_x - scaled_cx))
                dst_y = max(0, min(target - nh, (target - pad - nh) if stabilize_mode == "foot_baseline_center" else (target - nh) // 2))
                aligned[i, dst_y:dst_y + nh, dst_x:dst_x + nw, :] = resized.clamp(0.0, 1.0)
        else:
            base_w = max_left + max_right + 2 * pad
            base_h = max_bh + 2 * pad
            base_w += base_w % 2
            base_h += base_h % 2
            anchor_x = max_left + pad
            aligned = torch.zeros((n, base_h, base_w, 4), dtype=torch.float32, device=rgba_frames.device)
            for i, (x0, y0, x1, y1) in enumerate(boxes):
                bw, bh = x1 - x0, y1 - y0
                dst_x = max(0, min(base_w - bw, anchor_x - torso_offsets[i]))
                dst_y = max(0, min(base_h - bh, (base_h - pad - bh) if stabilize_mode == "foot_baseline_center" else (base_h - bh) // 2))
                aligned[i, dst_y:dst_y + bh, dst_x:dst_x + bw, :] = rgba_frames[i, y0:y1, x0:x1, :]

    if frame_offsets:
        shifted = torch.zeros_like(aligned)
        for i in range(n):
            dx, dy = frame_offsets[i] if i < len(frame_offsets) else (0, 0)
            shifted[i] = _shift_frame_rgba(aligned[i], int(dx), int(dy))
        aligned = shifted

    aligned = _apply_seam_blend(aligned, seam_blend_frames)

    _, cell_h, cell_w, _ = aligned.shape
    cols = min(columns if columns > 0 else max(1, math.ceil(math.sqrt(n))), max(1, n))
    rows = math.ceil(n / cols)
    sheet_h, sheet_w = rows * cell_h, cols * cell_w
    sheet = torch.zeros((1, sheet_h, sheet_w, 4), dtype=torch.float32, device=aligned.device)

    pivot_y = 1.0 if stabilize_mode == "foot_baseline_center" else 0.5
    atlas_frames = []
    for idx in range(n):
        r, c = idx // cols, idx % cols
        y, x = r * cell_h, c * cell_w
        sheet[0, y:y + cell_h, x:x + cell_w, :] = aligned[idx]
        atlas_frames.append({
            "index": idx,
            "source_frame": frame_indices[idx] if idx < len(frame_indices) else idx,
            "offset": {"dx": frame_offsets[idx][0], "dy": frame_offsets[idx][1]} if (frame_offsets and idx < len(frame_offsets)) else {"dx": 0, "dy": 0},
            "rect": {"x": x, "y": y, "w": cell_w, "h": cell_h},
            "pivot": {"x": 0.5, "y": pivot_y},
        })

    atlas = {
        "meta": {
            "generator": "H3Anim",
            "fps": fps,
            "frame_count": n,
            "columns": cols,
            "rows": rows,
            "cell_width": cell_w,
            "cell_height": cell_h,
            "sheet_width": sheet_w,
            "sheet_height": sheet_h,
            "stabilize_mode": stabilize_mode,
        },
        "frames": atlas_frames,
    }
    return aligned, sheet, atlas


def tensor_to_pil_rgba(t: torch.Tensor) -> Image.Image:
    arr = (t.detach().cpu().clamp(0.0, 1.0).numpy() * 255.0).round().astype(np.uint8)
    if arr.shape[-1] == 3:
        return Image.fromarray(arr, mode="RGB")
    return Image.fromarray(arr, mode="RGBA")