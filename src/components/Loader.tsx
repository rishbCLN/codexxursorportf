import gsap from 'gsap'
import { useEffect, useRef, useState } from 'react'
import heroHandLeftUrl from '../assets/hero-hand-left.webp'
import heroHandRightUrl from '../assets/hero-hand-right.webp'
import { site } from '../content'
import { whenHeroReady } from '../heroReady'
import { lockScroll, unlockScroll } from '../lib/scroll'
import { triggerReveal } from '../reveal'

/*
  Loading screen: two windows onto the live hero.

  The hero (two chrome hands reaching for each other, the 3D ring between
  them) is already mounted underneath. The loader is a black sheet with two
  openings cut exactly where the hands are, so as the site loads you watch the
  real hands through them. Each opening starts as a hairline slit at the
  fingertips and widens toward the wrist as loading progresses, with crop
  marks and a live width x height readout on its corners. The name is set
  huge in a Z across the gaps (first name top left, surname bottom right),
  drifting toward each other the way the hands do. A short log lists what is
  actually loading and an odometer counts to 100.

  Hand-off, one choreographed move: you fly through the sheet into the hero.
  The small type steps back, the sheet draws back a breath (anticipation)
  while the hero behind it softens, then the sheet breaks along its own grid
  into tiles that rush past the camera from the centre outward, spinning and
  thinning as they pass; the name and the crop marks are thrown past the lens
  on the same perspective. Behind them the hero comes forward from 94% to
  full size and out of the blur, and its headline rises as you arrive.

  Geometry is computed in one place (layout) and written as inline pixels or
  SVG path data each frame, so it is exact and testable.
*/

// Decode an image off-thread; resolves once the bitmap is ready to paint (not
// merely fetched), with a 1.2s timeout so an asset never blocks.
function decodeImage(src: string): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, 1200)
    const done = () => {
      clearTimeout(timer)
      resolve()
    }
    const img = new Image()
    img.src = src
    if (img.decode) img.decode().then(done, done)
    else if (img.complete) done()
    else {
      img.onload = done
      img.onerror = done
    }
  })
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

const words = site.name.toUpperCase().split(/\s+/)
const WORD_A = words[0] ?? ''
const WORD_B = words.slice(1).join(' ')

// The log shows real load stages; each settles when its own assets do.
const STAGES = ['Hands', '3D engine', 'Ring', 'Type', 'Shaders'] as const
type Stage = (typeof STAGES)[number]

// Odometer positions (in digit cells) for a value 0..100: the lowest wheel
// turns continuously, a higher wheel only moves while the one below it rolls
// from 9 to 0.
function reelPositions(v: number): [number, number, number] {
  const units = v % 10
  const carryUnits = Math.max(0, units - 9)
  const tensWhole = Math.floor(v / 10) % 10
  const tens = tensWhole + carryUnits
  const carryTens = tensWhole === 9 ? carryUnits : 0
  const hundreds = Math.floor(v / 100) + carryTens
  return [hundreds, tens, units]
}

type Rect = { x: number; y: number; w: number; h: number }

// The hero waits behind the sheet set back to this size, about this point
// (as fractions of the screen, between the hands), and comes forward to full
// size as you fly through. The same point is the vanishing point of the flight.
// (Small enough that the hero's edges stay outside the openings.)
const HERO_PUSH = 0.94
const HERO_ORIGIN = { x: 0.55, y: 0.48 }

// Where each hand is drawn inside its image (fractions of the hands' frame,
// measured from the artwork with its edge masks), how far the hero offsets it
// at scroll 0 (see HeroHandsScene), and which side its fingertip is on.
const HANDS = [
  { x0: 0.108, x1: 0.495, y0: 0.425, y1: 0.778, dx: -0.33, dy: 0.2, tip: 'right' as const },
  { x0: 0.531, x1: 0.866, y0: 0.153, y1: 0.57, dx: 0.15, dy: -0.2, tip: 'left' as const },
]

