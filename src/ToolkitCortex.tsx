import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useWebGLResilience } from './useWebGLResilience'
import { DevPerf } from './DevPerf'
import { Environment, Lightformer, MeshTransmissionMaterial } from '@react-three/drei'
import { Suspense, useMemo, useRef } from 'react'
import type { MutableRefObject } from 'react'
import type { MotionValue } from 'framer-motion'
import * as THREE from 'three'
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js'
import { TOOLKIT_CLUSTERS, TOOLKIT_TOOLS } from './toolkitData'
import { CAMERA, ICONS, LOGO_FIT, MIND_RADIUS, MISSING_ICON, RING_RADIUS, RING_TILT, fitFor, logoPoint, orbitClock } from './toolkitOrbit'
import { TOOLKIT_SCROLL_SVH, diveOf, driftOf, pullOf, returnOf } from './toolkitStory'
import { handAtToolkit, rippleFront, rippleLambda } from './gatherTiming'

/*
  THE ORBIT — the toolkit as real 3D brand logos revolving around a central
  sphere of refractive glass ("the mind").

  Each tool's official logo (from simple-icons) is parsed and EXTRUDED into a
  thick, bevelled 3D mesh in its own brand colour, then set on one of four
  tilted rings, one per group in toolkitData (languages, front end, 3D and
  motion, back end). The rings revolve on the shared orbit clock
  (toolkitOrbit.ts), so the flat drawing in the bridge before this section
  lines up with them exactly.

  The section's scroll (tp, see toolkitStory.ts) drifts the camera slowly
  round the orbit, then pulls the orbit into the glass and takes the camera in
  after it.
  The cursor knocks logos aside on desktop.
*/


const CLUSTER_COLORS = TOOLKIT_CLUSTERS.map((c) => new THREE.Color(c.accent))

// --- Orbital geometry (module-level, computed once) ----------------------

const RING_EULERS = RING_TILT.map(([x, y, z]) => new THREE.Euler(x, y, z))


// Shared temporaries so useFrame does no per-frame allocation.
const _pos = new THREE.Vector3()
const _pt: [number, number, number] = [0, 0, 0]
const _dir = new THREE.Vector3()
const _quat = new THREE.Quaternion()
const _ZAXIS = new THREE.Vector3(0, 0, 1)
const _screen = new THREE.Vector3()
const _right = new THREE.Vector3()
const _up = new THREE.Vector3()
const _push = new THREE.Vector3()

// Cursor-repulsion tuning: logos get bumped away when the pointer sweeps over
// them, then spring back. Kept SHORT so a knocked logo never wanders far from
// its orbit / the central glass sphere (and never drifts out to clip the
// section edge). The offset cap is further scaled by the aspect-fit factor at
// runtime, so on a narrow phone the wander is tiny.
const CURSOR_R = 0.72 // hover radius in aspect-corrected NDC (bigger = more sensitive)
const CURSOR_FORCE = 20 // shove strength
const SPRING_K = 17 // pull back to the orbit slot (lower = floatier, travels further)
const SPRING_DAMP = 3.6 // lower = more springy wobble before it settles
const MAX_OFFSET = 1.0 // how far a logo can be knocked (reined in — stays near the sphere)

// Aspect-fit: the orbit + mind are authored to fill a ~desktop-width frustum.
// On a narrower/portrait frame the horizontal world extent shrinks, so we scale
// the whole constellation DOWN to keep the outer ring (and every logo) inside
// the frame instead of overflowing/clipping. Never scales ABOVE 1, so desktop
// is pixel-for-pixel unchanged. DESIGN_WIDTH ≈ the world width at the orbit
// plane on desktop (fov 34, z 8.4).

// --- Extruded-logo geometry ---------------------------------------------

const geometryCache = new Map<string, THREE.BufferGeometry>()

// Fallback record so a slug missing from the ICONS map can't throw at render.

