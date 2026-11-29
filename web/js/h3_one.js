import { app } from "../../scripts/app.js";
import { api } from "../../scripts/api.js";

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
        const mkSelect = (items, current, onChange) => {
            const s = stopKeys(el("select", "h3a-sel"));
            const fill = (list, cur) => {
                s.innerHTML = "";
                (list || []).forEach((it) => {
                    const [val, lbl] = Array.isArray(it) ? it : [it, it];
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
            ["gen", "⚡ Generate"],
            ["matte", "✂️ Matte"],
            ["studio", "🎞️ Studio"],
            ["export", "📦 Export"],
            ["history", "🕘 History"],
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
            if (expPathPreview) expPathPreview.textContent = `Output: ${cfg.export_root}/${a}/${a}_${act}_sheet.png`;
        };
        const selNameStyle = mkSelect([["words", "Words (walk_forward_right)"], ["compass", "Compass (walk_se)"]], cfg.name_style, (v) => {
            cfg.name_style = v;
            applyActionTagFromPreset(cfg.prompt_preset);
        });
        inpAsset.oninput = () => { cfg.asset_name = inpAsset.value; updatePathPreview(); syncConfig(); };
        inpAction.oninput = () => { cfg.action_tag = inpAction.value; updatePathPreview(); syncConfig(); };
        idBar.append(mkField("Asset Name", inpAsset), mkField("Action Tag", inpAction), mkField("Tag Format", selNameStyle));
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
            selPreset._fill(presets.map((key) => [key, key]), presets[0]);
            if (presets.length) {
                cfg.prompt_preset = presets[0];
                applyActionTagFromPreset(cfg.prompt_preset);
                compilePromptFromUI();
            }
        });
        const selPreset = mkSelect([], cfg.prompt_preset, (v) => {
            cfg.prompt_preset = v;
            applyActionTagFromPreset(v);
            compilePromptFromUI();
        });
        selPreset.style.flex = "1";
        const btnReloadJSON = el("button", "h3a-btn", "🔄 Reload JSON"); btnReloadJSON.type = "button";
        const presetControls = el("div", "h3a-row");
        presetControls.append(selPreset, btnReloadJSON);
        presetRow.append(mkField("Category", selCategory), mkField("Animation Preset", presetControls));

        const injectGrid = el("div", "h3a-grid2");
        const selStyle = mkSelect([], cfg.style_preset, (v) => { cfg.style_preset = v; compilePromptFromUI(); });
        const selBackdrop = mkSelect([], cfg.backdrop_preset, (v) => { cfg.backdrop_preset = v; compilePromptFromUI(); });
        injectGrid.append(mkField("Style Injection", selStyle), mkField("Backdrop Injection", selBackdrop));

        const txtPrompt = stopKeys(el("textarea", "h3a-txt"));
        txtPrompt.value = cfg.prompt;
        txtPrompt.oninput = () => { cfg.prompt = txtPrompt.value; syncConfig(); };

        const loopRow = el("div", "h3a-row");
        const chkLoopLock = mkChk("Loop Lock (Start == End Pose)", "loop_lock", () => compilePromptFromUI());
        const chkHardLoop = mkChk("FL2VA: First = Last Frame", "hard_loop_fl2va");
        loopRow.append(chkLoopLock.wrap, chkHardLoop.wrap);

        const quickGrid = el("div", "h3a-grid3");
        const inpW = stopKeys(el("input", "h3a-inp")); inpW.type = "number"; inpW.step = 32; inpW.value = cfg.width;
        inpW.onchange = () => { cfg.width = Number(inpW.value) || 768; syncConfig(); };
        const inpH = stopKeys(el("input", "h3a-inp")); inpH.type = "number"; inpH.step = 32; inpH.value = cfg.height;
        inpH.onchange = () => { cfg.height = Number(inpH.value) || 768; syncConfig(); };
        const inpDur = stopKeys(el("input", "h3a-inp")); inpDur.type = "number"; inpDur.step = 0.1; inpDur.value = cfg.duration_sec;
        inpDur.onchange = () => { cfg.duration_sec = Number(inpDur.value) || 2.0; syncConfig(); };
        quickGrid.append(mkField("Width", inpW), mkField("Height", inpH), mkField("Duration (sec)", inpDur));

        const seedRow = el("div", "h3a-row");
        const inpSeed = stopKeys(el("input", "h3a-inp")); inpSeed.type = "number"; inpSeed.value = cfg.seed; inpSeed.style.flex = "1";
        inpSeed.onchange = () => { cfg.seed = Number(inpSeed.value) || 0; syncConfig(); };
        const btnDice = el("button", "h3a-btn", "🎲 Random"); btnDice.type = "button";
        btnDice.onclick = () => { cfg.seed = Math.floor(Math.random() * 1e14); inpSeed.value = cfg.seed; syncConfig(); };
        const btnLockSeed = el("button", `h3a-btn ${cfg.seed_locked ? "green" : ""}`, cfg.seed_locked ? "🔒 Fixed" : "🔓 Auto");
        btnLockSeed.type = "button";
        btnLockSeed.onclick = () => {
            cfg.seed_locked = !cfg.seed_locked;
            btnLockSeed.textContent = cfg.seed_locked ? "🔒 Fixed" : "🔓 Auto";
            btnLockSeed.classList.toggle("green", cfg.seed_locked);
            syncConfig();
        };
        seedRow.append(el("span", "", "Seed:"), inpSeed, btnDice, btnLockSeed);

        const detModels = el("details", "h3a-details");
        detModels.appendChild(el("summary", "", "Models (UNET / CLIP / VAE / LoRA)"));
        const detModelsBody = el("div", "h3a-details-body");
        const selMode = mkSelect([["Reference to Video (Ref2VA)", "Reference to Video (Ref2VA)"], ["Image to Video (FL2VA)", "Image to Video (FL2VA)"]], cfg.mode, (v) => cfg.mode = v);
        const selUnet = mkSelect([], cfg.unet_name, (v) => cfg.unet_name = v);
        const selClip = mkSelect([], cfg.clip_name, (v) => cfg.clip_name = v);
        const selVae = mkSelect([], cfg.video_vae_name, (v) => cfg.video_vae_name = v);
        const selLora = mkSelect(["none"], cfg.lora_name, (v) => cfg.lora_name = v);
        const sldLora = mkSlider(-2, 2, 0.05, cfg.lora_strength, (v) => cfg.lora_strength = v);
        const loraGrid = el("div", "h3a-grid2");
        loraGrid.append(mkField("LoRA", selLora), mkField("LoRA Strength", sldLora.input, sldLora.badge));
        detModelsBody.append(mkField("H3 Mode", selMode), mkField("Diffusion Model (UNET)", selUnet), mkField("Text Encoder (CLIP)", selClip), mkField("Video VAE", selVae), loraGrid);
        detModels.appendChild(detModelsBody);

        const detSamp = el("details", "h3a-details");
        detSamp.appendChild(el("summary", "", "Sampler & Attention (Steps / SLA / Override)"));
        const detSampBody = el("div", "h3a-details-body");
        const sampGrid1 = el("div", "h3a-grid3");
        const inpSteps = stopKeys(el("input", "h3a-inp")); inpSteps.type = "number"; inpSteps.value = cfg.steps;
        inpSteps.onchange = () => { cfg.steps = Number(inpSteps.value) || 8; syncConfig(); };
        const selSamp = mkSelect(["res_multistep", "euler", "uni_pc", "dpmpp_2m", "lcm"], cfg.sampler_name, (v) => cfg.sampler_name = v);
        const selSched = mkSelect(["simple", "normal", "karras", "beta"], cfg.scheduler, (v) => cfg.scheduler = v);
        sampGrid1.append(mkField("Steps", inpSteps), mkField("Sampler", selSamp), mkField("Scheduler", selSched));

        const sampGrid2 = el("div", "h3a-grid3");
        const selSparse = mkSelect(["sla", "vsa", "sol-attn", "none"], cfg.sparse_attention, (v) => cfg.sparse_attention = v);
        const inpKeep = stopKeys(el("input", "h3a-inp")); inpKeep.type = "number"; inpKeep.step = 0.5; inpKeep.value = cfg.sparse_keep_percent;
        inpKeep.onchange = () => { cfg.sparse_keep_percent = Number(inpKeep.value) || 10; syncConfig(); };
        const inpExact = stopKeys(el("input", "h3a-inp")); inpExact.type = "number"; inpExact.value = cfg.exact_frames_override;
        inpExact.onchange = () => { cfg.exact_frames_override = Number(inpExact.value) || 0; syncConfig(); };
        sampGrid2.append(mkField("Sparse Attn", selSparse), mkField("Keep %", inpKeep), mkField("Frames Override", inpExact));
        detSampBody.append(sampGrid1, sampGrid2);
        detSamp.appendChild(detSampBody);

        pGen.append(presetRow, injectGrid, mkField("Compiled Prompt", txtPrompt), loopRow, quickGrid, seedRow, detModels, detSamp);

        // ================= TAB 2: MATTE =================
        const pMatte = panels.matte;
        const selBgModel = mkSelect(["none (use bg_mode keyer)"], cfg.bg_removal_model, (v) => cfg.bg_removal_model = v);
        const bgGrid = el("div", "h3a-grid2");
        const selBgMode = mkSelect([
            ["auto_border", "Auto Border"], ["gray_studio", "Gray Studio"], ["green_screen", "Green Screen"],
            ["magenta_screen", "Magenta Screen"], ["blue_screen", "Blue Screen"], ["white", "White"],
            ["black", "Black"], ["custom_hex", "Custom Hex"], ["none (keep RGB)", "None (Keep RGB)"],
        ], cfg.bg_mode, (v) => cfg.bg_mode = v);
        const inpHex = stopKeys(el("input", "h3a-inp")); inpHex.value = cfg.custom_hex;
        inpHex.onchange = () => { cfg.custom_hex = inpHex.value; syncConfig(); };
        bgGrid.append(mkField("Fallback / Key Mode", selBgMode), mkField("Custom Hex", inpHex));

        const detRefine = el("details", "h3a-details");
        detRefine.open = true;
        detRefine.appendChild(el("summary", "", "Edge Refine & Spill Suppression"));
        const detRefBody = el("div", "h3a-details-body");
        const sldTol = mkSlider(0.01, 0.60, 0.01, cfg.key_tolerance, (v) => cfg.key_tolerance = v);
        const sldSoft = mkSlider(0.00, 0.30, 0.01, cfg.edge_softness, (v) => cfg.edge_softness = v);
        const sldSpill = mkSlider(0.00, 1.00, 0.05, cfg.spill_suppression, (v) => cfg.spill_suppression = v);
        const sldErode = mkSlider(-4, 6, 1, cfg.alpha_erode_px, (v) => cfg.alpha_erode_px = v);
        const chkProt = mkChk("Protect interior highlights (border flood-fill)", "protect_interior");
        detRefBody.append(
            mkField("Key Tolerance", sldTol.input, sldTol.badge),
            mkField("Edge Softness", sldSoft.input, sldSoft.badge),
            mkField("Spill / Halo Suppression", sldSpill.input, sldSpill.badge),
            mkField("Alpha Erode / Dilate (px)", sldErode.input, sldErode.badge),
            chkProt.wrap
        );
        detRefine.appendChild(detRefBody);
        const btnRematteNow = el("button", "h3a-btn primary", "✂️ Apply Matting to Cached Clip (~0.4s)");
        btnRematteNow.type = "button";
        pMatte.append(mkField("AI Background Removal Model (BiRefNet)", selBgModel), bgGrid, detRefine, btnRematteNow);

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
        const hudLeft = el("span", "", "Run node or load from History");
        hudLeft.style.cssText = "background:rgba(0,0,0,0.72);padding:2px 6px;border-radius:4px;";
        const hudRight = el("span", "", "");
        hudRight.style.cssText = "background:rgba(0,0,0,0.72);padding:2px 6px;border-radius:4px;color:#86efac;";
        hud.append(hudLeft, hudRight);
        viewport.append(canvas, hud);

        const tBar = el("div", "h3a-row");
        const btnPlay = el("button", "h3a-btn primary", "⏸"); btnPlay.type = "button";
        const btnPrev = el("button", "h3a-btn", "◀"); btnPrev.type = "button";
        const btnNext = el("button", "h3a-btn", "▶"); btnNext.type = "button";
        const selPlayMode = mkSelect([["selected", "Loop: Seq"], ["pingpong", "Ping-Pong"], ["all", "Loop: All"]], studio.playMode, (v) => { studio.playMode = v; studio.cursor = 0; });
        selPlayMode.style.width = "auto";
        const inpFps = stopKeys(el("input", "h3a-inp")); inpFps.type = "number"; inpFps.value = cfg.fps; inpFps.style.width = "40px";
        inpFps.onchange = () => { cfg.fps = Math.max(1, Math.min(60, Number(inpFps.value) || 12)); syncConfig(); };
        const selSeamBlend = mkSelect([["0", "Seam: 0f"], ["1", "Seam: 1f"], ["2", "Seam: 2f"]], String(cfg.seam_blend_frames), (v) => {
            cfg.seam_blend_frames = Number(v) || 0;
            if (selSeamBlendExp) selSeamBlendExp.value = String(cfg.seam_blend_frames);
            syncConfig();
        });
        selSeamBlend.style.width = "auto";
        const btnOnion = el("button", "h3a-btn", "🧅"); btnOnion.type = "button";
        const btnGuides = el("button", "h3a-btn green", "┼"); btnGuides.type = "button";
        const selViewBg = mkSelect([["checker", "Grid"], ["dark", "Dark"], ["light", "Light"], ["green", "Green"]], studio.bgView, (v) => {
            studio.bgView = v; viewport.style.background = bgStyles[v];
        });
        selViewBg.style.width = "auto";
        tBar.append(btnPlay, btnPrev, btnNext, selPlayMode, el("span", "", "FPS:"), inpFps, selSeamBlend, btnOnion, btnGuides, selViewBg);

        const sBar = el("div", "h3a-row");
        const btnAutoLoop = el("button", "h3a-btn primary", "✨ Auto Loop"); btnAutoLoop.type = "button";
        const btnS1 = el("button", "h3a-btn", "1x"); btnS1.type = "button";
        const btnS2 = el("button", "h3a-btn", "2x"); btnS2.type = "button";
        const btnS3 = el("button", "h3a-btn", "3x"); btnS3.type = "button";
        const btnRev = el("button", "h3a-btn", "⇄ Rev"); btnRev.type = "button";
        const btnPing = el("button", "h3a-btn", "🔁 Ping"); btnPing.type = "button";
        const btnAll = el("button", "h3a-btn", "All"); btnAll.type = "button";
        const btnClr = el("button", "h3a-btn", "Clr"); btnClr.type = "button";
        sBar.append(btnAutoLoop, btnS1, btnS2, btnS3, btnRev, btnPing, btnAll, btnClr);

        const rawStrip = el("div", "h3a-strip"); rawStrip.style.minHeight = "64px";
        const detSeq = el("details", "h3a-details"); detSeq.open = true;
        const seqSummary = el("summary", "", "Active Sequence (0 frames)");
        detSeq.appendChild(seqSummary);
        const detSeqBody = el("div", "h3a-details-body");
        const seqTools = el("div", "h3a-row");
        const btnMvL = el("button", "h3a-btn", "◀ Mv"); btnMvL.type = "button";
        const btnMvR = el("button", "h3a-btn", "Mv ▶"); btnMvR.type = "button";
        const btnDup = el("button", "h3a-btn green", "+ Dup"); btnDup.type = "button";
        const btnDrop = el("button", "h3a-btn danger", "✕ Drop"); btnDrop.type = "button";
        const btnNxL = el("button", "h3a-btn", "←X"); btnNxL.type = "button";
        const btnNxR = el("button", "h3a-btn", "X→"); btnNxR.type = "button";
        const btnNyU = el("button", "h3a-btn", "↑Y"); btnNyU.type = "button";
        const btnNyD = el("button", "h3a-btn", "Y↓"); btnNyD.type = "button";
        const btnN0 = el("button", "h3a-btn", "0,0"); btnN0.type = "button";
        seqTools.append(btnMvL, btnMvR, btnDup, btnDrop, btnNxL, btnNxR, btnNyU, btnNyD, btnN0);
        const seqStrip = el("div", "h3a-strip"); seqStrip.style.minHeight = "48px";
        detSeqBody.append(seqTools, seqStrip);
        detSeq.appendChild(detSeqBody);

        pStudio.append(viewport, tBar, sBar, el("div", "h3a-lbl", "Raw Filmstrip — Click: toggle | Shift+Click: range | Alt+Click: scrub"), rawStrip, detSeq);

        // ================= TAB 4: EXPORT =================
        const pExport = panels.export;
        const stabGrid = el("div", "h3a-grid2");
        const selStab = mkSelect([
            ["foot_baseline_center", "Foot Baseline + Torso Center"],
            ["bbox_center", "Bounding Box + Torso Center"],
            ["none (original framing)", "None (Original Framing)"],
        ], cfg.stabilize_mode, (v) => cfg.stabilize_mode = v);
        const inpTargetH = stopKeys(el("input", "h3a-inp")); inpTargetH.type = "number"; inpTargetH.step = 16; inpTargetH.value = cfg.target_char_height;
        inpTargetH.onchange = () => { cfg.target_char_height = Math.max(0, Number(inpTargetH.value) || 0); syncConfig(); };
        stabGrid.append(mkField("Stabilization / Anchor", selStab), mkField("Match Height px (0 = Native)", inpTargetH));

        const expGrid = el("div", "h3a-grid3");
        const inpPad = stopKeys(el("input", "h3a-inp")); inpPad.type = "number"; inpPad.value = cfg.cell_padding_px;
        inpPad.onchange = () => { cfg.cell_padding_px = Number(inpPad.value) || 0; syncConfig(); };
        const inpCell = stopKeys(el("input", "h3a-inp")); inpCell.type = "number"; inpCell.step = 32; inpCell.value = cfg.output_cell_size;
        inpCell.onchange = () => { cfg.output_cell_size = Number(inpCell.value) || 0; syncConfig(); };
        const inpCols = stopKeys(el("input", "h3a-inp")); inpCols.type = "number"; inpCols.value = cfg.columns;
        inpCols.onchange = () => { cfg.columns = Number(inpCols.value) || 0; syncConfig(); };
        expGrid.append(mkField("Padding (px)", inpPad), mkField("Square Cell (0=auto)", inpCell), mkField("Columns (0=auto)", inpCols));

        const expGrid2 = el("div", "h3a-grid2");
        const inpRoot = stopKeys(el("input", "h3a-inp")); inpRoot.value = cfg.export_root;
        inpRoot.oninput = () => { cfg.export_root = inpRoot.value; updatePathPreview(); syncConfig(); };
        const selSeamBlendExp = mkSelect([["0", "Off (0 frames)"], ["1", "Light (1 frame)"], ["2", "Smooth (2 frames)"]], String(cfg.seam_blend_frames), (v) => {
            cfg.seam_blend_frames = Number(v) || 0;
            selSeamBlend.value = String(cfg.seam_blend_frames);
            syncConfig();
        });
        expGrid2.append(mkField("Output Root Folder", inpRoot), mkField("Loop Seam Blend", selSeamBlendExp));

        const expPathPreview = el("div", "", "");
        expPathPreview.style.cssText = "font-size:10px;color:#86efac;background:#0b0e14;padding:4px 6px;border-radius:4px;border:1px solid #222a38;";
        updatePathPreview();

        const chkOnlySheet = mkChk("Only Export Sheet + Atlas JSON (Skip individual _f000 PNGs)", "only_sheet_and_json", (on) => {
            seqOptWrap.style.opacity = on ? "0.4" : "1.0";
            seqOptWrap.style.pointerEvents = on ? "none" : "auto";
        });
        const chkOverwrite = mkChk("Overwrite existing action file (no _0001 clutter)", "overwrite_export");
        const chkManifest = mkChk("Update combined <asset>_animations.json", "update_manifest");
        const chkLoopFlag = mkChk("Mark as looping in animations.json", "loop_anim");

        const seqOptRow = el("div", "h3a-row");
        const chkSeq = mkChk("Individual PNGs", "save_png_sequence");
        const chkSheet = mkChk("Sprite Sheet", "save_sprite_sheet");
        const chkAtlas = mkChk("Atlas JSON", "save_atlas_json");
        seqOptRow.append(chkSeq.wrap, chkSheet.wrap, chkAtlas.wrap);
        const seqOptWrap = seqOptRow;
        if (cfg.only_sheet_and_json) { seqOptWrap.style.opacity = "0.4"; seqOptWrap.style.pointerEvents = "none"; }

        const expBtns = el("div", "h3a-row");
        const btnExportNow = el("button", "h3a-btn green", "💾 Export Sheet + JSON"); btnExportNow.type = "button";
        const btnExportMirrored = el("button", "h3a-btn primary", "⇄ Export Mirrored Copy"); btnExportMirrored.type = "button";
        const btnSyncComfy = el("button", "h3a-btn amber", "🔄 Sync Downstream Wires"); btnSyncComfy.type = "button";
        expBtns.append(btnExportNow, btnExportMirrored, btnSyncComfy);

        pExport.append(stabGrid, expGrid, expGrid2, expPathPreview, chkOnlySheet.wrap, seqOptRow, chkOverwrite.wrap, chkManifest.wrap, chkLoopFlag.wrap, expBtns);

        // ================= TAB 5: HISTORY =================
        const pHistory = panels.history;
        const histTop = el("div", "h3a-row"); histTop.style.justifyContent = "space-between";
        const btnHistRefresh = el("button", "h3a-btn", "🔄 Refresh"); btnHistRefresh.type = "button";
        const btnHistClear = el("button", "h3a-btn danger", "🗑 Clear All History"); btnHistClear.type = "button";
        const histTopR = el("div", "h3a-row"); histTopR.append(btnHistRefresh, btnHistClear);
        histTop.append(el("span", "", "Recent Generations"), histTopR);
        const histList = el("div", "h3a-hist-list");
        pHistory.append(histTop, histList);

        root.append(pGen, pMatte, pStudio, pExport, pHistory);

        // Footer
        const footer = el("div", "h3a-footer");
        const statusTxt = el("span"); statusTxt.style.cssText = "font-size:10px;color:#94a3b8;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
        statusTxt.textContent = "Ready.";
        const footBtns = el("div", "h3a-row");
        const btnFootRun = el("button", "h3a-btn primary", "▶ Generate"); btnFootRun.type = "button";
        const btnFootExp = el("button", "h3a-btn green", "💾 Export"); btnFootExp.type = "button";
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
                selPreset._fill(animationGroups.get(selectedCategory).map((key) => [key, key]), cfg.prompt_preset);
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
            btnLockSeed.textContent = cfg.seed_locked ? "🔒 Fixed" : "🔓 Auto";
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
            lastSeamText = `Seam: ${pct}%`;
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
            selPreset._fill((animationGroups.get(selectedCategory) || []).map((key) => [key, key]), cfg.prompt_preset);
            selStyle._fill(styleKeys, cfg.style_preset);
            selBackdrop._fill(bdKeys, cfg.backdrop_preset);

            if (!cfg.prompt) compilePromptFromUI();
            refreshUIFromConfig();
            syncConfig();
        };
        populateOptions();

        const refreshHistoryList = async () => {
            histList.innerHTML = "<div style='color:#94a3b8;padding:8px;'>Loading history from disk...</div>";
            try {
                const r = await api.fetchApi("/h3anim/history");
                const d = await r.json();
                const items = d.items || [];
                histList.innerHTML = "";
                if (!items.length) {
                    histList.innerHTML = "<div style='color:#64748b;padding:12px;text-align:center;'>No cached generations found on disk.</div>";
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
                    const sub = el("div", "", `${it.frames}f (${it.width}×${it.height}) • seed ${it.seed} • ${it.created_at}`);
                    sub.style.cssText = "font-size:10px;color:#94a3b8;";
                    const pLbl = el("div", "", it.prompt_preset || "Custom"); pLbl.style.cssText = "font-size:10px;color:#93c5fd;";
                    info.append(title, sub, pLbl);

                    const btnLoad = el("button", "h3a-btn primary", "Load"); btnLoad.type = "button";
                    btnLoad.onclick = async () => {
                        statusTxt.textContent = `Reading ${it.asset_name}/${it.action_tag} from disk cache...`;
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
                            statusTxt.textContent = `✅ Loaded ${it.asset_name}/${it.action_tag} from disk!`;
                        } else {
                            statusTxt.textContent = `History load error: ${res.error}`;
                        }
                    };
                    const btnDelH = el("button", "h3a-btn danger", "✕"); btnDelH.type = "button";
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
                histList.innerHTML = `<div style='color:#fca5a5;padding:8px;'>Error: ${e}</div>`;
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
            statusTxt.textContent = "Reloaded presets.json.";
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
            hudLeft.textContent = `#${cur.idx} (${studio.cursor + 1}/${list.length}) @ ${cfg.fps}fps`;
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
            seqSummary.textContent = `Active Sequence (${cfg.sequence.length}f) ${lastSeamText ? "• " + lastSeamText : ""}: [${cfg.sequence.map((s) => s.idx).join(", ")}]`;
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
            statusTxt.textContent = `Loaded ${n} frames (${info.src_w}×${info.src_h}).`;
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
            } else statusTxt.textContent = `Auto Loop error: ${d.error}`;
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
            statusTxt.textContent = "Re-matting cached frames...";
            const r = await api.fetchApi("/h3anim/rematte", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ node_id: studio.nodeId, config: cfg }),
            });
            const d = await r.json();
            if (d.ok) loadPreviewInfo(d, true);
            else statusTxt.textContent = `Re-matte error: ${d.error}`;
        };

        const doExport = async (mirrored = false) => {
            syncConfig();
            statusTxt.textContent = mirrored ? "Exporting mirrored copy..." : "Exporting...";
            const r = await api.fetchApi("/h3anim/studio_export", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ node_id: studio.nodeId, state: cfg, mirrored }),
            });
            const d = await r.json();
            statusTxt.textContent = d.ok
                ? `✅ Saved ${d.run_prefix}_sheet.png + JSON (${d.saved_count} files)`
                : `Export error: ${d.error}`;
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