// The hands' frame (.hero-hands-wrap): measured when there is layout, else
// worked out from the same CSS rules (desktop and phone).
function handsFrame(W: number, H: number): Rect {
  const r = document.querySelector<HTMLElement>('.hero-hands-wrap')?.getBoundingClientRect()
  if (r && r.width > 10 && r.height > 10) return { x: r.left, y: r.top, w: r.width, h: r.height }
  const phone = W <= 600
  const box = phone ? { l: -0.04 * W, t: 0.06 * H, r: -0.06 * W, b: 0.24 * H } : { l: 0.18 * W, t: -0.06 * H, r: -0.04 * W, b: -0.04 * H }
  const w = W - box.l - box.r
  const h = (w * 941) / 1672
  return { x: box.l, y: box.t + (H - box.t - box.b - h) / 2, w, h }
}

// The two openings, in screen pixels, framing each hand as it appears behind
// the pushed-in hero, kept on screen and never smaller than a usable window.
// On a tall phone screen the left hand sits almost entirely off screen at the
// top of the hero, so there is one larger opening, on the right hand.
function handWindows(W: number, H: number, gutter: number, pad: number): Array<Rect & { tip: 'left' | 'right' }> {
  const f = handsFrame(W, H)
  const portrait = H > W * 1.1
  const ox = W * HERO_ORIGIN.x
  const oy = H * HERO_ORIGIN.y
  const push = (x: number, y: number) => [ox + (x - ox) * HERO_PUSH, oy + (y - oy) * HERO_PUSH]
  const minW = W * (portrait ? 0.62 : 0.3)
  const minH = H * (portrait ? 0.26 : 0.2)
  return HANDS.map((hd) => {
    if (portrait && hd.tip === 'right') return { x: 0, y: 0, w: 0, h: 0, tip: hd.tip }
    const [ax, ay] = push(f.x + (hd.x0 + hd.dx) * f.w, f.y + (hd.y0 + hd.dy) * f.h)
    const [bx, by] = push(f.x + (hd.x1 + hd.dx) * f.w, f.y + (hd.y1 + hd.dy) * f.h)
    let x0 = Math.max(gutter, ax - W * 0.02)
    let x1 = Math.min(W - gutter, bx + W * 0.02)
    let y0 = Math.max(pad + 28, ay - H * 0.02)
    let y1 = Math.min(H - pad - 28, by + H * 0.02)
    if (x1 - x0 < minW) {
      if (hd.tip === 'right') x1 = Math.min(W - gutter, x0 + minW)
      else x0 = Math.max(gutter, x1 - minW)
    }
    if (y1 - y0 < minH) {
      const c = (y0 + y1) / 2
      y0 = c - minH / 2
      y1 = c + minH / 2
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, tip: hd.tip }
  })
}