function buildLogoGeometry(pathStr: string): THREE.BufferGeometry {
  const cached = geometryCache.get(pathStr)
  if (cached) return cached

  // A malformed / self-intersecting SVG path can make ExtrudeGeometry throw
  // during triangulation. Since these logos are built inside render, an
  // uncaught throw here would blank the whole scene — so fall back to a simple
  // rounded slab for that one logo instead of taking everything down.
  let geometry: THREE.BufferGeometry
  try {
    const loader = new SVGLoader()
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${pathStr}"/></svg>`
    const parsed = loader.parse(svg)

    const shapes: THREE.Shape[] = []
    for (const p of parsed.paths) shapes.push(...SVGLoader.createShapes(p))
    if (!shapes.length) throw new Error('no shapes parsed from icon path')

    const extruded = new THREE.ExtrudeGeometry(shapes, {
      depth: 3,
      bevelEnabled: true,
      bevelThickness: 0.6,
      bevelSize: 0.35,
      bevelSegments: 2,
      curveSegments: 14,
    })
    // Centre, flip the SVG's Y-down axis, then normalise to a consistent size.
    extruded.center()
    extruded.applyMatrix4(new THREE.Matrix4().makeScale(1, -1, 1))
    extruded.computeVertexNormals()
    extruded.computeBoundingBox()
    const size = new THREE.Vector3()
    extruded.boundingBox!.getSize(size)
    const s = LOGO_FIT / Math.max(size.x || 1, size.y || 1)
    extruded.scale(s, s, s)
    geometry = extruded
  } catch (err) {
    console.error('[ToolkitCortex] failed to build logo geometry, using fallback', err)
    geometry = new THREE.BoxGeometry(LOGO_FIT * 0.8, LOGO_FIT * 0.8, 0.5)
  }

  geometryCache.set(pathStr, geometry)
  return geometry
}

// Brand colours are used as-is, except near-black logos (Next.js, Three.js,
// Rust) get lifted to a warm off-white so they read on the dark stage.
function displayColor(hex: string): THREE.Color {
  const c = new THREE.Color(`#${hex}`)
  const luma = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b
  if (luma < 0.16) return new THREE.Color('#efe9ff')
  return c
}

// --- One orbiting logo ---------------------------------------------------

