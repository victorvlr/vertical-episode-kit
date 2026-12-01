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
  arm: { min: -155, max: 155 }, // upper-arm swing; 0 = straight down, + = toward the right
  elbow: { min: 8, max: 140 }, // flexion only: 0 would be a locked straight arm (forbidden)
  thigh: { min: -75, max: 75 },
  knee: { min: 8, max: 140 }, // flexion only: 0 would be a locked/hyperextended knee (forbidden)
  foot: { min: -30, max: 30 }, // ankle relative to a flat sole
  bounce: { min: -80, max: 80 },
  squash: { min: 0.88, max: 1.12 },
  lean: { min: -20, max: 20 },
} as const;

export const HEAD_RATIO = PROPORTIONS.head / PROPORTIONS.totalHeight; // 1/7
export const HEAD_RATIO_MIN = 1 / 7.4;
export const HEAD_RATIO_MAX = 1 / 6.6;
