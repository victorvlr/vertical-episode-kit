#!/usr/bin/env python3
"""
Local royalty-free score synthesizer (44100 Hz mono WAV).
Generates: low drone + optional rain + rising tension pulses + impact booms at timestamps.
Duration = narration.duration + 0.4 s.
"""

import argparse
import json
import math
import wave
from pathlib import Path

import numpy as np

SAMPLE_RATE = 44100


def synthesize_score(
    duration: float,
    impacts: list[float],
    rain: bool = False,
    seed: int = 42,
) -> np.ndarray:
    n_samples = int(math.ceil(duration * SAMPLE_RATE))
    t = np.linspace(0.0, duration, n_samples, endpoint=False, dtype=np.float64)
    rng = np.random.default_rng(seed)

    # 1. Low dark drone (55 Hz A1 + 82.4 Hz E2 + subtle LFO)
    lfo = 0.75 + 0.25 * np.sin(2.0 * np.pi * 0.14 * t)
    drone = (
        0.32 * np.sin(2.0 * np.pi * 55.0 * t)
        + 0.18 * np.sin(2.0 * np.pi * 82.41 * t + 0.4)
        + 0.10 * np.sin(2.0 * np.pi * 110.0 * t + 1.1)
    ) * lfo

    # 2. Rising tension pulses (accelerate slightly toward the end)
    pulse_freq = 1.2 + 0.8 * (t / max(duration, 1.0))
    phase = np.cumsum(2.0 * np.pi * pulse_freq / SAMPLE_RATE)
    pulse_env = np.power(0.5 * (1.0 + np.sin(phase)), 6.0)
    pulse_gain = 0.08 + 0.16 * (t / max(duration, 1.0))
    pulses = pulse_gain * pulse_env * np.sin(2.0 * np.pi * 92.5 * t)

    mix = drone + pulses

    # 3. Optional rain bed (filtered noise)
    if rain:
        white = rng.standard_normal(n_samples)
        # Simple 1-pole low-pass + high-pass texture for rain
        kernel = np.ones(12, dtype=np.float64) / 12.0
        rain_bed = np.convolve(white, kernel, mode="same")
        mix += 0.14 * rain_bed

    # 4. Impact booms at specified timestamps
    for ts in impacts:
        if ts < 0.0 or ts >= duration:
            continue
        start_idx = int(ts * SAMPLE_RATE)
        boom_len = min(int(1.4 * SAMPLE_RATE), n_samples - start_idx)
        if boom_len <= 0:
            continue
        bt = np.linspace(0.0, boom_len / SAMPLE_RATE, boom_len, endpoint=False)
        # Pitch-drop sub boom (95 Hz -> 34 Hz) + transient crack
        freq_sweep = 34.0 + 61.0 * np.exp(-bt * 6.5)
        boom_phase = np.cumsum(2.0 * np.pi * freq_sweep / SAMPLE_RATE)
        env = np.exp(-bt * 3.2)
        crack = rng.standard_normal(boom_len) * np.exp(-bt * 28.0) * 0.25
        boom = (0.75 * np.sin(boom_phase) * env) + crack
        mix[start_idx : start_idx + boom_len] += boom

    # Gentle fade in (0.3s) and fade out (0.4s)
    fade_in = min(int(0.3 * SAMPLE_RATE), n_samples)
    fade_out = min(int(0.4 * SAMPLE_RATE), n_samples)
    if fade_in > 0:
        mix[:fade_in] *= np.linspace(0.0, 1.0, fade_in)
    if fade_out > 0:
        mix[-fade_out:] *= np.linspace(1.0, 0.0, fade_out)

    # Soft clip and normalize to -1 dBFS
    mix = np.tanh(mix)
    peak = np.max(np.abs(mix)) or 1.0
    mix = (mix / peak) * 0.89
    return (mix * 32767.0).astype(np.int16)


def write_wav(path: Path, samples: np.ndarray) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(samples.tobytes())


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate procedural score WAV.")
    parser.add_argument("--narracao", required=True, help="Path to narracao.json")
    parser.add_argument("--out", default="public/ep/trilha.wav", help="Output WAV path")
    parser.add_argument("--impacts", default="", help="Comma-separated impact timestamps in seconds")
    parser.add_argument("--rain", action="store_true", help="Include procedural rain texture")
    args = parser.parse_args()

    narr = json.loads(Path(args.narracao).read_text(encoding="utf-8"))
    duration = float(narr["duration"]) + 0.4
    impacts = [float(x) for x in args.impacts.split(",") if x.strip()]

    samples = synthesize_score(duration=duration, impacts=impacts, rain=args.rain)
    write_wav(Path(args.out), samples)
    print(f"[trilha] wrote {args.out} ({duration:.2f}s, 44100 Hz mono, impacts={len(impacts)}, rain={args.rain})")


if __name__ == "__main__":
    main()
