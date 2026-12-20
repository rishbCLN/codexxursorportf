import gsap from 'gsap'
import { useEffect, useRef, useState } from 'react'
import heroHandLeftUrl from '../assets/hero-hand-left.webp'
import heroHandRightUrl from '../assets/hero-hand-right.webp'
import { site } from '../content'
import { whenHeroReady } from '../heroReady'
import { lockScroll, unlockScroll } from '../lib/scroll'
import { triggerReveal } from '../reveal'

/*
  Loading screen: "the name is the progress bar".

  The name is set huge in two lines and drawn in hairline outline. Inside the
  letterforms sits a bank of thin gold columns, like an equaliser or a timing
  screen. As the site loads the columns rise through the type, uneven and alive,
  bottom line first, each with a small white peak marker that hangs a moment and
  then drops, the way a level meter does. A rolling odometer counts underneath.

  At 100 the columns lock, the type turns solid gold, and the screen is sliced
  through the gap between the two lines: the halves first shear sideways in
  opposite directions, like a blade going through, then fly apart up and down
  with a motion blur, opening onto the hero.

  The whole face is rendered twice (top half and bottom half, each clipped) so
  the slice can pull them apart; every live update writes to both copies.
*/

// Decode an image off-thread; resolves once the bitmap is actually ready to
// paint (not merely fetched), with a 1.2s timeout so an asset never blocks.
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

// Name artwork, in SVG units. Both lines share one letter size and one
// horizontal squeeze (measured once the font is in, see SQUEEZE), so the type
// reads condensed and line 1 runs exactly edge to edge; line 2 sits flush
// right.
const VB_W = 1000
const VB_H = 520
// Baselines put the gap between the lines (caps 28-228 and 292-492) centred
// on y = 260, the middle of the artwork, which sits at the middle of the
// screen, so the slice at 50% always runs through the gap.
const BASE_1 = 228
const BASE_2 = 492
const COLS = 56
const COL_W = VB_W / COLS
const COL_GAP = 3.2
const PEAK_H = 5

const words = site.name.toUpperCase().split(/\s+/)
const LINE_1 = words[0] ?? ''
const LINE_2 = words.slice(1).join(' ')
// Geist 800 at 282 units sets the first name about 1260 wide; squeezing it
// to 1000 gives the condensed look. Re-measured at runtime for any name.
const SQUEEZE = 0.79

// A fixed spread per column so the meter looks irregular, but the same on
// every load.
const COL_PHASE = Array.from({ length: COLS }, (_, i) => (Math.sin(i * 12.9898) * 43758.5453) % 1)

// The squeeze goes on each <text> itself: a <clipPath> may only hold shapes
// and text, and browsers ignore a <g> inside one (which left the clip empty
// and the meter invisible).
function NameLines({ sx }: { sx: number }) {
  const squeeze = `scale(${sx} 1)`
  return (
    <>
      <text className="ld-type ld-line-1" x={0} y={BASE_1} transform={squeeze}>{LINE_1}</text>
      {LINE_2 && (
        <text className="ld-type" x={VB_W / sx} y={BASE_2} textAnchor="end" transform={squeeze}>{LINE_2}</text>
      )}
    </>
  )
}

