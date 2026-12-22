import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useWebGLResilience } from './useWebGLResilience'
import { DevPerf } from './DevPerf'
import { Environment, Lightformer, Preload } from '@react-three/drei'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import type { Ref } from 'react'
import { motion, useTransform, useVelocity, useSpring, cubicBezier } from 'framer-motion'
import { RING_LEAVE, RING_SLOT_SELECTOR, ringIntro } from './heroWord'
import type { MotionValue } from 'framer-motion'
import * as THREE from 'three'
import { CAM_Z, TUNNEL, warpScrollTravel } from './warp'
import { WarmupProbe } from './WarmupProbe'
import { FramerClock } from './FramerClock'

/*
  Cinematic timeline, all driven by the pinned hero's scroll (heroProgress 0..1):

    0.00 -> 0.30  the ring leaves its slot in PORTFOLIO for the hands
    0.30 -> 0.46  hands close in; ring waits between the fingertips, settling
                  face-on as they arrive
    0.46 -> 0.52  contact: light enters at both fingertips and runs round the
                  ring, split like light through a prism; it holds, charged,
                  draws in, and lets go in a red/green/blue shockwave
    0.52 -> 0.60  ring expands to its resting size, whips one last turn and
                  stops face-on (hole pointed at us)
    0.60 -> 0.72  holds a beat; the hole fades to matte black
    0.60 -> 0.80  we zoom INTO the hole (ring dives at the camera & engulfs)
    0.74 -> 0.94  warp: speeding stars, depth + trails driven by SCROLL
                  (fast scroll = long streaks, stop = the whole field rests)
    0.90 -> 1.00  a second ring approaches from deep down the tunnel
*/

const TOUCH = 0.46 // the index fingertips reach the ring's edge (hands stop here)
const CHARGED = 0.505 // the light has wrapped the whole ring
const RELEASE = 0.52 // the ring lets go and starts to expand
const STOP = 0.6 // ring has fully stopped, face-on
const BASE = 0.272 // fallback waiting size if the hands can't be measured
const REST = 0.92 // resting size once stopped (leaves a comfortable gap)

const SPIN_TURNS = 3 // full turns completed by the time it stops face-on
const RELEASE_TURNS = 1 // of those, the turn it whips through as it lets go
const IDLE_TURNS = 0.5 // gentle extra idle rotation at the very start, fades out

// Fallback world-space waiting spot, used only if the hands can't be measured.
const RING_WAIT_X = 0.365
const RING_WAIT_Y = 0.27

// Where the two index fingertips end up once the hands stop (TOUCH), as a
// fraction of .hero-hands-wrap: each tip's spot in its image plus the hand's
// final offset in HeroHandsScene. The ring waits centred between them, sized
// so its outer edge meets both, which holds at any screen size because both
// are measured off the same box every frame.
const TIP_L = { x: 0.342, y: 0.51 }
const TIP_R = { x: 0.504, y: 0.376 }
// Outer diameter of the torus at scale 1, and how far the tips may sink into it.
const RING_SPAN = 2.32
const TOUCH_OVERLAP = 0.97

const flash = cubicBezier(0.7, 0, 0.3, 1)
const ease = cubicBezier(0.4, 0, 0.2, 1)
// Let go: fast out of the squeeze, long settle into the rest size.
const release = cubicBezier(0.12, 0.9, 0.2, 1)

// Aspect-fit: the ring is authored to sit correctly in a ~desktop-width frame.
// On a narrow/portrait phone the horizontal world extent shrinks, so we scale
// the ring DOWN to keep its full diameter inside the frame instead of
// overflowing the sides. Never above 1, so desktop is unchanged.
// DESIGN_WIDTH ≈ the world width at the ring plane on desktop (fov 30, z 6).
const DESIGN_WIDTH = 5.4
const MIN_FIT = 0.5
const fitFor = (viewportWidth: number) => THREE.MathUtils.clamp(viewportWidth / DESIGN_WIDTH, MIN_FIT, 1)

// Smootherstep: 6a^5 - 15a^4 + 10a^3. Value AND velocity are zero at both
// ends, so a rotation built on it accelerates and decelerates with no snap.
const smoother = (a: number) => a * a * a * (a * (a * 6 - 15) + 10)
const span = (p: number, a: number, b: number) => THREE.MathUtils.clamp((p - a) / (b - a), 0, 1)
const bump = (p: number, a: number, peak: number, b: number) => (p <= a || p >= b ? 0 : p < peak ? smoother(span(p, a, peak)) : 1 - smoother(span(p, peak, b)))

