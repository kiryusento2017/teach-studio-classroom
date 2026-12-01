"""Crop BGM segment (44.60s..90.00s) and analyze beats/onsets/envelopes -> data/huygens_audio.json.

Modelled after pdoom-video/analysis/analyze.py using ffmpeg + numpy + scipy
so it runs offline with zero extra heavy dependencies.
"""
import json
import math
import subprocess
from pathlib import Path

import numpy as np
from scipy.ndimage import median_filter, uniform_filter1d
from scipy.signal import butter, find_peaks, sosfiltfilt

LESSON_DIR = Path(__file__).resolve().parent.parent
SRC_MP3 = Path("/Users/finiverse/Downloads/阿鲲-开赛吧，来吧，一起嗨！Lets Begin,Lets Hi.mp3")
OUT_MP3 = LESSON_DIR / "media" / "huygens_bgm.mp3"
OUT_JSON = LESSON_DIR / "data" / "huygens_audio.json"

CLIP_START = 46.57
CLIP_END = 90.00
CLIP_DUR = CLIP_END - CLIP_START  # 43.43s
SR = 44100
FPS = 100


def crop_audio():
    OUT_MP3.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg", "-y", "-v", "error",
        "-ss", f"{CLIP_START:.3f}",
        "-i", str(SRC_MP3),
        "-t", f"{CLIP_DUR:.3f}",
        "-af", f"afade=t=in:st=0:d=0.10,afade=t=out:st={CLIP_DUR - 0.85:.3f}:d=0.85",
        "-c:a", "libmp3lame", "-b:a", "192k",
        str(OUT_MP3),
    ]
    subprocess.run(cmd, check=True)
    print(f"Cropped audio -> {OUT_MP3} ({OUT_MP3.stat().st_size / 1024:.1f} KB)")


def load_pcm(path: Path, sr: int = SR) -> np.ndarray:
    raw = subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", str(path),
        "-ac", "1", "-ar", str(sr), "-f", "f32le", "-",
    ])
    return np.frombuffer(raw, dtype=np.float32)


def band_sos(lo, hi, sr):
    if lo and hi:
        return butter(4, [lo, hi], btype="band", fs=sr, output="sos")
    if hi:
        return butter(4, hi, btype="low", fs=sr, output="sos")
    return butter(4, lo, btype="high", fs=sr, output="sos")


