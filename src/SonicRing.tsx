import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useWebGLResilience } from './useWebGLResilience'
import { DevPerf } from './DevPerf'
import { Environment, Lightformer, Preload } from '@react-three/drei'
import { Suspense, useMemo, useRef } from 'react'
import type { Ref } from 'react'
import { motion, useTransform, useVelocity, useSpring, cubicBezier } from 'framer-motion'
import { RING_LEAVE, RING_SLOT_SELECTOR, ringIntro } from './heroWord'
import type { MotionValue } from 'framer-motion'
import * as THREE from 'three'
import { TUNNEL, warpScrollTravel } from './warp'
import { WarmupProbe } from './WarmupProbe'
import { FramerClock } from './FramerClock'

/*
  Cinematic timeline, all driven by the pinned hero's scroll (heroProgress 0..1):

    0.00 -> 0.46  hands close in; ring waits small & centred, gentle spin
    0.46 -> 0.60  ring grows to a resting size; spin flashes then eases to a
                  flawless, face-on STOP (hole pointed at us)
    0.60 -> 0.72  holds a beat; the hole fades to matte black
    0.60 -> 0.80  we zoom INTO the hole (ring dives at the camera & engulfs)
    0.74 -> 0.94  warp: speeding stars, depth + trails driven by SCROLL
                  (fast scroll = long streaks, stop = the whole field rests)
    0.90 -> 1.00  a second ring approaches from deep down the tunnel
*/

const TOUCH = 0.46 // fingertips meet the ring's diameter (synced with App.tsx)
const STOP = 0.6 // ring has fully stopped, face-on
const BASE = 0.272 // small size while waiting in the finger gap
const REST = 0.92 // resting size once stopped (leaves a comfortable gap)

const SPIN_TURNS = 3 // full turns completed by the time it stops face-on
const IDLE_TURNS = 0.5 // gentle extra idle rotation at the very start, fades out

// World-space spot where the ring WAITS while the fingertips close in. This is
// the clasp point sitting right between the two touching index fingers, displaced
// slightly top-right to seat cleanly in the finger grip. Ring re-centres to origin by STOP.
const RING_WAIT_X = 0.365
const RING_WAIT_Y = 0.27

const flash = cubicBezier(0.7, 0, 0.3, 1)
const ease = cubicBezier(0.4, 0, 0.2, 1)

// Aspect-fit: the ring is authored to sit correctly in a ~desktop-width frame.
// On a narrow/portrait phone the horizontal world extent shrinks, so we scale
// the ring DOWN to keep its full diameter inside the frame (and inside the
// fingertip gap) instead of overflowing the sides. Never above 1, so desktop is
// unchanged. DESIGN_WIDTH ≈ the world width at the ring plane on desktop
// (fov 30, z 6, ~16:9).
const DESIGN_WIDTH = 5.4
const MIN_FIT = 0.5
const fitFor = (viewportWidth: number) => THREE.MathUtils.clamp(viewportWidth / DESIGN_WIDTH, MIN_FIT, 1)

// Smootherstep: 6a^5 - 15a^4 + 10a^3. Value AND velocity are zero at both
// ends, so a rotation built on it accelerates and decelerates with no snap.
const smoother = (a: number) => a * a * a * (a * (a * 6 - 15) + 10)

// The gold Sonic ring the hands present (the ENTRY ring). The exit ring is a
// wholly separate object in SonicExitRing.tsx.
function RingMesh({ matRef }: { matRef: Ref<THREE.MeshStandardMaterial> }) {
  return (
    <mesh>
      <torusGeometry args={[1, 0.16, 40, 180]} />
      <meshStandardMaterial
        ref={matRef}
        color="#ffca2b"
        emissive="#8a5200"
        emissiveIntensity={0.35}
        metalness={1}
        roughness={0.14}
        envMapIntensity={2}
      />
    </mesh>
  )
}

