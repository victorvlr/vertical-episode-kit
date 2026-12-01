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
}

export const PostFX: React.FC<PostFXProps> = ({
  qualidade = "rapida",
  bloomIntensity = 0.45,
  focusDistance = 0.02,
}) => {
  const isFast = qualidade === "rapida";

  return (
    <EffectComposer multisampling={isFast ? 0 : 4}>
      <DepthOfField
        focusDistance={focusDistance}
        focalLength={0.04}
        bokehScale={isFast ? 1.6 : 2.8}
        height={isFast ? 360 : 720}
      />
      <Bloom
        mipmapBlur
        luminanceThreshold={0.85}
        intensity={bloomIntensity}
      />
      <Vignette eskil={false} offset={0.22} darkness={0.62} />
      <Noise opacity={0.035} blendFunction={BlendFunction.OVERLAY} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
};
