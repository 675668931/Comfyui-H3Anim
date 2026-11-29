import datetime
import inspect
import json
import os
import re
import shutil
import time
import uuid
import folder_paths
import nodes
import torch
import torch.nn.functional as F
from PIL import Image

from .matting import compute_rgba_frames, stabilize_and_pack, tensor_to_pil_rgba

_PRESETS_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "presets.json")
_MAX_HISTORY = 12

_RAW_VIDEO_CACHE: dict[tuple, torch.Tensor] = {}
_LAST_RAW_FOR_NODE: dict[str, torch.Tensor] = {}
_STUDIO_RGBA_CACHE: dict[str, torch.Tensor] = {}

# Persistent Model Cache
_MODEL_CACHE: dict[str, tuple] = {}

_LOOP_RULE_TEXT = (
    "The clip forms a strict seamless cycle: <Subject 1> begins at frame 1 in a clean starting phase "
    "and returns on the final frame to the exact same limb placement, torso angle, head orientation, "
    "and silhouette as frame 1 so the end loops seamlessly back to the start."
)


def _get_cached_unet(unet_name: str):
    cached = _MODEL_CACHE.get("unet")
    if cached and cached[0] == unet_name:
        return cached[1].clone()
    (base_model,) = _call_core("UNETLoader", unet_name=unet_name, weight_dtype="default")
    _MODEL_CACHE["unet"] = (unet_name, base_model)
    return base_model.clone()


def _get_cached_clip(clip_name: str):
    cached = _MODEL_CACHE.get("clip")
    if cached and cached[0] == clip_name:
        return cached[1]
    (clip,) = _call_core("CLIPLoader", clip_name=clip_name, type="minimax", device="default")
    _MODEL_CACHE["clip"] = (clip_name, clip)
    return clip


def _get_cached_vae(vae_name: str):
    cached = _MODEL_CACHE.get("vae")
    if cached and cached[0] == vae_name:
        return cached[1]
    (vae,) = _call_core("VAELoader", vae_name=vae_name)
    _MODEL_CACHE["vae"] = (vae_name, vae)
    return vae


def _get_cached_bg_model(bg_removal_model: str):
    cached = _MODEL_CACHE.get("bg")
    if cached and cached[0] == bg_removal_model:
        return cached[1]
    (bg_model,) = _call_core("LoadBackgroundRemovalModel", bg_removal_name=bg_removal_model)
    _MODEL_CACHE["bg"] = (bg_removal_model, bg_model)
    return bg_model


def _slugify(text: str, fallback: str = "asset") -> str:
    s = re.sub(r"[^a-zA-Z0-9_-]+", "_", (text or "").strip().lower()).strip("_")
    return s or fallback


def _mirror_action_name(action: str) -> str:
    tokens = _slugify(action, "anim").split("_")
    swap = {
        "right": "left", "left": "right",
        "se": "sw", "sw": "se",
        "ne": "nw", "nw": "ne",
        "e": "w", "w": "e",
    }
    new_tokens = [swap.get(t, t) for t in tokens]
    if new_tokens == tokens:
        return f"{'_'.join(tokens)}_flipped"
    return "_".join(new_tokens)


# --- DISK-BASED PERSISTENT HISTORY ---

def _history_dir() -> str:
    d = os.path.join(folder_paths.get_temp_directory(), "h3anim_history")
    os.makedirs(d, exist_ok=True)
    return d


def _read_history_index() -> list[dict]:
    idx_path = os.path.join(_history_dir(), "index.json")
    try:
        with open(idx_path, "r", encoding="utf-8") as f:
            data = json.load(f)
        if isinstance(data, list):
            return data
    except Exception:
        pass
    return []


def _write_history_index(items: list[dict]):
    idx_path = os.path.join(_history_dir(), "index.json")
    with open(idx_path, "w", encoding="utf-8") as f:
        json.dump(items, f, indent=2)


