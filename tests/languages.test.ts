import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import {
  DROPPED_VOICES,
  FLAKY_VOICES,
  I18N,
  LANGS,
  Lang,
  REGISTRY,
  captionRulesFor,
  defaultVoiceFor,
  detectLanguage,
  fontStackFor,
  groupCaptionUnits,
  isRtl,
  normalizeLang,
  splitCaptionUnits,
  t,
} from "../src/i18n";
import { buildCaptionBlocks, estimateCaptionWordWidth, wrapCaptionWords } from "../src/kit/UI";
import { loadBriefingFile, validateBriefing } from "../src/schema";
import { compileNarrationScript } from "../src/compile-script";
import { checkCaptionLanguage, checkCaptionLayout } from "../src/qa/captions";

const SAMPLES: Record<Lang, string> = {
  en: "YOU CHOSE B and the stadium lights died before the kick. What would you do?",
  "pt-BR": "VOCÊS ESCOLHERAM B e as luzes do estádio apagaram antes da cobrança. O que você faria?",
  es: "Elegiste B y las luces del estadio se apagaron dos segundos antes del penalti. ¿Qué harías?",
  "es-MX": "Elegiste B y las luces del estadio se apagaron. ¿Qué harías tú?",
  "fr-FR": "Vous avez choisi B et les lumières du stade se sont éteintes. Que feriez-vous ?",
  "de-DE": "Du hast B gewählt und die Stadionlichter gingen aus. Was würdest du tun?",
  "it-IT": "Hai scelto B e le luci dello stadio si sono spente. Cosa faresti?",
  "ja-JP": "あなたはBを選んだ。キックの直前、スタジアムの灯が消えた。あなたならどうする？",
  "ko-KR": "당신은 B를 선택했습니다. 킥 직전에 경기장 조명이 꺼졌습니다. 당신은 어떻게 하시겠습니까?",
  "zh-CN": "你选择了 B。开球前两秒，球场的灯灭了。你会怎么做？",
  "hi-IN": "आपने बी चुना और किक से पहले स्टेडियम की लाइटें बंद हो गईं। आप क्या करते?",
  ar: "لقد اخترت ب وانطفأت أضواء الملعب قبل الركلة. ماذا كنت ستفعل؟",
  "ru-RU": "Ты выбрал B, и свет на стадионе погас перед ударом. Что бы ты сделал?",
  "tr-TR": "B'yi seçtin ve stadyum ışıkları penaltıdan hemen önce söndü. Ne yapardın?",
  "id-ID": "Kamu memilih B dan lampu stadion padam sebelum tendangan. Apa yang akan kamu lakukan?",
};

const family = (l: Lang) => (l === "es" || l === "es-MX" ? "es" : l);

for (const lang of LANGS) {
  test(`language registry: ${lang} has voices, i18n, detection, and caption splitting`, () => {
    const entry = REGISTRY[lang];
    assert.ok(entry.voices.length >= 1, `${lang} needs a voice`);
    if (lang !== "hi-IN") assert.ok(entry.voices.length >= 2, `${lang} needs a fallback voice`);
    assert.equal(defaultVoiceFor(lang), entry.voices[0]);
    for (const dropped of DROPPED_VOICES) {
      assert.ok(!entry.voices.includes(dropped.voice), `${lang} must not use dropped voice ${dropped.voice}`);
    }
    const ui = t(lang);
    assert.ok(ui.commentCTA.length > 1);
    assert.ok(ui.whatWouldYouDo.length > 1);
    assert.ok(ui.optionA.length > 0 && ui.optionB.length > 0);
    assert.deepEqual(Object.keys(ui).sort(), Object.keys(I18N.en).sort());

    const sample = SAMPLES[lang];
    const detected = detectLanguage(sample);
    assert.equal(family(detected), family(lang), `${lang} sample detected as ${detected}`);

    const units = splitCaptionUnits(sample, lang);
    assert.ok(units.length >= 2, `${lang} should split into several caption units`);
    if (captionRulesFor(lang).split === "cjk") {
      assert.ok(units.every((u) => u.length <= 2 || [...u].length === 1) || units.length >= 8);
      // CJK units are individual characters; a space-glue check must not fire.
      assert.equal(checkCaptionLayout(units.map((text, i) => ({ text, start: i * 0.2, end: i * 0.2 + 0.15 })), lang).length, 0);
    } else {
      const groups = groupCaptionUnits(units, lang);
      assert.ok(groups.length >= 1);
      assert.ok(groups.every((g) => g.join(" ").length > 0));
    }

    const rules = captionRulesFor(lang);
    assert.ok(fontStackFor(lang).length > 5);
    if (lang === "ar") {
      assert.equal(rules.direction, "rtl");
      assert.equal(isRtl(lang), true);
    } else {
      assert.equal(isRtl(lang), false);
    }
    assert.ok(!rules.fonts.toLowerCase().includes("comic sans"));
  });
}