// The gold Sonic ring the hands present (the ENTRY ring). The exit ring is a
// wholly separate object in SonicExitRing.tsx.
function RingMesh({ matRef }: { matRef: Ref<THREE.MeshStandardMaterial> }) {
  return (
    <mesh>
      <torusGeometry args={[1, 0.16, 40, 180]} />
      <meshStandardMaterial
        ref={matRef}
        color="#ffca2b"
        emissive="#8a5200"
        emissiveIntensity={0.35}
        metalness={1}
        roughness={0.14}
        envMapIntensity={2}
      />
    </mesh>
  )
}

/*
  The activation. When both fingertips meet the ring, light enters at the two
  points of contact and runs round the band in both directions, split into its
  spectrum like light through a prism, until the fronts meet and the whole ring
  is wrapped. It holds, charged, draws in a breath, and lets go: a shockwave
  split into red, green and blue leaves the band and the ring expands.

  The envelope is a slightly fatter torus over the gold one, drawn additively.
  Its colour is a thin-film spectrum that shifts with the viewing angle
  (fresnel), the angle round the ring and time, so it shimmers as you watch.
*/
const shellVertex = /* glsl */ `
  varying vec3 vLocal;
  varying vec3 vNormalV;
  varying vec3 vViewV;
  void main() {
    vLocal = position;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormalV = normalize(normalMatrix * normal);
    vViewV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`
const shellFragment = /* glsl */ `
  uniform float uWrap;    // 0..1: how far the light has run from the contacts
  uniform float uCharge;  // 0..1: the whole band lit and humming
  uniform float uSense;   // 0..1: faint shimmer as the fingers approach
  uniform float uAngle;   // contact angle (radians, ring plane); the other is opposite
  uniform float uTime;
  uniform float uFade;
  varying vec3 vLocal;
  varying vec3 vNormalV;
  varying vec3 vViewV;
  const float PI = 3.14159265;
  vec3 spectrum(float t) { return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67))); }
  void main() {
    float ang = atan(vLocal.y, vLocal.x);
    // Angular distance to the nearer of the two (opposite) contact points.
    float d1 = abs(mod(ang - uAngle + PI, 2.0 * PI) - PI);
    float d = min(d1, PI - d1);
    float front = uWrap * 0.5 * PI;
    float lit = 1.0 - smoothstep(front - 0.22, front + 0.015, d);
    float e = (d - front) / 0.07;
    float edge = exp(-e * e) * step(0.002, uWrap) * (1.0 - smoothstep(0.92, 1.0, uWrap));
    float fr = pow(1.0 - abs(dot(normalize(vNormalV), normalize(vViewV))), 2.0);
    // Thin-film hue: viewing angle, position round the band, and time.
    vec3 film = spectrum(fract(fr * 1.6 + ang / (2.0 * PI) * 2.0 - uTime * 0.18));
    // Dispersion right behind the front: the spectrum fans out as it runs.
    vec3 fan = spectrum(fract((front - d) * 3.2 + 0.05));
    float trail = lit * exp(-max(front - d, 0.0) * 3.5);
    float body = lit * (0.25 + 0.75 * uCharge);
    vec3 col = film * body * (0.35 + 1.5 * fr)
             + fan * trail * 1.1
             + vec3(1.0, 0.97, 0.9) * edge * (1.4 + 1.2 * fr)
             + film * uSense * fr * 0.5;
    gl_FragColor = vec4(col * uFade, 1.0);
  }
`

