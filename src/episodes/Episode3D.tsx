import React, { useMemo } from "react";
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Briefing, EnvType, SceneBriefing } from "../schema";
import { CameraKey, CameraRig } from "../kit/CameraRig";
import { EnvScene, horrorFlicker } from "../kit/Envs";
import { momento, Narracao, useBoca } from "../kit/narracao";
import { Personagem, Seg } from "../kit/Personagem";
import { PostFX, Qualidade } from "../kit/PostFX";
import { Spot } from "../kit/Spot";
import { Legenda, TelaAB, Titulo } from "../kit/UI";
import { Warmup } from "../kit/Warmup";
import { t } from "../i18n";

export type EpisodeProps = {
  briefing: Briefing;
  narracao: Narracao;
  qualidade?: Qualidade;
  dpr?: number;
} & Record<string, unknown>;

function fogConfigFor(env: EnvType): { bg: string; near: number; far: number } {
  switch (env) {
    case "hallway":
      return { bg: "#090c14", near: 6.5, far: 21 };
    case "bedroom":
      return { bg: "#0b0f19", near: 7.5, far: 22 };
    case "street":
      return { bg: "#090d16", near: 8.0, far: 25 };
    case "gas_station":
      return { bg: "#0b1019", near: 8.5, far: 26 };
    default:
      return { bg: "#090c14", near: 7, far: 24 };
  }
}

function cameraKeysForScene(sceneIndex: number, env: EnvType, dur: number): CameraKey[] {
  const mid = Math.floor(dur * 0.5);
  if (env === "hallway" || sceneIndex === 1) {
    return [
      { f: 0, p: [0.16, 1.18, 4.6], l: [0, 1.2, 0] },
      { f: mid, p: [-0.08, 1.32, 3.7], l: [0, 1.32, 0], ease: true },
      { f: dur, p: [-0.1, 1.42, 3.05], l: [0, 1.4, 0], ease: true },
    ];
  }
  if (env === "street" || sceneIndex === 2) {
    return [
      { f: 0, p: [-0.55, 1.28, 4.8], l: [0, 1.18, 0] },
      { f: mid, p: [-0.05, 1.36, 4.0], l: [0, 1.28, 0], ease: true },
      { f: dur, p: [0.28, 1.44, 3.4], l: [0, 1.38, 0], ease: true },
    ];
  }
  if (env === "gas_station" || sceneIndex >= 3) {
    return [
      { f: 0, p: [0.14, 1.4, 3.95], l: [0, 1.36, 0] },
      { f: mid, p: [0.02, 1.48, 3.3], l: [0, 1.44, 0], ease: true },
      { f: dur, p: [-0.08, 1.54, 2.75], l: [0, 1.5, 0], ease: true },
    ];
  }
  // Opening scene (bedroom / default): slow dread push-in toward face
  return [
    { f: 0, p: [0.28, 1.32, 4.7], l: [0, 1.22, 0] },
    { f: mid, p: [0.04, 1.4, 3.9], l: [0, 1.34, 0], ease: true },
    { f: dur, p: [-0.14, 1.48, 3.25], l: [0, 1.44, 0], ease: true },
  ];
}

const HorrorCharacterLights: React.FC<{
  env: EnvType;
  action: string;
  power: number;
  impactPulse: number;
}> = ({ env, action, power, impactPulse }) => {
  const frame = useCurrentFrame();
  const flicker = env === "hallway" ? horrorFlicker(frame, 1) : env === "gas_station" ? horrorFlicker(frame, 14) : 1;
  const keyColor = env === "street" ? "#ffd29d" : env === "gas_station" ? "#c8e7ff" : "#b8d6ff";
  // Keep a readable floor so the character's face is never crushed black on horror close-ups
  const keyIntensity = (3.4 + 1.0 * power) * (0.72 + 0.28 * flicker) + impactPulse * 3.5;

  return (
    <group>
      {/* Front-3/4 soft key light aimed at face/upper torso */}
      <Spot
        position={[0.9, 1.95, 2.35]}
        target={[0, 1.55, 0]}
        intensity={keyIntensity}
        color={keyColor}
        angle={0.62}
        penumbra={0.78}
        distance={8}
      />
      {/* Cool bounce fill on shadow side so facial features stay sculpted */}
      <pointLight position={[-1.15, 1.55, 1.9]} intensity={1.75} color="#7ea8d8" distance={6.5} decay={1.5} />
      {/* Rim / silhouette backlight; flashes crimson on jump-scare impacts */}
      <Spot
        position={[-0.35, 2.35, -2.1]}
        target={[0, 1.48, 0]}
        intensity={4.0 + impactPulse * 9.0}
        color={impactPulse > 0.08 ? "#ff2a3c" : "#6ea2e8"}
        angle={0.65}
        penumbra={0.6}
        distance={8}
      />
      {/* Handheld flashlight / phone screen face bounce */}
      {(action === "torch" || env === "gas_station" || env === "bedroom") && (
        <pointLight
          position={[0.24, 1.28, 1.15]}
          intensity={action === "torch" ? 1.9 : 1.15}
          color="#a9d6ff"
          distance={4.5}
          decay={1.8}
        />
      )}
    </group>
  );
};