function Face({ part, sx }: { part: 'top' | 'bottom'; sx: number }) {
  const clipId = `ld-clip-${part}`
  const gradId = `ld-grad-${part}`
  const primary = part === 'top'
  return (
    <div className={`ld-face ld-face--${part}`} aria-hidden={primary ? undefined : true}>
      <div className="ld-top">
        <span>{site.initials}</span>
        <span>{site.location}</span>
      </div>

      <div className="ld-stage">
        <svg className="ld-name" viewBox={`0 0 ${VB_W} ${VB_H}`} role={primary ? 'img' : undefined} aria-label={primary ? site.name : undefined}>
          <defs>
            <clipPath id={clipId}>
              <NameLines sx={sx} />
            </clipPath>
            <linearGradient id={gradId} gradientUnits="userSpaceOnUse" x1="0" y1={VB_H} x2="0" y2="0">
              <stop offset="0" stopColor="#b9822e" />
              <stop offset="0.55" stopColor="#e7b65c" />
              <stop offset="1" stopColor="#f6dfa6" />
            </linearGradient>
          </defs>

          {/* Outline first: its black fill (painted over the stroke) hides the
              overlapping contours inside each glyph, and the meter draws on top. */}
          <g className="ld-outline">
            <NameLines sx={sx} />
          </g>

          <g clipPath={`url(#${clipId})`}>
            {Array.from({ length: COLS }).map((_, i) => (
              <rect key={`b${i}`} className="ld-bar" x={i * COL_W + COL_GAP / 2} y={VB_H} width={COL_W - COL_GAP} height={0} fill={`url(#${gradId})`} />
            ))}
            {Array.from({ length: COLS }).map((_, i) => (
              <rect key={`p${i}`} className="ld-peak" x={i * COL_W + COL_GAP / 2} y={VB_H} width={COL_W - COL_GAP} height={PEAK_H} />
            ))}
            <rect className="ld-solid" x={0} y={0} width={VB_W} height={VB_H} />
          </g>
        </svg>
      </div>

      <div className="ld-bottom">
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
        <em className="ld-role">{site.role}</em>
      </div>
    </div>
  )
}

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

