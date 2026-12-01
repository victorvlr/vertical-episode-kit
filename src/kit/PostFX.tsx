import React from "react";
import {
  Bloom,
  DepthOfField,
  EffectComposer,
  Noise,
  ToneMapping,
  Vignette,
} from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode } from "postprocessing";

export type Qualidade = "rapida" | "alta";

export interface PostFXProps {
  qualidade?: Qualidade;
  bloomIntensity?: number;
  focusDistance?: number;
  focusTarget?: [number, number, number];
  vignetteDarkness?: number;
}

export const PostFX: React.FC<PostFXProps> = ({
  qualidade = "rapida",
  bloomIntensity = 0.5,
  focusDistance = 0.02,
  focusTarget = [0, 1.45, 0],
  vignetteDarkness = 0.56,
}) => {
  const isFast = qualidade === "rapida";

  return (
    <EffectComposer multisampling={isFast ? 0 : 4}>
      <DepthOfField
        target={focusTarget}
        focusDistance={focusDistance}
        focalLength={0.02}
        bokehScale={isFast ? 1.2 : 1.8}
        height={isFast ? 360 : 720}
      />
      <Bloom
        mipmapBlur
        luminanceThreshold={0.78}
        intensity={bloomIntensity}
      />
      <Vignette eskil={false} offset={0.22} darkness={vignetteDarkness} />
      <Noise opacity={0.04} blendFunction={BlendFunction.OVERLAY} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
};
