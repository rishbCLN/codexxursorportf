/* ---------------------------------------------------------------------------
   The Toolkit's scroll (tp: 0 when the section reaches the top of the screen,
   1 when it lets go). Shared by the DOM (Toolkit.tsx) and the 3D orbit
   (ToolkitCortex.tsx) so the two stay in step. One continuous move, no steps:

   Scroll is 500svh (the section is 600svh tall):
   0    → .28   the bridge from Notes hands over on top of it     140svh
   .28  → .66   the camera drifts slowly round the orbit and up   190svh
   .6   → .8    the orbit is pulled into the glass                100svh
   .7   → .99   the camera goes into the glass, and its light     145svh
                fills the screen: the light Contact opens in
--------------------------------------------------------------------------- */

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

export const TOOLKIT_HEIGHT_SVH = 600

export const driftOf = (tp: number) => smoothstep(0.28, 0.66, tp)
export const pullOf = (tp: number) => smoothstep(0.6, 0.8, tp)
export const diveOf = (tp: number) => smoothstep(0.7, 0.99, tp)
export const glowOf = (tp: number) => smoothstep(0.88, 0.99, tp)
export const chromeOf = (tp: number) => 1 - smoothstep(0.6, 0.68, tp) // title and index