function Ring({ progress }: { progress: MotionValue<number> }) {
  const group = useRef<THREE.Group>(null)
  const spinner = useRef<THREE.Group>(null)
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  const wrapRef = useRef<Element | null>(null)
  const slotRef = useRef<Element | null>(null)
  const { camera, size, viewport } = useThree()

  // Grow small -> rest, then blow up as we dive into the hole.
  const scale = useTransform(
    progress,
    [TOUCH, STOP, STOP + 0.2],
    [BASE, REST, REST * 11],
    { ease },
  )
  // Dive toward the camera during the zoom-in.
  const posZ = useTransform(progress, [STOP, STOP + 0.2], [0, 5.2], { clamp: true, ease: flash })
  // Fade the gold band out as the hole engulfs the view.
  const fade = useTransform(progress, [STOP + 0.12, STOP + 0.2], [1, 0], { clamp: true })

  useFrame((state) => {
    const p = progress.get()
    // a = normalised progress across the whole pre-stop stretch.
    const a = THREE.MathUtils.clamp(p / STOP, 0, 1)

    if (spinner.current) {
      // Rotation is a PURE function of progress, so it never overshoots and
      // never has to correct backward (no snap). Because smootherstep ends at
      // exactly SPIN_TURNS full turns with zero velocity, the ring glides to a
      // dead, perfectly face-on stop. The idle term adds a gentle turn at the
      // very start and fades to nothing (and zero velocity) by the stop.
      const s = smoother(a)
      const idle = IDLE_TURNS * a * (1 - s)
      // In the word it breathes a little, and spins up as it arrives.
      const rest = 1 - THREE.MathUtils.smoothstep(p, RING_LEAVE[0], RING_LEAVE[1])
      const sway = Math.sin(state.clock.elapsedTime * 0.9) * 0.32 * rest
      const arrive = (1 - ringIntro.value) * Math.PI * 3
      spinner.current.rotation.y = (SPIN_TURNS * s + idle) * Math.PI * 2 + sway + arrive
      // Relax the tilt to near-flat so the hole faces us cleanly on stop.
      const settle = THREE.MathUtils.smoothstep(a, 0.8, 1)
      spinner.current.rotation.x = THREE.MathUtils.lerp(0.34, 0.06, settle)
    }

    if (!wrapRef.current && typeof document !== 'undefined') {
      wrapRef.current = document.querySelector('.hero-hands-wrap')
    }

    let claspX = RING_WAIT_X
    let claspY = RING_WAIT_Y

    if (wrapRef.current) {
      const rect = wrapRef.current.getBoundingClientRect()
      // Clasp midpoint between the two index fingers at touch (0.46)
      // Displaced slightly top-right to nestle naturally between the fingertips:
      // Width: 43.8% -> 45.2% (shifted further right)
      // Height: 44.102% -> 42.6% (subtly top / up)
      const screenX = rect.left + rect.width * 0.452
      const screenY = rect.top + rect.height * 0.426

      const ndcX = (screenX / size.width) * 2 - 1
      const ndcY = -(screenY / size.height) * 2 + 1

      const persCam = camera as THREE.PerspectiveCamera
      const vFovRad = (persCam.fov * Math.PI) / 180
      const halfHeightWorld = Math.tan(vFovRad / 2) * camera.position.z
      const halfWidthWorld = halfHeightWorld * (size.width / size.height)

      claspX = ndcX * halfWidthWorld
      claspY = ndcY * halfHeightWorld
    }

    if (!slotRef.current && typeof document !== 'undefined') {
      slotRef.current = document.querySelector(RING_SLOT_SELECTOR)
    }

    if (group.current) {
      // Aspect-fit keeps the ring inside a narrow/portrait frame; it multiplies
      // the animated scale so the grow + dive-blowup stay proportional.
      let sNow = scale.get() * fitFor(viewport.width)

      // Waits at the clasp point (centered between fingertips) then smoothly
      // drifts to dead centre (0, 0) by STOP so the dive & warp stay centered.
      const t = THREE.MathUtils.clamp((p - TOUCH) / (STOP - TOUCH), 0, 1)
      const driftEase = ease(t)
      let curX = THREE.MathUtils.lerp(claspX, 0, driftEase)
      let curY = THREE.MathUtils.lerp(claspY, 0, driftEase)

      // Before that it is the second O of PORTFOLIO: it sits in its slot in
      // the word, sized to the letters, and leaves for the fingertips over
      // RING_LEAVE while the other letters are thrown clear.
      const slot = slotRef.current?.getBoundingClientRect()
      if (slot && slot.width > 0 && p < RING_LEAVE[1]) {
        const persCam = camera as THREE.PerspectiveCamera
        const halfH = Math.tan((persCam.fov * Math.PI) / 360) * camera.position.z
        const halfW = halfH * (size.width / size.height)
        const sx = (((slot.left + slot.width / 2) / size.width) * 2 - 1) * halfW
        const sy = (-((slot.top + slot.height / 2) / size.height) * 2 + 1) * halfH
        // Outer diameter of the torus is 2.32 at scale 1.
        const slotScale = ((Math.min(slot.width, slot.height) * 0.94) / size.height) * 2 * halfH / 2.32
        const leave = smoother(THREE.MathUtils.clamp((p - RING_LEAVE[0]) / (RING_LEAVE[1] - RING_LEAVE[0]), 0, 1))
        const intro = THREE.MathUtils.lerp(ringIntro.value, 1, leave)
        // Thrown up and over on its way, not slid.
        const arc = Math.sin(leave * Math.PI) * halfH * 0.18
        curX = THREE.MathUtils.lerp(sx, claspX, leave)
        curY = THREE.MathUtils.lerp(sy, claspY, leave) + arc
        sNow = THREE.MathUtils.lerp(slotScale, sNow, leave) * Math.max(0.001, intro)
      }

      group.current.scale.setScalar(sNow)
      group.current.position.set(curX, curY, posZ.get())
    }
    if (mat.current) {
      mat.current.opacity = fade.get()
      mat.current.transparent = true
    }
  })

  return (
    <group ref={group} position={[RING_WAIT_X, RING_WAIT_Y, 0]} scale={BASE}>
      <group ref={spinner} rotation={[0.34, 0, 0]}>
        <RingMesh matRef={mat} />
      </group>
    </group>
  )
}

