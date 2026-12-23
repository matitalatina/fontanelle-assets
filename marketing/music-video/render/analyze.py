#!/usr/bin/env python3
"""Analyze the song and extract per-frame features used by the renderer."""
import subprocess, sys, wave, os
from pathlib import Path
import numpy as np

BASE = Path(__file__).resolve().parents[1]
SRC = BASE / "source" / "Fontanelle Italia (Bevi Gratis).m4a"
WORK = BASE / "work"
WORK.mkdir(exist_ok=True)
WAV = WORK / "audio_mono.wav"
SR = 44100
FPS = 30
HOP = SR // FPS  # 1470
WIN = 4096
OUT = WORK / "analysis.npz"

if not WAV.exists():
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(SRC), "-ac", "1", "-ar", str(SR), str(WAV)],
        check=True,
    )

with wave.open(str(WAV), "rb") as w:
    n = w.getnframes()
    raw = w.readframes(n)
x = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
n_frames = int(np.ceil(len(x) / HOP))
xpad = np.pad(x, (WIN, WIN))

window = np.hanning(WIN).astype(np.float32)
freqs = np.fft.rfftfreq(WIN, 1 / SR)

# ---- log-spaced spectrum bars (for the visualizer) ----
N_BARS = 96
f_lo, f_hi = 40.0, 16000.0
edges = np.geomspace(f_lo, f_hi, N_BARS + 1)
bin_edges = np.searchsorted(freqs, edges)

bands_def = {
    "bass": (30, 150),
    "lowmid": (150, 500),
    "mid": (500, 2000),
    "high": (2000, 8000),
    "air": (8000, 16000),
}

feat = {k: np.zeros(n_frames, np.float32) for k in bands_def}
bars = np.zeros((n_frames, N_BARS), np.float32)
flux = np.zeros(n_frames, np.float32)
rms = np.zeros(n_frames, np.float32)
wave_m = np.zeros((n_frames, 1920), np.float32)
prev_mag = np.zeros(WIN // 2 + 1, np.float32)

for i in range(n_frames):
    start = i * HOP
    seg = xpad[start:start + WIN]
    mag = np.abs(np.fft.rfft(seg * window))
    p = mag * mag
    for k, (lo, hi) in bands_def.items():
        sel = (freqs >= lo) & (freqs < hi)
        feat[k][i] = np.sqrt(p[sel].sum())
    for b in range(N_BARS):
        lo, hi = bin_edges[b], max(bin_edges[b] + 1, bin_edges[b + 1])
        bars[i, b] = np.sqrt(p[lo:hi].mean())
    flux[i] = np.maximum(0, mag - prev_mag).sum()
    prev_mag = mag
    rms[i] = np.sqrt((seg.astype(np.float64) ** 2).mean())

    # oscilloscope waveform: zero-crossing triggered
    s0 = start
    seg2 = xpad[s0:s0 + 2048]
    zc = np.where((seg2[:-1] <= 0) & (seg2[1:] > 0))[0]
    if len(zc):
        s0 = s0 + zc[0]
    seg3 = xpad[s0:s0 + 2048]
    idx = np.linspace(0, len(seg3) - 1, 1920)
    wave_m[i] = np.interp(idx, np.arange(len(seg3)), seg3)

# ---- normalize + smooth envelopes ----
def env_norm(v, pct=97, attack=0.55, release=0.12):
    v = v / (np.percentile(v, pct) + 1e-9)
    v = np.clip(v, 0, 1.6)
    out = np.empty_like(v)
    e = 0.0
    for i, val in enumerate(v):
        a = attack if val > e else release
        e += (val - e) * a
        out[i] = e
    return out

sm = {k: env_norm(feat[k]) for k in feat}
rms_s = env_norm(rms, 95, 0.4, 0.08)
flux_s = env_norm(flux, 98, 0.9, 0.3)

# bars normalized per-song with soft compression
bars = bars / (np.percentile(bars, 98) + 1e-9)
bars = np.clip(bars, 0, 1.0) ** 0.8
# smooth bars over time
for _ in range(2):
    bars[1:-1] = 0.6 * bars[1:-1] + 0.2 * (bars[:-2] + bars[2:])

# ---- onsets from spectral flux peaks ----
on_t, on_s = [], []
thr = np.convolve(flux_s, np.ones(90) / 90, mode="same") * 1.35 + 0.15
last = -100
for i in range(2, n_frames - 2):
    if flux_s[i] > thr[i] and flux_s[i] >= flux_s[i - 1] and flux_s[i] > flux_s[i + 1] and i - last > 7:
        on_t.append(i / FPS)
        on_s.append(float(min(1.5, flux_s[i])))
        last = i

np.savez_compressed(
    OUT,
    fps=FPS,
    duration=len(x) / SR,
    n_frames=n_frames,
    wave=wave_m.astype(np.float16),
    bars=bars.astype(np.float16),
    rms=rms_s.astype(np.float16),
    flux=flux_s.astype(np.float16),
    onsets_t=np.array(on_t, np.float32),
    onsets_s=np.array(on_s, np.float32),
    **{k: v.astype(np.float16) for k, v in sm.items()},
)

print(f"frames={n_frames} duration={len(x)/SR:.2f}s onsets={len(on_t)}")
for k in sm:
    print(f"  {k:6s} mean={sm[k].mean():.3f} max={sm[k].max():.3f}")
