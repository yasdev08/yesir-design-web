export const FPS = 30;
export const W = 1080;
export const H = 1920;
/** Meta safe zones for 9:16: keep text between these Y values. */
export const SAFE_TOP = 250;
export const SAFE_BOTTOM = H - 400; // 1520

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
/** cubic-bezier(.22,1,.36,1) — brand easing, approximated. */
export const ease = (x: number) => 1 - Math.pow(1 - clamp01(x), 3.4);

/** Piecewise-linear map of time → value from [time, value] pairs. */
export function track(t: number, pts: [number, number][]) {
  if (t <= pts[0][0]) return pts[0][1];
  for (let i = 0; i < pts.length - 1; i++) {
    const [t0, v0] = pts[i];
    const [t1, v1] = pts[i + 1];
    if (t <= t1) return v0 + (v1 - v0) * ((t - t0) / (t1 - t0));
  }
  return pts[pts.length - 1][1];
}
