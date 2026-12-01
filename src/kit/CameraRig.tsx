import React, { useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";

export interface CameraKey {
  f: number;
  p: [number, number, number];
  l: [number, number, number];
  mola?: boolean;
}

export interface Tremor {
  f: number;
  dur: number;
  amp: number;
}

export interface CameraRigProps {
  keys: CameraKey[];
  mao?: number;
  tremores?: Tremor[];
  fov?: number;
}

export const CameraRig: React.FC<CameraRigProps> = ({
  keys,
  mao = 0.03,
  tremores = [],
  fov = 42,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { camera } = useThree();

  useLayoutEffect(() => {
    if (camera instanceof THREE.PerspectiveCamera && camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    if (keys.length === 0) return;

    const sorted = [...keys].sort((a, b) => a.f - b.f);
    let prev = sorted[0]!;
    let next = sorted[sorted.length - 1]!;

    for (let i = 0; i < sorted.length; i++) {
      const k = sorted[i]!;
      if (k.f <= frame) prev = k;
      if (k.f >= frame) {
        next = k;
        break;
      }
    }

    let t = 0;
    if (next.f > prev.f) {
      if (next.mola) {
        t = spring({
          frame: frame - prev.f,
          fps,
          config: { damping: 16, stiffness: 120, mass: 0.9 },
          durationInFrames: next.f - prev.f,
        });
      } else {
        t = interpolate(frame, [prev.f, next.f], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
      }
    }

    const px = prev.p[0] + (next.p[0] - prev.p[0]) * t;
    const py = prev.p[1] + (next.p[1] - prev.p[1]) * t;
    const pz = prev.p[2] + (next.p[2] - prev.p[2]) * t;

    const lx = prev.l[0] + (next.l[0] - prev.l[0]) * t;
    const ly = prev.l[1] + (next.l[1] - prev.l[1]) * t;
    const lz = prev.l[2] + (next.l[2] - prev.l[2]) * t;

    // Deterministic handheld sway
    const time = frame / fps;
    const swayX = Math.sin(time * 1.7) * mao;
    const swayY = Math.cos(time * 2.3) * mao * 0.7;

    // Deterministic impact tremors
    let shakeX = 0;
    let shakeY = 0;
    for (const tr of tremores) {
      if (frame >= tr.f && frame <= tr.f + tr.dur) {
        const decay = 1 - (frame - tr.f) / Math.max(1, tr.dur);
        shakeX += Math.sin(frame * 29.3) * tr.amp * decay;
        shakeY += Math.cos(frame * 37.1) * tr.amp * decay;
      }
    }

    camera.position.set(px + swayX + shakeX, py + swayY + shakeY, pz);
    camera.lookAt(lx, ly, lz);
  }, [camera, fov, fps, frame, keys, mao, tremores]);

  return null;
};
