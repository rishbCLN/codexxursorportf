import { motion, useScroll, useTransform } from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { SectionTag } from '../components/SectionTag'
import { researchPapers, sections } from '../content'
import type { Note } from '../content'
import { GLYPHS, glyphPaths, loop } from '../notesGlyphs'
import { useSmoothed } from '../useSmoothed'

/* ---------------------------------------------------------------------------
   NOTES — the write-ups, on paper.

   After the dark of the climb the page turns to paper: one long sheet that
   reads left to right as you scroll down. Every note is a spread of ink on
   paper, and it is written as it arrives:

   - the title rises into place word by word;
   - an ink drawing (a glyph chosen per note) is drawn stroke by stroke;
   - a hand circles the field, underlines the title, runs a highlighter over
     the first words of the note, and writes a few words in the margin with an
     arrow to the drawing.

   Layers move at different speeds as the sheet passes, so the paper has depth.
   At the end ink is spilled on the paper: drops land on the last note and
   the blank page after it, spread as the paper keeps moving, and run together
   until the whole screen is ink black, the black How I work is set on. It
   comes in from the right, the way the paper has been moving. Everything is generated from `researchPapers` in content.ts.
--------------------------------------------------------------------------- */

const INTRO = 100 // width of the opening sheet, in vw
const SHEET = 100
const OUTRO = 100 // the blank paper after the last note, where the ink spreads
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const pad = (n: number) => String(n).padStart(2, '0')

export function Research() {
  const notes = researchPapers
  const ref = useRef<HTMLElement>(null)
  const total = INTRO + notes.length * SHEET + OUTRO
  const travel = total - 100
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const p = useSmoothed(scrollYProgress, 90)
  const pos = useTransform(p, (v) => v * travel) // how far along the sheet, in vw
  const x = useTransform(pos, (v) => `${-v}vw`)

  // The header is light on dark everywhere else; over paper it turns to ink.
  // Once the ink has covered the paper it goes back to light.
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    let over = false
    const set = () => document.documentElement.classList.toggle('on-paper', over && pos.get() < travel - 10)
    const io = new IntersectionObserver(([e]) => {
      over = e.isIntersecting
      set()
    }, { rootMargin: '0px 0px -100% 0px' })
    io.observe(el)
    const off = pos.on('change', set)
    return () => {
      io.disconnect()
      off()
      document.documentElement.classList.remove('on-paper')
    }
  }, [pos, travel])

  return (
    <section className="nt" id="research" ref={ref} style={{ height: `calc(100svh + ${(travel * 1.15).toFixed(1)}vw)` }}>
      <div className="nt-stage">
        <motion.div className="nt-track" style={{ x, width: `${total}vw` }}>
          <Intro pos={pos} count={notes.length} />
          {notes.map((note, i) => (
            <Sheet key={note.id} note={note} index={i} count={notes.length} pos={pos} left={INTRO + i * SHEET} />
          ))}
        </motion.div>
        <Progress pos={pos} count={notes.length} travel={travel} />
        <Ink pos={pos} last={INTRO + (notes.length - 1) * SHEET} travel={travel} />
      </div>
    </section>
  )
}

// Where a sheet is: -1 coming in from the right, 0 in place, 1 gone left.
function useLocal(pos: MotionValue<number>, left: number) {
  return useTransform(pos, (v) => (v - left) / SHEET)
}

// Ink that draws between two moments of a sheet's arrival.
function useDraw(local: MotionValue<number>, from: number, to: number) {
  return useTransform(local, (l) => clamp01((l + 0.9 - from) / (to - from)))
}

