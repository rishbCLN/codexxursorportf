import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { nav, site, socials } from '../content'
import { ease } from '../lib/motion'
import { lockScroll, scrollToTarget, unlockScroll } from '../lib/scroll'
import { useRevealed } from '../reveal'
import { LiveClock } from './LiveClock'
import { RollText } from './RollText'

// Fixed header that steps out of the way while reading down the page and
// slides back the moment the visitor scrolls up, which is when they usually
// want to navigate. It blends with "difference" so it reads on both the dark
// stages and the light cards without a background plate.
export function Header() {
  const revealed = useRevealed()
  const [open, setOpen] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const { scrollY } = useScroll()

  useMotionValueEvent(scrollY, 'change', (current) => {
    const previous = scrollY.getPrevious() ?? 0
    const delta = current - previous
    setScrolled(current > 40)
    if (Math.abs(delta) < 6) return
    setHidden(delta > 0 && current > 240)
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

  const close = (restoreFocus = true) => {
    setOpen(false)
    if (restoreFocus) buttonRef.current?.focus({ preventScroll: true })
  }

  const shown = revealed && (!hidden || open)

  return (
    <>
      <motion.header
        className={`site-header${scrolled ? ' is-scrolled' : ''}${open ? ' is-open' : ''}`}
        initial={{ y: '-130%' }}
        animate={{ y: shown ? '0%' : '-130%' }}
        transition={{ duration: 0.85, ease: ease.out, delay: revealed && !scrolled ? 0.55 : 0 }}
      >
        <a className="wordmark" href="#top" aria-label={`${site.name}, back to top`} data-cursor="Top">
          {/* A wax seal pressed with the initials. */}
          <span className="wordmark-mark" aria-hidden="true">
            <span className="seal-wax" />
            <span className="seal-ring" />
            <span className="seal-letters">
              R<span>K</span>
            </span>
          </span>
          <span className="wordmark-name">
            <RollText>{site.name}</RollText>
          </span>
        </a>

        {/* Embossed label tape, punched out on a label maker. */}
        <div className="availability">
          <i aria-hidden="true" />
          <span>{site.availability}</span>
        </div>

        <div className="header-end">
          <span className="header-time">
            <LiveClock flaps />
          </span>
          <button
            ref={buttonRef}
            type="button"
            className="menu-button"
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => (open ? close() : setOpen(true))}
          >
            <span className="menu-button-label">
              <RollText>{open ? 'Close' : 'Menu'}</RollText>
            </span>
            <b className={open ? 'is-open' : ''} aria-hidden="true">
              <i />
              <i />
            </b>
          </button>
        </div>
      </motion.header>

      <AnimatePresence>{open && <MenuOverlay onClose={close} />}</AnimatePresence>
    </>
  )
}

function MenuOverlay({ onClose }: { onClose: (restoreFocus?: boolean) => void }) {
  const panelRef = useRef<HTMLDivElement>(null)
  const firstLink = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    firstLink.current?.focus({ preventScroll: true })
    // Keep Tab inside the open menu.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !panelRef.current) return
      const items = panelRef.current.querySelectorAll<HTMLElement>('a[href], button')
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const go = (event: MouseEvent<HTMLAnchorElement>, href: string) => {
    event.preventDefault()
    event.stopPropagation()
    onClose(false)
    // Let the curtain start lifting before the page begins to travel.
    window.setTimeout(() => scrollToTarget(href), 160)
  }

  return (
    <motion.div
      ref={panelRef}
      id="site-menu"
      className="menu"
      role="dialog"
      aria-modal="true"
      aria-label="Site menu"
      initial={{ clipPath: 'inset(0% 0% 100% 0%)' }}
      animate={{ clipPath: 'inset(0% 0% 0% 0%)' }}
      exit={{ clipPath: 'inset(0% 0% 100% 0%)', transition: { duration: 0.75, ease: ease.inOut, delay: 0.12 } }}
      transition={{ duration: 0.85, ease: ease.inOut }}
    >
      <nav className="menu-nav" aria-label="Menu">
        {nav.map((item, i) => (
          <span className="menu-link-mask" key={item.href}>
            <motion.a
              ref={i === 0 ? firstLink : undefined}
              href={item.href}
              className="menu-link"
              onClick={(event) => go(event, item.href)}
              initial={{ y: '110%' }}
              animate={{ y: '0%', transition: { duration: 0.95, ease: ease.out, delay: 0.34 + i * 0.065 } }}
              exit={{ y: '-110%', transition: { duration: 0.5, ease: ease.inOut, delay: i * 0.03 } }}
            >
              <span className="menu-link-text">{item.label}</span>
            </motion.a>
          </span>
        ))}
      </nav>
      <motion.div
        className="menu-footer"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0, transition: { duration: 0.7, ease: ease.out, delay: 0.7 } }}
        exit={{ opacity: 0, transition: { duration: 0.2 } }}
      >
        <a href={`mailto:${site.email}`}>
          <RollText>{site.email}</RollText>
        </a>
        <div className="menu-socials">
          {socials
            .filter((s) => s.label !== 'Email')
            .map((s) => (
              <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer">
                <RollText>{s.label}</RollText>
              </a>
            ))}
        </div>
        <span>{site.location}</span>
      </motion.div>
    </motion.div>
  )
}
