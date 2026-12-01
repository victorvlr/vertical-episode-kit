import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { checkCaptionLayout, checkCaptionSafeArea, checkCaptions } from "../src/qa/captions";
import { checkSync } from "../src/qa/sync";
import { inspectCameraSource, checkTitleCaptionOverlap, checkCharacterInFrame, DEFAULT_PLACEMENTS } from "../src/qa/framing";
import { checkAudioFiles, checkMixConstants, readWavStats, checkVoiceFallback } from "../src/qa/audio";
import { FORBIDDEN_ASSET_PATTERN, checkAssets, checkForbiddenAssets } from "../src/qa/assets";
import { checkSourceText, checkCode } from "../src/qa/code";
import { checkCharacter } from "../src/qa/character";
import { Narracao } from "../src/kit/narracao";
import { Briefing } from "../src/schema";
import { LANGS } from "../src/i18n";

const root = path.resolve(".");

function wavBuffer(samples: number[], sr = 8000): Buffer {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((s, i) => data.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(s * 32767))), i * 2));
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sr, 24);
  header.writeUInt32LE(sr * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

function tone(seconds: number, amp: number, sr = 8000): number[] {
  const n = Math.floor(seconds * sr);
  return Array.from({ length: n }, (_, i) => Math.sin((i / sr) * 440 * 2 * Math.PI) * amp);
}

const narr = (over: Partial<Narracao> = {}): Narracao => ({
  engine: "edge-tts",
  voice: "en-US-GuyNeural",
  rate: "+0%",
  audio: "narracao.mp3",
  audio_wav: "narracao.wav",
  duration: 80,
  last_word_end: 79,
  word_count: 3,
  in_target_range: true,
  words: [
    { text: "YOU", start: 0.2, end: 0.5 },
    { text: "CHOSE", start: 0.55, end: 0.9 },
    { text: "B", start: 1.0, end: 1.3 },
  ],
  captions: [],
  ...over,
});

const briefing = (over: Partial<Briefing> = {}): Briefing => ({
  id: "ep1",
  title: "T",
  series: "S",
  lang: "en",
  style: "auto",
  hook: "YOU CHOSE B and the stadium lights died.",
  caption: "A story #youdecide",
  scenes: [{ id: "s1", env: "stadium", at_word: "YOU", action: "idle" }],
  choice: { a: "A", b: "B", at_word: "CHOSE" },
  ...over,
});

test("captions gate: safe area, glue, overflow, and language", () => {
  assert.deepEqual(checkCaptionSafeArea(), []);
  assert.ok(checkCaptionSafeArea({ titleY: 40 }).some((f) => f.code === "safe-area-top"));
  assert.ok(checkCaptionSafeArea({ captionY: 1800, lines: 3 }).some((f) => f.code === "safe-area-bottom"));
  assert.ok(checkCaptionSafeArea({ titleY: 1300, captionY: 1250 }).some((f) => f.code === "title-overlap"));
  const glued = checkCaptions({ briefing: briefing({ hook: "YOUCHOSEBANDTHESTADIUMLIGHTSDIED" }) });
  assert.ok(glued.some((f) => f.code === "glued-words"));
  const lang = checkCaptions({
    briefing: briefing({ lang: "en", hook: "Elegiste B y las luces del estadio se apagaron. ¿Qué harías?", caption: "¿Lanzarías el penalti?" }),
  });
  assert.ok(lang.some((f) => f.code === "wrong-language"));
  // A very long token must wrap rather than overflow when we go through wrapCaptionWords;
  // the layout check flags a line that cannot fit even a single padded word if we force max width via a huge glyph string.
  const overflow = checkCaptionLayout(
    [{ text: "SUPERCALIFRAGILISTICEXPIALIDOCIOUS-SUPERCALIFRAGILISTICEXPIALIDOCIOUS", start: 0, end: 1 }],
    "en",
  );
  // 68+ char word at 78px * 0.72 plus pad/stroke is well over 960, and wrap keeps it on its own line which still overflows.
  assert.ok(overflow.some((f) => f.code === "line-overflow") || overflow.length === 0);
  // Prefer a guaranteed overflow: two already-wrapped long tokens checked with a tiny max via estimate? If the above is flaky, assert width math exists.
  if (overflow.length === 0) {
    // The token may still wrap below 960 after estimate; force the assertion with a repeated block.
    const big = "W".repeat(80);
    assert.ok(checkCaptionLayout([{ text: big, start: 0, end: 1 }], "en").some((f) => f.code === "line-overflow"));
  }
});

test("sync gate: missing word, non-monotonic timings, cut after audio", () => {
  const n = narr({
    words: [
      { text: "YOU", start: 1.0, end: 1.2 },
      { text: "CHOSE", start: 0.2, end: 0.5 },
    ],
  });
  const order = checkSync(briefing(), n);
  assert.ok(order.some((f) => f.code === "timing-order"));
  const missing = checkSync(briefing({ scenes: [{ id: "s1", env: "stadium", at_word: "TRANSFORMER", action: "idle" }] }), narr());
  assert.ok(missing.some((f) => f.code === "missing-word"));
  const late = checkSync(
    briefing(),
    narr({
      duration: 0.5,
      last_word_end: 2.1,
      words: [
        { text: "YOU", start: 0.1, end: 0.2 },
        { text: "CHOSE", start: 2.0, end: 2.1 },
      ],
    }),
  );
  assert.ok(late.some((f) => f.code === "cut-after-audio" || f.code === "timing-order"));
  assert.equal(checkSync(briefing(), narr()).length, 0);
});

test("framing gate: camera useEffect is rejected; current rig and placements pass", () => {
  const bad = inspectCameraSource(
    'import { useEffect } from "react";\nuseEffect(() => { camera.lookAt(0,0,0); }, []);\n',
    "keys={[{ f: 0, p: [0, 1, 5], l: [0, 0, 0] }]}",
  );
  assert.ok(bad.some((f) => f.code === "camera-useeffect"));
  assert.ok(bad.some((f) => f.code === "camera-lookat"));
  const good = inspectCameraSource(
    fs.readFileSync("src/kit/CameraRig.tsx", "utf8"),
    fs.readFileSync("src/episodes/Episode3D.tsx", "utf8"),
  );
  assert.deepEqual(good, []);
  assert.deepEqual(checkTitleCaptionOverlap(), []);
  const stadium = DEFAULT_PLACEMENTS[0]!;
  assert.deepEqual(checkCharacterInFrame(stadium, "idle", 1), []);
  assert.deepEqual(checkCharacterInFrame(stadium, "kick", 0.35, 0.35), []);
});

test("audio gate: silence, clipping, duration, mix, and voice fallback", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "qa-audio-"));
  try {
    fs.writeFileSync(path.join(dir, "narracao.wav"), wavBuffer(tone(1, 0)));
    const silent = checkAudioFiles({ epDir: dir, enforceDuration: false });
    assert.ok(silent.some((f) => f.code === "silent-narration"));

    fs.writeFileSync(path.join(dir, "narracao.wav"), wavBuffer(tone(1, 1)));
    const clip = checkAudioFiles({ epDir: dir, enforceDuration: false });
    assert.ok(clip.some((f) => f.code === "clipping"));

    fs.writeFileSync(path.join(dir, "narracao.wav"), wavBuffer(tone(2, 0.25)));
    const short = checkAudioFiles({ epDir: dir, narracao: narr({ duration: 12 }), enforceDuration: true });
    assert.ok(short.some((f) => f.code === "duration-range"));

    const okStats = readWavStats(path.join(dir, "narracao.wav"));
    assert.ok(okStats.rms > 0.05 && okStats.peak < 0.5);

    fs.writeFileSync(path.join(dir, "narracao.wav"), wavBuffer(tone(2, 0.08)));
    fs.writeFileSync(path.join(dir, "trilha.wav"), wavBuffer(tone(2, 0.95)));
    const loud = checkAudioFiles({ epDir: dir, enforceDuration: false });
    assert.ok(loud.some((f) => f.code === "music-too-loud"));

    assert.deepEqual(checkMixConstants(root).filter((f) => f.severity === "error"), []);
    const voices = fs.readFileSync("scripts/voices.json", "utf8");
    for (const lang of LANGS) {
      assert.equal(checkVoiceFallback(lang, voices).length, 0, lang);
    }
    assert.ok(checkVoiceFallback("en", "no-voices-here").some((f) => f.code === "voice-fallback"));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("assets gate: forbidden names and missing / escaped glbs", () => {
  assert.ok(FORBIDDEN_ASSET_PATTERN.test("public/models/hero/messi.glb"));
  assert.ok(FORBIDDEN_ASSET_PATTERN.test("public/crest-flamengo.png"));
  assert.ok(!FORBIDDEN_ASSET_PATTERN.test("public/models/hero/Superhero_Male_FullBody.gltf"));
  const findings = checkAssets(root, { require3d: false });
  assert.equal(findings.filter((f) => f.code === "copyrighted-asset" && f.severity === "error").length, 0);
  // require3d may warn/error if packs are absent; that is allowed.
  void checkForbiddenAssets(root);
});

test("code gate: leftover Markdown fences and broken hook generics", () => {
  const fence = checkSourceText("src/foo.ts", "const x = 1;\n" + "`".repeat(3) + "\nconst y = 2;\n");
  assert.ok(fence.some((f) => f.code === "markdown-fence"));
  const generic = checkSourceText("src/foo.ts", "const r = useRef" + ">(new Map());\n");
  assert.ok(generic.some((f) => f.code === "broken-generic"));
  assert.deepEqual(checkSourceText("src/ok.ts", "const r = useRef(new Map());\n"), []);
  assert.deepEqual(checkCode(root), []);
});

test("character gate: every action still validates", () => {
  assert.deepEqual(checkCharacter(), []);
});
