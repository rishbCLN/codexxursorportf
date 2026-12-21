import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

/* ---------------------------------------------------------------------------
   WARP BODIES — what you fly past inside the ring.

   Five worlds, each built to be read as a solid: lit by the one warm star
   key, shadowed, with real material response, and each with a motion of its
   own so it is alive even when the scroll rests.

     MOLTEN    a young world still cooling: basalt crust split by glowing
               fissures that pulse like breathing embers.
     CRYSTAL   a geode of iridescent quartz on a dark rock: thin-film colour
               slides across the facets as it turns (the prism, again).
     COMET     a dirty-ice nucleus, venting, trailing a tail that streams
               away from the star.
     GIANT     a banded gas giant with a gold ring system the planet's shadow
               falls across, and an atmosphere glowing on its limb.
     SINGULARITY  the last thing before the exit: a black hole with an
               accretion disk spinning faster toward the centre, brighter on
               the side coming at you.

   Textures are generated once from seamless 3D noise (no network), so the
   bundle carries no image assets.
--------------------------------------------------------------------------- */

// ---- seamless noise ----------------------------------------------------------

function hash3(x: number, y: number, z: number) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}
const fade = (t: number) => t * t * (3 - 2 * t)
function noise3(x: number, y: number, z: number) {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const zi = Math.floor(z)
  const xf = fade(x - xi)
  const yf = fade(y - yi)
  const zf = fade(z - zi)
  const l = (a: number, b: number, t: number) => a + (b - a) * t
  const c = (dx: number, dy: number, dz: number) => hash3(xi + dx, yi + dy, zi + dz)
  return l(
    l(l(c(0, 0, 0), c(1, 0, 0), xf), l(c(0, 1, 0), c(1, 1, 0), xf), yf),
    l(l(c(0, 0, 1), c(1, 0, 1), xf), l(c(0, 1, 1), c(1, 1, 1), xf), yf),
    zf,
  )
}
function fbm(x: number, y: number, z: number, oct = 5) {
  let s = 0
  let a = 0.5
  let f = 1
  for (let i = 0; i < oct; i++) {
    s += a * noise3(x * f, y * f, z * f)
    f *= 2.03
    a *= 0.5
  }
  return s / (1 - Math.pow(0.5, oct))
}

// Paint an equirectangular texture from a function of the unit-sphere point,
// so it wraps a sphere with no seam.
function sphereTexture(w: number, h: number, paint: (x: number, y: number, z: number, v: number) => [number, number, number], srgb = true) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const img = ctx.createImageData(w, h)
    for (let j = 0; j < h; j++) {
      const v = j / (h - 1)
      const lat = (v - 0.5) * Math.PI
      const cl = Math.cos(lat)
      const y = -Math.sin(lat)
      for (let i = 0; i < w; i++) {
        const lon = (i / w) * Math.PI * 2
        const [r, g, b] = paint(cl * Math.cos(lon), y, cl * Math.sin(lon), v)
        const k = (j * w + i) * 4
        img.data[k] = r
        img.data[k + 1] = g
        img.data[k + 2] = b
        img.data[k + 3] = 255
      }
    }
    ctx.putImageData(img, 0, 0)
  }
  const tex = new THREE.CanvasTexture(canvas)
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const clamp01 = (t: number) => Math.min(1, Math.max(0, t))

// ---- MOLTEN ------------------------------------------------------------------

