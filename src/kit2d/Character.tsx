import React from "react";
import { clamp, lerp, offset } from "./math";

/** Original fictional kit — not based on any real club. No crest or logo. */
export type Kit = {
  shirt: string;
  shirtDark: string;
  trim: string;
  shorts: string;
  socks: string;
  sockBand: string;
  number: string;
  boots: string;
};

export const KIT_HERO: Kit = {
  shirt: "#15656B",
  shirtDark: "#0E484D",
  trim: "#F3C14A",
  shorts: "#1A2233",
  socks: "#F3E7C4",
  sockBand: "#15656B",
  number: "#F3C14A",
  boots: "#16161A",
};

export const KIT_RIVAL: Kit = {
  shirt: "#7A2E4A",
  shirtDark: "#5A1F35",
  trim: "#F4EDE4",
  shorts: "#F4EDE4",
  socks: "#7A2E4A",
  sockBand: "#F4EDE4",
  number: "#F4EDE4",
  boots: "#16161A",
};

export const KIT_GK: Kit = {
  shirt: "#E07A2F",
  shirtDark: "#B85B18",
  trim: "#1B1B1E",
  shorts: "#1B1B1E",
  socks: "#E07A2F",
  sockBand: "#1B1B1E",
  number: "#1B1B1E",
  boots: "#16161A",
};

export type Face = "neutral" | "smile" | "grin" | "tense" | "shock" | "angry";
export type Hair = "wave" | "short" | "buzz";
export type Action = "idle" | "run" | "kick" | "celebrate" | "fall" | "point" | "walk";

export type Joints = {
  torso: number;
  head: number;
  lArm: number;
  lFore: number;
  rArm: number;
  rFore: number;
  lThigh: number;
  lShin: number;
  rThigh: number;
  rShin: number;
  lFoot: number;
  rFoot: number;
  bounce: number;
  squashX: number;
  squashY: number;
  lean: number;
};

const IDLE: Joints = {
  torso: 0,
  head: 0,
  lArm: -12,
  lFore: 18,
  rArm: 14,
  rFore: 16,
  lThigh: -6,
  lShin: 8,
  rThigh: 6,
  lFoot: -4,
  rShin: 8,
  rFoot: 2,
  bounce: 0,
  squashX: 1,
  squashY: 1,
  lean: 0,
};

export const poseIdle = (t: number): Joints => ({
  ...IDLE,
  bounce: Math.sin(t * 3.4) * 4,
  lArm: IDLE.lArm + Math.sin(t * 3.4) * 3,
  rArm: IDLE.rArm - Math.sin(t * 3.4) * 3,
  head: Math.sin(t * 2.1) * 2,
  torso: Math.sin(t * 3.4) * 1.2,
});

export const poseTense = (t: number): Joints => ({
  ...IDLE,
  torso: -3,
  head: -2,
  lArm: -62,
  lFore: 18,
  rArm: 66,
  rFore: 16,
  lThigh: -16,
  rThigh: 18,
  lShin: 22,
  rShin: 14,
  lFoot: -8,
  rFoot: 6,
  bounce: Math.sin(t * 7) * 2.5,
  squashX: 1.04,
  squashY: 0.96,
  lean: -3,
});

export const poseRun = (t: number, speed = 1): Joints => {
  const p = t * Math.PI * 2 * 2.2 * speed;
  const swing = Math.sin(p);
  const swingOpp = Math.sin(p + Math.PI);
  const contact = Math.max(0, -Math.cos(p));
  return {
    torso: swing * 6,
    head: -swing * 4,
    lArm: 8 + swingOpp * 48,
    lFore: 20 + Math.max(0, swingOpp) * 30,
    rArm: -8 + swing * 48,
    rFore: 20 + Math.max(0, swing) * 30,
    lThigh: swing * 42,
    lShin: 8 + Math.max(0, -swing) * 50,
    rThigh: swingOpp * 42,
    rShin: 8 + Math.max(0, -swingOpp) * 50,
    lFoot: swing * 10,
    rFoot: swingOpp * 10,
    bounce: contact * -16,
    squashX: 1 + contact * 0.08,
    squashY: 1 - contact * 0.08,
    lean: 8,
  };
};

export const poseWalk = (t: number): Joints => poseRun(t, 0.45);

