import { clamp, lerp, offset } from "./math";
import {
  BALANCED_STANCES,
  HEAD_RATIO,
  HEAD_RATIO_MAX,
  HEAD_RATIO_MIN,
  JOINT_LIMITS as L,
  POSTURE_LIMITS,
  PROPORTIONS as P,
} from "./proportions";

export type Action = "idle" | "run" | "kick" | "celebrate" | "fall" | "point" | "walk";

export const ACTIONS: readonly Action[] = ["idle", "run", "walk", "kick", "celebrate", "fall", "point"];

/** Extra labels a briefing may use; all resolve to one of ACTIONS. */
export const ACTION_ALIASES: Record<string, Action> = {
  jog: "run",
  sprint: "run",
  shot: "kick",
  bate: "kick",
  shoot: "kick",
  celeb: "celebrate",
  cheer: "celebrate",
  celebration: "celebrate",
  dive: "fall",
  stumble: "fall",
  ready: "idle",
  tense: "idle",
};

export function mapAction(raw: string): Action {
  const k = raw.toLowerCase().trim();
  if ((ACTIONS as readonly string[]).includes(k)) return k as Action;
  if (k in ACTION_ALIASES) return ACTION_ALIASES[k]!;
  if (k.includes("run") || k.includes("jog") || k.includes("sprint")) return "run";
  if (k.includes("walk")) return "walk";
  if (k.includes("kick") || k.includes("shot") || k.includes("bate")) return "kick";
  if (k.includes("celeb") || k.includes("cheer")) return "celebrate";
  if (k.includes("fall") || k.includes("dive") || k.includes("stumble")) return "fall";
  if (k.includes("point")) return "point";
  return "idle";
}

/**
 * Joints use this convention:
 *  - 0° is straight down (SVG y grows downward)
 *  - In a FRONT view (facing ≈ 0), positive swing is toward the character's right
 *  - In a 3/4 view (|facing| > 0), lThigh/rThigh are SAGITTAL: positive = forward
 *    in the facing direction; knees still fold posteriorly (shin = swing - flex)
 *  - lKnee / rKnee and lElbow / rElbow are FLEXION amounts, always >= 0
 *  - torso is screen-plane roll (side lean); pitch is forward lean
 *  - facing: -1 = 3/4 left, 0 = front, +1 = 3/4 right
 */
export type Joints = {
  torso: number;
  head: number;
  lArm: number;
  lElbow: number;
  rArm: number;
  rElbow: number;
  lThigh: number;
  lKnee: number;
  rThigh: number;
  rKnee: number;
  lFoot: number;
  rFoot: number;
  bounce: number;
  squashX: number;
  squashY: number;
  lean: number;
  facing: number;
  pitch: number;
};

const clampRange = (v: number, min: number, max: number) => clamp(v, min, max);

/** Enforce limits in the rig itself. Every pose passes through here before drawing. */
export function clampJoints(j: Joints): Joints {
  return {
    torso: clampRange(j.torso, L.torso.min, L.torso.max),
    head: clampRange(j.head, L.head.min, L.head.max),
    lArm: clampRange(j.lArm, L.arm.min, L.arm.max),
    rArm: clampRange(j.rArm, L.arm.min, L.arm.max),
    lElbow: clampRange(j.lElbow, L.elbow.min, L.elbow.max),
    rElbow: clampRange(j.rElbow, L.elbow.min, L.elbow.max),
    lThigh: clampRange(j.lThigh, L.thigh.min, L.thigh.max),
    rThigh: clampRange(j.rThigh, L.thigh.min, L.thigh.max),
    lKnee: clampRange(j.lKnee, L.knee.min, L.knee.max),
    rKnee: clampRange(j.rKnee, L.knee.min, L.knee.max),
    lFoot: clampRange(j.lFoot, L.foot.min, L.foot.max),
    rFoot: clampRange(j.rFoot, L.foot.min, L.foot.max),
    bounce: clampRange(j.bounce, L.bounce.min, L.bounce.max),
    squashX: clampRange(j.squashX, L.squash.min, L.squash.max),
    squashY: clampRange(j.squashY, L.squash.min, L.squash.max),
    lean: clampRange(j.lean, L.lean.min, L.lean.max),
    facing: clampRange(j.facing ?? 0, L.facing.min, L.facing.max),
    pitch: clampRange(j.pitch ?? 0, L.pitch.min, L.pitch.max),
  };
}