export function Molten() {
  const maps = useMemo(() => {
    // Crust height and fissures share one noise field so the cracks run in
    // the low ground between plates.
    const crust: number[] = []
    const color = sphereTexture(512, 256, (x, y, z) => {
      const n = fbm(x * 2.4 + 7, y * 2.4, z * 2.4, 5)
      const ridge = 1 - Math.abs(2 * fbm(x * 3.3, y * 3.3 + 11, z * 3.3, 4) - 1)
      crust.push(n, ridge)
      const t = clamp01((n - 0.3) * 1.6)
      const heat = Math.pow(clamp01((ridge - 0.78) / 0.22), 1.5)
      return [mix(22, 74, t) + heat * 60, mix(18, 58, t) + heat * 20, mix(17, 50, t)]
    })
    let k = 0
    const glow = sphereTexture(512, 256, () => {
      const ridge = crust[k * 2 + 1]
      k++
      const c = Math.pow(clamp01((ridge - 0.8) / 0.2), 2.2)
      return [255 * c, 120 * c + 70 * c * c, 25 * c * c]
    })
    k = 0
    const bump = sphereTexture(
      512,
      256,
      () => {
        const n = crust[k * 2]
        const ridge = crust[k * 2 + 1]
        k++
        const v = clamp01(n * 0.8 - Math.max(0, ridge - 0.75) * 1.4 + 0.1)
        return [v * 255, v * 255, v * 255]
      },
      false,
    )
    return { color, glow, bump }
  }, [])
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  useFrame((state) => {
    // The fissures breathe: a slow uneven pulse, like embers.
    const t = state.clock.elapsedTime
    if (mat.current) mat.current.emissiveIntensity = 2.1 + 0.6 * Math.sin(t * 1.3) + 0.3 * Math.sin(t * 3.1 + 1)
  })
  return (
    <mesh>
      <sphereGeometry args={[0.62, 128, 96]} />
      <meshStandardMaterial
        ref={mat}
        map={maps.color}
        emissiveMap={maps.glow}
        emissive="#ff6a1a"
        emissiveIntensity={2.2}
        bumpMap={maps.bump}
        bumpScale={2.2}
        roughness={0.92}
        metalness={0.05}
      />
    </mesh>
  )
}

// ---- CRYSTAL -----------------------------------------------------------------

export function Crystal() {
  // A cluster of hexagonal quartz points growing out of a dark rock.
  const points = useMemo(() => {
    const out: { pos: [number, number, number]; rot: [number, number, number]; len: number; r: number }[] = []
    const dirs: [number, number, number][] = [
      [0, 1, 0],
      [0.55, 0.8, 0.2],
      [-0.5, 0.82, -0.25],
      [0.2, 0.7, -0.68],
      [-0.25, 0.65, 0.72],
      [0.85, 0.45, -0.25],
      [-0.82, 0.5, 0.3],
    ]
    dirs.forEach((d, i) => {
      const v = new THREE.Vector3(...d).normalize()
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v)
      const e = new THREE.Euler().setFromQuaternion(q)
      const len = i === 0 ? 1.05 : 0.55 + ((i * 37) % 10) / 22
      out.push({ pos: [v.x * 0.18, v.y * 0.18 - 0.05, v.z * 0.18], rot: [e.x, e.y, e.z], len, r: i === 0 ? 0.17 : 0.09 + ((i * 13) % 5) / 60 })
    })
    return out
  }, [])
  const rock = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(0.42, 2)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i)
      const n = fbm(v.x * 3 + 2, v.y * 3, v.z * 3, 3)
      v.multiplyScalar(0.75 + n * 0.5)
      v.y *= 0.55
      p.setXYZ(i, v.x, v.y - 0.2, v.z)
    }
    g.computeVertexNormals()
    return g
  }, [])
  return (
    <group>
      <mesh geometry={rock}>
        <meshStandardMaterial color="#2a2522" roughness={0.95} metalness={0.05} flatShading />
      </mesh>
      {points.map((c, i) => (
        <group key={i} position={c.pos} rotation={c.rot}>
          <mesh position={[0, c.len / 2, 0]}>
            <cylinderGeometry args={[c.r, c.r * 1.08, c.len, 6]} />
            <meshPhysicalMaterial
              color={i % 3 === 0 ? '#c9b8ff' : i % 3 === 1 ? '#e8e2ff' : '#b39dff'}
              roughness={0.06}
              metalness={0}
              transmission={0.72}
              thickness={0.5}
              ior={1.54}
              iridescence={1}
              iridescenceIOR={1.7}
              iridescenceThicknessRange={[180, 820]}
              clearcoat={1}
              clearcoatRoughness={0.05}
              envMapIntensity={1.6}
              flatShading
            />
          </mesh>
          <mesh position={[0, c.len + c.r * 0.9, 0]}>
            <coneGeometry args={[c.r, c.r * 1.8, 6]} />
            <meshPhysicalMaterial
              color="#efe9ff"
              roughness={0.04}
              transmission={0.7}
              thickness={0.4}
              ior={1.54}
              iridescence={1}
              iridescenceIOR={1.7}
              iridescenceThicknessRange={[180, 820]}
              clearcoat={1}
              envMapIntensity={1.8}
              flatShading
            />
          </mesh>
        </group>
      ))}
    </group>
  )
}