/** Kick: 0..1 over the action. Anticipation, contact, follow-through. */
export const poseKick = (u: number): Joints => {
  const a = clamp(u, 0, 1);
  if (a < 0.28) {
    const t = a / 0.28;
    return {
      torso: lerp(0, -16, t),
      head: lerp(0, -8, t),
      lArm: lerp(-12, -40, t),
      lFore: lerp(18, 50, t),
      rArm: lerp(14, 50, t),
      rFore: lerp(16, 20, t),
      lThigh: lerp(-6, 18, t),
      lShin: lerp(8, 8, t),
      rThigh: lerp(6, -46, t),
      rShin: lerp(8, 55, t),
      lFoot: 0,
      rFoot: lerp(0, 20, t),
      bounce: 0,
      squashX: lerp(1, 1.08, t),
      squashY: lerp(1, 0.92, t),
      lean: lerp(0, -10, t),
    };
  }
  if (a < 0.42) {
    const t = (a - 0.28) / 0.14;
    return {
      torso: lerp(-16, 18, t),
      head: lerp(-8, 8, t),
      lArm: lerp(-40, 20, t),
      lFore: lerp(50, 10, t),
      rArm: lerp(50, -10, t),
      rFore: lerp(20, 30, t),
      lThigh: lerp(18, -8, t),
      lShin: 8,
      rThigh: lerp(-46, 58, t),
      rShin: lerp(55, 6, t),
      lFoot: 0,
      rFoot: lerp(20, -10, t),
      bounce: lerp(0, -10, t),
      squashX: lerp(1.08, 0.88, t),
      squashY: lerp(0.92, 1.14, t),
      lean: lerp(-10, 14, t),
    };
  }
  const t = (a - 0.42) / 0.58;
  const ev = 1 - Math.pow(1 - t, 2);
  return {
    torso: lerp(18, 8, ev),
    head: lerp(8, 4, ev),
    lArm: lerp(20, -16, ev),
    lFore: lerp(10, 24, ev),
    rArm: lerp(-10, 24, ev),
    rFore: lerp(30, 16, ev),
    lThigh: lerp(-8, -4, ev),
    lShin: 8,
    rThigh: lerp(58, 28, ev),
    rShin: lerp(6, 12, ev),
    lFoot: 0,
    rFoot: lerp(-10, 6, ev),
    bounce: lerp(-10, 0, ev),
    squashX: lerp(0.88, 1, ev),
    squashY: lerp(1.14, 1, ev),
    lean: lerp(14, 4, ev),
  };
};

export const poseCelebrate = (t: number): Joints => {
  const w = Math.sin(t * 10);
  return {
    torso: w * 6,
    head: w * 8,
    lArm: -150 + w * 12,
    lFore: 20,
    rArm: 150 - w * 12,
    rFore: 20,
    lThigh: -12,
    lShin: 16,
    rThigh: 12,
    rShin: 16,
    lFoot: 0,
    rFoot: 0,
    bounce: Math.abs(Math.sin(t * 10)) * -22,
    squashX: 1 - Math.abs(Math.sin(t * 10)) * 0.06,
    squashY: 1 + Math.abs(Math.sin(t * 10)) * 0.08,
    lean: 0,
  };
};

export const posePoint = (t: number): Joints => ({
  ...IDLE,
  rArm: 105,
  rFore: 8,
  lArm: -16,
  torso: 8,
  head: 6,
  bounce: Math.sin(t * 3) * 3,
  lean: 4,
});

export const poseFall = (u: number): Joints => {
  const t = clamp(u, 0, 1);
  return {
    torso: lerp(0, 70, t),
    head: lerp(0, 20, t),
    lArm: lerp(-12, -110, t),
    lFore: 20,
    rArm: lerp(14, 120, t),
    rFore: 10,
    lThigh: lerp(-6, -30, t),
    lShin: lerp(8, 50, t),
    rThigh: lerp(6, 40, t),
    rShin: lerp(8, 20, t),
    lFoot: 0,
    rFoot: 0,
    bounce: lerp(0, 80, t),
    squashX: lerp(1, 1.2, t),
    squashY: lerp(1, 0.75, t),
    lean: lerp(0, 40, t),
  };
};

