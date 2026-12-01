import React, { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Briefing, SceneBriefing } from "../schema";
import { CameraRig } from "../kit/CameraRig";
import { EnvScene } from "../kit/Envs";
import { momento, Narracao, useBoca } from "../kit/narracao";
import { Personagem } from "../kit/Personagem";
import { PostFX, Qualidade } from "../kit/PostFX";
import { Legenda, TelaAB, Titulo } from "../kit/UI";
import { Warmup } from "../kit/Warmup";
import { t } from "../i18n";

export type EpisodeProps = {
  briefing: Briefing;
  narracao: Narracao;
  qualidade?: Qualidade;
  dpr?: number;
} & Record<string, unknown>;

const SceneStage: React.FC<{
  scene: SceneBriefing;
  durationInFrames: number;
  qualidade: Qualidade;
  dpr: number;
  impactFrames: number[];
}> = ({ scene, durationInFrames, qualidade, dpr, impactFrames }) => {
  const { width, height } = useVideoConfig();
  const frame = useCurrentFrame();
  const mouth = useBoca("ep/narracao.wav");

  const blink = frame % 110 > 105 ? 1 : 0;

  return (
    <ThreeCanvas
      width={width}
      height={height}
      dpr={dpr}
      shadows="percentage"
      camera={{ position: [0.15, 1.2, 5.4], fov: 40, near: 0.05, far: 200 }}
    >
      <Warmup />
      <color attach="background" args={["#090c12"]} />
      <fog attach="fog" args={["#090c12", 7, 24]} />

      {/* Full-body vertical shot: ~5 m back, look at mid-torso so face and feet stay in frame. */}
      <CameraRig
        keys={[
          { f: 0, p: [0.2, 1.15, 5.4], l: [0, 1.05, 0] },
          { f: Math.floor(durationInFrames * 0.5), p: [-0.28, 1.2, 5.0], l: [0, 1.08, 0], mola: true },
          { f: durationInFrames, p: [0.18, 1.22, 4.8], l: [0, 1.1, 0] },
        ]}
        fov={40}
        mao={0.02}
        tremores={impactFrames.map((f) => ({ f, dur: 10, amp: 0.12 }))}
      />

      <EnvScene env={scene.env} power={scene.power ?? 1} rain={scene.rain ?? scene.env === "street"} />

      <Personagem
        position={[0, 0, 0]}
        visual={{
          skin: "#c68642",
          hoodie: "#1d3557",
          pants: "#1b1f26",
          shoes: "#f1f1f1",
          hairModel: "Hair_SimpleParted.gltf",
          hairColor: "#14100e",
        }}
        segs={[
          {
            clip: scene.action,
            de: 0,
            ate: durationInFrames,
            fade: 6,
            loop: true,
          },
        ]}
        blink={blink}
        mouth={mouth}
      />

      <PostFX qualidade={qualidade} />
    </ThreeCanvas>
  );
};

export const Episode3D: React.FC<EpisodeProps> = ({
  briefing,
  narracao,
  qualidade = "rapida",
  dpr = 0.6667,
}) => {
  const { fps, durationInFrames } = useVideoConfig();

  const timeline = useMemo(() => {
    const starts = briefing.scenes.map((sc) =>
      Math.max(0, Math.floor(momento(narracao, sc.at_word, sc.occurrence ?? 1) * fps))
    );
    return briefing.scenes.map((sc, idx) => {
      const from = idx === 0 ? 0 : starts[idx]!;
      const nextFrom = idx + 1 < starts.length ? starts[idx + 1]! : durationInFrames;
      const dur = Math.max(1, nextFrom - from);
      return { scene: sc, from, dur };
    });
  }, [briefing.scenes, durationInFrames, fps, narracao]);

  const choiceStartFrame = useMemo(() => {
    const sec = momento(narracao, briefing.choice.at_word, briefing.choice.occurrence ?? 1);
    return Math.floor(sec * fps);
  }, [briefing.choice.at_word, briefing.choice.occurrence, fps, narracao]);

  const impactFrames = useMemo(() => {
    const abs = (briefing.impacts ?? []).map((s) => Math.floor(s * fps));
    const fromWords = (briefing.impacts_at_words ?? []).map((w) =>
      Math.floor(momento(narracao, w, 1) * fps)
    );
    return [...abs, ...fromWords];
  }, [briefing.impacts, briefing.impacts_at_words, fps, narracao]);

  return (
    <AbsoluteFill style={{ backgroundColor: "#000000" }}>
      {/* Audio mix: narration 1.0, local score 0.16 */}
      <Audio src={staticFile("ep/narracao.mp3")} volume={1.0} />
      <Audio src={staticFile("ep/trilha.wav")} volume={0.16} />

      {/* One Sequence + ThreeCanvas per scene so only the active env is drawn */}
      {timeline.map(({ scene, from, dur }) => (
        <Sequence key={scene.id} from={from} durationInFrames={dur}>
          <SceneStage
            scene={scene}
            durationInFrames={dur}
            qualidade={qualidade}
            dpr={dpr}
            impactFrames={impactFrames.map((f) => f - from).filter((f) => f >= 0 && f < dur)}
          />
        </Sequence>
      ))}

      {/* Sharp 1080x1920 UI overlay */}
      <Titulo series={briefing.series} title={briefing.title} />
      <Legenda words={narracao.words} y={1250} fontSize={78} lang={briefing.lang} />
      <TelaAB
        startFrame={choiceStartFrame}
        question={briefing.choice.question ?? t(briefing.lang).whatWouldYouDo}
        a={briefing.choice.a}
        b={briefing.choice.b}
        lang={briefing.lang}
      />
    </AbsoluteFill>
  );
};
