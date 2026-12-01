import React, { useLayoutEffect, useMemo } from "react";
import { useLoader } from "@react-three/fiber";
import { staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";

export interface Seg {
  clip: string;
  de: number;
  ate: number;
  fade?: number;
  loop?: boolean;
  vel?: number;
  offset?: number;
  mascara?: "superior" | "inferior";
}

export interface PersonagemVisual {
  skin?: string;
  hoodie?: string;
  pants?: string;
  shoes?: string;
  hairModel?: "Hair_SimpleParted.gltf" | "Hair_Buzzed.gltf";
  hairColor?: string;
  headScale?: number;
  jerseyNumber?: number;
}

export interface PersonagemProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  visual?: PersonagemVisual;
  segs: Seg[];
  blink?: number;
  wideEyes?: number;
  mouth?: number;
  lookYaw?: number;
  lookPitch?: number;
}

export interface ActiveTrack {
  seg: Seg;
  weight: number;
  time: number;
}

/**
 * Deterministic animation track evaluator with linear crossfades.
 */
export function trilha(frame: number, fps: number, segs: Seg[]): ActiveTrack[] {
  const active: ActiveTrack[] = [];
  for (const seg of segs) {
    const fade = seg.fade ?? 6;
    if (frame < seg.de || frame > seg.ate) continue;

    let weight = 1;
    if (fade > 0 && seg.de > 0 && frame < seg.de + fade) {
      weight = (frame - seg.de) / fade;
    } else if (fade > 0 && frame > seg.ate - fade) {
      weight = (seg.ate - frame) / fade;
    }
    const localFrames = Math.max(0, frame - seg.de);
    const vel = seg.vel ?? 1;
    const offset = seg.offset ?? 0;
    const time = (localFrames / fps) * vel + offset;
    active.push({ seg, weight: Math.max(0, Math.min(1, weight)), time });
  }
  if (active.length === 1) {
    active[0]!.weight = 1;
  } else if (active.length > 1) {
    const sum = active.reduce((acc, a) => acc + a.weight, 0);
    if (sum > 0) {
      for (const a of active) a.weight /= sum;
    } else {
      active[0]!.weight = 1;
    }
  }
  return active;
}

export const ACTION_TO_CLIP: Record<string, string> = {
  idle: "Idle_Loop",
  walk: "Walk_Loop",
  jog: "Jog_Fwd_Loop",
  sprint: "Sprint_Loop",
  talk: "Idle_Talking_Loop",
  torch: "Idle_Torch_Loop",
  sit: "Sitting_Idle_Loop",
};

const UPPER_BONE_RE = /spine|chest|neck|head|shoulder|arm|hand|clavicle/i;
const LOWER_BONE_RE = /hips|pelvis|thigh|leg|foot|toe|calf|shin/i;

function applyClothingShader(
  material: THREE.MeshStandardMaterial,
  skinHex: string,
  hoodieHex: string,
  pantsHex: string,
  shoesHex: string,
) {
  const skin = new THREE.Color(skinHex);
  const hoodie = new THREE.Color(hoodieHex);
  const pants = new THREE.Color(pantsHex);
  const shoes = new THREE.Color(shoesHex);

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSkin = { value: skin };
    shader.uniforms.uHoodie = { value: hoodie };
    shader.uniforms.uPants = { value: pants };
    shader.uniforms.uShoes = { value: shoes };

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
         varying vec3 vLocalPos;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vLocalPos = position;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
         uniform vec3 uSkin;
         uniform vec3 uHoodie;
         uniform vec3 uPants;
         uniform vec3 uShoes;
         varying vec3 vLocalPos;`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
         vec3 cloth = uSkin;
         float collarY = 1.62 - 0.14 * exp(-(vLocalPos.x * vLocalPos.x) * 95.0);
         if (abs(vLocalPos.x) > 0.72) {
           cloth = uSkin;
         } else if (vLocalPos.y < 0.14) {
           cloth = uShoes;
         } else if (vLocalPos.y < 0.92) {
           cloth = uPants;
         } else if (vLocalPos.y < collarY) {
           cloth = uHoodie;
         }
         diffuseColor.rgb = cloth;`,
      );
  };
  material.needsUpdate = true;
}