// ---- COMET -------------------------------------------------------------------

const TAIL = 900
// Away from the warm key light at (5, 4.5, 3), in the comet's parent space.
const ANTI_SUN = new THREE.Vector3(-5, -4.5, -3).normalize()

export function Comet() {
  const nucleus = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(0.34, 5)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i)
      const n = fbm(v.x * 4 + 5, v.y * 4, v.z * 4, 4)
      // A lumpy two-lobed body, like a real nucleus.
      const lobe = 1 + 0.28 * Math.exp(-Math.pow((v.x - 0.18) / 0.2, 2))
      v.multiplyScalar((0.72 + n * 0.55) * lobe)
      p.setXYZ(i, v.x * 1.25, v.y, v.z)
    }
    g.computeVertexNormals()
    return g
  }, [])
  const seeds = useMemo(() => {
    const s = new Float32Array(TAIL * 4)
    for (let i = 0; i < TAIL; i++) {
      s[i * 4] = Math.random() // phase along the tail
      s[i * 4 + 1] = Math.random() * Math.PI * 2 // angle round it
      s[i * 4 + 2] = Math.random() // spread
      s[i * 4 + 3] = Math.random() // size / brightness
    }
    return s
  }, [])
  const positions = useMemo(() => new Float32Array(TAIL * 3), [])
  const colors = useMemo(() => new Float32Array(TAIL * 3), [])
  const tail = useRef<THREE.Points>(null)
  const body = useRef<THREE.Mesh>(null)
  const coma = useRef<THREE.Sprite>(null)
  const comaTex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const ctx = c.getContext('2d')
    if (ctx) {
      const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
      g.addColorStop(0, 'rgba(220,240,255,0.9)')
      g.addColorStop(0.25, 'rgba(150,200,255,0.35)')
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 128, 128)
    }
    return new THREE.CanvasTexture(c)
  }, [])

  // The tail is laid out in the comet's parent frame each frame, so it keeps
  // pointing away from the star however the body tumbles.
  const { side, up } = useMemo(() => {
    const sideV = new THREE.Vector3().crossVectors(ANTI_SUN, new THREE.Vector3(0, 1, 0)).normalize()
    return { side: sideV, up: new THREE.Vector3().crossVectors(sideV, ANTI_SUN).normalize() }
  }, [])
  const inv = useMemo(() => new THREE.Quaternion(), [])
  const tmp = useMemo(() => new THREE.Vector3(), [])

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime
    if (body.current) {
      body.current.rotation.y += delta * 0.25
      body.current.rotation.x += delta * 0.07
    }
    const pts = tail.current
    if (!pts || !pts.parent) return
    // Undo the parent's spin so the tail direction is fixed in world space.
    pts.parent.getWorldQuaternion(inv).invert()
    for (let i = 0; i < TAIL; i++) {
      const phase = (seeds[i * 4] + t * (0.05 + seeds[i * 4 + 3] * 0.05)) % 1
      const dist = 0.25 + phase * 3.4
      const a = seeds[i * 4 + 1] + phase * 1.5
      const spread = seeds[i * 4 + 2] * (0.05 + phase * 0.55)
      tmp
        .copy(ANTI_SUN)
        .multiplyScalar(dist)
        .addScaledVector(side, Math.cos(a) * spread)
        .addScaledVector(up, Math.sin(a) * spread)
        .applyQuaternion(inv)
      positions[i * 3] = tmp.x
      positions[i * 3 + 1] = tmp.y
      positions[i * 3 + 2] = tmp.z
      const b = (1 - phase) * (0.4 + 0.6 * seeds[i * 4 + 3])
      colors[i * 3] = b * 0.75
      colors[i * 3 + 1] = b * 0.9
      colors[i * 3 + 2] = b
    }
    pts.geometry.attributes.position.needsUpdate = true
    pts.geometry.attributes.color.needsUpdate = true
    if (coma.current) coma.current.scale.setScalar(1.3 + 0.08 * Math.sin(t * 2.2))
  })

  return (
    <group>
      <mesh ref={body} geometry={nucleus}>
        <meshStandardMaterial color="#8c8f96" roughness={0.88} metalness={0.02} />
      </mesh>
      <sprite ref={coma} scale={1.3}>
        <spriteMaterial map={comaTex} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.75} />
      </sprite>
      <points ref={tail}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
          <bufferAttribute attach="attributes-color" args={[colors, 3]} />
        </bufferGeometry>
        <pointsMaterial size={0.035} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} sizeAttenuation />
      </points>
    </group>
  )
}

