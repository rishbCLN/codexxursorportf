import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, useMemo, useRef } from 'react'
import type { MotionValue } from 'framer-motion'
import * as THREE from 'three'
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js'
import { siGithub, siGmail } from 'simple-icons'
import { site } from './content'
import { useWebGLResilience } from './useWebGLResilience'

/* ---------------------------------------------------------------------------
   CONTACT PRISMS — a row of clear glass prisms, one per way to reach me
   (GitHub, LinkedIn, email). On a black stage, glass is only ever seen by
   what it does to light: so each prism is drawn as light alone — the studio
   strips it reflects (split into colour at their edges, as a prism splits
   white light), a thin-film rainbow where the faces turn away, bright bevelled
   edges, and its far faces seen faintly through the near ones. Nothing paints
   the body itself, so it stays perfectly clear, and the mark inside is sharp
   vector geometry, seen straight through the glass. Hover one and it turns a
   face to you and brightens; click to go there.
--------------------------------------------------------------------------- */

const LOGO_FIT = 0.66
const STAGE = '#050505' // the Contact ground once the light has collapsed (.ct-stage)

// LinkedIn was pulled from simple-icons over trademark policy, so its glyph
// path is embedded directly.
const siLinkedinPath =
  'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z'

// Same order as `socials` in content.ts, so the cursor can name them.
export const PRISMS = [
  { key: 'github', path: siGithub.path, tint: '#f2f1eb', href: site.github, label: 'GitHub' },
  { key: 'linkedin', path: siLinkedinPath, tint: '#5aa6e8', href: site.linkedin, label: 'LinkedIn' },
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
    const g = new THREE.ExtrudeGeometry(shapes, { depth: 3, bevelEnabled: true, bevelThickness: 0.8, bevelSize: 0.4, bevelSegments: 3, curveSegments: 16 })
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
    geometry = new THREE.BoxGeometry(LOGO_FIT * 0.8, LOGO_FIT * 0.8, 0.3)
  }
  geometryCache.set(path, geometry)
  return geometry
}

// A triangular prism standing upright, its corners and rims rounded so every
// edge carries a sliver of highlight, as cut glass does.
const RADIUS = 1.15
const HEIGHT = 2.5
function makePrism() {
  const r = RADIUS * 0.94
  const corner = 0.16
  const pts = [0, 1, 2].map((i) => {
    const a = Math.PI / 2 + (i * Math.PI * 2) / 3
    return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r)
  })
  const shape = new THREE.Shape()
  for (let i = 0; i < 3; i++) {
    const p = pts[i]
    const prev = pts[(i + 2) % 3]
    const next = pts[(i + 1) % 3]
    const a = p.clone().lerp(prev, corner)
    const b = p.clone().lerp(next, corner)
    if (i === 0) shape.moveTo(a.x, a.y)
    else shape.lineTo(a.x, a.y)
    shape.quadraticCurveTo(p.x, p.y, b.x, b.y)
  }
  shape.closePath()
  const bevel = 0.07
  const g = new THREE.ExtrudeGeometry(shape, { depth: HEIGHT - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 10 })
  g.center()
  g.rotateX(-Math.PI / 2)
  g.computeVertexNormals()
  return g
}

