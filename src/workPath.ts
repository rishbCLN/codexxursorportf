import type { Artifact, Emblem, Project, Prop } from './content'

/* ---------------------------------------------------------------------------
   THE CLIMB — shared choreography for the Work section.

   The Work section is a climb up a spiral of floating marble steps around one
   colossal column. Each project is an exhibit on a pedestal jutting out of the
   spiral, and the summit holds a gold laurel wreath. Scroll is the climb.

   Both renderers read this one module: the WebGL scene (camera, lights,
   artifacts) and the DOM (titles, placards, progress rail). It has no three.js
   import so the DOM side stays light.

   `climb(p, n)` turns section progress p (0..1) into a position f along the
   spiral, measured in exhibits: f = 0 is the first project, f = n - 1 the last,
   f = n the summit, negative f the approach from below. Between exhibits the
   climb moves quickly; near an exhibit it slows to a readable dwell (but never
   stops, so the scene always answers the scroll).
--------------------------------------------------------------------------- */

export const ANG = 1.9 // radians of the spiral between two exhibits
export const RISE = 4.2 // height gained between two exhibits
export const R_PEDESTAL = 4.3 // exhibits' distance from the column's axis
export const START = -0.75 // where the climb begins, before the first exhibit

// Camera and column, shared with the About-to-Work bridge so it can line its
// drawing up with the first frame of the climb.
export const FOV = 32
export const R_CAM = 11.5
export const R_CAM_TALL = 15
export const LEAD = 0.24 // camera trails the exhibit slightly, for a three-quarter view
export const COLUMN_R = 1.7
export const COLUMN_BOTTOM = -14 // the shaft runs from here up to the capital
export const columnTop = (n: number) => n * RISE - 0.4
export const isTall = (w: number, h: number) => w / h < 0.9
// The lens is shifted so the exhibit sits right of the copy on wide screens and
// above it on tall ones.
export const viewOffset = (w: number, h: number) => (isTall(w, h) ? { x: 0, y: h * 0.15 } : { x: -w * 0.16, y: 0 })

// Scroll per beat (one exhibit, or the summit), in viewport heights.
export const BEAT_VH = 165

export function sectionHeightVh(n: number) {
  return 100 + (n + 1 - START) * BEAT_VH
}

// Dwell easing on one beat: slope 0.6 at the exhibit, 1.8 at the fastest
// point between two (so the swing round the column never outruns the scroll).
function dwell(x: number) {
  const c = 2 * x - 1
  return 0.6 * x + 0.4 * (0.5 + 0.5 * c * c * c)
}

export function climb(p: number, n: number) {
  const end = n
  const raw = START + Math.min(1, Math.max(0, p)) * (end - START)
  if (raw < -0.5) return raw // the approach is linear
  const i = Math.round(raw)
  const x = raw - i + 0.5
  return i - 0.5 + dwell(x)
}

export function climbSpan(n: number) {
  return { from: START, to: n }
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// How present beat i is at position f: 1 when you're at it, 0 a little past
// halfway to the next one.
export function presence(f: number, i: number) {
  return 1 - smooth(0.26, 0.46, Math.abs(f - i))
}

export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX']
export const roman = (i: number) => ROMAN[i] ?? String(i + 1)

// What stands on a project's pedestal. Missing fields are filled in by position.
const ARTIFACTS: Artifact[] = ['amphora', 'stele', 'anvil', 'coin']
const DEFAULT_PROP: Record<Artifact, Prop> = { amphora: 'cursor', stele: 'shades', anvil: 'duck', coin: 'none' }
export type ExhibitSpec = { artifact: Artifact; emblems: Emblem[]; prop: Prop }
export function exhibitOf(p: Project, i: number): ExhibitSpec {
  const artifact = p.artifact ?? ARTIFACTS[i % ARTIFACTS.length]
  return { artifact, emblems: p.emblems?.length ? p.emblems : ['code'], prop: p.prop ?? DEFAULT_PROP[artifact] }
}
