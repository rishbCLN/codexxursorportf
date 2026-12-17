import { motion, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform } from 'framer-motion'
import type { MotionValue, Variants } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { MutableRefObject } from 'react'
import heroHandLeftUrl from '../assets/hero-hand-left.webp'
import heroHandRightUrl from '../assets/hero-hand-right.webp'
import { LiveClock } from '../components/LiveClock'
import { Magnetic } from '../components/Magnetic'
import { RollText } from '../components/RollText'
import { site } from '../content'
import { usePrefersReducedMotion } from '../lib/hooks'
import { EASE_OUT } from '../lib/motion'
import { heroWarmed, subscribeHeroWarm } from '../heroReady'
import { useRevealed } from '../reveal'
import SceneBoundary from '../SceneBoundary'
import { useLatchedScene, useLowPower } from '../useNearViewport'
import { useSmoothed } from '../useSmoothed'

const SonicRing = lazy(() => import('../SonicRing'))
const WarpField = lazy(() => import('../WarpField'))
const SonicExitRing = lazy(() => import('../SonicExitRing'))

function HeroHandsScene({ progress, reduced }: { progress: MotionValue<number>; reduced: boolean }) {
  // Pointer parallax (adds depth, independent of scroll)
  const px = useMotionValue(0)
  const py = useMotionValue(0)
  const driftX = useSpring(px, { stiffness: 55, damping: 22, mass: 0.6 })
  const driftY = useSpring(py, { stiffness: 55, damping: 22, mass: 0.6 })

  useEffect(() => {
    if (reduced) return
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      px.set((event.clientX / window.innerWidth - 0.5) * 22)
      py.set((event.clientY / window.innerHeight - 0.5) * 16)
    }
    window.addEventListener('pointermove', move)
    return () => window.removeEventListener('pointermove', move)
  }, [px, py, reduced])

  // Driven by the pinned hero's scroll progress. They stop with a deliberate gap
  // between the index fingers so the 3D sonic ring fits in the opening.
  //
  // DIALS (all %):
  //   HAND_SHIFT  — slides the WHOLE clasp left. Both hands move together by
  //                 this amount, so the fingertip gap is unchanged.
  //   GAP_X/GAP_Y — half the fingertip gap at the touch point.
  const HAND_SHIFT = 9
  const GAP_X = 5.4
  const GAP_Y = 4.6
  const leftX = useTransform(progress, [0, 0.46], [`${-24 - HAND_SHIFT}%`, `${-GAP_X - HAND_SHIFT}%`])
  const leftY = useTransform(progress, [0, 0.46], ['20%', `${GAP_Y}%`])
  const rightX = useTransform(progress, [0, 0.46], [`${24 - HAND_SHIFT}%`, `${GAP_X - HAND_SHIFT}%`])
  const rightY = useTransform(progress, [0, 0.46], ['-20%', `${-GAP_Y}%`])
  const glowOpacity = useTransform(progress, [0, 0.46], [0.28, 0.9])

  return (
    <div className="hero-canvas" aria-hidden="true">
      <motion.div className="hero-hands-wrap" style={{ x: driftX, y: driftY }}>
        {/* Luminous stage so the dark chrome reads against the black hero */}
        <motion.div className="hero-stage-glow" style={{ opacity: glowOpacity }} />

        {/* Left / lower hand — scroll pulls it in toward the gap */}
        <motion.div className="hero-hand hand-left" style={{ x: leftX, y: leftY }}>
          <img className="hero-hand-img" src={heroHandLeftUrl} alt="" draggable={false} />
        </motion.div>

        {/* Right / upper hand — mirrors it so the fingertips come close but never touch */}
        <motion.div className="hero-hand hand-right" style={{ x: rightX, y: rightY }}>
          <img className="hero-hand-img" src={heroHandRightUrl} alt="" draggable={false} />
        </motion.div>
      </motion.div>
    </div>
  )
}


// Hero intro entrance. These play in lock-step with the loader curtain parting
// (gated on useRevealed / triggerReveal) rather than on mount, so nothing
// finishes behind the curtain. `custom` is the per-element stagger index.
const heroFade: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: (i = 0) => ({ opacity: 1, y: 0, transition: { delay: 0.35 + i * 0.1, duration: 1, ease: EASE_OUT } }),
}

// Each character rises out of the line's mask with a slight tilt that
// straightens as it lands, staggered across the whole headline.
const heroChar: Variants = {
  hidden: { y: '118%', rotate: 8 },
  show: (i = 0) => ({ y: '0%', rotate: 0, transition: { delay: 0.12 + i * 0.022, duration: 1.1, ease: EASE_OUT } }),
}