// Light only, added onto the black. Everything is worked out from the
// reflected view ray against a fixed set of studio lights, so the glints slide
// across the faces as the prism turns.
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
  uniform float uHot;
  uniform float uTime;
  uniform vec3 uTint;
  uniform vec3 uEye;
  varying vec3 vNormal;
  varying vec3 vPos;
  float band(float x, float c, float w) { float d = (x - c) / w; return exp(-d * d); }
  void main() {
    vec3 V = normalize(cameraPosition - vPos);
    vec3 N = normalize(vNormal);
    if (!gl_FrontFacing) N = -N;
    float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
    // reflections are traced from a near, raised eye, so a flat face sweeps
    // through the lights from one end to the other as studio glass does
    vec3 R = reflect(-normalize(uEye - vPos), N);
    float F = 0.05 + 0.95 * pow(1.0 - ndv, 4.0);
    // each light is split into red, green and blue at slightly different
    // angles: the highlight's edges come out in rainbow, as through a prism
    vec3 split = vec3(-0.055, 0.0, 0.055);
    float wide = smoothstep(1.0, 0.3, abs(R.x));
    vec3 top = vec3(band(R.y + split.r, 0.5, 0.13), band(R.y, 0.5, 0.13), band(R.y + split.b, 0.5, 0.13)) * wide * 1.1;
    float tall = smoothstep(0.95, 0.2, abs(R.y));
    vec3 right = vec3(band(R.x + split.r, 0.62, 0.075), band(R.x, 0.62, 0.075), band(R.x + split.b, 0.62, 0.075)) * tall * vec3(0.86, 0.94, 1.0);
    vec3 left = vec3(band(R.x - split.r, -0.6, 0.085), band(R.x, -0.6, 0.085), band(R.x - split.b, -0.6, 0.085)) * tall * 0.75;
    float key = pow(max(dot(R, normalize(vec3(0.3, 0.35, 0.89))), 0.0), 60.0) * 2.2;
    float fill = 0.018 + 0.03 * (R.y * 0.5 + 0.5);
    float sky = smoothstep(0.55, 0.98, R.y) * 0.75;
    vec3 lights = (top + right + left + vec3(key + fill + sky) * vec3(0.94, 0.97, 1.0)) * (0.35 + 0.65 * F);
    // thin-film colour where the faces turn away from you
    vec3 film = 0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + (1.0 - ndv) * 3.2 + R.y * 0.6 + uTime * 0.03));
    float edge = pow(1.0 - ndv, 6.0);
    float graze = pow(1.0 - ndv, 12.0) * (1.0 - 0.85 * abs(N.y));
    vec3 col = lights + film * graze * 1.1 + uTint * F * 0.06 + vec3(edge * 0.35);
    col *= uIntensity * (1.0 + 0.55 * uHot);
    gl_FragColor = vec4(col, 1.0);
  }