function Logo({
  index,
  coarse,
  fit,
  progress,
}: {
  progress: MotionValue<number>
  index: number
  coarse: boolean
  fit: MutableRefObject<number>
}) {
  const tool = TOOLKIT_TOOLS[index]
  const icon = ICONS[tool.si] ?? MISSING_ICON

  const group = useRef<THREE.Group>(null)
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  const geometry = useMemo(() => buildLogoGeometry(icon.path), [icon.path])
  const color = useMemo(() => displayColor(icon.hex), [icon.hex])
  const seed = useMemo(() => Math.random() * 10, [])

  const scaleAmt = useRef(0.9)
  const emissiveAmt = useRef(0.3)
  const offset = useRef(new THREE.Vector3())
  const velocity = useRef(new THREE.Vector3())

  useFrame((state, delta) => {
    const g = group.current
    if (!g) return
    const dt = Math.min(delta, 0.05) // clamp so a tab-switch stutter can't fling logos
    const t = state.clock.elapsedTime
    const k = Math.min(1, dt * 6)

    // Orbit position: a point on the ring's tilted circle around the mind.
    // Slots are spaced evenly around the full ring by the lobe's logo count.
    // (on the shared orbit clock, so the bridge before this section can draw
    // the same orbit flat, logo for logo)
    logoPoint(index, orbitClock(), _pt)
    _pos.set(_pt[0], _pt[1], _pt[2])

    // Face the camera so the logo stays readable.
    _dir.copy(state.camera.position).sub(_pos).normalize()

    // --- Cursor push: if the pointer sweeps near this logo on screen, shove it
    // away in the camera plane; a spring pulls it back to its orbit slot. On
    // touch/coarse pointers this is skipped entirely — there's no real hover
    // cursor, and scroll-driven pointer values would otherwise knock logos
    // adrift from the sphere. ---
    const off = offset.current
    const vel = velocity.current
    const cam = state.camera
    if (!coarse) {
      _screen.copy(_pos).project(cam)
      if (_screen.z < 1) {
        const aspect = state.size.width / Math.max(1, state.size.height)
        const dx = (_screen.x - state.pointer.x) * aspect
        const dy = _screen.y - state.pointer.y
        const dist = Math.hypot(dx, dy)
        if (dist < CURSOR_R) {
          // eased falloff — a near-direct hit shoves much harder than a graze
          const n = 1 - dist / CURSOR_R
          const strength = n * n
          const inv = dist > 1e-4 ? 1 / dist : 0
          _right.setFromMatrixColumn(cam.matrixWorld, 0)
          _up.setFromMatrixColumn(cam.matrixWorld, 1)
          _push.copy(_right).multiplyScalar(dx * inv).addScaledVector(_up, dy * inv)
          vel.addScaledVector(_push, strength * CURSOR_FORCE * dt)
        }
      }
    }
    // spring back toward the slot + damping
    vel.addScaledVector(off, -SPRING_K * dt)
    vel.multiplyScalar(Math.max(0, 1 - SPRING_DAMP * dt))
    off.addScaledVector(vel, dt)
    // Cap the wander, tightened further on narrow frames (fit<1) so a knocked
    // logo can never drift far from the sphere or out to the section edge.
    const maxOff = MAX_OFFSET * fit.current
    if (off.lengthSq() > maxOff * maxOff) off.setLength(maxOff)
    _pos.add(off)
    // pulled into the glass at the end, spiralling as they go
    const tp = progress.get()
    const pull = pullOf(tp)
    if (pull > 0) {
      // spread evenly over the beat, not bunched at its end
      const q = pull
      const spin = q * 2.4
      const x = _pos.x
      const z = _pos.z
      _pos.x = (x * Math.cos(spin) - z * Math.sin(spin)) * (1 - q)
      _pos.z = (x * Math.sin(spin) + z * Math.cos(spin)) * (1 - q)
      _pos.y *= 1 - q
    }

    g.position.copy(_pos)
    _quat.setFromUnitVectors(_ZAXIS, _dir)
    g.quaternion.copy(_quat)
    // gentle idle sway so bevels catch the light
    g.rotateZ(Math.sin(t * 0.6 + seed) * 0.08)

    // The bridge's ripple: until its front reaches this logo the logo is flat
    // (the flat drawing above it), and as the front passes it swells to its
    // full depth, overshooting a little, with a flash of light. Worked out in
    // the same screen pixels as the flat drawing (GatherScene.tsx).
    const hand = handAtToolkit(tp, TOOLKIT_SCROLL_SVH)
    let depth = 1
    let flash = 0
    if (hand < 1) {
      const w = state.size.width
      const h = state.size.height
      _screen.copy(_pos).multiplyScalar(fit.current).project(cam)
      const d = Math.hypot((_screen.x * w) / 2, (_screen.y * h) / 2)
      const L = CAM_START.length()
      const T = Math.tan((CAMERA.fov * Math.PI) / 360)
      const Rw = MIND_RADIUS * fit.current
      const sphereR = (Rw / Math.sqrt(L * L - Rw * Rw) / T) * 0.5 * h
      const lam = rippleLambda(w, h)
      const v = Math.min(1, Math.max(0, (rippleFront(hand, sphereR, w, h) - d + lam * 0.5) / (lam * 2.4)))
      const c1 = 1.1
      depth = v <= 0 ? 0 : 1 + (c1 + 1) * Math.pow(v - 1, 3) + c1 * Math.pow(v - 1, 2) // ease out, past 1 and back
      flash = Math.sin(Math.PI * v)
    }

    const targetScale = 1 - pull
    const targetEmissive = 0.3
    scaleAmt.current = THREE.MathUtils.lerp(scaleAmt.current, targetScale, k)
    emissiveAmt.current = THREE.MathUtils.lerp(emissiveAmt.current, targetEmissive, k)
    g.scale.set(scaleAmt.current, scaleAmt.current, scaleAmt.current * Math.max(0.04, depth))
    if (mat.current) mat.current.emissiveIntensity = emissiveAmt.current + flash * 0.55
  })

  return (
    <group ref={group}>
      <mesh geometry={geometry}>
        <meshStandardMaterial
          ref={mat}
          color={color}
          emissive={color}
          emissiveIntensity={0.15}
          metalness={0.5}
          roughness={0.28}
          envMapIntensity={1.7}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  )
}

