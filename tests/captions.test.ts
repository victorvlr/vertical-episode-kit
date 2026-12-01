import test from "node:test";
import assert from "node:assert/strict";
import {
  CAPTION_GAP_PX,
  CAPTION_STROKE_PX,
  buildCaptionBlocks,
  captionPadX,
  captionWordsWouldGlue,
  estimateCaptionWordWidth,
  wrapCaptionWords,
} from "../src/kit/UI";
import type { NarrWord } from "../src/kit/narracao";

const word = (text: string, start: number): NarrWord => ({ text, start, end: start + 0.3 });

test("caption padding is larger than the text stroke so words cannot visually glue", () => {
  const fontSize = 78;
  const pad = captionPadX(fontSize);
  assert.ok(pad > CAPTION_STROKE_PX, `pad ${pad} must exceed stroke ${CAPTION_STROKE_PX}`);
  assert.equal(captionWordsWouldGlue("VOCÊS", "ESCOLHERAM", fontSize), false);
  const visibleGap = CAPTION_GAP_PX + pad * 2 - CAPTION_STROKE_PX * 2;
  assert.ok(visibleGap >= 20, `visible gap between glyph edges should stay roomy, got ${visibleGap}`);
});

test("Portuguese 'VOCÊS ESCOLHERAM B' stays three spaced words and wraps if needed", () => {
  const words = [word("VOCÊS", 0), word("ESCOLHERAM", 0.32), word("B", 0.7)];
  const blocks = buildCaptionBlocks(words);
  const joined = blocks.flatMap((b) => b.words.map((w) => w.text)).join(" ");
  assert.equal(joined, "VOCÊS ESCOLHERAM B");
  assert.match(joined, /VOCÊS\s+ESCOLHERAM\s+B/);
  const lines = wrapCaptionWords(words, 78, 960);
  const rendered = lines.map((line) => line.map((w) => w.text).join(" ")).join("\n");
  assert.match(rendered, /VOCÊS/);
  assert.match(rendered, /ESCOLHERAM/);
  assert.ok(rendered.includes(" "), "words must stay separated by spaces");
  // Even on a narrow line, words stay separate (wrap rather than glue)
  const narrow = wrapCaptionWords(words, 78, 400);
  assert.ok(narrow.length >= 2, "long PT words should wrap onto more than one line when the row is narrow");
  assert.ok(narrow.every((line) => line.length >= 1));
});

test("a long caption line splits before overflowing the 960px safe width", () => {
  const words = [word("IMPOSSIBLE", 0), word("COMMENTARY", 0.4), word("PLAYTHROUGH", 0.8)];
  const lines = wrapCaptionWords(words, 78, 960);
  for (const line of lines) {
    let width = 0;
    line.forEach((w, i) => {
      width += estimateCaptionWordWidth(w.text, 78) + (i === 0 ? 0 : CAPTION_GAP_PX);
    });
    assert.ok(width <= 960, `line width ${width} exceeds 960`);
  }
});
