/* ---------------------------------------------------------------------------
   The Toolkit's scroll (tp: 0 when the section reaches the top of the screen,
   1 when it lets go). Shared by the DOM (Toolkit.tsx) and the 3D orbit
   (ToolkitCortex.tsx) so the two stay in step. One continuous move, no steps:

   0    → .38   the bridge from Notes hands over on top of it (Gather)
   .38  → .84   the camera drifts slowly round the orbit and up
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

export const driftOf = (tp: number) => smoothstep(0.38, 0.84, tp)
export const pullOf = (tp: number) => smoothstep(0.78, 0.9, tp)
export const diveOf = (tp: number) => smoothstep(0.84, 0.99, tp)
export const glowOf = (tp: number) => smoothstep(0.9, 0.99, tp)
export const chromeOf = (tp: number) => 1 - smoothstep(0.77, 0.83, tp) // title and index
