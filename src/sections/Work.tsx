import { motion, useScroll, useTransform } from 'framer-motion'
import { ArrowUpRight, Github } from 'lucide-react'
import { useRef } from 'react'
import { RollText } from '../components/RollText'
import { SectionTag } from '../components/SectionTag'
import { SplitWords } from '../components/SplitWords'
import { projects } from '../content'
import type { Project as ProjectData } from '../content'
import { usePrefersReducedMotion, useReveal } from '../lib/hooks'
import { ease } from '../lib/motion'
import { ProjectArt } from './ProjectDevices'

// 02 / Work. Three case studies, each a live device on one side and the story
// on the other, alternating down the page.
export function Work() {
  return (
    <section className="work" id="work">
      <div className="work-heading">
        <SectionTag index="02">Featured projects</SectionTag>
        <SplitWords as="p" className="work-heading-title" parts={['Three systems.', { text: 'One continuous field.', className: 'is-dim' }]} />
      </div>
      <div className="project-field">
        {projects.map((project, position) => (
          <Project project={project} position={position} key={project.index} />
        ))}
      </div>
    </section>
  )
}

function Project({ project, position }: { project: ProjectData; position: number }) {
  const ref = useRef<HTMLElement>(null)
  const reduced = usePrefersReducedMotion()
  const lines = project.title.split('\n')
  // The story drifts a little slower than the device, so the two read as
  // separate planes as the case study passes.
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const infoY = useTransform(scrollYProgress, [0, 1], [70, -70])
  const indexY = useTransform(scrollYProgress, [0, 1], [-60, 60])
  const reveal = useReveal<HTMLDivElement>()

  return (
    <article ref={ref} className={`project project-${position + 1}`}>
      <motion.span className="project-index" aria-hidden="true" style={reduced ? undefined : { y: indexY }}>
        {project.index}
      </motion.span>
      <div className="project-art-wrap">
        <ProjectArt project={project} />
      </div>
      <motion.div
        ref={reveal.ref}
        key={reveal.key}
        className="project-info"
        style={reduced ? undefined : { y: infoY }}
        {...reveal.props}
      >
        <motion.div
          className="project-meta"
          variants={{ hidden: { opacity: 0, y: 14 }, visible: { opacity: 1, y: 0 } }}
          transition={{ duration: 0.8, ease: ease.out }}
        >
          <span>{project.index}</span>
          <span>{project.type}</span>
          <span>{project.year}</span>
        </motion.div>
        <h3 aria-label={lines.join(' ')}>
          {lines.map((line, i) => (
            <span className="line-mask" key={line} aria-hidden="true">
              <motion.span
                className="line-inner"
                variants={{ hidden: { y: '115%', rotate: 3 }, visible: { y: '0%', rotate: 0 } }}
                transition={{ duration: 1.1, ease: ease.out, delay: 0.08 + i * 0.1 }}
              >
                {line}
              </motion.span>
            </span>
          ))}
        </h3>
        <motion.p
          className="project-lede"
          variants={{ hidden: { opacity: 0, y: 22 }, visible: { opacity: 1, y: 0 } }}
          transition={{ duration: 1, ease: ease.out, delay: 0.26 }}
        >
          {project.description}
        </motion.p>
        <motion.dl
          className="project-specs"
          variants={{ hidden: { opacity: 0, y: 18 }, visible: { opacity: 1, y: 0 } }}
          transition={{ duration: 0.9, ease: ease.out, delay: 0.34 }}
        >
          <div>
            <dt>Platform</dt>
            <dd>{project.platform}</dd>
          </div>
          <div>
            <dt>Outcome</dt>
            <dd>{project.result}</dd>
          </div>
        </motion.dl>
        <motion.ul
          className="project-tags"
          variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.06, delayChildren: 0.4 } } }}
        >
          {project.tags.map((tag) => (
            <motion.li
              key={tag}
              variants={{ hidden: { opacity: 0, scale: 0.8 }, visible: { opacity: 1, scale: 1 } }}
              transition={{ duration: 0.6, ease: ease.out }}
            >
              {tag}
            </motion.li>
          ))}
        </motion.ul>
        <motion.a
          className="project-repo"
          href={project.repo}
          target="_blank"
          rel="noopener noreferrer"
          variants={{ hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0 } }}
          transition={{ duration: 0.9, ease: ease.out, delay: 0.5 }}
        >
          <Github size={17} strokeWidth={1.6} aria-hidden="true" />
          <RollText>View source</RollText>
          <ArrowUpRight size={14} strokeWidth={1.6} aria-hidden="true" />
        </motion.a>
      </motion.div>
    </article>
  )
}