const TITLE: { text: string; serif?: boolean }[] = [
  { text: 'Building digital' },
  { text: 'systems' },
  { text: 'for the unreal.', serif: true },
]

function HeroTitle({ shown, progress, reduced }: { shown: boolean; progress: MotionValue<number>; reduced: boolean }) {
  // As the hands close, the three lines slide gently apart in opposite
  // directions, so the type and the hands move as one composition.
  const drift = [
    useTransform(progress, [0, 0.46], ['0vw', '-3.5vw']),
    useTransform(progress, [0, 0.46], ['0vw', '2.5vw']),
    useTransform(progress, [0, 0.46], ['0vw', '-1.5vw']),
  ]
  let charIndex = 0
  return (
    <h1 className="hero-title" aria-label={TITLE.map((l) => l.text).join(' ')}>
      {TITLE.map((line, li) => (
        <motion.span
          key={line.text}
          className={`hero-line${line.serif ? ' hero-line-serif' : ''}`}
          aria-hidden="true"
          style={reduced ? undefined : { x: drift[li] }}
        >
          <span className="hero-line-mask">
            {Array.from(line.text).map((char, ci) => {
              const i = charIndex++
              return (
                <motion.span
                  key={ci}
                  className="hero-char"
                  variants={heroChar}
                  custom={i}
                  initial={reduced ? false : 'hidden'}
                  animate={shown ? 'show' : 'hidden'}
                >
                  {char === ' ' ? '\u00a0' : char}
                </motion.span>
              )
            })}
          </span>
        </motion.span>
      ))}
    </h1>
  )
}

// Progress slices in which each hero scene keeps a live render loop. They are
// wider than the slices in which each layer is visible (see the opacity ramps in
// SonicRing, WarpField and SonicExitRing).
const RING_ACTIVE_END = 0.99
const WARP_ACTIVE = [0.64, 0.91] as const
const EXIT_ACTIVE_START = 0.86

