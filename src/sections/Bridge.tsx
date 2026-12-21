import { motion, useMotionValue, useMotionValueEvent, useScroll, useTransform } from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { projects } from '../content'
import SceneBoundary from '../SceneBoundary'
import { useLatchedScene, useLowPower } from '../useNearViewport'
import { useSmoothed } from '../useSmoothed'
import { B, BOTTOM, buildLines, drawBlueprint, ease, makeViews, smooth, topOf } from '../bridgeBlueprint'
import { COLUMN_R } from '../workPath'
import { WorkIntroText } from './Work'

const WorkClimb = lazy(() => import('../WorkClimb'))

/* ---------------------------------------------------------------------------
   BRIDGE — About to Work. "From the first sketch to the code that ships."

   About ends on that promise; the bridge acts it out on the column the Work
   section is built around.

   1. A gold centre line drops down the screen (the horizon line from after the
      warp, now standing up as an axis).
   2. A blueprint of the column draws itself round it: shaft, 24 flutes, the
      capital, the base, measurements and a small plan. "Fig. 1 · First sketch".
   3. The drawing turns into the camera's view: every line moves from the flat
      elevation to exactly where the 3D column will stand in the first frame of
      Work (same camera, worked out from the same numbers).
   4. A gold scan line sweeps up the screen and prints the drawing into marble:
      below the line it's the real 3D scene, above it still the blueprint.
      "Fig. 2 · The code that ships".
   5. The Work title fades in. The last frame is the first frame of Work, so
      when the page hands over there is nothing to see but the climb going on.

   About and Work themselves are untouched. The bridge overlaps Work's first
   screen (negative margin) and covers it until the exact moment of the cut.
--------------------------------------------------------------------------- */

