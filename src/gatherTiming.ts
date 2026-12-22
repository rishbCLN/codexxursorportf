// When each part of the Notes-to-Toolkit bridge happens, as fractions of its
// scroll (540svh: the section is 640svh tall). Shared by the section
// (captions) and the drawing (GatherScene). The Toolkit pins behind the bridge
// at .74 (the bridge overlaps it by 240svh), so the hand-over runs while both
// are pinned: a ring of light spreads out from the glass, and inside it the
// flat drawing gives way to the real 3D orbit.
//
//   gather   the ink pulls into one drop          120svh
//   glass    it clears into glass                  70svh
//   orbit    the tools are thrown into orbit      180svh
//   hand     flat to 3D, ring by ring             120svh
export const G = {
  gather: [0.02, 0.222],
  glass: [0.194, 0.324],
  orbit: [0.306, 0.639],
  hand: [0.76, 0.98],
}
