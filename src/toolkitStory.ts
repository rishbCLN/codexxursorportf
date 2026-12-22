/* ---------------------------------------------------------------------------
   The Toolkit's scroll (tp: 0 when the section reaches the top of the screen,
   1 when it lets go). Shared by the DOM (Toolkit.tsx) and the 3D orbit
   (ToolkitCortex.tsx) so the two stay in step. One continuous move, no steps:

   Scroll is 1050svh (the section is 1150svh tall):
   0    → .229  the bridge's wave hands over on top of it            240svh
   .229 → .481  the camera swings slowly round the orbit and up      265svh
   .42  → .669  and swings back the other way, past where it began   260svh
                (the two overlap, so it turns round without stopping)
   .648 → .857  the logos are drawn into the glass, spiralling in    220svh
   .743 → .981  the camera goes into the glass, and its light        250svh
                fills the screen: the light Contact opens in
--------------------------------------------------------------------------- */

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

export const TOOLKIT_HEIGHT_SVH = 1150
export const TOOLKIT_SCROLL_SVH = TOOLKIT_HEIGHT_SVH - 100

export const driftOf = (tp: number) => smoothstep(0.229, 0.481, tp) // the first swing
export const returnOf = (tp: number) => smoothstep(0.42, 0.669, tp) // the swing back
export const pullOf = (tp: number) => smoothstep(0.648, 0.857, tp)
export const diveOf = (tp: number) => smoothstep(0.743, 0.981, tp)
export const glowOf = (tp: number) => smoothstep(0.914, 0.981, tp)
export const chromeOf = (tp: number) => 1 - smoothstep(0.62, 0.66, tp) // the title
