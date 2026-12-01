#!/usr/bin/env python3
"""
Local royalty-free score synthesizer (44100 Hz mono WAV).
Supports moods: horror, suspense (default), sports, drama.
Generates: sub-drone + tension layer + optional rain + impact risers/stingers at timestamps.
Duration = narration.duration + 0.4 s.
"""

import argparse
import json
import math
import wave
from pathlib import Path

import numpy as np

SAMPLE_RATE = 44100


def _add_rain(mix: np.ndarray, n_samples: int, rng: np.random.Generator, gain: float) -> None:
    white = rng.standard_normal(n_samples)
    kernel = np.ones(14, dtype=np.float64) / 14.0
    low = np.convolve(white, kernel, mode="same")
    # Subtract a wider average to remove DC rumble while keeping crisp night rain texture
    rumble = np.convolve(white, np.ones(90, dtype=np.float64) / 90.0, mode="same")
    mix += gain * (low - 0.55 * rumble)


def _synthesize_horror(
    t: np.ndarray,
    duration: float,
    impacts: list[float],
    rain: bool,
    rng: np.random.Generator,
) -> np.ndarray:
    n_samples = len(t)
    progress = t / max(duration, 1.0)

    # 1. Dark sub-drone (E1 41.2 Hz + detuned beating 42.1 Hz + eerie tritone Bb1 58.27 Hz)
    lfo = 0.72 + 0.28 * np.sin(2.0 * np.pi * 0.11 * t)
    drone = (
        0.30 * np.sin(2.0 * np.pi * 41.20 * t)
        + 0.18 * np.sin(2.0 * np.pi * 42.15 * t + 0.5)
        + 0.12 * np.sin(2.0 * np.pi * 58.27 * t + 1.2) * (0.4 + 0.6 * progress)
    ) * lfo

    # 2. Bowed-glass minor-second shimmer (slowly swells as dread escalates)
    vib = 1.0 + 0.004 * np.sin(2.0 * np.pi * 0.35 * t)
    shimmer_env = np.power(progress, 1.35) * (0.55 + 0.45 * np.sin(2.0 * np.pi * 0.18 * t))
    shimmer = (
        0.09 * shimmer_env * np.sin(2.0 * np.pi * 329.63 * vib * t)
        + 0.08 * shimmer_env * np.sin(2.0 * np.pi * 349.23 * vib * t + 0.9)
    )

    # 3. Accelerating heartbeat double-thump ("lub-dub")
    hb_rate = 0.85 + 0.85 * np.power(progress, 1.4)
    hb_phase = np.cumsum(hb_rate / SAMPLE_RATE) % 1.0
    lub = np.exp(-np.square((hb_phase - 0.08) / 0.028))
    dub = 0.72 * np.exp(-np.square((hb_phase - 0.22) / 0.025))
    hb_gain = 0.05 + 0.16 * np.power(progress, 0.9)
    heartbeat = hb_gain * (lub + dub) * np.sin(2.0 * np.pi * 52.0 * t)

    # 4. Subtle cold wind / room-tone ambience
    air = rng.standard_normal(n_samples)
    air_smooth = np.convolve(air, np.ones(48, dtype=np.float64) / 48.0, mode="same")

    mix = drone + shimmer + heartbeat + 0.05 * air_smooth
    if rain:
        _add_rain(mix, n_samples, rng, gain=0.11)

    # 5. Pre-impact tension riser + sharp jump-scare stinger + sub-boom
    for ts in impacts:
        if ts < 0.0 or ts >= duration:
            continue

        # 1.1s tension riser leading directly into the impact timestamp
        riser_len = min(int(1.1 * SAMPLE_RATE), int(ts * SAMPLE_RATE))
        if riser_len > 100:
            r_start = int(ts * SAMPLE_RATE) - riser_len
            rt = np.linspace(0.0, 1.0, riser_len, endpoint=False)
            r_freq = 180.0 + 520.0 * np.power(rt, 2.2)
            r_phase = np.cumsum(2.0 * np.pi * r_freq / SAMPLE_RATE)
            r_noise = rng.standard_normal(riser_len) * 0.12
            riser = np.power(rt, 2.5) * (0.20 * np.sin(r_phase) + r_noise)
            mix[r_start : r_start + riser_len] += riser

        # Heavy sub-drop boom + metallic horror screech transient at impact
        start_idx = int(ts * SAMPLE_RATE)
        boom_len = min(int(1.6 * SAMPLE_RATE), n_samples - start_idx)
        if boom_len <= 0:
            continue
        bt = np.linspace(0.0, boom_len / SAMPLE_RATE, boom_len, endpoint=False)
        freq_sweep = 29.0 + 78.0 * np.exp(-bt * 7.5)
        boom_phase = np.cumsum(2.0 * np.pi * freq_sweep / SAMPLE_RATE)
        sub_boom = 0.72 * np.sin(boom_phase) * np.exp(-bt * 2.9)

        # Dissonant metallic FM horror hit (decays quickly so speech stays clear)
        fm_mod = 12.0 * np.exp(-bt * 8.0) * np.sin(2.0 * np.pi * 173.0 * bt)
        screech = (
            0.22 * np.sin(2.0 * np.pi * 622.25 * bt + fm_mod)
            + 0.18 * np.sin(2.0 * np.pi * 659.25 * bt + fm_mod * 0.8)
        ) * np.exp(-bt * 5.2)
        crack = rng.standard_normal(boom_len) * np.exp(-bt * 32.0) * 0.28

        mix[start_idx : start_idx + boom_len] += sub_boom + screech + crack

    return mix


