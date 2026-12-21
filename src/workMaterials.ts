import { useMemo } from 'react'
import * as THREE from 'three'
import type { Emblem } from './content'

/* Shared painting helpers and materials for the Work artifacts: canvas
   textures (marble, emblems, meander) and the marble and gold materials. */

// ── canvas helpers ─────────────────────────────────────────────────────────

export function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  return { c, ctx }
}

export function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function tex(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}

// Marble: warm white with soft grey veins and a little speckle.
export function paintMarble(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number, base = '#e8e3d8') {
  const r = rng(seed)
  ctx.fillStyle = base
  ctx.fillRect(0, 0, w, h)
  const g = ctx.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, 'rgba(255,255,255,0.18)')
  g.addColorStop(1, 'rgba(120,110,95,0.10)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  ctx.lineCap = 'round'
  for (let v = 0; v < 26; v++) {
    let x = r() * w
    let y = r() * h
    const steps = 40 + Math.floor(r() * 50)
    let a = r() * Math.PI * 2
    const width = 0.6 + r() * 2.6
    ctx.strokeStyle = `rgba(${90 + r() * 40},${88 + r() * 34},${84 + r() * 30},${0.08 + r() * 0.22})`
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(x, y)
    for (let s = 0; s < steps; s++) {
      a += (r() - 0.5) * 0.7
      x += Math.cos(a) * (w / 90)
      y += Math.sin(a) * (h / 90)
      ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(110,100,90,${r() * 0.08})`
    ctx.fillRect(r() * w, r() * h, 1.2, 1.2)
  }
}

// One shared marble map for the column, steps, pedestals and marble props.
let marbleCache: THREE.Texture | null = null
export function marbleMap() {
  if (marbleCache) return marbleCache
  const { c, ctx } = canvas(1024, 1024)
  if (ctx) paintMarble(ctx, 1024, 1024, 7)
  marbleCache = tex(c)
  marbleCache.wrapS = marbleCache.wrapT = THREE.RepeatWrapping
  return marbleCache
}

// ── emblems: silhouettes drawn into any 2D context ─────────────────────────

export function drawEmblem(ctx: CanvasRenderingContext2D, kind: Emblem, x: number, y: number, s: number, ink: string, cut: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.fillStyle = ink
  ctx.strokeStyle = ink
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const round = (rx: number, ry: number, rw: number, rh: number, rr: number) => {
    ctx.beginPath()
    ctx.roundRect(rx, ry, rw, rh, rr)
  }
  switch (kind) {
    case 'phone': {
      round(-s * 0.26, -s * 0.48, s * 0.52, s * 0.96, s * 0.09)
      ctx.fill()
      ctx.fillStyle = cut
      round(-s * 0.2, -s * 0.38, s * 0.4, s * 0.68, s * 0.03)
      ctx.fill()
      ctx.fillStyle = ink
      ctx.fillRect(-s * 0.12, -s * 0.24, s * 0.24, s * 0.05)
      ctx.fillRect(-s * 0.12, -s * 0.12, s * 0.16, s * 0.05)
      ctx.beginPath()
      ctx.arc(0, s * 0.39, s * 0.035, 0, Math.PI * 2)
      ctx.fillStyle = cut
      ctx.fill()
      break
    }
    case 'signal': {
      ctx.lineWidth = s * 0.08
      for (let k = 1; k <= 3; k++) {
        ctx.beginPath()
        ctx.arc(0, s * 0.3, s * 0.2 * k, -Math.PI * 0.78, -Math.PI * 0.22)
        ctx.stroke()
      }
      ctx.beginPath()
      ctx.arc(0, s * 0.3, s * 0.07, 0, Math.PI * 2)
      ctx.fill()
      break
    }
    case 'pin': {
      ctx.beginPath()
      ctx.moveTo(0, s * 0.5)
      ctx.bezierCurveTo(-s * 0.1, s * 0.25, -s * 0.36, s * 0.05, -s * 0.36, -s * 0.16)
      ctx.arc(0, -s * 0.16, s * 0.36, Math.PI, 0)
      ctx.bezierCurveTo(s * 0.36, s * 0.05, s * 0.1, s * 0.25, 0, s * 0.5)
      ctx.fill()
      ctx.fillStyle = cut
      ctx.beginPath()
      ctx.arc(0, -s * 0.16, s * 0.14, 0, Math.PI * 2)
      ctx.fill()
      break
    }
    case 'chain': {
      ctx.lineWidth = s * 0.1
      round(-s * 0.48, -s * 0.16, s * 0.52, s * 0.32, s * 0.16)
      ctx.stroke()
      round(-s * 0.04, -s * 0.16, s * 0.52, s * 0.32, s * 0.16)
      ctx.stroke()
      break
    }
    case 'cube': {
      const a = s * 0.42
      ctx.beginPath()
      ctx.moveTo(0, -a)
      ctx.lineTo(a * 0.87, -a * 0.5)
      ctx.lineTo(a * 0.87, a * 0.5)
      ctx.lineTo(0, a)
      ctx.lineTo(-a * 0.87, a * 0.5)
      ctx.lineTo(-a * 0.87, -a * 0.5)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = cut
      ctx.lineWidth = s * 0.045
      ctx.beginPath()
      ctx.moveTo(-a * 0.87, -a * 0.5)
      ctx.lineTo(0, 0)
      ctx.lineTo(a * 0.87, -a * 0.5)
      ctx.moveTo(0, 0)
      ctx.lineTo(0, a)
      ctx.stroke()
      break
    }
    case 'terminal': {
      round(-s * 0.48, -s * 0.36, s * 0.96, s * 0.72, s * 0.07)
      ctx.fill()
      ctx.strokeStyle = cut
      ctx.lineWidth = s * 0.07
      ctx.beginPath()
      ctx.moveTo(-s * 0.3, -s * 0.12)
      ctx.lineTo(-s * 0.14, 0)
      ctx.lineTo(-s * 0.3, s * 0.12)
      ctx.stroke()
      ctx.fillStyle = cut
      ctx.fillRect(-s * 0.04, s * 0.09, s * 0.26, s * 0.06)
      break
    }
    case 'globe': {
      ctx.lineWidth = s * 0.06
      ctx.beginPath()
      ctx.arc(0, 0, s * 0.42, 0, Math.PI * 2)
      ctx.stroke()
      ctx.beginPath()
      ctx.ellipse(0, 0, s * 0.18, s * 0.42, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(-s * 0.42, 0)
      ctx.lineTo(s * 0.42, 0)
      ctx.stroke()
      break
    }
    case 'gear': {
      const teeth = 8
      ctx.beginPath()
      for (let k = 0; k < teeth * 2; k++) {
        const a = (k / (teeth * 2)) * Math.PI * 2
        const rr = k % 2 === 0 ? s * 0.46 : s * 0.34
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr)
      }
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = cut
      ctx.beginPath()
      ctx.arc(0, 0, s * 0.14, 0, Math.PI * 2)
      ctx.fill()
      break
    }
    case 'bolt': {
      ctx.beginPath()
      ctx.moveTo(s * 0.1, -s * 0.5)
      ctx.lineTo(-s * 0.28, s * 0.06)
      ctx.lineTo(-s * 0.02, s * 0.06)
      ctx.lineTo(-s * 0.12, s * 0.5)
      ctx.lineTo(s * 0.3, -s * 0.08)
      ctx.lineTo(s * 0.04, -s * 0.08)
      ctx.closePath()
      ctx.fill()
      break
    }
    case 'code': {
      ctx.lineWidth = s * 0.09
      ctx.beginPath()
      ctx.moveTo(-s * 0.18, -s * 0.3)
      ctx.lineTo(-s * 0.44, 0)
      ctx.lineTo(-s * 0.18, s * 0.3)
      ctx.moveTo(s * 0.18, -s * 0.3)
      ctx.lineTo(s * 0.44, 0)
      ctx.lineTo(s * 0.18, s * 0.3)
      ctx.moveTo(s * 0.08, -s * 0.38)
      ctx.lineTo(-s * 0.08, s * 0.38)
      ctx.stroke()
      break
    }
  }
  ctx.restore()
}

// Greek key (meander) running along a strip.
export function meander(ctx: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number, color: string) {
  const u = h / 5
  ctx.strokeStyle = color
  ctx.lineWidth = u * 0.9
  ctx.lineCap = 'square'
  ctx.beginPath()
  for (let x = x0; x < x0 + w; x += u * 5) {
    ctx.moveTo(x, y0 + h - u * 0.5)
    ctx.lineTo(x, y0 + u * 0.5)
    ctx.lineTo(x + u * 4, y0 + u * 0.5)
    ctx.lineTo(x + u * 4, y0 + u * 3.5)
    ctx.lineTo(x + u * 2, y0 + u * 3.5)
    ctx.lineTo(x + u * 2, y0 + u * 2)
    ctx.moveTo(x, y0 + h - u * 0.5)
    ctx.lineTo(x + u * 5, y0 + h - u * 0.5)
  }
  ctx.stroke()
}

// ── shared materials ───────────────────────────────────────────────────────

export function useMarble(tint = '#ffffff', rough = 0.32) {
  return useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        map: marbleMap(),
        color: new THREE.Color(tint),
        roughness: rough,
        metalness: 0,
        clearcoat: 0.35,
        clearcoatRoughness: 0.45,
        sheen: 0.4,
        sheenColor: new THREE.Color('#fff3df'),
        envMapIntensity: 0.9,
      }),
    [tint, rough],
  )
}

export function useGold(rough = 0.24) {
  return useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#e2b257', metalness: 1, roughness: rough, envMapIntensity: 1.35 }),
    [rough],
  )
}


// The summit's laurel: where each of its leaves sits, as a matrix in the
// wreath's own space.
export const LAUREL_LEAVES = 64
export function laurelLeaf(i: number, out = new THREE.Matrix4()) {
  const q = new THREE.Quaternion()
  const e = new THREE.Euler()
  const sc = new THREE.Vector3()
  const p = new THREE.Vector3()
  const side = i % 2 === 0 ? 1 : -1
  const k = Math.floor(i / 2) / (LAUREL_LEAVES / 2)
  // two branches meeting at the bottom, open at the top
  const a = -Math.PI / 2 + side * (0.18 + k * (Math.PI - 0.55))
  const r = 0.9 + (i % 4 < 2 ? 0.09 : -0.09)
  p.set(Math.cos(a) * r, Math.sin(a) * r, 0)
  e.set(0, 0, a + side * 0.9 + (i % 4 < 2 ? 0.5 : -0.5))
  q.setFromEuler(e)
  const size = 0.2 - k * 0.08
  sc.set(size, size * 0.38, size * 0.16)
  return out.compose(p, q, sc)
}

