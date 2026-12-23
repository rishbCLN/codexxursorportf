import { cancelFrame, frame, motion, MotionConfig, useScroll } from 'framer-motion'
import Lenis from 'lenis'
import { useEffect } from 'react'
import { Header } from './components/Header'
import { DebugHud } from './components/DebugHud'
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
      lenis = new Lenis({ lerp: 0.08, wheelMultiplier: 1, touchMultiplier: 1.6, smoothWheel: true })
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
