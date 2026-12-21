import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import type { MotionValue } from 'framer-motion'
import * as THREE from 'three'
import type { Project } from './content'
import { FramerClock } from './FramerClock'
import { useWebGLResilience } from './useWebGLResilience'
import { ANG, COLUMN_BOTTOM, COLUMN_R, FOV, LEAD, RISE, R_CAM, R_CAM_TALL, R_PEDESTAL, climb, columnTop, exhibitOf, isTall, viewOffset } from './workPath'
import type { ExhibitSpec } from './workPath'
import { Amphora, Anvil, Coin, Laurel, MarbleCursor, MarbleDuck, PixelShades, Stele } from './workArtifacts'
import { marbleMap, useGold, useMarble } from './workMaterials'

/* ---------------------------------------------------------------------------
   THE CLIMB (3D). One colossal fluted column rising out of the dark, a spiral
   of floating marble steps around it, and a pedestal for every project. The
   camera climbs the spiral with the scroll: it swings round the column between
   exhibits and slows in front of each one, which is lit by its own spotlight.
   The summit carries a gold laurel wreath.

   Everything here is derived from the `projects` list and from `climb()`.
--------------------------------------------------------------------------- */

const smooth = THREE.MathUtils.smoothstep
const spiral = (f: number, out = new THREE.Vector3(), r = R_PEDESTAL) => out.set(Math.cos(f * ANG) * r, f * RISE, Math.sin(f * ANG) * r)
const topOf = columnTop

// ── the column ─────────────────────────────────────────────────────────────

const BOTTOM = COLUMN_BOTTOM

function Column({ n }: { n: number }) {
  const top = topOf(n)
  const { shaft, mat } = useMemo(() => {
    const h = top - BOTTOM
    const g = new THREE.CylinderGeometry(COLUMN_R, COLUMN_R * 1.04, h, 240, 24, true)
    const pos = g.attributes.position as THREE.BufferAttribute
    const v = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i)
      const a = Math.atan2(v.z, v.x)
      const r = Math.hypot(v.x, v.z)
      // 24 concave flutes
      const flute = Math.pow(0.5 + 0.5 * Math.cos(a * 24), 2.2)
      const k = 1 - 0.045 * flute
      pos.setXYZ(i, (v.x / r) * r * k, v.y, (v.z / r) * r * k)
    }
    g.computeVertexNormals()
    g.translate(0, BOTTOM + h / 2, 0)
    const map = marbleMap().clone()
    map.repeat.set(3, h / 7)
    map.needsUpdate = true
    const mat = new THREE.MeshPhysicalMaterial({ map, roughness: 0.36, clearcoat: 0.25, clearcoatRoughness: 0.5, sheen: 0.35, sheenColor: new THREE.Color('#fff2da'), envMapIntensity: 0.75 })
    return { shaft: g, mat }
  }, [top])
  const marble = useMarble('#f4efe5', 0.34)
  const gold = useGold()
  return (
    <group>
      <mesh geometry={shaft} material={mat} />
      {/* capital: echinus, abacus, a gold fillet */}
      <mesh position={[0, top + 0.18, 0]} material={marble}>
        <cylinderGeometry args={[COLUMN_R * 1.32, COLUMN_R * 1.02, 0.36, 96]} />
      </mesh>
      <mesh position={[0, top + 0.52, 0]} material={marble}>
        <boxGeometry args={[COLUMN_R * 2.9, 0.32, COLUMN_R * 2.9]} />
      </mesh>
      <mesh position={[0, top + 0.02, 0]} rotation={[Math.PI / 2, 0, 0]} material={gold}>
        <torusGeometry args={[COLUMN_R * 1.03, 0.035, 12, 120]} />
      </mesh>
    </group>
  )
}

// ── the stairs ─────────────────────────────────────────────────────────────

function Steps({ n }: { n: number }) {
  const marble = useMarble('#e9e3d6', 0.42)
  const list = useMemo(() => {
    const out: { f: number; tilt: number }[] = []
    const per = 11
    for (let k = Math.round(-1.6 * per); k <= Math.round((n - 0.2) * per); k++) {
      const f = k / per
      const near = Math.abs(f - Math.round(f))
      if (near < 0.16 && Math.round(f) >= 0 && Math.round(f) < n) continue // the pedestal stands here
      out.push({ f, tilt: Math.sin(k * 12.9898) * 0.05 })
    }
    return out
  }, [n])
  const set = (mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    const p = new THREE.Vector3()
    const s = new THREE.Vector3(1, 1, 1)
    list.forEach((st, i) => {
      spiral(st.f, p, R_PEDESTAL - 0.1)
      p.y -= 1.05
      e.set(st.tilt, -st.f * ANG - Math.PI / 2, st.tilt * 0.6)
      q.setFromEuler(e)
      m.compose(p, q, s)
      mesh.setMatrixAt(i, m)
    })
    mesh.instanceMatrix.needsUpdate = true
  }
  return (
    <instancedMesh args={[undefined, marble, list.length]} ref={set}>
      <boxGeometry args={[1.05, 0.14, 0.7]} />
    </instancedMesh>
  )
}

