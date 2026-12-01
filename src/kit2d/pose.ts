import { clamp, lerp, offset } from "./math";
import { HEAD_RATIO, HEAD_RATIO_MAX, HEAD_RATIO_MIN, JOINT_LIMITS as L, PROPORTIONS as P } from "./proportions";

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
 * Joints use a front-facing convention:
 *  - 0° is straight down (SVG y grows downward)
 *  - positive swing is toward the character's right
 *  - lKnee / rKnee and lElbow / rElbow are FLEXION amounts, always >= 0
 *    (the rig applies opposite signs so knees only fold "forward" and elbows only fold naturally)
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
  };
}

/** World-space shin/forearm angles: flexion always folds the joint in the anatomical direction. */
export function limbWorldAngles(j: Joints) {
  const c = clampJoints(j);
  return {
    ...c,
    // Left shin folds toward the right (under the body); right shin folds toward the left.
    lShin: c.lThigh + c.lKnee,
    rShin: c.rThigh - c.rKnee,
    // Left elbow folds toward the right; right elbow folds toward the left (both "inward"/natural).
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
};

const dist = (a: Pt, b: Pt) => Math.hypot(b.x - a.x, b.y - a.y);
const toPt = (xy: [number, number]): Pt => ({ x: xy[0], y: xy[1] });

export function buildSkeleton(raw: Joints): Skeleton {
  const a = limbWorldAngles(raw);
  const hip: Pt = { x: a.lean, y: P.hipY + a.bounce };
  const [neckX, neckY] = offset(hip.x, hip.y, P.hipY - P.shoulderY + 8, a.torso + 180);
  const neck: Pt = { x: neckX, y: neckY };
  const head: Pt = { x: neck.x, y: neck.y - P.neck - P.headRy * 0.15 };
  const lShoulder: Pt = { x: neck.x - P.shoulderWidth / 2, y: neck.y + 6 };
  const rShoulder: Pt = { x: neck.x + P.shoulderWidth / 2, y: neck.y + 6 };

  const lElbow = toPt(offset(lShoulder.x, lShoulder.y, P.upperArm, a.lArm));
  const lHand = toPt(offset(lElbow.x, lElbow.y, P.forearm, a.lFore));
  const rElbow = toPt(offset(rShoulder.x, rShoulder.y, P.upperArm, a.rArm));
  const rHand = toPt(offset(rElbow.x, rElbow.y, P.forearm, a.rFore));

  const lHip: Pt = { x: hip.x - P.hipWidth / 2, y: hip.y + 4 };
  const rHip: Pt = { x: hip.x + P.hipWidth / 2, y: hip.y + 4 };
  const lKnee = toPt(offset(lHip.x, lHip.y, P.thigh, a.lThigh));
  const rKnee = toPt(offset(rHip.x, rHip.y, P.thigh, a.rThigh));
  const lAnkle = toPt(offset(lKnee.x, lKnee.y, P.shin, a.lShin));
  const rAnkle = toPt(offset(rKnee.x, rKnee.y, P.shin, a.rShin));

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
  };
}

export type PoseViolation = { code: string; message: string };

/** (b-a) × (c-b) in SVG y-down space. */
export function jointCross(a: Pt, pivot: Pt, c: Pt): number {
  return (pivot.x - a.x) * (c.y - pivot.y) - (pivot.y - a.y) * (c.x - pivot.x);
}

/**
 * Geometric fold check on a built skeleton (independent of how angles were stored).
 * Left knee/elbow must fold toward +x; right knee/elbow must fold toward -x.
 */
export function validateSkeletonGeometry(sk: Skeleton, ctx = ""): PoseViolation[] {
  const out: PoseViolation[] = [];
  const flag = (code: string, message: string) => out.push({ code, message: message + ctx });
  const lKneeX = jointCross(sk.lHip, sk.lKnee, sk.lAnkle);
  const rKneeX = jointCross(sk.rHip, sk.rKnee, sk.rAnkle);
  // With y-down and 0° = down, a forward left knee has a negative cross; a forward right knee has a positive cross.
  if (lKneeX > 20) {
    flag("knee-direction", `Left knee bends backward (cross=${lKneeX.toFixed(1)}); knees may only fold forward`);
  }
  if (rKneeX < -20) {
    flag("knee-direction", `Right knee bends backward (cross=${rKneeX.toFixed(1)}); knees may only fold forward`);
  }
  const lElbX = jointCross(sk.lShoulder, sk.lElbow, sk.lHand);
  const rElbX = jointCross(sk.rShoulder, sk.rElbow, sk.rHand);
  if (lElbX > 20) {
    flag("elbow-direction", `Left elbow hyperextends or folds the wrong way (cross=${lElbX.toFixed(1)})`);
  }
  if (rElbX < -20) {
    flag("elbow-direction", `Right elbow hyperextends or folds the wrong way (cross=${rElbX.toFixed(1)})`);
  }
  return out;
}


