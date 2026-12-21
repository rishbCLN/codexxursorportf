import { Canvas, useFrame } from '@react-three/fiber'
import { useWebGLResilience } from './useWebGLResilience'
import { DevPerf } from './DevPerf'
import { Environment, Lightformer, Float, Preload } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette, N8AO } from '@react-three/postprocessing'
import { Suspense, useRef, useEffect } from 'react'
import { motion, useTransform } from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import * as THREE from 'three'
import { CAM_Z, WARP_FOV, TUNNEL, warpScrollTravel } from './warp'
import { WarmupProbe } from './WarmupProbe'
import { FramerClock } from './FramerClock'
import { Comet, Crystal, Giant, Molten, Singularity } from './warpBodies'

/* ---------------------------------------------------------------------------
   WARP FIELD — the deep-space encounters you drift past inside the warp.

   Five worlds, built in ./warpBodies: a molten world, a quartz geode, a
   comet, a ringed giant and a black hole. Each is a lit, shadowed solid with
   real material response and a motion of its own.

   Every body renders CRISP at every depth — there is NO depth-of-field blur.
   The more real dimensionality we build into a body, the more we want it razor
   sharp so that geometry reads. Bodies still appear "into existence" from a
   great distance rather than popping in, but the emergence is carried by the
   corridor haze (fog) + an opacity fade-up — not a focus pull.

   Depth is a PURE, DETERMINISTIC function of the hero scroll (no wall-clock
   drift): every body is anchored at a FIXED MILESTONE COORDINATE down the
   corridor, so it sits at the exact same place every time you reach a given
   scroll position — a landmark rendered ahead of you like level geometry in a
   game, never a random fly-in. As you warp forward you approach each milestone,
   it FADES UP out of the far haze, resolves into crisp focus, and — because it
   holds a real off-axis (x, y) — naturally swings out and glides PAST YOUR SIDE
   rather than being flung down the optical axis at your face. Framer MotionValue
   drives the focus + layer fade.
--------------------------------------------------------------------------- */

// Warp travel window these encounters live in (after the ring dive opens the
// hole ~0.70, before the exit ring takes over ~0.88).
const FIELD_IN = 0.7
const FIELD_OUT = 0.885

// The craft are NOT hand-animated on a per-object timeline. They are real bodies
// parked at fixed milestone coordinates down the SAME corridor the stars stream
// through, and the SAME warpScrollTravel() (shared via ./warp) flies the observer
// past them. So an encounter's apparent size, focus, screen position and parallax
// are pure consequences of its true (x, y, z) relative to the camera at the
// current scroll — exactly like the stars. It shares the space, never pasted on.

// Cull bounds in world z. Beyond FAR_CULL a body is lost in the corridor haze;
// past NEAR_CULL it's behind the camera. Between, it's simply rendered by the
// perspective camera at its true depth — no visibility tricks.
const FAR_CULL = CAM_Z - TUNNEL - 6 // ≈ -70
const NEAR_CULL = CAM_Z + 2 // ≈ 8

// Depth (world units, measured up from FAR_CULL) over which a body FADES UP out
// of the corridor haze as we approach it, so it materialises from distance
// instead of popping into frame.
const REVEAL_DEPTH = 18

// GPU WARM-UP. At rest (scroll 0, still behind the loader) only the nearest
// craft is inside the cull window; the other four never render, so their
// geometry upload + shadow-depth program variants + N8AO/Bloom passes are all
// deferred to the FIRST scroll into the warp — a visible hitch exactly when the
// encounters should be gliding in smoothly. For this many rendered frames each
// craft is instead forced visible in a near, in-frustum depth band so it fully
// rasterises, casts/receives its shadow and runs the composer once. The whole
// canvas is CSS opacity:0 at this scroll, so none of it is ever seen — it only
// primes the GPU. WarmupProbe reports the canvas "ready" only AFTER this sweep.
const WARM_FRAMES = 16

type Craft = 'molten' | 'crystal' | 'comet' | 'giant' | 'singularity'

