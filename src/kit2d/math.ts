export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const easeOutBack = (t: number) => {
  const c = 1.70158;
  const x = t - 1;
  return 1 + (c + 1) * x * x * x + c * x * x;
};
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

export function lerpPose<T extends Record<string, number>>(a: T, b: T, t: number): T {
  const out = { ...a };
  for (const k of Object.keys(a) as (keyof T)[]) {
    (out[k] as number) = lerp(a[k] as number, b[k] as number, t);
  }
  return out;
}

/** 0° = straight down in SVG (y grows downward). Positive angles swing to the character's right. */
export function offset(x: number, y: number, length: number, deg: number): [number, number] {
  const r = (deg * Math.PI) / 180;
  return [x + length * Math.sin(r), y + length * Math.cos(r)];
}
