import { animate, motion, useAnimationFrame, useMotionValue, useSpring, useTransform } from 'framer-motion'
import type { MotionValue, TargetAndTransition, Transition } from 'framer-motion'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { site } from '../content'
import { RING_LEAVE, ringIntro } from '../heroWord'

/*
  PORTFOLIO, set in found objects.

  Every letter is a thing someone could pick up: a page torn from a
  dictionary, a post office date stamp on kraft card, a dictionary thumb
  index, a block of wood type, a letter cut from a magazine, the gold sonic
  ring, a London street sign, a tape measure and a record. Each arrives with
  the physics of what it is, leans toward the pointer by its own depth, has
  its own small reaction under the cursor, and is thrown clear by the ring
  as it leaves its slot for the hands.
*/

type Kind = 'page' | 'stamp' | 'index' | 'block' | 'cutout' | 'ring' | 'sign' | 'tape' | 'record'

type Glyph = {
  kind: Kind
  /** cell width in units of the letter height */
  w: number
  /** how far it leans toward the pointer */
  depth: number
  /** where the ring throws it: vw, vh, degrees, scale */
  fly: [number, number, number, number]
  cursor: string
}

const WORD: Glyph[] = [
  { kind: 'page', w: 0.84, depth: 1.2, fly: [-34, -26, -38, 1.5], cursor: 'Torn page' },
  { kind: 'stamp', w: 1.0, depth: 0.7, fly: [-30, 30, 24, 1.35], cursor: 'Received' },
  { kind: 'index', w: 0.86, depth: 0.9, fly: [-22, -34, -16, 1.4], cursor: 'Thumb index' },
  { kind: 'block', w: 0.84, depth: 1.4, fly: [-16, 38, 52, 1.6], cursor: 'Wood type' },
  { kind: 'cutout', w: 0.74, depth: 1.0, fly: [-8, -40, -28, 1.45], cursor: 'Cut out' },
  { kind: 'ring', w: 1.0, depth: 0, fly: [0, 0, 0, 1], cursor: 'Sonic ring' },
  { kind: 'sign', w: 0.74, depth: 0.8, fly: [12, -36, 22, 1.5], cursor: 'SW1' },
  { kind: 'tape', w: 0.36, depth: 1.1, fly: [20, 34, -44, 1.4], cursor: 'Measure' },
  { kind: 'record', w: 1.0, depth: 0.9, fly: [32, -22, 120, 1.55], cursor: 'Side A' },
]
// PORT / FOLIO on a phone.
const BREAK = 4

// The letter height, as styles.css sets --u (used until the CSS is measured).
function letterUnit() {
  if (typeof window === 'undefined') return 160
  const w = window.innerWidth
  const h = window.innerHeight
  return w <= 700 || w / h <= 0.75 ? Math.min((w - 40) / 4.25, h * 0.15) : Math.min((w * 0.94) / 7.75, h * 0.21)
}

