import { useEffect, useMemo } from 'react'
import type { MutableRefObject } from 'react'
import * as THREE from 'three'
import type { Emblem } from './content'
import { canvas, drawEmblem, marbleMap, meander, paintMarble, rng, tex, useGold, useMarble } from './workMaterials'

/* ---------------------------------------------------------------------------
   WORK ARTIFACTS — the objects on the pedestals, and the meme props that keep
   them company. Everything is built in code (no model files): lathe and
   extrude geometry, with textures painted on canvases once at mount.

   Two families share one material language (marble, terracotta, iron, gold):
   - artifacts from antiquity: an amphora painted in black-figure, a carved
     stele, a forge anvil, a struck coin;
   - meme objects treated as antiquities: a marble cursor, pixel sunglasses
     cast in gold and obsidian, a marble rubber duck.
--------------------------------------------------------------------------- */

// ── AMPHORA ────────────────────────────────────────────────────────────────
// A two-handled storage vase. Black glaze below and on the neck, a terracotta
// frieze round the belly with the project's emblems painted in black-figure,
// messages travelling between them as a dotted line, meander borders.

const AMPHORA_PROFILE: [number, number][] = [
  [0.001, 0], [0.27, 0], [0.29, 0.05], [0.2, 0.1], [0.15, 0.2], [0.22, 0.34], [0.38, 0.52], [0.52, 0.74],
  [0.58, 0.95], [0.57, 1.12], [0.5, 1.3], [0.36, 1.46], [0.22, 1.56], [0.19, 1.66], [0.19, 1.82], [0.25, 1.87],
  [0.27, 1.93], [0.21, 1.95], [0.17, 1.9], [0.001, 1.9],
]
const BELLY: [number, number] = [0.62, 1.18] // height range of the painted frieze

