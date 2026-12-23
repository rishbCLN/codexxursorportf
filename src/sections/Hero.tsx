import { motion, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform } from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import { lazy, Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { MutableRefObject } from 'react'
import heroHandLeftUrl from '../assets/hero-hand-left.webp'
import heroHandRightUrl from '../assets/hero-hand-right.webp'
import { site } from '../content'
import { usePrefersReducedMotion } from '../lib/hooks'
import { heroWarmed, subscribeHeroWarm } from '../heroReady'
import { useRevealed } from '../reveal'
import SceneBoundary from '../SceneBoundary'
import { useLatchedScene, useLowPower } from '../useNearViewport'
import { useSmoothed } from '../useSmoothed'
import { Pto, Ticket, TypedNote } from './HeroNotes'
import { HeroWord } from './HeroWord'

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

  return (
    <div className="hero-canvas" aria-hidden="true">
      <motion.div className="hero-hands-wrap" style={{ x: driftX, y: driftY }}>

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

  // Raw scroll is remapped so each beat of the opening gets its own,
  // unhurried stretch of scroll. Lengths are in units of scroll (--s in
  // styles.css, a screen height times the site's pace); only their ratios
  // matter here. HERO_VH - 100 must match the 1872 in .hero's height.
  //   0.00 -> 0.30  PORTFOLIO scatters, the ring leaves its slot   190vh
  //   0.30 -> 0.46  the hands close on the ring                    130vh
  //   0.46 -> 0.52  contact and activation                         220vh
  //   0.52 -> 0.60  the ring lets go and expands                   170vh
  //   0.60 -> 0.70  the dive into the ring and the jump             177vh
  //   0.70 -> 0.885 the gallery: frames and craft, one about every   650vh
  //                 60vh, so each gets a normal stretch of scroll
  //   0.885 -> 0.95 the exit gate forms                              115vh
  //   0.95 -> 1.00  through the exit ring, out into the black      220vh
  const BEATS = [190, 130, 220, 170, 177, 650, 115, 220]
  const HERO_VH = 1972
  const VIEW_VH = 100
  const SCROLL_VH = HERO_VH - VIEW_VH
  const rawStops = BEATS.reduce<number[]>((acc, vh) => [...acc, acc[acc.length - 1] + vh / SCROLL_VH], [0])
  const heroMapped = useTransform(heroRaw, rawStops, [0, 0.3, 0.46, 0.52, 0.6, 0.7, 0.885, 0.95, 1])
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

  // Only the scenes in frame get a render loop. The hero is 1972svh, and before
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
    const timer = window.setTimeout(() => setHeroFailsafe(true), 16000)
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
            <TypedNote text={site.shortBio} shown={heroShown} reduced={reduced} />
          </motion.div>

          <HeroWord shown={heroShown} progress={heroProgress} reduced={reduced} />

          <div className="hero-foot">
            <motion.div className="hero-actions" style={reduced ? undefined : { opacity: chromeOpacity }}>
              <Ticket shown={heroShown} reduced={reduced} />
            </motion.div>
            <Pto opacity={cueOpacity} />
          </div>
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
