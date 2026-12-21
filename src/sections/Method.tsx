import { motion, useAnimationFrame, useInView, useScroll, useTransform } from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { principles } from '../content'
import { useSmoothed } from '../useSmoothed'

/* ---------------------------------------------------------------------------
   METHOD — Notes to How I work. "From a rough idea to one system."

   Notes ends on black, after the paper tears. How I work is four principles,
   each card marked with the same small diagram: rings inside rings with an
   arc running round. The bridge shows where that diagram comes from.

   1. A dot of ink in the dark (the full stop after "more soon"). It starts to
      move and draws a rough, hand-drawn circle, like the circles on the notes.
      "Fig. 3 · A rough idea".
   2. The circle straightens: the wobble goes out of it, the overshoot closes,
      the line thins, and a crosshair and ticks measure it. "Fig. 4 · Made
      precise".
   3. It splits into four rings, one per principle, each in its card's colour,
      and they swing apart into a gyroscope while their names go by.
   4. The four rings swing back flat and nest inside each other: that is the
      cards' diagram exactly (rings at 100, 70, 40 and 10 percent).
      "Fig. 5 · One system".
   5. The centre opens. The black is cut away from the middle outward, the
      rings fly out past the edges, and through the hole is the real How I
      work section, already coming in.

   Notes and How I work themselves are untouched. The bridge overlaps the
   first screen of How I work (negative margin), so what shows through the
   opening is the section itself, not a picture of it.
--------------------------------------------------------------------------- */

const ACCENT: Record<string, string> = { acid: '#e7b65c', cyan: '#8fb2cf', pink: '#ff5bbd', orange: '#ff7b32' }
const NEST = [1, 0.7, 0.4, 0.1] // the cards' rings: inset 0, 15, 30 and 45 percent
const N = 96 // points on the drawn circle

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

// When things happen, as fractions of the bridge's scroll.
const T = {
  dot: [0.02, 0.06],
  draw: [0.06, 0.24],
  precise: [0.24, 0.38],
  split: [0.38, 0.5],
  names: [0.44, 0.64],
  nest: [0.64, 0.77],
  open: [0.8, 0.97],
}

