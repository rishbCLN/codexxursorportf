import { useAnimationFrame, useMotionValue } from 'framer-motion'
import type { MotionValue } from 'framer-motion'

// Touch screens scroll natively, already smooth, and the browser moves pinned
// (sticky) stages on its own thread. Smoothing on top of that only makes the
// drawn scene trail the page by a fraction of a second, which on a fast swipe
// shows as a stage arriving or leaving half drawn over the next one. So on
// touch the scroll is used as it comes.
const TOUCH =
  typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches

// Monotonic exponential smoothing for a scroll-driven MotionValue. Unlike a
// spring, it eases toward the target WITHOUT ever overshooting, so when the
// scroll stops OR reverses the value glides to rest instead of springing past
// and snapping back. That backward correction is exactly the "jerk a few frames
// back" shudder a spring produces the instant a swipe reverses direction — and
// a first-order lag has no velocity term, so it physically cannot overshoot.
// tauMs is the feel dial (smaller = snappier). Wheel and trackpad only.
export function useSmoothed(source: MotionValue<number>, tauMs = 80) {
  const out = useMotionValue(source.get())
  useAnimationFrame((_, delta) => {
    if (TOUCH) return
    const target = source.get()
    const cur = out.get()
    // Snap + stop churning once we're effectively at rest (0.00005 progress is
    // sub-pixel here), so we don't thrash subscribers every idle frame.
    if (Math.abs(target - cur) < 0.00005) {
      if (cur !== target) out.set(target)
      return
    }
    const alpha = 1 - Math.exp(-delta / tauMs)
    out.set(cur + (target - cur) * alpha)
  })
  return TOUCH ? source : out
}