function amphoraTexture(emblems: Emblem[]) {
  const W = 2048
  const H = 1024
  const { c, ctx } = canvas(W, H)
  if (!ctx) return tex(c)
  // Lathe v runs with the profile index; map each height to its v.
  const pts = AMPHORA_PROFILE
  const vOf = (yh: number) => {
    for (let i = 1; i < pts.length; i++) {
      const [, y0] = pts[i - 1]
      const [, y1] = pts[i]
      if ((yh >= y0 && yh <= y1) || (yh <= y0 && yh >= y1)) {
        const t = y1 === y0 ? 0 : (yh - y0) / (y1 - y0)
        return (i - 1 + t) / (pts.length - 1)
      }
    }
    return 1
  }
  const py = (yh: number) => (1 - vOf(yh)) * H
  const terracotta = '#c0642c'
  const glaze = '#141010'
  const cut = '#d9844a'
  // body
  const grad = ctx.createLinearGradient(0, 0, 0, H)
  grad.addColorStop(0, '#b55b27')
  grad.addColorStop(1, '#c86d33')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, H)
  // black glaze: foot to below the frieze, shoulder to the lip
  ctx.fillStyle = glaze
  ctx.fillRect(0, py(BELLY[0] - 0.06), W, H - py(BELLY[0] - 0.06))
  ctx.fillRect(0, 0, W, py(BELLY[1] + 0.12))
  // reserved bands with tongues on the shoulder
  const sh0 = py(BELLY[1] + 0.12)
  const sh1 = py(BELLY[1] + 0.3)
  ctx.fillStyle = terracotta
  ctx.fillRect(0, sh1, W, sh0 - sh1)
  ctx.fillStyle = glaze
  for (let x = 0; x < W; x += 46) {
    ctx.beginPath()
    ctx.ellipse(x + 23, (sh0 + sh1) / 2, 15, (sh0 - sh1) * 0.42, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  // the frieze
  const f0 = py(BELLY[1])
  const f1 = py(BELLY[0])
  ctx.fillStyle = terracotta
  ctx.fillRect(0, f0, W, f1 - f0)
  meander(ctx, 0, f0 + 6, W, (f1 - f0) * 0.12, glaze)
  meander(ctx, 0, f1 - (f1 - f0) * 0.12 - 6, W, (f1 - f0) * 0.12, glaze)
  const midY = (f0 + f1) / 2
  const size = (f1 - f0) * 0.5
  const list = emblems.length ? emblems : (['globe'] as Emblem[])
  const slots = list.length * 2 // twice round the vase
  ctx.setLineDash([6, 14])
  ctx.lineWidth = 6
  ctx.strokeStyle = glaze
  ctx.beginPath()
  for (let x = 0; x <= W; x += 8) {
    const y = midY + Math.sin((x / W) * Math.PI * 2 * slots) * size * 0.32
    if (x === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.stroke()
  ctx.setLineDash([])
  for (let k = 0; k < slots; k++) {
    const x = ((k + 0.5) / slots) * W
    ctx.fillStyle = terracotta
    ctx.beginPath()
    ctx.arc(x, midY, size * 0.62, 0, Math.PI * 2)
    ctx.fill()
    drawEmblem(ctx, list[k % list.length], x, midY, size, glaze, cut)
  }
  // fine wear
  const r = rng(11)
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = `rgba(255,220,180,${r() * 0.05})`
    ctx.fillRect(r() * W, r() * H, 2, 2)
  }
  return tex(c)
}

export function Amphora({ emblems }: { emblems: Emblem[] }) {
  const key = emblems.join(',')
  const { body, handle, map } = useMemo(() => {
    const points = AMPHORA_PROFILE.map(([x, y]) => new THREE.Vector2(x, y))
    const body = new THREE.LatheGeometry(points, 96)
    const curve = new THREE.CubicBezierCurve3(
      new THREE.Vector3(0.19, 1.74, 0),
      new THREE.Vector3(0.62, 1.86, 0),
      new THREE.Vector3(0.66, 1.5, 0),
      new THREE.Vector3(0.44, 1.38, 0),
    )
    const handle = new THREE.TubeGeometry(curve, 40, 0.042, 12, false)
    return { body, handle, map: amphoraTexture(key ? (key.split(',') as Emblem[]) : []) }
  }, [key])
  const mats = useMemo(
    () => ({
      body: new THREE.MeshPhysicalMaterial({ map, roughness: 0.48, clearcoat: 0.45, clearcoatRoughness: 0.4, envMapIntensity: 0.8, side: THREE.DoubleSide }),
      glaze: new THREE.MeshPhysicalMaterial({ color: '#151111', roughness: 0.35, clearcoat: 0.6, envMapIntensity: 0.9 }),
    }),
    [map],
  )
  return (
    <group position={[0, -0.95, 0]}>
      <mesh geometry={body} material={mats.body} />
      <mesh geometry={handle} material={mats.glaze} />
      <mesh geometry={handle} material={mats.glaze} rotation={[0, Math.PI, 0]} />
    </group>
  )
}

// ── STELE ──────────────────────────────────────────────────────────────────
// A marble tablet with a pediment. Carved: a gold-leaf seal with the first
// emblem, a chain of linked blocks, rows of hashes, the other emblems. Carving
// is a bump map from the same drawing, so the cuts catch the light.

const STELE_W = 1.3
const STELE_H = 2.0
const STELE_PED = 0.36

function steleTextures(emblems: Emblem[]) {
  const W = 1024
  const H = Math.round((W * (STELE_H + STELE_PED)) / STELE_W)
  const color = canvas(W, H)
  const bump = canvas(W, H)
  const cc = color.ctx
  const bc = bump.ctx
  if (!cc || !bc) return { map: tex(color.c), bumpMap: tex(bump.c, false) }
  paintMarble(cc, W, H, 23, '#ebe6db')
  bc.fillStyle = '#fff'
  bc.fillRect(0, 0, W, H)
  const both = (fn: (ctx: CanvasRenderingContext2D, carve: string) => void) => {
    fn(cc, 'rgba(70,62,52,0.55)')
    fn(bc, '#000')
  }
  const r = rng(5)
  const yTop = (STELE_PED / (STELE_H + STELE_PED)) * H
  // gold seal in the pediment
  const sealY = yTop * 0.62
  cc.fillStyle = '#c9952f'
  cc.beginPath()
  cc.arc(W / 2, sealY, yTop * 0.34, 0, Math.PI * 2)
  cc.fill()
  drawEmblem(cc, emblems[0] ?? 'cube', W / 2, sealY, yTop * 0.42, '#6b4a14', '#c9952f')
  bc.fillStyle = '#555'
  bc.beginPath()
  bc.arc(W / 2, sealY, yTop * 0.34, 0, Math.PI * 2)
  bc.fill()
  // border line
  both((ctx, carve) => {
    ctx.strokeStyle = carve
    ctx.lineWidth = 6
    ctx.strokeRect(60, yTop + 40, W - 120, H - yTop - 100)
  })
  // a chain of blocks
  const rows = 3
  for (let row = 0; row < rows; row++) {
    const y = yTop + 120 + row * 120
    for (let k = 0; k < 4; k++) {
      const x = 150 + k * 205 + (row % 2) * 40
      both((ctx, carve) => {
        ctx.strokeStyle = carve
        ctx.lineWidth = 7
        ctx.strokeRect(x, y, 120, 76)
        ctx.fillStyle = carve
        ctx.fillRect(x + 18, y + 18, 46, 8)
        ctx.fillRect(x + 18, y + 36, 70, 8)
        if (k < 3) {
          ctx.beginPath()
          ctx.moveTo(x + 120, y + 38)
          ctx.lineTo(x + 205, y + 38)
          ctx.stroke()
        }
      })
    }
  }
  // rows of hashes
  const hex = '0123456789abcdef'
  const yh = yTop + 120 + rows * 120 + 40
  for (let line = 0; line < 9; line++) {
    let str = '0x'
    for (let k = 0; k < 22; k++) str += hex[Math.floor(r() * 16)]
    both((ctx, carve) => {
      ctx.fillStyle = carve
      ctx.font = `600 40px 'Geist Mono', ui-monospace, monospace`
      ctx.textBaseline = 'top'
      ctx.fillText(str, 120, yh + line * 58)
    })
  }
  // the rest of the emblems along the foot
  const rest = emblems.slice(1)
  rest.forEach((em, k) => {
    const x = W / 2 + (k - (rest.length - 1) / 2) * 180
    drawEmblem(cc, em, x, H - 190, 120, 'rgba(70,62,52,0.6)', '#ebe6db')
    drawEmblem(bc, em, x, H - 190, 120, '#000', '#fff')
  })
  const map = tex(color.c)
  const bumpMap = tex(bump.c, false)
  for (const t of [map, bumpMap]) {
    t.repeat.set(1 / STELE_W, 1 / (STELE_H + STELE_PED))
    t.offset.set(0.5, 0)
  }
  return { map, bumpMap }
}

export function Stele({ emblems }: { emblems: Emblem[] }) {
  const key = emblems.join(',')
  const { geo, mat, side } = useMemo(() => {
    const s = new THREE.Shape()
    const w = STELE_W / 2
    s.moveTo(-w, 0)
    s.lineTo(w, 0)
    s.lineTo(w, STELE_H)
    s.lineTo(w + 0.05, STELE_H + 0.04)
    s.lineTo(0, STELE_H + STELE_PED)
    s.lineTo(-w - 0.05, STELE_H + 0.04)
    s.lineTo(-w, STELE_H)
    s.closePath()
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3 })
    geo.translate(0, 0, -0.12)
    const { map, bumpMap } = steleTextures(key ? (key.split(',') as Emblem[]) : [])
    const mat = new THREE.MeshPhysicalMaterial({ map, bumpMap, bumpScale: 2.2, roughness: 0.34, clearcoat: 0.3, clearcoatRoughness: 0.5, sheen: 0.4, sheenColor: new THREE.Color('#fff3df'), envMapIntensity: 0.9 })
    const side = new THREE.MeshPhysicalMaterial({ map: marbleMap(), roughness: 0.4, envMapIntensity: 0.8 })
    return { geo, mat, side }
  }, [key])
  return <mesh geometry={geo} material={[mat, side]} position={[0, -1.15, 0]} />
}

