# H3Anim 一站式动画工作台（ComfyUI 简体中文版）

H3Anim 是一个 ComfyUI 自定义节点，使用 MiniMax H3 生成角色短动画，并将结果处理为背景透明、位置对齐的动画帧和可用于游戏的精灵图。节点集成了生成、抠图、选帧、防抖、预览和导出功能。

本仓库是 H3Anim 的简体中文分支，修改内容包括节点界面汉化和文档翻译。原项目由 Ercelcan 和上游贡献者开发。 [上游仓库](https://github.com/Ercelcan/Comfyui-H3Anim) · [Apache-2.0 许可证全文](LICENSE)

## 效果展示

- [观看示例视频](Animationstest/test.mp4)
- [浏览示例精灵图、图集和动画清单](Animationstest/)
- [查看汇总动画清单](Animationstest/mina_animations.json)

![Mina 挥手动作精灵图](Animationstest/mina_wave_sheet.png)

## 主要功能

- 从角色参考图生成动画，或通过首帧与可选的尾帧生成视频。
- 选择内置动作预设、画面风格和背景，也可以手写提示词。
- 使用外部蒙版、可选的抠图模型或色键生成透明背景。
- 调整边缘柔化、溢色抑制和透明度蒙版的腐蚀与膨胀。
- 预览、筛选和重排动画帧，并逐帧调整位置。
- 对齐动画帧，打包为精灵图并生成图集元数据。
- 导出逐帧 PNG、精灵图、图集 JSON 和汇总动画清单。
- 从历史记录重新载入近期生成结果，继续编辑或导出。

## 环境与模型要求

- 安装原生支持 MiniMax H3 的 ComfyUI。参考图生成视频需要 `MiniMaxH3ReferenceToVideo`，首尾帧生成视频需要 `MiniMaxH3ImageToVideo`。
- 将兼容的 MiniMax H3 模型文件放入以下目录。
  - 扩散模型放在 `ComfyUI/models/diffusion_models/`。
  - 文本编码器放在 `ComfyUI/models/text_encoders/`。
  - 视频 VAE 放在 `ComfyUI/models/vae/`。
- 如需使用 LoRA，将其放在 `ComfyUI/models/loras/`。
- 使用 AI 抠图时可选装抠图模型。使用内置色键或外部蒙版即可在无需抠图模型的情况下提取透明背景。

模型权重需单独获取和安装，请遵守模型发布者的许可和使用条款。

## 安装中文版

运行以下命令，将中文版克隆到 `ComfyUI/custom_nodes`。

```bash
cd ComfyUI/custom_nodes
git clone https://github.com/675668931/Comfyui-H3Anim.git
```

也可以下载 ZIP，解压后将插件目录放到 `custom_nodes`。已安装上游原版时，先将原版目录移出 `custom_nodes`，避免重复加载。 [下载中文版 ZIP](https://github.com/675668931/Comfyui-H3Anim/archive/refs/heads/main.zip)

重启 ComfyUI 并刷新网页，在 **H3Anim** 分类下添加 **H3Anim 一站式动画工作台**。节点使用 ComfyUI 内置组件和现有依赖。模型文件按上方说明单独准备。 [环境与模型要求](#环境与模型要求)

## 使用方法

1. 在 **生成** 面板选择 H3 模型、文本编码器和视频 VAE。
2. 选择 **参考图生成视频（Ref2VA）** 时，可连接最多三张角色参考图。选择 **首尾帧生成视频（FL2VA）** 时，连接首帧，尾帧可选。
3. 选择动作预设、画面风格和背景，或手写提示词。按需设置尺寸、时长、步数、采样器和种子，然后点击 **生成**。
4. 在 **抠图** 面板使用外部蒙版、抠图模型或色键生成透明背景，再调整透明度与边缘。
5. 在 **帧编辑** 面板预览、筛选和调整动画帧，并设置帧率和精灵图布局。
6. 在 **导出** 面板填写素材名和动作标签，再选择要导出的文件。默认保存到 `ComfyUI/output/H3Anim/<素材名>/`。
7. 在 **历史记录** 面板重新载入近期结果，继续编辑或导出。

## 输入与输出

以下输入均可按所选模式和用途连接。

| 输入端口 | 用途 |
| --- | --- |
| 参考图 1–3（`ref_image_1`–`ref_image_3`） | 为参考图生成视频提供角色参考图 |
| 首帧（`first_frame`） | 为首尾帧生成视频提供起始画面 |
| 尾帧（`last_frame`） | 为首尾帧生成视频提供结束画面，可选 |
| 外部蒙版（`external_mask`） | 提供抠图所需的透明度蒙版 |

| 输出端口 | 内容 |
| --- | --- |
| 透明帧（RGBA，`frames_rgba`） | 已对齐且带透明通道的动画帧 |
| 透明度蒙版（`alpha_mask`） | 对齐后各帧的透明度蒙版 |
| 精灵图（`sprite_sheet`） | 按布局打包后的精灵图 |
| 循环预览视频（`loop_video`） | 由选中帧组成的循环预览视频 |
| 图集 JSON（`atlas_json`） | JSON 字符串形式的图集元数据 |
| 原始帧（`raw_frames`） | 解码后的动画帧，尚未经过抠图和帧编辑 |

## 导出文件

默认会导出精灵图和图集 JSON，并更新该素材的汇总清单 `<asset>_animations.json`。还可以导出对齐后的逐帧 PNG，或导出一份镜像动画。 [查看 Mina 动画清单示例](Animationstest/mina_animations.json)

图集记录每帧的矩形区域，以及单元格尺寸、帧数和帧率等布局信息。汇总清单将每个动作对应到精灵图和图集文件。

## 示例素材

示例目录中的 Mina 测试动画包含精灵图、各动作的图集 JSON、汇总动画清单和一段预览视频，可用于查看导出格式。 [浏览示例素材](Animationstest/)

## 常见问题

- **模型下拉框里找不到文件**。核对模型所在目录，然后重启 ComfyUI。
- **提示缺少 MiniMax H3 节点**。请更新到包含所需原生 MiniMax H3 节点的 ComfyUI 版本。
- **背景不透明或抠图边缘不干净**。试着更换色键或背景设置、接入外部蒙版，或选择已安装的抠图模型。
- **生成太慢或显存不足**。可根据硬件情况缩小生成尺寸、缩短时长或调整生成参数。

遇到漏译或中文版界面问题时，可附上 ComfyUI 版本和复现步骤。 [提交问题](https://github.com/675668931/Comfyui-H3Anim/issues)

## 开源许可

本项目使用 Apache-2.0 许可证。原项目由 Ercelcan 和上游贡献者开发。 [查看许可证全文](LICENSE)
