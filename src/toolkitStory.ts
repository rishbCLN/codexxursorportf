/* ---------------------------------------------------------------------------
   The Toolkit's scroll, beat by beat (tp: 0 when the section reaches the top
   of the screen, 1 when it lets go). Shared by the DOM (Toolkit.tsx) and the
   3D orbit (ToolkitCortex.tsx) so the two stay in step.

   0    → .38   the bridge from Notes hands over on top of it (Gather)
   .42  → .78   each ring in turn comes forward: its logos grow and glow, the
                glass takes its colour, its line in the index lights up
   .78  → .9    the orbit is pulled into the glass
   .84  → .99   the camera goes into the glass, and its light fills the
                screen: the light the Contact section opens in
--------------------------------------------------------------------------- */

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

export const TOOLKIT_HEIGHT_SVH = 360

const FOCUS_AT = [0.47, 0.56, 0.65, 0.74]
// How far forward ring c is (0..1).
export function focusOf(tp: number, c: number) {
  return 1 - smoothstep(0.03, 0.055, Math.abs(tp - FOCUS_AT[c]))
}
// Whether any ring is being shown on its own (dims the rest).
export function focusing(tp: number) {
  return smoothstep(0.4, 0.44, tp) * (1 - smoothstep(0.76, 0.8, tp))
}
export const pullOf = (tp: number) => smoothstep(0.78, 0.9, tp)
export const diveOf = (tp: number) => smoothstep(0.84, 0.99, tp)
export const glowOf = (tp: number) => smoothstep(0.9, 0.99, tp)
export const chromeOf = (tp: number) => 1 - smoothstep(0.77, 0.83, tp) // title and index