// ---- GIANT -------------------------------------------------------------------

const atmoVertex = /* glsl */ `
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`
const atmoFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    float rim = pow(1.0 - abs(dot(vN, vV)), 3.0);
    gl_FragColor = vec4(uColor * rim * 1.6 * uOpacity, 1.0);
  }
`

export function Giant() {
  const tex = useMemo(
    () =>
      sphereTexture(768, 384, (x, y, z, v) => {
        // Latitude bands, warped by turbulence, and one long-lived storm.
        const warp = fbm(x * 1.6, y * 4, z * 1.6, 4)
        const band = Math.sin((v + warp * 0.08) * Math.PI * 15)
        const fine = fbm(x * 6, y * 22, z * 6, 3)
        const storm = Math.exp(-(Math.pow((Math.atan2(z, x) - 0.6) / 0.26, 2) + Math.pow((y + 0.32) / 0.07, 2)))
        const t = clamp01(0.5 + band * 0.42 + (fine - 0.5) * 0.35)
        const cream = [236, 220, 186]
        const tan = [196, 150, 98]
        const rust = [150, 86, 52]
        const c = t > 0.5 ? cream.map((cv, i) => mix(tan[i], cv, (t - 0.5) * 2)) : tan.map((tv, i) => mix(rust[i], tv, t * 2))
        return [mix(c[0], 178, storm), mix(c[1], 70, storm), mix(c[2], 44, storm)]
      }),
    [],
  )
  const ringTex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 1024
    c.height = 4
    const ctx = c.getContext('2d')
    if (ctx) {
      for (let i = 0; i < 1024; i++) {
        const r = i / 1023
        const n = noise3(r * 60, 0.5, 0.5) * 0.6 + noise3(r * 220, 1.5, 0.5) * 0.4
        const gap = r > 0.62 && r < 0.67 ? 0.08 : 1 // a clean division in the rings
        const a = clamp01(Math.sin(r * Math.PI) * 1.3) * (0.35 + 0.65 * n) * gap
        const gold = 0.55 + 0.45 * n
        ctx.fillStyle = `rgba(${Math.round(255 * gold)}, ${Math.round(205 * gold)}, ${Math.round(120 * gold)}, ${a.toFixed(3)})`
        ctx.fillRect(i, 0, 1, 4)
      }
    }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  // Map the strip across the ring's radius instead of round it.
  const ringGeo = useMemo(() => {
    const inner = 0.95
    const outer = 1.75
    const g = new THREE.RingGeometry(inner, outer, 256, 1)
    const p = g.attributes.position
    const uv = g.attributes.uv
    for (let i = 0; i < p.count; i++) {
      const r = Math.hypot(p.getX(i), p.getY(i))
      uv.setXY(i, (r - inner) / (outer - inner), 0.5)
    }
    return g
  }, [])
  const atmoUniforms = useMemo(() => ({ uColor: { value: new THREE.Color('#ffd9a0') }, uOpacity: { value: 1 } }), [])
  const planet = useRef<THREE.Mesh>(null)
  useFrame((_s, delta) => {
    // Fast day, like the real giants.
    if (planet.current) planet.current.rotation.y += delta * 0.18
  })
  return (
    <group rotation={[0.42, 0, 0.32]}>
      <mesh ref={planet}>
        <sphereGeometry args={[0.72, 128, 96]} />
        <meshStandardMaterial map={tex} roughness={0.78} metalness={0} />
      </mesh>
      <mesh scale={1.035}>
        <sphereGeometry args={[0.72, 64, 48]} />
        <shaderMaterial uniforms={atmoUniforms} vertexShader={atmoVertex} fragmentShader={atmoFragment} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh geometry={ringGeo} rotation={[-Math.PI / 2, 0, 0]}>
        <meshStandardMaterial map={ringTex} transparent side={THREE.DoubleSide} roughness={0.6} metalness={0.2} depthWrite={false} />
      </mesh>
    </group>
  )
}

// ---- SINGULARITY ---------------------------------------------------------------

const diskVertex = /* glsl */ `
  varying vec2 vP;
  void main() {
    vP = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const diskFragment = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uInner;
  uniform float uOuter;
  uniform float uBeam;   // angle of the side moving toward the viewer
  uniform float uGain;
  varying vec2 vP;
  float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
  }
  void main() {
    float r = length(vP);
    float x = (r - uInner) / (uOuter - uInner);
    if (x < 0.0 || x > 1.0) discard;
    float a = atan(vP.y, vP.x);
    // Keplerian shear: the inner gas laps the outer.
    float w = uTime * 0.9 * pow(max(r, 0.2), -1.5);
    float s = a - w;
    float g = 0.0;
    g += n(vec2(s * 6.0, r * 9.0)) * 0.6;
    g += n(vec2(s * 14.0 + 3.0, r * 26.0)) * 0.3;
    g += n(vec2(s * 30.0 + 7.0, r * 60.0)) * 0.1;
    // Hot white inside, through gold, to deep orange at the edge.
    vec3 hot = vec3(1.25, 1.15, 1.0);
    vec3 mid = vec3(1.0, 0.68, 0.25);
    vec3 cool = vec3(0.55, 0.16, 0.04);
    vec3 col = mix(hot, mid, smoothstep(0.0, 0.35, x));
    col = mix(col, cool, smoothstep(0.35, 1.0, x));
    float edge = smoothstep(0.0, 0.04, x) * (1.0 - smoothstep(0.75, 1.0, x));
    // Relativistic beaming: brighter where the disk turns toward us.
    float beam = 1.0 + 0.75 * cos(a - uBeam);
    float b = edge * (0.35 + 0.95 * g) * beam * uGain;
    gl_FragColor = vec4(col * b * uOpacity, 1.0);
  }
