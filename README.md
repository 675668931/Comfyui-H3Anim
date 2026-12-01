# H3Anim for ComfyUI

本仓库是 H3Anim 的简体中文 Fork，修改内容为节点界面汉化及本文档的来源说明。原项目由 Ercelcan 和上游贡献者开发，按 Apache-2.0 许可发布。[上游仓库](https://github.com/Ercelcan/Comfyui-H3Anim) · [许可证全文](LICENSE)

H3Anim is a ComfyUI custom node for generating short character animations with MiniMax H3 and turning them into transparent, aligned animation frames and game-ready sprite sheets.

The node combines generation, background removal, frame selection, stabilization, preview, and export in one **H3Anim One-Node Studio** interface.

## Showcase

The repository includes a sample output video and a sample Mina sprite sheet:

- [Watch the sample video](Animationstest/test.mp4)
- [Browse the sample sprite sheets, atlases, and animation manifest](Animationstest/)
- [View the combined animation manifest](Animationstest/mina_animations.json)

Example sprite sheet:

![Mina wave sprite sheet](Animationstest/mina_wave_sheet.png)

## Features

- Generate a clip from character reference images, or use first/last frames for image-to-video generation.
- Choose from animation prompt presets, visual styles, backdrops, or write a custom prompt.
- Extract transparency using an external mask, an optional background-removal model, or a color key.
- Adjust edge softness, spill suppression, and alpha erosion/dilation.
- Select, reorder, offset, and preview frames in the Studio.
- Stabilize frames and pack them into a sprite sheet with atlas metadata.
- Export individual PNG frames, a sprite sheet, atlas JSON, and a combined animation manifest.
- Keep a recent generation history that can be reloaded in the node.

## Requirements

- A working ComfyUI installation with native MiniMax H3 support. Reference-to-video requires `MiniMaxH3ReferenceToVideo`; image-to-video also requires `MiniMaxH3ImageToVideo`.
- Compatible MiniMax H3 model files installed in ComfyUI's model folders:
  - Diffusion model in `ComfyUI/models/diffusion_models/`
  - Text encoder in `ComfyUI/models/text_encoders/`
  - Video VAE in `ComfyUI/models/vae/`
- Optional LoRA files in `ComfyUI/models/loras/`.
- Optional background-removal model if you want to use model-based matting. The built-in keyer and an externally connected mask do not require one.

Install model files separately and follow the model publisher's license and usage terms. H3Anim does not bundle model weights.

## 安装中文版

运行以下命令，将中文版克隆到 `ComfyUI/custom_nodes`。

```bash
cd ComfyUI/custom_nodes
git clone https://github.com/675668931/Comfyui-H3Anim.git
```

也可[下载 ZIP](https://github.com/675668931/Comfyui-H3Anim/archive/refs/heads/main.zip)，解压后把插件目录放入 `custom_nodes`。已安装上游原版时，先将原版目录移出 `custom_nodes`，避免同一个节点被重复加载。

重启 ComfyUI 并刷新网页，在 **H3Anim** 分类下添加 **H3Anim 一站式动画工作台**。节点使用 ComfyUI 内置组件和已安装的依赖，无需额外安装 Python 包。MiniMax H3 模型文件需按上方的 **Requirements** 单独准备。

遇到汉化遗漏或中文版界面问题时，请在 [GitHub Issues](https://github.com/675668931/Comfyui-H3Anim/issues) 中反馈，附上 ComfyUI 版本和复现步骤。

## 使用方法

1. 在 **生成** 面板选择 H3 模型、文本编码器和视频 VAE。
2. 选择参考图生成视频时，可连接最多三张参考图。选择首尾帧生成视频时，连接首帧，尾帧可选。
3. 选择动作预设、画面风格和背景，或手写提示词。按需设置尺寸、时长、步数、采样器和种子，然后点击 **生成**。
4. 在 **抠图** 面板使用外部蒙版、抠图模型或色键生成透明背景，再调整透明度与边缘。
5. 在 **帧编辑** 面板预览、筛选和调整帧，设置帧率及精灵图布局。
6. 在 **导出** 面板填写素材名和动作标签，选择要导出的文件。默认保存到 `ComfyUI/output/H3Anim/<素材名>/`。
7. 在 **历史记录** 面板可重新载入近期结果，继续编辑或导出。

## Inputs and outputs

Optional node inputs:

| Input | Purpose |
| --- | --- |
| `ref_image_1`–`ref_image_3` | Character/reference images for reference-to-video generation |
| `first_frame` | Starting image for image-to-video generation |
| `last_frame` | Optional ending image for image-to-video generation |
| `external_mask` | Mask used for transparency instead of the selected background-removal/keying method |

Node outputs:

| Output | Contents |
| --- | --- |
| `frames_rgba` | Aligned animation frames with alpha |
| `alpha_mask` | Alpha masks for the aligned frames |
| `sprite_sheet` | Packed sprite sheet |
| `loop_video` | Preview video composed from the selected frames |
| `atlas_json` | Atlas metadata as a JSON string |
| `raw_frames` | Decoded generation frames before matting and studio edits |

## Export files

By default, the export panel writes a sprite sheet, atlas JSON, and updates a combined `<asset>_animations.json` manifest. The manifest follows the format shown in [`Animationstest/mina_animations.json`](Animationstest/mina_animations.json). You can also export individual aligned frame PNGs, and create a mirrored copy of an animation.

The exported atlas includes frame rectangles and layout metadata such as cell dimensions, frame count, and FPS. The combined manifest indexes each action's sheet and atlas files.

## Sample assets

`Animationstest/` contains the Mina test animation set, including sprite sheets, per-animation atlas JSON files, a combined animation manifest, and `test.mp4`. These assets demonstrate the expected export format; they are not required to run the node.

## Troubleshooting

- **Models do not appear in the selectors:** Check that the model files are in the correct ComfyUI model folders, then restart ComfyUI.
- **A MiniMax H3 node is missing:** Update ComfyUI to a build that includes the required native MiniMax H3 nodes.
- **No transparency or poor edges:** Try a different key color/background setting, connect an external mask, or select an installed background-removal model.
- **Generation is too slow or runs out of memory:** Reduce output dimensions or duration, or adjust the generation settings for your hardware.

## License

Apache-2.0 license
