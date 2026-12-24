// The wave itself, shared by the 3D hand (scene.ts) and the picture of it (index.ts),
// so nobody can tell which one they're looking at.

/** How long one wave takes, in seconds. */
export const WAVE = 2.5;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
export const ease = (t: number) => t * t * (3 - 2 * t);

/** The hand t seconds in: how far it is raised (0 to 1) and how it is turned, in radians, anticlockwise. */
export function waveAt(t: number) {
  const lift = ease(clamp(t / 0.4)) * (1 - ease(clamp((t - WAVE + 0.4) / 0.4)));
  const swing = Math.sin((t - 0.3) * 11) * 0.34 * lift;
  return { lift, swing, turn: swing + lift * LEAN + (1 - lift) * -0.9, size: 0.35 + 0.65 * lift };
}
/** Raised and still, the fingers lean outwards by this much. */
export const LEAN = 0.4;