def _save_to_history(raw_images: torch.Tensor, matted_rgba: torch.Tensor, meta: dict, thumb_files: list[dict], src_w: int, src_h: int, scale: float) -> dict:
    hdir = _history_dir()
    items = _read_history_index()
    hid = f"{int(time.time())}_{uuid.uuid4().hex[:6]}"
    item_folder = os.path.join(hdir, hid)
    os.makedirs(item_folder, exist_ok=True)

    # Save compact tensors directly on disk (CPU)
    raw_u8 = (raw_images.detach().cpu().clamp(0.0, 1.0) * 255.0).round().to(torch.uint8)
    torch.save(raw_u8, os.path.join(item_folder, "raw.pt"))

    matted_u8 = (matted_rgba.detach().cpu().clamp(0.0, 1.0) * 255.0).round().to(torch.uint8)
    torch.save(matted_u8, os.path.join(item_folder, "matted.pt"))

    # Save summary thumbnail
    mid = int(raw_images.shape[0]) // 2
    pil = tensor_to_pil_rgba(raw_images[mid, ..., :3])
    pil.thumbnail((192, 192), Image.Resampling.BILINEAR)
    thumb_name = f"thumb_{hid}.jpg"
    pil.save(os.path.join(hdir, thumb_name), format="JPEG", quality=86)

    # Copy frame preview pngs so they remain available offline
    temp_dir = folder_paths.get_temp_directory()
    stored_previews = []
    for tf in thumb_files:
        src_path = os.path.join(temp_dir, tf["subfolder"], tf["filename"])
        dst_path = os.path.join(item_folder, tf["filename"])
        if os.path.isfile(src_path):
            shutil.copyfile(src_path, dst_path)
            stored_previews.append({
                "filename": tf["filename"],
                "subfolder": os.path.join("h3anim_history", hid).replace("\\", "/"),
                "type": "temp"
            })

    entry = {
        "id": hid,
        "created_at": datetime.datetime.now().strftime("%H:%M:%S"),
        "asset_name": meta.get("asset_name", "character"),
        "action_tag": meta.get("action_tag", "anim"),
        "prompt_preset": meta.get("prompt_preset", ""),
        "prompt": meta.get("prompt", ""),
        "seed": int(meta.get("seed", 0)),
        "frames": int(raw_images.shape[0]),
        "width": src_w,
        "height": src_h,
        "thumb_scale": scale,
        "thumb_file": thumb_name,
        "preview_frames": stored_previews,
    }
    items.insert(0, entry)

    # Prune old history entries
    while len(items) > _MAX_HISTORY:
        old = items.pop()
        old_folder = os.path.join(hdir, old.get("id", ""))
        if os.path.isdir(old_folder):
            shutil.rmtree(old_folder, ignore_errors=True)
        old_th = os.path.join(hdir, old.get("thumb_file", ""))
        if os.path.isfile(old_th):
            try:
                os.remove(old_th)
            except OSError:
                pass

    _write_history_index(items)
    return entry


def list_history() -> list[dict]:
    hdir = _history_dir()
    items = _read_history_index()
    valid = [it for it in items if os.path.isdir(os.path.join(hdir, it.get("id", "")))]
    if len(valid) != len(items):
        _write_history_index(valid)
    return valid


def delete_history_item(history_id: str):
    hdir = _history_dir()
    items = _read_history_index()
    kept = []
    for it in items:
        if it.get("id") == history_id:
            old_folder = os.path.join(hdir, it.get("id", ""))
            if os.path.isdir(old_folder):
                shutil.rmtree(old_folder, ignore_errors=True)
            old_th = os.path.join(hdir, it.get("thumb_file", ""))
            if os.path.isfile(old_th):
                try:
                    os.remove(old_th)
                except OSError:
                    pass
        else:
            kept.append(it)
    _write_history_index(kept)


def clear_history():
    for it in _read_history_index():
        delete_history_item(it.get("id", ""))


def load_history_into_node(node_id: str, history_id: str, cfg: dict) -> dict:
    hdir = _history_dir()
    items = _read_history_index()
    entry = next((it for it in items if it.get("id") == history_id), None)
    if not entry:
        raise ValueError("History entry not found.")
    
    item_folder = os.path.join(hdir, history_id)
    raw_pt = os.path.join(item_folder, "raw.pt")
    matted_pt = os.path.join(item_folder, "matted.pt")
    
    if not os.path.isfile(raw_pt) or not os.path.isfile(matted_pt):
        raise ValueError("Cached history files no longer exist on disk.")

    # Load from disk purely onto CPU — 0 MB VRAM used!
    try:
        raw_u8 = torch.load(raw_pt, map_location="cpu", weights_only=True)
        matted_u8 = torch.load(matted_pt, map_location="cpu", weights_only=True)
    except TypeError:
        raw_u8 = torch.load(raw_pt, map_location="cpu")
        matted_u8 = torch.load(matted_pt, map_location="cpu")

    raw_images = raw_u8.float() / 255.0
    matted_rgba = matted_u8.float() / 255.0

    # Store into node memory
    _LAST_RAW_FOR_NODE[node_id] = raw_images
    _STUDIO_RGBA_CACHE[node_id] = matted_rgba

    return {
        "node_id": node_id,
        "total_frames": int(matted_rgba.shape[0]),
        "preview_frames": entry.get("preview_frames", []),
        "src_w": entry.get("width", int(matted_rgba.shape[2])),
        "src_h": entry.get("height", int(matted_rgba.shape[1])),
        "thumb_scale": entry.get("thumb_scale", 1.0),
        "cache_bust": int(time.time() * 1000),
        "meta": entry,
    }


