import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import type { MotionValue } from 'framer-motion'
import * as THREE from 'three'
import { FramerClock } from './FramerClock'
import { useWebGLResilience } from './useWebGLResilience'

/* ---------------------------------------------------------------------------
   EMERGENCE — the other side of the warp.

   One idea, told by collapsing dimensions. You come out of the exit ring into
   black with a single point of light (0D). It ignites into an expanding shell
   of dust, split into red, green and blue at the edge like the shockwave that
   started the jump (3D). The shell loses its shape into currents that wind up
   like a galaxy. The currents condense into a word written in light (2D), hold
   for a beat, then the grains come loose and drift off, fading out one by
   one, until the screen is black again and the page begins.

   Every particle's position is computed on the GPU from the scroll progress,
   so the whole sequence is scrubbable in both directions and costs no CPU per
   frame beyond one uniform update.
--------------------------------------------------------------------------- */

const FOV = 35
const CAM_DIST = 10
const WORD = 'hello.'

// Section progress beats (mirrored in Emergence.tsx for the HUD).
// The section scrolls 780svh, so each beat has room: the blast takes about
// 140svh, the word forms over about 180, holds, then fades over about 155.
export const BEATS = {
  seed: [0.0, 0.04],
  ignite: [0.04, 0.22],
  drift: [0.17, 0.45],
  form: [0.41, 0.64],
  fade: [0.74, 0.94],
} as const

const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);
  const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));
  vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);
  vec3 l=1.0-g;
  vec3 i1=min(g.xyz,l.zxy);
  vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;
  vec3 x2=x0-i2+C.yyy;
  vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;
  vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z);
  vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;
  vec4 y=y_*ns.x+ns.yyyy;
  vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);
  vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;
  vec4 s1=floor(b1)*2.0+1.0;
  vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
  vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);
  vec3 p1=vec3(a0.zw,h.y);
  vec3 p2=vec3(a1.xy,h.z);
  vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
  m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
vec3 flow(vec3 p){
  return vec3(snoise(p), snoise(p+vec3(31.4,-12.7,8.1)), snoise(p+vec3(-19.3,44.2,-27.5)));
}
`

const VERT = /* glsl */ `
uniform float uP;
uniform float uTime;
uniform float uSize;
uniform float uDpr;
uniform float uViewH;
attribute vec4 aSeed;
attribute vec3 aDir;
attribute vec3 aWord;
attribute vec3 aColor;
varying vec3 vColor;
varying float vAlpha;
${NOISE}
float ss(float a, float b, float x){ return smoothstep(a, b, x); }
float inOut(float x){ return x < 0.5 ? 4.0*x*x*x : 1.0 - pow(-2.0*x + 2.0, 3.0) / 2.0; }
vec3 rotY(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c*p.x + s*p.z, p.y, -s*p.x + c*p.z); }

