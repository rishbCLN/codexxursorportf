import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { useRef } from 'react'
import { projects, type Project } from '../content'
import { Magnetic } from '../components/Magnetic'
import { SectionLabel } from '../components/SectionLabel'
import { SplitWords } from '../components/SplitWords'
import { useMediaQuery } from '../lib/hooks'
import { ease } from '../lib/motion'
import { ProjectVisual } from './ProjectVisuals'

export function Work() {
  const listRef = useRef<HTMLOListElement>(null)
  const reduced = useReducedMotion()
  const stacked = useMediaQuery('(min-width: 820px) and (min-height: 640px)') && !reduced
  const { scrollYProgress } = useScroll({ target: listRef, offset: ['start start', 'end end'] })
  const count = projects.length

  return (
    <section id="work" className="work panel" aria-labelledby="work-title">
      <div className="container">
        <header className="work-head">
          <SectionLabel index="02">Selected work</SectionLabel>
          <h2 id="work-title" className="work-title">
            <SplitWords parts={['Things I’ve', { text: 'built', className: 'serif' }]} />
            <sup className="work-count">({String(count).padStart(2, '0')})</sup>
          </h2>
          <motion.p
            className="work-lede"
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ duration: 1, ease: ease.out, delay: 0.2 }}
          >
            A few projects where the engineering and the experience had to be equally right.
          </motion.p>
        </header>

        <ol ref={listRef} className={`work-list${stacked ? ' is-stacked' : ''}`}>
          {projects.map((project, i) => (
            <ProjectCard
              key={project.id}
              project={project}
              index={i}
              count={count}
              progress={scrollYProgress}
              stacked={stacked}
            />
          ))}
        </ol>
      </div>
    </section>
  )
}

type CardProps = {
  project: Project
  index: number
  count: number
  progress: MotionValue<number>
  stacked: boolean
}

function ProjectCard({ project, index, count, progress, stacked }: CardProps) {
  // Each card settles into the stack, then shrinks and dims slightly while
  // the cards after it slide over the top.
  const start = index / count
  const target = 1 - (count - 1 - index) * 0.05
  const scale = useTransform(progress, [start, 1], [1, target])
  const dim = useTransform(progress, [start, Math.min(1, start + 1 / count), 1], [0, 0.15, (count - 1 - index) * 0.22])

  return (
    <li className="work-slot" style={{ ['--i' as string]: index }}>
      <motion.article
        className="pc"
        style={stacked ? { scale } : undefined}
        initial={stacked ? false : { opacity: 0, y: 60 }}
        whileInView={stacked ? undefined : { opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 1.1, ease: ease.out }}
      >
        <div className="pc-info">
          <div className="pc-meta">
            <span className="pc-index">{project.id}</span>
            <span>{project.kind}</span>
            <span>{project.year}</span>
          </div>
          <h3 className="pc-title">{project.title}</h3>
          <p className="pc-summary">{project.summary}</p>
          <ul className="pc-tags" aria-label="Built with">
            {project.tags.map((tag) => (
              <li key={tag}>{tag}</li>
            ))}
          </ul>
          <dl className="pc-facts">
            {project.facts.map((fact) => (
              <div key={fact.label}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
          {project.href && (
            <Magnetic className="pc-link-wrap">
              <a
                className="pill pill-light pc-link"
                href={project.href}
                target="_blank"
                rel="noreferrer"
                data-cursor="Open"
              >
                <span>View project</span>
                <ArrowUpRight aria-hidden="true" />
                <span className="sr-only"> {project.title} (opens in a new tab)</span>
              </a>
            </Magnetic>
          )}
        </div>
        <div className="pc-visual">
          <ProjectVisual project={project} />
        </div>
        {stacked && <motion.div className="pc-dim" style={{ opacity: dim }} aria-hidden="true" />}
      </motion.article>
    </li>
  )
}
