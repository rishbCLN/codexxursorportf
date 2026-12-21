import { motion, useInView, useMotionValueEvent, useScroll, useTransform } from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import { useRef, useState } from 'react'
import { DemoView } from '../approachDemos'
import { SectionTag } from '../components/SectionTag'
import { principles, sections } from '../content'
import type { Principle } from '../content'
import { useSmoothed } from '../useSmoothed'

/* ---------------------------------------------------------------------------
   HOW I WORK — four principles, each shown working instead of described.

   The section arrives out of the ink black that ends Notes, sliding in from
   the right the way the paper was moving. "How I work." opens it full size,
   then shrinks into the corner as a running label, and the principles take
   the screen one at a time, each with its own live demonstration beside it
   (approachDemos.tsx):

   01 Motion explains      tiles fly in and keep the paths they came in on
   02 Fast on any device   this page's real frame rate on your device
   03 One system           the scales for space, type and time on one grid
   04 The small things     a loupe that finds the finished details

   Everything comes from `principles` in content.ts: title, copy, colour,
   which demonstration, and the caption under it.
--------------------------------------------------------------------------- */

const ACCENT: Record<Principle['accent'], string> = { acid: '#e7b65c', cyan: '#8fb2cf', pink: '#ff5bbd', orange: '#ff7b32' }
const INTRO_VH = 70
const BEAT_VH = 130
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const pad = (n: number) => String(n).padStart(2, '0')

export function Principles() {
  const n = principles.length
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const p = useSmoothed(scrollYProgress, 90)
  const lead = INTRO_VH / BEAT_VH
  // which principle is up, and how far into it: from -lead (the opening) to n
  const k = useTransform(p, (v) => v * (n + lead) - lead)

  // Coming out of the ink: the opening slides in from the right, easing out
  // of a light blur, as the section rises into view.
  const { scrollYProgress: enter } = useScroll({ target: ref, offset: ['start end', 'start start'] })
  const enterX = useTransform(enter, (v) => `${18 * (1 - clamp01(v)) ** 2}vw`)
  const enterBlur = useTransform(enter, (v) => {
    const b = 10 * (1 - smooth(0.15, 0.9, v))
    return b < 0.05 ? 'none' : `blur(${b.toFixed(2)}px)`
  })
  const enterOpacity = useTransform(enter, [0.1, 0.8], [0, 1])

  // "How I work." shrinks into the corner as the first principle comes in.
  const m = useTransform(k, (x) => smooth(-0.32, 0.02, x))
  const headY = useTransform(m, (t) => `calc(${((1 - t) * 34).toFixed(2)}svh - ${((1 - t) * 92).toFixed(1)}px)`)
  const headScale = useTransform(m, (t) => 1 - t * 0.8)
  const tagOpacity = useTransform(m, [0, 0.4], [1, 0])

  const live = useInView(ref, { margin: '-10% 0px -10% 0px' })

  return (
    <section className="ap" id="principles" ref={ref} style={{ height: `${100 + INTRO_VH + n * BEAT_VH}svh` }}>
      <div className="ap-stage">
        {principles.map((pr, i) => (
          <Glow key={pr.id} k={k} i={i} n={n} color={ACCENT[pr.accent]} />
        ))}
        <motion.div className="ap-enter" style={{ x: enterX, filter: enterBlur, opacity: enterOpacity }}>
          <motion.div className="ap-head" style={{ y: headY, scale: headScale }}>
            <motion.div style={{ opacity: tagOpacity }}>
              <SectionTag>{sections.principles}</SectionTag>
            </motion.div>
            <h2 className="ap-title">
              <span>How I</span>
              <em>work.</em>
            </h2>
          </motion.div>
        </motion.div>
        {principles.map((pr, i) => (
          <Beat key={pr.id} principle={pr} i={i} n={n} k={k} live={live} />
        ))}
        <Index k={k} n={n} />
      </div>
    </section>
  )
}

// How much principle i is on screen: in, held, out (the last one stays).
function usePresence(k: MotionValue<number>, i: number, n: number) {
  return useTransform(k, (x) => smooth(i - 0.12, i + 0.1, x) * (i === n - 1 ? 1 : 1 - smooth(i + 0.9, i + 1.08, x)))
}

function Glow({ k, i, n, color }: { k: MotionValue<number>; i: number; n: number; color: string }) {
  const opacity = usePresence(k, i, n)
  return <motion.div className="ap-glow" style={{ opacity, ['--c' as string]: color }} />
}

function Beat({ principle, i, n, k, live }: { principle: Principle; i: number; n: number; k: MotionValue<number>; live: boolean }) {
  const color = ACCENT[principle.accent]
  const on = usePresence(k, i, n)
  // the demonstration's own clock: 0 as the principle arrives, 1 before it goes
  const b = useTransform(k, (x) => clamp01((x - i + 0.05) / 0.85))
  const leaving = useTransform(k, (x) => (i === n - 1 ? 0 : smooth(i + 0.9, i + 1.08, x)))
  const arriving = useTransform(k, (x) => 1 - smooth(i - 0.12, i + 0.1, x))
  const lineY = useTransform([arriving, leaving], ([a, l]: number[]) => `${((a - l) * 105).toFixed(2)}%`)
  const textOpacity = useTransform(on, [0, 0.6], [0, 1])
  const demoX = useTransform([arriving, leaving], ([a, l]: number[]) => `${(a * 8 - l * 8).toFixed(2)}vw`)
  const demoScale = useTransform(arriving, (a) => 1 - a * 0.06)
  const visibility = useTransform(on, (o) => (o > 0.001 ? 'visible' : 'hidden'))
  // the live parts (frame clock, caret) only run while this principle is up
  const [up, setUp] = useState(false)
  useMotionValueEvent(on, 'change', (v) => setUp(v > 0.001))
  const lines = principle.title.split('\n')

  return (
    <motion.article className="ap-beat" style={{ visibility, ['--c' as string]: color }}>
      <div className="ap-copy">
        <motion.p className="ap-kicker" style={{ opacity: textOpacity }}>
          <b>{pad(i + 1)}</b> / {pad(n)}
        </motion.p>
        <h3 className="ap-name" aria-label={lines.join(' ')}>
          {lines.map((line) => (
            <span key={line} className="ap-line" aria-hidden="true">
              <motion.span style={{ y: lineY }}>{line}</motion.span>
            </span>
          ))}
        </h3>
        <motion.p className="ap-body" style={{ opacity: textOpacity }}>
          {principle.body}
        </motion.p>
      </div>
      <motion.figure className="ap-demo" style={{ x: demoX, scale: demoScale, opacity: on }}>
        <DemoView demo={principle.demo} b={b} color={color} live={live && up} />
        <figcaption>{principle.proof}</figcaption>
      </motion.figure>
    </motion.article>
  )
}

function Index({ k, n }: { k: MotionValue<number>; n: number }) {
  const opacity = useTransform(k, [-0.2, 0.05], [0, 1])
  return (
    <motion.div className="ap-index" style={{ opacity }} aria-hidden="true">
      {principles.map((pr, i) => (
        <Segment key={pr.id} k={k} i={i} color={ACCENT[pr.accent]} n={n} />
      ))}
    </motion.div>
  )
}

function Segment({ k, i, color, n }: { k: MotionValue<number>; i: number; color: string; n: number }) {
  const fill = useTransform(k, (x) => clamp01(x - i + (i === n - 1 ? 0.15 : 0)))
  return (
    <i>
      <motion.b style={{ scaleX: fill, background: color }} />
    </i>
  )
}
