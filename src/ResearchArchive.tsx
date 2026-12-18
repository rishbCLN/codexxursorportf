import { Canvas, useFrame } from '@react-three/fiber'
import { useWebGLResilience } from './useWebGLResilience'
import { DevPerf } from './DevPerf'
import { Environment, Lightformer, MeshTransmissionMaterial, RoundedBox } from '@react-three/drei'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useTransform } from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import * as THREE from 'three'
import { useSmoothed } from './useSmoothed'

/*
  A WebGL reading room of thin glass panes. Each write-up is a readable sheet
  laminated onto a slim pane of refractive glass, suspended in a dark room. Scroll drives a continuous "focus" index: the slab at focus turns
  face-on and lights up so its page is readable, while upcoming slabs recede
  down the corridor and the ones already read lift up and swing out of frame.

  Motion is driven by the section's scroll progress (0..1) so the glass stays in
  lockstep with the crisp DOM reader layered on top (see PlaygroundSection).
*/

export type ArchivePaper = {
  id: string
  title: string
  field: string
  year: string
  accent: string
  abstract: string
}

const TEX_W = 1024
const TEX_H = 1424
const PAGE_W = 2.15 // world width of the printed sheet; height follows aspect
const FRAME = 0.14 // thin glass border around the sheet
const SLAB_D = 0.08 // pane depth: a sheet of glass, not a block
const GAP = 4.4 // z-distance between neighbouring slabs down the corridor
const WHITE = new THREE.Color('#ffffff')

type Slide = {
  id: string
  accent: string
  texture: THREE.Texture
  aspect: number // height / width
}

// --- Sample-paper artwork -----------------------------------------------

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(' ')
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const test = line ? `${line} ${word}` : word
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line)
      line = word
    } else {
      line = test
    }
  }
  if (line) lines.push(line)
  return lines
}

function drawPaper(canvas: HTMLCanvasElement, paper: ArchivePaper) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const W = canvas.width
  const H = canvas.height
  const M = 96
  const inner = W - M * 2

  ctx.clearRect(0, 0, W, H)
  ctx.fillStyle = '#ece1cb'
  ctx.fillRect(0, 0, W, H)

  const sheen = ctx.createLinearGradient(0, 0, W, H)
  sheen.addColorStop(0, 'rgba(255,251,240,0.65)')
  sheen.addColorStop(0.45, 'rgba(150,110,66,0)')
  sheen.addColorStop(1, 'rgba(84,55,30,0.14)')
  ctx.fillStyle = sheen
  ctx.fillRect(0, 0, W, H)

  ctx.save()
  ctx.globalAlpha = 0.05
  for (let i = 0; i < 1500; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? '#3a2714' : '#ffffff'
    ctx.fillRect(Math.random() * W, Math.random() * H, 1.5, 1.5)
  }
  ctx.restore()

  const ink = '#241a0f'
  const faint = '#7c674f'

  ctx.fillStyle = faint
  ctx.font = '500 24px "DM Mono", monospace'
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.fillText(paper.field.toUpperCase(), M, 150)
  ctx.textAlign = 'right'
  ctx.fillText(paper.year, W - M, 150)
  ctx.textAlign = 'left'

  ctx.strokeStyle = 'rgba(71,48,31,0.32)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(M, 178)
  ctx.lineTo(W - M, 178)
  ctx.stroke()

  ctx.fillStyle = ink
  ctx.font = '400 104px "Instrument Serif", Georgia, serif'
  let y = 296
  for (const l of wrapLines(ctx, paper.title, inner)) {
    ctx.fillText(l, M, y)
    y += 98
  }

  y += 24
  ctx.fillStyle = paper.accent
  ctx.fillRect(M, y, 132, 6)
  y += 66

  y += 4
  ctx.fillStyle = '#3a2a1a'
  ctx.font = '400 37px "Instrument Serif", Georgia, serif'
  for (const l of wrapLines(ctx, paper.abstract, inner)) {
    ctx.fillText(l, M, y)
    y += 52
  }
}

