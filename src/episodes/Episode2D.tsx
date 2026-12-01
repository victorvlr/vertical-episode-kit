import React, { useMemo } from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Briefing, SceneBriefing } from "../schema";
import { momento, Narracao, useBoca } from "../kit/narracao";
import { Legenda, TelaAB, Titulo } from "../kit/UI";
import { t } from "../i18n";
import {
  Action,
  Character,
  Coach,
  KIT_HERO,
  jointsForAction,
  poseKick,
  poseTense,
} from "../kit2d/Character";
import { Ball, Camera2D, FootballPitch, NightStreet, SpeedLines, Tunnel } from "../kit2d/Stage";
import { clamp, easeOutCubic, lerp } from "../kit2d/math";
import type { EpisodeProps } from "./Episode3D";

const mapAction = (raw: string): Action => {
  const k = raw.toLowerCase();
  if (k.includes("run") || k.includes("jog") || k.includes("sprint")) return "run";
  if (k.includes("walk")) return "walk";
  if (k.includes("kick") || k.includes("shot") || k.includes("bate")) return "kick";
  if (k.includes("celeb") || k.includes("cheer")) return "celebrate";
  if (k.includes("fall") || k.includes("dive")) return "fall";
  if (k.includes("point")) return "point";
  return "idle";
};

const CutFlash: React.FC<{ frame: number }> = ({ frame }) => {
  if (frame > 8) return null;
  const op = interpolate(frame, [0, 3, 8], [0.65, 0.25, 0], { extrapolateRight: "clamp" });
  return <div style={{ position: "absolute", inset: 0, background: "#fff", opacity: op, pointerEvents: "none" }} />;
};

const StadiumScene: React.FC<{
  durationInFrames: number;
  action: Action;
  power: number;
  rain: boolean;
  impactFrames: number[];
  globalFrame: number;
  mouth: number;
}> = ({ durationInFrames, action, power, rain, impactFrames, globalFrame, mouth }) => {
  const frame = useCurrentFrame();
  const tSec = frame / 30;
  const intro = clamp(frame / 18, 0, 1);
  const zoom = lerp(1.18, 1.04, easeOutCubic(intro));
  const camY = lerp(40, 0, easeOutCubic(intro));
  const nearImpact = impactFrames.some((f) => frame >= f && frame < f + 12);
  const shake = nearImpact ? interpolate(frame, [impactFrames.find((f) => frame >= f && frame < f + 12) ?? 0, (impactFrames.find((f) => frame >= f && frame < f + 12) ?? 0) + 12], [1, 0], { extrapolateRight: "clamp", extrapolateLeft: "clamp" }) : frame < 10 ? 0.25 : 0;

  // Hero pose for the opening (readable still around frame 30): tense ready stance, then optionally kick/run.
  let joints = poseTense(tSec);
  let smear = 0;
  let kickU: number | undefined;
  if (action === "kick" || (action === "idle" && frame > 90)) {
    // If the scene is long enough, wind up a kick after the hook beat.
    const start = action === "kick" ? 12 : 90;
    kickU = clamp((frame - start) / 28, 0, 1);
    if (frame >= start) {
      joints = poseKick(kickU);
      smear = kickU > 0.28 && kickU < 0.55 ? 1 : 0;
    }
  } else if (action === "run" || action === "walk" || action === "celebrate" || action === "point" || action === "fall") {
    joints = jointsForAction(action, tSec, kickU);
    smear = action === "run" ? 0.45 : 0;
  }

  const charX = 540 + Math.sin(tSec * 2) * 4;
  const charY = 1160;
  // ball: at feet, then flies toward the goal on kick
  let ballX = 640;
  let ballY = 1148;
  let spin = frame * 4;
  const trail: { x: number; y: number }[] = [];
  if (kickU !== undefined && kickU > 0.4) {
    const u = clamp((kickU - 0.4) / 0.6, 0, 1);
    const ev = easeOutCubic(u);
    ballX = lerp(640, 560, ev);
    ballY = lerp(1148, 620, ev) - Math.sin(ev * Math.PI) * 220;
    spin = frame * 18;
    for (let i = 0; i < 6; i++) {
      const tu = clamp(u - i * 0.06, 0, 1);
      const te = easeOutCubic(tu);
      trail.unshift({
        x: lerp(640, 560, te),
        y: lerp(1148, 620, te) - Math.sin(te * Math.PI) * 220,
      });
    }
  }

  const speedAmt = smear;

  return (
    <AbsoluteFill>
      <Camera2D frame={frame} x={0} y={camY} zoom={zoom} shake={shake}>
        <FootballPitch power={power} rain={rain} frame={globalFrame} camX={0} camY={camY} />
        <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0, overflow: "visible" }}>
          <SpeedLines x={charX + 80} y={charY - 280} dir={1} amount={speedAmt} />
          <Character
            x={charX}
            y={charY}
            height={720}
            kit={KIT_HERO}
            number="10"
            face={kickU !== undefined && kickU > 0.35 ? "angry" : "tense"}
            joints={joints}
            mouth={mouth}
            smear={smear}
          />
          <Ball x={ballX} y={ballY} r={34} spin={spin} trail={trail} />
        </svg>
      </Camera2D>
      <CutFlash frame={frame} />
    </AbsoluteFill>
  );
};