def load_presets_bundle() -> dict:
    try:
        with open(_PRESETS_PATH, "r", encoding="utf-8") as f:
            data = json.load(f)
        if isinstance(data, dict) and "animations" in data:
            return data
    except Exception:
        pass
    return {
        "styles": {
            "Match Reference (Auto)": {
                "subject_tag": "character",
                "style_line": "preserving <Picture 1>",
                "desc_style": "The target video matches <Picture 1>,",
            }
        },
        "backdrops": {
            "Neutral Gray (#808080)": "soft even lighting and a solid flat neutral gray (#808080) studio backdrop"
        },
        "animations": {
            "Custom (Use Prompt Box)": {
                "category": "Custom",
                "tag_words": "custom_anim",
                "tag_compass": "custom_anim",
                "duration_sec": 2.0,
                "cyclic": False,
                "template": "",
            }
        },
    }


def compile_preset_prompt(
    bundle: dict, anim_name: str, style_name: str, backdrop_name: str, loop_lock: bool = True
) -> str:
    anims = bundle.get("animations", {})
    styles = bundle.get("styles", {})
    backdrops = bundle.get("backdrops", {})

    anim = anims.get(anim_name) or {}
    tpl = anim.get("template", "")
    if not tpl:
        return ""
    st = styles.get(style_name) or next(iter(styles.values()), {})
    bd = backdrops.get(backdrop_name) or next(iter(backdrops.values()), "")
    loop_rule = _LOOP_RULE_TEXT if (loop_lock and anim.get("cyclic", False)) else ""

    text = (
        tpl.replace("{SUBJECT_TAG}", st.get("subject_tag", "character"))
        .replace("{STYLE_LINE}", st.get("style_line", ""))
        .replace("{DESC_STYLE}", st.get("desc_style", ""))
        .replace("{BACKDROP}", bd)
        .replace("{LOOP_RULE}", loop_rule)
    )
    return re.sub(r"  +", " ", text).strip()


def _list_bg_removal_models() -> list[str]:
    models = []
    try:
        models = folder_paths.get_filename_list("background_removal")
    except Exception:
        bg_dir = os.path.join(folder_paths.models_dir, "background_removal")
        if os.path.isdir(bg_dir):
            models = [f for f in os.listdir(bg_dir) if f.endswith((".safetensors", ".pt", ".pth"))]
    return ["none (use bg_mode keyer)"] + sorted(models)


def get_all_options() -> dict:
    bundle = load_presets_bundle()
    return {
        "unets": folder_paths.get_filename_list("diffusion_models"),
        "clips": folder_paths.get_filename_list("text_encoders"),
        "vaes": folder_paths.get_filename_list("vae"),
        "loras": ["none"] + folder_paths.get_filename_list("loras"),
        "bg_models": _list_bg_removal_models(),
        "styles": bundle.get("styles", {}),
        "backdrops": bundle.get("backdrops", {}),
        "animations": bundle.get("animations", {}),
        "loop_rule_text": _LOOP_RULE_TEXT,
    }


def _pick_match(items: list[str], keywords: list[str], fallback: str = "") -> str:
    for kw in keywords:
        for it in items:
            if kw in it.lower():
                return it
    return items[0] if items else fallback


def _call_core(node_name: str, **kwargs):
    if node_name not in nodes.NODE_CLASS_MAPPINGS:
        raise RuntimeError(f"[H3Anim] Required ComfyUI node '{node_name}' was not found.")
    cls = nodes.NODE_CLASS_MAPPINGS[node_name]
    if hasattr(cls, "execute"):
        sig = inspect.signature(cls.execute)
        valid = {k: v for k, v in kwargs.items() if k in sig.parameters}
        res = cls.execute(**valid)
        return res.result if hasattr(res, "result") else res
    inst = cls()
    fn = getattr(inst, cls.FUNCTION)
    sig = inspect.signature(fn)
    valid = {k: v for k, v in kwargs.items() if k in sig.parameters}
    return fn(**valid)


def _snap_h3_length(duration_sec: float, exact_frames_override: int) -> int:
    raw = (
        int(exact_frames_override)
        if (exact_frames_override and exact_frames_override >= 5)
        else max(5, int(round(float(duration_sec) * 24.0)))
    )
    rem = raw % 17
    if rem != 5:
        raw += (5 - rem) % 17
    return max(5, raw)


