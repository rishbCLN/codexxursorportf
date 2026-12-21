/* ---------------------------------------------------------------------------
   MOTION POLICY — the one switch for the OS "reduce motion" setting.

   The site is a motion piece, so by owner's choice it plays in full for
   everyone, including visitors whose system asks for less motion.

   Set RESPECT_REDUCED_MOTION to true to honour that setting again. Everything
   that tones motion down reads from here: the React hook, smooth scrolling,
   framer-motion's MotionConfig, the loader, anchor jumps, and the CSS rules
   scoped under html.reduce-motion (the class is set in main.tsx).
--------------------------------------------------------------------------- */

export const RESPECT_REDUCED_MOTION = false

// A media query that never matches when the setting is ignored.
export const REDUCED_MOTION_QUERY = RESPECT_REDUCED_MOTION ? '(prefers-reduced-motion: reduce)' : 'not all'

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(REDUCED_MOTION_QUERY).matches
