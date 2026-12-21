/* Pure geometry for the About-to-Work bridge (no React): the camera of Work's
   first frame, the blueprint's lines, and how to lay them out for a given
   moment of the scroll. See sections/Bridge.tsx for the story. */
import { ANG, COLUMN_BOTTOM, COLUMN_R, FOV, LEAD, RISE, R_CAM, R_CAM_TALL, R_PEDESTAL, START, columnTop, isTall, viewOffset } from './workPath'

type V3 = [number, number, number]
type Pt = [number, number]
export type Views = ReturnType<typeof makeViews>

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

// Beats of the bridge, in its own scroll progress.
export const B = {
  axis: [0.0, 0.12],
  draw: [0.08, 0.42],
  turn: [0.42, 0.62],
  print: [0.56, 0.84],
  title: [0.82, 0.94],
} as const

// Column geometry, shared with WorkClimb.
export const BOTTOM = COLUMN_BOTTOM
export const topOf = columnTop

// The camera of Work's first frame, and two ways of putting a 3D point on the
// screen from its direction: flat (the blueprint's elevation) and in
// perspective (exactly what WorkClimb renders).
export function makeViews(w: number, h: number, n: number) {
  const tall = isTall(w, h)
  const rc = tall ? R_CAM_TALL : R_CAM
  const f = START
  const a = f * ANG - LEAD
  const C: V3 = [Math.cos(a) * rc, f * RISE + 1.35, Math.sin(a) * rc]
  const T: V3 = [Math.cos(f * ANG) * R_PEDESTAL, f * RISE + 0.92, Math.sin(f * ANG) * R_PEDESTAL]
  const fw = norm(sub(T, C))
  const right = norm(cross(fw, [0, 1, 0]))
  const up = cross(right, fw)
  const tanH = Math.tan((FOV * Math.PI) / 360)
  const off = viewOffset(w, h)
  const persp = (p: V3): Pt => {
    const v = sub(p, C)
    const z = Math.max(0.05, dot(v, fw))
    const x = dot(v, right) / z / (tanH * (w / h))
    const y = dot(v, up) / z / tanH
    return [(x * 0.5 + 0.5) * w - off.x, (-y * 0.5 + 0.5) * h - off.y]
  }
  // Flat elevation from the same side: the column stands centred, whole.
  const top = topOf(n) + 0.68
  const span = top - BOTTOM
  const s = (h * 0.8) / span
  const rx: V3 = norm([right[0], 0, right[2]])
  const flat = (p: V3): Pt => [w * 0.5 + dot(p, rx) * s, h * 0.5 - (p[1] - (BOTTOM + span / 2)) * s]
  // Which way the column's surface faces the viewer.
  const toCam: V3 = norm([C[0], 0, C[2]])
  return { persp, flat, rx, toCam, top, s }
}

function sub(a: V3, b: V3): V3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}
function dot(a: V3, b: V3) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
function cross(a: V3, b: V3): V3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}
function norm(a: V3): V3 {
  const l = Math.hypot(a[0], a[1], a[2]) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}

// A line of the drawing: 3D points, when it draws, and whether it turns into
// the camera view (blueprint-only marks stay flat and fade out instead).
export type Line = { id: string; pts: V3[]; draw: [number, number]; turns: boolean; cls: string; fade?: number }

export function buildLines(n: number): Line[] {
  const R = COLUMN_R
  const top = topOf(n)
  const radiusAt = (y: number) => R * (1.04 - 0.04 * ((y - BOTTOM) / (top - BOTTOM)))
  const lines: Line[] = []
  const ys = (a: number, b: number, k: number) => Array.from({ length: k + 1 }, (_, i) => a + ((b - a) * i) / k)
  const [d0, d1] = B.draw
  const at = (u: number) => d0 + (d1 - d0) * u
  // centre axis
  lines.push({ id: 'axis', pts: [[0, top + 1.6, 0], [0, BOTTOM - 1.2, 0]], draw: [B.axis[0], B.axis[1]], turns: true, cls: 'br-axis' })
  // the two silhouette edges (built per frame from the view; placeholders)
  lines.push({ id: 'edgeL', pts: [], draw: [at(0), at(0.3)], turns: true, cls: 'br-strong' })
  lines.push({ id: 'edgeR', pts: [], draw: [at(0.02), at(0.32)], turns: true, cls: 'br-strong' })
  // the 24 arrises between the flutes (filtered per frame to the visible ones)
  for (let k = 0; k < 24; k++) {
    const a = ((k + 0.5) / 24) * Math.PI * 2
    const pts = ys(BOTTOM, top, 24).map((y) => [Math.cos(a) * radiusAt(y), y, Math.sin(a) * radiusAt(y)] as V3)
    lines.push({ id: `flute${k}`, pts, draw: [at(0.18 + (k % 12) * 0.02), at(0.5 + (k % 12) * 0.02)], turns: true, cls: 'br-fine' })
  }
  // drum joints
  ys(BOTTOM + 3, top - 1, 9).forEach((y, i) => {
    lines.push({ id: `drum${i}`, pts: [], draw: [at(0.36 + i * 0.015), at(0.5 + i * 0.015)], turns: true, cls: 'br-faint', fade: 0.5 })
  })
  return lines
}


