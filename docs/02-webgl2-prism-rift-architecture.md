# 02 · 单 Pass 双界渲染、灵眸骨骼锚定与解析解弹簧

在制作带有「表界 / 里界」双形态的壁纸时，最容易陷入的误区是把整套场景渲染两遍再做拼合——这会直接让 GPU 负载、显存带宽与音浪 FBO 耗时翻倍，在中端显卡上极易掉帧。

本章完整拆解如何用 **单个 `uniform vec4 rift`**，以 **`< 0.15 ms`** 的极低额外开销，在单次渲染流程中同时实现：**灵眸骨骼锚定 `-45°` 斜切、越界粒子燃烬、单遍 FBO 音浪双色分界、重低音裂隙呼吸（双眸静默保护）与指尖拖拽弹簧回弹**。

![Interactive Magnetic Prism Drag Demo](../images/prism_drag_demo.jpg)

---

## 一、核心思想：把「双界分割」下沉为统一屏幕空间有向距离场

既然表界与里界本身就在各个材质的片元着色器里通过 `reveal()` 进行混合，那么「径向裂隙（长按圆弧扩散）」和「常驻 `-45°` 棱镜分割」本质上只是同一个混合权重函数 `reveal()` 的两种距离场模式！

### 统一 4 分量参数：`uniform vec4 rift`

| 分量 | 含义 | 说明 |
| :--- | :--- | :--- |
| `rift.xy` | 分界线锚点屏幕物理像素坐标 | 原点位于画布左上角（`y` 向下），由实时骨骼投影点 + 扫掠/拖拽法向偏移合成 |
| `rift.z` | `prismScale` 激活标志与分辨率缩放 | `0.0` 表示关闭斜切退回径向模式；激活时为 `max(0.5, canvasWidth / 1920.0)` |
| `rift.w` | `bassShimmer` 低频呼吸能量 | `audio_enabled ? audio.bass * audio.audioPresence : 0.0`；**静音时严格为 `0.0`** |

### `-45°` 屏幕空间距离与「双眸禁震区」

在左上角原点的物理像素坐标系 `pt = vec2(gl_FragCoord.x, screen.y - gl_FragCoord.y)` 中，从左下指向右上的 `-45°` 斜线具有单位法向量 $\vec{n} = (\frac{\sqrt{2}}{2}, \frac{\sqrt{2}}{2})$ 与切向量 $\vec{t} = (\frac{\sqrt{2}}{2}, -\frac{\sqrt{2}}{2})$：

```glsl
vec2 rel = pt - rift.xy;
float d = (rel.x + rel.y) * 0.70710678; // < 0: 左上表界，> 0: 右下里界
float s = (rel.x - rel.y) * 0.70710678; // 沿裂隙线方向坐标，锚点处 s = 0

// 关键设计：锚点（眉心双眸）周围 ±75px 绝对静止，外围长线才随重低音产生 2.5px 波动
float eyeSafe = smoothstep(75.0 * scale, 175.0 * scale, abs(s));
float wave = sin(s / (26.0 * scale) - time * 7.2)
           + 0.45 * sin(s / (11.0 * scale) + time * 11.4);
float dRift = d + wave * (2.5 * scale) * rift.w * eyeSafe;
float splitBlend = smoothstep(-1.35 * scale, 1.35 * scale, dRift);
```

> **为什么要加 `eyeSafe`？**
> 重低音爆发时，如果整根斜线全段晃动，线身很容易切进角色瞳孔边缘产生视觉干扰。通过 `smoothstep(75, 175, abs(s))` 给眉心挖出一个静默安全区，就能同时做到「重低音时裂隙两端有生命力微颤」且「两眼正中纹丝不动」。

---

## 二、灵眸骨骼锚定：CPU 镜像投影

如果把分界线写死在屏幕正中，一旦用户展开右侧司辰仪（人物会向左平滑让位），或者屏幕换成 `21:9` 超宽屏，分界线就会立刻偏离脸部，把人物切得支离破碎。

正确解法是**在 CPU 侧镜像复刻人物头部顶点着色器的变换链路**，实时把角色眉心的设计坐标（例如 `(809, 408)`）投影到当前物理画布像素坐标 `eyeAnchorPx`：

1. 应用与 `person(part == 1)` 完全一致的颈部枢轴 `(806, 502)`、头部 `yaw / pitch` 凸面深度 `z`、滚动角 `skull.x` 与呼吸偏移；
2. 应用与 `stage` `project()` 完全一致的全身缩放/旋转/位移 `stagePose`、人物视差 `offset` 与超宽屏水平保护因子 `wide`；
3. 除以透视项 `clipW = 1 - z / 2600`，映射到物理像素 `(width, height)`。

