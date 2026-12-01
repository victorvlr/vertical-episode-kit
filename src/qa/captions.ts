import { captionWordsWouldGlue, estimateCaptionWordWidth, wrapCaptionWords, captionPadX, CAPTION_STROKE_PX, CAPTION_GAP_PX, CAPTION_MAX_WIDTH, buildCaptionBlocks } from "../kit/UI";
import { CAPTION_LAYOUT, FRAME, SAFE_AREA, TITLE_LAYOUT } from "../kit/layout";
import { Briefing } from "../schema";
import { Lang, captionRulesFor, detectLanguage, isRtl } from "../i18n";
import type { Narracao } from "../kit/narracao";
import { Finding, finding } from "./types";

export function checkCaptionSafeArea(opts?: { captionY?: number; fontSize?: number; titleY?: number; lines?: number; lang?: Lang }): Finding[] {
  const out: Finding[] = [];
  const captionY = opts?.captionY ?? CAPTION_LAYOUT.y;
  const fontSize = opts?.fontSize ?? CAPTION_LAYOUT.fontSize;
  const titleY = opts?.titleY ?? TITLE_LAYOUT.y;
  const lines = opts?.lines ?? 2;
  const height = fontSize * CAPTION_LAYOUT.lineHeight * lines;
  const captionBottom = captionY + height;
  const safeBottom = FRAME.height - SAFE_AREA.bottom;

  if (titleY < SAFE_AREA.top) {
    out.push(finding("captions", "safe-area-top", `Title y=${titleY} is inside the top ${SAFE_AREA.top}px TikTok safe area`));
  }
  if (captionY < SAFE_AREA.top) {
    out.push(finding("captions", "safe-area-top", `Caption y=${captionY} is inside the top ${SAFE_AREA.top}px TikTok safe area`));
  }
  if (captionBottom > safeBottom) {
    out.push(finding("captions", "safe-area-bottom", `Captions end at y=${captionBottom.toFixed(0)}, past the bottom safe edge ${safeBottom}`));
  }
  const titleBottom = titleY + 140;
  if (titleBottom > captionY) {
    out.push(finding("captions", "title-overlap", `Title (ends ~${titleBottom}) overlaps captions (y=${captionY})`));
  }
  const pad = captionPadX(fontSize);
  if (pad <= CAPTION_STROKE_PX) {
    out.push(finding("captions", "glued-words", `Caption padding ${pad}px is not larger than the ${CAPTION_STROKE_PX}px stroke`));
  }
  return out;
}

export function checkCaptionLanguage(text: string, expected: Lang, context: string): Finding[] {
  const detected = detectLanguage(text);
  // es and es-MX share a script; treat them as a match either way.
  const family = (l: Lang) => (l === "es" || l === "es-MX" ? "es" : l);
  if (family(detected) !== family(expected)) {
    return [
      finding(
        "captions",
        "wrong-language",
        `${context} looks like ${detected} but the briefing lang is ${expected}`,
      ),
    ];
  }
  return [];
}

export function checkCaptionLayout(words: { text: string; start: number; end: number }[], lang: Lang): Finding[] {
  const out: Finding[] = [];
  const rules = captionRulesFor(lang);
  if (rules.split === "space") {
    for (let i = 0; i < words.length - 1; i++) {
      if (captionWordsWouldGlue(words[i]!.text, words[i + 1]!.text, CAPTION_LAYOUT.fontSize)) {
        out.push(
          finding(
            "captions",
            "glued-words",
            `Words "${words[i]!.text}" and "${words[i + 1]!.text}" would visually glue (gap ${CAPTION_GAP_PX}px, stroke ${CAPTION_STROKE_PX}px)`,
          ),
        );
      }
    }
    const smashed = words.map((w) => w.text).join(" ");
    if (/[A-Za-zÀ-ÿ][A-ZÁÉÍÓÚÃÕÇ]{3,}/.test(smashed.replace(/\s+/g, "")) && !/\s/.test(smashed) && smashed.length > 12) {
      out.push(finding("captions", "glued-words", `Caption text has no spaces: "${smashed.slice(0, 80)}"`));
    }
  }
  const lines = wrapCaptionWords(words, CAPTION_LAYOUT.fontSize, CAPTION_MAX_WIDTH, lang);
  for (const line of lines) {
    let width = 0;
    line.forEach((w, i) => {
      width += estimateCaptionWordWidth(w.text, CAPTION_LAYOUT.fontSize, lang) + (i === 0 || rules.split === "cjk" ? 0 : CAPTION_GAP_PX);
    });
    if (width > CAPTION_MAX_WIDTH + 1) {
      out.push(finding("captions", "line-overflow", `Caption line width ${width.toFixed(0)}px exceeds ${CAPTION_MAX_WIDTH}px (${line.map((w) => w.text).join(" ")})`));
    }
  }
  if (isRtl(lang) && rules.direction !== "rtl") {
    out.push(finding("captions", "rtl", `Language ${lang} must render captions RTL`));
  }
  return out;
}

export function checkCaptions(opts: { briefing?: Briefing; narracao?: Narracao }): Finding[] {
  const out: Finding[] = [];
  out.push(...checkCaptionSafeArea({ lang: opts.briefing?.lang }));
  if (opts.briefing) {
    const lang = opts.briefing.lang;
    const text = [opts.briefing.hook, opts.briefing.caption, ...opts.briefing.scenes.map((s) => s.narration ?? "")].join("\n");
    if (text.trim()) out.push(...checkCaptionLanguage(text, lang, "Briefing hook/caption/narration"));
    if (opts.briefing.hook && !/\s/.test(opts.briefing.hook) && opts.briefing.hook.length > 16 && captionRulesFor(lang).split === "space") {
      out.push(finding("captions", "glued-words", `Hook has no spaces: "${opts.briefing.hook}"`));
    }
  }
  if (opts.narracao && opts.briefing) {
    out.push(...checkCaptionLayout(opts.narracao.words, opts.briefing.lang));
    buildCaptionBlocks(opts.narracao.words, opts.briefing.lang);
  }
  return out;
}
