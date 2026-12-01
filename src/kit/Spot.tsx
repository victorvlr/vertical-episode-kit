import React, { useEffect, useMemo } from "react";
import * as THREE from "three";

export interface SpotProps {
  position: [number, number, number];
  target: [number, number, number];
  intensity?: number;
  color?: string;
  angle?: number;
  penumbra?: number;
  distance?: number;
  castShadow?: boolean;
  shadowMapSize?: number;
}

/**
 * SpotLight with a mounted Object3D target (in R3F, target-position alone aims at the origin).
 */
export const Spot: React.FC<SpotProps> = ({
  position,
  target,
  intensity = 4,
  color = "#ffffff",
  angle = 0.55,
  penumbra = 0.45,
  distance = 25,
  castShadow = false,
  shadowMapSize = 1024,
}) => {
  const targetObj = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    targetObj.position.set(target[0], target[1], target[2]);
    targetObj.updateMatrixWorld();
  }, [target, targetObj]);

  return (
    <>
      <primitive object={targetObj} />
      <spotLight
        position={position}
        target={targetObj}
        intensity={intensity}
        color={color}
        angle={angle}
        penumbra={penumbra}
        distance={distance}
        castShadow={castShadow}
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-bias={-0.0005}
      />
    </>
  );
};