export function jointsForAction(action: Action, timeSec: number, kickProgress?: number): Joints {
  switch (action) {
    case "run":
      return poseRun(timeSec);
    case "walk":
      return poseWalk(timeSec);
    case "kick":
      return poseKick(kickProgress ?? (timeSec % 1.2) / 1.2);
    case "celebrate":
      return poseCelebrate(timeSec);
    case "fall":
      return poseFall(kickProgress ?? clamp(timeSec / 0.6, 0, 1));
    case "point":
      return posePoint(timeSec);
    default:
      return poseTense(timeSec);
  }
}

const Limb: React.FC<{
  x: number;
  y: number;
  length: number;
  angle: number;
  width: number;
  fill: string;
  stroke?: string;
}> = ({ x, y, length, angle, width, fill, stroke = "#141018" }) => {
  const [ex, ey] = offset(x, y, length, angle);
  return (
    <line
      x1={x}
      y1={y}
      x2={ex}
      y2={ey}
      stroke={fill}
      strokeWidth={width}
      strokeLinecap="round"
      style={{ paintOrder: "stroke" }}
    />
  );
};

const outline = "#141018";

export const Character: React.FC<{
  x?: number;
  y?: number; // foot position (bottom of boots)
  height?: number;
  kit?: Kit;
  number?: string;
  skin?: string;
  hair?: Hair;
  hairColor?: string;
  face?: Face;
  joints: Joints;
  flip?: boolean;
  mouth?: number; // 0..1 lip-sync
  smear?: number; // 0..1 motion smear
}> = ({
  x = 0,
  y = 0,
  height = 620,
  kit = KIT_HERO,
  number = "10",
  skin = "#C68642",
  hair = "wave",
  hairColor = "#1A1210",
  face = "tense",
  joints,
  flip = false,
  mouth = 0,
  smear = 0,
}) => {
  const scale = height / 420;
  const skinDark = "#A56A36";
  const skinDeep = "#8B552C";

  // Local skeleton, hip at (0, 210), feet target ~400
  const hipX = 0;
  const hipY = 210 + joints.bounce;
  const [shX, shY] = offset(hipX, hipY - 4, 86, joints.torso + 180);
  // shoulders
  const lShoulder: [number, number] = [shX - 36, shY + 8];
  const rShoulder: [number, number] = [shX + 36, shY + 8];
  const [lElbowX, lElbowY] = offset(lShoulder[0], lShoulder[1], 52, joints.lArm);
  const [lHandX, lHandY] = offset(lElbowX, lElbowY, 46, joints.lArm + joints.lFore);
  const [rElbowX, rElbowY] = offset(rShoulder[0], rShoulder[1], 52, joints.rArm);
  const [rHandX, rHandY] = offset(rElbowX, rElbowY, 46, joints.rArm + joints.rFore);

  const lHip: [number, number] = [hipX - 16, hipY + 6];
  const rHip: [number, number] = [hipX + 16, hipY + 6];
  const [lKneeX, lKneeY] = offset(lHip[0], lHip[1], 62, joints.lThigh);
  const [lAnkX, lAnkY] = offset(lKneeX, lKneeY, 58, joints.lThigh + joints.lShin);
  const [rKneeX, rKneeY] = offset(rHip[0], rHip[1], 62, joints.rThigh);
  const [rAnkX, rAnkY] = offset(rKneeX, rKneeY, 58, joints.rThigh + joints.rShin);

  const headC: [number, number] = [shX, shY - 42];

  const boot = (ax: number, ay: number, ang: number) => {
    const tip = offset(ax, ay, 28, ang + 80);
    const heel = offset(ax, ay, 10, ang - 90);
    return `M${heel[0]},${heel[1]} L${ax + 2},${ay + 6} L${tip[0]},${tip[1] + 4} L${tip[0] - 4},${ay - 4} Z`;
  };

  const eyeOpen = face === "shock" ? 8 : 6.5;
  const mouthPath =
    face === "grin"
      ? "M-11 10 Q0 22 11 10 Z"
      : face === "shock"
        ? undefined
        : face === "tense" || face === "angry"
          ? "M-9 12 Q0 8 9 12"
          : face === "smile"
            ? "M-10 10 Q0 18 10 10"
            : "M-8 11 Q0 14 8 11";

  const smearDx = smear * 28;

  return (
    <g
      transform={`translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale}) translate(0 -400)`}
      style={{ transformOrigin: "0px 0px" }}
    >
      {/* ground shadow */}
      <ellipse cx={hipX + joints.lean} cy={398} rx={54 * joints.squashX} ry={12} fill="rgba(0,0,0,0.32)" />

      <g transform={`translate(${joints.lean} 0) scale(${joints.squashX} ${joints.squashY})`}>
        {smear > 0.15 && (
          <g opacity={clamp(smear, 0, 0.55)} stroke={kit.shirt} strokeWidth={22} strokeLinecap="round" fill="none">
            <line x1={hipX - smearDx} y1={hipY - 20} x2={hipX} y2={hipY - 20} />
            <line x1={lHandX - smearDx * 1.4} y1={lHandY} x2={lHandX} y2={lHandY} />
            <line x1={rAnkX - smearDx * 1.6} y1={rAnkY} x2={rAnkX} y2={rAnkY} />
          </g>
        )}

        {/* legs */}
        <line x1={lHip[0]} y1={lHip[1]} x2={lKneeX} y2={lKneeY} stroke={outline} strokeWidth={34} strokeLinecap="round" />
        <line x1={lHip[0]} y1={lHip[1]} x2={lKneeX} y2={lKneeY} stroke={skin} strokeWidth={26} strokeLinecap="round" />
        <line x1={lKneeX} y1={lKneeY} x2={lAnkX} y2={lAnkY} stroke={outline} strokeWidth={30} strokeLinecap="round" />
        <line x1={lKneeX} y1={lKneeY} x2={lAnkX} y2={lAnkY} stroke={kit.socks} strokeWidth={22} strokeLinecap="round" />
        <circle cx={(lKneeX + lAnkX) / 2} cy={(lKneeY + lAnkY) / 2} r={6} fill={kit.sockBand} />
        <path d={boot(lAnkX, lAnkY, joints.lThigh + joints.lShin + joints.lFoot)} fill={kit.boots} stroke={outline} strokeWidth={3} />

        <line x1={rHip[0]} y1={rHip[1]} x2={rKneeX} y2={rKneeY} stroke={outline} strokeWidth={34} strokeLinecap="round" />
        <line x1={rHip[0]} y1={rHip[1]} x2={rKneeX} y2={rKneeY} stroke={skin} strokeWidth={26} strokeLinecap="round" />
        <line x1={rKneeX} y1={rKneeY} x2={rAnkX} y2={rAnkY} stroke={outline} strokeWidth={30} strokeLinecap="round" />
        <line x1={rKneeX} y1={rKneeY} x2={rAnkX} y2={rAnkY} stroke={kit.socks} strokeWidth={22} strokeLinecap="round" />
        <circle cx={(rKneeX + rAnkX) / 2} cy={(rKneeY + rAnkY) / 2} r={6} fill={kit.sockBand} />
        <path d={boot(rAnkX, rAnkY, joints.rThigh + joints.rShin + joints.rFoot)} fill={kit.boots} stroke={outline} strokeWidth={3} />

        {/* shorts */}
        <rect x={hipX - 44} y={hipY - 22} width={88} height={58} rx={12} fill={kit.shorts} stroke={outline} strokeWidth={4} />
        <rect x={hipX - 2} y={hipY - 6} width={4} height={32} fill="rgba(255,255,255,0.7)" />

        {/* torso */}
        <g transform={`rotate(${joints.torso} ${hipX} ${hipY})`}>
          <rect x={-44} y={hipY - 108} width={88} height={108} rx={16} fill={outline} />
          <rect x={-40} y={hipY - 104} width={80} height={100} rx={14} fill={kit.shirt} />
          <rect x={-40} y={hipY - 104} width={28} height={100} rx={14} fill={kit.shirtDark} opacity={0.45} />
          <rect x={-36} y={hipY - 96} width={6} height={80} rx={2} fill={kit.trim} />
          <rect x={30} y={hipY - 96} width={6} height={80} rx={2} fill={kit.trim} />
          {/* collar */}
          <path d={`M-22 ${hipY - 104} L0 ${hipY - 84} L22 ${hipY - 104} L22 ${hipY - 92} L0 ${hipY - 74} L-22 ${hipY - 92} Z`} fill={kit.trim} stroke={outline} strokeWidth={2} />
          <path d={`M-10 ${hipY - 104} L0 ${hipY - 90} L10 ${hipY - 104} Z`} fill={skinDeep} />
          <text
            x={0}
            y={hipY - 38}
            textAnchor="middle"
            fontFamily="Arial Black, Arial, sans-serif"
            fontWeight={900}
            fontSize={36}
            fill={kit.number}
            stroke={kit.shirtDark}
            strokeWidth={2}
            style={{ paintOrder: "stroke" }}
            transform={flip ? `scale(-1 1)` : undefined}
          >
            {number}
          </text>
        </g>

        {/* arms in front of the torso so they stay visible */}
        <line x1={lShoulder[0]} y1={lShoulder[1]} x2={lElbowX} y2={lElbowY} stroke={outline} strokeWidth={34} strokeLinecap="round" />
        <line x1={lShoulder[0]} y1={lShoulder[1]} x2={lElbowX} y2={lElbowY} stroke={skin} strokeWidth={26} strokeLinecap="round" />
        <line x1={lElbowX} y1={lElbowY} x2={lHandX} y2={lHandY} stroke={outline} strokeWidth={30} strokeLinecap="round" />
        <line x1={lElbowX} y1={lElbowY} x2={lHandX} y2={lHandY} stroke={skin} strokeWidth={22} strokeLinecap="round" />
        <circle cx={lHandX} cy={lHandY} r={13} fill={skin} stroke={outline} strokeWidth={3} />

        <line x1={rShoulder[0]} y1={rShoulder[1]} x2={rElbowX} y2={rElbowY} stroke={outline} strokeWidth={34} strokeLinecap="round" />
        <line x1={rShoulder[0]} y1={rShoulder[1]} x2={rElbowX} y2={rElbowY} stroke={skin} strokeWidth={26} strokeLinecap="round" />
        <line x1={rElbowX} y1={rElbowY} x2={rHandX} y2={rHandY} stroke={outline} strokeWidth={30} strokeLinecap="round" />
        <line x1={rElbowX} y1={rElbowY} x2={rHandX} y2={rHandY} stroke={skin} strokeWidth={22} strokeLinecap="round" />
        <circle cx={rHandX} cy={rHandY} r={13} fill={skin} stroke={outline} strokeWidth={3} />

        {/* short sleeves covering the shoulder joints */}
        <g transform={`rotate(${joints.torso} ${hipX} ${hipY})`}>
          <rect x={-56} y={hipY - 100} width={28} height={44} rx={12} fill={kit.trim} stroke={outline} strokeWidth={3} />
          <rect x={-52} y={hipY - 97} width={22} height={34} rx={10} fill={kit.shirt} />
          <rect x={28} y={hipY - 100} width={28} height={44} rx={12} fill={kit.trim} stroke={outline} strokeWidth={3} />
          <rect x={30} y={hipY - 97} width={22} height={34} rx={10} fill={kit.shirt} />
        </g>

        {/* neck + head */}
        <g transform={`rotate(${joints.head} ${headC[0]} ${headC[1]})`}>
          <rect x={headC[0] - 10} y={headC[1] + 18} width={20} height={18} rx={5} fill={skinDark} stroke={outline} strokeWidth={2} />
          <ellipse cx={headC[0]} cy={headC[1]} rx={36} ry={38} fill={outline} />
          <ellipse cx={headC[0]} cy={headC[1]} rx={32} ry={34} fill={skin} />
          <ellipse cx={headC[0] - 10} cy={headC[1] + 4} rx={16} ry={18} fill={skinDark} opacity={0.28} />
          {/* ears */}
          <ellipse cx={headC[0] - 32} cy={headC[1] + 2} rx={7} ry={9} fill={skinDark} stroke={outline} strokeWidth={2} />
          <ellipse cx={headC[0] + 32} cy={headC[1] + 2} rx={7} ry={9} fill={skinDark} stroke={outline} strokeWidth={2} />
          {/* hair */}
          <HairDo kind={hair} color={hairColor} cx={headC[0]} cy={headC[1]} />
          {/* brows */}
          <path
            d={
              face === "angry" || face === "tense"
                ? `M${headC[0] - 18} ${headC[1] - 8} L${headC[0] - 6} ${headC[1] - 14}`
                : `M${headC[0] - 18} ${headC[1] - 10} L${headC[0] - 6} ${headC[1] - 8}`
            }
            stroke={hairColor}
            strokeWidth={4}
            strokeLinecap="round"
            fill="none"
          />
          <path
            d={
              face === "angry" || face === "tense"
                ? `M${headC[0] + 6} ${headC[1] - 14} L${headC[0] + 18} ${headC[1] - 8}`
                : `M${headC[0] + 6} ${headC[1] - 8} L${headC[0] + 18} ${headC[1] - 10}`
            }
            stroke={hairColor}
            strokeWidth={4}
            strokeLinecap="round"
            fill="none"
          />
          {/* eyes */}
          <ellipse cx={headC[0] - 11} cy={headC[1] - 1} rx={eyeOpen} ry={eyeOpen + 1} fill="#141018" />
          <ellipse cx={headC[0] + 11} cy={headC[1] - 1} rx={eyeOpen} ry={eyeOpen + 1} fill="#141018" />
          <circle cx={headC[0] - 8} cy={headC[1] - 4} r={2.4} fill="#fff" />
          <circle cx={headC[0] + 14} cy={headC[1] - 4} r={2.4} fill="#fff" />
          {/* mouth */}
          <g transform={`translate(${headC[0]} ${headC[1] + 8})`}>
            {face === "shock" || mouth > 0.45 ? (
              <ellipse cx={0} cy={12} rx={6 + mouth * 3} ry={7 + mouth * 6} fill="#5A2A1A" />
            ) : (
              <path d={mouthPath} stroke="#5A2A1A" strokeWidth={3.2} strokeLinecap="round" fill={face === "grin" ? "#fff" : "none"} />
            )}
          </g>
        </g>
      </g>
    </g>
  );
};