最终效果：无论右侧面板是展开还是隐藏、屏幕是 `16:9 / 16:10 / 21:9`、还是人物正在随风大幅摇曳，`-45°` 金线永远误差 `< 1 px` 地穿过左右双眸之间。

---

## 三、两个极易踩中的着色器陷阱

### 陷阱 1：面部的径向平均混合覆盖了锋利的斜切线
在普通全屏淡入淡出模式下，头部材质常会对面部区域做一个统一的平滑过渡（防止径向圆弧扫过眼睛时出现生硬的半脸截断）。但在常驻双界同屏模式下，**必须在该分支前判断 `if (rift.z <= 0.0)`**——否则同屏时角色整张脸会被强行平均成半透灰红，毁掉「左眼翡翠、右眼猩红」的核心惊艳感。

### 陷阱 2：半渡闭眼守卫导致同屏模式下角色一直闭眼
原版过渡演出通常会在表里过渡深度 `depth ∈ [0.22, 0.64]` 时自动闭眼缓冲。进入常驻双界模式时，`reveal` 恰好停在 `0.5`，如果不把 `fullPass` 显式置 `false`，角色就会永久闭眼。因此必须严格区分「径向全切过渡态」与「棱镜斜切常驻/扫掠态」。

---

## 四、单 Pass 四重视觉联动

有了统一的 `dRift` 与 `splitBlend`，整幅画面的所有动态元素都可以零额外 FBO 开销地响应这条活裂隙：

1. **背景 + 四分件人物 + 四关节纸人链**：在共享 `reveal()` 首行加入 `if (rift.z > 0.0) return splitBlend;`，并放宽 `if (iris.z > 0.0 || rift.z > 0.0)`，瞬间实现全场景亚像素抗锯齿分界。
2. **越界草叶与荧光微粒实时燃烬（`gust / leaf`）**：把颜色过渡从顶点着色器挪到片元着色器，逐像素混合翡翠绿与绯红余烬，并在 `abs(dRift) < 3.6 * scale` 处叠加暖金火花边（`exp(-abs(dRift) / (3.6 * scale))`），一片树叶飘过金线时会肉眼可见地从叶尖开始引燃。
3. **双环 56 柱音浪单遍 FBO 切分（`avr-ring`）**：千万不要跑两遍 8-Pass `1024²` FBO！保持 8 遍 FBO 只按表界基色算一次，在最后一步贴回主屏幕的 `COMP_FS` 里根据 `splitBlend` 把右侧像素的能量与峰值热点重映射为绯红，并在跨线处打上一道香槟金高光。
4. **独立金白双晕裂隙线（1-Quad Overlay）**：在前景落叶之后画一个全屏四边形，绘制核心香槟金细线 + 左上翡翠冷光晕 + 右下绯红热光晕，并在 `rift.w > 0.01` 时叠加 `±2.2px` 的红绿微色散呼吸。

---

## 五、指尖拨界：二阶阻尼弹簧解析解

在双界同屏模式下，用户按住桌面任意空白处拖动时，将鼠标位移投影到 `-45°` 法向：

$$\Delta d = \frac{(\Delta x + \Delta y) \cdot \text{dpr}}{\sqrt{2}}$$

松手后，如果用普通的显式欧拉积分（`v += (-k*x - c*v)*dt`）做回弹，一旦用户开启低帧率省电模式或后台切回导致 `dt` 偏大，弹簧就会过冲甚至数值发散。

使用**欠阻尼简谐振子精确解析解**（复用代码见 [templates/js/damped-spring.js](../templates/js/damped-spring.js)），无论帧率是 `15 FPS` 还是 `240 FPS`，轨迹 100% 一致、绝不发散：

```js
// 固有频率 omega = 10.5 rad/s，阻尼比 zeta = 0.84（微过冲但利落收束）
const omega = 10.5, decay = 0.84 * omega;
const freq = Math.sqrt(omega * omega - decay * decay);
const fall = Math.exp(-decay * dt);
const c = Math.cos(freq * dt), s = Math.sin(freq * dt) / freq;
const nextX = fall * (x * c + (v + decay * x) * s);
const nextV = fall * (v * c - (decay * v + omega * omega * x) * s);
```

> **交互边界细节**：鼠标在 `#scene` 按下开始拖拽后，把 `pointermove` 和 `pointerup` 监听挂在 `window` 捕获阶段（`capture: true`），这样即使用户一路把裂隙拖到右侧 HUD 面板上方再松手，也不会出现拖拽丢失卡死的问题；而点击 HUD 内部控件起手时则不触发拖拽。
