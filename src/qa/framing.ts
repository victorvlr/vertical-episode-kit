import fs from "node:fs";
import path from "node:path";
import { FRAME, SAFE_AREA, TITLE_LAYOUT, CAPTION_LAYOUT } from "../kit/layout";
import { ACTIONS, Action, buildSkeleton, jointsForAction, poseTense } from "../kit2d/pose";
import { PROPORTIONS as P } from "../kit2d/proportions";
import { Finding, finding } from "./types";

export const DEFAULT_PLACEMENTS: { name: string; x: number; y: number; height: number; actions: Action[] }[] = [
  { name: "stadium-hero", x: 540, y: 1160, height: 720, actions: [...ACTIONS] },
  { name: "hallway-hero", x: 520, y: 1280, height: 620, actions: ["walk", "run"] },
  { name: "hallway-coach", x: 820, y: 1260, height: 600, actions: ["point"] },
  { name: "street-hero", x: 420, y: 1300, height: 720, actions: ["run", "fall"] },
];

function toScreen(pt: { x: number; y: number }, x: number, y: number, height: number, squashX: number, squashY: number) {
  const scale = height / P.totalHeight;
  // Lean is already baked into the skeleton (hip.x); do not apply it again.
  const lx = pt.x * squashX;
  const ly = P.totalHeight + (pt.y - P.totalHeight) * squashY;
  return { x: x + lx * scale, y: y + (ly - P.totalHeight) * scale };
}

export function checkCharacterInFrame(placement: (typeof DEFAULT_PLACEMENTS)[number], action: Action, timeSec: number, kickProgress?: number): Finding[] {
  const joints = action === "idle" && placement.name === "stadium-hero" && timeSec < 0.1 ? poseTense(timeSec) : jointsForAction(action, timeSec, kickProgress);
  const sk = buildSkeleton(joints);
  const { x, y, height } = placement;
  const map = (pt: { x: number; y: number }) => toScreen(pt, x, y, height, joints.squashX, joints.squashY);
  const head = map({ x: sk.head.x, y: sk.head.y - P.headRy - 16 });
  const lFoot = map({ x: sk.lAnkle.x, y: sk.lAnkle.y + P.footHeight });
  const rFoot = map({ x: sk.rAnkle.x, y: sk.rAnkle.y + P.footHeight });
  const points = [
    ["head", head],
    ["left-foot", lFoot],
    ["right-foot", rFoot],
  ] as const;
  const out: Finding[] = [];
  for (const [label, pt] of points) {
    if (pt.x < 0 || pt.x > FRAME.width || pt.y < 0 || pt.y > FRAME.height) {
      out.push(
        finding(
          "framing",
          "out-of-frame",
          `${placement.name} ${action} ${label} is outside the 1080×1920 frame at (${pt.x.toFixed(0)}, ${pt.y.toFixed(0)})`,
        ),
      );
    }
  }
  return out;
}

const LOOKAT_Y_MIN = 0.4;
const LOOKAT_Y_MAX = 2.2;

export function inspectCameraSource(rigSrc: string, episodeSrc: string): Finding[] {
  const out: Finding[] = [];
  const rig = rigSrc;
  const episode = episodeSrc;
  if (!/\buseLayoutEffect\s*\(/.test(rig)) {
    out.push(finding("framing", "camera-useeffect", "CameraRig must position/lookAt in useLayoutEffect so the first frame is not aimed at the origin (feet/ground)"));
  }
  if (/\buseEffect\s*\(/.test(rig)) {
    out.push(finding("framing", "camera-useeffect", "CameraRig still has useEffect; lookAt on the first paint would point at the ground/sky default"));
  }
  const looks = [...episode.matchAll(/l:\s*\[([^,\]]+),\s*([^,\]]+),\s*([^\]]+)\]/g)];
  if (looks.length === 0) {
    out.push(finding("framing", "camera-lookat", "Episode3D has no camera lookAt keys (l: [x,y,z])", "warn"));
  }
  for (const m of looks) {
    const ly = Number(m[2]);
    if (!Number.isFinite(ly)) continue;
    if (ly < LOOKAT_Y_MIN) {
      out.push(finding("framing", "camera-lookat", `3D camera lookAt y=${ly} points at the ground (need ${LOOKAT_Y_MIN}–${LOOKAT_Y_MAX})`));
    }
    if (ly > LOOKAT_Y_MAX) {
      out.push(finding("framing", "camera-lookat", `3D camera lookAt y=${ly} points at the sky (need ${LOOKAT_Y_MIN}–${LOOKAT_Y_MAX})`));
    }
  }
  return out;
}

export function checkCameraSource(root: string): Finding[] {
  return inspectCameraSource(
    fs.readFileSync(path.join(root, "src/kit/CameraRig.tsx"), "utf8"),
    fs.readFileSync(path.join(root, "src/episodes/Episode3D.tsx"), "utf8"),
  );
}

export function checkTitleCaptionOverlap(): Finding[] {
  // Title lives under the top safe area; captions sit well below it.
  const titleBottom = TITLE_LAYOUT.y + 140;
  if (titleBottom > CAPTION_LAYOUT.y) {
    return [finding("framing", "title-overlap", `Title would overlap captions (${titleBottom} > ${CAPTION_LAYOUT.y})`)];
  }
  if (TITLE_LAYOUT.y < SAFE_AREA.top) {
    return [finding("framing", "title-overlap", `Title y=${TITLE_LAYOUT.y} is in the top safe area`)];
  }
  return [];
}

export function checkFraming(root: string): Finding[] {
  const out: Finding[] = [];
  out.push(...checkCameraSource(root));
  out.push(...checkTitleCaptionOverlap());
  for (const placement of DEFAULT_PLACEMENTS) {
    for (const action of placement.actions) {
      for (const t of [0, 0.2, 0.4, 0.7, 1.0]) {
        out.push(...checkCharacterInFrame(placement, action, t, t));
      }
    }
  }
  return out;
}
