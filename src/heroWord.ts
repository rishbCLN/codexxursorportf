/*
  Shared state between the PORTFOLIO word (DOM, eager bundle) and the sonic
  ring (WebGL, lazy chunk). The ring is the word's second O: it sits in the
  slot the word leaves for it, then leaves for the hands as you scroll.

  Keep this file free of three / R3F imports so it stays in the main chunk.
*/

// 0 -> 1 as the ring arrives in its slot after the loader lifts.
export const ringIntro = { value: 0 }

// The empty cell in the word the ring sits in.
export const RING_SLOT_SELECTOR = '.hw-slot'

// Scroll progress over which the ring leaves its slot for the fingertips.
// The hands meet at 0.46 (see SonicRing), so the ring is waiting for them.
export const RING_LEAVE: readonly [number, number] = [0.02, 0.3]
