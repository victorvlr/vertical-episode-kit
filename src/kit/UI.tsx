import React, { useMemo } from "react";
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Lang, t, captionRulesFor, estimateUnitWidth, fontStackFor } from "../i18n";
import { NarrWord } from "./narracao";
import { CAPTION_LAYOUT, TITLE_LAYOUT } from "./layout";

export interface LegendaProps {
  words: NarrWord[];
  y?: number;
  fontSize?: number;
  lang?: Lang;
  hideFromFrame?: number;
}

export interface CaptionBlock {
  words: NarrWord[];
  start: number;
  end: number;
}

/** Stroke overflows the glyph box; padding and gap must stay larger than this. */
export const CAPTION_STROKE_PX = 5;
export const CAPTION_PAD_X_RATIO = 0.22; // * fontSize; 0.22*78 ≈ 17px > 5px stroke
export const CAPTION_GAP_PX = 24;
export const CAPTION_MAX_WIDTH = 960; // 1080 minus 60px side margins

export function captionPadX(fontSize: number): number {
  return Math.ceil(fontSize * CAPTION_PAD_X_RATIO);
}

/** Approximate rendered width of one uppercase 900-weight caption word, including stroke + pad. */
export function estimateCaptionWordWidth(text: string, fontSize: number, lang: Lang = "en"): number {
  return estimateUnitWidth(text, lang, fontSize);
}

/**
 * Split a block into lines so long Portuguese (or English) words never overflow
 * and visually glue together.
 */
export function wrapCaptionWords(words: NarrWord[], fontSize = 78, maxWidth = CAPTION_MAX_WIDTH, lang: Lang = "en"): NarrWord[][] {
  const lines: NarrWord[][] = [];
  let line: NarrWord[] = [];
  let width = 0;
  for (const w of words) {
    const ww = estimateCaptionWordWidth(w.text, fontSize, lang);
    const next = line.length === 0 ? ww : width + CAPTION_GAP_PX + ww;
    if (line.length > 0 && next > maxWidth) {
      lines.push(line);
      line = [w];
      width = ww;
    } else {
      line.push(w);
      width = next;
    }
  }
  if (line.length > 0) lines.push(line);
  return lines;
}

/** True when two adjacent words would visually touch after the 5px stroke overflow. */
export function captionWordsWouldGlue(a: string, b: string, fontSize: number, gap = CAPTION_GAP_PX): boolean {
  const pad = captionPadX(fontSize);
  // Visible space between glyph edges ≈ gap + 2*pad - 2*stroke
  const visible = gap + pad * 2 - CAPTION_STROKE_PX * 2;
  return visible <= 0;
}

export function buildCaptionBlocks(words: NarrWord[], lang: Lang = "en"): CaptionBlock[] {
  const rules = captionRulesFor(lang);
  const blocks: CaptionBlock[] = [];
  let current: NarrWord[] = [];

  const unitCount = (list: NarrWord[]) =>
    rules.split === "cjk" ? list.reduce((n, x) => n + [...x.text].length, 0) : list.length;

  for (let i = 0; i < words.length; i++) {
    const w = words[i]!;
    const prev = current[current.length - 1];
    const pause = prev ? w.start - prev.end : 0;
    const prevEndsPunct = prev ? /[.!?,;:]$/.test(prev.text) : false;
    const overflowWidth =
      current.length > 0 &&
      estimateCaptionWordWidth(current.map((x) => x.text).join(rules.split === "cjk" ? "" : " "), 78, lang) +
        (rules.split === "cjk" ? 0 : CAPTION_GAP_PX) +
        estimateCaptionWordWidth(w.text, 78, lang) >
        CAPTION_MAX_WIDTH;
    const wouldOverflow = overflowWidth || unitCount(current) >= rules.groupSize;

    if (wouldOverflow || pause > 0.35 || prevEndsPunct) {
      if (current.length > 0) {
        blocks.push({
          words: current,
          start: current[0]!.start,
          end: current[current.length - 1]!.end,
        });
      }
      current = [w];
    } else {
      current.push(w);
    }
  }
  if (current.length > 0) {
    blocks.push({
      words: current,
      start: current[0]!.start,
      end: current[current.length - 1]!.end,
    });
  }
  return blocks;
}

