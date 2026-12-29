# 05 · 确定性 60FPS 离线宣传视频渲染管线（零录屏掉帧）

做好一张 WebGL2 动态壁纸后，在 B 站、YouTube 或 Steam 创意工坊展示时，千万不要用 OBS 实时录屏——中端显卡一边跑 2K 8-Pass FBO 一边高码率编码几乎必掉帧，手动操作也绝对卡不准毫秒级的钢琴瞬态。

本章记录我们实战跑通的**虚拟时钟确定性离线渲染管线**：实测在 GTX 1660 Ti 上零报错跑完 `5,472` 帧 `2560×1440 @ 60.00 FPS` 无损管道母带，且两次独立运行产出 **SHA-256 比特级完全一致**的视频。

---

## 一、核心架构：时间解耦 + 无落盘 FFmpeg 管道

```text
  无损原曲 (FLAC 48kHz/24bit)
        │
        ▼  [1. 离线频谱解算 extract-fft.py]
  spectrum_60fps.bin (N × 128 Float32) + 50ms 瞬态审计表
        │
        ▼  [2. Playwright 虚拟时钟注入 preload-director.js]
  只读挂载壁纸原目录 (127.0.0.1 本地服务, 零修改源码)
  固定推进 dt = 1000/60 ms · 逐帧喂入 128-bin 频谱 · 帧号驱动镜头与字幕
        │
        ▼  [3. CDP Page.captureScreenshot 内存直出]
  FFmpeg stdin (image2pipe, 不写数千张临时图伤 SSD) + 无损原曲混流
        │
        ▼
  540p30 代理审片样片 (2分钟) ──▶ 确认无误 ──▶ 2K60 / 4K60 终版母带 + 工坊 WebP 动图
```

### 为什么这套架构稳如磐石？
1. **绝对零掉帧**：通过 `page.addInitScript` 在壁纸脚本加载前接管 `performance.now()`、`Date`、`requestAnimationFrame` 与确定性随机数种子（`mulberry32`）。每推进一帧只让物理时钟精确走 `16.6667 ms`，即使某帧 2K 渲染耗时 `350 ms`，合出来的视频依然是教科书级平滑的 `60.000 FPS`。
2. **壁纸原目录严格只读**：所有导演脚本、字幕层与渲染器都放在独立视频工程目录里，通过 Playwright 的 `Proxy` 与 `addInitScript` 透明捕获 `glScene`、`audio`、`motion` 与 `clock` 实例，一行壁纸源码都不用改。
3. **两阶段先 Proxy 后 Master**：
   - 先跑 `--mode proxy`（`960×540 @ 30fps`，内部物理依然按 `60Hz` 逐帧步进保证弹簧与频谱时序与母带 100% 一致，每 2 帧截 1 帧），约 2 分钟即可出完整带音轨样片 + 14 张关键节点 QA 图；
   - 审完卡点、字幕边距、裂隙幅度与色域全过关后，再跑 `--mode master`（`2560×1440 @ 60fps`）一锤定音。

---

## 二、实战抓出的 4 个核心深坑与解法

### 坑 1：Chrome JPEG 管道导致的 `BT.601` 偏色暗坑（极易忽略）
- **症状**：把 Playwright 截出的 JPEG 流直接通过 `-f image2pipe -vcodec mjpeg` 喂给 `libx264` 时，用 `ffprobe` 查成品会发现 `color_space` 被静默标成了标清 **`bt470bg`（BT.601）**。传上 B 站或 YouTube 后，翠绿色会发灰发黄，猩红色会发闷偏暗。
- **根治方案**：
  - **Proxy 快速样片（JPEG 管道）**：显式执行全范围 BT.601 → 电视范围 BT.709 矩阵转换并写入流元数据：
    ```text
    -vf "scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv420p"
    -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv
    ```
  - **2K60 / 4K60 终版母带（无损 PNG 管道）**：直接改用 `-vcodec png` + 无损 PNG 截帧（杜绝 JPEG 4:2:0 二次压缩糊掉细字与发光金线），配合：
    ```text
    -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p"
    -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv
    -c:v libx264 -preset slow -crf 15 -pix_fmt yuv420p -c:a aac -b:a 320k -movflags +faststart
    ```
  - 并在编码结束后的 `ffprobe` 自动断言里强制校验 `color_space === 'bt709'`。

### 坑 2：0.5 秒粗扫音频包络导致卡点全盘偏早 ~300ms
- **教训**：如果只用 `0.5s` 滑窗看能量曲线来定切点，钢琴第一声清脆重音往往落在窗口后半段，导致视觉切入比真实听感早了 15–20 帧。
- **正解**：对所有预定转场窗口做 **50ms（每 3 帧）细粒度分频段扫描**（低频 `<250 Hz`、中频 `250–2500 Hz`、高频 `>2500 Hz`），锁定中高频突跃的精确帧号，再写入冻结的 `timeline.spec.json`。

### 坑 3：离线渲染严禁使用 CSS `transition` / `animation`
CSS 过渡走的是真实挂钟时间，而离线渲染每帧耗时随场景复杂度波动（`40 ms` 到 `1500 ms` 不等），开启 CSS 过渡会导致面板、光环和字幕在视频里瞬间闪烁或抽搐。
- **正解**：注入 `#scene *, #scene *::before, #scene *::after { animation: none !important; transition: none !important; }`，并由导演脚本根据虚拟毫秒 `ms` 手动写入旋转角度与所有字幕透明度。

### 坑 4：长按裂隙时间太长会提前剧透高潮
宣传片讲究情绪递进。如果前段「长按预览裂隙」按住超过 1 秒，壁纸会直接铺满 100% 全屏里界，提前泄掉后面管弦大高潮切换里界的爆发力。把试探性长按收短到 **约 0.5 秒（30 帧）**，让裂隙恰好撕开 55% 露出禁忌细节后立刻弹回表界，戏剧张力会翻倍。

---

## 三、如何顺带直出创意工坊动图（WebP / GIF）

母带压制完毕后，直接从最吸睛的双界同屏高潮段切出 8 秒循环动图挂进工坊简介，无需二次渲染：

```bash
ffmpeg -y -ss 74.25 -i Nahida_DualRealm_2K60.mp4 -t 8.15 -an \
  -vf "fps=15,scale=800:-2:flags=lanczos" \
  -c:v libwebp_anim -quality 75 -loop 0 Workshop_Split.webp
```

实测 8 秒 `800×450 @ 15fps` 高清动图体积仅约 `3.2 MB`，远低于 Steam 创意工坊 `8 MB` 附件上限。
