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
  centerOfMass,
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
  spineTilt,
  supportBounds,
  validatePose,
} from "./pose";
export { BALANCED_STANCES, HEAD_RATIO, JOINT_LIMITS, POSTURE_LIMITS, PROPORTIONS } from "./proportions";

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

/** Hard off: joint balls / mannequin markers must never be drawn. */
export const DRAW_JOINT_MARKERS = false;

function lerpPt(a: Pt, b: Pt, t: number): Pt {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/**
 * Continuous tapered capsule through a chain of joints.
 * End caps are path arcs — never independent circles at the joints.
 */
export function bentLimbPath(points: Pt[], widths: number[]): string {
  if (points.length < 2 || widths.length !== points.length) return "";
  const at = <T,>(arr: T[], i: number, label: string): T => {
    const v = arr[i];
    if (v === undefined) throw new Error(`bentLimbPath missing ${label}[${i}]`);
    return v;
  };
  const n = points.length;
  const segs: { nx: number; ny: number }[] = [];
  for (let i = 0; i < n - 1; i++) {
    const a = at(points, i, "points");
    const b = at(points, i + 1, "points");
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    segs.push({ nx: -dy / len, ny: dx / len });
  }
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i < n; i++) {
    let nx: number;
    let ny: number;
    if (i === 0) {
      const s = at(segs, 0, "segs");
      nx = s.nx;
      ny = s.ny;
    } else if (i === n - 1) {
      const s = at(segs, n - 2, "segs");
      nx = s.nx;
      ny = s.ny;
    } else {
      const prev = at(segs, i - 1, "segs");
      const next = at(segs, i, "segs");
      nx = prev.nx + next.nx;
      ny = prev.ny + next.ny;
      const len = Math.hypot(nx, ny) || 1;
      nx /= len;
      ny /= len;
    }
    const w = at(widths, i, "widths") / 2;
    const pt = at(points, i, "points");
    left.push({ x: pt.x + nx * w, y: pt.y + ny * w });
    right.push({ x: pt.x - nx * w, y: pt.y - ny * w });
  }
  const fmt = (p: Pt) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
  let d = `M${fmt(at(left, 0, "left"))}`;
  for (let i = 1; i < n; i++) d += ` L${fmt(at(left, i, "left"))}`;
  const rEnd = at(widths, n - 1, "widths") / 2;
  d += ` A${rEnd.toFixed(2)} ${rEnd.toFixed(2)} 0 0 1 ${fmt(at(right, n - 1, "right"))}`;
  for (let i = n - 2; i >= 0; i--) d += ` L${fmt(at(right, i, "right"))}`;
  const rStart = at(widths, 0, "widths") / 2;
  d += ` A${rStart.toFixed(2)} ${rStart.toFixed(2)} 0 0 1 ${fmt(at(left, 0, "left"))} Z`;
  return d;
}

const BentLimb: React.FC<{
  points: Pt[];
  widths: number[];
  fill: string;
  stroke?: string;
}> = ({ points, widths, fill, stroke = OUTLINE }) => (
  <path d={bentLimbPath(points, widths)} fill={fill} stroke={stroke} strokeWidth={3} strokeLinejoin="round" />
);

const Boot: React.FC<{
  ankle: Pt;
  shinAngle: number;
  footAdj: number;
  side: "left" | "right";
  facing: number;
  color: string;
}> = ({ ankle, shinAngle, footAdj, side, facing, color }) => {
  // In a 3/4 view both boots point in the facing direction; in front view they point out/forward modestly.
  const dir = Math.abs(facing) > 0.4 ? (facing >= 0 ? 1 : -1) : side === "left" ? -1 : 1;
  const pitch = clamp(shinAngle * 0.12 + footAdj, -28, 28);
  const heel = P.heelLength;
  const toe = P.footLength - P.heelLength;
  const h = P.footHeight;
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
      <ellipse cx={toe - 2} cy={h * 0.48} rx={8} ry={6.5} fill={color} stroke={OUTLINE} strokeWidth={2} />
    </g>
  );
};

