import { motion, useScroll, useTransform } from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import { useEffect, useMemo, useRef } from 'react'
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
   At the end the sheet tears, and the page goes back to black for what comes
   next. Everything is generated from `researchPapers` in content.ts.
--------------------------------------------------------------------------- */

const INTRO = 100 // width of the opening sheet, in vw
const SHEET = 100
const OUTRO = 120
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
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => document.documentElement.classList.toggle('on-paper', e.isIntersecting), { rootMargin: '0px 0px -100% 0px' })
    io.observe(el)
    return () => {
      io.disconnect()
      document.documentElement.classList.remove('on-paper')
    }
  }, [])

  return (
    <section className="nt" id="research" ref={ref} style={{ height: `calc(100svh + ${(travel * 1.15).toFixed(1)}vw)` }}>
      <div className="nt-stage">
        <motion.div className="nt-track" style={{ x, width: `${total}vw` }}>
          <Intro pos={pos} count={notes.length} />
          {notes.map((note, i) => (
            <Sheet key={note.id} note={note} index={i} count={notes.length} pos={pos} left={INTRO + i * SHEET} />
          ))}
          <Tear left={INTRO + notes.length * SHEET} pos={pos} />
        </motion.div>
        <Progress pos={pos} count={notes.length} travel={travel} />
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

// The sheet ends in a torn edge and the page goes back to black.
function Tear({ left, pos }: { left: number; pos: MotionValue<number> }) {
  const local = useLocal(pos, left)
  const note = useTransform(local, (l) => clamp01((l + 0.7) / 0.3))
  const edge = useMemo(() => {
    const r = seeded(99)
    let d = 'M40,0'
    for (let y = 0; y <= 1000; y += 22) d += ` L${(14 + r() * 26).toFixed(1)},${y}`
    return d + ' L40,1000 L1000,1000 L1000,0 Z'
  }, [])
  return (
    <div className="nt-tear" style={{ left: `${left}vw`, width: `${OUTRO}vw` }}>
      <motion.span className="nt-script nt-tear-note" style={{ opacity: note }}>
        more soon
      </motion.span>
      <svg className="nt-tear-edge" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
        <path d={edge} />
      </svg>
    </div>
  )
}

function Progress({ pos, count, travel }: { pos: MotionValue<number>; count: number; travel: number }) {
  const scaleX = useTransform(pos, (v) => clamp01(v / (travel - 20)))
  const opacity = useTransform(pos, (v) => (v > travel - 40 ? clamp01((travel - 20 - v) / 20) : 1))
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

function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296 - 0.5
  }
}
