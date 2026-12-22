import { motion, useScroll, useTransform } from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import { lazy, Suspense, useCallback, useRef } from 'react'
import { usePrefersReducedMotion } from '../lib/hooks'
import SceneBoundary from '../SceneBoundary'
import { useLatchedScene, useLowPower } from '../useNearViewport'
import { useSmoothed } from '../useSmoothed'

const EmergenceField = lazy(() => import('../EmergenceField'))

// Mirrors BEATS in EmergenceField (kept here so the HUD doesn't pull in three).
const ACTS = [
  { name: 'Ignition', from: 0.04, to: 0.22 },
  { name: 'Drift', from: 0.22, to: 0.45 },
  { name: 'Form', from: 0.45, to: 0.74 },
  { name: 'Fade', from: 0.74, to: 1 },
] as const

// The other side of the warp. A pinned stretch of black where a point of light
// ignites, swirls, writes a word, and lets it drift away into the dark.
export function Emergence() {
  const reduced = usePrefersReducedMotion()
  const lowPower = useLowPower()
  const [sceneRef, mounted, visible] = useLatchedScene<HTMLElement>()
  const ref = useRef<HTMLElement | null>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const progress = useSmoothed(scrollYProgress, 80)

  const setRefs = useCallback(
    (node: HTMLElement | null) => {
      ref.current = node
      ;(sceneRef as { current: HTMLElement | null }).current = node
    },
    [sceneRef],
  )

  if (reduced) {
    return (
      // The ref stays attached here too: useScroll above needs its target in
      // the page, and throws if it isn't (that was the crash with reduced motion).
      <section className="emerge is-still" ref={setRefs} aria-label="Hello">
        <p className="emerge-still-word">hello.</p>
        <p className="emerge-caption is-still">You made it through. I'm Rishabh, and this is what I do.</p>
      </section>
    )
  }

  return (
    <section className="emerge" ref={setRefs} aria-label="Hello">
      <div className="emerge-stage">
        <Backdrop progress={progress} />
        {mounted && (
          <SceneBoundary label="Emergence">
            <Suspense fallback={null}>
              <EmergenceField progress={progress} active={visible} lowPower={lowPower} />
            </Suspense>
          </SceneBoundary>
        )}
        <h2 className="sr-only">hello.</h2>
        <Caption progress={progress} />
        <Acts progress={progress} />
      </div>
    </section>
  )
}

// One even black behind the whole scene. It switches on the moment the stage
// pins (the hero above is already black then), so the hero's edge never shows
// as a band while it scrolls away, and it eases to the page colour at the very
// end so the hand-over to About has no seam either.
function Backdrop({ progress }: { progress: MotionValue<number> }) {
  const opacity = useTransform(progress, [0, 0.004], [0, 1])
  const backgroundColor = useTransform(progress, [0.93, 1], ['#000000', '#050505'])
  return <motion.div className="emerge-backdrop" aria-hidden="true" style={{ opacity, backgroundColor }} />
}

function Caption({ progress }: { progress: MotionValue<number> }) {
  const opacity = useTransform(progress, [0.61, 0.66, 0.74, 0.8], [0, 1, 1, 0])
  const y = useTransform(progress, [0.61, 0.66, 0.74, 0.8], [14, 0, 0, -10])
  const clip = useTransform(progress, [0.61, 0.69], ['inset(0 100% 0 0)', 'inset(0 0% 0 0)'])
  return (
    <motion.p className="emerge-caption" style={{ opacity, y, clipPath: clip }}>
      You made it through. I'm Rishabh, and this is what I do.
    </motion.p>
  )
}

// Where you are in the sequence.
function Acts({ progress }: { progress: MotionValue<number> }) {
  const opacity = useTransform(progress, [0.02, 0.07, 0.92, 0.98], [0, 1, 1, 0])
  const bar = useTransform(progress, [0.05, 0.95], [0, 1], { clamp: true })
  return (
    <motion.div className="emerge-acts" style={{ opacity }}>
      <ol>
        {ACTS.map((act, i) => (
          <Act key={act.name} index={i} act={act} progress={progress} />
        ))}
      </ol>
      <div className="emerge-bar">
        <motion.span style={{ scaleX: bar }} />
      </div>
    </motion.div>
  )
}

function Act({ index, act, progress }: { index: number; act: (typeof ACTS)[number]; progress: MotionValue<number> }) {
  const on = useTransform(progress, [act.from - 0.02, act.from, act.to - 0.01, act.to + 0.01], [0, 1, 1, index === ACTS.length - 1 ? 1 : 0], { clamp: true })
  const color = useTransform(on, [0, 1], ['rgba(143, 140, 131, 0.55)', 'rgba(231, 182, 92, 1)'])
  return (
    <motion.li style={{ color }}>
      <span className="emerge-act-no">{String(index + 1).padStart(2, '0')}</span>
      {act.name}
    </motion.li>
  )
}
