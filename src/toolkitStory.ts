/* ---------------------------------------------------------------------------
   The Toolkit's scroll (tp: 0 when the section reaches the top of the screen,
   1 when it lets go). Shared by the DOM (Toolkit.tsx) and the 3D orbit
   (ToolkitCortex.tsx) so the two stay in step. One continuous move, no steps:

   Scroll is 900svh (the section is 1000svh tall):
   0    → .267  the bridge's ripple hands over on top of it          240svh
   .267 → .56   the camera swings slowly round the orbit and up      265svh
   .49  → .78   and swings back the other way, past where it began   260svh
                (the two overlap, so it turns round without stopping)
   .756 → .889  the orbit is pulled into the glass                   120svh
   .811 → .989  the camera goes into the glass, and its light        160svh
                fills the screen: the light Contact opens in
--------------------------------------------------------------------------- */

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

export const TOOLKIT_HEIGHT_SVH = 1000
export const TOOLKIT_SCROLL_SVH = TOOLKIT_HEIGHT_SVH - 100

export const driftOf = (tp: number) => smoothstep(0.267, 0.56, tp) // the first swing
export const returnOf = (tp: number) => smoothstep(0.49, 0.78, tp) // the swing back
export const pullOf = (tp: number) => smoothstep(0.756, 0.889, tp)
export const diveOf = (tp: number) => smoothstep(0.811, 0.989, tp)
export const glowOf = (tp: number) => smoothstep(0.933, 0.989, tp)
export const chromeOf = (tp: number) => 1 - smoothstep(0.72, 0.77, tp) // the title
