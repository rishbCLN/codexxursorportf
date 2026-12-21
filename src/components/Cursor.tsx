import { motion, useAnimationFrame, useMotionValue, useSpring } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'

type CursorState = { visible: boolean; locked: boolean; label: string; down: boolean; text: boolean }

const INTERACTIVE = '[data-cursor], a, button, [role="button"], summary, label'
const TEXT_FIELDS = 'input, textarea, [contenteditable="true"]'
const IDLE = 28 // the viewfinder's size round the pointer
const WIDE = 50 // round the pointer over something too big to frame
const PAD = 8 // breathing room round a framed element
const MAX_FRAME = { w: 520, h: 240 } // bigger than this isn't framed

// The cursor is a viewfinder. A small dot sits exactly on the pointer, always,
// so it's never unclear where you're pointing. Four corner marks float round
// it on a spring; over anything you can click they leave the pointer and lock
// onto that thing, framing it, and a label names what a click does when the
// element says (data-cursor="Label"). Only engages once a real mouse moves,
// so touch screens never see it; text fields keep the normal text cursor.
export function Cursor() {
  const x = useMotionValue(-100)
  const y = useMotionValue(-100)
  // the frame's box: top-left corner and size
  const fx = useSpring(-100, { stiffness: 420, damping: 36, mass: 0.6 })
  const fy = useSpring(-100, { stiffness: 420, damping: 36, mass: 0.6 })
  const fw = useSpring(IDLE, { stiffness: 380, damping: 34, mass: 0.6 })
  const fh = useSpring(IDLE, { stiffness: 380, damping: 34, mass: 0.6 })
  const [state, setState] = useState<CursorState>({ visible: false, locked: false, label: '', down: false, text: false })
  const engaged = useRef(false)
  const target = useRef<Element | null>(null)
  const wide = useRef(false)

  useEffect(() => {
    const root = document.documentElement

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      x.set(event.clientX)
      y.set(event.clientY)
      if (!engaged.current) {
        engaged.current = true
        root.classList.add('has-custom-cursor')
        fx.jump(event.clientX - IDLE / 2)
        fy.jump(event.clientY - IDLE / 2)
      }
      setState((s) => (s.visible ? s : { ...s, visible: true }))
    }
    const onOver = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      const el = event.target as Element | null
      const hit = el?.closest?.(INTERACTIVE) ?? null
      const label = hit?.closest('[data-cursor]')?.getAttribute('data-cursor') ?? ''
      const text = !!el?.closest?.(TEXT_FIELDS)
      let lock = false
      wide.current = false
      if (hit) {
        const r = hit.getBoundingClientRect()
        lock = r.width > 0 && r.width <= MAX_FRAME.w && r.height <= MAX_FRAME.h
        wide.current = !lock
      }
      target.current = lock ? hit : null
      setState((s) => (s.locked === lock && s.label === label && s.text === text ? s : { ...s, locked: lock, label, text }))
    }
    const onDown = () => setState((s) => ({ ...s, down: true }))
    const onUp = () => setState((s) => ({ ...s, down: false }))
    const onLeave = () => setState((s) => ({ ...s, visible: false }))

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerover', onOver, { passive: true })
    window.addEventListener('pointerdown', onDown, { passive: true })
    window.addEventListener('pointerup', onUp, { passive: true })
    root.addEventListener('pointerleave', onLeave)
    window.addEventListener('blur', onLeave)
    return () => {
      root.classList.remove('has-custom-cursor')
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerover', onOver)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      root.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('blur', onLeave)
    }
  }, [x, y, fx, fy])

  // Each frame, aim the frame: round the locked element (which can move as
  // the page scrolls under it), or round the pointer.
  useAnimationFrame(() => {
    if (!engaged.current) return
    const el = target.current
    if (el && el.isConnected) {
      const r = el.getBoundingClientRect()
      fx.set(r.left - PAD)
      fy.set(r.top - PAD)
      fw.set(r.width + PAD * 2)
      fh.set(r.height + PAD * 2)
    } else {
      const s = wide.current ? WIDE : IDLE
      fx.set(x.get() - s / 2)
      fy.set(y.get() - s / 2)
      fw.set(s)
      fh.set(s)
    }
  })

  return (
    <div
      className="cursor"
      aria-hidden="true"
      data-visible={state.visible}
      data-locked={state.locked}
      data-label={state.label ? 'true' : 'false'}
      data-down={state.down}
      data-text={state.text}
    >
      <motion.div className="cursor-frame" style={{ x: fx, y: fy, width: fw, height: fh }}>
        <i className="cf cf-tl" />
        <i className="cf cf-tr" />
        <i className="cf cf-bl" />
        <i className="cf cf-br" />
      </motion.div>
      <motion.div className="cursor-tag" style={{ x: fx, y: fy }}>
        <span>{state.label}</span>
      </motion.div>
      <motion.div className="cursor-dot" style={{ x, y }} />
    </div>
  )
}
