#!/usr/bin/env python3
"""WebGL-Wallpaper-Craft :: Offline 60FPS Stereo 128-bin WE FFT Extractor (MIT)

Usage:
  python extract-fft-template.py path/to/bgm.flac --out-dir build-data --fps 60

Features:
  - Decodes any FFmpeg-supported audio file to 48 kHz stereo float32 PCM.
  - Maps 64 bins per channel across the musical harmonic range (36 Hz .. 6.5 kHz)
    with acoustic pink-tilt compensation so piano, strings, and vocals drive all
    bars cleanly without bass dominance crushing mid/highs.
  - Applies Weber-Fechner log compression + 3-bin spatial neighbor smoothing.
  - Outputs flat Float32LE binary [N_frames, 128] compatible with Wallpaper Engine's
    `wallpaperRegisterAudioListener` ([0..63] Left, [64..127] Right) plus a JSON
    audit summarizing duration, frame count, and top transient onset frames.
"""

from __future__ import annotations

import argparse
import json
import subprocess
from pathlib import Path
import numpy as np

SR = 48000
N_FFT = 2048
BINS = 64


def decode_pcm(path: Path) -> np.ndarray:
    cmd = [
        "ffmpeg", "-v", "error", "-i", str(path),
        "-vn", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"
    ]
    raw = subprocess.check_output(cmd)
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2)


def build_band_matrix() -> tuple[np.ndarray, np.ndarray]:
    freqs = np.fft.rfftfreq(N_FFT, d=1.0 / SR)
    u = np.linspace(0.0, 1.0, BINS + 1)
    # 36 Hz .. 6,500 Hz hybrid schedule tuned for acoustic OST / anime BGM
    edges = 36.0 + 960.0 * u + 5504.0 * (u ** 2.35)
    centers = 0.5 * (edges[:-1] + edges[1:])

    mat = np.zeros((BINS, len(freqs)), dtype=np.float32)
    for b in range(BINS):
        lo, hi = edges[b], edges[b + 1]
        mask = (freqs >= lo) & (freqs < hi)
        if not np.any(mask):
            mat[b, int(np.argmin(np.abs(freqs - centers[b])))] = 1.0
        else:
            f_sub = freqs[mask]
            half = max(12.0, 0.5 * (hi - lo))
            w = np.clip(1.0 - 0.30 * np.abs(f_sub - centers[b]) / half, 0.40, 1.0)
            mat[b, mask] = w / np.sum(w)

    tilt = np.clip((centers / 220.0) ** 0.72, 0.58, 6.5).astype(np.float32)
    return mat, tilt


def main() -> None:
    parser = argparse.ArgumentParser(description="Extract 60fps WE 128-bin stereo FFT binary.")
    parser.add_argument("audio", type=Path, help="Input audio file (FLAC/WAV/MP3)")
    parser.add_argument("--out-dir", type=Path, default=Path("build-data"), help="Output directory")
    parser.add_argument("--fps", type=int, default=60, help="Target video frame rate (default: 60)")
    args = parser.parse_args()

    if SR % args.fps != 0:
        raise ValueError(f"Sample rate {SR} must be divisible by fps {args.fps}")

    args.out_dir.mkdir(parents=True, exist_ok=True)
    pcm = decode_pcm(args.audio)
    spf = SR // args.fps
    n_frames = len(pcm) // spf
    duration = len(pcm) / SR

    mat, tilt = build_band_matrix()
    hann = np.hanning(N_FFT).astype(np.float32)
    hann_norm = 2.0 / np.sum(hann)

    half = N_FFT // 2
    padded = np.pad(pcm, ((half, half), (0, 0)), mode="constant")
    raw_spec = np.zeros((n_frames, BINS * 2), dtype=np.float32)
    rms_per_frame = np.zeros(n_frames, dtype=np.float32)

    for k in range(n_frames):
        c = k * spf + half
        seg = padded[c - half : c + half]
        rms = float(np.sqrt(np.mean(seg * seg)))
        rms_per_frame[k] = rms
        if rms < 1e-5:
            continue
        mag_l = np.abs(np.fft.rfft(seg[:, 0] * hann)) * hann_norm
        mag_r = np.abs(np.fft.rfft(seg[:, 1] * hann)) * hann_norm
        raw_spec[k, :BINS] = (mat @ mag_l) * tilt
        raw_spec[k, BINS:] = (mat @ mag_r) * tilt

    nonzero = raw_spec[raw_spec > 1e-6]
    ref_p995 = float(np.percentile(nonzero, 99.5)) if len(nonzero) else 1.0
    norm = np.clip(raw_spec / max(ref_p995, 1e-6), 0.0, 1.35)
    k_log = 14.0
    scaled = np.clip(np.log1p(norm * k_log) / np.log1p(1.25 * k_log), 0.0, 1.0).astype(np.float32)

    # 3-bin spatial smoothing to prevent 1px isolated needle spikes
    for offset in (0, BINS):
        ch = scaled[:, offset : offset + BINS]
        pad_ch = np.pad(ch, ((0, 0), (1, 1)), mode="edge")
        scaled[:, offset : offset + BINS] = (
            0.20 * pad_ch[:, :-2] + 0.60 * pad_ch[:, 1:-1] + 0.20 * pad_ch[:, 2:]
        )

    silent_mask = rms_per_frame < 0.00025
    scaled[silent_mask, :] = 0.0

    spec_bin = args.out_dir / f"spectrum_{args.fps}fps.bin"
    scaled.astype("<f4").tofile(spec_bin)

    # Detect top spectral flux onset candidates (spaced >= 1.5s apart) for timeline cueing
    flux = np.zeros(n_frames, dtype=np.float32)
    flux[1:] = np.sum(np.maximum(0.0, scaled[1:] - scaled[:-1]), axis=1)
    min_gap = int(args.fps * 1.5)
    order = np.argsort(flux)[::-1]
    onsets = []
    for idx in order:
        f = int(idx)
        if flux[f] <= 0:
            break
        if all(abs(f - prev) >= min_gap for prev in onsets):
            onsets.append(f)
        if len(onsets) >= 16:
            break
    onsets.sort()

    audit = {
        "input_file": args.audio.name,
        "sample_rate": SR,
        "fps": args.fps,
        "samples_per_frame": spf,
        "duration_sec": round(duration, 6),
        "total_frames": n_frames,
        "active_frames": int(np.sum(~silent_mask)),
        "spectrum_bin": spec_bin.name,
        "spectrum_bytes": spec_bin.stat().st_size,
        "top_onsets": [
            {"frame": f, "time_sec": round(f / args.fps, 3), "flux": round(float(flux[f]), 3)}
            for f in onsets
        ],
    }
    audit_path = args.out_dir / "spectrum_audit.json"
    audit_path.write_text(json.dumps(audit, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"OK: {n_frames} frames ({duration:.3f}s) -> {spec_bin} ({spec_bin.stat().st_size} B)")


if __name__ == "__main__":
    main()
