import React from "react";
import { AbsoluteFill } from "remotion";
import { Lang, t, captionRulesFor, fontStackFor, splitCaptionUnits } from "../i18n";
import { CAPTION_LAYOUT, TITLE_LAYOUT, SAFE_AREA, FRAME } from "../kit/layout";
import { Character, KIT_HERO, poseTense } from "./Character";
import { captionPadX, CAPTION_STROKE_PX, CAPTION_GAP_PX } from "../kit/UI";

const HOOKS: Partial<Record<Lang, string>> = {
  en: "YOU CHOSE B... and the stadium lights died.",
  "pt-BR": "VOCÊS ESCOLHERAM B... e as luzes do estádio apagaram.",
  es: "ELEGISTE B... y las luces del estadio se apagaron.",
  "zh-CN": "你选择了 B……开球前，球场的灯灭了。",
  "ja-JP": "あなたはBを選んだ。キックの直前、灯が消えた。",
  ar: "لقد اخترت ب وانطفأت أضواء الملعب.",
};

export type LanguagePreviewProps = {
  lang: Lang;
  hook?: string;
};

/** Caption + character still used to QA typography per language. */
export const LanguagePreview: React.FC<LanguagePreviewProps> = ({ lang = "es", hook }) => {
  const rules = captionRulesFor(lang);
  const text = hook ?? HOOKS[lang] ?? t(lang).whatWouldYouDo;
  const ui = t(lang);
  return (
    <AbsoluteFill style={{ background: "#0B1A12" }}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920">
        <rect width={1080} height={1920} fill="#0B1A12" />
        <rect x={0} y={1480} width={1080} height={440} fill="#1E6B32" />
        {Array.from({ length: 9 }, (_, i) => (
          <rect key={i} x={i * 120} y={1480} width={60} height={440} fill="#185A2A" opacity={0.55} />
        ))}
        <Character x={540} y={1500} height={900} kit={KIT_HERO} number="10" face="tense" joints={poseTense(1)} action="idle" />
      </svg>
      <div
        style={{
          position: "absolute",
          top: TITLE_LAYOUT.y,
          left: 60,
          right: 60,
          textAlign: "center",
          fontFamily: fontStackFor(lang),
          fontWeight: 900,
          fontSize: 36,
          color: "#F3C14A",
        }}
      >
        {ui.episodeAbbrev} · {lang}
      </div>
      <div
        style={{
          position: "absolute",
          top: CAPTION_LAYOUT.y,
          left: 60,
          right: 60,
          display: "flex",
          justifyContent: "center",
          flexWrap: "wrap",
          columnGap: CAPTION_GAP_PX,
          rowGap: 12,
          fontFamily: fontStackFor(lang),
          fontWeight: 900,
          fontSize: 64,
          lineHeight: 1.15,
          textTransform: rules.uppercase ? "uppercase" : "none",
          textAlign: "center",
          direction: rules.direction,
          color: "#FFE600",
          pointerEvents: "none",
        }}
      >
        {splitCaptionUnits(text, lang).map((unit, i) => (
          <span
            key={i}
            style={{
              display: "inline-block",
              WebkitTextStroke: `${CAPTION_STROKE_PX}px #000000`,
              paintOrder: "stroke fill",
              padding: `0 ${captionPadX(64)}px`,
            }}
          >
            {unit}
          </span>
        ))}
      </div>
      <div
        style={{
          position: "absolute",
          top: FRAME.height - SAFE_AREA.bottom - 70,
          left: 60,
          right: 60,
          textAlign: "center",
          fontFamily: fontStackFor(lang),
          fontWeight: 800,
          fontSize: 36,
          color: "#FFFFFF",
          WebkitTextStroke: "4px #000000",
          paintOrder: "stroke fill",
          direction: rules.direction,
        }}
      >
        {ui.commentCTA}
      </div>
    </AbsoluteFill>
  );
};