type Encounter = {
  kind: Craft
  // Fixed MILESTONE COORDINATE in the corridor: [x, y, zBase]. x/y are the real
  // off-axis offset (world units) the body holds forever — small enough to be
  // framed nicely off-centre when it resolves at the focus plane, big enough that
  // as it closes on the lens it swings out and glides PAST YOUR SIDE (never down
  // the axis into your face). zBase is its birth depth; rendered z = zBase +
  // travel(scroll), so bigger magnitude = you reach it LATER in the warp.
  pos: [number, number, number]
  scale: number
  tilt: [number, number, number]
  spin: number // ambient spin speed (rad/s)
}

// Five worlds at five fixed milestones, scattered round the clock so each
// passes a different side of you, and staggered in depth so they arrive one
// after another: a molten world, a quartz geode, a comet, a ringed giant, and
// last, just before the exit, a black hole.
const ENCOUNTERS: Encounter[] = [
  { kind: 'molten', pos: [-1.55, 0.95, -52], scale: 1.0, tilt: [0.3, -0.4, 0.2], spin: 0.08 },
  { kind: 'crystal', pos: [1.6, -0.6, -74], scale: 1.0, tilt: [0.25, 0.4, -0.15], spin: 0.16 },
  { kind: 'comet', pos: [-1.3, -1.05, -96], scale: 1.0, tilt: [0, 0, 0], spin: 0 },
  { kind: 'giant', pos: [1.85, 1.0, -118], scale: 1.15, tilt: [0.1, 0.3, 0], spin: 0.02 },
  { kind: 'singularity', pos: [-1.75, 0.25, -142], scale: 1.0, tilt: [0.05, 0.2, 0], spin: 0.03 },
]

/* ----- one flying encounter ---------------------------------------------- */

