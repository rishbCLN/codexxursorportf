import { Canvas, useFrame } from '@react-three/fiber'
import { useWebGLResilience } from './useWebGLResilience'
import { DevPerf } from './DevPerf'
import { Environment, Lightformer, RoundedBox, Preload } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette, N8AO } from '@react-three/postprocessing'
import { Suspense, useMemo, useRef, useEffect } from 'react'
import type { MutableRefObject } from 'react'
import { motion, useTransform } from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import * as THREE from 'three'
import { CAM_Z, WARP_FOV, TUNNEL, warpScrollTravel } from './warp'
import { gallery } from './content'
import type { GalleryItem } from './content'
import { WarmupProbe } from './WarmupProbe'
import { FramerClock } from './FramerClock'

/* ---------------------------------------------------------------------------
   WARP FIELD — the gallery you drift past inside the warp.

   Ten exhibits down the corridor, taking turns: a framed picture (a photo, an
   achievement; the slots live in `gallery` in content.ts) and a spacecraft.
   The frames swing round to face you, carry a gold hairline and a caption, and
   peel off past the edge of the screen the same way the craft do.

   Instead of abstract slapped-on shapes, these are five real, purpose-built and
   visually DISTINCT craft: a communications SATELLITE (foil bus + solar wings +
   dish), a winged SHUTTLE orbiter, a crew CAPSULE (gumdrop command module + heat
   shield + service module), a deep-space PROBE (Voyager-style dish, bus, RTG boom,
   magnetometer mast) and a modular space STATION (pressurised modules + truss +
   solar arrays). Each is highly detailed (PBR metal/foil, env reflections,
   procedural normal/roughness) — not low-poly.

   Every craft renders CRISP at every depth — there is NO depth-of-field blur.
   The more real dimensionality we build into a body, the more we want it razor
   sharp so that geometry reads. Bodies still appear "into existence" from a
   great distance rather than popping in, but the emergence is carried by the
   corridor haze (fog) + an opacity fade-up — not a focus pull.

   Depth is a PURE, DETERMINISTIC function of the hero scroll, so a given scroll
   position always looks the same. Each craft is choreographed in three acts,
   all driven by its depth:

   1. ARRIVAL: it fades up out of the corridor haze turned partly away, its
      running lights switch on one by one (red, green, then the white strobe),
      and it eases round into its best three-quarter angle, slowing as it
      settles onto a third of the frame.
   2. HERO BEAT: at HERO_DIST from the lens a hairline draws out from it and a
      small caption types on (index, name, role).
   3. EXIT: the caption retracts, then the craft keeps turning the same way and
      peels off past the edge of the frame, fading before the lens can slice it.

   Lanes are fractions of the frame, converted against the live aspect ratio,
   so phones get the same composition with the craft scaled to fit. Depths sit
   between the gold gates so a hoop never cuts through a craft.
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

type Craft = 'satellite' | 'probe' | 'shuttle' | 'capsule' | 'station'

type Encounter = {
  kind: Craft
  // Where it sits in the FRAME at its hero moment, as a fraction of the half
  // frame (x: -1 left edge … 1 right edge, y: -1 bottom … 1 top). Converted to
  // world units against the live aspect ratio, so the composition holds on a
  // wide monitor and a tall phone alike.
  lane: [number, number]
  // Birth depth down the corridor. Rendered z = zBase + travel(scroll).
  zBase: number
  scale: number
  tilt: [number, number, number] // hero pose: its best three-quarter angle
  turn: number // how far (rad) it is turned away while approaching, and keeps turning as it leaves
  name: string
  note: string
}

// Hero depth: each craft is shown off at this distance from the lens, then
// handed on. 11 units at a 30° lens frames a ~2-unit body at about a third of
// the screen height.
const HERO_DIST = 11
const HERO_Z = CAM_Z - HERO_DIST

// The corridor is a gallery: ten exhibits, one every SPACING units, so one
// arrives about every 60vh of scroll. Frames (photos, achievements) and craft
// take turns, starting with a frame. Each frame comes straight down the middle,
// centre stage, then swings aside (left, right, left...) to let you past; the
// craft walk round the thirds, alternating sides between the frames.
const FIRST_Z = -45
const SPACING = 10
const depthOf = (slot: number) => FIRST_Z - slot * SPACING

const ENCOUNTERS: Encounter[] = [
  { kind: 'satellite', lane: [0.5, 0.34], zBase: depthOf(1), scale: 0.9, tilt: [0.5, -0.6, 0.15], turn: 0.9, name: 'Communications satellite', note: 'Relay · geostationary' },
  { kind: 'shuttle', lane: [-0.52, -0.22], zBase: depthOf(3), scale: 0.92, tilt: [0.12, -0.5, 0.28], turn: -0.7, name: 'Orbiter', note: 'Reusable · crewed' },
  { kind: 'capsule', lane: [0.46, -0.38], zBase: depthOf(5), scale: 0.95, tilt: [0.3, 0.5, -0.1], turn: 1.1, name: 'Crew capsule', note: 'Re-entry module' },
  { kind: 'probe', lane: [-0.46, 0.36], zBase: depthOf(7), scale: 0.95, tilt: [-0.3, 0.7, -0.2], turn: -1.0, name: 'Deep-space probe', note: 'Outbound · heliopause' },
  { kind: 'station', lane: [0.5, 0.04], zBase: depthOf(9), scale: 1.05, tilt: [-0.15, 0.6, 0.08], turn: 0.5, name: 'Orbital station', note: 'Modular · crewed' },
]

type Frame = { slot: number; lane: [number, number]; exit: number; zBase: number; item: GalleryItem }
const FRAMES: Frame[] = gallery.slice(0, 5).map((item, i) => ({
  slot: i,
  lane: [0, 0.03],
  exit: i % 2 === 0 ? -1 : 1,
  zBase: depthOf(i * 2),
  item,
}))

// Captions, in the order they are met down the corridor.
type Caption = { no: string; name: string; note: string; frame: boolean }
const CAPTIONS: Caption[] = [
  ...FRAMES.map((f) => ({
    no: `Gallery ${String(f.slot + 1).padStart(2, '0')} / ${String(FRAMES.length).padStart(2, '0')}`,
    name: f.item.title || `Frame ${String(f.slot + 1).padStart(2, '0')}`,
    note: f.item.meta || 'Your photo goes here',
    frame: true,
  })),
  ...ENCOUNTERS.map((e) => ({ no: 'In the corridor', name: e.name, note: e.note, frame: false })),
]
const FRAME_TAG = (slot: number) => slot
const CRAFT_TAG = (index: number) => FRAMES.length + index

const TAN_HALF_FOV = Math.tan(THREE.MathUtils.degToRad(WARP_FOV / 2))

// Running lights: red to port, green to starboard, a white anti-collision strobe
// on top. Colours pushed past 1.0 with tone mapping off, so only these tiny
// points bloom.
const NAV_RED = new THREE.Color('#ff3b30').multiplyScalar(5)
const NAV_GREEN = new THREE.Color('#34ff8a').multiplyScalar(4)
const NAV_WHITE = new THREE.Color('#ffffff').multiplyScalar(6)

export type TagRefs = MutableRefObject<Array<HTMLDivElement | null>>

/* ----- procedural textures (built once, no network) ---------------------- */

