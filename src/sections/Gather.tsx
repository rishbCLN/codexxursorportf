import { motion, useInView, useScroll, useTransform } from 'framer-motion'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { G } from '../gatherTiming'
import { useLatchedScene } from '../useNearViewport'
import { useSmoothed } from '../useSmoothed'

const GatherScene = lazy(() => import('../GatherScene'))

/* ---------------------------------------------------------------------------
   GATHER — Notes to Toolkit. The spilled ink is gathered back up into one
   drop, the drop clears into the Toolkit's glass sphere, and the tools are
   thrown out of it into their orbit (the drawing is GatherScene.tsx).

   Notes and the Toolkit's content are untouched. The bridge overlaps the
   Toolkit by 340svh (negative margin), so for its last 240svh of scroll both
   are pinned, one over the other: a ripple spreads out from the glass and the
   bridge is cut away behind its front. Underneath, the 3D orbit runs on the
   same clock, so every logo is already where the flat one was, and each one
   swells from flat to solid as the ripple passes it.
--------------------------------------------------------------------------- */

export function Gather() {
  const ref = useRef<HTMLElement | null>(null)
  const [sceneRef, mounted] = useLatchedScene<HTMLElement>()
  const live = useInView(ref)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const p = useSmoothed(scrollYProgress, 90)
  const stage = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 1440, h: 900 })

  const setRefs = useCallback(
    (node: HTMLElement | null) => {
      ref.current = node
      ;(sceneRef as { current: HTMLElement | null }).current = node
    },
    [sceneRef],
  )

  useEffect(() => {
    const el = stage.current
    if (!el) return
    const read = () => setSize({ w: Math.max(1, el.offsetWidth), h: Math.max(1, el.offsetHeight) })
    read()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(read) : null
    ro?.observe(el)
    window.addEventListener('resize', read)
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', read)
    }
  }, [])

  // Once fully handed over it goes (raw scroll, so it can't slide over the
  // Toolkit as it scrolls on).
  const fade = useTransform(scrollYProgress, (r) => (r >= 0.998 ? 0 : 1))

  const fig3 = useTransform(p, [G.gather[0] + 0.03, G.gather[0] + 0.08, G.glass[0], G.glass[0] + 0.04], [0, 1, 1, 0])
  const fig4 = useTransform(p, [G.glass[0] + 0.04, G.glass[0] + 0.08, G.orbit[0], G.orbit[0] + 0.04], [0, 1, 1, 0])
  const fig5 = useTransform(p, [G.orbit[0] + 0.04, G.orbit[0] + 0.08, G.orbit[1] - 0.04, G.orbit[1]], [0, 1, 1, 0])

  return (
    <section className="gt" ref={setRefs} aria-hidden="true">
      <motion.div className="gt-stage" ref={stage} style={{ opacity: fade }}>
        {mounted && (
          <Suspense fallback={<div className="gt-black" />}>
            <GatherScene p={p} w={size.w} h={size.h} live={live} />
          </Suspense>
        )}
        {!mounted && <div className="gt-black" />}
        <div className="gt-figs">
          <motion.span style={{ opacity: fig3 }}>
            <b>Fig. 3</b> The ink, gathered
          </motion.span>
          <motion.span style={{ opacity: fig4 }}>
            <b>Fig. 4</b> Cleared into glass
          </motion.span>
          <motion.span style={{ opacity: fig5 }}>
            <b>Fig. 5</b> Every tool in its orbit
          </motion.span>
        </div>
      </motion.div>
    </section>
  )
}