def synthesize_score(
    duration: float,
    impacts: list[float],
    rain: bool = False,
    mood: str = "suspense",
    seed: int = 42,
) -> np.ndarray:
    n_samples = int(math.ceil(duration * SAMPLE_RATE))
    t = np.linspace(0.0, duration, n_samples, endpoint=False, dtype=np.float64)
    rng = np.random.default_rng(seed)

    if mood == "horror":
        mix = _synthesize_horror(t, duration, impacts, rain, rng)
    else:
        # Original suspense/sports/drama bed
        lfo = 0.75 + 0.25 * np.sin(2.0 * np.pi * 0.14 * t)
        drone = (
            0.32 * np.sin(2.0 * np.pi * 55.0 * t)
            + 0.18 * np.sin(2.0 * np.pi * 82.41 * t + 0.4)
            + 0.10 * np.sin(2.0 * np.pi * 110.0 * t + 1.1)
        ) * lfo

        pulse_freq = 1.2 + 0.8 * (t / max(duration, 1.0))
        phase = np.cumsum(2.0 * np.pi * pulse_freq / SAMPLE_RATE)
        pulse_env = np.power(0.5 * (1.0 + np.sin(phase)), 6.0)
        pulse_gain = 0.08 + 0.16 * (t / max(duration, 1.0))
        pulses = pulse_gain * pulse_env * np.sin(2.0 * np.pi * 92.5 * t)
        mix = drone + pulses

        if rain:
            _add_rain(mix, n_samples, rng, gain=0.14)

        for ts in impacts:
            if ts < 0.0 or ts >= duration:
                continue
            start_idx = int(ts * SAMPLE_RATE)
            boom_len = min(int(1.4 * SAMPLE_RATE), n_samples - start_idx)
            if boom_len <= 0:
                continue
            bt = np.linspace(0.0, boom_len / SAMPLE_RATE, boom_len, endpoint=False)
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
    parser.add_argument(
        "--mood",
        default="suspense",
        choices=["horror", "suspense", "sports", "drama"],
        help="Score mood preset",
    )
    args = parser.parse_args()

    narr = json.loads(Path(args.narracao).read_text(encoding="utf-8"))
    duration = float(narr["duration"]) + 0.4
    impacts = [float(x) for x in args.impacts.split(",") if x.strip()]

    samples = synthesize_score(duration=duration, impacts=impacts, rain=args.rain, mood=args.mood)
    write_wav(Path(args.out), samples)
    print(f"[trilha] wrote {args.out} ({duration:.2f}s, 44100 Hz mono, mood={args.mood}, impacts={len(impacts)}, rain={args.rain})")


if __name__ == "__main__":
    main()