test("normalizeLang accepts every registered id and common aliases", () => {
  assert.equal(normalizeLang("en-US"), "en");
  assert.equal(normalizeLang("es"), "es");
  assert.equal(normalizeLang("es-ES"), "es");
  assert.equal(normalizeLang("es-MX"), "es-MX");
  assert.equal(normalizeLang("fr"), "fr-FR");
  assert.equal(normalizeLang("zh"), "zh-CN");
  assert.equal(normalizeLang("ar-SA"), "ar");
  assert.equal(normalizeLang("pt"), "pt-BR");
  assert.equal(normalizeLang(""), null);
  assert.throws(() => normalizeLang("xx-XX"), /must be one of/);
});

test("sample-briefing.es.yaml validates, detects as Spanish, and compiles a Spanish CTA", () => {
  const briefing = loadBriefingFile(path.resolve("examples/sample-briefing.es.yaml"));
  assert.equal(briefing.lang, "es");
  assert.equal(briefing.voice, defaultVoiceFor("es"));
  validateBriefing(briefing);
  const script = compileNarrationScript(briefing);
  assert.ok(script.startsWith(briefing.hook));
  assert.match(script, /Opción A:/);
  assert.match(script, /Comenta A o B\.$/);
  assert.equal(detectLanguage(script), "es");
});

test("QA caption gate accepts CJK without spaces and flags a Latin language mismatch", () => {
  const zh = SAMPLES["zh-CN"];
  const units = splitCaptionUnits(zh, "zh-CN").map((text, i) => ({ text, start: i * 0.1, end: i * 0.1 + 0.08 }));
  assert.equal(checkCaptionLayout(units, "zh-CN").filter((f) => f.code === "glued-words").length, 0);
  assert.equal(checkCaptionLanguage(zh, "zh-CN", "zh sample").length, 0);
  const mismatch = checkCaptionLanguage(SAMPLES.es, "en", "es text");
  assert.ok(mismatch.some((f) => f.code === "wrong-language"));
  const blocks = buildCaptionBlocks(
    splitCaptionUnits(zh, "zh-CN").slice(0, 16).map((text, i) => ({ text, start: i * 0.1, end: i * 0.1 + 0.08 })),
    "zh-CN",
  );
  assert.ok(blocks.length >= 1);
  const wrapped = wrapCaptionWords(
    splitCaptionUnits(zh, "zh-CN").map((text, i) => ({ text, start: i * 0.1, end: i * 0.1 + 0.08 })),
    78,
    960,
    "zh-CN",
  );
  assert.ok(wrapped.length >= 1);
  assert.ok(estimateCaptionWordWidth("场", 78, "zh-CN") > estimateCaptionWordWidth("i", 78, "en"));
});

test("dropped and flaky voices are recorded", () => {
  assert.ok(DROPPED_VOICES.some((v) => v.voice === "fr-FR-AlainNeural"));
  assert.ok(FLAKY_VOICES.some((v) => v.voice === "hi-IN-MadhurNeural"));
  assert.ok(!REGISTRY["fr-FR"].voices.includes("fr-FR-AlainNeural"));
});
