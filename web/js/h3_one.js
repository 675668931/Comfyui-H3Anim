// Modified in the Simplified Chinese fork to translate the node interface and port labels.

import { app } from "../../scripts/app.js";
import { api } from "../../scripts/api.js";

// Translate display labels only. Preset keys and option values are saved in workflows.
const optionLabels = new Map(Object.entries({
    "Custom": "自定义",
    "Other": "其他",
    "8-Dir Walk": "八方向行走",
    "8-Dir Run": "八方向跑步",
    "4-Dir Idle": "四方向待机",
    "4-Dir Combat": "四方向战斗",
    "Interactions": "互动动作",
    "VN Portrait": "视觉小说立绘",
    "Custom (Use Prompt Box)": "自定义（手写提示词）",
    "Walk - Forward (S)": "行走 · 面向镜头（S）",
    "Walk - Forward-Right (SE)": "行走 · 面向右前（SE）",
    "Walk - Right (E)": "行走 · 面向右侧（E）",
    "Walk - Back-Right (NE)": "行走 · 面向右后（NE）",
    "Walk - Backward (N)": "行走 · 背向镜头（N）",
    "Walk - Back-Left (NW)": "行走 · 面向左后（NW）",
    "Walk - Left (W)": "行走 · 面向左侧（W）",
    "Walk - Forward-Left (SW)": "行走 · 面向左前（SW）",
    "Run - Forward (S)": "跑步 · 面向镜头（S）",
    "Run - Forward-Right (SE)": "跑步 · 面向右前（SE）",
    "Run - Right (E)": "跑步 · 面向右侧（E）",
    "Run - Back-Right (NE)": "跑步 · 面向右后（NE）",
    "Run - Backward (N)": "跑步 · 背向镜头（N）",
    "Run - Back-Left (NW)": "跑步 · 面向左后（NW）",
    "Run - Left (W)": "跑步 · 面向左侧（W）",
    "Run - Forward-Left (SW)": "跑步 · 面向左前（SW）",
    "Idle - Forward (S)": "待机 · 面向镜头（S）",
    "Idle - Right (E)": "待机 · 面向右侧（E）",
    "Idle - Backward (N)": "待机 · 背向镜头（N）",
    "Idle - Left (W)": "待机 · 面向左侧（W）",
    "Idle - Combat Guard": "待机 · 战斗戒备",
    "Idle - Looking Around": "待机 · 环顾四周",
    "Idle - Stretch & Relax": "待机 · 伸展放松",
    "Idle - Scratch Head": "待机 · 挠头",
    "Combat - Attack / Slash Forward (S)": "挥砍 · 面向镜头（S）",
    "Combat - Attack / Slash Right (E)": "挥砍 · 面向右侧（E）",
    "Combat - Attack / Slash Backward (N)": "挥砍 · 背向镜头（N）",
    "Combat - Attack / Slash Left (W)": "挥砍 · 面向左侧（W）",
    "Combat - Jump (Crouch-Leap-Land)": "跳跃（下蹲、起跳、落地）",
    "Combat - Dodge / Backstep": "闪避 / 后撤步",
    "Combat - Hurt / Flinch": "受击 / 畏缩",
    "Combat - Block / Parry": "格挡 / 招架",
    "Combat - Front Kick": "前踢",
    "Interact - Sit Idle Forward (S)": "坐姿待机 · 面向镜头（S）",
    "Interact - Sit Idle Right (E)": "坐姿待机 · 面向右侧（E）",
    "Interact - Stand Up / Sit Transition": "起身 / 坐姿切换",
    "Interact - Wave / Greet": "挥手打招呼",
    "Interact - Talk Forward (S)": "说话 · 面向镜头（S）",
    "Interact - Talk Right (E)": "说话 · 面向右侧（E）",
    "Interact - Pick Up / Inspect": "拾起并查看物品",
    "Interact - Check Smartphone": "查看手机",
    "Interact - Nod / Agree": "点头同意",
    "Interact - Shrug": "耸肩",
    "Interact - Clap": "鼓掌",
    "Interact - Bow / Thank": "鞠躬致谢",
    "Portrait - Shy Blush & Hair Tuck": "害羞脸红、拨头发",
    "Portrait - Warm Laugh": "开怀一笑",
    "Portrait - Surprised Startle": "惊讶 / 吓一跳",
    "Portrait - Thoughtful Sigh": "沉思叹气",
    "Portrait - Playful Wink": "俏皮眨眼",
    "Match Reference (Auto)": "跟随参考图（自动）",
    "Realistic Pixel Art (Daggerfall 2.5D)": "写实像素风（Daggerfall 2.5D）",
    "Crisp Pixel Art (Retro Sprite)": "锐利像素风（复古精灵图）",
    "Realistic Studio (Photoreal)": "写实棚拍（照片风格）",
    "2D Anime / VN Cel-Shaded": "二维动漫 / 视觉小说赛璐珞风",
    "Stylized 3D Character": "风格化 3D 角色",
    "Neutral Gray (#808080)": "中性灰（#808080）",
    "Green Screen (#00FF00)": "绿幕（#00FF00）",
    "Dark Studio (#202228)": "深色棚拍（#202228）",
    "White Studio (#FFFFFF)": "白色棚拍（#FFFFFF）",
    "none": "无",
    "none (use bg_mode keyer)": "无（使用色键抠图）",
    "simple": "简单（simple）",
    "normal": "常规（normal）",
}));
const optionLabel = (key) => optionLabels.get(key) ?? key;

const slotLabels = {
    ref_image_1: "参考图 1",
    ref_image_2: "参考图 2",
    ref_image_3: "参考图 3",
    first_frame: "首帧",
    last_frame: "尾帧",
    external_mask: "外部蒙版",
    frames_rgba: "透明帧（RGBA）",
    alpha_mask: "透明度蒙版",
    sprite_sheet: "精灵图",
    loop_video: "循环预览视频",
    atlas_json: "图集 JSON",
    raw_frames: "原始帧",
};

function localizeNodeSlots(node) {
    for (const slot of [...(node.inputs ?? []), ...(node.outputs ?? [])]) {
        if (Object.hasOwn(slotLabels, slot.name)) slot.localized_name = slotLabels[slot.name];
    }
}

function injectStyles() {
    if (document.getElementById("h3anim-one-styles")) return;
    const style = document.createElement("style");
    style.id = "h3anim-one-styles";
    style.textContent = `
        .h3a-root {
            display: flex; flex-direction: column; gap: 6px; padding: 8px;
            background: #12151d; border: 1px solid #2b3242; border-radius: 8px;
            color: #e2e8f0; font-family: system-ui, -apple-system, sans-serif;
            font-size: 11px; box-sizing: border-box; width: 100%; user-select: none;
        }
        .h3a-tabs {
            display: grid; grid-template-columns: repeat(5, 1fr); gap: 3px;
            background: #0b0d12; padding: 3px; border-radius: 6px; border: 1px solid #232836;
        }
        .h3a-tab {
            background: transparent; color: #94a3b8; border: none; border-radius: 4px;
            padding: 5px 4px; font-size: 11px; font-weight: 600; cursor: pointer;
        }
        .h3a-tab.active { background: #263147; color: #f8fafc; }
        .h3a-panel { display: none; flex-direction: column; gap: 6px; }
        .h3a-panel.active { display: flex; }
        .h3a-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
        .h3a-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
        .h3a-grid3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
        .h3a-field { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
        .h3a-lbl { font-size: 10px; color: #94a3b8; display: flex; justify-content: space-between; }
        .h3a-inp, .h3a-sel, .h3a-txt {
            background: #0b0d13; color: #f1f5f9; border: 1px solid #32394b;
            border-radius: 4px; padding: 4px 6px; font-size: 11px; width: 100%;
            box-sizing: border-box; font-family: inherit;
        }
        .h3a-txt { resize: vertical; min-height: 98px; line-height: 1.35; }
        .h3a-details {
            background: #0e1118; border: 1px solid #232938; border-radius: 5px; padding: 4px 7px;
        }
        .h3a-details > summary {
            cursor: pointer; font-weight: 600; color: #cbd5e1; padding: 2px 0;
            list-style: none; display: flex; align-items: center; gap: 5px;
        }
        .h3a-details > summary::before { content: "▸"; font-size: 10px; color: #64748b; }
        .h3a-details[open] > summary::before { content: "▾"; }
        .h3a-details-body { display: flex; flex-direction: column; gap: 6px; margin-top: 6px; }
        .h3a-btn {
            background: #232938; color: #eef2f7; border: 1px solid #394257;
            border-radius: 4px; padding: 4px 8px; font-size: 11px; cursor: pointer; line-height: 1.25;
        }
        .h3a-btn:hover { background: #2d3548; }
        .h3a-btn.primary { background: #244a7c; border-color: #3b6fb6; font-weight: 600; }
        .h3a-btn.green { background: #1e4d36; border-color: #2f7a55; font-weight: 600; }
        .h3a-btn.amber { background: #4a3518; border-color: #7c5826; }
        .h3a-btn.danger { background: #4b2226; border-color: #7b353c; }
        .h3a-footer {
            display: flex; justify-content: space-between; align-items: center; gap: 6px;
            padding-top: 5px; border-top: 1px solid #232836;
        }
        .h3a-strip {
            display: flex; gap: 4px; overflow-x: auto; padding: 4px;
            background: #0a0c11; border-radius: 4px; border: 1px solid #232836;
        }
        .h3a-hist-list {
            display: flex; flex-direction: column; gap: 5px; max-height: 410px; overflow-y: auto;
            padding: 4px; background: #0a0c11; border-radius: 5px; border: 1px solid #232836;
        }
        .h3a-hist-card {
            display: flex; gap: 8px; align-items: center; padding: 5px;
            background: #141925; border: 1px solid #2b3449; border-radius: 5px;
        }
        .h3a-range { width: 100%; accent-color: #60a5fa; cursor: pointer; }
    `;
    document.head.appendChild(style);
}