/** Screen-plane spine roll only. Forward pitch must not be added here — that is what made runners look sideways-tilted. */
export function spineTilt(j: Joints): number {
  return clampJoints(j).torso;
}

/** World-space shin/forearm angles in a FRONT view. */
export function limbWorldAngles(j: Joints) {
  const c = clampJoints(j);
  return {
    ...c,
    lShin: c.lThigh + c.lKnee,
    rShin: c.rThigh - c.rKnee,
    lFore: c.lArm + c.lElbow,
    rFore: c.rArm - c.rElbow,
  };
}

export type Pt = { x: number; y: number };

export type Skeleton = {
  joints: Joints;
  hip: Pt;
  neck: Pt;
  head: Pt;
  lShoulder: Pt;
  rShoulder: Pt;
  lElbow: Pt;
  rElbow: Pt;
  lHand: Pt;
  rHand: Pt;
  lHip: Pt;
  rHip: Pt;
  lKnee: Pt;
  rKnee: Pt;
  lAnkle: Pt;
  rAnkle: Pt;
  lShinAng: number;
  rShinAng: number;
  lThighAng: number;
  rThighAng: number;
  lForeAng: number;
  rForeAng: number;
  lengths: {
    lThigh: number;
    rThigh: number;
    lShin: number;
    rShin: number;
    lUpper: number;
    rUpper: number;
    lFore: number;
    rFore: number;
  };
  groundY: number;
  farSide: "left" | "right" | "none";
};

const dist = (a: Pt, b: Pt) => Math.hypot(b.x - a.x, b.y - a.y);
const toPt = (xy: [number, number]): Pt => ({ x: xy[0], y: xy[1] });

/** 0 = down, + = right, matching offset(). */
export function screenAngle(from: Pt, to: Pt): number {
  return (Math.atan2(to.x - from.x, to.y - from.y) * 180) / Math.PI;
}

function projectSagittal(
  origin: Pt,
  swing: number,
  flex: number,
  facingSign: number,
  upperLen: number,
  lowerLen: number,
) {
  const f = facingSign >= 0 ? 1 : -1;
  const midAng = swing;
  const endAng = swing - flex; // fold posteriorly, never hyperextend
  const mid: Pt = {
    x: origin.x + f * Math.sin((midAng * Math.PI) / 180) * upperLen,
    y: origin.y + Math.cos((midAng * Math.PI) / 180) * upperLen,
  };
  const end: Pt = {
    x: mid.x + f * Math.sin((endAng * Math.PI) / 180) * lowerLen,
    y: mid.y + Math.cos((endAng * Math.PI) / 180) * lowerLen,
  };
  return { mid, end, midAng: f * midAng, endAng: f * endAng };
}