// Matte black disc that fills the hole as we plunge in — the darkness we
// warp through.
function Hole({ progress }: { progress: MotionValue<number> }) {
  const mat = useRef<THREE.MeshBasicMaterial>(null)
  // Darkens fast so the matte void is already black by the time the warp field
  // fades in (WARP_IN), giving the stars a black backdrop from the first scroll.
  const dark = useTransform(progress, [STOP, STOP + 0.06], [0, 1], { clamp: true, ease })

  useFrame(() => {
    if (mat.current) mat.current.opacity = dark.get()
  })

  return (
    <mesh position={[0, 0, -6]}>
      <circleGeometry args={[40, 48]} />
      {/* Pure --ink so the black we punch into matches the manifesto exactly. */}
      <meshBasicMaterial ref={mat} color="#050505" transparent opacity={0} depthWrite={false} />
    </mesh>
  )
}

const STAR_COUNT = 1600
// Corridor geometry (TUNNEL, WARP_WRAPS) and the depth-travel origin
// (WARP_ANCHOR) are shared with the encounter layer via ./warp so both fields
// move through the identical space at the identical, purely scroll-driven speed.

// The warp opens the instant we plunge into the hole (STOP + 0.04) rather than
// waiting until we're deep in it — so the field is already there for the first
// few scrolls after the ring, no dead gap.
const WARP_IN = STOP + 0.04 // 0.64 — stars begin appearing
const WARP_FULL = STOP + 0.1 // 0.70 — field at full brightness

// The streak every star keeps once the scroll is at rest, so a stopped field
// reads as calm, softly elongated points rather than retracting to hard dots.
const REST_TRAIL = 0.55

// The star corridor runs BEHIND_LENS units past the camera before it wraps, so
// a star is recycled only once it is well behind you. Scrolling back up runs the
// stream in reverse, and stars then re-enter from behind the lens, as they would
// in real reverse travel. Before, the wrap point was the lens itself, so every
// reversed frame dropped a batch of full-length streaks right in front of the
// camera out of nowhere. That was the flicker reversing through the warp. It
// must exceed the longest trail plus the most travel one fast frame can cover.
const BEHIND_LENS = 16
// Far end: stars fade in over this depth, so arriving there is never a pop.
const FADE_FAR = 18