const near = (a: number, b: number, eps: number) => Math.abs(a - b) <= eps;

export function validatePose(
  raw: Joints,
  opts: { action?: Action; standing?: boolean; context?: string } = {},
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

  // Check the raw (pre-clamp) values so a bad authored pose fails the render instead of being silently clamped.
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

  if (opts.standing) {
    const sole = (ankle: Pt) => ankle.y + P.footHeight;
    const lSole = sole(sk.lAnkle);
    const rSole = sole(sk.rAnkle);
    const tol = 26; // idle bounce + squash
    if (Math.abs(lSole - sk.groundY) > tol || Math.abs(rSole - sk.groundY) > tol) {
      out.push({
        code: "feet-ground",
        message: `Standing pose feet are not on the ground (lSole=${lSole.toFixed(1)}, rSole=${rSole.toFixed(1)}, ground=${sk.groundY})${ctx}`,
      });
    }
  }

  return out;
}

/** Throws a clear error so a Remotion render fails instead of emitting a broken puppet. */
export function assertPose(raw: Joints, context: string, opts: { action?: Action; standing?: boolean } = {}): Joints {
  const violations = validatePose(raw, { ...opts, context });
  if (violations.length > 0) {
    throw new Error(
      `2D character pose invalid${context ? ` (${context})` : ""}: ` + violations.map((v) => `[${v.code}] ${v.message}`).join(" | "),
    );
  }
  return clampJoints(raw);
}

export function isStandingAction(action: Action): boolean {
  return action === "idle" || action === "point";
}

const IDLE: Joints = {
  torso: 0,
  head: 0,
  lArm: -22,
  lElbow: 32,
  rArm: 22,
  rElbow: 32,
  lThigh: -10,
  lKnee: 16,
  rThigh: 10,
  rKnee: 16,
  lFoot: 2,
  rFoot: 2,
  bounce: 0,
  squashX: 1,
  squashY: 1,
  lean: 0,
};

export const poseIdle = (t: number): Joints =>
  clampJoints({
    ...IDLE,
    bounce: Math.sin(t * 3.2) * 3,
    lArm: IDLE.lArm + Math.sin(t * 3.2) * 3,
    rArm: IDLE.rArm - Math.sin(t * 3.2) * 3,
    lElbow: IDLE.lElbow + Math.sin(t * 3.2 + 0.4) * 3,
    rElbow: IDLE.rElbow - Math.sin(t * 3.2 + 0.4) * 3,
    head: Math.sin(t * 2) * 2,
    torso: Math.sin(t * 3.2) * 1,
  });

/** Athletic ready stance — used on the football opening beat. */
export const poseTense = (t: number): Joints =>
  clampJoints({
    ...IDLE,
    torso: -4,
    head: -2,
    lArm: -48,
    lElbow: 44,
    rArm: 50,
    rElbow: 44,
    lThigh: -18,
    lKnee: 30,
    rThigh: 20,
    rKnee: 28,
    lFoot: 4,
    rFoot: 2,
    bounce: Math.sin(t * 6.5) * 2,
    squashX: 1.02,
    squashY: 0.98,
    lean: -2,
  });

export const poseRun = (t: number, speed = 1): Joints => {
  const p = t * Math.PI * 2 * 2.05 * speed;
  const swing = Math.sin(p);
  const swingOpp = Math.sin(p + Math.PI);
  // High knee on the recovering (backward) leg; stance leg almost straight but never locked.
  const lKnee = 16 + Math.max(0, -swing) * 88;
  const rKnee = 16 + Math.max(0, -swingOpp) * 88;
  const contact = Math.max(0, Math.cos(p)); // right-leg stance-ish
  return clampJoints({
    torso: swing * 5,
    head: -swing * 3,
    lArm: -8 + swingOpp * 46,
    lElbow: 52 + Math.max(0, swingOpp) * 18,
    rArm: 8 + swing * 46,
    rElbow: 52 + Math.max(0, swing) * 18,
    lThigh: swing * 34,
    lKnee,
    rThigh: swingOpp * 34,
    rKnee,
    lFoot: clamp(8 - lKnee * 0.08, -20, 20),
    rFoot: clamp(8 - rKnee * 0.08, -20, 20),
    bounce: -Math.abs(Math.sin(p)) * 10,
    squashX: 1 + contact * 0.04,
    squashY: 1 - contact * 0.04,
    lean: 6,
  });
};

export const poseWalk = (t: number): Joints => poseRun(t, 0.48);