export function buildSkeleton(raw: Joints): Skeleton {
  const a = limbWorldAngles(raw);
  const roll = a.torso;
  const hip: Pt = { x: a.lean, y: P.hipY + a.bounce };
  const torsoLen = P.hipY - P.shoulderY + 8;
  const pitchR = (a.pitch * Math.PI) / 180;
  // Forward lean is a sagittal offset: head ahead of hips, shoulders stay level.
  let neck: Pt = {
    x: hip.x + a.facing * Math.sin(pitchR) * torsoLen,
    y: hip.y - torsoLen + (1 - Math.cos(pitchR)) * torsoLen * 0.35,
  };
  if (Math.abs(roll) > 0.01) {
    const dx = neck.x - hip.x;
    const dy = neck.y - hip.y;
    const rad = (roll * Math.PI) / 180;
    neck = {
      x: hip.x + dx * Math.cos(rad) - dy * Math.sin(rad),
      y: hip.y + dx * Math.sin(rad) + dy * Math.cos(rad),
    };
  }
  const head: Pt = {
    x: neck.x + a.facing * 8,
    y: neck.y - P.neck - P.headRy * 0.15,
  };

  const shHalf = Math.abs(a.facing) > 0.4 ? 12 : P.shoulderWidth / 2;
  // Shoulders stay level unless there is real screen-plane roll.
  const shNx = Math.cos((roll * Math.PI) / 180);
  const shNy = Math.sin((roll * Math.PI) / 180);
  const lShoulder: Pt = { x: neck.x - shHalf * shNx, y: neck.y + 6 - shHalf * shNy };
  const rShoulder: Pt = { x: neck.x + shHalf * shNx, y: neck.y + 6 + shHalf * shNy };

  let lElbow: Pt;
  let rElbow: Pt;
  let lHand: Pt;
  let rHand: Pt;
  let lForeAng: number;
  let rForeAng: number;
  let lHip: Pt;
  let rHip: Pt;
  let lKnee: Pt;
  let rKnee: Pt;
  let lAnkle: Pt;
  let rAnkle: Pt;
  let lThighAng: number;
  let rThighAng: number;
  let lShinAng: number;
  let rShinAng: number;
  let farSide: "left" | "right" | "none" = "none";

  if (Math.abs(a.facing) > 0.4) {
    const f = a.facing >= 0 ? 1 : -1;
    farSide = f > 0 ? "left" : "right";
    // Hips almost stacked in x — a stride, not a wide frontal stance.
    lHip = { x: hip.x - 6, y: hip.y + 4 };
    rHip = { x: hip.x + 6, y: hip.y + 4 };
    const Lleg = projectSagittal(lHip, a.lThigh, a.lKnee, f, P.thigh, P.shin);
    const Rleg = projectSagittal(rHip, a.rThigh, a.rKnee, f, P.thigh, P.shin);
    lKnee = Lleg.mid;
    lAnkle = Lleg.end;
    lThighAng = Lleg.midAng;
    lShinAng = Lleg.endAng;
    rKnee = Rleg.mid;
    rAnkle = Rleg.end;
    rThighAng = Rleg.midAng;
    rShinAng = Rleg.endAng;
    const Larm = projectSagittal(lShoulder, a.lArm, a.lElbow, f, P.upperArm, P.forearm);
    const Rarm = projectSagittal(rShoulder, a.rArm, a.rElbow, f, P.upperArm, P.forearm);
    lElbow = Larm.mid;
    lHand = Larm.end;
    lForeAng = Larm.endAng;
    rElbow = Rarm.mid;
    rHand = Rarm.end;
    rForeAng = Rarm.endAng;
  } else {
    lElbow = toPt(offset(lShoulder.x, lShoulder.y, P.upperArm, a.lArm));
    lHand = toPt(offset(lElbow.x, lElbow.y, P.forearm, a.lFore));
    rElbow = toPt(offset(rShoulder.x, rShoulder.y, P.upperArm, a.rArm));
    rHand = toPt(offset(rElbow.x, rElbow.y, P.forearm, a.rFore));
    lForeAng = a.lFore;
    rForeAng = a.rFore;
    lHip = { x: hip.x - P.hipWidth / 2, y: hip.y + 4 };
    rHip = { x: hip.x + P.hipWidth / 2, y: hip.y + 4 };
    lKnee = toPt(offset(lHip.x, lHip.y, P.thigh, a.lThigh));
    rKnee = toPt(offset(rHip.x, rHip.y, P.thigh, a.rThigh));
    lAnkle = toPt(offset(lKnee.x, lKnee.y, P.shin, a.lShin));
    rAnkle = toPt(offset(rKnee.x, rKnee.y, P.shin, a.rShin));
    lThighAng = a.lThigh;
    rThighAng = a.rThigh;
    lShinAng = a.lShin;
    rShinAng = a.rShin;
  }

  return {
    joints: clampJoints(raw),
    hip,
    neck,
    head,
    lShoulder,
    rShoulder,
    lElbow,
    rElbow,
    lHand,
    rHand,
    lHip,
    rHip,
    lKnee,
    rKnee,
    lAnkle,
    rAnkle,
    lShinAng,
    rShinAng,
    lThighAng,
    rThighAng,
    lForeAng,
    rForeAng,
    lengths: {
      lThigh: dist(lHip, lKnee),
      rThigh: dist(rHip, rKnee),
      lShin: dist(lKnee, lAnkle),
      rShin: dist(rKnee, rAnkle),
      lUpper: dist(lShoulder, lElbow),
      rUpper: dist(rShoulder, rElbow),
      lFore: dist(lElbow, lHand),
      rFore: dist(rElbow, rHand),
    },
    groundY: P.totalHeight,
    farSide,
  };
}