const ImpactFlash: React.FC<{ impactFrames: number[] }> = ({ impactFrames }) => {
  const frame = useCurrentFrame();
  let flashOpacity = 0;
  let redOpacity = 0;
  for (const f of impactFrames) {
    const dt = frame - f;
    if (dt >= 0 && dt <= 16) {
      flashOpacity = Math.max(flashOpacity, interpolate(dt, [0, 1, 4], [0.16, 0.08, 0], { extrapolateRight: "clamp" }));
      redOpacity = Math.max(redOpacity, interpolate(dt, [0, 2, 16], [0.44, 0.28, 0], { extrapolateRight: "clamp" }));
    }
  }
  if (flashOpacity <= 0 && redOpacity <= 0) return null;

  return (
    <>
      {redOpacity > 0 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "radial-gradient(circle at 50% 42%, transparent 28%, rgba(205, 16, 30, 0.88) 100%)",
            opacity: redOpacity,
            pointerEvents: "none",
          }}
        />
      )}
      {flashOpacity > 0 && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundColor: "#e6f0ff",
            opacity: flashOpacity,
            pointerEvents: "none",
          }}
        />
      )}
    </>
  );
};

const SceneStage: React.FC<{
  scene: SceneBriefing;
  sceneIndex: number;
  durationInFrames: number;
  qualidade: Qualidade;
  dpr: number;
  impactFrames: number[];
}> = ({ scene, sceneIndex, durationInFrames, qualidade, dpr, impactFrames }) => {
  const { width, height } = useVideoConfig();
  const frame = useCurrentFrame();
  const mouth = useBoca("ep/narracao.wav");

  const blink = frame % 110 > 105 ? 1 : 0;

  let impactPulse = 0;
  for (const f of impactFrames) {
    const dt = frame - f;
    if (dt >= 0 && dt <= 18) {
      impactPulse = Math.max(impactPulse, 1 - dt / 18);
    }
  }

  // Nervous head gaze; snaps sharply toward the threat/camera on jump-scare impacts
  const tSec = frame / 30;
  const nervousYaw = scene.action === "sprint" ? 0 : Math.sin(tSec * 1.15) * 0.16;
  const nervousPitch = scene.action === "sprint" ? -0.05 : Math.sin(tSec * 0.8) * 0.05;
  const lookYaw = nervousYaw + (impactPulse > 0 ? Math.sin(frame * 1.7) * 0.24 * impactPulse : 0);
  const lookPitch = nervousPitch - impactPulse * 0.12;

  const fogCfg = fogConfigFor(scene.env);
  const cameraKeys = useMemo(
    () => cameraKeysForScene(sceneIndex, scene.env, durationInFrames),
    [durationInFrames, scene.env, sceneIndex],
  );
  const tremores = useMemo(
    () => impactFrames.map((f) => ({ f, dur: 16, amp: 0.2, fovPunch: 5.0 })),
    [impactFrames],
  );

  const visual = useMemo(
    () => ({
      skin: "#d2996c",
      hoodie: "#1d2d44",
      pants: "#161a22",
      shoes: "#181a20",
      hairModel: "Hair_SimpleParted.gltf" as const,
      hairColor: "#14100e",
    }),
    [],
  );

  // Layer a quick Hit_Chest flinch over the base clip on impact frames
  const segs: Seg[] = useMemo(() => {
    const base: Seg[] = [
      {
        clip: scene.action,
        de: 0,
        ate: durationInFrames,
        fade: 0,
        loop: true,
      },
    ];
    for (const f of impactFrames) {
      base.push({
        clip: "Hit_Chest",
        de: f,
        ate: Math.min(durationInFrames, f + 18),
        fade: 3,
        loop: false,
        vel: 1.1,
      });
    }
    return base;
  }, [durationInFrames, impactFrames, scene.action]);

  return (
    <AbsoluteFill>
      <ThreeCanvas
        width={width}
        height={height}
        dpr={dpr}
        shadows="percentage"
        camera={{ position: cameraKeys[0]!.p, fov: 40, near: 0.05, far: 200 }}
      >
        <Warmup />
        <color attach="background" args={[fogCfg.bg]} />
        <fog attach="fog" args={[fogCfg.bg, fogCfg.near, fogCfg.far]} />

        <CameraRig keys={cameraKeys} fov={40} mao={0.024} tremores={tremores} />

        <EnvScene env={scene.env} power={scene.power ?? 1} rain={scene.rain ?? scene.env === "street"} />
        <HorrorCharacterLights
          env={scene.env}
          action={scene.action}
          power={scene.power ?? 1}
          impactPulse={impactPulse}
        />

        <Personagem
          position={[0, 0, 0]}
          rotation={[0, sceneIndex % 2 === 0 ? 0.1 : -0.08, 0]}
          visual={visual}
          segs={segs}
          blink={blink}
          wideEyes={impactPulse > 0 ? 1 : 0}
          mouth={mouth}
          lookYaw={lookYaw}
          lookPitch={lookPitch}
        />

        <PostFX qualidade={qualidade} bloomIntensity={0.52 + impactPulse * 0.35} />
      </ThreeCanvas>
      <ImpactFlash impactFrames={impactFrames} />
    </AbsoluteFill>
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
      {timeline.map(({ scene, from, dur }, idx) => (
        <Sequence key={scene.id} from={from} durationInFrames={dur}>
          <SceneStage
            scene={scene}
            sceneIndex={idx}
            durationInFrames={dur}
            qualidade={qualidade}
            dpr={dpr}
            impactFrames={impactFrames.map((f) => f - from).filter((f) => f >= 0 && f < dur)}
          />
        </Sequence>
      ))}

      {/* Sharp 1080x1920 UI overlay */}
      <Titulo series={briefing.series} title={briefing.title} />
      <Legenda words={narracao.words} y={1250} fontSize={78} lang={briefing.lang} hideFromFrame={choiceStartFrame} />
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