export const Legenda: React.FC<LegendaProps> = ({
  words,
  y = CAPTION_LAYOUT.y,
  fontSize = CAPTION_LAYOUT.fontSize,
  lang = "en",
  hideFromFrame,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rules = captionRulesFor(lang);
  const blocks = useMemo(() => buildCaptionBlocks(words, lang), [words, lang]);
  if (hideFromFrame !== undefined && frame >= hideFromFrame) return null;
  const t = frame / fps;
  const activeBlock = blocks.find((b) => t >= b.start - 0.05 && t <= b.end + 0.12);
  if (!activeBlock) return null;

  return (
    <div
      style={{
        position: "absolute",
        top: y,
        left: 60,
        right: 60,
        display: "flex",
        justifyContent: "center",
        flexWrap: "wrap",
        columnGap: CAPTION_GAP_PX,
        rowGap: 16,
        fontFamily: fontStackFor(lang),
        fontWeight: 900,
        fontSize,
        lineHeight: 1.15,
        textTransform: rules.uppercase ? "uppercase" : "none",
        textAlign: "center",
        direction: rules.direction,
        pointerEvents: "none",
      }}
    >
      {activeBlock.words.map((w, i) => {
        const isCurrent = t >= w.start && t <= w.end + 0.04;
        return (
          <span
            key={`${w.start}-${i}`}
            style={{
              display: "inline-block",
              color: isCurrent ? "#FFE600" : "#FFFFFF",
              WebkitTextStroke: `${CAPTION_STROKE_PX}px #000000`,
              paintOrder: "stroke fill",
              textShadow: "0 6px 14px rgba(0,0,0,0.85)",
              padding: `0 ${captionPadX(fontSize)}px`,
              boxSizing: "content-box",
              transform: isCurrent ? "scale(1.06)" : "scale(1)",
            }}
          >
            {w.text}
          </span>
        );
      })}
    </div>
  );
};

export interface TituloProps {
  series: string;
  title: string;
}

export const Titulo: React.FC<TituloProps> = ({ series, title }) => {
  const frame = useCurrentFrame();
  if (frame > 90) return null;
  const opacity = frame < 75 ? 1 : Math.max(0, (90 - frame) / 15);

  return (
    <div
      style={{
        position: "absolute",
        top: TITLE_LAYOUT.y, // Respects TikTok SAFE_AREA.top
        left: 60,
        right: 60,
        opacity,
        fontFamily: "Poppins, Inter, sans-serif",
        textAlign: "center",
      }}
    >
      <div
        style={{
          display: "inline-block",
          background: "rgba(0,0,0,0.72)",
          color: "#FFE600",
          padding: "8px 20px",
          borderRadius: 999,
          fontSize: 28,
          fontWeight: 700,
          letterSpacing: 1.2,
          marginBottom: 10,
        }}
      >
        {series}
      </div>
      <div
        style={{
          color: "#FFFFFF",
          fontSize: 44,
          fontWeight: 900,
          textShadow: "0 4px 12px rgba(0,0,0,0.9)",
        }}
      >
        {title}
      </div>
    </div>
  );
};

export interface AlertaProps {
  text: string;
  visible: boolean;
}

export const Alerta: React.FC<AlertaProps> = ({ text, visible }) => {
  if (!visible) return null;
  return (
    <div
      style={{
        position: "absolute",
        top: 290,
        left: 90,
        right: 90,
        background: "rgba(230, 57, 70, 0.92)",
        color: "#FFFFFF",
        padding: "14px 24px",
        borderRadius: 14,
        fontFamily: "Poppins, Inter, sans-serif",
        fontSize: 32,
        fontWeight: 800,
        textAlign: "center",
        textTransform: "uppercase",
        boxShadow: "0 8px 24px rgba(0,0,0,0.6)",
      }}
    >
      {text}
    </div>
  );
};

export interface TelaABProps {
  startFrame: number;
  question: string;
  a: string;
  b: string;
  lang: Lang;
}

export const TelaAB: React.FC<TelaABProps> = ({
  startFrame,
  question,
  a,
  b,
  lang,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame < startFrame) return null;

  const progress = spring({
    frame: frame - startFrame,
    fps,
    config: { damping: 14, stiffness: 140, mass: 0.8 },
  });

  const translateY = (1 - progress) * 280;
  const cta = t(lang).commentCTA;

  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        alignItems: "center",
        paddingTop: 180,
        paddingBottom: 280, // Respects TikTok bottom 250px safe area
        paddingLeft: 64,
        paddingRight: 64,
        background: `rgba(8, 10, 16, ${0.72 * progress})`,
      }}
    >
      <div
        style={{
          width: "100%",
          transform: `translateY(${translateY}px)`,
          opacity: progress,
          display: "flex",
          flexDirection: "column",
          gap: 28,
          alignItems: "center",
        }}
      >
        <div
          style={{
            fontFamily: "Anton, Poppins, sans-serif",
            fontSize: 74,
            color: "#FFFFFF",
            textAlign: "center",
            letterSpacing: 1.5,
            textShadow: "0 6px 18px rgba(0,0,0,0.9)",
          }}
        >
          {question}
        </div>

        <div
          style={{
            width: "100%",
            background: "#e63946",
            color: "#FFFFFF",
            borderRadius: 22,
            padding: "28px 32px",
            fontFamily: "Poppins, Inter, sans-serif",
            fontSize: 40,
            fontWeight: 800,
            boxShadow: "0 12px 28px rgba(0,0,0,0.45)",
          }}
        >
          A) {a}
        </div>

        <div
          style={{
            width: "100%",
            background: "#3a6df0",
            color: "#FFFFFF",
            borderRadius: 22,
            padding: "28px 32px",
            fontFamily: "Poppins, Inter, sans-serif",
            fontSize: 40,
            fontWeight: 800,
            boxShadow: "0 12px 28px rgba(0,0,0,0.45)",
          }}
        >
          B) {b}
        </div>

        <div
          style={{
            marginTop: 10,
            fontFamily: "Poppins, Inter, sans-serif",
            fontSize: 42,
            fontWeight: 900,
            color: "#FFE600",
            textTransform: "uppercase",
            textShadow: "0 4px 12px rgba(0,0,0,0.9)",
          }}
        >
          {cta}
        </div>
      </div>
    </AbsoluteFill>
  );
};