function makeFlareTexture() {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.12, 'rgba(255,250,235,0.9)')
    g.addColorStop(0.3, 'rgba(255,200,140,0.35)')
    g.addColorStop(0.55, 'rgba(140,160,255,0.12)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, size, size)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function Ring({ progress }: { progress: MotionValue<number> }) {
  const group = useRef<THREE.Group>(null)
  const spinner = useRef<THREE.Group>(null)
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  const shellMat = useRef<THREE.ShaderMaterial>(null)
  const flares = useRef<Array<THREE.Sprite | null>>([])
  const streaks = useRef<Array<THREE.Sprite | null>>([])
  const shocks = useRef<Array<THREE.Mesh | null>>([])
  const wrapRef = useRef<Element | null>(null)
  const slotRef = useRef<Element | null>(null)
  const { camera, size, viewport } = useThree()

  const flareTex = useMemo(() => (typeof document === 'undefined' ? null : makeFlareTexture()), [])
  const shellUniforms = useMemo(
    () => ({
      uWrap: { value: 0 },
      uCharge: { value: 0 },
      uSense: { value: 0 },
      uAngle: { value: 0 },
      uTime: { value: 0 },
      uFade: { value: 0 },
    }),
    [],
  )

  // Blow up as we dive into the hole.
  const posZ = useTransform(progress, [STOP, STOP + 0.2], [0, 5.2], { clamp: true, ease: flash })
  // Fade the gold band out as the hole engulfs the view.
  const fade = useTransform(progress, [STOP + 0.12, STOP + 0.2], [1, 0], { clamp: true })

  useFrame((state) => {
    const p = progress.get()
    const time = state.clock.elapsedTime
    const persCam = camera as THREE.PerspectiveCamera
    const halfH = Math.tan((persCam.fov * Math.PI) / 360) * camera.position.z
    const halfW = halfH * (size.width / size.height)
    const toWorld = (sx: number, sy: number) => [((sx / size.width) * 2 - 1) * halfW, (-(sy / size.height) * 2 + 1) * halfH] as const
    const pxToWorld = (2 * halfH) / size.height
    const fit = fitFor(viewport.width)

    // ---- where the fingertips are --------------------------------------
    if (!wrapRef.current && typeof document !== 'undefined') wrapRef.current = document.querySelector('.hero-hands-wrap')
    let waitX = RING_WAIT_X
    let waitY = RING_WAIT_Y
    let waitScale = BASE * fit
    let contactAngle = Math.atan2(3.77, 8.1)
    const wrap = wrapRef.current?.getBoundingClientRect()
    if (wrap && wrap.width > 0) {
      const lx = wrap.left + wrap.width * TIP_L.x
      const ly = wrap.top + wrap.height * TIP_L.y
      const rx = wrap.left + wrap.width * TIP_R.x
      const ry = wrap.top + wrap.height * TIP_R.y
      ;[waitX, waitY] = toWorld((lx + rx) / 2, (ly + ry) / 2)
      const gapPx = Math.hypot(rx - lx, ry - ly)
      waitScale = (gapPx * TOUCH_OVERLAP * pxToWorld) / RING_SPAN
      contactAngle = Math.atan2(ly - ry, rx - lx)
    }

    // ---- the timeline ----------------------------------------------------
    const sense = smoother(span(p, 0.38, TOUCH)) * (1 - span(p, TOUCH, TOUCH + 0.01))
    const wrapT = smoother(span(p, TOUCH, CHARGED))
    const charge = smoother(span(p, CHARGED - 0.012, CHARGED)) * (1 - smoother(span(p, RELEASE + 0.01, RELEASE + 0.05)))
    const squeeze = bump(p, CHARGED, RELEASE - 0.002, RELEASE + 0.012) // the breath in before letting go
    const grow = release(span(p, RELEASE, STOP))
    const contact = bump(p, TOUCH - 0.004, TOUCH + 0.006, TOUCH + 0.03)
    const shockT = span(p, RELEASE - 0.002, RELEASE + 0.05)

    if (spinner.current) {
      // Two turns settle to a dead, face-on stop exactly at contact (so the
      // light can run round a still ring), then one more whips round as it
      // lets go. Both legs are smootherstep: zero velocity at every join.
      const a = span(p, 0, TOUCH)
      const s = smoother(a)
      const idle = IDLE_TURNS * a * (1 - s)
      const turns = (SPIN_TURNS - RELEASE_TURNS) * s + idle + RELEASE_TURNS * smoother(span(p, RELEASE, STOP))
      // In the word it breathes a little, and spins up as it arrives.
      const rest = 1 - THREE.MathUtils.smoothstep(p, RING_LEAVE[0], RING_LEAVE[1])
      const sway = Math.sin(time * 0.9) * 0.32 * rest
      const arrive = (1 - ringIntro.value) * Math.PI * 3
      // Held at contact it hums: a fine tremor while charged.
      const hum = Math.sin(time * 38) * 0.012 * charge
      spinner.current.rotation.y = turns * Math.PI * 2 + sway + arrive + hum
      // Face-on for the touch, a whisper of tilt once it rests.
      spinner.current.rotation.x =
        p < TOUCH ? THREE.MathUtils.lerp(0.34, 0.015, THREE.MathUtils.smoothstep(p, 0.3, TOUCH)) : THREE.MathUtils.lerp(0.015, 0.06, smoother(span(p, RELEASE, STOP)))
    }

    if (!slotRef.current && typeof document !== 'undefined') slotRef.current = document.querySelector(RING_SLOT_SELECTOR)

    if (group.current) {
      // Waits between the fingertips, sized to meet them; lets go, expands to
      // its resting size and drifts to dead centre by STOP so the dive and the
      // warp stay centred; then blows up into the hole.
      const restScale = REST * fit
      let sNow = p <= RELEASE ? waitScale * (1 - 0.08 * squeeze) : THREE.MathUtils.lerp(waitScale * (1 - 0.08 * squeeze), restScale, grow)
      if (p > STOP) sNow = restScale * THREE.MathUtils.lerp(1, 11, ease(span(p, STOP, STOP + 0.2)))
      const drift = ease(span(p, RELEASE, STOP))
      let curX = THREE.MathUtils.lerp(waitX, 0, drift)
      let curY = THREE.MathUtils.lerp(waitY, 0, drift)

      // Before that it is the second O of PORTFOLIO: it sits in its slot in
      // the word, sized to the letters, and leaves for the fingertips over
      // RING_LEAVE while the other letters are thrown clear.
      const slot = slotRef.current?.getBoundingClientRect()
      if (slot && slot.width > 0 && p < RING_LEAVE[1]) {
        const [sx, sy] = toWorld(slot.left + slot.width / 2, slot.top + slot.height / 2)
        const slotScale = (Math.min(slot.width, slot.height) * 0.94 * pxToWorld) / RING_SPAN
        const leave = smoother(span(p, RING_LEAVE[0], RING_LEAVE[1]))
        const intro = THREE.MathUtils.lerp(ringIntro.value, 1, leave)
        // Thrown up and over on its way, not slid.
        const arc = Math.sin(leave * Math.PI) * halfH * 0.18
        curX = THREE.MathUtils.lerp(sx, waitX, leave)
        curY = THREE.MathUtils.lerp(sy, waitY, leave) + arc
        sNow = THREE.MathUtils.lerp(slotScale, waitScale, leave) * Math.max(0.001, intro)
      }

      group.current.scale.setScalar(sNow)
      group.current.position.set(curX, curY, posZ.get())
    }

    if (mat.current) {
      mat.current.opacity = fade.get()
      mat.current.transparent = true
      // The gold itself warms as it charges.
      mat.current.emissiveIntensity = 0.35 + 0.9 * charge + 0.5 * contact
    }

    // ---- the prism envelope ---------------------------------------------
    const u = shellUniforms
    u.uWrap.value = wrapT
    u.uCharge.value = charge
    u.uSense.value = sense
    u.uAngle.value = contactAngle
    u.uTime.value = time
    u.uFade.value = p < TOUCH ? sense * 0.6 : 1 - smoother(span(p, RELEASE + 0.01, RELEASE + 0.07))

    // ---- the touch: a flare at each fingertip ---------------------------
    const R = 1.16
    const dirs = [contactAngle, contactAngle + Math.PI]
    flares.current.forEach((f, i) => {
      if (!f) return
      const a = dirs[i]
      f.position.set(Math.cos(a) * R, Math.sin(a) * R, 0.25)
      const k = contact * (1 + 0.15 * Math.sin(time * 30)) + charge * 0.25
      f.scale.setScalar(0.9 * k + 0.0001)
      ;(f.material as THREE.SpriteMaterial).opacity = Math.min(1, contact + charge * 0.4)
    })
    streaks.current.forEach((f, i) => {
      if (!f) return
      const a = dirs[i % 2]
      f.position.set(Math.cos(a) * R, Math.sin(a) * R, 0.26)
      const k = contact
      // A thin horizontal lens streak through each point of contact.
      f.scale.set(2.6 * k + 0.0001, 0.06 * k + 0.0001, 1)
      ;(f.material as THREE.SpriteMaterial).opacity = contact * 0.85
    })

    // ---- let go: a shockwave split into red, green and blue -------------
    shocks.current.forEach((m, i) => {
      if (!m) return
      const t = shockT
      const spread = 1 + i * 0.045
      m.scale.setScalar((1.1 + 2.6 * release(t)) * spread)
      ;(m.material as THREE.MeshBasicMaterial).opacity = t <= 0 || t >= 1 ? 0 : (1 - t) * 0.9
      m.visible = t > 0 && t < 1
    })
  })

  return (
    <group ref={group} position={[RING_WAIT_X, RING_WAIT_Y, 0]} scale={BASE}>
      <group ref={spinner} rotation={[0.34, 0, 0]}>
        <RingMesh matRef={mat} />
        <mesh renderOrder={2}>
          <torusGeometry args={[1, 0.215, 32, 180]} />
          <shaderMaterial
            ref={shellMat}
            uniforms={shellUniforms}
            vertexShader={shellVertex}
            fragmentShader={shellFragment}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      </group>
      {[0, 1].map((i) => (
        <sprite key={`f${i}`} ref={(el) => void (flares.current[i] = el)} renderOrder={3}>
          <spriteMaterial map={flareTex} transparent opacity={0} depthWrite={false} depthTest={false} blending={THREE.AdditiveBlending} />
        </sprite>
      ))}
      {[0, 1].map((i) => (
        <sprite key={`s${i}`} ref={(el) => void (streaks.current[i] = el)} renderOrder={3}>
          <spriteMaterial map={flareTex} color="#cfe3ff" transparent opacity={0} depthWrite={false} depthTest={false} blending={THREE.AdditiveBlending} />
        </sprite>
      ))}
      {['#ff2a2a', '#2aff6a', '#3a6bff'].map((c, i) => (
        <mesh key={c} ref={(el) => void (shocks.current[i] = el)} renderOrder={2} visible={false}>
          <ringGeometry args={[1.12, 1.2, 160]} />
          <meshBasicMaterial color={c} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      ))}
    </group>
  )
}

