import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion'
import { useEffect, useState } from 'react'
import { site } from '../content'
import { ease } from '../lib/motion'
import { markRevealed } from '../lib/store'
import { Spark } from './Spark'

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms))

function decode(src: string) {
  const img = new Image()
  img.src = src
  return img.decode().catch(() => undefined)
}

function readVisited() {
  try {
    return window.sessionStorage.getItem('rk-visited') === '1'
  } catch {
    return false
  }
}

type Phase = 'loading' | 'leaving' | 'done'

// Counts up while fonts and the hero artwork actually load, then lifts away
// like a curtain. A second visit in the same tab gets a short version.
export function Preloader({ assets }: { assets: string[] }) {
  const reduced = useReducedMotion()
  const [phase, setPhase] = useState<Phase>(reduced ? 'done' : 'loading')
  const count = useMotionValue(0)
  const digits = useTransform(count, (v) => String(Math.round(v)).padStart(3, '0'))
  const bar = useTransform(count, (v) => v / 100)

  useEffect(() => {
    if (reduced) {
      markRevealed()
      return
    }
    let cancelled = false
    const visited = readVisited()
    const started = performance.now()
    const fill = animate(count, 86, { duration: visited ? 0.35 : 1.7, ease: [0.33, 1, 0.68, 1] })
    const ready = Promise.race([Promise.all([document.fonts?.ready, ...assets.map(decode)]), wait(4500)])

    ready.then(async () => {
      const minimum = visited ? 350 : 1600
      await wait(Math.max(0, minimum - (performance.now() - started)))
      if (cancelled) return
      fill.stop()
      await animate(count, 100, { duration: 0.5, ease: ease.out })
      if (cancelled) return
      setPhase('leaving')
      try {
        window.sessionStorage.setItem('rk-visited', '1')
      } catch {
        /* private mode: always play the full intro */
      }
    })

    return () => {
      cancelled = true
      fill.stop()
    }
  }, [assets, count, reduced])

  useEffect(() => {
    if (phase !== 'leaving') return
    // The page starts its entrance while the curtain is still moving, so the
    // two read as one continuous gesture rather than a wait then a reveal.
    const id = window.setTimeout(markRevealed, 420)
    return () => window.clearTimeout(id)
  }, [phase])

  if (phase === 'done') return null
  const leaving = phase === 'leaving'

  return (
    <motion.div
      className="preloader"
      role="status"
      aria-live="polite"
      aria-label="Loading"
      initial={{ clipPath: 'inset(0% 0% 0% 0%)' }}
      animate={leaving ? { clipPath: 'inset(0% 0% 100% 0%)' } : { clipPath: 'inset(0% 0% 0% 0%)' }}
      transition={{ duration: 1.15, ease: ease.inOut, delay: leaving ? 0.32 : 0 }}
      onAnimationComplete={() => leaving && setPhase('done')}
    >
      <motion.div
        className="preloader-inner"
        animate={leaving ? { y: '-12vh' } : { y: 0 }}
        transition={{ duration: 1.15, ease: ease.inOut, delay: 0.32 }}
      >
        <motion.div
          className="preloader-top"
          initial={{ opacity: 0 }}
          animate={{ opacity: leaving ? 0 : 1 }}
          transition={{ duration: 0.6, ease: ease.out }}
        >
          <span>{site.name}</span>
          <span>Portfolio ©{new Date().getFullYear()}</span>
        </motion.div>

        <motion.div
          className="preloader-mark"
          initial={{ opacity: 0, scale: 0.6, rotate: -90 }}
          animate={leaving ? { opacity: 0, scale: 1.8, rotate: 45 } : { opacity: 1, scale: 1, rotate: 0 }}
          transition={{ duration: leaving ? 0.6 : 1.2, ease: ease.out }}
        >
          <Spark size={28} />
        </motion.div>

        <div className="preloader-bottom">
          <span className="preloader-count-mask">
            <motion.span
              className="preloader-count"
              animate={leaving ? { y: '-105%' } : { y: '0%' }}
              transition={{ duration: 0.6, ease: ease.inOut }}
            >
              {digits}
            </motion.span>
          </span>
          <motion.span
            className="preloader-caption"
            initial={{ opacity: 0 }}
            animate={{ opacity: leaving ? 0 : 1 }}
            transition={{ duration: 0.5 }}
          >
            {site.role} · {site.location.city}
          </motion.span>
        </div>
        <motion.span className="preloader-bar" style={{ scaleX: bar }} />
      </motion.div>
    </motion.div>
  )
}