// A large soft-lit gradient plane sitting far behind the corridor — reads like
// a studio wall / gallery backdrop rather than a flat black void. The glow is
// biased slightly above centre so it feels like overhead light falling down.
let backdropTexture: THREE.Texture | null = null
function getBackdropTexture(): THREE.Texture {
  if (backdropTexture) return backdropTexture
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#080706'
    ctx.fillRect(0, 0, 512, 512)
    const grad = ctx.createRadialGradient(256, 205, 40, 256, 256, 400)
    grad.addColorStop(0, '#17120d')
    grad.addColorStop(0.45, '#100d0a')
    grad.addColorStop(1, '#070605')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 512, 512)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  backdropTexture = texture
  return texture
}

function Backdrop() {
  const tex = useMemo(() => getBackdropTexture(), [])
  return (
    <mesh position={[0, 0, -20]} scale={[80, 50, 1]}>
      <planeGeometry />
      <meshBasicMaterial map={tex} toneMapped={false} depthWrite={false} fog={false} />
    </mesh>
  )
}

// --- Slab ----------------------------------------------------------------

function CameraRig({ exit }: { exit?: MotionValue<number> }) {
  useFrame(({ camera }) => {
    const e = exit ? exit.get() : 0
    // Camera dives smoothly forward toward and into the slab. `exit` is now a
    // monotonic-smoothed scroll value (App.tsx) instead of a spring, so it never
    // overshoots its scroll target and springs back on a mid-plunge stop; the
    // lerp below is the only easing and it only ever approaches, never crosses.
    //
    // maath integration point (installed, not yet wired): these frame-rate-
    // dependent `MathUtils.lerp(..., 0.08)` calls are the textbook case for
    // `maath/easing`'s frame-rate-independent `damp`/`damp3` (pass `delta`) —
    // swap in when this rig is next revisited. Left as-is now to avoid changing
    // the tuned dive feel in a mechanical pass.
    // Gentle push-in only: the section hands off with a shutter in the DOM.
    const targetZ = 9 - e * 1.6
    const targetY = 0.3 - e * 0.1
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetZ, 0.08)
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetY, 0.08)
  })
  return null
}

