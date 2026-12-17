import { motion, MotionConfig, useScroll } from 'framer-motion'
import Lenis from 'lenis'
import { useEffect } from 'react'
import { Cursor } from './components/Cursor'
import { Header } from './components/Header'
import { Loader } from './components/Loader'
import { Marquee } from './components/Marquee'
import { PointerGlow } from './components/PointerGlow'
import { ScrollHud } from './components/ScrollHud'
import { marqueeWords } from './content'
import { scrollToTarget, setLenis } from './lib/scroll'
import { isRevealed, triggerReveal } from './reveal'
import { Contact } from './sections/Contact'
import { Hero } from './sections/Hero'
import { Manifesto } from './sections/Manifesto'
import { Principles } from './sections/Principles'
import { Research } from './sections/Research'
import { Toolkit } from './sections/Toolkit'
import { Work } from './sections/Work'
import { useSmoothed } from './useSmoothed'

function App() {
  const { scrollYProgress } = useScroll()
  // Monotonic smoothing (not a spring) so reversing a swipe never makes the
  // bar shudder back past its target.
  const progress = useSmoothed(scrollYProgress, 110)

  // Own scroll restoration: always start the intro from the top, then land on
  // a #hash once the curtain has lifted.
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
  // skipped entirely for visitors who prefer reduced motion.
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
    let frame = 0
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 1, touchMultiplier: 1.6, smoothWheel: true })
      setLenis(lenis)
      const raf = (time: number) => {
        lenis?.raf(time)
        frame = requestAnimationFrame(raf)
      }
      frame = requestAnimationFrame(raf)
    }

    return () => {
      document.removeEventListener('click', onAnchorClick)
      cancelAnimationFrame(frame)
      setLenis(null)
      lenis?.destroy()
    }
  }, [])

  // Failsafe: the page must reveal even if the loader is interrupted, and a
  // shared #link lands on its section once it has.
  useEffect(() => {
    const timer = window.setTimeout(triggerReveal, 3800)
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
    <MotionConfig reducedMotion="user">
      <a className="skip-link" href="#about">
        Skip the intro
      </a>
      <Loader />
      <Cursor />
      <PointerGlow />
      <ScrollHud />
      <div className="grain" aria-hidden="true" />
      <motion.div className="progress" style={{ scaleX: progress }} aria-hidden="true" />
      <Header />
      <main id="top">
        <Hero />
        <Manifesto />
        <Marquee words={marqueeWords} />
        <Work />
        <Research />
        <Principles />
        <Toolkit />
        <Contact />
      </main>
    </MotionConfig>
  )
}

export default App