// ── ANVIL ──────────────────────────────────────────────────────────────────
// Forged iron with a horn, a hammer leaning on it and a bar glowing hot on the
// face. The sparks are added by the scene so they can react to the climb.

export function Anvil({ hot }: { hot: MutableRefObject<THREE.MeshStandardMaterial | null> }) {
  const { anvil, iron, wood, glow } = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(-0.62, 0)
    s.lineTo(0.62, 0)
    s.lineTo(0.56, 0.12)
    s.lineTo(0.32, 0.2)
    s.lineTo(0.26, 0.52)
    s.lineTo(0.62, 0.6)
    s.lineTo(0.66, 0.78)
    s.lineTo(-0.36, 0.78)
    s.bezierCurveTo(-0.62, 0.78, -0.9, 0.74, -1.12, 0.68)
    s.bezierCurveTo(-0.86, 0.6, -0.56, 0.56, -0.3, 0.52)
    s.lineTo(-0.3, 0.2)
    s.lineTo(-0.56, 0.12)
    s.closePath()
    const anvil = new THREE.ExtrudeGeometry(s, { depth: 0.46, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 4, curveSegments: 24 })
    anvil.translate(0, 0, -0.23)
    return {
      anvil,
      iron: new THREE.MeshStandardMaterial({ color: '#2b2c31', metalness: 0.92, roughness: 0.36, envMapIntensity: 1.25 }),
      wood: new THREE.MeshStandardMaterial({ color: '#5a3a22', roughness: 0.7 }),
      glow: new THREE.MeshStandardMaterial({ color: '#3a1205', emissive: new THREE.Color('#ff5a14'), emissiveIntensity: 2.6, roughness: 0.6 }),
    }
  }, [])
  useEffect(() => {
    hot.current = glow
  }, [hot, glow])
  return (
    <group position={[0.1, -0.95, 0]}>
      <mesh geometry={anvil} material={iron} />
      <mesh position={[0.12, 0.84, 0]} material={glow}>
        <boxGeometry args={[0.6, 0.07, 0.16]} />
      </mesh>
      {/* hammer leaning on the waist */}
      <group position={[0.62, 0.02, 0.36]} rotation={[0, -0.4, -0.38]}>
        <mesh position={[0, 0.42, 0]} material={wood}>
          <cylinderGeometry args={[0.03, 0.036, 0.84, 12]} />
        </mesh>
        <mesh position={[0, 0.86, 0]} material={iron}>
          <boxGeometry args={[0.3, 0.12, 0.13]} />
        </mesh>
      </group>
    </group>
  )
}