// --- Faint guide ring showing each orbit path ----------------------------

function RingGuide({ ring }: { ring: number }) {
  const accent = useMemo(() => CLUSTER_COLORS[ring], [ring])

  return (
    <group rotation={RING_EULERS[ring]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[RING_RADIUS[ring], 0.012, 8, 160]} />
        <meshBasicMaterial
          color={accent}
          transparent
          opacity={0.12}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  )
}

// --- The mind (central refractive glass + lattice) -----------------------


function Mind({ progress }: { progress: MotionValue<number> }) {
  const core = useRef<THREE.Group>(null)
  const coreMat = useRef<THREE.MeshBasicMaterial>(null)
  const coreMesh = useRef<THREE.Mesh>(null)
  const coreColor = useMemo(() => new THREE.Color('#e7b65c'), [])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    if (core.current) {
      core.current.rotation.y = t * 0.08
      core.current.rotation.x = Math.sin(t * 0.12) * 0.15
    }
    const tp = progress.get()
    const pull = pullOf(tp)
    if (coreMat.current) {
      coreMat.current.color.copy(coreColor)
      // slow breathing glow so the mind feels alive inside the glass; it
      // swells as the orbit is pulled into it
      coreMat.current.opacity = Math.min(1, 0.5 + Math.sin(t * 1.1) * 0.14 + pull * 0.45)
    }
    if (coreMesh.current) coreMesh.current.scale.setScalar(0.34 + pull * 0.3)
  })

  return (
    <group ref={core}>
      {/* outer refractive glass shell — smooth sphere, no facets */}
      <mesh>
        <sphereGeometry args={[1.15, 96, 96]} />
        <MeshTransmissionMaterial
          transmissionSampler
          backside={false}
          transmission={1}
          thickness={1.6}
          ior={1.4}
          roughness={0.06}
          chromaticAberration={0.05}
          anisotropy={0.2}
          distortion={0.12}
          distortionScale={0.25}
          temporalDistortion={0.06}
          color="#f4ecff"
          attenuationColor="#ffd9a0"
          attenuationDistance={2.4}
          envMapIntensity={1.5}
        />
      </mesh>
      {/* inner accent-lit spark the glass refracts — reads as "the mind" */}
      <mesh ref={coreMesh} scale={0.34}>
        <sphereGeometry args={[1, 32, 32]} />
        <meshBasicMaterial
          ref={coreMat}
          color="#e7b65c"
          transparent
          opacity={0.55}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
    </group>
  )
}

function AccentLight() {
  return <pointLight color="#e7b65c" position={[0, 1.5, 4.5]} intensity={40} distance={22} decay={2} />
}

// --- Camera: still while the bridge hands over (so the flat orbit lines up),
// then one slow swing round the orbit and up, back the other way, then
// into the glass. ----------
const DIVE_TO = new THREE.Vector3(0, 0.1, 1.85)
const CAM_START = new THREE.Vector3(...CAMERA.position)
const DRIFT_TURN = -0.62 // radians round the orbit over the first swing
const RETURN_TURN = 1.15 // and back the other way, past where it began
const DRIFT_RISE = 1.1
const RETURN_DROP = 0.5 // it comes a little way down as it swings back
const _drift = new THREE.Vector3()
function CameraRig({ progress }: { progress: MotionValue<number> }) {
  const cam = useThree((s) => s.camera)
  useFrame(() => {
    const tp = progress.get()
    const a = driftOf(tp) * DRIFT_TURN + returnOf(tp) * RETURN_TURN
    const rise = driftOf(tp) * DRIFT_RISE - returnOf(tp) * RETURN_DROP
    _drift.set(Math.sin(a) * CAM_START.z, CAM_START.y + rise, Math.cos(a) * CAM_START.z)
    const d = diveOf(tp)
    cam.position.copy(_drift).lerp(DIVE_TO, d * d * (3 - 2 * d))
    cam.lookAt(0, 0, 0)
  })
  return null
}