function buildViewerUrl(fileInfo, bust = 0) {
    const params = new URLSearchParams({
        filename: fileInfo.filename,
        subfolder: fileInfo.subfolder || "",
        type: fileInfo.type || "temp",
    });
    if (bust) params.set("t", String(bust));
    return api.apiURL(`/view?${params.toString()}`);
}

function pickMatch(items, keywords, fallback = "") {
    if (!Array.isArray(items) || !items.length) return fallback;
    for (const kw of keywords) {
        const hit = items.find((it) => it.toLowerCase().includes(kw));
        if (hit) return hit;
    }
    return items[0];
}

const ONE_NODES = new Map();
let OPTIONS_CACHE = null;

async function fetchOptions(force = false) {
    if (OPTIONS_CACHE && !force) return OPTIONS_CACHE;
    try {
        const r = await api.fetchApi("/h3anim/options");
        const data = await r.json();
        if (data.ok) OPTIONS_CACHE = data;
    } catch (e) {
        console.warn("[H3Anim] Failed to fetch options:", e);
    }
    return OPTIONS_CACHE || {
        unets: [], clips: [], vaes: [], loras: ["none"],
        bg_models: ["none (use bg_mode keyer)"], styles: {}, backdrops: {}, animations: {}, loop_rule_text: "",
    };
}

api.addEventListener("executed", (event) => {
    const detail = event?.detail;
    if (!detail) return;
    const nodeId = String(detail.node ?? detail.display_node ?? "");
    const info = detail.output?.h3anim_one?.[0];
    const fn = ONE_NODES.get(nodeId);
    if (fn && info) fn(info);
});