// ── COIN ───────────────────────────────────────────────────────────────────

function coinTextures(emblem: Emblem) {
  const S = 1024
  const color = canvas(S, S)
  const bump = canvas(S, S)
  if (color.ctx && bump.ctx) {
    const cc = color.ctx
    const bc = bump.ctx
    cc.fillStyle = '#d9a84c'
    cc.fillRect(0, 0, S, S)
    bc.fillStyle = '#777'
    bc.fillRect(0, 0, S, S)
    bc.strokeStyle = '#fff'
    bc.lineWidth = 26
    bc.beginPath()
    bc.arc(S / 2, S / 2, S * 0.44, 0, Math.PI * 2)
    bc.stroke()
    for (let k = 0; k < 72; k++) {
      const a = (k / 72) * Math.PI * 2
      bc.fillStyle = '#fff'
      bc.beginPath()
      bc.arc(S / 2 + Math.cos(a) * S * 0.4, S / 2 + Math.sin(a) * S * 0.4, 7, 0, Math.PI * 2)
      bc.fill()
    }
    drawEmblem(bc, emblem, S / 2, S / 2, S * 0.5, '#fff', '#777')
    drawEmblem(cc, emblem, S / 2, S / 2, S * 0.5, '#e8bf66', '#c8963d')
  }
  return { map: tex(color.c), bumpMap: tex(bump.c, false) }
}

export function Coin({ emblem }: { emblem: Emblem }) {
  const { mats, geo } = useMemo(() => {
    const { map, bumpMap } = coinTextures(emblem)
    const face = new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: 3, metalness: 1, roughness: 0.3, envMapIntensity: 1.4 })
    const edge = new THREE.MeshStandardMaterial({ color: '#c99a42', metalness: 1, roughness: 0.38, envMapIntensity: 1.3 })
    const geo = new THREE.CylinderGeometry(0.85, 0.85, 0.12, 96)
    return { mats: [edge, face, face], geo }
  }, [emblem])
  return <mesh geometry={geo} material={mats} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.05, 0]} />
}

// ── MEME PROPS ─────────────────────────────────────────────────────────────

// The pointer arrow, carved in marble.
export function MarbleCursor() {
  const marble = useMarble('#fbf8f1', 0.28)
  const geo = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(0, 0)
    s.lineTo(0, -1)
    s.lineTo(0.26, -0.75)
    s.lineTo(0.45, -1.13)
    s.lineTo(0.6, -1.06)
    s.lineTo(0.42, -0.68)
    s.lineTo(0.76, -0.68)
    s.closePath()
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3 })
    g.center()
    return g
  }, [])
  return <mesh geometry={geo} material={marble} scale={0.42} />
}

