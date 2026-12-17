import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { site } from '../content'
import { ease } from '../lib/motion'
import { lockScroll, scrollToTarget, unlockScroll, useRevealed } from '../lib/store'
import { LocalTime } from './LocalTime'
import { RollText } from './RollText'

const NAV = [
  { label: 'About', href: '#about' },
  { label: 'Work', href: '#work' },
  { label: 'Notes', href: '#notes' },
  { label: 'Contact', href: '#contact' },
]

export function Header() {
  const revealed = useRevealed()
  const [open, setOpen] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [entered, setEntered] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const { scrollY } = useScroll()

  // Get out of the way while reading down the page; come back the moment the
  // visitor scrolls up, which is when they usually want to navigate.
  useMotionValueEvent(scrollY, 'change', (current) => {
    const previous = scrollY.getPrevious() ?? 0
    const delta = current - previous
    if (Math.abs(delta) < 4) return
    setHidden(delta > 0 && current > 200)
  })

  useEffect(() => {
    if (!open) return
    lockScroll()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      unlockScroll()
    }
  }, [open])

  const close = () => {
    setOpen(false)
    buttonRef.current?.focus()
  }

  const shown = revealed && (!hidden || open)

  return (
    <>
      <motion.header
        className="header"
        initial={{ y: '-120%' }}
        animate={{ y: shown ? '0%' : '-120%' }}
        transition={{ duration: 0.8, ease: ease.out, delay: entered ? 0 : 0.75 }}
        onAnimationComplete={() => shown && setEntered(true)}
      >
        <a className="brand" href="#top" aria-label={`${site.name}, back to top`}>
          <RollText>{site.name}</RollText>
        </a>

        <nav className="nav" aria-label="Primary">
          {NAV.map((item) => (
            <a key={item.href} href={item.href}>
              <RollText>{item.label}</RollText>
            </a>
          ))}
        </nav>

        <div className="header-end">
          <span className="header-time">
            <i className="pulse-dot" aria-hidden="true" />
            <LocalTime />
          </span>
          <a className="header-cta" href="#contact">
            <RollText>Let’s talk</RollText>
          </a>
          <button
            ref={buttonRef}
            type="button"
            className="menu-toggle"
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen((v) => !v)}
          >
            <span className="menu-toggle-text">{open ? 'Close' : 'Menu'}</span>
            <span className={`menu-toggle-icon${open ? ' is-open' : ''}`} aria-hidden="true">
              <i />
              <i />
            </span>
          </button>
        </div>
      </motion.header>

      <AnimatePresence>{open && <MenuOverlay onClose={close} />}</AnimatePresence>
    </>
  )
}

function MenuOverlay({ onClose }: { onClose: () => void }) {
  const firstLink = useRef<HTMLAnchorElement>(null)
  useEffect(() => {
    firstLink.current?.focus({ preventScroll: true })
  }, [])

  const go = (event: MouseEvent<HTMLAnchorElement>, href: string) => {
    event.preventDefault()
    onClose()
    // Let the curtain start lifting before the page begins to travel.
    window.setTimeout(() => scrollToTarget(href), 120)
  }

  const socials = site.socials.filter((s) => s.href)

  return (
    <motion.div
      id="site-menu"
      className="menu"
      role="dialog"
      aria-modal="true"
      aria-label="Site menu"
      initial={{ clipPath: 'inset(0% 0% 100% 0%)' }}
      animate={{ clipPath: 'inset(0% 0% 0% 0%)' }}
      exit={{ clipPath: 'inset(0% 0% 100% 0%)', transition: { duration: 0.7, ease: ease.inOut, delay: 0.1 } }}
      transition={{ duration: 0.8, ease: ease.inOut }}
    >
      <nav className="menu-nav" aria-label="Menu">
        {NAV.map((item, i) => (
          <span className="menu-link-mask" key={item.href}>
            <motion.a
              ref={i === 0 ? firstLink : undefined}
              href={item.href}
              className="menu-link"
              onClick={(event) => go(event, item.href)}
              initial={{ y: '110%' }}
              animate={{ y: '0%', transition: { duration: 0.9, ease: ease.out, delay: 0.32 + i * 0.06 } }}
              exit={{ y: '-110%', transition: { duration: 0.45, ease: ease.inOut, delay: i * 0.03 } }}
            >
              <span className="menu-link-index">0{i + 1}</span>
              {item.label}
            </motion.a>
          </span>
        ))}
      </nav>
      <motion.div
        className="menu-foot"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0, transition: { duration: 0.7, ease: ease.out, delay: 0.6 } }}
        exit={{ opacity: 0, transition: { duration: 0.2 } }}
      >
        <a href={`mailto:${site.email}`}>{site.email}</a>
        <div className="menu-socials">
          {socials.map((s) => (
            <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer">
              {s.label}
            </a>
          ))}
        </div>
        <span>
          {site.location.city} · <LocalTime />
        </span>
      </motion.div>
    </motion.div>
  )
}