// Lay the blueprint out for progress x: every line moves from its flat
// position to its perspective position as the drawing turns.
export function drawBlueprint(root: SVGSVGElement, views: Views, lines: Line[], n: number, x: number) {
  const { persp, flat, rx, toCam, top } = views
  const turn = ease(smooth(B.turn[0], B.turn[1], x))
  const place = (pt: V3, turns = true): Pt => {
    const a = flat(pt)
    if (!turns) return a
    const b = persp(pt)
    return [a[0] + (b[0] - a[0]) * turn, a[1] + (b[1] - a[1]) * turn]
  }
  const path = (pts: Pt[]) => (pts.length ? 'M' + pts.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join('L') : '')
  const R = COLUMN_R
  const radiusAt = (y: number) => R * (1.04 - 0.04 * ((y - BOTTOM) / (topOf(n) - BOTTOM)))
  for (const ln of lines) {
    const el = root.querySelector<SVGPathElement>(`[data-l="${ln.id}"]`)
    if (!el) continue
    let pts: V3[] = ln.pts
    let vis = 1
    if (ln.id === 'edgeL' || ln.id === 'edgeR') {
      const sgn = ln.id === 'edgeL' ? -1 : 1
      pts = Array.from({ length: 25 }, (_, i) => {
        const y = BOTTOM + ((top - 0.68 - BOTTOM) * i) / 24
        const r = radiusAt(y) * sgn
        return [rx[0] * r, y, rx[2] * r] as V3
      })
    } else if (ln.id.startsWith('flute')) {
      const p0 = ln.pts[0]
      const nrm = Math.hypot(p0[0], p0[2]) || 1
      const facing = (p0[0] * toCam[0] + p0[2] * toCam[2]) / nrm
      vis = smooth(0.05, 0.3, facing)
    } else if (ln.id.startsWith('drum')) {
      const i = Number(ln.id.slice(4))
      const y = BOTTOM + 3 + ((top - 1 - (BOTTOM + 3)) * i) / 9
      const r = radiusAt(y)
      pts = [[-rx[0] * r, y, -rx[2] * r], [rx[0] * r, y, rx[2] * r]]
    }
    const d = path(pts.map((q) => place(q, ln.turns)))
    el.setAttribute('d', d)
    const drawn = smooth(ln.draw[0], ln.draw[1], x)
    el.style.strokeDashoffset = String(1 - drawn)
    const fadeOut = ln.fade ? 1 - smooth(B.turn[0], B.turn[0] + 0.12, x) * ln.fade : 1
    el.style.opacity = String(vis * fadeOut * (drawn > 0 ? 1 : 0))
  }
  // flat-only marks: capital, base, measurements, plan
  const flatOnly = (id: string, pts: Pt[], draw: [number, number]) => {
    const el = root.querySelector<SVGPathElement>(`[data-l="${id}"]`)
    if (!el) return
    el.setAttribute('d', path(pts))
    el.style.strokeDashoffset = String(1 - smooth(draw[0], draw[1], x))
  }
  const capY = topOf(n)
  const P = (rr: number, y: number): Pt => place([rx[0] * rr, y, rx[2] * rr])
  const [d0, d1] = B.draw
  const at = (u: number) => d0 + (d1 - d0) * u
  // echinus (a flared band), abacus (a slab), the fillet
  flatOnly('echinus', [P(-R * 1.02, capY), P(-R * 1.32, capY + 0.36), P(R * 1.32, capY + 0.36), P(R * 1.02, capY), P(-R * 1.02, capY)], [at(0.3), at(0.55)])
  flatOnly('abacus', [P(-R * 1.45, capY + 0.36), P(-R * 1.45, capY + 0.68), P(R * 1.45, capY + 0.68), P(R * 1.45, capY + 0.36), P(-R * 1.45, capY + 0.36)], [at(0.34), at(0.6)])
  flatOnly('base', [P(-R * 1.6, BOTTOM), P(-R * 1.6, BOTTOM - 0.5), P(R * 1.6, BOTTOM - 0.5), P(R * 1.6, BOTTOM), P(-R * 1.6, BOTTOM)], [at(0.06), at(0.3)])
  flatOnly('ground', [P(-R * 4.4, BOTTOM - 0.5), P(R * 4.4, BOTTOM - 0.5)], [at(0.02), at(0.22)])
  // measurements: height on the left, diameter below, a leader to the flutes
  const mx = -R * 2.6
  flatOnly('dimH', [P(mx, BOTTOM), P(mx, capY + 0.68)], [at(0.55), at(0.8)])
  flatOnly('dimHt', [P(mx - 0.4, capY + 0.68), P(mx + 0.4, capY + 0.68)], [at(0.55), at(0.62)])
  flatOnly('dimHb', [P(mx - 0.4, BOTTOM), P(mx + 0.4, BOTTOM)], [at(0.55), at(0.62)])
  flatOnly('dimD', [P(-R, BOTTOM - 1.4), P(R, BOTTOM - 1.4)], [at(0.62), at(0.82)])
  flatOnly('lead', [P(R * 0.6, BOTTOM + 9), P(R * 3.2, BOTTOM + 11.5), P(R * 5.4, BOTTOM + 11.5)], [at(0.7), at(0.9)])
  const marks = 1 - smooth(B.turn[0], B.turn[0] + 0.1, x)
  root.style.setProperty('--marks', marks.toFixed(3))
  // text positions
  const put = (id: string, q: Pt) => {
    const el = root.querySelector<SVGTextElement>(`[data-t="${id}"]`)
    if (el) {
      el.setAttribute('x', q[0].toFixed(1))
      el.setAttribute('y', q[1].toFixed(1))
    }
  }
  put('h', P(mx - 0.5, (BOTTOM + capY) / 2))
  put('d', P(0, BOTTOM - 2.1))
  put('lead', P(R * 5.6, BOTTOM + 11.5))
  const txt = smooth(at(0.75), at(1), x) * marks
  root.style.setProperty('--txt', txt.toFixed(3))

}
