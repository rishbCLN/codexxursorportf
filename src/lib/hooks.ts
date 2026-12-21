import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { REDUCED_MOTION_QUERY } from './motionPolicy'

/** Live media-query match. Starts from the real value on the first render. */
export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() =>
    typeof window === 'undefined' ? false : window.matchMedia(query).matches,
  )
  useEffect(() => {
    const mql = window.matchMedia(query)
    const onChange = () => setMatches(mql.matches)
    onChange()
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [query])
  return matches
}

/** True on devices with a precise pointer that can hover (mouse, trackpad). */
export const useFinePointer = () => useMediaQuery('(hover: hover) and (pointer: fine)')

/** True when the visitor asked the OS for less motion and the site honours it (see motionPolicy). */
export const usePrefersReducedMotion = () => useMediaQuery(REDUCED_MOTION_QUERY)

export type Reveal<T extends Element> = {
  ref: RefObject<T | null>
  /** The element has been reached and should be in its finished state. */
  shown: boolean
  /** Show it without animating: it was reached from above, or motion is off. */
  instant: boolean
  /** React key: remounts the element straight into its finished state. */
  key: string
  /** Spread onto a variant-driven motion element (variants: hidden / visible). */
  props: { initial: false | 'hidden'; animate: 'visible' | 'hidden' }
}

/**
 * One-shot entrance reveal that behaves on the way back up.
 *
 * `whileInView={{ once: true }}` plays an entrance whenever an element first
 * intersects, from either edge. After a jump, the curtain cut or a fast
 * fling skips a section, scrolling back up then makes every heading in it
 * rise *into* the top edge, out of sync with the scroll. Here the first sight
 * decides: arriving from below (normal reading) plays the entrance, while
 * arriving from above, or already being above the fold, snaps straight to the
 * finished state.
 */
export function useReveal<T extends Element>(margin = '0px 0px -10% 0px'): Reveal<T> {
  const ref = useRef<T>(null)
  const reduced = usePrefersReducedMotion()
  const [mode, setMode] = useState<'hidden' | 'play' | 'instant'>('hidden')

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') {
      setMode('instant')
      return
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        const box = entry.boundingClientRect
        const top = entry.rootBounds?.top ?? 0
        if (box.bottom <= top) setMode('instant')
        else if (entry.isIntersecting) setMode(box.top < top ? 'instant' : 'play')
        else return
        io.disconnect()
      },
      { rootMargin: margin },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [margin])

  const instant = reduced || mode === 'instant'
  const shown = reduced || mode !== 'hidden'
  return {
    ref,
    shown,
    instant,
    key: instant ? 'snap' : 'live',
    props: { initial: instant ? false : 'hidden', animate: shown ? 'visible' : 'hidden' },
  }
}
