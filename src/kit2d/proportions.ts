/**
 * Locked 2D character constants. Do not loosen these to "make a pose work" —
 * fix the pose instead. Used by the rig, the validator, and tests.
 *
 * Units are local pixels. 1 head = 60px; the figure is exactly 7 heads tall.
 */
export const PROPORTIONS = {
  headsTall: 7,
  head: 60,
  totalHeight: 420, // 7 * 60
  neck: 16,
  shoulderY: 78,
  hipY: 240, // 4 heads from the top of the head
  thigh: 90, // hip to knee (knees at 5.5 heads)
  shin: 72, // knee to ankle
  footHeight: 18,
  footLength: 50,
  heelLength: 16,
  upperArm: 70,
  forearm: 60,
  hand: 20,
  shoulderWidth: 92,
  hipWidth: 50,
  upperArmW1: 30,
  upperArmW2: 24,
  forearmW1: 22,
  forearmW2: 16,
  thighW1: 38,
  thighW2: 30,
  shinW1: 26,
  shinW2: 20,
  headRx: 25,
  headRy: 28,
} as const;

/** Joint limits in degrees. Flexion values are always >= MIN (never hyperextended). */
export const JOINT_LIMITS = {
  torso: { min: -35, max: 35 },
  head: { min: -28, max: 28 },
  arm: { min: -165, max: 165 }, // upper-arm swing; 0 = straight down, + = toward the right
  elbow: { min: 8, max: 140 },
  thigh: { min: -75, max: 75 },
  knee: { min: 8, max: 140 },
  foot: { min: -30, max: 30 },
  bounce: { min: -80, max: 80 },
  squash: { min: 0.88, max: 1.12 },
  lean: { min: -12, max: 12 },
  pitch: { min: -12, max: 32 },
  facing: { min: -1, max: 1 },
} as const;

/**
 * Posture / balance gates.
 * Roll is screen-plane spine tilt (must stay near 0 for standing poses).
 * Pitch is forward lean (used in 3/4 locomotion).
 * Shoulder is max |left.y - right.y| in local pixels.
 */
export const POSTURE_LIMITS: Record<string, { roll: number; pitch: number; shoulder: number; comMargin: number }> = {
  idle: { roll: 3, pitch: 4, shoulder: 6, comMargin: 22 },
  point: { roll: 4, pitch: 6, shoulder: 6, comMargin: 24 },
  tense: { roll: 5, pitch: 6, shoulder: 6, comMargin: 22 },
  walk: { roll: 6, pitch: 14, shoulder: 14, comMargin: 36 },
  run: { roll: 6, pitch: 18, shoulder: 16, comMargin: 40 },
  kick: { roll: 10, pitch: 18, shoulder: 16, comMargin: 48 },
  celebrate: { roll: 8, pitch: 8, shoulder: 12, comMargin: 40 },
  fall: { roll: 28, pitch: 32, shoulder: 28, comMargin: 80 },
};

/** Planted poses that must keep the center of mass over the support feet. */
export const BALANCED_STANCES = ["idle", "point", "tense"] as const;

export const HEAD_RATIO = PROPORTIONS.head / PROPORTIONS.totalHeight; // 1/7
export const HEAD_RATIO_MIN = 1 / 7.4;
export const HEAD_RATIO_MAX = 1 / 6.6;