const HairDo: React.FC<{ kind: Hair; color: string; cx: number; cy: number }> = ({ kind, color, cx, cy }) => {
  if (kind === "buzz") {
    return <path d={`M${cx - 30} ${cy - 4} Q${cx - 28} ${cy - 34} ${cx} ${cy - 36} Q${cx + 28} ${cy - 34} ${cx + 30} ${cy - 4} Q${cx + 16} ${cy - 18} ${cx} ${cy - 18} Q${cx - 16} ${cy - 18} ${cx - 30} ${cy - 4} Z`} fill={color} />;
  }
  if (kind === "short") {
    return <path d={`M${cx - 32} ${cy - 2} Q${cx - 30} ${cy - 40} ${cx} ${cy - 42} Q${cx + 30} ${cy - 40} ${cx + 32} ${cy - 2} Q${cx + 18} ${cy - 22} ${cx} ${cy - 20} Q${cx - 18} ${cy - 22} ${cx - 32} ${cy - 2} Z`} fill={color} />;
  }
  // original "wave" — loose volume, not a copy of any existing character
  const bumps: [number, number, number][] = [
    [-26, -16, 12],
    [-16, -30, 13],
    [-2, -36, 14],
    [14, -32, 13],
    [26, -18, 12],
    [-28, -4, 9],
    [28, -6, 9],
    [4, -28, 11],
  ];
  return (
    <g fill={color}>
      {bumps.map(([dx, dy, r], i) => (
        <circle key={i} cx={cx + dx} cy={cy + dy} r={r} />
      ))}
      <path d={`M${cx - 30} ${cy - 2} Q${cx - 24} ${cy - 28} ${cx} ${cy - 26} Q${cx + 24} ${cy - 28} ${cx + 30} ${cy - 2} Q${cx + 10} ${cy - 16} ${cx} ${cy - 14} Q${cx - 10} ${cy - 16} ${cx - 30} ${cy - 2} Z`} />
    </g>
  );
};

export const Coach: React.FC<{ x: number; y: number; height?: number; joints?: Joints; flip?: boolean; face?: Face }> = ({
  x,
  y,
  height = 580,
  joints = poseIdle(0),
  flip,
  face = "tense",
}) => (
  <Character
    x={x}
    y={y}
    height={height}
    kit={{
      shirt: "#3A322C",
      shirtDark: "#2A2420",
      trim: "#C4A574",
      shorts: "#2A2420",
      socks: "#3A322C",
      sockBand: "#C4A574",
      number: " ",
      boots: "#1A1614",
    }}
    number=""
    skin="#D4A574"
    hair="short"
    hairColor="#3B2A1A"
    face={face}
    joints={joints}
    flip={flip}
  />
);