export function Loader() {
  const [visible, setVisible] = useState(true)
  const rootRef = useRef<HTMLDivElement>(null)

  // Hold the page still while the loader is up.
  useEffect(() => {
    lockScroll()
    let released = false
    const release = () => {
      if (released) return
      released = true
      unlockScroll()
    }
    const failsafe = window.setTimeout(release, 6000)
    const onReveal = () => release()
    window.addEventListener('rk:revealed', onReveal)
    return () => {
      window.clearTimeout(failsafe)
      window.removeEventListener('rk:revealed', onReveal)
      release()
    }
  }, [])

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const q = <T extends Element>(sel: string) => root.querySelector<T>(sel)
    const holes = Array.from(root.querySelectorAll<SVGRectElement>('.ld-hole'))
    const tileLayer = q<SVGGElement>('.ld-tiles')
    const gridTile = q<SVGPatternElement>('#ld-grid')
    const marks = Array.from(root.querySelectorAll<HTMLElement>('.ld-mark'))
    const dims = Array.from(root.querySelectorAll<HTMLElement>('.ld-dim'))
    const wordA = q<HTMLElement>('.ld-word--a')
    const wordB = q<HTMLElement>('.ld-word--b')
    const reels = Array.from(root.querySelectorAll<HTMLElement>('.ld-reel'))
    const stageRows = new Map<Stage, HTMLElement>()
    root.querySelectorAll<HTMLElement>('.ld-log li').forEach((li) => stageRows.set(li.dataset.stage as Stage, li))
    const heroStage = document.querySelector<HTMLElement>('.hero-stage')

    // All tweens live in one gsap context, reverted on cleanup. React can run
    // this effect twice (StrictMode, hot reload); reverting restores every
    // element, and explicit fromTo end values keep a rerun from ending hidden.
    const ctx = gsap.context(() => {}, root)

    let W = window.innerWidth
    let H = window.innerHeight
    const gutterOf = () => Math.min(48, Math.max(18, W * 0.03))
    const padOf = () => Math.min(34, Math.max(20, H * 0.032))
    // Measure the hands before the hero is pushed in.
    let wins = handWindows(W, H, gutterOf(), padOf())
    const onResize = () => {
      W = window.innerWidth
      H = window.innerHeight
      if (heroStage) gsap.set(heroStage, { scale: 1 })
      wins = handWindows(W, H, gutterOf(), padOf())
      buildTiles()
      if (heroStage && !reduced && !locked) gsap.set(heroStage, { scale: HERO_PUSH, transformOrigin: `${W * HERO_ORIGIN.x}px ${H * HERO_ORIGIN.y}px` })
    }
    window.addEventListener('resize', onResize)

    if (heroStage && !reduced) gsap.set(heroStage, { scale: HERO_PUSH, transformOrigin: `${W * HERO_ORIGIN.x}px ${H * HERO_ORIGIN.y}px` })

    // ---- entrance ---------------------------------------------------------
    ctx.add(() => {
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } })
      tl.fromTo('.ld-word--a .ld-char', { yPercent: 118, rotate: 8 }, { yPercent: 0, rotate: 0, duration: 1.2, stagger: 0.035 }, 0.15)
        .fromTo('.ld-word--b .ld-char', { yPercent: 118, rotate: 8 }, { yPercent: 0, rotate: 0, duration: 1.2, stagger: { each: 0.035, from: 'end' } }, 0.3)
        .fromTo('.ld-hud, .ld-count', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.9, stagger: 0.06 }, 0.3)
        .fromTo('.ld-log li', { opacity: 0, x: -10 }, { opacity: 1, x: 0, duration: 0.7, stagger: 0.07 }, 0.4)
        .fromTo('.ld-mark, .ld-dim', { opacity: 0 }, { opacity: 1, duration: 0.5, stagger: 0.03 }, 0.5)
    })

    // ---- loading ----------------------------------------------------------
    const MIN = 1700
    const PACE_DUR = 1500
    const MAX = 3600
    const start = performance.now()
    let cancelled = false
    let raf = 0

    const SITE_TARGET = 0.85
    type LoadTask = { p: Promise<unknown>; w: number; hero: boolean; stage: Stage }
    const tasks: LoadTask[] = [
      { p: import('../SonicRing'), w: 6, hero: true, stage: 'Ring' },
      // WarpField's chunk pulls the shared three/drei graph: the bulk of the 3D.
      { p: import('../WarpField'), w: 1160, hero: true, stage: '3D engine' },
      { p: import('../SonicExitRing'), w: 4, hero: true, stage: 'Ring' },
      { p: decodeImage(heroHandLeftUrl), w: 795, hero: true, stage: 'Hands' },
      { p: decodeImage(heroHandRightUrl), w: 640, hero: true, stage: 'Hands' },
      { p: document.fonts ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]) : Promise.resolve(), w: 120, hero: true, stage: 'Type' },
      { p: whenHeroReady(), w: 200, hero: true, stage: 'Shaders' },
      { p: import('../ResearchArchive'), w: 12, hero: false, stage: '3D engine' },
      { p: import('../ToolkitCortex'), w: 70, hero: false, stage: '3D engine' },
      { p: import('../ContactConstellation'), w: 10, hero: false, stage: '3D engine' },
    ]
    const totalW = tasks.reduce((sum, t) => sum + t.w, 0)
    let doneW = 0
    let heroPending = tasks.reduce((n, t) => n + (t.hero ? 1 : 0), 0)
    const pendingByStage = new Map<Stage, number>()
    tasks.forEach((t) => pendingByStage.set(t.stage, (pendingByStage.get(t.stage) ?? 0) + 1))
    const markStage = (stage: Stage) => {
      const row = stageRows.get(stage)
      const b = row?.querySelector('b')
      if (row && b && !row.classList.contains('is-done')) {
        row.classList.add('is-done')
        b.textContent = 'OK'
      }
    }
    stageRows.forEach((row) => {
      row.classList.remove('is-done')
      const b = row.querySelector('b')
      if (b) b.textContent = '..'
    })
    tasks.forEach((t) => {
      const settle = () => {
        if (cancelled) return
        doneW += t.w
        if (t.hero) heroPending -= 1
        const left = (pendingByStage.get(t.stage) ?? 1) - 1
        pendingByStage.set(t.stage, left)
        // Show at least a beat of "loading" before a stage flips to OK.
        if (left <= 0) window.setTimeout(() => !cancelled && markStage(t.stage), 250 + STAGES.indexOf(t.stage) * 120)
      }
      Promise.resolve(t.p).then(settle, settle)
    })

    // ---- geometry -----------------------------------------------------------
    // Hand-off state: breath draws the sheet back (0..1), t is the flight (0..1).
    const fly = { breath: 0, t: 0 }
    let shown = 0 // eased 0..1 displayed progress; never runs backward
    let locked = false

    // Each opening starts as a slit at the fingertips and widens toward the
    // wrist (width first, then height), then grows to the whole screen.
    const openings = (p: number): Rect[] =>
      wins.map((win, i) => {
        if (win.w === 0) return { x: 0, y: 0, w: 0, h: 0 } // no opening here (phone)
        const pw = easeOutCubic(clamp01((p - i * 0.06) / 0.55))
        const ph = easeInOutCubic(clamp01((p - 0.18 - i * 0.06) / 0.82))
        const w = Math.max(2, win.w * pw)
        const h = Math.max(2, win.h * ph)
        const x = win.tip === 'right' ? win.x + win.w - w : win.x
        return { x, y: win.y + (win.h - h) / 2, w, h }
      })

    // The sheet as tiles cut along its own grid (two grid cells each, larger
    // on small screens). Only tiles that cross an opening carry the mask.
    type Tile = { g: SVGGElement; cx: number; cy: number; delay: number; spin: number }
    let tiles: Tile[] = []
    const SVGNS = 'http://www.w3.org/2000/svg'
    const buildTiles = () => {
      if (!tileLayer) return
      tileLayer.replaceChildren()
      tiles = []
      const size = Math.max(W * 0.11, Math.min(W, H) * 0.16)
      const cols = Math.ceil(W / size)
      const rows = Math.ceil(H / size)
      const vx = W * HERO_ORIGIN.x
      const vy = H * HERO_ORIGIN.y
      const maxD = Math.hypot(Math.max(vx, W - vx), Math.max(vy, H - vy))
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = Math.floor(c * size)
          const y = Math.floor(r * size)
          const w = Math.ceil(size) + 1
          const h = Math.ceil(size) + 1
          const g = document.createElementNS(SVGNS, 'g')
          const crosses = wins.some((o) => o.w > 0 && x < o.x + o.w && x + w > o.x && y < o.y + o.h && y + h > o.y)
          if (crosses) g.setAttribute('mask', 'url(#ld-holes)')
          for (const fill of ['#050505', 'url(#ld-grid)']) {
            const rect = document.createElementNS(SVGNS, 'rect')
            rect.setAttribute('x', String(x))
            rect.setAttribute('y', String(y))
            rect.setAttribute('width', String(w))
            rect.setAttribute('height', String(h))
            rect.setAttribute('fill', fill)
            g.appendChild(rect)
          }
          tileLayer.appendChild(g)
          const cx = x + w / 2
          const cy = y + h / 2
          // Centre tiles leave first; a fixed per-tile spin, no randomness.
          tiles.push({ g, cx, cy, delay: Math.hypot(cx - vx, cy - vy) / maxD, spin: Math.sin(r * 12.9898 + c * 78.233) })
        }
      }
    }
    buildTiles()

    // Perspective of the flight: something at depth progress e (0 = on the
    // sheet, 1 = at the lens) is drawn this many times larger, away from the
    // vanishing point.
    const depth = (e: number) => 1 / (1 - 0.9 * e)

    const layout = () => {
      const rects = openings(shown)
      const portrait = H > W * 1.1
      const gutter = gutterOf()
      const pad = padOf()
      // Black sheet with the openings cut out. A mask, so where the openings
      // grow into each other at the hand-off they merge instead of cancelling.
      rects.forEach((r, i) => {
        const hole = holes[i]
        if (!hole) return
        hole.setAttribute('x', r.x.toFixed(1))
        hole.setAttribute('y', r.y.toFixed(1))
        hole.setAttribute('width', r.w.toFixed(1))
        hole.setAttribute('height', r.h.toFixed(1))
      })
      if (gridTile) {
        // Same 5.5vw grid as the hero panel, so sheet and page read as one.
        const step = (W * 0.055).toFixed(2)
        gridTile.setAttribute('width', step)
        gridTile.setAttribute('height', step)
      }
      // The flight. cam is the breath: the whole sheet draws back slightly.
      const vx = W * HERO_ORIGIN.x
      const vy = H * HERO_ORIGIN.y
      const cam = 1 - 0.035 * fly.breath
      const project = (x: number, y: number, s: number): [number, number] => [vx + (x - vx) * s, vy + (y - vy) * s]
      if (fly.breath > 0 || fly.t > 0) {
        for (const tile of tiles) {
          const pr = clamp01((fly.t - tile.delay * 0.4) / 0.6)
          const e = Math.pow(pr, 1.7)
          const s = depth(e) * cam
          const [nx, ny] = project(tile.cx, tile.cy, s)
          const rot = tile.spin * 38 * e
          tile.g.setAttribute('transform', `translate(${nx.toFixed(1)} ${ny.toFixed(1)}) rotate(${rot.toFixed(2)}) scale(${s.toFixed(4)}) translate(${(-tile.cx).toFixed(1)} ${(-tile.cy).toFixed(1)})`)
          tile.g.setAttribute('opacity', (1 - clamp01((e - 0.3) / 0.45)).toFixed(3))
        }
      }
      // Crop marks just outside each opening's corners, thrown past the lens
      // with the flight, and each opening's size readout.
      const markS = depth(easeInOutCubic(clamp01(fly.t / 0.7))) * cam
      rects.forEach((r, i) => {
        const corners: Array<[number, number]> = [
          project(r.x - 10, r.y - 10, markS),
          project(r.x + r.w + 10, r.y - 10, markS),
          project(r.x - 10, r.y + r.h + 10, markS),
          project(r.x + r.w + 10, r.y + r.h + 10, markS),
        ]
        for (let c = 0; c < 4; c++) {
          const m = marks[i * 4 + c]
          if (m) m.style.transform = `translate3d(${corners[c][0].toFixed(1)}px, ${corners[c][1].toFixed(1)}px, 0)`
        }
        const none = wins[i].w === 0
        for (let c = 0; c < 4; c++) marks[i * 4 + c]?.classList.toggle('is-off', none)
        const dim = dims[i]
        dim?.classList.toggle('is-off', none)
        if (dim && !none) {
          dim.textContent = `${Math.round(r.w)} x ${Math.round(r.h)}`
          dim.style.transform = `translate3d(${(r.x + r.w).toFixed(1)}px, ${(r.y + r.h + 18).toFixed(1)}px, 0)`
        }
      })
      // The name in a Z across the gaps, drifting toward each other as the
      // site loads, the way the hands do.
      if (wordA && wordB) {
        const [winL, winR] = wins
        let fs: number
        if (portrait) {
          // Stacked under the opening: first name, then surname.
          const open = winL.w > 0 ? winL : winR
          fs = W * 0.19
          const y = Math.min(H - pad - 150 - fs * 2.2, open.y + open.h + 28)
          wordA.style.top = `${y.toFixed(1)}px`
          wordB.style.top = `${(y + fs * 0.98).toFixed(1)}px`
        } else {
          const roomA = winR.x - 24 - gutter
          const roomB = W - gutter - (winL.x + winL.w) - 24
          fs = Math.min(W * 0.12, H * 0.2, roomA / 4.4, roomB / Math.max(1, WORD_B.length * 0.74))
          // Clear of the log above and the counter below on short screens.
          const counter = Math.min(96, Math.max(44, W * 0.06))
          const topA = Math.max(H * 0.2, pad + 150)
          const topB = Math.max(topA + fs * 1.1, Math.min(H * 0.55, H - pad - counter - fs * 1.24 - 8))
          wordA.style.top = `${topA.toFixed(1)}px`
          wordB.style.top = `${topB.toFixed(1)}px`
        }
        wordA.style.fontSize = wordB.style.fontSize = `${fs.toFixed(1)}px`
        wordA.style.left = `${gutter}px`
        wordB.style.right = `${gutter}px`
        const drift = 1 - easeOutCubic(clamp01(shown))
        wordA.style.translate = `${(-W * 0.04 * drift).toFixed(1)}px 0`
        wordB.style.translate = `${(W * 0.04 * drift).toFixed(1)}px 0`
        // In the flight the name is thrown past the lens on the same
        // perspective as the tiles, blurring as it goes.
        if (fly.breath > 0 || fly.t > 0) {
          const e = Math.pow(clamp01(fly.t / 0.7), 2)
          const s = depth(e) * cam
          for (const word of [wordA, wordB]) {
            const ox = vx - word.offsetLeft
            const oy = vy - word.offsetTop
            word.style.transformOrigin = '0 0'
            word.style.transform = `translate(${ox.toFixed(1)}px, ${oy.toFixed(1)}px) scale(${s.toFixed(4)}) translate(${(-ox).toFixed(1)}px, ${(-oy).toFixed(1)}px)`
            word.style.filter = e > 0.01 ? `blur(${(18 * e).toFixed(2)}px)` : ''
            word.style.opacity = (1 - clamp01((e - 0.2) / 0.5)).toFixed(3)
          }
        }
      }
    }

    const drawCount = (value: number) => {
      const pos = reelPositions(value * 100)
      reels.forEach((reel, d) => {
        reel.style.transform = `translate3d(0, ${(-pos[d] * 100) / 11}%, 0)`
      })
    }

    // ---- hand-off ---------------------------------------------------------
    const reveal = () => {
      if (cancelled || locked) return
      locked = true
      STAGES.forEach(markStage)
      const finish = () => {
        if (cancelled) return
        if (heroStage) gsap.set(heroStage, { clearProps: 'transform,transformOrigin,filter' })
        setVisible(false)
      }

      if (reduced) {
        ctx.add(() => {
          gsap
            .timeline({ onComplete: finish })
            .call(() => triggerReveal(), undefined, 0.3)
            .to(root, { autoAlpha: 0, duration: 0.6, ease: 'power1.inOut' }, 0.3)
        })
        return
      }

      ctx.add(() => {
        const tl = gsap.timeline({ onComplete: finish })
        tl.addLabel('lock', 0)
          // 1. The small type steps back.
          .to('.ld-hud, .ld-log, .ld-count, .ld-dim', { opacity: 0, y: 10, duration: 0.4, ease: 'power2.in', stagger: 0.04 }, 'lock+=0.05')
          // 2. Breath: the sheet draws back a touch and the hero behind it
          //    softens, like a camera pulling focus before it moves.
          .to(fly, { breath: 1, duration: 0.45, ease: 'power2.inOut' }, 'lock+=0.1')
          // 3. Flight: the sheet breaks along its grid and rushes past the
          //    lens from the centre outward (the per-tile easing is in layout).
          .to(fly, { t: 1, duration: 1.2, ease: 'none' }, 'lock+=0.4')
          .to('.ld-mark', { opacity: 0, duration: 0.3, ease: 'power1.in' }, 'lock+=0.8')
          // 4. Arrival: the headline rises as the hero lands.
          .call(() => triggerReveal(), undefined, 'lock+=1.0')
        if (heroStage) {
          tl.to(heroStage, { filter: 'blur(8px)', duration: 0.45, ease: 'power2.inOut' }, 'lock+=0.1')
            // It comes forward while the tiles clear, and sharpens as it lands.
            .to(heroStage, { scale: 1, duration: 1.35, ease: 'power2.out' }, 'lock+=0.7')
            .to(heroStage, { filter: 'blur(0px)', duration: 1.0, ease: 'power2.out' }, 'lock+=0.8')
        }
        tl.set(root, { autoAlpha: 0 }, 'lock+=1.62')
      })
    }

    const tick = (now: number) => {
      if (cancelled) return
      const elapsed = now - start
      const siteProgress = totalW > 0 ? doneW / totalW : 1
      // Rescale so the counter reads 100 once SITE_TARGET is reached.
      const dataTarget = Math.min(1, siteProgress / SITE_TARGET)
      const paceCeil = Math.min(1, elapsed / PACE_DUR)
      const target = Math.min(dataTarget, paceCeil)
      shown += (target - shown) * 0.09
      const ready = (heroPending <= 0 && siteProgress >= SITE_TARGET && elapsed >= MIN) || elapsed >= 2600 || elapsed >= MAX
      if (ready) shown += (1 - shown) * 0.2
      else shown = Math.min(shown, 0.99)
      if (shown > 0.995) shown = 1
      drawCount(shown)
      layout()
      if (shown >= 1 && !locked) reveal()
      raf = requestAnimationFrame(tick)
    }

    drawCount(0)
    layout()
    raf = requestAnimationFrame(tick)

    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
      ctx.revert()
      if (heroStage) gsap.set(heroStage, { clearProps: 'transform,transformOrigin,filter' })
    }
  }, [])

  if (!visible) return null

  return (
    <div ref={rootRef} className="loader" role="status" aria-label={`Loading ${site.name}`}>
      <svg className="ld-shade" aria-hidden="true">
        <defs>
          <pattern id="ld-grid" width="80" height="80" patternUnits="userSpaceOnUse">
            <path d="M0 0H2000M0 0V2000" stroke="rgba(255,255,255,.035)" strokeWidth="1" fill="none" />
          </pattern>
          <mask id="ld-holes" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
            <rect width="100%" height="100%" fill="#fff" />
            <rect className="ld-hole" x="0" y="0" width="0" height="0" fill="#000" />
            <rect className="ld-hole" x="0" y="0" width="0" height="0" fill="#000" />
          </mask>
        </defs>
        {/* The sheet: tiles along its grid, built in the effect. */}
        <g className="ld-tiles" />
      </svg>

      <div className="ld-word ld-word--a" aria-hidden="true">
        <span className="ld-mask">
          {Array.from(WORD_A).map((c, i) => (
            <span className="ld-char" key={i}>{c}</span>
          ))}
        </span>
      </div>
      {WORD_B && (
        <div className="ld-word ld-word--b" aria-hidden="true">
          <span className="ld-mask">
            {Array.from(WORD_B).map((c, i) => (
              <span className="ld-char" key={i}>{c === ' ' ? '\u00a0' : c}</span>
            ))}
          </span>
        </div>
      )}

      {[0, 1].map((w) =>
        (['tl', 'tr', 'bl', 'br'] as const).map((c) => <i className={`ld-mark ld-mark--${c}`} key={`${w}${c}`} aria-hidden="true" />),
      )}
      <span className="ld-dim" aria-hidden="true" />
      <span className="ld-dim" aria-hidden="true" />

      <div className="ld-hud ld-hud--tl">{site.initials}</div>

      <ul className="ld-log" aria-hidden="true">
        {STAGES.map((s) => (
          <li key={s} data-stage={s}>
            <span>{s}</span>
            <b>..</b>
          </li>
        ))}
      </ul>

      <div className="ld-count" aria-hidden="true">
        {[0, 1, 2].map((d) => (
          <span className="ld-digit" key={d}>
            <span className="ld-reel">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n, k) => (
                <span key={k}>{n}</span>
              ))}
            </span>
          </span>
        ))}
        <i>%</i>
      </div>
    </div>
  )
}
