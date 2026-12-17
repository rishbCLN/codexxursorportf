import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import { useRef } from 'react'
import { SectionLabel } from '../components/SectionLabel'
import { about } from '../content'
import { ease } from '../lib/motion'

type Word = { text: string; accent?: 'serif' | 'gold' }

export function About() {
  return (
    <section id="about" className="about panel panel-light">
      <div className="container">
        <SectionLabel index="01">About</SectionLabel>
        <Manifesto />

        <div className="about-grid">
          <div className="about-bio">
            {about.bio.map((paragraph, i) => (
              <motion.p
                key={i}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '0px 0px -10% 0px' }}
                transition={{ duration: 1, ease: ease.out, delay: i * 0.1 }}
              >
                {paragraph}
              </motion.p>
            ))}
          </div>

          <dl className="about-facts">
            {about.facts.map((fact, i) => (
              <motion.div
                key={fact.label}
                className="about-fact"
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '0px 0px -10% 0px' }}
                transition={{ duration: 1, ease: ease.out, delay: 0.1 + i * 0.07 }}
              >
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </motion.div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
}

// The manifesto is read, not watched: each word brightens as the paragraph
// moves through the reading zone, so scroll speed becomes reading speed.
function Manifesto() {
  const ref = useRef<HTMLParagraphElement>(null)
  const reduced = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.88', 'end 0.5'] })

  const words: Word[] = about.manifesto.flatMap((run) =>
    run.text.split(' ').map((text) => ({ text, accent: 'accent' in run ? run.accent : undefined })),
  )
  const label = about.manifesto.map((run) => run.text).join(' ')

  return (
    <p ref={ref} className="manifesto">
      <span className="sr-only">{label}</span>
      {words.map((word, i) => (
        <ManifestoWord key={i} word={word} index={i} total={words.length} progress={scrollYProgress} still={!!reduced} />
      ))}
    </p>
  )
}

function ManifestoWord({ word, index, total, progress, still }: { word: Word; index: number; total: number; progress: MotionValue<number>; still: boolean }) {
  const start = index / total
  const opacity = useTransform(progress, [start, Math.min(1, start + 2.5 / total)], [0.13, 1])
  return (
    <motion.span aria-hidden="true" className={`manifesto-word${word.accent ? ` is-${word.accent}` : ''}`} style={{ opacity: still ? 1 : opacity }}>
      {word.text}{' '}
    </motion.span>
  )
}
