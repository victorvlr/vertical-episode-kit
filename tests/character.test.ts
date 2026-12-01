import test from "node:test";
import assert from "node:assert/strict";
import {
  ACTION_ALIASES,
  ACTIONS,
  Action,
  assertAllActionsValid,
  assertPose,
  buildSkeleton,
  centerOfMass,
  clampJoints,
  comOverSupport,
  isStandingAction,
  jointCross,
  jointsForAction,
  mapAction,
  poseCelebrate,
  poseIdle,
  posePoint,
  poseRun,
  poseTense,
  poseWalk,
  sampleKnownPoses,
  spineTilt,
  supportBounds,
  validatePose,
  validateSkeletonGeometry,
} from "../src/kit2d/pose";
import { BALANCED_STANCES, HEAD_RATIO, JOINT_LIMITS, POSTURE_LIMITS, PROPORTIONS } from "../src/kit2d/proportions";
import { loadBriefingFile, validateBriefing } from "../src/schema";
import { DRAW_JOINT_MARKERS, bentLimbPath } from "../src/kit2d/Character";
import path from "node:path";
import fs from "node:fs";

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
    if (Math.abs(sample.joints.facing) <= 0.4) {
      const l = jointCross(sk.lHip, sk.lKnee, sk.lAnkle);
      const r = jointCross(sk.rHip, sk.rKnee, sk.rAnkle);
      assert.ok(l <= 20, `left knee backward on ${sample.name}#${sample.frame} cross=${l}`);
      assert.ok(r >= -20, `right knee backward on ${sample.name}#${sample.frame} cross=${r}`);
    }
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


test("standing idle/point/tense keep the center of mass over the support feet", () => {
  for (const [name, joints] of [
    ["idle", poseIdle(0.2)],
    ["point", posePoint(0.2)],
    ["tense", poseTense(0.2)],
  ] as const) {
    const sk = buildSkeleton(joints);
    const limits = POSTURE_LIMITS[name]!;
    assert.equal(validatePose(joints, { action: name, standing: true }).filter((v) => v.code === "balance-com").length, 0);
    assert.ok(comOverSupport(sk, limits.comMargin), `${name} COM not over feet`);
    const com = centerOfMass(sk);
    const span = supportBounds(sk);
    assert.ok(com.x >= span.minX - limits.comMargin && com.x <= span.maxX + limits.comMargin);
  }
  assert.deepEqual([...BALANCED_STANCES], ["idle", "point", "tense"]);
});

test("a standing pose whose mass sits beside the feet fails the balance-com gate", () => {
  const sk = buildSkeleton(poseIdle(0));
  const tipped = {
    ...sk,
    head: { x: sk.head.x + 120, y: sk.head.y },
    neck: { x: sk.neck.x + 120, y: sk.neck.y },
    hip: { x: sk.hip.x + 120, y: sk.hip.y },
    lShoulder: { x: sk.lShoulder.x + 120, y: sk.lShoulder.y },
    rShoulder: { x: sk.rShoulder.x + 120, y: sk.rShoulder.y },
    lElbow: { x: sk.lElbow.x + 120, y: sk.lElbow.y },
    rElbow: { x: sk.rElbow.x + 120, y: sk.rElbow.y },
    lHand: { x: sk.lHand.x + 120, y: sk.lHand.y },
    rHand: { x: sk.rHand.x + 120, y: sk.rHand.y },
  };
  assert.equal(comOverSupport(sk, POSTURE_LIMITS.idle!.comMargin), true);
  assert.equal(comOverSupport(tipped, POSTURE_LIMITS.idle!.comMargin), false);
});

test("spine tilt limits are enforced per action", () => {
  const leaned = { ...poseIdle(0), torso: 12, pitch: 0, lean: 0 };
  const idleFail = validatePose(leaned, { action: "idle", standing: true });
  assert.ok(idleFail.some((v) => v.code === "spine-tilt" && /roll/.test(v.message)), idleFail.map((v) => v.message).join(" | "));
  const runOk = poseRun(0.15);
  assert.equal(validatePose(runOk, { action: "run" }).filter((v) => v.code === "spine-tilt").length, 0);
  assert.ok(Math.abs(runOk.torso) <= POSTURE_LIMITS.run!.roll);
  assert.ok(Math.abs(runOk.pitch) <= POSTURE_LIMITS.run!.pitch);
  const runRolled = { ...runOk, torso: 20 };
  const runFail = validatePose(runRolled, { action: "run" });
  assert.ok(runFail.some((v) => v.code === "spine-tilt"), runFail.map((v) => v.message).join(" | "));
  assert.ok(Math.abs(spineTilt(poseIdle(0))) < 1);
});

test("standing poses keep a level shoulder line", () => {
  for (const [name, joints] of [
    ["idle", poseIdle(0)],
    ["point", posePoint(0)],
    ["tense", poseTense(0)],
  ] as const) {
    const sk = buildSkeleton(joints);
    const dy = Math.abs(sk.lShoulder.y - sk.rShoulder.y);
    assert.ok(dy <= POSTURE_LIMITS[name]!.shoulder, `${name} shoulder Δy=${dy}`);
    assert.equal(validatePose(joints, { action: name, standing: true }).filter((v) => v.code === "shoulder-level").length, 0);
  }
});

test("joint markers stay off and limbs are drawn as a single capsule path", () => {
  assert.equal(DRAW_JOINT_MARKERS, false);
  const src = fs.readFileSync(path.resolve("src/kit2d/Character.tsx"), "utf8");
  assert.equal(/TaperedBone/.test(src), false);
  assert.equal(/caps\s*=\s*true/.test(src), false);
  assert.equal(/<circle[^>]*r=\{w[12] \/ 2\}/.test(src), false);
  assert.equal(/cx=\{\(sk\.[lr]Knee/.test(src), false);
  const d = bentLimbPath(
    [
      { x: 0, y: 0 },
      { x: 0, y: 40 },
      { x: 10, y: 80 },
    ],
    [20, 16, 12],
  );
  assert.match(d, /^M/);
  assert.match(d, / A/);
  assert.ok(d.endsWith("Z"));
  assert.equal((d.match(/ A/g) || []).length, 2);
});

test("walk and run are a 3/4 sagittal stride, not a front-view splay", () => {
  for (const [name, joints] of [
    ["walk", poseWalk(0.18)],
    ["run", poseRun(0.18)],
  ] as const) {
    assert.ok(Math.abs(joints.facing) >= 0.8, `${name} should face 3/4`);
    assert.ok(Math.abs(joints.torso) <= 2, `${name} roll ${joints.torso}`);
    const sk = buildSkeleton(joints);
    assert.ok(Math.abs(sk.lHip.x - sk.rHip.x) <= 16, `${name} hips should be almost stacked`);
    assert.ok(Math.abs(sk.lAnkle.x - sk.rAnkle.x) > 36, `${name} ankles should show a forward/back stride`);
  }
});

test("celebrate is a V of raised fists, not a flat T-pose", () => {
  const j = poseCelebrate(0.15);
  assert.ok(Math.abs(j.lArm) >= 145 && Math.abs(j.rArm) >= 145, `arms ${j.lArm} ${j.rArm}`);
  assert.ok(j.lArm < 0 && j.rArm > 0);
  const sk = buildSkeleton(j);
  assert.ok(sk.lHand.y < sk.lShoulder.y - 20, "left fist should be above the shoulder");
  assert.ok(sk.rHand.y < sk.rShoulder.y - 20, "right fist should be above the shoulder");
  assert.ok(Math.abs(sk.lHand.y - sk.rHand.y) < 16);
});
