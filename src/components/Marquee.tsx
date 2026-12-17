import { motion, useAnimationFrame, useMotionValue, useScroll, useSpring, useTransform, useVelocity } from 'framer-motion'
import { Asterisk } from 'lucide-react'
import { useRef } from 'react'
import { usePrefersReducedMotion } from '../lib/hooks'

const wrap = (min: number, max: number, v: number) => {
  const range = max - min
  return ((((v - min) % range) + range) % range) + min
}

// Endless ribbon that drifts on its own and surges with scroll speed. Scrolling
// up flips its direction, so the page feels like it has momentum.
export function Marquee({ words, baseVelocity = 3.2, tone = 'acid' }: { words: string[]; baseVelocity?: number; tone?: 'acid' | 'ink' }) {
  const reduced = usePrefersReducedMotion()
  const baseX = useMotionValue(0)
  const { scrollY } = useScroll()
  const velocity = useSpring(useVelocity(scrollY), { damping: 50, stiffness: 400 })
  // Clamped so a fast fling (or a long jump) can't send the ribbon spinning.
  const factor = useTransform(velocity, [-2400, 0, 2400], [-4, 0, 4], { clamp: true })
  const direction = useRef(1)
  const x = useTransform(baseX, (v) => `${wrap(-50, 0, v)}%`)
  const skew = useTransform(velocity, [-3000, 0, 3000], [4, 0, -4], { clamp: true })

  useAnimationFrame((_, delta) => {
    if (reduced) return
    let moveBy = direction.current * -baseVelocity * (delta / 1000)
    const f = factor.get()
    if (f < 0) direction.current = -1
    else if (f > 0) direction.current = 1
    moveBy += direction.current * -baseVelocity * Math.abs(f) * (delta / 1000)
    baseX.set(baseX.get() + moveBy)
  })

  const run = (copy: number) => (
    <span className="marquee-run" key={copy}>
      {[...words, ...words].map((word, i) => (
        <span className="marquee-item" key={`${copy}-${i}`}>
          {word}
          <Asterisk aria-hidden="true" />
        </span>
      ))}
    </span>
  )

  return (
    <div className={`marquee marquee-${tone}`} aria-hidden="true">
      <motion.div className="marquee-track" style={{ x, skewX: reduced ? 0 : skew }}>
        {run(0)}
        {run(1)}
      </motion.div>
    </div>
  )
}
