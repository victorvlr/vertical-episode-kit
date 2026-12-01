import test from "node:test";
import assert from "node:assert/strict";
import {
  ACTION_ALIASES,
  ACTIONS,
  Action,
  assertAllActionsValid,
  assertPose,
  buildSkeleton,
  clampJoints,
  isStandingAction,
  jointCross,
  jointsForAction,
  mapAction,
  poseIdle,
  poseTense,
  sampleKnownPoses,
  validatePose,
  validateSkeletonGeometry,
} from "../src/kit2d/pose";
import { HEAD_RATIO, JOINT_LIMITS, PROPORTIONS } from "../src/kit2d/proportions";
import { loadBriefingFile, validateBriefing } from "../src/schema";
import path from "node:path";

test("proportions are locked at 7 heads tall", () => {
  assert.equal(PROPORTIONS.headsTall, 7);
  assert.equal(PROPORTIONS.totalHeight, PROPORTIONS.headsTall * PROPORTIONS.head);
  assert.equal(HEAD_RATIO, 1 / 7);
  assert.equal(PROPORTIONS.hipY + PROPORTIONS.thigh + PROPORTIONS.shin + PROPORTIONS.footHeight, PROPORTIONS.totalHeight);
});

test("clampJoints enforces hard knee and elbow limits in the rig", () => {
  const raw = {
    ...poseIdle(0),
    lKnee: -40,
    rKnee: 400,
    lElbow: 0,
    rElbow: 400,
    lThigh: -200,
    torso: 90,
  };
  const c = clampJoints(raw);
  assert.equal(c.lKnee, JOINT_LIMITS.knee.min);
  assert.equal(c.rKnee, JOINT_LIMITS.knee.max);
  assert.equal(c.lElbow, JOINT_LIMITS.elbow.min);
  assert.equal(c.rElbow, JOINT_LIMITS.elbow.max);
  assert.equal(c.lThigh, JOINT_LIMITS.thigh.min);
  assert.equal(c.torso, JOINT_LIMITS.torso.max);
});

test("validatePose reports raw joint-limit violations and assertPose throws a clear error", () => {
  const raw = { ...poseIdle(0), lKnee: -20 };
  const v = validatePose(raw, { context: "unit-test" });
  assert.ok(v.some((x) => x.code === "joint-limit" && /lKnee/.test(x.message)));
  assert.throws(() => assertPose(raw, "unit-test"), /2D character pose invalid \(unit-test\).*joint-limit.*lKnee/);
});

test("assertPose fails a standing pose whose feet leave the ground", () => {
  const airborne = { ...poseIdle(0), bounce: -70 };
  assert.throws(() => assertPose(airborne, "hovering idle", { action: "idle", standing: true }), /feet-ground/);
});

test("every authored action and the opening tense stance is legal on every sampled frame", () => {
  assertAllActionsValid(60);
  const samples = sampleKnownPoses(60);
  const names = new Set(samples.map((s) => s.name));
  for (const action of ACTIONS) assert.ok(names.has(action), `missing action ${action}`);
  assert.ok(names.has("tense"));
  for (const sample of samples) {
    const action: Action = sample.name === "tense" ? "idle" : (sample.name as Action);
    const v = validatePose(sample.joints, {
      action,
      standing: sample.standing,
      context: `${sample.name}#${sample.frame}`,
    });
    assert.deepEqual(v, [], v.map((x) => x.message).join(" | "));
    assert.ok(sample.joints.lKnee >= JOINT_LIMITS.knee.min && sample.joints.lKnee <= JOINT_LIMITS.knee.max);
    assert.ok(sample.joints.rKnee >= JOINT_LIMITS.knee.min && sample.joints.rKnee <= JOINT_LIMITS.knee.max);
    assert.ok(sample.joints.lElbow >= JOINT_LIMITS.elbow.min && sample.joints.lElbow <= JOINT_LIMITS.elbow.max);
    assert.ok(sample.joints.rElbow >= JOINT_LIMITS.elbow.min && sample.joints.rElbow <= JOINT_LIMITS.elbow.max);
  }
});

test("knees only fold forward (geometric) for idle, tense, run, kick, celebrate, fall, point", () => {
  for (const sample of sampleKnownPoses(45)) {
    const sk = buildSkeleton(sample.joints);
    const issues = validateSkeletonGeometry(sk, ` ${sample.name}#${sample.frame}`);
    assert.deepEqual(issues, [], issues.map((x) => x.message).join(" | "));
    const l = jointCross(sk.lHip, sk.lKnee, sk.lAnkle);
    const r = jointCross(sk.rHip, sk.rKnee, sk.rAnkle);
    assert.ok(l <= 20, `left knee backward on ${sample.name}#${sample.frame} cross=${l}`);
    assert.ok(r >= -20, `right knee backward on ${sample.name}#${sample.frame} cross=${r}`);
  }
});

test("limb lengths stay at the locked proportion constants", () => {
  const sk = buildSkeleton(poseTense(1));
  assert.ok(Math.abs(sk.lengths.lThigh - PROPORTIONS.thigh) < 1.5);
  assert.ok(Math.abs(sk.lengths.rShin - PROPORTIONS.shin) < 1.5);
  assert.ok(Math.abs(sk.lengths.lUpper - PROPORTIONS.upperArm) < 1.5);
  assert.ok(Math.abs(sk.lengths.rFore - PROPORTIONS.forearm) < 1.5);
});

test("a backward (hyperextended) right knee is rejected by the geometric validator", () => {
  const sk = buildSkeleton(poseIdle(0));
  // Bend the shin the wrong way: out to the right of the thigh instead of folding under the body.
  const bad = {
    ...sk,
    rAnkle: { x: sk.rKnee.x + 48, y: sk.rKnee.y + 60 },
  };
  const issues = validateSkeletonGeometry(bad);
  assert.ok(
    issues.some((x) => x.code === "knee-direction" && /Right knee/.test(x.message)),
    issues.map((x) => x.message).join(" | ") || "expected a knee-direction finding",
  );
});

test("every action a briefing can request (including aliases like jog) maps to a tested pose", () => {
  const labels = [...ACTIONS, ...Object.keys(ACTION_ALIASES), "jog", "sprint", "shot", "bate", "cheer", "dive"];
  for (const label of labels) {
    const action = mapAction(label);
    assert.ok((ACTIONS as readonly string[]).includes(action), `${label} mapped to unknown ${action}`);
    const j = jointsForAction(action, 0.4, 0.4);
    assert.equal(validatePose(j, { action, standing: isStandingAction(action) }).length, 0);
  }
  assert.equal(mapAction("jog"), "run");
  assert.equal(mapAction("shot"), "kick");
});

test("sample briefings only request known, tested actions", () => {
  for (const file of ["examples/sample-briefing.yaml", "examples/sample-briefing.pt-BR.yaml", "examples/sample-horror.yaml"]) {
    const briefing = loadBriefingFile(path.resolve(file));
    validateBriefing(briefing);
    for (const scene of briefing.scenes) {
      if (!scene.action) continue;
      const action = mapAction(scene.action);
      assert.ok((ACTIONS as readonly string[]).includes(action), `${file} scene ${scene.id} action ${scene.action}`);
      assert.equal(validatePose(jointsForAction(action, 0.2, 0.2), { action, standing: isStandingAction(action) }).length, 0);
    }
  }
});
