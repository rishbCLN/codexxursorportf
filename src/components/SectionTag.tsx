import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { ease } from '../lib/motion'

// The numbered chapter marker that opens every section: the number ticks in,
// a hairline draws out, then the title rises.
export function SectionTag({ index, children, className = '' }: { index: string; children: ReactNode; className?: string }) {
  return (
    <motion.div
      className={`section-tag ${className}`}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '0px 0px -8% 0px' }}
    >
      <span className="section-tag-mask">
        <motion.span
          className="section-tag-index"
          variants={{ hidden: { y: '110%' }, visible: { y: '0%' } }}
          transition={{ duration: 0.8, ease: ease.out }}
        >
          {index}
        </motion.span>
      </span>
      <motion.i
        className="section-tag-rule"
        aria-hidden="true"
        variants={{ hidden: { scaleX: 0 }, visible: { scaleX: 1 } }}
        transition={{ duration: 0.9, ease: ease.out, delay: 0.1 }}
      />
      <span className="section-tag-mask">
        <motion.span
          className="section-tag-label"
          variants={{ hidden: { y: '110%' }, visible: { y: '0%' } }}
          transition={{ duration: 0.8, ease: ease.out, delay: 0.18 }}
        >
          {children}
        </motion.span>
      </span>
    </motion.div>
  )
}
