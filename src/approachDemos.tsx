import { motion, useAnimationFrame, useMotionValueEvent, useTransform } from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import { useEffect, useMemo, useRef } from 'react'
import type { Ref } from 'react'
import type { Demo } from './content'

/* ---------------------------------------------------------------------------
   HOW I WORK — the demonstrations. Each principle proves itself beside its
   words, drawn in a 600 × 480 box and driven by the scroll (b runs 0 to 1
   while the principle is on screen):

   motion   six tiles fly into a grid along curves and keep their trails, so
            you can see where each came from; then one changes, and a ring
            shows which.
   speed    the page's real frame rate on the visitor's device, live, with a
            strip of the last frames and the same motion in three devices.
   system   the scales for space, type and time, drawn on one baseline grid;
            the curve is the site's own easing.
   details  a small interface under a loupe: inside the lens each detail is
            finished (focus ring, caret, loading shimmer, empty-state copy).
--------------------------------------------------------------------------- */

const W = 600
const H = 480
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)

export function DemoView({ demo, b, color, live }: { demo: Demo; b: MotionValue<number>; color: string; live: boolean }) {
  const inner =
    demo === 'motion' ? <MotionDemo b={b} color={color} /> : demo === 'speed' ? <SpeedDemo b={b} color={color} live={live} /> : demo === 'system' ? <SystemDemo b={b} color={color} live={live} /> : <DetailsDemo b={b} color={color} live={live} />
  return (
    <svg className="ap-demo-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      {inner}
    </svg>
  )
}

// ── motion explains ────────────────────────────────────────────────────────

const TILE = { w: 120, h: 88, gap: 22 }
const GRID_X = (W - (3 * TILE.w + 2 * TILE.gap)) / 2
const GRID_Y = (H - (2 * TILE.h + TILE.gap)) / 2
const ORIGINS: [number, number][] = [
  [-40, 30],
  [W + 50, 10],
  [W + 40, H - 30],
  [30, H + 40],
  [W * 0.55, -70],
  [-60, H * 0.62],
]

function MotionDemo({ b, color }: { b: MotionValue<number>; color: string }) {
  const tiles = useMemo(
    () =>
      ORIGINS.map(([ox, oy], i) => {
        const col = i % 3
        const row = Math.floor(i / 3)
        const tx = GRID_X + col * (TILE.w + TILE.gap) + TILE.w / 2
        const ty = GRID_Y + row * (TILE.h + TILE.gap) + TILE.h / 2
        // a curve that bows to one side
        const mx = (ox + tx) / 2
        const my = (oy + ty) / 2
        const dx = tx - ox
        const dy = ty - oy
        const bow = i % 2 ? 0.32 : -0.32
        const cx = mx - dy * bow
        const cy = my + dx * bow
        return { ox, oy, tx, ty, cx, cy, d: `M${ox},${oy} Q${cx.toFixed(1)},${cy.toFixed(1)} ${tx},${ty}` }
      }),
    [],
  )
  return (
    <g>
      {tiles.map((t, i) => (
        <Tile key={i} t={t} i={i} b={b} color={color} />
      ))}
      <Changed b={b} color={color} x={tiles[4].tx} y={tiles[4].ty} />
    </g>
  )
}

