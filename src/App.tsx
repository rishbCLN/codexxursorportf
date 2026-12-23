import { cancelFrame, frame, motion, MotionConfig, useScroll } from 'framer-motion'
import Lenis from 'lenis'
import { useEffect } from 'react'
import { Header } from './components/Header'
import { DebugHud } from './components/DebugHud'
import { FEEL, heroBeats, scrollDevice } from './scrollPlan'
import { Loader } from './components/Loader'
import SceneBoundary from './SceneBoundary'
import { scrollToTarget, setLenis } from './lib/scroll'
import { isRevealed, triggerReveal } from './reveal'
import { Bridge } from './sections/Bridge'
import { Contact } from './sections/Contact'
import { Emergence } from './sections/Emergence'
import { Gather } from './sections/Gather'
import { Hero } from './sections/Hero'
import { Leaves } from './sections/Leaves'
import { Manifesto } from './sections/Manifesto'
import { Research } from './sections/Research'
import { Toolkit } from './sections/Toolkit'
import { Work } from './sections/Work'
import { useSmoothed } from './useSmoothed'
import { RESPECT_REDUCED_MOTION, prefersReducedMotion } from './lib/motionPolicy'

// Rendered only if the loader crashes: reveal the hero. (The loader's own
// cleanup releases the scroll lock as it unmounts.)
function LoaderBailout() {
  useEffect(() => {
    triggerReveal()
  }, [])
  return null
}

// Which part of the site the screen is in, for the per-part feel.
// Section boxes are measured at most twice a second, not on every frame.
const boxCache = { at: -1e9, vh: 0, boxes: new Map<string, { top: number; end: number } | null>() }
function feelAt(y: number): keyof typeof FEEL {
  const vh = window.innerHeight
  const now = performance.now()
  if (now - boxCache.at > 500 || boxCache.vh !== vh) {
    boxCache.at = now
    boxCache.vh = vh
    boxCache.boxes.clear()
  }
  const box = (sel: string) => {
    if (boxCache.boxes.has(sel)) return boxCache.boxes.get(sel) ?? null
    const el = document.querySelector<HTMLElement>(sel)
    const b = el ? (() => { const top = el.getBoundingClientRect().top + window.scrollY; return { top, end: top + Math.max(1, el.offsetHeight - vh) } })() : null
    boxCache.boxes.set(sel, b)
    return b
  }
  const hero = box('#hero')
  if (hero && y < hero.end) {
    const beats = heroBeats(scrollDevice())
    const total = beats.reduce((a, b) => a + b, 0)
    const f = (y - hero.top) / Math.max(1, hero.end - hero.top)
    const intro = (beats[0] + beats[1] + beats[2] + beats[3]) / total
    const warpEnd = (total - beats[7]) / total
    return f < intro ? 'heroIntro' : f < warpEnd ? 'warp' : 'emerge'
  }
  const order: [string, keyof typeof FEEL][] = [
    ['#contact', 'contact'],
    ['#toolkit', 'toolkit'],
    ['.gt', 'toolkit'],
    ['#research', 'notes'],
    ['.wn', 'leaves'],
    ['#work', 'work'],
    ['.br', 'page'],
    ['#about', 'page'],
    ['.emerge', 'emerge'],
  ]
  for (const [sel, name] of order) {
    const b = box(sel)
    if (b && y >= b.top - vh * 0.5) return name
  }
  return 'heroIntro'
}
let feelName = ''
function applyFeel(lenis: Lenis) {
  const name = feelAt(lenis.animatedScroll)
  if (name === feelName) return
  feelName = name
  lenis.options.lerp = FEEL[name].lerp
}

/*
  The glide after a swipe. Lenis follows the finger while it is down; when it
  lifts, the page coasts on like a native scroller (distance from the
  finger's speed, decaying with the part's time constant), but never further
  than the part's maxGlide. Speed is read from the touch events' own
  timestamps, so it is the same at 60Hz, 120Hz or on a busy frame.
*/
const engineRef: { current: Lenis | null } = { current: null }
const swipe = { samples: [] as { t: number; d: number }[], last: 0 }
function touchRelease(lenis: Lenis | null, data: { deltaY: number; event: WheelEvent | TouchEvent }) {
  const e = data.event
  if (!lenis || !e.type.startsWith('touch')) return true
  const t = e.timeStamp || performance.now()
  if (e.type === 'touchstart') {
    swipe.samples = []
    return true
  }
  if (e.type === 'touchmove') {
    swipe.samples.push({ t, d: data.deltaY })
    swipe.last = t
    while (swipe.samples.length && t - swipe.samples[0].t > 100) swipe.samples.shift()
    return true
  }
  // touchend: our glide replaces Lenis's own inertia
  const recent = swipe.samples.filter((s) => swipe.last - s.t <= 100)
  swipe.samples = []
  if (recent.length < 2 || t - swipe.last > 100) return false // the finger had stopped
  const span = Math.max(16, swipe.last - recent[0].t)
  const speed = recent.slice(1).reduce((a, s) => a + s.d, 0) / span // px per ms
  const f = FEEL[feelAt(lenis.animatedScroll)]
  const max = window.innerHeight * f.maxGlide
  const glide = Math.max(-max, Math.min(max, speed * f.glide * 0.9))
  if (Math.abs(glide) < 2) return false
  const k = 5
  lenis.scrollTo(lenis.targetScroll + glide, {
    duration: (f.glide * 5) / 1000,
    easing: (x: number) => (1 - Math.exp(-k * x)) / (1 - Math.exp(-k)),
    programmatic: false,
  })
  return false
}

