import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { useReveal } from '../lib/hooks'
import { ease } from '../lib/motion'

// The small label that opens every section: a hairline draws out, then the
// label rises into place.
export function SectionTag({ children, className = '' }: { children: ReactNode; className?: string }) {
  const reveal = useReveal<HTMLDivElement>('0px 0px -8% 0px')
  return (
    <motion.div ref={reveal.ref} key={reveal.key} className={`section-tag ${className}`} {...reveal.props}>
      <motion.i
        className="section-tag-rule"
        aria-hidden="true"
        variants={{ hidden: { scaleX: 0 }, visible: { scaleX: 1 } }}
        transition={{ duration: 0.9, ease: ease.out }}
      />
      <span className="section-tag-mask">
        <motion.span
          className="section-tag-label"
          variants={{ hidden: { y: '110%' }, visible: { y: '0%' } }}
          transition={{ duration: 0.8, ease: ease.out, delay: 0.12 }}
        >
          {children}
        </motion.span>
      </span>
    </motion.div>
  )
}
