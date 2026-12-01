import React, { useEffect } from "react";
import { useThree } from "@react-three/fiber";

/**
 * Forces shader compilation and a synchronous render pass on mount
 * so the first frame of every <ThreeCanvas> is never black.
 */
export const Warmup: React.FC = () => {
  const { gl, scene, camera } = useThree();

  useEffect(() => {
    gl.compile(scene, camera);
    gl.render(scene, camera);
  }, [gl, scene, camera]);

  return null;
};
