import fs from "node:fs";
import path from "node:path";
import { AUDIO_MIX, NARRATION_TARGET_SEC } from "../kit/layout";
import { Lang, DEFAULT_VOICES } from "../i18n";
import type { Narracao } from "../kit/narracao";
import { Finding, finding } from "./types";

export type WavStats = { duration: number; sampleRate: number; channels: number; peak: number; rms: number; silent: boolean };

export function readWavStats(filePath: string): WavStats {
  const buf = fs.readFileSync(filePath);
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error(`${filePath} is not a WAV file`);
  }
  let offset = 12;
  let channels = 1;
  let sampleRate = 24000;
  let bits = 16;
  let dataOffset = -1;
  let dataSize = 0;
  while (offset + 8 <= buf.length) {
    const id = buf.toString("ascii", offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (id === "fmt ") {
      channels = buf.readUInt16LE(start + 2);
      sampleRate = buf.readUInt32LE(start + 4);
      bits = buf.readUInt16LE(start + 14);
    } else if (id === "data") {
      dataOffset = start;
      dataSize = size;
      break;
    }
    offset = start + size + (size % 2);
  }
  if (dataOffset < 0) throw new Error(`${filePath} has no WAV data chunk`);
  const bytesPerSample = Math.max(1, bits / 8);
  const sampleCount = Math.floor(dataSize / bytesPerSample);
  let peak = 0;
  let sumSq = 0;
  const stride = Math.max(1, Math.floor(sampleCount / 250000)); // subsample long files
  let n = 0;
  for (let i = 0; i < sampleCount; i += stride) {
    const o = dataOffset + i * bytesPerSample;
    if (o + bytesPerSample > buf.length) break;
    let v = 0;
    if (bits === 16) v = buf.readInt16LE(o) / 32768;
    else if (bits === 8) v = (buf[o]! - 128) / 128;
    else if (bits === 24) {
      const b0 = buf[o]!, b1 = buf[o + 1]!, b2 = buf[o + 2]!;
      let raw = b0 | (b1 << 8) | (b2 << 16);
      if (raw & 0x800000) raw -= 0x1000000;
      v = raw / 8388608;
    } else if (bits === 32) v = buf.readFloatLE(o);
    const a = Math.abs(v);
    if (a > peak) peak = a;
    sumSq += v * v;
    n++;
  }
  const rms = n ? Math.sqrt(sumSq / n) : 0;
  const duration = sampleCount / (sampleRate * channels);
  return { duration, sampleRate, channels, peak, rms, silent: rms < 0.004 };
}

export function checkAudioFiles(opts: {
  epDir: string;
  narracao?: Narracao;
  lang?: Lang;
  enforceDuration: boolean;
}): Finding[] {
  const out: Finding[] = [];
  const wav = path.join(opts.epDir, "narracao.wav");
  const mp3 = path.join(opts.epDir, "narracao.mp3");
  const music = path.join(opts.epDir, "trilha.wav");

  if (!fs.existsSync(wav) && !fs.existsSync(mp3)) {
    out.push(finding("audio", "missing-narration", `No narration audio in ${opts.epDir} (expected narracao.wav or narracao.mp3)`));
    return out;
  }
  if (fs.existsSync(wav)) {
    let stats: WavStats;
    try {
      stats = readWavStats(wav);
    } catch (err) {
      out.push(finding("audio", "missing-narration", err instanceof Error ? err.message : String(err)));
      return out;
    }
    if (stats.silent) {
      out.push(finding("audio", "silent-narration", `narracao.wav looks silent (RMS ${stats.rms.toFixed(4)})`));
    }
    if (stats.peak >= 0.99) {
      out.push(finding("audio", "clipping", `narracao.wav peaks at ${stats.peak.toFixed(3)} (≥ 0.99) — likely clipping`));
    }
    if (opts.enforceDuration) {
      const dur = opts.narracao?.duration ?? stats.duration;
      if (dur < NARRATION_TARGET_SEC.min || dur > NARRATION_TARGET_SEC.max) {
        out.push(
          finding(
            "audio",
            "duration-range",
            `Narration duration ${dur.toFixed(2)}s is outside the ${NARRATION_TARGET_SEC.min}–${NARRATION_TARGET_SEC.max}s target`,
          ),
        );
      }
    }
    if (fs.existsSync(music)) {
      try {
        const bed = readWavStats(music);
        const narrLevel = stats.rms * AUDIO_MIX.narration;
        const musicLevel = bed.rms * AUDIO_MIX.music;
        if (musicLevel >= narrLevel * 0.85 && !bed.silent) {
          out.push(
            finding(
              "audio",
              "music-too-loud",
              `Music (RMS ${bed.rms.toFixed(3)} × ${AUDIO_MIX.music}) is not safely below narration (RMS ${stats.rms.toFixed(3)} × ${AUDIO_MIX.narration})`,
            ),
          );
        }
        if (bed.peak * AUDIO_MIX.music >= 0.99) {
          out.push(finding("audio", "clipping", `Score bed would clip after mix (peak ${bed.peak.toFixed(3)} × ${AUDIO_MIX.music})`));
        }
      } catch (err) {
        out.push(finding("audio", "music-too-loud", err instanceof Error ? err.message : String(err), "warn"));
      }
    }
  } else {
    out.push(finding("audio", "missing-narration", "narracao.mp3 exists but narracao.wav is missing; peak/silence cannot be measured", "warn"));
  }
  return out;
}

export function checkVoiceFallback(lang: Lang, source: string): Finding[] {
  const out: Finding[] = [];
  const voices = DEFAULT_VOICES[lang] ?? [];
  if (voices.length < 1) {
    out.push(finding("audio", "voice-fallback", `No voices registered for ${lang}`));
  }
  if (voices.length < 2 && lang !== "hi-IN") {
    // Hindi has a flaky second voice; still listed. Other langs must have ≥2 verified voices.
    out.push(finding("audio", "voice-fallback", `${lang} has fewer than 2 fallback voices`));
  }
  for (const v of voices) {
    if (!source.includes(v)) {
      out.push(finding("audio", "voice-fallback", `Voice ${v} for ${lang} is not wired into the narration script / voices.json`));
    }
  }
  return out;
}

export function checkMixConstants(root: string): Finding[] {
  const out: Finding[] = [];
  for (const rel of ["src/episodes/Episode2D.tsx", "src/episodes/Episode3D.tsx"]) {
    const src = fs.readFileSync(path.join(root, rel), "utf8");
    const narr = /narracao\.mp3[^>]{0,80}volume=\{([^}]+)\}/.exec(src);
    const mus = /trilha\.wav[^>]{0,80}volume=\{([^}]+)\}/.exec(src);
    const nv = narr ? Number(narr[1]) : NaN;
    const mv = mus ? Number(mus[1]) : NaN;
    if (!Number.isFinite(nv) || nv < 0.95) {
      out.push(finding("audio", "music-too-loud", `${rel} narration volume should stay at 1.0 (got ${narr?.[1] ?? "missing"})`));
    }
    if (!Number.isFinite(mv) || mv >= nv) {
      out.push(finding("audio", "music-too-loud", `${rel} music volume ${mus?.[1] ?? "missing"} must stay below narration`));
    }
    if (Number.isFinite(mv) && Math.abs(mv - AUDIO_MIX.music) > 0.05) {
      out.push(finding("audio", "music-too-loud", `${rel} music volume ${mv} drifted from the locked mix ${AUDIO_MIX.music}`, "warn"));
    }
  }
  return out;
}