function FlyBy({
  enc,
  index,
  progress,
}: {
  enc: Encounter
  index: number
  progress: MotionValue<number>
}) {
  const group = useRef<THREE.Group>(null)
  const spinner = useRef<THREE.Group>(null)
  const clock = useRef(Math.random() * 100)
  // Counts the GPU warm-up frames this craft has been force-rendered for (see
  // WARM_FRAMES). Once it's had its warm frames, normal scroll-driven culling
  // takes over for the rest of the session.
  const warm = useRef(0)
  // Every material on the craft, so we can fade the whole body UP out of the far
  // corridor haze as it streams in (and hard-restore full opacity for its hero
  // beat, so the in-focus pass is a perfect solid, never a ghost).
  const mats = useRef<THREE.Material[]>([])
  const keepTransparent = useRef(new Set<THREE.Material>())
  const baseOpacity = useRef(new Map<THREE.Material, number>())

  // Every sub-mesh of the craft casts AND receives, so a body self-shadows (wing
  // over fuselage, dish over bus) and neighbouring craft shadow each other —
  // they're lit as solids sharing one space, not flat cutouts pasted on.
  useEffect(() => {
    const g = group.current
    if (!g) return
    const found: THREE.Material[] = []
    g.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) {
        m.castShadow = true
        m.receiveShadow = true
        const mm = m.material as THREE.Material | THREE.Material[]
        ;(Array.isArray(mm) ? mm : [mm]).forEach((mat) => {
          found.push(mat)
          if (mat.transparent) {
            keepTransparent.current.add(mat)
            baseOpacity.current.set(mat, mat.opacity)
          }
        })
      }
    })
    mats.current = found
  }, [])

  useFrame((_state, delta) => {
    clock.current += delta
    const g = group.current
    if (!g) return

    // ── GPU WARM-UP SWEEP ────────────────────────────────────────────────
    // For the first WARM_FRAMES rendered frames, ignore culling and park the
    // craft in a near, in-frustum depth band (pulled toward centre so the whole
    // body — wings, truss, arrays — rasterises, never edge-clipped). This forces
    // its geometry upload, shadow-depth program compile and composer passes to
    // happen NOW, behind the opacity:0 canvas, instead of hitching on the first
    // real scroll into the warp. Fully opaque so it takes the solid render path.
    if (warm.current < WARM_FRAMES) {
      warm.current += 1
      g.visible = true
      g.position.set(enc.pos[0] * 0.5, enc.pos[1] * 0.5, -9 - index * 1.3)
      for (let i = 0; i < mats.current.length; i++) {
        const mat = mats.current[i]
        if ((mat as THREE.ShaderMaterial).uniforms?.uOpacity || keepTransparent.current.has(mat)) continue
        mat.transparent = false
        mat.opacity = 1
      }
      if (spinner.current) {
        spinner.current.rotation.set(enc.tilt[0], enc.tilt[1], enc.tilt[2])
      }
      return
    }

    const p = progress.get()

    // Fixed milestone coordinate, flown toward the lens by the shared scroll field.
    // (x, y) never change — the body is pinned in space; only z advances with the
    // warp. So it sits at the EXACT same place every time you reach progress p:
    // deterministic, and it swings out to pass your side purely from perspective.
    const [mx, my, zBase] = enc.pos
    const z = zBase + warpScrollTravel(p)

    // Cull only when genuinely lost in the far haze or already behind the lens.
    if (z < FAR_CULL || z > NEAR_CULL) {
      g.visible = false
      return
    }
    g.visible = true
    g.position.set(mx, my, z)

    // FADE UP out of the haze across the first REVEAL_DEPTH units past the draw
    // distance, so the body materialises from the void instead of popping in.
    // Below full reveal it's transparent (sorting errors lost in fog); once fully
    // in, we restore opaque solidity for the crisp hero beat.
    const reveal = THREE.MathUtils.smoothstep(z, FAR_CULL, FAR_CULL + REVEAL_DEPTH)
    const revealing = reveal < 0.999
    for (let i = 0; i < mats.current.length; i++) {
      const mat = mats.current[i]
      const u = (mat as THREE.ShaderMaterial).uniforms
      if (u?.uOpacity) {
        // Additive shader layers (atmosphere, accretion disk) fade through
        // their own uniform and stay in the transparent pass.
        u.uOpacity.value = reveal
        continue
      }
      // Glass, rings and other see-through parts keep their transparency.
      if (keepTransparent.current.has(mat)) {
        mat.opacity = reveal * (baseOpacity.current.get(mat) ?? 1)
        continue
      }
      mat.transparent = revealing
      mat.opacity = reveal
    }

    // Ambient spin (keeps a body alive even when the scroll is still). All actual
    // travel/parallax comes from the fixed coordinate + scroll — no faked motion.
    if (spinner.current) {
      spinner.current.rotation.x = enc.tilt[0] + clock.current * enc.spin * 0.4
      spinner.current.rotation.y = enc.tilt[1] + clock.current * enc.spin
      spinner.current.rotation.z = enc.tilt[2]
    }
  })

  return (
    <group ref={group} scale={enc.scale} visible={false}>
      <Float speed={0.8} rotationIntensity={0.1} floatIntensity={0.14}>
        <group ref={spinner} rotation={enc.tilt}>
          {enc.kind === 'molten' && <Molten />}
          {enc.kind === 'crystal' && <Crystal />}
          {enc.kind === 'comet' && <Comet />}
          {enc.kind === 'giant' && <Giant />}
          {enc.kind === 'singularity' && <Singularity />}
        </group>
      </Float>
    </group>
  )
}

/* ----- scene + post ------------------------------------------------------- */