type TileSpec = { ox: number; oy: number; tx: number; ty: number; cx: number; cy: number; d: string }
function Tile({ t, i, b, color }: { t: TileSpec; i: number; b: MotionValue<number>; color: string }) {
  const k = useTransform(b, (x) => easeOut(clamp01((x - 0.04 - i * 0.055) / 0.34)))
  const tx = useTransform(k, (s) => (1 - s) * (1 - s) * t.ox + 2 * (1 - s) * s * t.cx + s * s * t.tx - TILE.w / 2)
  const ty = useTransform(k, (s) => (1 - s) * (1 - s) * t.oy + 2 * (1 - s) * s * t.cy + s * s * t.ty - TILE.h / 2)
  const transform = useTransform([tx, ty], ([x, y]) => `translate(${x}px, ${y}px)`)
  const trail = useTransform(b, (x) => 0.55 * (1 - smooth(0.86, 0.98, x)))
  const changed = useTransform(b, (x) => (i === 4 ? smooth(0.66, 0.74, x) : 0))
  const fill = useTransform(changed, (c) => (c > 0.5 ? color : '#121212'))
  return (
    <g>
      <motion.path d={t.d} className="ap-trail" style={{ pathLength: k, opacity: trail, stroke: color }} />
      <motion.circle cx={t.ox} cy={t.oy} r="4" className="ap-origin" style={{ opacity: useTransform(k, (s) => (s > 0 ? 0.9 : 0)), stroke: color }} />
      <motion.g style={{ transform }}>
        <motion.rect width={TILE.w} height={TILE.h} rx="10" style={{ fill, stroke: color }} className="ap-tile" />
        <rect x="14" y="16" width="44" height="6" rx="3" className="ap-tile-line" />
        <rect x="14" y="30" width="72" height="6" rx="3" className="ap-tile-line" />
      </motion.g>
    </g>
  )
}

function Changed({ b, color, x, y }: { b: MotionValue<number>; color: string; x: number; y: number }) {
  const r = useTransform(b, [0.68, 0.9], [40, 120])
  const opacity = useTransform(b, [0.68, 0.72, 0.9], [0, 0.9, 0])
  const label = useTransform(b, [0.72, 0.78], [0, 1])
  return (
    <g>
      <motion.circle cx={x} cy={y} r={r} className="ap-ring" style={{ opacity, stroke: color }} />
      <motion.text x={x} y={y + TILE.h / 2 + 34} textAnchor="middle" className="ap-label" style={{ opacity: label, fill: color }}>
        WHAT CHANGED
      </motion.text>
      <motion.text x={ORIGINS[0][0] + 60} y={ORIGINS[0][1] + 34} className="ap-label" style={{ opacity: useTransform(b, [0.12, 0.2], [0, 1]) }}>
        CAME FROM HERE
      </motion.text>
    </g>
  )
}

// ── fast on any device ─────────────────────────────────────────────────────

const BARS = 72