// Crinkled gold multi-layer-insulation foil (satellite/probe bus wrap).
function makeFoil() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#c8952f'
  g.fillRect(0, 0, 256, 256)
  // creased facets
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 256
    const y = Math.random() * 256
    const l = 6 + Math.random() * 26
    const a = Math.random() * Math.PI
    g.strokeStyle = `rgba(${Math.random() > 0.5 ? '255,225,150' : '120,80,20'},${0.12 + Math.random() * 0.35})`
    g.lineWidth = 0.5 + Math.random() * 1.5
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l)
    g.stroke()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 4
  return tex
}

// Solar-array cells: dark silicon grid with bus bars.
function makePanel() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 512
  const g = c.getContext('2d')!
  g.fillStyle = '#0b1f3a'
  g.fillRect(0, 0, c.width, c.height)
  const cols = 6
  const rows = 12
  const cw = c.width / cols
  const rh = c.height / rows
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const grd = g.createLinearGradient(i * cw, j * rh, (i + 1) * cw, (j + 1) * rh)
      grd.addColorStop(0, '#12325c')
      grd.addColorStop(0.5, '#0e2748')
      grd.addColorStop(1, '#1a3f6e')
      g.fillStyle = grd
      g.fillRect(i * cw + 2, j * rh + 2, cw - 4, rh - 4)
    }
  }
  // bus bars
  g.strokeStyle = 'rgba(180,200,230,.5)'
  g.lineWidth = 1.5
  for (let i = 0; i <= cols; i++) {
    g.beginPath()
    g.moveTo(i * cw, 0)
    g.lineTo(i * cw, c.height)
    g.stroke()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.anisotropy = 4
  return tex
}

// Faint hull panel-lines + micro-speckle as a grayscale BUMP map. This is what
// stops the white orbiter skin reading as a single moulded toy shell: under the
// key light the recessed panel seams and tile grid catch a thin shadow line, so
// the surface has real, believable detail instead of a dead-flat gradient.
function makeHullDetail() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')!
  g.fillStyle = '#808080' // neutral = flat
  g.fillRect(0, 0, 512, 512)
  // fine tile grid (recessed = darker)
  g.strokeStyle = 'rgba(60,60,60,0.55)'
  g.lineWidth = 1
  for (let i = 0; i <= 512; i += 16) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke()
    g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke()
  }
  // bolder structural panel breaks
  g.strokeStyle = 'rgba(40,40,40,0.8)'
  g.lineWidth = 2.5
  for (let i = 0; i < 9; i++) {
    const y = Math.random() * 512
    g.beginPath(); g.moveTo(0, y); g.lineTo(512, y + (Math.random() - 0.5) * 40); g.stroke()
    const x = Math.random() * 512
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (Math.random() - 0.5) * 40, 512); g.stroke()
  }
  // raised speckle (rivets / instrument bumps)
  for (let i = 0; i < 1400; i++) {
    g.fillStyle = `rgba(${180 + Math.random() * 60 | 0},${180 + Math.random() * 60 | 0},${180 + Math.random() * 60 | 0},0.5)`
    g.fillRect(Math.random() * 512, Math.random() * 512, 1, 1)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 4
  return tex
}

// Build an inset, thin "skin" of an extruded shape — used to lay a white upper
// surface over a black wing so the leading edge + underside stay black (the
// orbiter's RCC / HRSI tiles) while the top is white, from primitives alone.
function insetExtrude(shape: THREE.Shape, s: number, depth: number, z: number) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
  g.computeBoundingBox()
  const c = new THREE.Vector3()
  g.boundingBox!.getCenter(c)
  g.translate(-c.x, -c.y, 0)
  g.scale(s, s, 1)
  g.translate(c.x, c.y, z)
  return g
}

/* ----- craft ------------------------------------------------------------- */

