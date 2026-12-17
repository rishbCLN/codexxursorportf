import { motion } from 'framer-motion'
import { SectionTag } from '../components/SectionTag'
import { SplitWords } from '../components/SplitWords'
import { principles, sections } from '../content'
import { usePrefersReducedMotion, useReveal } from '../lib/hooks'
import { ease } from '../lib/motion'

// Approach. Four cards that rise and straighten as they arrive, each
// with a small orbiting diagram and a pointer-tracked sheen.
export function Principles() {
  const reduced = usePrefersReducedMotion()
  return (
    <section className="principles-section" id="principles">
      <div className="principles-horizon-rim" aria-hidden="true">
        <span className="horizon-line" />
        <span className="horizon-flare" />
      </div>
      <div className="principles-sticky">
        <SectionTag>{sections.principles}</SectionTag>
        <SplitWords as="h2" parts={['How I', { text: 'work.', className: 'is-serif' }]} />
      </div>
      <div className="principles-cards">
        {principles.map((principle, index) => (
          <PrincipleCard principle={principle} index={index} reduced={reduced} key={principle.id} />
        ))}
      </div>
    </section>
  )
}

type Principle = (typeof principles)[number]

function PrincipleCard({ principle, index, reduced }: { principle: Principle; index: number; reduced: boolean }) {
  const reveal = useReveal<HTMLElement>('0px 0px -8% 0px')
  const rest = { rotate: index % 2 === 0 ? -3 : 3, y: 90, opacity: 0 }
  return (
    <motion.article
      ref={reveal.ref}
      className={`principle-card accent-${principle.accent}`}
      initial={reduced ? false : rest}
      animate={reveal.shown ? { rotate: 0, y: 0, opacity: 1 } : rest}
      transition={reveal.instant ? { duration: 0 } : { duration: 1, ease: ease.out, delay: (index % 2) * 0.08 }}
      onPointerMove={(event) => {
        const rect = event.currentTarget.getBoundingClientRect()
        event.currentTarget.style.setProperty('--mx', `${((event.clientX - rect.left) / rect.width) * 100}%`)
        event.currentTarget.style.setProperty('--my', `${((event.clientY - rect.top) / rect.height) * 100}%`)
      }}
    >
      <h3>{principle.title.split('\n').map((line) => <span key={line}>{line}</span>)}</h3>
      <p>{principle.body}</p>
      <div className="principle-diagram">
        <i /><i /><i />
        <motion.b animate={reduced ? undefined : { rotate: 360 }} transition={{ duration: 12 + index * 3, repeat: Infinity, ease: 'linear' }} />
      </div>
    </motion.article>
  )
}
