// When each part of the Notes-to-Toolkit bridge happens, as fractions of its
// scroll (760svh: the section is 860svh tall). Shared by the section
// (captions), the flat drawing (GatherScene) and the 3D orbit (ToolkitCortex).
// The Toolkit pins behind the bridge at PIN (the bridge overlaps it by
// 340svh), so the hand-over runs while both are pinned: a ripple spreads out
// from the glass, and as its front passes each logo the flat drawing gives
// way to the real 3D orbit underneath, the logo swelling from flat to solid.
//
//   gather   the ink pulls into one drop          110svh
//   glass    it clears into glass                  70svh
//   orbit    the tools come out, one by one       280svh
//   hand     the wave, flat to 3D                 230svh
export const GATHER_SCROLL_SVH = 760
export const PIN = 520 / GATHER_SCROLL_SVH // the Toolkit reaches the top here
export const G = {
  gather: [0.0142, 0.158],
  glass: [0.138, 0.23],
  orbit: [0.217, 0.586],
  hand: [PIN, 0.984],
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const handOf = (p: number) => smooth(G.hand[0], G.hand[1], p)
// The same, from the Toolkit's own scroll (tp, over toolkitScrollSvh).
export const handAtToolkit = (tp: number, toolkitScrollSvh: number) => handOf(PIN + (tp * toolkitScrollSvh) / GATHER_SCROLL_SVH)

// The ripple, in screen pixels, for a stage w × h whose glass has radius
// sphereR px at its centre. lambda is the spacing of its rings; the front
// travels out at an even pace so every logo gets the same moment.
export const rippleLambda = (w: number, h: number) => Math.max(18, Math.min(w, h) * 0.055)
export function rippleFront(hand: number, sphereR: number, w: number, h: number) {
  if (hand <= 0) return 0
  const cover = Math.hypot(w / 2, h / 2)
  return sphereR * 0.85 + (cover * 1.05 + rippleLambda(w, h) * 4 - sphereR * 0.85) * hand
}
