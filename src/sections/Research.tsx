import { AnimatePresence, motion, useMotionTemplate, useMotionValue, useMotionValueEvent, useScroll, useTransform } from 'framer-motion'
import type { MotionStyle } from 'framer-motion'
import { lazy, Suspense, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { SectionTag } from '../components/SectionTag'
import { SplitWords } from '../components/SplitWords'
import { researchPapers, sections } from '../content'
import { usePrefersReducedMotion } from '../lib/hooks'
import { clamp01 } from '../lib/motion'
import SceneBoundary from '../SceneBoundary'
import { useLatchedScene, useLowPower } from '../useNearViewport'
import { useSmoothed } from '../useSmoothed'

const ResearchArchive = lazy(() => import('../ResearchArchive'))

// Share of the pinned track spent reading. The rest is the hand-off.
const READING_SPAN = 0.76

// Notes. A pinned room where thin glass pages turn toward you as you scroll,
// with a list on the right that tracks where you are.
//
// The hand-off: once the last page has been read, the text steps back and a
// gold line sweeps down the screen like a closing shutter. Above the line the
// room is gone and the page is the same black as the next section; below it
// the room is still visible. The line comes to rest on the bottom edge just as
// the stage unpins, which is exactly where the next section's top rule sits,
// so it scrolls on as that rule and the cut never shows.
export function Research() {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const activeRef = useRef(0)

  const slideCount = researchPapers.length
  const lastIndex = Math.max(0, slideCount - 1)
  const activePaper = researchPapers[activeIndex]

  const { scrollYProgress } = useScroll({ target: scrollRef, offset: ['start start', 'end end'] })
  const reduced = usePrefersReducedMotion()
  const accent = useMotionValue(researchPapers[0].accent)

  // Mount the 3D room once it comes near and keep it mounted, so scrolling back
  // up never recompiles it; `sceneVisible` idles its render loop off-screen.
  const [sceneRef, sceneMounted, sceneVisible] = useLatchedScene<HTMLElement>()
  const lowPower = useLowPower()

  const reading = useTransform(scrollYProgress, [0, READING_SPAN], [0, 1], { clamp: true })
  const exitRaw = useTransform(scrollYProgress, [READING_SPAN, 1], [0, 1], { clamp: true })
  // Monotonic smoothing (never a spring), so stopping mid hand-off holds a
  // clean frame instead of bouncing past it.
  const exitSmoothed = useSmoothed(exitRaw, 90)
  const exit = reduced ? exitRaw : exitSmoothed

  // 1. The text steps back first.
  const textOpacity = useTransform(exit, [0, 0.22], [1, 0], { clamp: true })
  const headY = useTransform(exit, [0, 0.25], [0, -24], { clamp: true })
  const readerY = useTransform(exit, [0, 0.25], [0, 24], { clamp: true })
  const ledgerX = useTransform(exit, [0, 0.25], [0, 32], { clamp: true })
  // 2. Then the shutter sweeps down. The line leads; the room is cut just
  //    above it and dims slightly as it goes. It is tied to the raw scroll
  //    (Lenis already smooths that), so the line lands on the bottom edge on
  //    the exact frame the stage unpins, never a frame early or late.
  const shutter = useTransform(exitRaw, [0.2, 1], [0, 100], { clamp: true })
  const roomClip = useMotionTemplate`inset(${shutter}% 0% 0% 0%)`
  const roomOpacity = useTransform(exitRaw, [0.2, 1], [1, 0.55], { clamp: true })
  const lineY = useTransform(shutter, (v) => `${v}%`)
  const lineOpacity = useTransform(exitRaw, [0.12, 0.22], [0, 1], { clamp: true })
  const lineScale = useTransform(exitRaw, [0.12, 0.45], [0.3, 1], { clamp: true })

  useMotionValueEvent(reading, 'change', (value) => {
    const next = Math.round(clamp01(value) * lastIndex)
    if (next !== activeRef.current) {
      activeRef.current = next
      accent.set(researchPapers[next].accent)
      setActiveIndex(next)
    }
  })

  return (
    <section className="playground" id="research" ref={sceneRef}>
      <div className="archive-scroll" ref={scrollRef}>
        {researchPapers.map((paper, index) => (
          <span
            key={paper.id}
            id={`research-entry-${index}`}
            className="archive-marker"
            aria-hidden="true"
            style={{ top: `${lastIndex ? (index / lastIndex) * 80 * READING_SPAN : 0}%` }}
          />
        ))}

        <div className="archive-stage">
          <motion.div className="archive-room" style={{ clipPath: roomClip, opacity: roomOpacity }}>
            {sceneMounted && (
              <SceneBoundary
                label="ResearchArchive"
                fallback={<div className="archive-canvas scene-poster scene-poster--research" aria-hidden="true" />}
              >
                <Suspense fallback={null}>
                  <ResearchArchive progress={reading} exit={exit} papers={researchPapers} accent={accent} active={sceneVisible} lowPower={lowPower} />
                </Suspense>
              </SceneBoundary>
            )}

            <motion.div className="archive-head" style={{ opacity: textOpacity, y: headY }}>
              <SectionTag>{sections.research}</SectionTag>
              <SplitWords as="h2" parts={['Project', { text: 'write-ups.', className: 'is-serif' }]} />
            </motion.div>

            <motion.nav className="archive-ledger" aria-label={sections.research} style={{ opacity: textOpacity, x: ledgerX }}>
              {researchPapers.map((paper, index) => (
                <a
                  key={paper.id}
                  href={`#research-entry-${index}`}
                  className={`archive-ledger-row${activeIndex === index ? ' is-active' : ''}`}
                  aria-current={activeIndex === index ? 'true' : undefined}
                  style={{ '--row-accent': paper.accent } as CSSProperties}
                >
                  <strong>{paper.title}</strong>
                </a>
              ))}
            </motion.nav>

            <motion.div
              className="archive-reader"
              style={{ '--paper-accent': activePaper.accent, opacity: textOpacity, y: readerY } as unknown as MotionStyle}
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={activePaper.id}
                  className="archive-reader-inner"
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="archive-reader-meta">
                    <span>{activePaper.field}</span>
                    <span>{activePaper.year}</span>
                  </div>
                  <h3 className="archive-reader-title">{activePaper.title}</h3>
                  <p className="archive-reader-body">{activePaper.abstract}</p>
                </motion.div>
              </AnimatePresence>
            </motion.div>
          </motion.div>

          <motion.div className="archive-shutter" aria-hidden="true" style={{ y: lineY }}>
            <motion.span className="archive-shutter-line" style={{ opacity: lineOpacity, scaleX: lineScale }} />
          </motion.div>
        </div>
      </div>
    </section>
  )
}
