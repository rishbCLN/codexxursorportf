import { useAnimationFrame } from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { G, handOf, rippleFront, rippleLambda } from './gatherTiming'
import { inkBlob } from './inkBlob'
import { TOOLKIT_CLUSTERS, TOOLKIT_TOOLS } from './toolkitData'
import { CAMERA, CLUSTER_SIZE, ICONS, LOGO_FIT, MIND_RADIUS, MISSING_ICON, fitFor, logoPoint, orbitClock, ringPoint } from './toolkitOrbit'

/* ---------------------------------------------------------------------------
   GATHER (the drawing). Notes ends with the screen flooded in ink; this takes
   that ink back up and turns it into the Toolkit.

   1. The ink pulls in from the edges of the screen, leaving drops behind
      that get dragged back, until it is one round drop in the middle.
   2. A spark catches inside it and the drop clears into glass, at exactly
      the size and place of the Toolkit's glass sphere.
   3. The tools are thrown out of the drop, ring by ring: each logo leaves
      the surface as ink and takes its own colour as it flies to its place in
      the orbit, while that ring's path draws in.
   4. The orbit runs on the same clock as the 3D one (toolkitOrbit.ts). Once
      the Toolkit is pinned behind the bridge, a ripple spreads out from the
      glass: rings of light, and bands just ahead of the front where the 3D
      world already glints through. Each flat logo lifts as the front nears
      it, then the front passes and it is the real 3D logo, which swells
      from flat to solid (ToolkitCortex.tsx), logo for logo, outward.

   Everything is drawn in one SVG in the stage's own pixels, projected with
   the Toolkit's camera.
--------------------------------------------------------------------------- */


const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

const N = TOOLKIT_TOOLS.length
const DROPS = 11 // drops left behind as the ink pulls in

// Brand colours as-is, except near-black logos, lifted to warm off-white (as
// the 3D orbit does).
function displayColor(hex: string) {
  const r = parseInt(hex.slice(0, 2), 16) / 255
  const g = parseInt(hex.slice(2, 4), 16) / 255
  const b = parseInt(hex.slice(4, 6), 16) / 255
  return 0.299 * r + 0.587 * g + 0.114 * b < 0.16 ? '#efe9ff' : `#${hex}`
}

// The Toolkit's camera: at CAMERA.position, looking at the origin.
function makeProjector(w: number, h: number) {
  const C = CAMERA.position
  const L = Math.hypot(C[0], C[1], C[2])
  const f = [-C[0] / L, -C[1] / L, -C[2] / L]
  let r = [-f[2], 0, f[0]] // f × (0, 1, 0)
  const rl = Math.hypot(r[0], r[1], r[2]) || 1
  r = r.map((v) => v / rl)
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]
  const T = Math.tan((CAMERA.fov * Math.PI) / 360)
  const aspect = w / h
  const fit = fitFor(2 * T * L * aspect)
  // world point (already in the orbit's own space) → [x px, y px, depth]
  const project = (P: [number, number, number], out: [number, number, number]) => {
    const dx = P[0] * fit - C[0]
    const dy = P[1] * fit - C[1]
    const dz = P[2] * fit - C[2]
    const xc = dx * r[0] + dy * r[1] + dz * r[2]
    const yc = dx * u[0] + dy * u[1] + dz * u[2]
    const zc = dx * f[0] + dy * f[1] + dz * f[2]
    out[0] = (1 + xc / (zc * T * aspect)) * 0.5 * w
    out[1] = (1 - yc / (zc * T)) * 0.5 * h
    out[2] = zc
    return out
  }
  // pixels per world unit at a depth
  const scaleAt = (zc: number) => (fit / (zc * T)) * 0.5 * h
  const R = MIND_RADIUS * fit
  const sphere = { x: w / 2, y: h / 2, r: (R / Math.sqrt(L * L - R * R) / T) * 0.5 * h, depth: L }
  return { project, scaleAt, sphere }
}

