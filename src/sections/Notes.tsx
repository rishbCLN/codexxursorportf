import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUpRight, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { notes, type Note } from '../content'
import { SectionLabel } from '../components/SectionLabel'
import { SplitWords } from '../components/SplitWords'
import { lockScroll, unlockScroll } from '../lib/store'
import { ease } from '../lib/motion'

export function Notes() {
  const [active, setActive] = useState<Note | null>(null)
  const lastTrigger = useRef<HTMLButtonElement | null>(null)

  const close = useCallback(() => {
    setActive(null)
    // Give focus back to the row that opened the drawer.
    window.setTimeout(() => lastTrigger.current?.focus({ preventScroll: true }), 0)
  }, [])

  return (
    <section id="notes" className="notes panel panel-light" aria-labelledby="notes-title">
      <div className="container">
        <header className="notes-head">
          <SectionLabel index="05">Notes</SectionLabel>
          <h2 id="notes-title" className="notes-title">
            <SplitWords parts={['Field', { text: 'notes', className: 'serif' }]} />
          </h2>
          <motion.p
            className="notes-lede"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ duration: 1, ease: ease.out, delay: 0.15 }}
          >
            Write-ups, build logs and open questions from the projects above.
          </motion.p>
        </header>

        <ul className="notes-list">
          {notes.map((note, i) => (
            <motion.li
              key={note.id}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.6 }}
              transition={{ duration: 0.9, ease: ease.out, delay: i * 0.05 }}
            >
              <button
                type="button"
                className="note-row"
                data-cursor="Read"
                aria-haspopup="dialog"
                onClick={(event) => {
                  lastTrigger.current = event.currentTarget
                  setActive(note)
                }}
              >
                <span className="note-id">{note.id}</span>
                <span className="note-main">
                  <span className="note-title">{note.title}</span>
                  <span className="note-subtitle">{note.subtitle}</span>
                </span>
                <span className="note-field">{note.field}</span>
                <span className="note-year">{note.year}</span>
                <span className="note-arrow" aria-hidden="true">
                  <ArrowUpRight />
                </span>
              </button>
            </motion.li>
          ))}
        </ul>
      </div>

      <AnimatePresence>{active && <NoteDrawer key={active.id} note={active} onClose={close} />}</AnimatePresence>
    </section>
  )
}

function NoteDrawer({ note, onClose }: { note: Note; onClose: () => void }) {
  const panelRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    lockScroll()
    closeRef.current?.focus({ preventScroll: true })
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
        return
      }
      // Keep keyboard focus inside the drawer while it is open.
      if (event.key === 'Tab' && panelRef.current) {
        const focusable = panelRef.current.querySelectorAll<HTMLElement>('button, a[href], [tabindex]:not([tabindex="-1"])')
        if (focusable.length === 0) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      unlockScroll()
    }
  }, [onClose])

  const titleId = `note-${note.id}-title`
  const item = (delay: number) => ({
    initial: { opacity: 0, y: 24 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.8, ease: ease.out, delay } },
    exit: { opacity: 0, transition: { duration: 0.2 } },
  })

  return (
    <div className="drawer-root">
      <motion.div
        className="drawer-backdrop"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.5, ease: ease.out }}
      />
      <motion.div
        ref={panelRef}
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        initial={{ x: '100%' }}
        animate={{ x: '0%' }}
        exit={{ x: '100%' }}
        transition={{ duration: 0.9, ease: ease.inOut }}
      >
        <div className="drawer-bar">
          <span className="drawer-id">
            {note.id} · {note.status}
          </span>
          <button ref={closeRef} type="button" className="drawer-close" onClick={onClose} data-cursor="Close">
            <span>Close</span>
            <X aria-hidden="true" />
          </button>
        </div>
        <div className="drawer-body" data-lenis-prevent>
          <motion.p className="drawer-field" {...item(0.25)}>
            {note.field} · {note.year}
          </motion.p>
          <motion.h3 id={titleId} className="drawer-title" {...item(0.3)}>
            {note.title}
          </motion.h3>
          <motion.p className="drawer-subtitle" {...item(0.36)}>
            {note.subtitle}
          </motion.p>
          <motion.blockquote className="drawer-quote" {...item(0.44)}>
            {note.quote}
          </motion.blockquote>
          <motion.p className="drawer-text" {...item(0.5)}>
            {note.abstract}
          </motion.p>
          <motion.p className="drawer-text" {...item(0.56)}>
            {note.body}
          </motion.p>
          <motion.ul className="drawer-keywords" aria-label="Keywords" {...item(0.62)}>
            {note.keywords.map((keyword) => (
              <li key={keyword}>{keyword}</li>
            ))}
          </motion.ul>
        </div>
      </motion.div>
    </div>
  )
}