function SpeedDemo({ b, color, live }: { b: MotionValue<number>; color: string; live: boolean }) {
  const fps = useRef<SVGTextElement>(null)
  const ms = useRef<SVGTextElement>(null)
  const bars = useRef<(SVGRectElement | null)[]>([])
  const dots = useRef<(SVGCircleElement | null)[]>([])
  const times = useRef<number[]>([])
  const last = useRef(0)
  const shown = useRef(0)

  // The real frame rate of this page on this device, while it is on screen.
  useAnimationFrame((now) => {
    if (!live) {
      last.current = 0
      return
    }
    if (last.current) {
      const dt = Math.min(100, now - last.current)
      times.current.push(dt)
      if (times.current.length > BARS) times.current.shift()
    }
    last.current = now
    const list = times.current
    if (list.length) {
      const avg = list.slice(-30).reduce((a, c) => a + c, 0) / Math.min(30, list.length)
      if (now - shown.current > 220) {
        shown.current = now
        if (fps.current) fps.current.textContent = String(Math.round(1000 / avg))
        if (ms.current) ms.current.textContent = `${avg.toFixed(1)} ms a frame`
      }
      for (let i = 0; i < BARS; i++) {
        const v = list[list.length - BARS + i]
        const bar = bars.current[i]
        if (!bar) continue
        const h = v ? Math.min(70, v * 2.6) : 0
        bar.setAttribute('height', h.toFixed(1))
        bar.setAttribute('y', (452 - h).toFixed(1))
        bar.classList.toggle('is-slow', !!v && v > 20)
      }
    }
    // the same motion, in three screens
    const t = now / 1000
    DEVICES.forEach((d, i) => {
      const dot = dots.current[i]
      if (!dot) return
      const a = t * 2.2
      dot.setAttribute('cx', (d.x + d.w / 2 + Math.cos(a) * d.w * 0.28).toFixed(1))
      dot.setAttribute('cy', (d.y + d.h / 2 + Math.sin(a) * d.h * 0.24).toFixed(1))
    })
  })

  const frames = useTransform(b, [0.05, 0.3], [0, 1])
  const numberOn = useTransform(b, [0.08, 0.2], [0, 1])
  return (
    <g>
      <motion.g style={{ opacity: numberOn }}>
        <text ref={fps} x="20" y="150" className="ap-fps" style={{ fill: color }}>
          60
        </text>
        <text x="24" y="186" className="ap-label">
          FRAMES A SECOND, HERE, NOW
        </text>
        <text ref={ms} x="24" y="208" className="ap-label ap-label-dim">
          16.7 ms a frame
        </text>
      </motion.g>
      {DEVICES.map((d, i) => (
        <g key={d.name}>
          <motion.rect x={d.x} y={d.y} width={d.w} height={d.h} rx={d.r} className="ap-device" style={{ pathLength: frames }} />
          {d.name === 'laptop' && <motion.path d={`M${d.x - 22},${d.y + d.h + 8} H${d.x + d.w + 22}`} className="ap-device" style={{ pathLength: frames }} />}
          <circle
            ref={(el) => {
              dots.current[i] = el
            }}
            r={d.name === 'phone' ? 5 : 7}
            style={{ fill: color }}
          />
          <text x={d.x + d.w / 2} y={d.y + d.h + (d.name === 'laptop' ? 34 : 24)} textAnchor="middle" className="ap-label ap-label-dim">
            {d.name.toUpperCase()}
          </text>
        </g>
      ))}
      <motion.g style={{ opacity: frames }}>
        {Array.from({ length: BARS }, (_, i) => (
          <rect
            key={i}
            ref={(el) => {
              bars.current[i] = el
            }}
            x={20 + i * 7.9}
            y="452"
            width="5"
            height="0"
            className="ap-bar"
            style={{ fill: color }}
          />
        ))}
        <line x1="20" x2="588" y1={452 - 16.7 * 2.6} y2={452 - 16.7 * 2.6} className="ap-guide" />
        <text x="588" y={446 - 16.7 * 2.6} textAnchor="end" className="ap-label ap-label-dim">
          16.7 MS
        </text>
      </motion.g>
    </g>
  )
}

const DEVICES = [
  { name: 'phone', x: 318, y: 40, w: 58, h: 108, r: 12 },
  { name: 'tablet', x: 404, y: 30, w: 96, h: 128, r: 10 },
  { name: 'laptop', x: 330, y: 200, w: 200, h: 120, r: 6 },
]

// ── one system ─────────────────────────────────────────────────────────────

const SPACE = [4, 8, 12, 16, 24, 32, 48, 64]
const TYPE = [12, 15, 19, 24, 30, 37]
// the site's own easing curve: cubic-bezier(.16, 1, .3, 1)
const CURVE = [0.16, 1, 0.3, 1]
function bez(t: number, p1: number, p2: number) {
  const u = 1 - t
  return 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t
}

