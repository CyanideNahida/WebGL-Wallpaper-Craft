'use strict';
/**
 * WebGL-Wallpaper-Craft :: Stereo Dynamic-Range-Preserving Soft AGC (MIT)
 *
 * Solves the common Wallpaper Engine issue where default `audioinputvolume: 50`
 * and quiet OS playback produce raw peaks around 0.02..0.08, causing opacity-masked
 * audio visualizers to appear dead. Tracks a fast-attack / slow-release peak
 * envelope (`envPeak`) while preserving stereo separation and genuine musical dynamics.
 */

function createStereoSoftAGC(options = {}) {
  const floorPeak = options.floorPeak ?? 0.008;
  const idlePeak = options.idlePeak ?? 0.04;
  const silenceThreshold = options.silenceThreshold ?? 0.00012;
  const holdMs = options.holdMs ?? 440;
  const attackRate = options.attackRate ?? 14;
  const releaseRate = options.releaseRate ?? 0.52;
  const barRiseRate = options.barRiseRate ?? 29;
  const barFallRate = options.barFallRate ?? 11;
  const gamma = options.gamma ?? 0.88;

  const rawL = new Float32Array(64);
  const rawR = new Float32Array(64);
  const smoothL = new Float32Array(64);
  const smoothR = new Float32Array(64);
  const left32 = new Float32Array(32);
  const right32 = new Float32Array(32);
  const left16 = new Float32Array(16);
  const right16 = new Float32Array(16);

  let envPeak = 0.06;
  let latestPeak = 0;
  let lastSignalAt = -Infinity;
  let active = false;

  function sample(weAudioArray128, nowMs = performance.now()) {
    if (!weAudioArray128 || weAudioArray128.length < 128) return;
    let peak = 0;
    for (let i = 0; i < 64; i++) {
      const l = Math.max(0, Math.min(1, weAudioArray128[i] || 0));
      const r = Math.max(0, Math.min(1, weAudioArray128[i + 64] || 0));
      rawL[i] = l;
      rawR[i] = r;
      if (l > peak) peak = l;
      if (r > peak) peak = r;
    }
    latestPeak = peak;
    if (peak > silenceThreshold) lastSignalAt = nowMs;
  }

  function update(dt, sensitivity = 1.0, nowMs = performance.now()) {
    const live = (nowMs - lastSignalAt) < holdMs;
    if (live) {
      if (latestPeak > envPeak) {
        envPeak += (latestPeak - envPeak) * (1 - Math.exp(-dt * attackRate));
      } else {
        envPeak = Math.max(floorPeak, envPeak * Math.exp(-dt * releaseRate));
      }
    } else {
      envPeak = Math.max(idlePeak, envPeak * Math.exp(-dt * 0.8));
    }

    const normScale = 1 / Math.max(floorPeak, envPeak * 1.05);
    const rise = 1 - Math.exp(-dt * barRiseRate);
    const fall = 1 - Math.exp(-dt * barFallRate);
    let maxBar = 0;

    for (let i = 0; i < 64; i++) {
      const nl = live ? Math.min(1, Math.pow(Math.min(1, rawL[i] * normScale) * sensitivity, gamma)) : 0;
      const nr = live ? Math.min(1, Math.pow(Math.min(1, rawR[i] * normScale) * sensitivity, gamma)) : 0;
      smoothL[i] += (nl - smoothL[i]) * (nl > smoothL[i] ? rise : fall);
      smoothR[i] += (nr - smoothR[i]) * (nr > smoothR[i] ? rise : fall);
      if (smoothL[i] < 0.0008) smoothL[i] = 0;
      if (smoothR[i] < 0.0008) smoothR[i] = 0;
      if (smoothL[i] > maxBar) maxBar = smoothL[i];
      if (smoothR[i] > maxBar) maxBar = smoothR[i];
    }

    active = maxBar > 0.001;
    if (!active) return false;

    for (let i = 0; i < 32; i++) {
      left32[i] = (smoothL[i * 2] + smoothL[i * 2 + 1]) * 0.5;
      right32[i] = (smoothR[i * 2] + smoothR[i * 2 + 1]) * 0.5;
    }
    for (let i = 0; i < 16; i++) {
      const k = i * 4;
      left16[i] = (smoothL[k] + smoothL[k + 1] + smoothL[k + 2] + smoothL[k + 3]) * 0.25;
      right16[i] = (smoothR[k] + smoothR[k + 1] + smoothR[k + 2] + smoothR[k + 3]) * 0.25;
    }
    return true;
  }

  function reset() {
    rawL.fill(0); rawR.fill(0);
    smoothL.fill(0); smoothR.fill(0);
    left32.fill(0); right32.fill(0);
    left16.fill(0); right16.fill(0);
    envPeak = 0.06;
    latestPeak = 0;
    lastSignalAt = -Infinity;
    active = false;
  }

  return {
    sample,
    update,
    reset,
    get active() { return active; },
    get envPeak() { return envPeak; },
    smoothL, smoothR, left32, right32, left16, right16
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createStereoSoftAGC };
}
