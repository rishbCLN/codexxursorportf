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
   CONTACT PRISMS — a row of clear glass prisms, one per way to reach me
   (GitHub, LinkedIn, email). Each is a triangular prism of clear, dispersive
   glass with its mark floating inside it, so you see the mark through the
   glass, bent and edged in colour as the prism turns. Hover one and it turns
   to face you and the cursor names it; click to go there. Transparent canvas:
   nothing but glass on the black.
--------------------------------------------------------------------------- */

const LOGO_FIT = 0.78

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

// A triangular prism with flat faces (non-indexed, so each face keeps its own
// hard normal), standing upright, and the outline of its edges.
function usePrism() {
  return useMemo(() => {
    const g = new THREE.CylinderGeometry(1.05, 1.05, 2.5, 3, 1).toNonIndexed()
    g.computeVertexNormals()
    const edges = new THREE.EdgesGeometry(g, 1)
    return { g, edges }
  }, [])
}

function Prism({ index, total, focus, start }: { index: number; total: number; focus: MotionValue<number>; start: { current: number } }) {
  const node = PRISMS[index]
  const viewport = useThree((s) => s.viewport)
  const group = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const mark = useRef<THREE.Group>(null)
  const markMat = useRef<THREE.MeshStandardMaterial>(null)
  const edgeMat = useRef<THREE.LineBasicMaterial>(null)
  const { g: prismGeo, edges } = usePrism()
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
    const size = Math.min(1, (slot * 0.62) / 2.1, viewport.height / 3.6)
    const x = (index - (total - 1) / 2) * slot
    g.position.set(x, Math.sin(t * 0.6 + seed) * 0.12 + lift.current * 0.3 - (1 - arrive) * 1.6, 0.25 * hot.current)
    g.scale.setScalar(Math.max(0.001, size * (0.7 + 0.3 * arrive)))
    g.visible = arrive > 0.002
    if (body.current) {
      // turning slowly on its own; on hover it turns a face to you
      const idle = seed + t * 0.22 + (1 - arrive) * 2
      const face = Math.round((idle - Math.PI / 6) / ((Math.PI * 2) / 3)) * ((Math.PI * 2) / 3) + Math.PI / 6
      body.current.rotation.y = THREE.MathUtils.lerp(idle, face, hot.current)
      body.current.rotation.z = Math.sin(t * 0.35 + seed) * 0.05
    }
    if (mark.current) {
      mark.current.rotation.y = Math.sin(t * 0.5 + seed) * 0.35
      mark.current.position.y = Math.sin(t * 0.8 + seed) * 0.06
    }
    if (markMat.current) markMat.current.emissiveIntensity = 0.3 + 0.7 * hot.current
    if (edgeMat.current) edgeMat.current.opacity = 0.22 + 0.4 * hot.current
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
      <group ref={body}>
        <mesh geometry={prismGeo}>
          <MeshTransmissionMaterial
            transmissionSampler
            backside
            backsideThickness={0.4}
            samples={6}
            resolution={256}
            transmission={1}
            thickness={0.9}
            ior={1.52}
            roughness={0}
            chromaticAberration={0.5}
            anisotropy={0.1}
            distortion={0}
            temporalDistortion={0}
            color="#ffffff"
            envMapIntensity={1.1}
          />
        </mesh>
        <lineSegments geometry={edges}>
          <lineBasicMaterial ref={edgeMat} color="#ffffff" transparent opacity={0.22} />
        </lineSegments>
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
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 5, 6]} intensity={1.2} />
      <Environment resolution={256} frames={1}>
        <color attach="background" args={['#050505']} />
        <Lightformer form="rect" intensity={4} color="#ffffff" scale={[12, 2, 1]} position={[0, 5, -6]} />
        <Lightformer form="rect" intensity={2.4} color="#ffe2b0" scale={[2, 10, 1]} position={[-7, 0, -2]} />
        <Lightformer form="rect" intensity={2.4} color="#b8d8ff" scale={[2, 10, 1]} position={[7, 0, -2]} />
      </Environment>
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
        // the glass samples a half-size buffer: invisible through it, a quarter of the cost
        state.gl.transmissionResolutionScale = 0.5
        onCreated(state)
      }}
      resize={{ scroll: false, offsetSize: true }}
      onPointerLeave={() => focus.set(-1)}
      onPointerMissed={() => focus.set(-1)}
      frameloop={active ? 'always' : 'demand'}
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 9], fov: 30 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
    >
      <Suspense fallback={null}>
        <Scene focus={focus} active={active} />
      </Suspense>
    </Canvas>
  )
}
