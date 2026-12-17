import { motion, useMotionValue, useSpring } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { usePrefersReducedMotion } from '../lib/hooks'

type CursorState = { visible: boolean; hover: boolean; label: string; down: boolean; text: boolean }

const INTERACTIVE = '[data-cursor], a, button, [role="button"], summary, label, .project-visual'
const TEXT_FIELDS = 'input, textarea, [contenteditable="true"]'

// Two-part cursor: a precise dot that sits exactly on the pointer and a ring
// that trails it on a stiff spring. Over anything interactive the ring opens;
// over elements with data-cursor="Label" it fills with the accent and shows
// that word. It only engages once a real mouse moves, so touch screens never
// see it, and touchscreen laptops still get it when a mouse is used.
export function Cursor() {
  const reduced = usePrefersReducedMotion()
  const x = useMotionValue(-100)
  const y = useMotionValue(-100)
  const ringX = useSpring(x, { stiffness: 380, damping: 34, mass: 0.55 })
  const ringY = useSpring(y, { stiffness: 380, damping: 34, mass: 0.55 })
  const [state, setState] = useState<CursorState>({ visible: false, hover: false, label: '', down: false, text: false })
  const engaged = useRef(false)

  useEffect(() => {
    const root = document.documentElement

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      x.set(event.clientX)
      y.set(event.clientY)
      if (!engaged.current) {
        engaged.current = true
        root.classList.add('has-custom-cursor')
      }
      setState((s) => (s.visible ? s : { ...s, visible: true }))
    }
    const onOver = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      const el = event.target as Element | null
      const target = el?.closest?.(INTERACTIVE)
      const label = target?.closest('[data-cursor]')?.getAttribute('data-cursor') ?? ''
      const text = !!el?.closest?.(TEXT_FIELDS)
      setState((s) =>
        s.hover === !!target && s.label === label && s.text === text ? s : { ...s, hover: !!target, label, text },
      )
    }
    const onDown = () => setState((s) => ({ ...s, down: true }))
    const onUp = () => setState((s) => ({ ...s, down: false }))
    const onLeave = () => setState((s) => ({ ...s, visible: false }))

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerover', onOver, { passive: true })
    window.addEventListener('pointerdown', onDown, { passive: true })
    window.addEventListener('pointerup', onUp, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    window.addEventListener('blur', onLeave)
    return () => {
      root.classList.remove('has-custom-cursor')
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerover', onOver)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('blur', onLeave)
    }
  }, [x, y])

  return (
    <div
      className="cursor"
      aria-hidden="true"
      data-visible={state.visible}
      data-hover={state.hover}
      data-label={state.label ? 'true' : 'false'}
      data-down={state.down}
      data-text={state.text}
    >
      <motion.div className="cursor-ring" style={{ x: reduced ? x : ringX, y: reduced ? y : ringY }}>
        <span className="cursor-ring-shape" />
        <span className="cursor-label">{state.label}</span>
      </motion.div>
      <motion.div className="cursor-dot" style={{ x, y }} />
    </div>
  )
}