// A solar array built as a real 3D assembly rather than one flat plane: a
// photovoltaic cell substrate set INTO a raised metallic frame with a
// longitudinal spar. The perimeter and spar stand proud of the cells, so under
// the key light they throw thin shadow lines and the N8AO settles into their
// inner corners — the array now reads as a machined, edged panel with genuine
// relief instead of a sheet of cardboard. This is the main "flat -> volumetric"
// upgrade shared by the satellite wings and the station arrays.
function FramedArray({ w, h, panel, thickness = 0.05 }: { w: number; h: number; panel: THREE.Texture; thickness?: number }) {
  const rail = Math.min(w, h) * 0.06 + 0.02 // frame bar cross-section
  const proud = thickness + 0.04 // how far the frame stands off the cells (in Z)
  const frameMat = { color: '#b9bcc4', metalness: 1, roughness: 0.3, envMapIntensity: 1.35 } as const
  return (
    <group>
      {/* photovoltaic cell substrate, recessed inside the frame */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[w - rail, h - rail, thickness]} />
        <meshStandardMaterial map={panel} metalness={0.45} roughness={0.4} emissive="#0a1a33" emissiveIntensity={0.08} />
      </mesh>
      {/* raised perimeter frame (top/bottom, then sides) */}
      {[h / 2, -h / 2].map((y) => (
        <mesh key={`r${y}`} position={[0, y, 0]} castShadow receiveShadow>
          <boxGeometry args={[w + rail, rail, proud]} />
          <meshStandardMaterial {...frameMat} />
        </mesh>
      ))}
      {[w / 2, -w / 2].map((x) => (
        <mesh key={`c${x}`} position={[x, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[rail, h + rail, proud]} />
          <meshStandardMaterial {...frameMat} />
        </mesh>
      ))}
      {/* longitudinal spar splitting the cell field */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[rail * 0.7, h - rail, proud * 0.9]} />
        <meshStandardMaterial color="#9a9ca2" metalness={1} roughness={0.34} envMapIntensity={1.2} />
      </mesh>
    </group>
  )
}

// Crew spacecraft: a gumdrop command module (truncated cone) with a dark ablative
// heat shield, cockpit windows and a docking ring, mounted on a foil-wrapped
// service module with a radiator band and a main engine bell. A silhouette that
// reads instantly as "capsule" and shares nothing with the winged orbiter.
function Capsule({ foil }: { foil: THREE.Texture }) {
  const shieldGeo = useMemo(() => {
    // shallow convex ablative shield (a sphere cap)
    const g = new THREE.SphereGeometry(0.72, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.34)
    g.scale(1, 0.5, 1)
    g.rotateX(Math.PI) // dome facing down/-Y
    return g
  }, [])
  const hull = { color: '#d9dce2', metalness: 0.35, roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.35, envMapIntensity: 0.9 }
  return (
    <group>
      {/* command module (gumdrop) — nose +Y */}
      <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.24, 0.62, 0.66, 40, 1, false]} />
        <meshPhysicalMaterial {...hull} />
      </mesh>
      {/* ablative heat shield underneath */}
      <mesh geometry={shieldGeo} position={[0, -0.17, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#241a12" metalness={0.2} roughness={0.85} envMapIntensity={0.4} />
      </mesh>
      {/* three cockpit windows around the cone */}
      {[-0.6, 0.2, 1.1].map((a, i) => (
        <mesh key={i} position={[Math.sin(a) * 0.42, 0.28, Math.cos(a) * 0.42]} rotation={[0, a, 0]}>
          <boxGeometry args={[0.16, 0.11, 0.04]} />
          <meshPhysicalMaterial color="#0a0f19" metalness={0.5} roughness={0.12} clearcoat={1} envMapIntensity={1.6} emissive="#0b1c30" emissiveIntensity={0.2} />
        </mesh>
      ))}
      {/* docking ring on top */}
      <mesh position={[0, 0.54, 0]}>
        <cylinderGeometry args={[0.16, 0.2, 0.12, 24]} />
        <meshStandardMaterial color="#9a9ca2" metalness={1} roughness={0.34} envMapIntensity={1.1} />
      </mesh>
      <mesh position={[0, 0.61, 0]}>
        <torusGeometry args={[0.13, 0.025, 12, 24]} />
        <meshStandardMaterial color="#c9ccd2" metalness={1} roughness={0.3} />
      </mesh>
      {/* foil service module below */}
      <mesh position={[0, -0.62, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.5, 0.5, 0.7, 36]} />
        <meshStandardMaterial map={foil} metalness={1} roughness={0.34} color="#d9a83c" envMapIntensity={1.5} />
      </mesh>
      {/* white radiator band */}
      <mesh position={[0, -0.62, 0]}>
        <cylinderGeometry args={[0.505, 0.505, 0.24, 36, 1, true]} />
        <meshStandardMaterial color="#e7e7e2" metalness={0.4} roughness={0.5} side={THREE.DoubleSide} envMapIntensity={0.7} />
      </mesh>
      {/* main engine bell */}
      <mesh position={[0, -1.05, 0]} rotation={[Math.PI, 0, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.2, 0.26, 24, 1, true]} />
        <meshStandardMaterial color="#3a3a42" metalness={1} roughness={0.42} side={THREE.DoubleSide} envMapIntensity={0.9} />
      </mesh>
    </group>
  )
}

// Modular space station: two pressurised modules on a central node, a long
// cross truss carrying four big solar arrays, a white radiator and a comms dish.
// Big, planar and asymmetric — nothing like the other four craft.
function Station({ foil, panel }: { foil: THREE.Texture; panel: THREE.Texture }) {
  const module = { map: foil, metalness: 1, roughness: 0.36, color: '#dcdce0', envMapIntensity: 1.3 } as const
  const trussMat = { color: '#6a6c72', metalness: 1, roughness: 0.4, envMapIntensity: 1.0 } as const
  const Array4 = ({ x }: { x: number }) => (
    <group position={[x, 0, 0]}>
      <FramedArray w={1.5} h={0.9} panel={panel} />
    </group>
  )
  return (
    <group>
      {/* pressurised modules along Z */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.32, 0.32, 1.7, 32]} />
        <meshStandardMaterial {...module} />
      </mesh>
      <mesh position={[0.5, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
        <cylinderGeometry args={[0.26, 0.26, 1.0, 28]} />
        <meshStandardMaterial {...module} />
      </mesh>
      {/* node sphere at the junction */}
      <mesh castShadow receiveShadow>
        <sphereGeometry args={[0.36, 28, 20]} />
        <meshStandardMaterial map={foil} metalness={1} roughness={0.34} color="#cfcfd4" envMapIntensity={1.3} />
      </mesh>
      {/* long solar truss across X */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[3.4, 0.09, 0.09]} />
        <meshStandardMaterial {...trussMat} />
      </mesh>
      {/* four big arrays on the truss ends */}
      <Array4 x={-1.5} />
      <Array4 x={1.5} />
      {/* white radiator panel */}
      <mesh position={[0, -0.55, -0.2]} rotation={[0.2, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.9, 0.7, 0.03]} />
        <meshStandardMaterial color="#e9e9e4" metalness={0.35} roughness={0.5} envMapIntensity={0.7} />
      </mesh>
      {/* comms dish */}
      <mesh position={[0, 0.42, 0.5]} rotation={[-0.6, 0, 0]}>
        <sphereGeometry args={[0.24, 28, 14, 0, Math.PI * 2, 0, Math.PI / 3]} />
        <meshStandardMaterial color="#e8e6df" metalness={0.5} roughness={0.35} side={THREE.DoubleSide} envMapIntensity={1.0} />
      </mesh>
    </group>
  )
}

function SolarWing({ foil, panel, side }: { foil: THREE.Texture; panel: THREE.Texture; side: 1 | -1 }) {
  return (
    <group position={[side * 1.55, 0, 0]}>
      {/* boom (horizontal) */}
      <mesh position={[-side * 0.75, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.03, 0.03, 1.1, 12]} />
        <meshStandardMaterial map={foil} metalness={1} roughness={0.35} color="#d9a83c" />
      </mesh>
      {/* two framed 3D panel cells (raised metal frame + spar, real relief) */}
      {[-0.62, 0.62].map((oy) => (
        <group key={oy} position={[0, oy, 0]}>
          <FramedArray w={1.9} h={1.15} panel={panel} />
        </group>
      ))}
    </group>
  )
}

function Satellite({ foil, panel }: { foil: THREE.Texture; panel: THREE.Texture }) {
  return (
    <group>
      {/* foil-wrapped bus */}
      <RoundedBox args={[1.1, 1.25, 1.0]} radius={0.08} smoothness={4} castShadow>
        <meshStandardMaterial map={foil} metalness={1} roughness={0.28} color="#e6b64a" envMapIntensity={1.6} />
      </RoundedBox>
      {/* trim rails */}
      {[-0.5, 0.5].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <boxGeometry args={[1.14, 0.05, 1.04]} />
          <meshStandardMaterial color="#2a2a2e" metalness={0.9} roughness={0.4} />
        </mesh>
      ))}
      {/* high-gain dish on a short mast */}
      <group position={[0, 0.2, 0.72]} rotation={[0.5, 0, 0]}>
        <mesh position={[0, 0, 0.12]}>
          <cylinderGeometry args={[0.02, 0.02, 0.3, 8]} />
          <meshStandardMaterial color="#9a9a9e" metalness={1} roughness={0.3} />
        </mesh>
        <mesh rotation={[Math.PI, 0, 0]}>
          <sphereGeometry args={[0.42, 32, 16, 0, Math.PI * 2, 0, Math.PI / 3]} />
          <meshStandardMaterial color="#e8e6df" metalness={0.5} roughness={0.35} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0, 0.02]}>
          <sphereGeometry args={[0.04, 12, 12]} />
          <meshStandardMaterial color="#caa23a" metalness={1} roughness={0.2} />
        </mesh>
      </group>
      {/* solar wings */}
      <SolarWing foil={foil} panel={panel} side={1} />
      <SolarWing foil={foil} panel={panel} side={-1} />
      {/* angled thermal-louver radiator slats on the back face */}
      <group position={[0, 0, -0.54]}>
        {[-0.36, -0.18, 0, 0.18, 0.36].map((oy, i) => (
          <mesh key={i} position={[0, oy, 0]} rotation={[0.4, 0, 0]}>
            <boxGeometry args={[0.72, 0.12, 0.02]} />
            <meshStandardMaterial map={foil} color="#caa23a" metalness={1} roughness={0.3} envMapIntensity={1.4} />
          </mesh>
        ))}
      </group>
      {/* omni whip antenna with tip node */}
      <group position={[0.42, 0.6, -0.28]}>
        <mesh position={[0, 0.25, 0]}>
          <cylinderGeometry args={[0.008, 0.008, 0.5, 6]} />
          <meshStandardMaterial color="#b8b8bc" metalness={1} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.52, 0]}>
          <sphereGeometry args={[0.03, 10, 10]} />
          <meshStandardMaterial color="#d0d0d4" metalness={1} roughness={0.3} />
        </mesh>
      </group>
      {/* thruster nozzle */}
      <mesh position={[0, -0.7, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.12, 0.22, 20, 1, true]} />
        <meshStandardMaterial color="#3a3a40" metalness={1} roughness={0.5} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