export type PoseViolation = { code: string; message: string };

/** (b-a) × (c-b) in SVG y-down space. */
export function jointCross(a: Pt, pivot: Pt, c: Pt): number {
  return (pivot.x - a.x) * (c.y - pivot.y) - (pivot.y - a.y) * (c.x - pivot.x);
}

/**
 * Geometric fold check on a built skeleton.
 * Front view: left knee/elbow fold toward +x, right toward -x.
 * 3/4 view: knee flexion must stay posterior (already encoded as swing - flex).
 */
export function validateSkeletonGeometry(sk: Skeleton, ctx = ""): PoseViolation[] {
  const out: PoseViolation[] = [];
  const flag = (code: string, message: string) => out.push({ code, message: message + ctx });
  const facing = sk.joints.facing;
  if (Math.abs(facing) <= 0.4) {
    const lKneeX = jointCross(sk.lHip, sk.lKnee, sk.lAnkle);
    const rKneeX = jointCross(sk.rHip, sk.rKnee, sk.rAnkle);
    if (lKneeX > 20) {
      flag("knee-direction", `Left knee bends backward (cross=${lKneeX.toFixed(1)}); knees may only fold forward`);
    }
    if (rKneeX < -20) {
      flag("knee-direction", `Right knee bends backward (cross=${rKneeX.toFixed(1)}); knees may only fold forward`);
    }
  } else {
    if (sk.joints.lKnee < L.knee.min || sk.joints.rKnee < L.knee.min) {
      flag("knee-direction", `A knee is locked or hyperextended in a 3/4 stride${ctx}`);
    }
  }
  if (Math.abs(facing) <= 0.4) {
    const lElbX = jointCross(sk.lShoulder, sk.lElbow, sk.lHand);
    const rElbX = jointCross(sk.rShoulder, sk.rElbow, sk.rHand);
    if (lElbX > 20) {
      flag("elbow-direction", `Left elbow hyperextends or folds the wrong way (cross=${lElbX.toFixed(1)})`);
    }
    if (rElbX < -20) {
      flag("elbow-direction", `Right elbow hyperextends or folds the wrong way (cross=${rElbX.toFixed(1)})`);
    }
  } else if (sk.joints.lElbow < L.elbow.min || sk.joints.rElbow < L.elbow.min) {
    flag("elbow-direction", `An elbow is locked or hyperextended in a 3/4 pose${ctx}`);
  }
  return out;
}

const near = (a: number, b: number, eps: number) => Math.abs(a - b) <= eps;

export function centerOfMass(sk: Skeleton): Pt {
  const mid = (a: Pt, b: Pt): Pt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const torso = mid(sk.neck, sk.hip);
  const parts: [Pt, number][] = [
    [sk.head, 0.08],
    [torso, 0.5],
    [mid(sk.lHip, sk.lKnee), 0.08],
    [mid(sk.rHip, sk.rKnee), 0.08],
    [mid(sk.lKnee, sk.lAnkle), 0.04],
    [mid(sk.rKnee, sk.rAnkle), 0.04],
    [mid(sk.lShoulder, sk.lHand), 0.09],
    [mid(sk.rShoulder, sk.rHand), 0.09],
  ];
  let x = 0;
  let y = 0;
  let w = 0;
  for (const [p, wt] of parts) {
    x += p.x * wt;
    y += p.y * wt;
    w += wt;
  }
  return { x: x / w, y: y / w };
}

