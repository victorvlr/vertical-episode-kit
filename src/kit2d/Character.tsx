import React from "react";
import { clamp } from "./math";
import { PROPORTIONS as P } from "./proportions";
import {
  Action,
  Joints,
  assertPose,
  buildSkeleton,
  clampJoints,
  isStandingAction,
  jointsForAction,
  poseCelebrate,
  poseFall,
  poseIdle,
  poseKick,
  posePoint,
  poseRun,
  poseTense,
  poseWalk,
  type Pt,
} from "./pose";

export type { Action, Joints } from "./pose";
export {
  ACTIONS,
  ACTION_ALIASES,
  mapAction,
  assertAllActionsValid,
  assertPose,
  buildSkeleton,
  clampJoints,
  isStandingAction,
  jointsForAction,
  limbWorldAngles,
  poseCelebrate,
  poseFall,
  poseIdle,
  poseKick,
  posePoint,
  poseRun,
  poseTense,
  poseWalk,
  sampleAction,
  sampleKnownPoses,
  validatePose,
} from "./pose";
export { HEAD_RATIO, JOINT_LIMITS, PROPORTIONS } from "./proportions";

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

const OUTLINE = "#141018";

function taperedPath(a: Pt, b: Pt, w1: number, w2: number): string {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const x1 = a.x + nx * (w1 / 2);
  const y1 = a.y + ny * (w1 / 2);
  const x2 = a.x - nx * (w1 / 2);
  const y2 = a.y - ny * (w1 / 2);
  const x3 = b.x - nx * (w2 / 2);
  const y3 = b.y - ny * (w2 / 2);
  const x4 = b.x + nx * (w2 / 2);
  const y4 = b.y + ny * (w2 / 2);
  return `M${x1.toFixed(2)} ${y1.toFixed(2)} L${x2.toFixed(2)} ${y2.toFixed(2)} L${x3.toFixed(2)} ${y3.toFixed(2)} L${x4.toFixed(2)} ${y4.toFixed(2)} Z`;
}

const TaperedBone: React.FC<{
  a: Pt;
  b: Pt;
  w1: number;
  w2: number;
  fill: string;
  stroke?: string;
  caps?: boolean;
}> = ({ a, b, w1, w2, fill, stroke = OUTLINE, caps = true }) => (
  <g>
    <path d={taperedPath(a, b, w1, w2)} fill={fill} stroke={stroke} strokeWidth={3} strokeLinejoin="round" />
    {caps && <circle cx={a.x} cy={a.y} r={w1 / 2} fill={fill} stroke={stroke} strokeWidth={3} />}
    {caps && <circle cx={b.x} cy={b.y} r={w2 / 2} fill={fill} stroke={stroke} strokeWidth={3} />}
  </g>
);

const Boot: React.FC<{
  ankle: Pt;
  shinAngle: number;
  footAdj: number;
  side: "left" | "right";
  color: string;
}> = ({ ankle, shinAngle, footAdj, side, color }) => {
  const dir = side === "left" ? -1 : 1;
  const pitch = clamp(shinAngle * 0.16 + footAdj, -28, 28);
  const heel = P.heelLength;
  const toe = P.footLength - P.heelLength;
  const h = P.footHeight;
  // Drawn in a "toes toward +x" local frame, then flipped for the left foot.
  const d = [
    `M ${-heel * 0.35} -5`,
    `L ${-heel} 1`,
    `Q ${-heel - 5} ${h} ${-heel + 7} ${h}`,
    `L ${toe - 8} ${h}`,
    `Q ${toe + 8} ${h + 1} ${toe + 2} ${h * 0.5}`,
    `Q ${toe} 1 ${toe - 12} -3`,
    `L 8 -7`,
    "Z",
  ].join(" ");
  return (
    <g transform={`translate(${ankle.x} ${ankle.y}) rotate(${pitch}) scale(${dir} 1)`}>
      <path d={d} fill={color} stroke={OUTLINE} strokeWidth={3} strokeLinejoin="round" />
      <path
        d={`M ${-heel + 6} ${h - 1.5} L ${toe - 4} ${h - 1.5}`}
        stroke="#0B0B0C"
        strokeWidth={4}
        strokeLinecap="round"
      />
      {/* rounded toe cap, not a spike */}
      <ellipse cx={toe - 2} cy={h * 0.48} rx={8} ry={6.5} fill={color} stroke={OUTLINE} strokeWidth={2} />
    </g>
  );
};

