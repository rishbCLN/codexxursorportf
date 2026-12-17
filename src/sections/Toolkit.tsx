import { motion, useMotionValue } from 'framer-motion'
import type { CSSProperties } from 'react'
import { useReveal } from '../lib/hooks'
import { ease } from '../lib/motion'
import { lazy, Suspense, useEffect, useState } from 'react'
import { SectionTag } from '../components/SectionTag'
import { SplitWords } from '../components/SplitWords'
import SceneBoundary from '../SceneBoundary'
import { TOOLKIT_CLUSTERS } from '../toolkitData'
import { useLatchedScene } from '../useNearViewport'

const ToolkitCortex = lazy(() => import('../ToolkitCortex'))

// 05 / Toolkit. Every tool logo orbits a glass core; the cursor pushes the
// orbit aside on desktop.
export function Toolkit() {
  // A single ambient orbit of every tool logo around the glass "mind". Nothing
  // is scroll-driven and there are no lobe "phases" and no tool tags — just one
  // continuous constellation that flows into the contact section.
  const accent = useMotionValue(TOOLKIT_CLUSTERS[0].accent) // static amber core
  const index = useReveal<HTMLDListElement>('0px 0px -5% 0px')

  // Viewport gate: mount the orbiting-logos cortex once it comes near and keep
  // it mounted (idle when off-screen via `sceneVisible` → frameloop) so scrolling
  // back up doesn't re-compile it and stall the main thread.
  const [sceneRef, sceneMounted, sceneVisible] = useLatchedScene<HTMLElement>()

  // On touch/coarse pointers there's no real hover cursor, and scroll-driven
  // pointer values would otherwise knock the orbiting logos away from the glass
  // sphere. We pass this down so the cortex disables its cursor-repulsion there.
  const [coarse, setCoarse] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(hover: none), (pointer: coarse)')
    const sync = () => setCoarse(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  return (
    <section className="technology-section" id="toolkit" ref={sceneRef}>
      <div className="toolkit-stage">
        {sceneMounted && (
          <SceneBoundary
            label="ToolkitCortex"
            fallback={<div className="toolkit-canvas scene-poster scene-poster--toolkit" aria-hidden="true" />}
          >
            <Suspense fallback={null}>
              <ToolkitCortex accent={accent} coarse={coarse} active={sceneVisible} />
            </Suspense>
          </SceneBoundary>
        )}

        <div className="toolkit-head">
          <SectionTag index="05">Toolkit</SectionTag>
          <SplitWords as="h2" parts={['Tools, chosen', { text: 'with intention.', className: 'is-serif' }]} />
        </div>

        <motion.dl
          ref={index.ref}
          key={index.key}
          className="toolkit-index"
          {...index.props}
          variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.08, delayChildren: 0.2 } } }}
        >
          {TOOLKIT_CLUSTERS.map((cluster) => (
            <motion.div
              key={cluster.code}
              className="toolkit-index-group"
              style={{ '--cluster': cluster.accent } as CSSProperties}
              variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } }}
              transition={{ duration: 0.9, ease: ease.out }}
            >
              <dt>
                <span>{cluster.code}</span>
                {cluster.name}
              </dt>
              <dd>{cluster.items.map((tool) => tool.name).join(' · ')}</dd>
            </motion.div>
          ))}
        </motion.dl>
      </div>
    </section>
  )
}
