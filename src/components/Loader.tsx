import gsap from 'gsap'
import { Asterisk } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import cloudsUrl from '../assets/clouds.webp'
import heroHandLeftUrl from '../assets/hero-hand-left.webp'
import heroHandRightUrl from '../assets/hero-hand-right.webp'
import { whenHeroReady } from '../heroReady'
import { lockScroll, unlockScroll } from '../lib/scroll'
import { triggerReveal } from '../reveal'

// Decode an image off-thread; resolves once the bitmap is actually ready to
// paint (not merely fetched), with a 1.2s timeout so an external asset never blocks the loader.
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

// How many horizontal bands the clouds curtain is sliced into for the parting
// hand-off. Each slat shows its own strip of the SAME clouds image (positioned
// with a negative offset) so together they read as one seamless sky while
// loading, then peel away independently to reveal the hero beneath.
const LOADER_SLATS = 7

// Founder / CEO / entrepreneur quotes shown on the loading screen. One is picked
// at random on every load and rendered in the site's Instrument Serif italic
// (see .loader-quote). Kept short (<=40 chars) so each lays out on one line, or
// two at most on a narrow phone.
const LOADER_QUOTES: { text: string; author: string }[] = [
  { text: 'Stay hungry, stay foolish.', author: 'Steve Jobs' },
  { text: 'Make something people want.', author: 'Paul Graham' },
  { text: 'Ideas are easy. Implementation is hard.', author: 'Guy Kawasaki' },
  { text: 'The biggest risk is not taking any risk.', author: 'Mark Zuckerberg' },
  { text: 'Ideas are commodities. Execution is not.', author: 'Michael Dell' },
  { text: 'Whatever you do, be different.', author: 'Anita Roddick' },
  { text: 'Get big fast.', author: 'Jeff Bezos' },
  { text: 'Done is better than perfect.', author: 'Sheryl Sandberg' },
  { text: 'Chase the vision, not the money.', author: 'Tony Hsieh' },
  { text: 'Culture eats strategy for breakfast.', author: 'Peter Drucker' },
  { text: 'Only the paranoid survive.', author: 'Andy Grove' },
  { text: 'Growth and comfort do not coexist.', author: 'Ginni Rometty' },
]

