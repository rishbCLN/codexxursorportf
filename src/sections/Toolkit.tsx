import { motion, useScroll, useTransform } from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { SectionTag } from '../components/SectionTag'
import { SplitWords } from '../components/SplitWords'
import { sections } from '../content'
import SceneBoundary from '../SceneBoundary'
import { TOOLKIT_CLUSTERS } from '../toolkitData'
import { TOOLKIT_HEIGHT_SVH, chromeOf, focusOf, focusing, glowOf } from '../toolkitStory'
import { useLatchedScene } from '../useNearViewport'
import { useSmoothed } from '../useSmoothed'

const ToolkitCortex = lazy(() => import('../ToolkitCortex'))

/* ---------------------------------------------------------------------------
   TOOLKIT — every tool's logo in orbit round a glass sphere, pinned while you
   scroll (beats in toolkitStory.ts):

   - The bridge from Notes hands over on top of it.
   - Each group of tools comes forward in turn: its ring of logos grows and
     glows, the glass takes its colour, its line in the index lights up.
   - The orbit is pulled into the glass, the camera follows it in, and the
     glass's light fills the screen. The Contact section opens in that light.
--------------------------------------------------------------------------- */

export function Toolkit() {
  const ref = useRef<HTMLElement | null>(null)
  const [sceneRef, sceneMounted, sceneVisible] = useLatchedScene<HTMLElement>()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const tp = useSmoothed(scrollYProgress, 90)

  const setRefs = useCallback(
    (node: HTMLElement | null) => {
      ref.current = node
      ;(sceneRef as { current: HTMLElement | null }).current = node
    },
    [sceneRef],
  )

  // On touch there's no hover cursor to knock the logos about with.
  const [coarse, setCoarse] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(hover: none), (pointer: coarse)')
    const sync = () => setCoarse(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  const chrome = useTransform(tp, chromeOf)
  const glow = useTransform(tp, glowOf)

  return (
    <section className="technology-section" id="toolkit" ref={setRefs} style={{ height: `${TOOLKIT_HEIGHT_SVH}svh` }}>
      <div className="toolkit-stage">
        {sceneMounted && (
          <SceneBoundary label="ToolkitCortex" fallback={<div className="toolkit-canvas toolkit-poster" aria-hidden="true" />}>
            <Suspense fallback={null}>
              <ToolkitCortex progress={tp} coarse={coarse} active={sceneVisible} />
            </Suspense>
          </SceneBoundary>
        )}

        <motion.div className="toolkit-head" style={{ opacity: chrome }}>
          <SectionTag>{sections.toolkit}</SectionTag>
          <SplitWords as="h2" parts={['What I', { text: 'work with.', className: 'is-serif' }]} />
        </motion.div>

        <motion.dl className="toolkit-index" style={{ opacity: chrome }}>
          {TOOLKIT_CLUSTERS.map((cluster, c) => (
            <Group key={cluster.name} c={c} tp={tp} />
          ))}
        </motion.dl>

        {/* the glass's light, filling the screen as the camera goes in */}
        <motion.div className="toolkit-glow" style={{ opacity: glow }} aria-hidden="true" />
      </div>
    </section>
  )
}

function Group({ c, tp }: { c: number; tp: MotionValue<number> }) {
  const cluster = TOOLKIT_CLUSTERS[c]
  const opacity = useTransform(tp, (x) => 1 - focusing(x) * (1 - focusOf(x, c)) * 0.66)
  const lift = useTransform(tp, (x) => -focusOf(x, c) * 6)
  const rule = useTransform(tp, (x) => focusOf(x, c))
  return (
    <motion.div className="toolkit-index-group" style={{ opacity, y: lift, ['--cluster' as string]: cluster.accent }}>
      <motion.i className="toolkit-index-rule" style={{ scaleX: rule }} />
      <dt>{cluster.name}</dt>
      <dd>{cluster.items.map((tool) => tool.name).join(', ')}</dd>
    </motion.div>
  )
}