// Matte black disc that fills the hole as we plunge in — the darkness we
// warp through.
function Hole({ progress }: { progress: MotionValue<number> }) {
  const mat = useRef<THREE.MeshBasicMaterial>(null)
  // Darkens fast so the matte void is already black by the time the warp field
  // fades in (WARP_IN), giving the stars a black backdrop from the first scroll.
  const dark = useTransform(progress, [STOP, STOP + 0.06], [0, 1], { clamp: true, ease })

  useFrame(() => {
    if (mat.current) mat.current.opacity = dark.get()
  })

  return (
    <mesh position={[0, 0, -6]}>
      <circleGeometry args={[40, 48]} />
      {/* Pure black, the hero's own background. */}
      <meshBasicMaterial ref={mat} color="#000000" transparent opacity={0} depthWrite={false} />
    </mesh>
  )
}

// Few, so the corridor reads as the walls and the frames, not a snowstorm.
const STAR_COUNT = 240
// Corridor geometry (TUNNEL, WARP_WRAPS) and the depth-travel origin
// (WARP_ANCHOR) are shared with the encounter layer via ./warp so both fields
// move through the identical space at the identical, purely scroll-driven speed.

// The warp opens the instant we plunge into the hole (STOP + 0.04) rather than
// waiting until we're deep in it — so the field is already there for the first
// few scrolls after the ring, no dead gap.
const WARP_IN = STOP + 0.04 // 0.64 — stars begin appearing
const WARP_FULL = STOP + 0.1 // 0.70 — field at full brightness

