import { motion } from 'framer-motion'
import { ease } from '../lib/motion'
import { Spark } from './Spark'

export function SectionLabel({ index, children }: { index?: string; children: string }) {
  return (
    <motion.p
      className="label"
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -10% 0px' }}
      transition={{ duration: 0.8, ease: ease.out }}
    >
      <Spark size={10} />
      <span>{children}</span>
      {index && <span className="label-index">{index}</span>}
    </motion.p>
  )
}
