import { motion, useMotionValue, useScroll, useTransform } from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import { ArrowUpRight, Github } from 'lucide-react'
import { lazy, Suspense, useCallback, useRef } from 'react'
import { RollText } from '../components/RollText'
import { SectionTag } from '../components/SectionTag'
import { projects, sections, site } from '../content'
import type { Artifact, Project, Prop } from '../content'
import { usePrefersReducedMotion } from '../lib/hooks'
import SceneBoundary from '../SceneBoundary'
import { useLatchedScene, useLowPower } from '../useNearViewport'
import { useSmoothed } from '../useSmoothed'
import { climb, climbSpan, exhibitOf, presence, roman, sectionHeightVh } from '../workPath'

const WorkClimb = lazy(() => import('../WorkClimb'))

/* ---------------------------------------------------------------------------
   WORK — the climb. A pinned stage: the 3D column and its exhibits behind,
   the copy for whichever exhibit you're at in front. Titles turn over letter
   by letter like a departure board as you arrive and leave; a museum placard
   names the artifact; a rail on the right shows how far up you are.

   Everything is generated from `projects` in content.ts, so a new entry adds a
   new exhibit, a new title, a new placard and a new mark on the rail.
--------------------------------------------------------------------------- */

const pad = (n: number) => String(n).padStart(2, '0')

// What the placard says about each artifact and its companion.
const PLACARD: Record<Artifact, { name: string; medium: string }> = {
  amphora: { name: 'Amphora', medium: 'Terracotta, black-figure. The story is painted round the body.' },
  stele: { name: 'Stele', medium: 'Marble, carved. Once it is cut, it stays cut.' },
  anvil: { name: 'Anvil', medium: 'Forged iron, still hot. Where the tools get made.' },
  coin: { name: 'Coin', medium: 'Struck gold.' },
}
const COMPANION: Record<Prop, string> = {
  cursor: 'With a pointer, carved in marble.',
  shades: 'With pixel sunglasses, cast in gold and obsidian.',
  duck: 'With a rubber duck, carved in marble, for debugging.',
  none: '',
}

export function Work() {
  const reduced = usePrefersReducedMotion()
  const lowPower = useLowPower()
  const [sceneRef, mounted, visible] = useLatchedScene<HTMLElement>()
  const ref = useRef<HTMLElement | null>(null)
  const n = projects.length
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const progress = useSmoothed(scrollYProgress, 90)
  const f = useTransform(progress, (p) => climb(p, n))

  // With reduced motion on, the climb stays (the artifacts are the work), but
  // the camera cuts from exhibit to exhibit instead of swinging round the
  // column, and the copy fades instead of turning and drifting.
  const setRefs = useCallback(
    (node: HTMLElement | null) => {
      ref.current = node
      ;(sceneRef as { current: HTMLElement | null }).current = node
    },
    [sceneRef],
  )

  return (
    <section className="wk" id="work" ref={setRefs} style={{ height: `${sectionHeightVh(n)}svh` }}>
      <div className="wk-stage">
        {mounted && (
          <SceneBoundary label="Work climb">
            <Suspense fallback={null}>
              <WorkClimb progress={progress} projects={projects} active={visible} lowPower={lowPower} still={reduced} />
            </Suspense>
          </SceneBoundary>
        )}
        <div className="wk-shade" aria-hidden="true" />
        <Intro f={f} n={n} still={reduced} />
        {projects.map((p, i) => (
          <Panel key={p.id} project={p} index={i} f={f} still={reduced} />
        ))}
        {projects.map((p, i) => (
          <Placard key={p.id} project={p} index={i} f={f} still={reduced} />
        ))}
        <Summit f={f} n={n} still={reduced} />
        <Rail f={f} n={n} />
      </div>
    </section>
  )
}

function RepoLink({ href, label = 'View source' }: { href: string; label?: string }) {
  return (
    <a className="wk-repo" href={href} target="_blank" rel="noopener noreferrer" data-cursor="Open">
      <Github size={16} strokeWidth={1.6} aria-hidden="true" />
      <RollText>{label}</RollText>
      <ArrowUpRight size={14} strokeWidth={1.6} aria-hidden="true" />
    </a>
  )
}

// How present a beat is: opacity, and only clickable while it's in front.
function useBeat(f: MotionValue<number>, i: number) {
  const opacity = useTransform(f, (x) => presence(x, i))
  const pointerEvents = useTransform(opacity, (o) => (o > 0.6 ? 'auto' : 'none'))
  const visibility = useTransform(opacity, (o) => (o > 0.001 ? 'visible' : 'hidden'))
  return { opacity, pointerEvents, visibility }
}

function Intro({ f, n, still }: { f: MotionValue<number>; n: number; still: boolean }) {
  const opacity = useTransform(f, [-0.75, -0.5, -0.3], [1, 1, 0])
  const y = useTransform(f, [-0.75, -0.3], [0, still ? 0 : -60])
  const scale = useTransform(f, [-0.75, -0.3], [1, still ? 1 : 0.94])
  return (
    <motion.div className="wk-intro" style={{ opacity, y }}>
      <WorkIntroText n={n} scale={scale} />
    </motion.div>
  )
}

// The opening words of the climb. The About-to-Work bridge shows the same
// words on its last frame, so the hand-over to this section is invisible.
export function WorkIntroText({ n, scale, as = 'h2' }: { n: number; scale?: MotionValue<number>; as?: 'h2' | 'p' }) {
  const Title = as === 'h2' ? motion.h2 : motion.p
  return (
    <>
      <SectionTag>{sections.work}</SectionTag>
      <Title className="wk-intro-title" style={scale ? { scale } : undefined}>
        <span>{pad(n)} projects.</span>
        <em>One climb.</em>
      </Title>
      <p className="wk-intro-note">Each one stands on a pedestal. Scroll to go up.</p>
    </>
  )
}

