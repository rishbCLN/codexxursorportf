import { motion, useMotionValueEvent, useScroll, useTransform } from 'framer-motion'
import { lazy, Suspense, useCallback, useEffect, useRef } from 'react'
import { projects } from '../content'
import SceneBoundary from '../SceneBoundary'
import { useLatchedScene, useLowPower } from '../useNearViewport'
import { useSmoothed } from '../useSmoothed'
import { WorkEndOverlay } from './Work'

const WorkToNotesScene = lazy(() => import('../WorkToNotesScene'))

/* ---------------------------------------------------------------------------
   LEAVES — Work to Notes. "Turn over a new leaf."

   Work ends at the summit, on a gold laurel. Notes is written on paper. The
   bridge between them takes the word literally:

   1. It opens on Work's last frame exactly (the same scene, held at the
      summit, with the summit copy on top), so the hand-over can't be seen.
   2. The copy fades and a wind gets up: the laurel's leaves let go one by one,
      tumble out and up, and the camera tilts up after them.
   3. In the air each gold leaf turns into a leaf of paper.
   4. The paper leaves come streaming at the screen. The first one lands flat
      across it, and the screen is paper: the first sheet of Notes.

   Work and Notes themselves are untouched. The bridge overlaps Work's last
   screen (negative margin) and only shows from the exact moment Work lets go.
--------------------------------------------------------------------------- */

export function Leaves() {
  const n = projects.length
  const lowPower = useLowPower()
  const [sceneRef, mounted, visible] = useLatchedScene<HTMLElement>()
  const ref = useRef<HTMLElement | null>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const p = useSmoothed(scrollYProgress, 90)

  const setRefs = useCallback(
    (node: HTMLElement | null) => {
      ref.current = node
      ;(sceneRef as { current: HTMLElement | null }).current = node
    },
    [sceneRef],
  )

  // Raw scroll, not smoothed: the bridge appears the instant Work lets go.
  const stageOpacity = useTransform(scrollYProgress, (r) => (r <= 0.0005 ? 0 : 1))
  const workCopy = useTransform(p, [0.03, 0.13], [1, 0])
  const line1 = useTransform(p, [0.18, 0.26, 0.44, 0.52], [0, 1, 1, 0])
  const line2 = useTransform(p, [0.5, 0.58, 0.74, 0.8], [0, 1, 1, 0])
  const line1y = useTransform(p, [0.18, 0.52], [18, -18])
  const line2y = useTransform(p, [0.5, 0.8], [18, -18])
  const paper = useTransform(p, [0.86, 0.95], [0, 1])

  // Once the screen is paper, the header turns to ink (as it does over Notes).
  useMotionValueEvent(paper, 'change', (v) => document.documentElement.classList.toggle('on-leaf', v > 0.6))
  useEffect(() => () => document.documentElement.classList.remove('on-leaf'), [])

  return (
    <section className="wn" ref={setRefs} aria-hidden="true">
      <motion.div className="wn-stage" style={{ opacity: stageOpacity }}>
        {mounted && (
          <SceneBoundary label="Leaves scene">
            <Suspense fallback={null}>
              <WorkToNotesScene progress={p} projects={projects} active={visible} lowPower={lowPower} />
            </Suspense>
          </SceneBoundary>
        )}
        <motion.div className="wn-work" style={{ opacity: workCopy }}>
          <WorkEndOverlay n={n} />
        </motion.div>
        <div className="wn-words">
          <motion.p style={{ opacity: line1, y: line1y }}>
            The work is <em>done.</em>
          </motion.p>
          <motion.p style={{ opacity: line2, y: line2y }}>
            Turn over a <em>new leaf.</em>
          </motion.p>
        </div>
        <motion.div className="wn-paper" style={{ opacity: paper }} />
      </motion.div>
    </section>
  )
}