export function Loader() {
  const [visible, setVisible] = useState(true)
  // Pick one quote for this page load and keep it stable for the loader's life.
  const [quote] = useState(() => LOADER_QUOTES[Math.floor(Math.random() * LOADER_QUOTES.length)])
  const rootRef = useRef<HTMLDivElement>(null)
  const numRef = useRef<HTMLSpanElement>(null)
  const lineRef = useRef<HTMLSpanElement>(null)
  const statusRef = useRef<HTMLDivElement>(null)
  const seamRef = useRef<HTMLDivElement>(null)
  const slatRefs = useRef<Array<HTMLDivElement | null>>([])

  // Hold the page still while the curtain is down, so nobody scrolls the hero
  // out from under the intro.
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
    // Handwritten quote entrance: the block rises in and the text "writes" itself
    // on left-to-right, the attribution signing off a beat later — so the wait
    // opens like a hand-penned note. This is a creative showcase, so it plays for
    // everyone regardless of the OS reduced-motion setting.
    gsap.from('.loader-quote-inner', { opacity: 0, y: 26, duration: 1.0, ease: 'power3.out', delay: 0.3 })
    gsap.fromTo('.loader-quote-text', { clipPath: 'inset(0 100% -18% 0)' }, { clipPath: 'inset(0 0% -18% 0)', duration: 1.6, ease: 'power2.inOut', delay: 0.45 })
    gsap.from('.loader-quote-author', { opacity: 0, y: 12, duration: 0.7, ease: 'power2.out', delay: 1.3 })

    // Snappy, reliable pacing: MIN ensures the quote and counter entrance read
    // with deliberate luxury (~1.4s), but never strands the user.
    // MAX is a strict failsafe (3.5s) so no network hang or background tab delay can trap the site.
    const MIN = 1400
    const PACE_DUR = 1200
    const MAX = 3500
    const start = performance.now()
    let cancelled = false
    let raf = 0

    // Hold the loader until primary hero assets are cached
    const SITE_TARGET = 0.85
    type LoadTask = { p: Promise<unknown>; w: number; hero: boolean }
    const tasks: LoadTask[] = [
      { p: import('../SonicRing'), w: 6, hero: true },
      // WarpField's chunk statically pulls the shared three/drei graph (~915kB),
      // so this promise represents the bulk of the 3D download.
      { p: import('../WarpField'), w: 1160, hero: true },
      { p: import('../SonicExitRing'), w: 4, hero: true },
      { p: decodeImage(cloudsUrl), w: 1400, hero: true },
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
      const settle = () => { doneW += t.w; if (t.hero) heroPending -= 1 }
      Promise.resolve(t.p).then(settle, settle)
    })

    const reveal = () => {
      if (cancelled) return
      const finish = () => { if (!cancelled) setVisible(false) }
      const slats = slatRefs.current.filter(Boolean) as HTMLDivElement[]

      // Four-phase master timeline. Everything is placed on labels so the phases
      // read top-to-bottom and stay easy to retune.
      const tl = gsap.timeline({ defaults: { ease: 'power3.inOut' }, onComplete: finish })

      // Phase 1 — LOCK-IN: the count settles at 100 with a subtle swell, LOADING
      // flips to READY on a widening letter-spacing, and the acid seam ignites
      // across the base as a full-width hairline.
      tl.addLabel('lock', 0)
        .call(() => { if (statusRef.current) statusRef.current.textContent = 'READY' }, undefined, 'lock')
        .fromTo('.loader-counter', { scale: 1 }, { scale: 1.035, duration: 0.5, ease: 'power2.out' }, 'lock')
        .fromTo('.loader-status', { letterSpacing: '0.24em', opacity: 0.55 }, { letterSpacing: '0.52em', opacity: 1, duration: 0.5 }, 'lock')
        .fromTo(seamRef.current, { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 1, duration: 0.55, ease: 'power2.out' }, 'lock+=0.05')

      // Phase 2 — CHARGE: the HUD, counter and progress line lift out and fade,
      // the acid line completes and the seam thickens/brightens — priming the
      // parting.
      tl.addLabel('charge', 'lock+=0.55')
        .to(['.loader-counter', '.loader-hud'], { yPercent: -18, opacity: 0, duration: 0.55, ease: 'power2.in' }, 'charge')
        .to('.loader-quote-inner', { yPercent: -24, opacity: 0, duration: 0.6, ease: 'power2.in' }, 'charge')
        .to('.loader-line span', { scaleX: 1, duration: 0.4, ease: 'power2.out' }, 'charge')
        .to('.loader-line', { opacity: 0, duration: 0.3, ease: 'power1.in' }, 'charge+=0.35')
        .to(seamRef.current, { scaleY: 2.4, filter: 'brightness(1.9)', duration: 0.45, ease: 'power2.out' }, 'charge')
        .to('.loader-sky-fade', { opacity: 0, duration: 0.7, ease: 'power2.in' }, 'charge+=0.15')

      // Phase 3 — CURTAIN: the clouds sky is wrenched apart like blast doors —
      // bands parting from the CENTRE outward, alternate slabs driving off
      // opposite sides while the whole sky pushes toward the lens and a hot acid
      // burst blooms from the middle. triggerReveal() fires here so the hero text
      // intro (see useRevealed) plays in lock-step. The hero is already mounted +
      // GPU-warm underneath, so this is a pure, hitch-free visual hand-off.
      tl.addLabel('curtain', 'charge+=0.5')
        .call(() => triggerReveal(), undefined, 'curtain')
        // The seam-light scans down the parting line.
        .to(seamRef.current, { top: '100%', duration: 1.0, ease: 'power2.inOut' }, 'curtain')
        // A hot acid burst blooms from the hero's centre the instant the curtain
        // breaks, then decays — the parting is a release of energy, not a fade.
        .fromTo('.loader-flash', { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.22, ease: 'power2.out' }, 'curtain')
        .to('.loader-flash', { opacity: 0, duration: 0.85, ease: 'power2.in' }, 'curtain+=0.22')
        // Each slat's trailing edge ignites, so a bright split races OUTWARD from
        // the centre as the bands break apart.
        .to('.loader-slat-edge', { opacity: 1, duration: 0.25, ease: 'power2.out', stagger: { each: 0.07, from: 'center' } }, 'curtain')
        // The whole sky pushes toward the viewer as it splits — depth, not a
        // flat wipe.
        .fromTo('.loader-curtain', { scale: 1 }, { scale: 1.06, duration: 1.1, ease: 'power2.in' }, 'curtain')
        // Blast doors: bands part from the centre outward, alternate slabs off
        // opposite sides. Fully opaque, so it reads as a solid curtain torn
        // apart rather than a dissolve.
        .to(slats, {
          xPercent: (i: number) => (i % 2 === 0 ? 122 : -122),
          scale: 1.08,
          duration: 1.05,
          ease: 'power4.inOut',
          stagger: { each: 0.07, from: 'center' },
        }, 'curtain')
        .to(seamRef.current, { opacity: 0, duration: 0.35, ease: 'power1.in' }, 'curtain+=0.8')

      // Phase 4 — SETTLE: fade whatever shell remains and unmount.
      tl.to(rootRef.current, { autoAlpha: 0, duration: 0.4, ease: 'power1.in' }, '>-0.15')
    }

    let shown = 0 // eased 0..1 displayed value; never runs backward
    const tick = (now: number) => {
      if (cancelled) return
      const elapsed = now - start
      const siteProgress = totalW > 0 ? doneW / totalW : 1
      // Rescale so the counter reads 100% once SITE_TARGET is reached
      const dataTarget = Math.min(1, siteProgress / SITE_TARGET)
      const paceCeil = Math.min(1, elapsed / PACE_DUR)
      const target = Math.min(dataTarget, paceCeil)
      shown += (target - shown) * 0.1
      // Ready once hero has settled and MIN elapsed, or at 2.4s, or strict failsafe MAX
      const ready = (heroPending <= 0 && siteProgress >= SITE_TARGET && elapsed >= MIN) || elapsed >= 2400 || elapsed >= MAX
      if (ready) shown += (1 - shown) * 0.22 // smoothly complete to 100%
      else shown = Math.min(shown, 0.99)
      if (shown > 0.99) shown = 1
      const pct = Math.round(shown * 100)
      if (numRef.current) numRef.current.textContent = String(pct).padStart(2, '0')
      if (lineRef.current) lineRef.current.style.transform = `scaleX(${shown})`
      if (shown >= 1) { reveal(); return }
      raf = requestAnimationFrame(tick)
    }

    if (numRef.current) numRef.current.textContent = '00'
    if (lineRef.current) lineRef.current.style.transform = 'scaleX(0)'
    raf = requestAnimationFrame(tick)

    return () => { cancelled = true; cancelAnimationFrame(raf) }
  }, [])

  if (!visible) return null

  return (
    <div ref={rootRef} className="loader">
      <div className="loader-curtain" aria-hidden="true">
        {Array.from({ length: LOADER_SLATS }).map((_, i) => (
          <div
            key={i}
            ref={(el) => { slatRefs.current[i] = el }}
            className="loader-slat"
            style={{ top: `${(i * 100) / LOADER_SLATS}%`, height: `calc(${100 / LOADER_SLATS}% + 1px)` }}
          >
            <img
              className="loader-slat-img"
              src={cloudsUrl}
              alt=""
              draggable={false}
              style={{ height: '100vh', top: `${-(i * 100) / LOADER_SLATS}vh` }}
            />
            <i className="loader-slat-edge" style={i % 2 === 0 ? { left: 0 } : { right: 0 }} />
          </div>
        ))}
      </div>
      <div className="loader-sky-fade" aria-hidden="true" />
      <div className="loader-seam" ref={seamRef} aria-hidden="true" />
      <div className="loader-flash" aria-hidden="true" />
      <figure className="loader-quote">
        <div className="loader-quote-inner">
          <p className="loader-quote-text">{quote.text}</p>
          <figcaption className="loader-quote-author">&mdash; {quote.author}</figcaption>
        </div>
      </figure>
      <div className="loader-hud">
        <div className="loader-mark"><Asterisk size={16} /> RK / 26</div>
        <div className="loader-status" ref={statusRef}>LOADING</div>
      </div>
      <div className="loader-counter"><span ref={numRef}>00</span><i>%</i></div>
      <div className="loader-line"><span ref={lineRef} /></div>
    </div>
  )
}