function Intro({ pos, count }: { pos: MotionValue<number>; count: number }) {
  const local = useLocal(pos, 0)
  const titleX = useTransform(local, (l) => `${l * 14}vw`)
  const arrow = useTransform(pos, (v) => clamp01(v / 18 + 0.25))
  const word = useTransform(pos, (v) => clamp01(v / 10 + 0.5))
  return (
    <div className="nt-sheet nt-intro" style={{ left: '0vw' }}>
      <SectionTag className="nt-tag">{sections.research}</SectionTag>
      <motion.h2 className="nt-intro-title" style={{ x: titleX }}>
        <span>Project</span>
        <em>write-ups.</em>
      </motion.h2>
      <p className="nt-intro-note">
        {pad(count)} notes, read left to right
        <svg className="nt-intro-arrow" viewBox="0 0 160 40" aria-hidden="true">
          <motion.path d="M4,24 C40,10 90,34 148,18 M132,8 L150,18 L134,30" style={{ pathLength: arrow }} />
        </svg>
        <motion.span className="nt-script" style={{ opacity: word }}>
          this way
        </motion.span>
      </p>
    </div>
  )
}

function Sheet({ note, index, count, pos, left }: { note: Note; index: number; count: number; pos: MotionValue<number>; left: number }) {
  const local = useLocal(pos, left)
  const glyph = note.glyph ?? GLYPHS[index % GLYPHS.length]
  const paths = useMemo(() => glyphPaths(glyph, index + 1), [glyph, index])
  const words = note.title.split(' ')
  const abstractWords = note.abstract.split(' ')
  const lead = abstractWords.slice(0, 4).join(' ')
  const rest = abstractWords.slice(4).join(' ')
  const ringPath = useMemo(() => loop(seeded(index + 7), 100, 30, 92, 24), [index])

  // Depth: the drawing and the big numeral drift at their own speeds.
  const numeralX = useTransform(local, (l) => `${l * -26}vw`)
  const glyphX = useTransform(local, (l) => `${l * -10}vw`)
  const textX = useTransform(local, (l) => `${l * 4}vw`)

  const ring = useDraw(local, 0.45, 0.75)
  const under = useDraw(local, 0.3, 0.6)
  const hl = useDraw(local, 0.55, 0.85)
  const arrow = useDraw(local, 0.7, 0.95)
  const script = useDraw(local, 0.78, 1)
  const scriptClip = useTransform(script, (s) => `inset(-20% ${(1 - s) * 100}% -20% -4%)`)

  return (
    <div className="nt-sheet" style={{ left: `${left}vw`, '--accent': note.accent } as CSSProperties}>
      <motion.span className="nt-numeral" aria-hidden="true" style={{ x: numeralX }}>
        {pad(index + 1)}
      </motion.span>
      <motion.article className="nt-text" style={{ x: textX }}>
        <div className="nt-meta">
          <span>
            N° {pad(index + 1)} / {pad(count)}
          </span>
          <span className="nt-field">
            {note.field}
            <svg viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true">
              <motion.path d={ringPath} style={{ pathLength: ring }} />
            </svg>
          </span>
          <span>{note.year}</span>
        </div>
        <h3 className="nt-title" aria-label={note.title}>
          {words.map((w, i) => (
            <Word key={i} text={w} i={i} local={local} />
          ))}
          <svg className="nt-underline" viewBox="0 0 400 20" preserveAspectRatio="none" aria-hidden="true">
            <motion.path d="M4,12 C90,4 180,16 260,9 S360,6 396,11" style={{ pathLength: under }} />
          </svg>
        </h3>
        <p className="nt-abstract">
          <mark>
            <motion.i style={{ scaleX: hl }} aria-hidden="true" />
            <span>{lead}</span>
          </mark>{' '}
          {rest}
        </p>
        {note.margin && (
          <div className="nt-margin">
            <motion.span className="nt-script" style={{ clipPath: scriptClip }}>
              {note.margin}
            </motion.span>
            <svg viewBox="0 0 220 90" aria-hidden="true">
              <motion.path d="M6,70 C60,80 120,70 170,40 S206,14 212,10 M194,6 L213,9 L204,26" style={{ pathLength: arrow }} />
            </svg>
          </div>
        )}
      </motion.article>
      <motion.figure className="nt-glyph" style={{ x: glyphX }}>
        <svg viewBox="0 0 400 400" aria-hidden="true">
          {paths.map((d, i) => (
            <Stroke key={i} d={d} i={i} n={paths.length} local={local} />
          ))}
        </svg>
        <figcaption>
          Fig. {pad(index + 1)} · {glyph}
        </figcaption>
      </motion.figure>
    </div>
  )
}