// Deterministic jitter, so the tears are the same on every visit.
function rng(seed: number) {
  let t = seed
  return () => {
    t |= 0
    t = (t + 0x6d2b79f5) | 0
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

// A page torn out along its right and bottom edges; the left edge is the
// spine, the top edge the guillotined head.
function tornPage(seed: number, inset = 0) {
  const r = rng(seed)
  const pts: string[] = [`${inset}% ${inset}%`, `${93 - inset}% ${0.6 + inset}%`]
  for (let y = 4; y <= 92; y += 3.2) pts.push(`${(93 - r() * 7 - inset).toFixed(2)}% ${y.toFixed(2)}%`)
  pts.push(`${(90 - inset).toFixed(1)}% ${(98 - inset).toFixed(1)}%`)
  for (let x = 86; x >= 4; x -= 3.4) pts.push(`${x.toFixed(2)}% ${(99 - r() * 6 - inset).toFixed(2)}%`)
  pts.push(`${inset}% ${(97 - inset).toFixed(1)}%`)
  return `polygon(${pts.join(', ')})`
}

// Scissor cuts are straight but never square.
const CUT = 'polygon(4% 3%, 97% 0%, 100% 93%, 61% 96%, 58% 100%, 2% 97%)'

// ---------- the objects ------------------------------------------------------

function Page() {
  const clip = useMemo(() => tornPage(7), [])
  const fibre = useMemo(() => tornPage(7, -1.4), [])
  return (
    <span className="hw-obj hw-page">
      <span className="hw-page-fibre" style={{ clipPath: fibre }} />
      <span className="hw-page-sheet" style={{ clipPath: clip }}>
        <span className="hw-page-head">
          <i>porch</i>
          <b>214</b>
          <i>portly</i>
        </span>
        <span className="hw-page-text">
          <b>port·able</b> adj. easy to carry. <b>por·tal</b> n. a way in, esp. a grand one. <b>port·cul·lis</b> n. a heavy
          grating lowered to close a gateway. <b>por·tent</b> n. a sign of something coming. <b>por·ter</b> n. one who carries.{' '}
          <b>port·fo·li·o</b> n. a flat case for loose pages; the pages kept in it; the work they show.
        </span>
        <span className="hw-page-glyph">P</span>
      </span>
    </span>
  )
}

function Stamp() {
  const id = useId().replace(/:/g, '')
  return (
    <span className="hw-obj hw-stamp">
      <span className="hw-kraft" />
      <svg className="hw-stamp-ink" viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <filter id={`ink${id}`} x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="4" result="n" />
            <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.6 1.9" result="m" />
            <feComposite in="SourceGraphic" in2="m" operator="in" />
          </filter>
          <path id={`arc${id}`} d="M50 50 m-35.5 0 a35.5 35.5 0 1 1 71 0 a35.5 35.5 0 1 1 -71 0" />
        </defs>
        <g filter={`url(#ink${id})`} fill="none" stroke="currentColor">
          {[0, 1, 2, 3, 4].map((k) => (
            <path key={k} d={`M70 ${30 + k * 9.5} q7 -4 14 0 t14 0 t14 0`} strokeWidth="2.2" />
          ))}
          <circle cx="47" cy="50" r="44" strokeWidth="7" />
          <circle cx="47" cy="50" r="27" strokeWidth="2" />
          <text fill="currentColor" stroke="none" fontSize="7.4" letterSpacing="1.6" fontFamily="var(--mono)" fontWeight="600">
            <textPath href={`#arc${id}`} transform="translate(-3 0)">
              RECEIVED · VELLORE · MMXXVI · RECEIVED ·
            </textPath>
          </text>
          <text x="47" y="48" fill="currentColor" stroke="none" fontSize="12" textAnchor="middle" fontFamily="var(--mono)" fontWeight="700">
            21
          </text>
          <text x="47" y="60" fill="currentColor" stroke="none" fontSize="7" letterSpacing="1" textAnchor="middle" fontFamily="var(--mono)" fontWeight="600">
            DEC
          </text>
        </g>
      </svg>
    </span>
  )
}

function ThumbIndex() {
  return (
    <span className="hw-obj hw-index">
      <span className="hw-index-edge" />
      <span className="hw-index-tab hw-index-tab--q">
        <i>Q</i>
      </span>
      <span className="hw-index-tab hw-index-tab--s">
        <i>S</i>
      </span>
      <span className="hw-index-cut">
        <span className="hw-index-leather">
          <span className="hw-index-glyph">R</span>
        </span>
      </span>
    </span>
  )
}

function WoodType() {
  return (
    <span className="hw-obj hw-block">
      <span className="hw-block-cube">
        <span className="hw-block-face hw-block-front">
          <span className="hw-block-glyph">T</span>
        </span>
        <span className="hw-block-face hw-block-side" />
        <span className="hw-block-face hw-block-top" />
      </span>
    </span>
  )
}

function Cutout() {
  return (
    <span className="hw-obj hw-cutout">
      <span className="hw-cutout-paper" style={{ clipPath: CUT }}>
        <span className="hw-cutout-glyph">F</span>
        <span className="hw-cutout-caption">ISSUE 07 · FORM</span>
      </span>
      <span className="hw-cutout-tape" />
    </span>
  )
}

function RingSlot() {
  // The ring itself is drawn by the WebGL layer above; this cell only holds
  // its place and shows a faint registration mark if WebGL is unavailable.
  return (
    <span className="hw-obj hw-slot" aria-hidden="true">
      <span className="hw-slot-mark" />
    </span>
  )
}

function Sign() {
  return (
    <span className="hw-obj hw-sign">
      <span className="hw-sign-plate">
        <span className="hw-sign-borough">SW1</span>
        <span className="hw-sign-glyph">L</span>
        <span className="hw-sign-screw hw-sign-screw--a" />
        <span className="hw-sign-screw hw-sign-screw--b" />
        <span className="hw-sign-shine" />
      </span>
    </span>
  )
}

function Tape() {
  return (
    <span className="hw-obj hw-tape">
      <span className="hw-tape-hook" />
      <span className="hw-tape-blade">
        {[12, 13, 14, 15, 16].map((n) => (
          <i key={n}>{n}</i>
        ))}
      </span>
    </span>
  )
}

function Record({ hot, progress }: { hot: MotionValue<number>; progress: MotionValue<number> }) {
  const disc = useRef<HTMLSpanElement>(null)
  const angle = useRef(0)
  const speed = useSpring(hot, { stiffness: 40, damping: 14 })
  useAnimationFrame((_, delta) => {
    // Nothing to turn once the ring has thrown it out of frame.
    if (progress.get() > RING_LEAVE[1]) return
    // 33⅓ rpm would blur the label; this is a slow turntable you can read.
    angle.current = (angle.current + (delta / 1000) * (38 + speed.get() * 520)) % 360
    if (disc.current) disc.current.style.transform = `rotate(${angle.current.toFixed(2)}deg)`
  })
  return (
    <span className="hw-obj hw-record">
      <span className="hw-record-disc" ref={disc}>
        <span className="hw-record-label">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <path id="hw-label-arc" d="M50 50 m-34 0 a34 34 0 1 1 68 0 a34 34 0 1 1 -68 0" fill="none" />
            <text fontSize="9.5" letterSpacing="2" fontFamily="var(--mono)" fontWeight="600" fill="#1a0b03">
              <textPath href="#hw-label-arc">RK · SIDE A · PORTFOLIO · 33⅓ ·</textPath>
            </text>
          </svg>
        </span>
      </span>
      <span className="hw-record-sheen" />
    </span>
  )
}

// ---------- motion -----------------------------------------------------------

type Entrance = { from: TargetAndTransition; to: TargetAndTransition; transition: Transition }

// How each object arrives: the physics of what it is.
// Offsets are in pixels from the letter height u: framer leaves unit strings
// unresolved while an animation waits out its delay.
const entrance = (u: number): Record<Kind, Entrance> => ({
  // A loose page drifts down and settles, swinging past level.
  page: {
    from: { y: -0.7 * u, rotate: -26, rotateX: 55, opacity: 0 },
    to: { y: 0, rotate: -3, rotateX: 0, opacity: 1 },
    transition: { type: 'spring', stiffness: 70, damping: 9, mass: 1.1, opacity: { duration: 0.35 } },
  },
  // A stamp comes down hard and lifts a hair.
  stamp: {
    from: { scale: 1.9, opacity: 0, rotate: -14 },
    to: { scale: 1, opacity: 1, rotate: -5 },
    transition: { type: 'spring', stiffness: 520, damping: 26, mass: 0.7, opacity: { duration: 0.12 } },
  },
  // The thumb index slides out of the book.
  index: {
    from: { x: -0.4 * u, opacity: 0, rotateY: -40 },
    to: { x: 0, opacity: 1, rotateY: 0 },
    transition: { type: 'spring', stiffness: 160, damping: 18, opacity: { duration: 0.3 } },
  },
  // Wood type is dropped onto the bed and rocks to rest.
  block: {
    from: { y: -1.4 * u, rotateX: 80, rotateZ: 14, opacity: 0 },
    to: { y: 0, rotateX: 0, rotateZ: 0, opacity: 1 },
    transition: { type: 'spring', stiffness: 210, damping: 13, mass: 1.2, opacity: { duration: 0.2 } },
  },
  // A magazine cut-out is slapped on and wobbles where the tape holds it.
  cutout: {
    from: { scale: 0.55, rotate: 26, opacity: 0 },
    to: { scale: 1, rotate: 4, opacity: 1 },
    transition: { type: 'spring', stiffness: 420, damping: 11, opacity: { duration: 0.15 } },
  },
  ring: { from: {}, to: {}, transition: {} },
  // An enamel sign is lifted into place from below.
  sign: {
    from: { y: 0.55 * u, rotate: 9, opacity: 0 },
    to: { y: 0, rotate: -2, opacity: 1 },
    transition: { type: 'spring', stiffness: 150, damping: 14, opacity: { duration: 0.3 } },
  },
  // A tape measure is pulled out and springs a little past its stop.
  tape: {
    from: { scaleY: 0, opacity: 1 },
    to: { scaleY: 1, opacity: 1 },
    transition: { type: 'spring', stiffness: 260, damping: 10 },
  },
  // A record rolls in on its edge and drops flat.
  record: {
    from: { x: 1.2 * u, rotate: 220, opacity: 0 },
    to: { x: 0, rotate: 0, opacity: 1 },
    transition: { type: 'spring', stiffness: 90, damping: 15, opacity: { duration: 0.25 } },
  },
})

// Small reactions under the cursor.
const HOVER: Partial<Record<Kind, TargetAndTransition>> = {
  page: { rotate: -7, y: -10, transition: { type: 'spring', stiffness: 200, damping: 10 } },
  stamp: { scale: [1, 0.9, 1.04, 1], transition: { duration: 0.42, times: [0, 0.25, 0.6, 1] } },
  index: { x: 14, transition: { type: 'spring', stiffness: 300, damping: 14 } },
  block: { rotateY: -38, rotateX: 18, transition: { type: 'spring', stiffness: 160, damping: 12 } },
  cutout: { rotate: [0, -9, 6, -3, 0], transition: { duration: 0.7 } },
  sign: { rotate: [0, 3, -2, 1, 0], transition: { duration: 0.8 } },
  tape: { scaleY: [1, 0.12, 1.08, 0.98, 1], transition: { duration: 0.9, times: [0, 0.3, 0.62, 0.8, 1] } },
}

function Letter({
  glyph,
  index,
  shown,
  reduced,
  progress,
  px,
  py,
  children,
  onHover,
  u,
}: {
  u: number
  glyph: Glyph
  index: number
  shown: boolean
  reduced: boolean
  progress: MotionValue<number>
  px: MotionValue<number>
  py: MotionValue<number>
  children: ReactNode
  onHover?: (on: boolean) => void
}) {
  const [a, b] = RING_LEAVE
  const [fx, fy, fr, fs] = glyph.fly
  // Thrown outward from the ring as it leaves, toward the camera.
  const x = useTransform(progress, [a, b], ['0vw', `${fx}vw`])
  const y = useTransform(progress, [a, b], ['0vh', `${fy}vh`])
  const rotate = useTransform(progress, [a, b], [0, fr])
  const scale = useTransform(progress, [a, b], [1, fs])
  const opacity = useTransform(progress, [a + 0.04, b - 0.02], [1, 0])
  const rotateY = useTransform(px, (v) => v * 16 * glyph.depth)
  const rotateX = useTransform(py, (v) => v * -12 * glyph.depth)
  const tx = useTransform(px, (v) => v * 9 * glyph.depth)
  const ty = useTransform(py, (v) => v * 7 * glyph.depth)
  const enter = entrance(u)[glyph.kind]
  // Every channel waits for the letter's turn, opacity included.
  const delay = 0.12 + index * 0.075
  const transition = Object.fromEntries(
    Object.entries(enter.transition).map(([k, v]) => [k, v && typeof v === 'object' ? { ...v, delay } : v]),
  ) as Transition
  const style = { '--w': glyph.w } as CSSProperties

  if (glyph.kind === 'ring') {
    return (
      <span className="hw-cell hw-cell--ring" style={style} data-cursor={glyph.cursor}>
        {children}
      </span>
    )
  }
  return (
    <span className={`hw-cell hw-cell--${glyph.kind}`} style={style} data-cursor={glyph.cursor}>
      <motion.span className="hw-fly" style={reduced ? { opacity } : { x, y, rotate, scale, opacity }}>
        <motion.span
          className="hw-in"
          initial={reduced ? false : enter.from}
          animate={shown || reduced ? enter.to : enter.from}
          transition={{ ...transition, delay }}
        >
          <motion.span
            className="hw-tilt"
            style={reduced ? undefined : { rotateX, rotateY, x: tx, y: ty }}
            whileHover={reduced ? undefined : HOVER[glyph.kind]}
            onHoverStart={() => onHover?.(true)}
            onHoverEnd={() => onHover?.(false)}
          >
            {children}
          </motion.span>
        </motion.span>
      </motion.span>
    </span>
  )
}

export function HeroWord({ shown, reduced, progress }: { shown: boolean; reduced: boolean; progress: MotionValue<number> }) {
  // One pointer, shared: every object leans by its own depth.
  const rawX = useMotionValue(0)
  const rawY = useMotionValue(0)
  const px = useSpring(rawX, { stiffness: 60, damping: 16, mass: 0.7 })
  const py = useSpring(rawY, { stiffness: 60, damping: 16, mass: 0.7 })
  const recordHot = useMotionValue(0)
  const rootRef = useRef<HTMLHeadingElement>(null)
  const lightRef = useRef<HTMLSpanElement>(null)
  const [u, setU] = useState(() => letterUnit())
  useEffect(() => {
    const measure = () => {
      const fs = rootRef.current ? parseFloat(getComputedStyle(rootRef.current).fontSize) : NaN
      setU(Number.isFinite(fs) && fs > 20 ? fs : letterUnit())
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  useEffect(() => {
    if (reduced) return
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      rawX.set((event.clientX / window.innerWidth - 0.5) * 2)
      rawY.set((event.clientY / window.innerHeight - 0.5) * 2)
      // A warm raking light follows the pointer across the objects.
      // Set on the light alone so the letters are not restyled per move.
      const light = lightRef.current
      if (light) {
        const r = light.getBoundingClientRect()
        light.style.setProperty('--lx', `${(((event.clientX - r.left) / r.width) * 100).toFixed(1)}%`)
        light.style.setProperty('--ly', `${(((event.clientY - r.top) / r.height) * 100).toFixed(1)}%`)
      }
    }
    window.addEventListener('pointermove', move)
    return () => window.removeEventListener('pointermove', move)
  }, [rawX, rawY, reduced])

  // The ring arrives in its slot a beat after the letters start landing,
  // overshooting a touch, like something caught.
  useEffect(() => {
    if (reduced) {
      ringIntro.value = 1
      return
    }
    if (!shown) return
    const controls = animate(ringIntro.value, 1, {
      delay: 0.5,
      duration: 1.3,
      ease: [0.22, 1.32, 0.36, 1],
      onUpdate: (v) => {
        ringIntro.value = v
      },
    })
    return () => controls.stop()
  }, [shown, reduced])

  const objects: Record<Kind, ReactNode> = {
    page: <Page />,
    stamp: <Stamp />,
    index: <ThumbIndex />,
    block: <WoodType />,
    cutout: <Cutout />,
    ring: <RingSlot />,
    sign: <Sign />,
    tape: <Tape />,
    record: <Record hot={recordHot} progress={progress} />,
  }

  const letter = (g: Glyph, i: number) => (
    <Letter
      key={g.kind + i}
      glyph={g}
      index={i}
      shown={shown}
      reduced={reduced}
      progress={progress}
      px={px}
      py={py}
      u={u}
      onHover={g.kind === 'record' ? (on) => recordHot.set(on ? 1 : 0) : undefined}
    >
      {objects[g.kind]}
    </Letter>
  )

  const entryOpacity = useTransform(progress, [0.03, 0.16], [1, 0])

  return (
    <h1 className="hw" ref={rootRef} aria-label={`Portfolio of ${site.name}`}>
      <motion.span className="hw-entry" aria-hidden="true" style={{ opacity: entryOpacity }}>
        <motion.span
          className="hw-entry-in"
          initial={reduced ? false : { opacity: 0, y: 10 }}
          animate={shown || reduced ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
          transition={{ delay: 0.95, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        >
          <b>port·fo·li·o</b>
          <i>/pɔːtˈfəʊ.li.əʊ/</i>
          <em>noun</em>
          <span>a flat case for loose pages; the work they hold.</span>
        </motion.span>
      </motion.span>
      <span className="hw-word" aria-hidden="true">
        <span className="hw-line">{WORD.slice(0, BREAK).map((g, i) => letter(g, i))}</span>
        <span className="hw-line">{WORD.slice(BREAK).map((g, i) => letter(g, i + BREAK))}</span>
      </span>
      <motion.span className="hw-light" ref={lightRef} aria-hidden="true" style={{ opacity: entryOpacity }} />
    </h1>
  )
}
