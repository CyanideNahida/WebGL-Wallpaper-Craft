# WebGL Wallpaper Craft

> **动态壁纸创作方法论、工程避坑法则与自我迭代知识库。**
>
> A character-agnostic methodology playbook, living rulebook, and zero-dependency template kit for iterating and evolving our dynamic wallpaper craft across projects.

---

## 这个仓库用来做什么 / Purpose

这个仓库**不是某一张壁纸的展示页**，而是我们每次做完动态壁纸后用来**抽离规律、固化原则、反哺下一次创作**的自我迭代库：

- **立项前翻看 [RULES.md](RULES.md)**：把已经用返工换来的硬教训前置成红线，避免同类坑踩第二次；
- **执行中查阅 `docs/` 与复用 `templates/`**：从选图评估、动效物理、音频响应、原创组件、离线出片到 AI 多模型协同与验收门禁，直接沿用经过验证的骨架；
- **完工后追加 `iterations/` 复盘**：每完成一轮新作品，按固定框架记录「做对了什么 / 哪里返工了 / 新增或修正了哪条法则」，让整个方法论随着项目数持续进化。

---

## 自我迭代闭环 / Self-Iteration Loop

```text
  [读法则 RULES.md] ──▶ [立项与选图评估] ──▶ [分层渲染 / 交互 / 组件实现]
          ▲                                               │
          │                                               ▼
  [提炼新规则回写] ◀── [iterations/ 复盘归档] ◀── [自动化验收 & 离线出片]
```

---

## 目录索引 / Playbook Index

### 一、活法则库（每次开工前必读）

| 文件 | 定位 |
| :--- | :--- |
| [RULES.md](RULES.md) | 跨项目沉淀的 15 条硬性工程与审美红线（随迭代持续增删修正） |

### 二、通用创作与工程方法论（`docs/`）

| 编号 | 文档 | 核心解决的问题 |
| :---: | :--- | :--- |
| 01 | [选图审美、原画预处理与分层建模](docs/01-ideation-and-art-prep.md) | 如何挑出适合动态化的底图、超分伪影如何无损修补、为什么 4 层预烘焙比堆图元更稳 |
| 02 | [动效「灵动感」原则与单 Pass 渲染架构](docs/02-motion-and-shader-craft.md) | 如何摆脱「PPT 扭曲感」、脊柱联动与次级滞后、多形态同屏单 Pass 距离场与解析解弹簧 |
| 03 | [音频可视化与宿主桥接通法](docs/03-audio-reactivity-principles.md) | 防首播丢状态的早注册桥接、低音量不熄火的软包络 AGC、不同曲风的频段校正与多遍 FBO 避坑 |
| 04 | [原创组件设计、像素纪律与隐私红线](docs/04-original-hud-and-ux.md) | 借鉴工艺而不抄布局的方法、跨 DPI 零抖动排版红线、状态策略解耦与联网隐私撤回底线 |
| 05 | [确定性离线渲染与宣发视频工作流](docs/05-offline-video-workflow.md) | 虚拟时钟零掉帧、50ms 听觉瞬态抓点、两阶段 Proxy→Master 与 BT.709 色彩管线 |
| 06 | [多模型协同、自动化拷打与发版门禁](docs/06-qa-gate-and-ai-collaboration.md) | 主控规划与执行器分工边界、零歧义图纸写法、Headless WebGL2 自动化测试矩阵与发版防偷渡门禁 |

### 三、迭代复盘档案（`iterations/`）

| 文件 | 定位 |
| :--- | :--- |
| [iterations/README.md](iterations/README.md) | 标准化复盘模板：如何把单次项目经验抽离成通用法则 |
| [iterations/iter-01-dual-theme-foundation.md](iterations/iter-01-dual-theme-foundation.md) | 第 01 轮迭代复盘：首套 WebGL2 双主题实时渲染 + 原创 HUD + 确定性宣发管线从踩坑到定型 |

### 四、零依赖可复用模块（`templates/`）

| 文件 | 能力 |
| :--- | :--- |
| [templates/glsl/prism-rift.glsl](templates/glsl/prism-rift.glsl) | 单 Pass `-45°` 平面分界、锚点静默保护区、跨线粒子变色与单遍 FBO 音浪重映射 GLSL 库 |
| [templates/js/damped-spring.js](templates/js/damped-spring.js) | 任意帧率无条件稳定的二阶阻尼弹簧解析解与速度连续五次布局平滑器 |
| [templates/js/stereo-soft-agc.js](templates/js/stereo-soft-agc.js) | 动态范围保留型立体声 `envPeak` 软 AGC（兼容低音量输入且静音零噪底） |
| [templates/video/extract-fft-template.py](templates/video/extract-fft-template.py) | 离线 60FPS 双声道 128-bin 频谱解算器（粉红倾斜 + 对数压缩 + 瞬态审计） |

---

## 开源协议 / License

本仓库全部文档、方法论与代码模版采用 **[MIT + NO CLAUDE License (MITNC-1.0)](LICENSE)** 许可（不含任何受版权保护的第三方美术、音频或外部工程资产；明确将 Anthropic / Claude / ClaudeBot 等排除在授权与数据挖掘之外）。