// ── dust in the air ────────────────────────────────────────────────────────

function useDotSprite() {
  return useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const ctx = c.getContext('2d')
    if (ctx) {
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
      g.addColorStop(0, 'rgba(255,255,255,1)')
      g.addColorStop(0.35, 'rgba(255,255,255,0.45)')
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 64, 64)
    }
    return new THREE.CanvasTexture(c)
  }, [])
}

function Dust({ n }: { n: number }) {
  const ref = useRef<THREE.Points>(null)
  const sprite = useDotSprite()
  const geo = useMemo(() => {
    const count = 900
    const pos = new Float32Array(count * 3)
    let s = 9
    const r = () => {
      s = (s * 16807) % 2147483647
      return s / 2147483647
    }
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2
      const rad = 2.4 + r() * 8
      pos[i * 3] = Math.cos(a) * rad
      pos[i * 3 + 1] = -8 + r() * (n * RISE + 16)
      pos[i * 3 + 2] = Math.sin(a) * rad
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return g
  }, [n])
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.012
  })
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial map={sprite} color="#f2cf86" size={0.07} sizeAttenuation transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  )
}

// ── sparks off the anvil ───────────────────────────────────────────────────

function Sparks({ heat }: { heat: { current: number } }) {
  const count = 160
  const sprite = useDotSprite()
  const { geo, seeds } = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    const seeds = Array.from({ length: count }, (_, i) => {
      const a = Math.sin(i * 91.7) * 43758.5453
      const r1 = a - Math.floor(a)
      const b = Math.sin(i * 12.9) * 24634.6345
      const r2 = b - Math.floor(b)
      return { phase: r1, dir: r2 * Math.PI * 2, speed: 1.2 + r1 * 1.6, up: 1.4 + r2 * 1.8 }
    })
    return { geo: g, seeds }
  }, [])
  const mat = useRef<THREE.PointsMaterial>(null)
  useFrame((state) => {
    const t = state.clock.elapsedTime
    const pos = geo.attributes.position as THREE.BufferAttribute
    seeds.forEach((s, i) => {
      const age = (t * 0.9 + s.phase) % 1
      const x = Math.cos(s.dir) * s.speed * age * 0.7
      const z = Math.sin(s.dir) * s.speed * age * 0.5
      const y = s.up * age - 2.6 * age * age
      pos.setXYZ(i, 0.2 + x, -0.1 + y, z)
    })
    pos.needsUpdate = true
    if (mat.current) mat.current.opacity = heat.current * (0.75 + 0.25 * Math.sin(t * 13))
  })
  return (
    <points geometry={geo}>
      <pointsMaterial ref={mat} map={sprite} color="#ff9a3c" size={0.055} sizeAttenuation transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
  )
}

// ── one exhibit ────────────────────────────────────────────────────────────

