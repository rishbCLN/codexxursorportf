import { animate, motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import { ArrowDownRight } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { handLeft960, handLeft1672, handRight960, handRight1672 } from '../lib/assets'
import { Magnetic } from '../components/Magnetic'
import { RollText } from '../components/RollText'
import { Spark } from '../components/Spark'
import { SplitWords } from '../components/SplitWords'
import { site } from '../content'
import { useFinePointer } from '../lib/hooks'
import { ease, lerp, progress } from '../lib/motion'
import { useRevealed } from '../lib/store'


// Scroll choreography for the pinned hero, as fractions of its pinned travel.
// The section is 340svh tall, so it pins for 240svh; the last 100svh is the
// About panel sliding up over the stage.
const CONVERGE: [number, number] = [0, 0.4] // hands travel to the composed pose
const TEXT_OUT: [number, number] = [0.16, 0.32] // opening type clears the stage
const SPARK: [number, number] = [0.3, 0.46] // fingertips charge, spark fires
const NAME: [number, number] = [0.4, 0.56] // the name rises, letter by letter
const COVER: [number, number] = [0.5833, 1] // About slides over the stage

const sizes = '(max-width: 760px) 960px, 1672px'

export function Hero() {
  const ref = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()
  const animated = !reduced
  const revealed = useRevealed()
  const fine = useFinePointer()

  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  // A static hero (reduced motion) is simply the finished composition.
  const still = useMotionValue(0.5)
  const p = animated ? scrollYProgress : still

  // Intro: the hands drift in from the edges once the curtain lifts.
  const intro = useMotionValue(animated ? 0 : 1)
  useEffect(() => {
    if (!animated || !revealed) return
    const controls = animate(intro, 1, { duration: 2.2, ease: ease.out, delay: 0.05 })
    return () => controls.stop()
  }, [animated, revealed, intro])

  // Pointer parallax, eased on a soft spring. Hands move in opposite directions
  // so the gap between the fingertips appears to breathe.
  const px = useSpring(0, { stiffness: 50, damping: 18, mass: 0.8 })
  const py = useSpring(0, { stiffness: 50, damping: 18, mass: 0.8 })
  useEffect(() => {
    if (!fine || !animated) return
    const onMove = (event: PointerEvent) => {
      px.set(event.clientX / window.innerWidth - 0.5)
      py.set(event.clientY / window.innerHeight - 0.5)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [fine, animated, px, py])

  const converge = (v: number) => (animated ? progress(v, ...CONVERGE) : 1)

  const leftX = useTransform([intro, p, px], ([e, v, m]: number[]) => `calc(${lerp(-34, -14, e) + 14 * converge(v)}% + ${m * 26}px)`)
  const leftY = useTransform([intro, p, py], ([e, v, m]: number[]) => `calc(${lerp(14, 8, e) - 8 * converge(v)}% + ${m * 18}px)`)
  const rightX = useTransform([intro, p, px], ([e, v, m]: number[]) => `calc(${lerp(34, 14, e) - 14 * converge(v)}% - ${m * 20}px)`)
  const rightY = useTransform([intro, p, py], ([e, v, m]: number[]) => `calc(${lerp(-14, -8, e) + 8 * converge(v)}% - ${m * 14}px)`)
  const handsOpacity = useTransform(intro, [0, 0.35], [0, 1])

  const sparkIn = useTransform(p, SPARK, [0, 1])
  const glowOpacity = useTransform(p, [0, SPARK[0], SPARK[1], COVER[1]], [0.18, 0.3, 1, 0.7])
  const glowScale = useTransform(p, [0, SPARK[1]], [0.55, 1])
  const coreScale = useTransform(sparkIn, [0.4, 1], [0, 1])
  const coreRotate = useTransform(sparkIn, [0.4, 1], [-90, 0])
  const streakScale = useTransform(p, [SPARK[0] + 0.06, SPARK[1]], [0, 1])
  const streakOpacity = useTransform(p, [SPARK[0] + 0.06, SPARK[1], SPARK[1] + 0.12], [0, 1, 0])

  const textOpacity = useTransform(p, TEXT_OUT, [1, 0])
  const textY = useTransform(p, TEXT_OUT, [0, -48])
  const nameShade = useTransform(p, NAME, [0, 1])

  const stageScale = useTransform(p, COVER, [1, 0.92])
  const stageDim = useTransform(p, COVER, [0, 0.72])

  return (
    <section ref={ref} className={`hero${animated ? '' : ' is-static'}`} aria-label="Introduction">
      <motion.div className="hero-stage" style={{ scale: animated ? stageScale : 1 }}>
        <div className="hero-hands" aria-hidden="true">
          <motion.div className="hero-glow" style={{ opacity: glowOpacity, scale: glowScale }} />
          <motion.img
            className="hero-hand"
            src={handLeft1672}
            srcSet={`${handLeft960} 960w, ${handLeft1672} 1672w`}
            sizes={sizes}
            alt=""
            draggable={false}
            fetchPriority="high"
            style={{ x: leftX, y: leftY, opacity: handsOpacity }}
          />
          <motion.img
            className="hero-hand"
            src={handRight1672}
            srcSet={`${handRight960} 960w, ${handRight1672} 1672w`}
            sizes={sizes}
            alt=""
            draggable={false}
            fetchPriority="high"
            style={{ x: rightX, y: rightY, opacity: handsOpacity }}
          />
          <motion.span className="hero-spark" style={{ scale: coreScale, rotate: coreRotate, opacity: sparkIn }}>
            <Spark size={44} />
          </motion.span>
        </div>
        {animated && <motion.span className="hero-streak" aria-hidden="true" style={{ scaleX: streakScale, opacity: streakOpacity }} />}

        <motion.div className="hero-content" style={animated ? { opacity: textOpacity, y: textY } : undefined}>
          <h1 className="hero-title">
            <SplitWords parts={site.headline[0]} className="hero-line" play={revealed} delay={0.15} />
            <SplitWords parts={site.headline[1]} className="hero-line" play={revealed} delay={0.27} />
            <SplitWords parts={[{ text: site.headlineAccent, className: 'serif' }]} className="hero-line" play={revealed} delay={0.39} />
          </h1>

          <motion.div
            className="hero-aside"
            initial={{ opacity: 0, y: 18 }}
            animate={revealed ? { opacity: 1, y: 0 } : undefined}
            transition={{ duration: 1, ease: ease.out, delay: 0.7 }}
          >
            {site.availability.open && (
              <p className="hero-status">
                <i className="pulse-dot" aria-hidden="true" />
                {site.availability.label}
              </p>
            )}
            <p className="hero-coords" aria-hidden="true">
              {site.location.coords.map((c) => (
                <span key={c}>{c}</span>
              ))}
            </p>
          </motion.div>

          <motion.div
            className="hero-foot"
            initial={{ opacity: 0, y: 18 }}
            animate={revealed ? { opacity: 1, y: 0 } : undefined}
            transition={{ duration: 1, ease: ease.out, delay: 0.85 }}
          >
            <p className="hero-intro">{site.intro}</p>
            <Magnetic>
              <a className="pill pill-light" href="#work" data-cursor="Explore">
                <RollText>See selected work</RollText>
                <ArrowDownRight aria-hidden="true" />
              </a>
            </Magnetic>
          </motion.div>

          {animated && (
            <motion.div
              className="hero-cue"
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={revealed ? { opacity: 1 } : undefined}
              transition={{ duration: 1, delay: 1.2 }}
            >
              <span>Scroll</span>
              <i />
            </motion.div>
          )}
        </motion.div>

        <motion.div className="hero-name-shade" aria-hidden="true" style={{ opacity: animated ? nameShade : 1 }} />
        <p className="hero-name">
          <span className="sr-only">{site.name}</span>
          <HeroWord word={site.firstName} start={0} p={p} animated={animated} />
          <HeroWord word={site.lastName} start={site.firstName.length} p={p} animated={animated} />
        </p>

        <motion.div className="hero-dim" aria-hidden="true" style={{ opacity: animated ? stageDim : 0 }} />
      </motion.div>
    </section>
  )
}

function HeroWord({ word, start, p, animated }: { word: string; start: number; p: MotionValue<number>; animated: boolean }) {
  return (
    <span className="hero-name-word" aria-hidden="true">
      {Array.from(word).map((letter, i) => (
        <HeroLetter key={i} letter={letter} index={start + i} p={p} animated={animated} />
      ))}
    </span>
  )
}

function HeroLetter({ letter, index, p, animated }: { letter: string; index: number; p: MotionValue<number>; animated: boolean }) {
  // Scroll-linked stagger: each letter owns a slightly later slice of NAME.
  const from = NAME[0] + index * 0.007
  const to = from + 0.075
  const y = useTransform(p, [from, to], ['105%', '0%'])
  const rotate = useTransform(p, [from, to], [8, 0])
  return (
    <span className="hero-letter-mask">
      <motion.span className="hero-letter" style={animated ? { y, rotate } : undefined}>
        {letter}
      </motion.span>
    </span>
  )
}
