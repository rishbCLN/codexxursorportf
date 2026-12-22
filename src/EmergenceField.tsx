import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useMemo } from 'react'
import type { MotionValue } from 'framer-motion'
import * as THREE from 'three'
import { FramerClock } from './FramerClock'
import { useWebGLResilience } from './useWebGLResilience'

/* ---------------------------------------------------------------------------
   EMERGENCE — the other side of the warp.

   No blast, no wait. You come out of the exit ring and sand is already drifting
   in from both sides, two loose sheets of grains riding the wind across the
   black. They wind in and settle grain by grain into a word, the outer letters
   first, meeting in the middle. It holds for a beat, then the wind slowly
   carries it off both ways: the left half to the left and the right half to the
   right, the outer letters first and the middle last, thinning as it goes,
   until the screen is black and the page begins.

   Every grain's position is computed on the GPU from the scroll progress, so
   the whole sequence is scrubbable in both directions and costs no CPU per
   frame beyond one uniform update.
--------------------------------------------------------------------------- */

const FOV = 35
const CAM_DIST = 10
const WORD = 'hello.'

// Section progress beats (mirrored in Emergence.tsx for the HUD). The section
// scrolls 720svh: the sand drifts in and settles over about 320svh (each grain
// on its own schedule inside that), the word holds for about 85, and the wind
// takes it apart slowly over about 260, each grain over about 160 of those.
export const BEATS = {
  gust: [0.0, 0.44],
  hold: [0.44, 0.56],
  fade: [0.56, 0.92],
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
uniform vec2 uHalf;
attribute vec4 aSeed;
attribute vec3 aWord;
attribute vec3 aColor;
varying vec3 vColor;
varying float vAlpha;
${NOISE}
float ss(float a, float b, float x){ return smoothstep(a, b, x); }
float outCubic(float x){ return 1.0 - pow(1.0 - x, 3.0); }

void main(){
  // Which side a grain comes from: the left half of the word is fed from the
  // left, the right half from the right, with a few grains crossing over.
  float wxs = aWord.x / max(uHalf.x, 0.001);            // -1 .. 1 across the frame
  float side = (wxs + (aSeed.w - 0.5) * 0.25) < 0.0 ? -1.0 : 1.0;

  // Each grain starts somewhere in a wide, wind-blown sheet that reaches in
  // from beyond its edge, so the first frame already has sand moving.
  vec3 start = vec3(
    side * uHalf.x * (1.75 - aSeed.x * 1.3),
    (aSeed.y - 0.5) * uHalf.y * 1.5 + sin(aSeed.x * 7.0 + aSeed.z * 3.0) * uHalf.y * 0.3,
    (aSeed.w - 0.5) * 3.0
  );

  // When it settles: the outer letters first, meeting in the middle.
  float centre = 1.0 - clamp(abs(wxs) * 1.3, 0.0, 1.0);
  float lag = aSeed.z * 0.13 + centre * 0.07;
  float land = outCubic(ss(${BEATS.gust[0].toFixed(3)} + lag, ${BEATS.gust[1].toFixed(3)} - 0.2 + lag, uP));

  // The path in: a sinuous ribbon that rides the wind, curls once into the
  // word, and loses all its slack as it lands.
  vec3 word = aWord + flow(aWord * 2.0 + vec3(uTime * 0.22)) * 0.01;
  vec3 path = mix(start, word, land);
  float slack = sin(3.14159 * land) * (1.0 - land * 0.4);
  path.y += sin(path.x * 0.9 + aSeed.y * 6.2832 + uP * 6.0) * 0.55 * slack;
  float curl = -side * (1.0 - land) * (1.0 - land) * 2.0;
  float ca = cos(curl * (0.6 + aSeed.y)), sa = sin(curl * (0.6 + aSeed.y));
  vec2 rel = path.xy - word.xy;
  path.xy = word.xy + vec2(ca * rel.x - sa * rel.y, sa * rel.x + ca * rel.y);
  path += flow(path * 0.35 + vec3(uP * 3.0, 0.0, uTime * 0.04)) * 0.7 * slack;

  // Then the wind slowly carries each half off its own way: the outer letters
  // let go first and the middle last, each grain over a long stretch, drifting
  // out, a little up, and thinning well before it reaches the edge.
  float flag = centre * 0.1 + aSeed.y * 0.04;
  float blow = ss(${BEATS.fade[0].toFixed(3)} + flag, ${BEATS.fade[0].toFixed(3)} + flag + 0.22, uP);
  vec3 gust = vec3(side * uHalf.x * (0.9 + aSeed.x * 0.8), 0.35 + aSeed.w * 0.9, (aSeed.z - 0.5) * 1.6);
  gust += flow(word * 0.8 + vec3(uTime * 0.05, uP * 2.0, 0.0)) * 0.7;
  vec3 pos = path + gust * blow * blow;

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;

  // Grains are fine and fairly even; a loose grain in the air reads a touch
  // bigger than one packed into a letter.
  float size = uSize * (0.6 + aSeed.y * 0.55) * mix(1.55, 1.0, land) * mix(1.0, 0.6, blow);
  gl_PointSize = size * uDpr * (uViewH / 900.0) * (${CAM_DIST.toFixed(1)} / -mv.z);

  // A few grains catch the light and glint as the sand moves.
  float glint = step(0.93, aSeed.w) * (0.5 + 0.5 * sin(uTime * 3.1 + aSeed.x * 90.0 + uP * 40.0));
  vColor = aColor * (0.82 + 0.25 * land) + vec3(0.35, 0.3, 0.22) * glint;

  // Nothing shows until the stage is pinned (p stays 0 before it), then the
  // sheet of sand fades up within the first scroll.
  float arrive = ss(0.001, 0.022 + aSeed.x * 0.012, uP);
  vAlpha = arrive * mix(0.78, 0.95, land) * (1.0 - smoothstep(0.08, 0.92, blow));
}
`

const FRAG = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main(){
  // A grain, not a glow: a firm round body with only a soft rim.
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.32, d) * vAlpha;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vColor, a);
}
`

// Sand: warm ochres and pale quartz, with a few darker grains for depth.
const PALETTE = [
  [new THREE.Color('#d9b57a'), 0.38],
  [new THREE.Color('#c4924f'), 0.24],
  [new THREE.Color('#ead6ad'), 0.2],
  [new THREE.Color('#9c7044'), 0.12],
  [new THREE.Color('#fff3da'), 0.06],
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
    const color = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      seed[i * 4] = rand()
      seed[i * 4 + 1] = rand()
      seed[i * 4 + 2] = rand()
      seed[i * 4 + 3] = rand()
      const c = pickColor(rand())
      color[i * 3] = c.r
      color[i * 3 + 1] = c.g
      color[i * 3 + 2] = c.b
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4))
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
          uSize: { value: 3.4 },
          uDpr: { value: 1 },
          uViewH: { value: 900 },
          uHalf: { value: new THREE.Vector2(6, 3) },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
      }),
    [],
  )
  useEffect(() => () => mat.dispose(), [mat])

  useFrame((state) => {
    mat.uniforms.uP.value = progress.get()
    mat.uniforms.uTime.value = state.clock.elapsedTime
    mat.uniforms.uDpr.value = dpr
    mat.uniforms.uViewH.value = size.height
    const halfH = CAM_DIST * Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    mat.uniforms.uHalf.value.set(halfH * (size.width / Math.max(1, size.height)), halfH)
  })

  return <points geometry={geo} material={mat} frustumCulled={false} />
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
          <Dust progress={progress} count={lowPower ? 7000 : 14000} />
        </Suspense>
      </Canvas>
    </div>
  )
}
