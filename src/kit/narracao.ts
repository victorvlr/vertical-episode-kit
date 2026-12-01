import { useAudioData, visualizeAudio } from "@remotion/media-utils";
import { staticFile, useCurrentFrame, useVideoConfig } from "remotion";

export interface NarrWord {
  text: string;
  start: number;
  end: number;
}

export interface NarrCaption {
  text: string;
  startMs: number;
  endMs: number;
  timestampMs: number;
  confidence: number | null;
}

export interface Narracao {
  engine: string;
  voice: string;
  rate: string;
  audio: string;
  audio_wav: string;
  duration: number;
  last_word_end: number;
  word_count: number;
  in_target_range: boolean;
  words: NarrWord[];
  captions: NarrCaption[];
}

export function normalizeWord(w: string): string {
  return w
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9$]/g, "")
    .toLowerCase();
}

/**
 * Returns the start timestamp (in seconds) of the nth (1-based) occurrence
 * of `word` in `narr.words` (accent- and punctuation-insensitive).
 * Throws if not found.
 */
export function momento(narr: Narracao, word: string, occurrence = 1): number {
  const target = normalizeWord(word);
  if (!target) {
    throw new Error(`momento(): empty target word "${word}".`);
  }
  let seen = 0;
  for (const entry of narr.words) {
    if (normalizeWord(entry.text) === target) {
      seen += 1;
      if (seen === occurrence) {
        return entry.start;
      }
    }
  }
  throw new Error(
    `momento(): word "${word}" (occurrence ${occurrence}) not found in narracao.json (found ${seen} matches).`
  );
}

/**
 * Lip-sync hook: maps narracao.wav amplitude at the current frame to mouth openness (0..1).
 */
export function useBoca(wavRelativePath = "ep/narracao.wav"): number {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const audioData = useAudioData(staticFile(wavRelativePath));
  if (!audioData) return 0;

  const samples = visualizeAudio({
    fps,
    frame,
    audioData,
    numberOfSamples: 16,
  });

  const energy = samples.slice(1, 8).reduce((acc, v) => acc + v, 0) / 7;
  return Math.min(1, Math.max(0, energy * 3.8));
}
