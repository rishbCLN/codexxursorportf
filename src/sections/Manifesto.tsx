import { motion, useScroll, useTransform } from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import { useRef } from 'react'
import { SectionTag } from '../components/SectionTag'
import { about, manifesto, sections } from '../content'
import { usePrefersReducedMotion, useReveal } from '../lib/hooks'
import { ease } from '../lib/motion'
import { useSmoothed } from '../useSmoothed'

type Word = { text: string; accent?: 'serif' | 'gold' }

// About. The manifesto is read, not watched: each word lights up as the
// paragraph moves through the reading zone, so scroll speed becomes reading
// speed. The facts below land as a quiet stagger once it has been read.
export function Manifesto() {
  const foot = useReveal<HTMLDivElement>()
  return (
    <section className="statement" id="about">
      <SectionTag>{sections.about}</SectionTag>
      <ManifestoCopy />
      <motion.div ref={foot.ref} key={foot.key} className="statement-foot" {...foot.props}>
        <motion.p
          className="statement-lede"
          variants={{ hidden: { opacity: 0, y: 28 }, visible: { opacity: 1, y: 0 } }}
          transition={{ duration: 1, ease: ease.out }}
        >
          {about.lede}
        </motion.p>
        <dl className="statement-facts">
          {about.facts.map((fact, i) => (
            <motion.div
              key={fact.label}
              className="statement-fact"
              variants={{ hidden: { opacity: 0, y: 24 }, visible: { opacity: 1, y: 0 } }}
              transition={{ duration: 0.9, ease: ease.out, delay: 0.1 + i * 0.08 }}
            >
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </motion.div>
          ))}
        </dl>
      </motion.div>
    </section>
  )
}

function ManifestoCopy() {
  const ref = useRef<HTMLParagraphElement>(null)
  const reduced = usePrefersReducedMotion()
  const { scrollYProgress: raw } = useScroll({ target: ref, offset: ['start 0.92', 'end 0.3'] })
  // smoothed like every other scroll-driven section, so the words never step
  const scrollYProgress = useSmoothed(raw, 90)

  const words: Word[] = manifesto.flatMap((run) => run.text.split(' ').map((text) => ({ text, accent: run.accent })))
  const label = manifesto.map((run) => run.text).join(' ')

  return (
    <p ref={ref} className="statement-copy">
      <span className="sr-only">{label}</span>
      {words.map((word, i) => (
        <ManifestoWord key={i} word={word} index={i} total={words.length} progress={scrollYProgress} still={reduced} />
      ))}
    </p>
  )
}

function ManifestoWord({ word, index, total, progress, still }: { word: Word; index: number; total: number; progress: MotionValue<number>; still: boolean }) {
  const start = index / total
  const end = Math.min(1, start + 2.2 / total)
  const opacity = useTransform(progress, [start, end], [0.12, 1])
  const y = useTransform(progress, [start, end], [10, 0])
  return (
    <motion.span
      aria-hidden="true"
      className={`statement-word${word.accent ? ` is-${word.accent}` : ''}`}
      style={still ? undefined : { opacity, y }}
    >
      {word.text}
    </motion.span>
  )
}
