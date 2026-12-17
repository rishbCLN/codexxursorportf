import { AnimatePresence, motion, useMotionValue, useMotionValueEvent, useScroll, useTransform } from 'framer-motion'
import type { MotionStyle } from 'framer-motion'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { lazy, Suspense, useRef, useState } from 'react'
import type { ChangeEvent, CSSProperties } from 'react'
import { SectionTag } from '../components/SectionTag'
import { SplitWords } from '../components/SplitWords'
import { ARCHIVE_ACCENTS, researchPapers } from '../content'
import { usePrefersReducedMotion } from '../lib/hooks'
import { clamp01 } from '../lib/motion'
import type { RenderedPdf } from '../pdfPages'
import SceneBoundary from '../SceneBoundary'
import { useLatchedScene, useLowPower } from '../useNearViewport'
import { useSmoothed } from '../useSmoothed'

const ResearchArchive = lazy(() => import('../ResearchArchive'))


// 03 / Notes. A pinned reading room: glass slabs carry each note through a
// WebGL scene as you scroll, the ledger tracks where you are, and the final
// slab plunges into a gold horizon that hands off to the principles.
export function Research() {
  const scrollRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const activeRef = useRef(0)
  const [pdf, setPdf] = useState<RenderedPdf | null>(null)
  const [pdfStatus, setPdfStatus] = useState<'idle' | 'loading' | 'error'>('idle')

  // In PDF mode the corridor is the uploaded pages; otherwise it's the samples.
  const isPdf = !!pdf && pdf.pages.length > 0
  const slideCount = isPdf ? pdf!.pages.length : researchPapers.length
  const lastIndex = Math.max(0, slideCount - 1)
  const activePaper = researchPapers[Math.min(activeIndex, researchPapers.length - 1)]
  const accentAt = (index: number) =>
    isPdf ? ARCHIVE_ACCENTS[index % ARCHIVE_ACCENTS.length] : researchPapers[index].accent

  const { scrollYProgress } = useScroll({ target: scrollRef, offset: ['start start', 'end end'] })
  // Reduced motion keeps the scroll-scrubbed scene (it only moves when the
  // visitor scrolls) but drops the blur and scale on the hand-off.
  const prefersReduced = usePrefersReducedMotion()
  const accent = useMotionValue(researchPapers[0].accent)

  // Viewport gate: mount the WebGL reading room once it comes near (and keep it
  // mounted so scrolling back up never re-compiles it — that stall was the
  // scroll-jump culprit), while `sceneVisible` drives the render loop so it idles
  // when off-screen. `lowPower` trims DPR/MSAA/env size on constrained devices.
  const [sceneRef, sceneMounted, sceneVisible] = useLatchedScene<HTMLElement>()
  const lowPower = useLowPower()

  // The pinned track runs in two phases:
  // Phase 1 (0.00 -> 0.72): Reading room exploration. Focus advances across the glass monoliths.
  // Phase 2 (0.72 -> 1.00): The Optical Plunge. The 3D camera dives into the final refractive slab,
  // chromatic aberration & distortion surge, text UI fades & blurs away, and a razor-thin golden
  // laser horizon ignites across the bottom, seamlessly meeting Section 04 as the stage unpins.
  const READING_SPAN = 0.72
  const reading = useTransform(scrollYProgress, [0, READING_SPAN], [0, 1], { clamp: true })
  const exitRaw = useTransform(scrollYProgress, [READING_SPAN, 1], [0, 1], { clamp: true })
  // Monotonic exponential smoothing (NOT a spring). A spring on a scroll-linked
  // value overshoots and corrects backward whenever the finger/wheel stops
  // mid-plunge, so the camera dive + horizon beam visibly bounced past their
  // target and settled back — the transition into 04 read as a jolt. `useSmoothed`
  // eases toward the scroll target and never crosses it, so stopping anywhere in
  // the plunge holds a clean frame and the hand-off to Principles is seamless.
  const exitSmoothed = useSmoothed(exitRaw, 90)
  const exit = prefersReduced ? exitRaw : exitSmoothed
  // Monotonic smoothing (NOT a spring) for the archive meter, for the same
  // reason as the exit value above: a spring on this scroll-linked value
  // overshoots and snaps back when the swipe reverses direction.
  const meterScale = useSmoothed(reading, 90)

  // DOM elements gracefully dissolve and part ways during exit (0.0 -> 0.35)
  const domOpacity = useTransform(exit, [0, 0.32], [1, 0], { clamp: true })
  const headY = useTransform(exit, [0, 0.36], [0, -32], { clamp: true })
  const ledgerX = useTransform(exit, [0, 0.36], [0, 48], { clamp: true })
  const readerY = useTransform(exit, [0, 0.36], [0, 32], { clamp: true })
  const stageScale = useTransform(exit, [0.3, 1], [1, 0.94], { clamp: true })
  // Dims rather than blurs on the way out: a blur filter over the live WebGL
  // canvas had to be recomputed on every scroll frame.
  const stageOpacity = useTransform(exit, [0.35, 1], [1, 0.4], { clamp: true })

  // Luminous laser horizon beam across the bottom edge of the stage
  const horizonOpacity = useTransform(exit, [0.35, 0.85], [0, 1], { clamp: true })
  const horizonScaleX = useTransform(exit, [0.3, 0.9], [0.15, 1], { clamp: true })
  const horizonGlow = useTransform(exit, [0.35, 0.9], [0, 1], { clamp: true })

  useMotionValueEvent(reading, 'change', (value) => {
    const next = Math.round(clamp01(value) * lastIndex)
    if (next !== activeRef.current) {
      activeRef.current = next
      accent.set(accentAt(next))
      setActiveIndex(next)
    }
  })

  async function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = '' // allow re-selecting the same file
    if (!file) return
    setPdfStatus('loading')
    try {
      const { renderPdfToCanvases } = await import('../pdfPages')
      const rendered = await renderPdfToCanvases(file)
      if (!rendered.pages.length) throw new Error('No pages rendered')
      setPdf(rendered)
      setPdfStatus('idle')
      setActiveIndex(0)
      activeRef.current = 0
      accent.set(ARCHIVE_ACCENTS[0])
    } catch (err) {
      console.error('Failed to render PDF', err)
      setPdfStatus('error')
    }
  }

  function resetToSamples() {
    setPdf(null)
    setPdfStatus('idle')
    setActiveIndex(0)
    activeRef.current = 0
    accent.set(researchPapers[0].accent)
  }

  return (
    <section className="playground" id="research" ref={sceneRef}>
      {/* Tall scroll track; the stage inside pins while papers turn in the light */}
      <div className="archive-scroll" ref={scrollRef}>
        {Array.from({ length: slideCount }).map((_, index) => (
          <span
            key={index}
            id={`research-entry-${index}`}
            className="archive-marker"
            aria-hidden="true"
            style={{ top: `${lastIndex ? (index / lastIndex) * 80 * READING_SPAN : 0}%` }}
          />
        ))}

        <div className="archive-stage">
          <motion.div
            className="archive-room"
            style={{
              scale: prefersReduced ? 1 : stageScale,
              opacity: prefersReduced ? 1 : stageOpacity,
            }}
          >
            <div className="research-atmosphere" aria-hidden="true">
              <i /><i />
              <motion.span className="research-lamp" style={{ backgroundColor: accent }} />
            </div>

            {sceneMounted && (
              <SceneBoundary
                label="ResearchArchive"
                fallback={<div className="archive-canvas scene-poster scene-poster--research" aria-hidden="true" />}
              >
                <Suspense fallback={null}>
                  <ResearchArchive progress={reading} exit={exit} papers={researchPapers} accent={accent} pdf={pdf} active={sceneVisible} lowPower={lowPower} />
                </Suspense>
              </SceneBoundary>
            )}

            <motion.div
              className="archive-head"
              style={{ opacity: domOpacity, y: headY }}
            >
              <SectionTag index="03">Written inquiry</SectionTag>
              <SplitWords as="h2" parts={['The reading', { text: 'room.', className: 'is-serif' }]} />
            </motion.div>

            <motion.div
              className="archive-upload"
              style={{ opacity: domOpacity, y: headY }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                onChange={handleUpload}
                hidden
              />
              <button
                type="button"
                className="archive-upload-btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={pdfStatus === 'loading'}
              >
                <Plus size={14} />
                {pdfStatus === 'loading' ? 'RENDERING…' : isPdf ? 'REPLACE PDF' : 'UPLOAD A PDF'}
              </button>
              {isPdf && (
                <button type="button" className="archive-upload-reset" onClick={resetToSamples}>
                  RESET
                </button>
              )}
              {isPdf && <span className="archive-upload-name" title={pdf!.name}>{pdf!.name}.pdf</span>}
              {pdfStatus === 'error' && <span className="archive-upload-error">Couldn't read that PDF.</span>}
            </motion.div>

            <motion.nav
              className="archive-ledger"
              aria-label={isPdf ? 'PDF pages' : 'Research papers'}
              style={{ opacity: domOpacity, x: ledgerX }}
            >
              <span className="archive-ledger-tag">{isPdf ? 'UPLOADED PAGES' : 'SELECTED NOTES'}</span>
              {Array.from({ length: slideCount }).map((_, index) => (
                <a
                  key={index}
                  href={`#research-entry-${index}`}
                  className={`archive-ledger-row${activeIndex === index ? ' is-active' : ''}`}
                  aria-current={activeIndex === index ? 'true' : undefined}
                  style={{ '--row-accent': accentAt(index) } as CSSProperties}
                >
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <strong>{isPdf ? `Page ${index + 1}` : researchPapers[index].title}</strong>
                </a>
              ))}
            </motion.nav>

            <div className="archive-meter" aria-hidden="true"><motion.i style={{ scaleX: meterScale }} /></div>

            <motion.div
              className="archive-reader"
              style={{ '--paper-accent': accentAt(activeIndex), opacity: domOpacity, y: readerY } as unknown as MotionStyle}
            >
              <AnimatePresence mode="wait">
                {isPdf ? (
                  <motion.div
                    key={`pdf-${activeIndex}`}
                    className="archive-reader-inner"
                    initial={{ opacity: 0, y: 22 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -16 }}
                    transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <div className="archive-reader-meta">
                      <span>UPLOAD</span>
                      <span>PDF</span>
                      <span>PAGE {activeIndex + 1} / {slideCount}</span>
                    </div>
                    <h3 className="archive-reader-title">{pdf!.name}</h3>
                    <p className="archive-reader-sub">Your document, cast onto glass. Scroll to move through the pages.</p>
                  </motion.div>
                ) : (
                  <motion.div
                    key={activePaper.id}
                    className="archive-reader-inner"
                    initial={{ opacity: 0, y: 22 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -16 }}
                    transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <div className="archive-reader-meta">
                      <span>{activePaper.id}</span>
                      <span>{activePaper.field}</span>
                      <span>{activePaper.status} / {activePaper.year}</span>
                    </div>
                    <h3 className="archive-reader-title">{activePaper.title}</h3>
                    <p className="archive-reader-sub">{activePaper.subtitle}</p>
                    <div className="archive-reader-body">
                      <p><span className="archive-dropcap">{activePaper.abstract.charAt(0)}</span>{activePaper.abstract.slice(1)}</p>
                    </div>
                    <ul className="archive-reader-keywords">
                      {activePaper.keywords.map((keyword) => <li key={keyword}>{keyword}</li>)}
                    </ul>
                  </motion.div>
                )}
              </AnimatePresence>
              <div className="archive-reader-nav">
                <a href={`#research-entry-${Math.max(0, activeIndex - 1)}`} aria-label="Previous" className={activeIndex === 0 ? 'is-disabled' : ''}><ChevronLeft size={16} /></a>
                <span>{String(activeIndex + 1).padStart(2, '0')} / {String(slideCount).padStart(2, '0')}</span>
                <a href={`#research-entry-${Math.min(lastIndex, activeIndex + 1)}`} aria-label="Next" className={activeIndex === lastIndex ? 'is-disabled' : ''}><ChevronRight size={16} /></a>
              </div>
            </motion.div>

            <motion.div className="archive-scrollcue" aria-hidden="true" style={{ opacity: domOpacity }}>
              <span>SCROLL TO TURN THE PAGES</span>
            </motion.div>
          </motion.div>

          {/* Golden laser horizon line bridging Section 03 and Section 04 */}
          <motion.div
            className="archive-horizon-beam"
            style={{
              opacity: horizonOpacity,
              scaleX: horizonScaleX,
            }}
            aria-hidden="true"
          >
            <span className="horizon-line" />
            <motion.span className="horizon-flare" style={{ opacity: horizonGlow }} />
          </motion.div>
        </div>
      </div>
    </section>
  )
}