export function supportBounds(sk: Skeleton): { minX: number; maxX: number } {
  return {
    minX: Math.min(sk.lAnkle.x, sk.rAnkle.x),
    maxX: Math.max(sk.lAnkle.x, sk.rAnkle.x),
  };
}

/** True when the center of mass sits over the support feet, plus a horizontal margin. */
export function comOverSupport(sk: Skeleton, margin: number): boolean {
  const com = centerOfMass(sk);
  const span = supportBounds(sk);
  return com.x >= span.minX - margin && com.x <= span.maxX + margin;
}

export function postureLimitsFor(action?: string) {
  const key = action && action in POSTURE_LIMITS ? action : "idle";
  return POSTURE_LIMITS[key]!;
}

export function isBalancedStance(action?: string): boolean {
  return !!action && (BALANCED_STANCES as readonly string[]).includes(action);
}

export function isStandingAction(action: Action): boolean {
  return action === "idle" || action === "point";
}

export function validatePose(
  raw: Joints,
  opts: { action?: Action | "tense"; standing?: boolean; context?: string } = {},
): PoseViolation[] {
  const out: PoseViolation[] = [];
  const ctx = opts.context ? ` (${opts.context})` : "";

  const checkFlex = (name: string, value: number, lim: { min: number; max: number }) => {
    if (value < lim.min || value > lim.max) {
      out.push({
        code: "joint-limit",
        message: `${name}=${value.toFixed(1)}° is outside [${lim.min}, ${lim.max}]${ctx}`,
      });
    }
  };

  checkFlex("lKnee", raw.lKnee, L.knee);
  checkFlex("rKnee", raw.rKnee, L.knee);
  checkFlex("lElbow", raw.lElbow, L.elbow);
  checkFlex("rElbow", raw.rElbow, L.elbow);
  checkFlex("lThigh", raw.lThigh, L.thigh);
  checkFlex("rThigh", raw.rThigh, L.thigh);
  checkFlex("lArm", raw.lArm, L.arm);
  checkFlex("rArm", raw.rArm, L.arm);

  const j = clampJoints(raw);
  const sk = buildSkeleton(j);
  const actionKey = opts.action;
  const posture = actionKey ? postureLimitsFor(actionKey) : undefined;

  out.push(...validateSkeletonGeometry(sk, ctx));

  const lenEps = 1.5;
  const checkLen = (name: string, value: number, expected: number) => {
    if (!near(value, expected, lenEps)) {
      out.push({
        code: "limb-length",
        message: `${name} length ${value.toFixed(1)} != ${expected} (±${lenEps})${ctx}`,
      });
    }
  };
  checkLen("lThigh", sk.lengths.lThigh, P.thigh);
  checkLen("rThigh", sk.lengths.rThigh, P.thigh);
  checkLen("lShin", sk.lengths.lShin, P.shin);
  checkLen("rShin", sk.lengths.rShin, P.shin);
  checkLen("lUpper", sk.lengths.lUpper, P.upperArm);
  checkLen("rUpper", sk.lengths.rUpper, P.upperArm);
  checkLen("lFore", sk.lengths.lFore, P.forearm);
  checkLen("rFore", sk.lengths.rFore, P.forearm);

  const ratio = P.head / P.totalHeight;
  if (ratio < HEAD_RATIO_MIN || ratio > HEAD_RATIO_MAX || Math.abs(ratio - HEAD_RATIO) > 1e-9) {
    out.push({
      code: "head-ratio",
      message: `Head/body ratio ${ratio.toFixed(4)} must stay at 1/7 (allowed ${HEAD_RATIO_MIN.toFixed(3)}–${HEAD_RATIO_MAX.toFixed(3)})${ctx}`,
    });
  }

  if (posture) {
    if (Math.abs(j.torso) > posture.roll) {
      out.push({
        code: "spine-tilt",
        message: `Spine roll ${j.torso.toFixed(1)}° exceeds ${posture.roll}° for ${actionKey}${ctx}`,
      });
    }
    if (Math.abs(j.pitch) > posture.pitch) {
      out.push({
        code: "spine-tilt",
        message: `Spine pitch ${j.pitch.toFixed(1)}° exceeds ${posture.pitch}° for ${actionKey}${ctx}`,
      });
    }

    const shoulderDy = Math.abs(sk.lShoulder.y - sk.rShoulder.y);
    const checkShoulders = opts.standing || isBalancedStance(actionKey);
    if (checkShoulders && shoulderDy > posture.shoulder) {
      out.push({
        code: "shoulder-level",
        message: `Shoulder line is uneven (Δy=${shoulderDy.toFixed(1)}px, max ${posture.shoulder}px) for ${actionKey}${ctx}`,
      });
    }
  }

  const standing = opts.standing || isBalancedStance(actionKey);
  if (standing) {
    const sole = (ankle: Pt) => ankle.y + P.footHeight;
    const lSole = sole(sk.lAnkle);
    const rSole = sole(sk.rAnkle);
    const tol = 26;
    if (Math.abs(lSole - sk.groundY) > tol || Math.abs(rSole - sk.groundY) > tol) {
      out.push({
        code: "feet-ground",
        message: `Standing pose feet are not on the ground (lSole=${lSole.toFixed(1)}, rSole=${rSole.toFixed(1)}, ground=${sk.groundY})${ctx}`,
      });
    }
    const margin = posture?.comMargin ?? 22;
    if (!comOverSupport(sk, margin)) {
      const com = centerOfMass(sk);
      const span = supportBounds(sk);
      out.push({
        code: "balance-com",
        message: `Center of mass x=${com.x.toFixed(1)} is not over the support feet [${(span.minX - margin).toFixed(1)}, ${(span.maxX + margin).toFixed(1)}]${ctx}`,
      });
    }
  }

  return out;
}