function Probe({ foil }: { foil: THREE.Texture }) {
  return (
    <group>
      {/* big parabolic high-gain dish (lathe profile) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.35]}>
        <latheGeometry
          args={[
            Array.from({ length: 16 }, (_, i) => {
              const t = i / 15
              const r = t * 0.95
              return new THREE.Vector2(r, r * r * 0.5)
            }),
            48,
          ]}
        />
        <meshStandardMaterial color="#cdccc4" metalness={0.4} roughness={0.52} side={THREE.DoubleSide} envMapIntensity={0.85} />
      </mesh>
      {/* feed horn at focus */}
      <mesh position={[0, 0, 0.72]}>
        <coneGeometry args={[0.05, 0.16, 16]} />
        <meshStandardMaterial color="#c9c9cf" metalness={1} roughness={0.3} />
      </mesh>
      {/* ten-sided electronics bus behind the dish */}
      <mesh position={[0, 0, -0.02]}>
        <cylinderGeometry args={[0.42, 0.42, 0.26, 10]} />
        <meshStandardMaterial map={foil} metalness={1} roughness={0.32} color="#d9a83c" envMapIntensity={1.5} />
      </mesh>
      {/* RTG power boom */}
      <group position={[-0.75, -0.35, -0.1]} rotation={[0, 0, 0.5]}>
        <mesh>
          <cylinderGeometry args={[0.02, 0.02, 0.9, 8]} />
          <meshStandardMaterial color="#8a8a8e" metalness={1} roughness={0.4} />
        </mesh>
        {[-0.28, 0, 0.28].map((oy) => (
          <mesh key={oy} position={[0, -0.55 + oy * 0.34, 0]}>
            <cylinderGeometry args={[0.09, 0.09, 0.2, 12]} />
            <meshStandardMaterial color="#2c2c30" metalness={0.8} roughness={0.55} emissive="#3a1200" emissiveIntensity={0.25} />
          </mesh>
        ))}
      </group>
      {/* magnetometer mast */}
      <mesh position={[0.9, 0.5, -0.1]} rotation={[0, 0, -0.7]}>
        <cylinderGeometry args={[0.012, 0.012, 1.6, 6]} />
        <meshStandardMaterial color="#b8b8bc" metalness={1} roughness={0.35} />
      </mesh>
      {/* science instrument boom with a dark sensor head */}
      <group position={[0.52, -0.5, 0.05]} rotation={[0, 0, -0.95]}>
        <mesh position={[0, -0.35, 0]}>
          <cylinderGeometry args={[0.015, 0.015, 0.7, 6]} />
          <meshStandardMaterial color="#a8a8ac" metalness={1} roughness={0.4} />
        </mesh>
        <mesh position={[0, -0.72, 0]}>
          <boxGeometry args={[0.13, 0.13, 0.17]} />
          <meshStandardMaterial color="#2c2c30" metalness={0.7} roughness={0.5} emissive="#0e2036" emissiveIntensity={0.22} />
        </mesh>
      </group>
    </group>
  )
}

// The winged orbiter, rebuilt as a believable solid rather than a pill + flat
// cardboard fins. The fuselage is a lathed OGIVE (drawn-out nose, blunt tail),
// slightly flattened so it's wider than tall. Its whole underside is a black
// tile shell (a half-lathe of the same profile), so the white/black split runs
// down the chine exactly like the real vehicle. The wings are thick, bevelled
// DOUBLE-DELTAS with a white upper skin over a black body (black leading edge +
// black belly = RCC / HRSI tiles). Add a swept tail, wrap-around cockpit glass,
// OMS pods and three lathed engine bells. Everything reads under one key light.
const FUSE_PROFILE: [number, number][] = [
  [0.26, -1.5],
  [0.32, -1.28],
  [0.36, -0.85],
  [0.385, -0.2],
  [0.385, 0.35],
  [0.36, 0.74],
  [0.30, 1.02],
  [0.22, 1.26],
  [0.12, 1.46],
  [0.02, 1.62],
]

