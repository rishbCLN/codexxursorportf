import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, MeshTransmissionMaterial } from '@react-three/drei'
import { Suspense, useMemo, useRef } from 'react'
import type { MotionValue } from 'framer-motion'
import * as THREE from 'three'
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js'
import { siGithub, siGmail } from 'simple-icons'
import { site } from './content'
import { useWebGLResilience } from './useWebGLResilience'

/* ---------------------------------------------------------------------------
   CONTACT CRYSTALS — floating glass crystals in the empty space beside the
   Contact headline, one per way to reach me (GitHub, LinkedIn when it's set,
   email), each holding its brand mark in front of it. They drift and turn on
   their own; hover one and it lifts and the cursor names it, click to go
   there. Transparent canvas: nothing but the crystals on the black.
--------------------------------------------------------------------------- */

const LOGO_FIT = 0.95
const CAMERA_Z = 9

// LinkedIn was pulled from simple-icons over trademark policy, so its glyph
// path is embedded directly.
const siLinkedinPath =
  'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z'

// Built from content.ts; a channel with no address (an unset LinkedIn) drops
// out and the rest spread to fill the space.
export const CRYSTALS = [
  { key: 'github', path: siGithub.path, tint: '#f2f1eb', href: site.github, label: 'GitHub' },
  { key: 'linkedin', path: siLinkedinPath, tint: '#6fb2e8', href: site.linkedin, label: 'LinkedIn' },
  { key: 'gmail', path: siGmail.path, tint: '#ef5b4c', href: `mailto:${site.email}`, label: 'Email' },
].filter((node) => node.href)

const geometryCache = new Map<string, THREE.BufferGeometry>()
function logoGeometry(path: string) {
  const cached = geometryCache.get(path)
  if (cached) return cached
  let geometry: THREE.BufferGeometry
  try {
    const parsed = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${path}"/></svg>`)
    const shapes: THREE.Shape[] = []
    for (const p of parsed.paths) shapes.push(...SVGLoader.createShapes(p))
    if (!shapes.length) throw new Error('no shapes in icon path')
    const g = new THREE.ExtrudeGeometry(shapes, { depth: 4, bevelEnabled: true, bevelThickness: 1, bevelSize: 0.5, bevelSegments: 3, curveSegments: 16 })
    g.center()
    g.applyMatrix4(new THREE.Matrix4().makeScale(1, -1, 1)) // SVG is y-down
    g.computeVertexNormals()
    g.computeBoundingBox()
    const size = new THREE.Vector3()
    g.boundingBox!.getSize(size)
    const s = LOGO_FIT / Math.max(size.x || 1, size.y || 1)
    g.scale(s, s, s)
    geometry = g
  } catch {
    geometry = new THREE.BoxGeometry(LOGO_FIT * 0.8, LOGO_FIT * 0.8, 0.4)
  }
  geometryCache.set(path, geometry)
  return geometry
}

// A sharp-faceted gem: a non-indexed icosahedron (a hard normal per face),
// stretched tall and tipped so it always shows a corner.
function useCrystalGeometry() {
  return useMemo(() => {
    const g = new THREE.IcosahedronGeometry(1, 0).toNonIndexed()
    g.scale(1, 1.6, 1)
    g.rotateZ(0.18)
    g.rotateY(0.5)
    g.computeVertexNormals()
    return g
  }, [])
}

// Where crystal i floats, as fractions of the canvas (x: -0.5..0.5 of its
// width, y: -0.5..0.5 of its height), for 1, 2 or 3 crystals.
// Where crystal i floats, as fractions of the canvas (x: -0.5..0.5 of its
// width, y: -0.5..0.5 of its height): a level row, for 1, 2 or 3 crystals.
const LAYOUTS: [number, number][][] = [
  [[0, 0]],
  [
    [-0.2, 0],
    [0.2, 0],
  ],
  [
    [-0.3, 0],
    [0, 0],
    [0.3, 0],
  ],
]