const Hand: React.FC<{ wrist: Pt; angle: number; skin: string }> = ({ wrist, angle, skin }) => (
  <g transform={`translate(${wrist.x} ${wrist.y}) rotate(${angle})`}>
    <ellipse cx={0} cy={P.hand * 0.45} rx={8} ry={11} fill={skin} stroke={OUTLINE} strokeWidth={2.5} />
    <ellipse cx={7} cy={3} rx={3.4} ry={5.2} fill={skin} stroke={OUTLINE} strokeWidth={2} />
  </g>
);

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
  mouth?: number;
  smear?: number;
  /** When set, standing actions also require both feet on the ground. */
  action?: Action;
  /** Default true: fail the Remotion render if this frame's pose is illegal. */
  validate?: boolean;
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
  joints: rawJoints,
  flip = false,
  mouth = 0,
  smear = 0,
  action,
  validate = true,
}) => {
  const joints = validate
    ? assertPose(rawJoints, action ? `${action}` : "character", {
        action,
        standing: action ? isStandingAction(action) : false,
      })
    : clampJoints(rawJoints);
  const sk = buildSkeleton(joints);
  const scale = height / P.totalHeight;
  const skinDark = "#A56A36";
  const skinDeep = "#8B552C";
  const smearDx = smear * 28;

  const a = {
    lShin: joints.lThigh + joints.lKnee,
    rShin: joints.rThigh - joints.rKnee,
    lFore: joints.lArm + joints.lElbow,
    rFore: joints.rArm - joints.rElbow,
  };

  const eyeOpen = face === "shock" ? 7 : 5.6;
  const mouthPath =
    face === "grin"
      ? "M-9 8 Q0 18 9 8 Z"
      : face === "shock"
        ? undefined
        : face === "tense" || face === "angry"
          ? "M-7 10 Q0 6 7 10"
          : face === "smile"
            ? "M-8 8 Q0 15 8 8"
            : "M-6 9 Q0 12 6 9";

  return (
    <g
      transform={`translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale}) translate(0 ${-P.totalHeight})`}
      style={{ transformOrigin: "0px 0px" }}
    >
      <ellipse
        cx={sk.hip.x}
        cy={P.totalHeight - 2}
        rx={56 * joints.squashX}
        ry={12}
        fill="rgba(0,0,0,0.32)"
      />

      <g
        transform={`translate(${joints.lean} 0) translate(0 ${P.totalHeight}) scale(${joints.squashX} ${joints.squashY}) translate(0 ${-P.totalHeight})`}
      >
        {smear > 0.15 && (
          <g opacity={clamp(smear, 0, 0.55)} stroke={kit.shirt} strokeWidth={22} strokeLinecap="round" fill="none">
            <line x1={sk.hip.x - smearDx} y1={sk.hip.y - 20} x2={sk.hip.x} y2={sk.hip.y - 20} />
            <line x1={sk.lHand.x - smearDx * 1.4} y1={sk.lHand.y} x2={sk.lHand.x} y2={sk.lHand.y} />
            <line x1={sk.rAnkle.x - smearDx * 1.6} y1={sk.rAnkle.y} x2={sk.rAnkle.x} y2={sk.rAnkle.y} />
          </g>
        )}

        {/* legs (thighs under shorts, shins in socks, real boots) */}
        <TaperedBone a={sk.lHip} b={sk.lKnee} w1={P.thighW1} w2={P.thighW2} fill={skin} />
        <TaperedBone a={sk.rHip} b={sk.rKnee} w1={P.thighW1} w2={P.thighW2} fill={skin} />
        <TaperedBone a={sk.lKnee} b={sk.lAnkle} w1={P.shinW1} w2={P.shinW2} fill={kit.socks} />
        <TaperedBone a={sk.rKnee} b={sk.rAnkle} w1={P.shinW1} w2={P.shinW2} fill={kit.socks} />
        <circle cx={(sk.lKnee.x + sk.lAnkle.x) / 2} cy={(sk.lKnee.y + sk.lAnkle.y) / 2} r={5} fill={kit.sockBand} />
        <circle cx={(sk.rKnee.x + sk.rAnkle.x) / 2} cy={(sk.rKnee.y + sk.rAnkle.y) / 2} r={5} fill={kit.sockBand} />
        <Boot ankle={sk.lAnkle} shinAngle={a.lShin} footAdj={joints.lFoot} side="left" color={kit.boots} />
        <Boot ankle={sk.rAnkle} shinAngle={a.rShin} footAdj={joints.rFoot} side="right" color={kit.boots} />

        {/* shorts cover the hips and upper thighs */}
        <path
          d={`M${sk.lHip.x - 18} ${sk.hip.y - 18}
             Q${sk.hip.x} ${sk.hip.y - 28} ${sk.rHip.x + 18} ${sk.hip.y - 18}
             L${sk.rHip.x + 16} ${sk.hip.y + 28}
             Q${sk.hip.x} ${sk.hip.y + 36} ${sk.lHip.x - 16} ${sk.hip.y + 28} Z`}
          fill={kit.shorts}
          stroke={OUTLINE}
          strokeWidth={4}
          strokeLinejoin="round"
        />
        <rect x={sk.hip.x - 2} y={sk.hip.y - 4} width={4} height={28} fill="rgba(255,255,255,0.7)" />

        {/* torso */}
        <g transform={`rotate(${joints.torso} ${sk.hip.x} ${sk.hip.y})`}>
          {(() => {
            const top = sk.hip.y - (P.hipY - P.shoulderY) - 8;
            const h = sk.hip.y - top + 8;
            const half = 42;
            return (
              <>
                <rect x={sk.hip.x - half - 3} y={top - 2} width={half * 2 + 6} height={h + 4} rx={16} fill={OUTLINE} />
                <rect x={sk.hip.x - half} y={top} width={half * 2} height={h} rx={14} fill={kit.shirt} />
                <rect x={sk.hip.x - half} y={top} width={28} height={h} rx={14} fill={kit.shirtDark} opacity={0.45} />
                <rect x={sk.hip.x - half + 6} y={top + 10} width={6} height={h - 24} rx={2} fill={kit.trim} />
                <rect x={sk.hip.x + half - 12} y={top + 10} width={6} height={h - 24} rx={2} fill={kit.trim} />
                <path
                  d={`M${sk.hip.x - 20} ${top} L${sk.hip.x} ${top + 22} L${sk.hip.x + 20} ${top} L${sk.hip.x + 20} ${top + 12} L${sk.hip.x} ${top + 32} L${sk.hip.x - 20} ${top + 12} Z`}
                  fill={kit.trim}
                  stroke={OUTLINE}
                  strokeWidth={2}
                />
                <path d={`M${sk.hip.x - 9} ${top} L${sk.hip.x} ${top + 16} L${sk.hip.x + 9} ${top} Z`} fill={skinDeep} />
                <text
                  x={sk.hip.x}
                  y={sk.hip.y - 36}
                  textAnchor="middle"
                  fontFamily="Arial Black, Arial, sans-serif"
                  fontWeight={900}
                  fontSize={32}
                  fill={kit.number}
                  stroke={kit.shirtDark}
                  strokeWidth={2}
                  style={{ paintOrder: "stroke" }}
                  transform={flip ? `scale(-1 1) translate(${-2 * sk.hip.x} 0)` : undefined}
                >
                  {number}
                </text>
              </>
            );
          })()}
        </g>

        {/* arms in front of the torso */}
        <TaperedBone a={sk.lShoulder} b={sk.lElbow} w1={P.upperArmW1} w2={P.upperArmW2} fill={skin} />
        <TaperedBone a={sk.lElbow} b={sk.lHand} w1={P.forearmW1} w2={P.forearmW2} fill={skin} />
        <Hand wrist={sk.lHand} angle={a.lFore} skin={skin} />
        <TaperedBone a={sk.rShoulder} b={sk.rElbow} w1={P.upperArmW1} w2={P.upperArmW2} fill={skin} />
        <TaperedBone a={sk.rElbow} b={sk.rHand} w1={P.forearmW1} w2={P.forearmW2} fill={skin} />
        <Hand wrist={sk.rHand} angle={a.rFore} skin={skin} />

        {/* short sleeves follow the upper arm */}
        <TaperedBone
          a={sk.lShoulder}
          b={{
            x: sk.lShoulder.x + (sk.lElbow.x - sk.lShoulder.x) * 0.32,
            y: sk.lShoulder.y + (sk.lElbow.y - sk.lShoulder.y) * 0.32,
          }}
          w1={28}
          w2={24}
          fill={kit.shirt}
          caps={false}
        />
        <TaperedBone
          a={sk.rShoulder}
          b={{
            x: sk.rShoulder.x + (sk.rElbow.x - sk.rShoulder.x) * 0.32,
            y: sk.rShoulder.y + (sk.rElbow.y - sk.rShoulder.y) * 0.32,
          }}
          w1={28}
          w2={24}
          fill={kit.shirt}
          caps={false}
        />

        {/* neck + head (head is exactly 1/7 of totalHeight) */}
        <g transform={`rotate(${joints.head} ${sk.head.x} ${sk.head.y})`}>
          <rect
            x={sk.head.x - 8}
            y={sk.head.y + P.headRy - 4}
            width={16}
            height={P.neck + 2}
            rx={5}
            fill={skinDark}
            stroke={OUTLINE}
            strokeWidth={2}
          />
          <ellipse cx={sk.head.x} cy={sk.head.y} rx={P.headRx + 3} ry={P.headRy + 3} fill={OUTLINE} />
          <ellipse cx={sk.head.x} cy={sk.head.y} rx={P.headRx} ry={P.headRy} fill={skin} />
          <ellipse cx={sk.head.x - 8} cy={sk.head.y + 3} rx={12} ry={14} fill={skinDark} opacity={0.28} />
          <ellipse cx={sk.head.x - P.headRx} cy={sk.head.y + 2} rx={5} ry={7} fill={skinDark} stroke={OUTLINE} strokeWidth={2} />
          <ellipse cx={sk.head.x + P.headRx} cy={sk.head.y + 2} rx={5} ry={7} fill={skinDark} stroke={OUTLINE} strokeWidth={2} />
          <HairDo kind={hair} color={hairColor} cx={sk.head.x} cy={sk.head.y} />
          <path
            d={
              face === "angry" || face === "tense"
                ? `M${sk.head.x - 14} ${sk.head.y - 7} L${sk.head.x - 5} ${sk.head.y - 12}`
                : `M${sk.head.x - 14} ${sk.head.y - 8} L${sk.head.x - 5} ${sk.head.y - 6}`
            }
            stroke={hairColor}
            strokeWidth={3.2}
            strokeLinecap="round"
            fill="none"
          />
          <path
            d={
              face === "angry" || face === "tense"
                ? `M${sk.head.x + 5} ${sk.head.y - 12} L${sk.head.x + 14} ${sk.head.y - 7}`
                : `M${sk.head.x + 5} ${sk.head.y - 6} L${sk.head.x + 14} ${sk.head.y - 8}`
            }
            stroke={hairColor}
            strokeWidth={3.2}
            strokeLinecap="round"
            fill="none"
          />
          <ellipse cx={sk.head.x - 8} cy={sk.head.y} rx={eyeOpen} ry={eyeOpen + 0.8} fill="#141018" />
          <ellipse cx={sk.head.x + 8} cy={sk.head.y} rx={eyeOpen} ry={eyeOpen + 0.8} fill="#141018" />
          <circle cx={sk.head.x - 6} cy={sk.head.y - 2.5} r={1.9} fill="#fff" />
          <circle cx={sk.head.x + 10} cy={sk.head.y - 2.5} r={1.9} fill="#fff" />
          <g transform={`translate(${sk.head.x} ${sk.head.y + 6})`}>
            {face === "shock" || mouth > 0.45 ? (
              <ellipse cx={0} cy={10} rx={5 + mouth * 2.5} ry={6 + mouth * 5} fill="#5A2A1A" />
            ) : (
              <path d={mouthPath} stroke="#5A2A1A" strokeWidth={2.8} strokeLinecap="round" fill={face === "grin" ? "#fff" : "none"} />
            )}
          </g>
        </g>
      </g>
    </g>
  );
};