// The streak every star keeps once the scroll is at rest, so a stopped field
// reads as calm, softly elongated points rather than retracting to hard dots.
const REST_TRAIL = 0.55

// The star corridor runs BEHIND_LENS units past the camera before it wraps, so
// a star is recycled only once it is well behind you. Scrolling back up runs the
// stream in reverse, and stars then re-enter from behind the lens, as they would
// in real reverse travel. Before, the wrap point was the lens itself, so every
// reversed frame dropped a batch of full-length streaks right in front of the
// camera out of nowhere. That was the flicker reversing through the warp. It
// must exceed the longest trail plus the most travel one fast frame can cover.
const BEHIND_LENS = 16
// Far end: stars fade in over this depth, so arriving there is never a pop.
const FADE_FAR = 18

// Speeding-stars warp. Depth is a PURE function of scroll progress: scrolling
// flings you forward, stopping brings the whole field to rest on the same frame
// as the encounter craft (no ambient coast). Trail length rides scroll VELOCITY
// (fast scroll = long streaks) on top of the resting baseline, easing back
// gracefully to REST_TRAIL instead of snapping shut.
//
// On top of that, three things carry the speed:
//  - Each streak is split like light through a prism: a blue-white head and a
//    tail that runs out through amber into red, stronger the faster you go,
//    the same spectrum that wrapped the ring at the touch.
//  - At speed the corridor twists: every star turns round the axis by its
//    depth, so the far field lags the near one and straight streaks bend into
//    a vortex. Stop scrolling and it unwinds straight.
//  - The jump: just past the hole the streaks are flung to full length for a
//    beat, as if the ring had kicked you to light speed, then settle.
const JUMP = [WARP_IN, WARP_IN + 0.022, WARP_FULL + 0.012] as const
const MAX_TRAIL = 9