export const Personagem: React.FC<PersonagemProps> = ({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  visual = {},
  segs,
  blink = 0,
  wideEyes = 0,
  mouth = 0,
  lookYaw = 0,
  lookPitch = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const skinHex = visual.skin ?? "#c68642";
  const hoodieHex = visual.hoodie ?? "#1d3557";
  const pantsHex = visual.pants ?? "#1f242d";
  const shoesHex = visual.shoes ?? "#e5e5e5";
  const hairFile = visual.hairModel ?? "Hair_SimpleParted.gltf";
  const hairHex = visual.hairColor ?? "#1a1412";
  const headScale = visual.headScale ?? 1;

  const bodyGltf = useLoader(GLTFLoader, staticFile("models/hero/Superhero_Male_FullBody.gltf"));
  const hairGltf = useLoader(GLTFLoader, staticFile(`models/hero/${hairFile}`));
  const animGltf = useLoader(GLTFLoader, staticFile("anims/UAL1_Standard.glb"));

  const root = useMemo(() => {
    const clonedBody = cloneSkinned(bodyGltf.scene);
    const clonedHair = cloneSkinned(hairGltf.scene);

    let bodySkeleton: THREE.Skeleton | null = null;
    clonedBody.traverse((obj) => {
      if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
        const sm = obj as THREE.SkinnedMesh;
        sm.castShadow = true;
        sm.receiveShadow = true;
        bodySkeleton = sm.skeleton;

        const origMat = Array.isArray(sm.material) ? sm.material[0] : sm.material;
        const stdOrig = origMat instanceof THREE.MeshStandardMaterial ? origMat : undefined;
        const matName = stdOrig?.name ?? "";

        if (matName === "MI_Eyes" || /^eyes?$/i.test(sm.name)) {
          if (stdOrig) {
            const eyeMat = stdOrig.clone();
            eyeMat.roughness = 0.22;
            eyeMat.metalness = 0.05;
            sm.material = eyeMat;
          }
          return;
        }

        if (matName === "MI_Hair_1" || /eyebrow|brow/i.test(sm.name)) {
          sm.material = new THREE.MeshStandardMaterial({
            color: new THREE.Color(hairHex),
            roughness: 0.9,
            metalness: 0,
            side: THREE.DoubleSide,
          });
          return;
        }

        const mat = new THREE.MeshStandardMaterial({
          roughness: 0.72,
          metalness: 0.05,
          normalMap: stdOrig?.normalMap ?? null,
          normalScale: new THREE.Vector2(0.55, 0.55),
        });
        applyClothingShader(mat, skinHex, hoodieHex, pantsHex, shoesHex);
        sm.material = mat;
      }
    });

    // Re-bind hair to body skeleton so it follows head animations without offset
    clonedHair.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.material = new THREE.MeshStandardMaterial({
          color: new THREE.Color(hairHex),
          roughness: 0.85,
        });
        if ((mesh as THREE.SkinnedMesh).isSkinnedMesh && bodySkeleton) {
          const skinned = mesh as THREE.SkinnedMesh;
          skinned.bind(bodySkeleton, skinned.bindMatrix);
        }
      }
    });

    const group = new THREE.Group();
    group.add(clonedBody);
    group.add(clonedHair);
    return group;
  }, [bodyGltf.scene, hairGltf.scene, hairHex, hoodieHex, pantsHex, shoesHex, skinHex]);

  const { mixer, actionsMap } = useMemo(() => {
    const m = new THREE.AnimationMixer(root);
    const map = new Map<string, THREE.AnimationAction>();
    for (const clip of animGltf.animations) {
      map.set(clip.name, m.clipAction(clip));
    }
    return { mixer: m, actionsMap: map };
  }, [animGltf.animations, root]);

  // Pose synchronously in useLayoutEffect so Remotion frames & Warmup never capture an unposed T-pose
  useLayoutEffect(() => {
    const tracks = trilha(frame, fps, segs);

    for (const action of actionsMap.values()) {
      action.enabled = false;
      action.setEffectiveWeight(0);
    }

    for (const tr of tracks) {
      const clipName = ACTION_TO_CLIP[tr.seg.clip] ?? tr.seg.clip;
      const action = actionsMap.get(clipName) ?? actionsMap.get("Idle_Loop");
      if (!action) continue;
      action.enabled = true;
      action.setLoop(tr.seg.loop === false ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
      action.setEffectiveWeight(tr.weight);
      action.play();
      const clipDur = Math.max(0.01, action.getClip().duration);
      action.time = tr.seg.loop === false ? Math.min(tr.time, clipDur) : tr.time % clipDur;

      // Optional upper/lower mask filtering on bone tracks
      if (tr.seg.mascara) {
        const re = tr.seg.mascara === "superior" ? UPPER_BONE_RE : LOWER_BONE_RE;
        for (const binding of (action as unknown as { _propertyBindings?: Array<{ binding?: { node?: { name?: string } } }> })._propertyBindings ?? []) {
          const boneName = binding?.binding?.node?.name ?? "";
          if (boneName && !re.test(boneName)) {
            action.setEffectiveWeight(tr.weight * 0.15);
          }
        }
      }
    }

    mixer.update(0);

    // Apply head scale, look direction, blink, wideEyes, and mouth lip-sync
    root.traverse((obj) => {
      if (obj.name.toLowerCase().includes("head")) {
        obj.scale.set(headScale, headScale, headScale);
        obj.rotation.y += lookYaw;
        obj.rotation.x += lookPitch;
      }
      if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
        const sm = obj as THREE.SkinnedMesh;
        const dict = sm.morphTargetDictionary;
        const infl = sm.morphTargetInfluences;
        if (dict && infl) {
          if (dict["MouthOpen"] !== undefined) infl[dict["MouthOpen"]] = mouth;
          if (dict["Blink"] !== undefined) infl[dict["Blink"]] = blink;
          if (dict["WideEyes"] !== undefined) infl[dict["WideEyes"]] = wideEyes;
        }
      }
    });
  }, [actionsMap, blink, fps, frame, headScale, lookPitch, lookYaw, mixer, mouth, root, segs, wideEyes]);

  return <primitive object={root} position={position} rotation={rotation} />;
};