void main(){
  float chan = floor(aSeed.w * 3.0);           // 0 red, 1 green, 2 blue fringe
  float ignite = ss(${BEATS.ignite[0].toFixed(3)}, ${BEATS.ignite[1].toFixed(3)}, uP);
  float drift  = ss(${BEATS.drift[0].toFixed(3)}, ${BEATS.drift[1].toFixed(3)}, uP);
  float lag    = aSeed.z * 0.1;
  float form   = inOut(ss(${BEATS.form[0].toFixed(3)} + lag, ${BEATS.form[1].toFixed(3)} - 0.1 + lag, uP));
  // the fade: each grain lets go at its own moment within the beat
  float flag   = aSeed.y * 0.09;
  float fade   = ss(${BEATS.fade[0].toFixed(3)} + flag, ${BEATS.fade[1].toFixed(3)} - 0.09 + flag, uP);

  // 3D: the shell. Each colour channel lands on a slightly different radius,
  // so the leading edge splits into red, green and blue.
  float radius = 2.8 * (0.45 + 0.55 * aSeed.x) * (1.0 + (chan - 1.0) * 0.045 * (1.0 - drift));
  vec3 shell = aDir * radius * (1.0 - pow(1.0 - ignite, 3.0));
  shell.z *= 0.55;

  // The shell loses its shape and winds up into a three-armed galaxy, tilted
  // toward you. Inner dust turns faster than outer dust, so the arms keep
  // winding as you scroll, and slowly on their own when you stop.
  float arm = floor(aSeed.z * 3.0);
  float rg = 0.3 + 2.5 * pow(aSeed.x, 0.8);
  float th = arm * 2.0944 + 2.2 * log(rg + 0.4) + (aSeed.w - 0.5) * 1.4 / (0.6 + rg) + (aSeed.y - 0.5) * 0.35;
  th += (uP * 3.0 + uTime * 0.04) / (0.5 + rg);
  vec3 gal = vec3(cos(th) * rg, sin(th) * rg * 0.62, sin(th) * rg * 0.75);
  gal.y += (aSeed.y - 0.5) * 0.14 * (1.0 - aSeed.x);
  gal += flow(gal * 0.6 + vec3(0.0, 0.0, uTime * 0.05)) * 0.18;
  vec3 cur = mix(shell + flow(shell * 0.32 + vec3(uP * 2.0)) * 0.6 * drift, gal, inOut(drift));
  cur = rotY(cur, 0.35 * drift * (1.0 - form));

  // 2D: the word, with a faint breath so it reads as alive while held.
  vec3 word = aWord + flow(aWord * 2.0 + vec3(uTime * 0.25)) * 0.012;
  vec3 pos = mix(cur, word, form);

  // Then it comes apart: each grain drifts off on the current, a little up
  // and away from the middle, and fades out as it goes.
  vec3 away = normalize(vec3(word.xy + vec3(aSeed.x - 0.5, aSeed.w - 0.5, 0.0).xy * 0.6, aSeed.z - 0.5));
  vec3 loose = flow(word * 0.9 + vec3(uTime * 0.06)) * 0.9 + away * 0.7 + vec3(0.0, 0.45, 0.0);
  pos += loose * fade * (0.6 + 0.8 * aSeed.x);

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;

  // Size: generous dust while it's a cloud, fine grain once it's type or line.
  float tight = form;
  float size = uSize * mix(0.55 + aSeed.y * 1.1, 0.55 + aSeed.y * 0.25, tight);
  size *= mix(1.0, 0.6, fade);
  gl_PointSize = size * uDpr * (uViewH / 900.0) * (${CAM_DIST.toFixed(1)} / -mv.z);

  // Colour: white-hot at ignition, cooling to its own colour; the RGB fringe
  // only exists while it's a shell.
  vec3 fringe = chan < 0.5 ? vec3(1.0, 0.25, 0.2) : (chan < 1.5 ? vec3(0.3, 1.0, 0.45) : vec3(0.3, 0.5, 1.0));
  vec3 base = mix(aColor, fringe, 0.55 * ss(0.6, 1.0, aSeed.x) * (1.0 - drift));
  vec3 hot = vec3(1.6, 1.45, 1.2);
  vColor = mix(hot, base, ss(0.0, 0.55, ignite));
  vColor = mix(vColor, mix(aColor, vec3(1.0, 0.82, 0.48), 0.5), tight * 0.6);

  float twinkle = 0.78 + 0.22 * sin(uTime * 2.6 + aSeed.x * 60.0);
  float born = ss(${BEATS.ignite[0].toFixed(3)}, ${BEATS.ignite[0].toFixed(3)} + 0.035, uP);
  vAlpha = born * mix(0.85, 1.0, tight) * twinkle * (1.0 - fade);
}
`

const FRAG = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float halo = smoothstep(0.5, 0.0, d);
  float core = smoothstep(0.2, 0.0, d);
  float a = (halo * 0.55 + core * 0.9) * vAlpha;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vColor, a);
}
`