// The pixel sunglasses, cast in obsidian with gold glints.
const SHADES = ['#################', '#gg####...#gg####', '#g#####...#g#####', '.#####.....#####.']
export function PixelShades() {
  const { geo, dark, gold, dark_n, gold_n } = useMemo(() => {
    const cells: { x: number; y: number; g: boolean }[] = []
    SHADES.forEach((row, y) =>
      row.split('').forEach((ch, x) => {
        if (ch === '#' || ch === 'g') cells.push({ x, y, g: ch === 'g' })
      }),
    )
    return {
      geo: new THREE.BoxGeometry(0.98, 0.98, 0.98),
      dark: new THREE.MeshPhysicalMaterial({ color: '#0b0b0d', roughness: 0.12, clearcoat: 1, envMapIntensity: 1.4 }),
      gold: new THREE.MeshStandardMaterial({ color: '#f0c46a', metalness: 1, roughness: 0.2, envMapIntensity: 1.5 }),
      dark_n: cells.filter((c) => !c.g),
      gold_n: cells.filter((c) => c.g),
    }
  }, [])
  const u = 0.06
  const place = (list: { x: number; y: number }[]) => (mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return
    const m = new THREE.Matrix4()
    list.forEach((c, i) => {
      m.makeTranslation(c.x - 8, -(c.y - 1.5), 0)
      mesh.setMatrixAt(i, m)
    })
    mesh.instanceMatrix.needsUpdate = true
  }
  return (
    <group>
      <instancedMesh args={[geo, dark, dark_n.length]} ref={place(dark_n)} scale={[u, u, u * 1.4]} />
      <instancedMesh args={[geo, gold, gold_n.length]} ref={place(gold_n)} scale={[u, u, u * 1.4]} />
    </group>
  )
}

// The rubber duck, carved in marble, with a gold beak.
export function MarbleDuck() {
  const marble = useMarble('#fffaf0', 0.3)
  const gold = useGold(0.3)
  return (
    <group scale={0.3}>
      <mesh material={marble} scale={[1.25, 0.82, 0.95]}>
        <sphereGeometry args={[0.6, 48, 32]} />
      </mesh>
      <mesh material={marble} position={[0.42, 0.62, 0]}>
        <sphereGeometry args={[0.36, 40, 28]} />
      </mesh>
      <mesh material={gold} position={[0.8, 0.56, 0]} rotation={[0, 0, -Math.PI / 2]} scale={[1, 1, 0.55]}>
        <coneGeometry args={[0.14, 0.32, 24]} />
      </mesh>
      <mesh material={marble} position={[-0.72, 0.28, 0]} rotation={[0, 0, 0.9]}>
        <coneGeometry args={[0.16, 0.36, 16]} />
      </mesh>
      {[1, -1].map((s) => (
        <mesh key={s} position={[0.62, 0.72, 0.24 * s]} material={gold}>
          <sphereGeometry args={[0.045, 12, 12]} />
        </mesh>
      ))}
    </group>
  )
}

// Gold laurel wreath for the summit.
export function Laurel() {
  const gold = useGold(0.22)
  const { leaf, count } = useMemo(() => {
    const leaf = new THREE.SphereGeometry(1, 16, 10)
    return { leaf, count: 64 }
  }, [])
  const set = (mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    const sc = new THREE.Vector3()
    const p = new THREE.Vector3()
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? 1 : -1
      const k = Math.floor(i / 2) / (count / 2)
      // two branches meeting at the bottom, open at the top
      const a = -Math.PI / 2 + side * (0.18 + k * (Math.PI - 0.55))
      const r = 0.9 + (i % 4 < 2 ? 0.09 : -0.09)
      p.set(Math.cos(a) * r, Math.sin(a) * r, 0)
      e.set(0, 0, a + side * 0.9 + (i % 4 < 2 ? 0.5 : -0.5))
      q.setFromEuler(e)
      const size = 0.2 - k * 0.08
      sc.set(size, size * 0.38, size * 0.16)
      m.compose(p, q, sc)
      mesh.setMatrixAt(i, m)
    }
    mesh.instanceMatrix.needsUpdate = true
  }
  return <instancedMesh args={[leaf, gold, count]} ref={set} />
}