function GlassSlab({
  slide,
  index,
  focus,
  exit,
  isLast,
}: {
  slide: Slide
  index: number
  focus: MotionValue<number>
  exit?: MotionValue<number>
  isLast: boolean
}) {
  const group = useRef<THREE.Group>(null)
  const paperMat = useRef<THREE.MeshStandardMaterial>(null)
  const spine = useRef<THREE.MeshStandardMaterial>(null)
  const seed = useMemo(() => Math.random() * 10, [])
  const bodyColor = useMemo(() => new THREE.Color(slide.accent).lerp(WHITE, 0.7), [slide.accent])

  const pageH = PAGE_W * slide.aspect
  const slabW = PAGE_W + FRAME
  const slabH = pageH + FRAME

  useFrame((state) => {
    const d = index - focus.get()
    const ad = Math.abs(d)
    const t = state.clock.elapsedTime
    const g = group.current
    const e = exit ? exit.get() : 0

    if (g) {
      let x = d * 1.15
      let y = Math.sin(t * 0.5 + seed) * 0.06
      let z = -d * GAP
      let ry = THREE.MathUtils.clamp(-d * 0.4, -0.8, 0.8)

      if (d < 0) {
        const p = -d
        x += -p * 1.7
        y += p * 1.35
        z += p * 1.1
        ry += -p * 0.5
      }

      if (isLast && e > 0) {
        // As exit begins, smoothly align the last slab directly in front of the lens
        x = THREE.MathUtils.lerp(x, 0, e)
        y = THREE.MathUtils.lerp(y, 0, e)
        ry = THREE.MathUtils.lerp(ry, 0, e)
        const s = THREE.MathUtils.lerp(1, 1.04, e)
        g.scale.set(s, s, s)
        g.position.set(x, y, z)
        g.rotation.set(0, ry, 0)
      } else {
        if (e > 0 && !isLast) {
          // Preceding slabs gracefully sink and vanish during exit
          y -= e * 3.5
          z -= e * 4.0
        }
        g.position.set(x, y, z)
        g.rotation.set(
          Math.sin(t * 0.4 + seed) * 0.03,
          ry,
          d * 0.02 + Math.sin(t * 0.3 + seed) * 0.01,
        )
        g.scale.setScalar(Math.max(0.6, 1 - ad * 0.06))
      }
    }

    if (paperMat.current) {
      paperMat.current.emissiveIntensity = THREE.MathUtils.clamp(0.82 - ad * 0.3, 0.24, 0.82)
    }

    if (spine.current) {
      spine.current.emissiveIntensity = Math.max(0.1, 1.1 - ad * 0.9)
    }
  })

  return (
    <group ref={group}>
      {/* Refractive glass body / frame with physical transmission material */}
      <RoundedBox args={[slabW, slabH, SLAB_D]} radius={0.03} smoothness={3}>
        <MeshTransmissionMaterial
          transmissionSampler
          backside={false}
          transmission={1}
          thickness={0.35}
          ior={1.45}
          roughness={0.06}
          chromaticAberration={0.02}
          anisotropy={0.1}
          distortion={0.05}
          distortionScale={0.2}
          temporalDistortion={0.02}
          color={bodyColor}
          attenuationColor={slide.accent}
          attenuationDistance={4}
          envMapIntensity={0.9}
        />
      </RoundedBox>

      {/* Readable page mounted on the front face of the glass */}
      <mesh position={[0, 0, SLAB_D / 2 + 0.012]}>
        <planeGeometry args={[PAGE_W, pageH]} />
        <meshStandardMaterial
          ref={paperMat}
          map={slide.texture}
          emissive={WHITE}
          emissiveMap={slide.texture}
          emissiveIntensity={0.7}
          roughness={0.92}
          metalness={0}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Accent spine down the leading edge, like a lit bookmark */}
      <mesh position={[-slabW / 2 + 0.035, 0, SLAB_D / 2 + 0.01]}>
        <boxGeometry args={[0.025, pageH, 0.02]} />
        <meshStandardMaterial
          ref={spine}
          color={slide.accent}
          emissive={slide.accent}
          emissiveIntensity={0.8}
          toneMapped={false}
          roughness={0.4}
          metalness={0.1}
        />
      </mesh>
    </group>
  )
}

function AccentLight({ accent, exit }: { accent: MotionValue<string>; exit?: MotionValue<number> }) {
  const light = useRef<THREE.PointLight>(null)
  useFrame(() => {
    if (light.current) {
      light.current.color.set(accent.get())
      const e = exit ? exit.get() : 0
      light.current.intensity = 18 + e * 10
      light.current.position.set(0, 1.6, 4.5 - e * 1)
    }
  })
  return <pointLight ref={light} position={[0, 1.6, 4.5]} intensity={18} distance={28} decay={2} />
}

