# WebGL Wallpaper Craft

> **面向 Wallpaper Engine（Web 壁纸）的 WebGL2 实时渲染、交互物理、音频频谱、玻璃态 HUD 与确定性 60FPS 离线宣发视频工程手册与复用模版库。**
>
> An evergreen engineering playbook, postmortem archive, and zero-dependency reusable boilerplate kit for building high-craft WebGL2 Wallpaper Engine projects.

![Dual-Realm Prism Rift Live WebGL2 Showcase](images/prism_rift_showcase.jpg)

---

## 为什么建立这个仓库 / Why This Repository Exists

用 HTML/CSS 拼一张「动图 + 时钟 + 粗糙频谱条」的 Web 壁纸很简单，但要把一张静态 4K 插画打磨成**丝滑 60FPS、单 Pass 低 GPU 占用、真机把玩有物理回弹、静音绝对克制、低音量音浪不熄火、且经得起工坊真机考验**的作品，背后有一整套极容易踩坑的图形学与工程细节。

本仓库系统沉淀了我们在实战项目（首篇案例：Steam 创意工坊 [`3864370098`](https://steamcommunity.com/sharedfiles/filedetails/?id=3864370098)《纳西妲 · 风过纸间 | 净善宫双界》v1 → v3 及配套 2K60 离线渲染宣传片）中验证过的完整方法论、避坑复盘与可直接复用的零依赖模版，供后续制作更多动态壁纸时直接复用、持续迭代。

### 核心设计哲学 / Engineering Principles

1. **单 Pass 优先，拒绝盲目翻倍渲染**：能在同一片元着色器里通过平面方程完成双界混合、粒子燃烬与音浪双色重映射，就绝不多开一遍 FBO，确保中端显卡（如 GTX 1660 Ti）满帧运行无压力。
2. **解析解与物理连续性**：交互回弹使用二阶阻尼弹簧解析解，面板收放使用速度连续的五次多项式插值——即便用户在 30FPS 省电档下快速连点或中途折返，也绝不发散、不抽搐。
3. **尊重原画，克制程序化绘制**：绝不往精细二次元原画上强行叠加廉价矢量五官；超分带来的局部振铃伪影用调和方程修补，把 100% 原生线条留给画师的笔触。
4. **只借鉴工艺，绝不照抄布局**：参考优秀工坊作品的 FBO 着色器链路与视觉质感，但 UI 信息架构与交互叙事必须独立原创。
5. **零隐私泄露与确定性验证**：联网功能（天气/定位）必须默认清晰披露、支持手填绕过与一键撤回清缓存；对外发布前必须通过 Headless Chrome WebGL2 自动化暴力测试与隐私扫描。

---

## 全流程工程架构 / End-to-End Production Pipeline

```text
  [1. 4K 原画与分层]          [2. WebGL2 单 Pass 渲染]         [3. 音频与 HUD 交互]
  Upscayl 4K + 调和修伪影 ──▶ GPU 预烘焙 4 层 + 骨骼投影 ──▶ 立体声软包络 + 玻璃态司辰仪
  (01-art-upscaling)          (02-prism-rift-arch)            (03-audio & 04-hud-privacy)
                                                                          │
                                                                          ▼
  [6. 复盘沉淀与迭代]         [5. 确定性 60FPS 宣传片]          [4. CDP 拷打与工坊发版]
  Case Study 归档复用     ◀── Playwright 虚拟时钟 + BT.709 ◀── 30连点/弹簧/零报错/纯包校验
  (case-studies/)             (05-offline-60fps-video)        (06-qa-and-workshop-release)
```

![WebGL2 4-Layer Architecture Breakdown](images/webgl2_layer_breakdown.jpg)

---

## 知识地图 / Playbook Index

### 一、工程方法论与避坑手册（`docs/`）

| 编号 | 主题 | 核心内容 |
| :---: | :--- | :--- |
| 01 | [4K 原画准备、伪影修复与四分件骨骼拆层](docs/01-art-upscaling-and-rigging.md) | Upscayl 下唇双线振铃的 2D Laplace 调和修补、4 层 GPU 预烘焙、2.5D 头部凸面旋转、25 帧眼睑图集与四关节纸人物理链 |
| 02 | [单 Pass 双界渲染、灵眸骨骼锚定与解析解弹簧](docs/02-webgl2-prism-rift-architecture.md) | `uniform vec4 rift` 单 Pass 实现 `< 0.15 ms` 双界斜切、CPU-GPU 精确骨骼投影、双眸 `±75px` 禁震区、二阶弹簧解析解与越界燃烬 |
| 03 | [Wallpaper Engine 音频管线与低音量软包络](docs/03-audio-visualizer-and-we-bridge.md) | 同步早注册宿主桥接、解决低音量落入透明死区的 `envPeak` 立体声软 AGC、声学粉红倾斜映射与 WebGL2 多遍 FBO 避坑录 |
| 04 | [原创玻璃态 HUD、零抖动时钟与隐私红线](docs/04-hud-design-and-privacy-ux.md) | 0–9 等宽基线校准、`--u` 无单位缩放陷阱、`1px` 渐变遮罩边框、三态循环开关解耦以及 Open-Meteo 联网天气隐私撤回契约 |
| 05 | [确定性 60FPS 离线宣传视频渲染管线](docs/05-offline-60fps-video-pipeline.md) | 虚拟时钟零掉帧渲染、50ms 音频瞬态抓包、`dt=0` 同帧双界冻结、以及排查 Chrome JPEG 管道导致的 `BT.601 -> BT.709` 偏色暗坑 |
| 06 | [CDP 暴力拷打与 Steam 创意工坊发版清单](docs/06-qa-torture-and-workshop-release.md) | Headless Chrome WebGL2 四维自动化测试矩阵、WE 编辑器路径陷阱、35 文件 SHA-256 纯净度校验与本机伴生脚本隔离策略 |

### 二、可直接复用的零依赖模版（`templates/`）

| 文件 | 用途 | 特性 |
| :--- | :--- | :--- |
| [templates/glsl/prism-rift.glsl](templates/glsl/prism-rift.glsl) | 单 Pass `-45°` 棱镜裂隙 GLSL 函数库 | 含双眸安全区、低频呼吸微颤、越界粒子燃烬、单遍 FBO 音浪重映射与香槟金双晕裂隙线 |
| [templates/js/damped-spring.js](templates/js/damped-spring.js) | 二阶阻尼弹簧解析解与五次平滑插值器 | 任意帧率（15–240 FPS）无条件数值稳定，适合拖拽回弹与面板让位构图 |
| [templates/js/stereo-soft-agc.js](templates/js/stereo-soft-agc.js) | 立体声动态范围保留软 AGC 归一化器 | 兼容 WE `audioinputvolume=50` 及低系统音量，静音平滑关门无噪声底 |
| [templates/video/extract-fft-template.py](templates/video/extract-fft-template.py) | 离线 60FPS 双声道 128-bin 频谱提取器 | 纯音乐频段（36 Hz–6.5 kHz）粉红倾斜 + Weber-Fechner 对数压缩 + 50ms 瞬态审计 |

### 三、实战项目复盘（`case-studies/`）

| 案例 | 作品与工坊链接 | 迭代记录与核心突破 |
| :---: | :--- | :--- |
| Case 01 | [《纳西妲 · 风过纸间 \| 净善宫双界》工程复盘](case-studies/01-nahida-dual-realm.md) | Steam Workshop [`3864370098`](https://steamcommunity.com/sharedfiles/filedetails/?id=3864370098) · v1 → v3 三态灵眸裂隙同屏 + 91.2s 2K60 无损管道宣发片实测全记录 |

---

## 开启下一张壁纸的快速清单 / Next Wallpaper Kickoff Checklist

每次启动新壁纸项目时，直接按以下 6 步立项，避免重复交学费：

1. **素材与画幅审查**：先放大 `400%` 检查超分图的嘴部、眼睑、指尖与发丝边缘，有振铃伪影先修图再拆层（参考 [Doc 01](docs/01-art-upscaling-and-rigging.md)）。
2. **先定交互与审美边界**：明确主题状态（单界 / 双界 / 三态）、HUD 是否原创、音频是否响应环境色，绝不边写边堆廉价装饰。
3. **接入核心底座模版**：拷贝 [stereo-soft-agc.js](templates/js/stereo-soft-agc.js)、[damped-spring.js](templates/js/damped-spring.js) 与 [prism-rift.glsl](templates/glsl/prism-rift.glsl) 作为零依赖骨架。
4. **首帧与性能护栏**：内联基础资源保证 `file://` 可运行，首帧提供静态降级图，严格核对 `render_scale` 与 GPU 帧耗时。
5. **自动化 CDP 拷打**：跑通开关 30 连点、刷新状态持久化、超宽屏对齐、`gl.getError() === 0` 与隐私关键词零命中检查（参考 [Doc 06](docs/06-qa-torture-and-workshop-release.md)）。
6. **离线 60FPS 宣发样片**：先跑 540p30 代理样片抽帧验卡点与色域（`bt709`），确认无误再直出 `2K60` 母带与工坊动图（参考 [Doc 05](docs/05-offline-60fps-video-pipeline.md)）。

---

## 目录结构 / Repository Structure

```text
WebGL-Wallpaper-Craft/
├── docs/
│   ├── 01-art-upscaling-and-rigging.md
│   ├── 02-webgl2-prism-rift-architecture.md
│   ├── 03-audio-visualizer-and-we-bridge.md
│   ├── 04-hud-design-and-privacy-ux.md
│   ├── 05-offline-60fps-video-pipeline.md
│   └── 06-qa-torture-and-workshop-release.md
├── templates/
│   ├── glsl/prism-rift.glsl
│   ├── js/damped-spring.js
│   ├── js/stereo-soft-agc.js
│   └── video/extract-fft-template.py
├── case-studies/
│   └── 01-nahida-dual-realm.md
├── images/
│   ├── prism_rift_showcase.jpg         # v3 灵眸锚定双界同屏实机渲染图
│   ├── prism_drag_demo.jpg             # 指尖拨界拖拽实机态
│   └── webgl2_layer_breakdown.jpg      # WebGL2 四层拆解架构拼图
├── LICENSE
└── README.md
```

---

## 版权与开源声明 / License & Content Notice

- **代码、模版与文档**：本仓库全部原创方法论文档（`docs/`、`case-studies/`）与通用代码模版（`templates/`）采用 **[MIT License](LICENSE)** 开源，欢迎自由学习、复用与二创。
- **不含受版权保护的第三方资产**：为尊重原作者与相关版权方，本仓库**不包含**任何第三方原始角色立绘贴图、受版权保护的音频文件或外部工坊工程源码。
- **展示截图声明**：`images/` 目录下仅包含用于技术架构演示的成品实机低压缩截图（非商业同人作品展示），相关角色及设定版权归其原权利人（HoYoverse / miHoYo 等）所有，严禁将展示截图用于任何商业用途。