export function Method() {
  const ref = useRef<HTMLElement | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const rings = useRef<(HTMLDivElement | null)[]>([])
  const gyro = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { margin: '20% 0px 20% 0px' })
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const p = useSmoothed(scrollYProgress, 90)
  const [size, setSize] = useState({ w: 1440, h: 900 })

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

  // The diagram's size and centre, in the stage's pixels.
  const D = Math.min(size.w, size.h) * 0.66
  const cx = size.w / 2
  const cy = size.h * (size.w / size.h < 0.9 ? 0.44 : 0.5)

  // The ink circle: rough (wobbly, overshooting, tilted) to precise.
  const paint = useCallback(
    (x: number) => {
      const el = svg.current
      if (!el) return
      const R = D / 2
      const m = smooth(T.precise[0], T.precise[1], x)
      const drawn = smooth(T.draw[0], T.draw[1], x)
      const turns = lerp(1.12, 1, m)
      const tilt = lerp(-0.14, 0, m)
      const wob = 1 - m
      const k = drawn * N
      let d = ''
      let hx = cx
      let hy = cy
      for (let i = 0; i <= Math.ceil(k); i++) {
        const f = Math.min(i, k) / N
        const t = f * Math.PI * 2 * turns - Math.PI / 2
        const n = wob * (0.05 * Math.sin(3 * t + 1.3) + 0.028 * Math.sin(5 * t + 0.4) + 0.017 * Math.sin(9 * t + 2.2))
        const rx = R * (1 + n) * lerp(1.05, 1, m)
        const ry = R * (1 + n) * lerp(0.93, 1, m)
        const ux = Math.cos(t) * rx
        const uy = Math.sin(t) * ry
        hx = cx + ux * Math.cos(tilt) - uy * Math.sin(tilt)
        hy = cy + ux * Math.sin(tilt) + uy * Math.cos(tilt)
        d += `${i ? 'L' : 'M'}${hx.toFixed(1)},${hy.toFixed(1)}`
      }
      const ink = el.querySelector<SVGPathElement>('[data-m="ink"]')
      if (ink) {
        ink.setAttribute('d', drawn > 0 ? d : '')
        ink.style.strokeWidth = String(lerp(2.8, 1.2, m))
        ink.style.opacity = String(1 - smooth(T.split[0], T.split[0] + 0.04, x))
      }
      // The pen: a dot of ink that appears, then rides the end of the line.
      const dot = el.querySelector<SVGCircleElement>('[data-m="dot"]')
      if (dot) {
        const appear = smooth(T.dot[0], T.dot[1], x)
        const done = drawn >= 1 ? 1 - smooth(T.draw[1], T.draw[1] + 0.04, x) : 1
        dot.setAttribute('cx', (drawn > 0 ? hx : cx).toFixed(1))
        dot.setAttribute('cy', (drawn > 0 ? hy : cy - R).toFixed(1))
        dot.setAttribute('r', (lerp(1, 5, appear) * (drawn > 0 ? 0.8 : 1)).toFixed(2))
        dot.style.opacity = String(appear * done)
      }
      // Measurements, as the circle is made precise.
      const measure = smooth(T.precise[0] + 0.04, T.precise[1], x) * (1 - smooth(T.split[0], T.split[0] + 0.05, x))
      el.querySelectorAll<SVGElement>('[data-m="measure"]').forEach((node) => (node.style.opacity = String(measure)))
    },
    [D, cx, cy],
  )

  // The rings (CSS 3D): split into a gyroscope, swing back flat and nest, then
  // fly out as the centre opens. Driven by scroll, with a small drift in time.
  const stagger = (k: number) => k * 0.018
  const frame = useCallback(
    (time: number) => {
      const x = p.get()
      const t = time / 1000
      const show = smooth(T.split[0] - 0.01, T.split[0] + 0.01, x)
      const s = smooth(T.split[0], T.split[1], x)
      const u = smooth(T.nest[0], T.nest[1], x)
      const o = smooth(T.open[0], T.open[1], x)
      const R = D / 2
      // the opening: from the innermost ring to past the screen's corners
      const cover = Math.hypot(Math.max(cx, size.w - cx), Math.max(cy, size.h - cy)) * 1.04
      const hole = o > 0 ? lerp(R * NEST[3], cover, o * o) : 0
      const grow = o > 0 ? hole / (R * NEST[3]) : 1
      const g = gyro.current
      if (g) {
        const sway = (1 - u) * s
        g.style.transform = `rotateX(${(14 + Math.sin(t * 0.5) * 6) * sway}deg) rotateY(${((x - T.split[0]) * 420 + Math.sin(t * 0.4) * 10) * sway}deg)`
      }
      rings.current.forEach((ring, k) => {
        if (!ring) return
        const sk = smooth(T.split[0] + stagger(k), T.split[1] + stagger(k), x) * (1 - u)
        // size set directly (not scaled) so the line stays a hairline
        const size = D * lerp(1, NEST[k], u) * grow
        ring.style.width = `${size.toFixed(1)}px`
        ring.style.height = `${size.toFixed(1)}px`
        ring.style.transform = `translate(-50%, -50%) rotateZ(${k * 45 * sk}deg) rotateX(${(58 + k * 7) * sk}deg)`
        // the ring whose name is up glows
        const w = T.names[0] + k * 0.05
        const lit = smooth(w, w + 0.02, x) * (1 - smooth(w + 0.05, w + 0.07, x))
        ring.style.opacity = String(show * (0.72 + 0.28 * Math.max(lit, u)) * (1 - smooth(0.9, 1, o)))
        ring.style.setProperty('--ring-tint', String(1 - s))
        ring.style.setProperty('--arc', `${(t * (40 + k * 14) + x * 720) % 360}deg`)
      })
      const st = stage.current
      if (st) {
        const mask = hole > 0 ? `radial-gradient(circle at ${cx.toFixed(1)}px ${cy.toFixed(1)}px, transparent ${hole.toFixed(1)}px, #000 ${(hole + 1.5).toFixed(1)}px)` : 'none'
        st.style.maskImage = mask
        st.style.setProperty('-webkit-mask-image', mask)
      }
    },
    [p, D, cx, cy, size.w, size.h],
  )

  const live = useRef(false)
  live.current = inView
  useAnimationFrame((time) => {
    if (live.current) frame(time)
  })
  useEffect(() => {
    const draw = (x: number) => {
      paint(x)
      frame(performance.now())
    }
    draw(p.get())
    return p.on('change', paint)
  }, [p, paint, frame])

  // Captions and names.
  const fig3 = useTransform(p, [T.dot[0], T.dot[1], T.precise[0], T.precise[0] + 0.04], [0, 1, 1, 0])
  const fig4 = useTransform(p, [T.precise[0] + 0.04, T.precise[0] + 0.08, T.split[0], T.split[0] + 0.04], [0, 1, 1, 0])
  const fig5 = useTransform(p, [T.nest[0] + 0.04, T.nest[1], T.open[0], T.open[0] + 0.05], [0, 1, 1, 0])
  // The cut: raw scroll, so the bridge can't slide over the section after it.
  const stageOpacity = useTransform(scrollYProgress, (r) => (r >= 0.998 ? 0 : 1))

  const R = D / 2
  return (
    <section className="mt" ref={ref} aria-hidden="true">
      <motion.div className="mt-stage" ref={stage} style={{ opacity: stageOpacity }}>
        <svg ref={svg} className="mt-svg" viewBox={`0 0 ${size.w} ${size.h}`} preserveAspectRatio="none">
          <g data-m="measure" className="mt-measure">
            <line x1={cx - R - 40} y1={cy} x2={cx + R + 40} y2={cy} />
            <line x1={cx} y1={cy - R - 40} x2={cx} y2={cy + R + 40} />
            {Array.from({ length: 24 }, (_, k) => {
              const a = (k / 24) * Math.PI * 2
              const r1 = R + (k % 6 === 0 ? 10 : 5)
              return <line key={k} x1={cx + Math.cos(a) * (R + 2)} y1={cy + Math.sin(a) * (R + 2)} x2={cx + Math.cos(a) * r1} y2={cy + Math.sin(a) * r1} />
            })}
            <text x={cx + R + 18} y={cy - 10}>
              R 1.000
            </text>
          </g>
          <path data-m="ink" className="mt-ink" />
          <circle data-m="dot" className="mt-dot" r="1" />
        </svg>
        <div className="mt-gyro-wrap" style={{ left: cx, top: cy }}>
          <div className="mt-gyro" ref={gyro}>
            {principles.map((pr, k) => (
              <div
                key={pr.id}
                className="mt-ring"
                ref={(el) => {
                  rings.current[k] = el
                }}
                style={{ width: D, height: D, '--ring': ACCENT[pr.accent] ?? ACCENT.acid } as CSSProperties}
              >
                <i />
              </div>
            ))}
          </div>
        </div>
        <div className="mt-names">
          {principles.map((pr, k) => (
            <Name key={pr.id} k={k} p={p} title={pr.title} color={ACCENT[pr.accent] ?? ACCENT.acid} />
          ))}
        </div>
        <div className="mt-figs">
          <motion.span style={{ opacity: fig3 }}>
            <b>Fig. 3</b> A rough idea
          </motion.span>
          <motion.span style={{ opacity: fig4 }}>
            <b>Fig. 4</b> Made precise
          </motion.span>
          <motion.span style={{ opacity: fig5 }}>
            <b>Fig. 5</b> One system
          </motion.span>
        </div>
      </motion.div>
    </section>
  )
}

function Name({ k, p, title, color }: { k: number; p: MotionValue<number>; title: string; color: string }) {
  const w = T.names[0] + k * 0.05
  const opacity = useTransform(p, [w, w + 0.015, w + 0.05, w + 0.065], [0, 1, 1, 0])
  const y = useTransform(p, [w, w + 0.065], [26, -26])
  return (
    <motion.p style={{ opacity, y }}>
      <small style={{ color }}>0{k + 1}</small>
      {title.split('\n').map((line) => (
        <span key={line}>{line}</span>
      ))}
    </motion.p>
  )
}