// --- Scene ---------------------------------------------------------------

function Scene({
  progress,
  coarse,
}: {
  progress: MotionValue<number>
  coarse: boolean
}) {
  // Aspect-fit scale for the whole constellation. Recomputed from the live
  // viewport width and applied to the root group each frame, so the outer ring
  // + every logo stay inside a narrow/portrait frame instead of clipping. The
  // ref is shared with each Logo so the wander cap scales down with it too.
  // (From the frame's shape at the resting camera distance, so the dive at the
  // end doesn't change it.)
  const size = useThree((s) => s.size)
  const widthAtOrbit = 2 * Math.tan((CAMERA.fov * Math.PI) / 360) * CAM_START.length() * (size.width / Math.max(1, size.height))
  const fit = useRef(fitFor(widthAtOrbit))
  const root = useRef<THREE.Group>(null)
  useFrame(() => {
    fit.current = fitFor(widthAtOrbit)
    if (root.current) root.current.scale.setScalar(fit.current)
  })

  return (
    <>
      <color attach="background" args={['#0a0810']} />
      <fog attach="fog" args={['#0a0810', 10, 26]} />

      <ambientLight intensity={0.55} color="#8a7aa0" />
      <directionalLight position={[4, 5, 6]} intensity={1.6} color="#ffe9c2" />
      <directionalLight position={[-6, -2, 2]} intensity={0.7} color="#8fb2ff" />
      <AccentLight />
      <CameraRig progress={progress} />

      <Environment resolution={coarse ? 128 : 256} frames={1}>
        <color attach="background" args={['#070510']} />
        <Lightformer form="rect" intensity={3} color="#fff0d6" scale={[10, 10, 1]} position={[0, 6, -9]} />
        <Lightformer form="ring" intensity={2.4} color="#9fd0ff" scale={[6, 6, 1]} position={[-9, 1, -3]} />
        <Lightformer form="circle" intensity={2.2} color="#ffb27a" scale={[6, 6, 1]} position={[9, -2, -3]} />
      </Environment>

      <group ref={root}>
        <Mind progress={progress} />
        {[0, 1, 2, 3].map((ring) => (
          <RingGuide key={ring} ring={ring} />
        ))}
        {TOOLKIT_TOOLS.map((_, index) => (
          <Logo key={index} index={index} coarse={coarse} fit={fit} progress={progress} />
        ))}
      </group>
    </>
  )
}

export default function ToolkitCortex({
  progress,
  coarse = false,
  active = true,
}: {
  progress: MotionValue<number>
  coarse?: boolean
  active?: boolean
}) {
  const { canvasKey, onCreated } = useWebGLResilience()
  return (
    <div className="toolkit-canvas" aria-hidden="true">
      <Canvas
        // Size from layout (offsetWidth/Height), not the transformed box, and
        // skip scroll re-measures: a CSS scale or blur on a wrapper must never
        // resize the drawing buffer and its render targets frame after frame.
        resize={{ scroll: false, offsetSize: true }}
        key={canvasKey}
        onCreated={onCreated}
        // Idle (demand) while off-screen so the orbiting-logos scene stops
        // consuming GPU when scrolled away.
        frameloop={active ? 'always' : 'demand'}
        dpr={[1, coarse ? 1.2 : 1.6]}
        camera={{ position: CAMERA.position, fov: CAMERA.fov }}
        gl={{ antialias: !coarse, powerPreference: 'high-performance' }}
      >
        <Suspense fallback={null}>
          <Scene progress={progress} coarse={coarse} />
        </Suspense>
        <DevPerf />
      </Canvas>
    </div>
  )
}