/** Throws a clear error so a Remotion render fails instead of emitting a broken puppet. */
export function assertPose(raw: Joints, context: string, opts: { action?: Action | "tense"; standing?: boolean } = {}): Joints {
  const violations = validatePose(raw, { ...opts, context });
  if (violations.length > 0) {
    throw new Error(
      `2D character pose invalid${context ? ` (${context})` : ""}: ` + violations.map((v) => `[${v.code}] ${v.message}`).join(" | "),
    );
  }
  return clampJoints(raw);
}

const IDLE: Joints = {
  torso: 0,
  head: 0,
  lArm: -18,
  lElbow: 28,
  rArm: 18,
  rElbow: 28,
  lThigh: -8,
  lKnee: 14,
  rThigh: 8,
  rKnee: 14,
  lFoot: 2,
  rFoot: 2,
  bounce: 0,
  squashX: 1,
  squashY: 1,
  lean: 0,
  facing: 0,
  pitch: 0,
};

export const poseIdle = (t: number): Joints =>
  clampJoints({
    ...IDLE,
    bounce: Math.sin(t * 3.2) * 2.5,
    lArm: IDLE.lArm + Math.sin(t * 3.2) * 2,
    rArm: IDLE.rArm - Math.sin(t * 3.2) * 2,
    lElbow: IDLE.lElbow + Math.sin(t * 3.2 + 0.4) * 2,
    rElbow: IDLE.rElbow - Math.sin(t * 3.2 + 0.4) * 2,
    head: Math.sin(t * 2) * 1.5,
    torso: 0,
    lean: 0,
    facing: 0,
    pitch: 0,
  });

/** Athletic ready stance — used on the football opening beat. Upright spine, even shoulders. */
export const poseTense = (t: number): Joints =>
  clampJoints({
    ...IDLE,
    torso: 0,
    head: 0,
    lArm: -42,
    lElbow: 40,
    rArm: 42,
    rElbow: 40,
    lThigh: -14,
    lKnee: 26,
    rThigh: 14,
    rKnee: 26,
    lFoot: 2,
    rFoot: 2,
    bounce: Math.sin(t * 6.5) * 2,
    squashX: 1.01,
    squashY: 0.99,
    lean: 0,
    facing: 0,
    pitch: 0,
  });