const HallwayScene: React.FC<{ action: Action; power: number; mouth: number }> = ({ action, power, mouth }) => {
  const frame = useCurrentFrame();
  const tSec = frame / 30;
  const walk = action === "walk" || action === "run" ? action : "walk";
  const x = 280 + (frame / 4);
  return (
    <AbsoluteFill>
      <Camera2D frame={frame} zoom={1.05} x={-frame * 0.15} y={0} shake={0}>
        <Tunnel power={power} frame={frame} />
        <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0, overflow: "visible" }}>
          <Coach x={820} y={1260} height={600} joints={jointsForAction("point", tSec)} face="tense" />
          <Character
            x={Math.min(x, 520)}
            y={1280}
            height={620}
            kit={KIT_HERO}
            face="shock"
            joints={jointsForAction(walk, tSec)}
            mouth={mouth}
            smear={0.3}
          />
        </svg>
      </Camera2D>
      <CutFlash frame={frame} />
    </AbsoluteFill>
  );
};

const StreetScene: React.FC<{ action: Action; rain: boolean; mouth: number }> = ({ action, rain, mouth }) => {
  const frame = useCurrentFrame();
  const tSec = frame / 30;
  const run = action === "idle" ? "run" : action;
  return (
    <AbsoluteFill>
      <Camera2D frame={frame} zoom={1.08} x={-frame * 0.4} y={0} shake={0.08}>
        <NightStreet frame={frame} rain={rain} />
        <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0, overflow: "visible" }}>
          <SpeedLines x={200} y={1100} dir={-1} amount={0.7} />
          <Character
            x={420 + (frame % 20)}
            y={1300}
            height={720}
            kit={KIT_HERO}
            face="tense"
            joints={jointsForAction(run, tSec)}
            mouth={mouth}
            smear={0.55}
          />
        </svg>
      </Camera2D>
      <CutFlash frame={frame} />
    </AbsoluteFill>
  );
};

const Scene2D: React.FC<{
  scene: SceneBriefing;
  durationInFrames: number;
  impactFrames: number[];
  globalFrom: number;
}> = ({ scene, durationInFrames, impactFrames, globalFrom }) => {
  const frame = useCurrentFrame();
  const mouth = useBoca("ep/narracao.wav");
  const action = mapAction(scene.action);
  const power = scene.power ?? 1;
  const rain = scene.rain ?? scene.env === "street";

  if (scene.env === "hallway") {
    return <HallwayScene action={action} power={power} mouth={mouth} />;
  }
  if (scene.env === "street" || scene.env === "neighborhood") {
    return <StreetScene action={action} rain={rain} mouth={mouth} />;
  }
  return (
    <StadiumScene
      durationInFrames={durationInFrames}
      action={action}
      power={power}
      rain={rain}
      impactFrames={impactFrames}
      globalFrame={globalFrom + frame}
      mouth={mouth}
    />
  );
};

export const Episode2D: React.FC<EpisodeProps> = ({ briefing, narracao }) => {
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
    const fromWords = (briefing.impacts_at_words ?? []).map((w) => Math.floor(momento(narracao, w, 1) * fps));
    return [...abs, ...fromWords];
  }, [briefing.impacts, briefing.impacts_at_words, fps, narracao]);

  // Dim the pitch when the hook talks about lights dying — word-locked.
  const lightsOutFrame = useMemo(() => {
    for (const w of ["lights", "died", "apagaram", "apagou", "luzes"]) {
      try {
        return Math.floor(momento(narracao, w, 1) * fps);
      } catch {
        /* word not in this language's script */
      }
    }
    return null;
  }, [fps, narracao]);

  return (
    <AbsoluteFill style={{ backgroundColor: "#070A10" }}>
      <Audio src={staticFile("ep/narracao.mp3")} volume={1.0} />
      <Audio src={staticFile("ep/trilha.wav")} volume={0.16} />

      {timeline.map(({ scene, from, dur }) => {
        const sceneImpacts = impactFrames.map((f) => f - from).filter((f) => f >= 0 && f < dur);
        let power = scene.power ?? 1;
        if (lightsOutFrame !== null && scene.env === "stadium") {
          // power is evaluated inside the sequence relative to global time via a wrapper
        }
        return (
          <Sequence key={scene.id} from={from} durationInFrames={dur}>
            <Scene2DWithLights
              scene={scene}
              durationInFrames={dur}
              impactFrames={sceneImpacts}
              globalFrom={from}
              lightsOutFrame={lightsOutFrame}
            />
          </Sequence>
        );
      })}

      <Titulo series={briefing.series} title={briefing.title} />
      <Legenda words={narracao.words} y={1250} fontSize={78} />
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

const Scene2DWithLights: React.FC<{
  scene: SceneBriefing;
  durationInFrames: number;
  impactFrames: number[];
  globalFrom: number;
  lightsOutFrame: number | null;
}> = ({ scene, durationInFrames, impactFrames, globalFrom, lightsOutFrame }) => {
  const frame = useCurrentFrame();
  const global = globalFrom + frame;
  let scenePatched = scene;
  if (lightsOutFrame !== null && scene.env === "stadium") {
    const fade = clamp((global - lightsOutFrame) / 12, 0, 1);
    scenePatched = { ...scene, power: lerp(scene.power ?? 1, 0.12, fade) };
  }
  return (
    <Scene2D
      scene={scenePatched}
      durationInFrames={durationInFrames}
      impactFrames={impactFrames}
      globalFrom={globalFrom}
    />
  );
};
