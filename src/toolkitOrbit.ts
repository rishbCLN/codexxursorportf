import {
  siCplusplus,
  siDart,
  siDocker,
  siEthereum,
  siFigma,
  siFlutter,
  siFramer,
  siGit,
  siGraphql,
  siGreensock,
  siHtml5,
  siIpfs,
  siJavascript,
  siNextdotjs,
  siNodedotjs,
  siPython,
  siReact,
  siSass,
  siSolidity,
  siTailwindcss,
  siThreedotjs,
  siTypescript,
  siVite,
  siWebgl,
} from 'simple-icons'
import { TOOLKIT_CLUSTERS, TOOLKIT_TOOLS } from './toolkitData'

/* ---------------------------------------------------------------------------
   The toolkit's orbit, as plain numbers: where every logo is at a given
   moment. Shared by the 3D orbit (ToolkitCortex) and by the bridge that leads
   into it (ToolkitBridge), which draws the same orbit flat, in the same
   places, on the same clock, so the hand-over between them can't be seen.
   No three.js here, so the bridge doesn't need it.
--------------------------------------------------------------------------- */

// Resolve the toolkitData `si` slug to the real simple-icons record. Kept as
// an explicit map so tree-shaking only bundles the logos we actually orbit.
export const ICONS: Record<string, { path: string; hex: string }> = {
  siTypescript,
  siJavascript,
  siPython,
  siCplusplus,
  siDart,
  siSolidity,
  siReact,
  siNextdotjs,
  siFlutter,
  siTailwindcss,
  siHtml5,
  siFigma,
  siThreedotjs,
  siWebgl,
  siGreensock,
  siFramer,
  siVite,
  siSass,
  siNodedotjs,
  siEthereum,
  siIpfs,
  siDocker,
  siGraphql,
  siGit,
}
// Fallback record so a slug missing from the ICONS map can't throw.
export const MISSING_ICON = { path: 'M2 2h20v20H2z', hex: 'b8a0ff' }

// Logos per lobe — the orbit spaces each ring's logos evenly regardless of count.
export const CLUSTER_SIZE = TOOLKIT_CLUSTERS.map((c) => c.items.length)
export const RING_RADIUS = [2.35, 2.85, 3.25, 3.65]
// Euler angles (XYZ order) of each ring's tilt.
export const RING_TILT: [number, number, number][] = [
  [0.0, 0.0, 0.0],
  [1.15, 0.4, 0.0],
  [-0.7, 0.9, 0.3],
  [0.5, -1.2, -0.2],
]
export const RING_SPIN = [0.05, -0.04, 0.046, -0.055] // rad/s revolution, alternating; slow and calm
export const MIND_RADIUS = 1.15
// The camera: at this position, looking at the origin.
export const CAMERA = { position: [0, 0.5, 8.4] as [number, number, number], fov: 34 }
export const LOGO_FIT = 1.05 // world size a logo is normalised to (largest of w/h)

// The orbit's clock, in seconds. Wall time, not a canvas's own clock, so two
// drawings of the orbit (flat and 3D) agree on where every logo is.
export const orbitClock = () => performance.now() / 1000

// Aspect-fit: the orbit + mind are authored to fill a ~desktop-width frustum.
// On a narrower frame the whole constellation is scaled DOWN so the outer
// ring stays inside it. Never above 1. DESIGN_WIDTH ≈ the world width at the
// orbit plane on desktop.
const DESIGN_WIDTH = 8.3
const MIN_FIT = 0.42
export function fitFor(viewportWidth: number): number {
  return Math.min(1, Math.max(MIN_FIT, viewportWidth / DESIGN_WIDTH))
}

// Rotation matrix (row-major 3×3) for Euler angles in XYZ order, as three.js
// builds it.
function eulerXYZ([x, y, z]: [number, number, number]) {
  const a = Math.cos(x)
  const b = Math.sin(x)
  const c = Math.cos(y)
  const d = Math.sin(y)
  const e = Math.cos(z)
  const f = Math.sin(z)
  const ae = a * e
  const af = a * f
  const be = b * e
  const bf = b * f
  return [c * e, -c * f, d, af + be * d, ae - bf * d, -b * c, bf - ae * d, be + af * d, a * c]
}
export const RING_MATRIX = RING_TILT.map(eulerXYZ)

// A point on ring r at angle a, in the orbit's own (unfitted) space.
export function ringPoint(r: number, a: number, out: [number, number, number] = [0, 0, 0]) {
  const m = RING_MATRIX[r]
  const R = RING_RADIUS[r]
  const x = Math.cos(a) * R
  const z = Math.sin(a) * R
  out[0] = m[0] * x + m[2] * z
  out[1] = m[3] * x + m[5] * z
  out[2] = m[6] * x + m[8] * z
  return out
}

// Where logo i sits at time t: its slot on its ring, turned by the ring's spin.
export function logoPoint(i: number, t: number, out: [number, number, number] = [0, 0, 0]) {
  const tool = TOOLKIT_TOOLS[i]
  const ring = tool.cluster
  const angle = tool.local * ((Math.PI * 2) / CLUSTER_SIZE[ring]) + t * RING_SPIN[ring]
  return ringPoint(ring, angle, out)
}