function Warp({ progress }: { progress: MotionValue<number> }) {
  const lines = useRef<THREE.LineSegments>(null)
  const mat = useRef<THREE.LineBasicMaterial>(null)

  // Stars stream in the moment the hole opens and keep flying through the long
  // corridor, then fade OUT over a wider window into the punch-through so the
  // dissolve reads as gliding to a stop rather than a hard cut.
  const active = useTransform(progress, [WARP_IN, WARP_FULL, 0.94, 0.975], [0, 1, 1, 0], { clamp: true })
  // Smoothed absolute scroll velocity -> trail length. A soft, well-damped
  // spring so streaks ease down to the resting baseline instead of snapping.
  const velocity = useVelocity(progress)
  const smoothVel = useSpring(velocity, { stiffness: 55, damping: 28, mass: 0.9 })

  // Fixed x/y per star (as radius + angle, so the twist can turn it); z is
  // derived every frame from scroll progress alone.
  const seed = useMemo(() => {
    const s = new Float32Array(STAR_COUNT * 4)
    for (let i = 0; i < STAR_COUNT; i++) {
      s[i * 4] = 0.35 + Math.random() * 2.9 // radius, all inside the tube
      s[i * 4 + 1] = Math.random() * Math.PI * 2 // angle
      s[i * 4 + 2] = Math.random() * TUNNEL // base depth offset
      s[i * 4 + 3] = Math.random() // colour temperature
    }
    return s
  }, [])

  // Two vertices per star (head + tail) for the trail segment.
  const positions = useMemo(() => new Float32Array(STAR_COUNT * 6), [])
  // Per-vertex colour. The lines blend additively, so a dimmer colour is a
  // more transparent star: the far fade and the prism split both live here.
  const colors = useMemo(() => new Float32Array(STAR_COUNT * 6), [])

  useFrame(() => {
    const a = active.get()
    if (mat.current) mat.current.opacity = a

    if (lines.current && a > 0.001) {
      const p = progress.get()
      // Depth flown down the corridor — pure scroll, shared with the encounter
      // layer so stars and craft rest together the instant scrolling stops.
      const travel = warpScrollTravel(p)
      const speed = Math.abs(smoothVel.get())
      const jump = bump(p, JUMP[0], JUMP[1], JUMP[2])
      // Streak = resting baseline + eased scroll-velocity contribution, flung
      // to full length through the jump.
      const trail = Math.max(THREE.MathUtils.clamp(speed * 26 + REST_TRAIL, REST_TRAIL, 7), REST_TRAIL + jump * (MAX_TRAIL - REST_TRAIL))
      // 0 at rest, 1 at a hard fling: how far the light splits and the tunnel turns.
      const rush = THREE.MathUtils.clamp(speed * 3.2 + jump, 0, 1)
      const twist = rush * 0.85 // radians of turn across one tunnel length
      const arr = positions

      for (let i = 0; i < STAR_COUNT; i++) {
        const r = seed[i * 4]
        const ang0 = seed[i * 4 + 1]
        const temp = seed[i * 4 + 3]
        // Wrap through the tunnel so the stream is endless as we scroll. A true
        // (always positive) modulo: travel is negative just before the anchor,
        // and JS % keeps the sign, which dropped those stars a whole tunnel back.
        const wrapped = (((seed[i * 4 + 2] + travel) % TUNNEL) + TUNNEL) % TUNNEL
        const z = wrapped - TUNNEL + 6 + BEHIND_LENS
        const fade = THREE.MathUtils.smoothstep(wrapped, 0, FADE_FAR)
        // Far stars are turned further than near ones: the vortex.
        const angH = ang0 - twist * (1 - wrapped / TUNNEL)
        const angT = ang0 - twist * (1 - Math.max(0, wrapped - trail) / TUNNEL)
        const h = i * 6
        arr[h] = Math.cos(angH) * r
        arr[h + 1] = Math.sin(angH) * r
        arr[h + 2] = z // head (nearer camera)
        arr[h + 3] = Math.cos(angT) * r
        arr[h + 4] = Math.sin(angT) * r
        arr[h + 5] = z - trail // tail (streaks back)
        // Head: white, cooling to blue-violet with speed.
        const hb = fade
        colors[h] = hb * (1 - 0.45 * rush + 0.1 * temp)
        colors[h + 1] = hb * (1 - 0.18 * rush)
        colors[h + 2] = hb
        // Tail: warm white at rest, amber then red as the light splits.
        const tb = fade * (0.55 + 0.35 * rush)
        colors[h + 3] = tb
        colors[h + 4] = tb * (0.9 - 0.62 * rush - 0.1 * temp)
        colors[h + 5] = tb * (0.82 - 0.8 * rush)
      }
      lines.current.geometry.attributes.position.needsUpdate = true
      lines.current.geometry.attributes.color.needsUpdate = true
    }
  })

  return (
    <lineSegments ref={lines}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <lineBasicMaterial ref={mat} vertexColors transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} />
    </lineSegments>
  )
}

