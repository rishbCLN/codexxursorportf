import { motion, useAnimationFrame, useMotionValue, useSpring } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'

type CursorState = { visible: boolean; hot: boolean; label: string; down: boolean; text: boolean }
type Stamp = { id: number; x: number; y: number; r: number }

const INTERACTIVE = '[data-cursor], a, button, [role="button"], summary, label'
const TEXT_FIELDS = 'input, textarea, [contenteditable="true"]'
const TIP = { x: 2.4, y: 2.4 } // where the arrow's point is, in px of the drawn arrow

// The cursor is a paper arrow sign, cut out with scissors from the same
// cream stock as the rest of the collage and printed a touch off register,
// so a second ink peeks out at its edge, like a cheap riso print. Its point is
// the pointer, exactly, always: it hangs from that point and swings a little
// as you move, like a cut-out on a pin, so it feels made of paper without
// ever being vague about where you are pointing.
// Over anything you can click, the arrow is inked red and leans in, and when
// the element names its action (data-cursor="Label") a strip of label-maker
// tape slides out from under it with that word punched into it. A click
// leaves a small red ink stamp where you pressed, which fades.
// Only engages once a real mouse moves, so touch screens never see it; text
// fields keep the normal text cursor.
export function Cursor() {
  const x = useMotionValue(-100)
  const y = useMotionValue(-100)
  const swing = useSpring(0, { stiffness: 140, damping: 11, mass: 0.6 })
  const [state, setState] = useState<CursorState>({ visible: false, hot: false, label: '', down: false, text: false })
  const [stamps, setStamps] = useState<Stamp[]>([])
  const engaged = useRef(false)
  const last = useRef({ x: 0, t: 0, v: 0 })
  const stampId = useRef(0)

  useEffect(() => {
    const root = document.documentElement

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      x.set(event.clientX)
      y.set(event.clientY)
      const now = performance.now()
      const l = last.current
      const dt = Math.max(8, now - l.t)
      // horizontal speed, smoothed, in px per ms
      l.v = l.v * 0.7 + ((event.clientX - l.x) / dt) * 0.3
      l.x = event.clientX
      l.t = now
      if (!engaged.current) {
        engaged.current = true
        root.classList.add('has-custom-cursor')
      }
      setState((s) => (s.visible ? s : { ...s, visible: true }))
    }
    const onOver = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      const el = event.target as Element | null
      const hit = el?.closest?.(INTERACTIVE) ?? null
      const label = hit?.closest('[data-cursor]')?.getAttribute('data-cursor') ?? ''
      const text = !!el?.closest?.(TEXT_FIELDS)
      const hot = !!hit
      setState((s) => (s.hot === hot && s.label === label && s.text === text ? s : { ...s, hot, label, text }))
    }
    const onDown = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      setState((s) => ({ ...s, down: true }))
      const id = ++stampId.current
      // each stamp lands a little crooked, as a hand stamp does
      const r = ((id * 47) % 50) - 25
      setStamps((list) => [...list.slice(-4), { id, x: event.clientX, y: event.clientY, r }])
      window.setTimeout(() => setStamps((list) => list.filter((s) => s.id !== id)), 1100)
    }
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
  }, [x, y])

  // The swing: moving right tips the tail left behind it and the other way
  // round, then it settles, hanging from its point.
  useAnimationFrame(() => {
    if (!engaged.current) return
    const l = last.current
    if (performance.now() - l.t > 60) l.v *= 0.85 // let it come to rest
    swing.set(Math.max(-16, Math.min(16, -l.v * 9)))
  })

  return (
    <div
      className="cursor"
      aria-hidden="true"
      data-visible={state.visible}
      data-hot={state.hot}
      data-label={state.label ? 'true' : 'false'}
      data-down={state.down}
      data-text={state.text}
    >
      {stamps.map((s) => (
        <span key={s.id} className="cursor-stamp" style={{ left: s.x, top: s.y, rotate: `${s.r}deg` }}>
          <svg viewBox="0 0 40 40">
            <circle cx="20" cy="20" r="15.5" />
            <circle cx="20" cy="20" r="11" />
            <path d="M14.5 20.5 18.5 24.5 26 15.5" />
          </svg>
        </span>
      ))}
      <motion.div className="cursor-pin" style={{ x, y }}>
        <motion.div className="cursor-swing" style={{ rotate: swing }}>
          <span className="cursor-tape-label">
            <span>{state.label}</span>
          </span>
          <svg className="cursor-arrow" viewBox="0 0 40 40" style={{ left: -TIP.x, top: -TIP.y }}>
            {/* a paper arrow sign, cut with scissors (a broad head, a short shaft
                with a torn end, a crease down one side of the head), printed a
                touch off register, so a second ink shows at its edge */}
            <path className="cursor-offset" d="M2 2 L11.4 5.9 L20.4 7.7 L18.4 9.8 L16.5 11.6 L23.2 18.3 L29.9 25 L29.3 26.1 L28.5 27.1 L27.3 27.4 L26.4 29.2 L25 29.9 L18.1 23.1 L11.6 16.5 L9.6 18.6 L7.7 20.4 L5.8 11.2 Z" />
            <path className="cursor-paper" d="M2 2 L11.4 5.9 L20.4 7.7 L18.4 9.8 L16.5 11.6 L23.2 18.3 L29.9 25 L29.3 26.1 L28.5 27.1 L27.3 27.4 L26.4 29.2 L25 29.9 L18.1 23.1 L11.6 16.5 L9.6 18.6 L7.7 20.4 L5.8 11.2 Z" />
            <path className="cursor-fold" d="M2 2 L20.4 7.7 L14 14 Z" />
          </svg>
        </motion.div>
      </motion.div>
    </div>
  )
}
