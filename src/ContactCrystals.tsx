import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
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
   email), each clear as water with its brand mark centred inside it, and a
   soft prism glow behind. They turn slowly on their own; hover one and it
   lifts and the cursor names it, click to go there.
--------------------------------------------------------------------------- */

const LOGO_FIT = 0.82
const STAGE = '#050505' // the Contact ground once its light has collapsed (.ct-stage)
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

// The prism glow: a halo of light behind each gem with a slow ring of
// spectrum in it.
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
    // hollow in the middle, so the glass in front stays clear: a soft glow
    // round the gem's outline (the plane is as tall as the gem is), in
    // spectrum colours that drift slowly round it
    float sum = smoothstep(0.3, 0.48, r) * exp(-pow((r - 0.5) / 0.2, 2.0)) * 0.5;
    vec3 spec = 0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + ang + uTime * 0.04));
    vec3 warm = mix(vec3(1.0, 0.95, 0.88), uTint, 0.25);
    vec3 col = mix(warm, spec, 0.7);
    gl_FragColor = vec4(col, sum * uGlow * smoothstep(0.98, 0.75, r));
  }
`
// The gem itself is clear: drawn as light alone, added onto the black, so
// nothing paints its body and you see straight through it to the mark inside.
// What shows is what cut glass does to light: studio reflections sliding over
// the facets as it turns (traced from a near eye, so a flat face sweeps
// through them), split into rainbow at their edges as a prism splits white
// light, each facet catching its own hue at a grazing angle, and its far
// facets seen faintly through the near ones.
const glassVertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vPos;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPos = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`
const glassFragment = /* glsl */ `
  uniform float uIntensity;
  uniform float uGlow;
  uniform float uTime;
  uniform vec3 uEye;
  varying vec3 vNormal;
  varying vec3 vPos;
  float band(float x, float c, float w) { float d = (x - c) / w; return exp(-d * d); }
  void main() {
    vec3 V = normalize(cameraPosition - vPos);
    vec3 N = normalize(vNormal);
    if (!gl_FrontFacing) N = -N;
    float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
    float F = 0.04 + 0.96 * pow(1.0 - ndv, 4.0);
    vec3 R = reflect(-normalize(uEye - vPos), N);
    vec3 split = vec3(-0.05, 0.0, 0.05);
    float wide = smoothstep(1.0, 0.3, abs(R.x));
    vec3 top = vec3(band(R.y + split.r, 0.5, 0.12), band(R.y, 0.5, 0.12), band(R.y + split.b, 0.5, 0.12)) * wide;
    float tall = smoothstep(0.95, 0.2, abs(R.y));
    vec3 right = vec3(band(R.x + split.r, 0.62, 0.08), band(R.x, 0.62, 0.08), band(R.x + split.b, 0.62, 0.08)) * tall * vec3(0.86, 0.94, 1.0);
    vec3 left = vec3(band(R.x - split.r, -0.6, 0.09), band(R.x, -0.6, 0.09), band(R.x - split.b, -0.6, 0.09)) * tall * 0.75;
    float key = pow(max(dot(R, normalize(vec3(0.3, 0.35, 0.89))), 0.0), 60.0) * 2.0;
    float sky = smoothstep(0.6, 0.98, R.y) * 0.4;
    vec3 lights = (top + right + left + vec3(key + sky)) * (0.3 + 0.7 * F);
    vec3 hue = 0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + dot(N, vec3(0.62, 0.71, 0.33)) * 1.3 + uTime * 0.03));
    float edge = pow(1.0 - ndv, 3.5);
    vec3 col = lights + hue * edge * (0.5 + 0.35 * uGlow) + vec3(edge * 0.1);
    gl_FragColor = vec4(col * uIntensity, 1.0);
  }
`
function makeGlass(side: THREE.Side, intensity: number) {
  return new THREE.ShaderMaterial({
    vertexShader: glassVertex,
    fragmentShader: glassFragment,
    uniforms: { uIntensity: { value: intensity }, uGlow: { value: 0 }, uTime: { value: 0 }, uEye: { value: new THREE.Vector3() } },
    side,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
}
function makeGlow(tint: string) {
  const halo = new THREE.ShaderMaterial({
    vertexShader: haloVertex,
    fragmentShader: haloFragment,
    uniforms: { uGlow: { value: 0 }, uTime: { value: 0 }, uTint: { value: new THREE.Color(tint) } },
    transparent: true,
    depthWrite: false,
  })
  const back = makeGlass(THREE.BackSide, 0.32)
  const front = makeGlass(THREE.FrontSide, 0.8)
  return { halo, back, front }
}

function Crystal({ index, total, focus, start }: { index: number; total: number; focus: MotionValue<number>; start: { current: number } }) {
  const node = CRYSTALS[index]
  const viewport = useThree((s) => s.viewport)
  const group = useRef<THREE.Group>(null)
  const gem = useRef<THREE.Group>(null)
  const mark = useRef<THREE.Group>(null)
  const markMat = useRef<THREE.MeshStandardMaterial>(null)
  const crystalGeo = useCrystalGeometry()
  const logoGeo = useMemo(() => logoGeometry(node.path), [node.path])
  const tint = useMemo(() => new THREE.Color(node.tint), [node.tint])
  const seed = index * 1.9
  const glow = useMemo(() => makeGlow(node.tint), [node.tint])
  const hot = useRef(0)
  const spin = useRef(0)
  const lift = useRef(0)
  const turn = useRef(0)
  const turnTarget = useRef(0)
  const wasHot = useRef(false)

  useFrame((state, delta) => {
    const g = group.current
    if (!g) return
    const t = state.clock.elapsedTime
    const dt = Math.min(delta, 0.05)
    const isHot = Math.round(focus.get()) === index && focus.get() > -0.5
    hot.current += ((isHot ? 1 : 0) - hot.current) * Math.min(1, dt * 7)
    // on hover: a small, eased lift (no bounce), and one quarter turn, eased
    // in and out, started the moment the pointer arrives
    lift.current += ((isHot ? 1 : 0) - lift.current) * (1 - Math.exp(-dt * 4.5))
    if (isHot && !wasHot.current) turnTarget.current += Math.PI / 2
    wasHot.current = isHot
    turn.current += (turnTarget.current - turn.current) * (1 - Math.exp(-dt * 3.2))
    // each rises in from below when the crystals first show, one after another
    const a = Math.min(1, Math.max(0, (start.current - index * 0.18) / 0.9))
    const arrive = 1 - Math.pow(1 - a, 3)
    const [fx, fy] = (LAYOUTS[total - 1] ?? LAYOUTS[2])[index] ?? [0, 0]
    // sized to the space it has: never taller than a third of it
    const size = Math.min(1, viewport.height / 4.6, viewport.width / (3.3 * total))
    g.position.set(fx * viewport.width, fy * viewport.height + Math.sin(t * 0.45 + seed) * 0.08 + lift.current * 0.22 - (1 - arrive) * 1.4, 0.3 * hot.current)
    g.scale.setScalar(Math.max(0.001, size * (0.6 + 0.4 * arrive) * (1 + 0.04 * hot.current)))
    g.visible = arrive > 0.002
    if (gem.current) {
      // one calm, steady turn (a full one every 70s or so), plus the eased
      // quarter turn a hover gives it
      spin.current += dt * 0.09
      gem.current.rotation.y = seed + spin.current + turn.current + (1 - arrive) * 1.2
      gem.current.rotation.x = 0.08
    }
    if (mark.current) {
      // the mark stays square to you, centred in the glass, barely swaying
      mark.current.rotation.y = Math.sin(t * 0.32 + seed) * 0.12
      mark.current.rotation.x = 0
    }
    if (markMat.current) markMat.current.emissiveIntensity = 0.28 + 0.5 * hot.current
    const lit = arrive * (0.85 + 0.45 * hot.current)
    glow.halo.uniforms.uGlow.value = lit
    glow.halo.uniforms.uTime.value = t + seed
    const eye = glow.front.uniforms.uEye.value as THREE.Vector3
    eye.set(g.position.x, g.position.y + 0.5 * g.scale.x, g.position.z + 2.6 * g.scale.x)
    for (const m of [glow.back, glow.front]) {
      m.uniforms.uEye.value.copy(eye)
      m.uniforms.uGlow.value = hot.current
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
      <mesh position={[0, 0, -1.4]} scale={[3.9, 5.6, 1]} material={glow.halo} renderOrder={1}>
        <planeGeometry />
      </mesh>
      {/* the gem: its far facets, then (the mark, opaque, inside it) its near ones */}
      <group ref={gem}>
        <mesh geometry={crystalGeo} material={glow.back} renderOrder={2} />
        <mesh geometry={crystalGeo} material={glow.front} renderOrder={3} />
      </group>
      {/* the brand mark, centred inside the clear glass */}
      <group ref={mark}>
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
      <color attach="background" args={[STAGE]} />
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
      onCreated={onCreated}
      resize={{ scroll: false, offsetSize: true }}
      onPointerLeave={() => focus.set(-1)}
      onPointerMissed={() => focus.set(-1)}
      frameloop={active ? 'always' : 'demand'}
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, CAMERA_Z], fov: 32 }}
      // opaque, the exact colour of the stage behind it: the glass is light
      // added onto black
      gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
    >
      <Suspense fallback={null}>
        <Scene focus={focus} active={active} />
      </Suspense>
    </Canvas>
  )
}
