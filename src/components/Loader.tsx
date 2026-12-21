import gsap from 'gsap'
import { useEffect, useRef, useState } from 'react'
import heroHandLeftUrl from '../assets/hero-hand-left.webp'
import heroHandRightUrl from '../assets/hero-hand-right.webp'
import { site } from '../content'
import { whenHeroReady } from '../heroReady'
import { lockScroll, unlockScroll } from '../lib/scroll'
import { triggerReveal } from '../reveal'
import { prefersReducedMotion } from '../lib/motionPolicy'

/*
  Loading screen.

  The hero (two chrome hands reaching for each other, the 3D ring between
  them) is already mounted underneath. The loader is a black plate with two
  openings cut exactly where the hands are, so as the site loads you watch the
  real hands through them; each opening starts as a slit at the fingertip and
  widens toward the wrist, with crop marks and a live size readout.

  While the whole site loads behind it (every 3D scene, the hand images and
  all fonts), a quote writes itself in the centre in a quill-and-ink hand.
  Once it has been read and everything is in, the ink lifts away and the name
  rises in a Z between the openings.

  Hand-off, one choreographed move in real 3D (CSS perspective, so the browser
  composites it): the plate draws back a breath while the hero softens, then
  it breaks along its grid into tiles that rush past the camera from the
  centre outward, tumbling and thinning; the name is thrown past the lens on
  the same perspective. Behind them the hero comes forward to full size and
  into focus, and the headline rises as you land.

  Safety: every stage has a wall-clock fallback, so whatever a browser does
  with timers, frames or slow assets, the loader always ends and the hero
  always shows.
*/

// Decode an image off-thread; resolves once the bitmap is ready to paint (not
// merely fetched), with a timeout so an asset never blocks.
function decodeImage(src: string): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, 2500)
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

// Settle a promise after at most `ms`, so no single asset can hold the loader.
const within = (p: Promise<unknown>, ms: number) => Promise.race([p, new Promise((r) => setTimeout(r, ms))])

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

const words = site.name.toUpperCase().split(/\s+/)
const WORD_A = words[0] ?? ''
const WORD_B = words.slice(1).join(' ')

// Read in the few seconds the site takes to arrive. Fits the hero: two hands,
// something being freed into form.
const QUOTE = ['I saw the angel in the marble', 'and carved until I set him free.']
const QUOTE_BY = 'Michelangelo'

// Timing (ms). The loader stays up at least long enough to read the quote,
// waits for the whole site to load, and never longer than MAX_WAIT.
const QUOTE_START = 450
const QUOTE_LINE = 1250
const READ_UNTIL = 4800
// Width of the longer quote line in ems, padding included, for sizing.
const QUOTE_EM = 8.9
const MAX_WAIT = 9000
const HARD_STOP = 15000 // the loader is gone by now, whatever happens

// The log shows real load stages; each settles when its own assets do.
const STAGES = ['Hands', '3D engine', 'Ring', 'Scenes', 'Type'] as const
type Stage = (typeof STAGES)[number]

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

// The hero waits behind the plate set back to this size about this point
// (fractions of the screen, between the hands), and comes forward to full size
// as you fly through. The same point is the vanishing point of the flight.
const HERO_PUSH = 0.94
const HERO_ORIGIN = { x: 0.55, y: 0.48 }
const PERSPECTIVE = 1000

// Where each hand is drawn inside its image (fractions of the hands' frame,
// measured from the artwork with its edge masks), how far the hero offsets it
// at scroll 0 (see HeroHandsScene), and which side its fingertip is on.
const HANDS = [
  { x0: 0.108, x1: 0.495, y0: 0.425, y1: 0.778, dx: -0.33, dy: 0.2, tip: 'right' as const },
  { x0: 0.531, x1: 0.866, y0: 0.153, y1: 0.57, dx: 0.15, dy: -0.2, tip: 'left' as const },
]

function handsFrame(W: number, H: number): Rect {
  const r = document.querySelector<HTMLElement>('.hero-hands-wrap')?.getBoundingClientRect()
  if (r && r.width > 10 && r.height > 10) return { x: r.left, y: r.top, w: r.width, h: r.height }
  const phone = W <= 600
  const box = phone ? { l: -0.04 * W, t: 0.06 * H, r: -0.06 * W, b: 0.24 * H } : { l: 0.18 * W, t: -0.06 * H, r: -0.04 * W, b: -0.04 * H }
  const w = W - box.l - box.r
  const h = (w * 941) / 1672
  return { x: box.l, y: box.t + (H - box.t - box.b - h) / 2, w, h }
}

