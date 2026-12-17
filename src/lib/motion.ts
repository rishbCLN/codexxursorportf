import type { Easing } from 'framer-motion'

// Motion tokens. One small vocabulary used everywhere so the whole site moves
// with the same physics: a long, confident expo-out for things arriving, a
// symmetric quart for things that cross the screen (curtains, menus), and a
// short quart-out for direct manipulation like hovers.
export const ease = {
  out: [0.16, 1, 0.3, 1] as Easing,
  inOut: [0.76, 0, 0.24, 1] as Easing,
  quart: [0.25, 1, 0.5, 1] as Easing,
}

export const duration = {
  micro: 0.25,
  base: 0.6,
  reveal: 1.1,
  curtain: 1.15,
}

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** Maps v from [a, b] to [0, 1], clamped. */
export const progress = (v: number, a: number, b: number) => clamp01((v - a) / (b - a))