function Word({ text, i, local }: { text: string; i: number; local: MotionValue<number> }) {
  const t = useTransform(local, (l) => clamp01((l + 0.85 - i * 0.05) / 0.32))
  const y = useTransform(t, (v) => `${(1 - v * v * (3 - 2 * v)) * 105}%`)
  const rotate = useTransform(t, (v) => (1 - v) * 6)
  return (
    <span className="nt-word" aria-hidden="true">
      <motion.span style={{ y, rotate }}>{text}</motion.span>
    </span>
  )
}

function Stroke({ d, i, n, local }: { d: string; i: number; n: number; local: MotionValue<number> }) {
  const start = 0.05 + (i / n) * 0.55
  const draw = useTransform(local, (l) => clamp01((l + 0.9 - start) / 0.3))
  const opacity = useTransform(draw, (v) => (v > 0 ? 1 : 0))
  return <motion.path d={d} style={{ pathLength: draw, opacity }} />
}

function Progress({ pos, count, travel }: { pos: MotionValue<number>; count: number; travel: number }) {
  const scaleX = useTransform(pos, (v) => clamp01(v / (travel - 20)))
  const opacity = useTransform(pos, (v) => clamp01((travel - 52 - v) / 14))
  const label = useRef<HTMLSpanElement>(null)
  useEffect(
    () =>
      pos.on('change', (v) => {
        const i = Math.min(count, Math.max(0, Math.round((v - INTRO) / SHEET) + 1))
        if (label.current) label.current.textContent = i === 0 ? 'Notes' : `Sheet ${pad(i)} / ${pad(count)}`
      }),
    [pos, count],
  )
  return (
    <motion.div className="nt-progress" style={{ opacity }} aria-hidden="true">
      <span ref={label}>Notes</span>
      <i>
        <motion.b style={{ scaleX }} />
      </i>
    </motion.div>
  )
}

/* The spilled ink. Drops are pinned to the paper (they travel left with it)
   and grow with the scroll: a splash of spatter where each one lands, a wet
   halo just ahead of its edge, then they run together. The largest lands on
   the blank page after the last note and is sized to cover the whole screen
   by the end. Positions are in the track's vw (x) and the screen's height (y),
   radii in pixels. */
type Drop = { x: number; y: number; from: number; to: number; size: number; seed: number }

