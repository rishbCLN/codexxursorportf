import { MotionConfig } from 'framer-motion'
import Lenis from 'lenis'
import { useEffect } from 'react'
import { Cursor } from './components/Cursor'
import { Header } from './components/Header'
import { Preloader } from './components/Preloader'
import { About } from './sections/About'
import { Approach } from './sections/Approach'
import { Contact } from './sections/Contact'
import { Hero } from './sections/Hero'
import { Notes } from './sections/Notes'
import { Toolkit } from './sections/Toolkit'
import { Work } from './sections/Work'
import { HERO_ASSETS } from './lib/assets'
import { isRevealed, scrollToTarget, setLenis, subscribeRevealed } from './lib/store'

export default function App() {
  // Always open at the top so the intro plays from the first frame.
  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
    if (!window.location.hash) window.scrollTo(0, 0)
  }, [])

  // Smooth scrolling, unless the visitor asked for reduced motion.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const lenis = new Lenis({ autoRaf: true, lerp: 0.1, wheelMultiplier: 0.9 })
    setLenis(lenis)
    if (!isRevealed()) lenis.stop()
    const unsubscribe = subscribeRevealed(() => {
      if (!document.documentElement.classList.contains('is-locked')) lenis.start()
    })
    return () => {
      unsubscribe()
      setLenis(null)
      lenis.destroy()
    }
  }, [])

  // A shared link like /#work lands on its section once the intro has played.
  useEffect(() => {
    const land = () => {
      const { hash } = window.location
      let target: Element | null = null
      try {
        target = hash.length > 1 ? document.querySelector(hash) : null
      } catch {
        return // not a valid selector, so not one of our sections
      }
      if (target) window.setTimeout(() => scrollToTarget(hash), 300)
    }
    if (isRevealed()) {
      land()
      return
    }
    return subscribeRevealed(land)
  }, [])

  // In-page links travel with the same easing as everything else.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return
      const link = (event.target as Element | null)?.closest?.('a[href^="#"]')
      const href = link?.getAttribute('href')
      if (!href || href === '#') return
      if (href !== '#top' && !document.querySelector(href)) return
      event.preventDefault()
      scrollToTarget(href)
      if (href !== '#top') history.replaceState(null, '', href)
      else history.replaceState(null, '', window.location.pathname)
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])

  return (
    <MotionConfig reducedMotion="user">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Preloader assets={HERO_ASSETS} />
      <Cursor />
      <Header />
      <div className="page" id="top">
        <main id="main" tabIndex={-1}>
          <Hero />
          <About />
          <Work />
          <Approach />
          <Toolkit />
          <Notes />
        </main>
      </div>
      <Contact />
      <div className="grain" aria-hidden="true" />
    </MotionConfig>
  )
}