function Shuttle({ detail }: { detail?: THREE.Texture }) {
  const fuse = useMemo(() => {
    const pts = FUSE_PROFILE.map(([r, y]) => new THREE.Vector2(r, y))
    const g = new THREE.LatheGeometry(pts, 72)
    g.scale(1.08, 1, 0.86) // wider than tall
    g.rotateX(Math.PI / 2) // lay the nose along +Z
    g.computeVertexNormals()
    return g
  }, [])
  // Black underside: same profile, half revolution (the bottom hemisphere), a
  // hair proud of the white shell so it wins the depth test along the chine.
  const belly = useMemo(() => {
    const pts = FUSE_PROFILE.map(([r, y]) => new THREE.Vector2(r * 1.006 + 0.004, y))
    const g = new THREE.LatheGeometry(pts, 72, 0, Math.PI)
    g.scale(1.08, 1, 0.86)
    g.rotateX(Math.PI / 2)
    g.computeVertexNormals()
    return g
  }, [])
  const bell = useMemo(() => {
    const pts = [
      [0.035, 0], [0.05, 0.02], [0.075, 0.08], [0.11, 0.17], [0.155, 0.25], [0.17, 0.3],
    ].map(([r, y]) => new THREE.Vector2(r, y))
    return new THREE.LatheGeometry(pts, 28)
  }, [])
  const wingShape = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(0, 0.66) // root leading
    s.lineTo(0.52, 0.3) // strake/glove kink
    s.lineTo(1.98, -0.92) // tip leading (highly swept)
    s.lineTo(2.02, -1.16) // tip trailing (small tip chord)
    s.lineTo(0, -1.32) // root trailing
    s.closePath()
    return s
  }, [])
  const wingBody = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(wingShape, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 })
    g.computeVertexNormals()
    return g
  }, [wingShape])
  const wingSkin = useMemo(() => insetExtrude(wingShape, 0.9, 0.03, 0.115), [wingShape])
  const finShape = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(0, 0)
    s.lineTo(0.82, 0)
    s.lineTo(0.62, 0.94)
    s.lineTo(0.32, 1.0)
    s.closePath()
    return s
  }, [])
  const finGeo = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(finShape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 })
    g.center()
    g.computeVertexNormals()
    return g
  }, [finShape])

  const hull = { color: '#d3d7df', metalness: 0.0, roughness: 0.6, clearcoat: 0.25, clearcoatRoughness: 0.5, envMapIntensity: 0.45 }
  const tile = { color: '#15161b', metalness: 0.0, roughness: 0.74, clearcoat: 0.15, clearcoatRoughness: 0.5, envMapIntensity: 0.35 }
  const metal = { color: '#43454d', metalness: 1, roughness: 0.42, envMapIntensity: 0.9 }

  const Wing = ({ side }: { side: 1 | -1 }) => (
    <group position={[side * 0.26, -0.12, -0.12]} rotation={[-Math.PI / 2, 0, 0]} scale={[side, 1, 1]}>
      <mesh geometry={wingBody} castShadow receiveShadow>
        <meshPhysicalMaterial {...tile} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={wingSkin} castShadow receiveShadow>
        <meshPhysicalMaterial {...hull} />
      </mesh>
    </group>
  )

  return (
    <group>
      {/* fuselage + black tile underside */}
      <mesh geometry={fuse} castShadow receiveShadow>
        <meshPhysicalMaterial {...hull} bumpMap={detail} bumpScale={0.015} />
      </mesh>
      <mesh geometry={belly} castShadow receiveShadow>
        <meshPhysicalMaterial {...tile} side={THREE.DoubleSide} bumpMap={detail} bumpScale={0.02} />
      </mesh>
      {/* black RCC nose cap tip */}
      <mesh position={[0, -0.03, 1.55]} scale={[1.08, 0.86, 1]}>
        <sphereGeometry args={[0.09, 20, 16]} />
        <meshPhysicalMaterial {...tile} />
      </mesh>

      {/* wrap-around cockpit glass */}
      <mesh position={[0, 0.2, 0.74]} rotation={[0.62, 0, 0]} scale={[1, 1, 0.7]}>
        <sphereGeometry args={[0.26, 28, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshPhysicalMaterial color="#0a0f19" metalness={0.4} roughness={0.12} clearcoat={1} clearcoatRoughness={0.1} envMapIntensity={1.8} emissive="#0b1c30" emissiveIntensity={0.18} side={THREE.DoubleSide} />
      </mesh>

      {/* thick double-delta wings (white top / black underside + edges) */}
      <Wing side={1} />
      <Wing side={-1} />

      {/* swept vertical tail */}
      <mesh geometry={finGeo} position={[0, 0.5, -1.02]} rotation={[0, Math.PI / 2, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial {...hull} side={THREE.DoubleSide} />
      </mesh>

      {/* OMS pods flanking the tail base, each with a dark aft nozzle */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.22, 0.14, -1.0]}>
          <mesh rotation={[Math.PI / 2 + 0.12, 0, 0]} castShadow receiveShadow>
            <capsuleGeometry args={[0.11, 0.26, 8, 16]} />
            <meshPhysicalMaterial {...hull} />
          </mesh>
          <mesh position={[0, -0.02, -0.22]} rotation={[-Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.06, 0.08, 14, 1, true]} />
            <meshStandardMaterial color="#2a2a30" metalness={0.9} roughness={0.5} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}

      {/* three main engine bells clustered at the tail */}
      {[
        [0, 0.02, -1.5],
        [-0.16, -0.16, -1.46],
        [0.16, -0.16, -1.46],
      ].map((p, i) => (
        <mesh key={i} geometry={bell} position={p as [number, number, number]} rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow>
          <meshStandardMaterial {...metal} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {/* body flap under the engines */}
      <mesh position={[0, -0.24, -1.36]} rotation={[0.3, 0, 0]}>
        <boxGeometry args={[0.5, 0.04, 0.22]} />
        <meshPhysicalMaterial {...tile} />
      </mesh>
    </group>
  )
}

/* ----- one flying encounter ---------------------------------------------- */

const smooth = THREE.MathUtils.smoothstep
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)

// A hairline draws out from the exhibit, then the caption types on; on the way
// out it reverses (caption first, then the line). Shared by craft and frames.
function placeTag(
  tag: HTMLDivElement,
  state: { camera: THREE.Camera; size: { width: number; height: number } },
  pos: THREE.Vector3,
  z: number,
  foot: number,
  sx: number,
  alpha: number,
  proj: THREE.Vector3,
  outward = false,
  halfTall = 0,
) {
  const k = Math.min(smooth(z, HERO_Z - 10, HERO_Z - 3), 1 - smooth(z, HERO_Z + 2, HERO_Z + 5))
  if (k <= 0.001) {
    tag.style.visibility = 'hidden'
    return
  }
  proj.set(pos.x, pos.y, z).project(state.camera)
  const px = (proj.x * 0.5 + 0.5) * state.size.width
  const py = (-proj.y * 0.5 + 0.5) * state.size.height
  const dist = Math.max(0.5, CAM_Z - z)
  const rpx = ((foot * 0.75) / (dist * TAN_HALF_FOV)) * (state.size.height / 2)
  // On a narrow screen a frame has no room beside it, so its caption sits
  // centred under it instead.
  if (halfTall > 0 && state.size.width < 640) {
    const below = (halfTall / (dist * TAN_HALF_FOV)) * (state.size.height / 2)
    tag.classList.add('is-below')
    tag.classList.remove('is-left')
    tag.style.visibility = 'visible'
    tag.style.transform = `translate3d(${px.toFixed(1)}px, ${(py + below + 14).toFixed(1)}px, 0) translate(-50%, 0)`
    tag.style.setProperty('--line', clamp01(k * 2).toFixed(3))
    tag.style.setProperty('--txt', clamp01(k * 2 - 1).toFixed(3))
    tag.style.opacity = Math.min(1, k * 5 * alpha).toFixed(3)
    return
  }
  tag.classList.remove('is-below')
  // A frame's caption sits on the side it will leave toward the middle of the
  // screen; a craft's sits on its outer side, so it never lands on the frame
  // in the middle. If that side is short of room, take whichever has more.
  let toRight = outward ? sx > 0 : sx < 0
  const roomR = state.size.width - (px + rpx)
  const roomL = px - rpx
  if ((toRight ? roomR : roomL) < 220) toRight = roomR >= roomL
  const ax = px + (toRight ? rpx : -rpx)
  tag.classList.toggle('is-left', !toRight)
  tag.style.visibility = 'visible'
  tag.style.transform = `translate3d(${ax.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(${toRight ? '-4px' : 'calc(-100% + 4px)'}, -50%)`
  tag.style.setProperty('--line', clamp01(k * 2).toFixed(3))
  tag.style.setProperty('--txt', clamp01(k * 2 - 1).toFixed(3))
  tag.style.opacity = Math.min(1, k * 5 * alpha).toFixed(3)
}

function FlyBy({
  enc,
  index,
  progress,
  foil,
  panel,
  detail,
  tags,
}: {
  enc: Encounter
  index: number
  progress: MotionValue<number>
  foil: THREE.Texture
  panel: THREE.Texture
  detail: THREE.Texture
  tags: TagRefs
}) {
  const group = useRef<THREE.Group>(null)
  const spinner = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const red = useRef<THREE.Mesh>(null)
  const green = useRef<THREE.Mesh>(null)
  const strobe = useRef<THREE.Mesh>(null)
  // Deterministic per craft (no Math.random), so a given scroll position always
  // looks the same.
  const clock = useRef(index * 7.3)
  const warm = useRef(0)
  const mats = useRef<THREE.Material[]>([])
  // Bounding-sphere radius of the craft at scale 1, for framing and the label.
  const radius = useRef(1.5)
  const proj = useMemo(() => new THREE.Vector3(), [])

  useEffect(() => {
    const g = group.current
    const b = body.current
    if (!g || !b) return
    const found: THREE.Material[] = []
    b.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) {
        m.castShadow = true
        m.receiveShadow = true
        const mm = m.material as THREE.Material | THREE.Material[]
        ;(Array.isArray(mm) ? mm : [mm]).forEach((mat) => found.push(mat))
      }
    })
    mats.current = found

    // Measure the body in its own space, then hang the running lights on its
    // extremities: wingtips for red/green, the highest point for the strobe.
    b.updateWorldMatrix(true, true)
    const box = new THREE.Box3().setFromObject(b)
    box.applyMatrix4(b.matrixWorld.clone().invert())
    const c = box.getCenter(new THREE.Vector3())
    radius.current = box.getBoundingSphere(new THREE.Sphere()).radius
    red.current?.position.set(box.min.x, c.y, c.z)
    green.current?.position.set(box.max.x, c.y, c.z)
    strobe.current?.position.set(c.x, box.max.y, c.z)
  }, [])

  useFrame((state, delta) => {
    clock.current += delta
    const g = group.current
    const tag = tags.current[CRAFT_TAG(index)]
    if (!g) return

    // GPU warm-up: park it near and solid for a few hidden frames so shaders and
    // shadows compile before the first real scroll into the warp.
    if (warm.current < WARM_FRAMES) {
      warm.current += 1
      g.visible = true
      g.position.set(enc.lane[0], enc.lane[1], -9 - index * 1.3)
      for (let i = 0; i < mats.current.length; i++) {
        mats.current[i].transparent = false
        mats.current[i].opacity = 1
      }
      spinner.current?.rotation.set(enc.tilt[0], enc.tilt[1], enc.tilt[2])
      if (tag) tag.style.visibility = 'hidden'
      return
    }

    const z = enc.zBase + warpScrollTravel(progress.get())
    if (z < FAR_CULL || z > NEAR_CULL) {
      g.visible = false
      if (tag) tag.style.visibility = 'hidden'
      return
    }
    g.visible = true

    // ── FRAMING ──────────────────────────────────────────────────────────
    // The lane is a spot in the frame at the hero distance. Size the craft so
    // it never takes more than ~55% of the frame width (phones), then keep the
    // whole body inside the frame at its hero beat.
    const aspect = state.size.width / Math.max(1, state.size.height)
    const halfH = HERO_DIST * TAN_HALF_FOV
    const halfW = halfH * aspect
    const fit = Math.min(1, (halfW * 2 * 0.55) / (radius.current * 2 * enc.scale))
    const scale = enc.scale * fit
    const foot = radius.current * scale * 0.82
    const tall = aspect < 1 ? 1.15 : 1 // spread vertically on tall screens
    const sx = Math.sign(enc.lane[0]) || 1
    const sy = Math.sign(enc.lane[1]) || 1
    const lx = sx * Math.max(0, Math.min(Math.abs(enc.lane[0]) * halfW, halfW * 0.97 - foot))
    const ly = sy * Math.max(0, Math.min(Math.abs(enc.lane[1] * tall) * halfH, halfH * 0.94 - foot))

    // ── CHOREOGRAPHY, all from depth (so all from scroll) ────────────────
    // a: 1 far away → 0 at the hero beat. e: 0 at the hero beat → 1 at the lens.
    const a = clamp01((HERO_Z - z) / 30)
    const e = clamp01((z - HERO_Z) / (NEAR_CULL - HERO_Z))
    const arrive = a * a // settles into its pose, slowing as it arrives
    const leave = e * e // then peels away, gathering speed

    // Exit: slide outward past the edge of the frame instead of into the lens.
    const t = clock.current
    g.position.set(lx + sx * 2.2 * leave, ly + sy * 0.6 * leave + Math.sin(t * 0.5 + index) * 0.035, z)
    g.scale.setScalar(scale)

    // Fade up out of the haze on arrival; fade out before the near plane on exit
    // so it never gets sliced by the lens.
    const reveal = smooth(z, FAR_CULL, FAR_CULL + REVEAL_DEPTH)
    const gone = 1 - smooth(z, CAM_Z - 4.5, CAM_Z - 0.6)
    const alpha = reveal * gone
    const see = alpha < 0.999
    for (let i = 0; i < mats.current.length; i++) {
      const mat = mats.current[i]
      mat.transparent = see
      mat.opacity = alpha
    }

    // Turned away while far, turning into its best angle as it arrives, and
    // still turning the same way as it leaves. A small bounded drift keeps it
    // alive when the scroll is still, without spinning off its pose.
    if (spinner.current) {
      spinner.current.rotation.x = enc.tilt[0] + 0.28 * arrive - 0.18 * leave + Math.sin(t * 0.23 + index * 1.7) * 0.03
      spinner.current.rotation.y = enc.tilt[1] - enc.turn * arrive + enc.turn * 0.7 * leave + Math.sin(t * 0.3 + index) * 0.05
      spinner.current.rotation.z = enc.tilt[2] + 0.1 * sx * leave
    }

    // Running lights switch on one after another as it comes out of the haze.
    const lightsOn = (k: number) => smooth(z, HERO_Z - 26 + k * 2, HERO_Z - 20 + k * 2)
    const phase = (t + index * 0.37) % 1.6
    const flash = (phase < 0.06 ? 1 : 0) + (phase > 0.2 && phase < 0.26 ? 0.8 : 0)
    const lit = [
      [red.current, lightsOn(0) * (0.85 + 0.15 * Math.sin(t * 2.1))],
      [green.current, lightsOn(1) * (0.85 + 0.15 * Math.sin(t * 2.1 + 1))],
      [strobe.current, lightsOn(2) * flash],
    ] as const
    for (const [m, v] of lit) {
      if (!m) continue
      const mat = m.material as THREE.MeshBasicMaterial
      mat.opacity = v * alpha
      m.visible = mat.opacity > 0.003
      m.scale.setScalar(1 / scale) // same light size whatever the craft's scale
    }

    // ── LABEL ────────────────────────────────────────────────────────────
    if (tag) placeTag(tag, state, g.position, z, foot, sx, alpha, proj, true)
  })

  return (
    <group ref={group} visible={false}>
      <group ref={spinner} rotation={enc.tilt}>
        <group ref={body}>
          {enc.kind === 'satellite' && <Satellite foil={foil} panel={panel} />}
          {enc.kind === 'probe' && <Probe foil={foil} />}
          {enc.kind === 'shuttle' && <Shuttle detail={detail} />}
          {enc.kind === 'capsule' && <Capsule foil={foil} />}
          {enc.kind === 'station' && <Station foil={foil} panel={panel} />}
        </group>
        {(
          [
            [red, NAV_RED, 0.03],
            [green, NAV_GREEN, 0.03],
            [strobe, NAV_WHITE, 0.026],
          ] as const
        ).map(([ref, color, r], i) => (
          <mesh key={i} ref={ref} visible={false}>
            <sphereGeometry args={[r, 10, 8]} />
            <meshBasicMaterial color={color} toneMapped={false} transparent opacity={0} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/* ----- gallery frames ------------------------------------------------------ */

// Frame size at scale 1 (world units), 4:3. At the hero distance it fills
// about a third of the screen height.
const FRAME_W = 2.6
const FRAME_H = 1.95
const FRAME_GOLD = new THREE.Color('#e7b65c').multiplyScalar(1.5)

// Placeholder art for an empty slot: a dark plate, a fine grid, crop marks, a
// simple picture glyph and the slot number, so it reads as a frame waiting for
// a photo rather than as a broken image.
function makePlaceholder(slot: number) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 768
  const g = c.getContext('2d')!
  const bg = g.createLinearGradient(0, 0, 1024, 768)
  bg.addColorStop(0, '#191a20')
  bg.addColorStop(1, '#0b0c10')
  g.fillStyle = bg
  g.fillRect(0, 0, 1024, 768)
  g.strokeStyle = 'rgba(236,232,220,0.05)'
  g.lineWidth = 1
  for (let x = 0; x <= 1024; x += 64) {
    g.beginPath()
    g.moveTo(x + 0.5, 0)
    g.lineTo(x + 0.5, 768)
    g.stroke()
  }
  for (let y = 0; y <= 768; y += 64) {
    g.beginPath()
    g.moveTo(0, y + 0.5)
    g.lineTo(1024, y + 0.5)
    g.stroke()
  }
  // crop marks
  g.strokeStyle = 'rgba(231,182,92,0.85)'
  g.lineWidth = 4
  const m = 46
  const l = 54
  for (const [x, y, dx, dy] of [
    [m, m, 1, 1],
    [1024 - m, m, -1, 1],
    [m, 768 - m, 1, -1],
    [1024 - m, 768 - m, -1, -1],
  ]) {
    g.beginPath()
    g.moveTo(x, y + dy * l)
    g.lineTo(x, y)
    g.lineTo(x + dx * l, y)
    g.stroke()
  }
  // picture glyph: a sun over two hills
  g.save()
  g.translate(512, 330)
  g.strokeStyle = 'rgba(236,232,220,0.55)'
  g.lineWidth = 6
  g.lineJoin = 'round'
  g.strokeRect(-120, -86, 240, 172)
  g.beginPath()
  g.arc(52, -32, 20, 0, Math.PI * 2)
  g.stroke()
  g.beginPath()
  g.moveTo(-112, 78)
  g.lineTo(-38, -4)
  g.lineTo(18, 52)
  g.lineTo(52, 22)
  g.lineTo(112, 78)
  g.stroke()
  g.restore()
  g.textAlign = 'center'
  g.fillStyle = '#e7b65c'
  g.font = '500 30px "JetBrains Mono", ui-monospace, monospace'
  g.fillText(`FRAME ${String(slot + 1).padStart(2, '0')}`, 512, 520)
  g.fillStyle = 'rgba(236,232,220,0.6)'
  g.font = 'italic 400 40px "Instrument Serif", Georgia, serif'
  g.fillText('your photo goes here', 512, 580)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

// A soft rounded-rectangle glow, for the light the frame throws on the haze.
function makeGlow() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  const grd = g.createRadialGradient(128, 128, 30, 128, 128, 128)
  grd.addColorStop(0, 'rgba(255,214,140,0.55)')
  grd.addColorStop(0.5, 'rgba(255,190,90,0.16)')
  grd.addColorStop(1, 'rgba(255,190,90,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 256, 256)
  return new THREE.CanvasTexture(c)
}

function FramePlate({ frame, glow, tags, progress }: { frame: Frame; glow: THREE.Texture; tags: TagRefs; progress: MotionValue<number> }) {
  const group = useRef<THREE.Group>(null)
  const turner = useRef<THREE.Group>(null)
  const picture = useRef<THREE.MeshBasicMaterial>(null)
  const mats = useRef<THREE.Material[]>([])
  const clock = useRef(frame.slot * 4.1)
  const warm = useRef(0)
  const proj = useMemo(() => new THREE.Vector3(), [])
  const placeholder = useMemo(() => makePlaceholder(frame.slot), [frame.slot])
  // Bounding radius of the frame at scale 1, for framing and the caption.
  const radius = Math.hypot(FRAME_W, FRAME_H) / 2 + 0.08

  useEffect(() => {
    const found: THREE.Material[] = []
    turner.current?.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) found.push(m.material as THREE.Material)
    })
    mats.current = found
  }, [])

  // A real photo replaces the placeholder once it loads, cropped to 4:3 from
  // the centre so any shape of picture fills the frame.
  useEffect(() => {
    if (!frame.item.image) return
    let live = true
    let loaded: THREE.Texture | null = null
    new THREE.TextureLoader().load(frame.item.image, (tex) => {
      if (!live) return tex.dispose()
      loaded = tex
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = 8
      const img = tex.image as { width: number; height: number }
      const ar = img.width / Math.max(1, img.height)
      const target = FRAME_W / FRAME_H
      if (ar > target) {
        tex.repeat.set(target / ar, 1)
        tex.offset.set((1 - target / ar) / 2, 0)
      } else {
        tex.repeat.set(1, ar / target)
        tex.offset.set(0, (1 - ar / target) / 2)
      }
      if (picture.current) {
        picture.current.map = tex
        picture.current.needsUpdate = true
      }
    })
    return () => {
      live = false
      loaded?.dispose()
    }
  }, [frame.item.image])
  useEffect(() => () => placeholder.dispose(), [placeholder])

  useFrame((state, delta) => {
    clock.current += delta
    const g = group.current
    const tag = tags.current[FRAME_TAG(frame.slot)]
    if (!g) return

    if (warm.current < WARM_FRAMES) {
      warm.current += 1
      g.visible = true
      g.position.set(frame.lane[0], frame.lane[1], -10 - frame.slot * 1.1)
      if (tag) tag.style.visibility = 'hidden'
      return
    }

    const z = frame.zBase + warpScrollTravel(progress.get())
    if (z < FAR_CULL || z > NEAR_CULL) {
      g.visible = false
      if (tag) tag.style.visibility = 'hidden'
      return
    }
    g.visible = true

    const aspect = state.size.width / Math.max(1, state.size.height)
    const halfH = HERO_DIST * TAN_HALF_FOV
    const halfW = halfH * aspect
    // At most ~58% of the frame width (phones), and never taller than ~40% of it.
    const scale = Math.min(1, (halfW * 2 * 0.58) / (FRAME_W + 0.16), (halfH * 2 * 0.4) / (FRAME_H + 0.16))
    const foot = radius * scale * 0.82
    const tall = aspect < 1 ? 1.2 : 1
    const sx = frame.exit
    const lx = frame.lane[0] * halfW
    const ly = frame.lane[1] * tall * halfH

    const a = clamp01((HERO_Z - z) / 30)
    const e = clamp01((z - HERO_Z) / (NEAR_CULL - HERO_Z))
    const arrive = a * a
    const leave = e * e
    const t = clock.current
    g.position.set(lx + sx * 3.4 * leave, ly + Math.sin(t * 0.45 + frame.slot) * 0.03, z)
    g.scale.setScalar(scale)

    // Swings round to face you square as it arrives, then turns and slides
    // aside to let you past.
    if (turner.current) {
      turner.current.rotation.y = sx * 0.85 * arrive - sx * 0.75 * leave + Math.sin(t * 0.3 + frame.slot) * 0.025
      turner.current.rotation.x = 0.1 * arrive + Math.sin(t * 0.21 + frame.slot * 2) * 0.015
      turner.current.rotation.z = -0.05 * sx * arrive
    }

    const reveal = smooth(z, FAR_CULL, FAR_CULL + REVEAL_DEPTH)
    const gone = 1 - smooth(z, CAM_Z - 4.5, CAM_Z - 0.6)
    const alpha = reveal * gone
    for (let i = 0; i < mats.current.length; i++) {
      const mat = mats.current[i] as THREE.Material & { userData: { base?: number } }
      mat.transparent = true
      mat.opacity = alpha * (mat.userData.base ?? 1)
    }

    if (tag) placeTag(tag, state, g.position, z, foot, sx, alpha, proj, false, ((FRAME_H + 0.2) / 2) * scale)
  })

  const rim = 0.016
  const w = FRAME_W + 0.08
  const h = FRAME_H + 0.08
  return (
    <group ref={group} visible={false}>
      <group ref={turner}>
        {/* light thrown on the haze behind it */}
        <mesh position={[0, 0, -0.12]}>
          <planeGeometry args={[FRAME_W * 1.45, FRAME_H * 1.6]} />
          <meshBasicMaterial map={glow} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} userData={{ base: 0.08 }} />
        </mesh>
        {/* the plate: dark machined metal */}
        <RoundedBox args={[FRAME_W + 0.2, FRAME_H + 0.2, 0.08]} radius={0.04} smoothness={3}>
          <meshStandardMaterial color="#121318" metalness={0.85} roughness={0.32} transparent />
        </RoundedBox>
        {/* the picture */}
        <mesh position={[0, 0, 0.042]}>
          <planeGeometry args={[FRAME_W, FRAME_H]} />
          <meshBasicMaterial ref={picture} map={placeholder} toneMapped={false} transparent />
        </mesh>
        {/* a hairline of gold light round the picture */}
        {(
          [
            [0, h / 2, w, rim],
            [0, -h / 2, w, rim],
            [w / 2, 0, rim, h],
            [-w / 2, 0, rim, h],
          ] as const
        ).map(([x, y, bw, bh], i) => (
          <mesh key={i} position={[x, y, 0.046]}>
            <planeGeometry args={[bw, bh]} />
            <meshBasicMaterial color={FRAME_GOLD} toneMapped={false} transparent depthWrite={false} userData={{ base: 0.9 }} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/* ----- scene + post ------------------------------------------------------- */

function FieldScene({ progress, tags, lowPower }: { progress: MotionValue<number>; tags: TagRefs; lowPower: boolean }) {
  const foil = useMemo(() => {
    const t = makeFoil()
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  const panel = useMemo(() => {
    const t = makePanel()
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  const detail = useMemo(() => makeHullDetail(), [])
  const glow = useMemo(() => makeGlow(), [])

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
        // Phones and tablets get a quarter of the shadow memory.
        shadow-mapSize={lowPower ? [2048, 2048] : [4096, 4096]}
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
        <FlyBy key={i} enc={enc} index={i} progress={progress} foil={foil} panel={panel} detail={detail} tags={tags} />
      ))}
      {FRAMES.map((frame) => (
        <FramePlate key={frame.slot} frame={frame} glow={glow} tags={tags} progress={progress} />
      ))}

      <Environment resolution={256}>
        <Lightformer form="rect" intensity={4} color="#ffe6a6" position={[-4, 3, 4]} scale={[6, 9, 1]} />
        <Lightformer form="rect" intensity={1.6} color="#9db9d4" position={[5, -2, 3]} scale={[6, 9, 1]} />
        <Lightformer form="ring" intensity={2.8} color="#ffffff" position={[0, 4, -5]} scale={4} />
        <Lightformer form="rect" intensity={0.6} color="#ffffff" position={[0, 0, 8]} scale={[14, 14, 1]} />
      </Environment>

      <EffectComposer enableNormalPass={false} multisampling={lowPower ? 0 : 2}>
        {/* Contact/crevice ambient occlusion — the single biggest "solid, not a
            toy" cue: it darkens where wing meets fuselage, under the OMS pods,
            inside the dish, so parts read as one machined body instead of loose
            floating primitives. With the depth-of-field blur removed, this crisp
            contact shading now carries the whole 3D-solidity read. */}
        <N8AO aoRadius={0.55} intensity={4.2} distanceFalloff={1.0} quality={lowPower ? 'low' : 'high'} color="#05060c" halfRes />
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
  const tags = useRef<Array<HTMLDivElement | null>>([])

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
          <FieldScene progress={progress} tags={tags} lowPower={lowPower} />
          <Preload all />
          {/* Report ready only AFTER the warm-up sweep (WARM_FRAMES) has run all
              five craft through the shadow + composer paths, so the loader never
              lifts onto a warp that still has to compile on the first scroll. */}
          <WarmupProbe frames={WARM_FRAMES + 6} />
        </Suspense>
        <DevPerf />
      </Canvas>
      {/* Captions for the frames and the craft, positioned every frame from the 3D scene. */}
      {CAPTIONS.map((cap, i) => (
        <div key={i} className={cap.frame ? 'wf-tag is-frame' : 'wf-tag'} ref={(el) => void (tags.current[i] = el)} style={{ visibility: 'hidden' }}>
          <span className="wf-tag-dot" />
          <span className="wf-tag-line" />
          <span className="wf-tag-text">
            <span className="wf-tag-no">{cap.no}</span>
            <span className="wf-tag-name">{cap.name}</span>
            <span className="wf-tag-note">{cap.note}</span>
          </span>
        </div>
      ))}
    </motion.div>
  )
}