function App() {
  const { scrollYProgress } = useScroll()
  // Monotonic smoothing (not a spring) so reversing a swipe never makes the
  // bar shudder back past its target.
  const progress = useSmoothed(scrollYProgress, 110)

  // Own scroll restoration: always start the intro from the top, then land on
  // a #hash once the loader has opened.
  useEffect(() => {
    if (!('scrollRestoration' in window.history)) return
    const previous = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    window.scrollTo(0, 0)
    return () => {
      window.history.scrollRestoration = previous
    }
  }, [])

  // Inertial scrolling. Everything scroll-driven rides on top of Lenis. It is
  // skipped for visitors who prefer reduced motion, when the site honours that.
  useEffect(() => {
    const onAnchorClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey) return
      const anchor = (event.target as Element | null)?.closest('a[href^="#"]')
      const hash = anchor?.getAttribute('href')
      if (!hash || hash === '#') return
      if (scrollToTarget(hash)) event.preventDefault()
    }
    document.addEventListener('click', onAnchorClick)

    let lenis: Lenis | null = null
    // Lenis runs inside framer-motion's own frame loop, so the scroll position
    // and every scroll-driven animation update in the same frame instead of
    // drifting a frame apart (which reads as judder on a trackpad).
    const step = ({ timestamp }: { timestamp: number }) => lenis?.raf(timestamp)
    if (!prefersReducedMotion()) {
      // lerp .08: each wheel notch or trackpad flick glides out over about two
      // thirds of a second, so steps blend into one continuous motion. The
      // distance per notch is unchanged, so section pacing stays the same.
      // One engine for every input. Wheel and trackpad are smoothed by Lenis;
      // on touch screens Lenis also takes the swipe (syncTouch), so the page
      // follows the finger and, when it lifts, glides on with Lenis's own
      // inertia, the same on every phone and tablet, instead of each
      // browser's momentum. How long each part of the site takes is the
      // scroll plan's job (scrollPlan.ts); how it feels is set per part below.
      const touch = scrollDevice() === 'touch'
      lenis = new Lenis({
        lerp: FEEL.heroIntro.lerp,
        smoothWheel: true,
        wheelMultiplier: 1,
        syncTouch: touch,
        touchMultiplier: 1,
        virtualScroll: touch ? (data) => touchRelease(engineRef.current, data) : undefined,
        // The site already decides about reduced motion (motionPolicy.ts).
        respectReducedMotion: false,
      })
      const engine = lenis
      engineRef.current = engine
      engine.on('scroll', () => applyFeel(engine))
      setLenis(lenis)
      frame.update(step, true)
    }

    return () => {
      document.removeEventListener('click', onAnchorClick)
      cancelFrame(step)
      setLenis(null)
      lenis?.destroy()
    }
  }, [])

  // Failsafe: the page must reveal even if the loader is interrupted (later
  // than the loader's own hard stop, so it never fires behind the loader), and a
  // shared #link lands on its section once it has.
  useEffect(() => {
    const timer = window.setTimeout(triggerReveal, 16000)
    const hash = window.location.hash
    const land = () => {
      if (hash && hash !== '#top') window.setTimeout(() => scrollToTarget(hash), 900)
    }
    if (isRevealed()) land()
    else window.addEventListener('rk:revealed', land, { once: true })
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('rk:revealed', land)
    }
  }, [])

  return (
    <MotionConfig reducedMotion={RESPECT_REDUCED_MOTION ? 'user' : 'never'}>
      <a className="skip-link" href="#about">
        Skip the intro
      </a>
      {/* If the loader itself ever throws, drop it and show the site. */}
      <SceneBoundary label="Loader" fallback={<LoaderBailout />}>
        <Loader />
      </SceneBoundary>
      <div className="grain" aria-hidden="true" />
      <motion.div className="progress" style={{ scaleX: progress }} aria-hidden="true" />
      <Header />
      {typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug') && <DebugHud />}
      <main id="top">
        <Hero />
        {/* Contained on its own: if anything in it fails, the rest of the page
            carries on without it. */}
        <SceneBoundary label="Emergence section">
          <Emergence />
        </SceneBoundary>
        <Manifesto />
        {/* About to Work: the blueprint of the column, printed into marble. */}
        <SceneBoundary label="Bridge">
          <Bridge />
        </SceneBoundary>
        <Work />
        {/* Work to Notes: the summit's laurel blows away and turns into paper. */}
        <SceneBoundary label="Leaves">
          <Leaves />
        </SceneBoundary>
        <Research />
        {/* Notes to Toolkit: the spilled ink gathers into the glass, and the tools are thrown into orbit. */}
        <SceneBoundary label="Gather">
          <Gather />
        </SceneBoundary>
        <Toolkit />
        <Contact />
      </main>
    </MotionConfig>
  )
}

export default App
