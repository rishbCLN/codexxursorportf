/* ---------------------------------------------------------------------------
   SCROLL PLAN — how much scrolling each part of the site takes, and how it
   feels while you do it. The one place to tune the walkthrough.

   Lengths are counted in gestures, the thing a visitor actually does:
   - desktop and laptop: wheel notches (a notch is about 100px of scroll; a
     trackpad swipe is a few notches' worth);
   - touch screens: swipes (a normal swipe, with Lenis's glide after the
     finger lifts, moves about half a screen).
   So "the gallery takes 12 swipes" means the same thing on a small phone and
   a big tablet, and each part gets the pace that suits it rather than one
   speed for the whole site.

   Feel is Lenis's smoothing in each part: a lower lerp glides on longer after
   each input (floaty, cinematic), a higher one settles quickly (crisp).

   Every scroll-driven section reads its length from here (as CSS variables
   on <html>), and the timing inside each section is a fraction of its own
   length, so tuning a number here never breaks a hand-over.
--------------------------------------------------------------------------- */

export type Device = 'desktop' | 'touch'

type Lengths = {
  heroIntro: number // PORTFOLIO scatters, the hands close, contact, the ring lets go
  heroDive: number // the dive through the ring and the jump
  heroGallery: number // the warp tube: ten exhibits
  heroExit: number // the exit gate forms, through the ring, into black
  emerge: number // sand in, hello, blown away
  bridge: number // About to Work
  workPerProject: number // each project on the climb
  leaves: number // gold leaves to paper
  notes: number // the paper notes, sideways
  gather: number // ink gathered into the glass, the ripple into 3D
  contact: number // headline, crystals, email
}

export const PLAN: Record<Device, Lengths> = {
  desktop: {
    heroIntro: 72, // the opening is the signature: room to watch each move
    heroDive: 16, // a quick plunge
    heroGallery: 64, // about six notches per exhibit, to look at each one
    heroExit: 30,
    emerge: 66,
    bridge: 44,
    workPerProject: 18, // one project per short scroll, with a pause on each
    leaves: 42,
    notes: 96, // reading pace for the papers
    gather: 78,
    contact: 34, // the end comes quickly and settles
  },
  touch: {
    heroIntro: 10,
    heroDive: 2.2,
    heroGallery: 12, // a swipe and a bit per exhibit
    heroExit: 4,
    emerge: 7,
    bridge: 4.5,
    workPerProject: 2.4,
    leaves: 4.5,
    notes: 9,
    gather: 7,
    contact: 4,
  },
}

// How far one gesture scrolls.
export const GESTURE: Record<Device, string> = { desktop: '100px', touch: '52svh' }

// The Toolkit is pinned underneath the bridge into it, and its story is timed
// against the bridge's clock, so its length stays tied to the bridge's.
// (Ratios from the original design: gatherTiming.ts and toolkitStory.ts.)
const GATHER_UNITS = 760
const GATHER_OVERLAP_UNITS = 240
const TOOLKIT_UNITS = 1050
const EMERGE_UNITS = 720
const EMERGE_LEAD_UNITS = 50

// Hero beats, in the original design units; scaled per part below.
const HERO_INTRO = [190, 130, 220, 170]
const HERO_EXIT = [115, 220]

export function heroBeats(device: Device) {
  const L = PLAN[device]
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)
  return [
    ...HERO_INTRO.map((u) => (u / sum(HERO_INTRO)) * L.heroIntro),
    L.heroDive,
    L.heroGallery,
    ...HERO_EXIT.map((u) => (u / sum(HERO_EXIT)) * L.heroExit),
  ]
}

export function toolkitGestures(device: Device) {
  return (PLAN[device].gather * TOOLKIT_UNITS) / GATHER_UNITS
}

// Feel per part, by where the screen is.
// - lerp: Lenis's smoothing for wheel and trackpad. Lower glides on longer
//   after each notch (floaty), higher settles quickly (crisp).
// - glide: on touch, how long the page coasts after the finger lifts (a time
//   constant in ms, like a native scroller's), and
// - maxGlide: the furthest it may coast, in screens, so no flick, however
//   hard, throws you past a whole part of the story.
export type Feel = { lerp: number; glide: number; maxGlide: number }
export const FEEL: Record<string, Feel> = {
  heroIntro: { lerp: 0.075, glide: 300, maxGlide: 0.9 },
  warp: { lerp: 0.058, glide: 360, maxGlide: 1.2 }, // floaty: you are flying
  emerge: { lerp: 0.07, glide: 300, maxGlide: 0.9 },
  page: { lerp: 0.085, glide: 300, maxGlide: 1.4 }, // About reads like a page
  work: { lerp: 0.08, glide: 280, maxGlide: 0.8 }, // a project at a time
  leaves: { lerp: 0.075, glide: 300, maxGlide: 0.9 },
  notes: { lerp: 0.09, glide: 260, maxGlide: 0.8 }, // crisp for reading
  toolkit: { lerp: 0.065, glide: 320, maxGlide: 1 }, // weighty, the orbit has mass
  contact: { lerp: 0.1, glide: 240, maxGlide: 0.7 }, // settles at once for clicking
}

export function detectDevice(): Device {
  if (typeof window === 'undefined') return 'desktop'
  const forced = new URLSearchParams(window.location.search).get('scrollplan')
  if (forced === 'touch' || forced === 'desktop') return forced
  return window.matchMedia?.('(hover: none), (pointer: coarse)').matches ? 'touch' : 'desktop'
}

// Writes the plan onto <html> as CSS variables. Called before the first
// render and whenever the input type changes.
export function applyPlan(device: Device, nProjects: number, workStartOffset: number) {
  const L = PLAN[device]
  const s = document.documentElement.style
  const heroN = heroBeats(device).reduce((a, b) => a + b, 0)
  const set = (k: string, v: number | string) => s.setProperty(k, typeof v === 'number' ? v.toFixed(3) : v)
  set('--g', GESTURE[device])
  set('--n-hero', heroN)
  set('--n-emerge', L.emerge)
  set('--n-emerge-lead', (L.emerge * EMERGE_LEAD_UNITS) / EMERGE_UNITS)
  set('--n-br', L.bridge)
  set('--n-wk', L.workPerProject * (nProjects + workStartOffset))
  set('--n-wn', L.leaves)
  set('--n-nt', L.notes)
  set('--n-gt', L.gather)
  set('--n-gt-overlap', (L.gather * GATHER_OVERLAP_UNITS) / GATHER_UNITS)
  set('--n-tk', toolkitGestures(device))
  set('--n-ct', L.contact)
  document.documentElement.dataset.scrollplan = device
}

// The device in force, for the few scripts that need the plan directly (the
// hero's beats, the scroll engine's feel). It follows the CSS variables.
let current: Device = detectDevice()
const listeners = new Set<() => void>()
export const scrollDevice = () => current
export function subscribeScrollDevice(fn: () => void) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
export function startScrollPlan(nProjects: number, workStartOffset: number) {
  applyPlan(current, nProjects, workStartOffset)
  if (typeof window === 'undefined' || !window.matchMedia) return
  const mq = window.matchMedia('(hover: none), (pointer: coarse)')
  mq.addEventListener('change', () => {
    const next = detectDevice()
    if (next === current) return
    current = next
    applyPlan(current, nProjects, workStartOffset)
    listeners.forEach((fn) => fn())
  })
}
