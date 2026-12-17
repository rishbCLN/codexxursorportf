import type { Easing } from 'framer-motion'

// One motion vocabulary for the whole site: a long, confident expo-out for
// things arriving, a symmetric quart for things that cross the screen
// (curtains, menus), and a short quart-out for direct manipulation.
export const ease = {
  out: [0.16, 1, 0.3, 1] as Easing,
  inOut: [0.76, 0, 0.24, 1] as Easing,
  quart: [0.25, 1, 0.5, 1] as Easing,
}

export const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1]

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
