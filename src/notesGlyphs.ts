import type { Glyph } from './content'

/* Ink drawings for the Notes sheets. Each glyph is a handful of SVG paths in a
   400 × 400 box, drawn stroke by stroke as the sheet scrolls in. They wobble a
   little (a seeded hand), so no two strokes are ruler-straight. */

export const GLYPHS: Glyph[] = ['network', 'chain', 'brackets', 'gauge', 'wave', 'grid']

function hand(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296 - 0.5
  }
}

// A slightly wobbly line between two points.
function line(r: () => number, x1: number, y1: number, x2: number, y2: number, wob = 3) {
  const mx = (x1 + x2) / 2 + r() * wob * 2
  const my = (y1 + y2) / 2 + r() * wob * 2
  return `M${(x1 + r() * wob).toFixed(1)},${(y1 + r() * wob).toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${(x2 + r() * wob).toFixed(1)},${(y2 + r() * wob).toFixed(1)}`
}

// A hand-drawn circle that overshoots where it started.
export function loop(r: () => number, cx: number, cy: number, rx: number, ry: number, turns = 1.12) {
  const steps = 28
  let d = ''
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2 * turns - 0.6
    const k = 1 + r() * 0.06
    const x = cx + Math.cos(t) * rx * k
    const y = cy + Math.sin(t) * ry * k
    d += `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`
  }
  return d
}

export function glyphPaths(kind: Glyph, seed: number): string[] {
  const r = hand(seed * 977 + 13)
  const out: string[] = []
  switch (kind) {
    case 'network': {
      const nodes: [number, number][] = [
        [80, 110], [200, 60], [320, 120], [130, 220], [260, 210], [70, 320], [200, 330], [330, 300], [200, 200],
      ]
      const edges = [[0, 1], [1, 2], [0, 3], [3, 8], [8, 4], [4, 2], [3, 5], [5, 6], [6, 7], [4, 7], [8, 6], [1, 8]]
      edges.forEach(([a, b]) => out.push(line(r, nodes[a][0], nodes[a][1], nodes[b][0], nodes[b][1])))
      nodes.forEach(([x, y], i) => out.push(loop(r, x, y, i === 8 ? 22 : 13, i === 8 ? 22 : 13)))
      break
    }
    case 'chain': {
      for (let k = 0; k < 4; k++) {
        const x = 40 + k * 82
        const y = 60 + k * 82
        out.push(`M${x},${y + 10} Q${x},${y} ${x + 10},${y} L${x + 90},${y} Q${x + 100},${y} ${x + 100},${y + 10} L${x + 100},${y + 60} Q${x + 100},${y + 70} ${x + 90},${y + 70} L${x + 10},${y + 70} Q${x},${y + 70} ${x},${y + 60} Z`)
        out.push(line(r, x + 18, y + 24, x + 62, y + 24, 1.5))
        out.push(line(r, x + 18, y + 44, x + 80, y + 44, 1.5))
      }
      for (let k = 0; k < 3; k++) out.push(line(r, 120 + k * 82, 130 + k * 82, 160 + k * 82, 145 + k * 82, 2))
      break
    }
    case 'brackets': {
      out.push(`M150,60 Q100,60 104,110 L108,170 Q110,200 70,200 Q110,200 108,230 L104,290 Q100,340 150,340`)
      out.push(`M250,60 Q300,60 296,110 L292,170 Q290,200 330,200 Q290,200 292,230 L296,290 Q300,340 250,340`)
      out.push(line(r, 160, 250, 190, 200, 2))
      out.push(line(r, 190, 200, 160, 150, 2))
      out.push(line(r, 205, 250, 245, 250, 2))
      break
    }
    case 'gauge': {
      const cx = 200
      const cy = 250
      out.push(`M${cx - 150},${cy} A150,150 0 0 1 ${cx + 150},${cy}`)
      for (let k = 0; k <= 10; k++) {
        const a = Math.PI + (k / 10) * Math.PI
        const r1 = k % 5 === 0 ? 118 : 128
        out.push(line(r, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, cx + Math.cos(a) * 146, cy + Math.sin(a) * 146, 1))
      }
      const na = Math.PI + 0.86 * Math.PI
      out.push(line(r, cx, cy, cx + Math.cos(na) * 120, cy + Math.sin(na) * 120, 1.5))
      out.push(loop(r, cx, cy, 10, 10))
      for (let k = 0; k < 3; k++) out.push(line(r, 40 + k * 14, 320 + k * 18, 160 + k * 20, 320 + k * 18, 2))
      break
    }
    case 'wave': {
      for (let k = 0; k < 5; k++) {
        let d = ''
        for (let x = 30; x <= 370; x += 10) {
          const y = 110 + k * 50 + Math.sin(x / 34 + k * 0.7) * (16 + k * 3)
          d += `${x === 30 ? 'M' : 'L'}${x},${y.toFixed(1)}`
        }
        out.push(d)
      }
      break
    }
    case 'grid': {
      for (let k = 0; k <= 5; k++) {
        out.push(line(r, 60 + k * 56, 60, 60 + k * 56, 340, 2))
        out.push(line(r, 60, 60 + k * 56, 340, 60 + k * 56, 2))
      }
      out.push(loop(r, 228, 172, 30, 30))
      break
    }
  }
  return out
}