`

export function Singularity() {
  const disk = useMemo(
    () => ({ uTime: { value: 0 }, uOpacity: { value: 1 }, uInner: { value: 0.42 }, uOuter: { value: 1.55 }, uBeam: { value: 0 }, uGain: { value: 1.25 } }),
    [],
  )
  const halo = useMemo(
    () => ({ uTime: { value: 0 }, uOpacity: { value: 1 }, uInner: { value: 0.36 }, uOuter: { value: 0.62 }, uBeam: { value: Math.PI / 2 }, uGain: { value: 0.75 } }),
    [],
  )
  const haloMesh = useRef<THREE.Mesh>(null)
  const parentQ = useMemo(() => new THREE.Quaternion(), [])
  useFrame((state) => {
    const t = state.clock.elapsedTime
    disk.uTime.value = t
    halo.uTime.value = t * 1.3
    // The lensed image of the far side of the disk always faces you.
    if (haloMesh.current) haloMesh.current.quaternion.copy(state.camera.quaternion)
    if (haloMesh.current?.parent) {
      haloMesh.current.parent.getWorldQuaternion(parentQ)
      haloMesh.current.quaternion.premultiply(parentQ.invert())
    }
  })
  return (
    <group rotation={[1.25, 0.2, 0.18]}>
      <mesh>
        <sphereGeometry args={[0.34, 64, 48]} />
        <meshBasicMaterial color="#000000" />
      </mesh>
      {/* The photon ring: light orbiting just outside the horizon. */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.355, 0.006, 8, 160]} />
        <meshBasicMaterial color="#ffe9c4" toneMapped={false} />
      </mesh>
      <mesh>
        <ringGeometry args={[0.42, 1.55, 256, 1]} />
        <shaderMaterial uniforms={disk} vertexShader={diskVertex} fragmentShader={diskFragment} transparent side={THREE.DoubleSide} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh ref={haloMesh}>
        <ringGeometry args={[0.36, 0.62, 160, 1]} />
        <shaderMaterial uniforms={halo} vertexShader={diskVertex} fragmentShader={diskFragment} transparent side={THREE.DoubleSide} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
    </group>
  )
}