function Panel({ project, index, f, still }: { project: Project; index: number; f: MotionValue<number>; still: boolean }) {
  const beat = useBeat(f, index)
  const lines = project.title.split('\n')
  const numeralY = useTransform(f, (x) => (still ? 0 : (x - index) * -120))
  const bodyY = useTransform(f, (x) => (still ? 0 : (x - index) * -36))
  let k = 0
  return (
    <motion.article className="wk-panel" style={beat}>
      <motion.span className="wk-numeral" aria-hidden="true" style={{ y: numeralY }}>
        {roman(index)}
      </motion.span>
      <div className="wk-meta">
        <span>{project.type}</span>
        <span>{project.year}</span>
      </div>
      <h3 className="wk-title" aria-label={lines.join(' ')}>
        {lines.map((line, li) => (
          <span className="wk-title-line" key={li} aria-hidden="true">
            {line.split('').map((ch) => {
              const j = k++
              return <Flap key={j} ch={ch} j={j} index={index} f={f} still={still} />
            })}
          </span>
        ))}
      </h3>
      <motion.div className="wk-body" style={{ y: bodyY }}>
        <p className="wk-lede">{project.description}</p>
        <dl className="wk-specs">
          <div>
            <dt>Platform</dt>
            <dd>{project.platform}</dd>
          </div>
          <div>
            <dt>Highlight</dt>
            <dd>{project.highlight}</dd>
          </div>
        </dl>
        <ul className="wk-tags">
          {project.tags.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <RepoLink href={project.repo} />
      </motion.div>
    </motion.article>
  )
}

// One letter of a title, turning over like a split-flap board. Letters turn a
// beat apart, so the word settles from left to right; leaving, they turn away
// the other way.
function Flap({ ch, j, index, f, still }: { ch: string; j: number; index: number; f: MotionValue<number>; still: boolean }) {
  const lag = j * 0.012
  const q = (x: number) => {
    const d = Math.abs(x - index)
    const t = Math.min(1, Math.max(0, (0.38 - d - lag * 0.5) / 0.16))
    return t * t * (3 - 2 * t)
  }
  const rotateX = useTransform(f, (x) => (still ? 0 : (1 - q(x)) * (x < index ? -96 : 96)))
  const opacity = useTransform(f, (x) => Math.min(1, q(x) * 1.6))
  return (
    <motion.span className="wk-flap" style={{ rotateX, opacity }}>
      {ch === ' ' ? '\u00a0' : ch}
    </motion.span>
  )
}

function Placard({ project, index, f, still }: { project: Project; index: number; f: MotionValue<number>; still: boolean }) {
  const opacity = useTransform(f, (x) => presence(x, index) * (1 - Math.min(1, Math.abs(x - index) * 3)))
  const y = useTransform(f, (x) => (still ? 0 : (x - index) * -50))
  const { artifact, prop } = exhibitOf(project, index)
  const card = PLACARD[artifact]
  return (
    <motion.aside className="wk-placard" style={{ opacity, y }} aria-hidden="true">
      <span className="wk-placard-no">No. {roman(index)}</span>
      <b>{card.name}</b>
      <span>{card.medium}</span>
      {COMPANION[prop] && <span>{COMPANION[prop]}</span>}
    </motion.aside>
  )
}

// The overlays of the climb's last frame (summit copy and a full rail), for
// the Work-to-Notes transition, which starts on exactly that frame.
export function WorkEndOverlay({ n }: { n: number }) {
  const f = useMotionValue(n)
  return (
    <>
      <div className="wk-shade" />
      <Summit f={f} n={n} still={false} />
      <Rail f={f} n={n} />
    </>
  )
}

function Summit({ f, n, still }: { f: MotionValue<number>; n: number; still: boolean }) {
  const beat = useBeat(f, n)
  const y = useTransform(f, (x) => (still ? 0 : (x - n) * -60))
  return (
    <motion.div className="wk-summit" style={{ ...beat, y }}>
      <span className="wk-meta">
        <span>The top, for now</span>
      </span>
      <p className="wk-summit-title">
        More are <em>on the way.</em>
      </p>
      <RepoLink href={site.github} label="All repositories" />
    </motion.div>
  )
}

function Rail({ f, n }: { f: MotionValue<number>; n: number }) {
  const { from, to } = climbSpan(n)
  const fill = useTransform(f, (x) => Math.min(1, Math.max(0, (x - from) / (to - from))))
  const opacity = useTransform(f, [from, from + 0.25], [0, 1])
  const marks = Array.from({ length: n + 1 }, (_, i) => i)
  return (
    <motion.div className="wk-rail" style={{ opacity }} aria-hidden="true">
      <div className="wk-rail-track">
        <motion.span className="wk-rail-fill" style={{ scaleY: fill }} />
      </div>
      {marks.map((i) => (
        <RailMark key={i} i={i} n={n} f={f} top={1 - (i - from) / (to - from)} />
      ))}
    </motion.div>
  )
}

function RailMark({ i, n, f, top }: { i: number; n: number; f: MotionValue<number>; top: number }) {
  const on = useTransform(f, (x) => presence(x, i))
  const color = useTransform(on, [0, 1], ['rgba(143, 140, 131, 0.6)', 'rgba(231, 182, 92, 1)'])
  const scale = useTransform(on, [0, 1], [1, 1.35])
  return (
    <motion.span className="wk-rail-mark" style={{ top: `${top * 100}%`, color }}>
      <motion.i style={{ scale }} />
      {i === n ? '✦' : roman(i)}
    </motion.span>
  )
}