function Exhibit({ index, spec, f }: { index: number; spec: ExhibitSpec; f: { current: number } }) {
  const group = useRef<THREE.Group>(null)
  const art = useRef<THREE.Group>(null)
  const prop = useRef<THREE.Group>(null)
  const spot = useRef<THREE.SpotLight>(null)
  const aim = useRef<THREE.Object3D>(null)
  const hot = useRef<THREE.MeshStandardMaterial | null>(null)
  const heat = useRef(0)
  const marble = useMarble('#efe9dd', 0.38)
  const gold = useGold()
  const shadow = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const ctx = c.getContext('2d')
    if (ctx) {
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
      g.addColorStop(0, 'rgba(0,0,0,0.55)')
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 128, 128)
    }
    return new THREE.CanvasTexture(c)
  }, [])

  const placement = useMemo(() => {
    const p = spiral(index)
    const theta = index * ANG
    return { p, ry: Math.PI / 2 - theta + LEAD * 0.9 }
  }, [index])

  useEffect(() => {
    if (spot.current && aim.current) spot.current.target = aim.current
  }, [])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    const d = f.current - index
    const here = 1 - smooth(Math.abs(d), 0, 0.7)
    // Turn with the climb; the amphora also spins on its own, the others hold
    // their face to you.
    if (art.current) {
      const spin = spec.artifact === 'amphora' ? t * 0.18 : Math.sin(t * 0.35 + index) * 0.07
      art.current.rotation.y = spin + d * (spec.artifact === 'amphora' ? 1.6 : 0.9)
      art.current.position.y = 0.97 + Math.sin(t * 0.8 + index) * 0.03
    }
    if (spot.current) spot.current.intensity = 22 + 120 * here
    heat.current = here
    if (hot.current) hot.current.emissiveIntensity = (1.2 + 2.4 * here) * (0.85 + 0.15 * Math.sin(t * 6.3))
    // the props
    if (prop.current) {
      const g = prop.current
      if (spec.prop === 'cursor') {
        const a = t * 0.55 + d * 2
        g.position.set(Math.cos(a) * 1.25, 1.55 + Math.sin(t * 0.9) * 0.12, Math.sin(a) * 0.9 + 0.2)
        g.rotation.set(0.2, -a + Math.PI / 2, -0.35)
      } else if (spec.prop === 'shades') {
        // they drop onto the tablet as you arrive, with a small bounce
        const land = smooth(here, 0.15, 0.85)
        const fall = (1 - land) * (1 - land)
        const bounce = Math.max(0, Math.sin(land * Math.PI * 3)) * 0.04 * (1 - land)
        g.position.set(0, 0.6 + fall * 2.6 + bounce, 0.17)
        g.rotation.set(0, 0, (1 - land) * 0.5)
        g.visible = here > 0.02
      } else if (spec.prop === 'duck') {
        g.position.set(-0.78, 0.17 + Math.abs(Math.sin(t * 1.6)) * 0.03, 0.5)
        g.rotation.set(0, 0.6 + Math.sin(t * 0.7) * 0.25, Math.sin(t * 1.6) * 0.06)
      }
    }
  })

  return (
    <group ref={group} position={placement.p} rotation={[0, placement.ry, 0]}>
      {/* pedestal: a fluted drum, a slab, a gold fillet */}
      <mesh position={[0, -0.5, 0]} material={marble}>
        <cylinderGeometry args={[0.92, 1.0, 0.9, 64]} />
      </mesh>
      <mesh position={[0, -0.03, 0]} material={marble}>
        <cylinderGeometry args={[1.12, 1.12, 0.08, 64]} />
      </mesh>
      <mesh position={[0, -0.075, 0]} rotation={[Math.PI / 2, 0, 0]} material={gold}>
        <torusGeometry args={[1.12, 0.018, 8, 96]} />
      </mesh>
      <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.9, 1.9]} />
        <meshBasicMaterial map={shadow} transparent depthWrite={false} />
      </mesh>

      <group ref={art} position={[0, 0.97, 0]} scale={spec.artifact === 'anvil' ? 0.88 : 1}>
        {spec.artifact === 'amphora' && <Amphora emblems={spec.emblems} />}
        {spec.artifact === 'stele' && <Stele emblems={spec.emblems} />}
        {spec.artifact === 'anvil' && (
          <>
            <Anvil hot={hot} />
            <group position={[0.22, -0.1, 0]}>
              <Sparks heat={heat} />
            </group>
          </>
        )}
        {spec.artifact === 'coin' && <Coin emblem={spec.emblems[0] ?? 'code'} />}
        {/* the shades sit on the artifact itself, so they turn with it */}
        {spec.prop === 'shades' && (
          <group ref={prop}>
            <PixelShades />
          </group>
        )}
      </group>

      {(spec.prop === 'cursor' || spec.prop === 'duck') && (
        <group ref={prop}>
          {spec.prop === 'cursor' && <MarbleCursor />}
          {spec.prop === 'duck' && <MarbleDuck />}
        </group>
      )}

      {/* its own museum light, from above and in front */}
      <object3D ref={aim} position={[0, 0.9, 0]} />
      <spotLight ref={spot} position={[1.4, 5.6, 4.2]} angle={0.42} penumbra={0.85} decay={2} distance={16} color="#ffe2b0" intensity={22} />
    </group>
  )
}

// ── camera ─────────────────────────────────────────────────────────────────

