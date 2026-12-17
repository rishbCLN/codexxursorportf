import { useSyncExternalStore } from 'react'
import type Lenis from 'lenis'

// "Revealed" flips once, the moment the preloader curtain starts to lift.
// Every intro animation keys off it so the page choreographs with the hand-off
// instead of playing behind the curtain.
let revealed = false
const listeners = new Set<() => void>()

export function markRevealed() {
  if (revealed) return
  revealed = true
  listeners.forEach((listener) => listener())
}

export function subscribeRevealed(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const isRevealed = () => revealed

export function useRevealed() {
  return useSyncExternalStore(subscribeRevealed, isRevealed, () => false)
}

// The single Lenis instance (null when smooth scrolling is off).
let lenis: Lenis | null = null
export const setLenis = (instance: Lenis | null) => {
  lenis = instance
}
export const getLenis = () => lenis

/** Locks page scroll (menu / drawer open). Works with or without Lenis. */
let locks = 0
export function lockScroll() {
  locks += 1
  if (locks === 1) {
    lenis?.stop()
    document.documentElement.classList.add('is-locked')
  }
}
export function unlockScroll() {
  locks = Math.max(0, locks - 1)
  if (locks === 0) {
    document.documentElement.classList.remove('is-locked')
    if (revealed) lenis?.start()
  }
}

export function scrollToTarget(target: string | number | HTMLElement) {
  const el = typeof target === 'string' ? (target === '#top' ? 0 : document.querySelector<HTMLElement>(target)) : target
  if (el === null) return
  if (lenis) {
    lenis.scrollTo(el, { duration: 1.5, force: true })
    return
  }
  const top = typeof el === 'number' ? el : el.getBoundingClientRect().top + window.scrollY
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' })
}