export const poseRun = (t: number, speed = 1): Joints => {
  const p = t * Math.PI * 2 * 2.05 * speed;
  const swingR = Math.sin(p) * 32;
  const swingL = Math.sin(p + Math.PI) * 32;
  const rKnee = 14 + Math.max(0, -swingR) * (86 / 32);
  const lKnee = 14 + Math.max(0, -swingL) * (86 / 32);
  const contact = Math.max(0, Math.cos(p));
  return clampJoints({
    torso: 0,
    head: 2,
    facing: 1,
    pitch: speed > 0.7 ? 12 : 7,
    lean: 0,
    rThigh: swingR,
    lThigh: swingL,
    rKnee,
    lKnee,
    rArm: -Math.sin(p) * 28,
    lArm: Math.sin(p) * 28,
    rElbow: 52,
    lElbow: 52,
    lFoot: clamp(4 - lKnee * 0.04, -16, 16),
    rFoot: clamp(4 - rKnee * 0.04, -16, 16),
    bounce: -Math.abs(Math.sin(p)) * (speed > 0.7 ? 8 : 4),
    squashX: 1 + contact * 0.03,
    squashY: 1 - contact * 0.03,
  });
};

export const poseWalk = (t: number): Joints => poseRun(t, 0.48);

/** Kick: 0..1 anticipation → contact → follow-through. Right-footed, 3/4 view, kick goes FORWARD. */
export const poseKick = (u: number): Joints => {
  const a = clamp(u, 0, 1);
  if (a < 0.3) {
    const t = a / 0.3;
    return clampJoints({
      facing: 1,
      pitch: lerp(6, 10, t),
      torso: 0,
      head: lerp(0, -4, t),
      lean: 0,
      lArm: lerp(-16, 20, t),
      lElbow: lerp(30, 44, t),
      rArm: lerp(16, -28, t),
      rElbow: lerp(30, 40, t),
      lThigh: lerp(0, 6, t),
      lKnee: lerp(16, 22, t),
      rThigh: lerp(8, -50, t),
      rKnee: lerp(16, 102, t),
      lFoot: 4,
      rFoot: lerp(2, 8, t),
      bounce: 0,
      squashX: lerp(1, 1.03, t),
      squashY: lerp(1, 0.97, t),
    });
  }
  if (a < 0.42) {
    const t = (a - 0.3) / 0.12;
    return clampJoints({
      facing: 1,
      pitch: lerp(10, 14, t),
      torso: 0,
      head: lerp(-4, 4, t),
      lean: 0,
      lArm: lerp(20, -10, t),
      lElbow: lerp(44, 36, t),
      rArm: lerp(-28, 16, t),
      rElbow: lerp(40, 28, t),
      lThigh: lerp(6, -8, t),
      lKnee: lerp(22, 20, t),
      rThigh: lerp(-50, 64, t),
      rKnee: lerp(102, 10, t),
      lFoot: 4,
      rFoot: lerp(8, -8, t),
      bounce: lerp(0, -4, t),
      squashX: lerp(1.03, 0.96, t),
      squashY: lerp(0.97, 1.05, t),
    });
  }
  const t = (a - 0.42) / 0.58;
  const ev = 1 - Math.pow(1 - t, 2);
  return clampJoints({
    facing: 1,
    pitch: lerp(14, 6, ev),
    torso: 0,
    head: lerp(4, 1, ev),
    lean: 0,
    lArm: lerp(-10, -18, ev),
    lElbow: lerp(36, 32, ev),
    rArm: lerp(16, 20, ev),
    rElbow: lerp(28, 34, ev),
    lThigh: lerp(-8, 0, ev),
    lKnee: lerp(20, 16, ev),
    rThigh: lerp(64, 18, ev),
    rKnee: lerp(10, 24, ev),
    lFoot: 4,
    rFoot: lerp(-6, 4, ev),
    bounce: lerp(-6, 0, ev),
    squashX: lerp(0.96, 1, ev),
    squashY: lerp(1.05, 1, ev),
  });
};