const Hand: React.FC<{ wrist: Pt; angle: number; skin: string; fist?: boolean }> = ({ wrist, angle, skin, fist }) =>
  fist ? (
    <g transform={`translate(${wrist.x} ${wrist.y}) rotate(${angle})`}>
      <ellipse cx={0} cy={6} rx={9} ry={10} fill={skin} stroke={OUTLINE} strokeWidth={2.5} />
      <ellipse cx={-5} cy={2} rx={3.2} ry={4.5} fill={skin} stroke={OUTLINE} strokeWidth={1.8} />
    </g>
  ) : (
    <g transform={`translate(${wrist.x} ${wrist.y}) rotate(${angle})`}>
      <ellipse cx={0} cy={P.hand * 0.45} rx={8} ry={11} fill={skin} stroke={OUTLINE} strokeWidth={2.5} />
      <ellipse cx={7} cy={3} rx={3.4} ry={5.2} fill={skin} stroke={OUTLINE} strokeWidth={2} />
    </g>
  );

const SockBand: React.FC<{ a: Pt; b: Pt; color: string }> = ({ a, b, color }) => {
  const mid = lerpPt(a, b, 0.48);
  const ang = (Math.atan2(b.x - a.x, b.y - a.y) * 180) / Math.PI;
  return (
    <g transform={`translate(${mid.x} ${mid.y}) rotate(${ang})`}>
      <rect x={-11} y={-4} width={22} height={8} rx={3} fill={color} />
    </g>
  );
};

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
  /** When set, standing actions also require both feet on the ground and posture gates apply. */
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
  const threeQ = Math.abs(joints.facing) > 0.4;
  const farDark = threeQ ? skinDark : skin;
  const fistUp = Math.abs(joints.lArm) > 140 && Math.abs(joints.rArm) > 140;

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

  const leftLeg = (
    <g>
      <BentLimb
        points={[sk.lHip, sk.lKnee, sk.lAnkle]}
        widths={[P.thighW1, P.thighW2, P.shinW2]}
        fill={sk.farSide === "left" ? farDark : skin}
      />
      {/* sock covers the lower shin; shorts will cover the hip later */}
      <BentLimb points={[lerpPt(sk.lKnee, sk.lAnkle, 0.12), sk.lAnkle]} widths={[P.shinW1 + 2, P.shinW2 + 1]} fill={kit.socks} />
      <SockBand a={sk.lKnee} b={sk.lAnkle} color={kit.sockBand} />
      <Boot ankle={sk.lAnkle} shinAngle={sk.lShinAng} footAdj={joints.lFoot} side="left" facing={joints.facing} color={kit.boots} />
    </g>
  );
  const rightLeg = (
    <g>
      <BentLimb
        points={[sk.rHip, sk.rKnee, sk.rAnkle]}
        widths={[P.thighW1, P.thighW2, P.shinW2]}
        fill={sk.farSide === "right" ? farDark : skin}
      />
      <BentLimb points={[lerpPt(sk.rKnee, sk.rAnkle, 0.12), sk.rAnkle]} widths={[P.shinW1 + 2, P.shinW2 + 1]} fill={kit.socks} />
      <SockBand a={sk.rKnee} b={sk.rAnkle} color={kit.sockBand} />
      <Boot ankle={sk.rAnkle} shinAngle={sk.rShinAng} footAdj={joints.rFoot} side="right" facing={joints.facing} color={kit.boots} />
    </g>
  );

  const leftArm = (
    <g>
      <BentLimb
        points={[sk.lShoulder, sk.lElbow, sk.lHand]}
        widths={[P.upperArmW1, P.upperArmW2, P.forearmW2]}
        fill={sk.farSide === "left" ? farDark : skin}
      />
      <Hand wrist={sk.lHand} angle={sk.lForeAng} skin={sk.farSide === "left" ? farDark : skin} fist={fistUp} />
      <BentLimb
        points={[sk.lShoulder, lerpPt(sk.lShoulder, sk.lElbow, 0.42)]}
        widths={[32, 26]}
        fill={kit.shirt}
      />
    </g>
  );
  const rightArm = (
    <g>
      <BentLimb
        points={[sk.rShoulder, sk.rElbow, sk.rHand]}
        widths={[P.upperArmW1, P.upperArmW2, P.forearmW2]}
        fill={sk.farSide === "right" ? farDark : skin}
      />
      <Hand wrist={sk.rHand} angle={sk.rForeAng} skin={sk.farSide === "right" ? farDark : skin} fist={fistUp} />
      <BentLimb
        points={[sk.rShoulder, lerpPt(sk.rShoulder, sk.rElbow, 0.42)]}
        widths={[32, 26]}
        fill={kit.shirt}
      />
    </g>
  );

  const shirtHalf = 42;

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

      <g transform={`translate(0 ${P.totalHeight}) scale(${joints.squashX} ${joints.squashY}) translate(0 ${-P.totalHeight})`}>
        {smear > 0.15 && (
          <g opacity={clamp(smear, 0, 0.55)} stroke={kit.shirt} strokeWidth={22} strokeLinecap="round" fill="none">
            <line x1={sk.hip.x - smearDx} y1={sk.hip.y - 20} x2={sk.hip.x} y2={sk.hip.y - 20} />
            <line x1={sk.lHand.x - smearDx * 1.4} y1={sk.lHand.y} x2={sk.lHand.x} y2={sk.lHand.y} />
            <line x1={sk.rAnkle.x - smearDx * 1.6} y1={sk.rAnkle.y} x2={sk.rAnkle.x} y2={sk.rAnkle.y} />
          </g>
        )}

        {threeQ ? (
          <>
            {sk.farSide === "right" ? rightArm : leftArm}
            {sk.farSide === "right" ? rightLeg : leftLeg}
            {sk.farSide === "right" ? leftLeg : rightLeg}
          </>
        ) : (
          <>
            {leftLeg}
            {rightLeg}
          </>
        )}

        {/* shorts cover hips and the top of each thigh so the hip joint never shows */}
        <path
          d={`M${sk.lHip.x - 22} ${sk.hip.y - 16}
             Q${sk.hip.x} ${sk.hip.y - 26} ${sk.rHip.x + 22} ${sk.hip.y - 16}
             L${sk.rHip.x + 20} ${sk.hip.y + 34}
             Q${sk.hip.x} ${sk.hip.y + 42} ${sk.lHip.x - 20} ${sk.hip.y + 34} Z`}
          fill={kit.shorts}
          stroke={OUTLINE}
          strokeWidth={4}
          strokeLinejoin="round"
        />
        <BentLimb points={[sk.lHip, lerpPt(sk.lHip, sk.lKnee, 0.48)]} widths={[40, 32]} fill={kit.shorts} />
        <BentLimb points={[sk.rHip, lerpPt(sk.rHip, sk.rKnee, 0.48)]} widths={[40, 32]} fill={kit.shorts} />
        <rect x={sk.hip.x - 2} y={sk.hip.y - 4} width={4} height={28} fill="rgba(255,255,255,0.7)" />

        {/* Torso is a trapezoid from neck to hip. Forward pitch skews it in X; it is not rotated in the screen plane. */}
        <g>
          {(() => {
            const topY = sk.neck.y - 2;
            const botY = sk.hip.y + 10;
            const halfTop = threeQ ? 22 : shirtHalf;
            const halfBot = threeQ ? 26 : shirtHalf + 2;
            const cxTop = sk.neck.x;
            const cxBot = sk.hip.x;
            const shirtPath = `M${cxTop - halfTop} ${topY} L${cxTop + halfTop} ${topY} L${cxBot + halfBot} ${botY} L${cxBot - halfBot} ${botY} Z`;
            const midX = (cxTop + cxBot) / 2;
            const midY = (topY + botY) / 2;
            return (
              <>
                <path d={shirtPath} fill={OUTLINE} stroke={OUTLINE} strokeWidth={6} strokeLinejoin="round" />
                <path d={shirtPath} fill={kit.shirt} />
                <path
                  d={`M${cxTop - halfTop} ${topY} L${cxTop - halfTop + (threeQ ? 16 : 24)} ${topY} L${cxBot - halfBot + (threeQ ? 16 : 24)} ${botY} L${cxBot - halfBot} ${botY} Z`}
                  fill={kit.shirtDark}
                  opacity={0.45}
                />
                <path
                  d={`M${cxTop - halfTop + 6} ${topY + 12} L${cxTop - halfTop + 12} ${topY + 12} L${cxBot - halfBot + 12} ${botY - 12} L${cxBot - halfBot + 6} ${botY - 12} Z`}
                  fill={kit.trim}
                />
                {!threeQ && (
                  <path
                    d={`M${cxTop + halfTop - 12} ${topY + 12} L${cxTop + halfTop - 6} ${topY + 12} L${cxBot + halfBot - 6} ${botY - 12} L${cxBot + halfBot - 12} ${botY - 12} Z`}
                    fill={kit.trim}
                  />
                )}
                <path
                  d={`M${cxTop - 16} ${topY} L${cxTop} ${topY + 18} L${cxTop + 16} ${topY} L${cxTop + 16} ${topY + 10} L${cxTop} ${topY + 28} L${cxTop - 16} ${topY + 10} Z`}
                  fill={kit.trim}
                  stroke={OUTLINE}
                  strokeWidth={2}
                />
                <path d={`M${cxTop - 7} ${topY} L${cxTop} ${topY + 12} L${cxTop + 7} ${topY} Z`} fill={skinDeep} />
                <text
                  x={midX}
                  y={midY + 10}
                  textAnchor="middle"
                  fontFamily="Arial Black, Arial, sans-serif"
                  fontWeight={900}
                  fontSize={threeQ ? 24 : 32}
                  fill={kit.number}
                  stroke={kit.shirtDark}
                  strokeWidth={2}
                  style={{ paintOrder: "stroke" }}
                  transform={flip ? `scale(-1 1) translate(${-2 * midX} 0)` : undefined}
                >
                  {number}
                </text>
              </>
            );
          })()}
        </g>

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
          {threeQ ? (
            <ellipse
              cx={sk.head.x + (joints.facing >= 0 ? -P.headRx + 2 : P.headRx - 2)}
              cy={sk.head.y + 2}
              rx={5}
              ry={7}
              fill={skinDark}
              stroke={OUTLINE}
              strokeWidth={2}
            />
          ) : (
            <>
              <ellipse cx={sk.head.x - P.headRx} cy={sk.head.y + 2} rx={5} ry={7} fill={skinDark} stroke={OUTLINE} strokeWidth={2} />
              <ellipse cx={sk.head.x + P.headRx} cy={sk.head.y + 2} rx={5} ry={7} fill={skinDark} stroke={OUTLINE} strokeWidth={2} />
            </>
          )}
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
          {threeQ ? (
            <>
              <ellipse cx={sk.head.x + joints.facing * 4} cy={sk.head.y} rx={eyeOpen} ry={eyeOpen + 0.8} fill="#141018" />
              <ellipse cx={sk.head.x + joints.facing * 14} cy={sk.head.y} rx={eyeOpen * 0.7} ry={eyeOpen} fill="#141018" />
              <circle cx={sk.head.x + joints.facing * 6} cy={sk.head.y - 2.5} r={1.9} fill="#fff" />
            </>
          ) : (
            <>
              <ellipse cx={sk.head.x - 8} cy={sk.head.y} rx={eyeOpen} ry={eyeOpen + 0.8} fill="#141018" />
              <ellipse cx={sk.head.x + 8} cy={sk.head.y} rx={eyeOpen} ry={eyeOpen + 0.8} fill="#141018" />
              <circle cx={sk.head.x - 6} cy={sk.head.y - 2.5} r={1.9} fill="#fff" />
              <circle cx={sk.head.x + 10} cy={sk.head.y - 2.5} r={1.9} fill="#fff" />
            </>
          )}
          <g transform={`translate(${sk.head.x} ${sk.head.y + 6})`}>
            {face === "shock" || mouth > 0.45 ? (
              <ellipse cx={0} cy={10} rx={5 + mouth * 2.5} ry={6 + mouth * 5} fill="#5A2A1A" />
            ) : (
              <path d={mouthPath} stroke="#5A2A1A" strokeWidth={2.8} strokeLinecap="round" fill={face === "grin" ? "#fff" : "none"} />
            )}
          </g>
        </g>

        {threeQ ? sk.farSide === "right" ? leftArm : rightArm : (
          <>
            {leftArm}
            {rightArm}
          </>
        )}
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