// Speeding-stars warp. Depth is a PURE function of scroll progress: scrolling
// flings you forward, stopping brings the whole field to rest on the same frame
// as the encounter craft (no ambient coast). Trail length rides scroll VELOCITY
// (fast scroll = long streaks) on top of the resting baseline, easing back
// gracefully to REST_TRAIL instead of snapping shut.
function Warp({ progress }: { progress: MotionValue<number> }) {
  const lines = useRef<THREE.LineSegments>(null)
  const mat = useRef<THREE.LineBasicMaterial>(null)

  // Stars stream in the moment the hole opens and keep flying through the long
  // corridor, then fade OUT over a wider window into the punch-through so the
  // dissolve reads as gliding to a stop rather than a hard cut.
  const active = useTransform(progress, [WARP_IN, WARP_FULL, 0.94, 0.975], [0, 1, 1, 0], { clamp: true })
  // Smoothed absolute scroll velocity -> trail length. A soft, well-damped
  // spring so streaks ease down to the resting baseline instead of snapping.
  const velocity = useVelocity(progress)
  const smoothVel = useSpring(velocity, { stiffness: 55, damping: 28, mass: 0.9 })

  // Fixed x/y per star; z is derived every frame from scroll progress alone.
  const seed = useMemo(() => {
    const s = new Float32Array(STAR_COUNT * 3)
    for (let i = 0; i < STAR_COUNT; i++) {
      const r = 0.25 + Math.random() * 7
      const a = Math.random() * Math.PI * 2
      s[i * 3] = Math.cos(a) * r
      s[i * 3 + 1] = Math.sin(a) * r
      s[i * 3 + 2] = Math.random() * TUNNEL // base depth offset
    }
    return s
  }, [])

  // Two vertices per star (head + tail) for the trail segment.
  const positions = useMemo(() => new Float32Array(STAR_COUNT * 6), [])
  // Per-vertex brightness. The lines blend additively, so a dimmer colour is a
  // more transparent star. Used to fade stars in at the far end.
  const colors = useMemo(() => new Float32Array(STAR_COUNT * 6), [])

  useFrame(() => {
    const a = active.get()
    if (mat.current) mat.current.opacity = a

    if (lines.current && a > 0.001) {
      const p = progress.get()
      // Depth flown down the corridor — pure scroll, shared with the encounter
      // layer so stars and craft rest together the instant scrolling stops.
      const travel = warpScrollTravel(p)
      // Streak = resting baseline + eased scroll-velocity contribution.
      const trail = THREE.MathUtils.clamp(Math.abs(smoothVel.get()) * 26 + REST_TRAIL, REST_TRAIL, 7)
      const arr = positions

      for (let i = 0; i < STAR_COUNT; i++) {
        const x = seed[i * 3]
        const y = seed[i * 3 + 1]
        // Wrap through the tunnel so the stream is endless as we scroll. A true
        // (always positive) modulo: travel is negative just before the anchor,
        // and JS % keeps the sign, which dropped those stars a whole tunnel back.
        const wrapped = (((seed[i * 3 + 2] + travel) % TUNNEL) + TUNNEL) % TUNNEL
        const z = wrapped - TUNNEL + 6 + BEHIND_LENS
        const glow = THREE.MathUtils.smoothstep(wrapped, 0, FADE_FAR)
        const h = i * 6
        arr[h] = x
        arr[h + 1] = y
        arr[h + 2] = z // head (nearer camera)
        arr[h + 3] = x
        arr[h + 4] = y
        arr[h + 5] = z - trail // tail (streaks back)
        colors[h] = colors[h + 1] = colors[h + 2] = glow
        colors[h + 3] = colors[h + 4] = colors[h + 5] = glow
      }
      lines.current.geometry.attributes.position.needsUpdate = true
      lines.current.geometry.attributes.color.needsUpdate = true
    }
  })

  return (
    <lineSegments ref={lines}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <lineBasicMaterial
        ref={mat}
        vertexColors
        color="#eaf2ff"
        transparent
        opacity={0}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </lineSegments>
  )
}

export default function SonicRing({ progress, active = true, lowPower = false }: { progress: MotionValue<number>; active?: boolean; lowPower?: boolean }) {
  const { canvasKey, onCreated } = useWebGLResilience()
  // The layer leaves with the dive: everything on it is spent by 0.975, and it
  // is fully gone by the time the hero hands over to the manifesto. Tying the
  // wrapper to progress also hides whatever frame the canvas last drew if its
  // render loop is idled mid-sequence.
  const layerOpacity = useTransform(progress, [0.975, 0.985], [1, 0], { clamp: true })
  return (
    <motion.div className="hero-ring-canvas" aria-hidden="true" style={{ opacity: layerOpacity }}>
      <Canvas
        // Size from layout (offsetWidth/Height), not the transformed box, and
        // skip scroll re-measures: a CSS scale or blur on a wrapper must never
        // resize the drawing buffer and its render targets frame after frame.
        resize={{ scroll: false, offsetSize: true }}
        key={canvasKey}
        onCreated={onCreated}
        frameloop="never"
        dpr={[1, lowPower ? 1.3 : 1.7]}
        camera={{ position: [0, 0, 6], fov: 30 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <FramerClock active={active} />
        <ambientLight intensity={0.35} />
        <directionalLight position={[3, 4, 5]} intensity={0.9} color="#fff4d8" />
        <Suspense fallback={null}>
          <Hole progress={progress} />
          <Warp progress={progress} />
          <Ring progress={progress} />
          <Environment resolution={256}>
            <Lightformer form="rect" intensity={4} color="#ffe6a6" position={[-4, 3, 4]} scale={[6, 9, 1]} />
            <Lightformer form="rect" intensity={1.6} color="#9db9d4" position={[5, -2, 3]} scale={[6, 9, 1]} />
            <Lightformer form="ring" intensity={2.8} color="#ffffff" position={[0, 4, -5]} scale={4} />
            <Lightformer form="rect" intensity={0.6} color="#ffffff" position={[0, 0, 8]} scale={[14, 14, 1]} />
          </Environment>
          <Preload all />
          <WarmupProbe />
        </Suspense>
        <DevPerf />
      </Canvas>
    </motion.div>
  )
}
