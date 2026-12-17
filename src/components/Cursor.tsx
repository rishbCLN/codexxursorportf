import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion'
import { useEffect, useState } from 'react'
import { useFinePointer } from '../lib/hooks'

type CursorState = { visible: boolean; hover: boolean; label: string; down: boolean }

const INTERACTIVE = '[data-cursor], a, button, [role="button"], summary, label'

// Two-part cursor: a precise dot that sits exactly on the pointer, and a ring
// that trails it on a stiff spring. Over anything interactive the ring opens
// up; over elements with data-cursor="Label" it fills and shows that word.
export function Cursor() {
  const fine = useFinePointer()
  const reduced = useReducedMotion()
  const x = useMotionValue(-100)
  const y = useMotionValue(-100)
  const springX = useSpring(x, { stiffness: 420, damping: 36, mass: 0.6 })
  const springY = useSpring(y, { stiffness: 420, damping: 36, mass: 0.6 })
  const [state, setState] = useState<CursorState>({ visible: false, hover: false, label: '', down: false })

  useEffect(() => {
    if (!fine) return
    const root = document.documentElement
    root.classList.add('has-cursor')

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      x.set(event.clientX)
      y.set(event.clientY)
      setState((s) => (s.visible ? s : { ...s, visible: true }))
    }
    const onOver = (event: PointerEvent) => {
      const target = (event.target as Element | null)?.closest?.(INTERACTIVE)
      const label = target?.getAttribute('data-cursor') ?? ''
      setState((s) => (s.hover === !!target && s.label === label ? s : { ...s, hover: !!target, label }))
    }
    const onDown = () => setState((s) => ({ ...s, down: true }))
    const onUp = () => setState((s) => ({ ...s, down: false }))
    const onLeave = () => setState((s) => ({ ...s, visible: false }))

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerover', onOver, { passive: true })
    window.addEventListener('pointerdown', onDown, { passive: true })
    window.addEventListener('pointerup', onUp, { passive: true })
    document.addEventListener('pointerleave', onLeave)
    return () => {
      root.classList.remove('has-cursor')
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerover', onOver)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      document.removeEventListener('pointerleave', onLeave)
    }
  }, [fine, x, y])

  if (!fine) return null

  return (
    <div
      className="cursor"
      aria-hidden="true"
      data-visible={state.visible}
      data-hover={state.hover}
      data-label={state.label ? 'true' : 'false'}
      data-down={state.down}
    >
      <motion.div className="cursor-ring" style={{ x: reduced ? x : springX, y: reduced ? y : springY }}>
        <span className="cursor-ring-shape" />
        <span className="cursor-label">{state.label}</span>
      </motion.div>
      <motion.div className="cursor-dot" style={{ x, y }} />
    </div>
  )
}
