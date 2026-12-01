import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { loadBriefingFile, validateBriefing } from "../src/schema";
import { compileNarrationScript } from "../src/compile-script";
import { momento, Narracao } from "../src/kit/narracao";
import "../src/plugins/manual";
import "../src/plugins/stub-tiktok";
import { getMiner } from "../src/plugins/index";

test("validateBriefing rejects missing required fields and invalid env", () => {
  assert.throws(() => validateBriefing({}), /"id" must be a non-empty string/);
  assert.throws(
    () =>
      validateBriefing({
        id: "ep1",
        title: "T",
        series: "S",
        language: "en",
        hook: "H",
        caption: "C",
        scenes: [{ id: "s1", env: "spaceship", at_word: "H", action: "idle" }],
        choice: { a: "A", b: "B", at_word: "A" },
      }),
    /must be one of/
  );
});

test("sample-briefing.yaml validates and compiles hook + CTA", () => {
  const briefing = loadBriefingFile(path.resolve("examples/sample-briefing.yaml"));
  assert.equal(briefing.id, "lucas-ep1-signal");
  assert.ok(briefing.scenes.length >= 3);

  const script = compileNarrationScript(briefing);
  assert.ok(script.startsWith(briefing.hook));
  assert.match(script, /Option A:/);
  assert.match(script, /Option B:/);
  assert.match(script, /Comment A or B\.$/);
});

test("momento() resolves accent-insensitive words and throws on missing word", () => {
  const narr: Narracao = {
    engine: "edge-tts",
    voice: "pt-BR-AntonioNeural",
    rate: "+10%",
    audio: "narracao.mp3",
    audio_wav: "narracao.wav",
    duration: 80,
    last_word_end: 79,
    word_count: 3,
    in_target_range: true,
    words: [
      { text: "Você", start: 0.1, end: 0.4 },
      { text: "escolheu", start: 0.5, end: 0.9 },
      { text: "você", start: 2.0, end: 2.3 },
    ],
    captions: [],
  };

  assert.equal(momento(narr, "VOCE", 1), 0.1);
  assert.equal(momento(narr, "voce", 2), 2.0);
  assert.throws(() => momento(narr, "gol", 1), /not found in narracao\.json/);
});

test("manual miner harvests trends.json and builds a valid briefing", async () => {
  const miner = getMiner("manual");
  const items = await miner.harvest({ limit: 1 });
  assert.equal(items.length, 1);
  const briefing = await miner.toBriefing(items[0]!);
  assert.equal(briefing.id, "trend-trend-001");
  assert.ok(briefing.scenes.length >= 2);
});

test("stub-tiktok miner throws clear not-implemented error without fixture", async () => {
  const miner = getMiner("stub-tiktok");
  await assert.rejects(() => miner.harvest(), /not implemented/);
});