export const poseCelebrate = (t: number): Joints => {
  const w = Math.sin(t * 9);
  const lift = Math.abs(Math.sin(t * 9));
  return clampJoints({
    facing: 0,
    pitch: 0,
    torso: 0,
    head: w * 3,
    lean: 0,
    // V shape: upper arms almost vertical, elbows slightly bent, fists above the head.
    lArm: -158,
    lElbow: 32,
    rArm: 158,
    rElbow: 32,
    lThigh: -10,
    lKnee: 18 + lift * 16,
    rThigh: 10,
    rKnee: 18 + lift * 16,
    lFoot: 3,
    rFoot: 3,
    bounce: -lift * 22,
    squashX: 1 - lift * 0.03,
    squashY: 1 + lift * 0.04,
  });
};

export const posePoint = (t: number): Joints =>
  clampJoints({
    ...IDLE,
    facing: 0,
    pitch: 0,
    torso: 0,
    lean: 0,
    rArm: 96,
    rElbow: 16,
    lArm: -16,
    lElbow: 28,
    rThigh: 8,
    lThigh: -8,
    head: 4,
    bounce: Math.sin(t * 3) * 1.5,
  });

export const poseFall = (u: number): Joints => {
  const t = clamp(u, 0, 1);
  return clampJoints({
    facing: 1,
    pitch: lerp(4, 16, t),
    torso: lerp(0, 6, t),
    head: lerp(0, 10, t),
    lean: lerp(0, 2, t),
    lArm: lerp(-18, -85, t),
    lElbow: lerp(28, 36, t),
    rArm: lerp(18, 70, t),
    rElbow: lerp(28, 48, t),
    lThigh: lerp(0, 18, t),
    lKnee: lerp(16, 96, t),
    rThigh: lerp(6, 28, t),
    rKnee: lerp(16, 52, t),
    lFoot: lerp(2, 8, t),
    rFoot: lerp(2, 6, t),
    bounce: lerp(0, 42, t),
    squashX: lerp(1, 1.04, t),
    squashY: lerp(1, 0.96, t),
  });
};

export function jointsForAction(action: Action, timeSec: number, kickProgress?: number): Joints {
  switch (action) {
    case "run":
      return poseRun(timeSec);
    case "walk":
      return poseWalk(timeSec);
    case "kick":
      return poseKick(kickProgress ?? (timeSec % 1.25) / 1.25);
    case "celebrate":
      return poseCelebrate(timeSec);
    case "fall":
      return poseFall(kickProgress ?? clamp(timeSec / 0.7, 0, 1));
    case "point":
      return posePoint(timeSec);
    case "idle":
      return poseIdle(timeSec);
    default:
      return poseIdle(timeSec);
  }
}

/** Sample a pose at every frame so tests and the preflight catch any illegal angle. */
export function sampleAction(action: Action, frames = 60): { frame: number; timeSec: number; joints: Joints }[] {
  const out = [];
  for (let f = 0; f <= frames; f++) {
    const timeSec = f / 30;
    const kickProgress = action === "kick" || action === "fall" ? f / frames : undefined;
    out.push({ frame: f, timeSec, joints: jointsForAction(action, timeSec, kickProgress) });
  }
  return out;
}

/** Poses a briefing or director can request, plus the opening "tense" stance. */
export function sampleKnownPoses(frames = 60): { name: string; frame: number; timeSec: number; joints: Joints; standing: boolean }[] {
  const out = [];
  for (const action of ACTIONS) {
    for (const sample of sampleAction(action, frames)) {
      out.push({ name: action, standing: isStandingAction(action) || action === ("idle" as Action), ...sample });
    }
  }
  // isStandingAction already covers idle; keep explicit tense samples as balanced stances
  for (let f = 0; f <= frames; f++) {
    const timeSec = f / 30;
    out.push({ name: "tense", frame: f, timeSec, joints: poseTense(timeSec), standing: true });
  }
  return out;
}

export function assertAllActionsValid(frames = 60): void {
  for (const sample of sampleKnownPoses(frames)) {
    assertPose(sample.joints, `${sample.name} frame ${sample.frame}`, {
      action: sample.name as Action | "tense",
      standing: sample.standing,
    });
  }
}