/*
  The tube. A corridor of light you fly down, drawn on the inside of one long
  cylinder by a single shader, all of it fixed in corridor space so it moves
  with the scroll exactly like the stars and the frames:
   - fine filaments run the length of the wall and twist into a spiral at
     speed, each its own brightness, with bright packets running along them;
   - gold ribs every RIB units, the echo of the ring you dove through, which
     split into red, green and blue as you rush;
   - a slow aurora of teal and violet washes round the wall;
   - it all fades into the dark far down the corridor and just before the lens.
*/
const TUBE_R = 3.6
const TUBE_NEAR = CAM_Z + 2
const TUBE_FAR = CAM_Z - TUNNEL - 8
const RIB = 14

const TUBE_VERT = /* glsl */ `
varying vec3 vW;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`
const TUBE_FRAG = /* glsl */ `
uniform float uTravel;
uniform float uRush;
uniform float uTime;
uniform float uOpacity;
varying vec3 vW;
float hash(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float thin(float x, float w){ float g = abs(fract(x - 0.5) - 0.5) / max(fwidth(x) * w, 1e-4); return 1.0 - min(g, 1.0); }
void main(){
  float d = vW.z - uTravel;                  // corridor coordinate
  float dist = ${CAM_Z.toFixed(1)} - vW.z;     // distance ahead of the lens
  float u = atan(vW.y, vW.x) / 6.28318 + 0.5;
  float fade = smoothstep(1.5, 9.0, dist) * (1.0 - smoothstep(42.0, 74.0, dist));

  // Filaments, twisting into a spiral the faster you go.
  float n = 44.0;
  float a = u * n + d * (0.035 + uRush * 0.08);
  float id = floor(a);
  float h = hash(id);
  float fil = thin(a, 1.1) * (0.18 + 0.5 * h * h);
  // Packets of light running along a third of them.
  float run = fract(d * 0.03 + h * 9.0 + uTime * (0.05 + 0.09 * h));
  float packet = smoothstep(0.86, 0.995, run) * step(0.66, h) * thin(a, 1.6) * (1.6 + uRush * 2.0);

  // Gold ribs, split into RGB ghosts as you rush.
  float k = 0.05 + uRush * 0.22;
  float rr = thin(d / ${RIB.toFixed(1)} - k / ${RIB.toFixed(1)}, 1.4);
  float rg = thin(d / ${RIB.toFixed(1)}, 1.4);
  float rb = thin(d / ${RIB.toFixed(1)} + k / ${RIB.toFixed(1)}, 1.4);
  vec3 rib = vec3(1.0, 0.79, 0.34) * rg * 0.75 + vec3(rr, 0.0, rb) * uRush * 0.6;

  // Aurora.
  float band = 0.5 + 0.5 * sin(u * 6.28318 * 2.0 + d * 0.07 + sin(d * 0.021 + uTime * 0.07) * 2.4);
  band = pow(band, 5.0);
  vec3 aur = mix(vec3(0.12, 0.78, 0.74), vec3(0.47, 0.33, 1.0), 0.5 + 0.5 * sin(d * 0.045 + uTime * 0.04)) * band * 0.16;

  vec3 col = vec3(0.62, 0.74, 1.0) * fil + vec3(1.0, 0.86, 0.6) * packet + rib + aur;
  gl_FragColor = vec4(col * fade * uOpacity, 1.0);
}
`

