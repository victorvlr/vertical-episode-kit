import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { loadBriefingFile, validateBriefing } from "../src/schema";
import { resolveStyle, detectStyleFromText, normalizeStyle } from "../src/style";
import { compileNarrationScript } from "../src/compile-script";
import { detectLanguage, normalizeLang, I18N, defaultVoiceFor } from "../src/i18n";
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
        lang: "en",
        hook: "H",
        caption: "C",
        scenes: [{ id: "s1", env: "spaceship", at_word: "H", action: "idle" }],
        choice: { a: "A", b: "B", at_word: "A" },
      }),
    /must be one of/
  );
});

test("sample-briefing.yaml validates and compiles English hook + CTA", () => {
  const briefing = loadBriefingFile(path.resolve("examples/sample-briefing.yaml"));
  assert.equal(briefing.id, "lucas-ep1-signal");
  assert.equal(briefing.lang, "en");
  assert.equal(briefing.voice, defaultVoiceFor("en"));
  assert.ok(briefing.scenes.length >= 3);

  const script = compileNarrationScript(briefing);
  assert.ok(script.startsWith(briefing.hook));
  assert.match(script, /Option A:/);
  assert.match(script, /Option B:/);
  assert.match(script, /Comment A or B\.$/);
});

test("sample-briefing.pt-BR.yaml validates and compiles Portuguese CTA", () => {
  const briefing = loadBriefingFile(path.resolve("examples/sample-briefing.pt-BR.yaml"));
  assert.equal(briefing.id, "lucas-ep1-apagao");
  assert.equal(briefing.lang, "pt-BR");
  assert.equal(briefing.voice, defaultVoiceFor("pt-BR"));

  const script = compileNarrationScript(briefing);
  assert.ok(script.startsWith(briefing.hook));
  assert.match(script, /Opção A:/);
  assert.match(script, /Opção B:/);
  assert.match(script, /Comenta A ou B\.$/);
});

test("normalizeLang accepts en, pt-BR, and aliases; rejects unknown values", () => {
  assert.equal(normalizeLang("en"), "en");
  assert.equal(normalizeLang("en-US"), "en");
  assert.equal(normalizeLang("pt-BR"), "pt-BR");
  assert.equal(normalizeLang("pt"), "pt-BR");
  assert.equal(normalizeLang("Portuguese"), "pt-BR");
  assert.equal(normalizeLang(""), null);
  assert.equal(normalizeLang(undefined), null);
  assert.equal(normalizeLang("es"), "es");
  assert.throws(() => normalizeLang("xx-XX"), /must be one of/);
});

test("detectLanguage prefers Portuguese markers and defaults to English", () => {
  assert.equal(
    detectLanguage("VOCÊS ESCOLHERAM B e as luzes do estádio apagaram antes da cobrança. O que você faria?"),
    "pt-BR"
  );
  assert.equal(
    detectLanguage("YOU CHOSE B and the stadium lights died before the kick. What would you do?"),
    "en"
  );
  assert.equal(detectLanguage(""), "en");
  assert.equal(detectLanguage("12345"), "en");
});

test("validateBriefing reads lang, falls back to language, then auto-detects", () => {
  const base = {
    id: "ep1",
    title: "T",
    series: "S",
    hook: "YOU CHOSE B and the stadium went dark.",
    caption: "A story #youdecide",
    scenes: [
      {
        id: "s1",
        env: "stadium",
        at_word: "YOU",
        action: "idle",
        narration: "The crowd went silent before the kick.",
      },
    ],
    choice: { a: "Shoot", b: "Wait", at_word: "Option" },
  };

  assert.equal(validateBriefing({ ...base, lang: "pt-BR" }).lang, "pt-BR");
  assert.equal(validateBriefing({ ...base, language: "pt" }).lang, "pt-BR");
  assert.equal(validateBriefing({ ...base }).lang, "en");
  assert.equal(
    validateBriefing({
      ...base,
      hook: "VOCÊS escolheram B e as luzes apagaram.",
      caption: "Comenta a opção",
      scenes: [
        {
          id: "s1",
          env: "stadium",
          at_word: "VOCÊS",
          action: "idle",
          narration: "A torcida inteira ficou em silêncio antes da cobrança.",
        },
      ],
    }).lang,
    "pt-BR"
  );
});

test("i18n table has matching keys and the expected CTAs", () => {
  assert.equal(I18N.en.commentCTA, "Comment A or B");
  assert.equal(I18N["pt-BR"].commentCTA, "Comenta A ou B");
  assert.equal(I18N.en.whatWouldYouDo, "WHAT WOULD YOU DO?");
  assert.equal(I18N["pt-BR"].whatWouldYouDo, "O QUE VOCÊ FARIA?");
  assert.equal(I18N.en.optionA, "Option A");
  assert.equal(I18N["pt-BR"].optionA, "Opção A");
  assert.deepEqual(Object.keys(I18N.en).sort(), Object.keys(I18N["pt-BR"]).sort());
  assert.equal(defaultVoiceFor("en"), "en-US-GuyNeural");
  assert.equal(defaultVoiceFor("pt-BR"), "pt-BR-AntonioNeural");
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

test("manual miner harvests trends.json and builds a valid English briefing", async () => {
  const miner = getMiner("manual");
  const items = await miner.harvest({ limit: 1 });
  assert.equal(items.length, 1);
  const briefing = await miner.toBriefing(items[0]!);
  assert.equal(briefing.id, "trend-trend-001");
  assert.equal(briefing.lang, "en");
  assert.ok(briefing.scenes.length >= 2);
});

test("stub-tiktok miner throws clear not-implemented error without fixture", async () => {
  const miner = getMiner("stub-tiktok");
  await assert.rejects(() => miner.harvest(), /not implemented/);
});

test("normalizeStyle accepts 2d, 3d, auto and rejects junk", () => {
  assert.equal(normalizeStyle("2d"), "2d");
  assert.equal(normalizeStyle("3D"), "3d");
  assert.equal(normalizeStyle("auto"), "auto");
  assert.equal(normalizeStyle(""), null);
  assert.throws(() => normalizeStyle("cartoon"), /must be "2d"/);
});

test("auto style picks 3d for horror niches and 2d for sports and everything else", () => {
  assert.equal(detectStyleFromText("a quiet evening", "horror"), "3d");
  assert.equal(detectStyleFromText("In this town the porch is haunted and creepy."), "3d");
  assert.equal(detectStyleFromText("Maya hears a ghost in the hallway", "mystery"), "3d");
  assert.equal(detectStyleFromText("YOU CHOSE B and the stadium lights died before the kick.", "sports"), "2d");
  assert.equal(detectStyleFromText("O pênalti no estádio. Comenta A ou B. #futebol"), "2d");
  assert.equal(detectStyleFromText("a cooking tutorial with no extra tags"), "2d");
});

test("football samples resolve to 2d and the horror sample resolves to 3d", () => {
  const en = loadBriefingFile(path.resolve("examples/sample-briefing.yaml"));
  const pt = loadBriefingFile(path.resolve("examples/sample-briefing.pt-BR.yaml"));
  const horror = loadBriefingFile(path.resolve("examples/sample-horror.yaml"));
  assert.equal(en.style, "auto");
  assert.equal(pt.style, "auto");
  assert.equal(resolveStyle(en), "2d");
  assert.equal(resolveStyle(pt), "2d");
  assert.equal(resolveStyle(horror), "3d");
  assert.equal(resolveStyle({ ...en, style: "3d" }), "3d");
  assert.equal(resolveStyle({ ...horror, style: "2d" }), "2d");
});