function SystemDemo({ b, color, live }: { b: MotionValue<number>; color: string; live: boolean }) {
  const grid = useTransform(b, [0.02, 0.2], [0, 1])
  const curve = useTransform(b, [0.42, 0.68], [0, 1])
  const curveD = useMemo(() => {
    const x0 = 410
    const y0 = 360
    const s = 160
    let d = ''
    for (let i = 0; i <= 40; i++) {
      const t = i / 40
      const x = x0 + bez(t, CURVE[0], CURVE[2]) * s
      const y = y0 - bez(t, CURVE[1], CURVE[3]) * s
      d += `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`
    }
    return d
  }, [])
  const dot = useRef<SVGCircleElement>(null)
  useAnimationFrame((now) => {
    if (!live || !dot.current) return
    const t = ((now / 1000) % 1.6) / 1.2
    const k = Math.min(1, t)
    dot.current.setAttribute('cx', (410 + bez(k, CURVE[0], CURVE[2]) * 160).toFixed(1))
    dot.current.setAttribute('cy', (360 - bez(k, CURVE[1], CURVE[3]) * 160).toFixed(1))
  })
  const curveOn = useTransform(curve, (c) => (c > 0.98 ? 1 : 0))
  return (
    <g>
      <motion.g style={{ opacity: grid }}>
        {Array.from({ length: 16 }, (_, i) => (
          <line key={i} x1="0" x2={W} y1={40 + i * 26} y2={40 + i * 26} className="ap-baseline" />
        ))}
      </motion.g>
      <text x="20" y="30" className="ap-label" style={{ fill: color }}>
        SPACE
      </text>
      {SPACE.map((v, i) => (
        <SpaceBar key={v} v={v} i={i} b={b} color={color} />
      ))}
      <text x="200" y="30" className="ap-label" style={{ fill: color }}>
        TYPE ×1.25
      </text>
      {TYPE.map((v, i) => (
        <TypeStep key={v} v={v} i={i} b={b} />
      ))}
      <text x="410" y="30" className="ap-label" style={{ fill: color }}>
        TIME
      </text>
      <motion.g style={{ opacity: useTransform(b, [0.4, 0.46], [0, 1]) }}>
        <path d="M410,360 H570 M410,360 V200" className="ap-guide" />
        <motion.path d={curveD} className="ap-curve" style={{ pathLength: curve, stroke: color }} />
        <motion.circle ref={dot} cx="410" cy="360" r="6" style={{ fill: color, opacity: curveOn }} />
        <text x="410" y="392" className="ap-label ap-label-dim">
          EASE-OUT .16 1 .3 1
        </text>
        <text x="410" y="412" className="ap-label ap-label-dim">
          240 · 600 · 900 MS
        </text>
      </motion.g>
    </g>
  )
}

function SpaceBar({ v, i, b, color }: { v: number; i: number; b: MotionValue<number> ; color: string }) {
  const w = useTransform(b, (x) => v * 2.2 * easeOut(clamp01((x - 0.1 - i * 0.03) / 0.22)))
  const y = 66 + i * 52 - 20
  return (
    <g>
      <motion.rect x="20" y={y} height="14" rx="2" width={w} style={{ fill: color }} className="ap-space" />
      <text x="20" y={y + 34} className="ap-label ap-label-dim">
        {v}
      </text>
    </g>
  )
}

function TypeStep({ v, i, b }: { v: number; i: number; b: MotionValue<number> }) {
  const on = useTransform(b, (x) => smooth(0.24 + i * 0.035, 0.3 + i * 0.035, x))
  const y = useTransform(on, (o) => (1 - o) * 14)
  const base = 66 + i * 60 + (v * 1.6 - 19)
  return (
    <motion.g style={{ opacity: on, y }}>
      <text x="200" y={base} className="ap-aa" style={{ fontSize: v * 1.6 }}>
        Aa
      </text>
      <text x="340" y={base} textAnchor="end" className="ap-label ap-label-dim">
        {v}
      </text>
    </motion.g>
  )
}

// ── the small things ───────────────────────────────────────────────────────

const LOUPE = 74
const ZOOM = 1.9
// where the lens stops: the button, the field, the list, the empty box
const STOPS: [number, number, string][] = [
  [148, 118, 'FOCUS'],
  [404, 118, 'TYPING'],
  [180, 318, 'LOADING'],
  [430, 330, 'EMPTY'],
]