function Rig({ progress, n, f, still }: { progress: MotionValue<number>; n: number; f: { current: number }; still: boolean }) {
  const size = useThree((s) => s.size)
  const cam = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const target = useMemo(() => new THREE.Vector3(), [])
  const summit = useMemo(() => new THREE.Vector3(0, topOf(n) + 1.9, 0), [n])
  const tmp = useMemo(() => new THREE.Vector3(), [])

  // Frame the exhibit to the right of the copy on wide screens, above it on
  // tall ones, by shifting the lens rather than the camera.
  useEffect(() => {
    const w = size.width
    const h = size.height
    const o = viewOffset(w, h)
    cam.setViewOffset(w, h, o.x, o.y, w, h)
    cam.updateProjectionMatrix()
    return () => {
      cam.clearViewOffset()
    }
  }, [cam, size.width, size.height])

  useFrame((state) => {
    // Reduced motion: the camera cuts between exhibits instead of travelling.
    const raw = climb(progress.get(), n)
    const x = still ? Math.round(raw) : raw
    f.current = x
    const rc = isTall(size.width, size.height) ? R_CAM_TALL : R_CAM
    const a = x * ANG - LEAD
    const b = smooth(x, n - 0.62, n - 0.05) // toward the summit
    const t = state.clock.elapsedTime
    cam.position.set(Math.cos(a) * rc, x * RISE + 1.35 + b * 1.4 + (still ? 0 : Math.sin(t * 0.3) * 0.05), Math.sin(a) * rc)
    spiral(x, tmp)
    tmp.y += 0.92
    target.copy(tmp).lerp(summit, b)
    cam.lookAt(target)
  })
  return null
}

function Scene({ progress, projects, still, hideLaurel, children }: { progress: MotionValue<number>; projects: Project[]; still: boolean; hideLaurel?: boolean; children?: ReactNode }) {
  const n = projects.length
  const f = useRef(-1)
  const specs = useMemo(() => projects.map((p, i) => exhibitOf(p, i)), [projects])
  const laurel = useRef<THREE.Group>(null)
  useFrame((state) => {
    if (!laurel.current) return
    const t = state.clock.elapsedTime
    laurel.current.rotation.set(Math.sin(t * 0.4) * 0.08, Math.PI / 2 - (n * ANG - LEAD) + Math.sin(t * 0.25) * 0.25, 0)
    laurel.current.position.y = topOf(n) + 1.9 + Math.sin(t * 0.7) * 0.06
  })
  return (
    <>
      <fogExp2 attach="fog" args={['#050505', 0.038]} />
      <ambientLight intensity={0.12} />
      <hemisphereLight args={['#c9d6e8', '#1a120a', 0.35]} />
      <directionalLight position={[-6, 14, 8]} intensity={0.55} color="#bfd0ea" />
      <Rig progress={progress} n={n} f={f} still={still} />
      <Column n={n} />
      <Steps n={n} />
      <Dust n={n} />
      {specs.map((spec, i) => (
        <Exhibit key={i} index={i} spec={spec} f={f} />
      ))}
      <group ref={laurel} position={[0, topOf(n) + 1.9, 0]}>
        {!hideLaurel && <Laurel />}
        <pointLight position={[0, 0, 1.6]} intensity={6} distance={6} color="#ffd38a" />
      </group>
      <Environment resolution={128}>
        <Lightformer form="rect" intensity={3} color="#ffe4b0" position={[-5, 4, 5]} scale={[6, 8, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#9fb6d6" position={[6, -1, 3]} scale={[6, 8, 1]} />
        <Lightformer form="ring" intensity={2} color="#ffffff" position={[0, 6, -4]} scale={4} />
      </Environment>
      {/* extra scene parts from a section that reuses the climb (rendered last,
          so their frames run after the camera rig) */}
      {children}
    </>
  )
}

export default function WorkClimb({
  progress,
  projects,
  active,
  lowPower,
  still = false,
  hideLaurel = false,
  children,
}: {
  progress: MotionValue<number>
  projects: Project[]
  active: boolean
  lowPower: boolean
  still?: boolean
  hideLaurel?: boolean
  children?: ReactNode
}) {
  const { canvasKey, onCreated } = useWebGLResilience()
  return (
    <div className="wk-canvas" aria-hidden="true">
      <Canvas
        key={canvasKey}
        onCreated={onCreated}
        resize={{ scroll: false, offsetSize: true }}
        frameloop="never"
        dpr={[1, lowPower ? 1.35 : 1.75]}
        camera={{ position: [0, 0, R_CAM], fov: FOV, near: 0.1, far: 120 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <FramerClock active={active} />
        <Suspense fallback={null}>
          <Scene progress={progress} projects={projects} still={still} hideLaurel={hideLaurel}>
            {children}
          </Scene>
        </Suspense>
      </Canvas>
    </div>
  )
}
