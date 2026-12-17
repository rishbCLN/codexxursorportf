import { motion, useScroll, useTransform } from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import { Braces } from 'lucide-react'
import { useRef } from 'react'
import { SectionTag } from '../components/SectionTag'
import { about, manifesto } from '../content'
import { usePrefersReducedMotion } from '../lib/hooks'
import { ease } from '../lib/motion'

type Word = { text: string; accent?: 'serif' | 'gold' }

// 01 / About. The manifesto is read, not watched: each word lights up as the
// paragraph moves through the reading zone, so scroll speed becomes reading
// speed. The facts below land as a quiet stagger once it has been read.
export function Manifesto() {
  return (
    <section className="statement" id="about">
      <SectionTag index="01">Manifesto</SectionTag>
      <ManifestoCopy />
      <div className="statement-foot">
        <motion.p
          className="statement-lede"
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '0px 0px -10% 0px' }}
          transition={{ duration: 1, ease: ease.out }}
        >
          {about.lede}
        </motion.p>
        <dl className="statement-facts">
          {about.facts.map((fact, i) => (
            <motion.div
              key={fact.label}
              className="statement-fact"
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '0px 0px -10% 0px' }}
              transition={{ duration: 0.9, ease: ease.out, delay: 0.1 + i * 0.08 }}
            >
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </motion.div>
          ))}
        </dl>
        <motion.span
          className="statement-glyph"
          aria-hidden="true"
          initial={{ opacity: 0, rotate: -90, scale: 0.6 }}
          whileInView={{ opacity: 1, rotate: 0, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1.2, ease: ease.out, delay: 0.3 }}
        >
          <Braces size={40} strokeWidth={1} />
        </motion.span>
      </div>
    </section>
  )
}

function ManifestoCopy() {
  const ref = useRef<HTMLParagraphElement>(null)
  const reduced = usePrefersReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.85', 'end 0.45'] })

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