function Ink({ pos, last, travel }: { pos: MotionValue<number>; last: number; travel: number }) {
  const svg = useRef<SVGSVGElement>(null)
  const [size, setSize] = useState({ w: 1440, h: 900 })
  useEffect(() => {
    const read = () => setSize({ w: Math.max(1, window.innerWidth), h: Math.max(1, svg.current?.clientHeight || window.innerHeight) })
    read()
    window.addEventListener('resize', read)
    return () => window.removeEventListener('resize', read)
  }, [])

  // last = where the last note sits; the drops land on it and the page after.
  const drops = useMemo<Drop[]>(
    () => [
      { x: last + 78, y: 0.2, from: last + 44, to: travel, size: 0.5, seed: 3 },
      { x: last + 148, y: 0.46, from: last + 32, to: travel, size: 1, seed: 7 },
      { x: last + 112, y: 0.82, from: last + 56, to: travel, size: 0.42, seed: 11 },
    ],
    [last, travel],
  )
  const spatter = useMemo(
    () =>
      drops.map((d) => {
        const r = seeded(d.seed * 31 + 5)
        return Array.from({ length: 16 }, () => ({ a: (r() + 0.5) * Math.PI * 2, dist: 0.05 + (r() + 0.5) * 0.17, rad: 1.6 + (r() + 0.5) * 6.5, lag: (r() + 0.5) * 3 }))
      }),
    [drops],
  )

  const paint = useCallback(
    (v: number) => {
      const el = svg.current
      if (!el) return
      const { w, h } = size
      const vw = w / 100
      // The big drop must cover the farthest corner of the screen at the end.
      const big = drops[1]
      const bx = (big.x - travel) * vw
      const by = big.y * h
      const far = Math.max(Math.hypot(bx, by), Math.hypot(bx, h - by), Math.hypot(w - bx, by), Math.hypot(w - bx, h - by))
      const full = far / 0.88
      drops.forEach((d, i) => {
        const g = smoothstep(d.from, d.to, v)
        const r = full * d.size * Math.pow(g, 1.6)
        const cx = (d.x - v) * vw
        const cy = d.y * h
        const body = el.querySelector<SVGPathElement>(`[data-d="${i}"]`)
        const halo = el.querySelector<SVGPathElement>(`[data-h="${i}"]`)
        if (body) body.setAttribute('d', r > 0.5 ? blob(cx, cy, r, d.seed, v, g) : '')
        if (halo) halo.setAttribute('d', r > 0.5 ? blob(cx, cy, r * 1.035 + 6, d.seed + 1, v, g) : '')
        spatter[i].forEach((s, j) => {
          const dot = el.querySelector<SVGCircleElement>(`[data-s="${i}-${j}"]`)
          if (!dot) return
          const on = smoothstep(d.from + s.lag, d.from + s.lag + 2.5, v)
          dot.setAttribute('cx', (cx + Math.cos(s.a) * s.dist * full * d.size).toFixed(1))
          dot.setAttribute('cy', (cy + Math.sin(s.a) * s.dist * full * d.size).toFixed(1))
          dot.setAttribute('r', (s.rad * on).toFixed(2))
        })
      })
    },
    [size, drops, spatter, travel],
  )

  useEffect(() => {
    paint(pos.get())
    return pos.on('change', paint)
  }, [pos, paint])

  return (
    <svg ref={svg} className="nt-ink" viewBox={`0 0 ${size.w} ${size.h}`} preserveAspectRatio="none" aria-hidden="true">
      {drops.map((_, i) => (
        <path key={`h${i}`} data-h={i} className="nt-ink-halo" />
      ))}
      {drops.map((_, i) => (
        <g key={`d${i}`}>
          <path data-d={i} />
          {spatter[i].map((_, j) => (
            <circle key={j} data-s={`${i}-${j}`} r="0" />
          ))}
        </g>
      ))}
    </svg>
  )
}

function smoothstep(a: number, b: number, x: number) {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

// An ink blot: a circle with a soft, uneven edge that keeps creeping as it
// grows (the phase of each wave moves with the scroll).
function blob(cx: number, cy: number, r: number, seed: number, v: number, g: number) {
  // rougher while small (a fresh splash), calmer as it soaks in
  const amp = 0.05 + 0.11 * (1 - g)
  const k = 72
  const p1 = seed * 1.7
  const p2 = seed * 2.3
  const p3 = seed * 0.9
  const pts: [number, number][] = []
  for (let i = 0; i < k; i++) {
    const a = (i / k) * Math.PI * 2
    const n = 0.35 * Math.sin(3 * a + p2) + 0.3 * Math.sin(5 * a + p1 + v * 0.05) + 0.2 * Math.sin(9 * a + p2 - v * 0.07) + 0.15 * Math.sin(17 * a + p3 + v * 0.11)
    const rr = r * (1 + amp * n)
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr])
  }
  // smooth closed curve through the midpoints
  const mid = (a: [number, number], b: [number, number]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  let d = ''
  for (let i = 0; i < k; i++) {
    const a = pts[i]
    const b = pts[(i + 1) % k]
    const m = mid(a, b)
    if (i === 0) {
      const m0 = mid(pts[k - 1], a)
      d += `M${m0[0].toFixed(1)},${m0[1].toFixed(1)}`
    }
    d += ` Q${a[0].toFixed(1)},${a[1].toFixed(1)} ${m[0].toFixed(1)},${m[1].toFixed(1)}`
  }
  return d + 'Z'
}

function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296 - 0.5
  }
}