export function Loader() {
  const [visible, setVisible] = useState(true)
  const [sx, setSx] = useState(SQUEEZE)
  const rootRef = useRef<HTMLDivElement>(null)

  // Fit line 1 exactly to the artwork width once the real font is in.
  useEffect(() => {
    let cancelled = false
    const measure = () => {
      if (cancelled) return
      const line = rootRef.current?.querySelector<SVGTextElement>('.ld-outline .ld-line-1')
      const natural = line && typeof line.getComputedTextLength === 'function' ? line.getComputedTextLength() : 0
      // Measured inside the squeezed group, so this is the unsqueezed width.
      if (natural > 100) setSx(Math.min(1.2, Math.max(0.5, VB_W / natural)))
    }
    if (document.fonts?.ready) document.fonts.ready.then(measure, measure)
    else measure()
    return () => {
      cancelled = true
    }
  }, [])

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

    // Every live element exists twice (top and bottom face).
    const faces = Array.from(root.querySelectorAll<HTMLElement>('.ld-face'))
    const bars = faces.map((f) => Array.from(f.querySelectorAll<SVGRectElement>('.ld-bar')))
    const peaks = faces.map((f) => Array.from(f.querySelectorAll<SVGRectElement>('.ld-peak')))
    const reels = faces.map((f) => Array.from(f.querySelectorAll<HTMLElement>('.ld-reel')))

    // All tweens live in one gsap context that is reverted on cleanup. React
    // (StrictMode, hot reload) can run this effect twice; reverting puts every
    // element back to its CSS state, and explicit fromTo end values mean a
    // second run can never "animate from 0 to 0" and leave the screen blank.
    const ctx = gsap.context(() => {}, root)

    // Entrance: the outline draws itself on while the type block settles out
    // of a blur, then the corner details and the counter rise in.
    ctx.add(() => {
      gsap
        .timeline({ defaults: { ease: 'power3.out' } })
        .fromTo('.ld-outline text', { strokeDashoffset: 2600 }, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut' }, 0.05)
        .fromTo('.ld-name', { scale: 0.96, opacity: 0, filter: 'blur(14px)' }, { scale: 1, opacity: 1, filter: 'blur(0px)', duration: 1.0, clearProps: 'filter' }, 0)
        .fromTo('.ld-top > *, .ld-role', { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, stagger: 0.06 }, 0.35)
        .fromTo('.ld-count', { yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.8 }, 0.3)
    })

    const MIN = 1400
    const PACE_DUR = 1200
    const MAX = 3500
    const start = performance.now()
    let cancelled = false
    let raf = 0

    // Hold the loader until the primary hero assets are ready.
    const SITE_TARGET = 0.85
    type LoadTask = { p: Promise<unknown>; w: number; hero: boolean }
    const tasks: LoadTask[] = [
      { p: import('../SonicRing'), w: 6, hero: true },
      // WarpField's chunk pulls the shared three/drei graph, so this is the
      // bulk of the 3D download.
      { p: import('../WarpField'), w: 1160, hero: true },
      { p: import('../SonicExitRing'), w: 4, hero: true },
      { p: decodeImage(heroHandLeftUrl), w: 795, hero: true },
      { p: decodeImage(heroHandRightUrl), w: 640, hero: true },
      { p: document.fonts ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]) : Promise.resolve(), w: 120, hero: true },
      { p: whenHeroReady(), w: 200, hero: true },
      { p: import('../ResearchArchive'), w: 12, hero: false },
      { p: import('../ToolkitCortex'), w: 70, hero: false },
      { p: import('../ContactConstellation'), w: 10, hero: false },
    ]
    const totalW = tasks.reduce((sum, t) => sum + t.w, 0)
    let doneW = 0
    let heroPending = tasks.reduce((n, t) => n + (t.hero ? 1 : 0), 0)
    tasks.forEach((t) => {
      const settle = () => {
        doneW += t.w
        if (t.hero) heroPending -= 1
      }
      Promise.resolve(t.p).then(settle, settle)
    })

    // Meter state, per column, shared by both faces.
    const level = new Float32Array(COLS) // current fill height (svg units)
    const peak = new Float32Array(COLS) // peak marker height
    const peakHold = new Float32Array(COLS) // seconds left before the marker drops
    let locked = false

    const drawMeter = (p: number, t: number, dt: number) => {
      for (let i = 0; i < COLS; i++) {
        let target: number
        if (locked) {
          target = VB_H
        } else {
          // A slanted front (the left side leads a little) plus a live wobble
          // that calms down as loading finishes.
          const slant = (0.5 - i / COLS) * 0.16 * (1 - p)
          const wobble = reduced
            ? 0
            : (Math.sin(t * 2.7 + i * 0.83 + COL_PHASE[i] * 6) * 0.07 + Math.sin(t * 5.3 + i * 1.9) * 0.035) * (1 - p * 0.85)
          const f = Math.min(1, Math.max(0, p * 1.14 - 0.06 + slant + wobble))
          target = f * VB_H
        }
        level[i] += (target - level[i]) * Math.min(1, dt * (locked ? 14 : 9))
        if (level[i] >= peak[i]) {
          peak[i] = level[i]
          peakHold[i] = 0.35
        } else if (peakHold[i] > 0) {
          peakHold[i] -= dt
        } else {
          peak[i] = Math.max(level[i], peak[i] - dt * 260)
        }
        const h = level[i]
        const py = VB_H - peak[i] - PEAK_H - 2
        for (let f = 0; f < faces.length; f++) {
          const bar = bars[f][i]
          bar.setAttribute('y', String(VB_H - h))
          bar.setAttribute('height', String(h))
          peaks[f][i].setAttribute('y', String(py))
        }
      }
    }

    const drawCount = (shown: number) => {
      const pos = reelPositions(shown * 100)
      for (let f = 0; f < faces.length; f++) {
        for (let d = 0; d < 3; d++) {
          const reel = reels[f][d]
          if (reel) reel.style.transform = `translate3d(0, ${(-pos[d] * 100) / 11}%, 0)`
        }
      }
    }

    const reveal = () => {
      if (cancelled) return
      const finish = () => {
        if (!cancelled) setVisible(false)
      }
      locked = true
      const top = root.querySelector<HTMLElement>('.ld-face--top')
      const bottom = root.querySelector<HTMLElement>('.ld-face--bottom')

      if (reduced) {
        ctx.add(() => {
          gsap
            .timeline({ onComplete: finish })
            .to('.ld-solid', { opacity: 1, duration: 0.3 }, 0)
            .call(() => triggerReveal(), undefined, 0.45)
            .to(root, { autoAlpha: 0, duration: 0.5, ease: 'power1.inOut' }, 0.45)
        })
        return
      }

      ctx.add(() => {
        const tl = gsap.timeline({ onComplete: finish })
        // 1. Lock: every column slams to full, the markers go out, and the type
        //    turns solid gold with a small punch in scale.
        tl.addLabel('lock', 0)
          .to('.ld-peak', { opacity: 0, duration: 0.25, ease: 'power1.in' }, 'lock+=0.15')
          .to('.ld-solid', { opacity: 1, duration: 0.28, ease: 'power2.out' }, 'lock+=0.18')
          .to('.ld-outline', { opacity: 0, duration: 0.3 }, 'lock+=0.18')
          .fromTo('.ld-name', { scale: 1 }, { scale: 1.035, duration: 0.42, ease: 'back.out(3)' }, 'lock+=0.12')
          .to('.ld-top, .ld-bottom', { opacity: 0, y: (i: number) => (i % 2 === 0 ? -10 : 10), duration: 0.35, ease: 'power2.in' }, 'lock+=0.2')

        // 2. Slice: the halves shear sideways in opposite directions, fast, like
        //    a blade going through the gap between the two lines.
        tl.addLabel('slice', 'lock+=0.6')
          .to(top, { xPercent: -5, duration: 0.32, ease: 'expo.out' }, 'slice')
          .to(bottom, { xPercent: 5, duration: 0.32, ease: 'expo.out' }, 'slice')

        // 3. Part: the halves fly apart up and down with a motion blur and open
        //    onto the hero, whose own intro starts on the same frame.
        tl.addLabel('part', 'slice+=0.22')
          .call(() => triggerReveal(), undefined, 'part')
          .to(top, { yPercent: -100, xPercent: -12, filter: 'blur(10px)', duration: 0.95, ease: 'power4.inOut' }, 'part')
          .to(bottom, { yPercent: 100, xPercent: 12, filter: 'blur(10px)', duration: 0.95, ease: 'power4.inOut' }, 'part')
          .set(root, { autoAlpha: 0 })
      })
    }

    let shown = 0 // eased 0..1 displayed value; never runs backward
    let last = start
    const tick = (now: number) => {
      if (cancelled) return
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      const elapsed = now - start
      const siteProgress = totalW > 0 ? doneW / totalW : 1
      // Rescale so the counter reads 100 once SITE_TARGET is reached.
      const dataTarget = Math.min(1, siteProgress / SITE_TARGET)
      const paceCeil = Math.min(1, elapsed / PACE_DUR)
      const target = Math.min(dataTarget, paceCeil)
      shown += (target - shown) * 0.1
      // Ready once the hero has settled and MIN has passed, or at 2.4s, or at
      // the strict failsafe MAX.
      const ready = (heroPending <= 0 && siteProgress >= SITE_TARGET && elapsed >= MIN) || elapsed >= 2400 || elapsed >= MAX
      if (ready) shown += (1 - shown) * 0.22
      else shown = Math.min(shown, 0.99)
      if (shown > 0.995) shown = 1
      drawCount(shown)
      drawMeter(shown, now / 1000, dt)
      if (shown >= 1 && !locked) reveal()
      // Keep the meter running through the lock until the loader unmounts.
      raf = requestAnimationFrame(tick)
    }

    drawCount(0)
    raf = requestAnimationFrame(tick)

    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      ctx.revert()
    }
  }, [])

  if (!visible) return null

  return (
    <div ref={rootRef} className="loader" role="status" aria-label={`Loading ${site.name}`}>
      <Face part="top" sx={sx} />
      <Face part="bottom" sx={sx} />
    </div>
  )
}