app.registerExtension({
    name: "H3Anim.OneNodeStudio",
    async nodeCreated(node) {
        if (node.comfyClass !== "H3AnimOneNode") return;
        injectStyles();
        localizeNodeSlots(node);

        const cfgWidget = node.widgets?.find((w) => w.name === "config_json");
        if (cfgWidget) {
            cfgWidget.type = "hidden";
            cfgWidget.computeSize = () => [0, -4];
        }

        let saved = {};
        try {
            saved = JSON.parse(cfgWidget?.value || "{}");
        } catch {
            saved = {};
        }

        const cfg = {
            asset_name: saved.asset_name || "clara",
            action_tag: saved.action_tag || "walk_right",
            name_style: saved.name_style || "words",
            export_root: saved.export_root || "H3Anim",
            unet_name: saved.unet_name || "",
            clip_name: saved.clip_name || "",
            video_vae_name: saved.video_vae_name || "",
            lora_name: saved.lora_name || "none",
            lora_strength: Number(saved.lora_strength ?? 1.0),
            mode: saved.mode || "Reference to Video (Ref2VA)",
            prompt_preset: saved.prompt_preset || "Walk - Right (E)",
            style_preset: saved.style_preset || "Realistic Pixel Art (Daggerfall 2.5D)",
            backdrop_preset: saved.backdrop_preset || "Neutral Gray (#808080)",
            loop_lock: saved.loop_lock !== false,
            hard_loop_fl2va: saved.hard_loop_fl2va !== false,
            prompt: saved.prompt || "",
            width: Number(saved.width ?? 768),
            height: Number(saved.height ?? 768),
            duration_sec: Number(saved.duration_sec ?? 2.0),
            exact_frames_override: Number(saved.exact_frames_override ?? 0),
            steps: Number(saved.steps ?? 8),
            sampler_name: saved.sampler_name || "res_multistep",
            scheduler: saved.scheduler || "simple",
            sparse_attention: saved.sparse_attention || "sla",
            sparse_keep_percent: Number(saved.sparse_keep_percent ?? 10.0),
            seed: Number(saved.seed ?? 123456),
            seed_locked: saved.seed_locked !== false,
            bg_removal_model: saved.bg_removal_model || "",
            bg_mode: saved.bg_mode || "auto_border",
            custom_hex: saved.custom_hex || "#808080",
            key_tolerance: Number(saved.key_tolerance ?? 0.14),
            edge_softness: Number(saved.edge_softness ?? 0.06),
            spill_suppression: Number(saved.spill_suppression ?? 0.65),
            protect_interior: saved.protect_interior !== false,
            alpha_erode_px: Number(saved.alpha_erode_px ?? 0),
            sequence: Array.isArray(saved.sequence) ? saved.sequence : [],
            fps: Number(saved.fps ?? 12),
            seam_blend_frames: Number(saved.seam_blend_frames ?? 0),
            stabilize_mode: saved.stabilize_mode || "foot_baseline_center",
            target_char_height: Number(saved.target_char_height ?? 0),
            cell_padding_px: Number(saved.cell_padding_px ?? 16),
            output_cell_size: Number(saved.output_cell_size ?? 0),
            columns: Number(saved.columns ?? 0),
            only_sheet_and_json: saved.only_sheet_and_json !== false,
            overwrite_export: saved.overwrite_export !== false,
            update_manifest: saved.update_manifest !== false,
            loop_anim: saved.loop_anim !== false,
            save_png_sequence: Boolean(saved.save_png_sequence ?? false),
            save_sprite_sheet: saved.save_sprite_sheet !== false,
            save_atlas_json: saved.save_atlas_json !== false,
        };

        const studio = {
            nodeId: String(node.id),
            images: [],
            thumbScale: 1.0,
            playing: true,
            playMode: "selected",
            bgView: "checker",
            onionSkin: false,
            showGuides: true,
            cursor: 0,
            lastClickedRaw: 0,
            activeSeqPos: 0,
            rafId: null,
            lastTick: 0,
            seamCanvas: document.createElement("canvas"),
        };
        studio.seamCanvas.width = 48;
        studio.seamCanvas.height = 48;

        const syncConfig = () => {
            if (cfgWidget) {
                cfgWidget.value = JSON.stringify(cfg);
            }
        };

        // Guarantee persistent serialization across ComfyUI reloads
        const origSerialize = node.onSerialize;
        node.onSerialize = function (o) {
            if (origSerialize) origSerialize.apply(this, arguments);
            o.h3anim_saved_cfg = cfg;
        };

        const origConfigure = node.onConfigure;
        node.onConfigure = function (o) {
            if (origConfigure) origConfigure.apply(this, arguments);
            localizeNodeSlots(this);
            if (this.title === "H3Anim One-Node Studio") this.title = "H3Anim 一站式动画工作台";
            if (o.h3anim_saved_cfg) {
                Object.assign(cfg, o.h3anim_saved_cfg);
                refreshUIFromConfig();
            }
        };

        const el = (tag, cls, text) => {
            const e = document.createElement(tag);
            if (cls) e.className = cls;
            if (text !== undefined) e.textContent = text;
            return e;
        };
        const stopKeys = (inp) => {
            ["keydown", "keyup", "keypress"].forEach((ev) => inp.addEventListener(ev, (e) => e.stopPropagation()));
            return inp;
        };
        const mkField = (labelText, inputEl, badgeEl = null) => {
            const f = el("div", "h3a-field");
            const l = el("div", "h3a-lbl");
            l.appendChild(el("span", "", labelText));
            if (badgeEl) l.appendChild(badgeEl);
            f.append(l, inputEl);
            return f;
        };
        const mkSelect = (items, current, onChange, labelFor = (value) => value) => {
            const s = stopKeys(el("select", "h3a-sel"));
            const fill = (list, cur) => {
                s.innerHTML = "";
                (list || []).forEach((it) => {
                    const [val, lbl] = Array.isArray(it) ? it : [it, labelFor(it)];
                    const o = el("option", "", lbl);
                    o.value = val;
                    if (val === cur) o.selected = true;
                    s.appendChild(o);
                });
            };
            fill(items, current);
            s.onchange = () => { onChange(s.value); syncConfig(); };
            s._fill = fill;
            return s;
        };
        const mkSlider = (min, max, step, val, onChange) => {
            const badge = el("span", "", String(val));
            const r = stopKeys(el("input", "h3a-range"));
            r.type = "range"; r.min = min; r.max = max; r.step = step; r.value = val;
            r.oninput = () => { badge.textContent = r.value; onChange(Number(r.value)); syncConfig(); };
            return { input: r, badge };
        };
        const mkChk = (lbl, key, onToggle) => {
            const w = el("label", "h3a-row"); w.style.cursor = "pointer";
            const c = el("input"); c.type = "checkbox"; c.checked = cfg[key];
            c.onchange = () => { cfg[key] = c.checked; if (onToggle) onToggle(c.checked); syncConfig(); };
            w.append(c, el("span", "", lbl));
            return { wrap: w, box: c };
        };

        const root = el("div", "h3a-root");
        const tabBar = el("div", "h3a-tabs");
        const panels = {};
        const tabBtns = {};
        const tabDefs = [
            ["gen", "⚡ 生成"],
            ["matte", "✂️ 抠图"],
            ["studio", "🎞️ 帧编辑"],
            ["export", "📦 导出"],
            ["history", "🕘 历史记录"],
        ];

        const switchTab = (key) => {
            Object.keys(panels).forEach((k) => {
                panels[k].classList.toggle("active", k === key);
                tabBtns[k].classList.toggle("active", k === key);
            });
            if (key === "history") refreshHistoryList();
        };
        tabDefs.forEach(([k, label], idx) => {
            const b = el("button", `h3a-tab ${idx === 0 ? "active" : ""}`, label);
            b.type = "button";
            b.onclick = () => switchTab(k);
            tabBtns[k] = b;
            tabBar.appendChild(b);
            panels[k] = el("div", `h3a-panel ${idx === 0 ? "active" : ""}`);
        });
        root.appendChild(tabBar);

        // Persistent Identity Bar
        const idBar = el("div", "h3a-grid3");
        const inpAsset = stopKeys(el("input", "h3a-inp")); inpAsset.value = cfg.asset_name;
        const inpAction = stopKeys(el("input", "h3a-inp")); inpAction.value = cfg.action_tag;
        const updatePathPreview = () => {
            const a = (cfg.asset_name || "character").trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "_") || "character";
            const act = (cfg.action_tag || "anim").trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "_") || "anim";
            if (expPathPreview) expPathPreview.textContent = `输出路径：${cfg.export_root}/${a}/${a}_${act}_sheet.png`;
        };
        const selNameStyle = mkSelect([["words", "方向全拼（walk_forward_right）"], ["compass", "方位缩写（walk_se）"]], cfg.name_style, (v) => {
            cfg.name_style = v;
            applyActionTagFromPreset(cfg.prompt_preset);
        });
        inpAsset.oninput = () => { cfg.asset_name = inpAsset.value; updatePathPreview(); syncConfig(); };
        inpAction.oninput = () => { cfg.action_tag = inpAction.value; updatePathPreview(); syncConfig(); };
        idBar.append(mkField("素材名称", inpAsset), mkField("动作标签", inpAction), mkField("标签格式", selNameStyle));
        root.appendChild(idBar);

        const applyActionTagFromPreset = (animName) => {
            const anim = OPTIONS_CACHE?.animations?.[animName];
            if (!anim) return;
            const slug = cfg.name_style === "compass" ? (anim.tag_compass || anim.tag_words) : (anim.tag_words || anim.tag_compass);
            if (slug) {
                cfg.action_tag = slug;
                inpAction.value = slug;
                updatePathPreview();
            }
        };

        const compilePromptFromUI = () => {
            if (!OPTIONS_CACHE) return;
            const anim = OPTIONS_CACHE.animations?.[cfg.prompt_preset];
            if (!anim || !anim.template) return;
            const st = OPTIONS_CACHE.styles?.[cfg.style_preset] || Object.values(OPTIONS_CACHE.styles || {})[0] || {};
            const bd = OPTIONS_CACHE.backdrops?.[cfg.backdrop_preset] || Object.values(OPTIONS_CACHE.backdrops || {})[0] || "";
            const loopRule = (cfg.loop_lock && anim.cyclic) ? (OPTIONS_CACHE.loop_rule_text || "") : "";
            const compiled = anim.template
                .replaceAll("{SUBJECT_TAG}", st.subject_tag || "character")
                .replaceAll("{STYLE_LINE}", st.style_line || "")
                .replaceAll("{DESC_STYLE}", st.desc_style || "")
                .replaceAll("{BACKDROP}", bd)
                .replaceAll("{LOOP_RULE}", loopRule)
                .replace(/  +/g, " ")
                .trim();
            cfg.prompt = compiled;
            txtPrompt.value = compiled;
            if (typeof anim.duration_sec === "number") {
                cfg.duration_sec = anim.duration_sec;
                inpDur.value = anim.duration_sec;
            }
            syncConfig();
        };

        // ================= TAB 1: GENERATE =================
        const pGen = panels.gen;
        const presetRow = el("div", "h3a-grid2");
        let animationGroups = new Map();
        const selCategory = mkSelect([], "", (category) => {
            const presets = animationGroups.get(category) || [];
            selPreset._fill(presets, presets[0]);
            if (presets.length) {
                cfg.prompt_preset = presets[0];
                applyActionTagFromPreset(cfg.prompt_preset);
                compilePromptFromUI();
            }
        }, optionLabel);
        const selPreset = mkSelect([], cfg.prompt_preset, (v) => {
            cfg.prompt_preset = v;
            applyActionTagFromPreset(v);
            compilePromptFromUI();
        }, optionLabel);
        selPreset.style.flex = "1";
        const btnReloadJSON = el("button", "h3a-btn", "🔄 重载预设"); btnReloadJSON.type = "button";
        const presetControls = el("div", "h3a-row");
        presetControls.append(selPreset, btnReloadJSON);
        presetRow.append(mkField("动作分类", selCategory), mkField("动作预设", presetControls));

        const injectGrid = el("div", "h3a-grid2");
        const selStyle = mkSelect([], cfg.style_preset, (v) => { cfg.style_preset = v; compilePromptFromUI(); }, optionLabel);
        const selBackdrop = mkSelect([], cfg.backdrop_preset, (v) => { cfg.backdrop_preset = v; compilePromptFromUI(); }, optionLabel);
        injectGrid.append(mkField("画面风格", selStyle), mkField("背景预设", selBackdrop));

        const txtPrompt = stopKeys(el("textarea", "h3a-txt"));
        txtPrompt.value = cfg.prompt;
        txtPrompt.oninput = () => { cfg.prompt = txtPrompt.value; syncConfig(); };

        const loopRow = el("div", "h3a-row");
        const chkLoopLock = mkChk("循环约束（首尾姿势一致）", "loop_lock", () => compilePromptFromUI());
        const chkHardLoop = mkChk("FL2VA 首帧兼作尾帧（未接尾帧时）", "hard_loop_fl2va");
        loopRow.append(chkLoopLock.wrap, chkHardLoop.wrap);

        const quickGrid = el("div", "h3a-grid3");
        const inpW = stopKeys(el("input", "h3a-inp")); inpW.type = "number"; inpW.step = 32; inpW.value = cfg.width;
        inpW.onchange = () => { cfg.width = Number(inpW.value) || 768; syncConfig(); };
        const inpH = stopKeys(el("input", "h3a-inp")); inpH.type = "number"; inpH.step = 32; inpH.value = cfg.height;
        inpH.onchange = () => { cfg.height = Number(inpH.value) || 768; syncConfig(); };
        const inpDur = stopKeys(el("input", "h3a-inp")); inpDur.type = "number"; inpDur.step = 0.1; inpDur.value = cfg.duration_sec;
        inpDur.onchange = () => { cfg.duration_sec = Number(inpDur.value) || 2.0; syncConfig(); };
        quickGrid.append(mkField("宽度", inpW), mkField("高度", inpH), mkField("时长（秒）", inpDur));

        const seedRow = el("div", "h3a-row");
        const inpSeed = stopKeys(el("input", "h3a-inp")); inpSeed.type = "number"; inpSeed.value = cfg.seed; inpSeed.style.flex = "1";
        inpSeed.onchange = () => { cfg.seed = Number(inpSeed.value) || 0; syncConfig(); };
        const btnDice = el("button", "h3a-btn", "🎲 随机"); btnDice.type = "button";
        btnDice.onclick = () => { cfg.seed = Math.floor(Math.random() * 1e14); inpSeed.value = cfg.seed; syncConfig(); };
        const btnLockSeed = el("button", `h3a-btn ${cfg.seed_locked ? "green" : ""}`, cfg.seed_locked ? "🔒 固定" : "🔓 自动");
        btnLockSeed.type = "button";
        btnLockSeed.onclick = () => {
            cfg.seed_locked = !cfg.seed_locked;
            btnLockSeed.textContent = cfg.seed_locked ? "🔒 固定" : "🔓 自动";
            btnLockSeed.classList.toggle("green", cfg.seed_locked);
            syncConfig();
        };
        seedRow.append(el("span", "", "随机种子："), inpSeed, btnDice, btnLockSeed);

        const detModels = el("details", "h3a-details");
        detModels.appendChild(el("summary", "", "模型（UNET / CLIP / VAE / LoRA）"));
        const detModelsBody = el("div", "h3a-details-body");
        const selMode = mkSelect([["Reference to Video (Ref2VA)", "参考图生成视频（Ref2VA）"], ["Image to Video (FL2VA)", "首尾帧生成视频（FL2VA）"]], cfg.mode, (v) => cfg.mode = v);
        const selUnet = mkSelect([], cfg.unet_name, (v) => cfg.unet_name = v);
        const selClip = mkSelect([], cfg.clip_name, (v) => cfg.clip_name = v);
        const selVae = mkSelect([], cfg.video_vae_name, (v) => cfg.video_vae_name = v);
        const selLora = mkSelect(["none"], cfg.lora_name, (v) => cfg.lora_name = v, optionLabel);
        const sldLora = mkSlider(-2, 2, 0.05, cfg.lora_strength, (v) => cfg.lora_strength = v);
        const loraGrid = el("div", "h3a-grid2");
        loraGrid.append(mkField("LoRA", selLora), mkField("LoRA 强度", sldLora.input, sldLora.badge));
        detModelsBody.append(mkField("H3 生成模式", selMode), mkField("扩散模型（UNET）", selUnet), mkField("文本编码器（CLIP）", selClip), mkField("视频 VAE", selVae), loraGrid);
        detModels.appendChild(detModelsBody);

        const detSamp = el("details", "h3a-details");
        detSamp.appendChild(el("summary", "", "采样与注意力（步数 / 稀疏注意力 / 帧数）"));
        const detSampBody = el("div", "h3a-details-body");
        const sampGrid1 = el("div", "h3a-grid3");
        const inpSteps = stopKeys(el("input", "h3a-inp")); inpSteps.type = "number"; inpSteps.value = cfg.steps;
        inpSteps.onchange = () => { cfg.steps = Number(inpSteps.value) || 8; syncConfig(); };
        const selSamp = mkSelect(["res_multistep", "euler", "uni_pc", "dpmpp_2m", "lcm"], cfg.sampler_name, (v) => cfg.sampler_name = v);
        const selSched = mkSelect(["simple", "normal", "karras", "beta"], cfg.scheduler, (v) => cfg.scheduler = v, optionLabel);
        sampGrid1.append(mkField("采样步数", inpSteps), mkField("采样器", selSamp), mkField("调度器", selSched));

        const sampGrid2 = el("div", "h3a-grid3");
        const selSparse = mkSelect(["sla", "vsa", "sol-attn", ["none", "关闭"]], cfg.sparse_attention, (v) => cfg.sparse_attention = v);
        const inpKeep = stopKeys(el("input", "h3a-inp")); inpKeep.type = "number"; inpKeep.step = 0.5; inpKeep.value = cfg.sparse_keep_percent;
        inpKeep.onchange = () => { cfg.sparse_keep_percent = Number(inpKeep.value) || 10; syncConfig(); };
        const inpExact = stopKeys(el("input", "h3a-inp")); inpExact.type = "number"; inpExact.value = cfg.exact_frames_override;
        inpExact.onchange = () => { cfg.exact_frames_override = Number(inpExact.value) || 0; syncConfig(); };
        sampGrid2.append(mkField("稀疏注意力", selSparse), mkField("保留比例（%）", inpKeep), mkField("指定帧数（0 为自动）", inpExact));
        detSampBody.append(sampGrid1, sampGrid2);
        detSamp.appendChild(detSampBody);

        pGen.append(presetRow, injectGrid, mkField("提示词（可编辑）", txtPrompt), loopRow, quickGrid, seedRow, detModels, detSamp);

        // ================= TAB 2: MATTE =================
        const pMatte = panels.matte;
        const selBgModel = mkSelect(["none (use bg_mode keyer)"], cfg.bg_removal_model, (v) => cfg.bg_removal_model = v, optionLabel);
        const bgGrid = el("div", "h3a-grid2");
        const selBgMode = mkSelect([
            ["auto_border", "自动取样边缘底色"], ["gray_studio", "灰色棚拍背景"], ["green_screen", "绿幕"],
            ["magenta_screen", "品红幕"], ["blue_screen", "蓝幕"], ["white", "白色"],
            ["black", "黑色"], ["custom_hex", "自定义色值（HEX）"], ["none (keep RGB)", "关闭色键（保留原色）"],
        ], cfg.bg_mode, (v) => cfg.bg_mode = v);
        const inpHex = stopKeys(el("input", "h3a-inp")); inpHex.value = cfg.custom_hex;
        inpHex.onchange = () => { cfg.custom_hex = inpHex.value; syncConfig(); };
        bgGrid.append(mkField("色键模式（备用）", selBgMode), mkField("自定义色值（HEX）", inpHex));

        const detRefine = el("details", "h3a-details");
        detRefine.open = true;
        detRefine.appendChild(el("summary", "", "边缘细化与溢色抑制"));
        const detRefBody = el("div", "h3a-details-body");
        const sldTol = mkSlider(0.01, 0.60, 0.01, cfg.key_tolerance, (v) => cfg.key_tolerance = v);
        const sldSoft = mkSlider(0.00, 0.30, 0.01, cfg.edge_softness, (v) => cfg.edge_softness = v);
        const sldSpill = mkSlider(0.00, 1.00, 0.05, cfg.spill_suppression, (v) => cfg.spill_suppression = v);
        const sldErode = mkSlider(-4, 6, 1, cfg.alpha_erode_px, (v) => cfg.alpha_erode_px = v);
        const chkProt = mkChk("保护主体内部高光（从边缘识别背景）", "protect_interior");
        detRefBody.append(
            mkField("色键容差", sldTol.input, sldTol.badge),
            mkField("边缘柔化", sldSoft.input, sldSoft.badge),
            mkField("去溢色 / 去光晕", sldSpill.input, sldSpill.badge),
            mkField("透明度蒙版腐蚀 / 膨胀（像素）", sldErode.input, sldErode.badge),
            chkProt.wrap
        );
        detRefine.appendChild(detRefBody);
        const btnRematteNow = el("button", "h3a-btn primary", "✂️ 对缓存视频重新抠图");
        btnRematteNow.type = "button";
        pMatte.append(mkField("AI 抠图模型（BiRefNet）", selBgModel), bgGrid, detRefine, btnRematteNow);

        // ================= TAB 3: STUDIO =================
        const pStudio = panels.studio;
        const bgStyles = {
            checker: "repeating-conic-gradient(#272c38 0% 25%, #1b1f29 0% 50%) 50% / 16px 16px",
            dark: "#111318", light: "#d4d8e0", green: "#16a34a",
        };
        const viewport = el("div");
        viewport.style.cssText = `
            position: relative; width: 100%; height: 225px; background: ${bgStyles[studio.bgView]};
            border-radius: 6px; overflow: hidden; border: 1px solid #2b3242;
            display: flex; align-items: center; justify-content: center;
        `;
        const canvas = el("canvas"); canvas.width = 384; canvas.height = 384;
        canvas.style.cssText = "max-width: 100%; max-height: 100%; object-fit: contain;";
        const ctx = canvas.getContext("2d");

        const hud = el("div");
        hud.style.cssText = "position:absolute;top:6px;left:6px;right:6px;display:flex;justify-content:space-between;pointer-events:none;font-size:10px;";
        const hudLeft = el("span", "", "请先生成视频，或从历史记录加载");
        hudLeft.style.cssText = "background:rgba(0,0,0,0.72);padding:2px 6px;border-radius:4px;";
        const hudRight = el("span", "", "");
        hudRight.style.cssText = "background:rgba(0,0,0,0.72);padding:2px 6px;border-radius:4px;color:#86efac;";
        hud.append(hudLeft, hudRight);
        viewport.append(canvas, hud);

        const tBar = el("div", "h3a-row");
        const btnPlay = el("button", "h3a-btn primary", "⏸"); btnPlay.type = "button";
        const btnPrev = el("button", "h3a-btn", "◀"); btnPrev.type = "button";
        const btnNext = el("button", "h3a-btn", "▶"); btnNext.type = "button";
        btnPlay.title = "播放 / 暂停";
        btnPrev.title = "上一帧";
        btnNext.title = "下一帧";
        const selPlayMode = mkSelect([["selected", "循环播放：当前序列"], ["pingpong", "往返播放"], ["all", "循环播放：全部帧"]], studio.playMode, (v) => { studio.playMode = v; studio.cursor = 0; });
        selPlayMode.style.width = "auto";
        const inpFps = stopKeys(el("input", "h3a-inp")); inpFps.type = "number"; inpFps.value = cfg.fps; inpFps.style.width = "40px";
        inpFps.onchange = () => { cfg.fps = Math.max(1, Math.min(60, Number(inpFps.value) || 12)); syncConfig(); };
        const selSeamBlend = mkSelect([["0", "接缝混合：0 帧"], ["1", "接缝混合：1 帧"], ["2", "接缝混合：2 帧"]], String(cfg.seam_blend_frames), (v) => {
            cfg.seam_blend_frames = Number(v) || 0;
            if (selSeamBlendExp) selSeamBlendExp.value = String(cfg.seam_blend_frames);
            syncConfig();
        });
        selSeamBlend.style.width = "auto";
        const btnOnion = el("button", "h3a-btn", "🧅"); btnOnion.type = "button";
        btnOnion.title = "洋葱皮（叠加首帧和上一帧）";
        const btnGuides = el("button", "h3a-btn green", "┼"); btnGuides.type = "button";
        btnGuides.title = "显示 / 隐藏对齐辅助线";
        const selViewBg = mkSelect([["checker", "棋盘格"], ["dark", "深色"], ["light", "浅色"], ["green", "绿色"]], studio.bgView, (v) => {
            studio.bgView = v; viewport.style.background = bgStyles[v];
        });
        selViewBg.style.width = "auto";
        tBar.append(btnPlay, btnPrev, btnNext, selPlayMode, el("span", "", "帧率："), inpFps, selSeamBlend, btnOnion, btnGuides, selViewBg);

        const sBar = el("div", "h3a-row");
        const btnAutoLoop = el("button", "h3a-btn primary", "✨ 自动选取循环帧"); btnAutoLoop.type = "button";
        const btnS1 = el("button", "h3a-btn", "逐帧取样"); btnS1.type = "button";
        const btnS2 = el("button", "h3a-btn", "每 2 帧取 1 帧"); btnS2.type = "button";
        const btnS3 = el("button", "h3a-btn", "每 3 帧取 1 帧"); btnS3.type = "button";
        const btnRev = el("button", "h3a-btn", "⇄ 倒序"); btnRev.type = "button";
        const btnPing = el("button", "h3a-btn", "🔁 补充倒放帧"); btnPing.type = "button";
        const btnAll = el("button", "h3a-btn", "全选"); btnAll.type = "button";
        const btnClr = el("button", "h3a-btn", "清空"); btnClr.type = "button";
        sBar.append(btnAutoLoop, btnS1, btnS2, btnS3, btnRev, btnPing, btnAll, btnClr);

        const rawStrip = el("div", "h3a-strip"); rawStrip.style.minHeight = "64px";
        const detSeq = el("details", "h3a-details"); detSeq.open = true;
        const seqSummary = el("summary", "", "当前序列（0 帧）");
        detSeq.appendChild(seqSummary);
        const detSeqBody = el("div", "h3a-details-body");
        const seqTools = el("div", "h3a-row");
        const btnMvL = el("button", "h3a-btn", "◀ 前移"); btnMvL.type = "button";
        const btnMvR = el("button", "h3a-btn", "后移 ▶"); btnMvR.type = "button";
        const btnDup = el("button", "h3a-btn green", "＋ 复制帧"); btnDup.type = "button";
        const btnDrop = el("button", "h3a-btn danger", "✕ 移除帧"); btnDrop.type = "button";
        const btnNxL = el("button", "h3a-btn", "←X"); btnNxL.type = "button";
        const btnNxR = el("button", "h3a-btn", "X→"); btnNxR.type = "button";
        const btnNyU = el("button", "h3a-btn", "↑Y"); btnNyU.type = "button";
        const btnNyD = el("button", "h3a-btn", "Y↓"); btnNyD.type = "button";
        const btnN0 = el("button", "h3a-btn", "0,0"); btnN0.type = "button";
        btnN0.title = "重置当前帧偏移";
        seqTools.append(btnMvL, btnMvR, btnDup, btnDrop, btnNxL, btnNxR, btnNyU, btnNyD, btnN0);
        const seqStrip = el("div", "h3a-strip"); seqStrip.style.minHeight = "48px";
        detSeqBody.append(seqTools, seqStrip);
        detSeq.appendChild(detSeqBody);

        pStudio.append(viewport, tBar, sBar, el("div", "h3a-lbl", "原始帧 · 单击选择或取消 · Shift＋单击连续选帧 · Alt＋单击跳转预览"), rawStrip, detSeq);

        // ================= TAB 4: EXPORT =================
        const pExport = panels.export;
        const stabGrid = el("div", "h3a-grid2");
        const selStab = mkSelect([
            ["foot_baseline_center", "脚底基线 + 躯干居中"],
            ["bbox_center", "包围框 + 躯干居中"],
            ["none (original framing)", "关闭（保留原构图）"],
        ], cfg.stabilize_mode, (v) => cfg.stabilize_mode = v);
        const inpTargetH = stopKeys(el("input", "h3a-inp")); inpTargetH.type = "number"; inpTargetH.step = 16; inpTargetH.value = cfg.target_char_height;
        inpTargetH.onchange = () => { cfg.target_char_height = Math.max(0, Number(inpTargetH.value) || 0); syncConfig(); };
        stabGrid.append(mkField("画面稳定 / 对齐锚点", selStab), mkField("角色目标高度（像素，0 为原高）", inpTargetH));

        const expGrid = el("div", "h3a-grid3");
        const inpPad = stopKeys(el("input", "h3a-inp")); inpPad.type = "number"; inpPad.value = cfg.cell_padding_px;
        inpPad.onchange = () => { cfg.cell_padding_px = Number(inpPad.value) || 0; syncConfig(); };
        const inpCell = stopKeys(el("input", "h3a-inp")); inpCell.type = "number"; inpCell.step = 32; inpCell.value = cfg.output_cell_size;
        inpCell.onchange = () => { cfg.output_cell_size = Number(inpCell.value) || 0; syncConfig(); };
        const inpCols = stopKeys(el("input", "h3a-inp")); inpCols.type = "number"; inpCols.value = cfg.columns;
        inpCols.onchange = () => { cfg.columns = Number(inpCols.value) || 0; syncConfig(); };
        expGrid.append(mkField("留白（像素）", inpPad), mkField("方形单元格边长（0 为自动）", inpCell), mkField("列数（0 为自动）", inpCols));

        const expGrid2 = el("div", "h3a-grid2");
        const inpRoot = stopKeys(el("input", "h3a-inp")); inpRoot.value = cfg.export_root;
        inpRoot.oninput = () => { cfg.export_root = inpRoot.value; updatePathPreview(); syncConfig(); };
        const selSeamBlendExp = mkSelect([["0", "关闭（0 帧）"], ["1", "轻度（1 帧）"], ["2", "平滑（2 帧）"]], String(cfg.seam_blend_frames), (v) => {
            cfg.seam_blend_frames = Number(v) || 0;
            selSeamBlend.value = String(cfg.seam_blend_frames);
            syncConfig();
        });
        expGrid2.append(mkField("输出根目录", inpRoot), mkField("循环接缝混合", selSeamBlendExp));

        const expPathPreview = el("div", "", "");
        expPathPreview.style.cssText = "font-size:10px;color:#86efac;background:#0b0e14;padding:4px 6px;border-radius:4px;border:1px solid #222a38;";
        updatePathPreview();

        const chkOnlySheet = mkChk("仅导出精灵图和图集 JSON（跳过单帧 PNG）", "only_sheet_and_json", (on) => {
            seqOptWrap.style.opacity = on ? "0.4" : "1.0";
            seqOptWrap.style.pointerEvents = on ? "none" : "auto";
        });
        const chkOverwrite = mkChk("覆盖同名动作文件（不添加 _0001 后缀）", "overwrite_export");
        const chkManifest = mkChk("更新汇总清单 <asset>_animations.json", "update_manifest");
        const chkLoopFlag = mkChk("在 animations.json 中标记为循环播放", "loop_anim");

        const seqOptRow = el("div", "h3a-row");
        const chkSeq = mkChk("单帧 PNG", "save_png_sequence");
        const chkSheet = mkChk("精灵图", "save_sprite_sheet");
        const chkAtlas = mkChk("图集 JSON", "save_atlas_json");
        seqOptRow.append(chkSeq.wrap, chkSheet.wrap, chkAtlas.wrap);
        const seqOptWrap = seqOptRow;
        if (cfg.only_sheet_and_json) { seqOptWrap.style.opacity = "0.4"; seqOptWrap.style.pointerEvents = "none"; }

        const expBtns = el("div", "h3a-row");
        const btnExportNow = el("button", "h3a-btn green", "💾 导出精灵图和 JSON"); btnExportNow.type = "button";
        const btnExportMirrored = el("button", "h3a-btn primary", "⇄ 导出镜像副本"); btnExportMirrored.type = "button";
        const btnSyncComfy = el("button", "h3a-btn amber", "🔄 运行并同步下游节点"); btnSyncComfy.type = "button";
        expBtns.append(btnExportNow, btnExportMirrored, btnSyncComfy);

        pExport.append(stabGrid, expGrid, expGrid2, expPathPreview, chkOnlySheet.wrap, seqOptRow, chkOverwrite.wrap, chkManifest.wrap, chkLoopFlag.wrap, expBtns);

        // ================= TAB 5: HISTORY =================
        const pHistory = panels.history;
        const histTop = el("div", "h3a-row"); histTop.style.justifyContent = "space-between";
        const btnHistRefresh = el("button", "h3a-btn", "🔄 刷新"); btnHistRefresh.type = "button";
        const btnHistClear = el("button", "h3a-btn danger", "🗑 清空历史记录"); btnHistClear.type = "button";
        const histTopR = el("div", "h3a-row"); histTopR.append(btnHistRefresh, btnHistClear);
        histTop.append(el("span", "", "最近生成"), histTopR);
        const histList = el("div", "h3a-hist-list");
        pHistory.append(histTop, histList);

        root.append(pGen, pMatte, pStudio, pExport, pHistory);

        // Footer
        const footer = el("div", "h3a-footer");
        const statusTxt = el("span"); statusTxt.style.cssText = "font-size:10px;color:#94a3b8;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
        statusTxt.textContent = "就绪。";
        const footBtns = el("div", "h3a-row");
        const btnFootRun = el("button", "h3a-btn primary", "▶ 生成"); btnFootRun.type = "button";
        const btnFootExp = el("button", "h3a-btn green", "💾 导出"); btnFootExp.type = "button";
        footBtns.append(btnFootRun, btnFootExp);
        footer.append(statusTxt, footBtns);
        root.appendChild(footer);

        // Refresh DOM elements from internal config
        const refreshUIFromConfig = () => {
            inpAsset.value = cfg.asset_name;
            inpAction.value = cfg.action_tag;
            selNameStyle.value = cfg.name_style;
            const selectedCategory = [...animationGroups].find(([, presets]) => presets.includes(cfg.prompt_preset))?.[0];
            if (selectedCategory) {
                selCategory.value = selectedCategory;
                selPreset._fill(animationGroups.get(selectedCategory), cfg.prompt_preset);
            } else {
                selPreset.value = cfg.prompt_preset;
            }
            selStyle.value = cfg.style_preset;
            selBackdrop.value = cfg.backdrop_preset;
            txtPrompt.value = cfg.prompt;
            inpW.value = cfg.width;
            inpH.value = cfg.height;
            inpDur.value = cfg.duration_sec;
            inpSeed.value = cfg.seed;
            btnLockSeed.textContent = cfg.seed_locked ? "🔒 固定" : "🔓 自动";
            btnLockSeed.classList.toggle("green", cfg.seed_locked);
            selMode.value = cfg.mode;
            selUnet.value = cfg.unet_name;
            selClip.value = cfg.clip_name;
            selVae.value = cfg.video_vae_name;
            selLora.value = cfg.lora_name;
            sldLora.input.value = cfg.lora_strength;
            sldLora.badge.textContent = cfg.lora_strength;
            inpSteps.value = cfg.steps;
            selSamp.value = cfg.sampler_name;
            selSched.value = cfg.scheduler;
            selSparse.value = cfg.sparse_attention;
            inpKeep.value = cfg.sparse_keep_percent;
            inpExact.value = cfg.exact_frames_override;
            selBgModel.value = cfg.bg_removal_model;
            selBgMode.value = cfg.bg_mode;
            inpHex.value = cfg.custom_hex;
            sldTol.input.value = cfg.key_tolerance; sldTol.badge.textContent = cfg.key_tolerance;
            sldSoft.input.value = cfg.edge_softness; sldSoft.badge.textContent = cfg.edge_softness;
            sldSpill.input.value = cfg.spill_suppression; sldSpill.badge.textContent = cfg.spill_suppression;
            sldErode.input.value = cfg.alpha_erode_px; sldErode.badge.textContent = cfg.alpha_erode_px;
            chkProt.box.checked = cfg.protect_interior;
            inpFps.value = cfg.fps;
            selSeamBlend.value = String(cfg.seam_blend_frames);
            selSeamBlendExp.value = String(cfg.seam_blend_frames);
            selStab.value = cfg.stabilize_mode;
            inpTargetH.value = cfg.target_char_height;
            inpPad.value = cfg.cell_padding_px;
            inpCell.value = cfg.output_cell_size;
            inpCols.value = cfg.columns;
            inpRoot.value = cfg.export_root;
            chkOnlySheet.box.checked = cfg.only_sheet_and_json;
            chkOverwrite.box.checked = cfg.overwrite_export;
            chkManifest.box.checked = cfg.update_manifest;
            chkLoopFlag.box.checked = cfg.loop_anim;
            chkSeq.box.checked = cfg.save_png_sequence;
            chkSheet.box.checked = cfg.save_sprite_sheet;
            chkAtlas.box.checked = cfg.save_atlas_json;
            updatePathPreview();
        };

        // --- Seam % Calculator ---
        let lastSeamText = "";
        const computeSeamScore = () => {
            if (cfg.sequence.length < 2 || !studio.images.length) { lastSeamText = ""; return; }
            const imA = studio.images[cfg.sequence[0].idx];
            const imB = studio.images[cfg.sequence[cfg.sequence.length - 1].idx];
            if (!imA?.complete || !imB?.complete || !imA.naturalWidth || !imB.naturalWidth) { lastSeamText = ""; return; }
            const sctx = studio.seamCanvas.getContext("2d", { willReadFrequently: true });
            sctx.clearRect(0, 0, 48, 48);
            sctx.drawImage(imA, 0, 0, 48, 48);
            const dA = sctx.getImageData(0, 0, 48, 48).data;
            sctx.clearRect(0, 0, 48, 48);
            sctx.drawImage(imB, 0, 0, 48, 48);
            const dB = sctx.getImageData(0, 0, 48, 48).data;

            let diff = 0, cnt = 0;
            for (let i = 0; i < dA.length; i += 4) {
                if (dA[i + 3] > 20 || dB[i + 3] > 20) {
                    diff += Math.abs(dA[i] - dB[i]) + Math.abs(dA[i + 1] - dB[i + 1]) + Math.abs(dA[i + 2] - dB[i + 2]) + Math.abs(dA[i + 3] - dB[i + 3]);
                    cnt += 4;
                }
            }
            if (!cnt) { lastSeamText = ""; return; }
            const pct = Math.max(0, Math.min(100, Math.round(100 - (diff / (cnt * 255)) * 100 * 2.2)));
            lastSeamText = `首尾相似度：${pct}%`;
        };

        // --- Options & History Loaders ---
        const populateOptions = async (force = false) => {
            const opts = await fetchOptions(force);
            if (!cfg.unet_name) cfg.unet_name = pickMatch(opts.unets, ["10eros", "ref2va", "minimax_h3", "h3"]);
            if (!cfg.clip_name) cfg.clip_name = pickMatch(opts.clips, ["qwen3vl", "minimax"]);
            if (!cfg.video_vae_name) cfg.video_vae_name = pickMatch(opts.vaes, ["minimax_h3_video_vae", "video_vae"]);
            if (!cfg.bg_removal_model) cfg.bg_removal_model = pickMatch(opts.bg_models, ["birefnet", "lucida"], "none (use bg_mode keyer)");

            selUnet._fill(opts.unets, cfg.unet_name);
            selClip._fill(opts.clips, cfg.clip_name);
            selVae._fill(opts.vaes, cfg.video_vae_name);
            selLora._fill(opts.loras, cfg.lora_name);
            selBgModel._fill(opts.bg_models, cfg.bg_removal_model);

            const animKeys = Object.keys(opts.animations || {});
            const styleKeys = Object.keys(opts.styles || {});
            const bdKeys = Object.keys(opts.backdrops || {});

            if (!animKeys.includes(cfg.prompt_preset) && animKeys.length) cfg.prompt_preset = animKeys[1] || animKeys[0];
            if (!styleKeys.includes(cfg.style_preset) && styleKeys.length) cfg.style_preset = styleKeys[0];
            if (!bdKeys.includes(cfg.backdrop_preset) && bdKeys.length) cfg.backdrop_preset = bdKeys[0];

            animationGroups = new Map();
            animKeys.forEach((key) => {
                const category = opts.animations[key]?.category || "Other";
                if (!animationGroups.has(category)) animationGroups.set(category, []);
                animationGroups.get(category).push(key);
            });
            const selectedCategory = opts.animations[cfg.prompt_preset]?.category || "Other";
            selCategory._fill([...animationGroups.keys()], selectedCategory);
            selPreset._fill(animationGroups.get(selectedCategory) || [], cfg.prompt_preset);
            selStyle._fill(styleKeys, cfg.style_preset);
            selBackdrop._fill(bdKeys, cfg.backdrop_preset);

            if (!cfg.prompt) compilePromptFromUI();
            refreshUIFromConfig();
            syncConfig();
        };
        populateOptions();

        const refreshHistoryList = async () => {
            histList.innerHTML = "<div style='color:#94a3b8;padding:8px;'>正在读取本地历史记录…</div>";
            try {
                const r = await api.fetchApi("/h3anim/history");
                const d = await r.json();
                const items = d.items || [];
                histList.innerHTML = "";
                if (!items.length) {
                    histList.innerHTML = "<div style='color:#64748b;padding:12px;text-align:center;'>暂无本地生成记录。</div>";
                    return;
                }
                items.forEach((it) => {
                    const card = el("div", "h3a-hist-card");
                    const img = el("img");
                    img.src = buildViewerUrl({ filename: it.thumb_file, subfolder: "h3anim_history", type: "temp" });
                    img.style.cssText = "width:52px;height:52px;object-fit:contain;background:#0a0c11;border-radius:4px;";
                    const info = el("div"); info.style.cssText = "flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;";
                    const title = el("div", "", `${it.asset_name} / ${it.action_tag}`);
                    title.style.cssText = "font-weight:600;color:#f1f5f9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";
                    const sub = el("div", "", `${it.frames} 帧（${it.width}×${it.height}） · 种子 ${it.seed} • ${it.created_at}`);
                    sub.style.cssText = "font-size:10px;color:#94a3b8;";
                    const pLbl = el("div", "", optionLabel(it.prompt_preset || "Custom")); pLbl.style.cssText = "font-size:10px;color:#93c5fd;";
                    info.append(title, sub, pLbl);

                    const btnLoad = el("button", "h3a-btn primary", "加载"); btnLoad.type = "button";
                    btnLoad.onclick = async () => {
                        statusTxt.textContent = `正在从缓存读取 ${it.asset_name}/${it.action_tag}…`;
                        const resp = await api.fetchApi("/h3anim/history_load", {
                            method: "POST", headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ node_id: studio.nodeId, history_id: it.id, config: cfg }),
                        });
                        const res = await resp.json();
                        if (res.ok) {
                            if (res.meta) {
                                cfg.asset_name = res.meta.asset_name || cfg.asset_name;
                                cfg.action_tag = res.meta.action_tag || cfg.action_tag;
                                cfg.prompt = res.meta.prompt || cfg.prompt;
                                cfg.seed = res.meta.seed ?? cfg.seed;
                                refreshUIFromConfig();
                            }
                            cfg.sequence = [];
                            loadPreviewInfo(res, true);
                            statusTxt.textContent = `✅ 已从缓存加载 ${it.asset_name}/${it.action_tag}`;
                        } else {
                            statusTxt.textContent = `加载历史记录失败：${res.error}`;
                        }
                    };
                    const btnDelH = el("button", "h3a-btn danger", "✕"); btnDelH.type = "button";
                    btnDelH.title = "删除此记录";
                    btnDelH.onclick = async () => {
                        await api.fetchApi("/h3anim/history_delete", {
                            method: "POST", headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ history_id: it.id }),
                        });
                        refreshHistoryList();
                    };
                    card.append(img, info, btnLoad, btnDelH);
                    histList.appendChild(card);
                });
            } catch (e) {
                const message = el("div", "", `读取历史记录失败：${e}`);
                message.style.cssText = "color:#fca5a5;padding:8px;";
                histList.replaceChildren(message);
            }
        };

        btnHistRefresh.onclick = refreshHistoryList;
        btnHistClear.onclick = async () => {
            await api.fetchApi("/h3anim/history_delete", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ history_id: "__ALL__" }),
            });
            refreshHistoryList();
        };

        btnReloadJSON.onclick = async () => {
            await populateOptions(true);
            compilePromptFromUI();
            statusTxt.textContent = "已重新加载 presets.json。";
        };

        // --- Studio Player & Filmstrip ---
        const getPlayItems = () => {
            if (studio.playMode === "all" || !cfg.sequence.length) {
                return studio.images.map((_, i) => ({ idx: i, dx: 0, dy: 0, seqPos: -1 }));
            }
            const base = cfg.sequence.map((item, pos) => ({ ...item, seqPos: pos }));
            if (studio.playMode === "pingpong" && base.length > 2) {
                return base.concat(base.slice(1, -1).reverse());
            }
            return base;
        };

        const highlightStrips = (rawIdx, seqPos) => {
            Array.from(rawStrip.children).forEach((c, i) => c.style.outline = i === rawIdx ? "2px solid #f59e0b" : "none");
            Array.from(seqStrip.children).forEach((c, i) => c.style.outline = i === seqPos ? "2px solid #f59e0b" : "none");
        };

        const drawFrame = () => {
            const list = getPlayItems();
            if (!list.length || !studio.images.length) return;
            studio.cursor = ((studio.cursor % list.length) + list.length) % list.length;
            const cur = list[studio.cursor];
            if (cur.seqPos >= 0) studio.activeSeqPos = cur.seqPos;

            const img = studio.images[cur.idx];
            if (img && img.complete && img.naturalWidth > 0) {
                if (canvas.width !== img.naturalWidth || canvas.height !== img.naturalHeight) {
                    canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
                }
                ctx.clearRect(0, 0, canvas.width, canvas.height);

                if (studio.onionSkin && list.length > 1) {
                    const prev = list[(studio.cursor - 1 + list.length) % list.length];
                    const first = list[0];
                    const drawGhost = (item, a) => {
                        const gi = studio.images[item.idx];
                        if (gi && gi.complete) {
                            ctx.save(); ctx.globalAlpha = a;
                            ctx.drawImage(gi, item.dx * studio.thumbScale, item.dy * studio.thumbScale);
                            ctx.restore();
                        }
                    };
                    if (first.idx !== cur.idx) drawGhost(first, 0.22);
                    if (prev.idx !== cur.idx) drawGhost(prev, 0.30);
                }

                let blended = false;
                if (cfg.seam_blend_frames > 0 && cur.seqPos >= 0 && list.length >= 4) {
                    const f0 = studio.images[list[0].idx];
                    if (f0?.complete) {
                        let w0 = 0;
                        if (cfg.seam_blend_frames === 1 && cur.seqPos === list.length - 1) w0 = 0.35;
                        else if (cfg.seam_blend_frames === 2 && cur.seqPos === list.length - 2) w0 = 0.20;
                        else if (cfg.seam_blend_frames === 2 && cur.seqPos === list.length - 1) w0 = 0.50;
                        if (w0 > 0) {
                            ctx.save();
                            ctx.globalAlpha = 1.0 - w0;
                            ctx.drawImage(img, cur.dx * studio.thumbScale, cur.dy * studio.thumbScale);
                            ctx.globalAlpha = w0;
                            ctx.drawImage(f0, list[0].dx * studio.thumbScale, list[0].dy * studio.thumbScale);
                            ctx.restore();
                            blended = true;
                        }
                    }
                }
                if (!blended) ctx.drawImage(img, cur.dx * studio.thumbScale, cur.dy * studio.thumbScale);

                if (studio.showGuides) {
                    ctx.save();
                    ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
                    ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
                    ctx.beginPath();
                    ctx.moveTo(canvas.width / 2, 0); ctx.lineTo(canvas.width / 2, canvas.height);
                    ctx.moveTo(0, canvas.height - 16); ctx.lineTo(canvas.width, canvas.height - 16);
                    ctx.stroke(); ctx.restore();
                }
            }
            hudLeft.textContent = `#${cur.idx} (${studio.cursor + 1}/${list.length}) @ ${cfg.fps} 帧/秒`;
            const off = cur.dx || cur.dy ? `(${cur.dx},${cur.dy}) ` : "";
            hudRight.textContent = `${off}${lastSeamText}`.trim();
            highlightStrips(cur.idx, cur.seqPos);
        };

        const tick = (now) => {
            if (studio.playing) {
                const interval = 1000 / Math.max(1, cfg.fps);
                if (now - studio.lastTick >= interval) {
                    studio.lastTick = now; studio.cursor++; drawFrame();
                }
            }
            studio.rafId = requestAnimationFrame(tick);
        };
        studio.rafId = requestAnimationFrame(tick);

        const refreshStrips = () => {
            syncConfig();
            computeSeamScore();
            const selSet = new Set(cfg.sequence.map((s) => s.idx));
            Array.from(rawStrip.children).forEach((c, idx) => {
                c.style.borderColor = selSet.has(idx) ? "#4ade80" : "#262b38";
                c.style.opacity = selSet.has(idx) ? "1.0" : "0.45";
            });
            seqStrip.innerHTML = "";
            cfg.sequence.forEach((item, pos) => {
                const im = studio.images[item.idx];
                const card = el("div");
                card.style.cssText = "flex:0 0 auto;width:44px;display:flex;flex-direction:column;align-items:center;background:#161d2b;border:1px solid #334361;border-radius:4px;padding:2px;cursor:pointer;";
                if (im) {
                    const th = el("img"); th.src = im.src;
                    th.style.cssText = "width:38px;height:38px;object-fit:contain;pointer-events:none;";
                    card.appendChild(th);
                }
                const lbl = el("span", "", `${pos}:#${item.idx}`);
                lbl.style.cssText = "font-size:9px;color:#cbd5e1;";
                card.appendChild(lbl);
                card.onclick = () => {
                    studio.playing = false; btnPlay.textContent = "▶";
                    studio.activeSeqPos = pos; studio.cursor = pos; drawFrame();
                };
                seqStrip.appendChild(card);
            });
            seqSummary.textContent = `当前序列（${cfg.sequence.length} 帧） ${lastSeamText ? "• " + lastSeamText : ""}: [${cfg.sequence.map((s) => s.idx).join(", ")}]`;
        };

        const renderRawStrip = () => {
            rawStrip.innerHTML = "";
            studio.images.forEach((im, idx) => {
                const card = el("div");
                card.style.cssText = "flex:0 0 auto;width:54px;display:flex;flex-direction:column;align-items:center;background:#151821;border:2px solid #262b38;border-radius:4px;padding:2px;cursor:pointer;";
                const th = el("img"); th.src = im.src;
                th.style.cssText = "width:48px;height:48px;object-fit:contain;pointer-events:none;";
                const lbl = el("span", "", `#${idx}`); lbl.style.cssText = "font-size:9px;color:#cbd5e1;";
                card.append(th, lbl);
                card.onclick = (ev) => {
                    if (ev.altKey) {
                        studio.playing = false; btnPlay.textContent = "▶";
                        studio.playMode = "all"; selPlayMode.value = "all";
                        studio.cursor = idx; drawFrame(); return;
                    }
                    if (ev.shiftKey) {
                        const lo = Math.min(studio.lastClickedRaw, idx), hi = Math.max(studio.lastClickedRaw, idx);
                        const ex = new Set(cfg.sequence.map((s) => s.idx));
                        for (let k = lo; k <= hi; k++) if (!ex.has(k)) cfg.sequence.push({ idx: k, dx: 0, dy: 0 });
                        cfg.sequence.sort((a, b) => a.idx - b.idx);
                    } else {
                        const f = cfg.sequence.findIndex((s) => s.idx === idx);
                        if (f >= 0) cfg.sequence = cfg.sequence.filter((s) => s.idx !== idx);
                        else { cfg.sequence.push({ idx, dx: 0, dy: 0 }); cfg.sequence.sort((a, b) => a.idx - b.idx); }
                    }
                    studio.lastClickedRaw = idx;
                    refreshStrips(); drawFrame();
                };
                rawStrip.appendChild(card);
            });
            refreshStrips();
        };

        const loadPreviewInfo = (info, autoSwitchStudio = false) => {
            studio.nodeId = String(info.node_id || node.id);
            studio.thumbScale = Number(info.thumb_scale || 1.0);
            const bust = info.cache_bust || Date.now();
            let loadedCnt = 0;
            studio.images = (info.preview_frames || []).map((f) => {
                const im = new Image();
                im.onload = () => {
                    loadedCnt++;
                    if (loadedCnt === 1 || loadedCnt === studio.images.length) {
                        computeSeamScore();
                        refreshStrips();
                        drawFrame();
                    }
                };
                im.src = buildViewerUrl(f, bust);
                return im;
            });
            const n = studio.images.length;
            if (!cfg.sequence.length || cfg.sequence.some((s) => s.idx >= n)) {
                cfg.sequence = Array.from({ length: n }, (_, i) => ({ idx: i, dx: 0, dy: 0 }));
            }
            renderRawStrip();
            studio.cursor = 0; drawFrame();
            statusTxt.textContent = `已加载 ${n} 帧（${info.src_w}×${info.src_h}）。`;
            if (autoSwitchStudio) switchTab("studio");
        };

        ONE_NODES.set(String(node.id), (info) => loadPreviewInfo(info, true));

        btnPlay.onclick = () => { studio.playing = !studio.playing; btnPlay.textContent = studio.playing ? "⏸" : "▶"; };
        btnPrev.onclick = () => { studio.playing = false; btnPlay.textContent = "▶"; studio.cursor--; drawFrame(); };
        btnNext.onclick = () => { studio.playing = false; btnPlay.textContent = "▶"; studio.cursor++; drawFrame(); };
        btnOnion.onclick = () => { studio.onionSkin = !studio.onionSkin; btnOnion.classList.toggle("primary", studio.onionSkin); drawFrame(); };
        btnGuides.onclick = () => { studio.showGuides = !studio.showGuides; btnGuides.classList.toggle("green", studio.showGuides); drawFrame(); };

        const applyStride = (step) => {
            const n = studio.images.length; if (!n) return;
            const lo = cfg.sequence.length ? Math.min(...cfg.sequence.map((s) => s.idx)) : 0;
            const hi = cfg.sequence.length ? Math.max(...cfg.sequence.map((s) => s.idx)) : n - 1;
            const nxt = [];
            for (let i = lo; i <= hi; i += step) nxt.push({ idx: i, dx: 0, dy: 0 });
            cfg.sequence = nxt; studio.cursor = 0; refreshStrips(); drawFrame();
        };
        btnS1.onclick = () => applyStride(1);
        btnS2.onclick = () => applyStride(2);
        btnS3.onclick = () => applyStride(3);
        btnRev.onclick = () => { cfg.sequence.reverse(); refreshStrips(); drawFrame(); };
        btnPing.onclick = () => {
            if (cfg.sequence.length > 2) {
                cfg.sequence = cfg.sequence.concat(cfg.sequence.slice(1, -1).reverse().map((s) => ({ ...s })));
                refreshStrips(); drawFrame();
            }
        };
        btnAll.onclick = () => { cfg.sequence = studio.images.map((_, i) => ({ idx: i, dx: 0, dy: 0 })); refreshStrips(); drawFrame(); };
        btnClr.onclick = () => { cfg.sequence = []; refreshStrips(); };

        btnAutoLoop.onclick = async () => {
            if (!studio.images.length) return;
            const lo = cfg.sequence.length > 3 ? Math.min(...cfg.sequence.map((s) => s.idx)) : 0;
            const hi = cfg.sequence.length > 3 ? Math.max(...cfg.sequence.map((s) => s.idx)) : -1;
            const r = await api.fetchApi("/h3anim/auto_loop", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ node_id: studio.nodeId, target_frames: 12, start_frame: lo, end_frame: hi }),
            });
            const d = await r.json();
            if (d.ok && Array.isArray(d.indices)) {
                cfg.sequence = d.indices.map((i) => ({ idx: i, dx: 0, dy: 0 }));
                studio.cursor = 0; refreshStrips(); drawFrame();
            } else statusTxt.textContent = `自动选取循环帧失败：${d.error}`;
        };

        btnMvL.onclick = () => {
            const p = studio.activeSeqPos;
            if (p > 0 && p < cfg.sequence.length) {
                [cfg.sequence[p - 1], cfg.sequence[p]] = [cfg.sequence[p], cfg.sequence[p - 1]];
                studio.activeSeqPos = p - 1; studio.cursor = studio.activeSeqPos; refreshStrips(); drawFrame();
            }
        };
        btnMvR.onclick = () => {
            const p = studio.activeSeqPos;
            if (p >= 0 && p < cfg.sequence.length - 1) {
                [cfg.sequence[p], cfg.sequence[p + 1]] = [cfg.sequence[p + 1], cfg.sequence[p]];
                studio.activeSeqPos = p + 1; studio.cursor = studio.activeSeqPos; refreshStrips(); drawFrame();
            }
        };
        btnDup.onclick = () => {
            const p = studio.activeSeqPos;
            if (p >= 0 && p < cfg.sequence.length) { cfg.sequence.splice(p + 1, 0, { ...cfg.sequence[p] }); refreshStrips(); drawFrame(); }
        };
        btnDrop.onclick = () => {
            const p = studio.activeSeqPos;
            if (p >= 0 && p < cfg.sequence.length) { cfg.sequence.splice(p, 1); studio.activeSeqPos = Math.max(0, p - 1); studio.cursor = studio.activeSeqPos; refreshStrips(); drawFrame(); }
        };
        const nudge = (ddx, ddy) => {
            const it = cfg.sequence[studio.activeSeqPos]; if (!it) return;
            it.dx += ddx; it.dy += ddy; refreshStrips(); drawFrame();
        };
        btnNxL.onclick = () => nudge(-2, 0); btnNxR.onclick = () => nudge(2, 0);
        btnNyU.onclick = () => nudge(0, -2); btnNyD.onclick = () => nudge(0, 2);
        btnN0.onclick = () => { const it = cfg.sequence[studio.activeSeqPos]; if (!it) return; it.dx = 0; it.dy = 0; refreshStrips(); drawFrame(); };

        btnRematteNow.onclick = async () => {
            syncConfig();
            statusTxt.textContent = "正在对缓存帧重新抠图…";
            const r = await api.fetchApi("/h3anim/rematte", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ node_id: studio.nodeId, config: cfg }),
            });
            const d = await r.json();
            if (d.ok) loadPreviewInfo(d, true);
            else statusTxt.textContent = `重新抠图失败：${d.error}`;
        };

        const doExport = async (mirrored = false) => {
            syncConfig();
            statusTxt.textContent = mirrored ? "正在导出镜像副本…" : "正在导出…";
            const r = await api.fetchApi("/h3anim/studio_export", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ node_id: studio.nodeId, state: cfg, mirrored }),
            });
            const d = await r.json();
            statusTxt.textContent = d.ok
                ? `✅ 已导出 ${d.run_prefix}（${d.saved_count} 个文件）`
                : `导出失败：${d.error}`;
        };
        btnExportNow.onclick = () => doExport(false);
        btnFootExp.onclick = () => doExport(false);
        btnExportMirrored.onclick = () => doExport(true);

        const runComfy = () => {
            if (!cfg.seed_locked) {
                cfg.seed = Math.floor(Math.random() * 1e14);
                inpSeed.value = cfg.seed;
            }
            syncConfig();
            app.queuePrompt(0, 1);
        };
        btnFootRun.onclick = runComfy;
        btnSyncComfy.onclick = () => { syncConfig(); app.queuePrompt(0, 1); };

        node.addDOMWidget("h3anim_ui", "custom", root, {
            serialize: false, hideOnZoom: false, getMinHeight: () => 595,
        });
        node.setSize([610, 725]);

        const origExec = node.onExecuted;
        node.onExecuted = function (message) {
            if (origExec) origExec.apply(this, arguments);
            const info = message?.h3anim_one?.[0];
            if (info) {
                ONE_NODES.set(String(node.id), (x) => loadPreviewInfo(x, true));
                loadPreviewInfo(info, true);
            }
        };

        const origRemoved = node.onRemoved;
        node.onRemoved = function () {
            if (studio.rafId) cancelAnimationFrame(studio.rafId);
            ONE_NODES.delete(String(node.id));
            if (origRemoved) origRemoved.apply(this, arguments);
        };
    },
});