function Tube({ progress }: { progress: MotionValue<number> }) {
  const active = useTransform(progress, [WARP_IN, WARP_FULL, 0.92, 0.955], [0, 1, 1, 0], { clamp: true })
  const velocity = useVelocity(progress)
  const smoothVel = useSpring(velocity, { stiffness: 55, damping: 28, mass: 0.9 })
  const mesh = useRef<THREE.Mesh>(null)
  const geo = useMemo(() => {
    const g = new THREE.CylinderGeometry(TUBE_R, TUBE_R, TUBE_NEAR - TUBE_FAR, 128, 1, true)
    g.rotateX(Math.PI / 2)
    return g
  }, [])
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: TUBE_VERT,
        fragmentShader: TUBE_FRAG,
        uniforms: { uTravel: { value: 0 }, uRush: { value: 0 }, uTime: { value: 0 }, uOpacity: { value: 0 } },
        transparent: true,
        depthWrite: false,
        depthTest: false,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
      }),
    [],
  )
  useEffect(
    () => () => {
      geo.dispose()
      mat.dispose()
    },
    [geo, mat],
  )

  useFrame((state) => {
    const a = active.get()
    const m = mesh.current
    if (!m) return
    m.visible = a > 0.002
    if (!m.visible) return
    const p = progress.get()
    mat.uniforms.uOpacity.value = a
    mat.uniforms.uTravel.value = warpScrollTravel(p)
    mat.uniforms.uRush.value = THREE.MathUtils.clamp(Math.abs(smoothVel.get()) * 3.2 + bump(p, JUMP[0], JUMP[1], JUMP[2]), 0, 1)
    mat.uniforms.uTime.value = state.clock.elapsedTime
  })

  return <mesh ref={mesh} geometry={geo} material={mat} position={[0, 0, (TUBE_NEAR + TUBE_FAR) / 2]} renderOrder={1} frustumCulled={false} visible={false} />
}

export default function SonicRing({ progress, active = true, lowPower = false }: { progress: MotionValue<number>; active?: boolean; lowPower?: boolean }) {
  const { canvasKey, onCreated } = useWebGLResilience()
  // The layer leaves with the dive: everything on it is spent by 0.975, and it
  // is fully gone by the time the hero hands over to the manifesto. Tying the
  // wrapper to progress also hides whatever frame the canvas last drew if its
  // render loop is idled mid-sequence.
  const layerOpacity = useTransform(progress, [0.975, 0.985], [1, 0], { clamp: true })
  return (
    <motion.div className="hero-ring-canvas" aria-hidden="true" style={{ opacity: layerOpacity }}>
      <Canvas
        // Size from layout (offsetWidth/Height), not the transformed box, and
        // skip scroll re-measures: a CSS scale or blur on a wrapper must never
        // resize the drawing buffer and its render targets frame after frame.
        resize={{ scroll: false, offsetSize: true }}
        key={canvasKey}
        onCreated={onCreated}
        frameloop="never"
        dpr={[1, lowPower ? 1.3 : 1.7]}
        camera={{ position: [0, 0, 6], fov: 30 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <FramerClock active={active} />
        <ambientLight intensity={0.35} />
        <directionalLight position={[3, 4, 5]} intensity={0.9} color="#fff4d8" />
        <Suspense fallback={null}>
          <Hole progress={progress} />
          <Warp progress={progress} />
          <Tube progress={progress} />
          <Ring progress={progress} />
          <Environment resolution={256}>
            <Lightformer form="rect" intensity={4} color="#ffe6a6" position={[-4, 3, 4]} scale={[6, 9, 1]} />
            <Lightformer form="rect" intensity={1.6} color="#9db9d4" position={[5, -2, 3]} scale={[6, 9, 1]} />
            <Lightformer form="ring" intensity={2.8} color="#ffffff" position={[0, 4, -5]} scale={4} />
            <Lightformer form="rect" intensity={0.6} color="#ffffff" position={[0, 0, 8]} scale={[14, 14, 1]} />
          </Environment>
          <Preload all />
          <WarmupProbe />
        </Suspense>
        <DevPerf />
      </Canvas>
    </motion.div>
  )
}
