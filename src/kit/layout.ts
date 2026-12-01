/** Locked frame and mix constants used by the UI and by the quality gates. */
export const FRAME = { width: 1080, height: 1920, fps: 30 } as const;

export const SAFE_AREA = {
  top: 150,
  bottom: 250,
  left: 60,
  right: 60,
} as const;

export const CAPTION_LAYOUT = {
  y: 1250,
  fontSize: 78,
  lineHeight: 1.15,
  strokePx: 5,
  padXRatio: 0.22,
  gapPx: 24,
  maxWidth: 960,
} as const;

export const TITLE_LAYOUT = {
  y: 170, // must stay >= SAFE_AREA.top
} as const;

export const AUDIO_MIX = {
  narration: 1.0,
  music: 0.16,
} as const;

export const NARRATION_TARGET_SEC = { min: 70, max: 90 } as const;

export const REQUIRED_3D_ASSETS = [
  "public/models/hero/Superhero_Male_FullBody.gltf",
  "public/anims/UAL1_Standard.glb",
] as const;