/** Kick: 0..1 anticipation → contact → follow-through. Right-footed. */
export const poseKick = (u: number): Joints => {
  const a = clamp(u, 0, 1);
  if (a < 0.3) {
    const t = a / 0.3;
    return clampJoints({
      torso: lerp(0, -8, t),
      head: lerp(0, -6, t),
      lArm: lerp(-22, -40, t),
      lElbow: lerp(32, 50, t),
      rArm: lerp(22, 58, t),
      rElbow: lerp(32, 38, t),
      lThigh: lerp(-10, 8, t),
      lKnee: lerp(16, 24, t),
      rThigh: lerp(10, -42, t),
      rKnee: lerp(16, 100, t),
      lFoot: 4,
      rFoot: lerp(2, 10, t),
      bounce: 0,
      squashX: lerp(1, 1.05, t),
      squashY: lerp(1, 0.95, t),
      lean: lerp(0, -8, t),
    });
  }
  if (a < 0.44) {
    const t = (a - 0.3) / 0.14;
    return clampJoints({
      torso: lerp(-8, 10, t),
      head: lerp(-6, 6, t),
      lArm: lerp(-40, 16, t),
      lElbow: lerp(50, 36, t),
      rArm: lerp(58, -8, t),
      rElbow: lerp(38, 28, t),
      lThigh: lerp(8, -6, t),
      lKnee: lerp(24, 20, t),
      rThigh: lerp(-42, 52, t),
      rKnee: lerp(100, 12, t),
      lFoot: 4,
      rFoot: lerp(10, -8, t),
      bounce: lerp(0, -8, t),
      squashX: lerp(1.05, 0.94, t),
      squashY: lerp(0.95, 1.08, t),
      lean: lerp(-8, 10, t),
    });
  }
  const t = (a - 0.44) / 0.56;
  const ev = 1 - Math.pow(1 - t, 2);
  return clampJoints({
    torso: lerp(10, 4, ev),
    head: lerp(6, 2, ev),
    lArm: lerp(16, -18, ev),
    lElbow: lerp(36, 34, ev),
    rArm: lerp(-8, 24, ev),
    rElbow: lerp(28, 36, ev),
    lThigh: lerp(-6, -8, ev),
    lKnee: lerp(20, 16, ev),
    rThigh: lerp(52, 22, ev),
    rKnee: lerp(12, 28, ev),
    lFoot: 4,
    rFoot: lerp(-8, 4, ev),
    bounce: lerp(-8, 0, ev),
    squashX: lerp(0.94, 1, ev),
    squashY: lerp(1.08, 1, ev),
    lean: lerp(10, 3, ev),
  });
};

export const poseCelebrate = (t: number): Joints => {
  const w = Math.sin(t * 9);
  const lift = Math.abs(Math.sin(t * 9));
  return clampJoints({
    torso: w * 5,
    head: w * 6,
    lArm: -125 + w * 8,
    lElbow: 42,
    rArm: 125 - w * 8,
    rElbow: 42,
    lThigh: -12,
    lKnee: 20 + lift * 28,
    rThigh: 12,
    rKnee: 20 + lift * 28,
    lFoot: 4,
    rFoot: 4,
    bounce: -lift * 28,
    squashX: 1 - lift * 0.04,
    squashY: 1 + lift * 0.05,
    lean: 0,
  });
};

export const posePoint = (t: number): Joints =>
  clampJoints({
    ...IDLE,
    rArm: 98,
    rElbow: 16, // extended but never locked straight
    lArm: -18,
    lElbow: 30,
    rThigh: 8,
    lThigh: -8,
    torso: 6,
    head: 5,
    bounce: Math.sin(t * 3) * 2,
    lean: 3,
  });

export const poseFall = (u: number): Joints => {
  const t = clamp(u, 0, 1);
  return clampJoints({
    torso: lerp(0, 32, t),
    head: lerp(0, 16, t),
    lArm: lerp(-22, -110, t),
    lElbow: lerp(32, 70, t),
    rArm: lerp(22, 118, t),
    rElbow: lerp(32, 64, t),
    lThigh: lerp(-10, -28, t),
    lKnee: lerp(16, 95, t),
    rThigh: lerp(10, 36, t),
    rKnee: lerp(16, 80, t),
    lFoot: lerp(2, 12, t),
    rFoot: lerp(2, 8, t),
    bounce: lerp(0, 36, t),
    squashX: lerp(1, 1.08, t),
    squashY: lerp(1, 0.92, t),
    lean: lerp(0, 16, t),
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
      out.push({ name: action, standing: isStandingAction(action), ...sample });
    }
  }
  for (let f = 0; f <= frames; f++) {
    const timeSec = f / 30;
    out.push({ name: "tense", frame: f, timeSec, joints: poseTense(timeSec), standing: true });
  }
  return out;
}

export function assertAllActionsValid(frames = 60): void {
  for (const sample of sampleKnownPoses(frames)) {
    assertPose(sample.joints, `${sample.name} frame ${sample.frame}`, {
      action: sample.name === "tense" ? "idle" : (sample.name as Action),
      standing: sample.standing,
    });
  }
}