export function Bridge() {
  const n = projects.length
  const lowPower = useLowPower()
  const [sceneRef, mounted, visible] = useLatchedScene<HTMLElement>()
  const ref = useRef<HTMLElement | null>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const p = useSmoothed(scrollYProgress, 90)
  const still = useMotionValue(0) // the climb, held at its first frame
  const svg = useRef<SVGSVGElement>(null)
  const [size, setSize] = useState({ w: 1440, h: 900 })

  const setRefs = useCallback(
    (node: HTMLElement | null) => {
      ref.current = node
      ;(sceneRef as { current: HTMLElement | null }).current = node
    },
    [sceneRef],
  )

  // The drawing is laid out in the stage's own pixels, which are also the size
  // of Work's stage, so its lines land where the 3D column will be.
  const stage = useRef<HTMLDivElement>(null)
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

  const views = useMemo(() => makeViews(size.w, size.h, n), [size.w, size.h, n])
  const lines = useMemo(() => buildLines(n), [n])

  // Draw the blueprint for progress x: every line morphs from its flat
  // position to its perspective position as the drawing turns.
  const paint = useCallback(
    (x: number) => {
      if (svg.current) drawBlueprint(svg.current, views, lines, n, x)
    },
    [views, lines, n],
  )

  useMotionValueEvent(p, 'change', paint)
  useEffect(() => paint(p.get()), [paint, p])

  // Layers over the scroll.
  const grid = useTransform(p, [B.draw[0], B.draw[0] + 0.1, B.turn[0], B.turn[0] + 0.12], [0, 1, 1, 0])
  const sweep = useTransform(p, (x) => ease(smooth(B.print[0], B.print[1], x)))
  const scanTop = useTransform(sweep, (s) => `${(1 - s) * 100}%`)
  const scanOpacity = useTransform(p, [B.print[0], B.print[0] + 0.03, B.print[1] - 0.03, B.print[1]], [0, 1, 1, 0])
  const sceneMask = useTransform(sweep, (s) => `linear-gradient(to top, #000 0%, #000 ${(s * 100).toFixed(2)}%, transparent ${(s * 100 + 2.5).toFixed(2)}%)`)
  const drawMask = useTransform(sweep, (s) => `linear-gradient(to top, transparent 0%, transparent ${(s * 100).toFixed(2)}%, #000 ${(s * 100 + 2.5).toFixed(2)}%)`)
  const sceneOn = useTransform(p, [B.print[0] - 0.01, B.print[0]], [0, 1])
  const titleOn = useTransform(p, [B.title[0], B.title[1]], [0, 1])
  const fig1 = useTransform(p, [0.02, 0.08, B.print[0], B.print[0] + 0.05], [0, 1, 1, 0])
  const fig2 = useTransform(p, [B.print[0] + 0.05, B.print[0] + 0.1, B.title[0], B.title[1]], [0, 1, 1, 0])
  // The cut: the moment the bridge lets go, Work is pinned at its first frame
  // right behind it, so the bridge just disappears. Raw scroll, not smoothed,
  // so it can never slide over the climb.
  const stageOpacity = useTransform(scrollYProgress, (r) => (r >= 0.998 ? 0 : 1))

  return (
    <section className="br" ref={setRefs} aria-hidden="true">
      <motion.div className="br-stage" ref={stage} style={{ opacity: stageOpacity }}>
        <motion.div className="br-grid" style={{ opacity: grid }} />
        {mounted && (
          <motion.div className="br-scene" style={{ opacity: sceneOn, maskImage: sceneMask, WebkitMaskImage: sceneMask }}>
            <SceneBoundary label="Bridge climb">
              <Suspense fallback={null}>
                <WorkClimb progress={still} projects={projects} active={visible} lowPower={lowPower} />
              </Suspense>
            </SceneBoundary>
          </motion.div>
        )}
        <motion.svg ref={svg} className="br-svg" viewBox={`0 0 ${size.w} ${size.h}`} preserveAspectRatio="none" style={{ maskImage: drawMask, WebkitMaskImage: drawMask }}>
          {lines.map((ln) => (
            <path key={ln.id} data-l={ln.id} className={ln.cls} pathLength={1} />
          ))}
          {['echinus', 'abacus', 'base', 'ground'].map((id) => (
            <path key={id} data-l={id} className="br-strong br-flat" pathLength={1} />
          ))}
          {['dimH', 'dimHt', 'dimHb', 'dimD', 'lead'].map((id) => (
            <path key={id} data-l={id} className="br-dim br-mark" pathLength={1} />
          ))}
          <text data-t="h" className="br-text" textAnchor="end">
            H {(topOf(n) + 0.68 - BOTTOM).toFixed(2)}
          </text>
          <text data-t="d" className="br-text" textAnchor="middle">
            Ø {(COLUMN_R * 2).toFixed(2)}
          </text>
          <text data-t="lead" className="br-text">
            24 flutes, entasis 1:25
          </text>
        </motion.svg>
        <motion.span className="br-scan" style={{ top: scanTop, opacity: scanOpacity }} />
        <Plan p={p} />
        <div className="br-figs">
          <motion.span style={{ opacity: fig1 }}>
            <b>Fig. 1</b> First sketch
          </motion.span>
          <motion.span style={{ opacity: fig2 }}>
            <b>Fig. 2</b> The code that ships
          </motion.span>
        </div>
        <motion.div className="br-end" style={{ opacity: titleOn }}>
          <div className="wk-shade" />
          <div className="wk-intro">
            <WorkIntroText n={n} as="p" />
          </div>
        </motion.div>
      </motion.div>
    </section>
  )
}

// A small plan of the column (seen from above) in the corner of the sheet.
function Plan({ p }: { p: MotionValue<number> }) {
  const [d0, d1] = B.draw
  const ring = useTransform(p, [d0 + (d1 - d0) * 0.4, d0 + (d1 - d0) * 0.8], [1, 0])
  const ticks = useTransform(p, [d0 + (d1 - d0) * 0.6, d1], [0, 1])
  const opacity = useTransform(p, [d0 + (d1 - d0) * 0.4, d0 + (d1 - d0) * 0.45, B.turn[0], B.turn[0] + 0.08], [0, 1, 1, 0])
  return (
    <motion.svg className="br-plan" viewBox="-60 -60 120 140" style={{ opacity }}>
      <motion.circle r="44" pathLength={1} className="br-strong" style={{ strokeDashoffset: ring }} />
      <motion.g style={{ opacity: ticks }}>
        {Array.from({ length: 24 }, (_, k) => {
          const a = (k / 24) * Math.PI * 2
          return <line key={k} x1={Math.cos(a) * 39} y1={Math.sin(a) * 39} x2={Math.cos(a) * 44} y2={Math.sin(a) * 44} className="br-fine" />
        })}
        <line x1="-56" y1="0" x2="56" y2="0" className="br-axis" />
        <line x1="0" y1="-56" x2="0" y2="56" className="br-axis" />
      </motion.g>
      <text x="0" y="74" textAnchor="middle" className="br-text br-text-plan">
        PLAN
      </text>
    </motion.svg>
  )
}
