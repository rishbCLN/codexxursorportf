import type Lenis from 'lenis'

// The single Lenis instance (null when smooth scrolling is off), plus a
// reference-counted scroll lock used by the loader and the menu.
let lenis: Lenis | null = null
let locks = 0

export const setLenis = (instance: Lenis | null) => {
  lenis = instance
  if (lenis && locks > 0) lenis.stop()
}
export const getLenis = () => lenis

export function lockScroll() {
  locks += 1
  if (locks === 1) {
    lenis?.stop()
    document.documentElement.classList.add('is-locked')
  }
}

export function unlockScroll() {
  if (locks === 0) return
  locks -= 1
  if (locks === 0) {
    document.documentElement.classList.remove('is-locked')
    lenis?.start()
  }
}

export function scrollToTarget(hash: string) {
  let target: HTMLElement | number | null = 0
  if (hash !== '#top') {
    try {
      target = document.querySelector<HTMLElement>(hash)
    } catch {
      target = null
    }
  }
  if (target === null) return false
  if (lenis) {
    lenis.scrollTo(target, { duration: 1.4, force: true })
    return true
  }
  const top = typeof target === 'number' ? target : target.getBoundingClientRect().top + window.scrollY
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' })
  return true
}