// The openings, framing each hand as it appears behind the set-back hero.
// On a tall phone screen the left hand is almost entirely off screen, so
// there is one larger opening, on the right hand.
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

// A CSS polygon for a box with rectangular holes (even-odd), in px relative
// to the box's own top left.
function holedPolygon(w: number, h: number, holes: Rect[]): string {
  const f = (n: number) => `${n.toFixed(1)}px`
  let pts = `0 0, ${f(w)} 0, ${f(w)} ${f(h)}, 0 ${f(h)}, 0 0`
  for (const r of holes) {
    if (r.w <= 0 || r.h <= 0) continue
    pts += `, ${f(r.x)} ${f(r.y)}, ${f(r.x)} ${f(r.y + r.h)}, ${f(r.x + r.w)} ${f(r.y + r.h)}, ${f(r.x + r.w)} ${f(r.y)}, ${f(r.x)} ${f(r.y)}, 0 0`
  }
  return `polygon(evenodd, ${pts})`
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
    const failsafe = window.setTimeout(release, HARD_STOP)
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
    const reduced = prefersReducedMotion()
    const q = <T extends Element>(sel: string) => root.querySelector<T>(sel)
    const stage = q<HTMLElement>('.ld-stage')
    const plate = q<HTMLElement>('.ld-plate')
    const marks = Array.from(root.querySelectorAll<HTMLElement>('.ld-mark'))
    const dims = Array.from(root.querySelectorAll<HTMLElement>('.ld-dim'))
    const wordA = q<HTMLElement>('.ld-word--a')
    const wordB = q<HTMLElement>('.ld-word--b')
    const reels = Array.from(root.querySelectorAll<HTMLElement>('.ld-reel'))
    const quote = q<HTMLElement>('.ld-quote')
    const quoteText = q<HTMLElement>('.ld-quote blockquote')
    const stageRows = new Map<Stage, HTMLElement>()
    root.querySelectorAll<HTMLElement>('.ld-log li').forEach((li) => stageRows.set(li.dataset.stage as Stage, li))
    const heroStage = document.querySelector<HTMLElement>('.hero-stage')
    const heroPanel = document.querySelector<HTMLElement>('.hero-panel')

    let cancelled = false
    let finished = false
    let raf = 0
    const timers: number[] = []
    const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms))

    // All tweens live in one gsap context, reverted on cleanup. React can run
    // this effect twice (StrictMode, hot reload); reverting restores every
    // element, and explicit fromTo end values keep a rerun from ending hidden.
    const ctx = gsap.context(() => {}, root)

    const clearHero = () => {
      if (heroStage) gsap.set(heroStage, { clearProps: 'transform,transformOrigin' })
      if (heroPanel) gsap.set(heroPanel, { clearProps: 'filter' })
    }
    // The one way out. Safe to call any number of times, from anywhere.
    const finish = () => {
      if (finished || cancelled) return
      finished = true
      triggerReveal()
      clearHero()
      setVisible(false)
    }
    // Wall-clock backstop for the whole loader.
    later(finish, HARD_STOP)

    let W = window.innerWidth
    let H = window.innerHeight
    const gutterOf = () => Math.min(48, Math.max(18, W * 0.03))
    const padOf = () => Math.min(34, Math.max(20, H * 0.032))
    const vp = () => ({ x: W * HERO_ORIGIN.x, y: H * HERO_ORIGIN.y })
    // Measure the hands before the hero is set back.
    let wins = handWindows(W, H, gutterOf(), padOf())
    const setBack = () => {
      if (!heroStage || reduced) return
      gsap.set(heroStage, { scale: HERO_PUSH, transformOrigin: `${vp().x}px ${vp().y}px` })
    }
    // The quote sits in the clear space the openings leave: between them on a
    // wide screen, under the one opening on a phone, sized so its longer line
    // fits that space.
    const placeQuote = () => {
      if (!quote || !quoteText) return
      const [winL, winR] = wins
      const portrait = H > W * 1.1
      let x = 0
      let y = 0
      let w = W
      let h = H
      let size: number
      if (!portrait && winL.w > 0 && winR.w > 0 && winR.x - (winL.x + winL.w) > W * 0.24) {
        x = winL.x + winL.w + 20
        w = winR.x - 20 - x
        size = Math.min(76, Math.max(26, W * 0.046), w / QUOTE_EM)
      } else if (portrait) {
        const open = winL.w > 0 ? winL : winR
        const logTop = H - padOf() - 5 * 23 - 16
        y = open.y + open.h + 34
        h = Math.max(120, logTop - y)
        x = gutterOf()
        w = W - 2 * x
        size = Math.min(46, Math.max(24, W * 0.086), w / QUOTE_EM)
      } else {
        size = Math.min(76, Math.max(30, W * 0.046), (W * 0.88) / QUOTE_EM)
      }
      Object.assign(quote.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`, right: 'auto', bottom: 'auto', padding: '0' })
      quoteText.style.fontSize = `${size.toFixed(1)}px`
    }
    placeQuote()
    let flying = false
    const onResize = () => {
      if (flying) return
      W = window.innerWidth
      H = window.innerHeight
      if (heroStage) gsap.set(heroStage, { scale: 1 })
      wins = handWindows(W, H, gutterOf(), padOf())
      placeQuote()
      setBack()
    }
    window.addEventListener('resize', onResize)
    setBack()

    // ---- entrance: corners, then the quote writes itself ------------------
    ctx.add(() => {
      // The name waits below its masks until the quote has been read.
      gsap.set('.ld-char', { yPercent: 118, rotate: 8 })
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } })
      tl.fromTo('.ld-hud, .ld-count', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.9, stagger: 0.06 }, 0.1)
        .fromTo('.ld-log li', { opacity: 0, x: -10 }, { opacity: 1, x: 0, duration: 0.7, stagger: 0.07 }, 0.2)
        .fromTo('.ld-mark, .ld-dim', { opacity: 0 }, { opacity: 1, duration: 0.5, stagger: 0.03 }, 0.4)
      // Each line is revealed left to right behind a soft edge, at a hand's
      // pace, so it reads as being written.
      root.querySelectorAll<HTMLElement>('.ld-quote-line').forEach((line, i) => {
        if (reduced) tl.set(line, { '--ink': '112%' }, 0.2)
        else tl.fromTo(line, { '--ink': '-12%' }, { '--ink': '112%', duration: QUOTE_LINE / 1000, ease: 'sine.inOut' }, (QUOTE_START + i * (QUOTE_LINE + 120)) / 1000)
      })
      tl.fromTo('.ld-quote-by', { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.8, ease: 'power2.out' }, (QUOTE_START + QUOTE.length * (QUOTE_LINE + 120)) / 1000)
    })

    // ---- loading: the whole site, behind the plate ------------------------
    const start = performance.now()
    type LoadTask = { p: Promise<unknown>; w: number; stage: Stage }
    const fonts = document.fonts
    const fontLoads = fonts && typeof fonts.load === 'function'
      ? Promise.all([
          fonts.load('800 1em "Geist Variable"'),
          fonts.load('500 1em "Geist Mono Variable"'),
          fonts.load('italic 400 1em "Instrument Serif"'),
          fonts.load('400 1em "Mrs Saint Delafield"'),
          // The hero word's objects.
          fonts.load('500 1em "EB Garamond"'),
          fonts.load('400 1em "EB Garamond"'),
          fonts.load('900 1em "Playfair Display"'),
          fonts.load('italic 700 1em "Playfair Display"'),
          fonts.load('400 1em "Alfa Slab One"'),
          fonts.load('400 1em "Anton"'),
          fonts.load('700 1em "Josefin Sans"'),
        ]).then(() => fonts.ready)
      : Promise.resolve(fonts?.ready)
    const tasks: LoadTask[] = [
      { p: decodeImage(heroHandLeftUrl), w: 800, stage: 'Hands' },
      { p: decodeImage(heroHandRightUrl), w: 640, stage: 'Hands' },
      // WarpField's chunk pulls the shared three/drei graph: the bulk of the 3D.
      { p: within(import('../WarpField'), 7000), w: 1160, stage: '3D engine' },
      { p: within(import('../SonicRing'), 7000), w: 30, stage: 'Ring' },
      { p: within(import('../SonicExitRing'), 7000), w: 30, stage: 'Ring' },
      { p: within(whenHeroReady(), 7000), w: 200, stage: 'Ring' },
      { p: within(import('../ResearchArchive'), 7000), w: 120, stage: 'Scenes' },
      { p: within(import('../ToolkitCortex'), 7000), w: 160, stage: 'Scenes' },
      { p: within(import('../ContactConstellation'), 7000), w: 120, stage: 'Scenes' },
      { p: within(fontLoads, 4000), w: 160, stage: 'Type' },
    ]
    const totalW = tasks.reduce((sum, t) => sum + t.w, 0)
    let doneW = 0
    let pending = tasks.length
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
        pending -= 1
        const left = (pendingByStage.get(t.stage) ?? 1) - 1
        pendingByStage.set(t.stage, left)
        if (left <= 0) later(() => markStage(t.stage), 200 + STAGES.indexOf(t.stage) * 140)
      }
      Promise.resolve(t.p).then(settle, settle)
    })

    // ---- geometry -----------------------------------------------------------
    let shown = 0 // eased 0..1 displayed progress; never runs backward
    let phase: 'loading' | 'name' | 'flight' = 'loading'

    const openings = (p: number): Rect[] =>
      wins.map((win, i) => {
        if (win.w === 0) return { x: 0, y: 0, w: 0, h: 0 }
        const pw = easeOutCubic(clamp01((p - i * 0.06) / 0.55))
        const ph = easeInOutCubic(clamp01((p - 0.18 - i * 0.06) / 0.82))
        const w = Math.max(2, win.w * pw)
        const h = Math.max(2, win.h * ph)
        const x = win.tip === 'right' ? win.x + win.w - w : win.x
        return { x, y: win.y + (win.h - h) / 2, w, h }
      })
    let lastRects: Rect[] = []

    const layout = () => {
      const rects = openings(shown)
      lastRects = rects
      const portrait = H > W * 1.1
      const gutter = gutterOf()
      const pad = padOf()
      const grid = `${(W * 0.055).toFixed(2)}px`
      if (plate) {
        plate.style.clipPath = holedPolygon(W, H, rects)
        plate.style.backgroundSize = `${grid} ${grid}`
      }
      rects.forEach((r, i) => {
        const none = wins[i].w === 0
        const corners: Array<[number, number]> = [
          [r.x - 10, r.y - 10],
          [r.x + r.w + 10, r.y - 10],
          [r.x - 10, r.y + r.h + 10],
          [r.x + r.w + 10, r.y + r.h + 10],
        ]
        for (let c = 0; c < 4; c++) {
          const m = marks[i * 4 + c]
          if (!m) continue
          m.classList.toggle('is-off', none)
          m.style.left = `${corners[c][0].toFixed(1)}px`
          m.style.top = `${corners[c][1].toFixed(1)}px`
        }
        const dim = dims[i]
        if (dim) {
          dim.classList.toggle('is-off', none)
          dim.textContent = `${Math.round(r.w)} x ${Math.round(r.h)}`
          dim.style.left = `${(r.x + r.w).toFixed(1)}px`
          dim.style.top = `${(r.y + r.h + 18).toFixed(1)}px`
        }
      })
      // The name in a Z between the openings (stacked under the one opening
      // on a phone).
      if (wordA && wordB) {
        const [winL, winR] = wins
        let fs: number
        if (portrait) {
          const open = winL.w > 0 ? winL : winR
          fs = W * 0.19
          const y = Math.min(H - pad - 150 - fs * 2.2, open.y + open.h + 28)
          wordA.style.top = `${y.toFixed(1)}px`
          wordB.style.top = `${(y + fs * 0.98).toFixed(1)}px`
        } else {
          const roomA = winR.x - 24 - gutter
          const roomB = W - gutter - (winL.x + winL.w) - 24
          fs = Math.min(W * 0.12, H * 0.2, roomA / 4.4, roomB / Math.max(1, WORD_B.length * 0.74))
          const counter = Math.min(96, Math.max(44, W * 0.06))
          const topA = Math.max(H * 0.2, pad + 150)
          const topB = Math.max(topA + fs * 1.1, Math.min(H * 0.55, H - pad - counter - fs * 1.24 - 8))
          wordA.style.top = `${topA.toFixed(1)}px`
          wordB.style.top = `${topB.toFixed(1)}px`
        }
        wordA.style.fontSize = wordB.style.fontSize = `${fs.toFixed(1)}px`
        wordA.style.left = `${gutter}px`
        wordB.style.right = `${gutter}px`
      }
      if (stage) {
        stage.style.perspectiveOrigin = `${vp().x}px ${vp().y}px`
        stage.style.transformOrigin = `${vp().x}px ${vp().y}px`
      }
    }

    const drawCount = (value: number) => {
      const pos = reelPositions(value * 100)
      reels.forEach((reel, d) => {
        reel.style.transform = `translate3d(0, ${(-pos[d] * 100) / 11}%, 0)`
      })
    }

    // ---- the plate as tiles (built only for the flight) --------------------
    const tileSize = () => Math.max(W * 0.11, Math.min(W, H) * 0.16)
    const buildTiles = (): HTMLElement[] => {
      if (!stage || !plate) return []
      const size = tileSize()
      const cols = Math.ceil(W / size)
      const rows = Math.ceil(H / size)
      const grid = W * 0.055
      const out: HTMLElement[] = []
      const frag = document.createDocumentFragment()
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = Math.floor(c * size)
          const y = Math.floor(r * size)
          const w = Math.ceil(size) + 1
          const h = Math.ceil(size) + 1
          const tile = document.createElement('div')
          tile.className = 'ld-tile'
          tile.style.left = `${x}px`
          tile.style.top = `${y}px`
          tile.style.width = `${w}px`
          tile.style.height = `${h}px`
          tile.style.backgroundSize = `${grid.toFixed(2)}px ${grid.toFixed(2)}px`
          tile.style.backgroundPosition = `${-x}px ${-y}px`
          const holes = lastRects
            .filter((o) => o.w > 0 && x < o.x + o.w && x + w > o.x && y < o.y + o.h && y + h > o.y)
            .map((o) => ({ x: o.x - x, y: o.y - y, w: o.w, h: o.h }))
          if (holes.length) tile.style.clipPath = holedPolygon(w, h, holes)
          frag.appendChild(tile)
          out.push(tile)
        }
      }
      stage.insertBefore(frag, plate)
      plate.style.visibility = 'hidden'
      return out
    }

    // ---- hand-off ---------------------------------------------------------
    const flight = () => {
      if (cancelled || phase === 'flight') return
      phase = 'flight'
      flying = true
      later(finish, 3600) // backstop for the flight itself

      if (reduced) {
        ctx.add(() => {
          gsap
            .timeline({ onComplete: finish })
            .call(() => triggerReveal(), undefined, 0.2)
            .to(root, { autoAlpha: 0, duration: 0.6, ease: 'power1.inOut' }, 0.2)
        })
        return
      }

      ctx.add(() => {
        const tl = gsap.timeline({ onComplete: finish })
        tl.addLabel('go', 0)
          // 1. The small type steps back.
          .to('.ld-hud, .ld-log, .ld-count, .ld-dim, .ld-mark', { opacity: 0, duration: 0.35, ease: 'power2.in', stagger: 0.02 }, 'go')
          // 2. Breath: the plate draws back a touch and the hero behind it
          //    softens, like a camera pulling focus before it moves.
          .to(stage, { scale: 0.965, duration: 0.45, ease: 'power2.inOut' }, 'go+=0.05')
        if (heroPanel) tl.fromTo(heroPanel, { filter: 'blur(0px)' }, { filter: 'blur(6px)', duration: 0.45, ease: 'power2.inOut' }, 'go+=0.05')

        // 3. Flight: the plate breaks into tiles along its grid and they rush
        //    past the lens from the centre outward, tumbling.
        tl.addLabel('fly', 'go+=0.5')
          .call(
            () => {
              const tiles = buildTiles()
              const size = tileSize()
              const cols = Math.ceil(W / size)
              const rows = Math.ceil(H / size)
              const spin = (i: number) => Math.sin(i * 12.9898)
              const stagger = { grid: [rows, cols] as [number, number], from: 'center' as const, amount: 0.35 }
              gsap.fromTo(
                tiles,
                { z: 0, rotationX: 0, rotationY: 0 },
                { z: PERSPECTIVE * 0.82, rotationX: (i: number) => spin(i) * 32, rotationY: (i: number) => spin(i + 7) * 32, duration: 0.85, ease: 'power2.in', stagger },
              )
              gsap.fromTo(tiles, { opacity: 1 }, { opacity: 0, duration: 0.3, ease: 'power1.in', delay: 0.55, stagger })
            },
            undefined,
            'fly',
          )
          // The name is thrown past the lens on the same perspective.
          .to('.ld-word', { z: PERSPECTIVE * 0.6, opacity: 0, filter: 'blur(8px)', duration: 0.7, ease: 'power2.in', stagger: 0.06 }, 'fly')
          // 4. Arrival: the hero comes forward and into focus, and the
          //    headline rises as you land.
          .call(() => triggerReveal(), undefined, 'fly+=0.6')
        if (heroStage) tl.to(heroStage, { scale: 1, duration: 1.1, ease: 'power2.out' }, 'fly+=0.35')
        if (heroPanel) tl.to(heroPanel, { filter: 'blur(0px)', duration: 0.8, ease: 'power2.out' }, 'fly+=0.4')
        tl.set(root, { autoAlpha: 0 }, 'fly+=1.25')
      })
    }

    const showName = () => {
      if (cancelled || phase !== 'loading') return
      phase = 'name'
      later(flight, 2200) // backstop if the timeline below never completes
      ctx.add(() => {
        gsap
          .timeline()
          // The ink lifts off the page.
          .to('.ld-quote', { opacity: 0, y: -14, filter: 'blur(6px)', duration: 0.6, ease: 'power2.in' }, 0)
          // The name rises into the Z between the openings.
          .fromTo('.ld-word--a .ld-char', { yPercent: 118, rotate: 8 }, { yPercent: 0, rotate: 0, duration: 1.0, ease: 'expo.out', stagger: 0.03 }, 0.35)
          .fromTo('.ld-word--b .ld-char', { yPercent: 118, rotate: 8 }, { yPercent: 0, rotate: 0, duration: 1.0, ease: 'expo.out', stagger: { each: 0.03, from: 'end' } }, 0.5)
          // The flight starts while the letters are still settling, so the
          // name is seen whole for a beat and never sits idle.
          .call(flight, undefined, 1.45)
      })
    }

    // ---- frame loop ---------------------------------------------------------
    const tick = (now: number) => {
      if (cancelled || finished) return
      try {
        const elapsed = now - start
        const loaded = totalW > 0 ? doneW / totalW : 1
        // The counter follows real loading, paced to the quote.
        const target = Math.min(loaded, clamp01(elapsed / READ_UNTIL))
        shown += (target - shown) * 0.08
        const ready = (pending <= 0 && elapsed >= READ_UNTIL) || elapsed >= MAX_WAIT
        if (ready) shown += (1 - shown) * 0.2
        else shown = Math.min(shown, 0.99)
        if (shown > 0.995) shown = 1
        drawCount(shown)
        if (phase === 'loading') layout()
        if (shown >= 1 && phase === 'loading') showName()
      } catch (error) {
        // Never strand the visitor on the loader.
        console.error(error)
        finish()
        return
      }
      raf = requestAnimationFrame(tick)
    }

    drawCount(0)
    layout()
    raf = requestAnimationFrame(tick)
    // If frames stop arriving (a throttled tab), timers still move it on.
    later(() => {
      if (phase === 'loading') showName()
    }, MAX_WAIT + 400)

    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      timers.forEach((t) => window.clearTimeout(t))
      window.removeEventListener('resize', onResize)
      ctx.revert()
      clearHero()
    }
  }, [])

  if (!visible) return null

  return (
    <div ref={rootRef} className="loader" role="status" aria-label={`Loading ${site.name}`}>
      {/* The plate, the name and the frame marks share one 3D stage. */}
      <div className="ld-stage" aria-hidden="true">
        <div className="ld-plate" />
        {[0, 1].map((w) =>
          (['tl', 'tr', 'bl', 'br'] as const).map((c) => <i className={`ld-mark ld-mark--${c}`} key={`${w}${c}`} />),
        )}
        <span className="ld-dim" />
        <span className="ld-dim" />
        <div className="ld-word ld-word--a">
          <span className="ld-mask">
            {Array.from(WORD_A).map((c, i) => (
              <span className="ld-char" key={i}>{c}</span>
            ))}
          </span>
        </div>
        {WORD_B && (
          <div className="ld-word ld-word--b">
            <span className="ld-mask">
              {Array.from(WORD_B).map((c, i) => (
                <span className="ld-char" key={i}>{c === ' ' ? '\u00a0' : c}</span>
              ))}
            </span>
          </div>
        )}
      </div>

      <figure className="ld-quote">
        <blockquote>
          {QUOTE.map((line) => (
            <span className="ld-quote-line" key={line}>{line}</span>
          ))}
        </blockquote>
        <figcaption className="ld-quote-by">{QUOTE_BY}</figcaption>
      </figure>

      <div className="ld-hud ld-hud--tl" aria-hidden="true">{site.initials}</div>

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