def _snap_dim(val: int) -> int:
    return max(256, int(round(val / 32.0) * 32))


def _tensor_sig(t: torch.Tensor | None):
    if t is None:
        return None
    return (tuple(t.shape), round(float(t.sum().item()), 3), round(float(t[0, ::16, ::16, :3].mean().item()), 5))


def _normalize_rgba(images: torch.Tensor) -> torch.Tensor:
    if images.shape[-1] == 4:
        return images.float().clamp(0.0, 1.0)
    alpha = torch.ones((*images.shape[:-1], 1), dtype=torch.float32, device=images.device)
    return torch.cat([images[..., :3].float().clamp(0.0, 1.0), alpha], dim=-1)


def _run_matting_and_thumbs(nid: str, raw_images: torch.Tensor, cfg: dict, external_mask=None):
    bg_removal_model = cfg.get("bg_removal_model", "none (use bg_mode keyer)")
    bg_mode = cfg.get("bg_mode", "auto_border")
    custom_hex = cfg.get("custom_hex", "#808080")
    key_tolerance = float(cfg.get("key_tolerance", 0.14))
    edge_softness = float(cfg.get("edge_softness", 0.06))
    spill_suppression = float(cfg.get("spill_suppression", 0.65))
    protect_interior = bool(cfg.get("protect_interior", True))
    alpha_erode_px = int(cfg.get("alpha_erode_px", 0))

    sel_mask = external_mask
    if sel_mask is None and bg_removal_model and not bg_removal_model.startswith("none"):
        if "LoadBackgroundRemovalModel" in nodes.NODE_CLASS_MAPPINGS and "RemoveBackground" in nodes.NODE_CLASS_MAPPINGS:
            bg_model = _get_cached_bg_model(bg_removal_model)
            chunks = []
            for i0 in range(0, raw_images.shape[0], 4):
                batch = raw_images[i0 : i0 + 4, ..., :3]
                (m_out,) = _call_core("RemoveBackground", bg_removal_model=bg_model, image=batch)
                if m_out.dim() == 4 and m_out.shape[1] == 1:
                    m_out = m_out.squeeze(1)
                elif m_out.dim() == 2:
                    m_out = m_out.unsqueeze(0)
                chunks.append(m_out.cpu())
            sel_mask = torch.cat(chunks, dim=0)

    matted_rgba, _ = compute_rgba_frames(
        images=raw_images,
        external_mask=sel_mask,
        bg_mode=bg_mode,
        custom_hex=custom_hex,
        key_tolerance=key_tolerance,
        edge_softness=edge_softness,
        spill_suppression=spill_suppression,
        protect_interior=protect_interior,
        alpha_erode_px=alpha_erode_px,
    )
    matted_rgba = _normalize_rgba(matted_rgba.detach().cpu())
    _STUDIO_RGBA_CACHE[nid] = matted_rgba

    total = int(matted_rgba.shape[0])
    temp_dir = folder_paths.get_temp_directory()
    sub_dir = f"h3one_{nid}"
    thumb_dir = os.path.join(temp_dir, sub_dir)
    os.makedirs(thumb_dir, exist_ok=True)
    for f in os.listdir(thumb_dir):
        if f.startswith("f_") and f.endswith(".png"):
            try:
                os.remove(os.path.join(thumb_dir, f))
            except OSError:
                pass

    src_h, src_w = int(matted_rgba.shape[1]), int(matted_rgba.shape[2])
    scale = min(1.0, 384.0 / max(1, max(src_h, src_w)))
    pw, ph = max(32, int(round(src_w * scale))), max(32, int(round(src_h * scale)))

    preview_files = []
    for i in range(total):
        fname = f"f_{i:04d}.png"
        tensor_to_pil_rgba(matted_rgba[i]).resize((pw, ph), Image.Resampling.BILINEAR).save(
            os.path.join(thumb_dir, fname), format="PNG"
        )
        preview_files.append({"filename": fname, "subfolder": sub_dir, "type": "temp"})

    return matted_rgba, preview_files, src_w, src_h, scale


def rematte_from_cache(node_id: str, cfg: dict) -> dict:
    if node_id not in _LAST_RAW_FOR_NODE:
        raise ValueError("No cached video for this node yet. Generate once first.")
    raw_images = _LAST_RAW_FOR_NODE[node_id]
    matted_rgba, preview_files, src_w, src_h, scale = _run_matting_and_thumbs(node_id, raw_images, cfg or {})
    return {
        "node_id": node_id,
        "total_frames": int(matted_rgba.shape[0]),
        "preview_frames": preview_files,
        "src_w": src_w,
        "src_h": src_h,
        "thumb_scale": scale,
        "cache_bust": int(time.time() * 1000),
    }