`
function makeGlass(side: THREE.Side, intensity: number, tint: string) {
  return new THREE.ShaderMaterial({
    vertexShader: glassVertex,
    fragmentShader: glassFragment,
    uniforms: { uIntensity: { value: intensity }, uHot: { value: 0 }, uTime: { value: 0 }, uTint: { value: new THREE.Color(tint) }, uEye: { value: new THREE.Vector3() } },
    side,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
}

function Prism({ index, total, focus, start }: { index: number; total: number; focus: MotionValue<number>; start: { current: number } }) {
  const node = PRISMS[index]
  const viewport = useThree((s) => s.viewport)
  const group = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const mark = useRef<THREE.Group>(null)
  const markMat = useRef<THREE.MeshStandardMaterial>(null)
  const prismGeo = useMemo(makePrism, [])
  const back = useMemo(() => makeGlass(THREE.BackSide, 0.55, node.tint), [node.tint])
  const front = useMemo(() => makeGlass(THREE.FrontSide, 1.15, node.tint), [node.tint])
  const logoGeo = useMemo(() => logoGeometry(node.path), [node.path])
  const tint = useMemo(() => new THREE.Color(node.tint), [node.tint])
  const seed = index * 2.3
  const hot = useRef(0)
  const lift = useRef(0)
  const liftVel = useRef(0)

  useFrame((state, delta) => {
    const g = group.current
    if (!g) return
    const t = state.clock.elapsedTime
    const dt = Math.min(delta, 0.05)
    const isHot = focus.get() > -0.5 && Math.round(focus.get()) === index
    hot.current += ((isHot ? 1 : 0) - hot.current) * Math.min(1, dt * 6)
    const accel = ((isHot ? 1 : 0) - lift.current) * 150 - liftVel.current * 17
    liftVel.current += accel * dt
    lift.current += liftVel.current * dt
    // they rise in one after another when first shown
    const a = Math.min(1, Math.max(0, (start.current - index * 0.2) / 0.95))
    const arrive = 1 - Math.pow(1 - a, 3)
    // a row, evenly spread across the space, sized to fit it
    const slot = viewport.width / total
    const size = Math.min(1, (slot * 0.76) / 2.1, viewport.height / 3.4)
    const x = (index - (total - 1) / 2) * slot
    g.position.set(x, Math.sin(t * 0.6 + seed) * 0.12 + lift.current * 0.3 - (1 - arrive) * 1.6, 0.25 * hot.current)
    g.scale.setScalar(Math.max(0.001, size * (0.7 + 0.3 * arrive)))
    g.visible = arrive > 0.002
    if (body.current) {
      // turning slowly on its own; on hover it turns a face to you
      const idle = seed + t * 0.22 + (1 - arrive) * 2
      // a flat face is square to the camera every third of a turn
      const face = Math.round(idle / ((Math.PI * 2) / 3)) * ((Math.PI * 2) / 3)
      body.current.rotation.y = THREE.MathUtils.lerp(idle, face, hot.current)
      body.current.rotation.z = Math.sin(t * 0.35 + seed) * 0.05
      // tipped a little toward you, so the triangle of its top reads
      body.current.rotation.x = 0.2
    }
    if (mark.current) {
      mark.current.rotation.y = Math.sin(t * 0.5 + seed) * 0.35
      mark.current.position.y = Math.sin(t * 0.8 + seed) * 0.06
    }
    if (markMat.current) markMat.current.emissiveIntensity = 0.3 + 0.7 * hot.current
    const eye = front.uniforms.uEye.value as THREE.Vector3
    eye.set(g.position.x, g.position.y + 0.45 * g.scale.x, g.position.z + 2.4 * g.scale.x)
    back.uniforms.uEye.value.copy(eye)
    for (const m of [back, front]) {
      m.uniforms.uHot.value = hot.current
      m.uniforms.uTime.value = t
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
      {/* a generous, invisible hit area */}
      <mesh scale={[2.3, 2.9, 2.3]}>
        <boxGeometry />
        <meshBasicMaterial colorWrite={false} depthWrite={false} />
      </mesh>
      {/* the mark, inside the glass */}
      <group ref={mark}>
        <mesh geometry={logoGeo}>
          <meshStandardMaterial ref={markMat} color={tint} emissive={tint} emissiveIntensity={0.3} metalness={0.2} roughness={0.35} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      </group>
      {/* the far faces, faint, then the mark, then the near faces over it */}
      <group ref={body}>
        <mesh geometry={prismGeo} material={back} renderOrder={1} />
        <mesh geometry={prismGeo} material={front} renderOrder={3} />
      </group>
    </group>
  )
}

function Scene({ focus, active }: { focus: MotionValue<number>; active: boolean }) {
  // the arrival clock starts the first time the prisms are shown
  const start = useRef(0)
  const begun = useRef(false)
  if (active) begun.current = true
  useFrame((_, delta) => {
    if (begun.current && start.current < 2) start.current += Math.min(delta, 0.05) / 1.2
  })
  return (
    <>
      <color attach="background" args={[STAGE]} />
      <ambientLight intensity={0.7} />
      <directionalLight position={[3, 5, 6]} intensity={1.4} />
      <directionalLight position={[-4, -2, 4]} intensity={0.4} color="#ffd9a8" />
      {PRISMS.map((node, i) => (
        <Prism key={node.key} index={i} total={PRISMS.length} focus={focus} start={start} />
      ))}
    </>
  )
}

export default function ContactPrisms({ focus, active }: { focus: MotionValue<number>; active: boolean }) {
  const { canvasKey, onCreated } = useWebGLResilience()
  return (
    <Canvas
      className="ct-prisms-canvas"
      key={canvasKey}
      onCreated={(state) => {
        onCreated(state)
      }}
      resize={{ scroll: false, offsetSize: true }}
      onPointerLeave={() => focus.set(-1)}
      onPointerMissed={() => focus.set(-1)}
      frameloop={active ? 'always' : 'demand'}
      dpr={[1, 2]}
      camera={{ position: [0, 0, 9], fov: 30 }}
      // opaque, the exact colour of the stage behind it: light adds onto black
      gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
    >
      <Suspense fallback={null}>
        <Scene focus={focus} active={active} />
      </Suspense>
    </Canvas>
  )
}