const GLOW_FRAG = /* glsl */ `
uniform float uOpacity;
uniform vec3 uColor;
uniform float uStretch;
varying vec2 vUv;
void main(){
  vec2 q = (vUv - 0.5) * vec2(1.0, uStretch);
  float d = length(q) * 2.0;
  // soft all the way out: it reaches nothing before the edge of its square
  float g = (exp(-d * d * 6.0) + 0.3 * exp(-d * 3.2)) * smoothstep(1.0, 0.45, d);
  gl_FragColor = vec4(uColor, g * uOpacity);
}
`
const GLOW_VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`

const PALETTE = [
  [new THREE.Color('#e7b65c'), 0.62],
  [new THREE.Color('#f2d79a'), 0.14],
  [new THREE.Color('#f2f1eb'), 0.12],
  [new THREE.Color('#8fb2cf'), 0.12],
] as const

function pickColor(r: number) {
  let acc = 0
  for (const [c, w] of PALETTE) {
    acc += w
    if (r <= acc) return c
  }
  return PALETTE[0][0]
}

// Deterministic random so the composition is the same on every visit.
function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Sample the word into points, sized to the frame at the camera distance.
function sampleWord(count: number, halfW: number, halfH: number, rand: () => number) {
  const out = new Float32Array(count * 3)
  if (typeof document === 'undefined') return out
  const cw = 1400
  const ch = 520
  const cv = document.createElement('canvas')
  cv.width = cw
  cv.height = ch
  const ctx = cv.getContext('2d')
  if (!ctx) return out
  ctx.fillStyle = '#fff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `italic 400 380px 'Instrument Serif', Georgia, serif`
  ctx.fillText(WORD, cw / 2, ch / 2)
  const data = ctx.getImageData(0, 0, cw, ch).data
  const filled: number[] = []
  let minX = cw
  let maxX = 0
  let minY = ch
  let maxY = 0
  for (let y = 0; y < ch; y += 2) {
    for (let x = 0; x < cw; x += 2) {
      if (data[(y * cw + x) * 4 + 3] > 140) {
        filled.push(x, y)
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  if (!filled.length) return out
  const wPx = maxX - minX
  const hPx = maxY - minY
  // Fit: 78% of the frame width, and never taller than 42% of its height.
  const scale = Math.min((halfW * 2 * 0.78) / wPx, (halfH * 2 * 0.42) / hPx)
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  const pairs = filled.length / 2
  for (let i = 0; i < count; i++) {
    const k = Math.floor(rand() * pairs) * 2
    const px = filled[k] + rand() * 2
    const py = filled[k + 1] + rand() * 2
    out[i * 3] = (px - cx) * scale
    out[i * 3 + 1] = -(py - cy) * scale + halfH * 0.04
    out[i * 3 + 2] = (rand() - 0.5) * 0.05
  }
  return out
}

function Dust({ progress, count }: { progress: MotionValue<number>; count: number }) {
  const size = useThree((s) => s.size)
  const dpr = useThree((s) => s.viewport.dpr)
  const geo = useMemo(() => {
    const rand = rng(1337)
    const g = new THREE.BufferGeometry()
    const seed = new Float32Array(count * 4)
    const dir = new Float32Array(count * 3)
    const color = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      seed[i * 4] = rand()
      seed[i * 4 + 1] = rand()
      seed[i * 4 + 2] = rand()
      seed[i * 4 + 3] = rand()
      // uniform direction on the sphere
      const u = rand() * 2 - 1
      const t = rand() * Math.PI * 2
      const s = Math.sqrt(1 - u * u)
      dir[i * 3] = s * Math.cos(t)
      dir[i * 3 + 1] = s * Math.sin(t)
      dir[i * 3 + 2] = u
      const c = pickColor(rand())
      color[i * 3] = c.r
      color[i * 3 + 1] = c.g
      color[i * 3 + 2] = c.b
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4))
    g.setAttribute('aDir', new THREE.BufferAttribute(dir, 3))
    g.setAttribute('aColor', new THREE.BufferAttribute(color, 3))
    g.setAttribute('aWord', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    // Positions come from the shader; give it a bound so it's never culled.
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 50)
    return g
  }, [count])

  useEffect(() => () => geo.dispose(), [geo])

  // Targets depend on the frame shape, so rebuild them on resize (and once the
  // serif has loaded, so the word is drawn in the right face).
  useEffect(() => {
    let live = true
    const halfH = CAM_DIST * Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    const halfW = halfH * (size.width / Math.max(1, size.height))
    const build = () => {
      if (!live) return
      const rand = rng(42)
      const word = sampleWord(count, halfW, halfH, rand)
      ;(geo.getAttribute('aWord') as THREE.BufferAttribute).set(word)
      geo.getAttribute('aWord').needsUpdate = true
    }
    build()
    if (typeof document !== 'undefined' && document.fonts?.load) {
      document.fonts.load(`italic 400 380px 'Instrument Serif'`).then(build, () => undefined)
    }
    return () => {
      live = false
    }
  }, [geo, count, size.width, size.height])

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: {
          uP: { value: 0 },
          uTime: { value: 0 },
          uSize: { value: 5.5 },
          uDpr: { value: 1 },
          uViewH: { value: 900 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  )
  useEffect(() => () => mat.dispose(), [mat])

  useFrame((state) => {
    mat.uniforms.uP.value = progress.get()
    mat.uniforms.uTime.value = state.clock.elapsedTime
    mat.uniforms.uDpr.value = dpr
    mat.uniforms.uViewH.value = size.height
  })

  return <points geometry={geo} material={mat} frustumCulled={false} />
}

// The seed point, its flash at ignition and an anamorphic streak across it.
function Flare({ progress }: { progress: MotionValue<number> }) {
  const core = useRef<THREE.Mesh>(null)
  const streak = useRef<THREE.Mesh>(null)
  const mk = (color: string, stretch: number) =>
    new THREE.ShaderMaterial({
      vertexShader: GLOW_VERT,
      fragmentShader: GLOW_FRAG,
      uniforms: { uOpacity: { value: 0 }, uColor: { value: new THREE.Color(color) }, uStretch: { value: stretch } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  const coreMat = useMemo(() => mk('#ffe2a8', 1), [])
  const streakMat = useMemo(() => mk('#bcd6ff', 1), [])
  useEffect(
    () => () => {
      coreMat.dispose()
      streakMat.dispose()
    },
    [coreMat, streakMat],
  )

  useFrame((state) => {
    const p = progress.get()
    const t = state.clock.elapsedTime
    const ss = THREE.MathUtils.smoothstep
    const i0 = BEATS.ignite[0]
    // The seed breathes, flashes at ignition, then gives way to the dust.
    const seed = ss(p, 0.0, 0.03) * (1 - ss(p, i0 + 0.02, 0.18))
    const flash = ss(p, i0 - 0.012, i0 + 0.02) * (1 - ss(p, i0 + 0.02, i0 + 0.13))
    const breathe = 1 + Math.sin(t * 2.2) * 0.08
    if (core.current) {
      core.current.scale.setScalar((0.55 + flash * 3.6) * breathe)
      coreMat.uniforms.uOpacity.value = Math.min(1.1, seed * 0.8 + flash * 0.85)
    }
    if (streak.current) {
      streak.current.scale.set(2 + flash * 16, 0.05 + flash * 0.07, 1)
      streakMat.uniforms.uOpacity.value = flash * 0.32 + seed * 0.08
    }
  })

  return (
    <>
      <mesh ref={core} material={coreMat}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      <mesh ref={streak} material={streakMat}>
        <planeGeometry args={[1, 1]} />
      </mesh>
    </>
  )
}

// The camera leans into the cloud while it swirls, then squares up for the word.
function Rig({ progress }: { progress: MotionValue<number> }) {
  useFrame((state) => {
    const p = progress.get()
    const ss = THREE.MathUtils.smoothstep
    const swirl = ss(p, 0.15, 0.33) * (1 - ss(p, 0.4, 0.58))
    const cam = state.camera
    cam.position.set(Math.sin(p * 9) * 0.6 * swirl, 0.9 * swirl, CAM_DIST - 2.2 * swirl)
    cam.lookAt(0, 0, 0)
    cam.rotateZ(0.14 * swirl)
  })
  return null
}

export default function EmergenceField({ progress, active, lowPower }: { progress: MotionValue<number>; active: boolean; lowPower: boolean }) {
  const { canvasKey, onCreated } = useWebGLResilience()
  return (
    <div className="emerge-canvas" aria-hidden="true">
      <Canvas
        key={canvasKey}
        onCreated={onCreated}
        resize={{ scroll: false, offsetSize: true }}
        frameloop="never"
        dpr={[1, lowPower ? 1.4 : 1.8]}
        camera={{ position: [0, 0, CAM_DIST], fov: FOV, near: 0.1, far: 100 }}
        gl={{ antialias: false, alpha: true, powerPreference: 'high-performance' }}
      >
        <FramerClock active={active} />
        <Suspense fallback={null}>
          <Rig progress={progress} />
          <Flare progress={progress} />
          <Dust progress={progress} count={lowPower ? 4500 : 9000} />
        </Suspense>
      </Canvas>
    </div>
  )
}
