import React from "react";
import { Composition, staticFile } from "remotion";
import { Episode, EpisodeProps } from "./episodes/Episode";
import { PosePreview, PosePreviewProps } from "./kit2d/PosePreview";
import { LanguagePreview, LanguagePreviewProps } from "./kit2d/LanguagePreview";
import { Briefing } from "./schema";
import { Narracao } from "./kit/narracao";

const FALLBACK_BRIEFING: Briefing = {
  id: "probe",
  title: "Probe",
  series: "Probe",
  lang: "en",
  style: "auto",
  hook: "YOU chose B.",
  caption: "#probe",
  scenes: [{ id: "s1", env: "stadium", at_word: "YOU", occurrence: 1, action: "idle" }],
  choice: { question: "WHAT WOULD YOU DO?", a: "A", b: "B", at_word: "B" },
};

const FALLBACK_NARRACAO: Narracao = {
  engine: "edge-tts",
  voice: "en-US-GuyNeural",
  rate: "+0%",
  audio: "narracao.mp3",
  audio_wav: "narracao.wav",
  duration: 4.0,
  last_word_end: 3.5,
  word_count: 3,
  in_target_range: true,
  words: [
    { text: "YOU", start: 0.1, end: 0.5 },
    { text: "chose", start: 0.55, end: 1.0 },
    { text: "B", start: 1.1, end: 1.6 },
  ],
  captions: [],
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="Episode"
        component={Episode}
        width={1080}
        height={1920}
        fps={30}
        durationInFrames={2460}
        defaultProps={{
          briefing: FALLBACK_BRIEFING,
          narracao: FALLBACK_NARRACAO,
          qualidade: "rapida",
          dpr: 0.6667,
        }}
        calculateMetadata={async ({ props }) => {
          const [bRes, nRes] = await Promise.all([
            fetch(staticFile("ep/briefing.json")),
            fetch(staticFile("ep/narracao.json")),
          ]);
          const briefing: Briefing = bRes.ok ? await bRes.json() : props.briefing;
          const narracao: Narracao = nRes.ok ? await nRes.json() : props.narracao;
          const durationInFrames = Math.ceil((narracao.duration + 0.4) * 30);

          return {
            durationInFrames,
            props: {
              ...props,
              briefing,
              narracao,
            } as EpisodeProps,
          };
        }}
      />
      <Composition
        id="PosePreview"
        component={PosePreview}
        width={1080}
        height={1920}
        fps={30}
        durationInFrames={60}
        defaultProps={{ action: "idle" } satisfies PosePreviewProps}
      />
      <Composition
        id="LanguagePreview"
        component={LanguagePreview}
        width={1080}
        height={1920}
        fps={30}
        durationInFrames={30}
        defaultProps={{ lang: "es" } satisfies LanguagePreviewProps}
      />
    </>
  );
};