// The prism glow. Two soft layers drawn round each gem, without touching its
// shape: a halo of light behind it with a slow ring of spectrum in it, and a
// skin of colour over the facets, each face its own hue and strongest at the
// edges, the way white light splits coming out of cut glass.
const haloVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`
const haloFragment = /* glsl */ `
  uniform float uGlow;
  uniform float uTime;
  uniform vec3 uTint;
  varying vec2 vUv;
  void main() {
    vec2 q = vUv * 2.0 - 1.0;
    float r = length(q);
    float ang = atan(q.y, q.x) / 6.2832;
    float core = exp(-r * r * 4.0) * 0.68;
    vec3 spec = 0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + ang + uTime * 0.04));
    float ring = exp(-pow((r - 0.5) / 0.17, 2.0)) * 0.4;
    float sum = core + ring;
    vec3 warm = mix(vec3(1.0, 0.95, 0.88), uTint, 0.25);
    vec3 col = (warm * core + spec * ring) / max(sum, 1e-4);
    gl_FragColor = vec4(col, sum * uGlow * smoothstep(0.95, 0.55, r));
  }
`
const skinVertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vPos;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPos = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`
const skinFragment = /* glsl */ `
  uniform float uGlow;
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vPos;
  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vPos);
    float edge = pow(1.0 - abs(dot(N, V)), 2.2);
    vec3 hue = 0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + dot(N, vec3(0.62, 0.71, 0.33)) * 1.3 + uTime * 0.05));
    vec3 col = mix(vec3(1.0), hue, 0.8) * (0.75 + 0.6 * edge);
    gl_FragColor = vec4(col, (0.1 + 0.6 * edge) * uGlow);
  }
`
function makeGlow(tint: string) {
  const halo = new THREE.ShaderMaterial({
    vertexShader: haloVertex,
    fragmentShader: haloFragment,
    uniforms: { uGlow: { value: 0 }, uTime: { value: 0 }, uTint: { value: new THREE.Color(tint) } },
    transparent: true,
    depthWrite: false,
  })
  const skin = new THREE.ShaderMaterial({
    vertexShader: skinVertex,
    fragmentShader: skinFragment,
    uniforms: { uGlow: { value: 0 }, uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
  return { halo, skin }
}

function Crystal({ index, total, focus, start }: { index: number; total: number; focus: MotionValue<number>; start: { current: number } }) {
  const node = CRYSTALS[index]
  const viewport = useThree((s) => s.viewport)
  const group = useRef<THREE.Group>(null)
  const gem = useRef<THREE.Mesh>(null)
  const mark = useRef<THREE.Group>(null)
  const markMat = useRef<THREE.MeshStandardMaterial>(null)
  const crystalGeo = useCrystalGeometry()
  const logoGeo = useMemo(() => logoGeometry(node.path), [node.path])
  const tint = useMemo(() => new THREE.Color(node.tint), [node.tint])
  const seed = index * 1.9
  const glow = useMemo(() => makeGlow(node.tint), [node.tint])
  const hot = useRef(0)
  const lift = useRef(0)
  const liftVel = useRef(0)

  useFrame((state, delta) => {
    const g = group.current
    if (!g) return
    const t = state.clock.elapsedTime
    const dt = Math.min(delta, 0.05)
    const isHot = Math.round(focus.get()) === index && focus.get() > -0.5
    hot.current += ((isHot ? 1 : 0) - hot.current) * Math.min(1, dt * 7)
    // a springy lift on hover
    const accel = ((isHot ? 1 : 0) - lift.current) * 160 - liftVel.current * 18
    liftVel.current += accel * dt
    lift.current += liftVel.current * dt
    // each rises in from below when the crystals first show, one after another
    const a = Math.min(1, Math.max(0, (start.current - index * 0.18) / 0.9))
    const arrive = 1 - Math.pow(1 - a, 3)
    const [fx, fy] = (LAYOUTS[total - 1] ?? LAYOUTS[2])[index] ?? [0, 0]
    // sized to the space it has: never taller than a third of it
    const size = Math.min(1, viewport.height / 4.6, viewport.width / (3.3 * total))
    g.position.set(fx * viewport.width, fy * viewport.height + Math.sin(t * 0.7 + seed) * 0.14 + lift.current * 0.35 - (1 - arrive) * 1.4, 0.3 * hot.current)
    g.scale.setScalar(Math.max(0.001, size * (0.6 + 0.4 * arrive) * (1 + 0.06 * hot.current)))
    g.visible = arrive > 0.002
    if (gem.current) {
      gem.current.rotation.y = seed + t * (0.28 + 0.3 * hot.current) + (1 - arrive) * 2.4
      gem.current.rotation.x = Math.sin(t * 0.4 + seed) * 0.1
    }
    if (mark.current) {
      mark.current.rotation.y = Math.sin(t * 0.5 + seed) * 0.22
      mark.current.rotation.x = Math.cos(t * 0.37 + seed) * 0.07
    }
    if (markMat.current) markMat.current.emissiveIntensity = 0.28 + 0.5 * hot.current
    const lit = arrive * (0.85 + 0.45 * hot.current)
    for (const m of [glow.halo, glow.skin]) {
      m.uniforms.uGlow.value = lit
      m.uniforms.uTime.value = t + seed
    }
  })

  return (
    <group
      ref={group}
      onPointerOver={(e) => {
        e.stopPropagation()
        focus.set(index)
      }}
      onPointerOut={() => {
        if (Math.round(focus.get()) === index) focus.set(-1)
      }}
      onClick={(e) => {
        e.stopPropagation()
        if (node.href.startsWith('mailto:')) window.location.href = node.href
        else window.open(node.href, '_blank', 'noopener,noreferrer')
      }}
    >
      {/* a generous, invisible hit area round the crystal */}
      <mesh scale={[2.3, 3.4, 2.3]}>
        <boxGeometry />
        <meshBasicMaterial colorWrite={false} depthWrite={false} />
      </mesh>
      {/* the glow behind the gem */}
      <mesh position={[0, 0, -1.4]} scale={[4.6, 4.6, 1]} material={glow.halo} renderOrder={1}>
        <planeGeometry />
      </mesh>
      <mesh ref={gem} geometry={crystalGeo}>
        {/* colour over its facets, turning with it */}
        <mesh geometry={crystalGeo} material={glow.skin} scale={1.004} renderOrder={2} />
        <MeshTransmissionMaterial
          transmissionSampler
          backside
          samples={6}
          resolution={256}
          transmission={1}
          thickness={1.5}
          ior={1.45}
          roughness={0.05}
          chromaticAberration={0.12}
          anisotropy={0.2}
          distortion={0.14}
          distortionScale={0.28}
          temporalDistortion={0.06}
          color="#eeeaff"
          attenuationColor="#ffe2b0"
          attenuationDistance={2.4}
          envMapIntensity={1.4}
        />
      </mesh>
      {/* the brand mark, floated in front of the glass so it reads crisp */}
      <group ref={mark} position={[0, 0, 1.6]}>
        <mesh geometry={logoGeo}>
          <meshStandardMaterial ref={markMat} color={tint} emissive={tint} emissiveIntensity={0.28} metalness={0.4} roughness={0.28} envMapIntensity={1.4} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

function Scene({ focus, active }: { focus: MotionValue<number>; active: boolean }) {
  // The arrival clock starts the first time the crystals are shown.
  const start = useRef(0)
  const begun = useRef(false)
  if (active) begun.current = true
  useFrame((_, delta) => {
    if (begun.current && start.current < 2) start.current += Math.min(delta, 0.05) / 1.1
  })
  return (
    <>
      <ambientLight intensity={0.5} color="#8a7aa0" />
      <directionalLight position={[4, 5, 6]} intensity={1.4} color="#ffe9c2" />
      <directionalLight position={[-6, -2, 2]} intensity={0.6} color="#8fb2ff" />
      <Environment resolution={256} frames={1}>
        <color attach="background" args={['#050505']} />
        <Lightformer form="rect" intensity={3} color="#fff0d6" scale={[10, 10, 1]} position={[0, 6, -9]} />
        <Lightformer form="ring" intensity={2.4} color="#9fd0ff" scale={[6, 6, 1]} position={[-9, 1, -3]} />
        <Lightformer form="circle" intensity={2.2} color="#ffb27a" scale={[6, 6, 1]} position={[9, -2, -3]} />
      </Environment>
      {CRYSTALS.map((node, i) => (
        <Crystal key={node.key} index={i} total={CRYSTALS.length} focus={focus} start={start} />
      ))}
    </>
  )
}

export default function ContactCrystals({ focus, active }: { focus: MotionValue<number>; active: boolean }) {
  const { canvasKey, onCreated } = useWebGLResilience()
  return (
    <Canvas
      className="ct-prisms-canvas"
      key={canvasKey}
      onCreated={(state) => {
        // the glass samples a half-size buffer: invisible through it, a quarter of the cost
        state.gl.transmissionResolutionScale = 0.5
        onCreated(state)
      }}
      resize={{ scroll: false, offsetSize: true }}
      onPointerLeave={() => focus.set(-1)}
      onPointerMissed={() => focus.set(-1)}
      frameloop={active ? 'always' : 'demand'}
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, CAMERA_Z], fov: 32 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
    >
      <Suspense fallback={null}>
        <Scene focus={focus} active={active} />
      </Suspense>
    </Canvas>
  )
}