export default function GatherScene({ p, w, h, live }: { p: MotionValue<number>; w: number; h: number; live: boolean }) {
  const svg = useRef<SVGSVGElement>(null)
  const proj = useMemo(() => makeProjector(w, h), [w, h])
  const icons = useMemo(() => TOOLKIT_TOOLS.map((tool) => ICONS[tool.si] ?? MISSING_ICON), [])
  const colors = useMemo(() => icons.map((ic) => displayColor(ic.hex)), [icons])

  // The four orbit paths, projected once per size.
  const rings = useMemo(() => {
    const pt: [number, number, number] = [0, 0, 0]
    const sp: [number, number, number] = [0, 0, 0]
    return TOOLKIT_CLUSTERS.map((_, c) => {
      let d = ''
      for (let i = 0; i <= 96; i++) {
        ringPoint(c, (i / 96) * Math.PI * 2, pt)
        proj.project(pt, sp)
        d += `${i ? 'L' : 'M'}${sp[0].toFixed(1)},${sp[1].toFixed(1)}`
      }
      return d
    })
  }, [proj])

  // Drops left behind by the ink, around the screen.
  const drops = useMemo(
    () =>
      Array.from({ length: DROPS }, (_, j) => {
        const a = (j / DROPS) * Math.PI * 2 + Math.sin(j * 7.1) * 0.4
        return { a, lag: 0.08 + ((j * 37) % 11) / 11 * 0.14, size: 7 + ((j * 53) % 8) }
      }),
    [],
  )

  // Where each logo starts (its cluster's turn) and its arc's side.
  const launch = useMemo(
    () =>
      TOOLKIT_TOOLS.map((tool) => {
        const [o0, o1] = G.orbit
        const span = o1 - o0
        const start = o0 + (tool.cluster / TOOLKIT_CLUSTERS.length) * span * 0.62 + (tool.local / CLUSTER_SIZE[tool.cluster]) * span * 0.1
        return { start, dur: span * 0.3, side: tool.local % 2 ? 1 : -1 }
      }),
    [],
  )

  const tmp = useMemo(() => ({ pt: [0, 0, 0] as [number, number, number], sp: [0, 0, 0] as [number, number, number] }), [])

  const draw = useCallback(
    (x: number, time: number) => {
      const el = svg.current
      if (!el) return
      const { sphere } = proj
      const cover = Math.hypot(w / 2, h / 2) / 0.8
      // 1. the ink gathers
      const gr = smooth(G.gather[0], G.gather[1], x)
      const r = lerp(cover, sphere.r, gr)
      const amp = gr >= 1 ? 0 : 0.04 + 0.12 * Math.sin(Math.PI * Math.min(1, gr * 1.15)) * (1 - smooth(0.8, 1, gr))
      const ink = el.querySelector<SVGPathElement>('[data-g="ink"]')
      const inkFade = 1 - smooth(G.glass[0] + 0.02, G.glass[1] - 0.02, x)
      if (ink) {
        ink.setAttribute('d', inkBlob(sphere.x, sphere.y, r, 5, x * 140, amp))
        ink.style.opacity = String(inkFade)
      }
      drops.forEach((d, j) => {
        const dot = el.querySelector<SVGCircleElement>(`[data-drop="${j}"]`)
        if (!dot) return
        // a drop is left where the edge passes, then dragged in after it
        const leave = smooth(G.gather[0] + d.lag * 0.6, G.gather[0] + d.lag * 0.6 + 0.04, x)
        const pull = smooth(G.gather[0] + d.lag + 0.06, G.gather[1] + 0.02, x)
        const dist = lerp(lerp(cover * 0.6, sphere.r * 2.4, d.lag * 4), sphere.r * 0.6, pull * pull)
        dot.setAttribute('cx', (sphere.x + Math.cos(d.a) * dist).toFixed(1))
        dot.setAttribute('cy', (sphere.y + Math.sin(d.a) * dist).toFixed(1))
        dot.setAttribute('r', (d.size * leave * (1 - pull * 0.4)).toFixed(2))
      })
      // 2. glass
      const glass = smooth(G.glass[0], G.glass[1], x)
      const spark = smooth(G.glass[0] + 0.02, G.glass[0] + 0.08, x)
      const g = el.querySelector<SVGGElement>('[data-g="glass"]')
      if (g) g.style.opacity = String(glass)
      const core = el.querySelector<SVGCircleElement>('[data-g="core"]')
      if (core) {
        core.setAttribute('r', (sphere.r * 0.34 * easeOut(spark) * (1 + Math.sin(time * 1.1) * 0.04)).toFixed(2))
        core.style.opacity = String(spark * (0.8 + Math.sin(time * 1.1) * 0.1))
      }
      const wave = el.querySelector<SVGCircleElement>('[data-g="wave"]')
      if (wave) {
        const k = smooth(G.glass[0] + 0.03, G.glass[1] + 0.04, x)
        wave.setAttribute('r', (sphere.r * (0.4 + k * 3.6)).toFixed(1))
        wave.style.opacity = String(k > 0 && k < 1 ? (1 - k) * 0.8 : 0)
      }
      // 4. the hand-over: a ripple spreads from the glass. Behind its front the
      // bridge is cut away and the 3D Toolkit shows through; just ahead of it
      // the cut comes in bands, the ripple's troughs, so the 3D world glints
      // through in rings before the front arrives.
      const hand = handOf(x)
      const lam = rippleLambda(w, h)
      const R = rippleFront(hand, sphere.r, w, h)
      const wob = Math.sin(time * 2.2) * lam * 0.12
      const stage = el.parentElement
      if (stage) {
        let mask = 'none'
        if (hand > 0) {
          const at = (k: number) => `${(R + wob * k + lam * k).toFixed(1)}px`
          mask = `radial-gradient(circle at ${sphere.x.toFixed(1)}px ${sphere.y.toFixed(1)}px, transparent ${R.toFixed(1)}px, rgba(0,0,0,.55) ${at(0.45)}, #000 ${at(0.9)}, rgba(0,0,0,.45) ${at(1.45)}, #000 ${at(2)}, rgba(0,0,0,.7) ${at(2.6)}, #000 ${at(3.3)})`
        }
        stage.style.maskImage = mask
        stage.style.setProperty('-webkit-mask-image', mask)
      }
      // its rings of light: the front, and two more, fainter, spreading after it
      const env = hand > 0 && hand < 1 ? Math.min(1, hand * 10) * (1 - smooth(0.85, 1, hand)) : 0
      for (let k = 0; k < 3; k++) {
        const edge = el.querySelector<SVGCircleElement>(`[data-edge="${k}"]`)
        if (!edge) continue
        edge.setAttribute('r', Math.max(0, R + lam * (0.5 + k * 1.1) + wob * (k + 1)).toFixed(1))
        edge.style.opacity = String(env * [0.95, 0.5, 0.24][k])
      }
      // 3. the orbit
      rings.forEach((_, c) => {
        const ring = el.querySelector<SVGPathElement>(`[data-ring="${c}"]`)
        if (!ring) return
        const s0 = G.orbit[0] + (c / TOOLKIT_CLUSTERS.length) * (G.orbit[1] - G.orbit[0]) * 0.62
        const k = smooth(s0, s0 + 0.12, x)
        ring.style.strokeDashoffset = String(1 - k)
        ring.style.opacity = k > 0 ? '1' : '0'
      })
      const t = orbitClock()
      for (let i = 0; i < N; i++) {
        const L = launch[i]
        const k = clamp01((x - L.start) / L.dur)
        const back = el.querySelector<SVGGElement>(`[data-logo-back="${i}"]`)
        const front = el.querySelector<SVGGElement>(`[data-logo-front="${i}"]`)
        if (!back || !front) continue
        if (k <= 0) {
          back.style.display = 'none'
          front.style.display = 'none'
          continue
        }
        logoPoint(i, t, tmp.pt)
        proj.project(tmp.pt, tmp.sp)
        const [tx, ty, tz] = tmp.sp
        // leaves the drop's surface on the side facing its place, flies out
        // on a curve, and lands
        const e = easeOut(k)
        const dx = tx - sphere.x
        const dy = ty - sphere.y
        const dl = Math.hypot(dx, dy) || 1
        const sx = sphere.x + (dx / dl) * sphere.r * 0.9
        const sy = sphere.y + (dy / dl) * sphere.r * 0.9
        const bow = Math.sin(Math.PI * e) * dl * 0.28 * L.side
        const px = lerp(sx, tx, e) - (dy / dl) * bow
        const py = lerp(sy, ty, e) + (dx / dl) * bow
        // the ripple lifts each flat logo as its front comes near, just before
        // the flat one gives way to the solid one underneath
        let swell = 0
        let rise = 0
        if (hand > 0) {
          const dist = Math.hypot(px - sphere.x, py - sphere.y)
          const u = (R + lam * 3 - dist) / (lam * 3)
          if (u > 0 && u < 1) swell = Math.sin(Math.PI * u)
          rise = swell * lam * 0.35
        }
        const size = LOGO_FIT * proj.scaleAt(tz) * lerp(0.35, 1, e) * (1 + 0.3 * swell)
        const transform = `translate(${(px - size / 2).toFixed(1)} ${(py - rise - size / 2).toFixed(1)}) scale(${(size / 24).toFixed(4)})`
        const behind = tz > sphere.depth
        const on = behind ? back : front
        const off = behind ? front : back
        on.style.display = ''
        off.style.display = 'none'
        on.setAttribute('transform', transform)
        // ink at first, its own colour as it lands
        const tint = smooth(0.35, 0.85, k)
        const path = on.firstElementChild as SVGPathElement | null
        if (path) {
          path.style.fill = colors[i]
          path.style.fillOpacity = String(0.15 + 0.85 * tint)
          path.style.stroke = '#050505'
          path.style.strokeOpacity = String(1 - tint)
        }
      }
    },
    [proj, w, h, drops, rings, launch, colors, tmp],
  )

  // The orbit keeps turning while the bridge is on screen; scrolling redraws
  // the rest.
  useAnimationFrame((time) => {
    if (live) draw(p.get(), time / 1000)
  })
  useEffect(() => {
    draw(p.get(), performance.now() / 1000)
    return p.on('change', (x) => draw(x, performance.now() / 1000))
  }, [p, draw])

  const { sphere } = proj
  const logo = (i: number, side: 'back' | 'front') => (
    <g key={`${side}${i}`} {...{ [`data-logo-${side}`]: i }} style={{ display: 'none' }}>
      <path d={icons[i].path} className="gt-logo" />
    </g>
  )
  return (
    <svg ref={svg} className="gt-svg" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <radialGradient id="gt-glass" cx="0.42" cy="0.38" r="0.66">
          <stop offset="0" stopColor="#f4ecff" stopOpacity="0.04" />
          <stop offset="0.72" stopColor="#c9b8ff" stopOpacity="0.08" />
          <stop offset="0.93" stopColor="#f4ecff" stopOpacity="0.32" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.55" />
        </radialGradient>
        <radialGradient id="gt-core">
          <stop offset="0" stopColor="#fff3d6" stopOpacity="1" />
          <stop offset="0.35" stopColor="#e7b65c" stopOpacity="0.85" />
          <stop offset="1" stopColor="#e7b65c" stopOpacity="0" />
        </radialGradient>
      </defs>
      {rings.map((d, c) => (
        <path key={c} d={d} data-ring={c} pathLength={1} className="gt-ring" style={{ stroke: TOOLKIT_CLUSTERS[c].accent, opacity: 0 }} />
      ))}
      <g>{icons.map((_, i) => logo(i, 'back'))}</g>
      {drops.map((_, j) => (
        <circle key={j} data-drop={j} r="0" className="gt-ink" />
      ))}
      <path data-g="ink" className="gt-ink" />
      <circle data-g="wave" cx={sphere.x} cy={sphere.y} r="0" className="gt-wave" style={{ opacity: 0 }} />
      <g data-g="glass" style={{ opacity: 0 }}>
        <circle cx={sphere.x} cy={sphere.y} r={sphere.r} fill="url(#gt-glass)" />
        <ellipse cx={sphere.x - sphere.r * 0.36} cy={sphere.y - sphere.r * 0.44} rx={sphere.r * 0.3} ry={sphere.r * 0.15} transform={`rotate(-32 ${sphere.x - sphere.r * 0.36} ${sphere.y - sphere.r * 0.44})`} className="gt-gloss" />
      </g>
      <circle data-g="core" cx={sphere.x} cy={sphere.y} r="0" fill="url(#gt-core)" style={{ opacity: 0 }} />
      <g>{icons.map((_, i) => logo(i, 'front'))}</g>
      {[0, 1, 2].map((k) => (
        <circle key={k} data-edge={k} cx={sphere.x} cy={sphere.y} r="0" className={k ? 'gt-edge is-after' : 'gt-edge'} style={{ opacity: 0 }} />
      ))}
    </svg>
  )
}