function FieldScene({ progress }: { progress: MotionValue<number> }) {
  return (
    <>
      {/* Corridor haze: distant bodies dissolve into the void and RESOLVE out of
          it as they approach — they emerge from real distance, never pop in. */}
      <fogExp2 attach="fog" args={['#05060c', 0.017]} />

      {/* One coherent rig, mirrored from the star canvas so every body is lit &
          reflects the SAME surroundings. Warm key (throws the shadows) + cool
          fill + a cold rim from DOWN THE CORRIDOR (the direction we fly toward),
          so leading edges catch a consistent warp-core glow as they approach. */}
      <ambientLight intensity={0.09} />
      <directionalLight
        position={[5, 4.5, 3]}
        intensity={1.9}
        color="#fff1cf"
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-camera-near={0.1}
        shadow-camera-far={90}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
        shadow-bias={-0.0003}
        shadow-normalBias={0.025}
      />
      <directionalLight position={[-4, -2, -3]} intensity={0.35} color="#7ea2c4" />
      <directionalLight position={[0, 0.5, -9]} intensity={0.7} color="#bcd4ff" />

      {ENCOUNTERS.map((enc, i) => (
        <FlyBy key={i} enc={enc} index={i} progress={progress} />
      ))}

      <Environment resolution={256}>
        <Lightformer form="rect" intensity={4} color="#ffe6a6" position={[-4, 3, 4]} scale={[6, 9, 1]} />
        <Lightformer form="rect" intensity={1.6} color="#9db9d4" position={[5, -2, 3]} scale={[6, 9, 1]} />
        <Lightformer form="ring" intensity={2.8} color="#ffffff" position={[0, 4, -5]} scale={4} />
        <Lightformer form="rect" intensity={0.6} color="#ffffff" position={[0, 0, 8]} scale={[14, 14, 1]} />
      </Environment>

      <EffectComposer enableNormalPass={false} multisampling={2}>
        {/* Contact/crevice ambient occlusion — the single biggest "solid, not a
            toy" cue: it darkens where wing meets fuselage, under the OMS pods,
            inside the dish, so parts read as one machined body instead of loose
            floating primitives. With the depth-of-field blur removed, this crisp
            contact shading now carries the whole 3D-solidity read. */}
        <N8AO aoRadius={0.55} intensity={4.2} distanceFalloff={1.0} quality="high" color="#05060c" halfRes />
        <Bloom intensity={0.4} luminanceThreshold={0.85} luminanceSmoothing={0.3} mipmapBlur radius={0.6} />
        <Vignette eskil={false} offset={0.25} darkness={0.42} />
      </EffectComposer>
    </>
  )
}

export default function WarpField({ progress, active = true, lowPower = false }: { progress: MotionValue<number>; active?: boolean; lowPower?: boolean }) {
  // The whole layer only exists during the warp window (fades in as we enter
  // the corridor, out before the exit ring). Cheap CSS-level gate on the whole
  // canvas so we're not compositing a full post-pipeline over the hero.
  const opacity = useTransform(progress, [FIELD_IN - 0.02, FIELD_IN + 0.03, FIELD_OUT - 0.02, FIELD_OUT], [0, 1, 1, 0], {
    clamp: true,
  })

  const { canvasKey, onCreated } = useWebGLResilience()

  return (
    <motion.div className="hero-warp-canvas" aria-hidden="true" style={{ opacity }}>
      <Canvas
        // Size from layout (offsetWidth/Height), not the transformed box, and
        // skip scroll re-measures: a CSS scale or blur on a wrapper must never
        // resize the drawing buffer and its render targets frame after frame.
        resize={{ scroll: false, offsetSize: true }}
        key={canvasKey}
        onCreated={onCreated}
        shadows
        frameloop="never"
        dpr={[1, lowPower ? 1.3 : 1.7]}
        camera={{ position: [0, 0, CAM_Z], fov: WARP_FOV }}
        gl={{ antialias: false, alpha: true, powerPreference: 'high-performance' }}
      >
        <FramerClock active={active} />
        <Suspense fallback={null}>
          <FieldScene progress={progress} />
          <Preload all />
          {/* Report ready only AFTER the warm-up sweep (WARM_FRAMES) has run all
              five craft through the shadow + composer paths, so the loader never
              lifts onto a warp that still has to compile on the first scroll. */}
          <WarmupProbe frames={WARM_FRAMES + 6} />
        </Suspense>
        <DevPerf />
      </Canvas>
    </motion.div>
  )
}
