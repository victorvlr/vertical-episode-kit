import { Briefing } from "../schema";
import { momento, Narracao } from "../kit/narracao";
import { Finding, finding } from "./types";

export function checkSync(briefing: Briefing, narracao: Narracao): Finding[] {
  const out: Finding[] = [];
  const words = narracao.words ?? [];

  if (!words.length) {
    out.push(finding("sync", "no-words", "narracao.json has no word timings"));
    return out;
  }

  for (let i = 0; i < words.length; i++) {
    const w = words[i]!;
    if (!(w.start >= 0) || w.end < w.start) {
      out.push(finding("sync", "timing-order", `Word "${w.text}" has invalid times start=${w.start} end=${w.end}`));
    }
    const next = words[i + 1];
    if (next && next.start + 0.001 < w.start) {
      out.push(finding("sync", "timing-order", `Caption timings are not monotonic at "${w.text}" (${w.start}) -> "${next.text}" (${next.start})`));
    }
  }

  if (narracao.duration < 0 || (narracao.last_word_end ?? 0) > narracao.duration + 0.5) {
    out.push(finding("sync", "timing-order", `last_word_end ${narracao.last_word_end} is past duration ${narracao.duration}`));
  }

  const bindings: { label: string; word: string; occurrence: number }[] = [];
  for (const scene of briefing.scenes) {
    bindings.push({ label: `scene ${scene.id}`, word: scene.at_word, occurrence: scene.occurrence ?? 1 });
  }
  bindings.push({
    label: "choice",
    word: briefing.choice.at_word,
    occurrence: briefing.choice.occurrence ?? 1,
  });
  for (const w of briefing.impacts_at_words ?? []) {
    bindings.push({ label: "impact", word: w, occurrence: 1 });
  }

  for (const b of bindings) {
    try {
      const t = momento(narracao, b.word, b.occurrence);
      if (t < 0) {
        out.push(finding("sync", "cut-before-audio", `${b.label} cut at ${t}s is before audio starts`));
      }
      if (t > narracao.duration + 0.05) {
        out.push(finding("sync", "cut-after-audio", `${b.label} cut at ${t}s is after narration ends (${narracao.duration}s)`));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      out.push(finding("sync", "missing-word", `${b.label} binds to "${b.word}" but that word is not in the narration (${msg})`));
    }
  }

  const firstStart = words[0]!.start;
  if (firstStart > 0 && bindings.length) {
    // ok: cuts after 0 are fine. A cut at t=0 is also fine. Negative already caught.
  }
  return out;
}