def compute_best_loop_indices(
    node_id: str,
    target_frames: int = 12,
    start_frame: int = 0,
    end_frame: int = -1,
) -> list[int]:
    if node_id not in _STUDIO_RGBA_CACHE:
        raise ValueError("Run the node once first so frames are cached.")
    frames = _STUDIO_RGBA_CACHE[node_id]
    total = frames.shape[0]
    s = max(0, min(total - 1, int(start_frame)))
    e = total - 1 if end_frame < 0 or end_frame >= total else max(s + 1, int(end_frame))
    m = e - s + 1
    if m <= 4:
        return list(range(s, e + 1))

    sub = frames[s : e + 1, ..., :3].permute(0, 3, 1, 2)
    small = F.interpolate(sub, size=(96, 96), mode="bilinear", align_corners=False).reshape(m, -1)

    req = max(4, int(target_frames))
    stride = 2 if (req * 2 <= m - 2 and req <= 16) else 1
    if req * 3 <= m - 2 and req <= 10:
        stride = 3

    min_k = max(4, req - 2)
    max_k = min((m - 1) // stride, req + 4)
    if min_k > max_k:
        stride = 1
        min_k = max(4, min(m - 1, req))
        max_k = m - 1

    best_i, best_j, best_score = 0, min_k * stride, float("inf")
    for i in range(1, m - min_k * stride):
        for k in range(min_k, max_k + 1):
            j = i + k * stride
            if j >= m - 1:
                break
            pose_diff = float(torch.mean(torch.abs(small[j] - small[i])).item())
            vel_diff = 0.5 * (
                float(torch.mean(torch.abs(small[j - 1] - small[i - 1])).item())
                + float(torch.mean(torch.abs(small[j + 1] - small[i + 1])).item())
            )
            score = 0.45 * pose_diff + 0.55 * vel_diff
            motion = float(torch.mean(torch.abs(small[i + 1 : j] - small[i : j - 1])).item())
            if motion < 0.004:
                score += 0.5
            score += abs(k - req) * 0.002
            if score < best_score:
                best_score = score
                best_i, best_j = i, j

    return [s + idx for idx in range(best_i, best_j, stride)]


def _build_from_state(raw_rgba: torch.Tensor, state: dict, mirrored: bool = False):
    total = int(raw_rgba.shape[0])
    seq = state.get("sequence") or []
    valid_seq = []
    for item in seq:
        if isinstance(item, dict):
            idx, dx, dy = int(item.get("idx", 0)), int(item.get("dx", 0)), int(item.get("dy", 0))
        else:
            idx, dx, dy = int(item), 0, 0
        if 0 <= idx < total:
            valid_seq.append((idx, -dx if mirrored else dx, dy))
    if not valid_seq:
        valid_seq = [(i, 0, 0) for i in range(total)]

    indices = [x[0] for x in valid_seq]
    offsets = [(x[1], x[2]) for x in valid_seq]
    sel = raw_rgba.index_select(0, torch.tensor(indices, dtype=torch.long, device=raw_rgba.device))
    if mirrored:
        sel = torch.flip(sel, dims=[2])

    fps = max(1, min(60, int(state.get("fps", 12))))
    aligned_rgba, sheet_rgba, atlas = stabilize_and_pack(
        rgba_frames=sel,
        stabilize_mode=state.get("stabilize_mode", "foot_baseline_center"),
        cell_padding_px=max(0, int(state.get("cell_padding_px", 16))),
        output_cell_size=max(0, int(state.get("output_cell_size", 0))),
        target_char_height=max(0, int(state.get("target_char_height", 0))),
        columns=max(0, int(state.get("columns", 0))),
        fps=fps,
        frame_indices=indices,
        frame_offsets=offsets,
        seam_blend_frames=max(0, min(2, int(state.get("seam_blend_frames", 0)))),
    )
    return aligned_rgba, sheet_rgba, atlas


def _update_combined_manifest(
    asset_dir: str, asset_slug: str, anim_key: str, sheet_file: str, atlas_file: str, atlas: dict, loop_anim: bool
):
    manifest_path = os.path.join(asset_dir, f"{asset_slug}_animations.json")
    manifest = {"asset": asset_slug, "updated_at": "", "animations": {}}
    if os.path.isfile(manifest_path):
        try:
            with open(manifest_path, "r", encoding="utf-8") as f:
                loaded = json.load(f)
            if isinstance(loaded, dict) and isinstance(loaded.get("animations"), dict):
                manifest = loaded
        except Exception:
            pass

    meta = atlas.get("meta", {})
    manifest["asset"] = asset_slug
    manifest["updated_at"] = datetime.datetime.now().isoformat(timespec="seconds")
    manifest["animations"][anim_key] = {
        "sheet": sheet_file,
        "atlas": atlas_file,
        "fps": meta.get("fps", 12),
        "frame_count": meta.get("frame_count", 0),
        "columns": meta.get("columns", 1),
        "rows": meta.get("rows", 1),
        "cell_width": meta.get("cell_width", 0),
        "cell_height": meta.get("cell_height", 0),
        "sheet_width": meta.get("sheet_width", 0),
        "sheet_height": meta.get("sheet_height", 0),
        "pivot": {"x": 0.5, "y": 1.0 if meta.get("stabilize_mode") == "foot_baseline_center" else 0.5},
        "loop": bool(loop_anim),
    }

    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    return manifest_path


def export_from_cache(node_id: str, state: dict, mirrored: bool = False) -> dict:
    if node_id not in _STUDIO_RGBA_CACHE:
        raise ValueError("No cached frames yet. Run the node once first.")
    st = state or {}
    raw_rgba = _STUDIO_RGBA_CACHE[node_id]
    aligned_rgba, sheet_rgba, atlas = _build_from_state(raw_rgba, st, mirrored=mirrored)

    asset_slug = _slugify(st.get("asset_name", "character"), "character")
    raw_action = _slugify(st.get("action_tag", "anim"), "anim")
    action_slug = _mirror_action_name(raw_action) if mirrored else raw_action

    root_folder = (st.get("export_root") or "H3Anim").strip().strip("/\\") or "H3Anim"
    out_dir = folder_paths.get_output_directory()
    asset_dir = os.path.normpath(os.path.join(out_dir, root_folder, asset_slug))
    os.makedirs(asset_dir, exist_ok=True)

    base_stem = f"{asset_slug}_{action_slug}"
    if bool(st.get("overwrite_export", True)):
        run_stem = base_stem
    else:
        run_num = 1
        while any(fn.startswith(f"{base_stem}_{run_num:04d}") for fn in os.listdir(asset_dir)):
            run_num += 1
        run_stem = f"{base_stem}_{run_num:04d}"

    only_sheet_json = bool(st.get("only_sheet_and_json", True))
    save_seq = (not only_sheet_json) and bool(st.get("save_png_sequence", False))
    save_sheet = True if only_sheet_json else bool(st.get("save_sprite_sheet", True))
    save_atlas = True if only_sheet_json else bool(st.get("save_atlas_json", True))

    atlas["meta"]["asset"] = asset_slug
    atlas["meta"]["action"] = action_slug
    atlas["meta"]["mirrored"] = mirrored

    saved = []
    sheet_filename = f"{run_stem}_sheet.png"
    atlas_filename = f"{run_stem}_atlas.json"

    if save_seq:
        for i in range(aligned_rgba.shape[0]):
            p = os.path.join(asset_dir, f"{run_stem}_f{i:03d}.png")
            tensor_to_pil_rgba(aligned_rgba[i]).save(p, format="PNG")
            saved.append(p)
    if save_sheet:
        p = os.path.join(asset_dir, sheet_filename)
        tensor_to_pil_rgba(sheet_rgba[0]).save(p, format="PNG")
        saved.append(p)
    if save_atlas:
        p = os.path.join(asset_dir, atlas_filename)
        with open(p, "w", encoding="utf-8") as f:
            f.write(json.dumps(atlas, indent=2))
        saved.append(p)

    if st.get("update_manifest", True) and save_sheet and save_atlas:
        mp = _update_combined_manifest(
            asset_dir=asset_dir,
            asset_slug=asset_slug,
            anim_key=action_slug,
            sheet_file=sheet_filename,
            atlas_file=atlas_filename,
            atlas=atlas,
            loop_anim=bool(st.get("loop_anim", True)),
        )
        saved.append(mp)

    return {
        "export_dir": asset_dir,
        "run_prefix": run_stem,
        "saved_count": len(saved),
        "mirrored": mirrored,
    }


class H3AnimOneNode:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "config_json": ("STRING", {"default": "{}", "multiline": False}),
            },
            "optional": {
                "ref_image_1": ("IMAGE",),
                "ref_image_2": ("IMAGE",),
                "ref_image_3": ("IMAGE",),
                "first_frame": ("IMAGE",),
                "last_frame": ("IMAGE",),
                "external_mask": ("MASK",),
            },
            "hidden": {
                "unique_id": "UNIQUE_ID",
            },
        }

    RETURN_TYPES = ("IMAGE", "MASK", "IMAGE", "VIDEO", "STRING", "IMAGE")
    RETURN_NAMES = ("frames_rgba", "alpha_mask", "sprite_sheet", "loop_video", "atlas_json", "raw_frames")
    FUNCTION = "run"
    OUTPUT_NODE = True
    CATEGORY = "H3Anim"

    def run(
        self,
        config_json="{}",
        ref_image_1=None,
        ref_image_2=None,
        ref_image_3=None,
        first_frame=None,
        last_frame=None,
        external_mask=None,
        unique_id=None,
    ):
        nid = str(unique_id or "default")
        try:
            cfg = json.loads(config_json or "{}")
            if not isinstance(cfg, dict):
                cfg = {}
        except Exception:
            cfg = {}

        opts = get_all_options()
        bundle = load_presets_bundle()
        anims = bundle.get("animations", {})
        anim_names = list(anims.keys())

        unet_name = cfg.get("unet_name") or _pick_match(opts["unets"], ["10eros", "ref2va", "minimax_h3", "h3"])
        clip_name = cfg.get("clip_name") or _pick_match(opts["clips"], ["qwen3vl", "minimax"])
        video_vae_name = cfg.get("video_vae_name") or _pick_match(opts["vaes"], ["minimax_h3_video_vae", "video_vae"])
        lora_name = cfg.get("lora_name") or "none"
        lora_strength = float(cfg.get("lora_strength", 1.0))
        mode = cfg.get("mode", "Reference to Video (Ref2VA)")
        prompt_preset = cfg.get("prompt_preset") or (anim_names[1] if len(anim_names) > 1 else anim_names[0])
        style_preset = cfg.get("style_preset") or "Realistic Pixel Art (Daggerfall 2.5D)"
        backdrop_preset = cfg.get("backdrop_preset") or "Neutral Gray (#808080)"
        loop_lock = bool(cfg.get("loop_lock", True))
        hard_loop_fl2va = bool(cfg.get("hard_loop_fl2va", True))

        final_prompt = (cfg.get("prompt") or "").strip()
        if not final_prompt and prompt_preset in anims:
            final_prompt = compile_preset_prompt(bundle, prompt_preset, style_preset, backdrop_preset, loop_lock)

        w = _snap_dim(int(cfg.get("width", 768)))
        h = _snap_dim(int(cfg.get("height", 768)))
        duration_sec = float(cfg.get("duration_sec", 2.0))
        exact_frames = int(cfg.get("exact_frames_override", 0))
        length = _snap_h3_length(duration_sec, exact_frames)

        steps = int(cfg.get("steps", 8))
        sampler_name = cfg.get("sampler_name", "res_multistep")
        scheduler = cfg.get("scheduler", "simple")
        sparse_attention = cfg.get("sparse_attention", "sla")
        sparse_keep_percent = float(cfg.get("sparse_keep_percent", 10.0))
        seed = int(cfg.get("seed", 123456))

        effective_last = (
            (first_frame if first_frame is not None else ref_image_1)
            if (hard_loop_fl2va and last_frame is None)
            else last_frame
        )

        gen_key = (
            unet_name,
            clip_name,
            video_vae_name,
            lora_name,
            round(lora_strength, 4),
            mode,
            final_prompt,
            w,
            h,
            length,
            steps,
            sampler_name,
            scheduler,
            sparse_attention,
            round(sparse_keep_percent, 2),
            seed,
            _tensor_sig(ref_image_1),
            _tensor_sig(ref_image_2),
            _tensor_sig(ref_image_3),
            _tensor_sig(first_frame),
            _tensor_sig(effective_last),
        )

        is_new_generation = gen_key not in _RAW_VIDEO_CACHE
        if not is_new_generation:
            print("[H3Anim] Reusing cached H3 video frames.")
            raw_images = _RAW_VIDEO_CACHE[gen_key]
        else:
            model = _get_cached_unet(unet_name)
            clip = _get_cached_clip(clip_name)
            vae = _get_cached_vae(video_vae_name)

            if sparse_attention != "none" and "BlockSparseAttention" in nodes.NODE_CLASS_MAPPINGS:
                (model,) = _call_core(
                    "BlockSparseAttention",
                    model=model,
                    selection={"selection": sparse_attention, "keep_percent": sparse_keep_percent},
                    start_percent=0.2,
                    end_percent=1.0,
                    dense_blocks="",
                    min_tokens=12288,
                    extra_tokens=256,
                    sink_conditioning="exact_kv_and_rows",
                    verbose=False,
                )

            if lora_name and lora_name != "none" and abs(lora_strength) > 1e-4:
                (model,) = _call_core(
                    "LoraLoaderModelOnly", model=model, lora_name=lora_name, strength_model=lora_strength
                )

            if mode == "Image to Video (FL2VA)" and "MiniMaxH3ImageToVideo" in nodes.NODE_CLASS_MAPPINGS:
                img_start = first_frame if first_frame is not None else ref_image_1
                positive, latent = _call_core(
                    "MiniMaxH3ImageToVideo",
                    clip=clip,
                    vae=vae,
                    audio_vae=None,
                    first_frame=img_start,
                    last_frame=effective_last,
                    prompt=final_prompt,
                    width=w,
                    height=h,
                    length=length,
                )
            else:
                ref_dict = {}
                if ref_image_1 is not None:
                    ref_dict["ref_image_0"] = ref_image_1
                if ref_image_2 is not None:
                    ref_dict["ref_image_1"] = ref_image_2
                if ref_image_3 is not None:
                    ref_dict["ref_image_2"] = ref_image_3

                positive, latent = _call_core(
                    "MiniMaxH3ReferenceToVideo",
                    clip=clip,
                    vae=vae,
                    audio_vae=None,
                    ref_images=ref_dict if ref_dict else None,
                    prompt=final_prompt,
                    width=w,
                    height=h,
                    length=length,
                    ref_image_size="match",
                )

            (noise,) = _call_core("RandomNoise", noise_seed=seed)
            (guider,) = _call_core("BasicGuider", model=model, conditioning=positive)
            (sampler,) = _call_core("KSamplerSelect", sampler_name=sampler_name)
            (sigmas,) = _call_core("BasicScheduler", model=model, scheduler=scheduler, steps=steps, denoise=1.0)
            sampled_latent, _ = _call_core(
                "SamplerCustomAdvanced",
                noise=noise,
                guider=guider,
                sampler=sampler,
                sigmas=sigmas,
                latent_image=latent,
            )
            (raw_images,) = _call_core("VAEDecode", samples=sampled_latent, vae=vae)
            raw_images = raw_images.detach().cpu()

            if len(_RAW_VIDEO_CACHE) >= 2:
                _RAW_VIDEO_CACHE.pop(next(iter(_RAW_VIDEO_CACHE)))
            _RAW_VIDEO_CACHE[gen_key] = raw_images

        _LAST_RAW_FOR_NODE[nid] = raw_images

        matted_rgba, preview_files, src_w, src_h, scale = _run_matting_and_thumbs(
            nid, raw_images, cfg, external_mask=external_mask
        )

        # Save to disk history only when H3 produced new frames.
        if is_new_generation:
            _save_to_history(
                raw_images=raw_images,
                matted_rgba=matted_rgba,
                meta={
                    "asset_name": _slugify(cfg.get("asset_name", "character"), "character"),
                    "action_tag": _slugify(cfg.get("action_tag", "anim"), "anim"),
                    "prompt_preset": prompt_preset,
                    "prompt": final_prompt,
                    "seed": seed,
                },
                thumb_files=preview_files,
                src_w=src_w,
                src_h=src_h,
                scale=scale,
            )

        aligned_rgba, sheet_rgba, atlas = _build_from_state(matted_rgba, cfg)
        aligned_mask = aligned_rgba[..., 3]
        atlas_str = json.dumps(atlas, indent=2)
        fps = max(1, min(60, int(cfg.get("fps", 12))))

        loop_video = None
        if "CreateVideo" in nodes.NODE_CLASS_MAPPINGS:
            bg_prev = torch.tensor([0.14, 0.15, 0.18], dtype=torch.float32).view(1, 1, 1, 3)
            a = aligned_rgba[..., 3:4]
            rgb_prev = (aligned_rgba[..., :3] * a + bg_prev * (1.0 - a)).clamp(0.0, 1.0)
            (loop_video,) = _call_core("CreateVideo", images=rgb_prev, fps=fps)

        return {
            "ui": {
                "h3anim_one": [
                    {
                        "node_id": nid,
                        "total_frames": int(matted_rgba.shape[0]),
                        "preview_frames": preview_files,
                        "src_w": src_w,
                        "src_h": src_h,
                        "thumb_scale": scale,
                        "cache_bust": int(time.time() * 1000),
                    }
                ]
            },
            "result": (aligned_rgba, aligned_mask, sheet_rgba, loop_video, atlas_str, raw_images),
        }