function Scene({
  slides,
  progress,
  exit,
  accent,
  lowPower = false,
}: {
  slides: Slide[]
  progress: MotionValue<number>
  exit?: MotionValue<number>
  accent: MotionValue<string>
  lowPower?: boolean
}) {
  // Monotonic smoothing (NOT a spring). A spring on this scroll-linked focus
  // value overshoots its target and snaps back the instant a swipe reverses
  // direction — the small shudder/bounce seen on mobile. This first-order lag
  // has no velocity term, so it only ever approaches the scroll target and
  // glides to rest on a stop or reversal. tau 90 matches the exit feel.
  const smooth = useSmoothed(progress, 90)
  const focus = useTransform(smooth, (p) => p * Math.max(1, slides.length - 1))
  const lastIndex = Math.max(0, slides.length - 1)

  return (
    <>
      <color attach="background" args={['#080706']} />
      <fog attach="fog" args={['#0d0a07', 14, 46]} />

      <Backdrop />
      <CameraRig exit={exit} />

      <ambientLight intensity={0.4} color="#6a5539" />
      <directionalLight position={[3, 4, 6]} intensity={1.8} color="#ffe9c2" />
      <directionalLight position={[-5, -2, 2]} intensity={0.6} color="#7fa8ff" />
      <AccentLight accent={accent} exit={exit} />

      <Environment resolution={lowPower ? 128 : 256} frames={1}>
        <color attach="background" args={['#080706']} />
        <Lightformer form="rect" intensity={2} color="#fff0d6" scale={[10, 10, 1]} position={[0, 6, -9]} />
        <Lightformer form="ring" intensity={1} color="#9fd0ff" scale={[5, 5, 1]} position={[-9, 1, -3]} />
        <Lightformer form="circle" intensity={1} color="#ffb27a" scale={[5, 5, 1]} position={[9, -2, -3]} />
      </Environment>

      {slides.map((slide, index) => (
        <GlassSlab
          key={slide.id}
          slide={slide}
          index={index}
          focus={focus}
          exit={exit}
          isLast={index === lastIndex}
        />
      ))}
    </>
  )
}

export default function ResearchArchive({
  progress,
  exit,
  papers,
  accent,
  active = true,
  lowPower = false,
}: {
  progress: MotionValue<number>
  exit?: MotionValue<number>
  papers: ArchivePaper[]
  accent: MotionValue<string>
  active?: boolean
  lowPower?: boolean
}) {
  // One glass pane per write-up, each with its sheet drawn to a canvas.
  const slides = useMemo<Slide[]>(() => {
    return papers.map((paper) => {
      const canvas = document.createElement('canvas')
      canvas.width = TEX_W
      canvas.height = TEX_H
      drawPaper(canvas, paper)
      const texture = new THREE.CanvasTexture(canvas)
      texture.colorSpace = THREE.SRGBColorSpace
      texture.anisotropy = 8
      return {
        id: paper.id,
        accent: paper.accent,
        texture,
        aspect: TEX_H / TEX_W,
      }
    })
  }, [papers])

  // Sheets are drawn with Google Fonts that load async; repaint once ready.
  useEffect(() => {
    let cancelled = false
    document.fonts?.ready?.then(() => {
      if (cancelled) return
      slides.forEach((slide, i) => {
        const image = slide.texture.image as HTMLCanvasElement
        drawPaper(image, papers[i])
        slide.texture.needsUpdate = true
      })
    })
    return () => {
      cancelled = true
    }
  }, [slides, papers])

  // Dispose GPU textures when the slide set changes or the scene unmounts.
  useEffect(() => {
    return () => {
      slides.forEach((slide) => slide.texture.dispose())
    }
  }, [slides])

  const { canvasKey, onCreated } = useWebGLResilience()
  return (
    <div className="archive-canvas" aria-hidden="true">
      <Canvas
        // Size from layout (offsetWidth/Height), not the transformed box, and
        // skip scroll re-measures: a CSS scale or blur on a wrapper must never
        // resize the drawing buffer and its render targets frame after frame.
        resize={{ scroll: false, offsetSize: true }}
        key={canvasKey}
        onCreated={onCreated}
        // Idle (demand) while off-screen so the glass reading-room stops
        // rendering when scrolled away — see ContactConstellation.
        frameloop={active ? 'always' : 'demand'}
        dpr={[1, lowPower ? 1.2 : 1.6]}
        camera={{ position: [0, 0.3, 9], fov: 30 }}
        gl={{ antialias: !lowPower, powerPreference: 'high-performance' }}
      >
        <Suspense fallback={null}>
          <Scene slides={slides} progress={progress} exit={exit} accent={accent} lowPower={lowPower} />
        </Suspense>
        <DevPerf />
      </Canvas>
    </div>
  )
}
