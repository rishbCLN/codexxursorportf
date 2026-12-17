import { motion } from 'framer-motion'
import { createElement } from 'react'
import type { ReactNode } from 'react'
import { useReveal } from '../lib/hooks'
import { ease } from '../lib/motion'

type Part = { text: string; className?: string }

type Props = {
  /** Plain text, or styled runs of text (e.g. an italic accent word). */
  parts: string | (string | Part)[]
  as?: 'span' | 'p' | 'h2' | 'h3' | 'div'
  className?: string
  delay?: number
  stagger?: number
  /** Play when true. Defaults to playing once the element scrolls into view. */
  play?: boolean
  children?: ReactNode
}

// Masked word reveal: every word rises out of its own clipping box. Words (not
// characters) keep it legible for screen readers and robust when lines re-wrap
// on resize, which character splitting is not.
export function SplitWords({ parts, as = 'span', className = '', delay = 0, stagger = 0.045, play }: Props) {
  const reveal = useReveal<HTMLElement>('0px 0px -12% 0px')
  const active = play ?? reveal.shown
  // Reached from above (scrolling back up past a skipped section): land set.
  const snap = play === undefined && reveal.instant
  const runs: Part[] = (typeof parts === 'string' ? [parts] : parts).map((run) => (typeof run === 'string' ? { text: run } : run))
  const label = runs.map((run) => run.text).join(' ')

  let index = 0
  const content = (
    <>
      <span className="sr-only">{label}</span>
      {runs.map((run, r) =>
        run.text.split(' ').filter(Boolean).map((word, w) => {
          const i = index++
          return (
            <span className={`split-mask ${run.className ?? ''}`} key={`${r}-${w}`} aria-hidden="true">
              <motion.span
                className="split-word"
                initial={snap ? false : { y: '110%' }}
                animate={active ? { y: '0%' } : { y: '110%' }}
                transition={snap ? { duration: 0 } : { duration: 1.05, ease: ease.out, delay: delay + i * stagger }}
              >
                {word}
              </motion.span>
            </span>
          )
        }),
      )}
    </>
  )
  return createElement(as, { ref: reveal.ref, className: `split ${className}` }, content)
}