function UI({ finished, color, caret }: { finished: boolean; color: string; caret?: Ref<SVGRectElement> }) {
  const ink = finished ? '#ece8dc' : '#5b5953'
  const soft = finished ? '#2a2a2a' : '#1c1c1c'
  return (
    <g>
      {/* button */}
      <rect x="92" y="96" width="112" height="44" rx="22" style={{ fill: finished ? color : soft }} />
      <text x="148" y="123" textAnchor="middle" className="ap-ui-text" style={{ fill: finished ? '#050505' : ink }}>
        Send
      </text>
      {finished && <rect x="86" y="90" width="124" height="56" rx="28" className="ap-focus" style={{ stroke: color }} />}
      {/* field */}
      <rect x="300" y="96" width="208" height="44" rx="8" style={{ fill: soft, stroke: finished ? '#5b5953' : 'none' }} />
      <text x="316" y="123" className="ap-ui-text" style={{ fill: ink }}>
        {finished ? 'rishabh' : ''}
      </text>
      {finished && <rect ref={caret} x="372" y="108" width="2" height="20" style={{ fill: color }} />}
      {/* list, loading */}
      {[0, 1, 2].map((k) => (
        <g key={k}>
          <rect x="92" y={262 + k * 40} width="28" height="28" rx="14" style={{ fill: soft }} />
          <rect x="132" y={266 + k * 40} width={finished ? 150 - k * 22 : 110} height="8" rx="4" style={{ fill: soft }} className={finished ? 'ap-shimmer' : undefined} />
          <rect x="132" y={280 + k * 40} width={finished ? 90 : 70} height="6" rx="3" style={{ fill: soft }} className={finished ? 'ap-shimmer' : undefined} />
        </g>
      ))}
      {/* empty state */}
      <rect x="350" y="262" width="160" height="136" rx="10" style={{ fill: 'none', stroke: soft, strokeDasharray: '5 5' }} />
      {finished ? (
        <>
          <text x="430" y="324" textAnchor="middle" className="ap-ui-text" style={{ fill: ink }}>
            Nothing here yet
          </text>
          <text x="430" y="346" textAnchor="middle" className="ap-ui-small" style={{ fill: color }}>
            Add the first one
          </text>
        </>
      ) : (
        <rect x="400" y="318" width="60" height="8" rx="4" style={{ fill: soft }} />
      )}
    </g>
  )
}

function DetailsDemo({ b, color, live }: { b: MotionValue<number>; color: string; live: boolean }) {
  // the lens travels between the stops and rests on each
  const at = useTransform(b, (x) => {
    const s = clamp01((x - 0.1) / 0.8) * (STOPS.length - 1)
    const i = Math.min(STOPS.length - 2, Math.floor(s))
    const f = s - i
    const e = smooth(0.3, 0.7, f)
    return [STOPS[i][0] + (STOPS[i + 1][0] - STOPS[i][0]) * e, STOPS[i][1] + (STOPS[i + 1][1] - STOPS[i][1]) * e, Math.round(s)] as const
  })
  const lx = useTransform(at, (a) => a[0])
  const ly = useTransform(at, (a) => a[1])
  const labelY = useTransform(ly, (y) => y + LOUPE + 24)
  // the magnified copy: an SVG transform attribute, so it scales about the lens
  const zoomed = useRef<SVGGElement>(null)
  const place = () => {
    const x = lx.get()
    const y = ly.get()
    zoomed.current?.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${ZOOM}) translate(${(-x).toFixed(1)} ${(-y).toFixed(1)})`)
  }
  useMotionValueEvent(lx, 'change', place)
  useMotionValueEvent(ly, 'change', place)
  useEffect(place)
  const lensOn = useTransform(b, [0.04, 0.12], [0, 1])
  const label = useRef<SVGTextElement>(null)
  const caret = useRef<SVGRectElement>(null)
  useAnimationFrame((now) => {
    if (!live) return
    if (caret.current) caret.current.style.opacity = Math.floor(now / 530) % 2 ? '0' : '1'
    if (label.current) label.current.textContent = STOPS[at.get()[2]][2]
  })
  const clipId = useMemo(() => `ap-lens-${Math.random().toString(36).slice(2, 8)}`, [])
  return (
    <g>
      <UI finished={false} color={color} />
      <defs>
        <clipPath id={clipId}>
          <motion.circle r={LOUPE} cx={lx} cy={ly} />
        </clipPath>
      </defs>
      <motion.g style={{ opacity: lensOn }}>
        <g clipPath={`url(#${clipId})`}>
          <motion.circle r={LOUPE} cx={lx} cy={ly} className="ap-lens-bg" />
          <g ref={zoomed}>
            <UI finished color={color} caret={caret} />
          </g>
        </g>
        <motion.circle r={LOUPE} cx={lx} cy={ly} style={{ stroke: color }} className="ap-lens" />
        <motion.text ref={label} className="ap-label" x={lx} y={labelY} style={{ fill: color }} textAnchor="middle">
          FOCUS
        </motion.text>
      </motion.g>
    </g>
  )
}