// The pinned opening: two chrome hands close toward each other as you scroll,
// the sonic ring forms in the gap, the camera dives through it into a warp
// field, and the exit ring hands off to the manifesto on pure black.
export function Hero() {
  const reduced = usePrefersReducedMotion()
  const heroRef = useRef<HTMLElement | null>(null)
  const { scrollYProgress: heroRaw } = useScroll({ target: heroRef, offset: ['start start', 'end end'] })

  // The hands close over the first part of the scroll and that timing was tuned
  // against a 420svh hero. The hero is now 1200svh so the dive and warp have
  // room to breathe; raw scroll is remapped so the hands still finish after the
  // same scroll distance. HERO_VH must match .hero height in styles.css.
  const HERO_VH = 1200
  const HERO_VH_OLD = 420
  const VIEW_VH = 100
  const HAND_SCROLL = 0.46 * (HERO_VH_OLD - VIEW_VH)
  const R_TOUCH = HAND_SCROLL / (HERO_VH - VIEW_VH)
  const heroMapped = useTransform(heroRaw, [0, R_TOUCH, 1], [0, 0.46, 1])
  // Monotonic smoothing (not a spring) so the sequence never overshoots a
  // scroll stop and corrects backward. Lenis adds inertia on top.
  const heroProgress = useSmoothed(heroMapped, 80)

  // The three hero canvases mount once and stay mounted (remounting recompiles
  // shaders and stalls scrolling); `heroVisible` idles their render loops.
  const [heroSceneRef, heroMounted, heroVisible] = useLatchedScene<HTMLElement>()
  const setHeroRefs = useCallback(
    (node: HTMLElement | null) => {
      heroRef.current = node
      ;(heroSceneRef as MutableRefObject<HTMLElement | null>).current = node
    },
    [heroSceneRef],
  )
  const heroLowPower = useLowPower()

  // Only the scenes in frame get a render loop. The hero is 1200svh, and before
  // this all three canvases (two of them with a post-processing stack) drew
  // every frame across all of it, in both directions, which is where the stutter
  // scrolling back up through the opening came from. Each scene now runs only
  // inside its own slice of the sequence, with a little overlap so a scene is
  // already drawing before its layer fades in. Their wrappers fade with the same
  // progress, so a frame left over from a fast fling can never show. Until all
  // three have finished their GPU warm-up sweep, everything keeps rendering.
  const warmed = useSyncExternalStore(subscribeHeroWarm, heroWarmed, heroWarmed)
  const sceneWindows = (p: number) => ({ ring: p < RING_ACTIVE_END, warp: p > WARP_ACTIVE[0] && p < WARP_ACTIVE[1], exit: p > EXIT_ACTIVE_START })
  const [windows, setWindows] = useState(() => sceneWindows(heroProgress.get()))
  useMotionValueEvent(heroProgress, 'change', (p) => {
    const next = sceneWindows(p)
    setWindows((prev) => (prev.ring === next.ring && prev.warp === next.warp && prev.exit === next.exit ? prev : next))
  })
  const ringActive = heroVisible && (!warmed || windows.ring)
  const warpActive = heroVisible && (!warmed || windows.warp)
  const exitActive = heroVisible && (!warmed || windows.exit)

  const revealed = useRevealed()
  // Wall-clock failsafe in case the loader's rAF timeline is throttled in a
  // background tab: the headline must never stay hidden.
  const [heroFailsafe, setHeroFailsafe] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setHeroFailsafe(true), 3200)
    return () => window.clearTimeout(timer)
  }, [])
  const heroShown = revealed || heroFailsafe

  // Ring stops ~0.60, the camera dives into it 0.60 -> 0.80, then the warp.
  const panelScale = useTransform(heroProgress, [0.5, 0.8], [1, 4.6])
  const panelOpacity = useTransform(heroProgress, [0.6, 0.74], [1, 0])
  const chromeOpacity = useTransform(heroProgress, [0.04, 0.22], [1, 0])
  const chromeY = useTransform(heroProgress, [0.04, 0.22], [0, -24])
  const cueOpacity = useTransform(heroProgress, [0, 0.06], [1, 0])
  const emergeOpacity = useTransform(heroProgress, [0.965, 0.985, 1], [0, 1, 1])

  return (
    <section className="hero" id="hero" ref={setHeroRefs}>
      <div className="hero-stage">
        <motion.div className="hero-panel" style={{ scale: panelScale, opacity: panelOpacity }}>
          <HeroHandsScene progress={heroProgress} reduced={reduced} />

          <motion.div className="hero-top" style={reduced ? undefined : { opacity: chromeOpacity, y: chromeY }}>
            <motion.p className="hero-intro" variants={heroFade} custom={0} initial="hidden" animate={heroShown ? 'show' : 'hidden'}>
              {site.shortBio}
            </motion.p>
            <motion.div className="hero-corner" aria-hidden="true" variants={heroFade} custom={1} initial="hidden" animate={heroShown ? 'show' : 'hidden'}>
              <span>{site.coords[0]}</span>
              <span>{site.coords[1]}</span>
              <LiveClock />
            </motion.div>
          </motion.div>

          <HeroTitle shown={heroShown} progress={heroProgress} reduced={reduced} />

          <motion.div className="hero-foot" variants={heroFade} custom={3} initial="hidden" animate={heroShown ? 'show' : 'hidden'}>
            <motion.div className="hero-actions" style={reduced ? undefined : { opacity: chromeOpacity }}>
              <Magnetic strength={0.22}>
                <a href="#work" className="hero-cta" data-cursor="Explore">
                  <span className="hero-cta-fill" aria-hidden="true" />
                  <RollText>See the work</RollText>
                  <ArrowUpRight aria-hidden="true" />
                </a>
              </Magnetic>
              <span className="hero-avail">
                <i aria-hidden="true" /> {site.availability}
              </span>
            </motion.div>
            <motion.a className="hero-scroll" href="#about" aria-label="Scroll to explore" style={{ opacity: cueOpacity }}>
              <span>Scroll</span>
              <i aria-hidden="true">
                <b />
              </i>
            </motion.a>
          </motion.div>
        </motion.div>

        {heroMounted && (
          <>
            <SceneBoundary label="SonicRing">
              <Suspense fallback={null}>
                <SonicRing progress={heroProgress} active={ringActive} lowPower={heroLowPower} />
              </Suspense>
            </SceneBoundary>
            <SceneBoundary label="WarpField">
              <Suspense fallback={null}>
                <WarpField progress={heroProgress} active={warpActive} lowPower={heroLowPower} />
              </Suspense>
            </SceneBoundary>
            <SceneBoundary label="SonicExitRing">
              <Suspense fallback={null}>
                <SonicExitRing progress={heroProgress} active={exitActive} lowPower={heroLowPower} />
              </Suspense>
            </SceneBoundary>
          </>
        )}

        <motion.div className="hero-emerge" aria-hidden="true" style={{ opacity: emergeOpacity }} />
      </div>
    </section>
  )
}
