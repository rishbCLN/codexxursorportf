import {
  motion,
  useAnimationFrame,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
  wrap,
} from 'framer-motion'
import { useRef } from 'react'
import { toolkit } from '../content'
import { SectionLabel } from '../components/SectionLabel'
import { Spark } from '../components/Spark'
import { SplitWords } from '../components/SplitWords'
import { ease } from '../lib/motion'

const ROW_A = toolkit.slice(0, 2).flatMap((group) => group.items)
const ROW_B = toolkit.slice(2).flatMap((group) => group.items)

export function Toolkit() {
  const reduced = useReducedMotion()
  return (
    <section className="toolkit panel panel-light" aria-labelledby="toolkit-title">
      <div className="container">
        <header className="toolkit-head">
          <SectionLabel index="04">Toolkit</SectionLabel>
          <h2 id="toolkit-title" className="toolkit-title">
            <SplitWords parts={['Tools of the', { text: 'trade', className: 'serif' }]} />
          </h2>
        </header>
      </div>

      {!reduced && (
        <div className="marquees" aria-hidden="true">
          <Marquee items={ROW_A} baseSpeed={-2.2} />
          <Marquee items={ROW_B} baseSpeed={2.2} outline />
        </div>
      )}

      <div className="container">
        <div className="toolkit-groups">
          {toolkit.map((group, g) => (
            <motion.div
              key={group.group}
              className="toolkit-group"
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.9, ease: ease.out, delay: g * 0.08 }}
            >
              <h3>
                <span className="toolkit-group-index">{String(g + 1).padStart(2, '0')}</span>
                {group.group}
              </h3>
              <ul>
                {group.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}

// Infinite marquee whose speed and lean react to how fast the page scrolls.
// Moves in % of one copy's width so it loops seamlessly at any size.
function Marquee({ items, baseSpeed, outline = false }: { items: string[]; baseSpeed: number; outline?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref)
  const base = useMotionValue(0)
  const { scrollY } = useScroll()
  const velocity = useVelocity(scrollY)
  const smooth = useSpring(velocity, { damping: 50, stiffness: 300 })
  const boost = useTransform(smooth, [-2400, 0, 2400], [-4, 0, 4], { clamp: false })
  const skew = useTransform(smooth, [-3000, 0, 3000], [6, 0, -6])
  const direction = useRef(1)
  const x = useTransform(base, (v) => `${wrap(-50, 0, v)}%`)

  useAnimationFrame((_, delta) => {
    if (!inView) return
    const b = boost.get()
    if (b < 0) direction.current = -1
    else if (b > 0) direction.current = 1
    const moveBy = direction.current * baseSpeed * (delta / 1000) * (1 + Math.abs(b))
    base.set(base.get() + moveBy)
  })

  const copy = (key: string) => (
    <span className="marquee-copy" key={key}>
      {items.map((item) => (
        <span className="marquee-item" key={item}>
          {item}
          <Spark size={18} />
        </span>
      ))}
    </span>
  )

  return (
    <div ref={ref} className={`marquee${outline ? ' is-outline' : ''}`}>
      <motion.div className="marquee-track" style={{ x, skewX: skew }}>
        {copy('a')}
        {copy('b')}
      </motion.div>
    </div>
  )
}