def frame_rms(x: np.ndarray, sr: int, fps: int = FPS, win: int = 2048) -> np.ndarray:
    hop = sr / fps
    n = int(math.ceil(len(x) / sr * fps))
    pad = np.pad(x, (win // 2, win // 2 + int(hop) + 2))
    idx = (np.arange(n) * hop).astype(int)
    c = np.concatenate([[0.0], np.cumsum(pad.astype(np.float64) ** 2)])
    e = (c[idx + win] - c[idx]) / win
    return np.sqrt(np.maximum(e, 0.0))


def smooth_env(x: np.ndarray, fps: int = FPS, attack: float = 0.012, release: float = 0.095) -> np.ndarray:
    aa = math.exp(-1.0 / (attack * fps))
    ar = math.exp(-1.0 / (release * fps))
    y = np.empty_like(x)
    s = 0.0
    for i, v in enumerate(x):
        a = aa if v > s else ar
        s = a * s + (1.0 - a) * v
        y[i] = s
    return y


def norm01(x: np.ndarray, pct: float = 99.0) -> np.ndarray:
    ref = float(np.percentile(x, pct))
    return np.clip(x / (ref + 1e-12), 0.0, 1.0)


def band_onsets(x, sr, lo, hi, win=0.012, hop_s=0.002, min_gap=0.16, rel_db=9.0):
    xb = sosfiltfilt(band_sos(lo, hi, sr), x)
    h = int(hop_s * sr)
    w = int(win * sr)
    e = np.convolve(xb.astype(np.float64) ** 2, np.ones(w) / w, mode="same")[::h]
    db = 10.0 * np.log10(e + 1e-10)
    fps = sr / h
    d = uniform_filter1d(np.diff(db, prepend=db[0]), 3)
    lag = int(0.02 * fps)
    rise = db - np.concatenate([np.full(lag, db[0]), db[:-lag]])
    floor = median_filter(db, int(1.0 * fps) | 1)
    pk, _ = find_peaks(rise, height=rel_db, distance=int(min_gap * fps))
    times, strength = [], []
    for p in pk:
        a = max(0, p - lag)
        q = a + int(np.argmax(d[a : p + 1]))
        peak_db = float(db[p : p + int(0.03 * fps)].max())
        if peak_db < floor[p] + 3.0:
            continue
        times.append(q / fps)
        strength.append(peak_db)
    return np.array(times), np.array(strength)


def strength01(db_vals, lo_pct=5, hi_pct=95):
    if len(db_vals) == 0:
        return db_vals
    lo, hi = np.percentile(db_vals, lo_pct), np.percentile(db_vals, hi_pct)
    return np.clip((db_vals - lo) / (hi - lo + 1e-9) * 0.8 + 0.2, 0.0, 1.0)


def fit_beat_grid(x: np.ndarray, sr: int, duration: float, kick_t: np.ndarray, kick_db: np.ndarray):
    hop = 512
    win = 2048
    n_frames = (len(x) - win) // hop
    frames = np.lib.stride_tricks.as_strided(
        x, shape=(n_frames, win), strides=(x.strides[0] * hop, x.strides[0])
    )
    window = np.hanning(win).astype(np.float32)
    spec = np.abs(np.fft.rfft(frames * window, axis=1))
    log_spec = np.log1p(spec * 10.0)
    flux = np.maximum(0.0, np.diff(log_spec, axis=0, prepend=log_spec[:1])).mean(axis=1)
    ofps = sr / hop

    # Focus scoring on the rhythmic driving region (t >= 7.2s .. 37.0s)
    def score(P, off):
        ts = off + P * np.arange(int((duration - off) / P) + 1)
        ts = ts[(ts >= 7.2) & (ts <= 37.0)]
        idx = np.round(ts * ofps).astype(int)
        idx = idx[(idx > 2) & (idx < len(flux) - 2)]
        return float(np.maximum.reduce([flux[idx - 1], flux[idx], flux[idx + 1]]).mean())

    best = (0.0, 126.0, 0.0)
    for bpm in np.arange(124.0, 128.0, 0.05):
        P = 60.0 / bpm
        for off in np.arange(0.0, P, 0.005):
            sc = score(P, off)
            if sc > best[0]:
                best = (sc, bpm, off)
    _, bpm0, off0 = best
    for bpm in np.arange(bpm0 - 0.08, bpm0 + 0.08, 0.002):
        P = 60.0 / bpm
        for off in np.arange(off0 - 0.01, off0 + 0.01, 0.001):
            sc = score(P, off)
            if sc > best[0]:
                best = (sc, bpm, off)
    _, bpm, off = best
    P = 60.0 / bpm

    # Refine phase against strong kicks in the driving section
    strong_k = kick_t[(kick_t >= 7.2) & (kick_t <= 37.0) & (kick_db >= np.percentile(kick_db, 40))]
    n = np.round((strong_k - off) / P)
    res = strong_k - (off + n * P)
    res_in = res[np.abs(res) < 0.055]
    if len(res_in) >= 5:
        off = off + float(np.median(res_in))
    off = off - P * math.floor(off / P)
    return bpm, P, off, res_in


def main():
    crop_audio()
    x = load_pcm(OUT_MP3, SR)
    duration = len(x) / SR

    # Envelopes at 100 fps
    n = int(math.ceil(duration * FPS))
    raw_rms = frame_rms(x, SR)[:n]
    raw_low = frame_rms(sosfiltfilt(band_sos(None, 150, SR), x), SR)[:n]
    raw_mid = frame_rms(sosfiltfilt(band_sos(150, 2000, SR), x), SR)[:n]
    raw_high = frame_rms(sosfiltfilt(band_sos(4000, None, SR), x), SR)[:n]

    env = {
        "rms": [round(float(v), 3) for v in norm01(smooth_env(raw_rms, attack=0.015, release=0.11))],
        "loudness": [round(float(v), 3) for v in norm01(smooth_env(raw_rms, attack=0.04, release=0.22))],
        "low": [round(float(v), 3) for v in norm01(smooth_env(raw_low, attack=0.010, release=0.085))],
        "mid": [round(float(v), 3) for v in norm01(smooth_env(raw_mid, attack=0.015, release=0.10))],
        "high": [round(float(v), 3) for v in norm01(smooth_env(raw_high, attack=0.010, release=0.075))],
    }

    # Drum onsets
    kt, kdb = band_onsets(x, SR, None, 130, win=0.012, min_gap=0.18, rel_db=8.5)
    st, sdb = band_onsets(x, SR, 1500, 5000, win=0.010, min_gap=0.15, rel_db=9.5)
    ks = strength01(kdb)
    ss = strength01(sdb)

    # Beat grid
    bpm, P, off, res_in = fit_beat_grid(x, SR, duration, kt, kdb)
    beats = off + P * np.arange(int((duration - off) / P) + 1)

    # Locate the exact drop kick near t ≈ 7.62s (original ~54.19s) to anchor bar downbeat phase
    drop_candidates = kt[(kt >= 7.2) & (kt <= 8.2)]
    drop_t = float(drop_candidates[np.argmax(kdb[(kt >= 7.2) & (kt <= 8.2)])]) if len(drop_candidates) else 7.62
    drop_beat_idx = int(np.argmin(np.abs(beats - drop_t)))
    bar_phase = drop_beat_idx % 4
    downbeats = beats[(np.arange(len(beats)) % 4) == bar_phase]

    # Locate silence air-gap before drop (t in 6.5..7.6 where rms < 0.08)
    rms_arr = np.array(env["rms"])
    t_arr = np.arange(len(rms_arr)) / FPS
    gap_mask = (t_arr >= 6.4) & (t_arr <= 7.6) & (rms_arr < 0.08)
    gap_ts = t_arr[gap_mask]
    silence_start = round(float(gap_ts[0]), 3) if len(gap_ts) else 6.95
    silence_end = round(float(gap_ts[-1]), 3) if len(gap_ts) else 7.35

    def nearest_strong_kick(target, radius=0.55):
        m = (kt >= target - radius) & (kt <= target + radius)
        if not np.any(m):
            return round(float(beats[np.argmin(np.abs(beats - target))]), 3)
        idx = np.where(m)[0][np.argmax(kdb[m])]
        return round(float(kt[idx]), 3)

    cues = {
        "wake_end": round(float(beats[np.argmin(np.abs(beats - 1.90))]), 3),
        "single_ignite": round(float(beats[np.argmin(np.abs(beats - 2.38))]), 3),
        "buildup_start": round(float(beats[np.argmin(np.abs(beats - 5.71))]), 3),
        "silence_start": silence_start,
        "silence_end": silence_end,
        "drop_dense": round(drop_t, 3),
        "envelope_lock": nearest_strong_kick(12.12, 0.5),
        "plane_reveal": nearest_strong_kick(14.99, 0.5),
        "climax_surge": nearest_strong_kick(20.95, 0.55),
        "climax_peak": nearest_strong_kick(22.86, 0.55),
        "climax_apex": nearest_strong_kick(30.96, 0.55),
        "outro_start": nearest_strong_kick(36.19, 0.5),
        "fade_end": round(duration, 3),
    }

    sections = [
        {"name": "wake", "label": "入场唤醒", "start": 0.0, "end": cues["wake_end"]},
        {"name": "micro_single", "label": "阶段 01 · 局部微距", "start": cues["wake_end"], "end": cues["buildup_start"]},
        {"name": "buildup_hold", "label": "阶段 01→02 · 蓄力悬停", "start": cues["buildup_start"], "end": cues["drop_dense"]},
        {"name": "envelope_lock", "label": "阶段 02 · 包络锁定", "start": cues["drop_dense"], "end": cues["plane_reveal"]},
        {"name": "macro_chain", "label": "阶段 03 · 链式推进", "start": cues["plane_reveal"], "end": cues["outro_start"]},
        {"name": "outro_snapback", "label": "尾声收束 · 归位", "start": cues["outro_start"], "end": cues["fade_end"]},
    ]

    doc = {
        "source_clip": {"start": CLIP_START, "end": CLIP_END},
        "duration": round(duration, 3),
        "bpm": round(bpm, 3),
        "beat_period": round(P, 5),
        "time_signature": 4,
        "fps": FPS,
        "cues": cues,
        "sections": sections,
        "beats": [round(float(t), 3) for t in beats],
        "downbeats": [round(float(t), 3) for t in downbeats],
        "features": env,
        "onsets": {
            "kick": [[round(float(t), 3), round(float(s), 3)] for t, s in zip(kt, ks)],
            "snare": [[round(float(t), 3), round(float(s), 3)] for t, s in zip(st, ss)],
        },
    }

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote {OUT_JSON} ({OUT_JSON.stat().st_size / 1024:.1f} KB)")
    print(f"BPM={bpm:.3f}  P={P:.5f}s  first_beat={off:.4f}s  kick_res_std={res_in.std()*1000:.1f}ms (n={len(res_in)})")
    print("Cues:", json.dumps(cues, indent=2, ensure_ascii=False))
    print("Downbeats (first 12):", doc["downbeats"][:12])


if __name__ == "__main__":
    main()
