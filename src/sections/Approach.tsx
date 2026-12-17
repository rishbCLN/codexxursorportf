import { motion } from 'framer-motion'
import { Plus } from 'lucide-react'
import { useId, useState } from 'react'
import { principles } from '../content'
import { SectionLabel } from '../components/SectionLabel'
import { SplitWords } from '../components/SplitWords'
import { ease } from '../lib/motion'

export function Approach() {
  const [open, setOpen] = useState(0)
  const baseId = useId()

  return (
    <section className="approach panel" aria-labelledby="approach-title">
      <div className="container approach-grid">
        <div className="approach-intro">
          <SectionLabel index="03">Approach</SectionLabel>
          <h2 id="approach-title" className="approach-title">
            <SplitWords parts={['How I', { text: 'work', className: 'serif' }]} />
          </h2>
          <motion.p
            className="approach-lede"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ duration: 1, ease: ease.out, delay: 0.15 }}
          >
            Four rules I hold every project to, from the first sketch to the last easing curve.
          </motion.p>
        </div>

        <ol className="principles">
          {principles.map((item, i) => {
            const isOpen = open === i
            const panelId = `${baseId}-panel-${i}`
            const buttonId = `${baseId}-button-${i}`
            return (
              <motion.li
                key={item.title}
                className={`principle${isOpen ? ' is-open' : ''}`}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.5 }}
                transition={{ duration: 0.9, ease: ease.out, delay: i * 0.08 }}
              >
                <h3 className="principle-heading">
                  <button
                    id={buttonId}
                    type="button"
                    className="principle-button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpen(isOpen ? -1 : i)}
                  >
                    <span className="principle-index">{String(i + 1).padStart(2, '0')}</span>
                    <span className="principle-title">{item.title}</span>
                    <span className="principle-icon" aria-hidden="true">
                      <Plus />
                    </span>
                  </button>
                </h3>
                <div id={panelId} role="region" aria-labelledby={buttonId} className="principle-panel" inert={!isOpen}>
                  <div className="principle-panel-inner">
                    <p>{item.body}</p>
                  </div>
                </div>
              </motion.li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