const HairDo: React.FC<{ kind: Hair; color: string; cx: number; cy: number }> = ({ kind, color, cx, cy }) => {
  if (kind === "buzz") {
    return (
      <path
        d={`M${cx - 24} ${cy - 2} Q${cx - 22} ${cy - 28} ${cx} ${cy - 30} Q${cx + 22} ${cy - 28} ${cx + 24} ${cy - 2} Q${cx + 12} ${cy - 14} ${cx} ${cy - 14} Q${cx - 12} ${cy - 14} ${cx - 24} ${cy - 2} Z`}
        fill={color}
      />
    );
  }
  if (kind === "short") {
    return (
      <path
        d={`M${cx - 25} ${cy - 1} Q${cx - 24} ${cy - 32} ${cx} ${cy - 34} Q${cx + 24} ${cy - 32} ${cx + 25} ${cy - 1} Q${cx + 14} ${cy - 18} ${cx} ${cy - 16} Q${cx - 14} ${cy - 18} ${cx - 25} ${cy - 1} Z`}
        fill={color}
      />
    );
  }
  const bumps: [number, number, number][] = [
    [-20, -12, 9],
    [-12, -24, 10],
    [-1, -28, 11],
    [11, -25, 10],
    [20, -14, 9],
    [-22, -3, 7],
    [22, -4, 7],
    [3, -22, 9],
  ];
  return (
    <g fill={color}>
      {bumps.map(([dx, dy, r], i) => (
        <circle key={i} cx={cx + dx} cy={cy + dy} r={r} />
      ))}
      <path
        d={`M${cx - 23} ${cy - 1} Q${cx - 18} ${cy - 22} ${cx} ${cy - 20} Q${cx + 18} ${cy - 22} ${cx + 23} ${cy - 1} Q${cx + 8} ${cy - 12} ${cx} ${cy - 11} Q${cx - 8} ${cy - 12} ${cx - 23} ${cy - 1} Z`}
      />
    </g>
  );
};

export const Coach: React.FC<{
  x: number;
  y: number;
  height?: number;
  joints?: Joints;
  flip?: boolean;
  face?: Face;
}> = ({ x, y, height = 580, joints = poseIdle(0), flip, face = "tense" }) => (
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
    action="point"
  />
);
